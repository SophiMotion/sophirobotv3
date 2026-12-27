// SophiStudio publishes the project list in its engineering gallery, not a JSON API.
// Read the literal data only. Never import or evaluate scripts from the other site.
export const studioHome = 'https://sophistudio.com/'
const projectHosts = new Set(['sophistudio.com','sophimotion.github.io'])
const identifier = /^[a-z0-9][a-z0-9-]*$/

export function versions(index) {
  if (!index.includes('data-workflow-scope="engineering"')) throw Error('Unexpected SophiStudio entry')
  function script(file) {
    const path = index.match(new RegExp('src="(unit/js/'+file+'\\.js\\?v=[a-zA-Z0-9_.-]+)"'))?.[1]
    if (!path) throw Error('Missing release version for '+file)
    return path
  }
  return {views:script('views'),config:script('config')}
}

export function catalogFrom(release, views, config) {
  const categoryOf = new Map(), categories = []
  const groups = views.match(/const categories\s*=\s*\[([\s\S]*?)\];/)?.[1] || ''
  for (const [,id,title,list] of groups.matchAll(/\{\s*id:\s*'([^']+)',\s*title:\s*'([^']+)',\s*modules:\s*\[([^\]]+)\]\s*\}/g)) {
    if (!identifier.test(id) || categories.some(g=>g.id===id)) throw Error('Invalid category')
    categories.push({id,title})
    for (const [,item] of list.matchAll(/'([^']+)'/g)) {
      if (!identifier.test(item) || categoryOf.has(item)) throw Error('Invalid project ID')
      categoryOf.set(item,id)
    }
  }
  const paths = config.match(/const staticModules\s*=\s*\{([^}]+)\}/)?.[1] || ''
  const hosted = new Map([...paths.matchAll(/'?([\w-]+)'?\s*:\s*'([^']+)'/g)].map(([,id,path])=>[id,path]))
  const projects = []
  for (const [,args] of views.matchAll(/\$\{projectCard\((.+?)\)\}/g)) {
    const [id,title,description,local] = JSON.parse('['+args+']')
    // Exclude private/local cards that are not listed under a public category.
    if (!categoryOf.has(id)) continue
    const target = hosted.get(id) || local
    if (typeof target!=='string' || !target.trim()) throw Error('Missing project URL')
    const url = new URL(target, studioHome)
    if (url.protocol!=='https:' || !projectHosts.has(url.host) || url.username || url.password ||
        typeof title!=='string' || typeof description!=='string' || !title.trim() ||
        projects.some(p=>p.id===id)) throw Error('Invalid SophiStudio entry: '+id)
    projects.push({id,title,description,category:categoryOf.get(id),href:url.href})
  }
  if (!categories.length || categories.length!==(groups.match(/\bmodules\s*:/g)||[]).length ||
      !projects.length || projects.length!==categoryOf.size) throw Error('Incomplete gallery')
  return {release,categories,projects}
}

export const remotePreview = id => studioHome+'assets/workflow-previews/'+id+'.jpg'

let update
export function checkRelease(snapshot) {
  if (update) return update
  update = (async()=>{
    const controller = new AbortController()
    const timeout = setTimeout(()=>controller.abort(),15000)
    const read = async path=>{
      const r = await fetch(studioHome+path,{credentials:'omit',referrerPolicy:'no-referrer',
        redirect:'error',signal:controller.signal})
      if (!r.ok) throw Error('SophiStudio HTTP '+r.status)
      return r.text()
    }
    try {
      const latest = versions(await read(''))
      if (latest.views===snapshot.release.views && latest.config===snapshot.release.config) return snapshot
      const [views,config] = await Promise.all([read(latest.views),read(latest.config)])
      return catalogFrom(latest,views,config)
    } catch {
      update = undefined
      return snapshot
    } finally { clearTimeout(timeout) }
  })()
  return update
}
