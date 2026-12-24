import load from '@mujoco/mujoco'
import assert from 'node:assert/strict'
import {mjcf,makeTrial} from '../src/model.js'
import {plans} from '../src/params.js'
import {duration,parts} from '../src/cell.js'
const mj=await load()
for(const obstacle of [false,true]){
  const m=mj.MjModel.from_xml_string(mjcf(plans[1],true,obstacle)),d=new mj.MjData(m)
  assert.equal(m.nq,32);assert.equal(m.nv,30);assert.equal(m.nu,18)
  const trial=makeTrial(mj,m,d)
  const at=t=>{trial.seek(t);return trial.snapshot()}
  const home=at(0)
  assert(home.blocks.every(b=>!b.placed&&!b.lifted))
  const pick=at(5.38)
  assert(pick.blocks.every(b=>b.pads===3))
  assert(pick.z[0]-pick.z[1]>180)
  const lift=at(7.42)
  assert(lift.blocks.every((b,i)=>b.lifted&&b.pads===3&&b.pose[2]>parts[i].initial[2]+.16))
  if(obstacle){
    const stopped=at(duration)
    console.log('Obstacle test',stopped.time,stopped.fault)
    assert(stopped.fault.includes('障碍柱')&&!stopped.done)
    trial.step();assert.deepEqual(trial.snapshot(),stopped)
    assert(!at(2).fault)
  }else{
    const drop=at(11.75)
    assert(drop.z[1]-drop.z[0]>130)
    assert(drop.blocks.every(b=>b.pads===3&&!b.placed))
    const done=at(duration)
    assert(done.done&&!done.fault)
    for(const [i,b] of done.blocks.entries()){
      console.log('Block',i,'landed',b.pose.slice(0,3),'held by',b.pads,'status',b.status)
      assert(b.placed&&!b.pads)
    }
    assert.deepEqual(done.z,home.z)
    assert.deepEqual(at(5.38),pick)
    assert.deepEqual(at(duration),done)
  }
  d.delete();m.delete()
}
