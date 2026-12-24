import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {makeCore} from './core'
import {makeArm} from './rebot'
import {parts,fixtures,obstruction,bin,blockSize} from './cell'
import {P,angles} from './params'

import {stationModel,stationView} from './stationModel.js'
import {mat,add,part,box,cyl} from './sceneParts.js'
// Horizontal rounded sections [height, width, depth, fore-aft centre, radius] in mm.
function fairing(parent,finish,sections){
  const vertices=[],indices=[],n=36
  sections.forEach(([y,w,d,z,r],row)=>{
    for(let corner=0;corner<4;corner++){
      const x0=(corner===0||corner===3?1:-1)*(w/2-r)
      const z0=z+(corner<2?1:-1)*(d/2-r)
      for(let j=0;j<=8;j++){
        const a=(corner+j/8)*Math.PI/2
        vertices.push(x0+r*Math.cos(a),y,z0+r*Math.sin(a))
      }
    }
    if(row)for(let j=0;j<n;j++){
      const a=(row-1)*n+j,b=(row-1)*n+(j+1)%n
      indices.push(a,a+n,b,b,a+n,b+n)
    }
  })
  const last=(sections.length-1)*n
  for(let i=1;i<n-1;i++)indices.push(0,i,i+1,last,last+i+1,last+i)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vertices.length*2/3),2))
  g.setIndex(indices);g.computeVertexNormals()
  return part(parent,g,finish)
}
// Batch fasteners / rails by material; keep each kinematic group separate.
function bake(p){
  const packs=new Map()
  for(const m of p.children.slice()){
    if(!m.isMesh)continue
    m.updateMatrix()
    let geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry
    geo.applyMatrix4(m.matrix)
    if(!packs.has(m.material))packs.set(m.material,[])
    packs.get(m.material).push(geo)
    p.remove(m)
  }
  for(let [m,geo] of packs)part(p,mergeGeometries(geo),m)
}
function film(p,x,y,z,w,h){
  const g=new T.PlaneGeometry(w,h)
  const c=document.createElement('canvas');c.width=384;c.height=384
  const ctx=c.getContext('2d'),b=ctx.createRadialGradient(192,192,16,192,192,192)
  b.addColorStop(0,'rgba(28,36,65,.36)');b.addColorStop(.48,'rgba(28,36,65,.16)');b.addColorStop(1,'rgba(28,36,65,0)')
  ctx.fillStyle=b;ctx.fillRect(0,0,384,384)
  const o=new T.Mesh(g,new T.MeshBasicMaterial({map:new T.CanvasTexture(c),depthWrite:false,transparent:true}))
  o.rotation.x=-Math.PI/2;add(p,o,x,y,z)
}
export function machine(world,plan){
  const root=add(world,new T.Group()),core=add(root,makeCore(T)),frame=add(root,new T.Group())
  const al=mat(0xc3cbd6,.55,.34),white=mat(0xf3f5fa,.18,.32),black=mat(0x202631),dark=mat(0x141921,.22),blue=mat(0x243fc1),steel=mat(0x9ea9b6,.72,.24),rim=mat(0x535c6a),glass=mat(0x101c29,.62,.1)
  const yellow=mat(0xffbb13,.04),red=mat(0xe22a27,.15)
  const steelBolt=(p,x,y,z,r=6)=>{cyl(p,rim,x,y,z,r,3,'z',16);cyl(p,al,x,y,z+1.6,r*.82,1.5,'z',16);cyl(p,dark,x,y,z+2.5,r*.49,.6,'z',6)}
  const cover=add(root,new T.Group())
  const light=mat(0x1266ff,.12,.19), pearl=mat(0xe2e7f0,.32,.36)
  light.emissive.setHex(0x064fff);light.emissiveIntensity=.62
  // Replace the original cosmetic skins in exterior mode. Retain the complete CAD below.
  fairing(cover,black,[[36,610,832,0,32],[42,626,848,0,42],[49,P.skin[1],P.skin[0],0,44],[109,P.skin[1],P.skin[0],0,44],[113,626,848,0,42]])
  fairing(cover,white,[[113,624,846,0,40],[117,P.skin[1],P.skin[0],0,44],[198,P.skin[1],P.skin[0],0,44],
    [210,627,847,0,46],[219,624,836,0,52],[251,607,786,0,55],[256,588,758,0,52]])
  box(cover,pearl,0,256,0,466,4,682,2)
  for(const s of [-1,1]){
    box(cover,dark,0,101,s*426,228,27,8,4)
    box(cover,light,0,101,s*431,178,10,5,2)
    for(let j=0;j<7;j++)box(cover,black,s*315,136+9*j,-175,2,4,108,1)
    for(const z of [-317,317])cyl(cover,rim,s*214,259,z,5,2,'y',8)
    box(cover,rim,s*315,164,-62,1,90,2)
  }
  box(cover,black,0,259,289,232,6,42,3)
  for(let x of [-85,-40]){cyl(cover,steel,x,262,289,13,5);cyl(cover,dark,x,266,289,10,4)}
  box(cover,glass,47,263,289,96,4,26,2)
  cyl(cover,yellow,205,260,240,27,9);cyl(cover,red,205,273,240,13,21);cyl(cover,red,205,286,240,23,12)
  bake(cover)
  // Two crossmembers spanning the 40 mm original longitudinal extrusions.
  for(const z of [-132,48]){
    box(frame,al,0,230,z,600,40,80,3)
    for(const k of [0,1]) box(frame,rim,0,250.2,z+(k?20:-20),592,1,5)
    for(const s of [-1,1]){
      box(frame,black,s*280,205,z,40,10,80)
      for(const off of [-20,20]) cyl(frame,rim,s*280,252,z+off,6,5,'y',12)
    }
  }
  const skins=[],both=[],ghost=add(root,new T.Group())
  const column=add(frame,new T.Group(),0,0,P.mastZ)
  const shell=add(ghost,new T.Group(),0,0,P.mastZ)
  const belt=plan.id==='B', w=plan.mastWidth, half=w/2
  const {railX,railPitch,slideX,driveX,faceX,plate,neck}=plan
  const face=slideX+P.slideThickness, mid=(P.railTop+P.railBottom)/2
  const graphite=mat(0x353f50,.56,.34),rubber=mat(0x151923,.12,.66)
  const profile=(p,m,x,y,z,width,height,depth,c,bores=[])=>{
    const sh=new T.Shape(),u=width/2,v=height/2
    sh.moveTo(-u+c,-v)
    for(const [a,b] of [[u-c,-v],[u,-v+c],[u,v-c],[u-c,v],[-u+c,v],[-u,v-c],[-u,-v+c]])sh.lineTo(a,b)
    sh.closePath()
    for(const [a,b,r] of bores){
      const hole=new T.Path();hole.absarc(a,b,r,0,2*Math.PI,true);sh.holes.push(hole)
    }
    return part(p,new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false}),m,x,y,z)
  }
  // A continuous central box and one foot. B's side drives sit behind slotted skins.
  box(column,al,0,262,0,450,24,266,5)
  const h=P.railTop-274, cy=274+h/2
  box(column,graphite,0,cy,0,railX*2,h,200,5)
  box(column,black,0,cy,-104,2*railX-12,h,8,2)
  for (const s of [-1,1]) {
    for(const z of [-110,-70,70,110]){
      cyl(column,steel,s*195,275,z,11,2)
      cyl(column,black,s*195,280,z,7,8,'y',6)
    }
    const path=new T.Shape()
    path.moveTo(0,0);path.lineTo(0,148);path.lineTo(210-half,0);path.closePath()
    for(const z of [-48,14]){
      const rib=part(column,new T.ExtrudeGeometry(path,{depth:12,bevelEnabled:false}),al,s*half,274,z)
      if(s<0){rib.rotation.y=Math.PI;rib.position.z+=12}
    }
    for(let y=332;y<1600;y+=138)cyl(column,al,s*(railX-22),y,-109,4,3,'z',6)
    if(belt){
      box(column,graphite,s*(railX+half-12)/2,426,0,half-railX-12,304,200,4)
      // Full-height load paths front and rear, clear channel between them.
      for(const k of [-1,1]){
        box(column,graphite,s*(railX+half-6)/2,1099,k*96,half-railX-6,1042,8,1)
        box(shell,graphite,s*(half-3),1099,k*73,6,1042,64,2)
        box(shell,black,s*(half-3),1099,k*42,7,1042,4,1)
      }
      for(const [y,dy] of [[663,170],[1580,80]])box(shell,graphite,s*(half-3),y,0,6,dy,82,2)
      box(shell,graphite,s*(half-6),426,0,12,304,202,4)
      box(shell,graphite,s*(half-4),cy,-103,10,h,14,4)
    }else{
      box(column,rim,s*(half-9),cy,101,18,h,14,2)
      box(shell,black,s*(half-9),1067,109,5,1056,3,1)
      box(column,black,s*(half-34),1043,101,19,1090,4,2)
      for(let y=560;y<1580;y+=85)steelBolt(column,s*(half-34),y,104,4)
    }
  }
  // Fixed throat and bib. Keep the wide front entirely ahead of the moving plates.
  box(shell,black,0,940,106,w,1332,14,6)
  box(shell,graphite,0,940,114,w-16,1328,11,4)
  for(const side of [-1,1]){
    box(shell,dark,side*(half-38),945,120,5,1310,3,1)
    box(shell,rim,side*(half-31),945,120,2,1310,2)
    for(let y of [320,870,1180])steelBolt(shell,side*(half-17),y,120,4)
  }
  box(shell,black,0,869,121,w-20,3,2)
  fairing(shell,graphite,[[270,w+40,248,0,27],[286,w+40,248,0,27],[372,w+20,240,4,24],[380,w+8,236,4,21]])
  fairing(shell,white,[[1200,w-18,66,137,23],[1208,w+4,81,143.5,30],[1222,w+14,89,147.5,34],
    [1370,357,94,166,40],[1420,368,95,166.5,40],[1506,368,95,166.5,40],
    [1545,353,88,163.5,39],[1585,318,74,151,34],[1614,280,66,148.5,31],[1623,252,64,143,30]])
  box(shell,white,0,1458,130,w-6,349,58,18)
  box(shell,black,0,1453,214,147,17,6,3)
  box(shell,light,0,1453,218,139,11,5,2)
  for(let j=0;j<3;j++)for(let k=-4;k<=4;k++)
    cyl(shell,black,k*11+5*(j%2),1292+10*j,202+1.4*j,3.1,3,'z',14)
  fairing(shell,white,[[1609,w+20,277,20,41],[1615,w+32,293,20,46],[1623,w+32,293,20,46],
    [1636,w+16,276,17,42],[1652,w-44,235,12,42],[1660,w-96,184,10,42]])
  // Local stage axes: +Z points out of each wall, +Y is vertical, X spans mast depth.
  for(let i=0;i<2;i++){
    const s=i?-1:1
    const local=parent=>{
      const o=add(parent,new T.Group(),0,0,P.mastZ);o.rotation.y=s*Math.PI/2;return o
    }
    const fixed=local(frame),mount=local(root)
    mount.name=i?'Right carriage':'Left carriage'
    const moving=add(mount,new T.Group()),drive=[],beltRuns=[]
    for(const k of [-1,1]){
      const x=k*railPitch/2, length=P.railTop-P.railBottom
      box(fixed,black,x,mid,railX+1,26,length,2)
      box(fixed,steel,x,mid,railX+9,16,length,14,1)
      box(fixed,al,x,mid,railX+19,21,length,6,1)
      for(let j=0;j<16;j++)cyl(fixed,black,x,P.railBottom+30+j*60,railX+22,3,1,'z',10)
      for(const j of [-1,1]){
        box(mount,steel,x,78*j,railX+35,38,62,26,2)
        for(const l of [-1,1])box(mount,blue,x,78*j+27*l,railX+35,37,7,26,1)
      }
      box(fixed,blue,0,mid+k*438,railX+4,16,28,8,2)
    }
    if(!belt){
      for(const y of [646,1596]){
        box(fixed,black,0,y,driveX-4,60,34,52,3)
        cyl(fixed,steel,0,y,driveX,17,42)
        for(const t of [-1,1])steelBolt(fixed,t*21,y,driveX+23,4)
      }
      box(fixed,dark,0,514,driveX,66,154,60,5)
      box(fixed,steel,0,585,driveX,68,12,60,2)
      cyl(fixed,steel,0,610,driveX,17,38)
      cyl(fixed,steel,0,1121,driveX,9.5,912)
      const screw=add(fixed,new T.Group(),0,0,driveX), points=[]
      for(let j=0;j<=182*12;j++){const a=j*Math.PI/6;points.push(new T.Vector3(Math.sin(a)*9.5,665+j*plan.lead/12,Math.cos(a)*9.5))}
      part(screw,new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length-1,1.1,5,false),rim)
      drive.push(screw)
      cyl(mount,al,0,0,driveX,16,100)
      box(mount,rim,0,0,slideX-2,36,64,4,1)
    }else{
      const r=plan.pulleyRadius, bottom=620,top=1570
      for(const y of [bottom,top]){
        const spindle=add(fixed,new T.Group(),0,y,driveX)
        drive.push(spindle)
        cyl(fixed,rim,0,y,railX+8,12,16,'z')
        cyl(spindle,steel,0,0,0,r-2,26,'z')
        for(const dz of [-14,14])cyl(spindle,al,0,0,dz,r+3,2,'z')
        cyl(spindle,dark,0,0,16,8,5,'z',6)
        for(let k=0;k<6;k++)cyl(spindle,rim,16*Math.cos(k*Math.PI/3),16*Math.sin(k*Math.PI/3),15,3,2,'z',12)
        const arc=new T.Shape(), a=y===top?0:Math.PI
        arc.absarc(0,0,r+2,a,a+Math.PI,false);arc.absarc(0,0,r-2,a+Math.PI,a,true);arc.closePath()
        part(fixed,new T.ExtrudeGeometry(arc,{depth:22,bevelEnabled:false}),rubber,0,y,driveX-11)
      }
      for(const k of [-1,1]){
        box(fixed,rubber,k*r,(top+bottom)/2,driveX,4,top-bottom,22)
        // Exposed belt edge and inner teeth, visible with the side covers hidden.
        box(fixed,rim,k*r,(top+bottom)/2,driveX+11,4,top-bottom,1)
        const teeth=add(fixed,new T.Group())
        for(let y=bottom+5;y<top;y+=10)box(teeth,rim,k*(r-3),y,driveX,2,4,22)
        bake(teeth);beltRuns.push({teeth,k})
      }
      box(mount,blue,r,0,driveX+14,24,89,8,1)
      for(const k of [-1,1])box(mount,steel,r+6*k,0,driveX,8,88,20,1)
    }
    const locks=[],slots=[]
    for(const k of [-1,1])for(const j of [-1,1]){
      // B uses a narrower pattern inside the pass-through neck, A uses perimeter bolts.
      locks.push([k*(belt?26:78),j*(belt?61:87),4.3])
      slots.push([k*P.slotPitch[0]/2,j*P.slotPitch[1]/2,4])
    }
    profile(mount,steel,0,0,slideX,P.slideDepth,P.slide,P.slideThickness,12,locks)
    if(!belt)for(const k of [-1,1]){
      box(mount,white,0,k*110,face+2,158,14,4,2)
      box(mount,blue,0,k*110,face+5,64,5,2,1)
    }
    const bracket=add(mount,new T.Group())
    bracket.name=plan.adapter
    if(belt){
      profile(bracket,graphite,0,0,face,76,150,neck,8,locks)
      // Short shoulder fairing fixed to the outer flange.
      for(const k of [-1,1]){
        box(bracket,white,0,104*k,face+neck+9,190,12,22,5)
        box(bracket,white,k*120,0,face+neck+9,10,156,22,4)
      }
    }
    profile(bracket,belt?white:al,0,0,face+neck,...plate,belt?24:12,[...locks,...slots])
    for(const [x,y] of locks){
      cyl(bracket,rim,x,y,faceX-(plate[2]+neck+10)/2,4,plate[2]+neck+10,'z')
      if(!belt)steelBolt(bracket,x,y,faceX+1,6)
    }
    if(belt){
      // Two removable shells around the fixed motor case. Leave the front and back slots open.
      for(const k of [-1,1]){
        box(bracket,graphite,0,79*k,faceX+6,136,16,12,4)
        box(bracket,white,0,78*k,faceX+34,126,18,56,8)
        for(const j of [-1,1])box(bracket,white,56*j,64*k,faceX+37,14,22,50,6)
      }
      box(bracket,blue,-s*63,65,faceX+34,3,6,30,1)
    }
    const fasteners=add(bracket,new T.Group(),0,0,faceX)
    fasteners.name='M8 clamps'
    for(const [u,v] of slots){
      cyl(fasteners,steel,u,v,0,3.96,24,'z')
      const ring=new T.Shape(),bore=new T.Path()
      ring.absarc(0,0,11,0,Math.PI*2,false);bore.absarc(0,0,4.3,0,Math.PI*2,true)
      ring.holes.push(bore)
      part(fasteners,new T.ExtrudeGeometry(ring,{depth:2,bevelEnabled:false}),steel,u,v,10)
      cyl(fasteners,black,u,v,16,6.5,8,'z')
      cyl(fasteners,rim,u,v,20.15,3.6,.32,'z',6)
    }
    // Rear energy chains. Separate equal-length loops with a fixed and a travelling end.
    const chain=add(root,new T.Group(),s*62,0,P.mastZ)
    const seg=new T.InstancedMesh(new T.BoxGeometry(32,15,21),black,56);chain.add(seg)
    const follower=new T.Object3D()
    function feed(y){
      const fixed=mid,R=48, arcLength=Math.PI*R
      const y0=(fixed+y-(16*56-arcLength))/2
      for(let n=0;n<56;n++){
        const d=(n+.5)*16-fixed+y0, a=Math.max(0,Math.min(Math.PI,d/R))
        follower.position.set(0,(d<0?y0-d:d>arcLength?y0+d-arcLength:y0-R*Math.sin(a)),-192+R*Math.cos(a))
        follower.rotation.x=a
        follower.updateMatrix();seg.setMatrixAt(n,follower.matrix)
      }
      seg.instanceMatrix.needsUpdate=true;seg.frustumCulled=false
    }
    const tab=belt?face+neck+8:slideX+8
    const elbow=box(moving,steel,s*168,0,tab,144,28,16,2)
    elbow.name='Cable return elbow'
    box(moving,graphite,s*240,0,(tab+62)/2,20,28,tab-46,2)
    box(column,black,s*62,mid+10,-126,36,20,36,2)
    bake(fixed);bake(mount);bake(bracket);bake(fasteners)
    const arm=add(bracket,makeArm(T),0,0,faceX)
    arm.rotation.x=Math.PI/2
    arm.traverse(o=>{
      if(!o.isMesh)return
      if(o.name.endsWith('_green'))o.material=white
      if(o.name.startsWith('cnc'))o.material=al
      if(o.name==='link1')o.material=rim
    })
    for(const name of ['gripper_left','gripper_right']){
      const pad=box(arm.getObjectByName(name),rubber,0,name==='gripper_left'?-18:18,6,20,42,12,2)
      pad.name='Finger pad';pad.visible=false
    }
    const shoulder=add(bracket,new T.Group(),0,0,faceX)
    skins.push(shoulder)
    // End panels stop before the rotating J1 shaft.
    for(let k of [-1,1]){
      box(shoulder,white,k*100,0,63,34,175,146,16)
      box(shoulder,white,k*86,76,61,55,49,142,17)
      if(k===-s){
        box(shoulder,light,k*117,-27,46,4,7,110,2)
        box(shoulder,light,k*117,-37,110,4,7,30,2).rotation.x=.78
        for(const y of [-60,57])cyl(shoulder,rim,k*117,y,9,4,2,'x',10)
      }
    }
    box(shoulder,white,0,81,61,171,41,146,18)
    box(shoulder,white,0,-73,30,181,28,76,12)
    bake(shoulder)
    const knuckle=add(arm.getObjectByName('link1'),new T.Group())
    skins.push(knuckle)
    box(knuckle,white,0,0,48,106,108,106,27)
    cyl(knuckle,rim,0,0,101,28,5,'z')
    cyl(knuckle,pearl,0,0,105,25,4,'z')
    bake(knuckle)
    for(const [name,x,y,z,length,angle] of [['link2',-118,0,-26,144,0],['link3',108,-72,-26,150,0]]){
      const skin=add(arm.getObjectByName(name),new T.Group(),x,y,z)
      skins.push(skin)
      skin.rotation.z=Math.PI/2+angle
      const half=length/2
      fairing(skin,white,[[-half,76,75,0,21],[-half+6,85,85,0,24],[half-8,82,84,0,24],[half,74,75,0,20]])
      for(const k of [-1,1])for(const y of [half-15,15-half])
        cyl(skin,rim,41*k,y,0,2.7,3,'x',10)
      if(name==='link3')fairing(skin,light,[[-half-3,72,72,0,20],[-half+1,76,76,0,21]])
      bake(skin)
    }
    both.push({mount,arm,feed,drive,beltRuns,chain,bracket,fasteners,moving})
  }
  bake(column);bake(shell)
  const bridge=add(frame,new T.Group())
  box(bridge,al,0,P.bridge-30,P.mastZ,w+16,60,232,7)
  box(bridge,white,0,P.bridge-30,P.mastZ+116,w+6,50,8,4)
  for(const x of [-half+22,half-22])steelBolt(bridge,x,P.bridge-30,P.mastZ+121,6)
  const head=add(root,new T.Group(),0,P.bridge-1560,0)
  cyl(head,black,0,1572,-24,54,63);cyl(head,rim,0,1584,-24,52,8)
  cyl(head,dark,0,1545,-24,68,16)
  box(head,white,0,1651,2,268,118,167,32)
  box(head,pearl,0,1651,68,250,108,47,22)
  box(head,dark,0,1651,80,235,95,32,16)
  for(const s of [-1,1]){
    cyl(head,pearl,s*132,1651,1,33,8,'x')
    cyl(head,rim,s*66,1652,97,25,4,'z',48);cyl(head,black,s*66,1652,101,23,5,'z')
    cyl(head,glass,s*66,1652,104,17,4,'z');cyl(head,mat(0x20395c),s*66,1652,106,10,2,'z')
    cyl(head,white,s*66-5,1658,108,2.4,1,'z')
  }
  bake(bridge);bake(frame);bake(head)
  return {root,core,both,update(a,mode=0){
    const apart=mode===3, ratio=apart?(a.apart??100)/100:0
    frame.visible=core.visible=!apart
    bridge.visible=mode!==0;head.visible=mode<2;core.userData.xray(mode===1||mode===2)
    cover.visible=ghost.visible=mode===0
    for(const skin of skins)skin.visible=mode===0
    for(const o of core.children)if(['lid','blue','end'].includes(o.userData.partRole))o.visible=mode!==0&&!a.blocks
    both.forEach(({arm,mount,feed,drive,beltRuns,chain,bracket,fasteners,moving},i)=>{
      mount.visible=!apart||i===(a.leg??0)
      chain.visible=moving.visible=!apart
      mount.position.y=a.z[i];arm.userData.pose(a.q?.[i]??angles(a,i),a.grip[i]/100)
      arm.visible=true
      for(const name of ['gripper_left','gripper_right'])arm.getObjectByName(name).getObjectByName('Finger pad').visible=!!a.blocks
      arm.getObjectByName('link2_frame').visible=!apart&&mode!==2
      bracket.position.z=115*ratio
      arm.position.z=faceX+132*ratio
      fasteners.position.z=arm.position.z+155*ratio
      for(const part of drive){
        if(belt)part.rotation.z=(a.z[i]-P.low)/plan.pulleyRadius
        else part.rotation.y=(a.z[i]-P.low)*2*Math.PI/plan.lead
      }
      for(const {teeth,k} of beltRuns)teeth.position.y=k*((a.z[i]-P.low+5)%10-5)
      feed(a.z[i])
    })
  }}
}
// Keep display geometry in millimetres. Collision shapes and positions come from cell.js.
function workspace(scene){
  const group=add(scene,new T.Group()),station=add(group,new T.Group())
  const mm=([x,y,z])=>[1000*y,1000*z,1000*x]
  const colors=[0x115bea,0xff7917]
  const blue=mat(colors[0],.13,.34),orange=mat(colors[1],.12,.34)
  const white=mat(0xf4f7fc,.12,.48),dark=mat(0x222b3b,.37,.48),alloy=mat(0xaebccc,.6,.29)
  const deck=mat(0xe6ebf1,.15,.51),side=mat(0x8594a8,.37,.34),ink=mat(0x313e53,.2,.5)
  const paints={deck,leg:alloy,riser:side,bin0:mat(0x6e9fe9,.12,.38),bin1:mat(0xffae56,.13,.34)}
  const paint=[blue,orange]
  for(const o of fixtures){
    const [x,y,z]=mm(o.pos),[w,h,d]=mm(o.size)
    const isBin=o.kind.startsWith('bin')
    const inset=o.kind==='riser'?10:0
    box(station,paints[o.kind],x,y-inset/2,z,w,h-inset,d,isBin?2.1:o.kind==='leg'?2:5)
    if(o.kind==='leg'){
      box(station,dark,x,15,z,54,30,54,5)
      box(station,ink,x,315,z+24,7,560,1)
      box(station,ink,x+Math.sign(x)*24,315,z,1,560,7)
      box(station,side,x,577,z,55,56,55,4)
    }
    if(o.kind==='riser'){
      box(station,deck,x,y+h/2-6,z,w+4,12,d+4,4)
      box(station,dark,x,y-h/2+7,z,w+3,12,d+3,4)
      box(station,ink,x,y,z+d/2,84,21,6,3)
      box(station,dark,x,y,z+d/2+3,68,11,3,1)
    }
  }
  for(const z of [365,705]){
    box(station,side,0,568,z,1432,63,34,3)
    box(station,ink,0,581,z+18,1430,5,3)
    box(station,ink,0,556,z+18,1430,5,3)
    for(const x of [-740,740])for(const y of [562,588])cyl(station,ink,x,y,z+28,5,3,'z',8)
  }
  for(const x of [-740,740])box(station,alloy,x,176,535,40,42,305,3)
  box(station,ink,0,613,535,1573,10,429,4)
  box(station,alloy,0,633,750,1500,12,4,2)
  for(let x=-750;x<=750;x+=50){
    box(station,side,x,650.35,724,1.55,.7,x%250?11:21)
  }
  const blocks=parts.map(({pick,place},i)=>{
    const [x,y,z]=mm(place),[w,h,d]=mm(bin),accent=paint[i]
    // Stacking lip, grip and reinforcing ribs on each open tote.
    for(const k of [-1,1]){
      box(station,accent,x,y+h-5,z+k*d/2,w+12,11,17,3)
      box(station,accent,x+k*w/2,y+h-5,z,17,11,d,3)
      box(station,accent,x,y+10,z+k*d/2,w+5,9,12,2)
      box(station,ink,x,y+h-26,z+k*(d/2+1),86,16,4,2)
      for(const j of [-1,1])for(const a of [68,89])
        box(station,accent,x+j*a,y+h/2,z+k*d/2,5,h-10,10,2)
    }
    const [px,py,pz]=mm(pick)
    for(const k of [-1,1])for(const j of [-1,1]){
      box(station,accent,px+k*60,py+.6,pz+j*74,31,1,4)
      box(station,accent,px+k*74,py+.6,pz+j*60,4,1,31)
    }
    const block=add(group,new T.Group()),[bw,bh,bd]=mm(blockSize)
    box(block,accent,0,0,0,bw,bh,bd,4)
    for(const k of [-1,1]){
      box(block,white,0,12,k*(bd/2+.3),bw-6,9,1,1)
      box(block,white,0,bh/2+.25,k*14,30,.7,3)
    }
    box(block,white,0,bh/2+.25,0,5,.7,27)
    bake(block)
    return block
  })
  const barrier=add(group,new T.Group(),...mm(obstruction.pos))
  const red=mat(0xec3d24,.14,.35)
  box(barrier,red,0,0,0,...mm(obstruction.size),5)
  for(let j=0;j<7;j++)box(barrier,dark,0,200-j*66,0,81,20,93,2)
  box(barrier,dark,0,-239,0,93,14,106,3)
  bake(barrier);bake(station)
  const dots=['#eb2932','#06ca7c','#018cdb'].map(c=>new T.MeshBasicMaterial({color:c,depthTest:false,toneMapped:false}))
  const markers=Array.from({length:48},()=>{
    const point=part(group,new T.SphereGeometry(5.9,12,8),dots[0])
    point.castShadow=point.receiveShadow=false;point.renderOrder=8
    return point
  })
  group.visible=false
  return a=>{
    group.visible=!!a.blocks
    if(!group.visible)return
    barrier.visible=!!a.obstacle
    blocks.forEach((obj,i)=>{
      const [x,y,z,w,qx,qy,qz]=a.blocks[i].pose
      obj.position.set(...mm([x,y,z]))
      obj.quaternion.set(qy,qz,qx,w).normalize()
    })
    markers.forEach((obj,i)=>{
      const point=a.points?.[i]
      obj.visible=!!point&&(a.markers||point.kind==='fault')
      if(!obj.visible)return
      obj.position.set(...mm(point.xyz))
      obj.material=dots[point.kind==='fault'?0:point.kind==='grip'?1:2]
      obj.scale.setScalar(point.kind==='fault'?1.65:1)
    })
  }
}

