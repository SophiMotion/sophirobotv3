import * as T from 'three'
import {mat,box,add,cyl} from './sceneParts.js'
import {spool,trayY} from './printPath.js'

const signs=[-1,1]
function ring(p,m,x,y,z,r,t,axis='z'){
 const o=add(p,new T.Mesh(new T.TorusGeometry(r,t,8,48),m),x,y,z)
 if(axis==='x')o.rotation.y=Math.PI/2
 if(axis==='y')o.rotation.x=Math.PI/2
 return o
}
// Flanges rotate in the vertical plane. The gripper spans both outside faces.
function bobbin(p,radius,tint){
 const shell=mat(0xd5e0e9,.21),rim=mat(0x394656),hub=mat(0x1b2530)
 cyl(p,rim,0,0,0,28.5,51,'x')
 if(radius){
   const coil=mat(tint,.1,.46)
   cyl(p,coil,0,0,0,radius,43,'x',56)
   for(let x=-19;x<=20;x+=3)ring(p,coil,x,0,0,radius,.76,'x')
 }
 for(const s of signs){
   const x=25*s
   ring(p,shell,x,0,0,61.5,3.5,'x')
   ring(p,shell,x,0,0,56,1.8,'x')
   cyl(p,shell,x,0,0,28,7,'x')
   cyl(p,hub,x+s*3.5,0,0,19,1,'x')
   ring(p,rim,x+s*4,0,0,16,1.3,'x')
   for(let j=0;j<12;j++){
     const a=j*Math.PI/6
     box(p,shell,x,41*Math.cos(a),41*Math.sin(a),5,33,9,1).rotation.x=a
     cyl(p,rim,x+s*3,23*Math.cos(a),23*Math.sin(a),1.7,1,'x',8)
   }
 }
}

export function printPart(p,i){
 if(i%2){bobbin(p,i===3?59.5:0,0x04bd9c);return}
 const edge=mat(0x141922),surface=mat(i?0x546883:0x444952,.43,.56)
 const line=mat(0xa1acb9),accent=mat(i?0x8bd2ff:0xffb345)
 box(p,edge,0,0,0,186,3.9,186,1)
 box(p,surface,0,1.98,0,184,.12,184)
 for(let j=-4;j<=4;j++)for(let h=0;h<2;h++)
   box(p,line,h?20*j:0,2.1,h?0:20*j,h?.39:160,.13,h?160:.39)
 box(p,edge,0,0,-108,75,6,30,2)
 for(let j=-3;j<=3;j++)box(p,accent,j*5,3,-109,2,.2,9)
 for(const s of signs)for(const t of signs){
   box(p,accent,84*s,2.1,t*77,1.6,.2,16)
   box(p,accent,77*s,2.1,t*84,16,.2,1.6)
 }
 if(i===0){
   // Finned printed part, integral to the loaded plate in MuJoCo.
   const resin=mat(0xff7928,.08,.54),lip=mat(0xff9c33,.06,.42)
   cyl(p,resin,0,5,0,31,6)
   cyl(p,resin,0,31,0,18,49)
   for(let j=0;j<14;j++){
     const a=j*Math.PI/7
     box(p,resin,22*Math.sin(a),29,22*Math.cos(a),4,44,16,1.6).rotation.y=a+.26
   }
   ring(p,lip,0,55,0,15,3,'y')
   cyl(p,mat(0xa1431a),0,55.6,0,12,.3)
 }
}

