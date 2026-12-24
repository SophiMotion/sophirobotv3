import {pathFor,bed,rack,rest,spool,center,slotYaw,trayY} from './printPath.js'
const {sin,cos,PI}=Math
const quat=(yaw,roll=0)=>[cos(yaw/2)*cos(roll/2),cos(yaw/2)*sin(roll/2),sin(yaw/2)*sin(roll/2),sin(yaw/2)*cos(roll/2)]
export function printingCell(p){
 const k=p.scale,z0=p.baseZ
 const xyz=([x,y,z])=>[x*k/1000,y*k/1000,(z*k+z0)/1000]
 const sz=v=>v.map(x=>x*k/1000)
 p.fixtures=p.fixtures.filter(f=>!/^task_|^bin|^source|^step/.test(f.name))
 const dark=0x273243,alloy=0x9eaebc,blue=0x367bf3,steel=0xd9e2ed
 const add=(name,c,size,color=dark,yaw=0)=>p.fixtures.push({name,kind:'print',pos:xyz(c),size:sz(size),color,round:.001*k,yaw})
 add('printer_base',[630,trayY,681],[276,291,62])
 add('printer_back',[759,trayY,904],[16,291,390],steel)
 add('printer_top',[630,trayY,1108],[276,291,28])
 for(const s of [-1,1]){
   add('printer_strut'+s,[505,trayY+s*136,904],[14,14,390],dark)
   add('printer_wall'+s,[631,trayY+s*139,904],[249,13,390],steel)
   add('bed_pin'+s,[721,trayY+s*63,894],[6,19,13],alloy)
   add('bed_rail'+s,[640,trayY+s*82,882],[202,13,12])
 }
 add('hotbed',[626,trayY,886],[178,202,10],dark)
 add('print_head',[683,361,1055],[65,65,72],dark)
 const mount=(prefix,pose)=> (suffix,x,y,z,l,w,h,color)=>{
   const [a,b,c]=center(pose),r=pose[3]
   add(prefix+suffix,[a+x*cos(r)-y*sin(r),b+x*sin(r)+y*cos(r),z],[l,w,h],color,r)
 }
 const stand=mount('finished_stand',rest),slot=mount('blank_stand',rack)
 stand('',0,0,775,162,207,12,alloy)
 slot('',0,0,755,164,63,12,steel)
 for(const s of [-1,1]){
   slot('_guide'+s,0,s*9,782,154,10,48,blue)
   slot('_leg'+s,65*s,0,699.5,16,55,99)
   stand('_leg'+s,62*s,0,709.5,16,166,119)
 }
 for(const [i,[x,y]] of spool.entries()){
   const n=['ams_base','spent_stand','fresh_stand'][i]
   add(n,[x,y,660],[150,88,20],i?steel:dark)
   for(const s of [-1,1])add(n+'_roller'+s,[x+s*48,y,678],[18,72,18],alloy)
 }
 add('ams_floor',[441,-572,656],[199,298,12])
 add('ams_back',[534,-572,745],[12,298,166])
 for(const s of [-1,1])add('ams_end'+s,[441,-572+144*s,729],[195,9,155],steel)
 add('ams_front',[343,-572,700],[8,291,76])
 add('half_spool',[420,-629,740],[131,65,138],0xe79336)
 p.obstruction={...p.obstruction,pos:xyz([328,424,830]),size:sz([55,55,360])}
 p.parts=[center(bed),spool[0],center(rack),spool[2]].map((loc,i)=>({
   initial:xyz(loc),pick:xyz(loc),place:xyz([center(rest),spool[1],center(bed),spool[0]][i]),quat:i===2?quat(slotYaw,PI/2):quat(0)
 }))
 p.items=['打印板','料卷']
 p.workpieceNames=['成品板','空卷','空板','满卷']
 p.routes=['前门 · 换板','上盖 · 换卷']
 p.originNames=['hotbed','ams_base','blank_stand','fresh_stand']
 p.hues=[0x303948,0xbacbdc,0x426498,0x14a089]
 p.printing=true;p.initialPlant=[0,0]
 return pathFor(p)
}

