# SophiRobot V2 · P03 工作台接入说明

打开 [pick.html](./pick.html) 直接离线播放 B 方案抓取演示。也可打开 index.html，在「整机设计」选 A 或 B，进入「工作台」。Arduino Q 程序固定使用方案 B，USB 串口和 ROS 2 沿用浏览时的方案。USB 工作台由本机服务保持连接，串口和 ROS 订阅随面板关闭。需要长时间连续采集时，请在上位机记录原始数据。

点击工作台右上角的[工作台介绍](./index.html#roadmap)，按结构验证、样机联调、在线仿真和端侧部署查看研发流程。点击「机型总览」浏览四种应用。也可点击工作台左上角的机型图片，选择四款机型之一并保留当前场景。

| 入口 | 数据与操作 | 无设备时 |
| --- | --- | --- |
| MuJoCo 仿真 | B 方案运行 18 轴机器人与两个自由物块，导出 MJCF | 离线可用 |
| [I/O 接线](./index.html#wiring) | 按板型接线、生成程序、联动方案 B、注入限位与掉线故障 | 离线可用 |
| 编程与烧录 → Arduino Q | 编辑、选择 I/O、编译和 USB 部署 | 可本地编译 |
| 主板控制 → Arduino Q | 配对、运行、暂停、复位、同步 MuJoCo | 显示离线预览 |
| 主板控制 → USB 串口 | Web Serial 读状态、单次点动和停止请求 | 选择「本地回环测试」 |
| 编程与烧录 → ESP32 烧录 | ESP32 可执行镜像、地址、板型检测、写入和读回 | 只能检查文件与地址 |
| ROS 2 | rosbridge 只读订阅和 rosapi 话题查询 | 回放取放全过程或手动调节最近 10 秒，导出 JointState JSONL |

## MuJoCo 仿真库

[复核记录、接线与供电清单](../A13-review/README.md) · [换板与换卷](./index.html#sim/research/A13_printing) · [端子接线表](./index.html#wiring/research/A13_printing) · [相机与标定](./index.html#wiring/research/A13_printing/vision)

打印场景使用四个自由刚体、两个被动铰链和固定热床。左爪拉开玻璃门，从板边取板、从立架取空板翻平装回。右爪抬盖换卷，保留半卷。仿真页提供跟随、头部和左右腕视角，遥操页可分 12 步运行。未模拟门锁、磁吸剥离、退丝或穿丝。

从[本地仿真库](./index.html#playground)选择科研、教学、行业或康养机型。点击工作台顶部「仿真场景」打开 26 个场景的缩略图，按分类筛选或输入名称和编号搜索。选择图片后直接进入当前机型的 MuJoCo 仿真，点击「机型默认任务」回到该机型原始工位。从通用工作台选择场景时默认使用科研平台。遥操、示教、训练和部署沿用同一机型与场景。更换任务前先保存示教。

- [包裹换向](./index.html#sim/industry/A03_parcel)在转运过程中转腕 90°。[几何拼板](./index.html#sim/education/A07_tangram)转腕 30°。插头对位按中心偏差与落座高度测量，未模拟电极插拔。
- [咖啡制作](./index.html#teleop/research/A12_coffee)可在原位选配方，单臂抓放后切换手臂。杯瓶采用圆柱碰撞体，插头和打印工装采用组合碰撞体。灌装、爆米花、贴标与扫码用离散状态，未模拟流体、散粒或光学扫码。滑道从末端停位开始。所有场景都支持双臂运动、碰撞暂停、接触点与物体状态采集。
- 其余 15 个实验可从仿真库进入。标签实验使用仿真位姿，触觉为两侧四根夹指的法向接触力。动作工坊支持姿态插值、固定词表的本地中文指令和按视频时间手工标注。视频只在浏览器打开。各场景均使用 SophiRobot V2 平行夹爪。

### 采集与训练

1. 在仿真或遥操页运行后点击「保存示教」，保存从复位到当前时间的关节状态、目标、物体位姿、设备状态与接触力。在「采集训练」也可直接采集完整示例。额外障碍、碰撞或少于 5 帧的示教无法训练，仍可从部署页导出当前轨迹检查。
2. 同一浏览器的 IndexedDB 按机型与任务保存，每组最多 20 段。请导出示教集另行备份，清除站点数据可能导致记录丢失。勾选同起点、同步骤的示教后点击「训练并复测」。改变示教集后需重新训练，改变硬件后需用新配置复测。
3. 浏览器用线性样条最小二乘拟合归一化时间到 18 个执行器目标的映射，带相邻节点平滑项。误差是训练集拟合误差。模型在独立的 MuJoCo 实例上开环推理，打印任务记录两个被动铰链角度作为反馈，离散设备操作按示教时间触发并复核接触条件。抓放复测按各场景评估，未学习视觉和外力。未验证不同起始布局下的泛化。
4. 训练后「本地部署」默认选择模型复测轨迹。模型、示教集和离线预览脚本随 MuJoCo 工程导出。策略目标使用独立的 policy/joint_states 话题，物理反馈回放使用 replay/joint_states。网页 ROS 2 页可选择对应话题，未启用电机输出。

### 主控与品牌选型

在[品牌选型](./index.html#wiring/research/A13_printing/parts)点击右侧主控、下位机或设备图片查看型号、供电、电流口径、通信接口和规格资料。主控支持按品牌筛选或输入型号和接口搜索。切换主控时读取当前机型在该主控下保存的配置。达妙关节在左臂或右臂表格中逐轴选择。

在[拖拽配线](./index.html#wiring/research/A13_printing/graph)也可以点击主控、下位机和各设备换型。选择后自动更新线芯、端子表和供电表。切换三线 NPN 和干接点时会改变线数，切换汇川 CANopen 与 STEP / DIR 时会改变端口。B601-RS 使用独立的 [48 V 配套电源](https://files.seeedstudio.com/Bazaar/product_pdf/100054289.pdf#page=3)，电源容量与手臂负载电流要分开核算。

「查看程序」显示当前配置生成的 `io_config.h`，ESP32-S3 还可下载 `sophi_motion.ino`。双臂必需的设备或接线缺失、引脚冲突时会提示位置并暂停生成。程序包含选型参数、输入读取与控制目标映射。相机和 IMU 由主机处理，改选设备不会烧录主板或使能电机。详见[选型图源](./licenses/hardware-sources.txt)，系列图和模组图已单独标注。

在 [I/O 接线](./index.html#wiring/research/A12_coffee) 切换主控。Arduino UNO Q、VENTUNO Q 使用板载 MCU。[树莓派 5](https://www.raspberrypi.com/products/raspberry-pi-5/) 和 [Jetson](https://developer.nvidia.com/embedded/jetpack-archive) 方案默认采用 SophiMotion ESP32-S3 原型下位机，保留独立 UNO Q 可选。双臂和 CANopen 升降走上位机 USB-CAN。Nano 和 Xavier NX 规划外部 ROS 主机，Orin Nano、Orin NX、AGX Orin 规划 JetPack 6 与 Humble。Jetson 载板型号、USB 扩展和平台驱动须独立核对。板型切换不会安装系统或驱动。

- 双臂默认使用达妙 CAN，六个旋转轴逐轴选择，第七节点预留夹爪。按[达妙 2025 选型手册](https://www.worldrobotconference.com/profile/robot/download/2025/06/30/达妙科技DAMIAO%20-%202025年产品选型手册_20250630192546A441.pdf)的 24 V 规格估算。与[现售版本](https://www.mdmbot.com/index.php?c=category&id=2)可能不同，需核对后缀、电压、固件、主站反馈 ID 和通信模式。建议型号只比较表列范围，未计换型对机械结构和质量分布的影响。
- 选型页按当前机型和场景独立跑一遍示例，500 Hz 读取位置伺服力矩与重力补偿，计算 RMS、峰值和最高转速。额外载荷用最大重力力臂作保守静态叠加。周期 RMS 不替代热试验，峰值与转速各自比较不等于全工况可用。经典 CAN 带宽按每节点收发各一帧、每帧预算 135 bit。超过项目提示线 70% 时建议降频或分路。
- [汇川 MS1 与 SV660](https://www.inovance.com/portal/product/details?productId=263) 可选 [SV660C CANopen 或 SV660P 脉冲](https://www.inovance.com/global/content/details_2349_583461.html)。伺服电机功率、制动和隔离转换尚待机械参数与电气资料核定。拖拽图显示信号和直流支路。动力、制动和屏蔽见端子表。MCU 引脚禁止直连工业端子。
- [维特智能 HWT905](https://wit-motion.cn/traffic/20.html) 选择 RS485 版经隔离适配器接入。[留形科技 Odin1](https://www.manifoldtech.cn/products/odin1/) 规划 USB 3.0，按[相机驱动](https://github.com/manifoldsdk/odin_ros_driver)核对架构、供电和 ROS 版本。当前保存接口和预期话题，没有真实传感器流。
- 导出的 config/hardware.json 保存主控及外设。config/host_check.py 可核对工程与 Linux 接口名称。接线完整时 config/motor_sizing.json 记录逐轴初筛。通用 B 方案的[编程与烧录](./index.html#flash)仅用于 Arduino Q，不会向 Linux 主控烧录。

### SophiMotion ESP32-S3 下位机

打开 [A13 接线图](./index.html#wiring/research/A13_printing/graph)，主控选 Jetson Orin NX。默认示例有 40 根可编辑导线，教学版采用差分 STEP / DIR 时有 42 根。点击线可断开，拖动或点选匹配的端子可接回。缺少必接线时暂停 I/O 联动，补齐后才生成配套固件。切换到机械干接点时，按 COM 与 NC 或 NO 接线，无传感器 VCC。

[原型接口与示例文件](../hardware/esp32-s3/README.md)给出了 J1–J7 的设计分配。24 V 现场输入经隔离再接 3.3 V 逻辑侧。导出的 ROS 2 工作区含端子表、供电清单和 USB CDC 输入采集程序。这里只做配置和仿真验证，不含实物接线认证或驱动使能。

### 本地键鼠遥操

[本地双臂](./index.html#playground) 使用四个应用的独立模型，可离线运行。选择应用后点击「键鼠遥操」，按 W 切换左右臂，按空格切换夹爪开合。方向键点动，E 升、Q 降。键盘焦点在输入框时，先点击仿真背景。

拖动 L 或 R 按钮可在屏幕平面移动对应的末端，按住 Shift 上下拖动可调整高度。控制器用当前关节轴和末端位置求解阻尼最小二乘增量，接近行程边界时实际位移可能小于指令。选择「外力拖拽物品」改为向自由物体施加有界弹簧力，松开后撤力。打开「腕部相机」可观察当前手臂的虚拟视角，视频画面不会写进关节数据。

也可用蓝色按钮分八步执行取放，每次等待该步动作完成后继续，左右臂单独计步。首次操作启动仿真，运动仍在 MuJoCo 内进行，碰撞时自动暂停。复位、切换应用或切换回自动演示会清空当前轨迹。要保留本次记录，请在切换前进入「本地部署」选择「键鼠遥操」并导出。每次最多记录 180 秒，以 10 Hz 记录关节、控制目标与物体状态。自动示例和键鼠轨迹分别标记，均不向执行器发送命令。

## 四个应用工作台

打开[应用](./index.html#markets)，点击效果图或「进入工作台」。上方应用选择器可以保留当前工具并切换机型。换机型将重建仿真，请先导出要保留的运行记录。

| 应用 | 肩高范围 mm | 默认硬件 | 演示 |
| --- | --- | --- | --- |
| [科研平台](./index.html#sim/research) | 887–1487 | VENTUNO Q，CANopen 11 / 12 | 双臂抓取标定块，悬停采样后分别放回采集盘 |
| [教学实验](./index.html#sim/education) | 191.4–467.4 | UNO Q，双路 STEP / DIR，常开限位 | 从两级练习板取件，送到对应色槽 |
| [行业工位](./index.html#sim/industry) | 949.4–1465.4 | VENTUNO Q，CANopen 31 / 32 | 从停位输送线取件，放入上下两层料盒 |
| [医疗康养](./index.html#sim/care) | 855.6–1299.6 | UNO Q，CANopen 41 / 42，常闭限位 | 在轮椅旁先后放置纸巾盒和随身物品盒，随后双臂撤回 |

1. 在「MuJoCo 仿真」选择视角，开始演示或拖动时间轴。切换外壳只改变渲染。可开启接触点，或加入障碍柱验证碰撞暂停。GLB 保存当前可见场景，URDF 描述定基机器人，MJCF 保存初始任务几何与伺服器，时间序列随 ROS 工程导出。
2. 在「I/O 接线」选择主板。应用和板型分别保存接线。点击元件可改通道、节点与端子。接线完整时，「运行仿真」与主场景共用一组目标和反馈。断线或限位会暂停联动。应用可以导出 io_config.h，通用工作台的烧录模板只适用于 B 方案。
3. 在「本地部署」查看 18 轴绑定，选择完整示例、本次仿真或外部 Isaac Sim 数据。保存到新目录或导出 ZIP。默认工程采用独立包名 sophi_p03_应用标识 和话题 /sophi/应用标识/replay/joint_states。选择任务后包名追加小写场景名，话题在应用与 replay 间追加场景层。应用标识依次为 research、education、industry、care。进入对应工作区，按其中的 README.md 启动。各工作区仍会发布 /clock，请分开启动或使用独立域。
4. 在「ROS 2」通过 rosbridge 订阅该工作台的回放话题。回放只发布仿真状态。配置文件保留接线与检查结果，未实现样机驱动。外部数据还需核实来源和零位，通用 JSONL 不携带应用标识。

医疗康养演示面向长者及行动不便的使用者，仅模拟普通物品的托盘交接。人体、轮椅为静态近似碰撞体。间距是运动部件包围球到静态包围盒的本轮最小下界。数值为零时需进一步检查，暂停以实际仿真接触为准。结果不能用于判定样机或临床使用的安全性。

## Arduino UNO Q 与 VENTUNO Q 一键部署

### 在这台 Mac 上使用

双击「启动 Arduino 工作台.command」，或在 web 目录执行 `python3 tools/q_studio.py`，打开[本机编程工作台](http://127.0.0.1:8765/#flash)。服务仅监听 127.0.0.1。用 Ctrl+C 可停止服务。直接打开本地 HTML 可离线编辑和仿真。编译、板卡访问和 USB 反馈由本机网页提供，两个来源的草稿分别保存。

1. 完成板卡首次设置和系统更新。使用支持数据传输的 USB-C 线，VENTUNO Q 按[官方说明](https://docs.arduino.cc/tutorials/ventuno-q/first-setup/)独立供电。首次运行板端程序需要联网安装依赖。
2. 在「编程与烧录」中选板，点击「连接主板」。服务使用 ADB 验证序列号、Linux 设备树与板载 [Arduino App CLI](https://docs.arduino.cc/software/app-lab/cli/cli)。遇到多台设备时，先选序列号再连接。机型错配会阻止写入。
3. 编辑 sketch.ino 与 main.py，分别配置左右 I/O。草稿按板型自动保存在浏览器。io_config.h 由界面生成，io_monitor.py 为随工程部署的只读 CAN 监测模块。「仅编译」无需接板，检查 Python 语法和 Arduino C++ 编译。
4. 保存主板现有程序并隔离执行器。点击「编译、烧录并运行」，核对设备再确认。页面将当前源码及 I/O 配置传至板端，调用 App CLI 编译、写入 STM32 和启动 Python 服务。无需手动导入 ZIP。工作台只管理 ArduinoApps 下的 sophi-studio-unoq 或 sophi-studio-ventunoq 工程，上一次工程保存在同一用户主目录的 .sophi-previous-板型。烧录会替换当前 MCU 程序。
5. 打开「主板控制 → 通过 USB 读取主板」。工作台经 ADB 转发 7000 端口，无需在 USB 会话内输入配对码。确认板端有反馈后，点击「运行轨迹」启动 B 方案。启动应用和播放轨迹是两个独立操作。自定义程序若移除 P03B1 接口，应用可能已启动，但网页无法确认轨迹状态。停止应用在「编程与烧录」中操作，断开网页不会停止程序。
6. 未发现设备时检查 USB 数据线、供电、板端 ADB 及本机 Android Platform Tools。若本机缓存被清理，请安装 Arduino IDE 的 Arduino Q Boards 核心与 Arduino_RouterBridge 库，并让 adb 在 PATH 中可用。确认 Python 3.9+、arduino-cli 和所需板型已安装，本次验证使用 Arduino Q Boards 1.1.0。首次构建或板端拉取依赖时需要联网。编译报错请检查输出区的文件名与行号。

### 从接线图运行方案 B

1. 打开[本机 I/O 接线图](http://127.0.0.1:8765/#wiring)。若从本地文件打开，可直接使用「工作台 → I/O 接线」。选板时会切换到该型号的独立草稿。首次从接线图新建会载入双臂示例，从编程页新建则不占用引脚。已有草稿可点「载入双臂示例」，本页支持撤销。
2. 点击设备图标进入「元件设置」。可分别选择两侧机械臂协议、总线速率、关节 ID、升降 CANopen 或 STEP/DIR、编码器 A/B 和常闭或常开限位。拖动端口到另一端，或依次点击两端。可直接选择板图上的插针，也可在「引脚表」选择放大的引脚名称。点击线后选择「断开此线」，按 Ctrl 或 ⌘ 加 Z 撤销。手机可切换左右局部视图。
3. 每次改线都会暂停并复位联动场景。接齐所需信号且通过校验后，点击「运行仿真」。机械臂按总线及节点 ID 路由，升降按 CAN 位置或 STEP 目标换算。两臂分别从高台和桌面抓取。查看肩高、编码器计数与入箱结果。尝试限位或总线掉线，解除后手动继续。模拟限位只在本页生效。单独的「MuJoCo 仿真」可独立测试碰撞。
4. 点击「查看程序」核对自动生成的 io_config.h。默认 sketch.ino 调用 setupIO、inputsReady 和 routeIO。若使用自定义草稿，请核对这三个调用。检测到冲突或已启用的元件缺线时，编译与写入会被阻止。浏览器按同一配置计算目标，不执行用户编辑的 C++ 或 Python。要验证源代码，请在本机版点击「仅编译」。

图中主板为示意顶视图，显示两排 Arduino 兼容插针及对应的 STM32 引脚。中间两侧的接口按接线便利排列，悬停可定位实际排针。其他连接器与电源请核对 [UNO Q 官方图](https://docs.arduino.cc/resources/pinouts/ABX00162-full-pinout.pdf) 和 [VENTUNO Q 官方图](https://docs.arduino.cc/resources/pinouts/ABX00181-full-pinout.pdf)。画布只描述信号对应关系，省略电源、共地、隔离、收发器和终端电阻。CAN-H 与 CAN-L 成对显示，不能直接连接 GPIO。

### 工位 I/O

以下是「载入双臂示例」的接线假设。UNO Q 示例使用两个外接 USB-CAN 通道，VENTUNO Q 示例采用板载 CAN 和一个外接 USB-CAN。图上的 can0、can1 等均为 Linux 逻辑接口名，额外通道需要扩展硬件。按实际接口与固件核对 [VENTUNO Q 板载 CAN](https://docs.arduino.cc/tutorials/ventuno-q/user-manual/) 的可用性。仿真按 10 计数/mm 和 200 步/mm 演示，需按实物重新标定。该示例不发送电机命令，硬件急停、抱闸和防坠必须独立实现。修改程序可改变输出行为，请只运行经过检查的代码。

| 硬件 | 左侧示例 | 右侧示例 | 当前功能 |
| --- | --- | --- | --- |
| reBot B601-RS | can0，ID 1–7 | can1，ID 1–7 | 读取 RobStride 类型 2 扩展反馈的节点号，显示近 3 秒收到的 ID |
| 升降驱动器 | CANopen ID 11 | CANopen ID 12 | 监测 0x700 + 节点 ID 的状态字节，STEP/DIR 可改选并预留引脚，不发脉冲 |
| 增量编码器 | D2 / D3 | D6 / D7 | A 相上升沿采样 B 相，1× 相对计数，未标定行程 |
| 上 / 下限位 | D8 / D9 | D10 / D11 | 上拉输入，默认常闭高有效，可选常开低有效。任一限位有效时暂停模板轨迹，解除后需手动继续 |

两侧的同号节点须在独立总线上。页面检查同总线 ID、共享引脚以及编码器中断线冲突。通用 CAN 模式按标准帧 ID 匹配。波特率用于记录，需在主板 Linux 中预先配置 SocketCAN。接口须对应用可见。未收到反馈或未发现通道不代表硬件正常。参考 [Seeed B601-RS](https://wiki.seeedstudio.com/rebot_arm_b601_rs_mit_control/)、[RobStride 协议](https://www.robstride.com/assets/product_manual_robStride03-9c54db7a.pdf#page=20)和 [CANopen 心跳](https://canopen.readthedocs.io/en/stable/nmt.html)。

### 备用方案 · App Lab 原始模板

以下源代码包只用于手动导入原始模板，不包含浏览器内编辑的内容。板端网页会锁定对应型号。

| 主板 | 板载 Linux | Arduino Sketch | 程序包 |
| --- | --- | --- | --- |
| [UNO Q](https://docs.arduino.cc/tutorials/uno-q/user-manual/) | Debian · QRB2210 | STM32U585 · arduino:zephyr:unoq | [sophi-uno-q.zip](./apps/sophi-uno-q.zip) |
| [VENTUNO Q](https://docs.arduino.cc/tutorials/ventuno-q/user-manual/) | Ubuntu · QCS8275 | STM32H5F5 · arduino:zephyr:ventunoq | [sophi-ventuno-q.zip](./apps/sophi-ventuno-q.zip) |

1. 配置主板并将它接入电脑所在的可信局域网。VENTUNO Q 按[首次设置指南](https://docs.arduino.cc/tutorials/ventuno-q/first-setup/)独立供电。首次构建需联网。使用支持相应型号的板卡系统和 Arduino App Lab。
2. 在 [Arduino App Lab](https://docs.arduino.cc/software/app-lab/apps/manage-apps) 连接对应主板，导入下载的 ZIP，点击 Run。主板上的 App Lab 负责安装依赖、编译、写入 STM32 并启动 Python。请先保存现有程序并隔离执行器。不要把 ZIP 交给 ESP32 写入工具。
3. 打开 http://主板IP:7000/ ，在「主板控制」填入 Python 控制台输出的 12 位配对码。也可直接从本机离线页面填主板 IP 与配对码。若浏览器阻止跨站或本地网络访问，请用主板提供的网页。程序重启后需重新配对。HTTP 只适用于可信内网，请勿暴露到公网。
4. 点击「运行轨迹」。板载 STM32 使用独立时钟和两条关键帧序列，经 [RouterBridge](https://docs.arduino.cc/software/app-lab/bridge/bridge-api) 回传时间、运行状态和 18 个目标值。控制面板提供暂停、继续和复位。关闭网页或切换入口会断开轮询，已启动的轨迹会运行到 17.9 秒。要停止服务，请在 App Lab 停止应用。
5. 运行中网页约每 100 ms 发起一次状态请求，停止时约 650 ms。网页检查板型、程序版本、时间及所有目标，任一项不一致或请求超时会停止显示在线状态。浏览器按板端时间推进本地 MuJoCo，仿真步长 2 ms。姿态和入箱结果来自仿真，面板肩高与夹爪为板端目标。碰撞测试使用独立的「MuJoCo 仿真」页面。

当前程序只验证双臂轨迹、板内通信和浏览器显示。原始模板未启用 I/O。本机部署可选择读取编码器、总线和限位，暂不驱动电机。网页复位仅重置轨迹时钟。接入实机前需要驱动器型号、接线、CAN ID、反馈单位、回零、限位及制动策略。

### 通信格式

网页向 `POST /api/q` 提交 JSON，包含 `board`（unoq 或 ventunoq）、`program`（P03B1）、`action`（status、run、pause 或 reset）及 `code`。返回对应的 board、program、ms、running 和 targets 数组。每臂依次为升降位移（m）、六个关节角（rad）和两个夹指位移（m），左侧在前。肩高等于 840 mm 加升降位移。网页不保存配对码到本地存储。

## 不接硬件的走查

1. 选择 B 的「错层取放」，点击「开始演示」。切换全景、抓取特写、俯视、侧面，以及有外壳、无外壳和接触点显示。可暂停、倍速、拖动定位、复位和重播。
2. 切到 ROS 2，点击「回放仿真轨迹」。回放和实时订阅经过相同的关节映射。未进入过仿真时没有可回放的动作。切换方案或离开工作台会重建模型并清空记录。
3. 打开「主板控制 → USB 串口」，启动本地回环，允许一次模拟点动，再按左肩上升。左肩从 1380 变为 1385 mm，右肩保持 1380 mm。回环只处理当前浏览器内的消息。
4. 「导出方案」中的姿态 JSON 为手动调节目标。MJCF 含物理模型及 home 关键帧，取放控制程序在网页中运行。ROS 2 页的 JSONL 为仿真关节读数，每行一条 JointState，时间来自仿真时钟。

## B 方案错层取放

一次循环约 17.9 秒。左右按机器人自身方向定义。正面观察时蓝色左臂任务在画面右侧，橙色右臂任务在画面左侧。两侧先独立降至取件位置，夹紧并抬起物块，向内转运，在相反高差的料箱处释放，再退出并自然下垂。

| 机械臂 | 来源支撑面 | 目标箱底内表面 | 抓取时肩高 | 放置时肩高 |
| --- | --- | --- | --- | --- |
| 左臂 · 蓝块 | 高台 846 mm | 低箱 659 mm | 约 1201 mm | 约 1034 mm |
| 右臂 · 橙块 | 桌面 650 mm | 高箱 809 mm | 约 1003 mm | 约 1182 mm |

物块长 78、宽 66、高 72 mm，各重 105 g。两块物料各有独立的六自由度刚体。网页按时间给出升降轴、机械臂和夹指的位置目标。MuJoCo 计算接触、摩擦、重力和落箱过程。曲线中浅色表示目标肩高，深色是仿真反馈。进度条跳转时根据同一初始状态和控制序列重算。

- 绿色点表示夹指接触，蓝色点表示桌面、高台或箱底支撑，红色点表示意外接触。点数来自碰撞求解器，同一接触面可包含多个点。
- 两指同时接触并将物块提离初始高度至少 70 mm 后，才开始核验放置。松爪后需位于指定料箱内、接触箱底、中心高度误差小于 2 mm 且线速度低于 10 mm/s，持续 0.24 秒才计为入箱。
- 点击「添加障碍柱测试碰撞」会重置场景。再次播放，左夹爪在约 8.02 秒碰到障碍柱，仿真暂停并显示接触双方。点击「移除障碍并复位」可恢复正常演示。此项只在浏览器内执行。
- 有无外壳只切换外观，保留相同的碰撞体和动力学状态。显示网格的细节、外罩、线束及软性连接未做逐面碰撞建模。演示场景中的物块尺寸、质量、摩擦、伺服与惯量均为设计假设，不可直接作为实机指令或安全依据。

## 动力学与外形

[MuJoCo WASM](https://github.com/google-deepmind/mujoco/tree/main/wasm) 和模型与网页一起分发，不需要 Python、云端或单独的 viewer。Three.js 显示项目网格，MuJoCo 用相同的轴系和关节层级计算位置。固定底盘与相机，左右各一条升降轴、六个旋转关节、两个夹指滑动关节。仿真采用米、弧度、秒，三维视图采用毫米和左、上、前三轴。

每侧暂按 9 kg 滑台及安装件、6.7 kg 机械臂建模，使用等效几何、估计的质量分配、重力补偿和位置伺服，步长 2 ms。画面中的外罩与丝杆、皮带、拖链由关节位置驱动。B 的错层取放启用刚体接触和碰撞检测。手动调节场景不含工位，关闭接触。两种场景均未验证传动弹性、失电防坠或底盘稳定性。A、B 使用不同安装面与外观，尚不能以仿真比较传动性能。暂停后可改目标，继续仿真时跟随目标。

## 下位机串口

项目暂未提供量产固件协议。下面是工作台使用的 P03/1 约定，需在控制板或适配器实现。示例为 A，B 使用对应的 plan 字段。串口默认 115200 baud、8N1、UTF-8，一行一条 JSON，以 LF 结束，可接收 CRLF。选择串口只打开监听。固件可主动推送或收到状态查询后开始推送，建议调试时每 100 ms 一帧。串口日志仅保留最近若干事件。

控制板向浏览器报告离地高度，顺序为机器人左、右。

```json
{"v":"P03/1","op":"state","plan":"A","z_mm":[1380,960],"ready":true,"homed":true,"limit":false,"estop":false}
```

下列是浏览器可发出的三类独立消息。点动以最近反馈为基准，只更改指定轴的绝对高度，每次 5 mm。固件只应执行 axis 指定的单轴。

```jsonl
{"v":"P03/1","plan":"A","op":"status"}
{"v":"P03/1","plan":"A","op":"jog","axis":"left","z_mm":[1385,960]}
{"v":"P03/1","plan":"A","op":"stop"}
```

点动只在反馈匹配当前方案、双肩高度有效、设备就绪且已归零、无急停和限位、用户允许一次点动时开放。超过 1.2 秒未收到有效状态，页面撤销点动许可，清除反馈并显示参考姿态。发送成功仅表示浏览器已写入串口。实际位置以状态帧为准。

固件需要独立实现限位、状态互锁、超时、失联处置和制动。网页按钮无法替代硬件急停。接线前根据实际板卡确认供电、隔离与接口电平。未完成台架联调前请使用回环。

## ESP32 扩展烧录

按当前研发方案提供 ESP32 系列 [esptool-js](https://github.com/espressif/esptool-js) 入口。使用开放 [Web Serial](https://developer.chrome.com/docs/capabilities/serial/) 的桌面版 Chrome 或 Edge。嵌入浏览器若无此能力，可在独立浏览器打开。需要 localhost 时，在 web 目录运行下方命令，访问 http://127.0.0.1:8000/#flash 。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

仅支持受当前库支持、可用下载桩的普通 ESP32 设备和单个有 ESP 镜像头的 .bin。未附真实板卡固件、分区表和写入地址。请先备份并隔离执行器，确认芯片、固件来源和分区表。识别芯片可能导致控制板复位。按分区表填写 4 KiB 对齐的十六进制地址，核对设备和镜像芯片 ID、实际容量及写入范围。页面检查段校验和以及镜像自带的可选摘要，但不能证明镜像可信或分区正确。

确认后写入目标扇区，不做全片擦除。保持供电与连接，等待逐字节读回校验通过后请求复位。失败时保留日志并重新核对板卡。浏览器和串口调试器不能同时占用一个端口。

## 从 URDF 到本地 ROS 2

1. 打开「工作台 → 本地部署」。使用共享的安装面、关节轴与行程生成 URDF，再将 URDF 和 MJCF 分别载入 MuJoCo，比较三个姿态下各活动关节对应连杆的位姿。点击「18 / 18 关节」查看名称、单位、范围和转轴。URDF 用于姿态映射，保留简化的几何和惯量，不能替代实机标定。
2. 选「MuJoCo」时可导出本次轨迹或方案 B 的完整样例。完整样例从头计算 17.9 秒，以 10 Hz 保存 180 帧，第一帧是初始状态。本次记录截止于最近采样点，遇到干涉会保留停止帧，手动模式保留最近 10 秒。
3. 选「Isaac Sim」时，先下载 URDF，在 [Isaac Sim 中导入](https://docs.isaacsim.omniverse.nvidia.com/latest/importer_exporter/import_urdf.html)并设为固定基座。通过 ROS 2 Bridge 在 /isaac/joint_states 发布含仿真时间的 18 轴 JointState。在同一域执行 `ros2 bag record -s mcap -o isaac_trial /isaac/joint_states`，完成后 Ctrl+C。把未压缩 MCAP 或每行一帧的 JSONL 通过文件选择框导入。单段最多 32 MB、30000 帧、24 小时。导入时按关节名重排并校验范围和时间戳。
4. 点击「导出 ROS 2 工程」并解压，或在支持文件夹写入的桌面浏览器点击「保存到本机目录」。在新的 sophi_ros2_ws 目录按页面命令编译并启动。推荐 ROS 2 Jazzy Desktop、colcon、rosbag2_storage_mcap。使用独立域，勿与实机或其他时钟源共用。启动文件加载 URDF 和 [robot_state_publisher](https://github.com/ros/robot_state_publisher)，播放 [rosbag2](https://github.com/ros2/rosbag2) 并打开 RViz。只发布仿真回放话题，不连接电机驱动器。
5. 同一域运行 rosbridge 后，可在「ROS 2 → 部署包回放」订阅 /sophi/replay/joint_states。MCAP 和 JSONL 单独下载只包含关节消息。完整取放工程中另有控制目标和物块位姿，外部记录保留所导入的关节数据，未导入传感器原始流。数据集不包含已训练策略，不能直接作为实机程序运行。

## ROS 2 上位机

在已安装 [rosbridge_suite](https://github.com/RobotWebTools/rosbridge_suite/blob/ros2/ROSBRIDGE_PROTOCOL.md) 的可信 ROS 2 主机上启动[桥接](https://github.com/RobotWebTools/rosbridge_suite/blob/ros2/rosbridge_server/launch/rosbridge_websocket_launch.xml)。网页默认连接 ws://localhost:9090，远端应使用受保护的 WSS 地址，并限制桥接的可访问话题和服务。

```sh
ros2 launch rosbridge_server rosbridge_websocket_launch.xml
```

订阅 /joint_states，类型 sensor_msgs/msg/JointState。可自行输入其他绝对话题名。按 name 匹配 position，顺序任意。查询话题依赖 /rosapi/topics。页面不发布运动命令。

| 关节名称 | 约定 |
| --- | --- |
| z_left、z_right | 每帧需同时提供。0–0.600 m 对应 840–1440 mm 肩高 |
| left_joint1 … left_joint6、right_joint1 … right_joint6 | rad，使用本项目 reBot 关节轴与限位 |
| left_joint_left、left_joint_right、right_joint_left、right_joint_right | 每一侧双指成对，位移各为 0–0.05 m，画面按两指总开度对称显示，导出保留独立读数 |

缺少可选关节时只显示已映射数量，其余使用初始姿态。数据超时 1.2 秒后回到参考姿态。若实机采用其他零点、名称、反方向或分话题输出，请在桥接前做单位换算、时间同步及名称映射。仿真回放不会提交到 ROS 网络。
