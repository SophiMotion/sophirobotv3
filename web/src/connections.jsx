import {routeFor} from './stations.js'
import React,{useEffect,useState,useRef} from 'react'
import {ArrowDown,ArrowUp,ChevronDown,Plug,Unplug,Square,Radio,Network} from 'lucide-react'
import {P,init,angles} from './params'
import {sides,limits} from './model'
import {Readings} from './physics'

export const serialOK=!!navigator.serial?.requestPort&&window.isSecureContext
export function SerialHelp(){
  return !serialOK&&<p className="warn">此浏览器没有开放 Web Serial。请用桌面版 Chrome 或 Edge 打开本页，必要时从 localhost 或 HTTPS 访问。</p>
}
export function PanelTitle({title,status,live}){
  return <div className="engine row"><h1>{title}</h1><span className="status"><i className={live?'live':''}/>{status}</span></div>
}
function EventLog({lines}){
  return <div className="console"><h3>通信记录</h3><pre>{lines.join('\n')||'尚未收到数据'}</pre></div>
}
const validHeights=z=>Array.isArray(z)&&z.length===2&&z.every(x=>Number.isFinite(x)&&x>=P.low&&x<=P.high)
const isReady=m=>m?.ready===true&&m.homed===true&&m.limit===false&&m.estop===false
const current=m=>m&&performance.now()-m.received<1200
function useFeedback(show,connection){
  const [latest,setLatest]=useState(null),[lines,setLines]=useState([])
  const last=useRef(null)
  function log(text){setLines(old=>[text.slice(0,380),...old].slice(0,8))}
  function receive(frame){
    last.current=frame&&{...frame,received:performance.now()}
    setLatest(last.current)
    show(frame?.pose||null)
  }
  useEffect(()=>{
    const timer=setInterval(()=>{
      if(last.current&&!current(last.current)){
        receive(null);log('反馈超时，已切回参考姿态')
      }
    },150)
    return ()=>{clearInterval(timer);connection(false);show(null)}
  },[])
  return {latest,last,log,lines,receive}
}
const protocol='P03/1'
export function Device({plan,show,connection}){
  const [channel,setChannel]=useState(''),[baud,setBaud]=useState(115200)
  const [error,fail]=useState(''),[armed,enable]=useState(false),[busy,lock]=useState(false)
  const session=useRef(),{latest,last,receive,lines,log}=useFeedback(show,connection)
  const virtual=channel==='loop',open=virtual||channel==='usb',ready=isReady(latest)
  useEffect(()=>{if(!ready)enable(false)},[ready])
  useEffect(()=>()=>{disconnect()},[])
  async function disconnect(){
    const c=session.current
    if(!c)return
    session.current=null
    clearInterval(c.timer)
    receive(null);enable(false);setChannel('');connection(false)
    if(c.reader)await c.reader.cancel().catch(()=>{})
    if(c.pending)await c.pending.catch(()=>{})
    if(c.port)await c.port.close().catch(()=>{})
  }
  function parse(line){
    let m
    try{m=JSON.parse(line)}catch{log('RX '+line);return}
    if(m?.v!==protocol||m.op!=='state'){log('RX '+line);return}
    if(!validHeights(m.z_mm)||m.plan!==plan.id){
      fail('方案或肩高与当前设计不符，反馈已拒绝。');receive(null);enable(false);return
    }
    fail('');receive({...m,pose:{...init,z:m.z_mm}})
    if(!isReady(m))enable(false)
    if(!session.current?.printed){log('RX '+line);session.current.printed=true}
  }
  function loop(){
    const c=session.current={z:[...init.z]}
    function emit(){parse(JSON.stringify({v:protocol,op:'state',plan:plan.id,z_mm:c.z,ready:true,homed:true,limit:false,estop:false}))}
    c.write=m=>{if(m.op==='jog')c.z=m.z_mm;emit()}
    c.timer=setInterval(emit,300)
    setChannel('loop');fail('');log('本地回环已启动，不访问串口');emit()
  }
  async function connect(){
    if(session.current)return
    const c=session.current={}
    setChannel('opening');fail('')
    try{
      const port=await navigator.serial.requestPort()
      if(session.current!==c)return
      await port.open({baudRate:baud})
      if(session.current!==c){await port.close();return}
      c.port=port
      const reader=c.reader=port.readable.getReader(),decoder=new TextDecoder()
      setChannel('usb');connection(true);log('串口打开 · '+baud+' baud')
      let buf=''
      try{
        while(session.current===c){
          const {done,value}=await reader.read()
          if(done||session.current!==c)break
          const split=(buf+decoder.decode(value,{stream:true})).split('\n')
          buf=split.pop()
          if(buf.length>8192)throw Error('串口帧过长，请检查波特率和换行符')
          for(const line of split)if(line.trim())parse(line)
        }
      }finally{reader.releaseLock();c.reader=null}
      if(c===session.current)fail('串口已断开')
    }catch(e){if(c===session.current)fail(e.name==='NotFoundError'?'已取消选择串口':e.message)}
    finally{if(c===session.current)disconnect()}
  }
  async function send(op,i,delta){
    const c=session.current
    if(!c||busy)return
    const m={v:protocol,plan:plan.id,op}
    if(op==='jog'){
      const state=last.current
      if(!armed||!current(state)||!isReady(state)||state.plan!==plan.id)return
      m.z_mm=[...state.z_mm];m.z_mm[i]+=delta
      if(!validHeights(m.z_mm))return
      m.axis=sides[i];enable(false)
    }
    lock(true)
    try{
      if(c.write)c.write(m)
      else{
        const writer=c.port.writable.getWriter()
        try{c.pending=writer.write(new TextEncoder().encode(JSON.stringify(m)+'\n'));await c.pending}
        finally{writer.releaseLock()}
      }
      log('TX '+JSON.stringify(m))
    }catch(e){fail(e.message);disconnect()}
    finally{lock(false)}
  }
  return <div className="portPanel">
    <PanelTitle title="下位机控制" status={virtual?'本地回环':open?'串口已打开':channel?'连接中':'未连接'} live={open&&!virtual}/>
    <SerialHelp/>
    <label className="field">USB 串口 · 波特率<select disabled={!!channel} value={baud} onChange={e=>setBaud(+e.target.value)}>{[9600,57600,115200,230400,460800,921600].map(b=><option key={b}>{b}</option>)}</select></label>
    <div className="inline">{!open?<><button className="button" onClick={connect} disabled={!serialOK||!!channel}><Plug/>连接串口</button>
      <button className="outline" onClick={loop} disabled={!!channel}>本地回环测试</button></>:<>
      <button className="outline" onClick={disconnect}><Unplug/>断开</button><button className="outline" disabled={busy} onClick={()=>send('status')}>读取状态</button></>}</div>
    {error&&<p role="alert">{error}</p>}
    <Readings z={latest?.z_mm}/>
    <div className="separated"><h3>双肩点动 <small>每次 5 mm</small></h3>
      <p>{!latest?'等待 P03/1 状态帧，显示参考姿态。':!ready?'请检查归零、限位、急停与就绪状态。':virtual?'正在使用本地回环，不会发送到设备。':'已归零，设备报告就绪。只映射肩高。'}</p>
      <label className="check"><input type="checkbox" checked={armed} disabled={!ready} onChange={e=>enable(e.target.checked)}/>{virtual?'允许一次模拟点动':'已确认设备与运动空间，允许一次点动'}</label>
      {['左肩','右肩'].map((s,i)=><div key={s} className="jog">{s}{[-5,5].map(d=><button key={d} className="outline" disabled={!armed||!ready||busy||latest.z_mm[i]+d<P.low||latest.z_mm[i]+d>P.high} onClick={()=>send('jog',i,d)}>{d>0?<ArrowUp/>:<ArrowDown/>}{d>0?'上升':'下降'}</button>)}</div>)}
      <button className="outline stop" disabled={!open||busy} onClick={()=>{enable(false);send('stop')}}><Square/>发送停止请求</button>
      <p>先接好独立硬件急停与防坠装置。软件停止依赖链路和固件。离开此页会关闭串口。</p>
    </div>
    <details><summary>串口协议与接线<ChevronDown/></summary><p>电脑 USB 接控制板串口，控制板分别接左右驱动器。核对板卡电平、隔离及接线图。P03/1 为拟定协议，需适配固件。UTF-8 JSON 每行一帧，状态需持续推送。</p><pre>{JSON.stringify({v:protocol,op:'state',plan:plan.id,z_mm:[1380,960],homed:true,ready:true,estop:false,limit:false},null,2)}</pre></details>
    <EventLog lines={lines}/>
  </div>
}

