import {AxisPart} from './HardwarePicker'
import {controllers,nativePin,limitModel} from './fieldIO.js'
import {hosts,gateway} from './hardware.js'
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {CodeXml,ArrowUpRight,ChevronRight,Check,Download,Play,Plug,Unplug,Square,RotateCcw,Terminal,Settings2,Cable,FileCode2,Upload,TriangleAlert} from 'lucide-react'
import {EditorView,basicSetup} from 'codemirror'
import {EditorState} from '@codemirror/state'
import {cpp} from '@codemirror/lang-cpp'
import {python} from '@codemirror/lang-python'
import {oneDark} from '@codemirror/theme-one-dark'
import {boards,BoardSelect} from './arduino'
import {localKey,studioCall} from './qLink'
import {WirePanel} from './wirePanel'
import {defaults,checkIO,generateIO,pins,sides} from './qIO'
import sketch from '../arduino/sketch/sketch.ino'
import mainPy from '../arduino/python/main.py'
import ioPython from '../arduino/python/io_monitor.py'

const orig={sketch,python:mainPy}
const files={sketch:'sketch.ino',python:'main.py',header:'io_config.h',monitor:'io_monitor.py'}
const key=board=>'sophi-q-project-1-'+board
function load(board,wiring){
  try{
    const saved=JSON.parse(localStorage.getItem(key(board)))
    if(saved?.io?.length===2&&typeof saved.sketch==='string'&&typeof saved.python==='string'){
      if(saved.sketch===sketch.replace('void routeIO(const int32_t*) {}\nbool inputsReady() { return true; }\n','').replace('  routeIO(targets);\n','').replace('  if (playing && !inputsReady()) playing = false;\n','').replace('playing = inputsReady();','playing = true;'))saved.sketch=sketch
      return saved
    }
  }catch{}
  return {...orig,io:defaults(wiring)}
}
function Editor({doc,name,readOnly,edit}){
  const parent=useRef(),change=useRef()
  change.current=edit
  useLayoutEffect(()=>{
    const view=new EditorView({doc,parent:parent.current,extensions:[basicSetup,oneDark,
      name.endsWith('.py')?python():cpp(),EditorState.readOnly.of(readOnly),
      EditorView.contentAttributes.of({'aria-label':name+' 编辑器',spellcheck:'false'}),
      EditorView.updateListener.of(update=>{if(update.docChanged)change.current(update.state.doc.toString())})]})
    return ()=>view.destroy()
  },[name,readOnly,readOnly?doc:''])
  return <div className="editorArea" ref={parent}/>
}
function Field({title,id,row,items,patch,number=false}){
  if(items&&row[id]===''&&items[0]!=='')items=[['','未接线'],...items]
  const props={"aria-label":title,value:row[id],onChange:e=>patch({[id]:number?Number(e.target.value):e.target.value})}
  return <label><span>{title}</span>{items?<select {...props}>
    {items.map(item=>Array.isArray(item)?<option key={item[0]} value={item[0]}>{item[1]}</option>:<option key={item}>{item}</option>)}
  </select>:<input {...props} type={number?'number':'text'} autoComplete="off"/>}</label>
}

