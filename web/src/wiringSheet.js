import {harness,limitJack,limitModel,sensorDoc,espDoc} from './fieldIO.js'
import {padMap,limitLevel,diagramLink} from './terminals.js'

// Reference BOM. Keep supply capacity, measured input, phase current and contact
// ratings separate. A signal assignment never certifies a harness.
const boardPower={
 unoq:['USB-C','5 V DC','≥ 3 A 电源','USB 主机模式需带供电的转接器，避免反灌。'],
 ventunoq:['DC 圆孔','12 V DC','5 A 电源','按 7–24 V 圆孔方案，最大 5 A。VIN、端子排额定值不同。'],
 pi5:['USB-C PD','5.1 V DC','5 A 电源','树莓派官方 27 W 电源。'],
 nano:['B01 · J25','5 V DC','4 A 电源','仅原版 4 GB 开发套件圆孔方案，核对 J48。'],
 xavier:['开发套件 DC','19 V DC','2.37 A 电源','核对 P3509 载板和适配器铭牌。'],
 orinNano:['开发套件 DC','19 V DC','2.37 A 参考','按 P3768 载板核对总功耗、风扇和 USB 负载。'],
 orinNX:['P3768 参考载板','19 V DC','按载板复核','模组不能直接接 19 V。需按功耗模式和外设另配电源。'],
 agx:['开发套件 USB-C PD','20 V DC','4.5 A 档','仅 AGX Orin 开发套件 90 W PD 适配器。']
}
const phase={4310:[3.7,7.2],4340:[3,8],'8009P':[18.6,40],10010:[18.4,80.2]}
export const refs={
 esp32:espDoc,npn:sensorDoc,
 unoq:'https://docs.arduino.cc/tutorials/uno-q/power-specification',
 ventunoq:'https://docs.arduino.cc/tutorials/ventuno-q/user-manual',
 pi5:'https://www.raspberrypi.com/products/27w-power-supply/',
 nano:'https://forums.developer.nvidia.com/t/power-supply-considerations-for-jetson-nano-developer-kit/71637',
 xavier:'https://developer.nvidia.com/embedded/learn/get-started-jetson-xavier-nx-devkit',
 orinNano:'https://developer.nvidia.com/embedded/learn/jetson-orin-nano-devkit-user-guide/hardware_spec.html',
 agx:'https://docs.nvidia.com/jetson/agx-orin-devkit/user-guide/howto.html',
 damiao:'https://doc.switch-science.com/media/files/3c435a26-84da-4dc2-8322-c144e29b6518.pdf#page=3',
 pcan:'https://www.peak-system.com/produktcd/Pdf/English/PCAN-USB-FD_UserMan_eng.pdf#page=14',
 servo:'https://portal-file.inovance.com/owfile/ProdDoc/CY/19120119-CY/A01/19120119-CY_A01%E3%80%8ASV660%20Series%20Servo%20Drives_EN%E3%80%8B20220602_Web.pdf',
 SV660C:'https://idea-tech.in/wp-content/uploads/2020/04/INOVANCE-SV660-SERVO-CANOPEN-MANUAL-CHINESE-20-4-20.pdf#page=13',
 SV660P:'https://www.artisantg.com/info/Inovance_SV660PS2R8I_Manual_202582011532.pdf#page=14',
 encoder:'https://www.ia.omron.com/data_pdf/cat/e6b2-c_ds_e_6_3_csm491.pdf?id=487',
 receiver:'https://www.ti.com/product/AM26LV32E',
 limit:'https://components.omron.com/system/files/2025-01/datasheet_pdf/CDLA-053.pdf#page=2',
 imu:'https://m.media-amazon.com/images/I/81K9tZvs1hL.pdf#page=12',
 odin:'https://manifoldtechltd.github.io/wiki/Odin1/assets/pdf/Odin1快速启动.pdf',
 wrist:'https://www.realsenseai.com/products/stereo-depth-camera-d405/',
 handeye:'https://docs.opencv.org/4.13.0/d9/d0c/group__calib3d.html'
}
export const wireHeaders=['线号','回路','起点 / 端子','信号','终点 / 端子','施工前核对','实物记录']
export const powerHeaders=['设备','建议型号','输入电压','电流 / 容量','口径与约束','资料']
export function csv(rows){
 const quote=value=>'"'+String(value??'').replace(/^(\s*[=+@-])/, "'$1").replaceAll('"','""')+'"'
 return '\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')
}
export function visionSpec(kit){
 const wrists=kit.wrist==='pair'?['left','right']:['left','right'].includes(kit.wrist)?[kit.wrist]:[]
 const distance=kit.distance||200,width=2*distance*Math.tan(87*Math.PI/360)
 return {head:kit.camera==='Odin1'?'Odin1':null,wrists:wrists.map(side=>({side,model:'RealSense D405',frame:side+'_wrist_optical_frame',mount:side+'_gripper_end'})),
   distance_mm:distance,nominal_width_mm:+width.toFixed(1),mm_per_px:+(width/1280).toFixed(3),
   calibrated:false,depth_mode:'1280×720 · 30 fps 参考',transforms:['base_link ← head_optical_frame','base_link ← TCP(t) ← wrist_optical_frame'],
   source:'候选配置。需逐台标定内参、深度尺度、手眼外参及时间偏差。无实测 TF。'}
}
export function sheetFor(plan,rows,h,mcu){
 const {canChannels,parameters:kit,host}=h
 const esp=mcu==='esp32'
 const pin=value=>value&&padMap[mcu][value]?h.ioBoard+' · '+(esp?'':value+' / ')+padMap[mcu][value]:'未分配'
 const cameras=visionSpec(kit),lines=[],power=[]
 const doc={...refs,orinNX:refs.orinNano,sheet:h.sources.sheet,head:h.sources.camera,board:diagramLink(mcu)}
 function cable(id,group,from,signal,to,note){
   const key=[id,from,signal,to,note].join('|')
   lines.push({key,values:[id,group,from,signal,to,note,kit.records?.[key]||'']})
 }
 const load=(label,model,voltage,current,note,source)=>power.push([label,model,voltage,current,note,doc[source]||''])
 const [socket,v,a,detail]=boardPower[host.id]
 load('主控',host.name+' · '+socket,v,a,detail,host.id)
 if(esp){
   load('下位机','SophiMotion · ESP32-S3-WROOM-1-N8','5 V DC 输入','1 A 预留','原型预算，非实测。独立稳压至 3.3 V，ESP32-S3 供电能力至少 500 mA。另核整板峰值。','esp32')
   cable('P-03','主控','独立 5 V 逻辑电源','+5 V','J7.1 · 下位机 VIN','原型设计，核对极性及防反灌')
   cable('P-04','主控','逻辑 0 V','GND','J7.2 · 下位机 GND','与 USB 逻辑侧同参考，禁止跨接限位现场地')
 }else if(host.id!==mcu)load('采集板',h.ioBoard+' · USB-C',...boardPower[mcu].slice(1,3),'独立供电的 USB 数据链路，核对电源协商。',mcu)
 if(canChannels.length)load('CAN 转接',canChannels.length+' × PCAN-USB FD · IPEH-004022','USB 5 V','≤ 170 mA / 只','每个逻辑通道独占一只。按序列号绑定接口，启用经典 CAN。','pcan')
 rows.forEach((r,i)=>{
   const prefix=i?'R':'L',side=i?'右':'左'
   const conductors=harness(r,i)
   const wire=(num,g,from,signal,to,note)=>{
     const line=conductors.find(l=>l.n===num)
     const open=line&&!line.connected
     cable(prefix+'-'+num,side+g,from,signal,(open?'未接 · ':'')+to,(open?'缺线，禁止联动。':'')+note)
   }
   const bus=(id,name,num,canopen=false)=>{
     const src=(id||'未分配')+' · DB9 ',drive=canopen&&r.servo==='ms1'
     for(const [j,[s,p]] of [['CAN_H',7],['CAN_L',2],['CAN_GND',3]].entries()){
       wire(num+(j+1),canopen?'升降':'臂总线',src+p,s,name+(drive?' CN3.'+(j+1):' · '+s),
        drive?'CN3 / CN4 等效 · 非网口':j===2?'隔离侧参考地，先确认设备是否引出':'H/L 双绞，线序按实物插头确认')
     }
     wire(num+4,canopen?'升降':'臂总线',src+'壳','屏蔽层',name+(drive?' RJ45 壳':' 线束屏蔽'),'按柜体等电位与 EMC 设计接 PE')
   }
   if(r.arm!=='off'){
     const arm=h.actuators[i],ids=r.ids.split(/[,，]/)
     bus(r.bus,arm.arm+' · J1…J6',10)
     if(r.arm==='dm'){
       for(const j of [0,1])wire(j?'P-':'P+','臂动力','独立臂电源 '+(j?'0 V':'+24 V'),j?'DC−':'DC+',side+'臂分配端 '+(j?'0 V':'+24 V'),'核对母线、再生、分支保护与线径')
       for(const [j,m] of arm.joints.entries()){
         const model=m?.model||'待选',pair=phase[m?.id]
         const target=side+' J'+(j+1)+' · ID '+(ids[j]||'?')
         load(target,model,'24 V DC',pair?pair.join(' / ')+' A':'待核','额定 / 峰值相电流，驱动器直流输入需实测。','sheet')
         for(const n of [0,1])wire('J'+(j+1)+(n?'B':'A'),'臂动力',side+'臂分配端 '+(n?'0 V':'+24 V'),n?'DC−':'DC+',target+' '+(n?'V−':'V+'),model+(m?.id==='4310'?' · XT30(2+2)-F，核对方向':' · 查极性及支路保护'))
       }
       for(const label of ['H','L'])for(const [j,m] of arm.joints.entries()){
         wire('J'+(j+1)+label,'臂总线',(r.bus||'未分配')+' 总线分接 '+(j+1),'CAN_'+label,side+' J'+(j+1)+' · ID '+(ids[j]||'?'),m.model+(m.id==='4310'?' · XT30(2+2)-F':' · 按版本核对线序'))
       }
     }else load(side+'臂',arm.arm,'待核','待核','取得线束规格后核对供电与针序。')
     load(side+'夹爪','ID '+(ids[6]||'?')+' · 待定','待核','待核','需确认夹爪型号、总线协议、峰值和回流。')
   }
   if(r.lift!=='off'){
     const isCAN=r.lift==='can',series=isCAN?'SV660C':'SV660P'
     const ms=r.servo==='ms1',drive=ms?series+'S2R8I':'通用驱动器'
     if(isCAN)bus(r.liftBus,drive+' #'+r.node,20,true)
     else for(const [j,key] of ['step','dir'].entries()){
       const signal=j?'SIGN':'PULS'
       wire(20+j*3,'升降',pin(r[key]),key.toUpperCase(),'隔离差分驱动器 IN'+(i*2+j+1),'3.3 V 逻辑 · 程序仅保留目标')
       for(const n of [0,1])wire(21+j*3+n,'升降','差分驱动器 OUT'+(i*2+j+1)+(n?'−':'+'),signal+(n?'−':'+'),drive+(ms?' CN1.'+[41,43,37,39][2*j+n]:' 待核'),'低速差分脉冲，不能直连 GPIO')
     }
     if(ms){
       load(side+'升降驱动',drive,'单相 AC 200–240 V','4.6 A 输入','50/60 Hz · 400 W 示例，输出三相 2.8 A。须复核铭牌和控制电源。',series)
       load(side+'升降电机','MS1H1-40B30CB-A331Z','驱动器三相输出','2.8 A 额定','400 W · 1.27 N·m · 3000 rpm。升降需另核抱闸、防坠及后缀。','servo')
       wire(26,'升降','独立交流支路','主电源',drive+' 电源端','市电仅列回路，主回路及控制电源由电气人员核对')
       for(const [n,s] of ['U','V','W','PE'].entries())wire('M'+n,'升降',drive+' '+s,s,'MS1 '+s,'原厂动力线 · PE 接保护地排')
       wire(27,'升降','MS1 编码器','原厂反馈线',drive+' CN2','整线直连，不能分接 A/B')
       wire(28,'升降','独立制动与防坠回路','BRK','抱闸端子待核','核对断电保持、释放时序及供电')
       wire(29,'升降','硬件安全链','急停 / 联锁','驱动安全接口待核','复核 STO 选件与限位，GPIO 仅监视')
       load(side+'抱闸','制动器及电源待定','24 V DC 参考','待核','垂直轴未验证断电保持与防坠，禁止带载运行。')
     }else load(side+'升降',drive,'待核','待核','通用接口无驱动器铭牌参数。')
   }
   if(r.encoder==='ab'){
     const enc=side+'外置编码器',jack='J'+(i+5)+'.'
     load(enc,'欧姆龙 E6B2-CWZ1X · 1000 P/R','5 V ±5%','≤ 160 mA','线驱动输出。按丝杠导程和计数边沿换算，不复用伺服反馈。','encoder')
     wire(30,'编码器',jack+'1 · 5 V 传感器电源','+5 V',enc+' 棕 VCC','独立稳压，核对纹波')
     wire(31,'编码器',jack+'2 · 传感器 0 V','0 V',enc+' 蓝 GND','检查接收器共模范围')
     for(const [j,key] of ['a','b'].entries()){
       const s=key.toUpperCase(),ch=i*2+j+1
       for(const n of [0,1])wire(32+j*3+n,'编码器',enc+' '+(j?'白':'黑')+(n?'红条':''),s+(n?'−':'+'),jack+(3+j*2+n)+' → AM26LV32E '+ch+(n?'B':'A'),'差分对 · 按线缆阻抗匹配终端')
       wire(34+j*3,'编码器','AM26LV32E '+ch+'Y',s+' · 3.3 V',pin(r[key]),'A 相计数，B 相判向')
     }
     wire(38,'编码器',enc+' 橙 / 橙红条','Z+ / Z−','分别绝缘留空','未启用索引')
   }
   if(r.limit!=='off')for(const [j,key] of ['upper','lower'].entries()){
     const title=side+(j?'下':'上')+'限位',name=r.limit.toUpperCase()
     const jack=limitJack(i,key),channel=i*2+j+1,n=40+3*j,npn=r.sensor==='npn'
     if(npn){
       wire(n+'V','限位',jack+'.1 · 现场 +24 V','VCC · 棕',title+' 棕 BN','现场电源经支路保护分配，禁止接 MCU 3.3 V')
       wire(n+1,'限位',jack+'.2 · 现场 0 V','GND · 蓝',title+' 蓝 BU','传感器电源回流，不跨接隔离后的逻辑地')
       wire(n,'限位',title+' 黑 BK','SIGNAL · NPN '+name,jack+'.3 → 隔离 DI'+channel,'NPN 下拉。输入负载在现场 +24 V 与 OUT 之间，核对导通阈值与残压')
       load(title,'欧姆龙 '+limitModel(r)+' · NPN '+name,'10–30 V DC · 选 24 V','≤ 10 mA / 只','传感器自耗，不含输出负载。4 mm 电感式，需金属靶。','npn')
     }else{
       wire(n,'限位',jack+'.3 · 隔离 DI'+channel,name,title+' '+name,'5 V 触点回路，按输入模块核对电流。J 端子 1 留空')
       wire(n+1,'限位',title+' COM','回流',jack+'.2 · 现场 0 V','与板侧隔离，勿跨接两侧地')
       load(title,'欧姆龙 D2F-01L-AQ · '+name,'干接点','5 V / 1 mA 最小适用负载','现场侧示例 5 V / 5 mA，闭合时输出拉低。无安全等级。','limit')
     }
     wire(n+2,'限位',title+' · 隔离板侧 OC'+channel,'3.3 V 上拉',pin(r[key]),'低有效隔离输入，正常 '+limitLevel(r,false)+' / 触发 '+limitLevel(r,true))
   }
 })
 if(rows.some(r=>r.encoder==='ab')){
   load('差分接收','TI AM26LV32E','3.3 V DC','按板级复核','四通道，核对使能、端接和去耦。','receiver')
   cable('X-01','配电','逻辑 3.3 V','VCC','AM26LV32E · VCC','稳压与去耦')
   cable('X-02','配电','逻辑 0 V','GND','接收器 GND ↔ '+h.ioBoard+' GND','与编码器参考地按接收器共模要求处理')
 }
 if(rows.some(r=>r.limit!=='off')){
   const count=rows.filter(r=>r.sensor==='npn'&&r.limit!=='off').length*2
   if(count){
     cable('X-03V','配电','独立限位电源 +24 V','现场正极','隔离输入 24 V 组 · VCC','限流保护，按每通道输入电流另计余量')
     cable('X-03G','配电','独立限位电源 0 V','现场回流','隔离输入 24 V 组 · 0 V','不得跨接 MCU GND')
     load('限位输入','NPN 隔离 DI · '+count+' 路','24 V DC','传感器合计 ≤ '+10*count+' mA','仅计传感器自耗，另加隔离输入负载和供电余量。接口待验证。','npn')
   }
   if(rows.some(r=>r.sensor!=='npn'&&r.limit!=='off')){
     cable('X-03','配电','隔离 5 V / 0 V','现场电源','干接点隔离输入 · 5 V 组','与 24 V 传感器组分开配置。')
     load('限位输入','干接点隔离输入 · 待定','现场侧 5 V','按通道复核','每只开关的示例触点电流 5 mA，不含输入板消耗。')
   }
   cable('X-04','配电','隔离输入板 OC 公共 E','信号地',h.ioBoard+' GND','禁止将 5 V 或 24 V 送入 GPIO')
 }
 cable('P-01','主控',v+' · '+a,'电源',host.name+' · '+socket,detail)
 if(esp)cable('P-02','主控',host.name+' · USB 主机','USB CDC','SophiMotion ESP32-S3 · USB-C','GPIO19 D− / GPIO20 D+，数据口与独立 5 V 供电需防反灌')
 else if(host.id!==mcu)cable('P-02','主控',host.name+' · 供电型 USB Hub','USB 数据','UNO Q USB-C','独立核对 5 V / 3 A 供电能力')
 for(const [i,b] of canChannels.entries()){
   cable('C-'+(i+1),'主控','控制主机 · 有源 USB Hub','USB','PCAN-USB FD → '+b,'按序列号绑定适配器，勿依赖枚举顺序')
   cable('T-'+(i+1),'主控',b+' · 总线首端','H ↔ L',b+' · 总线末端','总线两端各 120 Ω，断电后核查并联约 60 Ω，避免重复端接')
 }
 if(rows.some(r=>r.lift==='step'))load('脉冲输出','隔离差分驱动板 · 待定','按板卡复核','待核','输入需兼容 3.3 V，输出与 CN1 低速差分输入匹配。')
 if(canChannels.length||cameras.wrists.length||h.imu)load('USB 扩展','独立供电 Hub · 待定','按设备复核','待核','仅转接器最大电流合计 '+170*canChannels.length+' mA。另核腕相机和隔离转换器的启动峰值。')
 if(h.imu){
   load('IMU 转换','隔离 USB-RS485 · 待定','USB 5 V','待核','按转换器资料确认共模、端接和供电。')
   load('IMU','维特 HWT905-RS485','5–36 V DC','9 mA 表列','选 12 V · 仅对应 v23-0616 的 485 版。','imu')
   for(const [i,[color,s,to]] of [['红','VCC','12 V DC'],['黑','GND','12 V 回路 0 V'],['黄','A','隔离 USB-RS485 A'],['绿','B','隔离 USB-RS485 B']].entries())
     cable('I-0'+(i+1),'感知','HWT905-RS485 · '+color,s,to,i<2?'核对该版线色与极性':'核对收发器 A/B 定义和终端匹配')
   cable('I-05','感知','隔离 USB-RS485','USB',h.rosTarget,'核对隔离侧参考端与波特率')
 }
 if(h.camera){
   load('头部相机','留形科技 Odin1 · O1','12 V DC','0.92 A / 2 A','按额定 11 W、峰值 24 W 折算。独立 12 V / 2 A 输入。','head')
   for(const [i,v] of ['+12 V','0 V'].entries())cable('H-0'+(i+1),'感知','头部独立电源',v,'Odin1 DC '+(i?'回路':'输入'),'核对 DC 插头规格与极性')
   cable('H-03','感知','Odin1 数据口','USB 3.0',h.rosTarget+' · 根端口 A','先确认 SDK 和实际 USB 速率')
 }
 for(const {side} of cameras.wrists){
   const name=side==='left'?'左腕':'右腕'
   load(name+'相机','RealSense D405','USB 5 V','约 310 mA','深度 + IR 推流 1.55 W 折算，不能用作端口峰值。','wrist')
   cable(side==='left'?'W-01':'W-02','感知',name+' D405 USB-C','USB 3.x',h.rosTarget+' · 根端口 '+(side==='left'?'B':'C'),'数据与供电同线，端口为规划编号，核查拖链应力')
 }
 return {revision:'候选线表 v3 · 未经实物核对',lines,power,cameras,doc}
}

