import {socketFace} from './socket.js'
import {printingCell} from './printing.js'
import {taskFixtures,scope} from './playground.js'
// Dimensions in the normalized tooling frame (mm). Convert once to world SI.
// Each product has its own arm scale, lift datum, task fixtures and schedule.
import {plans} from './params.js'
import {parts,tracks,phases,bin,wall,blockSize,obstruction} from './cell.js'

const designs=[
  {key:'research',id:'R',name:'科研平台',title:'多视角采集与复位',scale:1,deck:697,pick:[160,25],drop:[5,108],pace:1,
    items:['蓝色标定块','橙色标定块'],routes:['高台 → 采集盘 A','低台 → 采集盘 B'],
    note:'双目头、顶置相机与腕部镜头围绕标定台布置。记录关节和物块位姿，未模拟图像流。',
    ioNote:'顶置双相机与腕部相机预留 USB 接口，左右臂分别使用 can0 和 can1。',node:11,board:'ventunoq',accent:0x2359f2},
  {key:'education',id:'E',name:'教学实验',title:'阶梯块分类实验',scale:.46,deck:104,pick:[135,0],drop:[0,60],pace:1.1,
    items:['蓝色教具','黄色教具'],routes:['阶梯 → 蓝色槽','网格板 → 黄色槽'],
    note:'桌面版缩短立柱和臂段，双滑台用 STEP / DIR 信号示教。按下限位开关可练习故障复位。',
    ioNote:'教学面板默认使用两组 STEP / DIR 和 A/B 编码器，限位开关按常开接线。',node:21,board:'unoq',accent:0x2655e7},
  {key:'industry',id:'I',name:'行业工位',title:'输送线停位分拣',scale:.86,deck:786,pick:[0,0],drop:[145,52],pace:.94,
    items:['左侧工件','右侧工件'],routes:['停位 A → 上层料盒','停位 B → 下层料盒'],
    note:'输送线停在取件位，双臂把工件送入分层料盒。可切换防护罩显示，围挡碰撞体始终参与计算。',
    ioNote:'左右升降采用 CANopen 节点 31 / 32。输送线、门锁和信号灯为工位模型，未连接 PLC。',node:31,board:'ventunoq',accent:0x2354d4},
  {key:'care',id:'C',name:'医疗康养',title:'轮椅旁物品递送',scale:.74,deck:715,pick:[48,0],drop:[0,0],pace:1.38,
    items:['纸巾盒','随身物品盒'],routes:['左备物区 → 托盘 A','右备物区 → 托盘 B'],
    note:'供长者和行动不便者取用。放稳后双臂撤回，交接限于托盘。人体、轮椅均为静态简化模型，仅作概念仿真。',
    ioNote:'双侧常闭限位，升降节点 41 / 42。人体间距来自仿真，未连接真实传感器。',node:41,board:'unoq',accent:0x17a799}
]
function build(d){
  const {key,scale:s}=d,edu=key==='education',care=key==='care',factory=key==='industry'
  const z0=d.deck-650*s,floor=-z0/s,low=840*s+z0
  const xyz=([x,y,z])=>[x*s/1000,y*s/1000,(z*s+z0)/1000]
  const sz=a=>a.map(v=>v*s/1000)
  const hardware=[],fixtures=[]
  const box=(out,name,kind,center,lengths,color,round=0)=>{
    const shape={name,kind,pos:xyz(center),size:sz(lengths),color,round:round*s/1000}
    out.push(shape);return shape
  }
  const fixed=(name,center,size,color,r)=>box(hardware,name,'fixed',center,size,color,r)
  const world=(name,kind,center,size,color,r)=>box(fixtures,name,kind,center,size,color,r)
  const white=0xf3f6fb,ink=0x182536,metal=0xaebaca,blue=d.accent,teal=0x64bfaf
  const base=edu?650:factory?floor+220:floor+255
  if(edu){
    fixed('trainer',[240,0,561],[1430,1920,178],white,56)
    fixed('patch',[802,0,655],[277,1800,18],blue,9)
  }else if(factory){
    fixed('cabinet',[148,0,floor+110],[1040,1660,220],ink,22)
    fixed('panel',[696,1010,1275],[75,344,426],ink,22)
    fixed('stack',[-236,785,2120],[72,72,225],0xf7a228,28)
  }else{
    fixed('mobile',[0,0,floor+158],[725,625,194],white,64)
    fixed('bumper',[0,0,floor+99],[765,656,85],care?teal:ink,39)
  }
  fixed('mast',[-42,0,(base+1605)/2],[195,294,1605-base],ink,19)
  fixed('chest',[30,0,1440],[201,300,348],white,49)
  fixed('vision',[0,0,1738],[161,261,116],white,32)
  if(key==='research'){
    fixed('gantry',[-102,0,1920],[54,1030,44],metal,6)
    for(const i of [-1,1])fixed('camera'+i,[-83,449*i,1853],[118,145,68],ink,15)
    fixed('computer',[-70,221,448],[225,120,276],metal,10)
  }
  if(care)fixed('display',[134,0,1450],[32,214,162],ink,14)

  if(!edu){
    world('table','deck',[520,0,625],[factory?438:430,factory?2110:1500,50],factory?0x37404b:white,care?24:9)
    if(care){
      world('pod','leg',[552,0,(600+floor)/2],[126,206,600-floor],white,42)
      world('pedestal','leg',[575,0,floor+56],[379,682,55],teal,22)
      // Conservative body and wheelchair envelopes, including reach towards handover.
      for(const [n,p,v] of [
        ['head',[1610,0,1435],[268,249,321]],['torso',[1610,0,997],[302,508,676]],
        ['lap',[1370,0,655],[655,487,180]],['legs',[1110,0,359],[203,410,580]],
        ['feet',[994,0,floor+185],[337,402,164]],
        ['left_hand',[1281,321,955],[450,124,135]],['right_hand',[1281,-321,955],[450,124,135]]
      ])world('occupant_'+n,'person',p,v,0x85a9b9,36)
      world('chair_seat','chair',[1540,0,573],[636,730,103],0x5cadac,30)
      world('chair_back','chair',[1850,0,930],[101,686,781],0x529f9b,28)
      for(const i of [-1,1]){
        world('chair_wheel'+i,'chair',[1645,420*i,floor+390],[780,84,780],ink,30)
        world('chair_rail'+i,'chair',[1454,320*i,853],[680,100,82],0x414c58,17)
        world('chair_castor'+i,'chair',[1180,315*i,floor+99],[198,70,198],ink,24)
      }
    }else if(factory){
      for(const i of [-1,1]){
        world('guard'+i,'guard',[190,866*i,1385],[1140,18,1230],0x90c5e4)
        world('door'+i,'guard',[808,431*i,1310],[13,844,1376],0x8abce3)
      }
      world('roof','roof',[204,0,2015],[1230,1800,45],white,14)
      world('plinth','leg',[540,0,(598+floor)/2],[423,1680,598-floor],white,12)
    }else for(const i of [-1,1])world('leg'+i,'leg',[540,692*i,(600+floor)/2],[81,66,600-floor],metal,9)
  }
  // Dedicated pick levels and receiving bins. All dimensions stay in the shared robot frame.
  if(d.scene)taskFixtures(d.scene.code,world,d)
  const hues=d.hues|| (care?[0x6aabc7,0xf7dba1]:edu?[0x1c65fd,0xffb70b]:factory?[0x8793a3,0xbdc9da]:[0x1753ff,0xff7d18])
  const targets=parts.map((part,i)=>{
    const [a,b]=part.pick.map(v=>v*1000),[x,y]=part.place.map(v=>v*1000)
    const h=d.pick[i],dh=d.drop[i],z=650+dh
    const socket=d.scene?.code==='A09'
    if(socket)socketFace(world,'source'+i,'riser',i,a,b,650+h,metal)
    else if(h)world(i?'source1':'source0','riser',[a,b,650+h/2],[222,225,h],edu?blue:metal,6)
    if(dh)world('step'+i,'riser',[x,y,650+dh/2],[247,238,dh],metal,7)
    const color=care?teal:factory?0x2353ac:i?(edu?0xf8b530:0xff9d32):0x598bdf
    const lip=d.scene?.levels?(['A09','A07','A12','A10','C01'].includes(d.scene.code)?15:39):care?26:edu?32:79
    if(socket)socketFace(world,'bin'+i+'_base','bin'+i,i,x,y,z+9,white)
    else world('bin'+i+'_base','bin'+i,[x,y,z+4.5],[240,228,9],color,3)
    for(const sign of [-1,1]){
      world('bin'+i+'_side'+sign,'bin'+i,[x,y+sign*109.5,z+lip/2],[222,9,lip],color,3)
      world('bin'+i+'_end'+sign,'bin'+i,[x+sign*115.5,y,z+lip/2],[9,228,lip],color,3)
    }
    return {initial:xyz([a,b,686.3+h]),pick:xyz([a,b,650+h]),place:xyz([x,y,z])}
  })
  const obs={...obstruction,pos:xyz(obstruction.pos.map(v=>v*1000)),size:obstruction.size.map(v=>v*s),color:0xee4433}
  const duration=Math.round(17.9*d.pace*10)/10,pace=duration/17.9
  const program=tracks.map((keys,i)=>keys.map(([time,q],j)=>{
    // Begin retracted above the pick area. Different wrist heights during the approach.
    const u=(j===0||j>=18?keys[1][1]:q).slice()
    if(j>=4&&j<=7)u[0]+=(d.pick[i]-(i?0:196))/1000
    if(j>=12&&j<=15)u[0]+=(d.drop[i]-(i?150:0))/1000
    if(j===0||j>=18){u[0]-=i?.095:.024;u[1]*=.88;u[5]*=.88}
    if(j>=10&&j<=16)u[6]-=(d.turn||0)*Math.PI/180
    for(const k of [0,7,8])u[k]*=s
    // Shift the two arms independently without changing the overall cycle.
    if(care&&i&&j>0&&j<18)time+=j<=15?1.45:j===16?1.04:.56
    if(edu&&i&&j>=3&&j<=7)time+=.48
    if(key==='research'&&j===8)time-=.28
    if(key==='research'&&j===9)time+=.23
    return [time*pace,u]
  }))
  const motion=t=>program.flatMap(keys=>{
    const n=keys.findIndex(([end])=>end>=t)
    if(n<1)return keys[n<0?keys.length-1:0][1]
    const [a,q]=keys[n-1],[b,r]=keys[n],f=(t-a)/(b-a)
    return q.map((v,j)=>v+(r[j]-v)*f*f*(3-2*f))
  })
  const stages=phases.map(([t,label,note],j)=>[t*pace,
    j===0?'对准取件位':j===5?'移至目标位':j===6?'释放物品':label,
    j===0?d.routes.join(' · '):j===1?'双臂分别到达取件高度':j===3?'抬起物品，越过承托面':j===4?'双臂内收，分别靠近目标位':j===5?'按各自的目标高度下降':j===6?'核对承托面和物品位置':j===7?'夹爪撤回，等待下一轮':note])
  if(care&&!d.scene)stages.splice(2,6,
    [4.76*pace,'左臂取纸巾盒','右臂随后夹取随身物品盒'],
    [6.94*pace,'双臂先后抬起','分开两条路径，移向托盘'],
    [9.64*pace,'移至交接区','分别对准两个托盘分区'],
    [11.82*pace,'放置纸巾盒','左臂松爪，右臂继续下降'],
    [13.27*pace,'放置随身物品盒','右臂松爪，检查托盘支撑'],
    [14*pace,'双臂撤回','等待两只夹爪退出交接区'])
  if(!d.scene&&key==='research')stages.splice(4,0,[7.06*pace,'悬停采样','记录两臂与标定块的位姿'])
  if(edu&&!d.scene)stages[2]=[4.76*pace,'依次合爪','左臂先夹取蓝色教具，右臂夹取黄色教具']
  return {...plans[1],...d,low,high:low+600*s,faceX:200*s,mastWidth:294*s,baseZ:z0,
    fixtures,hardware,parts:targets,bin:bin.map(n=>n*s),size:blockSize.map(n=>n*s),wall:wall*s,hues,
    obstruction:obs,program,motion,stages,duration,pace,originNames:d.pick.map((v,i)=>v?'source'+i:edu?'trainer':'table'),
    topic:'/sophi/'+scope(d)+'/replay/joint_states'}
}
export const stations=designs.map(build)
export const stationByKey=key=>stations.find(p=>p.key===key)
export function stationFor(key,scene){
  const base=designs.find(d=>d.key===key)
  if(!base||!scene)return stationByKey(key)
  const {code,levels,name,description,items}=scene
  const hues=({A03:[0xc8884a,0xe2ba86],A04:[0xc78950,0xdba56e],A05:[0xe33131,0x1974c9],A08:[0xd29958,0xdba96f],A10:[0x44bbb0,0x374864],A11:[0x45aee1,0xf09622],A12:[0xae6340,0x398172],A13:[0xf28a0a,0x4b5b74]})[code]||[0x155eef,0xff9f25]
  const pieces=items||['蓝色工件','橙色工件']
  const cell=build({...base,scene,hues,roundObject:['A05','A10','A12'].includes(code),turn:code==='A03'?90:code==='A07'?30:0,items:pieces,title:name,note:description+(key==='care'?' 仅作托盘交接仿真。':''),
    pick:levels?.slice(0,2)||base.pick,drop:levels?.slice(2)||base.drop,
    routes:pieces.map((v,i)=>v+' → '+(i?'右':'左')+'目标位')})
  return code==='A13'?printingCell(cell):cell
}
export const routeFor=(plan,tool='sim')=>plan?.key?'#'+tool+'/'+plan.key+(plan.scene?'/'+plan.scene.id:''):'#'+tool
export function rgb(n){return [16,8,0].map(k=>((n>>k)&255)/255)}
export function fixedXML(boxes){
  return boxes.map(({name,kind,pos,size,color,yaw=0})=>'<geom name="'+name+'" type="box" euler="0 0 '+yaw+'" size="'+size.map(v=>v*.5).join(' ')+'" pos="'+pos.join(' ')+'" rgba="'+rgb(color).join(' ')+' '+(kind==='guard'||kind==='person'||kind==='chair'?.22:1)+'"/>').join('\n')
}
