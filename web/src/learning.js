import {deviceSequence} from './taskState.js'
import {bindings} from './urdf.js'
import {fromTrace,dataset} from './dataset.js'
import {jointNames,mjcf,makeTrial} from './model.js'
import {scope} from './playground.js'

// Deliberately small, deterministic, phase-conditioned behavior cloning.
// Fit one weight vector per linear B-spline knot, sharing the SPD solve across axes.
const basis=(phase,n)=>{
  const x=Math.min(1,Math.max(0,phase))*(n-1),i=Math.min(n-2,Math.floor(x))
  return [i,x-i]
}
export function infer(model,t){
  const [i,r]=basis(t/model.duration,model.weights.length)
  return model.weights[i].map((a,k)=>a+(model.weights[i+1][k]-a)*r)
}
export function recording(data,label=data.source){
  const {frames,duration,plan}=data
  if(frames.length<5||frames.length>1802||duration>180.01)throw Error('示教需要 5 至 1802 帧，最长 180 秒')
  if(frames.some(f=>f.scene?.fault))throw Error('含碰撞的轨迹请在部署页导出检查，复位后重新示教。')
  for(const {scene} of frames){
    if(scene?.task?.orderError)throw Error('此订单有错扫或重复扫码，请复位。')
    if(plan.printing){
      const t=scene?.task
      if(!Array.isArray(t?.extra)||t.extra.length!==14||!t.extra.every(Number.isFinite)||!Array.isArray(t.held)
        ||![t.door,t.lid,t.angle,t.tilt,t.offset].every(Number.isFinite)
        ||!Array.isArray(t.checks)||t.checks.length!==5||t.checks.some(b=>typeof b!=='boolean'))throw Error('换板示教缺少四件物体或铰链状态，请重新采集')
    }
    if(![scene?.ctrl,scene?.objects].every((a,i)=>Array.isArray(a)&&a.length===(i?14:18)&&a.every(Number.isFinite)))throw Error('示教缺少控制量或物体位姿')
  }
  return {scope:scope(plan),label,duration,frames}
}
export function readEpisodes(plan,json){
  const data=JSON.parse(json)
  if(data.format!=='sophi-episodes-v1'||data.scope!==scope(plan)||!Array.isArray(data.episodes)||!data.episodes.length||data.episodes.length>20)throw Error('请选择同机型、同场景的示教集')
  return data.episodes.map(ep=>{
    if(ep.scope!==scope(plan)||!Array.isArray(ep.frames)||ep.frames.length>1802)throw Error('示教数据与当前任务不匹配')
    const item=recording(dataset(plan,'导入示教',ep.frames),String(ep.label).slice(0,64))
    const ranges=bindings(plan).filter(j=>j.axis).map(j=>j.range)
    if(item.frames.some(f=>f.scene.ctrl.some((v,i)=>v<ranges[i][0]-1e-5||v>ranges[i][1]+1e-5)))throw Error('控制量超出范围')
    for(const {scene} of item.frames){
      const t=scene.task
      if(!plan.printing&&t&&(!Array.isArray(t.recipe)||t.recipe.length!==2||t.recipe.some(v=>typeof v!=='string')||
        !['lid','label','scan'].every(k=>Array.isArray(t[k])&&t[k].length===2&&t[k].every(v=>typeof v==='boolean'))))throw Error('设备状态格式错误')
    }
    return {...item,enabled:ep.enabled!==false}
  })
}
export function fit(plan,episodes,resolution=128){
  if(!episodes.length||episodes.some(e=>e.scope!==scope(plan)))throw Error('请选择本场景的示教')
  const duration=episodes.reduce((s,e)=>s+e.duration,0)/episodes.length
  const dims=18
  const n=Math.min(resolution*(plan.printing?8:1), ...episodes.map(e=>e.frames.length-1))
  const diag=Array(n).fill(0),off=Array(n).fill(0),rhs=Array.from({length:n},()=>Array(dims).fill(0))
  for(const ep of episodes){
    for(const {time,scene} of ep.frames){
      const [i,b]=basis(time/ep.duration,n),a=1-b,w=n/ep.frames.length
      diag[i]+=a*a*w;diag[i+1]+=b*b*w;off[i]+=a*b*w
      const row=scene.ctrl
      for(let k=0;k<dims;k++){
        rhs[i][k]+=w*a*row[k];rhs[i+1][k]+=w*b*row[k]
      }
    }
  }
  // First difference penalty. The off-diagonal is shared by neighboring knots.
  const lambda=.002
  for(let i=0;i<n;i++){
    diag[i]+=lambda*(i&&i<n-1?2:1)
    off[i]-=lambda
    if(!i)continue
    const f=off[i-1]/diag[i-1]
    diag[i]-=f*off[i-1]
    for(let k=0;k<dims;k++)rhs[i][k]-=f*rhs[i-1][k]
  }
  const weights=rhs
  for(let i=n-1;i>=0;i--)for(let k=0;k<dims;k++){
    weights[i][k]=(rhs[i][k]-off[i]*(weights[i+1]?.[k]||0))/diag[i]
  }
  const ranges=bindings(plan).filter(j=>j.axis).map(j=>j.range)
  weights.forEach(row=>row.forEach((v,i)=>{row[i]=Math.min(ranges[i][1],Math.max(ranges[i][0],v))}))
  const model={format:'sophi-phase-bc-v1',scope:scope(plan),duration,joints:jointNames,weights,devices:deviceSequence(plan,episodes),episodes:episodes.length}
  let linear=0,rotary=0,count=0
  for(const ep of episodes)for(const frame of ep.frames){
    const target=infer(model,frame.time/ep.duration*duration)
    target.forEach((x,k)=>{
      const err=(x-frame.scene.ctrl[k])**2
      if(! (k%9)||k%9>6)linear+=err
      else rotary+=err
    })
    count++
  }
  model.fit={samples:count,mm:Math.sqrt(linear/(count*6))*1000,deg:Math.sqrt(rotary/(count*12))*180/Math.PI}
  return model
}
export function rollout(mj,plan,model,route=null){
  if(model.scope!==scope(plan))throw Error('模型与当前任务不匹配')
  const m=mj.MjModel.from_xml_string(mjcf(plan,true))
  let d
  try{
    d=new mj.MjData(m)
    const trial=makeTrial(mj,m,d,route,{...plan,devices:model.devices,policy:true,duration:model.duration,motion:t=>infer(model,t)})
    trial.seek(model.duration)
    const {fault,blocks,assessment}=trial.snapshot()
    const data=fromTrace(plan,trial.history,'MuJoCo · 模型复测')
    for(const f of data.frames)f.scene.mode='policy'
    return {scope:model.scope,frames:data.frames,duration:data.duration,source:data.source,fault,assessment,placed:blocks.filter(b=>b.placed).length}
  }finally{d?.delete();m.delete()}
}
