import React,{useState} from 'react'
import {ArrowUpRight,Camera,Cable,SlidersHorizontal,Download,PlugZap,Table2,Search,FileWarning} from 'lucide-react'
import {csv,wireHeaders,powerHeaders} from './wiringSheet.js'

const views=[
 ['terminals','端子接线表',Table2],['power','型号与供电',PlugZap],['vision','相机与标定',Camera],['graph','拖拽配线',Cable],['parts','品牌选型',SlidersHorizontal]
]
export const currentSheet=()=>views.find(([id])=>location.hash.endsWith('/'+id))?.[0]||'terminals'
export function SheetBar({view,go}){
 return <nav className="sheetBar" aria-label="电气工作区">{views.map(([id,title,Icon])=>
 <button key={id} aria-pressed={view===id} onClick={()=>go(id)}><Icon size={17}/>{title}</button>)}</nav>
}
function save(name,value){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([value],{type:name.endsWith('csv')?'text/csv;charset=utf-8':'application/json'}))
 link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
function Ref({href,children}){return <a href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={13}/></a>}
function Vision({h,kit,set}){
 const {cameras:c,doc}=h.sheet,d=c.distance_mm,w=c.nominal_width_mm,active=!!c.wrists.length
 const y=44+.31*d,half=.31*w/2
 const [speed,change]=useState(100),[delay,lag]=useState(15)
 return <div className="lensPlan">
 <section className="lensHead"><div>
   <h3>头部定位，腕部对准</h3>
   <p>两处相机可以不同品牌、不同分辨率。固定工装可用已标定的单相机或示教点。相对位置变化、遮挡和精细对位决定是否增加腕部视角。</p>
   <label>头部全局视角<select value={kit.camera} onChange={e=>set({camera:e.target.value})}><option value="Odin1">留形科技 Odin1</option><option value="off">不安装</option></select></label>
   <label>腕部近距视角<select value={kit.wrist} onChange={e=>set({wrist:e.target.value})}>{[['pair','左右各一台'],['left','仅左腕'],['right','仅右腕'],['off','不安装']].map(([id,t])=><option key={id} value={id}>{t} {id==='off'?'':'· D405'}</option>)}</select></label>
   <p>{c.head?'Odin1 用于找工位和障碍物。激光测距下限 0.2 m，精度 ±3 cm（1σ）。板边精定位需另行验证。':'无头部视角，需依靠固定工装或已知基准。'} <Ref href={doc.head}>头部规格</Ref></p>
   <p>{active?'D405 每台约 60 g，42 × 42 × 23 mm。计入支架与线束质量，检查夹爪张开、闭合及进柜时的遮挡和防撞。':'未配置腕部图像，右侧仅供选型估算。'} <Ref href={doc.wrist}>腕部规格</Ref></p>
 </div><div className="lensCalc">
   <h3>D405 近场覆盖估算</h3>
   <svg viewBox="0 0 340 236" aria-label="腕相机视场与工作平面示意">
    <defs><linearGradient id="lensFall" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#a8c7ff"/><stop offset="1" stopColor="#e4edff"/></linearGradient></defs>
    <path d={'M170 44L'+(170-half)+' '+y+' H'+(170+half)+'Z'} fill="url(#lensFall)" stroke="#6997ee"/>
    <path d={'M170 44V'+y} stroke="#2862bf" strokeDasharray="3 4"/>
    <rect x="138" y="14" width="64" height="28" rx="6" fill="#263954"/>
    {[151,189].map(x=><circle key={x} cx={x} cy="28" r="8" fill="#0e1d34" stroke="#90bbf9" strokeWidth="2"/>)}
    <path d={'M'+(170-half)+' '+y+' h'+2*half} strokeWidth="3" stroke="#135afd"/>
    <text x="170" y={y+18} textAnchor="middle" fill="#1551d2">{w} mm</text>
    <text x="212" y="35" fill="#476489">87° 水平</text>
   </svg>
   <label>工作距离 <b>{d} mm</b><input aria-label="工作距离" type="range" min="70" max="500" step="5" value={d} onChange={e=>set({distance:+e.target.value})}/></label>
   <p>1280 像素宽时约 <b>{c.mm_per_px} mm/px</b>。仅为采样间距，深度误差需实测。建议先试 150–250 mm。</p>
 </div></section>
 <div className="calibration">
 <h3>抓取前的标定与验收 <Ref href={doc.handeye}>手眼标定方法</Ref></h3>
 <p>逐台保存内参、畸变、深度尺度和序列号。使用标定板采集多方向姿态，将头部与两腕的观测统一到 base_link。固定头部用固定外参，活动头部也要带关节变换。</p>
 <code>头部　T(base ← head) · P(head)　　 腕部　T(base ← TCP, t) · T(TCP ← wrist) · P(wrist)</code>
 <p>用曝光时刻的 TF，包含左右独立滑台。分别在高低位、板角和卷芯做留出点复验，记录三维偏差与抓取重复性。反光板边和透明门要检查深度空洞。</p>
 <div className="syncTest"><label>相对速度 <input aria-label="相对速度" type="number" value={speed} min="0" onChange={e=>change(Math.max(0,+e.target.value))}/> mm/s</label>
 <label>时差 <input aria-label="时差" type="number" min="0" value={delay} onChange={e=>lag(Math.max(0,+e.target.value))}/> ms</label>
 <b>平移误差约 {(speed*delay/1000).toFixed(2)} mm</b></div>
 <p>两个视角异步交接时可停稳再拍。运动中融合需对齐时间戳并插值关节位姿。实测误差、机械重复性和时差误差之和需小于最小装配余隙。</p>
 </div></div>
}
export function Electrical({view,profile:h,kit,updateKit,errors}){
 const [search,find]=useState(''),[group,filter]=useState('全部')
 const {doc,lines,power,cameras}=h.sheet,vision=view==='vision',wires=view==='terminals'
 const set=patch=>updateKit({...kit,...patch})
 const q=search.trim().toLowerCase()
 const records=lines.filter(row=>row.values[6].trim()).length
 const list=wires?lines:power.map((values,i)=>({key:i,values}))
 const visible=list.filter(({values:v})=>(!wires||group==='全部'||v[1].startsWith(group))&&v.join(' ').toLowerCase().includes(q))
 function download(){
   if(vision)return save('cameras.json',JSON.stringify(cameras,null,2))
   save(wires?'terminal_map.csv':'power.csv',csv([wires?wireHeaders:powerHeaders,...list.map(row=>row.values)]))
 }
 return <section className="electric">
   <div className="eTitle">
    <div><h2>{wires?'端子接线表':vision?'抓取视觉方案':'供电与选型清单'} <small>{wires?records+' / '+lines.length+' 条有记录':vision?'未标定':power.length+' 项候选'}</small></h2>
    <p>{h.host.name}　·　{h.bridge}　·　外接 CAN × {h.canChannels.length}　·　{cameras.head||'无头部相机'}　·　腕部 × {cameras.wrists.length}</p></div>
    <button className="outline" onClick={download}><Download size={16}/>{vision?'导出配置':'导出全表 CSV'}</button>
   </div>
   <div className="sheetWarning"><FileWarning size={17}/><span>{vision?'网页使用合成视角与仿真真值。此处保存选型，不生成未经标定的 TF。':wires?'候选线表，未实测。按实物板号与插头方向核对，在末列填写端子、线色或实测值。禁止据此直接上电。':'电源容量、设备输入和电机相电流分列说明。直流母线需按实测并发、再生与堵转工况选型，禁止累加相电流。'}{errors?.length>0&&'　'+errors[0]}</span></div>
   {vision?<Vision {...{h,kit,set}}/>:<>
   <div className="sheetTools">
    {wires&&<div>{['全部','左','右','配电','主控','感知','打印机'].filter(s=>s==='全部'||lines.some(row=>row.values[1].startsWith(s))).map(s=><button key={s} aria-pressed={s===group} onClick={()=>filter(s)}>{s==='左'||s==='右'?s+'侧':s}</button>)}</div>}
    <label><Search size={15}/><input aria-label="搜索电气清单" placeholder={wires?'搜索线号、信号或端子':'搜索设备、型号或电压'} value={search} onChange={e=>find(e.target.value)}/></label>
    {wires?<Ref href={doc.board}>{h.mcu==='esp32'?'ESP32 硬件指南':'主板引脚'}</Ref>:<Ref href={doc.servo}>汇川端子</Ref>}
   </div>
   <div className="sheetRows">
   <table className={wires?'wires':'powerList'}><thead><tr>{(wires?wireHeaders:powerHeaders).map(x=><th key={x}>{x}</th>)}</tr></thead>
   <tbody>{visible.map(({key,values:v})=><tr key={key}>{v.map((x,i)=><td key={i}>{wires?(i===6?<input maxLength={100} aria-label={v[0]+' 实物记录'} placeholder="待核对" value={x} onChange={e=>set({records:{...kit.records,[key]:e.target.value}})}/>:i===3?<strong>{x}</strong>:x):i===5?(x?<Ref href={x}>资料</Ref>:'待核'):x}</td>)}</tr>)}</tbody></table>
   {!visible.length&&<p>未找到匹配的项目，请调整筛选条件。</p>}
   </div>
   <footer>显示 {visible.length} 项　<Ref href={doc.damiao}>达妙插头</Ref><Ref href={doc.pcan}>DB9</Ref><Ref href={doc.servo}>汇川 CN</Ref><Ref href={doc.encoder}>编码器</Ref><Ref href={doc.npn}>E2B 三线限位</Ref><Ref href={doc.imu}>IMU</Ref><Ref href={doc.odin}>Odin1</Ref></footer>
   </>}
 </section>
}
