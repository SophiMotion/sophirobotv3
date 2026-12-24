import {nativePin} from './fieldIO.js'
import React,{useEffect,useState} from 'react'
import {ArrowUpRight,Cpu,Cable,Download,Activity} from 'lucide-react'
import {hosts,gateway,sources,motors,compareMotor,armName,servoName} from './hardware.js'
import {physicsRuntime} from './physics'
import {motorTrial} from './motorTrial.js'
import {routeFor} from './stations.js'

export function HostPicker({board,select,profile,controller}){
 return <div className="hostPicker">
   <select aria-label="主控板" value={board} onChange={e=>select(e.target.value)}>
   {['Arduino','树莓派','NVIDIA Jetson'].map(f=><optgroup key={f} label={f}>{Object.entries(hosts).filter(([,p])=>p.family===f).map(([id,p])=><option value={id} key={id}>{p.name}</option>)}</optgroup>)}
   </select>
   {gateway(board)?<>
     <label className="controllerSelect">下位机<select aria-label="下位机" value={profile.mcu} onChange={e=>controller(e.target.value)}>
       <option value="esp32">SophiMotion ESP32-S3</option><option value="unoq">Arduino UNO Q</option>
     </select></label>
     <p className="fieldBoardNote">{profile.mcu==='esp32'?'自制板方案 · USB CDC 采集编码器和限位，预留 STEP / DIR。上位机通过 USB-CAN 控制双臂与总线伺服。':'UNO Q 独立采集输入。CAN 总线由上位机扩展。'}</p>
    </>:<small>{hosts[board].level} · 板载 MCU</small>}
 </div>
}
function Choice({label,value,set,options}){
 return <label>{label}<select value={value||'off'} onChange={e=>set(e.target.value)}>
 {options.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
}
export function KitSettings({plan,io,change,kit,updateKit,profile:h,side,choose}){
 const r=io[side]
 const set=patch=>updateKit({...kit,...patch})
 const row=patch=>change(io.map((item,i)=>i===side?{...item,...patch}:item))
 return <div className="hwFields">
  <div className="seg axisSelect">{['左臂','右臂'].map((name,i)=><button key={i} onClick={()=>choose(i)} aria-pressed={i===side}>{name}</button>)}</div>
  <Choice label="关节电机品牌" value={r.arm} set={arm=>row({arm})} options={[['dm','达妙 · 六轴 CAN'],['rs','reBot B601-RS'],['raw','通用 CAN'],['off','未接入']]}/>
  <Choice label="升降伺服与驱动器" value={r.lift==='off'?'off':r.servo==='ms1'?r.lift:'generic'} set={v=>row(v==='off'?{lift:'off'}:v==='generic'?{servo:'generic',lift:'can'}:{servo:'ms1',lift:v})}
   options={[['can','汇川 MS1 + SV660C · CANopen'],['step','汇川 MS1 + SV660P · 脉冲'],['generic','通用 CANopen'],['off','未接入']]}/>
  <Choice label="上下限位" value={r.sensor} set={sensor=>row({sensor})} options={[['npn','欧姆龙 E2B · 24 V 三线 NPN'],['dry','欧姆龙 D2F · COM 干接点']]}/>
  <Choice label="整机 IMU" value={kit.imu} set={imu=>set({imu})} options={[['HWT905','维特智能 HWT905 · RS485'],['off','未接入']]}/>
  <Choice label="腕部 RealSense D405" value={kit.wrist} set={wrist=>set({wrist})} options={[['pair','左右各一台'],['left','仅左腕'],['right','仅右腕'],['off','不安装']]}/>
  <Choice label="头部相机" value={kit.camera} set={camera=>set({camera})} options={[['Odin1','留形科技 Odin1 · USB 3.0'],['off','未接入']]}/>
  <h3>选型工况</h3>
  <div className="compactInputs">
    <Choice label="额外负载 / 臂" value={kit.extraKg.toString()} set={v=>set({extraKg:+v})} options={[0,.1,.25,.5,1,1.5,2,2.5].map(v=>[v,v+' kg'])}/>
    <Choice label="校核系数" value={kit.margin} set={v=>set({margin:+v})} options={[1,1.2,1.3,1.5,2].map(v=>[v,'× '+v])}/>
    <Choice label="指令与反馈" value={kit.hz} set={v=>set({hz:+v})} options={[50,100,200,250,500,1000].map(v=>[v,v+' Hz'])}/>
    <Choice label="CAN 标称速率" value={r.rate} set={v=>row({rate:+v})} options={[250,500,1000].map(v=>[v*1000,v+' kbps'])}/>
  </div>
  <div className="labButtons"><a href={routeFor(plan,'deploy')}>ROS 2 本地部署 <ArrowUpRight/></a></div>
  <p>改动自动保存在当前机型和主控下。左右臂独立选型，传感器和负载条件共用。</p>
 </div>
}
function Ref({id,children}){return <a target="_blank" rel="noreferrer" href={sources[id]}>{children} ↗</a>}
export function Sizing({plan,io,kit,updateKit,profile:h,side,errors}){
 const [study,report]=useState(null)
 const routeKey=JSON.stringify(io)
 useEffect(()=>{
   let live=true
   report(null)
   if(errors.length)return
   physicsRuntime().then(mj=>{if(live)report(motorTrial(mj,plan,io))}).catch(e=>{if(live)report({error:e.message})})
   return ()=>{live=false}
 },[plan,routeKey])
 const rows=study?.axes?.[side]
 function pick(j,id){
   const models=kit.models.map(a=>a.slice())
   models[side][j]=id
   updateKit({...kit,models})
 }
 function suggest(){
   const models=kit.models.map((a,s)=>a.map((id,j)=>{
     if(io[s].arm!=='dm')return id
     const load=study.axes[s][j]
     return (motors.find(m=>!compareMotor(m,load,kit,s).reasons.length)||motors.at(-1)).id
   }))
   updateKit({...kit,models})
 }
 const digits=n=>n.toFixed(2)
 const analysis=study?.axes?.map((list,s)=>list.map((load,j)=>{
   const motor=motors.find(m=>m.id===kit.models[s][j])
   return {motor,...compareMotor(motor,load,kit,s)}
 }))
 return <section className="hwStudy">
   <h2><Activity/> {side?'右':'左'}臂 · {armName(io[side])} <small>{plan.title} · {study?.steps||'—'} 步</small></h2>
   {io[side].arm!=='dm'?<p>选择达妙电机以查看逐轴校核。</p>:!rows?<p>{errors[0]||study?.error||'正在独立运行 MuJoCo 抓放工况…'}</p>:<>
    <div className="hwCaption"><span>各轴需求已计入 × {kit.margin} 校核系数。括号内为电机规格。</span>
    <button onClick={suggest}>按需求建议双臂型号</button></div>
    <table><thead><tr><th>轴</th><th>达妙 · 24 V</th><th>连续 / Nm</th><th>峰值 / Nm</th><th>转速 / rpm</th><th>初筛</th></tr></thead>
      <tbody>{analysis[side].map(({motor:m,required:v,reasons},j)=><tr key={j}><th>J{j+1}</th><td>
       <select aria-label={'J'+(j+1)+' 电机型号'} value={m.id} onChange={e=>pick(j,e.target.value)}>{motors.map(a=><option key={a.id} value={a.id}>{a.model}</option>)}</select>
       </td>{[[v.rms,m.rated],[v.peak,m.peak],[v.rpm,m.rpm]].map(([a,b],i)=><td key={i} className={a>b?'over':''}>{digits(a)} <small>({b})</small></td>)}
       <td className={reasons.length?'over':'within'}>{reasons.length?reasons.join('、')+'不足':'范围内'}</td></tr>)}</tbody>
    </table>
    <p>按 500 Hz 读取抓放示例的驱动力矩与重力补偿之和。连续列用周期 RMS 估算，额外载荷与已选腕相机（每台 60 g）按最大重力力臂叠加，支架和线束另计。未计新增惯性、减速器损耗或热降额。换型不改变仿真惯量，须复核安装、扭矩转速曲线与温升。</p>
    <p>采用 <Ref id="sheet">达妙 2025 手册</Ref>，不混用不同版本的规格。<Ref id="damiao">厂商型号</Ref> · 夹爪使用第 7 个逻辑节点，协议单独核对。</p>
   </>}
   <h3><Cable/>通信与升降</h3>
   <div className="hwBuses">{h.busEstimate.map(b=><div key={b.name} className={b.load>.7?'over':''}>
     <b>{b.name}　{b.nodes} 节点 · {b.rate/1000} kbps</b>
     <strong>{(100*b.load).toFixed(1)}%</strong><progress max="1" value={b.load}/></div>)}</div>
   <p>经典 CAN 按每节点每周期收发各 1 帧、每帧预算 135 bit 估算。70% 为本项目提示线，不含重发、仲裁延迟与升降流量。目标频率只参与估算。</p>
   {h.warnings.map(w=><p key={w} className="over">{w}</p>)}
   <p>{io.map((r,i)=>(i?'右':'左')+'侧 '+servoName(r)+(r.lift==='can'?' · '+r.liftBus+' #'+r.node:r.lift==='step'?' · '+nativePin(h.mcu,r.step)+' / '+nativePin(h.mcu,r.dir):'')).join('　')}</p>
   <p>升降电机功率、制动器、机械传动和隔离电平转换需另行核定。<Ref id="servo">汇川 SV660</Ref> · <Ref id="drive">通信型号</Ref></p>
   <h3><Cpu/>计算与传感器</h3>
   <p>{h.host.name} · {h.host.runtime}。{h.host.strategy} GPIO 归属 {h.ioBoard}。规划 CAN 通道 {h.canChannels.join('、')||'无'}，按通道数配齐独立接口。</p>
   {h.imu&&<p><Ref id="imu">维特智能 HWT905</Ref>　{h.imu.link} · 规划 {h.imu.topic}</p>}
   {h.camera&&<p><Ref id="camera">留形科技 Odin1</Ref>　{h.camera.link} · <Ref id="driver">ROS 驱动</Ref></p>}
   <p>RealSense D405 × {h.sheet.cameras.wrists.length} · 独立手眼标定，需核对每路 USB 带宽。</p>
   <p>传感器仅配置接口和话题，未连接真实硬件。</p>
   <a className="textbtn" href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({...h,application:plan.key,scene:plan.scene?.id,rows,analysis:analysis?.map((r,i)=>io[i].arm==='dm'?r:null),wiring:io},null,2))} download={plan.key+'-hardware.json'}><Download size={16}/>导出选型与接线</a>
 </section>
}
