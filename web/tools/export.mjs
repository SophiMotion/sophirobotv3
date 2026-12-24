// Serialize exactly the displayed Three assembly, including all repeated chain links.
// node build/export.cjs <scratch directory>
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {drawing} from '../src/interface'
import path from 'node:path'
import * as T from 'three'
import {machine} from '../src/machine'
import {init,P,plans,setHeight,exportState} from '../src/params'
const build=process.argv[2]||'build'
for(const plan of plans)checkAndExport(plan)
function checkAndExport(plan){
  const dir=path.join(build,plan.id)
  fs.mkdirSync(dir,{recursive:true})
  const scene=new T.Scene(), m=machine(scene,plan)
  fs.writeFileSync(path.join(dir,'SophiRobot-P03-'+plan.id+'-mount.svg'),drawing(plan))
  // Registration checks only. These do not attempt a collision or safety analysis.
  const near=(x,v)=>assert(Math.abs(x-v)<.05,`${x} differs from ${v} mm`)
  assert.equal(m.core.children.length,51)
  const ext=new T.Box3().setFromObject(m.core,true).getSize(new T.Vector3())
  ;[ext.z,ext.x,ext.y].forEach((v,i)=>near(v,P.base[i]))
  const heights=[P.low,(P.high+P.low)/2,P.high]
  for(const l of heights)for(const r of heights){
    const z=[l,r], state={...init,z}
    m.update(state)
    scene.updateMatrixWorld(true)
    for(const [i,{arm,bracket,fasteners,mount}] of m.both.entries()){
      const s=i?-1:1
      const elbow=new T.Box3().setFromObject(mount.getObjectByName('Cable return elbow'),true)
      near(elbow.min.z,P.mastZ-240)
      near(elbow.max.z,P.mastZ-96)
      near(elbow.getCenter(new T.Vector3()).y,z[i])
      const pos=arm.getWorldPosition(new T.Vector3())
      near(pos.x,s*plan.faceX);near(pos.y,z[i]);near(pos.z,P.mastZ)
      near(mount.position.y,z[i])
      near(pos.distanceTo(new T.Vector3(...exportState(state,plan).arms[i].base)),0)
      const base=arm.getObjectByName('base_link').children.find(o=>o.isMesh)
      const b=new T.Box3().setFromObject(base,true)
      near(s>0?b.min.x:b.max.x,pos.x);near(b.max.z-b.min.z,200);near(b.max.y-b.min.y,140)
      const normal=new T.Vector3(-s,0,0)
      for(const [u,v] of [[0,0],[-90,60],[90,60],[-90,-60],[90,-60]]){
        const origin=pos.clone().add(new T.Vector3(75*s,u,v))
        const hits=new T.Raycaster(origin,normal).intersectObjects(bracket.children.filter(o=>o.isMesh),false)
        assert(hits.length)
        near(hits[0].point.x,pos.x)
      }
      near(fasteners.getWorldPosition(new T.Vector3()).distanceTo(pos),0)
      const tip=arm.getObjectByName('gripper_end_frame').getWorldPosition(new T.Vector3())
      assert(tip.y<pos.y-770&&Math.abs(tip.z-pos.z)<2&&Math.abs(tip.x)>P.base[1]/2)
    }
  }
  for(const i of [0,1]){
    const solo=setHeight(init,i,P.low)
    assert.equal(solo.z[1-i],init.z[1-i])
    assert.deepEqual(setHeight({...solo,sync:true},i,P.high).z.map((v,j)=>v-solo.z[j]),[P.high-init.z[0],P.high-init.z[1]])
  }
  let ground=Infinity,lateral=Infinity
  for(const grip of [0,100])for(const turn of [0,30,60,90])for(const extend of [0,50,100]){
    const pair=x=>[x,x]
    m.update({z:pair(P.low),turn:pair(turn),extend:pair(extend),grip:pair(grip)})
    scene.updateMatrixWorld(true)
    for(const {arm} of m.both){
      const tip=arm.getObjectByName('gripper_end_frame').getWorldPosition(new T.Vector3())
      if(turn===90&&extend===0)assert(tip.z>P.mastZ+770)
      const bounds=new T.Box3().setFromObject(arm,true)
      ground=Math.min(ground,bounds.min.y)
      arm.traverse(o=>{
        if(!o.isMesh)return
        const box=new T.Box3().setFromObject(o,true)
        if(box.min.y<=260)lateral=Math.min(lateral,Math.min(Math.abs(box.min.x),Math.abs(box.max.x))-P.skin[1]/2)
      })
    }
  }
  console.log(plan.id,'min floor, skirt lateral gap (sampled mm):',ground,lateral)
  assert(ground>0&&lateral>0)
  for(const leg of [0,1]){
    m.update({...init,leg,apart:0},3)
    scene.updateMatrixWorld(true)
    const a=m.both[leg].arm.matrixWorld.clone()
    m.update({...init,leg,apart:100},3)
    scene.updateMatrixWorld(true)
    near(m.both[leg].arm.matrixWorld.elements[12]-a.elements[12],(leg?-1:1)*247)
    near(m.both[leg].arm.matrixWorld.elements[13],a.elements[13])
    near(m.both[leg].arm.matrixWorld.elements[14],a.elements[14])
    assert(!m.both[1-leg].mount.visible)
    m.update(init)
    scene.updateMatrixWorld(true)
    assert(a.equals(m.both[leg].arm.matrixWorld))
  }
  console.log('Checked 9 paired heights, both assembled poses and CAD outlines.')
  for(const [name,mode] of [['robot',0],['rear',0],['assembly',3],['base',0],['lift',2]]){
    const pose=name==='rear'||name==='lift'?{...init,z:[1380,960]}:init
    m.update({...pose,leg:0,apart:100},mode)
    if(name==='base'&&plan.id==='B') continue
    const root=name==='base'?m.core:m.root
    if(name==='base') for(const o of m.core.children) o.visible=!['lid','blue','end'].includes(o.userData.partRole)
    scene.updateMatrixWorld(true)
    const dest=path.join(dir,name), fd=fs.openSync(dest+'.bin','w')
    const parts=[]
    const put=array=>fs.writeSync(fd,new Uint8Array(array.buffer,array.byteOffset,array.byteLength))
    root.traverseVisible(o=>{
      if(!o.isMesh) return
      for(let j=0;j<(o.isInstancedMesh?o.count:1);j++){
        const w=o.matrixWorld.clone()
        if(o.isInstancedMesh){const instance=new T.Matrix4();o.getMatrixAt(j,instance);w.multiply(instance)}
        const g=o.geometry.clone().applyMatrix4(w), {position:p,normal:n}=g.attributes
        const xyz=new Float32Array(p.count*3), norms=new Float32Array(p.count*3)
        for(let i=0;i<p.count;i++){
          xyz.set([p.getX(i)/1000,-p.getZ(i)/1000,p.getY(i)/1000],3*i)
          norms.set([n.getX(i),-n.getZ(i),n.getY(i)],3*i)
        }
        let tris=g.index?new Uint32Array(g.index.array):Uint32Array.from({length:p.count},(_,i)=>i)
        if(w.determinant()<0)for(let i=0;i<tris.length;i+=3){const t=tris[i];tris[i]=tris[i+1];tris[i+1]=t}
        put(xyz);put(norms);put(tris)
        parts.push([o.name||o.parent.name||'component',p.count,tris.length,o.material.color.toArray(),o.material.roughness,o.material.metalness])
        g.dispose()
      }
    })
    fs.closeSync(fd)
    fs.writeFileSync(dest+'.json',JSON.stringify({parts,pose,version:P.version,plan}))
    console.log(name,parts.length,parts.reduce((a,b)=>a+b[2],0)/3,'triangles')
  }

}
