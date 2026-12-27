import React,{useState,useEffect} from 'react'
import {ArrowUpRight,Gamepad2,Search,Play,Database} from 'lucide-react'
import {scenes,groups,readLibrary,scenePreview} from './playground.js'
import {stations,stationByKey,routeFor} from './stations.js'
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
    <label className="pgSearch"><Search/><input type="search" value={filter} onChange={e=>search(e.target.value)} placeholder={'搜索 '+scenes.length+' 个场景'} aria-label="搜索全部场景"/></label>
  </div>
  <div className="pgRobots">{stations.map((p,i)=><a key={p.key} href={'#playground/'+group+'/'+p.key} aria-current={p===product?'page':undefined}>
   <img src={photos[i]} alt=""/><div><small>P03-{p.id}</small><b>{p.name}</b></div><i/></a>)}</div>
  <nav className="pgNav">{groups.map(([k,title])=><a key={k} href={url(k)} onClick={()=>search('')} aria-current={!query&&group===k?'page':undefined}>{title}<small>{scenes.filter(s=>s.group===k).length}</small></a>)}
   <a className="pgDefault" href={routeFor(product,'teleop')}>机型默认任务 <ArrowUpRight/></a>
  </nav>
  {!rows.length&&<div className="pgEmpty">没有匹配的场景。<button onClick={()=>search('')}>清除搜索</button></div>}
  <div className="pgGrid">{rows.map(s=>{
    const plan={...product,scene:s},link=tool=>routeFor(plan,tool)
    return <article className="pgCard" key={s.id}>
      <a href={link('teleop')} className="pgOpen">
       <div className="pgPicture"><img loading="lazy" src={scenePreview(key,s)} alt={product.name+' · '+s.name}/><span className="pgCode">{s.code}</span></div>
       <div className="pgName"><h2>{s.name}</h2><ArrowUpRight/></div><p>{s.description}</p>
      </a>
      <div className="pgBottom"><a href={link('teleop')}><Gamepad2/>遥操</a><a href={link('sim')}><Play/>抓放演示</a><a href={link('train')}><Database/>采集训练</a></div>
    </article>
  })}</div>
 </main>
}
