import {Electrical,currentSheet,SheetBar} from "./electrical"
import {HostPicker,Sizing,KitSettings} from './hardwarePanel'
import {harness,nativePin} from './fieldIO.js'
import {HarnessCanvas} from './harnessCanvas'
import {routeFor} from './stations.js'
import React,{useRef,useState,useMemo,useEffect,useLayoutEffect} from 'react'
import {CircuitBoard,Play,Pause,RotateCcw,Undo2,Trash2,CodeXml,ArrowRight,Box,ChevronRight,AlertTriangle} from 'lucide-react'
import {embedded} from './arduino'
import {HardwarePicker,PauseForSelection} from './HardwarePicker'
import {WireCanvas} from './wireCanvas'
import {defaults,sides} from './qIO'
import {roles,endpoints,wireController,missingLinks,limitLevel} from './terminals'
import {init,plans,P} from './params'
import {createViewer} from './machine'
import {usePhysics} from './physics'
import {duration as baseDuration,phases as basePhases} from './cell'

const Circuit=React.memo(WireCanvas),FieldCircuit=React.memo(HarnessCanvas)
function MiniViewer({sample,plan,obstacle,wristKit}){
  const host=useRef(),viewer=useRef()
  const [failed,fail]=useState(false)
  useLayoutEffect(()=>{
    try{viewer.current=createViewer(host.current,init,plan)}catch{fail(true)}
    return()=>viewer.current?.dispose()
  },[])
  useLayoutEffect(()=>{
    if(sample?.blocks)viewer.current?.set({...sample,leg:0,apart:100,obstacle,wristKit},plan)
  },[sample,obstacle,wristKit])
  return <div className="miniScene">
    <div className="canvas" ref={host}/>
    {failed?<span>当前设备无 WebGL 2，查看数值反馈</span>:<button aria-label="恢复仿真视角" onClick={()=>viewer.current?.pose(0,0)}><RotateCcw size={15}/></button>}
  </div>
}

