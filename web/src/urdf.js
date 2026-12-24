// P03 exports a self-contained URDF, without mesh URI or xacro dependencies.
import {Euler,Quaternion,Vector3} from 'three'
import {rig} from './rebot.js'
import {P} from './params.js'
import {mountPose,sides,proxy,jointNames} from './model.js'

const vec=v=>v.map(n=>Number(n.toFixed(11))).join(' ')
const rpy=q=>new Euler().setFromQuaternion(q.normalize(),'ZYX').toArray().slice(0,3)
const origin=(xyz,rot=[0,0,0])=>'<origin xyz="'+vec(xyz)+'" rpy="'+vec(rot)+'"/>'
const palette={snow:'.90 .93 .98',dark:'.10 .15 .23',blue:'.07 .26 .90'}
const box=(xyz,size,color='snow')=>({xyz,size,color})
function shape(name){
  // Convert the MJCF proxies into native URDF geometries. URDF has no capsule.
  const attrs=proxy[name][1]
  const field=k=>attrs.match(new RegExp(k+'="([^"]+)"'))?.[1].split(' ').map(Number)
  const size=field('size'),lines=field('fromto'),xyz=field('pos')||[0,0,0]
  if(lines){
    const a=new Vector3(...lines),b=new Vector3(...lines.slice(3)),d=b.clone().sub(a)
    return {xyz:a.lerp(b,.5).toArray(),size:[size[0],d.length()],color:'snow',
      rot:rpy(new Quaternion().setFromUnitVectors(new Vector3(0,0,1),d.normalize()))}
  }
  if(name==='gripper_left'||name==='gripper_right')return box([0,name==='gripper_left'?-.018:.018,.006],[.020,.042,.012],'dark')
  return {xyz,size:size.length===2?[size[0],size[1]*2]:size.map(v=>v*2),color:name==='gripper_end'?'dark':'snow'}
}

export function bindings(plan){
  const rows=[],k=plan.scale??1
  sides.forEach((side,i)=>{
    const mount=mountPose(plan,i),prefix=side+'_'
    const carriage=prefix+'carriage'
    rows.push({name:'z_'+side,parent:'base_link',child:carriage,type:'prismatic',axis:[0,0,1],
      range:[0,(P.high-P.low)/1000],xyz:mount.xyz,rot:[0,0,0],mass:P.carriageMass,
      solid:box([0,i?.013:-.013,0],[.194,.026,.240],'blue')})
    function visit(n,parent){
      const q=parent===carriage?mount.quat:n.quat
      const [name,axis,range]=n.joint||[],child=prefix+n.name
      rows.push({name:name?prefix+name:child+'_fixed',type:!name?'fixed':n.name.startsWith('gripper_')?'prismatic':'revolute',
        parent,child,axis,range,xyz:n.xyz.map(v=>v/1000),rot:rpy(new Quaternion(q[1],q[2],q[3],q[0])),
        solid:shape(n.name),mass:proxy[n.name][0]})
      n.children.forEach(c=>visit(c,child))
    }
    visit(rig,carriage)
  })
  for(const j of rows){
    if(j.parent!=='base_link')j.xyz=j.xyz.map(v=>v*k)
    if(j.type==='prismatic')j.range=j.range.map(v=>v*k)
    j.solid.xyz=j.solid.xyz.map(v=>v*k)
    j.solid.size=j.solid.size.map(v=>v*k)
    j.mass*=k**3
  }
  if(rows.filter(r=>r.axis).map(r=>r.name).join()!==jointNames.join())throw Error('URDF 与 MuJoCo 关节顺序不一致')
  return rows
}

