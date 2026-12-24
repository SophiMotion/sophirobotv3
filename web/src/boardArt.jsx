import React from 'react'
import {padGroups,padMap,pins} from './terminals'

// Top view, USB-C up on UNO Q, Ethernet down on VENTUNO Q.
// Header locations follow the two official full pinouts. Components are illustrative.
export const each=(count,fn)=>Array.from({length:count},(_,i)=>fn(i))
const shape={
  unoq:{x:383,y:188,s:.87,w:270,h:346,L:[12,143,12.8,4],R:[258,95,12.7,7]},
  ventunoq:{x:358,y:246,s:.427,w:665,h:416,L:[10,115,10.7,4],R:[211,76,10.7,5]}
}
export function padXY(board,name){
  const b=shape[board],group=padGroups[1].includes(name)?1:0
  const n=padGroups[group].indexOf(name)
  if(n<0)return
  const [x,y,d,gap]=group?b.R:b.L
  return [b.x+x*b.s,b.y+(y+n*d+(n>=(group?10:8)?gap:0))*b.s]
}
function IC({x,y,w,h,label,silver}){
  return <g transform={'translate('+x+' '+y+')'}>
    {each(Math.floor(w/5),i=><path key={i} stroke="#b5b6a1" strokeWidth="1.5" d={'M'+(2+i*5)+' -3v'+(h+6)}/>)}
    <rect x="1" y="2" width={w} height={h} rx="1" fill="#063639"/>
    <rect width={w} height={h} rx="1.5" fill={silver?'url(#wmMetal)':'#162933'} stroke={silver?'#586469':'#0e1d26'}/>
    <circle cx="4" cy="4" r="1.4" fill="#749090"/>
    <text x={w/2} y={h/2+3} fill={silver?'#24374b':'#abc3c6'} fontSize={w>85?12:8} fontWeight="600" textAnchor="middle">{label}</text>
  </g>
}
function Socket({x,y,w,h}){
  return <g transform={'translate('+x+' '+y+')'}>
    <rect x="1" y="3" width={w} height={h} rx="3" fill="#063034"/>
    <rect width={w} height={h} rx="2" fill="url(#wmMetal)" stroke="#697780"/>
    <path d={'M4 '+(h-4)+'h'+(w-8)} stroke="#495560" strokeWidth="3"/>
    <path d={'M'+w*.28+' 6v'+(h-15)+'M'+w*.72+' 6v'+(h-15)} stroke="#6a7880" strokeWidth="2" opacity=".72"/>
  </g>
}
function Matrix({x,y}){
  return <g transform={'translate('+x+' '+y+')'}>{each(13,r=><g key={r}>{each(8,c=>
    <rect key={c} x={c*9} y={r*9} width="5" height="5" rx="1" fill={(r+c)%5===0?'#fff2a4':'#e9b54d'} stroke="#a17a32" strokeWidth=".45"/>)}</g>)}</g>
}
function Holes({x,y,rows,cols}){
  return <g transform={'translate('+x+' '+y+')'}>
    <rect x="-5" y="-5" width={cols*10} height={rows*10} rx="3" fill="#132731"/>
    {each(rows,i=><g key={i}>{each(cols,j=><circle key={j} cx={j*10} cy={10*i} r="2.2" fill="#b8a473"/>)}</g>)}
  </g>
}
function Face({board}){
  const u=board==='unoq',b=shape[board],{w,h}=b
  return <g>
    <path d={'M0 6Q0 0 6 0H'+(w-6)+'Q'+w+' 0 '+w+' 6V'+(h-22)+'L'+(w-22)+' '+h+'H22L0 '+(h-22)+'Z'} fill="url(#wmTeal)" stroke="#056563" strokeWidth="2"/>
    {each(u?28:54,i=>{
      const x=(i*41)%(w-80)+17,y=(i*71)%(h-95)+12
      return <path key={i} d={'M'+x+' '+y+' h24 l20 20 v28 l16 16'} stroke="#70d5bd" strokeWidth=".9" fill="none" opacity=".33"/>
    })}
    {each(u?85:198,i=>{
      const x=20+(i*97)%(w-47),y=15+(i*41)%(h-47)
      return <g key={i} transform={'translate('+x+' '+y+') rotate('+(i%2*90)+')'}>
        <rect width={i%3?8:5} height="3.8" fill="#c6c3ae" rx=".5"/>
        <rect x="1.5" width={i%3?5:2} height="3.8" fill={i%4?'#274247':'#b49666'}/>
      </g>
    })}
    {(u?[[13,69],[258,69],[34,328],[177,328]]:[[23,28],[650,18],[22,381],[650,374],[295,25],[605,24],[298,330],[609,330],[147,236]]).map(([x,y],i)=><g key={i}>
      <circle cx={x} cy={y} r="8" fill="#aebdba"/><circle cx={x} cy={y} r="5.4" fill="#e9eff4"/>
    </g>)}
    {u?<g>
      <path d="M10 21V9H43V17H72V8H96V19" stroke="#4bada3" strokeWidth="4" fill="none"/>
      <IC x={28} y={32} w={82} h={54} label="Wi-Fi" silver/>
      <Socket x={171} y={-4} w={44} h={39}/>
      <text x="193" y="49" fontSize="8" textAnchor="middle" fill="white">USB-C</text>
      <Holes x={220} y={65} cols={2} rows={6}/>
      <Matrix x={27} y={161}/>
      <IC x={121} y={137} w={61} h={61} label="QRB2210"/>
      <IC x={192} y={135} w={46} h={68} label="RAM"/>
      <IC x={162} y={237} w={40} h={40} label="PMIC"/>
      <IC x={53} y={103} w={30} h={30}/>
      <Holes x={128} y={312} rows={2} cols={3}/>
      <Socket x={50} y={315} w={41} h={28}/>
      <text x="112" y="224" fontSize="20" fontWeight="720" letterSpacing=".5" fill="white">UNO Q</text>
    </g>:<g>
      <Holes x={64} y={75} rows={2} cols={5}/><Holes x={240} y={37} rows={20} cols={2}/>
      <Matrix x={26} y={105}/><IC x={112} y={114} w={51} h={39}/><IC x={104} y={238} w={37} h={37}/>
      <Holes x={109} y={274} rows={2} cols={3}/>
      <Socket x={35} y={314} w={76} h={107}/><Socket x={140} y={340} w={54} h={79}/>
      <Socket x={226} y={331} w={36} h={87}/><Socket x={293} y={377} w={41} h={43}/>
      <IC x={401} y={155} w={100} h={104} label="QCS8275" silver/>
      <IC x={335} y={164} w={56} h={50} label="RAM"/><IC x={335} y={224} w={56} h={50} label="RAM"/>
      <IC x={285} y={64} w={54} h={50}/><IC x={531} y={82} w={54} h={50}/>
      <IC x={410} y={275} w={61} h={40}/>
      <text x="330" y="357" fontSize="28" fontWeight="720" letterSpacing="1.2" fill="white">VENTUNO Q</text>
      {each(3,i=><rect key={i} x="637" y={52+i*112} width="29" height="60" rx="2" fill="#d4d7cd"/>)}
      <rect x="348" y="376" width="102" height="40" fill="#132731"/>
      {each(5,i=><circle key={i} cx={358+i*20} cy="395" r="6" fill={i<2?'#fbcc69':'#8fa3b6'}/>)}
      <rect x="465" y="375" width="43" height="48" fill="#15242b"/>
    </g>}
    <rect x={u?235:185} y="10" width="23" height="30" rx="2" fill="#bfcac6"/>
    <circle cx={u?246:196} cy="25" r="7" fill="#849794"/>
  </g>
}
const StaticFace=React.memo(Face)
export function BoardFace({board,highlight}){
  const b=shape[board]
  return <g>
    <defs>
      <linearGradient id="wmTeal" x2=".9" y2="1"><stop stopColor="#159996"/><stop offset="1" stopColor="#006469"/></linearGradient>
      <linearGradient id="wmMetal"><stop stopColor="#73818a"/><stop offset=".3" stopColor="#dce3e7"/><stop offset=".85" stopColor="#a9b5bb"/><stop offset="1" stopColor="#e6eded"/></linearGradient>
    </defs>
    <g transform={'translate('+b.x+' '+b.y+') scale('+b.s+')'}><StaticFace board={board}/></g>
    {padGroups.map((group,g)=>{
      const [x,y,d,gap]=g?b.R:b.L
      return <g key={g}>{group.map((name,i)=>{
        const px=b.x+b.s*x,py=b.y+b.s*(y+d*i+(i>=(g?10:8)?gap:0))
        return <g key={i} transform={'translate('+px+' '+py+')'} data-pad={pins.includes(name)?name:undefined}>
          <title>{name+' '+(padMap[board][name]||'')}</title>
          <rect x={-b.s*d*.5} y={-b.s*d*.51} width={b.s*d} height={b.s*d*1.02} fill="#111e29"/>
          <circle r={b.s*d*.3} fill="#d3ab6d"/><circle r={b.s*d*.17} fill="#16202b"/>
          {highlight===name&&<circle r="7" stroke="white" strokeWidth="2.5" fill="#ff8e15"/>}
        </g>
      })}</g>
    })}
  </g>
}

