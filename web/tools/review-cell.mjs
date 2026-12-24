import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import load from '@mujoco/mujoco'
import {zipSync} from 'fflate'
import {makeTrial,mjcf} from '../src/model.js'
import {makeTeleop} from '../src/teleop.js'
import {assess,limits} from '../src/taskState.js'
import {stationFor,stations} from '../src/stations.js'
import {getScene,scenes} from '../src/playground.js'
import {defaults,wiringConfig} from '../src/qIO.js'
import {initialKit,hosts} from '../src/hardware.js'
import {rewire,wireController} from '../src/terminals.js'
import {fromTrace,poseAt} from '../src/dataset.js'
import {fit,recording,rollout} from '../src/learning.js'
import {workspace,folderName} from '../src/rosFiles.js'
import {printerPair} from '../src/printing.js'

const mj=await load()
assert.equal(scenes.length,Object.keys(limits).length)
for(const s of scenes)assert(limits[s.code])
assert.equal(printerPair('left_gripper_left','rim3_1'),undefined)
assert.equal(printerPair('rim3_1','right_gripper_left').pad,1)
for(const {key} of stations){
 const p=stationFor(key,getScene('A13_printing')),rows=defaults(true,p)
 const board='ventunoq',kit=initialKit(p,board),cfg=wiringConfig(p,board,rows,kit)
 const wire=wireController(rows)
 for(const b of Object.keys(hosts)){
   const cfg=wiringConfig(p,b,rows,kit),{lines,power,cameras}=cfg.io.hardware.sheet
   const get=id=>lines.find(r=>r.values[0]===id).values
   assert.equal(new Set(lines.map(x=>x.values[0])).size,lines.length)
   assert(get('L-34')[4].includes(b==='ventunoq'?'D2 / PB0':b==='unoq'?'D2 / PB3':'GPIO4'))
   assert(get('R-37')[4].includes(b==='ventunoq'?'D7 / PB3':b==='unoq'?'D7 / PB2':'GPIO7'))
   assert.equal(get('L-42')[5].includes('触发 HIGH'),key!=='education')
   assert(get('L-21')[4].includes(key==='education'?'CN1.41':'CN3.1'))
   assert.equal(cameras.wrists.length,2)
   assert(power.some(v=>v[1].includes('D405')))
   assert.equal(wiringConfig(p,b,rewire(rows,0,'a',''),kit).header,null)
   const moved=wiringConfig(p,b,rewire(rows,0,'a','A2'),{...kit,wrist:'off',camera:'off',imu:'off'})
   assert.equal(moved.io.hardware.sheet.cameras.wrists.length,0)
   assert(moved.io.hardware.sheet.lines.every(l=>l.values[1]!=='感知'))
   assert(moved.io.hardware.sheet.lines.find(l=>l.values[0]==='L-34').values[4].includes(['unoq','ventunoq'].includes(b)?'A2 / ':'GPIO17'))
 }
 const m=mj.MjModel.from_xml_string(mjcf(p,true)),d=new mj.MjData(m),driver=makeTeleop(mj,m,p)
 try{
   assert.equal(m.nq,48)
   assert.equal(m.nu,18)
   assert.equal(m.ncam,3)
   assert.equal(m.neq,0)
   assert.equal(p.stages.length,12)
   assert.equal(p.fixtures.filter(v=>v.name==='hotbed').length,1)
   assert.equal(cfg.io.hardware.sheet.lines.some(line=>line.values[0].startsWith('A13-')),false)
   const t=makeTrial(mj,m,d,wire,p,driver)
   for(const [i,[start]] of p.stages.entries()){
     driver.act({type:'next'})
     const end=p.stages[i+1]?.[0]??p.duration
     t.seek(end+.1*(i+1))
     const s=t.snapshot()
     assert(!s.fault,key+' '+s.fault+' '+start)
     assert(!s.manual.running)
     assert.equal(s.manual.printTime,end)
     if(i===1)assert(s.task.held[0]===-1&&s.task.door>1.5)
     if(i===4)assert.equal(s.task.held[0],2)
     if(i===6)assert(s.task.checks[1])
     if(i===7)assert(s.task.lid>1.2)
     if(i===9)assert(s.task.checks[2])
   }
   const s=t.snapshot()
   assert.equal(s.assessment.passed,true,JSON.stringify(s.task))
   assert(s.blocks.every(b=>b.placed&&b.lifted))
   for(let j=0;j<5;j++){
     const task=structuredClone(s.task)
     task.checks[j]=false
     assert.equal(assess(p,s.blocks,task,null).passed,false)
   }
   assert.equal(assess(p,s.blocks,s.task,['obstacle']).passed,false)
   const frames=t.history.map(f=>f[4].task)
   for(let i=0;i<6;i++)assert(frames.some(f=>f.held[i%2]===i),'no double-sided contact '+i)
   assert(frames.some(f=>f.held[0]===2&&f.tilt>85))
   assert(frames.some(f=>f.held[0]===2&&f.tilt<5))
   const trace=fromTrace(p,t.history)
   assert.equal(poseAt(trace.frames.at(-1),p).blocks.length,4)
   assert.throws(()=>recording({...trace,frames:trace.frames.map(f=>({...f,scene:{...f.scene,task:null}}))}))
   t.reset()
   driver.act({type:'auto'})
   t.seek(3.999*p.pace)
   assert.equal(t.snapshot().task.held[0],4)
   driver.act({type:'hold'})
   const previous=t.snapshot().manual.printTime
   t.seek(5*p.pace);assert.equal(t.snapshot().manual.printTime,previous)
   t.reset()
   assert.equal(t.snapshot().task.complete,false)
   console.log(key,'12 steps, offsets mm',s.task.offset.toFixed(2),'tilt deg',s.task.tilt.toFixed(3))
   if(key==='research'){
     const demo=makeTrial(mj,m,d,wire,p)
     demo.seek(p.duration)
     const data=fromTrace(p,demo.history),episode=recording(data)
     const model=fit(p,[episode]),result=rollout(mj,p,model,wire)
     assert(result.assessment.passed,JSON.stringify([result.fault,result.assessment]))
     const training={episodes:[episode],policy:{model,result,io:JSON.stringify(cfg.io)}}
     const files=await workspace({...data,...cfg,training})
     const read=name=>new TextDecoder().decode(files[Object.keys(files).find(k=>k.endsWith('/'+name))])
     assert(read('terminal_map.csv').includes('CN3.1'))
     assert(read('power.csv').includes('SV660CS2R8I'))
     assert.equal(JSON.parse(read('cameras.json')).calibrated,false)
     assert.equal(JSON.parse(read('task.json')).parts.length,4)
     assert.equal(JSON.parse(read('scene.jsonl').trim().split('\n').at(-1)).task.complete,true)
     if(process.argv[2])writeFileSync(process.argv[2],zipSync({[folderName(p)]:files}))
   }
 }finally{driver.dispose();d.delete();m.delete()}
 const bad=mj.MjModel.from_xml_string(mjcf(p,true,true)),state=new mj.MjData(bad)
 try{
   const t=makeTrial(mj,bad,state,wire,p)
   t.seek(p.duration)
   const s=t.snapshot()
   assert(s.fault?.includes('障碍柱'),JSON.stringify([s.fault,s.time]))
   assert.equal(s.assessment.passed,false)
   console.log(key,'obstacle stop at',s.time,s.fault)
 }finally{state.delete();bad.delete()}
}
