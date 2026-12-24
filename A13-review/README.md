# SophiRobot V2 工位复核记录

本次交付对应本地 [打印工位](http://127.0.0.1:8765/#sim/research/A13_printing)、[分步遥操](http://127.0.0.1:8765/#teleop/research/A13_printing)、[端子表](http://127.0.0.1:8765/#wiring/research/A13_printing)、[供电](http://127.0.0.1:8765/#wiring/research/A13_printing/power) 和 [相机标定](http://127.0.0.1:8765/#wiring/research/A13_printing/vision)。从项目根目录执行 `python3 -m http.server 8765 --bind 127.0.0.1 --directory web` 可重新启动静态预览。

## 先看换板，再看换卷

打开工作台后选择“跟随”，点“开始演示”。在时间轴下方可以直接跳到拉门、取板、立架、装板、开盖、取卷、换卷和关门。跟随视角会按工序切换。需要固定角度时选“换板”或“AMS”。头部和左右腕相机随各自安装坐标系运动，画面由网页合成，MJCF 也内置了相同的三个视点。还未接入真实图像或基于视觉的闭环控制。

![夹爪握住玻璃门竖把手](handle.png)

参考 [MetalBrew A13](https://playground.metalbrew.ai/?scene=A13_printing) 的公开操作说明和完成条件。原站的三维资源当时未完整载入。这里用 SophiRobot V2 的关节链与简化尺寸的封闭式打印机建模，保留固定热床。打印机与 AMS 无外加电动机构。玻璃门及上盖只有被动铰链。板前缘为板件自身的黑色薄边，料卷使用两侧轮缘。未使用物体吸附、焊接约束或根据时间改写物体位姿。

| 步骤 | 操作与核对 |
|---|---|
| 1–2 | 左臂夹住竖把手，沿铰链弧线拉门并退让 |
| 3–4 | 夹住成品板前缘，略抬前缘，带打印件抽出，放稳到桌面托架 |
| 5–7 | 从立架垂直提离空板，翻平，后缘先入床，对齐后挡块再松爪 |
| 8–10 | 右臂捏住 AMS 盖前缘抬盖，夹空卷的两侧轮缘，换入满卷。相邻的半卷留在仓内 |
| 11–12 | 合盖，左爪回握把手关门，核对放稳状态和闭合角 |

![直接从板边取成品](print-final.png)
![立架取空板](upright.png)
![AMS 换入满卷](spool2.png)

[头部](head.png) · [左腕拉门](left.png) · [右腕夹卷](right.png) · [取空卷](empty.png) · [最终状态](end.png) · [障碍停机](guard.png) · [训练与复测](train.png) · [插接](socket.png)

在“键鼠遥操”中可执行一步或连续执行。手动点动会中断引导。操作顺序由预定轨迹生成，MuJoCo 用 2 ms 步长求解接触。夹爪与机构使用简化碰撞体。打印件与成品板算一个刚体，假定板已冷却脱附，旧料丝已退出，门锁已释放。未模拟磁吸剥离、板材形变、穿丝、断丝与送料检测，也未按指定量产机型的 CAD 核验尺寸。

每个物件须在双指接触下离开支撑并抬高超过 22 mm × 机型比例，释放后在目标位置连续放稳 0.24 s。空板额外检查偏心小于 6 mm × 机型比例、倾角小于 2°、偏航小于 4°。玻璃门及上盖须在双指夹持下分别打开超过 1.40 和 1.17 rad，最终闭合误差均小于 0.045 rad。阈值只用于演示。

| 机型 | 自动演示时长 | 分步遥操后空板偏心 | 障碍柱触发 |
|---|---:|---:|---:|
| 科研 | 102.5 s | 0.95 mm | 2.718 s |
| 教学 | 112.8 s | 2.21 mm | 2.986 s |
| 行业 | 96.2 s | 0.82 mm | 2.552 s |
| 康养 | 141.4 s | 1.32 mm | 3.736 s |

以上是固定初态下的仿真结果。康养版中的人体和轮椅为静态代理几何，未测真人交互安全或实机重复精度。

## 仿真库核对范围

本地共 26 项。对照参考站的 11 个应用任务逐项检查可见流程。以下是网页实际验证的范围，未覆盖的工艺不能从抓放成功推断。示教和策略按机型、任务隔离。旧版换板和部分工艺示例的数据仍保留在原浏览器存储中，新版单独保存。

| 场景 | 本地实现与通过条件 | 保留差异 |
|---|---|---|
| [A01 桌面](https://playground.metalbrew.ai/?scene=A01_basic) | 两个自由物块取放入盘 | 平行爪，未接头显或手势 |
| [A03 换向](https://playground.metalbrew.ai/?scene=A03_parcel) | 双件放稳，偏航 90° ±2° | 两件刚体，未建连续弯道和软包 |
| [A04 斜坡](https://playground.metalbrew.ai/?scene=A04_parcel_ramps) | 从停件位跨高度分拣 | 无自动补件和连续斜坡滑行 |
| [A05 爆米花](https://playground.metalbrew.ai/?scene=A05_popcorn) | 两盒各选 10 粒并放稳 | 数量和画面为离散模拟，没有铲取和散粒碰撞 |
| [A07 拼板](https://playground.metalbrew.ai/?scene=A07_tangram) | 两件转腕 30° ±2°，检查落位 | 没有五块异形轮廓的随机嵌合 |
| [A08 面单](https://playground.metalbrew.ai/?scene=A08_shipping_label) | 原位贴标、放置后扫码 | 贴标和扫码为事件，没有裁纸、揭膜和光学识别 |
| [A09 插接](https://playground.metalbrew.ai/?scene=A09_plug_insertion) | 两脚与三脚分别进孔，验中心偏差、偏航、插脚深度和落稳 | 独立断电试件，未建相邻插座、线缆、电接触和插入力曲线 |
| [A10 保温瓶](https://playground.metalbrew.ai/?scene=A10_thermos_filling) | 两瓶各选 290 mL，再旋盖放稳 | 离散装填，无热水、螺纹、漏斗与流体 |
| [A11 配货](https://playground.metalbrew.ai/?scene=A11_supermarket) | 夹起后模拟扫码，再入篮放稳。错品或重复扫码需复位 | 固定两件订单，未建手持扫码枪光路 |
| [A12 咖啡](https://playground.metalbrew.ai/?scene=A12_coffee) | 浓缩、长萃或美式，两杯制作后放稳 | 离散配方，无萃取与溢出模型 |
| [A13 打印](https://playground.metalbrew.ai/?scene=A13_printing) | 四件自由刚体、两个被动铰链、五项终态 | 见上文接触模拟范围 |

| 其他实验 | 实际观察量 |
|---|---|
| B01 关节反馈、B02 多轴控制、B03 周期控制 | 18 轴位置、速度、目标和反相升降 |
| B04 重力补偿、B05 双滑台、B06 末端定位 | 补偿系数、行程与逆运动学微调 |
| B07 抓放、B08 平行夹爪、B09 腕部相机、B10 标记 | 分步取放、夹指开度、合成腕视角、标记坐标真值 |
| C01 标记抓放 | 仿真坐标检查与预设轨迹，未运行视觉识别 |
| D01 关键帧、D02 本地指令、D03 视频 | 插值、固定词表与手工按帧标注 |
| E02 触觉 | 夹指法向接触力，未建阵列式触觉传感器 |

控制实验的自动抓放用于检查基础模型。专用动作在遥操页运行，普通抓放不能证明完成了视觉、触觉或视频模仿实验。训练按相位拟合控制目标，离散动作重新检查接触条件。示例从同一初始位置复测，未做泛化、随机扰动或真实硬件测试。

## 端子与电源选型

[端子接线表](terminal_map.csv) 有 133 条记录，包含线芯、接口、端接与待选回路。[供电清单](power.csv) 有 36 项，末列附手册链接。[筛选 CN3 端子的界面](cn3.png) 可查看左右驱动器针号。样例采用科研机型、Arduino VENTUNO Q、四个外接 PCAN-USB FD、左右各六个达妙关节、两套汇川升降驱动和双腕 D405。其他配置请在网页选板后重新导出。记录跟随主控及端子映射保存在浏览器。

尚未取得实物铭牌、驱动器后缀、插头正反面照片、原厂线束图和实测电流。**不得据候选表直接上电**。夹爪、电源与制动器和隔离输入模块仍需定型。每台垂直轴的负载、导程、减速比和断电防坠条件需要单独复核。交流主回路与安全回路由电气人员按实物图纸完成。软件暂停和普通 GPIO 不能代替硬件急停、限位及安全链。

- [VENTUNO Q](https://docs.arduino.cc/tutorials/ventuno-q/user-manual) 选圆孔 12 V DC、5 A 容量电源。[UNO Q](https://docs.arduino.cc/tutorials/uno-q/power-specification) 选 USB-C 5 V、3 A。树莓派或 Jetson 方案将实时输入交给 UNO Q，电源按实际载板确认。
- 每路外接 [PCAN-USB FD](https://www.peak-system.com/produktcd/Pdf/English/PCAN-USB-FD_UserMan_eng.pdf#page=14) 按经典 CAN 规划。DB9 的 7、2、3 分别对应 CAN_H、CAN_L、参考地。[SV660C 手册](https://idea-tech.in/wp-content/uploads/2020/04/INOVANCE-SV660-SERVO-CANOPEN-MANUAL-CHINESE-20-4-20.pdf) 的 CN3/CN4 使用 1、2、3。RJ45 外形不能当作以太网端口使用。手册给出的 SV660CS2R8I 示例铭牌为单相 AC 200–240 V、输入 4.6 A、三相输出 2.8 A，实际以铭牌为准。
- [达妙 2025 选型手册](https://www.worldrobotconference.com/profile/robot/download/2025/06/30/达妙科技DAMIAO%20-%202025年产品选型手册_20250630192546A441.pdf) 的 24 V 相电流见供电清单。额定和峰值相电流不能直接相加选择直流电源。需在预期姿态、负载、加减速和再生制动工况测量各支路母线电流与峰值持续时间，再核实线径和保护器件。
- 汇川 CN2 使用原厂反馈线。外置 [E6B2-CWZ1X](https://www.ia.omron.com/data_pdf/cat/e6b2-c_ds_e_6_3_csm491.pdf?id=487) 是独立的候选增量编码器，经 [AM26LV32E](https://www.ti.com/product/AM26LV32E) 差分接收后接逻辑输入。程序按 A 相上升沿计数，B 相判向。实物计数/mm 取决于每转脉冲数、减速比和丝杠导程，网页模拟比例不能作为标定值。限位按隔离输出闭合拉低配置，逐路验证正常、动作和断线。
- [HWT905-RS485](https://m.media-amazon.com/images/I/81K9tZvs1hL.pdf#page=12) 选 12 V，资料表列 9 mA。红黑为供电与回线，黄绿为 A、B，按所购版本复核。

## 相机如何配合

两处无需同型号。头部用于找工位、选择目标和初始路径。腕部在接近时看板边、挡块和卷芯，根据夹指遮挡和最小可辨特征确定工作距。固定夹具且重复定位满足余隙时，可省去一部分相机。网页可选无腕相机、单腕或双腕。腕部外观为示意，未将支架与线缆加入碰撞体。

- [Odin1](https://www.manifoldtech.cn/products/odin1/) 激光测距下限 0.2 m，测距精度 ±3 cm（1σ）。[快速启动](https://manifoldtechltd.github.io/wiki/Odin1/assets/pdf/Odin1快速启动.pdf) 采用独立 12 V / 2 A。适合全局感知，精细入孔另做近场验证。
- [D405](https://www.realsenseai.com/products/stereo-depth-camera-d405/) 理想范围 7–50 cm。优先试 15–25 cm。工作距 200 mm、水平视场约 87°、1280 像素宽时，名义视宽约 380 mm，约 0.30 mm/px。这个采样间距不能代表深度精度或最终抓取误差。按深度与 IR 推流功耗 1.55 W 折算约 5 V / 310 mA，每路 USB 需另核峰值和带宽。
- 每台分别标定内参、畸变和深度尺度。固定头部标定到 base_link，两腕分别标定到对应夹具。使用曝光时刻的关节位置和独立升降高度，经 TF 统一坐标。两处视场无需始终重叠，可通过共同标定板完成变换。[OpenCV 手眼标定](https://docs.opencv.org/4.13.0/d9/d0c/group__calib3d.html)
- 在最低和最高取放层、热床四角及料卷轴心，用未参与标定的点检查位置与角度误差。若相对速度为 100 mm/s，时间错位 15 ms 就会引入约 1.5 mm 平移误差。先试停稳再拍，再验证运动中同步。将误差与夹具和物件的最小可用间隙比较。

## 复测及 ROS 2

[ROS 2 Humble 示例](sophi_ros2_ws_research_a13_printing.zip) 包含科研机型 URDF、[MJCF](scene.xml)、关节轨迹、四物体与两个铰链的状态、示教、18 轴模型、接线和相机配置。共 1026 帧、102.5 s。MCAP 记录关节状态，其余轨迹按时间戳存入 data/scene.jsonl。独立载入 MJCF 需使用 home 关键帧和控制器驱动。RViz 显示简化标记。导出包未含图像流或实机标定。

从 web 目录运行下列命令可重复验证。

```sh
npm run test:tasks
npm run test:cloning
npm run test:review
npm run test:hardware
npm run test:playground
npm run test:stations
npm run test:ros
npm run test:wiring
npm run test:physics
npm run test:pick
```

本轮回归覆盖四机型各 26 条物理基线和各 13 条训练复测。打印场景另测分步遥操、六处双指接触、空板翻转、障碍停机与五项验收。Chrome 验证了科研版 A13 的播放、跳转、视角和训练。已检查导出 ZIP 以及离线主机和策略脚本。未启动 ROS 2 图，未向硬件下发指令。
