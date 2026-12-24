import {depthMM} from './socket.js'
// Device states are discrete. Grasp, transport, contact and seating are evaluated in MuJoCo.
export const orders={A05:['10 粒','10 粒'],A10:['290 mL','290 mL'],A12:['浓缩','美式']}
export const recipes={A05:['5 粒','10 粒','15 粒'],A10:['145 mL','290 mL','580 mL'],A12:['浓缩','长萃','美式']}
export function taskStart(){
 return {recipe:['',''],label:[false,false],scan:[false,false],lid:[false,false],belt:false}
}
export function taskAction(task,plan,blocks,side,action,value){
 const item=blocks[side],code=plan.scene?.code
 if(action==='belt')task.belt=!task.belt
 if(item.origin){
   if(action==='fill'&&!task.lid[side])task.recipe[side]=value
   if(action==='cap'&&task.recipe[side])task.lid[side]=true
   if(action==='label')task.label[side]=true
 }
 if(action==='scan'&&code==='A08'&&item.base&&task.label[side])task.scan[side]=true
 if(action==='scan'&&code==='A11'&&item.held&&!item.base){
   if(task.scan[side]||value&&value!==plan.items[side])task.orderError='错品或重复扫码，请复位'
   else task.scan[side]=true
 }
}
export function taskReplay(code,t){
 const task=taskStart()
 if(t>=.5){
   if(orders[code])task.recipe=[...orders[code]]
   if(code==='A10')task.lid=[t>1.5,t>1.5]
   if(code==='A08')task.label=[true,true]
 }
 return task
}
export const offsetMM=(plan,b,i)=>Math.hypot(...plan.parts[i].place.slice(0,2).map((x,j)=>1000*(x-b.pose[j])))
export const yawDeg=b=>Math.atan2(2*(b.pose[3]*b.pose[6]+b.pose[4]*b.pose[5]),1-2*(b.pose[5]**2+b.pose[6]**2))*180/Math.PI


// Audit only the local observable subset of a task. Controls have no completion label.
export const limits={
 A01:'两件刚体抓放与落稳',A03:'两件刚体换向，不含软包变形和连续弯道输送',A04:'滑道末端取件，不含定时补货和动态搭桥',
 A05:'份量为设备状态，未模拟舀取与散粒流动',A07:'两件带图案的刚体，未验证五块异形拼接',
 A08:'贴标和扫码为离散事件，未模拟裁切与光学读码',A09:'断电试件，双脚 / 三脚分别入孔。未模拟柔性线缆、配合力与电气导通',
 A10:'灌装与旋盖为设备状态，无液体、热场或螺纹力矩',A11:'固定订单，夹起后扫码再入篮。使用模拟条码，未接扫码器',
 A12:'配方为设备状态，未模拟萃取与液体流动',A13:'双指接触驱动门和上盖。板件按刚体计算，假定已冷却脱附、料丝已退出。未模拟穿丝、磁吸或门锁。',
 B01:'18 轴仿真反馈',B02:'关节目标与双臂联动',B03:'反相滑台周期控制',B04:'重力补偿系数实验',B05:'双滑台行程',
 B06:'末端逆运动学点动',B07:'分步抓放',B08:'平行指开度与夹持接触',B09:'合成腕视角，无相机标定和深度噪声',
 B10:'直接读取仿真坐标，未识别图像',C01:'采用仿真真值和预设路径，未验证视觉闭环',
 D01:'关节关键帧插值',D02:'本地指令解析',D03:'视频手工标注与回放',E02:'读取接触力，未建立传感器响应模型'
}
export function assess(plan,blocks,t,fault){
 const c=plan?.scene?.code
 const scope=limits[c]||'双臂取放'
 if(c&&!['A','C'].includes(c[0])&&c!=='B07')return {scope,passed:null,checks:[]}
 const checks=[]
 const add=(label,v)=>checks.push([label,!!v])
 const both=f=>blocks.length===2&&blocks.every(f)
 if(c==='A13'){
   ;['成品板暂存','空板就位','空卷回收及满卷入槽','玻璃门已回关','AMS 已关'].forEach((name,i)=>add(name,t?.checks?.[i]))
 }else{
   add('双件放稳',both(b=>b.placed))
   if(plan?.turn)add('朝向 ±2°',both(b=>Math.abs(yawDeg(b)-plan.turn)<2))
   if(c==='A09'){
     add('中心偏差 ≤ 5 mm',both((b,i)=>offsetMM(plan,b,i)<=5))
     add('插脚入孔',both((b,i)=>depthMM(plan,b,i)>=6*plan.scale))
     add('偏航 ≤ 3°',both(b=>Math.abs(yawDeg(b))<=3))
   }
   const order=orders[c]
   if(order)add(c==='A12'?'两杯已制作':order.join(' / '),order.every((v,i)=>c==='A12'?recipes[c].includes(t?.recipe?.[i]):t?.recipe?.[i]===v))
   if(c==='A10')add('两瓶旋盖',both((b,i)=>t?.lid?.[i]))
   if(c==='A08')add('贴标',both((b,i)=>t?.label?.[i]))
   if(c==='A08'||c==='A11')add(c==='A11'?'提起扫码':'到位扫码',!t?.orderError&&both((b,i)=>t?.scan?.[i]))
 }
 return {scope,passed:!fault&&checks.every(([,ok])=>ok)&&blocks.every(b=>b.placed),checks}
}

// Extract requested operations, never a success flag. Re-evaluate guards against
// new contacts during the independent rollout, including a failed pick.
export const discrete=code=>['A05','A08','A10','A11','A12'].includes(code)
export function deviceSequence(plan,episodes){
 if(!discrete(plan.scene?.code))return
 const commands=[]
 for(const i of [0,1])for(const [field,action] of [['recipe','fill'],['lid','cap'],['label','label'],['scan','scan']]){
   const observations=episodes.map(ep=>{
     const f=ep.frames.find(f=>f.scene.task?.[field]?.[i])
     return f&&{at:f.time/ep.duration,value:plan.scene.code==='A11'&&field==='scan'?plan.items[i]:f.scene.task[field][i]}
   })
   if(observations.every(x=>!x))continue
   if(observations.some(x=>!x||x.value!==observations[0].value))throw Error('设备动作或配方不一致，请按相同工序分组训练')
   commands.push({i,action,value:observations[0].value,at:observations.reduce((a,v)=>a+v.at,0)/observations.length})
 }
 return commands.sort((a,b)=>a.at-b.at)
}
