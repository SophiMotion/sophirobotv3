import {recording} from './learning'
import {fromTrace} from './dataset'
import React,{useEffect,useRef,useState} from 'react'
import {routeFor} from './stations'
import {jointNames} from './model'
import {depthMM} from './socket.js'
import {offsetMM,yawDeg,recipes} from './taskState'
import {ArrowUpRight} from 'lucide-react'

function Composer({video,task,act}){
 const [keys,set]=useState([]),[url,source]=useState(''),player=useRef()
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 function mark(){
  const t=video?player.current.currentTime:(keys.at(-1)?.t??-1.5)+1.5
  set([...keys.filter(k=>Math.abs(k.t-t)>.02),{t,q:task.targets}].sort((a,b)=>a.t-b.t))
 }
 return <>
  {video&&<><input type="file" accept="video/*" onChange={e=>{const file=e.target.files?.[0];if(file){source(URL.createObjectURL(file));set([])}}}/>
  {url&&<video controls muted ref={player} src={url}/>}</>}
  <div className="labButtons"><button disabled={video&&!url} onClick={mark}>记录姿态 · {keys.length}</button>
   <button disabled={keys.length<2} onClick={()=>act({type:'sequence',value:keys.map(k=>({...k,t:k.t-keys[0].t}))})}>{task.sequence?'重新播放':'试跑'}</button>
   <button onClick={()=>set([])}>清空</button></div>
  {keys.length>0&&<p>{keys.map(k=>k.t.toFixed(2)+'s').join('　')}</p>}
 </>
}
function Commands({act,plan}){
 const [cmd,change]=useState('左臂抓放，右臂抓放'),[error,warn]=useState('')
 const dictionary={'抓放':{type:'auto'},'下一步':{type:'next'},'松开':{type:'grip',value:96*plan.scale},'夹紧':{type:'grip',value:46*plan.scale},'上移':{type:'move',value:[0,0,15]},'下移':{type:'move',value:[0,0,-15]}}
 function run(){
  const actions=cmd.trim().split(/[，,、\s]+/).map(s=>{
    const side=['左臂','右臂'].indexOf(s.slice(0,2)),a=dictionary[s.slice(2)]
    return side<0||!a?null:{...a,side}
  })
  if(actions.includes(null)||new Set(actions.map(a=>a.side)).size!==actions.length)return warn('每侧一条指令，用逗号分隔。')
  warn('');actions.forEach(act)
 }
 return <><div className="labButtons"><input aria-label="双臂指令" value={cmd} onChange={e=>change(e.target.value)}/><button onClick={run}>执行</button></div><p>{error||'左臂或右臂 + 抓放、下一步、夹紧、松开、上移、下移'}</p></>
}
function Experiments({plan,physics,side,select,watch,snap}){
 const {act,sample:s}=physics,{manual:d,task:t,blocks}=s
 const b=blocks[side],code=plan.scene.code,k=plan.scale,off=9*side
 const [period,freq]=useState(3),[amp,amplitude]=useState(35)
 const dispatch=(type,value,joint)=>act({type,value,side,joint})
 const device=(action,value)=>act({type:'device',action,value,side})
 const run=i=>act({type:'auto',side:i})
 const turn=v=>dispatch('joint',d.targets[off+6]+v*Math.PI/180,6)
 const xyz=[s.forward[side],s.tips[side][0],-s.tips[side][1]]
 const once=<button disabled={d.stepsDone[side]===8} onClick={()=>run(side)}>单臂抓放</button>
 const auto=<button onClick={()=>{run(0);run(1)}}>双臂抓放</button>
 const wrist=<>{[-15,15].map(n=><button key={n} onClick={()=>turn(n)}>腕转 {n}°</button>)}</>
 const choices=recipes[code]
 switch(code){
 case 'A03':case 'A07':return <><p>目标 {plan.turn}° · 工件 {yawDeg(b).toFixed(1)}° · {b.status}</p><div className="labButtons">{code==='A03'&&<button onClick={()=>device('belt')}>{t.belt?'停止输送':'输送 48 mm'}</button>}{wrist}</div></>
 case 'A05':case 'A10':case 'A12':return <><div className="labButtons">
   {choices.map(v=><button key={v} disabled={!b.origin||t.lid[side]} aria-pressed={t.recipe[side]===v} onClick={()=>device('fill',v)}>{v}</button>)}
   {code==='A10'&&<button disabled={!b.origin||!t.recipe[side]} onClick={()=>device('cap')}>旋盖</button>}{once}</div>
   <p>{t.recipe.map((v,i)=>(i?'右':'左')+(code==='A10'?'瓶 ':'杯 ')+(v||'待装填')+(t.lid[i]?' · 已旋盖':'')+' · '+blocks[i].status).join('　')}</p></>
 case 'A11':return <>
   <p>订单　巧克力 × 1 · 蜡笔 × 1　已扫码 {t.scan.filter(Boolean).length}/2　入篮 {blocks.filter((v,i)=>v.placed&&t.scan[i]).length}/2</p>
   <p>{t.orderError||'按下方引导逐步执行。夹持提起后先扫码，再移至购物篮。'}</p>
   <div className="labButtons">{plan.items.map(v=><button key={v} disabled={!!t.orderError||!b.lifted||b.origin||b.base||b.pads!==3} onClick={()=>device('scan',v)}>扫码 · {v}</button>)}</div>
   <p>{plan.items.map((name,i)=>name+(t.scan[i]?' ✓':' ○')).join('　')}</p></>
 case 'A08':return <><div className="labButtons">
    {code==='A08'&&<button disabled={!b.origin} onClick={()=>device('label')}>{t.label[side]?'已贴标':'贴面单'}</button>}{once}
    <button disabled={!b.base||code==='A08'&&!t.label[side]} onClick={()=>device('scan')}>目标位扫码</button></div>
    <p>{plan.items.map((name,i)=>name+' · '+(t.scan[i]?'已核对 '+plan.id+'0'+(i+1):'未核对')).join('　')}</p></>
 case 'A09':return <><p>距离插座中心 {offsetMM(plan,b,side).toFixed(1)} mm · 插入深度 {Math.max(0,depthMM(plan,b,side)).toFixed(1)} mm</p><div className="labButtons">{wrist}{once}</div></>
 case 'A13':{
   const phase=plan.stages.filter(([time])=>time<=d.printTime+1e-6).at(-1)
   return <><p>{phase[1]} · {phase[2]}</p><div className="labButtons">
    <button disabled={d.running||d.printTime>=plan.duration} onClick={()=>dispatch('next')}>执行此步</button>
    <button disabled={d.printTime>=plan.duration} onClick={()=>dispatch(d.running?'hold':'auto')}>{d.running?'中断引导':'连续执行'}</button>
   </div></>
 }
 case 'B01':return <details><summary>18 轴目标 / 反馈 / 速度 · m、rad、s</summary><table><tbody>{jointNames.map((name,i)=><tr key={name}><td>{name}</td>{[d.targets[i],physics.trace.at(-1)?.[3].position[i],s.velocity[i]].map((v,j)=><td key={j}>{v?.toFixed(3)}</td>)}</tr>)}</tbody></table></details>
 case 'B02':return <div className="labButtons">{wrist}<button onClick={()=>[0,1].forEach(i=>act({type:'joint',side:i,joint:2,value:d.targets[i*9+2]+.12}))}>双臂 J2 + 0.12 rad</button></div>
 case 'B03':return <><div className="labButtons"><select aria-label="周期" value={period} onChange={e=>freq(+e.target.value)}>{[2,3,5,8].map(v=><option key={v} value={v}>{v} 秒</option>)}</select><select aria-label="振幅" value={amp} onChange={e=>amplitude(+e.target.value)}>{[10,20,35,50].map(v=><option key={v} value={v}>{v} mm</option>)}</select>
 <button onClick={()=>d.loop?dispatch('joint',d.targets[off],0):dispatch('loop',[period,amp])}>{d.loop?'停止周期':'反相升降'}</button></div></>
 case 'B04':return <div className="labButtons">{[0,.5,1].map(v=><button key={v} aria-pressed={d.gravity===v} onClick={()=>dispatch('gravity',v)}>补偿 {v*100}%</button>)}</div>
 case 'B05':return <div className="labButtons">{[0,.3,.6].map(v=><button key={v} onClick={()=>[0,1].forEach(i=>act({side:i,type:'joint',joint:0,value:v*k}))}>双肩 {Math.round(plan.low+v*k*1000)} mm</button>)}</div>
 case 'B06':return <><p>末端 XYZ　{xyz.map(v=>v.toFixed(1)).join(' / ')} mm</p><div className="labButtons">{[0,1,2].map(i=><button key={i} onClick={()=>dispatch('move',xyz.map((_,j)=>i===j?10:0))}>{'XYZ'[i]} +10 mm</button>)}</div></>
 case 'B08':case 'E02':return <><div className="labButtons">{once}<button onClick={()=>dispatch('grip',46*k)}>闭合</button><button onClick={()=>dispatch('grip',96*k)}>打开</button></div><div className="padForce">{s.forces.map((v,i)=><label key={i}>{['左 1','左 2','右 1','右 2'][i]} <meter value={v} max={20}/> {v.toFixed(2)} N</label>)}</div></>
 case 'B09':return <div className="labButtons">{[0,1].map(i=><button key={i} onClick={()=>{select(i);watch(true)}}>{i?'右':'左'}腕视角</button>)}<button onClick={()=>snap(2,0)}>俯视</button></div>
 case 'B10':case 'C01':{
    const err=b.pose.slice(0,2).map((v,i)=>(v-plan.parts[side].initial[i])*1000)
    return <><p>标记 0{side+1}　{b.pose.slice(0,3).map(x=>(1000*x).toFixed(1)).join(' / ')} mm<br/>距目标 {offsetMM(plan,b,side).toFixed(1)} mm · 仿真真值</p>
    <div className="labButtons"><button disabled={!b.origin||Math.hypot(...err)>6*k} onClick={()=>run(side)}>对位检查并抓放</button><button onClick={()=>watch(true)}>腕部观察</button></div></>
 }
 case 'D01':case 'D03':return <Composer video={code==='D03'} task={d} act={act}/>
 case 'D02':return <Commands {...{act,plan}}/>
 default:return <div className="labButtons">{once}{auto}</div>
 }
}
export function TaskPanel(props){
 const {plan,physics,side,teleop,training,obstacle}=props
 const {sample:s,trace}=physics
 const [note,report]=useState('')
 const capture=()=>{
   physics.pause(true)
   try{
     if(obstacle)throw Error('请关闭障碍物并重新采集。')
     if(training.episodes.length>=20)throw Error('当前任务已有 20 段，请先导出并移除旧记录。')
     const ep=recording(fromTrace(plan,trace), (teleop?'键鼠遥操':'当前仿真')+' · '+new Date().toLocaleTimeString('zh-CN'))
     training.change({episodes:[...training.episodes,ep],policy:null})
     report('已保存 '+ep.frames.length+' 帧 · 共 '+(training.episodes.length+1)+' 段')
   }catch(e){report(e.message)}
 }
 const code=plan.scene?.code
 const feedback=s?.task&&s?.blocks?.map((b,i)=>{
    const t=s.task
    if(['A12','A05','A10'].includes(code))return (t.recipe[i]||'待装填')+(t.lid[i]?' · 已旋盖':'')
    if(code==='A08'||code==='A11')return t.scan[i]?'已扫码':t.label[i]?'已贴标':'待处理'
    if(code==='A09')return '入孔 '+Math.max(0,depthMM(plan,b,i)).toFixed(1)+' mm'
    if(plan.turn)return yawDeg(b).toFixed(1)+'° / '+plan.turn+'°'
    return ''
 })
 return <div className="taskPanel">
  <div className="taskLine"><b>{teleop?plan.scene?.name||plan.title:'已采集 '+trace.length+' 帧'}</b>
  <button disabled={!training.loaded||trace.length<5} onClick={capture} title="保存从复位到当前时刻的记录。更新数据集后需重新训练。">保存示教{teleop?' · '+trace.length+' 帧':''}</button>
  <a href={routeFor(plan,'train')}>采集训练 <ArrowUpRight size={15}/></a></div>
  {s?.assessment&&plan.scene&&<div className="auditTask">
   <p>{s.assessment.scope}{s.assessment.passed===null&&!teleop?' · 此处为通用抓放基线，请在键鼠遥操中操作实验。':''}</p>
   {s.assessment.checks.map(([name,ok])=><span key={name} data-met={ok}>{ok?'✓':'○'} {name}</span>)}
   {plan.printing&&s.task&&<p>门 {Math.round(s.task.door*57.296)}°　热床固定　AMS {Math.round(s.task.lid*57.296)}°<br/>空板偏心 {s.task.offset.toFixed(1)} mm　倾斜 {s.task.tilt.toFixed(1)}°　偏航 {s.task.angle.toFixed(1)}°<br/>{s.task.held?.map((n,i)=><span key={i}>{i?'右':'左'}爪 · {n<0?'未夹持':([...plan.workpieceNames,'门把手','盖前缘'])[n]}</span>)}</p>}
  </div>}
  {(training.status||note)&&<p role="status">{training.status||note}</p>}
  {!teleop&&feedback?.[0]&&<p>左　{feedback[0]}　　 右　{feedback[1]}</p>}
  {teleop&&plan.scene&&<><p>{plan.scene.description}</p>
    {s?.manual&&<fieldset disabled={!!s.fault||s.done}>
     {!plan.printing&&<div className="taskLine"><strong>{side?'右':'左'}臂 · {plan.items[side]}</strong><button onClick={()=>props.select(1-side)}>切换手臂</button></div>}
     <Experiments {...props}/></fieldset>}
  </>}
 </div>
}
