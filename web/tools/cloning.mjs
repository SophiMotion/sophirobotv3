import assert from 'node:assert/strict'
import load from '@mujoco/mujoco'
import {stationFor,stations} from '../src/stations.js'
import {getScene,scope,scenes} from '../src/playground.js'
import {demo} from '../src/dataset.js'
import {recording,fit,infer,rollout,readEpisodes} from '../src/learning.js'
import {wireController} from '../src/terminals.js'
import {defaults} from '../src/qIO.js'
const mj=await load()
for(const {key} of stations)for(const s of [undefined,...scenes.filter(s=>['A','C'].includes(s.group)).map(s=>s.id)]){
 const p=stationFor(key,getScene(s)),wire=wireController(defaults(true,p))
 const ep=recording(demo(mj,p,wire))
 const doc=JSON.stringify({format:'sophi-episodes-v1',scope:scope(p),episodes:[ep]})
 const [e]=readEpisodes(p,doc)
 const model=fit(p,[e]),result=rollout(mj,p,model,wire)
 assert.equal(infer(model,.23).length,18)
 console.log(model.scope,model.fit.mm.toFixed(2),result.placed,result.fault)
 assert.equal(result.placed,p.parts.length)
 assert.equal(result.assessment.passed,true,JSON.stringify(result.assessment))
 assert.equal(result.fault,null)
 assert.throws(()=>readEpisodes({...p,key:'other'},doc))
}