export function printingXML(p){
 const k=p.scale,vec=a=>a.map(x=>x*k*.001).join(' '),world=([x,y,z])=>vec([x,y,z+p.baseZ/k])
 function geom(id,pos,size,mass,kind='box',attrs=''){
   return '<geom name="'+id+'" type="'+kind+'" pos="'+vec(pos)+'" size="'+vec(size.map(v=>v/2))+'" mass="'+mass*k**3+'" friction="1.2 .003 .0001" condim="4" '+attrs+'/>'
 }
 const pieces=p.parts.map(({initial,quat},i)=>{
   let base=''
   if(i%2){
     for(let j=0;j<2;j++)base+=geom('rim'+i+'_'+j,[0,j?25:-25,0],[130,7],.055,'cylinder','quat="1 1 0 0"')
     base+=geom('core'+i,[0,0,0],[i===1?57:119,43],i===1?.028:.27,'cylinder','quat="1 1 0 0"')
   }else{
     base+=geom('plate'+i,[0,0,0],[186,186,4],.124)
     base+=geom('edge'+i,[-108,0,0],[30,75,6],.009)
     if(i===0)base+=geom('printed_part',[0,0,30],[62,62,56],.036,'cylinder')
   }
   return '<body name="workpiece'+i+'" pos="'+initial.join(' ')+'" quat="'+quat.join(' ')+'"><freejoint name="free'+i+'"/>'+base+'</body>'
 }).join('\n')
 const hinge=(id,c,axis,max,friction,damping,surfaces)=>'<body name="'+id+'" pos="'+world(c)+'"><joint name="'+id+'_joint" type="hinge" axis="'+axis+'" limited="true" range="0 '+max+'" frictionloss="'+friction*k**4+'" damping="'+damping*k**4+'" solreffriction=".004 1" solimpfriction=".997 .999 .001"/>'+surfaces+'</body>'
 return pieces+hinge('front_door',[490,555,717],'0 0 -1',1.78,.032,.043,
   geom('door_glass',[0,-132,187],[6,264,374],.43)+geom('door_handle',[-42,-230,220],[22,74],.056,'cylinder')+
   geom("door_post",[-21,-230,188],[42,15,10],.01))+
   hinge('ams_lid',[540,-558,844],'0 1 0',1.51,.155,.021,
   geom('lid',[-99,0,0],[198,326,6],.09)+geom('lid_edge',[-217,65,0],[36,83,12],.014))
}
const sides=['left','right']
const pad=(x,i)=>x===sides[i%2]+'_gripper_left'?1:x===sides[i%2]+'_gripper_right'?2:0
export function printerPair(a,b){
 const index=x=>/^(rim|edge|core|plate)\d/.test(x)?+x.match(/\d/)[0]:x==='printed_part'?0:x==='door_handle'?4:x==='lid_edge'?5:-1
 const ai=index(a),bi=index(b),i=Math.max(ai,bi)
 if(i<0||ai>=0&&bi>=0)return
 const other=ai<0?a:b
 if(pad(other,i))return {i,pad:pad(other,i)}
 if(i>3)return
 if(other.startsWith(['hotbed','ams_base','blank_stand','fresh_stand'][i]))return {i,origin:true}
 if(other.startsWith(['finished_stand','spent_stand','hotbed','ams_base'][i]))return {i,base:true}
 if((i===0||i===2)&&other.startsWith('bed_pin'))return {i}
}
export function printState(p,d,settled,lifted,grasp){
 const q=d.qpos,k=p.scale
 const tilt=Math.acos(Math.max(-1,Math.min(1,1-2*(q[36]**2+q[37]**2))))*180/PI
 const offset=Math.hypot(q[32]-p.parts[2].place[0],q[33]-p.parts[2].place[1])*1000
 const angle=Math.abs(2*Math.atan2(q[38],Math.abs(q[35]))*180/PI)
 const tray=settled.map(t=>t>=120)
 const door=q[46],lid=q[47]
 const checks=[tray[0],tray[2]&&offset<6*k&&angle<4&&tilt<2,tray[1]&&tray[3],
   grasp.opened[0]&&Math.abs(door)<.045,grasp.opened[1]&&Math.abs(lid)<.045]
 return {door,lid,tilt,angle,offset,checks,complete:checks.every(Boolean),lifted:[...lifted],extra:Array.from(q.slice(32,46)),opened:grasp.opened.slice(),held:grasp.held.slice()}
}
export function printGrip(d){
 const held=[-1,-1],opened=[false,false]
 return {held,opened,reset(){held.fill(-1);opened.fill(false)},update(frame){
   if(frame.pads[4]===3&&d.qpos[46]>1.4)opened[0]=true
   if(frame.pads[5]===3&&d.qpos[47]>1.17)opened[1]=true
   held.fill(-1)
   frame.pads.forEach((v,i)=>{if(v===3)held[i%2]=i})
 }}
}
