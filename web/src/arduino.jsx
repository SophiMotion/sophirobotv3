import React,{useEffect,useState,useRef} from 'react'
import {ArrowRight,ArrowUpRight,Check,CodeXml,Cpu,Download,Pause,Play,Plug,RotateCcw,Unplug,X} from 'lucide-react'
import {commandAt,duration,phases} from './cell'
import {readPose} from './model'
import {studioRequest,studioCall,localKey} from './qLink'
import sketch from '../arduino/sketch/sketch.ino'
import service from '../arduino/python/main.py'
import profile from '../arduino/sketch/sketch.yaml'

export const boards={
  unoq:{name:'UNO Q',chip:'QRB2210',mcu:'STM32U585',os:'Debian',file:'sophi-uno-q.zip'},
  ventunoq:{name:'VENTUNO Q',chip:'QCS8275',mcu:'STM32H5F5',os:'Ubuntu',file:'sophi-ventuno-q.zip'}
}
export const embedded=document.querySelector('meta[name="sophi-board"]')?.content
export function initialBoard(){
  if(embedded)return embedded
  try{if(localStorage.getItem('p03-q')==='ventunoq')return 'ventunoq'}catch{}
  return 'unoq'
}

export function BoardSelect({board,select,disabled}){
  return <div className="qBoards" role="group" aria-label="Arduino 主板">
    {Object.entries(boards).map(([id,b])=><button key={id} aria-pressed={board===id}
      disabled={disabled||!!embedded} onClick={()=>select(id)}>
      <span><Cpu size={19}/>{b.name}{board===id&&<Check size={16}/>}</span>
      <small>{b.os} · {b.chip}</small>
      <small>{b.mcu}</small>
    </button>)}
  </div>
}

const sourceFiles={'sketch.ino':sketch,'main.py':service,'sketch.yaml':profile}
function SourceView({name}){
  const dialog=useRef(null)
  const [file,select]=useState('sketch.ino')
  return <>
    <button className="outline" onClick={()=>dialog.current.showModal()}><CodeXml/>查看源码</button>
    <dialog ref={dialog} className="qSource" aria-label="程序源码">
      <div className="dialogTop"><h2>{name} · 程序源码</h2>
        <button aria-label="关闭源码" onClick={()=>dialog.current.close()}><X/></button></div>
      <div className="seg">{Object.keys(sourceFiles).map(f=><button key={f} aria-pressed={f===file} onClick={()=>select(f)}>{f}</button>)}</div>
      <pre key={file} tabIndex={0}>{sourceFiles[file]}</pre>
      <p>这里展示主程序和依赖配置。完整项目包含 B 方案轨迹表，可在 App Lab 中编辑。</p>
    </dialog>
  </>
}

function Deploy({board}){
  const b=boards[board]
  return <>
    <div className="qSection"><div className="qLine"><h2>双臂错层取放</h2><span>方案 B · {duration} s</span></div>
      <p>板载 {b.os} 运行 Python 和网页服务，{b.mcu} 生成左右臂 18 轴目标值。</p>
      <div className="qDownload">
        {embedded?<a className="button" href="#device"><Plug/>返回主板控制</a>:
        <a className="button" download={b.file} href={'./apps/'+b.file}><Download/>下载 {b.name} 程序包</a>}
        <SourceView name={b.name}/>
      </div>
    </div>
    <div className="qSection">
      <div className="qLine"><h2>部署步骤</h2><a className="textbtn" href="https://docs.arduino.cc/software/app-lab/apps/manage-apps" target="_blank" rel="noreferrer">App Lab 文档 <ArrowUpRight/></a></div>
      <ol className="qSteps">
        <li><strong>连接 {b.name}</strong><p>{board==='ventunoq'?'先接独立电源，再用 USB-C 连接电脑。':'用支持数据传输的 USB-C 线连接电脑。'}在 Arduino App Lab 中选择主板。</p></li>
        <li><strong>导入并运行</strong><p>导入 {b.file}，点击 Run。首次构建需要联网下载依赖。</p></li>
        <li><strong>配对工作台</strong><p>打开主板 IP 的 7000 端口，输入 Python 控制台显示的配对码。</p></li>
      </ol>
      {!embedded&&<a className="outline" href="#device">我已运行，连接主板 <ArrowRight/></a>}
    </div>
  </>
}

