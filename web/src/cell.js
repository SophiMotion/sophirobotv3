// One shared layout for MuJoCo, Three.js and task checks, in SI, forward / left / up.
import {printerPair} from './printing.js'
import {angles,init,P} from './params.js'
export const top=.65
export const blockSize=[.078,.066,.072]
export const bin=[.240,.228,.081]
export const wall=.009
export const fixtures=[]
export const parts=[]
function box(name,kind,pos,size){ fixtures.push({name,kind,pos,size}) }
box('table','deck',[.535,0,top-.022],[.426,1.57,.044])
for(const x of [.365,.705])for(const y of [-.74,.74]){
  box('leg_'+fixtures.length,'leg',[x,y,(top-.044)/2],[.048,.048,top-.044])
}
for(let i=0;i<2;i++){
  const s=i?-1:1
  const pick=[i?.4587:.4602,s*.583,i?top:top+.196]
  const place=[i?.4868:.4883,s*.2366,i?top+.150:top]
  const [x,y,z]=place
  if(!i)box('pick_riser','riser',[pick[0],pick[1],top+.098],[.224,.23,.196])
  if(i)box('bin_riser','riser',[x,y,top+.075],[.252,.24,.15])
  box('bin'+i+'_base','bin'+i,[x,y,z+wall/2],[bin[0],bin[1],wall])
  for(const j of [-1,1]){
    box('bin'+i+'_end'+j,'bin'+i,[x+j*(bin[0]-wall)/2,y,z+bin[2]/2],[wall,bin[1],bin[2]])
    box('bin'+i+'_side'+j,'bin'+i,[x,y+j*(bin[1]-wall)/2,z+bin[2]/2],[bin[0]-wall*2,wall,bin[2]])
  }
  parts.push({pick,place,initial:[pick[0],pick[1],pick[2]+blockSize[2]/2+.0003]})
}
export const blocksHome=parts.flatMap(p=>[...p.initial,1,0,0,0])
export function cellXML(){
  const half=size=>size.map(a=>a/2).join(' ')
  const hues=['.06 .32 .96 1','.98 .38 .04 1']
  const color={bin0:'.36 .58 .88 1',bin1:'.95 .65 .36 1',riser:'.65 .73 .83 1',leg:'.25 .30 .40 1',deck:'.76 .79 .83 1'}
  return {
    fixtures:'<geom name="floor" type="plane" size="2 2 .05" rgba=".92 .94 .97 1"/>\n'+fixtures.map(({name,kind,pos,size})=>
      `<geom name="${name}" type="box" pos="${pos.join(' ')}" size="${half(size)}" rgba="${color[kind]}"/>`).join('\n    '),
    blocks:parts.map(({initial},i)=>`<body name="workpiece${i}" pos="${initial.join(' ')}">
      <freejoint name="free${i}"/>
      <geom name="block${i}" type="box" size="${half(blockSize)}" mass=".105" rgba="${hues[i]}" friction="1.2 .002 .0001"/>
    </body>`).join('\n    ')
  }
}

// Each key contains time, then lift displacement, six revolute angles and finger positions.
// q4 cancels q2/q3, q5 cancels forward pitch, keeping the gripping faces vertical.
export const tracks=parts.map(({pick,place},i)=>{
  const sign=i?1:-1
  const frame=(h,a,b,opening=.048,theta=1.32)=>[h-P.low/1000,sign*theta,-a,-b,b-a,sign*theta,Math.PI/2,opening,opening]
  const ready=frame(1.408,2.30,2.94)
  const home=[.54,...angles(init,i),.011,.011]
  const high=i?1.349:1.411
  const grab=pick[2]+(i?.3299:.3318)+.023
  const drop=place[2]+wall+(i?.3371:.339)+.036
  const take=(h,o)=>frame(h,2.68,2.96,o)
  const put=(h,o)=>frame(h,3.07,2.21,o)
  const grip=.023
  return [
    [0,home],[1.56,ready],[2.56,take(1.38)],
    [2.62+i*.11,take(1.38)],[4.5-i*.2,take(grab)],[4.76,take(grab)],
    [5.23,take(grab,grip)],[5.49,take(grab,grip)],
    [7.34-i*.08,take(high,grip)],[7.52,take(high,grip)],
    [9.45,put(high,grip)],[9.64+i*.32,put(high,grip)],
    [11.59-i*.18,put(drop,grip)],[11.82,put(drop,grip)],
    [12.32,put(drop)],[12.55,put(drop)],
    [14.38,put(1.406)],[16,ready],[17.56,home],[17.9,home]
  ]
})
export const phases=[
  [0,'展开双臂','双肩升高，夹爪移向桌面'],
  [2.62,'独立下降','左臂对准高台，右臂对准桌面'],
  [4.76,'合爪取件','两侧指垫与物块接触'],
  [5.49,'提起物块','抬高夹爪，越过料箱边缘'],
  [7.52,'横向转运','双臂向内收，移到各自料箱上方'],
  [9.64,'错层放置','左臂进低箱，右臂进高箱'],
  [11.82,'松爪入箱','释放物块，检查落点与支撑'],
  [12.55,'双臂复位','退出料箱，恢复自然下垂']
]
export const duration=tracks[0].at(-1)[0]
export function commandAt(t){
  return tracks.flatMap(keys=>{
    const j=keys.findIndex(([end])=>end>=t)
    if(j<1)return keys[j<0?keys.length-1:0][1]
    const [a,from]=keys[j-1],[b,to]=keys[j]
    const u=(t-a)/(b-a),f=u*u*(3-2*u)
    return from.map((v,k)=>v+(to[k]-v)*f)
  })
}

