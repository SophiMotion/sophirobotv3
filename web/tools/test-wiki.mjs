import assert from 'node:assert/strict'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {pages,fileName,searchPages,wikiByNode,nodeNames,tracks,references,wikiFiles} from '../src/wiki/knowledge.js'
import workflow from '../src/workflow/workflow.json' with {type:'json'}

assert.equal(workflow.version,2)
for(const k of Object.keys(tracks)){
  const row=workflow.lanes[k]
  assert.equal(row.length,5)
  assert.deepEqual(workflow.branches[k],{enabled:true,source:'M03',target:'M04'})
  for(const [i,n] of row.entries()){
    assert.equal(n.id,k+'0'+(i+1))
    assert.ok(n.steps.length>=3&&n.check.length>10)
    const to=(row[i+1]??workflow.lanes.M[3]).inputs
    for(const f of n.outputs)assert.ok(to.includes(f),n.id+' missing handoff '+f)
  }
}
for(const id of Object.keys(nodeNames))assert.ok(wikiByNode[id]?.length,id)
assert.equal(pages.length,19)
const files=wikiFiles(),manifest=JSON.parse(files['manifest.json'])
assert.deepEqual(readdirSync('wiki/weeks').filter(n=>n.endsWith('.json')).sort(),pages.map(p=>fileName(p).slice(6)))
const all=files['rag.jsonl'].trim().split('\n').map(line=>JSON.parse(line))
assert.equal(manifest.chunk_count,all.length)
assert.equal(new Set(all.map(c=>c.id)).size,all.length)
assert.equal(new Set(references.map(s=>s.url)).size,references.length)
assert.equal(new Set(references.map(s=>s.id)).size,references.length)
for(const [index,page] of pages.entries()){
  assert.equal(page.week,String(index+1).padStart(2,'0'))
  assert.deepEqual(JSON.parse(readFileSync('wiki/'+fileName(page))),page)
  assert.ok(existsSync('../'+page.project.path),page.project.path)
  for(const id of page.nodes)assert.ok(nodeNames[id],id)
  for(const collection of ['fab','mit'])assert.ok(page.sources.some(s=>s.collection===collection&&s.type==='student'))
  for(const s of page.sources){
    const url=new URL(s.url)
    assert.equal(url.protocol,'https:')
    assert.equal(url.hostname,s.collection==='fab'?'fabacademy.org':'fab.cba.mit.edu')
    assert.ok(s.title&&s.original_title&&s.author&&s.note.length>=19,s.id)
    const item=all.find(a=>a.source_id===s.id)
    assert.ok(item.text.includes(s.note)&&item.source_url===s.url&&item.kind==='source_note')
  }
  const project=all.filter(c=>c.week===page.week&&c.kind==='project_exercise')
  assert.equal(project.length,1)
  assert.equal(project[0].status,'proposed')
  assert.deepEqual(project[0].related_sources,page.sources.map(s=>s.id))
}
assert.ok(searchPages('esp32','B').some(p=>p.week==='04'))
assert.ok(searchPages('chiun lee').some(p=>p.week==='12'))
assert.ok(searchPages('a05','A').some(p=>p.week==='16'))
assert.deepEqual(searchPages('thiswillexistnowhere'),[])
console.log(pages.length+' weeks, '+references.length+' unique sources, '+all.length+' retrieval records, '+Object.keys(nodeNames).length+' linked nodes OK')
