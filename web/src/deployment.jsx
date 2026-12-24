import {motorTrial} from './motorTrial'
import {compareMotor} from './hardware'
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Play,Pause,RotateCcw,Download,Box,Cable,Upload,Check,ChevronRight,Copy,X,Database,ArrowUpRight,FolderArchive,Terminal} from 'lucide-react'
import {init,plans} from './params'
import {mjcf} from './model'
import {createViewer} from './machine'
import {physicsRuntime} from './physics'
import {robotDescription,bindings,verifyBinding} from './urdf'
import {fromTrace,demo,poseAt,importRecording,jsonLines,encodeBag} from './dataset'
import {wireController} from './terminals'
import {routeFor} from './stations'
import {folderName,previewPath,localCommands,archive,workspace} from './rosFiles'

// The selected parent stays untouched except for a new, dedicated workspace.
async function writeFolder(data){
  const parent=await window.showDirectoryPicker({mode:'readwrite'})
  const folder=folderName(data.plan)
  for await(const name of parent.keys()){
    if(name.toLowerCase()===folder)throw Error('该目录已包含 '+folder+'，请选择其他目录。原工程未改动。')
  }
  const files=await workspace(data)
  const root=await parent.getDirectoryHandle(folder,{create:true})
  for(const [path,bytes] of Object.entries(files)){
    const parts=path.split('/'),file=parts.pop()
    let dir=root
    for(const part of parts)dir=await dir.getDirectoryHandle(part,{create:true})
    const handle=await dir.getFileHandle(file,{create:true})
    const stream=await handle.createWritable()
    try{await stream.write(bytes);await stream.close()}
    catch(e){await stream.abort().catch(()=>{});throw e}
  }
  return parent.name+'/'+folder
}
export function save(name,body){
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([body],{type:'application/octet-stream'}))
  a.href=url;a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),20000)
}
function Timeline({data,index,seek}){
  const traces=useMemo(()=>{
    if(!data)return []
    const stride=Math.max(1,Math.floor(data.frames.length/960))
    return [0,9].map(axis=>data.frames.flatMap(({msg,time},i)=>i%stride&&i!==data.frames.length-1?[]:
      [(time/data.duration*1000).toFixed(2)+','+(65-msg.position[axis]*100/(data.plan.scale??1)).toFixed(2)]).join(' '))
  },[data])
  const percent=data?data.frames[index].time/data.duration*100:0
  return <div className="bagChart">
    <svg viewBox="0 0 1000 70" preserveAspectRatio="none" aria-label="双肩高度曲线">
      {[5,35,65].map(y=><path key={y} stroke="#e3e9f2" d={'M0 '+y+'h1000'}/>)}
      {traces.map((pts,i)=><polyline key={i} points={pts} stroke={i?'#ef8529':'#1653ea'} fill="none" strokeWidth="2.1" vectorEffect="non-scaling-stroke"/>)}
      <path d={'M'+percent*10+' 0v70'} stroke="#30446b" strokeWidth="1.5"/>
    </svg>
    <input type="range" aria-label="记录帧" min="0" disabled={!data} max={(data?.frames.length||1)-1} value={index} onChange={e=>seek(+e.target.value)} style={{'--v':percent+'%'}}/>
  </div>
}
export function Preview({plan,data,blocked}){
  const host=useRef(),view=useRef()
  const [failed,fail]=useState(false),[index,set]=useState(()=>data?.frames[0].scene?Math.floor(data.frames.length*.4):0)
  const [playing,play]=useState(false)
  const frame=data?.frames[index],pose=useMemo(()=>frame?poseAt(frame,plan):init,[frame])
  function seek(i){play(false);set(i)}
  useLayoutEffect(()=>{
    try{view.current=createViewer(host.current,init,plan)}
    catch{fail(true)}
    return()=>view.current?.dispose()
  },[plan])
  useLayoutEffect(()=>view.current?.set({...pose,apart:100,leg:0,obstacle:data?.obstacle},plan),[pose,plan,data])
  useEffect(()=>{
    if(!playing||blocked)return
    let i=index,raf
    const t=performance.now()-frame.time*1000
    const tick=now=>{
      const clock=(now-t)/1000
      while(i<data.frames.length-1&&data.frames[i+1].time<=clock)i++
      set(i)
      if(i===data.frames.length-1)play(false)
      else raf=requestAnimationFrame(tick)
    }
    raf=requestAnimationFrame(tick)
    return()=>cancelAnimationFrame(raf)
  },[playing,blocked,data])
  function toggle(){
    if(!playing&&index===data.frames.length-1)set(0)
    play(!playing)
  }
  return <section className="rosPreview">
    <div className="bagScene">
      <div ref={host} className="canvas"/>
      <div className="bagCaption"><b>{plan.key?plan.name:'P03-'+plan.id}</b><span>{data?.source||'参考姿态'}</span></div>
      <button className="reset" onClick={()=>view.current?.pose(0,0)}><RotateCcw/>重置视角</button>
      {failed&&<p>当前浏览器没有 WebGL 2，仍可检查和导出数据。</p>}
    </div>
    <div className="bagPlayback">
      <div className="bagValues"><b>双肩高度</b>
        {['左','右'].map((s,i)=><span key={s}>{s}肩 {frame?pose.z[i].toFixed(1):'—'} mm</span>)}
        <small>{frame?index+1:0} / {data?.frames.length||0} 帧</small>
      </div>
      <div className="bagPlayer">
        <button className="button" disabled={!frame} onClick={toggle} aria-label={playing?'暂停记录':'播放记录'}>{playing?<Pause/>:<Play fill="currentColor"/>}</button>
        <Timeline {...{data,index,seek}}/>
        <span>{(frame?.time??0).toFixed(2)} s<br/><small>/ {(data?.duration??0).toFixed(2)} s</small></span>
      </div>
    </div>
  </section>
}
function JointSheet({plan,close}){
  const ref=useRef()
  useLayoutEffect(()=>{const d=ref.current;d.showModal();return()=>d.close()},[])
  return <dialog className="bindingSheet" ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="dialogTop"><h2>P03-{plan.id} · URDF 绑定</h2><button aria-label="关闭绑定表" onClick={close}><X/></button></div>
    <p>在三个姿态下对照 URDF 和 MJCF 的关节类型、行程和连杆位姿。导入数据按名称重排，滑台零点对应 {plan.low??840} mm。</p>
    <table><thead><tr><th>序号</th><th>关节名</th><th>子连杆</th><th>本地转轴 / 移动轴</th><th>范围</th></tr></thead>
      <tbody>{bindings(plan).filter(j=>j.axis).map((j,i)=><tr key={j.name}><td>{i+1}</td><td>{j.name}</td><td>{j.child}</td>
        <td>{j.axis.join('　')}</td><td>{j.range.join(' ~ ')} {j.type==='prismatic'?'m':'rad'}</td></tr>)}</tbody></table>
  </dialog>
}

