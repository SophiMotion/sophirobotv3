import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import load from '@mujoco/mujoco'
import {mjcf,makeTrial,dt} from '../src/model.js'
import {makeTeleop,steps} from '../src/teleop.js'
import {fromTrace} from '../src/dataset.js'
import {stations,routeFor} from '../src/stations.js'
import {wireController} from '../src/terminals.js'
import {defaults} from '../src/qIO.js'
import {scenes,readLibrary,getScene,scenePreview} from '../src/playground.js'

assert.equal(scenes.length,26)
assert.equal(new Set(scenes.map(s=>s.id)).size,26)
for(const s of scenes){
  assert.equal(readLibrary('#playground/'+s.id).scene,s)
  assert.equal(getScene(s.id),s)
}
assert.equal(getScene('not-an-id'),undefined)
for(const model of stations){
  for(const scene of [undefined,...scenes]){
    const preview=scenePreview(model.key,scene)
    const file=readFileSync(new URL('../'+preview,import.meta.url))
    assert.equal(file.toString('ascii',8,12),'WEBP',preview)
    assert.equal(file.readUInt32LE(4)+8,file.length,preview)
    assert.equal(routeFor({...model,scene}),'#sim/'+model.key+(scene?'/'+scene.id:''))
  }
}
console.log('Workbench previews and simulation links:',stations.length*(1+scenes.length))
const mj=await load()
for(const p of stations){
  const m=mj.MjModel.from_xml_string(mjcf(p,true)),d=new mj.MjData(m)
  const manual=makeTeleop(mj,m,p)
  const t=makeTrial(mj,m,d,wireController(defaults(true,p)),p,manual)
  const wait=sec=>{for(let i=0;i<Math.round(sec/dt);i++)t.step()}
  const initial=t.snapshot()
  try{
    for(const side of [0,1]){
      t.reset()
      manual.act({type:'move',side,value:[10*p.scale,0,0]})
      wait(.6)
      const frame=t.snapshot()
      assert(!frame.fault)
      assert(Math.abs(frame.forward[side]-initial.forward[side]-10*p.scale)<2)
      assert(Math.abs(frame.forward[1-side]-initial.forward[1-side])<1)
      manual.act({type:'grip',side})
      wait(.7)
      assert(t.snapshot().grip[side]<55*p.scale)
      manual.act({type:'joint',side,joint:0,value:10})
      assert.equal(manual.snapshot().targets[9*side],m.jnt_range[18*side+1])
    }
    t.reset()
    const point=initial.blocks[0].pose.slice(0,3).map(x=>x*1000)
    point[2]+=80*p.scale
    manual.act({type:'pull',side:0,value:point})
    wait(.31)
    assert(t.snapshot().blocks[0].pose[2]>initial.blocks[0].pose[2]+.03*p.scale)
    manual.act({type:'release'})
    wait(.002)
    assert(d.xfrc_applied.every(v=>v===0))
    t.reset()
    for(const side of [0,1]){
      for(let i=0;i<steps.length;i++){
        manual.act({type:'next',side})
        const seconds=p.program[side][steps[i]][0]-(i?p.program[side][steps[i-1]][0]:0)
        wait(seconds+.3)
        assert.equal(t.snapshot().fault,null,p.key+' step '+i+' '+JSON.stringify(t.snapshot().fault))
        assert.equal(manual.snapshot().stepsDone[side],i+1)
      }
    }
    const final=t.snapshot()
    assert(final.blocks.every(b=>b.placed&&b.lifted),JSON.stringify(final.blocks))
    const data=fromTrace(p,t.history)
    assert(data.frames.every(f=>f.scene.mode==='teleop'))
    console.log(p.key,'IK, grip, spring release, both arms placed, ROS frames',data.frames.length)
  }finally{manual.dispose();d.delete();m.delete()}
}
