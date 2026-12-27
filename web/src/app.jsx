import {hosts,kitKey,storedKit} from './hardware.js'
import React,{useState,useEffect,useRef,useLayoutEffect} from 'react'
import {Gamepad2,Camera} from 'lucide-react'
import {TeleopHandles,TeleopPanel} from './teleopPanel'
import {Studio} from './studio/Studio'
import {studioHome} from './studio/catalog'
import {Wiki,WikiExport} from './wiki/Wiki'
import {Workflow} from './workflow/Workflow'
import {Training,useTraining} from './training'
import {TaskPanel} from './taskPanel'
import {getScene} from './playground.js'
import {Playground} from './playground.jsx'
import {WorkbenchSwitches,ModelPicker,ScenePicker} from './WorkbenchPickers'
import {Deployment} from './deployment'
import {CodeXml,Network,Cable,HardDriveDownload} from 'lucide-react'
import {parts,bin,blockSize} from './cell'
import {usePhysics,Instruments,TrialPanel} from './physics'
import {Device,Ros} from './connections'
import {Flash} from './flash'
import {stations,stationByKey,stationFor,routeFor} from './stations'
import {ioKey,savedIO,wiringConfig} from './qIO'
import {wireController} from './terminals'
import {QStudio,StationIO} from './qStudio'
import {Arduino,boards,initialBoard,embedded} from './arduino'
import {createRoot} from 'react-dom/client'
import {Download,Maximize2,Minimize2,Box,ArrowUpRight,ArrowRight,ArrowLeft,ChevronLeft,ChevronRight,ZoomIn,X,RotateCcw,Pause,Play,Settings2,Layers,ShieldCheck,Cpu,MoveVertical,Focus,GraduationCap,Waypoints,ChartNoAxesColumn,FileDown,ChevronDown,Check,Cog,Boxes,FlaskConical,ScanLine,CircleHelp,Unplug,BookOpen,Database} from 'lucide-react'
import {P,plans,init,hanging,poses,setHeight,exportState} from './params'
import {createViewer} from './machine'
import {pages,sections} from './reviews'
import {drawing} from './interface'
const diagrams=plans.map(plan=>URL.createObjectURL(new Blob([drawing(plan)],{type:'image/svg+xml;charset=utf-8'})))
const routes=['design','sim','roadmap','markets','assembly','device','flash','ros','pick','wiring','deploy','playground','teleop','train','workflow','studio','wiki']
const navigation={design:'整机设计',workflow:'工作流编排',sim:'工作台',studio:'SophiStudio',wiki:'Wiki'}
const pageTitles={...navigation,markets:'应用',playground:'仿真库'}
// file:// treats sibling paths as opaque origins. Local Blob URLs preserve downloads.
import mainRender from '../assets/SophiRobot-V2.png'
import carriage from '../assets/lift.png'
import baseRender from '../assets/chassis.png'
import assemblyRender from '../assets/assembly.png'
import rearRender from '../assets/rear.png'
import mainB from '../assets/B/SophiRobot-V2.png'
import liftB from '../assets/B/lift.png'
import assemblyB from '../assets/B/assembly.png'
import rearB from '../assets/B/rear.png'
import report from '../SophiRobot-V2.md'
import workbench from '../WORKBENCH.md'
const guideFile=URL.createObjectURL(new Blob([workbench],{type:'text/markdown;charset=utf-8'}))
const reportFile=URL.createObjectURL(new Blob([report],{type:'text/markdown;charset=utf-8'}))
function png(data){
  // Static hosting uses same-origin asset URLs. Offline App Lab embeds base64.
  if (data.startsWith('./')) return data
  const binary=atob(data), bytes=new Uint8Array(binary.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i)
  return URL.createObjectURL(new Blob([bytes],{type:'image/png'}))
}
import research from '../assets/applications/research.png'
import education from '../assets/applications/education.png'
import industry from '../assets/applications/industry.png'
import care from '../assets/applications/care.png'
const concepts=[research,education,industry,care].map(png)
const conceptNames=['移动式双臂采集平台','桌面双臂实验台','封闭式双臂分拣站','轮椅旁双臂递送助手']
const conceptFiles=stations.map(p=>p.key).map(k=>'SophiRobot-'+k+'.png')
const sharedBase=png(baseRender)
const shots=[[mainRender,carriage,assemblyRender,rearRender],[mainB,liftB,assemblyB,rearB]]
  .map(([main,lift,assembly,rear])=>[png(main),png(lift),sharedBase,png(assembly),png(rear)])
