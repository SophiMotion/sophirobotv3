import React,{useState,useEffect,useLayoutEffect,useRef} from 'react'
import {ArrowRight,ArrowUpRight,BookOpen,ChevronRight,ChevronLeft,Search,Files,FileJson,Download,Workflow,CheckCircle2,FileCode2,FolderArchive,Library,ClipboardList,X} from 'lucide-react'
import {zipSync,strToU8} from 'fflate'
import {collections,tracks,hit,searchPages,pages,route,repo,nodeNames,references,students,jsonl,wikiFiles} from './knowledge.js'

const current=hash=>pages.find(p=>route(p)===hash)||pages[0]
const external={target:'_blank',rel:'noreferrer noopener'}
function save(name,content,type='application/x-ndjson'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name
 document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(a.href),15000)
}
function archive(){
 const files=Object.fromEntries(Object.entries(wikiFiles()).map(([f,t])=>[f,strToU8(t)]))
 save('SophiRobot-wiki.zip',zipSync(files),'application/zip')
}
export function WikiExport({hash}){
 const p=current(hash)
 const entries=[
  [FolderArchive,'完整知识库','19 份分周 JSON、目录清单和 RAG 语料','ZIP',archive],
  [Files,'全部检索片段',references.length+' 条来源摘要 + '+pages.length+' 条项目练习','JSONL',()=>save('SophiRobot-rag.jsonl',jsonl(pages))],
  [FileJson,'第 '+p.week+' 周 · '+p.title,p.sources.length+' 条来源摘要 + 1 条项目练习','JSONL',()=>save('SophiRobot-W'+p.week+'.jsonl',jsonl([p]))]
 ]
 return <div className="wikiExport">
  {entries.map(([Icon,label,hint,type,action])=><button key={label} onClick={action}>
    <Icon/><span><strong>{label}</strong><small>{hint}</small></span><b>{type}</b><Download size={17}/>
  </button>)}
  <p>每行都是独立的 UTF-8 JSON 对象，含稳定 ID、主题、来源链接及工作流节点。外部作业保留自撰摘要，项目练习单独标记为待验证。语料尚未向量化。</p>
 </div>
}
function Sources({page}){
 const [filter,setFilter]=useState('')
 const entries=page.sources.filter(s=>!filter||s.collection===filter)
 return <section className="wikiSources">
  <div className="wikiFilter" role="group" aria-label="筛选本周来源">
    {['','fab','mit'].map(k=><button key={k} aria-pressed={filter===k} onClick={()=>setFilter(k)}>
      {collections[k]?.name||'全部资料'} <span>{page.sources.filter(s=>!k||s.collection===k).length}</span>
    </button>)}
  </div>
  {entries.map(s=><article key={s.id} className="wikiEntry" data-source={s.collection}>
    <div className="wikiMeta"><b>{collections[s.collection].name}</b><span>{s.year} · {s.course}</span>
      <i/>{s.author}<span className="wikiOrigin">{s.type==='course'?'课程讲义':s.original_week?'原课 W'+String(s.original_week).padStart(2,'0'):'项目记录'}</span>
    </div>
    <h3><a href={s.url} {...external} title={s.original_title}>{s.title}<ArrowUpRight size={17}/></a></h3>
    <p>{s.note}</p>
    <a className="wikiCitation" href={s.url} {...external} title={s.original_title}><BookOpen size={14}/><span>{s.original_title}</span><ArrowUpRight size={13}/></a>
  </article>)}
  <p className="wikiCredit">按主题整理公开作业与课程讲义，原课周次可能不同。摘要由本项目编写，原作与设计文件的使用条件请参阅来源页。</p>
 </section>
}
function Exercise({page}){
 const {project,keywords,nodes}=page
 return <aside className="wikiPractice">
   <div className="wikiTask">
    <h2><ClipboardList size={19}/>SophiRobot V2 实践</h2>
    <ol>{project.steps.map((v,i)=><li key={i}><b>{i+1}</b><span>{v}</span></li>)}</ol>
    <div className="wikiCriteria"><strong><CheckCircle2 size={16}/>验收条件</strong><p>{project.check}</p>
      <div><Files size={15}/> {project.deliverable}</div></div>
    <a className="wikiLaunch" href={project.route}>{project.label}<ArrowRight size={17}/></a>
   </div>
   <section><h2><Workflow size={18}/>相关工作流</h2>
    {nodes.map(id=><a className="wikiNode" key={id} href={'#workflow/'+id}>
     <b data-track={id[0]}>{id}</b>{nodeNames[id]}<ChevronRight size={15}/>
    </a>)}
   </section>
   <a className="wikiCode" href={repo+project.path} {...external}><FileCode2 size={16}/>{project.path}<ArrowUpRight size={14}/></a>
   <p className="wikiTags">{keywords.join('　')}</p>
 </aside>
}
export function Wiki({hash}){
 const page=current(hash)
 const [query,update]=useState(''),[track,choose]=useState('')
 const input=useRef(),scroll=useRef(),list=useRef()
 const results=searchPages(query,track)
 const searching=!!(query.trim()||track)
 function reset(){update('');choose('')}
 useLayoutEffect(()=>{
   reset()
   scroll.current.scrollTop=0
 },[hash])
 useLayoutEffect(()=>{
   scroll.current.scrollTop=0
   if(!searching)list.current.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'})
 },[searching,page])
 useEffect(()=>{
   function key(e){
     if(document.querySelector('dialog[open]'))return
     if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();input.current.focus();input.current.select()}
     if(e.key==='Escape')reset()
   }
   document.addEventListener('keydown',key)
   return()=>document.removeEventListener('keydown',key)
 },[])
 const i=pages.indexOf(page)
 return <main className="wikiPage">
  <aside className="wikiAside">
    <h1><Library size={21}/>研发 Wiki</h1>
    <div className="wikiSearch"><Search size={16}/><input ref={input} aria-label="搜索 Wiki" placeholder="搜索主题、作者、节点" value={query} onChange={e=>update(e.target.value)}/>
      {query?<button aria-label="清除搜索" onClick={()=>update('')}><X size={15}/></button>:<kbd>{/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd>}
    </div>
    <div className="wikiTracks">{['',...Object.keys(tracks)].map(k=><button key={k} aria-pressed={k===track} onClick={()=>choose(k)}>{tracks[k]||'全部'}</button>)}</div>
    <div className="wikiList" ref={list} role="navigation" aria-label="按周目录">
      {results.map(p=><a key={p.week} href={route(p)} aria-current={!searching&&p===page?'page':undefined} title={p.english} onClick={reset}>
        <b>{p.week}</b>{p.title}{!searching&&p===page&&<ChevronRight size={15}/>}
      </a>)}
    </div>
    <div className="wikiFrom">{Object.values(collections).map(c=><a key={c.url} href={c.url} {...external}>{c.name}<ArrowUpRight size={13}/></a>)}</div>
  </aside>
  <div className="wikiBody" ref={scroll}>
   {searching?<div className="wikiResults">
    <div className="wikiResultTop"><h2>{tracks[track]||'全部主题'} · {results.length} 周</h2><button onClick={reset}>返回当前周</button></div>
    {!results.length&&<p>没有找到匹配资料。可以试试“滑台”“ESP32”或“相机”。</p>}
    {results.map(p=>{
     const match=hit(p,query)
     return <a key={p.week} href={route(p)} onClick={reset}><b>W{p.week}</b>
     <span><strong>{p.title}</strong><small>{p.question}</small><em>{match?match.author+' · '+match.title+' — '+match.note:p.keywords.join(' · ')}</em></span>
     <small>{p.sources.length} 份资料</small><ChevronRight size={18}/></a>})}
   </div>:<div className="wikiLayout">
    <div className="wikiHeading">
     <div className="wikiTrail"><span>Week {page.week}</span><i/> {page.english}</div>
     <div className="wikiPaging">
       {pages[i-1]&&<a href={route(pages[i-1])} aria-label="上一周"><ChevronLeft size={17}/>上一周</a>}
       {pages[i+1]&&<a href={route(pages[i+1])} aria-label="下一周">下一周<ChevronRight size={17}/></a>}
     </div>
     <h2>{page.title}</h2><p>{page.question}</p>
    </div>
    <Sources page={page} key={page.week}/><Exercise page={page}/>
   </div>}
  </div>
 </main>
}
