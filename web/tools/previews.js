// Run in a browser bundled with esbuild. One fixed camera and local assets only.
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
window.models=stations.flatMap(({key})=>scenes.filter(s=>s.group==='A'||s.group==='C'||s.code==='B10').map(({id,code})=>[key,id,code]))
window.draw=(key,id)=>{
 const plan=stationFor(key,scenes.find(s=>s.id===id)),k=plan.scale
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(23,612/336,5,20000)
 scene.background=new T.Color(0xe5ebf3);scene.environment=env.texture;scene.environmentIntensity=.65
 const sun=new T.DirectionalLight(0xfffdfa,2.15)
 sun.position.set(-1600,2200,1700)
 scene.add(sun,new T.HemisphereLight(0xecf6ff,0xabc5ff,.68))
 const m=stationModel(scene,plan)
 const q=plan.motion((plan.printing?0:3.8)*plan.pace)
 m.update({task:plan.printing?{door:0,lid:0}:taskReplay(plan.scene.code,4),q:[q.slice(1,7),q.slice(10,16)],grip:[q[7]*2000,q[16]*2000],z:[plan.low+q[0]*1000,plan.low+q[9]*1000],blocks:plan.parts.map((p,i)=>({pose:[...p.initial,...(p.quat||[1,0,0,0])]}))},1)
 const target=new T.Vector3(0,plan.deck+152*k,467*k)
 cam.position.set(275*k,plan.deck+1710*k,2460*k)
 if(plan.printing)stationView(plan,cam,{target,update(){}},1)
 cam.lookAt(target)
 renderer.render(scene,cam)
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 return renderer.domElement.toDataURL('image/webp',.87).split(',')[1]
}
