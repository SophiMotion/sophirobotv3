import React,{useState,useEffect,useRef,useMemo} from 'react'
import {Database,ArrowUpRight,Trash2,Download,Upload,Plus,Play} from 'lucide-react'
import {fromTrace,demo} from './dataset'
import {physicsRuntime} from './physics'
import {scope} from './playground.js'
import {routeFor} from './stations'
import {recording,fit,readEpisodes,rollout} from './learning'
import {Preview,save} from './deployment'

const empty={episodes:[],policy:null}
let db
async function storage(key,value){
 const conn=await (db??=new Promise((resolve,reject)=>{
   const open=indexedDB.open('sophi-demonstrations',1)
   open.onupgradeneeded=()=>open.result.createObjectStore('sessions')
   open.onsuccess=()=>resolve(open.result)
   open.onerror=()=>reject(open.error)
 }))
 return new Promise((resolve,reject)=>{
   const tx=conn.transaction(['sessions'],value?'readwrite':'readonly'),store=tx.objectStore('sessions')
   const req=value?store.put(value,key):store.get(key)
   tx.oncomplete=()=>resolve(req.result||empty)
   tx.onabort=()=>reject(tx.error)
 })
}
export function useTraining(plan){
 const [data,set]=useState(empty),[status,report]=useState(''),[loaded,ready]=useState(false)
 const key=plan.key?scope(plan)+(plan.printing?'/exchange-v3':['A05','A09','A10','A11','A12'].includes(plan.scene?.code)?'/process-v2':''):null
 const failed=()=>report('浏览器未能保存，请在离开前导出示教集。')
 useEffect(()=>{
   if(!key)return
   let live=true
   storage(key).then(value=>{if(live)set(value)}).catch(()=>{if(live)failed()}).finally(()=>{if(live)ready(true)})
   return ()=>{live=false}
 },[key])
 function change(next){
   set(next);report('')
   storage(key,next).catch(failed)
 }
 return {...data,status,loaded,change}
}
export function Training({plan,training,series,blocked,wireRoute,config,obstacle}){
 const {episodes,policy,status,change,loaded}=training
 const [busy,wait]=useState(''),[error,warn]=useState(''),[n,resolution]=useState(128),[view,select]=useState(null)
 const input=useRef()
 const selected=episodes.filter(e=>e.enabled!==false)
 const fresh=policy&&policy.io===JSON.stringify(config.io)
 const active=view===null?(policy?.result||episodes.at(-1)):episodes[view]
 const data=useMemo(()=>active?{...active,source:active.label||active.source,plan}:null,[active,plan])
 const prefix=scope(plan).replace('/','-')
 async function run(text,fn){
   wait(text);warn('')
   try{await new Promise(resolve=>setTimeout(resolve,35));await fn()}
   catch(e){warn(e.message)}finally{wait('')}
 }
 function add(list){
   if(episodes.length+list.length>20)throw Error('当前任务最多保留 20 段，请导出后移除旧记录。')
   change({episodes:[...episodes,...list],policy:null})
   select(episodes.length+list.length-1)
 }
 function edit(list){change({episodes:list,policy:null});select(null);warn('')}
 function capture(){
   if(obstacle)throw Error('请关闭额外障碍物并重新采集，以匹配复测环境。')
   const source=series[0][4]?.mode==='teleop'?'键鼠遥操':'当前仿真'
   add([recording(fromTrace(plan,series),source+' · '+new Date().toLocaleTimeString('zh-CN'))])
 }
 async function train(){
   const mj=await physicsRuntime()
   const model=fit(plan,selected,n)
   const result=rollout(mj,plan,model,wireRoute)
   change({episodes,policy:{model,result,io:JSON.stringify(config.io)}})
   select(null)
 }
 const lock=!!busy||!loaded
 return <main className="deploy learning">
   <Preview {...{data,plan,blocked}} key={view+'-'+episodes.length+'-'+(policy?.model.weights.length||0)}/>
   <aside className="deployPanel">
    <div className="deployTitle"><h1>采集与训练</h1><a href={routeFor(plan,'teleop')}>返回遥操<ArrowUpRight size={16}/></a></div>
    <p>{plan.name} · {plan.title}</p>
    <h2><Database/>示教集 <small>{selected.length} / {episodes.length} 段</small></h2>
    <div className="labButtons">
     <button disabled={lock||series.length<5} onClick={()=>run('保存中',capture)}><Plus/>保存本轮 · {series.length} 帧</button>
     <button disabled={lock} onClick={()=>run('正在运行完整抓放',async()=>add([recording(demo(await physicsRuntime(),plan,wireRoute),'抓放示例')]))}><Plus/>采集完整示例</button>
    </div>
    {!episodes.length&&<p>运行仿真或遥操后，保存至少 5 帧。也可以直接采集完整抓放示例。</p>}
    {episodes.map((e,i)=><div className="episode" key={i}>
      <input type="checkbox" disabled={lock} checked={e.enabled!==false} aria-label={'训练示教 '+(i+1)} onChange={()=>edit(episodes.map(x=>x===e?{...x,enabled:x.enabled===false}:x))}/>
      <button className={active===e?'chosen':''} disabled={lock} onClick={()=>select(i)}>{i+1}　{e.label} <span>{e.frames.length} 帧 · {e.duration.toFixed(1)} s</span></button>
      <button disabled={lock} aria-label={'移除示教 '+(i+1)} onClick={()=>edit(episodes.filter(x=>x!==e))}><Trash2 size={16}/></button>
    </div>)}
    <div className="labButtons thin">
      <button disabled={lock} onClick={()=>input.current.click()}><Upload/>导入示教</button>
      <button disabled={lock||!episodes.length} onClick={()=>save(prefix+'-episodes.json',JSON.stringify({format:'sophi-episodes-v1',scope:scope(plan),episodes}))}><Download/>导出示教集</button>
      <input hidden ref={input} type="file" accept=".json" onChange={e=>{
       const file=e.target.files?.[0];e.target.value=''
       if(file)run('读取中',async()=>{if(file.size>64*1024*1024)throw Error('文件过大，请选择 64 MB 以内的示教集');add(readEpisodes(plan,await file.text()))})
      }}/>
    </div>
    <h2>轨迹模仿学习</h2>
    <p>在本机拟合 18 轴控制目标，随后从初始姿态独立运行 MuJoCo 复测。只选择起点和动作顺序相同的示教。更新示教集后需重新训练。</p>
    <label className="learnResolution">{plan.printing?'时间节点上限 × 8':'时间节点上限'}<select disabled={lock} value={n} onChange={e=>resolution(+e.target.value)}>{[32,64,128,180].map(v=><option key={v}>{v}</option>)}</select></label>
    <button className="button learnRun" disabled={lock||!selected.length||!wireRoute} onClick={()=>run('训练与复测中…',train)}><Play size={16}/>{busy||'训练并复测'}</button>
    {!wireRoute&&<a href={routeFor(plan,'wiring')}>请先修复 I/O 接线 ↗</a>}
    {(error||status)&&<p className="learnError" role="alert">{error||status}</p>}
    {policy&&<>
      <div className="learnStats">
        <b>{policy.result.fault?'碰撞停止':'复测完成'} · 放稳 {policy.result.placed} / {plan.parts.length} 件</b>
        {policy.result.assessment&&<p>{policy.result.assessment.passed==null?'控制实验':policy.result.assessment.passed?'本地任务条件通过':'任务条件未通过 · '+policy.result.assessment.checks.filter(x=>!x[1]).map(x=>x[0]).join('、')} · {policy.result.assessment.scope}</p>}
        <span>{policy.model.fit.samples} 帧 · {policy.model.weights.length} 个节点</span>
        <span>拟合误差 RMS　{policy.model.fit.mm.toFixed(2)} mm　{policy.model.fit.deg.toFixed(2)}°</span>
        <button onClick={()=>select(null)}>查看复测轨迹 ↗</button>
      </div>
      {!fresh&&<p className="learnError">接线已更改，请重新训练并复测。</p>}
      <div className="labButtons">
       <button onClick={()=>save(prefix+'-policy.json',JSON.stringify(policy.model))}><Download/>下载模型</button>
       {fresh&&<a href={routeFor(plan,'deploy')}>ROS 2 本地部署 <ArrowUpRight/></a>}
      </div>
    </>}
    <p>示教保存在当前浏览器。模型按时间开环输出，不学习视觉、外力或设备开关。复测只统计抓放和碰撞，不代表整项作业验收。</p>
   </aside>
 </main>
}
