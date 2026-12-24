// P03. Millimetres. Positive X is robot left, Y up, Z forward.
export const P=Object.freeze({
  version:'SophiRobot V2 / P03',base:[810,610,205],skin:[852,630,258],beamX:280,mastZ:-42,
  railBottom:660,railTop:1620,slide:240,slideDepth:194,slideThickness:16,
  slotPitch:[170,90],low:840,high:1440,bridge:1680,height:1830,
  rated:2.5,goal:5,mass:6.7,carriageMass:9
})
export const plans=[
  {id:'A',name:'外置丝杆',mastWidth:256,railX:128,railPitch:112,driveX:158,lead:5,
    neck:0,plate:[224,204,16],adapter:'直装转接板'},
  {id:'B',name:'内藏同步带',mastWidth:300,railX:78,railPitch:136,driveX:108,pulleyRadius:24,
    neck:36,plate:[232,196,22],adapter:'穿槽法兰座'}
].map(p=>{
  const slideX=p.railX+48, faceX=slideX+P.slideThickness+p.neck+p.plate[2]
  return Object.freeze({...p,slideX,faceX})
})
export const poses=[[1380,960],[1380,1380],[960,1380]]
export const hanging={extend:[0,0],turn:[0,0]}
export const init={z:[...poses[1]],...hanging,grip:[22,22],sync:false}
export function angles(a,i){
  // Opposite wall normals. J1 swings both hands forward, J2-4 bend outwards.
  const d=a.extend[i]/100
  return [(i?1:-1)*a.turn[i]*Math.PI/180,-3.025+1.04*d,-2.89+.91*d,-.135-.23*d,0,Math.PI/2]
}
export function setHeight(a,i,v){
  const z=[...a.z], other=1-i
  const clamp=(x,l,h)=>Math.min(h,Math.max(l,x))
  let dy=clamp(v,P.low,P.high)-z[i]
  if (a.sync){
    dy=clamp(dy,P.low-z[other],P.high-z[other])
    z[other]+=dy
  }
  z[i]+=dy
  return {...a,z}
}
export function exportState(a,plan){
  return {version:P.version,source:'kinematic-preview',plan,units:{height:'mm from floor',q:'rad',opening:'percent'},
    axes:'X left, Y up, Z forward',params:P,arms:['left','right'].map((side,i)=>{
      const s=i?-1:1
      return {side,z:a.z[i],travel:a.z[i]-P.low,base:[s*plan.faceX,a.z[i],P.mastZ],
        baseNormal:[s,0,0],baseForward:[0,-1,0],q:angles(a,i),opening:a.grip[i]}
    })}
}