const specSets=plans.map(sections)
const fileSets=plans.map(plan=>['V2','lift','chassis','assembly','rear'].map(s=>'SophiRobot-P03-'+plan.id+'-'+s+'.png'))
const captions=['整机效果','滑台特写','轮式底盘','安装分解','背面走线']
function shotText(plan){
  const b=plan.id==='B'
  return [
    ['一体立柱 · 双臂侧装',b?'同步带藏在立柱两侧，短颈穿过侧罩连接臂座。双臂自然下垂，左右肩座独立升降。':'两套 reBot Arm 分别装在立柱左右侧，沿外置丝杆独立升降。双臂垂放时，夹爪朝下。'],
    [b?'内藏带轮与双导轨':'外置丝杆与双导轨', b?'拆去侧罩，可见带轮、同步带和两条导轨。带夹牵引滑板，短颈穿过侧槽带动外侧法兰。':'每侧一根丝杆驱动滑板，两根导轨上的四个滑块承受偏载。拆去前罩可检查支承与线束。'],
    ['SophiCore 轮式底盘','从车底看，前部两轮差速驱动，后部全向轮支撑。两种方案共用这套底盘和横梁。'],
    [plan.adapter+'与臂座',b?'短颈连接滑板与外侧法兰。原装底板竖向贴合，四组压紧件沿水平方向拧入法兰。':'转接板直接贴合滑板。四组压紧件跨过原装底板的 U 形槽，首关节轴水平朝外。'],
    ['左右拖链独立随动','背面看，左肩 1380 mm，右肩 960 mm。两条拖链各自绕过柱后，随对应滑台移动。']
  ]
}
function PlanSwitch({plan,choose}){
  return <div className="planSwitch" role="group" aria-label="侧装方案">
    {plans.map(item=><button key={item.id} aria-pressed={item===plan} onClick={()=>choose(item)}>
      <b>{item.id}</b>{item.name}
    </button>)}
  </div>
}
// Bookmarks to the old standalone roadmap now open the guide over the workbench.
function redirectRoadmap(){
  if(location.hash!=='#roadmap')return ''
  history.replaceState(history.state,'','#sim')
  return 'guide'
}
const initialModal=redirectRoadmap()
function Header({page,show,station,editor}){
  const active=page==='markets'||page==='playground'?'sim':page
  function destination(key){
    if(key==='sim')return routeFor(station||stations[0])
    return '#'+key
  }
  const [full,setFull]=useState(false)
  useEffect(()=>{const f=()=>setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',f);return()=>document.removeEventListener('fullscreenchange',f)},[])
  return <header>
    <a className="logo" href="#design"><img src="assets/brand.svg" alt=""/>SophiMotion</a>
    <nav>{Object.entries(navigation).map(([key,label])=>
      <a key={key} aria-current={active===key?'page':undefined} href={destination(key)}>{label}</a>)}
    </nav>
    <div className="tools">
      {page==='sim'&&<button className="guideTrigger" aria-haspopup="dialog" onClick={()=>show('guide')}><BookOpen/>工作台介绍</button>}
      {page==='studio'?<a className="textbtn" href={studioHome} target="_blank" rel="noopener noreferrer">访问官网<ArrowUpRight/></a>
      :page==='playground'?<a className="textbtn" href="#markets"><Box/>四款机型</a>
      :page==='wiki'?<button onClick={()=>show('wikiExport')}><Download/>导出知识库</button>
      :page==='workflow'?<button onClick={()=>editor.current?.showExport()}><Download/>导出工作流</button>
      :<button className="exportAction" onClick={()=>show('export')}><Download/>导出方案</button>}
    {document.fullscreenEnabled&&<><i/><button aria-label={full?'退出全屏':'全屏'} onClick={()=>full?document.exitFullscreen():document.documentElement.requestFullscreen()}>{full?<Minimize2/>:<Maximize2/>}</button></>}</div>
  </header>
}
function Home({show,setSection,shot,setShot,zoom,plan,choose,imgs}){
  const [title,copy]=shotText(plan)[shot]
  function open(i){setSection(i);show('params')}
  return <main className={'hero slide'+shot}>
    <section className="intro">
      <h1>SophiRobot <em>V2</em></h1>
      <h2>{title}</h2>
      <PlanSwitch {...{plan,choose}}/>
      <p>{copy}</p>
      <div className="row action"><a className="button" href={shot===3?'#assembly':plan.id==='B'?'#pick':'#sim'}>{shot===3?<><Box/>查看三维分解</>:plan.id==='B'?<><Play fill="currentColor"/>播放抓取演示</>:<><Box/>进入工作台</>}</a>
      <button className="textbtn" onClick={()=>open([0,1,2,4,1][shot])}>设计参数 <ArrowUpRight/></button></div>
    </section>
    <div className="visual" onClick={()=>zoom(shot)}>
      <img key={plan.id+shot} src={imgs[shot]} alt={captions[shot]}/>
    </div>
    {!shot&&<div className="leaders">{[['双目视觉头','固定顶梁',0],['侧装滑台','独立行程 600 mm',1],['SophiCore','轮式底盘',2]].map(([a,b,s],i)=>
      <button key={a} className={'leader l'+i} onClick={()=>open(s)}><span className="line"/><b>{a}</b><small>{b}</small></button>)}</div>}
    <section className="gallery">
      <div className="row">{captions.map((cap,i)=><button key={cap} aria-label={cap} title={cap} aria-pressed={shot===i} onClick={()=>setShot(i)}>
        <img alt="" src={imgs[i]}/><span>{cap}</span></button>)}</div>
      <div className="legend"><strong>0{shot+1}</strong> / 05 <b>方案 {plan.id} · {plan.name}</b></div>
    </section>
    <button className="zoom" onClick={()=>zoom(shot)} aria-label="放大查看"><ZoomIn/></button>
  </main>
}
function Range({name,value,onChange,min=0,max=100,step=1,unit='mm',disabled=false}){
  return <label className="range"><span>{name}{name==="左肩"||name==="右肩"?"目标":""}</span><input type="range" aria-label={name} disabled={disabled} value={value} min={min} max={max} step={step} onChange={e=>onChange(+e.target.value)} style={{'--v':(value-min)/(max-min)*100+'%'}}/><b>{value} <small>{unit}</small></b></label>
}
function Preset({index}){
  const l=[28,18,7][index],r=35-l
  return <svg viewBox="0 0 80 46" fill="none" className="preset">
    <path stroke="#79818f" strokeWidth="1.7" d="M34 4v36h12V4zM25 41h30"/>
    <path stroke="currentColor" strokeWidth="1.8" d={'M34 '+l+'L15 '+l+'M46 '+r+'L65 '+r}/>
    <circle cx="15" cy={l} r="5" fill="currentColor"/><circle cx="65" cy={r} r="5" fill="currentColor"/>
  </svg>
}
const modes=['整机','透视外壳','升降细节','安装分解']
function Segments({list,value,onChange,aria}){
  return <div className="seg" aria-label={aria}>{list.map((name,i)=><button key={name} aria-pressed={i===value} onClick={()=>onChange(i)}>{name}</button>)}</div>
}
const tools=[['sim','MuJoCo 仿真',Box],['teleop','键鼠遥操',Gamepad2],['train','采集训练',Database],['wiring','I/O 接线',Cable],['flash','编程与烧录',CodeXml],['device','主板控制',Cpu],['ros','ROS 2',Network],['deploy','本地部署',HardDriveDownload]]
function Sim({tool,autoStart,writing,state,setState,show,blocked,startExploded,setSection,plan,choose}){
  const [apart,setApart]=useState(100)
  const [mode,setMode]=useState(startExploded?3:0),[eye,setEye]=useState(0),[leg,setLeg]=useState(0)
  const [play,setPlay]=useState(false),[refused,fail]=useState(false),[extra,toggle]=useState(false)
  useEffect(()=>{if(blocked)setPlay(false)},[blocked])
  const train=tool==='train',deploy=tool==='deploy'||train
  const training=useTraining(plan)
  const teleop=tool==='teleop'&&!!plan.key
  const [side,select]=useState(0),[pull,changePull]=useState(false)
  const keptMode=useRef(false),wristFrame=useRef()
  const [wrist,watch]=useState(false)
  const manual=teleop||((deploy||tool==='ros')&&keptMode.current)
  useLayoutEffect(()=>{keptMode.current=manual},[manual])
  const sim=tool==='sim'||teleop,panel=useRef(),[feedback,display]=useState(null),[connected,connection]=useState(false)
  const [exercise,setExercise]=useState(!startExploded),[obstacle,changeObstacle]=useState(false),[markers,mark]=useState(false)
  const boardStore=plan.key?'p03-board-'+plan.key:'p03-q'
  const [board,setBoard]=useState(()=>{
    if(!plan.key)return initialBoard()
    try{const saved=localStorage.getItem(boardStore);if(Object.prototype.hasOwnProperty.call(hosts,saved))return saved}catch{}
    return plan.board
  }),[legacy,setLegacy]=useState('')
  const [io,setIO]=useState(()=>plan.key?savedIO(plan,board):null)
  const [kit,loadKit]=useState(()=>plan.key?storedKit(plan,board):null)
  function updateKit(next){
    physics.pause(true);loadKit(next)
    try{localStorage.setItem(kitKey(plan,board),JSON.stringify(next))}catch{}
  }
  function updateIO(rows){
    setIO(rows)
    try{localStorage.setItem(ioKey(plan,board),JSON.stringify(rows))}catch{}
  }
  const config=React.useMemo(()=>plan.key?wiringConfig(plan,board,io,kit):null,[io,board,plan,kit])
  function selectBoard(b){if(plan.key)physics.seek(0);setBoard(b);if(plan.key){setIO(savedIO(plan,b));loadKit(storedKit(plan,b))}try{localStorage.setItem(boardStore,b)}catch{}}
  const [usb,reportDevice]=useState(null)
  useEffect(()=>{if(tool==='wiring')setLegacy('')},[tool])
  const studio=tool==='wiring'||tool==='flash'&&legacy!=='flash'
  const hardware=tool==='flash'||tool==='device',q=hardware&&legacy!==tool&&!studio
  const task=!!plan.key||exercise&&plan.id==='B',cell=sim&&task||q||!!plan.key
  const viewPlan=q?plans[1]:plan,barrier=!q&&!manual&&obstacle
  const wireRoute=React.useMemo(()=>config&&!config.io.errors.length?wireController(io):null,[config,io])
  const learned=training.policy&&training.policy.io===JSON.stringify(config?.io)?training:null
  const evaluation=React.useMemo(()=>learned?.policy.result.frames.map(f=>[f.time,0,0,f.msg,f.scene]),[learned?.policy])
  const wiringLive=plan.key&&studio&&wireRoute
  const physics=usePhysics(viewPlan,state,blocked||(!sim&&!wiringLive)||mode===3,task||q,barrier,wireRoute,false,manual)
  const inPreview=useRef(false)
  useEffect(()=>{
    if(q&&physics.sample?.blocks&&!inPreview.current){
      inPreview.current=true
      physics.seek(7.7)
    }else if(!q&&inPreview.current){
      inPreview.current=false
      if(cell)physics.seek(0)
    }
  },[q,!!physics.sample?.blocks])
  const auto=useRef(autoStart)
  useEffect(()=>{
    if(auto.current&&cell&&physics.sample?.blocks){
      auto.current=false;physics.pause(false)
      history.replaceState(null,'','#sim')
    }
  },[cell,physics.sample])
  function switchScene(next,p=plan){
    setPlay(false);setExercise(next);changeObstacle(false);choose(p)
    snap(0,0);panel.current.scrollTop=0
  }
  const displayed=sim||q?(physics.sample??state):(feedback??(plan.key?physics.sample:null)??init)
  useLayoutEffect(()=>{
    setPlay(false);panel.current.scrollTop=0
    if((!sim||plan.key)&&(task||q))physics.pause(true)
    if(!sim||task)snap(plan.printing?7:teleop&&plan.scene&&plan.key!=='care'?1:0,0)
    changePull(false)
  },[tool,q,plan.printing])
  const el=useRef(),viewer=useRef(),last=useRef(state)
  useLayoutEffect(()=>{
    if(studio||deploy)return
    try{viewer.current=createViewer(el.current,{...last.current,leg,apart},plan);if(startExploded)viewer.current.pose(0,3);else if(plan.printing)viewer.current.pose(7,0);else if(teleop&&plan.scene&&plan.key!=='care')viewer.current.pose(1,0)}
    catch(err){console.warn('WebGL unavailable',err);fail(true)}
    return ()=>{viewer.current?.dispose();viewer.current=null}
  },[studio,deploy])
  useLayoutEffect(()=>{last.current=state;viewer.current?.set({...displayed,wristKit:kit?.wrist,leg,apart,obstacle:barrier,markers},viewPlan)},[displayed,leg,apart,viewPlan,state,markers,barrier,studio,deploy,kit?.wrist])
  useLayoutEffect(()=>{
    viewer.current?.wrist(teleop&&wrist?wristFrame.current:null,side)
  },[side,wrist,teleop,studio,deploy])
  function snap(i=eye,j=mode){if(j>=2)toggle(false);if(j===3){setPlay(false);if(mode!==3)i=0}setEye(i);setMode(j);viewer.current?.pose(i,j)}
  useEffect(()=>{
    if(!play||!sim||physics.paused)return
    let start=performance.now(),raf,from=last.current.z
    const keys=[from,poses[0],poses[1],poses[2],poses[1]]
    function move(t){
      let progress=Math.min(4,(t-start)/2300)
      if(progress<0)progress=0
      const n=Math.min(3,Math.floor(progress)),f=.5-.5*Math.cos(Math.PI*(progress-n))
      const z=keys[n].map((v,i)=>Math.round(v+(keys[n+1][i]-v)*f))
      setState(s=>({...s,z,sync:false}))
      if(progress===4)setPlay(false);else raf=requestAnimationFrame(move)
    }
    raf=requestAnimationFrame(move)
    return()=>cancelAnimationFrame(raf)
  },[play,sim,physics.paused])
  const {z,sync}=state,gap=Math.abs(z[0]-z[1])
  function update(v){setPlay(false);setState({...state,...v})}
  function change(what,v){let next=[...state[what]];next[leg]=v;update({[what]:next})}
  const labels=['左高右低','同高协作','右高左低']
  return <div className={cell?"bench cell":"bench"}>
    <div className="toolBar">
      {(!embedded||plan.key||tool==='sim')&&<WorkbenchSwitches plan={plan} show={show} photos={concepts}/>}
      {tools.filter(([key])=>plan.key?!['flash','device'].includes(key):!['teleop','train'].includes(key)).map(([key,label,Icon])=><a key={key} aria-current={tool===key?'page':undefined} href={routeFor(!plan.key&&key==='wiring'?stations[0]:plan,key)+(key==='wiring'?'/graph':'')}><Icon/>{label}</a>)}
      <span className="status"><i className={(studio?usb?.board===board:connected)?'live':''}/>{studio&&plan.key?hosts[board].name+' · 虚拟接线':studio?boards[board].name+(usb?.board===board?' · USB 已连接':' · 未连接'):q?boards[board].name+(connected?' · Bridge 已连接':' · 未连接'):connected?(tool==='ros'?'ROS 2 已连接':'串口已打开'):deploy?'离线回放':sim?'本地仿真':'硬件未连接'}</span>
    </div>
    {studio&&plan.key&&<StationIO key={board} shared={physics} obstacle={barrier} {...{board,plan,io,blocked,kit,updateKit,config}} update={updateIO} select={selectBoard}/>}
    {studio&&!plan.key&&<QStudio key={board} board={board} wiring={tool==='wiring'} blocked={blocked} select={selectBoard} writing={writing} reportDevice={reportDevice} legacy={()=>setLegacy('flash')}/>}
    {train&&<Training {...{plan,training,wireRoute,blocked,config}} obstacle={barrier} series={physics.trace}/>}
    {deploy&&!train&&(!plan.key||training.loaded)&&<Deployment training={learned||{episodes:training.episodes,policy:null}} config={config} key={plan.id} obstacle={barrier} {...{plan,choose,blocked,task}} series={physics.trace}/>}
    <main className="sim" style={studio||deploy?{display:'none'}:undefined}>
    <div className="scene">
      <div className="canvas" ref={el}/>
      {teleop&&!refused&&wrist&&<div className="wristFrame" ref={wristFrame}><span>{side?'右':'左'}腕 · 合成视角</span><button aria-label="关闭腕部相机" onClick={()=>watch(false)}><X/></button></div>}
      {teleop&&!refused&&<TeleopHandles {...{physics,viewer,side,select,pull}}/>}
      {!refused?<><div className="cam row"><Segments list={cell?plan.printing?['全景','换板','俯视','AMS','头部','左腕','右腕','跟随']:['全景','抓取特写','俯视','侧面']:['透视','正面','侧面','背面']} value={eye} onChange={i=>snap(i,mode)} aria="视角"/>
        <button className="reset" onClick={()=>snap(plan.printing?7:0,mode)}><RotateCcw/>重置视角</button></div>
        <div className="camBottom">{cell?<><Segments list={['有外壳','无外壳']} value={mode} onChange={m=>{setMode(m);viewer.current?.skin(m)}} aria="外壳显示"/>
        {teleop&&<button className="markerToggle" aria-pressed={wrist} onClick={()=>watch(!wrist)}><Camera size={17}/>腕部相机</button>}
        <button className="markerToggle" aria-pressed={markers} onClick={()=>mark(v=>!v)}><Focus size={17}/>接触点</button></>:<Segments list={sim?modes:modes.slice(0,3)} aria="预览方式" value={mode} onChange={i=>snap(eye,i)}/>}</div></>:
        <Fallback z={displayed.z.map(Math.round)} plan={viewPlan} sample={cell?physics.sample:null} obstacle={barrier}/>}
      {cell&&physics.sample?.fault&&<div className="impact" role="alert">碰撞暂停　{physics.sample.fault.join(' · ')}</div>}
    </div>
    <section className="controls" ref={panel}>
      {hardware&&<div className="sceneSwitch"><Segments aria="连接方式" list={['Arduino Q',tool==='device'?'USB 串口':'ESP32 烧录']} value={q?0:1} onChange={v=>{if(!writing.current){setLegacy(v?tool:'');panel.current.scrollTop=0}}}/></div>}
      {!sim&&!q&&!deploy?<div className="sourceTag"><Box/>方案 {plan.id} · {plan.name} <span>{feedback?(tool==='ros'?(connected?'ROS 2 反馈':'仿真回放'):connected?'串口反馈':'本地回环'):'参考姿态'}</span></div>:null}
      {studio||deploy?null:q?<Arduino board={board} select={selectBoard} tool={tool} physics={physics} online={connected} connection={connection}/>:tool==='device'?<Device plan={plan} show={display} connection={connection}/>:tool==='flash'?<Flash connection={connection} writing={writing}/>:tool==='ros'?<Ros plan={plan} policy={learned?.policy} series={evaluation||physics.trace} show={display} connection={connection}/>:<>
      {!plan.key&&<PlanSwitch plan={plan} choose={p=>{if(p!==plan)switchScene(p.id==='B',p)}}/>}
      {plan.id==='B'&&<div className="sceneSwitch"><Segments list={['错层取放','手动调节']} aria="仿真场景" value={task?0:1} onChange={i=>{if(task!==(i===0))switchScene(i===0)}}/></div>}
      {plan.key&&<TaskPanel obstacle={barrier} {...{plan,physics,teleop,side,select,watch,snap,training}}/>}
      {teleop?<TeleopPanel {...{physics,plan,side,select,pull,changePull,blocked}} incomplete={!!config?.io.errors.length}/>:cell?<TrialPanel plan={plan} mode={mode} incomplete={!!config?.io.errors.length} physics={physics} obstacle={obstacle} changeObstacle={changeObstacle} show={show}/>:mode===3&&!refused?<div className="mountPanel">
        <h1>滑台与臂座</h1>
        <p>沿侧向拆分滑板、{plan.adapter}、原装底板和压紧件。可切换左右臂查看。</p>
        <Segments list={['左臂','右臂']} aria="选择托座" value={leg} onChange={setLeg}/>
        <Range name="分解程度" value={apart} unit="%" onChange={setApart}/>
        <div className="ends"><button onClick={()=>setApart(0)}>合拢</button><button onClick={()=>setApart(100)}>完全分解</button></div>
        <button className="textbtn drawingBtn" onClick={()=>{setSection(4);show('params')}}>查看安装尺寸 <ArrowUpRight size={18}/></button>
        <ol>{[
          ['侧壁滑板',`194 × 240 × 16 mm，连接四个滑块和${plan.neck?'同步带夹':'丝杆螺母'}。`],
          [plan.adapter,`${plan.plate.join(' × ')} mm。${plan.neck?'36 mm 短颈穿过侧罩，将滑板连接到外侧法兰。':'贴合滑板外壁，取消水平托板和下方支架。'}`],
          ['原装臂座',`200 × 140 mm 底板竖装，J1 轴水平朝外。安装面距立柱中线 ${plan.faceX} mm。`],
          ['四点压紧','沿侧面法向压紧四个 U 形槽。槽根中心距约 170 × 90 mm，螺栓暂按 M8 布置。']
        ].map(([name,copy],i)=><li key={name}><b>{i+1}</b><div><strong>{name}</strong><p>{copy}</p></div></li>)}</ol>
        <small>尺寸来自网格和设计假设，开孔前需复测槽位、螺纹与工具间隙。</small>
        <button className="textbtn" onClick={()=>snap(0,2)}>查看两侧升降 <ArrowRight size={18}/></button>
      </div>:<>
      <Instruments {...{physics,plan,show}} onPause={()=>setPlay(false)}/>
      <div className="liftSliders">
        {['左肩','右肩'].map((name,i)=><Range key={name} name={name} value={z[i]} min={P.low} max={P.high} onChange={v=>update(setHeight(state,i,v))}/>)}
      </div>
      <button role="switch" aria-checked={sync} className="sync" onClick={()=>update({sync:!sync})}>同步移动 {sync&&<small>保持当前高差</small>}<span/></button>
      <div className="presets">{poses.map(([a,b],i)=><button key={i} aria-pressed={a===z[0]&&b===z[1]} onClick={()=>update({z:[a,b],sync:false})}><Preset index={i}/>{labels[i]}</button>)}</div>
      <div className="delta"><Range name="双肩高差" value={gap} max={P.high-P.low} disabled={sync} onChange={v=>{
        const t=Math.max(P.low,Math.min(Math.round((z[0]+z[1]-v)/2),P.high-v))
        update({z:z[0]>=z[1]?[t+v,t]:[t,t+v]})
      }}/></div>
      <div className="simActions"><button className="button" disabled={physics.paused} onClick={()=>setPlay(!play)}>{play?<Pause/>:<Play fill="currentColor"/>}{play?'暂停演示':'播放错层演示'}</button>
        <button className="outline" onClick={()=>{physics.pause(false);update(init);snap(0,0);setLeg(0)}}><RotateCcw/>重置</button></div>
      {!refused&&<><button className="expandArm" aria-expanded={extra} onClick={()=>{toggle(!extra);if(mode===2)snap(eye,0)}}><Settings2/>机械臂与夹爪<ChevronDown/></button>
      {extra&&<div className="joints">
        <Segments list={['左臂','右臂']} value={leg} onChange={setLeg} aria="调节机械臂"/>
        <Range name="向前摆臂" value={state.turn[leg]} unit="°" max={90} onChange={v=>change('turn',v)}/>
        <Range name="向外展开" value={state.extend[leg]} unit="%" onChange={v=>change('extend',v)}/>
        <Range name="夹爪开度" value={state.grip[leg]} unit="%" onChange={v=>change('grip',v)}/>
        <button className="outline" onClick={()=>update(hanging)}>双臂自然下垂</button>
        <p>首关节绕水平轴前摆，J2–J4 控制外展。恢复下垂时保留两侧肩高和夹爪开度。</p>
      </div>}</>}
      <div className="simFoot"><Box/>{physics.failed?'运动学预览':'18 自由度 · 近似惯量与重力补偿 · 未计算接触'}</div></>}</>}
    </section>
  </main></div>
}
function Fallback({z,plan,sample,obstacle}){
  if(plan.key){
    const color=n=>'#'+n.toString(16).padStart(6,'0')
    const side=plan.key==='care',axis=side?0:1,k=plan.scale
    const width=side?2770*k:2650*k,height=Math.max(plan.high+610*k,plan.high*1.12)
    const left=side?-650*k:-width/2
    const shapes=[...plan.hardware,...plan.fixtures,...(obstacle?[plan.obstruction]:[])]
    return <div className="fallback"><svg viewBox={[left,-height,width,height+50].join(' ')} role="img" aria-label={plan.name+'碰撞体投影'}>
      {shapes.map(({name,pos,size,color:c,kind})=><rect key={name}
        x={(pos[axis]-size[axis]*.5)*1000} y={-(pos[2]+size[2]*.5)*1000}
        width={size[axis]*1000} height={size[2]*1000} fill={color(c)} opacity={kind==='guard'?.12:.86}
        stroke="#697b92" strokeWidth={1.5*k}/>)}
      {sample?.blocks?.map(({pose},i)=>{
        const [x,y]=sample.tips[i],u=side?sample.forward[i]:x,base=side?-42*k:(i?-1:1)*plan.faceX
        return <g key={i}>
          <path d={'M'+base+' '+(-z[i])+'L'+u+' '+(y-60*k)+'v'+60*k} fill="none" stroke="#728297" strokeWidth={46*k}/>
          <rect x={(pose[axis]-plan.size[axis]*.5)*1000} y={-(pose[2]+plan.size[2]*.5)*1000}
            width={plan.size[axis]*1000} height={plan.size[2]*1000} fill={color(plan.hues[i])}/>
        </g>
      })}
    </svg><p>当前未启用 WebGL 2，显示{plan.name}碰撞体投影。</p></div>
  }
  if(sample?.blocks)return <div className="fallback"><svg viewBox="-880 -1880 1760 1880" role="img" aria-label="双臂作业台正视示意">
    <rect x="-310" y="-258" width="620" height="225" rx="30" fill="#526785"/>
    <rect x="-150" y="-1660" width="300" height="1402" fill="#2f405d"/>
    <rect x="-124" y="-1830" width="248" height="109" rx="26"/>
    <rect x="-785" y="-650" width="1570" height="46" fill="#a4adbe"/>
    <rect x="471" y="-846" width="224" height="196" fill="#a4adbe"/>
    <rect x="-357" y="-800" width="240" height="150" fill="#a4adbe"/>
    {obstacle&&<rect x="372" y="-1142" width="80" height="492" fill="#df4328"/>}
    {sample.blocks.slice(0,2).map((b,i)=>{
      const x=b.pose[1]*1000,y=-b.pose[2]*1000,s=i?-1:1,color=i?'#ff7818':'#1053eb',p=parts[i].place
      const [tx,ty]=sample.tips[i]
      return <g key={i}>
        <path d={'M'+(p[1]*1000-bin[1]*500)+' '+(-p[2]*1000-bin[2]*1000)+'v81h228v-81'} fill="none" stroke={color} strokeWidth="10"/>
        <rect x={x-33} y={y-36} width={blockSize[1]*1000} height={blockSize[2]*1000} fill={color} rx="4"/>
        <path d={'M'+s*150+' '+(-z[i])+'H'+s*330+'L'+tx+' '+(ty-70)} stroke="#8490a4" strokeWidth="60" fill="none" strokeLinejoin="round"/>
        {[-1,1].map(k=><rect key={k} x={tx+k*(sample.grip[i]*.5+6)-6} y={ty-70} width="12" height="70"/>)}
      </g>
    })}
  </svg><p>未启用 WebGL 2，显示仿真正视示意。</p></div>
  const half=plan.mastWidth/2
  return <div className="fallback"><svg viewBox="-650 -1900 1300 1960" role="img" aria-label="双臂侧装正视图">
    <rect x="-305" y="-205" width="610" height="170" rx="25" fill="#284bb8"/>
    <rect x={-half} y={-P.bridge} width={half*2} height={P.bridge-205} fill={plan.neck?'#c8d1df':'#47536a'}/>
    <rect x="-116" y={-P.height} width="232" height="125" rx="25"/>
    {z.map((h,i)=><g key={i}>
      <g transform={`scale(${i?-1:1} 1)`}>
        <rect x={half-10} y={-P.railTop} width={plan.neck?12:32} height="960" fill="#8798b8"/>
        <g transform={`translate(0 ${-h})`}>
          <rect x={half} y="-120" width={plan.faceX-half} height="240" fill="#1345ff" rx="6"/>
          <path d={`M${plan.faceX} 0 h145 l27 236 40 235 v200`} stroke="#566788" strokeWidth="65" fill="none" strokeLinejoin="round"/>
          <path d={`M${plan.faceX+142} 670h140 m-110 0 l30 106 m50 -106 l-30 106`} stroke="#263856" strokeWidth="26" fill="none"/>
        </g>
      </g>
      <text x={i?-370:370} y={-h-95} fontSize="56" textAnchor="middle">{i?'R':'L'} {h}</text>
    </g>)}</svg><p>当前浏览器未启用 WebGL 2，显示双轴正视示意。</p></div>
}
const icons=[Cog,Layers,ShieldCheck,Cpu,Database,Waypoints,MoveVertical,FlaskConical,ChartNoAxesColumn,Unplug,ScanLine,GraduationCap,BookOpen,Boxes]
function AppGallery({doc,zoom}){
  return <main className="article applications">
    <h1 className="endmark">{doc.title}</h1><p className="lead">{doc.lead}</p>
    <div className="stationGallery">{stations.map((p,i)=><section key={p.key}>
      <div className="appHead"><a href={routeFor(p)}><small>0{i+1}</small>{p.name}</a>
        <button onClick={()=>zoom(i)} aria-label={'放大'+p.name+'效果图'}><ZoomIn/></button></div>
      <a className="appImage" href={routeFor(p)} aria-label={'进入'+p.name+'工作台'}><img src={concepts[i]} alt={conceptNames[i]}/></a>
      <h2><a href={routeFor(p)}>{conceptNames[i]}</a></h2>
      <p>{p.title} · {p.duration} s</p>
      <div className="appSpec"><span><MoveVertical/>{Math.round(p.high-p.low)} mm 行程</span><span><Cpu/>{boards[p.board].name}</span></div>
      <div className="appLinks"><a className="button" href={routeFor(p)}>进入工作台 <ArrowRight/></a><a href={routeFor(p,'markets')}>设计详情</a></div>
    </section>)}</div>
    <div className="pgInfo"><a href="#teleop/research">键鼠控制本地双臂 <ArrowUpRight/></a><a href="#playground">浏览本地仿真库 <ArrowRight/></a></div>
  </main>
}
function Article({market,zoom,imgs,plan,station,onDone}){
  const area=useRef(null)
  const Container=market?'main':'section'
  const doc=pages(plan)[market?1:0], [idx,setIdx]=useState(market&&station?stations.indexOf(station):0),part=doc.tabs[idx]
  if(market&&!station)return <AppGallery {...{doc,zoom}}/>
  function tab(i){if(market){location.hash=routeFor(stations[i],'markets');return}setIdx(i);area.current.scrollTop=0}
  const next=doc.tabs[idx+1]
  return <Container ref={area} className={market?"article applications":"guideBody"}>
    {market?<><h1 className="endmark">{doc.title}</h1><p className="lead">{doc.lead}</p></>:
      <div className="guideSummary">
        <p>选择仿真场景，运行双臂演示或使用键鼠遥操。采集示教数据后，可在 ROS 2 中回放，并导出本地部署工程。</p>
        <a className="textbtn" href="#markets">机型总览 <ArrowRight/></a>
      </div>}
    <div className="rail">{!market&&<h3>{doc.title}</h3>}{doc.tabs.map(({label},i)=><button key={i} aria-pressed={i===idx} onClick={()=>tab(i)}>0{i+1} {label}</button>)}</div>
    {!market&&<p className="guideGoal">{doc.lead}</p>}
    <div className="spread">
      <button className={market?'plate concept':'plate pic'+part.img} onClick={()=>zoom(part.img)} aria-label="放大效果图">
        <img key={idx} src={imgs[part.img]} alt={market?part.title:captions[part.img]}/>{market&&<small>产品概念图</small>}<span><ZoomIn/></span>
      </button>
      <div className="copy"><h2>{part.title}</h2><p>{part.text}</p>
        {market&&<div className="appLinks"><a className="button" href={routeFor(station)}>进入工作台 <ArrowRight/></a><a href="#markets">全部应用</a></div>}
        <div className="pairs">{part.rows.map(([icon,title,detail])=>{const Icon=icons[icon]
          return <div key={title}><Icon/><b>{title}</b><span>{detail}</span></div>})}</div>
      </div>
    </div>
    <div className="gate"><h3 className="endmark">{part.gate[0]}</h3><p>{part.gate[1]}</p>
      {market?<a href={routeFor(station,part.action[1].slice(1))} className="button">{part.action[0]}<ArrowRight/></a>:<button className="textbtn" onClick={next?()=>tab(idx+1):onDone}>{next?'进入'+next.label:'返回工作台'}<ArrowRight/></button>}</div>
    <div className="extended" key={idx}>{part.notes.map(([title,desc],i)=><details key={title}><summary>{title}<ChevronDown/></summary><div>{desc}</div></details>)}</div>
  </Container>
}
function Modal({title,close,children,cls=''}){
  const dialog=useRef()
  useLayoutEffect(()=>{const d=dialog.current;d.showModal()
    return()=>d.close()},[])
  return <dialog ref={dialog} className={cls} aria-label={title} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
    <div className="content"><div className="dialogTop"><h2>{title}</h2><button aria-label="关闭" onClick={close}><X/></button></div>{children}</div>
  </dialog>
}
function App(){
  const writing=useRef(false),editor=useRef(null)
  const current=()=>!location.hash&&embedded?routes.indexOf('device'):Math.max(0,routes.indexOf(location.hash.slice(1).split('/')[0]))
  const readStation=()=>{
    const tool=routes[current()],plan=stationByKey(location.hash.split('/')[1])
    if(tool==='markets')return plan
    const base=tool==='teleop'||tool==='train'||(tool==='wiring'&&!embedded&&location.hash==='#wiring')?plan||stations[0]:['sim','ros','wiring','deploy'].includes(tool)?plan:undefined
    return base?stationFor(base.key,getScene(location.hash.split('/')[2])):undefined
  }
  const [station,setStation]=useState(readStation)
  const [route,setPage]=useState(current),[modal,show]=useState(initialModal),[shot,setShot]=useState(0),[large,setLarge]=useState(0),[sect,setSection]=useState(0)
  const [hashValue,setHashValue]=useState(location.hash)
  const page=Object.hasOwn(pageTitles,routes[route])?routes[route]:'sim'
  const [state,setState]=useState(init),[runId,restart]=useState(0)
  const [plan,choose]=useState(()=>{
    if(route===8)return plans[1]
    try{return plans.find(p=>p.id===localStorage.getItem('sophi-v2-p03-cell'))||plans[1]}catch{return plans[1]}
  })
  useEffect(()=>{try{localStorage.setItem('sophi-v2-p03-cell',plan.id)}catch{}},[plan])
  const guide=modal==='guide'||modal==='guideZoom'
  // All four application workbenches use the B assembly.
  const reviewPlan=guide&&station?plans[1]:plan
  const index=plans.indexOf(reviewPlan),imgs=shots[index],interfaceFile=diagrams[index]
  const specs=specSets[index],version='P03-'+plan.id,filenames=fileSets[index]
  const zoom=i=>{setLarge(i);show(guide?'guideZoom':'zoom')}
  const gallery=page==='markets'?concepts:imgs,titles=page==='markets'?conceptNames:captions,files=page==='markets'?conceptFiles:filenames
  const cycle=dir=>setLarge(i=>(i+dir+gallery.length)%gallery.length)
  useEffect(()=>{
    function hash(){
      if(writing.current){history.replaceState(null,'','#flash');return}
      const nextModal=redirectRoadmap()
      if(current()===8){choose(plans[1]);restart(i=>i+1)}
      setHashValue(location.hash);const next=readStation()
      if(!['workflow','studio','wiki'].includes(routes[current()]))setStation(old=>next?.key===old?.key&&next?.scene===old?.scene?old:next)
      setPage(current());show(nextModal);window.scrollTo(0,0)
    }
    function warn(e){if(writing.current){e.preventDefault();e.returnValue=''}}
    window.addEventListener('hashchange',hash);window.addEventListener('beforeunload',warn)
    return()=>{window.removeEventListener('hashchange',hash);window.removeEventListener('beforeunload',warn)}
  },[])
  useEffect(()=>{if(page!=='playground')document.title='SophiRobot V2 · '+(['workflow','studio','wiki'].includes(page)?navigation[page]:station?.name||pageTitles[page])+' | SophiMotion'},[page,station])
  useEffect(()=>{
    function key(e){
      const d=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0
      if(!d)return
      if(modal==='zoom'||modal==='guideZoom')cycle(d)
      if(!modal&&page==='design')setShot(s=>(s+d+imgs.length)%imgs.length)
    }
    document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key)
  },[modal,page])
  const close=()=>show(modal==='guideZoom'?'guide':'')
  const tab=specs[sect]
  return <>
    <Header station={station} page={page} show={show} editor={editor}/>
    {modal==='wikiExport'&&<Modal title="导出 Wiki 知识库" cls="wikiExportDialog" close={close}><WikiExport hash={hashValue}/></Modal>}
    {page==='wiki'?<Wiki hash={hashValue}/>:page==='studio'?<Studio hash={hashValue}/>:page==='workflow'?<Workflow editor={editor} hash={hashValue}/>:page==='playground'?<Playground hash={hashValue} photos={concepts}/>:page==='design'?<Home {...{show,setSection,shot,setShot,zoom,plan,choose,imgs}}/>:page==='sim'?<Sim key={station?station.key+(station.scene?.id||''):(route===4?'assembly':runId)} writing={writing} autoStart={route===8} tool={route===4||route===8?'sim':routes[route]} startExploded={route===4} {...{state,setState,show,setSection,plan:station||plan,choose}} blocked={Boolean(modal)}/>:<Article station={station} key={station?.key||page} market={page==='markets'} imgs={gallery} {...{zoom,plan}}/>}
    {modal==='models'&&<Modal title="选择机型" cls="pickerDialog modelPicker" close={close}>
      <ModelPicker station={station} photos={concepts} names={conceptNames} close={close}/>
    </Modal>}
    {modal==='scenes'&&<Modal title="选择仿真场景" cls="pickerDialog scenePicker" close={close}>
      <ScenePicker station={station} close={close}/>
    </Modal>}
    {guide&&<Modal cls="workbenchGuide" title="工作台介绍" close={close}>
      <Article plan={reviewPlan} imgs={gallery} zoom={zoom} onDone={close}/>
    </Modal>}
    {(modal==='zoom'||modal==='guideZoom')&&<Modal cls="lightbox" title={titles[large]+(page==='markets'?' · 产品概念图':' · 方案 '+reviewPlan.id+' '+reviewPlan.name)} close={close}>
      <div className="bigImage"><button aria-label="上一张" onClick={()=>cycle(-1)}><ChevronLeft/></button><img src={gallery[large]} alt={titles[large]}/>
        <button aria-label="下一张" onClick={()=>cycle(1)}><ChevronRight/></button></div>
      <a className="save" href={gallery[large]} download={files[large]}><Download/>下载原图</a></Modal>}
    {modal==='params'&&<Modal title="设计参数" close={close} cls="drawer">
      <div className="rail">{specs.map(({name},i)=><button key={name} aria-pressed={i===sect} onClick={()=>setSection(i)}>{name}</button>)}</div>
      <div className="spec"><h3>{tab.title}</h3><p>{tab.note}</p>
      {sect===4&&<><img className="diagram" src={interfaceFile} alt="原装底板 U 形槽侧视及安装俯视剖面图"/><a className="textbtn" download={'SophiRobot-'+version+'-mount.svg'} href={interfaceFile}><Download size={17}/>下载尺寸示意图</a></>}
      <dl>{tab.list.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p>{tab.end}</p><a href="#roadmap" className="textbtn">查看研发流程 <ArrowRight/></a></div></Modal>}
    {modal==='export'&&station&&<Modal title={station.name+' · 导出'} close={close} cls="saveMenu">
      <a href={routeFor(station)} onClick={close}><div>三维模型与仿真<small>在仿真控制面板下载 GLB、MJCF 和 URDF</small></div><Box/></a>
      <a href={routeFor(station,'deploy')} onClick={close}><div>ROS 2 本地部署<small>关节数据集、模型、I/O 配置和启动工程</small></div><FileDown/></a>
      <a href={concepts[stations.findIndex(p=>p.key===station.key)]} download={conceptFiles[stations.findIndex(p=>p.key===station.key)]}><div>应用效果图<small>{conceptNames[stations.findIndex(p=>p.key===station.key)]}</small></div><Download/></a>
    </Modal>}
    {modal==='export'&&!station&&<Modal title={'导出方案 '+plan.id+' · '+plan.name} close={close} cls="saveMenu">
      {[['整机设计评审稿','Markdown · A、B 双方案与校核',reportFile,'SophiRobot-V2.md'],
        ['工作台接入说明','Markdown · Arduino Q 编程、I/O、串口与 ROS 2',guideFile,'WORKBENCH.md'],
        ['手动调节目标姿态','JSON · 设定值，不含设备或仿真反馈','data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(exportState(state,plan),null,2)),'SophiRobot-'+version+'-pose.json'],
        ...titles.map((name,i)=>[name,page==='markets'?'PNG · 应用概念图':'PNG · '+version+' 装配渲染',gallery[i],files[i]]),
        ['臂座安装尺寸','SVG · 侧视与俯视剖面',interfaceFile,'SophiRobot-'+version+'-mount.svg']
      ].map(([name,desc,url,save])=><a key={name} href={url} download={save}><div>{name}<small>{desc}</small></div><FileDown/></a>)}</Modal>}
    {modal==='help'&&<Modal title={station?station.title:'如何查看双肩运动'} close={close} cls="helpPanel">
    {station?<>
      <p>{station.note}</p><p>肩高 {+station.low.toFixed(1)}–{+station.high.toFixed(1)} mm。{station.items.join('、')}分别由左右臂夹持，提离后在指定位置稳定 0.24 秒才计为完成。</p>
      <p>外壳切换只改变显示。碰撞使用简化几何，插入障碍柱可测试暂停。GLB 保存当前可见场景，MJCF 包含初始物体和关节，完整轨迹随 ROS 2 工程导出。</p>
      <p>{station.ioNote} 仿真尺寸、惯量与动作仅用于设计验证，不用于实机控制。</p>
    </>:<>
      <p>左右以机器人自身为准。正面观察时，机器人左臂位于画面右侧。肩高指滑台中心距地高度，范围为 {P.low}–{P.high} mm。两臂竖贴左右侧面，安装中心与滑板等高。</p>
      <p>B 方案的错层取放使用自由物块、指垫摩擦与简化碰撞体。拖动进度条可定位步骤。加入障碍柱后再次开始，碰撞会自动暂停。外壳切换只改变显示。两指夹持并提离原位后，松开夹爪，物块在目标箱底稳定 0.24 秒才记为入箱。</p>
      <p>手动调节时关闭同步可单独调一侧。开启同步后保留当前高差，一侧达到端点时两轴同时停止。选择预设姿态或播放演示会退出同步。</p>
      <p>滑条为目标值，读数为 MuJoCo 仿真值。模型使用估算惯量与重力补偿，每侧空载移动质量约 15.7 kg。手动调节场景未启用接触。暂停时可先调目标，再继续仿真。</p><p>拖动模型旋转，滚轮或双指缩放。升降细节保留首关节，显示驱动、导轨和侧装臂座。安装分解可单独查看左右臂的固定方式。演示时间经过压缩，不用于评估实际速度、碰撞、负载或制动距离。</p></>}
      <button className="textbtn" onClick={()=>show('guide')}><BookOpen/>工作台介绍与研发流程 <ArrowRight/></button>
    </Modal>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
