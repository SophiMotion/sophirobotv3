import {devices} from './partSpecs.js'
import {limitModel,espPads,missingConductors,nativeRows,slotFor,routes as gpioKeys} from './fieldIO.js'
import {hardwareProfile,mcuFor,initialKit} from './hardware.js'
// I/O routing is shared by the editor, generated code and integration tests.
import {missingLinks,pins,padMap,endpoints,isLink,roles,isBus,limitLevel} from './terminals.js'
export {pins}
export const sides=['左','右']
export function defaults(example=false,plan){
  const teach=plan?.key==='education'
  return sides.map((_,i)=>({
    arm:example?(plan?.key?'dm':'rs'):'off',bus:'can'+i,ids:'1,2,3,4,5,6,7',rate:1000000,
    lift:example?teach?'step':'can':'off',liftBus:'can'+(plan?.key?i+2:i),...(plan?.key?{servo:'ms1',sensor:'npn'}:{}),node:(plan?.node??11)+i,step:i?'A0':'D12',dir:i?'A1':'D13',
    encoder:example?'ab':'off',a:i?'D6':'D2',b:i?'D7':'D3',
    limit:example?teach?'no':'nc':'off',upper:i?'D10':'D8',lower:i?'D11':'D9'
  }))
}
// STM32 interrupt lines are shared between GPIO banks with the same pin index.

function slots(rows){
  return rows.map(r=>({...r,...Object.fromEntries(gpioKeys.map(k=>[k,slotFor(r[k])]))}))
}
export function checkIO(rows,board='unoq'){
  board=mcuFor(board)
  if(board==='esp32')rows=slots(rows)
  const errors=missingConductors(rows),taken=new Map(),rates=new Map()
  const claim=(key,who)=>{
    if(!key||key.startsWith(' #'))return
    if(taken.has(key))errors.push((board==='esp32'&&espPads[key]?'GPIO'+espPads[key]:key)+' 冲突 · '+taken.get(key)+' / '+who)
    else taken.set(key,who)
  }
  rows.forEach((r,i)=>{
    const side=sides[i]
    for(const k of endpoints(r)){
      if(!isLink(r,k))continue
      if(isBus(k)?!/^(sl)?can[0-9]+$/.test(r[k]):!pins.includes(r[k]))
        errors.push(side+roles[k][0]+' 未连接有效端口')
    }
    if(r.arm!=='off'){
      const ids=r.ids.split(/[,，]/).map(s=>s.trim())
      if(ids.length!==7||ids.some(n=>!/^\d+$/.test(n)||+n<1||+n>252))errors.push(side+'臂需填 7 个节点 ID（1–252）')
      else ids.forEach((id,j)=>claim(r.bus+' #'+Number(id),side+'臂 J'+(j+1)))
      if(r.bus&&rates.has(r.bus)&&rates.get(r.bus)!==r.rate)errors.push(r.bus+' 波特率不一致')
      rates.set(r.bus,r.rate)
    }
    if(r.lift==='can'){
      if(!Number.isInteger(+r.node)||+r.node<1||+r.node>127)errors.push(side+'升降 CANopen ID 范围为 1–127')
      else claim(r.liftBus+' #'+Number(r.node),side+'升降')
    }
    if(r.lift==='step'){claim(r.step,side+' STEP');claim(r.dir,side+' DIR')}
    if(r.encoder==='ab'){claim(r.a,side+'编码器 A');claim(r.b,side+'编码器 B')}
    if(r.limit!=='off'){claim(r.upper,side+'上限位');claim(r.lower,side+'下限位')}
  })
  if(board!=='esp32'&&rows.every(r=>r.encoder==='ab')&&rows[0].a!==rows[1].a){
    const [l,r]=rows.map(v=>padMap[board][v.a]?.slice(2))
    if(l&&l===r)errors.push('编码器 A 相共用 EXTI'+l+' 中断线，请改选引脚。')
  }
  return errors
}

