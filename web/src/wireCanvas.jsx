import {HostDrawing} from './hostDrawing'
import {gateway} from './hardware.js'
import {armName} from './hardware.js'
import React,{useState,useRef,useEffect,useLayoutEffect} from 'react'
import {ArrowUpRight,X} from 'lucide-react'
import {BoardFace,HardwareArt,padXY} from './boardArt'
import {sides,checkIO} from './qIO'
import {padMap,rails,roles,rewire,terminal,endpoints,isBus,pins,padGroups,diagramLink,limitLevel} from './terminals'

const hues={bus:'#1261df',liftBus:'#1261df',step:'#078c86',dir:'#078c86',a:'#7951de',b:'#7951de',upper:'#d97708',lower:'#d97708'}
const levels={bus:103,liftBus:212,step:194,dir:230,a:300,b:336,upper:405,lower:496}
const py=[194,230,300,336,405,496,545]
const devices=[['bus',64,87],['lift',168,88],['ab',273,87],['upper',377,69],['lower',462,69]]
const meta={bus:'机械臂',lift:'升降驱动',ab:'编码器',upper:'上限位',lower:'下限位'}
const coord=(x,i)=>i?1000-x:x
const portID=(i,k)=>i+'-'+k
function sockets(io,buses=[]){
  const pt={}
  const channels=[...new Set(['can0','can1',...io.flatMap(r=>[terminal(r,'bus'),terminal(r,'liftBus')]).filter(Boolean),...buses,'can2','can3'])]
  for(let i=0;i<2;i++){
    for(const k of endpoints(io[i]))pt[portID(i,k)]={i,k,x:coord(194,i),y:levels[k],type:isBus(k)?'can':'pin',label:sides[i]+roles[k][0]}
    for(const [j,k] of rails[i].entries())pt[k]={x:coord(272,i),y:py[j],type:'pin',label:k}
  }
  channels.slice(0,6).forEach((k,j)=>{pt[k]={x:coord(272,j%2),y:j<2?90:j<4?132:48,type:'can',label:k}})
  return pt
}
function curve(a,b){
  const d=Math.abs(a.x-b.x),s=b.x<a.x?-1:1
  if(d>370){
    const y=a.type==='can'?20:577
    return 'M'+a.x+' '+a.y+' C'+(a.x+s*60)+' '+a.y+' '+(a.x+s*14)+' '+y+' '+(a.x+s*84)+' '+y+' H'+(b.x-s*55)+' Q'+(b.x+s*30)+' '+y+' '+(b.x+s*30)+' '+(y+(b.y-y)*.5)+' T'+b.x+' '+b.y
  }
  const f=Math.min(95,Math.max(27,d*.54))*s
  return 'M'+a.x+' '+a.y+' C'+(a.x+f)+' '+a.y+' '+(b.x-f)+' '+b.y+' '+b.x+' '+b.y
}

function Device({i,type,y,h,r,limit,settings}){
  const x=i?806:16,flip=i?48:65
  const enabled=type==='lift'?r.lift!=='off':type==='ab'?r.encoder!=='off':type==='bus'?r.arm!=='off':r.limit!=='off'
  const active=limit===portID(i,type)
  const state=(r.limit==='no'?'NO':'NC')+' · '+limitLevel(r,active)
  const sub={bus:armName(r),lift:r.servo==='ms1'?'汇川 '+(r.lift==='step'?'SV660P':'SV660C'):r.lift==='step'?'STEP / DIR':'CANopen',ab:'A / B',upper:state,lower:state}
  const label=meta[type]
  return <g className="circuitPart" role="button" tabIndex="0" aria-label={'设置'+sides[i]+label} onClick={()=>settings(i)}
    onKeyDown={e=>{if(e.key==='Enter')settings(i)}} transform={'translate('+x+' '+y+')'}>
    <rect width="178" height={h} rx="11" fill={active?'#fff1e9':'white'} stroke={active?'#f16729':'#c9d5e6'} strokeWidth="1.3" strokeDasharray={enabled?'':'5 3'}/>
    <g opacity={enabled?1:.65}>
      <g transform={'translate('+(i?112:8)+' '+(h/2-26)+') scale(.81)'}><HardwareArt type={type} active={active}/></g>
      <text x={flip} y={h/2-5} fontWeight="650" fontSize="16" fill="#16253c">{label}</text>
      <text x={flip} y={h/2+16} fontSize="13" fill={active?'#bc420b':'#596a83'}>{enabled&&(!['upper','lower'].includes(type)||r[type])?sub[type]:'待接线'}</text>
    </g>
  </g>
}

