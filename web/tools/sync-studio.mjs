// Refresh the bundled, offline gallery from a single published SophiStudio revision.
import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {versions,catalogFrom} from '../src/studio/catalog.js'

const [, , repo, ref='origin/main'] = process.argv
if (!repo) throw Error('Usage: npm run sync:studio -- /path/to/workflow [ref]')
const git = (...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:4*1024*1024})
const commit = git('rev-parse','--verify','--end-of-options',ref+'^{commit}').toString().trim()
const read = path=>git('show',commit+':'+path)
const release = versions(read('index.html').toString())
const source = path=>read(path.split('?')[0]).toString()
const gallery = catalogFrom(release,source(release.views),source(release.config))
const photos = gallery.projects.map(({id})=>{
  const data = read('assets/workflow-previews/'+id+'.jpg')
  if (data.length<4 || data.readUInt16BE(0)!==0xffd8) throw Error('Missing preview for '+id)
  return {id,data}
})
const dir = new URL('../assets/studio/',import.meta.url)
mkdirSync(dir,{recursive:true})
for (const {id,data} of photos) writeFileSync(new URL(id+'.jpg',dir),data)
writeFileSync(new URL('../src/studio/catalog.json',import.meta.url),JSON.stringify(gallery,null,2)+'\n')
console.log('SophiStudio',commit,gallery.categories.length,'categories,',photos.length,'projects')