// Compile the selection into the same header as the pin map. Host-only devices
// describe configuration for the bridge and never cause actuator output.
function hardwareDefinitions(h,rows){
  if(!h)return []
  const out=['// Selected hardware profile. No CAN transmission or motor enable.']
  const text=(key,value)=>out.push('constexpr char P03_'+key+'[] = '+JSON.stringify(value)+';')
  text('HOST',h.host.name+' / '+h.host.model)
  text('MCU',h.controller?.module||h.ioBoard)
  text('IMU',h.imu?'HWT905-RS485':'off')
  text('HEAD',h.camera?'Odin1':'off')
  text('WRIST_LEFT',h.sheet.cameras.wrists.some(c=>c.side==='left')?'D405':'off')
  text('WRIST_RIGHT',h.sheet.cameras.wrists.some(c=>c.side==='right')?'D405':'off')
  if(h.canChannels.length)text('CAN_ADAPTER',devices.pcan[0])
  out.push('constexpr unsigned P03_CAN_BUDGET_HZ = '+Number(h.parameters.hz)+';')
  rows.forEach((r,i)=>{
    const key=i?'R_':'L_'
    const joints=h.actuators[i].joints
    text(key+'ARM',r.arm==='rs'?'B601-RS':r.arm==='dm'?'DAMIAO':r.arm==='raw'?'CAN':'off')
    if(r.arm!=='off')out.push('constexpr unsigned long P03_'+key+'CAN_BPS = '+Number(r.rate)+'UL;')
    for(const [j,m] of joints.entries())text(key+'J'+(j+1),m.model)
    text(key+'DRIVE',r.lift==='off'?'off':r.servo==='ms1'?devices[r.lift][0]:r.lift==='can'?'CANopen':'STEP/DIR')
    if(r.lift!=='off'&&r.servo==='ms1')text(key+'LIFT_MOTOR',devices.ms1[0])
    text(key+'ENCODER',r.encoder==='ab'?devices.ab[0]:'off')
    text(key+'LIMIT',r.limit==='off'?'off':limitModel(r))
  })
  return out
}

