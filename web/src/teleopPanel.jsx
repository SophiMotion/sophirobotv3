import React,{useState,useRef,useEffect} from 'react'
import {Gamepad2,Hand,Move,ArrowUpRight,Play,RotateCcw,Pause,StepForward} from 'lucide-react'
import {routeFor} from './stations.js'
import {limits} from './model.js'
import {steps,stepLabels,gripRange} from './teleop.js'

const coordinate=(s,i,object)=>object?s.blocks[i].pose.slice(0,3).map(v=>v*1000):[s.forward[i],s.tips[i][0],-s.tips[i][1]]
const arms=['左臂','右臂']
export function TeleopHandles({physics,viewer,side,select,pull}){
  const refs=useRef([]),drag=useRef(null),sample=physics.sample
  const active=!!sample?.manual&&!sample.done&&!sample.fault
  useEffect(()=>{
    const view=viewer.current
    if(!view||!active)return
    const update=()=>refs.current.forEach((node,i)=>{
      if(!node)return
      const a=view.screen(coordinate(sample,i,pull))
      node.hidden=!a.visible
      node.style.left=a.x+'px';node.style.top=a.y+'px'
    })
    return view.follow(update)
  },[sample,pull,active,viewer])
  useEffect(()=>{
    const end=()=>{drag.current=null;physics.act({type:'release'})}
    window.addEventListener('blur',end)
    return ()=>{window.removeEventListener('blur',end);end()}
  },[physics.act,pull])
  if(!active)return null
  function start(e,i){
    if(e.button!==0||!viewer.current||drag.current)return
    e.preventDefault()
    select(i)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current={id:e.pointerId,side:i,x:e.clientX,y:e.clientY,point:coordinate(sample,i,pull)}
  }
  function move(e){
    const d=drag.current
    if(!d||d.id!==e.pointerId||!viewer.current)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    const delta=e.shiftKey?[0,0,-dy*1.5]:viewer.current.delta(d.point,dx,dy)
    const value=delta.map((v,j)=>v+(pull?d.point[j]:0))
    physics.act({type:pull?'pull':'move',side:d.side,value})
    if(!pull){d.x=e.clientX;d.y=e.clientY}
  }
  function stop(e){
    if(drag.current?.id!==e.pointerId)return
    drag.current=null;physics.act({type:'release'})
  }
  return <div className="teleHandles">{arms.map((label,i)=>
    <button key={i} ref={n=>refs.current[i]=n} aria-pressed={i===side} aria-label={'拖动'+label+(pull?'物品':'末端')}
      onPointerDown={e=>start(e,i)} onPointerMove={move} onLostPointerCapture={stop}
      onPointerUp={stop} onPointerCancel={stop} onClick={()=>select(i)}>
      {pull?<Hand/>:<Move/>}<span>{i?'R':'L'}</span>
    </button>)}</div>
}

