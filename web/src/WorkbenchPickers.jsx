import React,{useRef,useState} from 'react'
import {ArrowRight,Check,ChevronDown,Search,RotateCcw,Box,MoveVertical} from 'lucide-react'
import {groups,scenes,scenePreview} from './playground.js'
import {stations,stationByKey,routeFor} from './stations.js'

// A lost thumbnail request should not leave a blank card while browsing a full grid.
function PickerImage({src,lazy=false}){
  const [retry,setRetry]=useState(false)
  return <img src={retry?src+'?retry=1':src} alt="" loading={lazy?'lazy':'eager'}
    onError={()=>{if(!retry&&src.startsWith('./'))setRetry(true)}}/>
}

export function WorkbenchSwitches({plan,show,photos}){
  const index=stations.findIndex(p=>p.key===plan.key)
  const model=index<0?'通用工作台':plan.name
  const task=plan.scene?.name||(plan.key?'默认任务':'通用任务')
  return <>
    <button className="stationSwitch modelSwitch" aria-label={'选择机型，当前为'+model} aria-haspopup="dialog" onClick={()=>show('models')}>
      {index<0?<Box/>:<img alt="" src={photos[index]}/>}<b>{model}</b><ChevronDown/>
    </button>
    <button className="stationSwitch taskSwitch" aria-label={'选择仿真场景，当前为'+task} aria-haspopup="dialog" onClick={()=>show('scenes')}>
      {plan.key&&<img src={scenePreview(plan.key,plan.scene)} alt=""/>}
      <span>仿真场景</span><b>{task}</b><ChevronDown/>
    </button>
  </>
}

function Choice({selected}){
  return selected?<span className="pickCurrent"><Check/>当前</span>:<ArrowRight className="pickArrow"/>
}

export function ModelPicker({station,photos,names,close}){
  return <>
    <div className="modelChoices">
      {stations.map((model,i)=>{
        const selected=station?.key===model.key
        return <a key={model.key} className="pickCard" href={routeFor({...model,scene:station?.scene})}
          onClick={close} aria-current={selected?'true':undefined}>
          <PickerImage src={photos[i]}/>
          <div className="pickCopy">
            <h3>{model.name}<Choice selected={selected}/></h3>
            <p>{names[i]}</p>
            <span className="pickTravel"><MoveVertical size={15}/>升降行程 {Math.round(model.high-model.low)} mm</span>
          </div>
        </a>
      })}
    </div>
    <div className="modelFoot">
      <a href="#sim" onClick={close}><Box size={17}/>通用工作台<ArrowRight size={16}/></a>
      <span>{station?.scene?'保留「'+station.scene.name+'」场景':'使用所选机型的默认任务'}，直接进入 MuJoCo 仿真</span>
    </div>
  </>
}

export function ScenePicker({station,close}){
  const model=stationByKey(station?.key)||stations[0]
  const [group,setGroup]=useState('')
  const [query,setQuery]=useState('')
  const list=useRef(null)
  const term=query.trim().toLowerCase()
  const filtered=scenes.filter(s=>[s.id,s.name,s.description,s.goal].join(' ').toLowerCase().includes(term))
  const rows=filtered.filter(s=>!group||s.group===group)
  function filterBy(key,text){
    setGroup(key)
    setQuery(text)
    list.current.scrollTop=0
  }
  return <>
    <div className="pickFilters">
      <div role="group" aria-label="场景分类">
        {[['','全部'],...groups].map(([key,label])=>
          <button key={key} aria-pressed={key===group} onClick={()=>filterBy(key,query)}>
            {label}<small>{key?filtered.filter(s=>s.group===key).length:filtered.length}</small>
          </button>)}
      </div>
      <label><Search size={17}/><input type="search" placeholder="搜索名称或编号" aria-label="搜索仿真场景"
        value={query} onChange={e=>filterBy('',e.target.value)}/></label>
    </div>
    <div ref={list} className="sceneList">
      <div className="sceneChoices">
        {rows.map(scene=>{
          const selected=scene.id===station?.scene?.id
          return <a className="pickCard" key={scene.id} onClick={close} href={routeFor({...model,scene})}
            aria-current={selected?'true':undefined} title={scene.description}>
            <div className="pickImage">
              <PickerImage src={scenePreview(model.key,scene)} lazy/>
              <span className="pgCode">{scene.code}</span>
            </div>
            <div className="pickCopy"><h3>{scene.name}<Choice selected={selected}/></h3><p>{scene.description}</p></div>
          </a>
        })}
      </div>
      {!rows.length&&<div className="pickEmpty" role="status">没有匹配的场景<button onClick={()=>filterBy('','')}>显示全部场景</button></div>}
    </div>
    <div className="modelFoot">
      <a href={routeFor(model)} onClick={close}><RotateCcw size={16}/>机型默认任务</a>
      <span>{station?model.name+' · '+(station.scene?.name||model.title):'通用工作台将使用'+model.name}　/　选择场景后直接进入 MuJoCo 仿真</span>
    </div>
  </>
}
