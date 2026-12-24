// Unpowered fit coupons. Millimetres in fixture coordinates. Neither a mains
// connector standard nor a force-qualified insertion model.
export const prongs=i=>[[-12,-15],[-12,15],...(i?[[14,0]]:[])]
export function socketFace(world,name,kind,i,x,y,z,color){
 let n=0
 const tile=(a,b,c,d)=>{
   const id=name+(n?'_tile'+n:'')
   n++
   world(id,kind,[x+(a+b)/2,y+(c+d)/2,z-4.5],[b-a,d-c,9],color)
 }
 // Leave openings in the contact manifold. A solid box with a decal would
 // incorrectly register seating before the pins entered the receptacle.
 tile(-74,-23,-61,61)
 tile(-23,-1,-61,-23)
 tile(-23,-1,-7,7)
 tile(-23,-1,23,61)
 if(i){
   tile(-1,3,-61,61)
   tile(3,25,-61,-8)
   tile(3,25,8,61)
   tile(25,74,-61,61)
 }else tile(-1,74,-61,61)
}
export function socketPins(i,k){
 return prongs(i).map(([x,y],j)=>'<geom name="prong'+i+'_'+j+'" type="box" pos="'+[x,y,-39.5].map(v=>v*k/1000).join(' ')+'" size="'+[4,1.75,3.5].map(v=>v*k/1000).join(' ')+'" mass="'+.001*k**3+'"/>').join('')
}
export function depthMM(plan,b,i){
 const [x,y,z,w,qx,qy,qz]=b.pose,k=plan.scale
 return Math.min(...prongs(i).map(([px,py])=>{
   const tip=z*1000+k*(2*(qx*qz-w*qy)*px+2*(qy*qz+w*qx)*py-43*(1-2*(qx*qx+qy*qy)))
   return 1000*plan.parts[i].place[2]+9*k-tip
 }))
}