export const obstruction={name:'obstacle',kind:'obstacle',pos:[.506,.412,.896],size:[.092,.08,.492]}
export const obstacleXML=`<geom name="obstacle" type="box" pos="${obstruction.pos.join(' ')}" size="${obstruction.size.map(x=>x/2).join(' ')}" rgba=".98 .18 .12 1"/>`

function label(name,plan){
  if(plan?.key){
    if(plan.printing){
      if(/^(plate|rim|edge|core)\d/.test(name))return plan.workpieceNames[+name.match(/\d/)[0]]
      if(/^(printer_|print_head)/.test(name))return '打印机'
      if(/^door_/.test(name))return '打印机门'
      if(/^(hotbed|bed_pin)/.test(name))return '热床'
      if(/^(ams_|lid)/.test(name))return 'AMS 料仓'
      if(name.includes('stand'))return '托架'
      if(['filament','half_spool','printed_part'].includes(name))return '耗材与打印件'
    }
    if(name.startsWith('prong'))return plan.items[+name[5]]+'插脚'
    if(name.startsWith('block'))return plan.items[+name.at(-1)]
    if(name.startsWith('bin'))return plan.routes[+name[3]].split(' → ')[1]
    if(/^(source|step)/.test(name))return '承托台'
    if(plan.hardware.some(h=>h.name===name))return '机身'
  }
  const labels={table:'桌面',floor:'地面',base:'底盘',mast:'立柱',head:'视觉头',pick_riser:'取件高台',bin_riser:'料箱高台',obstacle:'障碍柱',block0:'蓝色物块',block1:'橙色物块'}
  if(labels[name])return labels[name]
  if(name.startsWith('occupant'))return '坐姿人体'
  if(name.startsWith('task_'))return '场景设备'
  if(name.startsWith('chair'))return '轮椅'
  if(/guard|door|roof/.test(name))return '防护罩'
  if(name.startsWith('bin'))return name[3]==='0'?'低位料箱':'高位料箱'
  if(name.startsWith('leg'))return '桌腿'
  return (name.startsWith('left')?'左':'右')+(name.includes('gripper')?'夹爪':'臂')
}

// Classify using actual MJCF geom pairs, irrespective of broadphase ordering.
function classify(a,b,plan){
  if(plan?.printing)return printerPair(a,b)||{fault:[label(a,plan),label(b,plan)]}
  const id=a.startsWith('block')?0:b.startsWith('block')?1:-1
  if(id===-1)return {fault:[label(a,plan),label(b,plan)]}
  const obj=id===0?a:b,other=id===0?b:a
  const i=Number(obj.at(-1)),side=i?'right':'left'
  if(other===side+'_gripper_left'||other===side+'_gripper_right')
    return {i,pad:other.endsWith('_left')?1:2}
  if(plan?.scene?.code==='A09'){
    if(other.startsWith('source'+i+'_tile'))return {i,origin:true}
    if(other.startsWith('bin'+i+'_base_tile'))return {i,base:true}
  }
  if(other===(plan?.originNames?.[i]??(i?'table':'pick_riser')))return {i,origin:true}
  if(other==='bin'+i+'_base')return {i,base:true}
  return {fault:[label(a,plan),label(b,plan)]}
}
export function contactReader(m,plan){
  const names=Array.from({length:m.ngeom},(_,i)=>{
    const g=m.geom(i),name=g.name;g.delete();return name
  })
  const pairs=names.map(a=>names.map(b=>classify(a,b,plan)))
  const near=names.flatMap((name,i)=>/^occupant_|^chair_/.test(name)?[i]:[])
  const moving=names.flatMap((name,i)=>/^(left_|right_|block|prong|rim|plate|edge|core|door_|lid|hotbed|bed_pin|filament|printed_part)/.test(name)?[i]:[])
  // Lower bound on clearance from each moving geom's bounding sphere to each
  // axis-aligned proxy. Zero is inconclusive, actual stops use MuJoCo contacts.
  const radius=Array.from(m.geom_rbound),sizes=Array.from(m.geom_size)
  function distances(d){
    const gap=[Infinity,Infinity],x=d.geom_xpos
    for(const k of near){
      const j=names[k].startsWith('chair')?1:0,b=k*3
      for(const i of moving){
        const a=i*3
        const dx=Math.max(0,Math.abs(x[a]-x[b])-sizes[b])
        if(dx-radius[i]>=gap[j])continue
        const dy=Math.max(0,Math.abs(x[a+1]-x[b+1])-sizes[b+1])
        const dz=Math.max(0,Math.abs(x[a+2]-x[b+2])-sizes[b+2])
        gap[j]=Math.min(gap[j],Math.max(0,Math.sqrt(dx*dx+dy*dy+dz*dz)-radius[i]))
      }
    }
    return gap.map(v=>Math.floor(v*1000))
  }
  return function read(d,markers=false){
    const forces=[0,0,0,0],pads=[0,0],base=[false,false],origin=[false,false],points=[]
    if(plan?.printing){pads.push(0,0,0,0);base.push(false,false);origin.push(false,false)}
    let fault=null
    const vec=d.contact
    for(let j=0;j<d.ncon;j++){
      const c=vec.get(j),info=pairs[c.geom1][c.geom2]
      if(c.dist<=0&&c.exclude===0){
        if(info.fault)fault??=info.fault
        if(info.pad){
          pads[info.i]|=info.pad
          if(c.efc_address>=0)forces[2*(info.i%2)+info.pad-1]+=Math.max(0,d.efc_force[c.efc_address])
        }
        if(info.base)base[info.i]=true
        if(info.origin)origin[info.i]=true
        if(markers)points.push({xyz:Array.from(c.pos),kind:info.fault?'fault':info.pad?'grip':'support'})
      }
      c.delete()
    }
    vec.delete()
    return {forces,pads,base,origin,points,fault,clearance:near.length?distances(d):null}
  }
}
