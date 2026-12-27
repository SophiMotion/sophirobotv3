// Public task IDs stay stable for saved links. All assets and controls are local.
export const groups=[['A','应用场景'],['B','基础控制'],['C','视觉引导'],['D','动作编排'],['E','触觉感知']]
const rows=[
 ['A01_basic','双臂桌面操作','分别抓起两块教具，放入同色料盘。','双臂分拣','蓝色教具 橙色教具',[128,20,0,90]],
 ['A03_parcel','包裹换向','抓取后将包裹转动 90°，核对面单朝向。','转台收件','纸箱 快递包',[50,50,18,18]],
 ['A04_parcel_ramps','高低台快递分拣','从两条滑道末端取件，送到不同高度的收集筐。','滑道分拣','大件 小件',[158,98,12,76]],
 ['A05_popcorn','爆米花装盒','每盒定量 10 粒，再把两盒爆米花送到取餐台。','定量出餐','红条杯 蓝条杯',[30,30,48,48]],
 ['A07_tangram','几何拼板','旋转两块带图案的拼板，对齐目标底纹。','拼板对位','三角拼板 菱形拼板',[20,0,0,0]],
 ['A08_shipping_label','面单与扫码','给取件位的包裹贴标，送至扫码台读码。','面单复核','纸箱 信封盒',[75,35,55,55]],
 ['A09_plug_insertion','插头对位','对齐两个接插件，监测中心偏差和落座深度。','插座对准','两脚接头 三脚接头',[12,15,52,52]],
 ['A10_thermos_filling','保温瓶灌装','每瓶容量 580 mL，目标 290 mL。装好瓶盖后移至托盘。','灌装转运','左保温瓶 右保温瓶',[24,24,12,12]],
 ['A11_supermarket','超市订单配货','逐件夹起并扫码，核对成功后再放入购物篮。','订单核对','巧克力 蜡笔',[90,5,12,12]],
 ['A12_coffee','咖啡制作','选择配方，在出杯位接好饮品后送入取餐盘。','咖啡出杯','左咖啡杯 右咖啡杯',[62,62,0,0]],
 ['A13_printing','3D 打印上下料','左爪拉开玻璃门，从板边取出成品板，翻平立架空板装回热床。右爪开盖换卷，最后合盖关门。','换板与换卷','打印板 料卷',[10,86,40,15]],
 ['B01_feedback','关节反馈','读取 18 轴实测位置和速度，对照控制目标。'],
 ['B02_joints','多轴控制','调整单关节或让两臂同步运动。'],
 ['B03_loop','周期控制','调节振幅周期，观察双滑台反相运动。'],
 ['B04_dynamics','重力补偿','改变重力补偿比例，观察滑台和关节的下沉。'],
 ['B05_lift','双滑台控制','单独升降，或同步调整到指定高度。'],
 ['B06_pose','末端定位','读出末端坐标，沿三个方向做逆运动学微调。'],
 ['B07_motion','抓放序列','按步骤完成抓放，或连续运行所选手臂。'],
 ['B08_hand','平行夹爪','开合四根夹指，核对左右接触状态。'],
 ['B09_camera','腕部相机','切换左右腕相机，对比全景和俯视图。'],
 ['B10_tags','标记定位','用仿真真值读取带标记物块的坐标与距离。','坐标测量','标记01 标记02'],
 ['C01_tag_pick','标记引导抓放','读取标记坐标，在取件位对准后执行抓放。','标记分拣','标记01 标记02',[45,110,18,0]],
 ['D01_motion_generation','关键帧编排','记录双臂姿态，按时间插值并在物理场景中试跑。'],
 ['D02_roboapi','本地指令控制','用中文短指令操作双臂、滑台和夹爪。'],
 ['D03_video_imitation','视频辅助示教','打开本机视频，按画面手工标注姿态并回放。'],
 ['E02_palm_sensor','夹指触觉','查看两对夹指与工件的法向接触力。']
]
export const scenes=rows.map(([id,name,description,goal,items,levels])=>({
 id,name,description,goal,items:items?.split(' '),levels,group:id[0],code:id.split('_')[0]
}))
export const scenePreview=(key,scene)=>'./assets/scenes/'+key+'-'+(scene?.code||'default')+'.webp'
export const getScene=id=>scenes.find(s=>s.id===id)
export const scope=p=>p.key+(p.scene?'/'+p.scene.id.toLowerCase():'')
export function readLibrary(hash){
 const [,id,station]=hash.split('/'),scene=getScene(id)
 return {scene,station,group:scene?.group||groups.find(([key])=>key===id)?.[0]||'A'}
}
export function taskFixtures(code,box,d){
 const dark=0x25384e,steel=0x9eb4c3,white=0xf0f5fa,accent=d.accent
 let n=0
 function add(x,y,h,w,l,t,c=dark,r=4){box('task_'+code+'_'+n++,'task',[x,y,650+h],[w,l,t],c,r)}
 if(code==='A03'||code==='A04'){
   for(const i of [0,1]){
     const h=d.pick[i],s=i?-1:1
     add(643,s*583,h/2,146,218,h,dark)
     for(let k=0;k<6;k++)add(582+k*24,s*583,h+1+(code==='A04'?k*9:0),21,200,11,steel)
     for(const j of [-1,1])add(637,s*583+j*105,h+20,161,12,50,accent)
   }
 }
 if(['A05','A10','A12'].includes(code)){
   for(const sign of [-1,1]){
     const color=code==='A12'?0xb46a39:code==='A05'?0xe34e3b:0x0aa699
     add(666,sign*665,134,110,160,268,color,15)
     add(661,sign*665,250,136,166,58,dark,12)
     add(655,sign*665,285,114,151,15,steel)
     add(596,sign*665,207,34,66,39,dark)
     add(651,sign*665,112,132,142,90,white)
     add(723,sign*665,240,5,100,27,0x7bf4d1)
   }
 }
 if(['A08','A11','C01','B10'].includes(code)){
   add(659,0,16,132,148,32,dark)
   add(676,0,117,52,56,198,steel)
   add(648,0,205,143,116,60,dark,12)
   add(573,0,206,12,82,10,0x40efda)
 }
 if(code==='A09'||code==='A07'){
   for(let i=0;i<2;i++)for(const s of [-1,1]){
     add(487,(i?-1:1)*236.6+s*(code==='A09'?51:65),d.drop[i]+19,124,10,20,code==='A09'?dark:white,2)
   }
 }
}

