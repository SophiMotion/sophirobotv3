import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import load from '@mujoco/mujoco'
import {plans,init} from '../src/params.js'
import {mjcf,jointNames,jointState,makeTrial} from '../src/model.js'
import {robotDescription,verifyBinding} from '../src/urdf.js'
import {demo,fromTrace,importRecording,encodeBag,jsonLines} from '../src/dataset.js'
import {workspace,archive} from '../src/rosFiles.js'

const mj=await load(),p=plans[1]
for(const plan of plans){
  const result=verifyBinding(mj,plan,robotDescription(plan),mjcf(plan,plan===p))
  console.log('P03-'+plan.id,result)
  assert.equal(result.count,18)
  assert(result.error<1e-6)
}
assert.throws(()=>verifyBinding(mj,p,robotDescription(plans[0]),mjcf(p,true)),/位置/)
const data=demo(mj,p)
assert.equal(data.frames.length,180)
assert.equal(data.duration,17.9)
const mcap=await encodeBag(data)
const external=importRecording(p,mcap,'p03.mcap')
assert.deepEqual(external.frames.map(f=>f.msg),data.frames.map(f=>f.msg))
const msg=data.frames[0].msg
function read(messages){
  return importRecording(p,new TextEncoder().encode(messages.map(f=>JSON.stringify(f)).join('\n')),'test.jsonl')
}
const reverse={...msg,name:[...msg.name].reverse(),position:[...msg.position].reverse(),velocity:[...msg.velocity].reverse()}
assert.deepEqual(read([reverse,data.frames[1].msg]).frames[0].msg,msg)
assert.throws(()=>read([msg,msg]),/递增/)
assert.throws(()=>read([{...msg,name:msg.name.slice(1)},msg]),/18/)
assert.throws(()=>read([{...msg,position:[42,...msg.position.slice(1)]},msg]),/行程/)
assert.throws(()=>importRecording(p,mcap.slice(0,-5),'truncated.mcap'),/不完整/)
const m=mj.MjModel.from_xml_string(mjcf(p,true,true)),d=new mj.MjData(m)
const trial=makeTrial(mj,m,d)
trial.seek(17.9)
const partial=fromTrace(p,trial.history)
assert(partial.frames.at(-1).scene.fault.includes('障碍柱'))
d.delete();m.delete()
const files=await workspace(data),noScene=await workspace(external)
assert(!noScene['src/sophi_p03/data/scene.jsonl'])
const bytes=archive(files)
console.log('MCAP and JSONL · 180 frames, 18 joints. ZIP',bytes.length)
if(process.argv[2]){
  const target=path.resolve(process.argv[2],'sophi_ros2_ws')
  if(fs.existsSync(target)||fs.existsSync(target+'.zip'))throw Error('请指定空的导出目录')
  for(const [name,body] of Object.entries(files)){
    const dest=path.join(target,name)
    fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,body)
  }
  fs.writeFileSync(target+'.zip',bytes)
  console.log(target)
}
