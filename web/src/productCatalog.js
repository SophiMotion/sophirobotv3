import {hosts,motors,sources} from './hardware.js'
import {limitModel} from './fieldIO.js'
import {boardPower,refs} from './wiringSheet.js'
import {devices,phase,hostModels} from './partSpecs.js'

const boardPorts={
 unoq:'USB-C · GPIO 3.3 V · 外接 USB-CAN',
 ventunoq:'USB · GPIO 3.3 V · 外接 USB-CAN',
 pi5:'USB 3.0 · 千兆以太网 · USB CDC',
 nano:'USB 3.0 · 以太网 · USB CDC',
 xavier:'USB 3.0 · 以太网 · USB CDC',
 orinNano:'USB 3.2 · 以太网 · USB CDC',
 orinNX:'P3768 USB 3.2 · 以太网 · USB CDC',
 agx:'USB 3.2 · 以太网 · USB CDC'
}
const pictures={esp32:'png',rs:'webp',wrist:'png',Odin1:'webp'}
const photo=id=>'./assets/hardware/'+id+'.'+(pictures[id]||'jpg')
const boards=Object.entries(hosts).map(([id,h])=>{
 const [socket,voltage,current,note]=boardPower[id]
 return {id,brand:h.family,title:h.name,model:hostModels[id],image:photo(id),voltage,current,
   link:boardPorts[id],note:socket+' · '+note,source:refs[id]||refs.orinNano}
})
const sourceFor={...refs,head:sources.camera}
function product(id,brand,link,more={}){
 const [model,voltage,current,note,source]=devices[id]
 return {id,brand,model,voltage,current,note,link,image:photo(id),title:model,source:sourceFor[source],...more}
}
const axis=motors.map(m=>({
 id:m.id,brand:'达妙科技',model:m.model,title:m.model,image:photo(m.id),voltage:'24 V DC',
 current:phase[m.id].join(' / ')+' A · 额定 / 峰值相电流',
 link:'经典 CAN · 速率按总线配置',note:'额定 / 峰值扭矩 '+m.rated+' / '+m.peak+' N·m · '+m.rpm+' rpm。直流母线输入需实测。',
 source:sources.sheet+'#page='+({4310:8,4340:10,'8009P':18,10010:19})[m.id]
}))
const off={id:'off',title:'未接入'}
const switches=['npn','dry'].flatMap(sensor=>['nc','no'].map(limit=>{
 const model=limitModel({sensor,limit}),kind=limit.toUpperCase()
 return product(sensor,'欧姆龙',sensor==='npn'?'三线 NPN · 隔离输入':'COM + '+kind+' · 隔离输入',
  {id:sensor+'-'+limit,model,title:(sensor==='npn'?'E2B · 三线 NPN':'D2F · 干接点')+' · '+kind,
   caption:'系列图',source:sensor==='dry'?'https://omronfs.omron.com/en_US/ecb/products/pdf/en-d2f-aq.pdf':refs.npn})
}))
const drives=['can','step'].map(id=>product(id,'汇川技术',id==='can'?'CANopen · CN3 / CN4':'STEP / DIR · 隔离差分',
 {image:photo('sv660'),second:photo('ms1'),caption:'SV660 / MS1 系列图',title:id==='can'?'SV660C + MS1':'SV660P + MS1',
  model:devices[id][0]+' + '+devices.ms1[0],note:'400 W 示例，电机侧三相 2.8 A。抱闸、防坠及控制电源另核。'}))
const wrist=[['pair','左右各一台'],['left','仅左腕'],['right','仅右腕']].map(([id,position])=>
 product('wrist','RealSense','USB 3.1 · 独立手眼标定',{id,title:position,model:'D405 × '+(id==='pair'?2:1)}))
export const catalogs={
 host:boards,
 arduino:boards.filter(b=>b.brand==='Arduino'),
 controller:[product('esp32','SophiMotion','USB CDC · GPIO 3.3 V',{caption:'乐鑫模组图',title:'SophiMotion ESP32-S3'}),boards.find(b=>b.id==='unoq')],
 axis,
 arm:[{...axis[0],id:'dm',title:'达妙 · 六轴 CAN',model:'J4310 / J4340 / J8009P / J10010',caption:'J4310 示例',
   current:'3–18.6 A · 各型号额定相电流',note:'在「品牌选型」中点击 J1–J6 的型号，逐轴查看相电流和扭矩。',source:sources.sheet},
   product('rs','Seeed Studio','CAN · USB-CAN'),{id:'raw',title:'通用 CAN'},off],
 lift:[...drives,{id:'generic',title:'通用 CANopen'},{id:'genericStep',title:'通用 STEP / DIR'},off],
 encoder:[product('ab','欧姆龙','差分 A± / B± · AM26LV32E',{image:photo('encoder'),title:'E6B2-CWZ1X',caption:'E6B2 系列图'}),off],
 limit:[...switches,off],
 imu:[product('HWT905','维特智能','RS485 · Modbus RTU · 隔离 USB'),off],
 camera:[product('Odin1','留形科技','USB 3.0 · odin_ros_driver'),off],
 wrist:[...wrist,off],
 can:[product('pcan','PEAK-System','USB · CAN_H / CAN_L · DB9')]
}
