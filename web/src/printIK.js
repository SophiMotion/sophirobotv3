// Analytic inverse for the side-mounted V2 arm. Positions in the unscaled
// workcell (mm). f points out of the palm and g follows the closing axis.
const {PI,sin,cos,atan2,acos,asin,hypot}=Math
const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
const sum=(a,b,r=1)=>a.map((x,i)=>x+r*b[i])
const unit=a=>a.map(v=>v/hypot(...a))
const wrap=x=>atan2(sin(x),cos(x))
export function solve(i,pos,F,G,theta=-PI/2,elbow=0){
 const s=i?-1:1,A=[-sin(theta),0,-s*cos(theta)],B=[0,-s,0],C=[-cos(theta),0,s*sin(theta)]
 const j5=asin(-dot(F,C)),U=unit(sum(F,C,sin(j5))),u=atan2(dot(U,B),dot(U,A))
 const V=sum(B.map(v=>v*cos(u)),A,-sin(u)),Y=sum(U.map(v=>-v*sin(j5)),C,-cos(j5))
 const j6=atan2(dot(G,V),dot(G,Y))
 const p=sum(sum(sum(sum(sum(pos,[-42+.98683,s*(200+75+70),840+s*.34283],-1),F,-202.71),U,-87),A,-20.343),C,-.987)
 const h=dot(p,C)/C[2],r=sum(p,[0,0,-h]),x=dot(r,A),y=dot(r,B)
 const L=236,R=hypot(228,72.746)
 const phi=acos((L*L+R*R-x*x-y*y)/(2*L*R))
 const delta=elbow?phi-2*PI:-phi
 const a=wrap(atan2(y,x)-atan2(R*sin(delta),R*cos(delta)-L))
 const b=delta+atan2(72.746,228)
 return [h,i?wrap(theta+PI):theta,-a,b,wrap(u-a-b),j5,j6]
}
export const valid=q=>q.every((v,j)=>v>=[0,-2.8,-3.14,-3.14,-1.79,-1.57,-3.14][j]&&v<=[600,2.8,0,0,1.69,1.57,3.14][j])