function Wiring({plan,mcu,io,update,buses,errors,board,connected,preview,selected,setSelected}){
  const [local,setLocal]=useState(0),side=selected??local,choose=setSelected??setLocal
  const r=io[side],both=io.some(v=>['arm','lift','encoder','limit'].some(k=>v[k]!=='off'))
  const patch=p=>update(io.map((v,i)=>i===side?{...v,...p}:v))
  const field=(title,id,items,number)=><Field {...{title,id,items,number,patch,row:r}}/>
  const portOptions=pins.map(n=>[n,nativePin(mcu,n)])
  const channels=[...new Set(['can0','can1','can2','can3',...buses,r.bus,r.liftBus].filter(Boolean))]
  const need=[...new Set(io.flatMap(r=>[r.arm!=='off'&&r.bus,r.lift==='can'&&r.liftBus]).filter(Boolean))].filter(b=>!buses.includes(b))
  return <div className="wiring">
    <div className="qLine"><h2><Cable size={18}/> I/O 硬件</h2>
      <button className="qLink" onClick={()=>{if(!both||confirm('替换两侧当前接线配置？'))update(defaults(!both,plan))}}>{both?'清空配置':'载入双臂示例'}</button>
    </div>
    <div className="seg axisSelect">{sides.map((s,i)=><button key={s} aria-pressed={side===i} onClick={()=>choose(i)}>{s}侧 <small>{io[i].arm==='off'?'':io[i].bus}</small></button>)}</div>
    <div className="ioFields">
      {plan?.key?<AxisPart kind="arm" row={r} patch={patch} side={side}/>:field('机械臂','arm',[['off','未接入'],['rs','reBot B601-RS'],['raw','通用 CAN · 7 轴']])}
      {r.arm!=='off'&&<>
        <div>{field('CAN 通道','bus',channels)}{field('目标速率','rate',[[1000000,'1 Mbps'],[500000,'500 kbps'],[250000,'250 kbps']],true)}</div>
        {field('J1–J6 与夹爪节点 ID','ids')}
      </>}
      {plan?.key?<AxisPart kind="lift" row={r} patch={patch} side={side}/>:field('升降驱动器','lift',[['off','未接入'],['can',r.servo==='ms1'?'SV660C · CANopen':'CANopen · 心跳监测'],['step',r.servo==='ms1'?'SV660P · 脉冲 / 方向':'STEP / DIR · 预留']])}
      {r.lift==='can'&&<div>{field('驱动总线','liftBus',channels)}{field('节点 ID','node',null,true)}</div>}
      {r.lift==='step'&&<div>{field('STEP','step',portOptions)}{field('DIR','dir',portOptions)}</div>}
      {plan?.key?<AxisPart kind="encoder" row={r} patch={patch} side={side}/>:field('编码器','encoder',[['off','未接入'],['ab','增量式 A/B · 1× 计数']])}
      {r.encoder==='ab'&&<div>{field('A 相','a',portOptions)}{field('B 相','b',portOptions)}</div>}
      {plan?.key?<AxisPart kind="limit" row={r} patch={patch} side={side}/>:field('上下限位','limit',[['off','未接入'],['nc','常闭 NC · 高有效'],['no','常开 NO · 低有效']])}
      {r.limit!=='off'&&<div>{field('上限位','upper',portOptions)}{field('下限位','lower',portOptions)}</div>}
    </div>
    {plan?.key&&r.limit!=='off'&&<p>{limitModel(r)} · {r.sensor==='npn'?'棕 VCC 接 24 V，蓝 GND 接现场 0 V，黑 SIGNAL 接隔离 DI。每只自耗 ≤ 10 mA。':'仅 COM 与 NC / NO 两根线。限位接口 1 号脚留空。'}</p>}
    {errors.map((e,i)=><p key={i} role="alert">{e}</p>)}
    {connected&&need.length>0&&<p className="missing">主板未发现 {need.join('、')}，这些通道暂时无法接收数据。</p>}
    {r.arm!=='off'&&<p>{r.arm==='dm'?'达妙 CAN 目标仅用于仿真，需核对固件模式、节点及主站反馈 ID。':r.arm==='rs'?'读取 RobStride 私有协议类型 2 的反馈 ID。':'按标准 CAN 帧 ID 匹配节点。'}速率仅作接线记录，不修改总线。</p>}
    <p>{gateway(board)?'主控通过 USB-CAN 扩展，图中 GPIO 属于 '+controllers[mcu]+'。':board==='unoq'?'UNO Q 可配 USB-CAN，D4/D5 留给板载 CAN。':'VENTUNO Q 可用板载 CAN 端子和 USB-CAN 扩展。'}核对 Linux 通道和实际速率。输入模板读取编码器与限位，不使能电机。</p>
    <button className="qLink" onClick={preview}>查看生成的引脚配置 <ChevronRight size={15}/></button>
  </div>
}