export function Deployment({plan,choose,blocked,series,obstacle,task,config,training}){
  const policy=training?.policy
  const commands=localCommands(plan,config?.io.hardware),hasDemo=!!plan.key||plan.id==="B"
  const prefix=plan.key?plan.key+'-'+(plan.scene?plan.scene.code+'-':''):''
  const [sizing,estimate]=useState(null)
  const [showTable,show]=useState(false),[ok,verified]=useState(false)
  const [error,warn]=useState(''),[external,change]=useState(null),[sample,store]=useState(null)
  const [mode,source]=useState('mj'),[recording,record]=useState(policy?'policy':series.length>1&&!!series[0][4]===task?'current':'demo')
  const [busy,wait]=useState(''),[copied,copy]=useState(false),[saved,note]=useState('')
  const input=useRef(),command=useRef()
  const urdf=useMemo(()=>robotDescription(plan),[plan])
  const current=useMemo(()=>{
    if(series.length<2||!!series[0][4]!==task)return null
    try{return {...fromTrace(plan,series,series[0][4]?.mode==='teleop'?'MuJoCo · 键鼠遥操':'MuJoCo · 本次仿真'),obstacle:task&&obstacle}}
    catch(e){return {invalid:e.message}}
  },[series,plan,obstacle,task])
  // Switching plans replaces the MuJoCo model and clears its previous trace.
  const useCurrent=!hasDemo||(recording==='current'&&!!current)
  const selected=mode==='external'?external:recording==='policy'&&policy?{...policy.result,plan}:useCurrent?current:sample
  const data=useMemo(()=>selected?.invalid||!selected?null:{...selected,...config,sizing,training:mode==='mj'?training:null},[selected,config,training,mode,sizing])
  useEffect(()=>{
    let live=true
    physicsRuntime().then(mj=>{
      if(!live)return
      verifyBinding(mj,plan,urdf,mjcf(plan,hasDemo))
      if(config?.io.hardware&&!config.io.errors.length){
        const h=config.io.hardware,study=motorTrial(mj,plan,config.io.rows)
        estimate({basis:'MuJoCo demo at 500 Hz, simulated actuator plus gravity compensation. Extra static gravity only. Not validated for hardware.',steps:study.steps,
          axes:study.axes.map((a,i)=>a.map((load,j)=>{
            const motor=h.actuators[i].joints[j]
            return motor?{motor,...compareMotor(motor,load,h.parameters,i)}:null
          }))})
      }
      verified(true)
      if(hasDemo)store(demo(mj,plan,config&&!config.io.errors.length?wireController(config.io.rows):null))
    }).catch(e=>{if(live)warn(e.message)})
    return()=>{live=false}
  },[plan,urdf,config])
  function clear(){warn('');note('')}
  async function readFile(e){
    const file=e.target.files?.[0]
    if(!file)return
    e.target.value=''
    clear();change(null);wait('读取数据')
    try{
      if(file.size>32*1024*1024)throw Error('请选择不超过 32 MB 的文件')
      change(importRecording(plan,new Uint8Array(await file.arrayBuffer()),file.name))
    }catch(e){warn(e.message)}finally{wait('')}
  }
  async function download(kind){
    clear();wait('打包中…')
    try{
      if(kind==='folder'){
        const path=await writeFolder(data)
        note('已保存到 '+path+'，请在该目录运行下方命令。')
        return
      }
      if(kind==='zip')save(folderName(plan)+'.zip',archive(await workspace(data),plan))
      if(kind==='mcap')save(prefix+'trial.mcap',await encodeBag(data))
      if(kind==='jsonl')save(prefix+'joint_states.jsonl',jsonLines(data))
      note(kind==='zip'?'已生成工作区，解压后在含 src 的目录运行下方命令。':'已生成 '+kind.toUpperCase()+' 关节数据。')
    }catch(e){if(e.name!=='AbortError')warn(e.message)}finally{wait('')}
  }
  async function copyText(){
    try{await navigator.clipboard.writeText(commands);copy(true);setTimeout(()=>copy(false),2000)}
    catch{
      const r=document.createRange();r.selectNodeContents(command.current)
      const s=window.getSelection();s.removeAllRanges();s.addRange(r)
    }
  }
  const locked=!data||!ok||!!busy,hit=data?.frames.at(-1).scene?.fault
  const prompt=mode==='external'?'导入后可预览与导出':hasDemo?'正在运行 MuJoCo…':'请先记录手动调节轨迹'
  return <main className="deploy">
    <Preview key={mode+recording+plan.id+(data?.source||'')+(data?.frames.length||0)} {...{data,plan}} blocked={blocked||showTable}/>
    <aside className="deployPanel">
      <div className="deployTitle"><h1>本地部署</h1><a href={routeFor(plan,'ros')}>ROS 2 监视 <ArrowUpRight size={16}/></a></div>
      <h2><Cable/>URDF 绑定<button className="bindingReady" onClick={()=>show(true)}>{ok?<><Check/>18 / 18 关节</>:'校验中'}<ChevronRight/></button></h2>
      <div className="robotFile"><Box/><div><b>{plan.key?plan.name:'SophiRobot P03-'+plan.id}</b><span>双升降轴 · 12 个旋转轴 · 4 根夹指</span></div>
        <button disabled={!ok} onClick={()=>save((plan.key||'P03-'+plan.id)+'.urdf',urdf)}><Download/>URDF</button></div>
      <h2><Database/>仿真数据</h2>
      <div className="seg sources">{[['mj','MuJoCo'],['external','Isaac Sim']].map(([k,label])=>
        <button key={k} disabled={!!busy} aria-pressed={mode===k} onClick={()=>{source(k);clear()}}>{label}</button>)}</div>
      {mode==='mj'?<>
        {hasDemo?<select className="traceSource" aria-label="轨迹来源" disabled={!!busy} value={recording==='policy'&&policy?'policy':useCurrent?'current':'demo'} onChange={e=>{clear();record(e.target.value)}}>
           {policy&&<option value="policy">模型复测 · 放稳 {policy.result.placed}/{plan.parts.length} 件</option>}
          <option value="demo">完整示例 · {plan.title||'双臂错层取放'}</option>
          <option disabled={!current} value="current">{current?(series[0][4]?.mode==='teleop'?'键鼠遥操 · ':'本次仿真 · ')+series.length+' 帧':'本次仿真 · 尚未记录'}</option>
        </select>:<div className="switchPlan"><a href="#sim">录制 A 方案动作</a><button onClick={()=>choose(plans[1])}>切换到 B 方案示例</button></div>}
      </>:<div className="isaacInput">
        <p>在 Isaac Sim 中导入上方 URDF 并固定基座。开启 ROS 2 Bridge，将 18 轴 JointState 发布到 /isaac/joint_states，使用仿真时间。</p>
        <code>ros2 bag record -s mcap -o isaac_trial /isaac/joint_states</code>
        <input ref={input} hidden type="file" accept=".jsonl,.mcap" onChange={readFile}/>
        <button className="outline" disabled={!!busy} onClick={()=>input.current.click()}><Upload/>导入 MCAP / JSONL</button>
        <small>单个 JointState 话题 · 未压缩 · 最多 32 MB / 30000 帧</small>
      </div>}
      {data?<div className="bagFacts"><b>{data.frames.length} 帧</b><span>{+data.duration.toFixed(3)} 秒</span><span>均值 {+((data.frames.length-1)/data.duration).toFixed(2)} Hz</span></div>:
        <p>{selected?.invalid||prompt}</p>}
      {hit&&<p className="exportWarning">包含碰撞停止记录 · {hit.join(' 与 ')}</p>}
      <h2><FolderArchive/>ROS 2 工作区
        {window.showDirectoryPicker&&<button disabled={locked} onClick={()=>download('folder')}>保存到本机目录 <ChevronRight/></button>}
      </h2>
      {config&&<p className="ioSummary"><a href={routeFor(plan,'wiring')}>{config.io.hardware.host.name} · {config.io.errors.length?'接线待完善':'I/O 配置已同步'}</a><br/>{plan.topic}</p>}
      <p>包含 URDF、MCAP、JointState JSONL 和 RViz 启动配置。{data?.frames[0].scene?'另含 MJCF、控制目标和物块位姿。':''}</p>
      {data?.training?.policy&&<p>附带模型、示教集和复测结果。可用以下命令离线验证模型。</p>}
      {data?.training?.policy&&<code>python3 {previewPath(plan)} --check</code>}
      {config?.io.hardware&&<>
        <p>主控与传感器接口见 hardware.json。{sizing?'附带示例工况的逐轴选型报告。':''}可在工程根目录核对配置。</p>
        <code>python3 {previewPath(plan).replace('policy_preview.py','host_check.py')} --config-only</code>
      </>}
      <div className="bagExports">
        <button className="button" disabled={locked} onClick={()=>download('zip')}><Download/>{busy||'导出 ROS 2 工程'}</button>
        <button className="outline" disabled={locked} onClick={()=>download('mcap')}>MCAP</button>
        <button className="outline" disabled={locked} onClick={()=>download('jsonl')}>JSONL</button>
      </div>
      {error&&<p className="exportWarning" role="alert">{error}</p>}
      {saved&&<p className="exportDone" role="status">{saved}</p>}
      <h2><Terminal/>本地回放<button className="copyRos" onClick={copyText}>{copied?<Check/>:<Copy/>}{copied?'已复制':'复制命令'}</button></h2>
      <p>在含 src 的工作区目录运行。在{config?.io.hardware.rosTarget||'本地主机'}使用 ROS 2 {config?.io.hardware.rosDistro==='humble'?'Humble':'Jazzy'} 和独立仿真域，回放只发布状态，不控制电机。</p>
      <pre ref={command}>{commands}</pre>
    </aside>
    {showTable&&<JointSheet plan={plan} close={()=>show(false)}/>}
  </main>
}