function BoardInfo({board,pick,close}){
  const ref=useRef()
  useEffect(()=>{const node=ref.current;node.showModal();return()=>node.close()},[])
  return <dialog ref={ref} className="padTable" onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
    <div className="dialogTop"><h2>{board==='unoq'?'UNO Q':'VENTUNO Q'} · 顶视引脚</h2><button aria-label="关闭引脚图" onClick={close}><X/></button></div>
    <p>两排插针按主板顶视图从上到下排列。彩色项可直接选作信号端。电源、地、总线与复用预留脚仅供核对。</p>
    <div className="padCols">{padGroups.map((group,i)=><div key={i}><strong>{i?'右排 · 数字':'左排 · 电源及模拟'}</strong>
      {group.map((n,j)=><button key={j} disabled={!pins.includes(n)} onClick={()=>{pick(n);close()}}>
        <b>{n}</b><span>{padMap[board][n]||'—'}</span><small>{n==='D4'||n==='D5'?'CAN '+(n==='D4'?'TX':'RX'):pins.includes(n)?'GPIO':n==='SCL'||n==='SDA'?'I²C':n==='D0'||n==='D1'?'UART':''}</small></button>)}</div>)}</div>
    <a target="_blank" rel="noreferrer" href={diagramLink(board)}>Arduino 官方完整引脚图 <ArrowUpRight size={16}/></a>
  </dialog>
}

