import {csv,wireHeaders,powerHeaders} from './wiringSheet.js'
import {limits} from './taskState.js'
import hostCheck from '../ros/host_check.py'
import {scope} from './playground.js'
import preview from '../ros/policy_preview.py'
import {zipSync,strToU8} from 'fflate'
import {bindings,robotDescription} from './urdf.js'
import {mjcf} from './model.js'
import {fixtures,obstruction,blockSize} from './cell.js'
import {topic,encodeBag,jsonLines,metadata} from './dataset.js'
import manifest from '../ros/package.xml'
import cmake from '../ros/CMakeLists.txt'
import readme from '../ros/README.md'
import launch from '../ros/replay.launch.py'
import objects from '../ros/objects.py'
import rviz from '../ros/p03.rviz'

export const commands=readme.split('```bash\n')[1].split('\n```')[0]
const suffix=p=>scope(p).replace('/','_')
export const previewPath=p=>'src/sophi_p03_'+suffix(p)+'/config/policy_preview.py'
export const folderName=plan=>'sophi_ros2_ws'+(plan?.key?'_'+suffix(plan):'')
const scoped=(s,p)=>p.key?s.replaceAll('sophi/replay','sophi/'+scope(p)+'/replay').replaceAll('sophi_p03','sophi_p03_'+suffix(p)).replace('840 mm',+p.low.toFixed(2)+' mm'):s
export const localCommands=(p,hardware)=>scoped(commands,p).replaceAll('jazzy',hardware?.rosDistro||'jazzy')
export async function workspace(data){
  const {frames,source,plan,duration,obstacle=false}=data
  if(plan.key&&data.io&&data.io.application!==plan.key)throw Error('接线配置与当前应用不一致')
  const workpieces=plan.workpieceNames??plan.items
  const training=data.training,policy=training?.policy
  if(policy&&(policy.model.scope!==scope(plan)||policy.io!==JSON.stringify(data.io)))throw Error('训练机型、场景或接线与当前工作区不符')
  const jointMap=bindings(plan).filter(j=>j.axis).map(({name,axis,range,type,child})=>({
    name,axis,range,type,child,unit:type==='prismatic'?'m':'rad'
  }))
  const info={scope:plan.key?scope(plan):undefined,scene_id:plan.scene?.id,policy_topic:policy?plan.topic.replace('/replay/','/policy/'):undefined,robot:'P03-'+plan.id,source,topic:plan.topic||topic,application:plan.key,task_name:plan.title,lift_zero_mm:plan.low,board:data.io?.board,frames:frames.length,duration_s:duration,
    first:frames[0].msg.header.stamp,last:frames.at(-1).msg.header.stamp,
    joints:jointMap,task:!!frames[0].scene,obstacle,fault:frames.at(-1).scene?.fault||null}
  const files={
    'package.xml':scoped(manifest,plan),'CMakeLists.txt':scoped(cmake,plan),
    'launch/replay.launch.py':scoped(launch,plan),
    'config/p03.rviz':scoped(rviz,plan),'description/robot.urdf':robotDescription(plan),
    'data/manifest.json':JSON.stringify(info,null,2),'data/joint_states.jsonl':jsonLines(data),
    'data/bag/metadata.yaml':metadata(data),'data/bag/trial.mcap':await encodeBag(data)
  }
  if(data.io?.hardware){
    if(data.io.scene!==plan.scene?.id)throw Error('场景与接线配置不符')
    const sheet=data.io.hardware.sheet
    if(sheet){
      files['config/terminal_map.csv']=csv([wireHeaders,...sheet.lines.map(row=>row.values)])
      files['config/power.csv']=csv([powerHeaders,...sheet.power])
      files['config/cameras.json']=JSON.stringify(sheet.cameras,null,2)
    }
    files['config/hardware.json']=JSON.stringify(data.io.hardware,null,2)
    files['config/host_check.py']=hostCheck
    if(data.sizing)files['config/motor_sizing.json']=JSON.stringify(data.sizing,null,2)
  }
  if(data.io)files['config/io.json']=JSON.stringify(data.io,null,2)
  if(data.sketch&&data.io?.hardware?.mcu==='esp32'&&!data.io.errors.length)files['firmware/sophi_motion/sophi_motion.ino']=data.sketch
  if(data.header)files['config/io_config.h']=data.header
  if(training?.episodes.length){
    files['data/episodes.json']=JSON.stringify({format:'sophi-episodes-v1',scope:scope(plan),episodes:training.episodes})
  }
  if(policy){
    files['config/policy_preview.py']=preview
    files['config/policy.json']=JSON.stringify(policy.model)
    files['data/evaluation.json']=JSON.stringify({assessment:policy.result.assessment,placed:policy.result.placed,fault:policy.result.fault,duration:policy.result.duration})

  }
  if(frames[0].scene?.mode==='policy'){
    files['config/task.json']=JSON.stringify({application:plan.key,scene:plan.scene?.id,mode:'policy',parts:workpieces,policy:'config/policy.json',control:'data/scene.jsonl'},null,2)
  }else if(frames[0].scene?.mode==='teleop'){
    files['config/task.json']=JSON.stringify({application:plan.key,scene:plan.scene?.id,mode:'teleop',parts:workpieces,control:'data/scene.jsonl'},null,2)
  }else if(plan.key&&info.task){
    files['config/task.json']=JSON.stringify({
      application:plan.key,scene:plan.scene?.id,name:plan.title,parts:workpieces,routes:plan.routes,stage_start_s:plan.stages,
      demo_duration_s:plan.duration,interpolation:plan.printing?'linear':'smoothstep',keyframes_s_m_rad:plan.program
    },null,2)
  }
  if(info.task){
    const key='config/task.json'
    if(files[key])files[key]=JSON.stringify({...JSON.parse(files[key]),local_scope:limits[plan.scene?.code],
      plant:plan.printing?{passive:['front_door_joint','ams_lid_joint'],cameras:['head_camera','left_wrist','right_wrist'],record:'data/scene.jsonl',poses:['objects[0:7]','objects[7:14]','task.extra[0:7]','task.extra[7:14]'],checks:['finished','blank','spool_swap','door','lid']}:undefined},null,2)
    files['description/scene.xml']=mjcf(plan,true,obstacle)
    files['config/objects.py']=scoped(objects,plan)
    files['data/fixtures.json']=JSON.stringify({printer:plan.printing?{scale:plan.scale,z0:plan.baseZ}:undefined,fixed:[...(plan.fixtures||fixtures),...(obstacle?[plan.obstruction||obstruction]:[])],size:plan.size||blockSize,hues:plan.hues,roundObject:!!plan.roundObject})
    files['data/scene.jsonl']=frames.map(f=>JSON.stringify({stamp:f.msg.header.stamp,...f.scene})).join('\n')+'\n'
  }
  const notes=[scoped(policy?readme.replace('、学习策略或训练权重',''):readme,plan)]
  if(plan.printing)notes.push('A13 热床固定，前门与 AMS 盖为被动铰链。关节包只含机器人 18 轴，四个自由刚体与两个铰链经 scene.jsonl 回放。MJCF 内置三台虚拟相机，未导出 RGB-D 帧。RViz 使用简化体。')
  if(data.io?.hardware){
    const h=data.io.hardware
    if(h.mcu==='esp32')notes.push('## SophiMotion ESP32-S3','原型设计。上位机负责 USB-CAN，ESP32-S3 采集输入，不使能电机。逻辑侧 3.3 V，限位信号经隔离。不得将现场电压接入 GPIO。',data.sketch?'firmware/sophi_motion/sophi_motion.ino 使用 Arduino-ESP32，目标 ESP32S3 Dev Module，USB CDC On Boot 设为 Enabled。115200 bps，每行依次为左计数、左上限、左下限、右计数、右上限、右下限，逗号分隔，限位 1 表示触发。':'接线不完整，未包含程序。')
    notes[0]=notes[0].replaceAll('jazzy',h.rosDistro)
    if(h.rosDistro==='humble')notes[0]=notes[0].replaceAll('Jazzy','Humble').replaceAll('24.04','22.04')
    notes.push('## '+h.host.name,'在工作区运行 `python3 src/sophi_p03_'+suffix(plan)+'/config/host_check.py --config-only` 核对配置。去掉参数可查看本机环境与接口名称，不访问设备。',h.host.runtime+'。'+h.host.strategy,'ROS 2 回放目标为 '+h.rosTarget+'。I/O 侧为 '+h.ioBoard+'。','config/terminal_map.csv 与 config/power.csv 为接线和供电候选表，config/cameras.json 记录相机布局与估算。config/hardware.json 包含品牌型号、接口、示例话题、选型参数及核对项。相机和 IMU 驱动需独立安装与验证，未写入模拟传感器数据。',...h.warnings)
  }
  if(policy)notes.push('## 本地轨迹模型','训练示教保存在 data/episodes.json。模型按时间插值输出 18 轴控制目标，配方、贴标及扫码按示教时序请求并检查接触条件。未学习传感器反馈。data/evaluation.json 记录独立物理复测结果。','先在工作区执行 `python3 '+previewPath(plan)+' --check`。在已加载 ROS 2 环境的终端去掉 `--check` 即可预览目标。仅向 `'+info.policy_topic+'` 发布 JointState，不控制硬件。')
  if(plan.scene)notes.push('## '+plan.scene.code+' '+plan.title, '碰撞采用简化箱体和圆柱。forces 为两侧各两根夹指的法向力，单位 N。task 为机台反馈或离散状态。')
  if(plan.key){
    notes.push('## '+plan.name+' · '+plan.title,plan.note,data.io?.hardware?'接线按当前选型导出。':'默认接线说明。'+plan.ioNote)
    if(data.io)notes.push('本次主板和接线以 config/io.json 为准，仅供核对，不连接驱动。')
    if(frames[0].scene?.mode==='teleop')notes.push('这是键鼠遥操记录。控制目标和物块位姿见 data/scene.jsonl。')
    else if(info.task&&!frames[0].scene?.mode)notes.push('config/task.json 包含左右臂示例关键帧。请在 data/scene.jsonl 查看实际记录，位置单位为米，角度单位为弧度。')
    if(plan.key==='care'&&info.task)notes.push('clearance 记录运动几何体和静态人体、轮椅之间的最小间距下界，单位为毫米。仅适用于本次仿真的简化碰撞体。')
  }
  const result={'README.md':strToU8(notes.join('\n\n')+'\n')}
  const prefix=scoped('src/sophi_p03/',plan)
  for(const [key,value] of Object.entries(files))result[prefix+key]=typeof value==='string'?strToU8(value):value
  return result
}
export function archive(files,plan){
  return zipSync(Object.fromEntries(Object.entries(files).map(([key,value])=>[folderName(plan)+'/'+key,value])),{level:4})
}
