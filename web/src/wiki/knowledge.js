import {pages} from './pages.js'
import workflow from '../workflow/workflow.json' with {type:'json'}

export {pages}
export const collections={
  fab:{name:'Fab Academy',url:'https://fabacademy.org/'},
  mit:{name:'MIT CBA',url:'https://cba.mit.edu/classes/index.html'}
}
export const tracks={K:'机械',B:'嵌入式',A:'算法'}
export const nodeNames=Object.fromEntries(Object.values(workflow.lanes).flat().map(n=>[n.id,n.name]))
export const wikiByNode={}
for(const page of pages)for(const id of page.nodes)(wikiByNode[id]??=[]).push({week:page.week,title:page.title})
export const references=pages.flatMap(p=>p.sources)
export const students=references.filter(s=>s.type==='student').length
export const route=p=>'#wiki/'+p.week
export const fileName=p=>'weeks/'+p.week+'-'+p.slug+'.json'
export const repo='https://github.com/SophiMotion/sophirobotv3/blob/main/'
export const site='https://sophimotion.github.io/sophirobotv3/'
const stem=p=>'W'+p.week+' '+p.title+' '+p.english
const norm=t=>t.toLowerCase().normalize('NFKC').replace(/[\s_.‐‑–—-]/g,'')
function sourceText(s){
  return [collections[s.collection].name,s.author,s.year,s.course,s.original_title,s.title,s.note].join(' ')
}
export function hit(page,query){
  if(!query.trim())return
  const words=query.trim().split(/\s+/).map(norm)
  return page.sources.find(s=>words.every(word=>norm(sourceText(s)).includes(word)))
}
const searchable=pages.map(page=>({
  page, text:norm([stem(page),page.question,...page.nodes.map(k=>k+' '+nodeNames[k]),
    ...page.keywords,...page.project.steps,page.project.deliverable,page.project.check,page.project.path,
    ...page.sources.map(sourceText)].join(' '))
}))
export function searchPages(query,track=''){
  const words=query.trim().split(/\s+/).map(norm)
  return searchable.filter(({page,text})=>
    (!track||page.nodes.some(id=>id[0]===track))&&words.every(word=>text.includes(word))
  ).map(({page})=>page)
}

// Never mix a student's reported observation with an unverified project exercise.
export function chunks(p){
  const base={schema_version:1,language:'zh-CN',page_id:'sophi-week-'+p.week,week:p.week,topic:p.title,topic_en:p.english,
    page_url:site+route(p),page_file:fileName(p),workflow_ids:p.nodes,workflow_titles:p.nodes.map(k=>nodeNames[k]),keywords:p.keywords,
    tracks:Object.keys(tracks).filter(k=>p.nodes.some(n=>n[0]===k)).map(k=>tracks[k])}
  const notes=p.sources.map(s=>({...base,id:base.page_id+'-'+s.id,kind:'source_note',source_type:s.type,
    collection:collections[s.collection].name,course:s.course,year:s.year,source_id:s.id,author:s.author,
    source_title:s.original_title,original_week:s.original_week,source_url:s.url,checked_at:s.checked,
    title:s.title,rights:'仅含自撰摘要与来源信息，原作复用条件需单独核对。',
    text:stem(p)+' · '+s.title+'\n'+s.author+' / '+collections[s.collection].name+' '+s.year+'\n'+s.note}))
  const {steps,deliverable,check,path}=p.project
  return [...notes,{...base,id:base.page_id+'-practice',kind:'project_exercise',collection:'SophiRobot V2',
    source_url:repo+path,project_file:path,workbench_url:site+p.project.route,related_sources:p.sources.map(s=>s.id),
    title:p.question,status:'proposed',text:[stem(p),p.question,...steps,'交付 '+deliverable,'验收 '+check].join('\n')}]
}
const pretty=obj=>JSON.stringify(obj,null,2)+'\n'
export const jsonl=items=>items.flatMap(chunks).map(x=>JSON.stringify(x)).join('\n')+'\n'
export function wikiFiles(){
  const files=Object.fromEntries(pages.map(p=>[fileName(p),pretty(p)]))
  files['manifest.json']=pretty({schema_version:1,language:'zh-CN',collections,
    coverage:'围绕双臂平台精选公开作业与课程资料。周次采用 Fab Academy 2026 柴火实验室目录，其他年份按主题对应。',
    source_count:references.length,student_count:students,chunk_count:references.length+pages.length,
    pages:pages.map(p=>({week:p.week,title:p.title,url:site+route(p),file:fileName(p),sources:p.sources.length}))})
  files['rag.jsonl']=jsonl(pages)
  return files
}
