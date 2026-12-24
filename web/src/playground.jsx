import React,{useState,useEffect} from 'react'
import {ArrowUpRight,Gamepad2,Search,Play,Database,Activity,SlidersHorizontal,RefreshCcw,MoveVertical,Move3D,Grip,Camera,Film,Workflow,Terminal,ScanLine} from 'lucide-react'
import {scenes,groups,readLibrary} from './playground.js'
import {stations,stationByKey,routeFor} from './stations.js'
const pictograms={B01:Activity,B02:SlidersHorizontal,B03:RefreshCcw,B04:Activity,B05:MoveVertical,B06:Move3D,B07:Workflow,B08:Grip,B09:Camera,D01:Workflow,D02:Terminal,D03:Film,E02:ScanLine}
export function SceneSwitch({plan,tool}){
 const all=scenes.filter(s=>s.group==='A')
 return <label className="stationSwitch taskSwitch"><span>仿真场景</span><select aria-label="仿真场景" value={plan.scene?.id||''} onChange={e=>{
  const id=e.target.value
  if(id==='library')location.hash='#playground/B/'+(plan.key||'research')
  else location.hash=routeFor({...plan.key?plan:stations[0],scene:scenes.find(s=>s.id===id)},tool)
 }}>
 <option value="">{plan.key?'默认任务':'通用任务'}</option>
 <optgroup label="应用场景 · 11">{all.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
 {plan.scene&&plan.scene.group!=='A'&&<option value={plan.scene.id}>{plan.scene.name}</option>}
 <option value="library">其他实验与仿真库 ↗</option>
 </select></label>
}
export function Playground({hash,photos}){
 const {scene,group,station}=readLibrary(hash)
 const [filter,search]=useState('')
 const product=stationByKey(station)||stations[0],key=product.key,query=filter.trim().toLowerCase()
 const rows=scenes.filter(s=>query?[s.id,s.name,s.description].join(' ').toLowerCase().includes(query):s.group===group)
 useEffect(()=>{
   document.title='本地仿真库 · SophiMotion'
   if(scene)location.replace(routeFor({...product,scene},hash.endsWith('/demo')?'sim':'teleop'))
 },[hash])
 const url=k=>'#playground/'+k+'/'+key
 return <main className="article applications pgLibrary">
  <div className="pgTitle"><div><h1 className="endmark">MuJoCo 仿真库</h1>
    <p className="lead">选择机器人和任务，在本机遥操、采集示教并训练。记录按机型和场景分开保存。</p></div>
    <label className="pgSearch"><Search/><input type="search" value={filter} onChange={e=>search(e.target.value)} placeholder="搜索 26 个场景" aria-label="搜索全部场景"/></label>
  </div>
  <div className="pgRobots">{stations.map((p,i)=><a key={p.key} href={'#playground/'+group+'/'+p.key} aria-current={p===product?'page':undefined}>
   <img src={photos[i]} alt=""/><div><small>P03-{p.id}</small><b>{p.name}</b></div><i/></a>)}</div>
  <nav className="pgNav">{groups.map(([k,title])=><a key={k} href={url(k)} onClick={()=>search('')} aria-current={!query&&group===k?'page':undefined}>{title}<small>{scenes.filter(s=>s.group===k).length}</small></a>)}
   <a className="pgDefault" href={routeFor(product,'teleop')}>机型默认任务 <ArrowUpRight/></a>
  </nav>
  {!rows.length&&<div className="pgEmpty">没有匹配的场景。<button onClick={()=>search('')}>清除搜索</button></div>}
  <div className="pgGrid">{rows.map(s=>{
    const plan={...product,scene:s},link=tool=>routeFor(plan,tool),Icon=pictograms[s.code]
    return <article className={'pgCard'+(Icon?' pgBook':'')} key={s.id}>
      <a href={link('teleop')} className="pgOpen">
       {Icon?<div className="pgBookNumber"><Icon/>{s.code}</div>:<div className="pgPicture"><img loading="lazy" src={'./assets/scenes/'+key+'-'+s.code+'.webp'} alt={product.name+' · '+s.name}/><span className="pgCode">{s.code}</span></div>}
       <div className="pgName"><h2>{s.name}</h2><ArrowUpRight/></div><p>{s.description}</p>
      </a>
      <div className="pgBottom"><a href={link('teleop')}><Gamepad2/>遥操</a><a href={link('sim')}><Play/>抓放演示</a><a href={link('train')}><Database/>采集训练</a></div>
    </article>
  })}</div>
 </main>
}
