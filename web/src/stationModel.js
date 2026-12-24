import {printTools,printPart} from './printGeometry.js'
import {taskTools,toolObject} from './taskModels.js'
import * as T from 'three'
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js'
import {makeArm} from './rebot.js'
import {mat,part,add,box,cyl} from './sceneParts.js'
import {mountPose} from './model.js'

const mm=([x,y,z])=>[1000*y,1000*z,1000*x]
const V=(...a)=>new T.Vector3(...a)
function tube(p,m,r,...points){
  const curve=new T.CatmullRomCurve3(points.map(v=>V(...v)))
  return part(p,new T.TubeGeometry(curve,points.length*5,r,8),m)
}
function ring(p,m,x,y,z,r,t){
  const o=part(p,new T.TorusGeometry(r,t,12,64),m,x,y,z)
  o.rotation.y=Math.PI/2
  return o
}
function oval(p,m,x,y,z,a,b,c){
  const o=part(p,new T.SphereGeometry(1,22,18),m,x,y,z)
  o.scale.set(a,b,c);return o
}
function bar(p,m,r,a,b){
  const u=V(...a),v=V(...b),mid=u.clone().lerp(v,.5)
  const o=cyl(p,m,...mid.toArray(),r,u.distanceTo(v))
  o.quaternion.setFromUnitVectors(V(0,1,0),v.sub(u).normalize())
  return o
}
const signs=[1,-1]
function chair(p,{floor,metal,ink,white,mint}){
  const fabric=mat(0x559a9e,.01,.68),skin=mat(0xe9d6c3,.02,.6),sweater=mat(0x98acbe,.01,.72),jeans=mat(0x465572,.05,.78)
  box(p,fabric,0,573,1540,718,101,620,46)
  box(p,fabric,0,930,1850,674,775,98,43)
  box(p,sweater,0,1003,1610,501,561,300,145)
  oval(p,sweater,0,1214,1610,233,116,147)
  cyl(p,skin,0,1317,1600,72,125)
  oval(p,skin,0,1450,1582,119,150,124)
  oval(p,white,0,1519,1611,126,96,110)
  for(const s of signs){
    const x=s*420,y=floor+390
    ring(p,ink,x,y,1645,365,25)
    ring(p,metal,x,y,1645,336,11)
    ring(p,metal,x+s*37,y,1645,300,10)
    for(let i=0;i<22;i++){
      const a=i*Math.PI/11
      bar(p,metal,2.7,[x,y,1645],[x,y+336*Math.sin(a),1645+336*Math.cos(a)])
    }
    cyl(p,ink,x,y,1645,54,79,'x')
    cyl(p,metal,x+s*41,y,1645,26,10,'x')
    tube(p,metal,20,[s*313,1366,1990],[s*313,1320,1871],[s*313,905,1810],[s*313,520,1680],[s*313,505,1250],[s*313,floor+155,1180])
    cyl(p,ink,313*s,1367,1968,27,162,'z')
    cyl(p,ink,315*s,floor+99,1180,99,67,'x')
    cyl(p,metal,351*s,floor+99,1180,57,9,'x')
    box(p,ink,320*s,853,1454,98,73,680,30)
    bar(p,metal,18,[304*s,482,1330],[304*s,838,1330])
    bar(p,metal,18,[303*s,489,1280],[303*s,floor+113,1030])
    box(p,ink,146*s,floor+95,1001,283,31,287,13)
    box(p,jeans,126*s,687,1386,227,175,639,82)
    bar(p,jeans,87,[126*s,684,1136],[126*s,floor+197,1074])
    box(p,ink,122*s,floor+175,1004,155,126,304,58)
    bar(p,sweater,75,[197*s,1211,1627],[311*s,963,1498])
    oval(p,sweater,202*s,1209,1626,75,76,73)
    oval(p,sweater,311*s,963,1498,76,72,66)
    bar(p,sweater,63,[311*s,963,1498],[321*s,949,1215])
    oval(p,skin,321*s,940,1149,54,49,92)
  }
  for(const s of signs)box(p,mint,s*731,645,520,30,42,410,15)
  box(p,mint,0,633,731,1455,27,20,8)
  box(p,white,0,floor+83,575,640,50,346,22)
}
function lab(p,{ink,metal,white,blue}){
  box(p,metal,0,1857,-105,58,147,56,8)
  for(const s of signs){
    box(p,ink,s*449,1897,-100,59,54,58,9)
    cyl(p,metal,s*449,1809,-70,41,30)
    cyl(p,ink,s*449,1792,-70,33,12)
    cyl(p,blue,s*449,1784,-70,19,5)
    box(p,ink,s*692,29,540,83,50,390,13)
    for(let i=-6;i<=6;i++)for(let j=0;j<4;j++)
      cyl(p,ink,s*(396+j*56),650.4,516+i*29,4,1,'y',8)
  }
  for(let i=0;i<11;i++)box(p,ink,221,359+i*17,44,82,5,5,1)
  box(p,ink,0,621,738,228,46,12,5)
  box(p,metal,0,652,540,176,4,176,2)
  box(p,ink,0,655,540,144,3,144)
  for(let i=0;i<25;i++)if((0x16c8593>>i)&1)box(p,white,20*(i%5-2),657,540+20*(Math.floor(i/5)-2),20,2,20)
}
function trainer(p,{floor,ink,white,metal,blue,red,yellow}){
  for(let i=-8;i<=8;i++)box(p,metal,100*i,650.4,457,1,1,406)
  for(let j=0;j<5;j++)box(p,metal,0,650.4,256+j*100,1600,1,1)
  for(const s of signs){
    for(const z of [-299,782])cyl(p,ink,s*785,(472+floor)/2,z,74,472-floor)
    for(const x of [89,130])cyl(p,metal,x*s,1124,73,9,863)
    box(p,blue,109*s,1126,75,20,825,21,4)
    for(const h of [718,1532]){
      cyl(p,ink,109*s,h,75,27,35,'z')
      cyl(p,metal,109*s,h,95,20,9,'z')
    }
    box(p,white,254*s,602,956,8,86,5)
    cyl(p,metal,228*s,577,990,21,69,'z')
  }
  cyl(p,ink,0,576,1024,25,485,'x')
  box(p,ink,-562,664,805,509,17,201,11)
  box(p,mat(0x00867b),-559,677,806,391,15,142,4)
  box(p,ink,-572,689,803,104,15,83,4)
  for(let i=0;i<12;i++)for(const z of [753,856])box(p,metal,-706+i*26,697,z,10,19,10)
  for(let i=0;i<6;i++)for(const z of [762,862]){
    const x=-179+i*126
    cyl(p,white,x,668,z,31,7)
    cyl(p,[red,yellow,ink,blue,red,ink][i],x,682,z,24,27)
    cyl(p,ink,x,697,z,10,5)
  }
  for(const [x,t,m] of [[-179,325,red],[199,451,blue]])
    tube(p,m,9,[x,700,762],[x,779,738],[t-45,804,882],[t,699,862])
  cyl(p,yellow,725,677,798,107,25)
  cyl(p,ink,725,707,798,55,37)
  cyl(p,red,725,746,798,75,53)
}
function factory(p,{ink,white,metal,blue,red,yellow,floor}){
  const mid=(floor+603)/2
  box(p,ink,0,641,520,2105,15,424)
  box(p,white,0,mid,176,1670,603-floor-78,1110,32)
  for(const s of signs){
    for(const z of [-379,801]){
      box(p,ink,s*863,1318,z,61,1426,61,6)
      box(p,metal,s*863,1318,z+32,14,1398,3)
      box(p,metal,s*895,1318,z,3,1398,13)
    }
    for(const y of [579,1984])box(p,ink,s*864,y,202,61,60,1192,5)
    box(p,white,s*403,mid,756,792,604-floor-106,37,13)
    box(p,ink,s*55,mid+65,783,27,183,28,11)
    for(let j=0;j<6;j++)box(p,ink,s*615,mid-105+j*15,776,210,5,3)
    for(const z of [300,741])box(p,metal,s*947,610,z,308,95,24,7)
    for(let i=0;i<6;i++)cyl(p,ink,(840+i*45)*s,627,518,23,413,'z')
    box(p,ink,s*689,floor+26,519,99,52,120,9)
    box(p,ink,s*104,1330,851,26,263,36,12)
    for(const h of [1208,1450])box(p,ink,s*104,h,828,27,24,46,7)
  }
  for(const h of [566,1980])box(p,ink,0,h,804,1751,72,70,8)
  box(p,ink,0,1310,805,23,1320,24,2)
  box(p,yellow,-766,1139,853,126,201,62,13)
  cyl(p,red,-766,1167,918,42,71,'z')
  cyl(p,ink,-766,1082,888,22,17,'z')
  box(p,ink,938,1268,510,221,73,418,22)
  box(p,mat(0x335383),1010,1277,736,304,383,7,4)
  for(let i=0;i<4;i++){
    box(p,white,1010,1417-i*53,741,227,9,4)
    box(p,blue,976,1396-i*53,741,163,9,5)
  }
  box(p,mat(0x12ca93),1010,1140,741,220,52,6,6)
  for(const [i,m] of [mat(0x0bcc82),yellow,red].entries()){
    cyl(p,ink,785,2010+79*i,-236,57,17)
    cyl(p,m,785,2050+79*i,-236,55,66)
  }
  cyl(p,ink,785,2248,-236,58,21)
}