export function WireCanvas({board,io,buses,profile,change,settings,limit,running,locked}){
  const [selected,select]=useState(''),[hover,over]=useState(''),[drag,move]=useState(null)
  const [note,tell]=useState(''),[sheet,open]=useState(false),[zoom,scale]=useState(1)
  const stage=useRef(),origin=useRef(null),[focusSide,focusOn]=useState(0)
  useLayoutEffect(()=>{
    const area=stage.current.parentElement
    area.scrollLeft=focusSide===2?area.scrollWidth:0
    area.scrollTop=0
  },[focusSide])
  useEffect(()=>{tell('');select('');over('')},[io])
  const pt=sockets(io,buses)
  const pid=id=>pt[id]&&pt[id].k?terminal(io[pt[id].i],pt[id].k):id
  const cur=hover||selected,mark=pid(cur)
  const hot=pt[cur],used=Object.keys(pt).filter(id=>pt[id].k&&pid(id))
  const compatible=(from,to)=>pt[from]&&pt[to]&&!!pt[from].k!==!!pt[to].k&&pt[from].type===pt[to].type
  function link(from,to){
    if(!compatible(from,to)){tell('请把 CAN 连接至总线，其他信号连接至 GPIO。');return}
    const [socket,name]=pt[from].k?[from,to]:[to,from]
    const {i,k}=pt[socket]
    const next=rewire(io,i,k,name)
    const prior=checkIO(io,board)
    const error=checkIO(next,board).find(v=>!prior.includes(v)&&/冲突|共用|不一致/.test(v))
    if(error){tell(error);return}
    change(next);select('');tell('')
  }
  function tap(id){
    if(locked||!pt[id])return
    tell('')
    if(selected&&pt[selected]&&!!pt[selected].k!==!!pt[id].k)link(selected,id)
    else select(id===selected?'':id)
  }
  function unplug(id){
    if(!pt[id]?.k||locked)return
    const {i,k}=pt[id]
    change(rewire(io,i,k,''));select('');tell('')
  }
  useEffect(()=>{
    const down=e=>{
      if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName)||sheet)return
      if(e.key==='Escape'){origin.current=null;move(null);select('');tell('')}
      if((e.key==='Backspace'||e.key==='Delete')&&pt[selected]?.k){e.preventDefault();unplug(selected)}
    }
    window.addEventListener('keydown',down)
    return()=>window.removeEventListener('keydown',down)
  })
  const locate=el=>el?.closest('[data-socket]')?.dataset.socket||el?.closest('[data-pad]')?.dataset.pad
  function pos(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(stage.current.getScreenCTM().inverse())}
  function down(e){
    const id=locate(e.target)
    if(locked||!pt[id]||e.button!==0)return
    e.preventDefault()
    origin.current={id,x:e.clientX,y:e.clientY}
    stage.current.setPointerCapture(e.pointerId)
  }
  function track(e){
    const src=origin.current
    if(!src){over(locate(e.target)||'');return}
    if(Math.hypot(e.clientX-src.x,e.clientY-src.y)>4||drag){
      const p=pos(e)
      over(locate(document.elementFromPoint(e.clientX,e.clientY))||'')
      move({src:src.id,x:p.x,y:p.y})
    }
  }
  function end(e){
    const src=origin.current
    if(!src)return
    origin.current=null;move(null);over('')
    if(Math.hypot(e.clientX-src.x,e.clientY-src.y)<=4&&!drag){tap(src.id);return}
    const id=locate(document.elementFromPoint(e.clientX,e.clientY))
    if(id&&id!==src.id)link(src.id,id)
    else{select(src.id);tell('拖至对应端口完成接线，或点「断开此线」。')}
  }
  const highlight=padXY(board,mark)
  const source=pt[drag?.src||selected]
  const active=selected&&pt[selected]?.k&&pid(selected)
  return <div className={'wireSurface'+(focusSide?' sideFocus':'')}>
    <div className="wireZoom">
      <button aria-label="缩小接线图" onClick={()=>scale(Math.max(.75,zoom-.25))}>−</button>
      <button aria-label="恢复接线图" onClick={()=>{scale(1);focusOn(0)}}>{Math.round(zoom*100)}%</button>
      <button aria-label="放大接线图" onClick={()=>scale(Math.min(2.5,zoom+.25))}>+</button>
    </div>
    <div className="wirePan">{['全图','左侧','右侧'].map((label,i)=><button key={i} aria-pressed={focusSide===i} onClick={()=>{focusOn(i);scale(i?2:1)}}>{label}</button>)}</div>
    <button className="pinSheet" onClick={()=>open(true)}>引脚表 <ArrowUpRight size={15}/></button>
    {sheet&&<BoardInfo board={board} pick={tap} close={()=>open(false)}/>}
    <div className="circuitScroll">
      <svg className="circuit" ref={stage} viewBox="0 0 1000 600" style={{width:zoom*100+'%',height:zoom*100+'%'}}
        onPointerDown={down} onPointerMove={track} onPointerUp={end} onPointerCancel={()=>{origin.current=null;move(null)}} onPointerLeave={()=>over('')} aria-label="双臂 I/O 信号接线图">
        <rect x="255" y="157" width="490" height="408" rx="16" fill="#ecf2f9" stroke="#cbd8e8"/>
        <rect x="255" y="25" width="490" height="126" rx="16" fill="#e9f1ff" stroke="#bdcff3"/>
        <path d="M500 118V157" fill="none" stroke="#6989ba" strokeWidth="3" strokeDasharray="5 4"/>
        <g textAnchor="middle">
          {profile&&gateway(profile.host.id)?<HostDrawing profile={profile}/>:<><text x="500" y="62" fontSize="16" fontWeight="660" fill="#224775">SocketCAN · 逻辑通道</text>
          <text x="500" y="86" fontSize="13" fill="#365987">{profile?'外接 USB-CAN'+' · '+profile.canChannels.length+' 通道':board==='unoq'?'USB-CAN × 2':'板载 CAN + USB-CAN'}</text>
          <text x="500" y="108" fontSize="12.5" fill="#365987">CAN-H / CAN-L</text></>}
          <text x="500" y="181" fontSize="14" fontWeight="650" fill="#385376">{board==='unoq'?'UNO Q':'VENTUNO Q'} · {board==='unoq'?'STM32U585':'STM32H5F5'}</text>
          {!profile&&board==='ventunoq'&&<text x="500" y="449" fontSize="14" fill="#385376">CAN-H / L · 板载接线端子</text>}
          <text x="500" y="531" fontSize="13" fill="#48627c">GPIO · 3.3 V</text>
          <text x="500" y="550" fontSize="12" fill="#546d87">{profile?'回路详见端子接线表':'信号映射 · 仅作仿真'}</text>
        </g>
        <BoardFace board={board} highlight={mark}/>
        {highlight&&pt[mark]&&<path pointerEvents="none" d={'M'+pt[mark].x+' '+pt[mark].y+' L'+highlight.join(' ')} stroke="#ff9819" strokeWidth="2.5" strokeDasharray="6 3"/>}
        {io.map((r,i)=><g key={i}>
          <rect x={i?806:16} y="22" width="7" height="20" rx="3" fill={i?'#ff822a':'#165aff'}/>
          <text x={i?831:41} y="39" fill="#263750" fontWeight="700" fontSize="18">{sides[i]}侧</text>
          <text x={i?882:92} y="39" fill="#6a7b93" fontSize="13">{i?'RIGHT':'LEFT'}</text>
          {devices.map(([type,y,h])=><Device {...{i,r,type,y,h,settings,limit}} key={type}/>)}
        </g>)}
        {used.map(id=>{
          const a=pt[id],b=pt[pid(id)],d=curve(a,b),focus=id===cur||cur===pid(id)
          return <g key={id} className={'signal'+(running?' flowing':'')} data-socket={id}>
            <path d={d} stroke="transparent" strokeWidth="16" fill="none"/>
            <path d={d} stroke="#fff" strokeWidth={a.type==='can'?10:7} fill="none"/>
            <path d={d} fill="none" stroke={hues[a.k]} strokeWidth={a.type==='can'?7:focus?5:3.1}/>
            {a.type==='can'&&<path d={d} stroke="#f7fbff" strokeWidth="2" fill="none"/>}
            {(running||focus)&&<path className="wireFlow" d={d} stroke={a.type==='can'?'#55b9ff':'white'} strokeDasharray="3 14" strokeWidth="2" fill="none"/>}
          </g>
        })}
        {Object.entries(pt).map(([id,p])=>{
          const left=p.x<500,dir=left?1:-1,device=!!p.k,can=p.type==='can'
          const matched=compatible(drag?.src||selected,id)
          const color=hues[p.k]||hues[pt[used.find(k=>pid(k)===id)]?.k]||(can?hues.bus:'#8293ac')
          const focus=id===cur||id===selected||id===mark
          const caption=device?(can?'CAN':p.k==='a'||p.k==='b'?p.k.toUpperCase():p.k==='step'?'P':p.k==='dir'?'D':'S'):null
          return <g key={id} data-socket={id} role="button" tabIndex="0" aria-label={p.label+(device?(pid(id)?' 接 '+pid(id):' 未连接'):can?' 总线':' '+padMap[board][id])}
            onKeyDown={e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();tap(id)}}}
            transform={'translate('+p.x+' '+p.y+')'} opacity={source&&!matched&&!focus&&drag&&drag.src!==id ? .53:1}>
            <title>{p.label+(padMap[board][id]?' / '+padMap[board][id]:'')}</title>
            {!device?<g>
              <rect x={left?0:can?-117:-79} y="-14" width={can?117:79} height="28" rx="6" fill={focus?'#d8eaff':'#fff'} stroke={focus||matched?'#176bfb':'#cbd8e9'}/>
              <text x={dir*(can?49:25)} y="5" textAnchor="middle" fill={can?'#134eac':'#173252'} fontWeight="680" fontSize={can?15:13.9}>{id}</text>
              {!can?<text x={dir*59} y="4.5" textAnchor="middle" fontSize="12.4" fill="#476382">{padMap[board][id]}</text>:
                <g transform={'translate('+(left?86:-111)+' -9)'}><rect width="25" height="18" rx="2" fill="#167b70"/>
                  {[7,18].map(x=><g key={x}><circle cx={x} cy="9" r="4.5" fill="#c1dcda"/><path d={'M'+(x-3)+' 12l6 -6'} stroke="#315d62" strokeWidth="1.5"/></g>)}</g>}
            </g>:<text x={-dir*(can?22:16)} y="4.5" fill={color} fontWeight="700" fontSize={can?10.5:12.5} textAnchor="middle">{caption}</text>}
            <circle r="16" fill="transparent"/>
            {(focus||matched)&&<circle r="13" fill={color} opacity=".18"/>}
            <circle className="jack" r={focus?8:6.5} fill="white" stroke={color} strokeWidth="2.8"/>
            {(device?pid(id):used.some(k=>pid(k)===id))&&<circle r="3.2" fill={color}/>}
          </g>
        })}
        {drag&&source&&<path d={curve(source,drag)} pointerEvents="none" fill="none" stroke="#165aff" strokeWidth="4" strokeDasharray="7 4"/>}
      </svg>
    </div>
    <div className="wireHint" aria-live="polite">
      <span>{note||(hot?hot.label+(mark&&mark!==cur?' → '+mark:'')+(padMap[board][mark]?' · '+padMap[board][mark]:'')+(selected?' · 选择另一端':''):'拖动端口接线，或依次点选两端。点选连线可断开。')}</span>
      {active&&<button onClick={()=>unplug(selected)}>断开此线</button>}
      {selected&&<button onClick={()=>{select('');tell('')}}>取消</button>}
    </div>
  </div>
}
