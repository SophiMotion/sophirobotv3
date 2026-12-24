import loadMujoco from '@mujoco/mujoco'
import assert from 'node:assert/strict'
import {advance,target,readPose,mjcf} from '../src/model.js'
import {plans,init} from '../src/params.js'
import * as T from 'three'
import {machine} from '../src/machine.js'

const mj=await loadMujoco()
for(const plan of plans){
  const model=mj.MjModel.from_xml_string(mjcf(plan)),data=new mj.MjData(model)
  assert.equal(model.nq,18);assert.equal(model.nu,18)
  const display=machine(new T.Scene(),plan)
  for(const [i,v] of target(init).entries())data.qpos[i]=data.ctrl[i]=v
  for(const state of [init,{...init,z:[840,1380]},{z:[1440,840],extend:[50,100],turn:[90,60],grip:[0,100]},init]){
    const dest=target(state)
    for(let i=0;i<2000;i++)advance(mj,model,data,dest)
    mj.mj_forward(model,data)
    const actual=readPose(data)
    console.log(plan.id,actual.z,actual.grip)
    for(const [i,v] of data.qpos.entries())assert.ok(Math.abs(v-dest[i])<1e-4, 'axis '+i+' '+v+' vs '+dest[i])
    display.update(actual)
    for(const [i,{arm}] of display.both.entries()){
      const tip=arm.getObjectByName('gripper_end_frame').getWorldPosition(new T.Vector3())
      const [z,x,y]=Array.from(data.site_xpos).slice(3*i,3*i+3)
      assert.ok(tip.distanceTo(new T.Vector3(x,y,z).multiplyScalar(1000))<.03, 'tip misalignment')
    }
  }
  data.delete();model.delete()
}
