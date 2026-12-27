// Run in a browser bundled with esbuild. Use the workbench models, poses and local assets.
import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {stationModel,stationView} from '../src/stationModel.js'
import {stationFor,stations} from '../src/stations.js'
import {scenes} from '../src/playground.js'
import {taskReplay} from '../src/taskState.js'
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
renderer.setSize(612,336)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=.88
const env=new T.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.035)
// Study views use millimetres relative to the tabletop and an offset from the focus.
// The original application scenes keep their overview camera.
const studies={
 //       time, focus (x,y,z),                offset (x,y,z)
 default:[1.65, [0,460,215],                 [1240,1180,3850]],
 B01:[2.45, [405,669,194],                   [295,630,1750]],
 B02:[1.5,  [-512,637,220],                  [-790,396,1670]],
 B03:[3.28, [0,512,300],                     [-1020,1320,3520]],
 B04:[4.2,  [390,436,188],                   [600,285,2200]],
 B05:[.6,   [0,764,20],                      [705,430,1780]],
 B06:[4.55, [-566,139,467],                  [224,305,1180]],
 B07:[4.6,  [0,185,470],                     [240,1560,3020]],
 B08:[4.62, [583,98,461],                   [-310,223,713]],
 B09:[4.6, [575,193,460],                    [-462,279,522]],
 D01:[1.1, [0,598,281],                      [310,1030,3770]],
 D02:[2.62,[-392,545,185],                   [410,1320,2240]],
 D03:[3.52,[365,354,220],                    [1500,790,1900]],
 E02:[5.29,[583,49,460],                    [316,145,433]]
}
window.models=stations.flatMap(({key})=>[...scenes,{id:'',code:'default'}].map(({id,code})=>[key,id,code]))
window.draw=(key,id)=>{
 const plan=stationFor(key,scenes.find(s=>s.id===id)),k=plan.scale
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(23,612/336,5,20000)
 scene.background=new T.Color(0xe5ebf3);scene.environment=env.texture;scene.environmentIntensity=.65
 const sun=new T.DirectionalLight(0xfffdfa,2.15)
 sun.position.set(-1600,2200,1700)
 scene.add(sun,new T.HemisphereLight(0xecf6ff,0xabc5ff,.68))
 const m=stationModel(scene,plan)
 const code=plan.scene?.code||'default',study=studies[code]
 const shift=code==='B06'?(key==='care'?1.45:key==='education'?.48:0):0
 const q=plan.motion(((study?.[0]??(plan.printing?0:3.8))+shift)*plan.pace)
 m.update({task:plan.printing?{door:0,lid:0}:taskReplay(code,4),q:[q.slice(1,7),q.slice(10,16)],grip:[q[7]*2000,q[16]*2000],z:[plan.low+q[0]*1000,plan.low+q[9]*1000],blocks:plan.parts.map((p,i)=>({pose:[...p.initial,...(p.quat||[1,0,0,0])]}))},1)
 const target=new T.Vector3(0,plan.deck+152*k,467*k)
 cam.position.set(275*k,plan.deck+1710*k,2460*k)
 if(study){
   const [,[x,y,z],offset]=study
   const riser=code==='B06'?plan.pick[1]:['B08','B09','E02'].includes(code)?plan.pick[0]:0
   target.set(x*k,plan.deck+(y+riser)*k,z*k)
   const dir=new T.Vector3(...offset)
   // Look through the open volume of the guarded cell, clear of the door jambs.
   if(key==='industry'&&!['B03','B07','D01','default'].includes(code)){
     const distance=dir.length()
     if(code==='D03')dir.set(490,820,2430)
     if(code==='B04')dir.set(-320,350,2180)
     dir.setLength(distance)
     const scale=Math.min(1,(765-z)/dir.z,(826-Math.sign(dir.x)*x)/Math.abs(dir.x))
     cam.fov=2*Math.atan(Math.tan(cam.fov*Math.PI/360)/scale)*180/Math.PI
     cam.updateProjectionMatrix()
     dir.multiplyScalar(scale)
   }
   cam.position.copy(target).addScaledVector(dir,k)
 }
 if(plan.printing)stationView(plan,cam,{target,update(){}},1)
 cam.lookAt(target)
 renderer.render(scene,cam)
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 return renderer.domElement.toDataURL('image/webp',.87).split(',')[1]
}