const directions=[
  ['前','ArrowUp',[1,0,0]],['后','ArrowDown',[-1,0,0]],['左','ArrowRight',[0,1,0]],['右','ArrowLeft',[0,-1,0]],['升','e',[0,0,1]],['降','q',[0,0,-1]]
]
const keys=['↑','↓','→','←','E','Q']
export function TeleopPanel({physics,plan,side,select,pull,changePull,blocked,incomplete}){
  const {sample,act,failed,pause,paused,seek}=physics
  const data=sample?.manual,off=side*9,targets=data?.targets,locked=!data||sample.fault||sample.done
  const [distance,stride]=useState(10)
  const jog=d=>act({type:'move',side,value:d.map(v=>v*distance)})
  const action=type=>act({type,side})
  const number=data?.stepsDone[side]??0
  const next=number<steps.length
  const commands=useRef()
  commands.current=e=>{
    if(blocked||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,select,textarea,dialog,[contenteditable]'))return
    const key=e.key.length===1?e.key.toLowerCase():e.key
    const dir=directions.find(row=>row[1]===key)
    if(key==='w'){if(!e.repeat)select(1-side)}
    else if(!locked&&key===' '){if(!e.repeat)action('grip')}
    else if(!locked&&dir)jog(dir[2])
    else return
    e.preventDefault()
  }
  useEffect(()=>{
    const listener=e=>commands.current(e)
    window.addEventListener('keydown',listener)
    return()=>window.removeEventListener('keydown',listener)
  },[])
  const xyz=data?coordinate(sample,side,false):[]
  const grip=data?targets[off+7]*2000:0
  const slider=(name,min,max,value,real,unit,fn)=><label className="teleSlider" key={name}>
    <span>{name}</span><input type="range" aria-label={name+'目标'} min={min} max={max} value={value} step={.1} disabled={!!locked}
       onChange={e=>fn(+e.target.value)} style={{'--v':(value-min)/(max-min)*100+'%'}}/>
    <b title={'目标 '+value.toFixed(1)+unit}>{real.toFixed(1)} {unit}</b>
  </label>
  return <div className="telePanel">
    <div className="teleLine"><h1><Gamepad2/> 键鼠遥操</h1><span className="status"><i className={failed||sample?.fault?'bad':!paused?'live':''}/>MuJoCo {failed?'载入失败':!data?'载入中':sample.fault?'碰撞停止':sample.done?'记录结束':paused?'已暂停':'运行中'}</span></div>
    <p>拖动 L / R 手柄移动末端，按住 Shift 上下拖动可调高度。<kbd>W</kbd> 切换手臂，<kbd>空格</kbd> 开合夹爪。</p>
    {incomplete&&<a className="stationWarning" href={routeFor(plan,'wiring')}>I/O 待完善，当前使用仿真控制器 ↗</a>}
    <div className="teleLine">
      <div className="seg">{arms.map((name,i)=><button key={name} aria-pressed={i===side} onClick={()=>select(i)}>{name}</button>)}</div>
      {!plan.printing&&<button className="dragToggle" aria-pressed={pull} onClick={()=>changePull(!pull)}><Hand/>{pull?'返回末端控制':'外力拖拽物品'}</button>}
    </div>
    {pull&&<p>拖动物品上的手形标记施加外力，松手后撤力。与非目标物体碰撞时仿真会暂停。</p>}
    {data&&<>
      <div className="teleReadout"><b>{plan.items[side]}</b><span>{plan.printing?sample.blocks[side+(data.printTime>=plan.stages[side?9:4][0]?2:0)].status:sample.blocks[side].status}</span><span>{sample.time.toFixed(1)} s</span></div>
      <div className="teleLine teleXYZ">{xyz.map((n,i)=><span key={i}>{'XYZ'[i]} <b>{n.toFixed(1)}</b></span>)} mm</div>
      <div className="teleLine"><h3>末端点动 · 机器人坐标</h3><select aria-label="点动步长" value={distance} onChange={e=>stride(+e.target.value)}>{[2,5,10,20].map(v=><option value={v} key={v}>{v} mm / 步</option>)}</select></div>
      <div className="teleJog">{directions.map(([name,key,d],i)=><button key={key} title={'机器人'+name} disabled={!!locked} onClick={()=>jog(d)}>{name}<kbd>{keys[i]}</kbd></button>)}</div>
      {slider('肩高',plan.low,plan.high,plan.low+targets[off]*1000,sample.z[side],'mm',v=>act({type:'joint',joint:0,side,value:(v-plan.low)/1000}))}
      {slider('开度',0,100*plan.scale,grip,sample.grip[side],'mm',v=>act({type:'grip',side,value:v}))}
      <div className="teleLine">
        <button className="outline" disabled={!!locked} onClick={()=>action('grip')}>{grip*2>gripRange(plan,side,data.printTime).reduce((a,b)=>a+b)*plan.scale?'闭合夹爪':'张开夹爪'}</button>
        {!plan.printing&&<button className="button" disabled={!!locked||!next||data.moving[side]} onClick={()=>action('next')}><StepForward/>{next?(data.moving[side]?'执行中':stepLabels[number])+' · '+(number+1)+'/8':'引导完成'}</button>}
      </div>
      <p>{plan.printing?'上方可分步换板与换卷。点动会中断引导，继续前请检查夹具位置。':'按引导逐步取放，也可直接点动。左右臂分别操作，滑条显示目标位置，数值为仿真反馈。'}</p>
      <details><summary>六轴关节微调</summary>{sample.q[side].map((rad,j)=>{
        const deg=180/Math.PI
        return slider('J'+(j+1),limits[j][0]*deg,limits[j][1]*deg,targets[off+1+j]*deg,rad*deg,'°',v=>act({type:'joint',side,joint:j+1,value:v/deg}))
      })}</details>
      {sample.clearance&&<p className="gapLine">仿真间距下界　人体 {sample.clearance[0]} mm · 轮椅 {sample.clearance[1]} mm</p>}
    </>}
    <div className="teleActions">
      <button className="outline" disabled={!!locked} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}{paused?'运行':'暂停'}</button>
      <button className="outline" disabled={!data} onClick={()=>seek(0)}><RotateCcw/>复位</button>
      <a href={routeFor(plan,'deploy')}>本地部署<ArrowUpRight/></a>
    </div>
    <p>首次操作自动开始。最多记录 180 秒，切换场景或复位前，请先保存示教。</p>
  </div>
}
