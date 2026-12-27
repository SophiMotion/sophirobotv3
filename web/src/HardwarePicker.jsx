import React,{useContext,useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {ArrowUpRight,Check,ChevronDown,Plug,Search,X} from 'lucide-react'
import {catalogs} from './productCatalog.js'
import {driveId,drivePatch,switchId,switchPatch} from './partSpecs.js'

export const PauseForSelection=React.createContext(null)
function Products({kind,label,options,value,select,close}){
 const dialog=useRef(null),body=useRef(null)
 const [family,filter]=useState(''),[query,search]=useState('')
 const products=options.filter(p=>p.image)
 const other=options.filter(p=>!p.image)
 const families=[...new Set(products.map(p=>p.brand))]
 const visible=products.filter(p=>(!family||family===p.brand)&&
   [p.brand,p.title,p.model,p.link].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 useLayoutEffect(()=>{
   const el=dialog.current
   el.showModal()
   return ()=>el.close()
 },[])
 function choose(id){
   if(id!==value)select(id)
   close()
 }
 return createPortal(<dialog ref={dialog} className="productDialog" data-kind={kind}
   style={{'--cols':Math.min(4,products.length)}} aria-label={'选择'+label}
   onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="productFrame">
    <div className="dialogTop"><h2>选择{label}</h2>
     {kind==='host'&&<label className="productSearch"><Search size={17}/><input type="search" aria-label="搜索主控板" placeholder="搜索品牌、型号或接口" value={query}
       onChange={e=>{search(e.target.value);filter('');body.current.scrollTop=0}}/></label>}
     <button onClick={close} aria-label="关闭"><X size={20}/></button>
    </div>
    {kind==='host'&&<div className="productFamilies">{['',...families].map(f=>
      <button key={f} aria-pressed={family===f} onClick={()=>{filter(f);search('');body.current.scrollTop=0}}>{f||'全部品牌'}</button>)}</div>}
    <div className="productList" ref={body}>
     {visible.map(p=><article className="hardwareCard" key={p.id} data-id={p.id} data-current={value===p.id}>
       <button type="button" className="productSelect" aria-pressed={value===p.id} onClick={()=>choose(p.id)}>
        <span className="productPhoto">
          <img src={p.image} alt=""/>{p.second&&<img src={p.second} alt=""/>}
          {p.caption&&<small>{p.caption}</small>}
          {value===p.id&&<span className="pickCurrent"><Check/>当前</span>}
        </span>
        <span className="productDetails">
         <span className="productMake">{p.brand}</span>
         <strong>{p.title}</strong>
         {p.title!==p.model&&<span className="productModel">{p.model}</span>}
         <span className="specLines">
          <span><em>供电</em>{p.voltage}</span>
          <span><em>电流</em>{p.current}</span>
          <span><em>接口</em>{p.link}</span>
         </span>
         <span className="productNote">{p.note}</span>
        </span>
       </button>
       <a className="productDoc" href={p.source} rel="noopener noreferrer" target="_blank">规格资料 <ArrowUpRight size={14}/></a>
     </article>)}
     {!visible.length&&<div className="productNone">没有匹配的型号<button onClick={()=>{search('');filter('')}}>清除筛选</button></div>}
    </div>
    <div className="productBottom">
      <div>{other.map(p=><button key={p.id} onClick={()=>choose(p.id)} aria-pressed={p.id===value}>{p.title}</button>)}</div>
      <span>{kind==='host'?'按主控保存接线与选型，电源容量以具体载板为准。':kind==='can'?'按已配置的独立 CAN 通道自动计数。':['arm','encoder','limit','lift'].includes(kind)?'接线完整后自动生成程序。未接入时暂停联动。':'选中后同步接线和程序配置。使用前核对实物铭牌。'}</span>
    </div>
   </div>
 </dialog>,document.body)
}

export function HardwarePicker({kind,label,value,select,disabled=false,compact=false,scope='',text,trigger}){
 const [open,toggle]=useState(false)
 const pause=useContext(PauseForSelection)
 const options=catalogs[kind],active=options.find(p=>p.id===value)
 const title=text||active?.title||'未选型'
 const openDialog=()=>{pause?.();toggle(true)}
 const popup=open&&<Products {...{kind,value,options,select}} label={scope+label} close={()=>toggle(false)}/>
 if(trigger)return <>{trigger(openDialog,active)}{popup}</>
 return <div className={'hardwarePicker'+(compact?' compact':'')} data-picker={kind}>
   {!compact&&<span>{label}</span>}
   <button type="button" className="hardwareTrigger" disabled={disabled} aria-haspopup="dialog" aria-label={scope+label+'，'+title}
     title={active?.model||title} onClick={openDialog}>
    {active?.image?<img src={active.image} alt=""/>:<Plug size={18}/>}
    <span>{title}</span><ChevronDown size={15}/>
   </button>
   {popup}
 </div>
}

// Parts and terminal editors share the same values and callbacks, including NC/NO.
export function AxisPart({kind,row,patch,side,trigger}){
 const args={
  arm:['机械臂与关节电机',row.arm,arm=>patch({arm})],
  lift:['升降伺服与驱动器',driveId(row),id=>patch(drivePatch(id))],
  encoder:['外置编码器',row.encoder,encoder=>patch({encoder})],
  limit:['上下限位',switchId(row),id=>patch(switchPatch(id))]
 }[kind]
 return <HardwarePicker kind={kind} trigger={trigger} label={args[0]} value={args[1]} select={args[2]} scope={side?'右侧 · ':'左侧 · '}/>
}
