import {P} from './params'
import React,{useEffect,useMemo,useRef,useState} from 'react'
import {CircleHelp,Download,Pause,Play,RotateCcw,TriangleAlert} from 'lucide-react'
import loadMujoco from '@mujoco/mujoco'
import wasmBinary from '@mujoco/mujoco/mujoco.wasm'
import {advance,dt,mjcf,readPose,target,jointState,makeTrial} from './model'
import {makeTeleop} from './teleop'
import {stationGLB} from './stationModel'
import {routeFor} from './stations'
import {robotDescription} from './urdf'
import {duration as baseDuration,phases as basePhases,commandAt} from './cell'

let runtime
export const physicsRuntime=()=>runtime??=loadMujoco(typeof wasmBinary==='string'
  ? {locateFile:file=>file.endsWith('.wasm')?new URL(wasmBinary,document.baseURI).href:file}
  : {wasmBinary})
export function usePhysics(plan,state,hold,task=false,obstacle=false,route=null,skip=false,manual=false){
  const [paused,pause]=useState(task),[sample,samplePose]=useState(null)
  const [failed,fail]=useState(false),[series,plot]=useState([]),[speed,rate]=useState(1)
  const source=useMemo(()=>skip?null:mjcf(plan,task,obstacle),[plan,task,obstacle,skip])
  const request=useRef(),control=useRef(null),driver=useRef(null)
  request.current={route,hold:hold||paused,targets:target(state),speed:task?speed:1}
  useEffect(()=>{
    if(skip)return
    let dead=false,model,data,raf
    fail(false);samplePose(null);plot([]);pause(task)
    function dispose(){
      cancelAnimationFrame(raf);control.current=null
      driver.current?.dispose();driver.current=null
      data?.delete();model?.delete();data=model=null
    }
    function stop(e){
      if(dead)return
      console.error(e);dispose();fail(true);samplePose(null);pause(true)
    }
    async function start(){
      const mj=await physicsRuntime()
      if(dead)return
      model=mj.MjModel.from_xml_string(source)
      data=new mj.MjData(model)
      if(manual)driver.current=makeTeleop(mj,model,plan)
      const trial=task?makeTrial(mj,model,data,cmd=>request.current.route?.(cmd)??cmd,plan,driver.current):null
      if(!trial){
        for(const [i,q] of request.current.targets.entries())data.qpos[i]=data.ctrl[i]=q
        mj.mj_forward(model,data)
      }
      const version=mj.mj_versionString(),points=[]
      let t=performance.now(),budget=0,prev='',lastPlot=-1
      function publish(){
        const pose=trial?trial.snapshot():readPose(data),key=trial?pose.time:JSON.stringify(pose)
        if(key!==prev){samplePose({...pose,version});prev=key}
        if(trial){
          if(lastPlot!==trial.history.length){lastPlot=trial.history.length;plot([...trial.history])}
        }else if(data.time-lastPlot>=.098){
          lastPlot=data.time
          points.push([lastPlot,...pose.z,jointState(lastPlot,pose)])
          while(points[0][0]<lastPlot-10)points.shift()
          plot([...points])
        }
      }
      if(trial)control.current=seconds=>{
        pause(true)
        if(manual)trial.reset();else trial.seek(seconds)
        budget=0;t=performance.now()
        points.length=0;lastPlot=-1;prev='';publish()
      }
      function tick(now){
        if(dead)return
        try{
          const {hold,targets,speed}=request.current
          if(!hold&&!document.hidden&&!trial?.stopped)budget+=Math.max(0,Math.min(.16,(now-t)*.001))*speed
          t=now
          if(budget>=dt){
            while(budget>=dt){
              if(trial)trial.step()
              else advance(mj,model,data,targets)
              budget-=dt
              if(trial?.stopped){budget=0;pause(true);break}
            }
            publish()
          }
          raf=requestAnimationFrame(tick)
        }catch(e){stop(e)}
      }
      publish()
      raf=requestAnimationFrame(tick)
    }
    start().catch(stop)
    return ()=>{dead=true;dispose()}
  },[source,skip,manual])
  const act=React.useCallback(action=>{
    if(!driver.current)return
    driver.current.act(action)
    if(action.type!=='release')pause(false)
  },[])
  return {act,paused,pause,source,series:task?series.slice(-101):series,trace:series,sample,failed,speed,rate,seek:t=>control.current?.(t)}
}
export function Readings({z}){
  return <div className="readings">{['左','右'].map((s,i)=><div key={s}>
    <small>{s}臂高度</small><strong>{z?.[i]?.toFixed(1)??'—'}</strong> mm
  </div>)}</div>
}
const refCurve=Array.from({length:180},(_,i)=>{
  const t=i/10,q=commandAt(t)
  return [t,P.low+1000*q[0],P.low+1000*q[9]]
})
function Trace({series,full=false,plan}){
  const low=plan?.low??P.low,high=plan?.high??P.high,end=Math.ceil(plan?.duration??18)
  const curve=useMemo(()=>!plan?.key?refCurve:Array.from({length:Math.round(plan.duration*10)+1},(_,i)=>{
    const t=i/10,q=plan.motion(t)
    return [t,low+1000*q[0],low+1000*q[9]]
  }),[plan])
  const start=full?0:Math.max(0,(series.at(-1)?.[0]??0)-10)
  const x=t=>36+(t-start)*320/(full?end:10)
  const y=v=>8+(high-v)*85/(high-low)
  return <figure className="trace">
    <figcaption>肩高 (mm){full?" · 浅色为目标":""}<span>左肩</span><span>右肩</span></figcaption>
    <svg role="img" aria-label={full?"完整取放轨迹，浅色为目标，实线为仿真反馈":"最近十秒仿真肩高随时间变化"} viewBox="0 0 370 119">
      {[0,1,2,3,4].map(i=>Math.round(high-i*(high-low)/4)).map(n=><g key={n}><path d={'M36 '+y(n)+'H356'}/><text x="29" y={y(n)+4} textAnchor="end">{n}</text></g>)}
      {(full?Array.from({length:7},(_,i)=>Math.round(end*i/6)):[0,2,4,6,8,10]).map((t,i)=><g key={t}><path d={'M'+(x(start+t))+' 8V93'}/><text x={x(start+t)} y="111" textAnchor="middle">{Math.floor(t+start)}{i===(full?6:5)?' s':''}</text></g>)}
      {full&&[1,2].map(j=><polyline className={'planned arm'+j} key={'plan'+j} points={curve.map(p=>[x(p[0]),y(p[j])].join(',')).join(' ')} />)}
      {[1,2].map(j=><polyline key={j} points={series.map(p=>[x(p[0]),y(p[j])].join(',')).join(' ')} />)}
    </svg>
  </figure>
}
export function Instruments({physics,plan,show,onPause}){
  const {paused,pause,sample,series,source,failed}=physics
  return <section className="physics">
    <div className="engine row"><h1>双臂升降</h1>
      <span className="status"><i className={failed?'bad':sample&&!paused?'live':''}/>MuJoCo {failed?'未载入':!sample?'加载中':paused?'已暂停':sample.version}</span>
      <button className="help" title="坐标与行程" aria-label="坐标与行程" onClick={()=>show('help')}><CircleHelp size={18}/></button>
    </div>
    {failed?<p role="alert">仿真载入失败，当前仅显示运动学预览。</p>:<><Readings z={sample?.z}/><Trace series={series}/></>}
    <div className="row engineActions">
      <button className="outline" disabled={!sample} onClick={()=>{onPause();pause(!paused)}}>{paused?<Play/>:<Pause/>}{paused?'继续仿真':'暂停仿真'}</button>
      <a className="textbtn" download={'P03-'+plan.id+'.xml'} href={'data:text/xml;charset=utf-8,'+encodeURIComponent(source)}><Download/>导出 MJCF</a>
    </div>
  </section>
}

