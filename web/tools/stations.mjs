import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import load from '@mujoco/mujoco'
import {Scene,Vector3} from 'three'
import {stations} from '../src/stations.js'
import {makeTrial,mjcf} from '../src/model.js'
import {stationModel,stationGLB} from '../src/stationModel.js'
import {robotDescription,verifyBinding} from '../src/urdf.js'
import {defaults,wiringConfig} from '../src/qIO.js'
import {wireController} from '../src/terminals.js'
import {fromTrace,importRecording} from '../src/dataset.js'
import {archive,workspace,folderName,localCommands} from '../src/rosFiles.js'

const mj=await load(),out=process.argv[2]
if(out&&fs.existsSync(out))throw Error('请指定新的导出目录，避免覆盖现有文件')
globalThis.FileReader??=class{
  async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend()}
}

const topics=new Set()
for(const p of stations){
  const rows=defaults(true,p),cfg=wiringConfig(p,p.board,rows)
  for(const board of ['unoq','ventunoq'])assert.deepEqual(wiringConfig(p,board,rows).io.errors,[])
  assert(cfg.header)
  const xml=robotDescription(p),source=mjcf(p,true)
  const result=verifyBinding(mj,p,xml,source)
  assert.equal(result.count,18)
  assert(result.error<1e-6)
  const scene=new Scene(),view=stationModel(scene,p)
  const m=mj.MjModel.from_xml_string(source),d=new mj.MjData(m)
  const run=makeTrial(mj,m,d,wireController(rows),p)
  let visualError=0
  for(const t of [0,4.9,7.65,10.55,13.21,17.9]){
    run.seek(t*p.pace)
    // mj_step leaves geometric poses at the start of the integrator step.
    mj.mj_forward(m,d)
    view.update(run.snapshot())
    scene.updateMatrixWorld(true)
    for(const [i,side] of ['left','right'].entries()){
      const hand=scene.getObjectByName(side+'_arm').getObjectByName('gripper_end')
      const tip=hand.getWorldPosition(new Vector3()),[x,y,z]=d.site_xpos.slice(3*i,3*i+3)
      visualError=Math.max(visualError,tip.distanceTo(new Vector3(y*1000,z*1000,x*1000)))
    }
  }
  assert(visualError<.2,'3D / MuJoCo TCP error (mm) '+visualError)
  const sample=run.snapshot()
  assert(sample.done&&!sample.fault&&sample.blocks.every(b=>b.lifted&&b.placed))
  if(p.key==='care'){
    assert(sample.clearance.length===2&&sample.clearance.every(v=>v>0))
    // Put the static hand into the gripper path to exercise the occupant stop.
    const hand=p.fixtures.find(f=>f.name==='occupant_left_hand')
    const blocked={...p,fixtures:p.fixtures.map(f=>f===hand?{...hand,pos:p.obstruction.pos,size:p.obstruction.size}:f)}
    const model=mj.MjModel.from_xml_string(mjcf(blocked,true)),data=new mj.MjData(model)
    const r=makeTrial(mj,model,data,null,blocked)
    r.seek(blocked.duration)
    assert(r.snapshot().fault.includes('坐姿人体'))
    data.delete();model.delete()
  }
  const data={...fromTrace(p,run.history,'MuJoCo '+mj.mj_versionString()),...cfg}
  d.delete();m.delete()
  const om=mj.MjModel.from_xml_string(mjcf(p,true,true)),od=new mj.MjData(om)
  const test=makeTrial(mj,om,od,wireController(rows),p)
  test.seek(p.duration)
  const hit=test.snapshot()
  assert(hit.fault.includes('障碍柱')&&!hit.done)
  od.delete();om.delete()

  const files=await workspace(data),prefix='src/sophi_p03_'+p.key+'/'
  const text=name=>new TextDecoder().decode(files[prefix+name])
  assert.equal(text('description/robot.urdf'),xml)
  assert.equal(text('description/scene.xml'),source)
  assert.deepEqual(JSON.parse(text('config/io.json')),cfg.io)
  assert(text('config/objects.py').includes('/sophi/'+p.key+'/replay'))
  assert(localCommands(p).includes('launch sophi_p03_'+p.key))
  assert(text('data/bag/metadata.yaml').includes(p.topic))
  const bytes=files[prefix+'data/bag/trial.mcap']
  const replay=importRecording(p,bytes,'trial.mcap')
  assert.deepEqual(replay.frames.map(x=>x.msg),data.frames.map(x=>x.msg))
  assert.throws(()=>importRecording(stations.find(q=>q!==p),bytes,'trial.mcap'),/其他工作台/)
  topics.add(p.topic)

  const glb=Buffer.from(await stationGLB(p))
  assert.equal(glb.toString('ascii',0,4),'glTF')
  assert.equal(glb.readUInt32LE(8),glb.length)
  const doc=JSON.parse(glb.toString('utf8',20,20+glb.readUInt32LE(12)))
  assert(doc.nodes.some(n=>n.name==='SophiRobot_'+p.key))
  assert(doc.nodes.some(n=>n.name==='left_arm')&&doc.nodes.some(n=>n.name==='right_arm'))
  if(out){
    const dir=path.join(out,p.key)
    fs.mkdirSync(dir,{recursive:true})
    for(const [name,buf] of Object.entries(files)){
      const dest=path.join(dir,folderName(p),name)
      fs.mkdirSync(path.dirname(dest),{recursive:true})
      fs.writeFileSync(dest,buf)
    }
    fs.writeFileSync(path.join(dir,'SophiRobot-'+p.key+'.glb'),glb)
    fs.writeFileSync(path.join(dir,folderName(p)+'.zip'),archive(files,p))
  }
  console.log(p.key,'frames',data.frames.length,'ok, stop',hit.time.toFixed(3),'s, 3D TCP max mm',visualError.toFixed(4),'GLB nodes',doc.nodes.length,'min gap',sample.clearance)
}
assert.equal(topics.size,4)