export function WirePanel({plan=plans[1],shared,obstacle,io,board,select,device,busy,errors,update,openCode,renderFields,blocked,kit,updateKit,config}){
  const profile=config?.io.hardware,bridge=profile?.mcu||board
  const [view,changeTab]=useState(()=>profile?currentSheet():'graph')
  const parts=view==='parts'
  useEffect(()=>{
    if(!profile)return
    const sync=()=>{if(location.hash.startsWith(routeFor(plan,'wiring')))changeTab(currentSheet())}
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[plan,profile])
  function go(id){
    if(!profile)return
    pause(true);show(false);changeTab(id)
    history.replaceState(null,'',routeFor(plan,'wiring')+(id==='terminals'?'':'/'+id))
  }
  const examine=()=>go('parts')
  const duration=plan.duration??baseDuration,phases=plan.stages??basePhases
  const [undo,stack]=useState([]),[edit,show]=useState(false),[side,choose]=useState(0)
  const [limit,trigger]=useState(''),[lost,drop]=useState('')
  const missing=useMemo(()=>missingLinks(io),[io]),total=io.reduce((a,r)=>a+endpoints(r).length,0)
  const buses=useMemo(()=>[...new Set(io.flatMap(r=>[r.bus,r.lift==='can'&&r.liftBus]).filter(Boolean))],[io])
  const wires=profile?io.flatMap(harness):null
  const incomplete=!!(errors.length||missing.length)
  const faultRow=limit&&io[+limit[0]],faultKey=limit.slice(2)
  const reason=errors[0]||(missing.length?'待连接'+sides[missing[0][0]]+roles[missing[0][1]][0]:'')||
    (limit?sides[+limit[0]]+roles[faultKey][0]+'触发 · '+nativePin(bridge,faultRow[faultKey])+' '+limitLevel(faultRow,true)+'，轨迹已暂停':lost?lost+' 已掉线，轨迹已暂停':'')
  const route=useMemo(()=>incomplete?null:wireController(io),[io,incomplete])
  const local=usePhysics(plan,init,!!reason||blocked||busy,true,false,route,!!shared)
  const physics=shared||local
  const {sample,paused,pause,seek,failed}=physics
  const ready=!!sample?.blocks,run=ready&&!paused&&!reason
  const time=sample?.time??0,placed=sample?.blocks?.filter(b=>b.placed).length||0
  const phase=phases.filter(p=>p[0]<=time).at(-1)
  const present=useRef()
  present.current={io,update,pause,seek,busy}
  const change=useMemo(()=>next=>{
    const now=present.current
    if(now.busy)return
    now.pause(true);now.seek(0);trigger('');drop('')
    stack(prev=>[...prev.slice(-39),now.io])
    now.update(next)
  },[])
  const settings=useMemo(()=>i=>{choose(i);if(parts)go("graph");show(true);present.current.pause(true)},[parts,plan])
  const invalid=!!reason||!!sample?.fault
  function replay(){
    if(invalid||!ready)return
    if(sample.done){seek(0);pause(false)}else pause(!paused)
  }
  function reset(){pause(true);seek(0);trigger('');drop('')}
  function selectController(controller){
    reset();stack([]);updateKit({...kit,controller})
  }
  function undoWire(){
    if(!undo.length||busy)return
    reset();update(undo.at(-1));stack(undo.slice(0,-1))
  }
  useEffect(()=>{
    const key=e=>{
      if(!e.target.closest('dialog')&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&e.target.tagName!=='INPUT'){
        e.preventDefault();undoWire()
      }
    }
    window.addEventListener('keydown',key)
    return()=>window.removeEventListener('keydown',key)
  },[undo,busy])
  function clear(){
    if(!profile)return change(defaults())
    // Clear each conductor while retaining the selected components.
    change(io.map((r,i)=>{
      const row={...r,open:[]}
      for(const line of harness(r,i)){
        if(line.signal)row[line.signal]=''
        else row.open.push(line.id)
      }
      return row
    }))
  }
  return <PauseForSelection.Provider value={()=>pause(true)}><main className="wireBench">
    <section className={'wireMain'+(profile?' profiled':'')+(view!=='graph'?' sizing':'')}>
      {profile&&<SheetBar view={view} go={go} openCode={openCode} invalid={incomplete}/>}
      {parts?<Sizing {...{profile,plan,io,kit,side,errors,updateKit}}/>:view!=='graph'?<Electrical key={view} {...{view,profile,kit,updateKit,errors}}/>:<>
      <div className="wireTitle">
        <h1><CircuitBoard size={23}/>{profile?'双臂接线图':'信号配线'}</h1>
        <span className={'wireCount'+(incomplete?' pending':'')}>{wires?wires.filter(l=>l.connected).length+' / '+wires.length+' 线芯':(total-missing.length)+' / '+total+' 逻辑连接'}</span>
        <div className="wireTools">
          <button disabled={!undo.length||busy} title="撤销接线" aria-label="撤销接线" onClick={undoWire}><Undo2/></button>
          <button disabled={busy||(wires?!wires.some(l=>l.connected):total===missing.length)} title="清空接线" aria-label="清空接线" onClick={clear}><Trash2/></button>
          <button className="outline" disabled={busy} onClick={()=>change(defaults(true,plan))}>载入双臂示例</button>
          <button className="button" disabled={busy} onClick={openCode}><CodeXml/>查看程序</button>
        </div>
      </div>
      {profile?<FieldCircuit key={bridge} {...{profile,plan,io,change,settings,limit,updateKit,selectController}} selectBoard={select} running={!!run} locked={busy}/>:<Circuit board={bridge} {...{profile,io,change,settings,limit}} running={!!run} locked={busy} buses={device?.buses}/>}
      <div className="wireLegend"><span>CAN H/L</span><span>编码器 A/B</span><span>限位</span><span>STEP / DIR</span> {profile&&<><span className="vcc">电源</span><span className="gnd">回流</span></>}<small>{profile?'信号与直流支路 · 动力、制动及屏蔽见端子表':'自动生成 io_config.h'}</small></div></>}
    </section>
    <aside className="studioSide wireSide">
      <div className="qLine"><h2>{profile?'主控平台':'Arduino 主板'}</h2><span className="qBadge">{plan.key?plan.name:'方案 B'}</span></div>
      {profile?<HostPicker {...{board,select,profile}} controller={selectController}/>:<HardwarePicker compact label="主控板" kind="arduino" value={board} select={select} disabled={!!device||busy||!!embedded}/>}
      {!profile&&<a className="qLink" href="#wiring/research">多主控与品牌选型 ↗</a>}
      <div className="seg axisSelect"><button aria-pressed={!parts&&!edit} onClick={()=>{if(parts)go("graph");show(false)}}>MuJoCo 联动</button>
        <button aria-pressed={edit} onClick={()=>settings(side)}>元件设置</button>{profile&&<button aria-pressed={parts} onClick={examine}>品牌选型</button>}</div>
      {parts?<KitSettings {...{profile,plan,io,kit,updateKit,side,choose,change}}/>:edit?<fieldset disabled={busy}>{renderFields(change,side,choose)}
        <button className="button returnSim" onClick={()=>show(false)}>返回联动仿真 <ArrowRight/></button></fieldset>:
        <div className="wireTest">
          <div className="qLine"><h2><Box size={17}/>{plan.title||'错层取放'}</h2>
            <span className="status"><i className={invalid||failed?'bad':ready?'live':''}/>{failed?'仿真失败':!ready?'正在载入':invalid?'已阻止':run?'运行中':sample.done?'已结束':time?'已暂停':'仿真就绪'}</span>
          </div>
          {obstacle&&<p><a className="qLink" href={routeFor(plan)}>障碍柱测试中 · 返回仿真移除</a></p>}
          <MiniViewer wristKit={kit?.wrist} obstacle={obstacle} plan={plan} sample={sample}/>
          <div className="wireProgress"><b>{sample?.done?'已放置 '+placed+' / '+(plan.parts?.length??2):phase[1]}</b><span>{time.toFixed(1)} / {duration} s</span></div>
          <progress aria-label="接线仿真进度" max={duration} value={time}/>
          <div className="wireActions">
            <button className="button" onClick={replay} disabled={!ready||invalid||busy}>{run?<Pause/>:<Play fill="currentColor"/>}{run?'暂停仿真':sample?.done?'重新运行':time?'继续仿真':'运行仿真'}</button>
            <button className="outline" disabled={!ready||busy} onClick={reset}><RotateCcw/>复位</button>
            <select aria-label="联动仿真速度" value={physics.speed} onChange={e=>physics.rate(+e.target.value)}>{[.5,1,2].map(v=><option key={v} value={v}>{v}×</option>)}</select>
          </div>
          {invalid&&<div className="wireError" role="alert"><AlertTriangle size={17}/>{reason||sample.fault.join(' 与 ')+' 接触，仿真暂停'}</div>}
          <div className="wireReadings">{sides.map((s,i)=><div key={s}>
            <b>{s}肩</b><strong>{!incomplete&&ready?sample.z[i].toFixed(1):'—'} <small>mm</small></strong>
            <span>{!incomplete&&ready?Math.round((sample.z[i]-(plan.low??P.low))*10)+' 计数 · '+nativePin(bridge,io[i].a)+'/'+nativePin(bridge,io[i].b):'— 计数'}</span>
          </div>)}</div>
          <div className="qLine wireFaultTitle"><h2>模拟故障</h2><span>再次点击解除</span></div>
          <div className="faultKeys">
            {sides.flatMap((s,i)=>['upper','lower'].map(k=>{
              const value=i+'-'+k
              return <button key={value} disabled={incomplete} aria-pressed={limit===value} onClick={()=>{pause(true);trigger(limit===value?'':value)}}>{s}{k==='upper'?'上':'下'}限位</button>
            }))}
          </div>
          <div className="faultKeys channels">{buses.map(b=><button key={b} disabled={incomplete} aria-pressed={lost===b} onClick={()=>{pause(true);drop(lost===b?'':b)}}>{b} {lost===b?'恢复':'断线'}</button>)}</div>
          {sample?.task?.checks&&<p>换板与换卷　{sample.task.checks.filter(Boolean).length} / 5 项达标</p>}
          {profile&&<p>{profile.host.strategy} {profile.canChannels.length} 路 CAN，按需配置扩展接口。</p>}<p>虚拟编码器按 10 计数/mm 换算。联动仅在浏览器运行，不向主板发指令。</p>
        </div>}
    </aside>
  </main></PauseForSelection.Provider>
}