export function HardwareArt({type,active}){
  if(type==='bus')return <g strokeWidth="1.4" stroke="#566982">
    <path d="M8 54L32 48L52 54V63H8Z" fill="#a9b8cd"/>
    <path d="M16 51L18 38L35 38L39 51Z" fill="#eef3fa"/>
    <path d="M24 40L13 16L34 8L51 23" fill="none" stroke="#273d5a" strokeWidth="13" strokeLinejoin="round"/>
    <path d="M24 40L13 16L34 8L51 23" fill="none" stroke="#e6edf5" strokeWidth="10" strokeLinejoin="round"/>
    {[[24,40],[13,16],[34,8],[51,23]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r={i?7:9} fill="#3e5067"/><circle cx={x-1} cy={y-1} r="4" fill="#9eafc5"/></g>)}
    <path d="M47 29V40H51M57 28V40H54" stroke="#24384f" strokeWidth="3" fill="none"/>
  </g>
  if(type==='lift')return <g>
    <path d="M9 9L44 4L57 11L56 59L20 64L9 54Z" fill="#1a314d"/>
    <path d="M9 9L44 4L57 11L20 16Z" fill="#647b96"/>
    <path d="M20 16L57 11V59L20 64Z" fill="#374f67"/>
    {each(4,i=><path key={i} d={'M'+(10+i*2.3)+' '+(12+i)+'v41'} stroke="#8da4bf" strokeWidth="1.2"/>)}
    <path d="M24 21L51 17V38L24 42Z" fill="#eaf0f6"/>
    <text x="27" y="33" fontSize="8" fill="#243653" fontWeight="750">DRV</text>
    {each(6,i=><rect key={i} x={24+4.8*i} y={50-i*.7} width="4.4" height="9" fill={i===0?'#f6ce68':'#4bce95'}/>)}
  </g>
  if(type==='ab')return <g stroke="#455d75" strokeWidth="1">
    <path d="M8 33V48A25 14 0 0 0 58 48V33" fill="#506881"/>
    <ellipse cx="33" cy="34" rx="25" ry="16" fill="url(#wmMetal)"/>
    <ellipse cx="33" cy="33" rx="19" ry="11" fill="#a4b4c7"/>
    <path d="M26 10V32A7 4 0 0 0 40 32V10" fill="url(#wmMetal)"/>
    <ellipse cx="33" cy="10" rx="7" ry="4" fill="#d9e1eb"/>
    <circle cx="17" cy="32" r="2"/><circle cx="48" cy="32" r="2"/>
  </g>
  return <g transform="translate(1 4)">
    <path d="M17 45V58M34 45V58M51 45V58" stroke="#b6904c" strokeWidth="4"/>
    <rect x="9" y="24" width="50" height="24" rx="4" fill="#35485e"/>
    <rect x="38" y="19" width="10" height="8" rx="2" fill={active?'#fa482e':'#eb962b'}/>
    <path d={active?'M12 24H51':'M12 24L50 9'} stroke="#8394ab" strokeWidth="4"/>
    <circle cx="51" cy={active?24:9} r="6" fill="#3f5369" stroke="#a5b5c5" strokeWidth="3"/>
    <circle cx="19" cy="36" r="3.5" fill="#fff"/><circle cx="49" cy="36" r="3.5" fill="#fff"/>
  </g>
}
