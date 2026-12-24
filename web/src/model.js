import {printingXML,printGrip,printState} from './printing.js'
import {assess,taskStart,taskAction,discrete,orders} from './taskState.js'
// MuJoCo uses SI and forward/left/up. The viewer uses mm and left/up/forward.
import {blocksHome,cellXML,commandAt,contactReader,duration,parts,bin,wall,blockSize,obstacleXML} from './cell.js'
import {fixedXML,rgb} from './stations.js'
import {rig} from './rebot.js'
import {socketPins} from './socket.js'
import {P,angles,init} from './params.js'

export const sides=['left','right']
export const limits=[]
function readLimits(n){
  if(n.joint)limits.push(n.joint[2])
  n.children.forEach(readLimits)
}
readLimits(rig)
export const proxy={
  base_link:[1,'type="box" size=".070 .10 .0375" pos="0 0 .0375"'],
  link1:[1.2,'type="capsule" size=".042" fromto="0 0 0 .020 .027 .070"'],
  link2:[1.25,'type="capsule" size=".038" fromto="0 0 -.026 -.236 0 -.026"'],
  link3:[1.1,'type="capsule" size=".034" fromto="0 0 -.026 .228 -.072746 -.026"'],
  link4:[.65,'type="capsule" size=".03" fromto="0 0 -.031 .087 -.048 -.031"'],
  link5:[.48,'type="capsule" size=".032" fromto="0 0 0 .0365 0 .048"'],
  link6:[.32,'type="cylinder" size=".034 .026" pos="0 0 .026"'],
  gripper_end:[.5,'type="box" size=".03 .09 .034" pos="-.083 0 0"'],
  gripper_left:[.1,'type="box" size=".018 .036 .012"'],
  gripper_right:[.1,'type="box" size=".018 .036 .012"']
}
export const dt=.002
export function mountPose(plan,i){
  const s=i?-1:1
  return {xyz:[P.mastZ*(plan.scale??1)/1000,s*plan.faceX/1000,(plan.low??P.low)/1000],quat:[.5,-.5*s,.5,.5*s]}
}
export function target(a){
  return sides.flatMap((_,i)=>{
    const finger=a.grip[i]*.0005
    return [(a.z[i]-P.low)*.001,...angles(a,i),finger,finger]
  })
}
export function mjcf(plan,task=false,obstacle=false){
  const k=plan.scale??1,app=!!plan.key
  const cell=task?cellXML():null
  if(app&&task){
    cell.fixtures='<geom name="floor" type="plane" size="3 3 .05" rgba=".92 .94 .97 1"/>'+fixedXML(plan.fixtures)
    cell.blocks=plan.printing?printingXML(plan):plan.parts.map(({initial},i)=>`<body name="workpiece${i}" pos="${initial.join(' ')}">
      <freejoint name="free${i}"/><geom name="block${i}" ${plan.roundObject?'type="cylinder" size="'+.033*k+' '+.036*k+'"':'type="box" size="'+plan.size.map(x=>x/2).join(' ')+'"'} mass="${.105*k**3}" rgba="${rgb(plan.hues[i]).join(' ')} 1" friction="1.2 .002 .0001" condim="4"/>${plan.scene?.code==='A09'?socketPins(i,k):''}</body>`).join('\n')
  }
  const actuators=[]
  function joint(name,axis,range,type,kp,kv,inertia){
    if(plan.printing){
      const pad=name.includes('joint_')
      kp=pad?3400:type==='slide'?26000:1920
      kv=pad?38:type==='slide'?1250:65
    }
    const scale=type==='slide'?k**3:k**5
    kp*=scale;kv*=scale;inertia*=scale
    if(type==='slide')range=range.map(v=>v*k)
    actuators.push(`<position name="servo_${name}" joint="${name}" kp="${kp}" kv="${kv}" ctrllimited="true" ctrlrange="${range.join(' ')}"/>`)
    return `<joint name="${name}" type="${type}" axis="${axis.join(' ')}" range="${range.join(' ')}" limited="true" armature="${inertia}"/>`
  }
  function body(n,side){
    const [mass,shape]=proxy[n.name]
    const finger=n.name.startsWith('gripper_')&&n.joint
    const servo=n.joint?joint(side+'_'+n.joint[0],n.joint[1],n.joint[2],...(
      finger?['slide',task?1100:550,task?22:16,.01]:['hinge',task?480:260,task?32:18,.04])):''
    const surface=finger&&task?
      `type="box" size=".010 .021 .006" pos="0 ${n.name==='gripper_left'?-.018:.018} .006" friction="1.6 .006 .0003" condim="4" priority="2"`:plan.printing&&n.name==='gripper_end'?'type="box" size=".021 .076 .016" pos="-.09 0 0"':shape
    const shapeSI=surface.replace(/(size|pos|fromto)="([^"]+)"/g,(_,key,values)=>key+'="'+values.split(' ').map(v=>v*k).join(' ')+'"')
    const site=n.name==='gripper_end'?`<site name="${side}_tip" size=".007"/>${plan.printing?`<camera name="${side}_wrist" pos="${-.066*k} 0 ${.048*k}" xyaxes="0 -1 0 .59 0 1" fovy="78"/>`:''}`:''
    return `<body name="${side}_${n.name}" pos="${n.xyz.map(x=>x*k/1000).join(' ')}" quat="${n.quat.join(' ')}" gravcomp="1">
      ${servo}
      <geom name="${side}_${n.name}" mass="${mass*k**3}" ${shapeSI}/>${site}
      ${n.children.map(c=>body(c,side)).join('\n')}
    </body>`
  }
  const arms=sides.map((side,i)=>{
    const s=i?-1:1
    const mount=mountPose(plan,i)
    return `<body name="${side}_carriage" pos="${mount.xyz.join(' ')}" gravcomp="1">
      ${joint('z_'+side,[0,0,1],[0,(P.high-P.low)/1000],'slide',4500,550,0)}
      <geom name="${side}_slide" type="box" size="${.097*k} ${.013*k} ${.12*k}" pos="0 ${-s*.013*k} 0" mass="${P.carriageMass*k**3}" rgba=".1 .28 .98 1"/>
      <body name="${side}_side_mount" quat="${mount.quat.join(' ')}">${body(rig,side)}</body>
    </body>`
  })
  const home=(app?plan.motion(0):task?commandAt(0):target(init)).join(' ')
  const objects=app?plan.parts.flatMap(p=>[...p.initial,...(p.quat||[1,0,0,0])]).concat(plan.initialPlant||[]):blocksHome
  return `<mujoco model="SophiRobot P03-${plan.id}${plan.scene?" "+plan.scene.id:""}">
  <compiler angle="radian"/>
  <option timestep="${dt}" integrator="implicitfast" gravity="0 0 -9.81" ${task?'cone="elliptic" impratio="10" iterations="40"':''}/>
  <!-- Gravity-compensated robot, approximate inertia and collision shapes. -->
  <default><geom ${task?'solref=".006 1" solimp=".95 .99 .001"':'contype="0" conaffinity="0"'} rgba=".84 .88 .95 1"/></default>
  <worldbody>
    ${plan.printing?`<camera name="head_camera" pos="${.111*k} 0 ${(1738*k+plan.baseZ)/1000}" xyaxes="0 -1 0 .92 0 .37" fovy="78"/>`:''}
    ${app?fixedXML(plan.hardware):`<geom name="base" type="box" pos="0 0 .147" size=".426 .315 .111"/>
    <geom name="mast" type="box" pos="${P.mastZ/1000} 0 .969" size=".10 ${plan.mastWidth/2000} .711" rgba=".18 .22 .30 1"/>
    <geom name="head" type="box" pos="0 0 1.77" size=".085 .134 .06"/>`}
    ${cell?.fixtures??''}
    ${task&&obstacle?(app?fixedXML([plan.obstruction]):obstacleXML):''}
    ${arms.join('\n    ')}
    ${cell?.blocks??''}
  </worldbody>
  <actuator>
    ${actuators.join('\n    ')}
  </actuator>
  <keyframe><key name="home" qpos="${home}${task?' '+objects.join(' '):''}" ctrl="${home}"/></keyframe>
</mujoco>`
}
export function advance(mj,m,d,targets,k=1){
  const ctrl=d.ctrl
  for(let i=0;i<ctrl.length;i++){
    const rate=i%9===0?.36*k:i%9>6?.08*k:1.65
    ctrl[i]+=Math.max(-rate*dt,Math.min(rate*dt,targets[i]-ctrl[i]))
  }
  mj.mj_step(m,d)
}
export function readPose(d,plan){
  const p=Array.from(d.qpos)
  const z=[0,9].map(i=>Math.round(((plan?.low??P.low)+p[i]*1000)*10)/10)
  const q=[1,10].map(i=>p.slice(i,i+6).map(a=>Math.round(a*1e5)/1e5))
  const grip=[7,16].map(i=>Math.round((p[i]+p[i+1])*1e4)/10)
  return {q,z,grip}
}