export function QStudio({board,select,writing,legacy,reportDevice,wiring,blocked}){
  const [project,update]=useState(()=>load(board,wiring)),[file,tab]=useState('sketch'),[version,reset]=useState(0)
  const [info,setInfo]=useState({}),[error,warn]=useState(''),[pending,wait]=useState(false)
  const [saved,save]=useState(true),[serial,serialTo]=useState(''),[options,choices]=useState([])
  const active=useRef(true),consoleEl=useRef(),saveKey=key(board)
  const errors=checkIO(project.io,board),device=info.device,connected=device?.board===board,busy=pending||info.state==='busy'
  const header=generateIO(project.io,board),source={...project,header,monitor:ioPython},readOnly=!(file in orig)
  const problem=error||errors[0]||''
  useEffect(()=>{
    try{localStorage.setItem(saveKey,JSON.stringify(project));save(true)}catch{save(false)}
  },[project])
  useEffect(()=>{
    active.current=true
    if(localKey)execute('state')
    return ()=>{active.current=false}
  },[])
  useEffect(()=>{
    if(consoleEl.current)consoleEl.current.scrollTop=consoleEl.current.scrollHeight
  },[info.log?.length,problem])
  function changeProject(next){
    warn('')
    update(next)
    setInfo(prior=>({...prior,state:'idle',log:['已修改草稿，等待编译。']}))
  }
  async function execute(op){
    if(!localKey)return
    const confirmWrite=op==='deploy'||op==='stop'
    if(confirmWrite&&!confirm(op==='deploy'?
      '将当前代码写入 '+boards[board].name+'（'+device.serial+'），替换工作台应用和 MCU 程序并启动。请先保存原程序、核对接线并隔离执行器。确认继续？':
      '停止此主板的 SophiRobot 工作台应用？此操作不是硬件急停。'))return
    warn('');wait(true)
    if(confirmWrite)writing.current=true
    try{
      let result=await studioCall(board,op,{serial:device?.serial||serial,confirmed:confirmWrite,
        ...(['verify','deploy'].includes(op)?{...project,header}:{})})
      if(result.device&&result.device.board!==board){select(result.device.board);return}
      if(result.choose){choices(result.choose);serialTo(result.choose[0]);return}
      if(op==='state'&&result.state!=='busy'&&(!result.device||result.board!==board))result={...result,state:'idle',log:[]}
      while(active.current){
        setInfo(result)
        reportDevice(result.device)
        if(result.state!=='busy')break
        if(result.op!=='verify')writing.current=true
        await new Promise(resolve=>setTimeout(resolve,600))
        result=await studioCall(board,'state')
      }
      if(op==='disconnect'){serialTo('');choices([])}
    }catch(e){warn(e instanceof TypeError?'本机服务连接中断，请检查启动窗口并刷新。':e.message)}
    finally{if(active.current){wait(false);writing.current=false}}
  }
  const log=info.log?.join('\n')||'选择主板即可仅编译。通过 USB 连接后可烧录，并在主板控制页读取反馈。'
  if(wiring){
    const openCode=()=>{tab('header');location.hash='flash'}
    return <WirePanel {...{board,select,device,busy,errors,openCode,blocked}} io={project.io} update={io=>changeProject({...project,io})}
      renderFields={(change,selected,setSelected)=><Wiring io={project.io} update={change} buses={device?.buses||[]} {...{selected,setSelected,errors,board,connected}} preview={openCode}/>}/>
  }
  return <main className="studio">
    <section className="ide">
      <div className="ideHeading">
        <h1><CodeXml size={22}/> 双臂错层取放 <small>P03-B</small></h1>
        <div className="ideActions">
          {localKey?<><button className="outline" disabled={busy||!!errors.length} onClick={()=>execute('verify')}><Check/>仅编译</button>
            <button className="button" disabled={!connected||busy||!!errors.length} onClick={()=>execute('deploy')}><Play fill="currentColor"/>编译、烧录并运行</button></>:
            <a className="button" href="http://127.0.0.1:8765/#flash">打开本机编程工作台 <ArrowUpRight/></a>}
        </div>
      </div>
      <div className="fileBar">{Object.entries(files).map(([id,label])=>
        <button key={id} onClick={()=>tab(id)} aria-pressed={file===id}>{label}</button>)}
      </div>
      <Editor key={version} doc={source[file]} name={files[file]} readOnly={readOnly||busy} edit={v=>changeProject({...project,[file]:v})}/>
      <div className="editorFoot"><span>{readOnly?'自动生成或随项目提供 · 只读':saved?'已保存在本机浏览器':'本机存储不可用'}</span>
        {!readOnly&&<button disabled={busy} onClick={()=>{if(confirm('恢复 '+files[file]+' 的模板内容？')){changeProject({...project,[file]:orig[file]});reset(version+1)}}}><RotateCcw size={14}/>恢复当前文件</button>}
      </div>
      <div className="consoleTop"><b><Terminal size={17}/>输出</b><span className={'result '+(problem?'error':info.state||'')}>
        {problem?'需处理':busy?'执行中':info.state==='ok'?'已完成':info.state==='error'?'失败':localKey?'就绪':'离线编辑'}</span>
        {info.usb&&<a href="#device">读取主板反馈 <ChevronRight size={15}/></a>}
      </div>
      <pre role="log" ref={consoleEl} className="consoleLog">{problem||(localKey?log:'双击项目中的「启动 Arduino 工作台.command」，在打开的本机网页上编辑和烧录。离线页与本机页的草稿分别保存。')}</pre>
    </section>
    <aside className="studioSide">
      <div className="qLine"><h2><Settings2 size={18}/> 主板与连接</h2>
        <button className="qLink" disabled={busy} onClick={legacy}>ESP32 烧录 <ChevronRight size={14}/></button></div>
      <BoardSelect {...{board,select}} disabled={!!device||busy}/>
      {localKey?<div className="connectBar">
        {options.length>0&&!device?<select aria-label="USB 序列号" value={serial} onChange={e=>serialTo(e.target.value)}>{options.map(s=><option key={s}>{s}</option>)}</select>:
        <span className="status"><i className={device?'live':''}/>{device?device.serial:info.adb===false?'未安装 ADB':'USB-C · ADB'}</span>}
        <button className={device?'outline':'button'} disabled={busy} onClick={()=>execute(device?'disconnect':'connect')}>{device?<><Unplug/>断开</>:<><Plug/>连接主板</>}</button>
      </div>:<p>通过本机网页连接 USB，无需导入 App Lab。</p>}
      {error&&!device&&<p role="alert">{error}</p>}
      {board==='ventunoq'&&<p>VENTUNO Q 需独立供电。</p>}
      {connected&&<div className="onlineLinks"><span>{device.buses.join(' · ')||'未发现 CAN 通道'}</span><button disabled={busy} onClick={()=>execute('stop')}><Square size={13}/>停止应用</button></div>}
      <a className="outline studioWires" href="#wiring/arduino"><Cable/>打开可视化接线图 <ChevronRight/></a>
      <fieldset disabled={busy}><Wiring io={project.io} update={io=>changeProject({...project,io})} buses={device?.buses||[]} errors={errors} board={board} connected={connected} preview={()=>tab('header')}/></fieldset>
      <details><summary>更多选项</summary>
        <p>首次启动需完成主板初始设置。烧录使用板端 Arduino App CLI，成功后可在「主板控制」启动轨迹。备用包只含原始模板。</p>
        <a className="qLink" download={boards[board].file} href={'./apps/'+boards[board].file}><Download size={15}/>下载 App Lab 原始模板</a>
      </details>
    </aside>
  </main>
}

