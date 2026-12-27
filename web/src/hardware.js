import {hostModels} from './partSpecs.js'
import {controllers,espPads} from './fieldIO.js'
import {sheetFor} from './wiringSheet.js'
// Hardware profiles are proposals. No board provisioning, bus transmission or enabling drives.
export const hosts={
 unoq:{name:'Arduino UNO Q',family:'Arduino',level:'教学 · 桌面调试',runtime:'板载 Linux + STM32U585',strategy:'本地计数与限位。视觉和 ROS 2 放在伴随主机。'},
 ventunoq:{name:'Arduino VENTUNO Q',family:'Arduino',level:'一体控制 · 边缘计算',runtime:'板载 Linux + STM32H5F5',strategy:'片上实时输入，主机侧做数据采集。参考方案统一使用外接 USB-CAN。'},
 pi5:{name:'Raspberry Pi 5',family:'树莓派',level:'轻量采集 · 远端训练',runtime:'Ubuntu 24.04 arm64 · Jazzy',strategy:'优先记录关节与 IMU，限制深度帧率，训练移到工作站。'},
 nano:{name:'Jetson Nano',family:'NVIDIA Jetson',level:'存量设备 · 轻量采集',runtime:'JetPack 4 · 外部 ROS 2 主机',strategy:'仅作边缘采集。深度处理、ROS 2 回放和训练转移至兼容主机。'},
 xavier:{name:'Jetson Xavier NX',family:'NVIDIA Jetson',level:'存量设备 · 视觉前处理',runtime:'JetPack 5 · 外部 ROS 2 主机',strategy:'本机做图像预处理，独立主机做 ROS 2 回放。先核对载板和驱动版本。'},
 orinNano:{name:'Jetson Orin Nano',family:'NVIDIA Jetson',level:'移动平台 · 视觉推理',runtime:'JetPack 6 · Humble',strategy:'单路视觉和轻量推理。把相机数据与控制记录分流。'},
 orinNX:{name:'Jetson Orin NX',family:'NVIDIA Jetson',level:'双臂协作 · 感知融合',runtime:'JetPack 6 · Humble',strategy:'融合深度与 IMU，独立记录两臂数据。预留 NVMe 采集空间。'},
 agx:{name:'Jetson AGX Orin',family:'NVIDIA Jetson',level:'科研平台 · 多传感器',runtime:'JetPack 6 · Humble',strategy:'并行处理视觉与定位，记录高带宽数据。训练与控制任务分离。'}
}
export const gateway=board=>!!hosts[board]&&hosts[board].family!=='Arduino'
export const mcuFor=(board,kit)=>board==='esp32'?'esp32':gateway(board)?(kit?.controller==='unoq'?'unoq':'esp32'):board==='ventunoq'?board:'unoq'
export const sources={
 damiao:'https://www.mdmbot.com/index.php?c=category&id=2',
 sheet:'https://www.worldrobotconference.com/profile/robot/download/2025/06/30/达妙科技DAMIAO%20-%202025年产品选型手册_20250630192546A441.pdf',
 imu:'https://wit-motion.cn/traffic/20.html',servo:'https://www.inovance.com/portal/product/details?productId=263',
 drive:'https://www.inovance.com/global/content/details_2349_583461.html',
 camera:'https://www.manifoldtech.cn/products/odin1/',driver:'https://github.com/manifoldsdk/odin_ros_driver',
 jetson:'https://developer.nvidia.com/embedded/jetpack-archive',pi:'https://www.raspberrypi.com/products/raspberry-pi-5/'
}
// Use values from a single edition. Do not combine newer revisions' torque with older speed ratings.
export const motors=[
 ['4310','DM-J4310-2EC V1.1',3,7,120],['4340','DM-J4340-2EC',9,27,36],
 ['8009P','DM-J8009P-2EC',20,40,100],['10010','DM-J10010-2EC',40,150,50]
].map(([id,model,rated,peak,rpm])=>({id,model,rated,peak,rpm}))
export const servoName=r=>r.lift==='off'?'未接入':r.servo==='ms1'?'汇川 MS1 + '+(r.lift==='can'?'SV660C':'SV660P'):r.lift==='can'?'通用 CANopen':'通用 STEP / DIR'
export const armName=r=>r.arm==='dm'?'达妙 · CAN':r.arm==='rs'?'B601-RS':r.arm==='raw'?'通用 CAN':'未接入'
export const kitKey=(plan,board)=>'sophi-parts-v1-'+plan.key+'-'+board
export function initialKit(plan,board){
 const small=plan.key==='education',care=plan.key==='care'
 const set=small?['4340','4310','4310','4310','4310','4310']:care?['8009P','4340','4310','4310','4310','4310']:['10010','4340','4310','4310','4310','4310']
 return {controller:mcuFor(board),imu:'HWT905',camera:'Odin1',wrist:'pair',distance:200,records:{},hz:250,margin:1.3,extraKg:small?.1:care?.25:.5,models:[set,set.slice()]}
}
export function storedKit(p,b){
 const base=initialKit(p,b)
 try{
   const obj=JSON.parse(localStorage.getItem(kitKey(p,b)))
   if(obj?.models?.length===2&&obj.models.every(a=>a.length===6&&a.every(v=>motors.some(m=>m.id===v))))return {...base,...obj}
 }catch{}
 return base
}
// Budget each classical CAN 8-byte frame at 135 bits including stuffing and inter-frame spacing.
export function busLoads(rows,hz){
 const channels={}
 for(const row of rows){
   if(row.arm!=='off'&&row.bus){
     const bus=channels[row.bus]??={name:row.bus,rate:row.rate,nodes:0}
     bus.nodes+=row.ids.split(/[,，]/).length
   }
 }
 return Object.values(channels).map(c=>({...c,hz,load:c.nodes*2*135*hz/c.rate,sharedLift:rows.some(r=>r.lift==='can'&&r.liftBus===c.name)}))
}
export function hardwareProfile(plan,board,rows,kit){
 const host=hosts[board],mcu=mcuFor(board,kit),buses=busLoads(rows,kit.hz)
 const remote=['nano','xavier','unoq','ventunoq'].includes(board)
 const warnings=[]
 for(const b of buses){
  if(b.load>.7)warnings.push(b.name+' 估算负载超过 70%，建议降低频率或拆分总线')
  if(b.sharedLift)warnings.push(b.name+' 与升降共线，估算未计 CANopen 报文，核对帧 ID 或分配独立通道')
 }
 const links=rows.flatMap(r=>[r.arm!=='off'&&r.bus,r.lift==='can'&&r.liftBus]).filter(Boolean)
 const canChannels=[...new Set(links)]
 const odin=kit.camera==='Odin1',imu=kit.imu==='HWT905'
 if(odin)warnings.push('核对 Odin1 的 USB 3.0 带宽、供电和目标系统 SDK。未验证时使用兼容的外部主机。')
 const gripper='第 7 节点为夹爪逻辑地址，实物协议另核'
 const profile={host:{id:board,...host,model:hostModels[board]},mcu,ioBoard:controllers[mcu],bridge:gateway(board)?(mcu==='esp32'?'USB CDC · SophiMotion ESP32-S3':'USB · Arduino UNO Q'):'板内 MCU',
  ...(mcu==='esp32'?{controller:{name:controllers[mcu],module:'ESP32-S3-WROOM-1-N8',status:'原型设计 · 未制板验证',usb:{dm:19,dp:20},logicV:3.3,availableGPIO:Object.values(espPads),role:'双路 A/B、四路隔离限位、预留脉冲输出。CAN 由上位机处理。'}}:{}),
  rosTarget:remote?'外部 ROS 2 主机':host.name,rosDistro:board==='pi5'?'jazzy':'humble',canChannels,
  imu:imu?{brand:'维特智能',model:'HWT905 · RS485 版',link:'隔离 USB-RS485 · Modbus',topic:'/imu/data'}:null,
  camera:odin?{brand:'留形科技',model:'Odin1',link:'USB 3.0 · odin_ros_driver',topic:'/odin1/image'}:null,
  actuators:rows.map((r,i)=>({arm:armName(r),servo:servoName(r),joints:r.arm==='dm'?kit.models[i].map((id,j)=>({...motors.find(m=>m.id===id),node:r.ids.split(/[,，]/)[j]})):[],gripper})),
  busEstimate:buses,parameters:{...kit,controller:mcu},warnings,sources,revision:'达妙 2025 选型手册 · 24 V · 型号后缀及协议需与实物复核'}
 profile.sheet=sheetFor(plan,rows,profile,mcu)
 return profile
}
export function compareMotor(m,load,kit,side=0){
 const cameraKg= (kit.wrist==='pair'||kit.wrist===(side?'right':'left')) ? .06:0
 const peak=load.peak+(kit.extraKg+cameraKg)*load.lever
 const rms=load.rms+(kit.extraKg+cameraKg)*load.lever
 const required={peak:peak*kit.margin,rms:rms*kit.margin,rpm:load.rpm*kit.margin}
 const reasons=[required.rms>m.rated&&'连续扭矩',required.peak>m.peak&&'峰值扭矩',required.rpm>m.rpm&&'额定转速'].filter(Boolean)
 return {cameraKg,rms,peak,rpm:load.rpm,required,reasons}
}
