import {wiringConfig} from '../src/qIO.js'
import {harness,setWire,limitJack} from '../src/fieldIO.js'
import {initialKit} from '../src/hardware.js'
import load from '@mujoco/mujoco'
import assert from 'node:assert/strict'
import {mjcf,makeTrial} from '../src/model.js'
import {plans} from '../src/params.js'
import {duration,commandAt} from '../src/cell.js'
import {checkIO,defaults,generateIO} from '../src/qIO.js'
import {padMap,missingLinks,rewire,wireController,limitLevel} from '../src/terminals.js'

const example=defaults(true)
assert.equal(missingLinks(defaults()).length,12)
assert.equal(missingLinks(example).length,0)
assert.equal(padMap.unoq.D2,'PB3')
assert.equal(padMap.ventunoq.D2,'PB0')
assert.equal(padMap.ventunoq.SCL,'PH11')
const blank=rewire(defaults(),0,'upper','D8')
assert.equal(blank[0].limit,'nc')
assert.equal(blank[0].lower,'')
assert.match(generateIO(blank),/^#error/)
assert.deepEqual(checkIO(rewire(blank,0,'lower','D9')),[])
const absent=rewire(example,1,'a','')
assert.deepEqual(missingLinks(absent),[[1,'a']])
assert.match(generateIO(absent),/^#error/)
assert.deepEqual(rewire(absent,1,'a','D6'),example)
assert.match(checkIO(rewire(example,1,'bus','can0'))[0],/can0 #1 冲突/)
assert.match(checkIO(rewire(example,1,'a','D2'))[0],/D2 冲突/)
const pins=rewire(example,0,'a','A2')
assert.match(generateIO(pins,'unoq'),/A2 \/ PA6/)
assert.match(generateIO(pins,'ventunoq'),/A2 \/ PE12/)
assert.match(generateIO(pins),/digitalPinToInterrupt\(A2\)/)
assert.match(generateIO(rewire(example,1,'liftBus','can2')),/\{"can2", liftR/)
assert.equal(limitLevel({limit:'nc'},true),'HIGH')
assert.equal(limitLevel({limit:'no'},true),'LOW')
const exti=rewire(example,0,'a','A2')
exti[1].a='D12'
exti[0].b='D3'
assert.deepEqual(checkIO(exti,'unoq'),[])
exti[1].a='D10'
exti[1].upper='D12'
assert.match(checkIO(exti,'ventunoq').join(' '),/EXTI12/)
assert.deepEqual(checkIO(exti,'unoq'),[])

// A conductor counts only when its two physical endpoints are linked.
for(const key of ['research','education']){
 const plan={key},rows=defaults(true,plan)
 const config=(r,kit)=>wiringConfig(plan,'orinNX',r,kit)
 const cfg=config(rows),h=cfg.io.hardware
 assert.equal(h.mcu,'esp32')
 assert.equal(cfg.io.rows[0].upper,'GPIO8')
 assert.equal(cfg.io.rows[1].lower,'GPIO11')
 assert(!cfg.sketch.includes('Bridge.'))
 assert.match(cfg.sketch,/digitalRead\(8\)/)
 assert(!/UNO Q|PB[0-9]+|STM32/.test(JSON.stringify(cfg)))
 assert.equal(rows.flatMap(harness).length,key==='research'?40:42)
 assert.equal(config(cfg.io.rows).sketch,cfg.sketch)
 for(const [i,r] of rows.entries()){
   for(const line of harness(r,i)){
     const cut=line.signal?rewire(rows,i,line.signal,''):setWire(rows,i,line,false)
     const bad=config(cut)
     assert(bad.io.errors.length,line.id)
     assert.equal(bad.sketch,null)
     assert.equal(bad.header,null)
     const num=(i?'R':'L')+'-'+line.n
     const wire=bad.io.hardware.sheet.lines.find(l=>l.values[0]===num)
     assert(wire?.values[4].startsWith('未接'),num)
     const restored=line.signal?rewire(cut,i,line.signal,r[line.signal]):setWire(cut,i,line,true)
     assert.deepEqual(config(restored).io.errors,[])
   }
   for(const k of ['upper','lower']){
     const jack=limitJack(i,k)
     const field=h.sheet.lines.filter(l=>l.values.some(v=>v.includes(jack+'.')))
     assert.equal(field.length,3)
     assert(field.some(l=>l.values[3].includes('VCC')))
     assert(field.some(l=>l.values[3].includes('GND')))
     assert(field.some(l=>l.values[3].includes('SIGNAL')))
   }
 }
 const dry=config(rows.map(r=>({...r,sensor:'dry'})))
 assert(!dry.io.hardware.sheet.lines.some(l=>l.values[2].includes('J1.1')))
 assert(dry.io.hardware.sheet.lines.some(l=>l.values[2].includes('左上限位 COM')))
 const q=config(rows,{...initialKit(plan,'orinNX'),controller:'unoq'})
 assert.equal(q.sketch,null)
 assert.match(q.header,/Bridge.provide_safe/)
 assert.equal(q.io.hardware.mcu,'unoq')
 assert.match(config(rewire(rows,0,'upper','D2')).io.errors[0],/GPIO4 冲突/)
 console.log(key,'ESP32 harness, individual opens, switch types, program and Q fallback OK')
}

const mj=await load()
for(const lift of ['can','step']){
  const config=defaults(true).map(r=>({...r,lift}))
  const route=wireController(config)
  const probe=commandAt(0)
  probe[0]=.121203
  assert.equal(route(probe)[0],lift==='can'?.121203:.121205)
  const model=mj.MjModel.from_xml_string(mjcf(plans[1],true,false))
  const data=new mj.MjData(model)
  try{
    const trial=makeTrial(mj,model,data,route)
    trial.seek(5.38)
    const pick=trial.snapshot()
    assert(pick.blocks.every(b=>b.pads===3))
    assert(pick.z[0]-pick.z[1]>180)
    trial.seek(duration)
    const result=trial.snapshot()
    assert(result.done&&!result.fault&&result.blocks.every(b=>b.placed))
    console.log(lift,result.time,result.blocks.map(b=>b.status))
  }finally{data.delete();model.delete()}
}
