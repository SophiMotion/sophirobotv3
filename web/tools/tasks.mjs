import load from '@mujoco/mujoco'
import {stations,stationFor,routeFor} from '../src/stations.js'
import {assess,yawDeg,taskStart,taskAction} from '../src/taskState.js'
import {scenes} from '../src/playground.js'
import {mjcf,makeTrial} from '../src/model.js'
import {fromTrace} from '../src/dataset.js'
import assert from 'node:assert/strict'
const mj=await load()
let failures=0
for(const {key} of stations){
 for(const s of scenes){
  const p=stationFor(key,s)
  assert.equal(routeFor(p,'train'),'#train/'+key+'/'+s.id)
  const m=mj.MjModel.from_xml_string(mjcf(p,true)),d=new mj.MjData(m)
  try{
   const t=makeTrial(mj,m,d,null,p)
   t.seek(p.duration)
   const snap=t.snapshot()
   assert.notEqual(snap.assessment.passed,false,JSON.stringify(snap.assessment)+' '+snap.blocks.map(b=>b.pose.slice(0,2)))
   const data=fromTrace(p,t.history)
   assert(snap.blocks.every(b=>b.lifted&&b.placed&&b.pose.every(Number.isFinite)))
   assert.equal(snap.fault,null)
   if(['A05','A08','A10','A11','A12','A13'].includes(s.code))assert.equal(assess(p,snap.blocks,undefined,null).passed,false)
   if(s.code==='A11'){
     const items=[{held:true,base:false,origin:false}],state=taskStart()
     taskAction(state,p,items,0,'scan',p.items[0])
     taskAction(state,p,items,0,'scan',p.items[0])
     assert(state.orderError)
     const wrong=taskStart()
     taskAction(wrong,p,items,0,'scan',p.items[1])
     assert(wrong.orderError)
     for(const i of [0,1]){
       const f=data.frames.find(f=>f.scene.task.scan[i])
       assert(f.scene.objects[i*7+2]>p.parts[i].initial[2]+.01*p.scale)
     }
   }
   if(s.code==='A09'){
     const shifted=structuredClone(snap.blocks)
     shifted[0].pose[0]+=.02
     assert.equal(assess(p,shifted,snap.task,null).passed,false)
   }
   if(p.turn)assert(snap.blocks.every(b=>Math.abs(yawDeg(b)-p.turn)<2))
   const force=Math.max(...data.frames.flatMap(f=>f.scene.forces))
   if(!snap.blocks.every(b=>b.placed)||!(force>0))throw Error(JSON.stringify([snap.fault,snap.time,snap.blocks.map(b=>b.status),force]))
  }catch(e){console.log('FAIL',key,s.id,e.message);failures++}finally{d.delete();m.delete()}
 }
 console.log(key,scenes.length,'physical runs')
}
assert.equal(failures,0)
