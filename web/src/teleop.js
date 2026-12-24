import {taskStart,taskAction} from './taskState.js'
// Browser-only Cartesian jog control. Uses the same MJCF frames and position
// actuators as the programmed trial. No connection to a physical controller.
const limit=(n,a,b)=>Math.min(b,Math.max(a,n))
export const steps=[3,5,7,9,11,13,15,19]
export const stepLabels=['移到上方','下降取件','闭合夹爪','抬起物品','移到目标','下降放置','松开夹爪','撤回手臂']

// Solve (J Jᵀ + λ²I)u = target. Damping keeps the 6x6 system positive definite.
function damped(cols,goal){
  const a=goal.map((v,i)=>[...goal.map((_,j)=>cols.reduce((sum,c)=>sum+c[i]*c[j],i===j?.0004:0)),v])
  for(let i=0;i<6;i++){
    const divisor=a[i][i]
    for(let j=i;j<=6;j++)a[i][j]/=divisor
    for(let k=0;k<6;k++)if(k!==i){
      const f=a[k][i]
      for(let j=i;j<=6;j++)a[k][j]-=f*a[i][j]
    }
  }
  return cols.map(c=>c.reduce((v,n,i)=>v+n*a[i][6],0))
}
// Nominal gap in mm for the object being manipulated. Retain the full
// manual slider for arbitrary positions and use these gaps for Space.
export function gripRange(plan,side,t){
  if(!plan.printing)return [46,96]
  const at=i=>plan.stages[i][0]
  if(!side)return t<at(2)||t>=at(11)?[12,58]:[0,32]
  return t<at(8)||t>=at(10)?[4,42]:[45,85]
}
export function makeTeleop(mj,m,plan){
  const shadow=new mj.MjData(m),k=plan.scale
  const range=Array.from(m.jnt_range.slice(0,36))
  const blockIDs=[0,1].map(i=>mj.mj_name2id(m,mj.mjtObj.mjOBJ_BODY.value,'workpiece'+i))
  let printTime,stopAt
  const nextStage=()=>plan.stages.find(([t])=>t>printTime+1e-6)?.[0]??plan.duration
  let q,stepsDone,times,moving,pull,repeat,sequence,task,loop,gravity,blocks
  const grav=Array.from(m.body_gravcomp)
  function compensate(value){
    gravity=value
    for(let i=0;i<grav.length;i++)if(grav[i])m.body_gravcomp[i]=grav[i]*value
  }
  function reset(){
    printTime=stopAt=0
    task=taskStart();loop=sequence=null;compensate(1);repeat=[false,false]
    blocks=[{origin:true},{origin:true}]
    q=plan.motion(0).slice();stepsDone=[0,0];times=[0,0];moving=[false,false];pull=null
    mj.mj_resetDataKeyframe(m,shadow,0)
  }
  reset()
  function set(i,x){q[i]=limit(x,range[2*i],range[2*i+1])}
  function move(side,delta){
    if(!delta.every(Number.isFinite))return
    const start=side*9,site=3*side,sub=Math.max(1,Math.min(14,Math.ceil(Math.hypot(...delta)/5)))
    const goal=delta.map(v=>limit(v,-65*k,65*k)/1000/sub/k)
    for(let step=0;step<sub;step++){
      shadow.qpos.set(q)
      mj.mj_forward(m,shadow)
      const axes=shadow.xaxis,anchors=shadow.xanchor,tip=shadow.site_xpos
      // Normalized distance units keep the response consistent across variants.
      const cols=[[0,0,1,0,0,0]]
      for(let i=start+1;i<=start+6;i++){
        const b=i*3,x=axes[b],y=axes[b+1],z=axes[b+2]
        const dx=(tip[site]-anchors[b])/k,dy=(tip[site+1]-anchors[b+1])/k,dz=(tip[site+2]-anchors[b+2])/k
        cols.push([y*dz-z*dy,z*dx-x*dz,x*dy-y*dx,x*.23,y*.23,z*.23])
      }
      const dq=damped(cols,[...goal,0,0,0])
      for(let j=0;j<7;j++)set(start+j,q[start+j]+limit(dq[j],-.075,.075)*(j?1:k))
    }
  }
  function act({type,side=0,value,joint,action}){
    if(side!==0&&side!==1)return
    if(plan.printing){
      if(type==='next'||type==='auto'||type==='hold'){
        stopAt=type==='auto'?plan.duration:type==='hold'?printTime:nextStage()
        return
      }
      if(!['move','joint','grip','release'].includes(type))return
      if(type!=='release')stopAt=printTime
    }
    const off=side*9
    if(type==='release'){pull=null;return}
    if(type==='pull'){
      if(!value?.every(Number.isFinite))return
      pull={side,target:value.map(v=>v/1000)}
      return
    }
    if(type==='device'){taskAction(task,plan,blocks,side,action,value);return}
    if(type==='gravity'){compensate(limit(value,0,1));return}
    sequence=null;loop=null
    if(type==='loop'){moving=[false,false];loop={t:0,period:value[0],amp:value[1],initial:[q[0],q[9]]};return}
    if(type==='sequence'){moving=[false,false];sequence={frames:value,t:0};return}
    repeat[side]=type==='auto'
    if(type==='auto'||type==='next'){
      if(stepsDone[side]<steps.length)moving[side]=true
      return
    }
    moving[side]=false
    if(type==='move')move(side,value)
    if(type==='joint'&&Number.isInteger(joint)&&joint>=0&&joint<=6&&Number.isFinite(value))set(off+joint,value)
    if(type==='grip'){
      const [close,open]=gripRange(plan,side,printTime)
      const gap=value??(q[off+7]*4000>(close+open)*k?close:open)*k
      if(Number.isFinite(gap))for(const j of [7,8])set(off+j,gap/2000)
    }
  }
  function commands(d,dt){
    if(plan.printing&&printTime<stopAt){
      printTime=Math.min(stopAt,printTime+dt)
      q=plan.motion(printTime).slice()
    }
    if(sequence){
      const {frames,t}=sequence
      const b=frames.findIndex(f=>f.t>t)
      if(b<0){q=frames.at(-1).q.slice();sequence=null}
      else if(b>0){
        const prev=frames[b-1],next=frames[b],r=(t-prev.t)/(next.t-prev.t)
        for(let j=0;j<18;j++)set(j,prev.q[j]+(next.q[j]-prev.q[j])*r*r*(3-2*r))
        sequence.t+=dt
      }
    }
    if(loop){
      loop.t+=dt
      const dz=loop.amp*Math.sin(loop.t*2*Math.PI/loop.period)/1000
      set(0,loop.initial[0]+dz);set(9,loop.initial[1]-dz)
    }
    for(let i=0;i<2;i++){
      if(moving[i]){
        const end=plan.program[i][steps[stepsDone[i]]][0]
        times[i]=Math.min(end,times[i]+dt)
        const target=plan.motion(times[i])
        for(let j=i*9;j<i*9+9;j++)q[j]=target[j]
        if(times[i]>=end){stepsDone[i]++;moving[i]=repeat[i]&&stepsDone[i]<steps.length}
      }
      const id=blockIDs[i],base=id*6,vel=18+6*i
      for(let a=0;a<3;a++){
        const error=pull?.side===i?pull.target[a]-d.xpos[id*3+a]:0
        // A bounded damped spring. Releasing the pointer removes force on the next step.
        d.xfrc_applied[base+a]=pull?.side===i?m.body_mass[id]*limit(860*error-47*d.qvel[vel+a],-42,42):0
      }
    }
    if(task.belt)for(let i=0;i<2;i++)if(blocks[i].origin){
      const err=(plan.parts[i].initial[0]+.048*k-d.qpos[18+7*i])
      d.xfrc_applied[blockIDs[i]*6]+=m.body_mass[blockIDs[i]]*limit(err*1400-d.qvel[18+6*i]*60,-14,14)
    }
    return q
  }
  function snapshot(){
    return {printTime,running:stopAt>printTime,loop:!!loop,sequence:!!sequence,gravity,task:JSON.parse(JSON.stringify(task)),targets:q.slice(),stepsDone:stepsDone.slice(),moving:moving.slice(),pull:pull?.side}
  }
  return {contacts(frame,lifted){blocks=frame.origin.map((origin,i)=>({origin,base:frame.base[i],held:lifted[i]&&!origin&&frame.pads[i]===3}))},act,commands,snapshot,reset,dispose:()=>shadow.delete()}
}