function boardURL(address){
  const value=address.trim()
  try{
    const url=new URL(value.includes('://')?value:'http://'+value)
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error()
    if(!url.port&&url.protocol==='http:')url.port=7000
    return url.origin
  }catch{throw Error('请输入主板 IP 或完整服务地址。')}
}

function Feedback({io}){
  if(!io?.axes)return null
  return <div className="ioFeedback"><strong>I/O 反馈</strong>
    {io.axes.map((v,i)=><div key={i}><b>{i?'右':'左'}侧</b>
      {v.arm&&<span>{v.arm} · 近 3 秒反馈 ID {v.seen?.join(', ')||'无'}</span>}
      {v.ticks!=null&&<span>编码器 {v.ticks} 计数</span>}
      {v.upper!=null&&<span className={v.upper||v.lower?"limitHit":""}>上限 {v.upper?'触发':'未触发'} · 下限 {v.lower?'触发':'未触发'}</span>}
      {'heartbeat' in v&&<span>CANopen 心跳 {v.heartbeat??'未收到'}</span>}
      {!Object.keys(v).length&&<span>未配置轴输入</span>}
    </div>)}
    {Object.entries(io.buses).map(([bus,data])=><div key={bus}><b>{bus}</b><span>{data.error?'接口不可用 · '+data.error:(data.count??0)+' 帧'}</span>
      {data.frame&&<code>{data.frame} · {data.age}s 前</code>}</div>)}
  </div>
}

