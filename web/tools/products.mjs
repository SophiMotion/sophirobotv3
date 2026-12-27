import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {catalogs} from '../src/productCatalog.js'
import {initialKit,hosts} from '../src/hardware.js'
import {driveId,drivePatch,switchId,switchPatch,devices} from '../src/partSpecs.js'
import {harness,limitModel} from '../src/fieldIO.js'
import {defaults,wiringConfig} from '../src/qIO.js'

const credits=readFileSync(new URL('../licenses/hardware-sources.txt',import.meta.url),'utf8')
const pictures=new Set()
for(const [kind,list] of Object.entries(catalogs)){
  assert.equal(new Set(list.map(p=>p.id)).size,list.length,kind)
  for(const p of list){
    if(['off','raw','generic','genericStep'].includes(p.id))continue
    for(const field of ['image','brand','title','model','current','voltage','link','source']){
      assert.ok(p[field],kind+' / '+p.id+' / '+field)
    }
    assert.equal(new URL(p.source).protocol,'https:')
    for(const file of [p.image,p.second].filter(Boolean)){
      assert.ok(statSync(new URL('../'+file,import.meta.url)).size>0,file)
      assert.ok(credits.includes(file.split('/').at(-1)),file)
      pictures.add(file)
    }
  }
}
assert.deepEqual(catalogs.host.map(p=>p.id),Object.keys(hosts))
const plan={key:'research',id:'R'}
const rows=defaults(true,plan)
for(const p of catalogs.host){
  const c=wiringConfig(plan,p.id,rows)
  assert.deepEqual(c.io.errors,[])
  assert.ok(c.header.includes(p.model))
  assert.deepEqual(c.io.hardware.sheet.power[0].slice(2,4),[p.voltage,p.current])
  assert.equal(!!c.sketch,c.io.hardware.mcu==='esp32')
}
const config=(patch={},kit={})=>wiringConfig(plan,'orinNX',[{...rows[0],...patch},rows[1]],{...initialKit(plan,'orinNX'),...kit})
for(const {id} of catalogs.lift){
  const patch=drivePatch(id),c=config(patch)
  assert.equal(driveId(patch),id)
  if(id==='off'){assert.equal(c.header,null);continue}
  assert.deepEqual(c.io.errors,[])
  if(devices[id]){
    assert.ok(c.sketch.includes(devices[id][0]))
    assert.ok(c.io.hardware.sheet.power.some(row=>row[1]===devices[id][0]))
  }
  assert.equal(c.header.includes('constexpr int stepL'),patch.lift==='step')
  assert.equal(c.header.includes('constexpr int liftL'),patch.lift==='can')
}
for(const {id} of catalogs.limit){
  const patch=switchPatch(id),c=config(patch)
  assert.equal(switchId(patch),id)
  if(id==='off'){assert.equal(c.header,null);continue}
  assert.deepEqual(c.io.errors,[])
  const wires=harness({...rows[0],...patch},0).filter(l=>l.group==='upper'&&l.enabled)
  assert.equal(wires.length,patch.sensor==='npn'?3:2)
  assert.ok(c.header.includes('P03_L_LIMIT[] = "'+limitModel(patch)+'"'))
  assert.ok(c.header.includes(' / '+patch.limit.toUpperCase()+' / trip '))
}
assert.equal(config({encoder:'off'}).header,null)
const rs=config({arm:'rs'},{imu:'off',camera:'off',wrist:'left'})
assert.match(rs.sketch,/P03_L_ARM\[\] = "B601-RS"/)
assert.doesNotMatch(rs.sketch,/P03_L_J1|HWT905|Odin1/)
assert.match(rs.sketch,/P03_WRIST_LEFT\[\] = "D405"/)
assert.match(rs.sketch,/P03_WRIST_RIGHT\[\] = "off"/)
const lines=rs.io.hardware.sheet.lines.map(l=>l.values)
assert.ok(lines.find(l=>l[0]==='L-P+')[2].includes('48 V'))
assert.ok(lines.find(l=>l[0]==='R-P+')[2].includes('24 V'))
assert.equal(lines.some(l=>/^(I-|H-|W-02)/.test(l[0])),false)
for(const {id,model} of catalogs.axis){
  const kit=initialKit(plan,'orinNX')
  kit.models[1][0]=id
  const c=config({},kit)
  assert.ok(c.sketch.includes('P03_R_J1[] = "'+model+'"'))
  assert.ok(c.io.hardware.sheet.lines.some(l=>l.values[0]==='R-J1H'&&l.values[5].includes(model)))
}
assert.match(config({},{controller:'unoq'}).header,/Arduino UNO Q/)
assert.equal(config({},{controller:'unoq'}).sketch,null)
for(const open of [['upperV'],['armV'],['upperG'],['busL']]){
  const c=config({open})
  assert.ok(c.io.errors.length)
  assert.equal(c.header,null)
  assert.equal(c.sketch,null)
}
console.log(pictures.size+' local photos, host ratings, device choices, per-side wiring and firmware checks passed')
