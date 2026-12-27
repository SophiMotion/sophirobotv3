import React,{useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Search,X,SearchX} from 'lucide-react'
import snapshot from './catalog.json'
import {checkRelease,remotePreview} from './catalog.js'

const partners = [
  ['SophiGo','https://sophigo.com/'],
  ['ProFabX','https://profabx.com/'],
  ['SophiMotion','https://sophicar.com/']
]
const external = {target:'_blank',rel:'noopener noreferrer'}
const normalize = text=>text.toLowerCase().replace(/\s+/g,'')

function Preview({project,latest}) {
  const [attempt,setAttempt] = useState(0)
  const local = 'assets/studio/'+project.id+'.jpg'
  const remote = remotePreview(project.id)
  const sources = latest ? [remote,local] : [local,remote]
  return <div className="studioPhoto">
    {sources[attempt] ? <img src={sources[attempt]} alt=""
      loading="lazy" decoding="async" width="1280" height="720" referrerPolicy="no-referrer"
      onError={()=>setAttempt(n=>n+1)}/> : <span>{project.title}</span>}
  </div>
}

export function Studio({hash}) {
  const [gallery,setGallery] = useState(snapshot)
  const [query,setQuery] = useState('')
  const input = useRef(null)
  useEffect(()=>{
    let active = true
    if (location.protocol!=='file:' && !document.querySelector('meta[name="sophi-board"]')) {
      checkRelease(snapshot).then(data=>{if(active)setGallery(data)})
    }
    function shortcut(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==='k') {
        event.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>{active=false;window.removeEventListener('keydown',shortcut)}
  },[])

  const {projects,categories} = gallery
  const groups = new Map(categories.map(group=>[group.id,group.title]))
  const page = hash.split('/')[1]
  const selected = groups.has(page) ? page : ''
  const term = normalize(query)
  const matches = projects.filter(p=>normalize([p.title,p.id,p.description,groups.get(p.category)].join(' ')).includes(term))
  const inGroup = id=>matches.filter(project=>!id || project.category===id)
  const visible = inGroup(selected)
  function clear() {setQuery('');input.current?.focus()}

  return <main className="studioPage">
    <div className="studioHeading">
      <h1>SophiStudio</h1>
      <div className="studioPartners">{partners.map(([name,url])=>
        <a key={name} {...external} href={url}>{name}<ArrowUpRight size={15}/></a>)}</div>
      <div className="studioSearch">
        <Search size={19}/>
        <input ref={input} aria-label="搜索 SophiStudio 项目" placeholder="搜索项目、功能或关键词"
          value={query} onChange={event=>setQuery(event.target.value)}
          onKeyDown={e=>{if(e.key==='Escape'&&!e.nativeEvent.isComposing)clear()}}/>
        {query?<button onClick={clear} aria-label="清空搜索"><X size={17}/></button>
          :<kbd>{/Mac/.test(navigator.platform)?'⌘':'Ctrl'} K</kbd>}
      </div>
    </div>
    <div className="studioTabs" role="group" aria-label="项目分类">
      {[{id:'',title:'全部项目'},...categories].map(({id,title})=>
        <a key={id} href={id?'#studio/'+id:'#studio'} aria-current={selected===id?'page':undefined}>
          {title}<span>{inGroup(id).length}</span>
        </a>)}
    </div>
    <section className="studioGrid" aria-label="SophiStudio 项目">
      {visible.map(project=><a key={project.id} className="studioProject" href={project.href} {...external}>
        <Preview project={project} key={gallery.release.views} latest={gallery!==snapshot}/>
        <div className="studioInfo">
          <h2>{project.title}<ArrowUpRight size={20}/></h2>
          <p>{project.description}</p>
        </div>
      </a>)}
    </section>
    {!visible.length&&<div className="studioEmpty" role="status">
      <SearchX size={32}/><h2>当前分类没有匹配的项目</h2>
      {matches.length?<a href="#studio">查看全部匹配项目（{matches.length}）</a>:<button onClick={clear}>清空搜索</button>}
    </div>}
  </main>
}