export function TrialPanel({physics,obstacle,changeObstacle,show,plan,mode,incomplete}){
  const duration=plan.duration??baseDuration,phases=plan.stages??basePhases
  const urdfLink=useMemo(()=>plan.key?'data:text/xml;charset=utf-8,'+encodeURIComponent(robotDescription(plan)):null,[plan])
  const sceneLink=useMemo(()=>'data:text/xml;charset=utf-8,'+encodeURIComponent(physics.source),[physics.source])
  const [building,build]=useState(false),[error,warn]=useState('')
  async function glb(){
    pause(true);build(true);warn('')
    try{
      const bytes=await stationGLB(plan,{...sample,obstacle},mode)
      const a=document.createElement('a')
      a.download='SophiRobot-'+plan.key+(plan.scene?'-'+plan.scene.code:'')+'.glb'
      a.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}))
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }catch(e){warn(e.message)}finally{build(false)}
  }
  const {sample,paused,pause,speed,rate,seek,source,failed}=physics
  const [cursor,scrub]=useState(null)
  const time=sample?.time??0,at=cursor??time,ready=!!sample?.blocks
  const phase=phases.filter(p=>p[0]<=at).length-1
  const fault=sample?.fault,done=sample?.done
  const count=sample?.blocks?.filter(b=>b.placed).length??0
  const passing=done&&sample.assessment?.passed
  function play(){
    if(done||fault){seek(0);pause(false)}
    else pause(!paused)
  }
  function jump(v){if(!ready)return;seek(v);scrub(null)}
  return <section className="trialPanel">
    <div className="engine row"><h1>{plan.title||'错层抓取与放置'}</h1>
      <span className="status"><i className={failed||fault?'bad':ready?'live':''}/>MuJoCo {failed?'载入失败':ready?sample.version:'加载中'}</span>
      <button className="help" title="演示说明" aria-label="演示说明" onClick={()=>show('help')}><CircleHelp size={18}/></button>
    </div>
    {plan.key&&<p className="stationNote">{plan.note}</p>}
    {incomplete&&<a className="stationWarning" href={routeFor(plan,'wiring')}>接线待完善，当前仅播放模型轨迹。检查 I/O ↗</a>}
    {failed&&<p role="alert">MuJoCo 载入失败。请重新加载页面，或切换到手动调节查看模型。</p>}
    <div className="missions">
      {['左臂','右臂'].map((name,i)=><div key={name}>
        <div><b>{name}</b><span>{plan.printing&&sample?.blocks?plan.workpieceNames[i+(time>=plan.stages[i?9:4][0]?2:0)]+' · '+sample.blocks[i+(time>=plan.stages[i?9:4][0]?2:0)].status:sample?.blocks?.[i].status??'准备中'}</span></div>
        <strong>{sample?.z[i]?.toFixed(1)??'—'} <small>mm</small></strong>
        <small>{plan.routes?.[i]??(i?'桌面 → 高位箱':'高台 → 低位箱')}</small>
      </div>)}
    </div>
    <div className="phaseLine"><b>{fault?'碰撞暂停':done?(sample.assessment?.passed===null?'轨迹结束':passing?'任务完成':'条件未满足'):phases[phase][1]}</b>
      <span>{at.toFixed(1)} / {duration} s</span>
    </div>
    <input type="range" className="timeline" min="0" max={duration} step=".01" aria-label="演示进度" disabled={!ready} value={at}
      style={{'--v':at/duration*100+'%'}}
      onChange={e=>{pause(true);scrub(+e.target.value)}}
      onPointerUp={e=>jump(+e.currentTarget.value)} onPointerCancel={()=>scrub(null)}
      onKeyUp={e=>jump(+e.currentTarget.value)} onBlur={()=>{if(cursor!=null)jump(cursor)}}/>
    <p className="phaseDesc">{fault?fault.join(' 与 ')+' 接触，仿真已停止。':done?'轨迹结束，'+count+(plan.key?' 件物品已放稳。':' 个物块在目标料箱内落稳。'):phases[phase][2]}</p>
    {plan.printing&&<div className="printMilestones" aria-label="查看关键动作">
      {['拉门','取板','立架','装板','开盖','取卷','换卷','关门'].map((label,j)=>{
        const stage=[1,3,4,6,7,8,9,11][j]
        const target=plan.stages[stage][0]+[2,2.7,5.5,3.3,3.9,6.4,6.5,7.5][j]*plan.pace
        return <button type="button" key={label} disabled={!ready} aria-pressed={phase===stage}
          title={'跳至 '+target.toFixed(1)+' s'} onClick={()=>jump(target)}>{label}</button>
      })}
    </div>}
    <div className="transport">
      <button className="button" onClick={play} disabled={!ready}>{paused?<Play fill="currentColor"/>:<Pause/>}{!paused?'暂停演示':done||fault?'重新演示':time>0?'继续演示':'开始演示'}</button>
      <button className="outline" onClick={()=>jump(0)} disabled={!ready}><RotateCcw/>复位</button>
      <select aria-label="播放速度" value={speed} onChange={e=>rate(+e.target.value)}>{[.5,1,1.5,2].map(v=><option key={v} value={v}>{v}×</option>)}</select>
    </div>
    <div className={'contactPanel'+(fault?' hit':'')}>
      <div className="row"><span className="status"><i className={fault?'bad':ready?'live':''}/>{fault?'检测到干涉':ready?'碰撞检测开启':'正在初始化'}</span><b>{plan.key?'已放置':'已入箱'}　{count} / {plan.parts?.length??2}</b></div>
      <div className="contactLine"><span>夹持接触 {sample?.points?.filter(p=>p.kind==='grip').length??0} 点</span><span>支撑接触 {sample?.points?.filter(p=>p.kind==='support').length??0} 点</span></div>
      {sample?.clearance&&<div className="gapLine" title="按运动部件包围球与静态包围盒计算，取本轮最小下界，不代表实际安全距离">最小仿真间距下界　人体 {sample.clearance[0]} mm · 轮椅 {sample.clearance[1]} mm</div>}
      <button className="outline" onClick={()=>{scrub(null);changeObstacle(!obstacle)}} disabled={!ready}>{obstacle?<RotateCcw/>:<TriangleAlert/>}{obstacle?'移除障碍并复位':'添加障碍柱测试碰撞'}</button>
      {obstacle&&<p>{plan.printing?'前门摆动区':'左臂转运路径'}中已放置障碍柱，首次干涉会自动暂停。</p>}
    </div>
    {plan.key&&<div className="stationFiles">
      <button disabled={building||!ready} onClick={glb} title="下载当前可见的三维场景"><Download/>{building?'导出中':'GLB'}</button>
      <a download={plan.key+'.urdf'} href={urdfLink}><Download/>URDF</a>
      <a download={plan.key+(plan.scene?'-'+plan.scene.code:'')+(obstacle?'-obstacle':'')+'.xml'} href={sceneLink}><Download/>MJCF</a>
      <a href={routeFor(plan,'deploy')}>ROS 2 部署 ↗</a>
    </div>}
    {error&&<p role="alert">{error}</p>}
    <Trace series={physics.trace} plan={plan} full/>
    {!plan.key&&<>
    <div className="row taskFoot">
      <a className="textbtn" href="#deploy">部署到 ROS 2</a>
      <span>重力与摩擦 · 简化碰撞体</span>
      <a className="textbtn" download={'P03-B-pick'+(obstacle?'-obstacle':'')+'.xml'} href={'data:text/xml;charset=utf-8,'+encodeURIComponent(source)}><Download/>导出 MJCF</a>
    </div>
    </>}
  </section>
}