export function stationModel(scene,plan){
  const {key,scale:k,baseZ}=plan,care=key==='care',edu=key==='education'
  const root=add(scene,new T.Group()),rig=add(root,new T.Group(),0,baseZ,0)
  root.name='SophiRobot_'+key
  rig.scale.setScalar(k)
  const white=mat(0xf1f5fb,.14),metal=mat(0xa7b5c7,.7),ink=mat(0x1c2837),blue=mat(plan.accent),mint=mat(0x68c6b8),red=mat(0xee3821),yellow=mat(0xffbd12)
  const floor=-baseZ/k,palette={white,metal,ink,blue,mint,red,yellow,floor}
  const glass=mat(0x83cddf,.1,.12)
  Object.assign(glass,{transparent:true,opacity:.115,depthWrite:false,side:T.DoubleSide})
  const skins=[]
  function solid(item){
    const {name,kind,pos,size,color,round}=item
    const m=kind==='guard'?glass:mat(color,.19)
    const mesh=box(root,m,...mm(pos),...mm(size),1000*(round||0))
    mesh.name=name
    mesh.rotation.y=item.yaw||0
    if(name.startsWith('printer_wall')||name==='printer_back'){
      Object.assign(m,{color:new T.Color(0x7090a7),transparent:true,opacity:.25,depthWrite:false})
      mesh.castShadow=false
    }
    if(m===glass){skins.push(mesh);mesh.castShadow=false}
    if(['chest','bumper','display'].includes(name))skins.push(mesh)
    return mesh
  }
  for(const shape of [...plan.hardware,...plan.fixtures]){
    if(shape.name!=='half_spool'&&!['chair','person'].includes(shape.kind))solid(shape)
  }
  const barrier=solid(plan.obstruction)
  const base=edu?650:key==='industry'?floor+220:floor+255
  box(rig,metal,0,1652,-37,95,112,91,19)
  box(rig,ink,0,1738,79,223,92,19,9)
  for(const s of signs){
    cyl(rig,metal,s*66,1738,90,29,11,'z')
    cyl(rig,ink,s*66,1738,97,24,8,'z')
    cyl(rig,mat(0x2f679b),s*66,1738,102,16,5,'z')
    cyl(rig,ink,s*131,1738,0,32,12,'x')
    box(rig,metal,s*155,1121,-42,22,884,162,8)
    box(rig,blue,s*168,1121,-42,11,876,48,3)
    for(const z of [-108,24])cyl(rig,metal,s*174,1121,z,8,860)
    box(rig,white,s*159,1566,-42,45,53,182,13)
    box(rig,white,s*159,680,-42,45,53,182,13)
    if(!edu)skins.push(box(rig,white,s*177,1117,-128,32,917,48,11))
  }
  for(let x=-120;x<=120;x+=20)box(rig,mat(0x374456),x,(base+1260)/2,56,4,1260-base,5)
  if(!edu)skins.push(box(rig,white,0,base+118,-42,318,240,237,26))
  if(!care)box(rig,blue,0,1410,132,116,13,6,3)
  if(key==='research'||care){
    for(const s of signs){
      for(const z of [-202,202])cyl(rig,ink,240*s,floor+70,z,69,66,'x')
      for(let j=0;j<6;j++)box(rig,ink,s*(39+13*j),base+105,78,5,83,4)
      if(care)tube(rig,mint,15,[s*153,1532,-61],[s*217,1522,-90],[s*218,1358,-90],[s*155,1345,-61])
    }
    box(rig,ink,0,floor+187,361,332,44,16,8)
    box(rig,blue,0,floor+187,371,234,9,4)
    cyl(rig,yellow,201,floor+258,236,45,14)
    cyl(rig,red,201,floor+280,236,33,35)
  }
  if(care){
    skins.push(tube(rig,mint,6,[0,1408,158],[-54,1464,158],[-32,1487,158],[0,1464,158],[32,1487,158],[54,1464,158],[0,1408,158]))
    chair(rig,palette)
  }else if(edu)trainer(rig,palette)
  else if(key==='research')lab(rig,palette)
  else factory(rig,palette)

  const arms=signs.map((s,i)=>{
    const mount=mountPose(plan,i),[w,x,y,z]=mount.quat
    const slide=add(rig,new T.Group(),s*200,0,-42)
    slide.name=i?'right_carriage':'left_carriage'
    box(slide,metal,-s*13,0,0,26,240,194,6)
    box(slide,blue,-s*26,0,0,20,222,163,6)
    const arm=add(slide,makeArm(T))
    arm.quaternion.set(y,z,x,w)
    arm.name=i?'right_arm':'left_arm'
    arm.traverse(o=>{if(o.isMesh&&o.name.endsWith('_green'))o.material=white})
    for(const name of ['gripper_left','gripper_right'])
      box(arm.getObjectByName(name),ink,0,name==='gripper_left'?-18:18,6,20,42,12,2).name='pad'
    skins.push(box(slide,white,54*s,0,0,116,157,181,44))
    cyl(slide,blue,s*106,0,0,62,17,'x')
    skins.push(box(arm.getObjectByName('link1'),white,0,0,48,106,108,106,27))
    for(const [name,a,b] of [['link2',-118,0],['link3',108,-72]]){
      const shell=add(arm.getObjectByName(name),new T.Group(),a,b,-26)
      skins.push(shell)
      box(shell,white,0,0,0,142,83,84,23)
      for(const dir of signs)box(shell,blue,0,dir*42,0,87,4,13,2)
    }
    const wrist=add(arm.getObjectByName('gripper_end'),new T.Group(),-81,0,57)
    wrist.name=(i?'right':'left')+'_wrist_camera_mockup'
    wrist.scale.setScalar(plan.printing?1:1/k)
    wrist.rotation.y=.53
    box(wrist,metal,-5,0,-18,12,24,34,3)
    box(wrist,ink,0,0,0,23,42,42,5)
    for(const j of [-1,1]){
      cyl(wrist,metal,12,12*j,0,7,2,'x')
      cyl(wrist,mat(0x1f335c),13,12*j,0,5,3,'x')
    }
    return {slide,arm,wrist}
  })
  const tools=plan.printing?printTools(rig,plan):plan.scene?taskTools(rig,plan):null,updates=[]
  const blocks=plan.hues.map((color,i)=>{
    const item=add(root,new T.Group())
    item.name=plan.printing?['成品板','空卷','空板','满卷'][i]:plan.items[i]
    item.scale.setScalar(k)
    if(plan.printing){printPart(item,i);return item}
    if(plan.scene){updates.push(toolObject(item,plan,i));return item}
    box(item,mat(color),0,0,0,66,72,78,care?11:4)
    if(care){
      box(item,white,0,i?20:0,0,67,11,79,5)
      if(!i)box(item,white,0,41,0,32,14,10,4)
    }
    if(key==='industry')cyl(item,ink,0,36,0,14,1)
    return item
  })
  const marks=Array.from({length:40},()=>part(root,new T.SphereGeometry(k*6,9,7),red))
  const home=plan.motion(0)
  function update(a={},mode=0){
    skins.forEach(m=>m.visible=mode!==1)
    tools?.(a.task);updates.forEach(update=>update(a.task))
    barrier.visible=!!a.obstacle
    arms.forEach(({slide,arm,wrist},i)=>{
      wrist.visible=a.wristKit==null||a.wristKit==='pair'||a.wristKit===(i?'right':'left')
      const j=i*9
      slide.position.y=a.q?(a.z[i]-baseZ)/k:840+1000*home[j]/k
      arm.userData.pose(a.q?.[i]??home.slice(j+1,j+7),a.q?a.grip[i]/(100*k):20*home[j+7]/k)
    })
    blocks.forEach((b,i)=>{
      const pose=a.blocks?.[i]?.pose??(i>=2?a.task?.extra?.slice((i-2)*7,(i-1)*7):null)
      b.visible=!!pose||!a.q
      b.position.set(...mm(pose??plan.parts[i].initial))
      if(!pose&&plan.parts[i].quat){const [w,x,y,z]=plan.parts[i].quat;b.quaternion.set(y,z,x,w)}
      if(pose)b.quaternion.set(pose[5],pose[6],pose[4],pose[3]).normalize()
    })
    marks.forEach((o,i)=>{
      const pt=a.points?.[i]
      o.visible=!!pt&&(a.markers||pt.kind==='fault')
      if(o.visible){o.position.set(...mm(pt.xyz));o.material=pt.kind==='fault'?red:pt.kind==='grip'?yellow:blue}
    })
  }
  update()
  return {root,update}
}

