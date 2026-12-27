// Routing slots are shared with the Q editor. Display and export the native
// ESP32-S3 GPIO numbers, never the Q slot names. USB uses GPIO19/20.
export const espPads={
 D2:4,D3:5,D6:6,D7:7,D8:8,D9:9,D10:10,D11:11,D12:12,D13:13,A0:14,A1:15,A2:17,A3:18
}
export const espDoc='https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32s3/schematic-checklist.html'
export const sensorDoc='https://www.ia.omron.com/data_pdf/cat/e2b_d116-e1_1_6_csm1012652.pdf?id=3203'
export const controllers={esp32:'SophiMotion ESP32-S3',unoq:'Arduino UNO Q',ventunoq:'Arduino VENTUNO Q'}
export const nativePin=(mcu,pin)=>mcu==='esp32'&&espPads[pin]?'GPIO'+espPads[pin]:pin
export const routes=['a','b','upper','lower','step','dir']
export const nativeRows=(rows,mcu)=>mcu!=='esp32'?rows:rows.map(r=>({...r,...Object.fromEntries(routes.map(k=>[k,nativePin(mcu,r[k])]))}))
export const slotFor=pin=>Object.keys(espPads).find(key=>'GPIO'+espPads[key]===pin)??pin
export const limitModel=r=>r.sensor==='npn'?'E2B-M12KS04-WP-C'+(r.limit==='no'?1:2)+' 2M':'D2F-01L-AQ'
export const limitJack=(i,key)=>'J'+(i*2+(key==='upper'?1:2))
export const deviceNames={bus:'机械臂',lift:'升降驱动',ab:'编码器',upper:'上限位',lower:'下限位'}
export const wireColors={power:'#da4551',ground:'#53657c',bus:'#1565d8',enc:'#7855c9',limit:'#c57411',step:'#06867c'}

// One row per visible conductor. Primary terminals store the signal assignment,
// extra conductors can be opened independently without changing that assignment.
export function harness(row,i){
 const list=[]
 function add(group,id,label,target,color,n,signal=null){
   const enabled=row[({bus:'arm',lift:'lift',ab:'encoder',upper:'limit',lower:'limit'})[group]]!=='off'
   const connected=enabled&&(signal?!!row[signal]:!row.open?.includes(id))
   list.push({group,id,label,target,color,n,signal,connected,enabled})
 }
 const can=(group,key,base)=>{
   const name=row[key]||'CAN ?'
   add(group,key,'CAN H',name+' · 7 H','bus',base+1,key)
   add(group,key+'L','CAN L',name+' · 2 L','bus',base+2)
   add(group,key+'Ref','CAN GND',name+' · 3 GND','ground',base+3)
 }
 can('bus','bus',10)
 if(row.arm==='dm'||row.arm==='rs'||row.arm==='off'){
   add('bus','armV','DC +',row.arm==='rs'?'臂电源 +48 V':'臂电源 +24 V','power','P+')
   add('bus','armG','DC −','臂电源 0 V','ground','P-')
 }
 if(row.lift==='step'){
   for(const [j,k] of ['step','dir'].entries()){
     add('lift',k,j?'DIR +':'STEP +','OUT'+(i*2+j+1)+' +','step',21+j*3,k)
     add('lift',k+'N',j?'DIR −':'STEP −','OUT'+(i*2+j+1)+' −','step',22+j*3)
   }
 }else can('lift','liftBus',20)
 const enc='J'+(5+i)+'.'
 add('ab','encV','VCC',enc+'1   +5 V','power',30)
 add('ab','encG','GND',enc+'2   0 V','ground',31)
 for(const [j,k] of ['a','b'].entries()){
   add('ab',k,k.toUpperCase()+' +',enc+(3+j*2),'enc',32+j*3,k)
   add('ab',k+'N',k.toUpperCase()+' −',enc+(4+j*2)+'   RX −','enc',33+j*3)
 }
 for(const [j,k] of ['upper','lower'].entries()){
   const jack=limitJack(i,k)+'.',n=40+j*3,npn=row.sensor==='npn'
   if(npn)add(k,k+'V','VCC',jack+'1   +24 V','power',n+'V')
   add(k,k+'G',npn?'GND':'COM',jack+'2   0 V','ground',n+1)
   add(k,k,npn?'SIGNAL':row.limit==='no'?'NO':'NC',jack+'3','limit',n,k)
 }
 return list
}
export function setWire(rows,i,line,connected){
 return rows.map((r,j)=>{
   if(j!==i)return r
   const open=new Set(r.open)
   if(connected)open.delete(line.id)
   else open.add(line.id)
   return {...r,open:[...open]}
 })
}
export function missingConductors(rows){
 return rows.flatMap((r,i)=>harness(r,i).filter(l=>l.enabled&&!l.connected&&!l.signal)
   .map(l=>(i?'右':'左')+deviceNames[l.group]+' '+l.label+' 未连接'))
}