export function generateIO(rows,board='unoq',plan,hardware){
  board=mcuFor(board)
  const errors=checkIO(rows,board)
  if(errors.length)return '#error "Incomplete or conflicting wiring"\n// '+errors.join('\n// ')
  const esp=board==='esp32'
  if(esp)rows=slots(rows).map(r=>({...r,...Object.fromEntries(gpioKeys.map(k=>[k,espPads[r[k]]]))}))
  const defs=[],setup=[],data=[],checks=[],routes=[]
  rows.forEach((r,i)=>{
    const id=i?'R':'L'
    for(const k of endpoints(r)){
      if(isLink(r,k)&&!isBus(k))defs.push('// '+id+' '+k+' : '+(esp?'GPIO'+r[k]:r[k]+' / '+padMap[board][r[k]]))
    }
    if(r.arm!=='off')routes.push('for (int j=0; j<7; ++j) jointTargets['+i+'][j] = {"'+r.bus+'", arm'+id+'[j], q['+(9*i+1)+'+j]};')
    if(r.lift==='can')routes.push('liftTargets['+i+'] = {"'+r.liftBus+'", lift'+id+', q['+(9*i)+']};')
    if(r.lift==='step')routes.push('liftTargets['+i+'] = {"'+r.step+'/'+r.dir+'", -1, (q['+(9*i)+']+2)/5};')
    if(r.arm!=='off'){
      defs.push('// '+id+' arm: '+r.arm+' / '+r.bus+' / '+r.rate+' bit/s',
        'constexpr uint8_t arm'+id+'[7] = {'+r.ids.split(/[,，]/).map(Number).join(', ')+'};')
    }
    if(r.lift==='can')defs.push('constexpr int lift'+id+' = '+Number(r.node)+'; // CANopen '+r.liftBus)
    if(r.lift==='step')defs.push('// Reserved only. No drive signals.','constexpr int step'+id+' = '+r.step+', dir'+id+' = '+r.dir+';')
    if(r.encoder==='ab'){
      defs.push('volatile uint32_t ticks'+id+' = 0;',
        (esp?'void ARDUINO_ISR_ATTR edge':'void edge')+id+'() { ticks'+id+' += digitalRead('+r.b+') ? 1 : -1; }')
      setup.push('pinMode('+r.a+', INPUT);','pinMode('+r.b+', INPUT);',
        'attachInterrupt(digitalPinToInterrupt('+r.a+'), edge'+id+', RISING);')
    }
    data.push(r.encoder==='ab'?'(long)(int32_t)ticks'+id:'-1L')
    if(r.limit!=='off')defs.push('// '+id+' limits: '+(r.sensor==='npn'?'24V NPN via isolated input':'dry contact via isolated input')+' / '+r.limit.toUpperCase()+' / trip '+limitLevel(r,true))
    for(const pin of [r.upper,r.lower]){
      if(r.limit!=='off')setup.push('pinMode('+pin+', INPUT_PULLUP);')
      if(r.limit!=='off')checks.push('digitalRead('+pin+') == '+limitLevel(r,false))
      data.push(r.limit==='off'?'-1L':'(long)(digitalRead('+pin+') == '+limitLevel(r,true)+')')
    }
  })
  return ['#pragma once',...(esp?['#include <Arduino.h>','// SophiMotion ESP32-S3-WROOM-1-N8 | USB CDC GPIO19/20 reserved']:[]),'// '+board+' / P03-'+(plan?.id||'B')+' : simulated outputs, physical inputs only.',...hardwareDefinitions(hardware,rows),...defs,
    '// Node + target (urad for joints, um for grip/CAN lift, 200 steps/mm for STEP).',
    'struct P03Target { const char *port; int node; int32_t value; };',
    'P03Target jointTargets[2][7], liftTargets[2];',
    'void routeIO(const int32_t *q) {',...routes.map(x=>'  '+x),'}',
    'bool inputsReady() {','  return '+(checks.join(' &&\n         ')||'true')+';','}',
    'String p03Inputs() {','  char msg[96];','  snprintf(msg, sizeof(msg), "%ld,%ld,%ld,%ld,%ld,%ld",',
    '    '+data.join(',\n    ')+');','  return String(msg);','}',
    'void setupIO() {',...setup.map(x=>'  '+x),...(esp?[]:['  Bridge.provide_safe("p03_io", p03Inputs);']),'}',''].join('\n')
}

export function espSketch(header){
  return '// SophiMotion ESP32-S3 | Arduino-ESP32, USB CDC On Boot: Enabled\n'+
    '// Input monitor only. Motor outputs are not enabled.\n'+header.replace('#pragma once\n','')+
    'void setup() { Serial.begin(115200); setupIO(); }\n'+
    '// L ticks,upper,lower,R ticks,upper,lower (1 = tripped)\n'+
    'void loop() { Serial.println(p03Inputs()); delay(20); }\n'
}
export const ioKey=(plan,board)=>'sophi-io-v1-'+plan.key+'-'+board
export function savedIO(plan,board){
  try{
    const rows=JSON.parse(localStorage.getItem(ioKey(plan,board)))
    if(Array.isArray(rows)&&rows.length===2&&rows.every(r=>typeof r?.ids==='string'))return rows.map(r=>({sensor:'dry',servo:'generic',...r}))
  }catch{}
  return defaults(true,plan)
}

export function wiringConfig(plan,board,rows,kit=initialKit(plan,board)){
  const mcu=mcuFor(board,kit)
  const errors=checkIO(rows,mcu)
  for(const [i,k] of missingLinks(rows))errors.push('接线未完成 · 请连接'+sides[i]+'侧'+roles[k][0])
  const hardware=hardwareProfile(plan,board,mcu==='esp32'?slots(rows):rows,kit)
  const io={application:plan.key,...(plan.scene?{scene:plan.scene.id}:{}),board,rows:nativeRows(rows,mcu),hardware,errors}
  const header=errors.length?null:generateIO(rows,mcu,plan,hardware)
  return {io,header,sketch:header&&mcu==='esp32'?espSketch(header):null}
}
