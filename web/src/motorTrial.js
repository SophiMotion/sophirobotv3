import {makeTrial,mjcf} from './model.js'
import {wireController} from './terminals.js'

// Independent 500 Hz physical trial. Compensation is supplied by MuJoCo, so add
// it back to the position actuator effort when estimating mechanical output.
export function motorTrial(mj,plan,rows){
 const m=mj.MjModel.from_xml_string(mjcf(plan,true))
 let d
 try{
   d=new mj.MjData(m)
   const trial=makeTrial(mj,m,d,wireController(rows),plan)
   const axes=[0,1].map(()=>Array.from({length:6},()=>({rms:0,peak:0,rpm:0,lever:0})))
   let n=0
   while(!trial.stopped){
     trial.step();n++
     const effort=d.qfrc_actuator,g=d.qfrc_gravcomp,velocity=d.qvel,axis=d.xaxis,anchor=d.xanchor,tip=d.site_xpos
     for(let s=0;s<2;s++)for(let i=0;i<6;i++){
       const j=s*9+i+1,k=j*3,load=axes[s][i]
       const torque=Math.abs(effort[j]+g[j])
       load.rms+=torque*torque;load.peak=Math.max(load.peak,torque)
       load.rpm=Math.max(load.rpm,Math.abs(velocity[j])*30/Math.PI)
       const dz=axis[k]*(tip[s*3+1]-anchor[k+1])-axis[k+1]*(tip[s*3]-anchor[k])
       load.lever=Math.max(load.lever,Math.abs(dz)*9.81)
     }
   }
   if(trial.snapshot().fault)throw Error('发生碰撞，无法完成选型计算')
   for(const a of axes.flat()){
     a.rms=Math.sqrt(a.rms/n)
     if(!Object.values(a).every(Number.isFinite))throw Error('动力学读数异常')
   }
   return {axes,steps:n}
 }finally{d?.delete();m.delete()}
}
