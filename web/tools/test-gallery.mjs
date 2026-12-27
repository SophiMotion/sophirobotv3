import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {catalogFrom,versions,studioHome} from '../src/studio/catalog.js'

const read = path=>readFileSync(new URL('../'+path,import.meta.url))
const snapshot = JSON.parse(read('src/studio/catalog.json'))
assert.equal(new Set(snapshot.projects.map(p=>p.id)).size,snapshot.projects.length)
for (const {id} of snapshot.categories) assert(snapshot.projects.some(p=>p.category===id))
for (const project of snapshot.projects) {
  assert(snapshot.categories.some(c=>c.id===project.category))
  assert.match(project.href,/^https:\/\/(sophistudio\.com|sophimotion\.github\.io)\//)
  assert.equal(read('assets/studio/'+project.id+'.jpg').readUInt16BE(0),0xffd8)
}

const index = '<main data-workflow-scope="engineering"><script src="unit/js/config.js?v=1"></script><script src="unit/js/views.js?v=2"></script>'
const release = versions(index)
const views = [
  "const categories = [{ id: 'robotics', title: '机器人设计', modules: ['hil', 'robot'] }];",
  '${projectCard("hidden", "local", "", "http://localhost/")}',
  '${projectCard("hil", "HIL", "在环检测", "http://localhost:9000/")}',
  '${projectCard("robot", "Robot", "预览", "https://sophimotion.github.io/robot/?v=1")}'
].join('\n')
const config = "const staticModules = { hil: 'hil/hil.html' }"
const next = catalogFrom(release,views,config)
assert.deepEqual(next.projects.map(p=>p.href),[studioHome+'hil/hil.html','https://sophimotion.github.io/robot/?v=1'])
assert.throws(()=>catalogFrom(release,views,''))
assert.throws(()=>catalogFrom(release,views.replace("'robot']","'robot', 'lost']"),config))
assert.throws(()=>catalogFrom(release,views.replace('sophimotion.github.io','sophimotion.github.io.other.invalid'),config))

// Simulate a new release, a failed request and no version change without any network.
for (const mode of ['refresh','offline','same']) {
  const {checkRelease} = await import('../src/studio/catalog.js?test='+mode)
  const requests = []
  globalThis.fetch = async url=>{
    requests.push(url)
    if (mode==='offline') throw Error('offline')
    return new Response(new Map([[studioHome,index],[studioHome+release.views,views],[studioHome+release.config,config]]).get(url))
  }
  const base = mode==='same'?next:snapshot
  const gallery = await checkRelease(base)
  assert.deepEqual(gallery,mode==='offline'?snapshot:next)
  assert.equal(requests.length,mode==='refresh'?3:1)
}
console.log('SophiStudio gallery OK',snapshot.projects.length,'projects,',snapshot.categories.length,'categories')
