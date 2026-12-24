import {espDoc,espPads} from './fieldIO.js'
// Arduino Q Boards 1.1.0 digital-pin-gpios (D14..19 = A0..5).
const gpio={
  unoq:'PB7 PB6 PB3 PB0 PA12 PA11 PB1 PB2 PB4 PB8 PB9 PB15 PB14 PB13 PA4 PA5 PA6 PA7 PC1 PC0 PB11 PB10',
  ventunoq:'PB11 PB10 PB0 PB1 PB6 PB5 PB2 PB3 PB4 PB7 PB12 PB15 PB14 PB13 PA4 PA5 PE12 PE13 PE14 PE15 PH11 PH12'
}
function padName(n,board){
  if(n>=20)return (board==='unoq'?['SDA','SCL']:['SCL','SDA'])[n-20]
  return n>=14?'A'+(n-14):'D'+n
}
export const padMap=Object.fromEntries(Object.entries(gpio).map(([board,pads])=>
  [board,Object.fromEntries(pads.split(' ').map((pad,n)=>[padName(n,board),pad]))]))
padMap.esp32=Object.fromEntries(Object.entries(espPads).map(([key,num])=>[key,'GPIO'+num]))
export const padGroups=[['BOOT','IOREF','RESET','3V3','5V','GND','GND','VIN','A0','A1','A2','A3','A4','A5'],
  ['SCL','SDA','AREF','GND','D13','D12','D11','D10','D9','D8','D7','D6','D5','D4','D3','D2','D1','D0']]
export const diagramLink=b=>b==='esp32'?espDoc:'https://docs.arduino.cc/resources/pinouts/'+(b==='unoq'?'ABX00162':'ABX00181')+'-full-pinout.pdf'
export const rails=[['D12','D13','D2','D3','D8','D9','A2'],['A0','A1','D6','D7','D10','D11','A3']]
export const pins=rails.flat().sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).sort((a,b)=>b[0].localeCompare(a[0]))
export const roles={
  bus:['机械臂 CAN','arm','rs'],liftBus:['升降 CAN','lift','can'],step:['升降 STEP','lift','step'],dir:['升降 DIR','lift','step'],
  a:['编码器 A','encoder','ab'],b:['编码器 B','encoder','ab'],upper:['上限位','limit','nc'],lower:['下限位','limit','nc']
}
export const isBus=k=>k==='bus'||k==='liftBus'
export const isLink=(r,k)=>r[roles[k][1]]!=='off'&&(roles[k][1]!=='lift'||r.lift===roles[k][2])
export const terminal=(r,k)=>isLink(r,k)?r[k]:''
export function endpoints(r){
  return ['bus',...(r.lift==='step'?['step','dir']:['liftBus']),'a','b','upper','lower']
}
export function rewire(rows,i,k,to){
  const [,group,mode]=roles[k]
  const patch={[k]:to}
  if(to&&!isLink(rows[i],k)){
    patch[group]=mode
    const pair={a:'b',b:'a',upper:'lower',lower:'upper',step:'dir',dir:'step'}[k]
    if(pair)patch[pair]=''
  }
  return rows.map((r,j)=>j===i?{...r,...patch}:r)
}

export const missingLinks=rows=>rows.flatMap((r,i)=>endpoints(r).filter(k=>!terminal(r,k)).map(k=>[i,k]))
export const limitLevel=(row,tripped)=>(row.limit==='nc')===tripped?'HIGH':'LOW'

// Virtual endpoints use the same node IDs, units and lift quantization as io_config.h.
export function wireController(rows){
  const arms=rows.map(r=>r.ids.split(/[,，]/).map(n=>r.bus+'/'+Number(n)))
  const lifts=rows.map(r=>r.lift==='step'?r.step+'+'+r.dir:r.liftBus+'/'+Number(r.node))
  const frame=new Map()
  return commands=>{
    const q=[]
    rows.forEach((r,i)=>{
      const offset=i*9,um=Math.round(commands[offset]*1e6)
      frame.set(lifts[i],r.lift==='step'?Math.round(um/5):um)
      for(let j=0;j<7;j++)frame.set(arms[i][j],Math.round(commands[offset+j+1]*1e6))
    })
    rows.forEach((r,i)=>{
      q.push(frame.get(lifts[i])*(r.lift==='step'?5:1)/1e6)
      for(const addr of arms[i])q.push(frame.get(addr)/1e6)
      q.push(q[q.length-1])
    })
    return q
  }
}
