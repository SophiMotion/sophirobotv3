import React from 'react'
import {gateway} from './hardware.js'

// Board silhouette and interface topology only. The selectable MCU pins below
// remain the actual GPIO endpoints, independent of the Linux carrier board.
export function HostDrawing({profile:h}){
 const pi=h.host.id==='pi5'
 if(!gateway(h.host.id))return null
 return <g textAnchor="middle">
  <g transform="translate(382 42)">
    <rect width="96" height="70" rx="5" fill={pi?'#18794d':'#284137'} stroke="#102b27" strokeWidth="2"/>
    {[[6,6],[6,64],[90,6],[90,64]].map(([x,y])=><circle key={x+'-'+y} cx={x} cy={y} r="3" fill="#efcb82"/>)}
    <rect x="12" y="3" width="64" height="9" rx="2" fill="#151e27"/>
    {[0,1].map(j=>Array.from({length:20},(_,i)=><circle cx={15+i*3} cy={5.6+j*3.8} r="1" fill="#edd28f" key={j+'-'+i}/>))}
    {[18,34,50].map(y=><rect x="78" y={y} key={y} width="20" height="13" rx="1" fill="#d8e4ed" stroke="#82939e"/>)}
    {[9,25,41].map(x=><rect x={x} y="61" key={x} width="12" height="9" fill="#c3d5dc"/>)}
    {pi?<><rect x="21" y="20" width="31" height="30" rx="2" fill="#cbd4d4" stroke="#162923"/>
      <rect x="57" y="19" width="14" height="27" fill="#132430"/><text x="36" y="38" fontSize="10" fontWeight="700" fill="#1c3334">Pi 5</text></>:
      <><rect x="11" y="16" width="59" height="41" rx="2" fill="#121b26" stroke="#93c33b"/>
      {Array.from({length:12},(_,j)=><path key={j} d={'M'+(14+4.8*j)+' 18v37'} stroke="#46525d" strokeWidth="2.3"/>)}
      <circle cx="40" cy="36" r="17" fill="#16202a"/>
      {Array.from({length:8},(_,j)=><path key={j} d="M40 36q-9 -5 -4 -14q5 -1 6 1Z" fill="#506170" transform={'rotate('+j*45+' 40 36)'}/>)}
      <circle cx="40" cy="36" r="5" fill="#94c926"/></>}
   </g>
   <text x="554" y="58" fontSize="15" fontWeight="670" fill="#183f72">{h.host.name}</text>
   <text x="554" y="82" fontSize="13" fill="#245894">USB-CAN · {h.canChannels.length} 通道</text>
   <text x="554" y="104" fontSize="12" fill="#48627c">主控示意 · 核对载板</text>
   <text x="500" y="137" fontSize="12.5" fill="#385376">USB ↓ 独立采集板</text>
 </g>
}