export function stationView(plan,cam,ctrl,i){
  const {key,scale:k,deck}=plan
  if(plan.printing){
    const [x,y,z,h,w,dir]=[
      [0,984,172,2480,2520,[.69,.73,1]],
      [369,920,426,656,934,[-1,.54,-.155]],
      [-46,900,435,1630,1830,[0,1,-.001]],
      [-433,872,413,652,924,[-.6,.42,-1]]
    ][i]||[]
    if(!dir)return
    ctrl.target.set(x*k,plan.baseZ+y*k,z*k)
    const dist=Math.max(h,w/cam.aspect)*k*.5/Math.tan(cam.fov*Math.PI/360)
    cam.position.copy(ctrl.target).addScaledVector(V(...dir).normalize(),dist)
    ctrl.update()
    return
  }
  const [height,width,y,z,from]={
    research:[2660,2170,936,245,[.42,.36,1]],
    education:[1030,1270,262,156,[.43,.54,1]],
    industry:[2880,2770,968,216,[.42,.32,1]],
    care:[2190,2270,736,583,[-1,.38,.36]]
  }[key]
  const direction=[from,[.025,plan.scene?1.14:.76,1],[0,1,.001],[1,.12,.02]][i]||from
  const h=i===1?1180*k:i===2?Math.max(width,2180*k):height
  const w=i===1?1840*k:i===2?2210*k:width
  ctrl.target.set(0,i===1?deck+164*k:y,i===1?475*k:z)
  const dist=Math.max(h,w/cam.aspect)*.5/Math.tan(cam.fov*Math.PI/360)
  cam.position.copy(ctrl.target).addScaledVector(V(...direction).normalize(),dist)
  ctrl.update()
}

// A portable, static snapshot of the visible scene. Native joints live in URDF/MJCF.
export async function stationGLB(plan,sample,mode=0){
  const scene=new T.Scene(),unit=add(scene,new T.Group())
  unit.scale.setScalar(.001)
  const model=stationModel(unit,plan)
  model.update(sample,mode)
  try{return await new GLTFExporter().parseAsync(scene,{binary:true,onlyVisible:true})}
  finally{scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
}
