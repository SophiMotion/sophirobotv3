import {prongs} from './socket.js'
import {mat,box,cyl} from './sceneParts.js'
// In the local gripper frame, x is left, y up and z forward (mm).
// Round vessels use cylindrical collision envelopes. Other pieces use box proxies.
export function toolObject(item,plan,i){
 const c=plan.scene.code,white=mat(0xf5f7fb),ink=mat(0x1a2431),accent=mat(plan.hues[i],.13),steel=mat(0xc2cbd3,.67)
 let refresh=()=>{}
 if(['A12','A05','A10'].includes(c)){
   cyl(item,accent,0,-1,0,33,68)
   cyl(item,white,0,32,0,34,6)
   cyl(item,ink,0,35,0,30,1)
   if(c==='A05'){
     for(let j=0;j<10;j++){
       const angle=j*Math.PI/5
       box(item,white,33*Math.sin(angle),0,33*Math.cos(angle),10,62,2).rotation.y=angle
     }
     const grains=Array.from({length:20},(_,j)=>cyl(item,mat(j%2?0xffd362:0xffedb5),Math.cos(j*2.4)*Math.sqrt(j)*6,36+Math.sin(j)*3,Math.sin(j*2.4)*Math.sqrt(j)*6,6,10))
     refresh=t=>grains.forEach((grain,j)=>grain.visible=j<parseInt(t?.recipe[i]||0,10))
   }else{
     cyl(item,white,0,0,0,33.5,c==='A12'?22:9)
     cyl(item,accent,0,0,34,8,2,'z')
     const cap=cyl(item,steel,0,37,0,33,8)
     const liquid=cyl(item,mat(0x572800),0,36,0,30,1)
     refresh=t=>{
       const choice=t?.recipe[i]
       cap.visible=!!t?.lid[i];liquid.visible=!!choice
       liquid.material.color.set(({浓缩:0x311807,长萃:0x804120,美式:0x552e12,'145 mL':0xb9d9fd,'290 mL':0x90b0c6,'580 mL':0x53d2ee})[choice]||0x572800)
     }
   }
 }else{
   box(item,accent,0,0,0,66,72,78,4)
   if(['A03','A04','A08','A11'].includes(c)){
     if(c==='A11'){
       box(item,white,0,0,0,67,33,79)
       cyl(item,white,-14,37,12,9,5)
       cyl(item,accent,0,0,40,12,1,'z')
     }else{
       box(item,mat(0xb07a46),0,0,0,14,73,79)
       box(item,ink,0,35,0,1,3,78)
     }
     const barcode=[box(item,white,6,37,0,43,1,44)]
     for(let j=-4;j<5;j++)barcode.push(box(item,ink,6+j*4,38,4,1+(j+5)%3,.6,19))
     refresh=t=>barcode.forEach(o=>o.visible=c!=='A08'||!!t?.label[i])
   }
   if(c==='A09'){
     box(item,ink,0,18,0,67,24,79,4)
     for(const [x,y] of prongs(i))box(item,steel,y,-39.5,x,3.5,7,8)
   }
   if(c==='A07')cyl(item,white,0,36,0,29,2,'y',i?4:3)
   if(c==='B10'||c==='C01'){
     box(item,white,0,37,0,54,2,54)
     for(let a=0;a<5;a++)for(let b=0;b<5;b++)
       if(Math.min(a,b,4-a,4-b)===0||(i+a+b*2)%3===1)box(item,ink,(a-2)*9,38,(b-2)*9,9,1,9)
   }
 }
 refresh()
 return refresh
}
export function taskTools(rig,plan){
 const {scene:{code},drop}=plan
 const ink=mat(0x162437),white=mat(0xfcfdff)
 const lamps=[]
 for(let i=0;i<2;i++){
   const s=i?-1:1,y=660+drop[i],x=236.6*s
   if(code==='A07')cyl(rig,white,x,y,487,48,2,'y',i?4:3).rotation.y=plan.turn*Math.PI/180
   if(code==='A09')for(const j of [-1,1])box(rig,ink,x+14*j,y,487,11,2,31)
   if(['A10','A12','A05'].includes(code)){
     for(const j of [-1,1])cyl(rig,ink,665*s+73*j,888,725,10,6,'z')
     for(let j=-4;j<=4;j++)box(rig,ink,665*s+j*11,752,720,4,45,4)
   }
   if(code==='A08'||code==='A11')lamps.push(box(rig,mat(0xe6573c),x,y+40,606,114,12,6))
 }
 return t=>{
   lamps.forEach((o,i)=>o.material.color.set(t?.scan[i]?0x20e193:0xe6573c))
 }
}