function Control({board,online,connection,physics,lock}){
  const [usb,setUSB]=useState(false)
  useEffect(()=>{
    if(localKey)studioCall(board,'state').then(d=>setUSB(d.usb&&d.device?.board===board)).catch(()=>{})
  },[board])
  function readUSB(){
    session.current={usb:true}
    setBusy(true);lock(true);report('');send('status')
  }
  const [address,setAddress]=useState(embedded?location.origin:'')
  const [code,setCode]=useState(''),[error,report]=useState(''),[busy,setBusy]=useState(false)
  const [frame,receive]=useState(null),session=useRef(null)
  function disconnect(){
    const active=session.current
    session.current=null
    clearTimeout(active?.timer);active?.request?.abort()
    receive(null);connection(false);lock(false);setBusy(false);setCode('')
  }
  useEffect(()=>disconnect,[])
  async function send(action,s=session.current){
    if(!s)return
    clearTimeout(s.timer)
    s.request?.abort()
    const request=s.request=new AbortController()
    if(action!=='status')setBusy(true)
    const timer=setTimeout(()=>request.abort(),s.usb?6500:5200)
    const current=()=>session.current===s&&s.request===request
    try{
      const result=s.usb?await studioRequest(board,'control',{action},request.signal):await fetch(s.url+'/api/q',{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
        signal:request.signal,body:JSON.stringify({action,code:s.code,board,program:'P03B1'})})
      if(result.status===403)throw Error('配对码不正确，请查看最新一次运行的 Python 控制台。')
      if(result.status===409)throw Error('所选主板与运行中的程序不符，请核对板型。')
      if(result.status===503)throw Error('未收到 STM32 回复，请检查 Sketch 和 Bridge。')
      if(!result.ok)throw Error('主板服务返回 HTTP '+result.status)
      const data=await result.json()
      if(data.error)throw Error(data.error)
      if(!current())return
      const {ms,running,targets}=data
      if(data.board!==board||data.program!=='P03B1'||!Number.isInteger(ms)||ms<0||ms>duration*1000||
        typeof running!=='boolean'||!Array.isArray(targets)||targets.length!==18||
        commandAt(ms/1000).some((v,i)=>!Number.isFinite(targets[i])||Math.abs(targets[i]-v)>.00001))
        throw Error('板端轨迹与本页版本不一致，已断开。请核对并重新烧录程序。')
      receive({ms,running,io:data.io,...readPose({qpos:targets})})
      connection(true);setBusy(false);setCode('')
      s.timer=setTimeout(()=>send('status',s),running?100:650)
    }catch(e){
      if(!current())return
      const networkError=e instanceof TypeError||request.signal.aborted||e instanceof SyntaxError
      disconnect()
      report(networkError?
        '主板服务未响应。检查同一局域网和端口，或直接打开主板上的工作台。':e.message)
    }finally{clearTimeout(timer)}
  }
  function connect(e){
    e.preventDefault()
    try{
      const url=embedded?location.origin:boardURL(address)
      if(!/^[a-f0-9]{12}$/i.test(code.trim()))throw Error('请输入控制台显示的 12 位配对码。')
      report('');setBusy(true);lock(true)
      session.current={url,code:code.trim().toLowerCase()}
      send('status')
    }catch(e){report(e.message)}
  }
  const seconds=(frame?.ms||0)/1000
  const ready=!!physics.sample?.blocks
  useEffect(()=>{if(frame&&ready)physics.seek(seconds)},[seconds,ready,!!frame])
  const phase=phases.filter(p=>p[0]<=seconds).at(-1)
  return frame&&online?<div className="qSection">
    <div className="qLine"><h2>板端轨迹</h2><span className="status"><i className="live"/>{frame.running?'运行中':seconds>=duration?'已完成':seconds?'已暂停':'就绪'}</span></div>
    <div className="missions">{['左肩','右肩'].map((name,i)=><div key={name}>
      <div><b>{name}目标</b></div>
      <strong>{frame.z[i].toFixed(1)} <small>mm</small></strong>
      <small>夹爪 {frame.grip[i].toFixed(1)} mm</small>
    </div>)}</div>
    <div className="phaseLine"><b>{seconds>=duration?'已复位':phase[1]}</b><span>{seconds.toFixed(1)} / {duration} s</span></div>
    <progress max={duration} value={seconds} aria-label="板端轨迹进度"/>
    <div className="qActions">
      <button className="button" disabled={busy} onClick={()=>send(frame.running?'pause':'run')}>{frame.running?<Pause/>:<Play/>}{frame.running?'暂停轨迹':seconds>=duration?'重新运行':seconds?'继续轨迹':'运行轨迹'}</button>
      <button className="outline" disabled={busy} onClick={()=>send('reset')}><RotateCcw/>复位</button>
    </div>
    <p>{ready?'MuJoCo 按板端时钟同步仿真，已入箱 '+physics.sample.blocks.filter(b=>b.placed).length+' / 2。':'MuJoCo 暂不可用。'}断开网页后，正在运行的轨迹仍会执行到结束。</p>
    <Feedback io={frame.io}/>
    <button className="outline" onClick={disconnect}><Unplug/>断开主板</button>
  </div>:<form className="qSection" onSubmit={connect}>
    <div className="qLine"><h2>连接 {boards[board].name}</h2>{!embedded&&<a href="#flash" className="textbtn">编程与烧录 <ArrowRight/></a>}</div>
    {usb&&<button className="button usbRead" type="button" disabled={busy} onClick={readUSB}><Plug/>通过 USB 读取主板</button>}
    {!embedded&&<label>局域网主板地址<input required disabled={busy} autoComplete="off" autoCapitalize="off" value={address} placeholder="192.168.1.20:7000" onChange={e=>setAddress(e.target.value)}/></label>}
    <label>配对码<input required disabled={busy} type="password" autoComplete="off" value={code} placeholder="Python 控制台中的 12 位码" onChange={e=>setCode(e.target.value)}/></label>
    {error&&<p role="alert">{error}</p>}
    <button className="button" disabled={busy}><Plug/>{busy?'正在配对…':'连接主板'}</button>
    <p>{embedded?'当前网页由主板提供。':'USB 部署成功后可直接读取。局域网配对码见板端 Python 控制台。'}仅限可信局域网使用。</p>
  </form>
}

export function Arduino({board,select,tool,physics,online,connection}){
  const [locked,lock]=useState(false)
  return <section className="qPanel">
    <div className="qLine"><h1>{tool==='flash'?'Arduino 程序部署':'Arduino 主板控制'}</h1>
      <span className="qBadge">模板不驱动电机</span></div>
    <BoardSelect {...{board,select}} disabled={locked}/>
    {tool==='flash'?<Deploy board={board}/>:<Control key={board} {...{board,physics,online,connection,lock}}/>}
    <div className="qFoot"><span>{physics.failed?'仿真载入失败':!physics.sample?.blocks?'仿真加载中':online?'方案 B · 18 轴目标值':'MuJoCo 预览 · '+physics.sample.time.toFixed(1)+' s'}</span>
      {online?<span>三维姿态来自仿真</span>:<a className="textbtn" href="#pick"><Play/>播放离线演示</a>}</div>
  </section>
}