// Station projects have their own wiring and never target the base machine firmware.
export function StationIO({board,select,plan,io,update,blocked,shared,obstacle,kit,updateKit,config}){
  const dialog=useRef(),[visible,setVisible]=useState(false)
  const {io:{errors,hardware},header,sketch}=config
  const openCode=()=>{shared.pause(true);setVisible(true);dialog.current.showModal()}
  return <>
    <WirePanel {...{plan,board,select,io,errors,openCode,update,shared,obstacle,kit,updateKit,config}} blocked={blocked||visible}
      renderFields={(change,selected,setSelected)=><Wiring {...{plan,io,board,selected,setSelected,errors}} mcu={hardware.mcu} buses={[]} update={change} preview={openCode}/>}/>
    <dialog ref={dialog} onClose={()=>setVisible(false)} className="ioPreview">
      <div className="content"><div className="dialogTop"><h2>{plan.name} · {hosts[board].name}{gateway(board)?' · '+hardware.ioBoard:''} 控制程序</h2>
        <button onClick={()=>dialog.current.close()}>关闭</button></div>
        <p>{errors[0]||'由当前接线生成，仅映射输入和控制目标，不向执行器发指令。'}</p>
        {sketch&&<p>ESP32-S3 · Arduino-ESP32，启用 USB CDC On Boot。串口每 20 ms 输出左右各三列，依次为计数、上限、下限。仅供输入联调。</p>}
        {errors.length?<p role="alert">请完成接线并排除冲突，程序会自动更新。</p>:<pre>{sketch||header}</pre>}
        <div className="ioDownloads">
        {sketch&&<a className="button" download="sophi_motion.ino" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(sketch)}><Download/>下载 ESP32 程序</a>}
        {!errors.length&&<a className="button" download="io_config.h" href={'data:text/plain;charset=utf-8,'+encodeURIComponent(header)}><Download/>下载 io_config.h</a>}
        </div>
      </div>
    </dialog>
  </>
}