export function printTools(rig){
 const ink=mat(0x18202a),black=mat(0x0d121b),grey=mat(0x536170)
 const steel=mat(0xa4b7c7,.72,.26),silver=mat(0xdce3eb,.4),teal=mat(0x0bdbc0),orange=mat(0xff9626)
 const glass=Object.assign(mat(0x5c8699,.1,.17),{transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide})
 function pivot(name,...pos){const group=add(rig,new T.Group(),...pos);group.name=name;return group}
 const door=pivot('front_door',555,717,490),lid=pivot('ams_lid',-558,844,540)
 box(door,glass,-132,187,0,264,374,6).castShadow=false
 for(const n of [0,1]){
   box(door,ink,-132,6+362*n,0,264,12,7,2)
   box(door,ink,-5-254*n,187,0,10,374,7,2)
   cyl(door,steel,0,46+284*n,0,6,40)
   box(door,grey,-6,46+284*n,-4,17,30,9,2)
   box(lid,ink,0,0,-4-190*n,326,8,8,2)
   box(lid,ink,-159+318*n,0,-99,8,8,198,2)
 }
 cyl(door,black,-230,220,-42,11,74)
 cyl(door,steel,-230,255,-42,10,3)
 box(door,grey,-230,188,-21,15,10,42,3)
 box(lid,glass,0,0,-99,326,6,198).castShadow=false
 box(lid,ink,65,0,-217,83,12,36,4)
 box(lid,teal,65,6,-217,38,.5,2)
 for(const s of signs){
   cyl(lid,steel,s*116,0,0,6,47,'x')
   box(rig,ink,trayY+139*s,905,747,18,382,21,2)
   box(rig,grey,trayY+139*s,1083,626,18,25,251,2)
   box(rig,ink,trayY+139*s,724,626,18,29,251,2)
   cyl(rig,steel,trayY+115*s,903,730,5,382)
   cyl(rig,steel,trayY+115*s,903,517,4,382)
   box(rig,grey,trayY+113*s,888,625,16,26,226,3)
   box(rig,ink,trayY+113*s,1055,626,14,16,236,3)
   cyl(rig,steel,trayY,1057+s*13,683,4,244,'x')
   box(rig,mat(0xe4f8ff),trayY+119*s,945,747,4,247,3)
   for(let n=0;n<8;n++)box(rig,black,trayY+104*s,836+8*n,748,25,3,5)
 }
 // The top and lower bezels include the printer's ordinary status display.
 box(rig,ink,trayY,1108,491,291,28,6,2)
 box(rig,grey,trayY,1108,486,80,26,6,3)
 box(rig,black,trayY,1108,482,72,22,3,2)
 box(rig,teal,trayY,1104,480,51,2,1)
 for(let i=0;i<4;i++)box(rig,silver,trayY+21-i*13,1112,480,9,3,1)
 cyl(rig,teal,310,1108,487,4,3,'z')
 box(rig,grey,trayY,1122,632,267,3,244,4)
 box(rig,black,trayY,1124,632,238,2,200)
 for(let j=0;j<11;j++)box(rig,black,315+j*8,678,491,4,29,4,1)
 box(rig,teal,504,685,491,55,4,4,1)
 // Print head, nozzle and rear circulation fan.
 for(const [x,y,z,r] of [[361,1057,649,23],[436,978,748,46]]){
   cyl(rig,black,x,y,z,r,5,'z')
   for(let i=1;i<=4;i++)ring(rig,grey,x,y,z-3,r*i/4,.94)
   cyl(rig,steel,x,y,z-4,r*.29,3,'z')
   for(const s of signs)box(rig,grey,x,y,z-3,2*r,3,2).rotation.z=s*.79
 }
 cyl(rig,steel,361,1016,683,12,9)
 cyl(rig,orange,361,1008,683,6,9)
 const half=pivot('partial_spool',-629,740,420)
 bobbin(half,45,0xff941e)
 for(const [x,y] of [...spool,[420,-629]])for(const s of signs){
   cyl(rig,grey,y,678,x+48*s,9,75,'x')
   for(const t of signs)cyl(rig,steel,y+38*t,678,x+48*s,5,3,'x')
 }
 for(const x of [-708,-570,-435]){
   box(rig,grey,x,781,344,8,119,9,3)
   box(rig,grey,x,741,529,8,180,10,3)
 }
 box(rig,ink,-572,742,343,290,9,13,3)
 for(let i=0;i<4;i++)box(rig,i?grey:teal,-465-17*i,699,338,11,4,2,1)
 return t=>{
   door.rotation.y=-(t?.door||0)
   lid.rotation.x=t?.lid||0
 }
}
