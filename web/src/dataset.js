import {McapWriter,TempBuffer,McapStreamReader} from '@mcap/core'
import {parse} from '@foxglove/rosmsg'
import {MessageWriter,MessageReader} from '@foxglove/rosmsg2-serialization'
import {strToU8} from 'fflate'
import {jointNames,makeTrial,mjcf} from './model.js'
import {bindings} from './urdf.js'
import {P,init} from './params.js'
import {duration} from './cell.js'

export const topic='/sophi/replay/joint_states'
const type='sensor_msgs/msg/JointState'
const definition=[
  'std_msgs/Header header','string[] name','float64[] position','float64[] velocity','float64[] effort',
  '='.repeat(80),'MSG: std_msgs/Header','builtin_interfaces/Time stamp','string frame_id',
  '='.repeat(80),'MSG: builtin_interfaces/Time','int32 sec','uint32 nanosec',''
].join('\n')
const schema=parse(definition,{ros2:true})
const reader=new MessageReader(schema),writer=new MessageWriter(schema)
const billion=1000000000n
function timeOf(m){
  const {sec,nanosec}=m?.header?.stamp||{}
  if(!Number.isInteger(sec)||sec<0||sec>2147483647||!Number.isInteger(nanosec)||nanosec<0||nanosec>=1e9)
    throw Error('需要有效的 header.stamp 时间戳')
  return BigInt(sec)*billion+BigInt(nanosec)
}
function normalize(m,rows){
  if(!Array.isArray(m.name)||m.name.length!==rows.length||new Set(m.name).size!==rows.length)throw Error('需提供 18 个不重名的关节')
  const indices=jointNames.map(n=>m.name.indexOf(n))
  const bad=indices.indexOf(-1)
  if(bad>=0)throw Error('找不到 '+jointNames[bad])
  function reorder(field){
    const values=m[field]??[]
    if(field!=='position'&&values.length===0)return []
    if(values.length!==indices.length||!values.every?.(Number.isFinite))throw Error(field+' 数量或数值错误')
    return indices.map(i=>values[i])
  }
  const position=reorder('position')
  for(const [i,row] of rows.entries()){
    const [lo,hi]=row.range
    if(position[i]<lo-1e-6||position[i]>hi+1e-6)throw Error(row.name+' 超过 URDF 行程')
  }
  return {header:{stamp:{sec:m.header.stamp.sec,nanosec:m.header.stamp.nanosec},frame_id:String(m.header.frame_id||'')},
    name:jointNames,position,velocity:reorder('velocity'),effort:reorder('effort')}
}
export function dataset(plan,source,frames){
  if(frames.length<2||frames.length>30000)throw Error('每次导入需包含 2 至 30000 帧')
  const rows=bindings(plan).filter(r=>r.axis)
  let start,prev
  const data=frames.map(({msg,scene},i)=>{
    try{
      const stamp=timeOf(msg)
      start??=stamp
      if(i&&stamp<=prev)throw Error('时间戳必须严格递增')
      prev=stamp
      if(stamp-start>86400n*billion)throw Error('单段时长不能超过 24 小时')
      return {time:Number(stamp-start)/1e9,msg:normalize(msg,rows),scene}
    }catch(e){throw Error('第 '+(i+1)+' 帧 · '+e.message)}
  })
  return {source,plan,frames:data,duration:data.at(-1).time}
}

export function fromTrace(plan,series,source='MuJoCo'){
  return dataset(plan,source,series.map(p=>({msg:p[3],scene:p[4]})))
}
export function demo(mj,plan,route=null){
  if(!plan.key&&plan.id!=='B')throw Error('错层取放使用方案 B')
  const model=mj.MjModel.from_xml_string(mjcf(plan,true))
  let d
  try{
    d=new mj.MjData(model)
    const trial=makeTrial(mj,model,d,route,plan)
    trial.seek(plan.duration??duration)
    const result=trial.snapshot()
    if(result.assessment.passed===false||result.fault||!result.blocks.every(b=>b.placed))throw Error('仿真未完成双臂取放')
    return fromTrace(plan,trial.history,'MuJoCo '+mj.mj_versionString())
  }finally{d?.delete();model.delete()}
}
export function poseAt({msg:{position:p},scene},plan){
  const z=[0,9].map(i=>(plan?.low??P.low)+p[i]*1000)
  const q=[1,10].map(j=>p.slice(j,j+6))
  const grip=[7,16].map(j=>(p[j]+p[j+1])*1000)
  const blocks=scene?.objects?.length===14?[0,7].map(j=>({pose:scene.objects.slice(j,j+7)})):null
  if(blocks&&scene?.task?.extra)for(const i of [0,7])blocks.push({pose:scene.task.extra.slice(i,i+7)})
  return {...init,z,q,grip,blocks,task:scene?.task}
}
export function jsonLines(data){
  return data.frames.map(f=>JSON.stringify(f.msg)).join('\n')+'\n'
}

