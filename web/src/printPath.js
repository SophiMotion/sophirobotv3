import {solve,valid} from './printIK.js'
const {PI,cos,sin}=Math
export const doorAngle=1.55,lidAngle=1.33
export const trayY=423,plateZ=893
export const amsX=416,amsY=-504
export const spoolZ=740
export const slotYaw=-.51,unloadYaw=-.86
export const lip=111
export const center=([x,y,z,a])=>[x+lip*cos(a),y+lip*sin(a),z]
export const bed=[514,trayY,plateZ,0]
export const rack=[445,221,855,slotYaw]
export const rest=[397,57,783,unloadYaw]
export const spool=[[amsX,amsY,spoolZ],[390,-193,spoolZ],[390,-314,spoolZ]]
const toTip=(p,f)=>p.map((v,i)=>v+23.939*f[i])
const smooth=t=>t*t*(3-2*t)
const mix=(p,q,u)=>p.map((x,j)=>x+(q[j]-x)*u)
function grasp(i,p,f,g,t,width){
 const q=solve(i,toTip(p,f),f,g,t)
 return [...q,width/2,width/2]
}
// The approach axis follows the handle. No pose or force target is sent
// to either hinge. Only the two 9-axis arms receive commands.
function door([a,retract,gap,high]){
 const r=.25-a,b=.7+.25*retract/65+.33*smooth(Math.max(0,(a-.8)/.75)),f=[cos(b)*cos(r),cos(b)*sin(r),-sin(b)]
 return grasp(0,[490-(42+retract)*cos(a)-230*sin(a),555+(42+retract)*sin(a)-230*cos(a),950+high],
  f,[-sin(r),cos(r),0],-1.21,gap)
}
function plate([x,y,z,yaw,roll,pitch,t,gap]){
 const a=cos(yaw),b=sin(yaw),c=cos(pitch),s=sin(pitch)
 return grasp(0,[x,y,z],[a*c,b*c,-s],[a*s*cos(roll)+b*sin(roll),b*s*cos(roll)-a*sin(roll),c*cos(roll)],t,gap)
}
function lid([a,r,gap,back=0]){
 const c=cos(a),s=sin(a)
 return grasp(1,[540-(217+r)*c-back,-493,844+(217+r)*s],[c,0,-s],[-s,0,-c],-1.97+.23*a,gap)
}
function reel([x,y,z,gap]){
 return grasp(1,[x,y,z],[0,0,-1],[0,1,0],-1.78,gap)
}
export function pathFor(plan){
 const k=plan.scale,P=plan.pace,D=doorAngle,L=lidAngle
 const program=[[],[]],stages=[]
 let at=0,last,kind,side=0
 function stage(label,note){stages.push([at*P,label,note])}
 function move(seconds,fn,...dest){
   if(fn===lid&&dest.length===3)dest.push(0)
   const start=program[side].at(-1)?.[1],n=Math.max(1,Math.ceil(seconds*20))
   for(let j=1;j<=n;j++){
     const u=smooth(j/n),q=fn(kind===fn?mix(last,dest,u):dest)
     if(!valid(q.slice(0,7)))throw Error('V2 IK outside travel '+fn.name+' '+(at+j*seconds/n).toFixed(2)+' '+q.map(x=>x.toFixed(2)).join(' '))
     for(const a of [0,7,8])q[a]*=k/1000
     program[side].push([(at+seconds*j/n)*P,kind!==fn&&start?mix(start,q,u):q])
   }
   last=dest;kind=fn;at+=seconds
 }
 function hold(t){move(t,kind,...last)}
 function change(i){
   side=i;kind=null
   const q=program[i].at(-1)?.[1]
   if(q)program[i].push([at*P,q])
 }
 stage('夹住玻璃门把手','左臂对准竖把手，双指夹紧。')
 move(0,door,0,65,58,5)
 move(1.2,door,0,0,58,0);move(.55,door,0,0,12,0);hold(.24)
 stage('沿铰链拉开玻璃门','打开前门，松开后退让。检查玻璃门摆动区。')
 move(4.5,door,D,0,12,0);hold(.25);move(.5,door,D,0,60,0)
 move(.95,door,D,16,60,209)
 stage('夹住成品板前缘','夹指一上一下包住板前缘，轻抬前侧，热床保持固定。')
 move(3.9,plate,355,trayY,1140,0,0,0,-1.25,38)
 move(1.3,plate,445,trayY,plateZ,0,0,0,-1.25,30)
 move(1,plate,...bed,0,0,-1.25,30)
 move(.42,plate,...bed,0,0,-1.25,0);hold(.22)
 move(.7,plate,514,trayY,plateZ+16,0,0,.062,-1.25,0)
 stage('移出成品板','水平抽出整板，避开门框与喷头，放到台面托架。')
 move(.85,plate,451,trayY,935,0,0,0,-1.25,0)
 move(2.1,plate,246,trayY,958,0,0,0,-1.25,0)
 move(1.6,plate,230,353,998,-.58,0,0,-1.21,0)
 move(2.3,plate,270,151,1005,-.9,0,0,-1.16,0)
 move(1.6,plate,397,57,930,unloadYaw,0,0,-1.18,0)
 move(1.5,plate,397,57,rest[2]+3,unloadYaw,0,0,-1.18,0)
 move(.5,plate,397,57,rest[2]+3,unloadYaw,0,0,-1.18,34);hold(.28)
 move(1,plate,333,131,798,unloadYaw,0,0,-1.14,34)
 stage('从立架取空板','腕部转动 90°，夹住空板边缘，垂直提离槽口。')
 move(2.7,plate,365,266,rack[2],slotYaw,PI/2,0,-1.15,36)
 move(1.1,plate,...rack,PI/2,0,-1.15,36)
 move(.45,plate,...rack,PI/2,0,-1.15,0);hold(.18)
 move(1.5,plate,445,221,1010,slotYaw,PI/2,0,-1.15,0)
 stage('翻平空板','让空板离开立架，再翻转至水平并对准打印机。')
 move(1.7,plate,264,308,1002,-.58,PI/2,0,-1.2,0)
 move(2.3,plate,241,363,968,-.46,0,0,-1.23,0)
 move(1.5,plate,246,trayY,944,0,0,0,-1.25,0)
 stage('贴床装入空板','后缘先落，靠近后挡块后放平，检查中心和倾角。')
 move(2.3,plate,451,trayY+4,925,.021,0,.055,-1.25,0)
 move(1.1,plate,513,trayY+3,plateZ+14,.021,0,.044,-1.25,0)
 move(.8,plate,514,trayY+3,plateZ+3,.021,0,0,-1.25,0)
 move(.48,plate,514,trayY+3,plateZ+3,.021,0,0,-1.25,32);hold(.32)
 move(1.3,plate,385,trayY,916,0,0,0,-1.25,32)
 change(1)
 stage('打开 AMS 上盖','右臂捏住前唇，沿盖板铰链抬起，保留半卷。')
 move(0,lid,0,60,42)
 move(1.25,lid,0,0,42);move(.5,lid,0,0,4);hold(.2)
 move(3.5,lid,L,0,4,0);hold(.2);move(.5,lid,L,0,42,0);move(.9,lid,L,59,42,0);move(.85,lid,L,59,42,104)
 function swap(a,b){
   const [x,y,z]=spool[a],[u,v,w]=spool[b]
   move(2.5,reel,x,y,935,85)
   move(1.3,reel,x,y,z+53,85);move(.53,reel,x,y,z+53,45);hold(.22)
   move(1.6,reel,x,y,976,45);move(2.65,reel,u,v,976,45)
   move(1.7,reel,u,v,w+55,45);move(.55,reel,u,v,w+55,85);hold(.3)
   move(1.4,reel,u,v,935,85)
 }
 stage('提走空卷','从上方夹持两侧卷盘厚边，放入回收槽。')
 swap(0,1)
 stage('换上满卷','从备料座提起满卷，落入原来的料槽。')
 swap(2,0)
 stage('合上 AMS 上盖','夹住前唇，合盖后放开。')
 move(2.4,lid,L,59,42,104);move(.85,lid,L,59,42,0);move(.9,lid,L,0,42,0);move(.55,lid,L,0,4,0)
 move(3.6,lid,0,0,4);hold(.2);move(.5,lid,0,0,42);move(1,lid,0,60,42)
 change(0)
 stage('关闭玻璃门','左臂再次抓住把手。核对板件、料卷与两个闭合角。')
 move(1.7,plate,355,trayY,1140,0,0,0,-1.25,38);move(3.9,door,D,16,60,209);move(1,door,D,0,60,0);move(.5,door,D,0,12,0)
 move(4.5,door,0,0,12,0);hold(.3);move(.5,door,0,0,58,0)
 move(1,door,0,65,58,5);hold(.45)
 plan.duration=Math.ceil(at*P*10)/10;plan.stages=stages;plan.program=program
 plan.motion=t=>program.flatMap(keys=>{
   let lo=0,hi=keys.length-1
   if(t<=keys[0][0])return keys[0][1]
   if(t>=keys[hi][0])return keys[hi][1]
   while(hi-lo>1){let n=(lo+hi)>>1;if(keys[n][0]<t)lo=n;else hi=n}
   const [a,q]=keys[lo],[b,r]=keys[hi]
   return mix(q,r,(t-a)/(b-a))
 })
 return plan
}