export function createViewer(el,data,plan){
  const scene=new T.Scene()
  const cam=new T.PerspectiveCamera(23,1,30,15000)
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.84;renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.domElement.setAttribute('aria-label',plan.key?plan.name+'三维模型，可拖动旋转、滚轮缩放':'一体立柱双滑台三维模型，可拖动旋转、滚轮缩放')
  el.appendChild(renderer.domElement)
  const room=new RoomEnvironment(),pm=new T.PMREMGenerator(renderer)
  const env=pm.fromScene(room,.035)
  scene.environment=env.texture;scene.environmentIntensity=.59;pm.dispose();room.dispose()
  const sun=add(scene,new T.DirectionalLight(0xfff9f5,1.94),1200,3200,1700)
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-1600,right:1600,top:2050,bottom:-1150,near:60,far:6300})
  sun.shadow.normalBias=2;sun.shadow.bias=-.00015;sun.shadow.radius=3
  add(scene,new T.HemisphereLight(0xe7efff,0xdbe0fd,.52))
  add(scene,new T.DirectionalLight(0xf2f7ff,1.45),-1400,1900,-1300)
  let floor=new T.Mesh(new T.PlaneGeometry(20000,20000),new T.ShadowMaterial({opacity:.115}))
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
  film(scene,0,1,0,1350,1600);film(scene,0,1,0,900,1200)
  let grid=new T.GridHelper(16000,80,0xffffff,0xffffff)
  grid.material.transparent=true;grid.material.opacity=.42;grid.position.y=-2;scene.add(grid)
  scene.fog=plan.key?new T.Fog(0xcbd3df,8800,12900):new T.Fog(0xcbd3df,5600,8900);grid.material.toneMapped=false;
  const work=plan.key?()=>{}:workspace(scene)
  work(data)
  let m=plan.key?stationModel(scene,plan):machine(scene,plan)
  const ctrl=new OrbitControls(cam,renderer.domElement)
  ctrl.enableDamping=false;ctrl.minDistance=450;ctrl.maxDistance=10000;ctrl.maxPolarAngle=1.64;ctrl.screenSpacePanning=true
  let mode=0,idx=0,raf=0
  const tags=['左肩','右肩'].map(name=>{
    const node=document.createElement('span')
    node.className='anchor';node.hidden=true
    el.appendChild(node);return {node,name}
  })
  const pins=['滑台板','转接座','原装底板','压紧件'].map((name,i)=>{
    const node=document.createElement('span')
    node.className='partPin';node.hidden=true;node.textContent=i+1;node.title=name
    el.appendChild(node)
    return node
  })
  function showDims(){
    const leg=data.leg??0, s=leg?-1:1, r=(data.apart??100)/100
    const x=plan.faceX, y=data.z[leg], z=P.mastZ
    const lugs=[[s*(plan.slideX+14),y+105,z+67],[s*(x+115*r),y+81,z+73],
      [s*(x+247*r+10),y+55,z+66],[s*(x+402*r+18),y+45,z-85]]
    const taken=[]
    pins.forEach((n,i)=>{
      n.hidden=true
      if(mode!==3||r<.28||idx!==0)return
      const v=new T.Vector3(...lugs[i]).project(cam)
      const x=(1+v.x)*el.clientWidth/2,y=(1-v.y)*el.clientHeight/2
      if(Math.abs(v.x)>.94||Math.abs(v.y)>.82||taken.some(([u,v])=>Math.hypot(u-x,v-y)<31))return
      taken.push([x,y])
      n.style.cssText='left:'+x+'px;top:'+y+'px'
      n.dataset.pin=String(i)
      n.hidden=false
    })
    const side=Math.cos(ctrl.getAzimuthalAngle())
    tags.forEach(({node,name},i)=>{
      if(mode!==2 || Math.abs(side)<.26){node.hidden=true;return}
      const axis=i?-1:1, flip=side*axis<0, width=el.clientWidth
      const v=new T.Vector3(axis*plan.faceX,data.z[i],P.mastZ+(side>0?80:-80)).project(cam)
      const x=(1+v.x)*width/2, y=(1-v.y)*el.clientHeight/2
      const length=Math.min(88,Math.max(14,(flip?x:width-x)-84))
      node.hidden=(flip?x:width-x)<90 || y<40 || y>el.clientHeight-45
      node.dataset.flip=String(flip)
      node.style.cssText='left:'+x+'px;top:'+y+'px;--len:'+length+'px'
      node.textContent=name+' '+Math.round(data.z[i])
    })
  }
  let overlay=null,wrist=null
  const wristCamera=new T.PerspectiveCamera(82,1,3,6000)
  const wristTarget=new T.Vector3(),wristRotation=new T.Quaternion()
  const wristBackground=new T.Color(0xdce3ee)
  // Optical frames match the head and hand cameras in the A13 MJCF.
  const onboard=new T.PerspectiveCamera(78,1,2,9000)
  function aim(camera,view,aspect){
    camera.aspect=aspect
    camera.updateProjectionMatrix()
    if(view===4){
      const k=plan.scale
      camera.position.set(0,plan.baseZ+1738*k,111*k)
      camera.up.set(0,1,0)
      camera.lookAt(0,plan.baseZ+818*k,481*k)
    }else{
      const tip=m.root.getObjectByName(view===6?'right_arm':'left_arm').getObjectByName('gripper_end')
      tip.getWorldQuaternion(wristRotation)
      tip.localToWorld(camera.position.set(-66,0,48))
      tip.localToWorld(wristTarget.set(34,0,-11))
      camera.up.set(0,0,1).applyQuaternion(wristRotation)
      camera.lookAt(wristTarget)
    }
    camera.updateMatrixWorld()
    return camera
  }
  function renderWrist(){
    if(!wrist||!plan.key)return
    const {element,side}=wrist
    if(!element.isConnected)return
    const w=element.clientWidth,h=element.clientHeight
    if(!w||!h)return
    aim(wristCamera,5+Number(side),w/h)
    const x=element.offsetLeft+element.clientLeft,y=el.clientHeight-element.offsetTop-element.clientTop-h
    const background=scene.background
    scene.background=wristBackground
    renderer.setScissorTest(true);renderer.setScissor(x,y,w,h);renderer.setViewport(x,y,w,h)
    renderer.render(scene,wristCamera)
    renderer.setScissorTest(false);renderer.setViewport(0,0,el.clientWidth,el.clientHeight)
    scene.background=background
  }
  function stationAngle(state){
    if(idx!==7||!plan.printing)return idx
    const clock=state.manual?.printTime??state.time??0
    return clock>=plan.stages[7][0]&&clock<plan.stages[11][0]?3:1
  }
  const mounted=()=>plan.printing&&idx>=4&&idx<=6
  const active=()=>mounted()?aim(onboard,idx,cam.aspect):cam
  const project=([x,y,z])=>new T.Vector3(y,z,x).project(active())
  function render(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;renderer.render(scene,active());renderWrist();showDims();overlay?.()})}
  function pose(i=idx,f=mode){
    idx=i;mode=f;ctrl.enabled=!mounted();m.update(data,mode)
    if(plan.key){stationView(plan,cam,ctrl,stationAngle(data));render();return}
    const detail=f===2, apart=f===3, leg=data.leg??0, s=leg?-1:1
    const task=!!data.blocks
    const dir=task?[[.36,.39,1],[.12,.55,1],[0,1,.001],[1,.17,.05]][i]:[apart?[s*.53,.48,1]:detail?[1.38,.23,1]:[.35,.09,1],[0,.02,1],[apart?s:1,.06,0],[0,.12,-1]][i]
    const span=task?[2380,1070,2050,2290][i]:apart?610:detail?1480:2320
    const dist=Math.max(span,(task?(i===3?1560:i===1?1800:1980):apart?880:detail?1210:1340)/cam.aspect)*.5/Math.tan(cam.fov*Math.PI/360)
    if(task)ctrl.target.set(0,i===1?886:i===2?815:826,i===1?428:184)
    else if(apart)ctrl.target.set(s*390,data.z[leg],P.mastZ)
    else ctrl.target.set(0,detail?1100:890,detail?P.mastZ:48)
    floor.visible=grid.visible=mode<2
    cam.position.copy(ctrl.target).addScaledVector(new T.Vector3(...dir).normalize(),dist)
    ctrl.update();render()
  }
  function size(){const w=el.clientWidth,h=el.clientHeight;if(w*h===0)return
    renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();pose()}
  let observer=new ResizeObserver(size);observer.observe(el)
  ctrl.addEventListener('change',render);size()
  const disposeObject=o=>{o.geometry?.dispose();o.material?.map?.dispose?.();o.material?.dispose?.();if(o.isInstancedMesh)o.dispose()}
  return {
    wrist(element,side){wrist=element?{element,side}:null;render()},
    follow(update){overlay=update;update();return()=>{if(overlay===update)overlay=null}},
    screen(point){
      const p=project(point)
      return {x:(1+p.x)*.5*el.clientWidth,y:(1-p.y)*.5*el.clientHeight,visible:Math.abs(p.z)<1}
    },
    delta(point,dx,dy){
      const p=project(point)
      p.x+=2*dx/el.clientWidth;p.y-=2*dy/el.clientHeight;p.unproject(active())
      return [p.z-point[0],p.x-point[1],p.y-point[2]]
    },
    set(a,nextPlan){
      if(plan!==nextPlan){
        scene.remove(m.root);m.root.traverse(disposeObject)
        plan=nextPlan;m=plan.key?stationModel(scene,plan):machine(scene,plan)
      }
      const angleChanged=stationAngle(a)!==stationAngle(data)
      const sideChanged=a.leg!==data.leg,sceneChanged=!!a.blocks!==!!data.blocks
      work(a)
      data=a
      if(sceneChanged||angleChanged||mode===3&&sideChanged)pose()
      else{m.update(a,mode);render()}
    },pose,skin(f){mode=f;m.update(data,mode);render()},
    dispose(){
      ctrl.dispose();observer.disconnect();cancelAnimationFrame(raf)
      scene.traverse(disposeObject)
      env.dispose();sun.shadow.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();tags.forEach(t=>t.node.remove());pins.forEach(n=>n.remove())
    }}
}

