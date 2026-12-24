import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import {hosts,initialKit,compareMotor,motors,mcuFor} from '../src/hardware.js'
import {motorTrial} from '../src/motorTrial.js'
import {defaults,wiringConfig} from '../src/qIO.js'
import {stations,stationFor} from '../src/stations.js'
import {getScene} from '../src/playground.js'
import {demo,importRecording} from '../src/dataset.js'
import {workspace,localCommands} from '../src/rosFiles.js'
import {wireController} from '../src/terminals.js'
import {fit,recording,rollout} from '../src/learning.js'
import {makeTeleop} from '../src/teleop.js'
import {makeTrial,mjcf} from '../src/model.js'
const mj=await load()
for(const {key} of stations){
 const plan=stationFor(key,getScene('A12_coffee')),rows=defaults(true,plan)
 const wire=wireController(rows),ep=recording(demo(mj,plan,wire))
 const sizing=motorTrial(mj,plan,rows)
 assert(sizing.steps>8000)
 assert(sizing.axes.flat().every(l=>l.peak>=l.rms&&l.rpm>0))
 const m=mj.MjModel.from_xml_string(mjcf(plan,true)),d=new mj.MjData(m),driver=makeTeleop(mj,m,plan)
 try{
   const t=makeTrial(mj,m,d,wire,plan,driver)
   driver.act({type:'device',action:'fill',side:0,value:'长萃'})
   driver.act({type:'auto',side:0});driver.act({type:'auto',side:1})
   t.seek(plan.duration+.4)
   assert.equal(t.history.at(-1)[4].task.recipe[0],'长萃')
   assert(t.snapshot().blocks.every(b=>b.placed))
   t.reset();driver.act({type:'gravity',value:0});t.seek(.1)
   assert.equal(t.snapshot().manual.gravity,0)
   t.reset();assert.equal(t.snapshot().manual.gravity,1)
 }finally{driver.dispose();d.delete();m.delete()}
 const model=fit(plan,[ep])
 const result=rollout(mj,plan,model,wire)
 assert.equal(result.placed,2)
 for(const id of Object.keys(hosts)){
   const kit=initialKit(plan,id)
   const cfg=wiringConfig(plan,id,rows,kit),h=cfg.io.hardware
   assert.equal(h.ioBoard,mcuFor(id)==='esp32'?'SophiMotion ESP32-S3':hosts[id].name)
   assert.equal(h.busEstimate[0].load,.4725)
   assert.equal(h.busEstimate[0].sharedLift,false)
   assert.equal(h.actuators[0].joints.length,6)
   assert(!cfg.io.errors.length&&cfg.header.includes('setupIO'))
   if(key==='research')assert(compareMotor(motors[0],sizing.axes[0][0],kit).reasons.length>0)
   const training={episodes:[ep],policy:{model,result,io:JSON.stringify(cfg.io)}}
   const files=await workspace({...result,plan,...cfg,training,sizing})
   const read=name=>files[Object.keys(files).find(p=>p.endsWith(name))]
   const json=name=>JSON.parse(new TextDecoder().decode(read(name)))
   assert.equal(json('config/hardware.json').host.id,id)
   assert.equal(json('data/manifest.json').topic,plan.topic)
   assert.equal(json('config/policy.json').weights.length,model.weights.length)
   assert(json('data/episodes.json').episodes.length)
   assert(read('config/host_check.py'))
   if(h.mcu==='esp32'){
     assert(new TextDecoder().decode(read('firmware/sophi_motion/sophi_motion.ino')).includes('Serial.println(p03Inputs())'))
     assert.equal(json('config/io.json').rows[0].upper,'GPIO8')
   }
   assert(localCommands(plan,h).includes('/'+h.rosDistro+'/'))
   assert.throws(()=>importRecording(stationFor(key,getScene('A01_basic')),read('trial.mcap'),'other.mcap'))
   const stressed=wiringConfig(plan,id,rows,{...kit,hz:500})
   assert.equal(stressed.io.hardware.busEstimate[0].load,.945)
   assert(stressed.io.hardware.warnings[0].includes('70%'))
   await assert.rejects(workspace({...result,plan,...stressed,training}))
 }
 console.log(key,Object.keys(hosts).length,'hosts, load sweep, manual pick, sensor profile, policy and workspace OK')
}
