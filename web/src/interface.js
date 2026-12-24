import {P} from './params.js'

// Side elevation and plan section. All lengths in mm. Left and right are mirrored.
function dim(a,b,y,from,caption){
  return `<g class="dim"><path d="M${a} ${from} V${y} M${b} ${from} V${y}" class="ext"/>
    <path d="M${a} ${y} H${b} M${a+3} ${y-3} l-6 6 M${b+3} ${y-3} l-6 6"/>
    <text x="${(a+b)/2}" y="${y-5}">${caption}</text></g>`
}
function vertical(a,b,x,from,caption){
  return `<g class="dim"><path class="ext" d="M${from} ${a} H${x} M${from} ${b} H${x}"/>
    <path d="M${x} ${a} V${b} M${x+3} ${a-3} l-6 6 M${x+3} ${b-3} l-6 6"/>
    <text transform="translate(${x-5} ${(a+b)/2}) rotate(-90)">${caption}</text></g>`
}
function slot(x,y,dir){
  return `<g transform="translate(${x} ${y}) scale(${dir} 1)">
    <path d="M-16 -5 H0 a5 5 0 0 1 0 10 H-16" fill="#dce5ff" stroke="#4d627f"/>
    <circle r="11" stroke="#163ffa" stroke-dasharray="2 2" fill="none"/>
    <circle r="4" fill="#163ffa"/><path d="M-13 0H13 M0 -13V13" stroke="#163ffa" stroke-width=".6"/>
  </g>`
}
export function drawing(plan){
  const [w,h,t]=plan.plate,[px,py]=P.slotPitch
  const cx=150,cy=177,x1=cx-px/2,x2=cx+px/2,y1=cy-py/2,y2=cy+py/2
  const origin=36,rail=origin+plan.railX,slide=origin+plan.slideX,face=origin+plan.faceX
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 776" width="900" height="1940" role="img">
  <title>P03-${plan.id}　${plan.adapter} · 单位毫米</title>
  <style>
  text{font-family:Arial,'PingFang SC','Microsoft YaHei',sans-serif;fill:#152236;font-size:12px}
  .section{font-weight:700;font-size:14px}.small{font-size:11px;fill:#384962}
  .dim{stroke:#2549d8;stroke-width:.8;fill:none}.ext{stroke-width:.6;stroke:#839ac9;stroke-dasharray:4 2}
  .dim text{stroke:none;fill:#2549d8;text-anchor:middle;font-weight:600}
  .metal{stroke:#4d627f;fill:#e1e7ef}.bracket{stroke:#2549d8;fill:#dce5ff}
  </style>
  <rect width="360" height="776" fill="#f6f8fc"/>
  <text x="17" y="28" class="section">01　${plan.adapter} · 外侧视图</text>
  <text x="343" y="28" text-anchor="end" class="small">P03-${plan.id}　/　mm</text>
  <rect x="${cx-w/2}" y="${cy-h/2}" width="${w}" height="${h}" rx="8" class="bracket"/>
  <rect x="${cx-100}" y="${cy-70}" width="200" height="140" rx="5" fill="#fff" stroke="#4d627f"/>
  <path d="M50 ${y1-5} v10 M50 ${y2-5} v10 M250 ${y1-5} v10 M250 ${y2-5} v10" stroke="#dce5ff" stroke-width="2"/>
  ${slot(x1,y1,1)}${slot(x2,y1,-1)}${slot(x1,y2,1)}${slot(x2,y2,-1)}
  ${dim(cx-w/2,cx+w/2,59,cy-h/2,w)}
  ${dim(x1,x2,301,y2,'≈ '+px)}
  ${vertical(y1,y2,297,x2,'≈ '+py)}
  ${vertical(cy-h/2,cy+h/2,333,cx+w/2,h)}
  <text x="150" y="169" text-anchor="middle">原装底板</text>
  <text x="150" y="188" text-anchor="middle">200 × 140</text>
  <text x="150" y="232" text-anchor="middle" class="small">下垂方向 ↓</text>
  <text x="18" y="327" class="small">蓝点为压紧中心，虚线圆为垫圈外缘。槽位取自显示网格。</text>
  <text x="18" y="346" class="small">转接板厚 ${t}，底板居中，前后各余 ${(w-200)/2}，上下各余 ${(h-140)/2}。</text>
  <path stroke="#c6d1e0" d="M17 364H343"/>
  <text x="17" y="391" class="section">02　左肩俯视剖面 · 右肩镜像</text>
  <rect x="36" y="456" width="${plan.railX}" height="200" class="metal"/>
  <text x="48" y="530">柱体</text>
  ${[-1,1].map(k=>`<rect x="${rail}" y="${556+k*plan.railPitch/2-11}" width="22" height="22" class="metal"/><rect x="${rail+22}" y="${556+k*plan.railPitch/2-19}" width="26" height="38" fill="#8da0b9"/>`).join('')}
  <rect x="${slide}" y="459" width="16" height="194" class="metal"/>
  ${plan.neck?`<rect x="${slide+16}" y="518" width="${plan.neck}" height="76" class="bracket"/>
    <path d="M183 451V515 M183 597V661" stroke="#53667c" stroke-width="6"/>
    <text x="171" y="686" class="small">侧罩</text>`:''}
  <rect x="${face-t}" y="${556-w/2}" width="${t}" height="${w}" class="bracket"/>
  <rect x="${face}" y="456" width="10" height="200" fill="white" stroke="#4d627f"/>
  <rect x="${face+10}" y="504" width="59" height="104" rx="5" class="metal"/>
  <path d="M36 436V716 M20 556H337" stroke="#70819a" stroke-width=".8" stroke-dasharray="6 3"/>
  <path d="M337 556l-7 -4v8Z" fill="#2549d8"/>
  <text x="335" y="546" text-anchor="end">J1 向外</text>
  ${dim(origin,face,427,446,plan.faceX+' · 侧装面')}
  ${dim(rail,face,712,665,plan.faceX-plan.railX)}
  <text x="28" y="688" class="small">中线</text>
  <text x="280" y="655" class="small">底板 10</text><path d="M${face+5} 643L276 651" stroke="#53667c"/>
  <text x="18" y="738" class="small">导轨基面到侧装面　48 + 16${plan.neck?' + '+plan.neck:''} + ${t} = ${plan.faceX-plan.railX}</text>
  <text x="18" y="758" class="small">省略驱动、紧固件及部分外壳，仅供评审，不作加工图。</text>
</svg>`
}
