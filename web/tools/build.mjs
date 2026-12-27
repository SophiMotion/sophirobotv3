import {wikiFiles} from '../src/wiki/knowledge.js'
import {build} from 'esbuild'
import {cpSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const textFiles = ['md','ino','py','yaml','xml','txt','rviz']
const common = {
  entryPoints:['src/app.jsx'], bundle:true, target:'es2020',
  minify:true, legalComments:'inline', charset:'utf8', logLevel:'info',
  external:['module'], define:{'import.meta.url':'document.baseURI'},
}
const text = Object.fromEntries(textFiles.map(ext=>['.'+ext,'text']))

// App Lab must run from a copied folder, including without an HTTP origin.
await build({...common,outfile:'app.js',loader:{...text,'.png':'base64','.wasm':'binary'}})
execFileSync('python3',['tools/package-q.py'],{stdio:'inherit'})

if(process.argv.includes('--pages')){
  // Only the following public runtime files are included in the Pages artifact.
  rmSync('dist',{recursive:true,force:true})
  mkdirSync('dist/wiki/weeks',{recursive:true})
  for(const [file,data] of Object.entries(wikiFiles()))writeFileSync('dist/wiki/'+file,data)
  const {metafile} = await build({
    ...common, outdir:'dist', metafile:true, entryNames:'app-[hash]',
    assetNames:'static/[name]-[hash]', loader:{...text,'.png':'file','.wasm':'file'}
  })
  const script = Object.keys(metafile.outputs).find(p=>p.endsWith('.js') && metafile.outputs[p].entryPoint)
  if (!script || !Object.keys(metafile.outputs).some(p=>p.endsWith('.wasm'))) throw Error('Missing JS or MuJoCo WASM')
  for(const f of ['assets/brand.svg','assets/geist.woff2','assets/scenes','assets/studio','assets/hardware','licenses',
      'apps/sophi-uno-q.zip','apps/sophi-ventuno-q.zip','style.css','pick.html','arduino.html','wiring.html']){
    cpSync(f,'dist/'+f,{recursive:true,filter:path=>!path.endsWith('.DS_Store')})
  }
  const html = readFileSync('index.html','utf8').replace('./app.js','./'+script.slice('dist/'.length))
  writeFileSync('dist/index.html',html)
}