// Capture physical joint readings in the same SI units used by rosbridge.
export const jointNames=sides.flatMap(side=>['z_'+side,...['joint1','joint2','joint3','joint4','joint5','joint6','joint_left','joint_right'].map(n=>side+'_'+n)])
export function jointState(time,pose){
  const ns=Math.round(time*1e9),sec=Math.floor(ns/1e9)
  const position=sides.flatMap((_,i)=>[(pose.z[i]-P.low)/1000,...pose.q[i],pose.grip[i]/2000,pose.grip[i]/2000])
  return {header:{stamp:{sec,nanosec:ns-sec*1e9},frame_id:''},name:jointNames,position,velocity:[],effort:[]}
}

// Free bodies are advanced by contact dynamics.
export function makeTrial(mj,m,d,route,plan,driver){
  const contacts=contactReader(m,plan)
  const clock=driver?180:(plan?.duration??duration),k=plan?.scale??1
  const work=plan?.parts??parts,bins=plan?.bin??bin,size=plan?.size??blockSize,edge=plan?.wall??wall
  let clearance=null
  const count=Math.round(clock/dt)
  const grasp=plan?.printing?printGrip(d):null
  let tick,fault,lifted,settled
  let deviceState,events
  function readTask(){
    if(!plan?.scene)return
    if(plan.printing)return printState(plan,d,settled,lifted,grasp)
    if(driver)return driver.snapshot().task
    return {...deviceState,...Object.fromEntries(['recipe','lid','label','scan'].map(field=>[field,deviceState[field].slice()]))}
  }
  const history=[]
  function record(frame=contacts(d)){
    const pose=readPose(d,plan),t=tick*dt
    const msg=jointState(t,pose)
    // Keep the two physical fingers separate, even when their visual openings are averaged.
    msg.position=Array.from(d.qpos.subarray(0,18))
    msg.velocity=Array.from(d.qvel.subarray(0,18))
    history.push([t,...pose.z,msg,{...(driver?{mode:'teleop'}:{}),ctrl:Array.from(d.ctrl),...(plan?.key?{forces:frame.forces,task:readTask()}:{}),objects:Array.from(d.qpos.subarray(18,32)),fault,clearance}])
  }
  function reset(){
    driver?.reset()
    deviceState=taskStart()
    events=driver||!discrete(plan?.scene?.code)?[]:plan.policy?[...(plan.devices||[])]:[0,1].flatMap(i=>{
      const code=plan.scene.code,recipe=orders[code]
      const ops=[]
      const add=(t,action,value)=>ops.push({i,at:t*plan.pace/clock,action,value})
      if(recipe)add(.5,'fill',recipe[i])
      if(code==='A10')add(1.5,'cap')
      if(code==='A08')add(.5,'label')
      if(code==='A08')add(10,'scan')
      if(code==='A11')add(6.5,'scan',plan.items[i])
      return ops
    })
    grasp?.reset();tick=0;fault=null;clearance=null;lifted=work.map(()=>false);settled=work.map(()=>0)
    mj.mj_resetDataKeyframe(m,d,0);mj.mj_forward(m,d)
    clearance=contacts(d).clearance
    history.length=0;record()
  }
  reset()
  function step(){
    if(tick>=count||fault)return
    const commands=driver?driver.commands(d,dt):(plan?.motion??commandAt)(tick*dt)
    advance(mj,m,d,route?route(commands):commands,k)
    tick++
    const frame=contacts(d),q=d.qpos,v=d.qvel
    if(frame.clearance)clearance=frame.clearance.map((v,i)=>Math.min(v,clearance?.[i]??Infinity))
    fault=frame.fault
    grasp?.update(frame)
    for(let i=0;i<work.length;i++){
      const j=18+i*7,vi=18+i*6,[x,y,z]=work[i].place
      if(frame.pads[i]===3&&!frame.origin[i]&&q[j+2]>work[i].initial[2]+(plan?.printing?.022:.07)*k)lifted[i]=true
      if(plan?.printing){
        const dist=Math.hypot(q[j]-x,q[j+1]-y)
        const stable=frame.base[i]&&!frame.pads[i]&&dist<.015*k&&Math.abs(q[j+2]-z)<.005*k&&Math.hypot(...v.slice(vi,vi+3))<.013
        settled[i]=stable&&lifted[i]?settled[i]+1:0
        continue
      }
      const inside=Math.abs(q[j]-x)<(bins[0]-size[0])/2-edge&&Math.abs(q[j+1]-y)<(bins[1]-size[1])/2-edge
      const stable=frame.base[i]&&inside&&!frame.pads[i]&&Math.abs(q[j+2]-z-edge-size[2]/2)<.002&&Math.hypot(v[vi],v[vi+1],v[vi+2])<.01
      settled[i]=stable&&lifted[i]?settled[i]+1:0
    }
    driver?.contacts(frame,lifted)
    if(events.length&&!fault){
      const items=frame.origin.map((origin,i)=>({origin,base:settled[i]*dt>=.24,held:lifted[i]&&!origin&&!frame.base[i]&&frame.pads[i]===3}))
      events=events.filter(({i,action,at,value})=>{
        if(tick/count<at||action==='scan'&&!(plan.scene.code==='A11'?items[i].held:items[i].base))return true
        taskAction(deviceState,plan,items,i,action,value)
        return false
      })
    }
    if(tick%50===0||fault||tick===count)record(frame)
  }
  return {step,reset,history,
    get stopped(){return tick===count||!!fault},
    seek(seconds){
      const n=Math.max(0,Math.min(count,Math.round(seconds/dt)))
      if(n<tick)reset()
      while(tick<n&&!fault)step()
    },
    snapshot(){
      const {forces,pads,base,origin,points}=contacts(d,true)
      const blocks=work.map((p,i)=>{
        const j=18+7*i,placed=settled[i]*dt>=.24
        const status=tick===0?'待抓取':placed?(plan?.key?'已放稳':'已入箱'):pads[i]===3?(origin[i]?'已夹紧':'夹持中'):base[i]?(plan?.key?'落位中':'落箱中'):origin[i]?'待抓取':'自由运动'
        return {pose:Array.from(d.qpos.slice(j,j+7)),origin:tick===0||origin[i],base:base[i],placed,status,lifted:lifted[i],pads:pads[i]}
      })
      const tips=[0,3].map(j=>[d.site_xpos[j+1]*1000,-d.site_xpos[j+2]*1000])
      const task=readTask()
      return {...readPose(d,plan),assessment:assess(plan,blocks,task,fault),manual:driver?.snapshot(),task,forces,velocity:Array.from(d.qvel.slice(0,18)),clearance,blocks,points,fault,tips,forward:[d.site_xpos[0]*1000,d.site_xpos[3]*1000],time:tick*dt,done:tick===count}
    }
  }
}