export async function encodeBag(data){
  const buffer=new TempBuffer(),bag=new McapWriter({writable:buffer,startChannelId:1})
  await bag.start({profile:'ros2',library:'SophiMotion P03'})
  const schemaId=await bag.registerSchema({name:type,encoding:'ros2msg',data:strToU8(definition)})
  const channelId=await bag.registerChannel({schemaId,topic:data.plan.topic||topic,messageEncoding:'cdr',metadata:new Map()})
  for(const [sequence,{msg}] of data.frames.entries()){
    const stamp=timeOf(msg)
    await bag.addMessage({channelId,sequence,logTime:stamp,publishTime:stamp,data:writer.writeMessage(msg)})
  }
  await bag.end()
  return buffer.get()
}
function readBag(bytes,plan){
  const bag=new McapStreamReader(),schemas=new Set(),channels=new Set(),frames=[]
  const topics=new Set()
  bag.append(bytes)
  for(let r;(r=bag.nextRecord());){
    if(r.type==='Schema'&&r.name===type)schemas.add(r.id)
    if(r.type==='Channel'&&schemas.has(r.schemaId)&&r.messageEncoding==='cdr'){
      topics.add(r.topic);channels.add(r.id)
    }
    if(r.type==='Message'&&channels.has(r.channelId)){
      if(frames.length>=30000)throw Error('记录超过 30000 帧，请分段导入')
      frames.push({msg:reader.readMessage(r.data)})
    }
  }
  if(!bag.done())throw Error('MCAP 文件不完整')
  if(topics.size!==1)throw Error('MCAP 需包含一个 ROS 2 JointState 话题')
  const [channel]=topics
  if(/^\/sophi\/(?:[^/]+\/){0,2}replay\/joint_states$/.test(channel)&&channel!==(plan.topic||topic))
    throw Error('此记录来自其他工作台，请先切换应用。')
  return frames
}
export function importRecording(plan,bytes,filename){
  if(bytes.byteLength>32*1024*1024)throw Error('请分段到 32 MB 以内')
  let frames
  if(/\.mcap$/i.test(filename)){
    try{frames=readBag(bytes,plan)}catch(e){
      if(/compression|compressed|zstd|lz4/i.test(e.message))throw Error('请导入未压缩的 MCAP 或 JointState JSONL')
      throw e
    }
  }else{
    const lines=new TextDecoder().decode(bytes).trim().split(/\r?\n/)
    if(lines.length>30000)throw Error('请分段到 30000 帧以内')
    frames=lines.map((line,i)=>{
      try{return {msg:JSON.parse(line)}}catch{throw Error('第 '+(i+1)+' 行不是有效的 JointState JSON')}
    })
  }
  return dataset(plan,'外部 JointState · '+filename,frames)
}

// Keep nanosecond timestamps as decimal integers, including epoch-based recordings.
export function metadata(data){
  const start=timeOf(data.frames[0].msg),delta=timeOf(data.frames.at(-1).msg)-start,n=data.frames.length
  return `rosbag2_bagfile_information:
  version: 9
  storage_identifier: mcap
  duration: {nanoseconds: ${delta}}
  starting_time: {nanoseconds_since_epoch: ${start}}
  message_count: ${n}
  topics_with_message_count:
    - topic_metadata:
        name: ${data.plan.topic||topic}
        type: ${type}
        serialization_format: cdr
        offered_qos_profiles: []
        type_description_hash: ""
      message_count: ${n}
  compression_format: ""
  compression_mode: ""
  relative_file_paths: [trial.mcap]
  files:
    - path: trial.mcap
      starting_time: {nanoseconds_since_epoch: ${start}}
      duration: {nanoseconds: ${delta}}
      message_count: ${n}
  custom_data: {}
  ros_distro: jazzy
`
}
