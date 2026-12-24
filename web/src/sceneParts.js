import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
function mat(color,metalness=.36,roughness=.39){
  return new T.MeshStandardMaterial({color,metalness,roughness})
}
function add(p,o,x=0,y=0,z=0){o.position.set(x,y,z);p.add(o);return o}
function part(p,g,m,...xyz){
  let o=new T.Mesh(g,m);o.castShadow=o.receiveShadow=true;return add(p,o,...xyz)
}
const box=(p,m,x,y,z,w,h,d,r=0)=>part(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),m,x,y,z)
function cyl(p,m,x,y,z,r,h,axis='y',n=32){
  const o=part(p,new T.CylinderGeometry(r,r,h,n),m,x,y,z)
  if(axis==='z') o.rotation.x=Math.PI/2
  if(axis==='x') o.rotation.z=Math.PI/2
  return o
}
export {mat,add,part,box,cyl}