function geometry({xyz,rot,size,color},mass){
  const [x,y,z]=size,cyl=size.length===2
  const body=cyl?'<cylinder radius="'+x+'" length="'+y+'"/>':'<box size="'+vec(size)+'"/>'
  const g=origin(xyz,rot)+'<geometry>'+body+'</geometry>'
  const inertia=cyl?[3*x*x+y*y,3*x*x+y*y,6*x*x]:[y*y+z*z,x*x+z*z,x*x+y*y]
  const [ix,iy,iz]=inertia.map(v=>v*mass/12)
  const inertial=mass?'<inertial>'+origin(xyz,rot)+'<mass value="'+mass+'"/><inertia ixx="'+ix+'" iyy="'+iy+'" izz="'+iz+'" ixy="0" ixz="0" iyz="0"/></inertial>':''
  return inertial+'<visual>'+g+'<material name="'+color+'"/></visual><collision>'+g+'</collision>'
}
export function robotDescription(plan){
  const root=plan.key?plan.hardware.map(h=>box(h.pos,h.size,'fixed_'+h.name.replace('-','_'))):[box([0,0,.147],[.852,.630,.222]),box([P.mastZ/1000,0,.969],[.20,plan.mastWidth/1000,1.422],'dark'),
    box([0,0,1.77],[.17,.268,.12]),box([.086,0,1.77],[.004,.215,.073],'dark')]
  const xml=['<?xml version="1.0"?>','<robot name="sophi_p03_'+plan.id+'">',
    '<!-- Simulation only. Fixed base, estimated inertias and placeholder effort limits. -->',
    ...Object.entries(palette).map(([name,c])=>'<material name="'+name+'"><color rgba="'+c+' 1"/></material>'),
    ...(plan.hardware||[]).map((h,i)=>'<material name="'+root[i].color+'"><color rgba="'+vec([16,8,0].map(b=>((h.color>>b)&255)/255))+' 1"/></material>'),
    '<link name="base_link">'+root.map(g=>geometry(g,0)).join('\n')+'</link>']
  for(const j of bindings(plan)){
    const v=j.type==='revolute'?1.65:(j.name.startsWith('z_')?.36:.08)*(plan.scale??1)
    xml.push('<link name="'+j.child+'">'+geometry(j.solid,j.mass)+'</link>',
      '<joint name="'+j.name+'" type="'+j.type+'">',
      '  <parent link="'+j.parent+'"/><child link="'+j.child+'"/>'+origin(j.xyz,j.rot))
    if(j.axis)xml.push('  <axis xyz="'+vec(j.axis)+'"/><limit lower="'+j.range[0]+'" upper="'+j.range[1]+'" velocity="'+v+'" effort="100"/>')
    xml.push('</joint>')
  }
  return xml.concat('</robot>','').join('\n')
}

// Load both descriptions into the same WASM runtime. Compare kinematics by name,
// including the side mounts, after MuJoCo has fused URDF fixed links.
export function verifyBinding(mj,plan,xml,source){
  const rows=bindings(plan).filter(j=>j.axis)
  const owned=[]
  const own=o=>{owned.push(o);return o}
  try{
    const ref=own(mj.MjModel.from_xml_string(source))
    const robot=own(mj.MjModel.from_xml_string(xml))
    if(robot.nq!==18||robot.njnt!==18)throw Error('模型需包含 18 个活动关节')
    const a=own(new mj.MjData(ref)),b=own(new mj.MjData(robot))
    function index(m,r){
      const id=mj.mj_name2id(m,mj.mjtObj.mjOBJ_JOINT.value,r.name)
      if(id<0)throw Error('找不到关节 '+r.name)
      if(!m.jnt_limited[id]||r.range.some((v,i)=>Math.abs(v-m.jnt_range[2*id+i])>1e-6))throw Error(r.name+' 行程不一致')
      return {q:m.jnt_qposadr[id],body:m.jnt_bodyid[id],type:m.jnt_type[id]}
    }
    const pairs=rows.map(r=>[index(ref,r),index(robot,r)])
    let error=0
    for(const f of [0,.29,.81]){
      pairs.forEach(([l,r],i)=>{
        if(l.type!==r.type||l.q!==i)throw Error(rows[i].name+' 类型或顺序不一致')
        a.qpos[l.q]=b.qpos[r.q]=f?rows[i].range[0]+f*(rows[i].range[1]-rows[i].range[0]):0
      })
      mj.mj_forward(ref,a);mj.mj_forward(robot,b)
      pairs.forEach(([l,r],i)=>{
        for(const [field,n] of [['xpos',3],['xmat',9]])for(let k=0;k<n;k++){
          error=Math.max(error,Math.abs(a[field][l.body*n+k]-b[field][r.body*n+k]))
          if(!(error<1e-6))throw Error(rows[i].name+' 的安装位置或转轴不一致')
        }
      })
    }
    return {count:rows.length,error}
  }finally{owned.reverse().forEach(obj=>obj.delete())}
}