export function fromROS(msg,plan){
  const {name,position}=msg??{}
  if(!Array.isArray(name)||!Array.isArray(position)||name.length!==position.length||new Set(name).size!==name.length)return
  const get=k=>position[name.indexOf(k)]
  const z=sides.map(s=>get('z_'+s))
  if(!z.every(Number.isFinite))return
  const mm=z.map(v=>(plan?.low??P.low)+1000*v)
  if(!mm.every(v=>v>=(plan?.low??P.low)&&v<=(plan?.high??P.high)))return
  let mapped=2
  const q=sides.map((s,i)=>angles(init,i).map((fallback,j)=>{
    const v=get(s+'_joint'+(j+1)),[low,high]=limits[j]
    if(v===undefined)return fallback
    mapped++
    return Number.isFinite(v)&&v>=low&&v<=high?v:NaN
  }))
  if(!q.flat().every(Number.isFinite))return
  const grip=sides.map((s,i)=>{
    const a=get(s+'_joint_left'),b=get(s+'_joint_right')
    if(a===undefined&&b===undefined)return init.grip[i]
    if(![a,b].every(v=>Number.isFinite(v)&&v>=0&&v<=.05*(plan?.scale??1)))return NaN
    mapped+=2
    return (a+b)*1000
  })
  if(!grip.every(Number.isFinite))return
  return {mapped,sourceNames:name,pose:{...init,z:mm,q,grip}}
}
export function Ros({plan,show,connection,series,policy}){
  const [url,setUrl]=useState('ws://localhost:9090'),[topic,setTopic]=useState(plan?.topic||'/joint_states')
  const [status,setStatus]=useState('未连接'),[error,fail]=useState('')
  const [count,setCount]=useState(0),[topics,list]=useState([])
  const socket=useRef(),{latest,receive,lines,log}=useFeedback(show,connection)
  const online=status==='已连接',busy=online||status==='连接中'
  const replay=useRef(),playing=status==='本地回放'
  function play(){
    if(socket.current||!series.length)return
    if(playing){disconnect();return}
    let index=0
    setStatus('本地回放');fail('');setCount(0)
    log('本地 JointState 回放 · 不访问网络')
    function tick(){
      const point=series[index],frame=fromROS(point[3],plan)
      if(!frame){disconnect();fail('仿真帧超出映射范围');return}
      if(point[4]?.objects)frame.pose.blocks=[0,7].map(j=>({pose:point[4].objects.slice(j,j+7)}))
      frame.pose.task=point[4]?.task
      receive(frame);setCount(++index)
      if(index<series.length)replay.current=setTimeout(tick,1000*(series[index][0]-point[0]))
      else replay.current=setTimeout(disconnect,600)
    }
    tick()
  }
  useEffect(()=>()=>disconnect(),[])
  function disconnect(){
    clearTimeout(replay.current)
    const ws=socket.current
    if(!ws){setStatus('未连接');receive(null);return}
    socket.current=null
    if(ws.readyState===1)ws.send(JSON.stringify({op:'unsubscribe',id:'p03',topic:ws.topic}))
    ws.close();receive(null);connection(false);setStatus('未连接');list([])
  }
  function connect(){
    fail('');setCount(0)
    try{
      if(!/^wss?:\/\//.test(url)||!/^\/[a-zA-Z_]\w*(\/[a-zA-Z_]\w*)*$/.test(topic))throw Error('请检查 WebSocket 地址和绝对话题名。')
      const ws=socket.current=new WebSocket(url)
      ws.topic=topic;setStatus('连接中')
      ws.onopen=()=>{
        if(socket.current!==ws)return
        setStatus('已连接');connection(true)
        ws.send(JSON.stringify({op:'subscribe',id:'p03',topic,type:'sensor_msgs/msg/JointState',throttle_rate:50,queue_length:1}))
        log('订阅 '+topic)
      }
      ws.onmessage=e=>{
        if(socket.current!==ws)return
        let m
        try{m=JSON.parse(e.data)}catch{return}
        if(m?.op==='status'&&m.level==='error'){fail(String(m.msg));return}
        if(m?.op==='service_response'&&m.id==='topics'){
          if(Array.isArray(m.values?.topics))list(m.values.topics.filter(x=>typeof x==='string'))
          else fail('rosapi 未返回话题列表')
          return
        }
        if(m?.op!=='publish'||m.topic!==topic)return
        const feedback=fromROS(m.msg,plan)
        if(!feedback){fail('关节名称、单位或范围不符，请核对映射。');receive(null);return}
        fail('');setCount(n=>n+1);receive(feedback)
        if(!ws.seen){ws.seen=true;log('RX '+JSON.stringify(m.msg))}
      }
      ws.onerror=()=>{if(ws===socket.current)fail('无法连接 rosbridge，请核对地址、端口与浏览器权限。')}
      ws.onclose=()=>{if(ws===socket.current){disconnect();log('连接关闭')}}
    }catch(e){fail(e.message);setStatus('未连接')}
  }
  return <div className="portPanel">
    <PanelTitle title="ROS 2 上位机" status={status} live={online}/>
    <a className="outline rosDeploy" href={routeFor(plan,'deploy')}><Network/>URDF 绑定与本地部署</a>
    <label className="field">rosbridge 地址<input value={url} disabled={busy} onChange={e=>setUrl(e.target.value.trim())}/></label>
    <label className="field">关节状态话题<input value={topic} disabled={busy} onChange={e=>setTopic(e.target.value.trim())}/></label>
    <div className="rosTopics">{[['默认','/joint_states'],['Isaac Sim','/isaac/joint_states'],['部署包回放',plan?.topic||'/sophi/replay/joint_states'],...(policy?[["模型目标",plan.topic.replace('/replay/','/policy/')]]:[])].map(([name,path])=><button key={path} disabled={busy} aria-pressed={topic===path} onClick={()=>setTopic(path)}>{name}</button>)}</div>
    <div className="inline"><button disabled={playing} className={busy?'outline':'button'} onClick={busy?disconnect:connect}>{busy?<Unplug/>:<Radio/>}{busy?'断开连接':'连接并订阅'}</button>
      <button className="outline" disabled={!online} onClick={()=>{const ws=socket.current;if(ws?.readyState===1)ws.send(JSON.stringify({op:'call_service',id:'topics',service:'/rosapi/topics',args:{}}))}}><Network/>查询话题</button></div>
    {!busy&&<div className="replay">
      <button className="outline" disabled={!playing&&series.length<2} onClick={play}>{playing?'停止回放':'回放仿真轨迹'}</button>
      <a download={(plan?.key||'P03')+'-JointState.jsonl'} className="textbtn" href={'data:application/x-ndjson;charset=utf-8,'+encodeURIComponent(series.map(p=>JSON.stringify(p[3])).join('\n'))}>导出 JSONL</a>
    </div>}
    {!busy&&!playing&&<p>{policy?'模型复测 · ':'最近 '}{series.length>1?(series.at(-1)[0]-series[0][0]).toFixed(1):0} 秒的 MuJoCo 记录。先在仿真中播放动作，再到这里检查 JointState 映射。</p>}
    {error&&<p role="alert">{error}</p>}
    {!!topics.length&&<pre>{topics.join('\n')}</pre>}
    <div className="separated"><h3>关节反馈 <small>已收 {count} 帧</small></h3>
      <Readings z={latest?.pose.z}/>
      <p>{latest?'已映射 '+latest.mapped+' / 18 个关节，其余使用初始姿态。':'等待 JointState，视窗显示参考姿态。'}只读订阅，离开此页自动断开。</p>
      {latest&&<div className="angleGrid">{latest.pose.q.map((row,i)=><div key={i}>{i?'右臂':'左臂'} · °{row.map((v,j)=><span key={j}>J{j+1}<b>{latest.sourceNames.includes(sides[i]+'_joint'+(j+1))?(v*180/Math.PI).toFixed(1):'—'}</b></span>)}</div>)}</div>}
    </div>
    <details open><summary>连接 ROS 2 与关节映射<ChevronDown/></summary><p>在装有 rosbridge_suite 的上位机启动桥接。仅接入可信地址，远程连接建议使用 WSS。</p>
      <pre>ros2 launch rosbridge_server rosbridge_websocket_launch.xml</pre>
      <p>z_left、z_right 为相对最低位的米数，0 对应 {plan?.low??P.low} mm。臂关节为 left_joint1–6、right_joint1–6，单位 rad。夹指使用两侧各自的 joint_left / joint_right 位移，单位 m。</p>
    </details>
    <EventLog lines={lines}/>
  </div>
}
