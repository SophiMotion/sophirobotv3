import React,{useEffect,useRef,useState} from 'react'
import {ArrowDown,ArrowUpRight,X} from 'lucide-react'
import {HostDrawing} from './hostDrawing'
import {BoardFace,HardwareArt} from './boardArt'
import {HardwarePicker,AxisPart} from './HardwarePicker'
import {catalogs} from './productCatalog.js'
import {gateway,armName} from './hardware.js'
import {deviceNames,harness,nativePin,wireColors,setWire} from './fieldIO.js'
import {sides,defaults,checkIO} from './qIO.js'
import {diagramLink,padMap,pins,rewire,limitLevel} from './terminals.js'

function Prototype(){
 return <svg viewBox="0 0 224 230" aria-label="SophiMotion ESP32-S3 原型板示意">
   <defs><linearGradient id="chipShield" x2="1" y2="1"><stop stopColor="#edf3f7"/><stop offset="1" stopColor="#8496a7"/></linearGradient></defs>
   <rect x="8" y="6" width="208" height="218" rx="10" fill="#133952" stroke="#0e2a40" strokeWidth="3"/>
   {[0,1].map(i=><g key={i} transform={'translate('+(i?224:0)+' 0) scale('+(i?-1:1)+' 1)'}>
     {[17,213].map(y=><circle key={y} cx="19" cy={y} r="5" fill="#f1ca72" stroke="#101e34" strokeWidth="2"/>)}
     {Array.from({length:12},(_,j)=><path key={j} d={'M30 '+(28+j*13)+'h'+(8+j*1.9)+'l14 14h30'} stroke="#387089" strokeWidth="1" fill="none"/>)}
     {[31,113,157].map((y,j)=><g key={y}>
       <rect x="5" y={y} width="26" height={j===0?74:37} rx="3" fill={j===0?'#128e87':'#2970b6'}/>
       {Array.from({length:j===0?6:3},(_,n)=><g key={n}><circle cx="17" cy={y+7+n*12} r="4.6" fill="#cdd8dd"/>
         <path d={'M14 '+(y+10+n*12)+'l6 -6'} stroke="#526274" strokeWidth="2"/></g>)}
     </g>)}
     {[110,154].map((y,n)=><g key={y}>
       <rect x="43" y={y} width="20" height="33" rx="2" fill="#17212c" stroke="#77909d"/>
       {[0,1,2,3].map(k=><path key={k} d={'M38 '+(y+5+k*7)+'h6m18 0h6'} stroke="#d4d9dc" strokeWidth="3"/>)}
     </g>)}
     {Array.from({length:13},(_,j)=><rect key={j} x="71" y={26+5*j} width="7" height="2.7" fill="#dcc17d"/>)}
   </g>)}
   <rect x="75" y="7" width="74" height="89" fill="#132330" stroke="#7894ab" rx="3"/>
   <path d="M82 20V9h9v11h9V9h9v11h9V9h9v11h9V9h7" stroke="#cea24a" fill="none" strokeWidth="2.7"/>
   <rect x="78" y="25" width="68" height="66" rx="3" fill="url(#chipShield)"/>
   <g fontFamily="monospace" fontWeight="bold" fontSize="10" textAnchor="middle" fill="#223344">
     <text x="112" y="53">ESP32-S3</text><text x="112" y="67" fontSize="9">WROOM-1</text>
   </g>
   <rect x="92" y="111" width="40" height="34" rx="3" fill="#112132" stroke="#617482"/>
   {Array.from({length:8},(_,j)=><path key={j} d={'M'+(95+5*j)+' 107v6m0 30v6'} stroke="#cdd4d7" strokeWidth="2.6"/>)}
   <text x="112" y="170" textAnchor="middle" fill="white" fontSize="13" fontWeight="700">SophiMotion</text>
   <rect x="94" y="195" width="36" height="33" rx="5" fill="url(#chipShield)"/>
   <rect x="98" y="221" width="28" height="4" rx="2" fill="#243248"/>
   {[56,149].map((x,i)=><g key={x}><rect x={x} y="194" width="18" height="14" fill="#a2b1b6"/><circle cx={x+9} cy="201" r="5" fill={i?'#32cfa3':'#18212c'}/></g>)}
 </svg>
}
function BoardTarget({kind,value,select,children}){
 const label=kind==='host'?'主控板':'下位机'
 return <HardwarePicker {...{kind,value,select,label}} trigger={(open,product)=>
   <button type="button" onClick={open} aria-label={'更换'+label+'，'+product.title} aria-haspopup="dialog"
     title={product.model+' · '+product.voltage+' · '+product.current}>{children}</button>
 }/>
}
function Centre({profile:h,selectBoard,selectController}){
 const host={kind:'host',value:h.host.id,select:selectBoard}
 const lower=gateway(h.host.id)?{kind:'controller',value:h.mcu,select:selectController}:host
 const esp=h.mcu==='esp32'
 return <div className="fieldCentre">
   <div className="fieldHost"><BoardTarget {...host}>
    {gateway(h.host.id)?<svg viewBox="372 32 268 86"><HostDrawing profile={h}/></svg>:<><strong>{h.host.name}</strong><small>USB-CAN × {h.canChannels.length} · DB9</small></>}
   </BoardTarget></div>
   <div className="fieldLink"><ArrowDown size={15}/>{esp?'USB CDC · 115200':gateway(h.host.id)?'USB 数据':'板内 MCU'}</div>
   <div className="fieldLower"><BoardTarget {...lower}>
     <strong>{h.ioBoard}</strong>
     <small>{esp?'WROOM-1-N8 · 原型方案':h.mcu==='unoq'?'STM32U585':'STM32H5F5'}</small>
     {esp?<Prototype/>:<svg viewBox="345 174 310 326"><BoardFace board={h.mcu}/></svg>}
     <small>{esp?'J7 · 独立 5 V 输入':'配套外置接口板'} · 3.3 V I/O</small>
   </BoardTarget></div>
   <div className="fieldCondition"><b>J5 / J6　差分接收</b><small>A± / B± → AM26LV32E</small>
   <b>J1 – J4　隔离输入</b><small>DI → 光耦 → 3.3 V GPIO</small></div>
 </div>
}
function PortTable({profile:h,rows,close,settings}){
 const ref=useRef()
 useEffect(()=>{const node=ref.current;node.showModal();return()=>node.close()},[])
 return <dialog className="padTable fieldTable" ref={ref} onCancel={close} onClick={e=>{if(e.target===ref.current)close()}}>
  <div className="dialogTop"><h2>{h.ioBoard} · 引脚分配</h2><button onClick={close} aria-label="关闭引脚图"><X/></button></div>
  <p>J1–J4 为限位接口，J5 / J6 为外置编码器接口。编号为候选设计。仅在隔离或差分接收后接入逻辑侧。</p>
  <div className="padCols">{rows.map((r,i)=><div key={i}><strong>{sides[i]}侧</strong>
   {harness(r,i).filter(l=>l.signal&&l.enabled&&!['bus','liftBus'].includes(l.signal)).map(l=>
    <button key={l.id} onClick={()=>{close();settings(i)}}>
     <b>{deviceNames[l.group]} {l.group==='ab'||l.group==='lift'?l.label.split(' ')[0]:''}</b>
     <span>{nativePin(h.mcu,r[l.signal])||'未接'}</span>
     <small>{h.mcu==='esp32'?l.target:padMap[h.mcu][r[l.signal]]}</small>
    </button>)}
  </div>)}</div>
  {h.mcu==='esp32'&&<p>GPIO19 / 20 预留 USB D− / D+。候选逻辑脚 {pins.map(p=>nativePin(h.mcu,p).slice(4)).join('、')}。由板内跳线分配，改脚后需同步修改实物。</p>}
  <a target="_blank" rel="noreferrer" href={diagramLink(h.mcu)}>{h.mcu==='esp32'?'乐鑫硬件设计指南':'Arduino 官方引脚图'} <ArrowUpRight size={15}/></a>
 </dialog>
}
function Device({group,r,i,active,profile,patch,locked}){
 const kind={bus:'arm',lift:'lift',ab:'encoder',upper:'limit',lower:'limit'}[group]
 const joints=group==='bus'?profile.actuators[i].joints:[]
 const caption={bus:armName(r),lift:r.servo==='ms1'?(r.lift==='step'?'SV660P':'SV660C'):'通用驱动',ab:'E6B2-CWZ1X'}
 const npn=r.sensor==='npn'
 const desc={bus:r.arm==='rs'?'48 V · CAN':'CAN',lift:r.lift==='step'?'STEP / DIR':'CANopen',ab:'差分 · 5 V'}
 return <AxisPart kind={kind} row={r} patch={patch} side={i} trigger={(open,product)=>{
   const off=product?.id==='off'
   const image=joints.length?catalogs.axis.find(m=>m.id===joints[0].id)?.image:product?.image
   const models=joints.map(m=>m.id)
   return <button type="button" className="fieldDevice" onClick={open} disabled={locked} aria-haspopup="dialog"
     title={joints.length?joints.map(m=>m.model).join(' / '):product?.model} aria-label={'设置'+sides[i]+deviceNames[group]}>
     {image?<img src={image} alt=""/>:<svg viewBox="0 0 66 66"><HardwareArt type={group} active={active}/></svg>}
     <div><strong>{deviceNames[group]}</strong>
     {off?<small>未接入</small>:joints.length?<><small>达妙 · 24 V</small><small>{[...new Set(models)].join(' / ')}</small></>:<>
       <small>{kind==='limit'?(npn?'E2B':'D2F')+' · '+r.limit.toUpperCase():caption[group]}</small>
       <small>{kind==='limit'?(npn?'24 V':'COM')+' · '+limitLevel(r,active):desc[group]}</small>
     </>}</div>
   </button>
 }}/>
}
function HostLinks({profile,updateKit}){
 const kit=profile.parameters
 return <div className="hardwareLinks">
   {profile.canChannels.length>0&&<b>控制主机</b>}
   {profile.canChannels.length>0&&<HardwarePicker compact kind="can" value="pcan" label="CAN 转接器" text={'PCAN × '+profile.canChannels.length} select={()=>{}}/>}
   <b>{profile.rosTarget===profile.host.name?'感知设备':profile.rosTarget}</b>
   {['imu','camera','wrist'].map((kind,i)=>{
     const label=['IMU','头部','腕部'][i]
     const text=kit[kind]==='off'?label+'未接入':[
      'HWT905 · RS485','Odin1 · USB 3.0','D405 · '+({left:'左腕',right:'右腕',pair:'双腕'})[kit.wrist]
     ][i]
     return <HardwarePicker compact key={kind} {...{kind,label,text}} value={kit[kind]} select={value=>updateKit({...kit,[kind]:value})}/>
   })}
 </div>
}

export function HarnessCanvas({profile,plan,io,change,settings,limit,running,locked,updateKit,selectBoard,selectController}){
 const board=profile.mcu
 const [selected,select]=useState(''),[note,tell]=useState(''),[zoom,scale]=useState(1),[table,show]=useState(false)
 const ref=useRef(),drag=useRef()
 const points=io.flatMap((r,i)=>harness(r,i).map(l=>({...l,i,key:i+'-'+l.id,name:sides[i]+deviceNames[l.group]+' '+l.label})))
 const missing=points.find(l=>!l.connected)
 const port=selected.slice(1),current=points.find(l=>l.key===port)
 const initial=defaults(true,plan)
 useEffect(()=>{select('');tell('')},[io,board])
 function set(line,on){
   if(locked||!line)return
   const {i,signal}=line
   let next=io
   if(!line.enabled){
     const key={bus:'arm',lift:'lift',ab:'encoder',upper:'limit',lower:'limit'}[line.group]
     next=io.map((r,j)=>j===i?{...r,[key]:initial[i][key]}:r)
   }
   if(signal)next=rewire(next,i,signal,on?(next[i][signal]||initial[i][signal]):'')
   else next=setWire(next,i,line,on)
   const prior=checkIO(io,board)
   const error=checkIO(next,board).find(msg=>!prior.includes(msg)&&/冲突|共用|不一致/.test(msg))
   if(error){tell(error);return}
   change(next)
 }
 function tap(id,from=selected){
   if(locked)return
   tell('')
   if(!from||from[0]===id[0]){select(id===from?'':id);return}
   const line=points.find(l=>l.key===id.slice(1))
   if(from.slice(1)!==id.slice(1)){
     select(from);tell('端子不匹配。请连接同一回路的对应端，改引脚请用元件设置。');return
   }
   if(line.connected){select('');return}
   set(line,true)
 }
 function down(e){
   const id=e.target.closest('[data-end]')?.dataset.end
   if(!id||e.button!==0||locked)return
   const rect=ref.current.getBoundingClientRect()
   const box=e.target.closest('[data-end]').getBoundingClientRect()
   drag.current={id,x:box.left+box.width/2-rect.left,y:box.top+box.height/2-rect.top,px:e.clientX,py:e.clientY}
   ref.current.setPointerCapture(e.pointerId)
 }
 function move(e){
   const d=drag.current
   if(!d||Math.hypot(e.clientX-d.px,e.clientY-d.py)<5)return
   d.moved=true
   const line=ref.current.querySelector('line'),r=ref.current.getBoundingClientRect()
   for(const [k,v] of Object.entries({x1:d.x,y1:d.y,x2:e.clientX-r.left,y2:e.clientY-r.top}))line.setAttribute(k,v)
   line.style.visibility='visible'
 }
 function end(e){
   const d=drag.current
   if(!d)return
   drag.current=null
   ref.current.querySelector('line').style.visibility='hidden'
   if(!d.moved){tap(d.id);return}
   const id=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-end]')?.dataset.end
   if(id)tap(id,d.id)
   else select(d.id)
 }
 function conductor(l){
   const {i,key,label,color,connected,target,signal}=l
   const pin=signal&&['enc','limit','step'].includes(color)?nativePin(board,io[i][signal]||initial[i][signal]):''
   const dest=target+(pin?(color==='limit'?' DI›':color==='enc'?' RX›':' ← ')+pin:'')
   const caption=color==='limit'&&label==='SIGNAL'?'黑 SIGNAL':label==='VCC'?'棕 VCC':label==='GND'?'蓝 GND':label
   const code=(i?'R':'L')+'-'+l.n
   const tip=profile.sheet.lines.find(v=>v.values[0]===code)?.values
   const title=tip?[code,...tip.slice(2,6)].join(' · '):l.name
   const endButton=(prefix,text,name)=><button type="button" data-end={prefix+key} title={title} aria-label={name}
     onClick={e=>{if(!e.detail)tap(prefix+key)}} aria-pressed={selected===prefix+key}>
     {prefix==='s'&&text}<i/>{prefix==='t'&&text}
   </button>
   return <div key={key} title={title} className={'fieldLine'+(port===key?' focus':'')+(connected?'':' open')} style={{'--wire':wireColors[color]}}>
     {endButton('s',caption,l.name+' 设备端')}
     <button type="button" className="fieldWire" aria-label={(connected?'断开':'补接')+l.name} onClick={()=>set(l,!connected)}><span/>{!connected&&<b>＋</b>}</button>
     {endButton('t',dest,l.name+' 端子 '+dest)}
   </div>
 }
 return <div className="wireSurface fieldView">
   <div className="fieldBar">
     <div><button onClick={()=>scale(Math.max(.8,zoom-.2))} aria-label="缩小接线图">−</button>
     <button onClick={()=>scale(1)}>{Math.round(zoom*100)}%</button>
     <button onClick={()=>scale(Math.min(2.6,zoom+.2))} aria-label="放大接线图">+</button></div>
     <span aria-live="polite">{note||current?.name&&current.name+' · 选择对应端子'||missing&&missing.name+' 未连接 · 点击虚线或拖动对应端子补接'||'拖动或点选两端接线，点击实线断开，点击虚线补接'}</span>
     {current&&<button onClick={()=>select('')}>取消</button>}
     <button onClick={()=>show(true)}>引脚表 <ArrowUpRight size={14}/></button>
   </div>
   <HostLinks {...{profile,updateKit}}/>
   <div className="fieldScroll">
    <div className="fieldFit" style={{width:(100*zoom)+'%','--zoom':zoom}}>
    <div className={'fieldGrid'+(running?' running':'')} ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={end}
      onPointerCancel={()=>{drag.current=null;ref.current.querySelector('line').style.visibility='hidden'}}>
     <svg className="fieldDrag"><line visibility="hidden" stroke="#1767ef" strokeWidth="3" strokeDasharray="6 4"/></svg>
     <Centre {...{profile,selectBoard,selectController}}/>
     {io.map((r,i)=><div key={i} className={'fieldSide '+(i?'right':'left')}>
       <div className="fieldHeads"><strong>{sides[i]}侧设备</strong><span>线芯</span><span>接口与去向</span></div>
       {Object.keys(deviceNames).map(group=>{
         const list=points.filter(l=>l.i===i&&l.group===group),active=limit===i+'-'+group
         return <section key={group} className={active?'tripped':list.some(l=>!l.connected)?'incomplete':''}>
           <Device {...{r,i,group,active,profile,locked}} patch={values=>change(io.map((v,j)=>j===i?{...v,...values}:v))}/>
           <div>{list.map(conductor)}</div>
         </section>
       })}
     </div>)}
    </div>
    </div>
   </div>
  {table&&<PortTable {...{profile,rows:io,settings}} close={()=>show(false)}/>}
 </div>
}
