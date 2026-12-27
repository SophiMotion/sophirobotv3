# SophiRobot V2 · P03 双臂侧装

双击 [pick.html](./pick.html) 自动播放 B 方案双臂错层取放。打开 [index.html](./index.html) 离线浏览。网页从同一套装配数据生成三维预览与静态图，保留 SophiCore 轮式底盘、固定双目头和两套 reBot Arm。WebGL 2 不可用时，升降页自动切换到正视二维示意。

## 仿真库与交互

- [本地仿真库](./index.html#playground) 支持 4 款 SophiRobot V2。工作台的机型与场景选择器使用机型效果图和 3D 场景缩略图，包含 11 项应用任务和 15 项控制、感知与动作实验。选择后直接进入 MuJoCo 仿真。物理、图形、示教和训练都在浏览器内运行。
- [科研款咖啡示教](./index.html#teleop/research/A12_coffee) 可选择配方、抓放和保存记录。在[采集训练](./index.html#train/research/A12_coffee)勾选示教、拟合 18 轴目标并独立复测。参考[操作和模型边界](./WORKBENCH.md)。
- 场景目录在 `src/playground.js`。几何、控制、学习分别见 `taskModels.js`、`taskPanel.jsx` 和 `learning.js`。预览使用项目本地模型，由 `tools/previews.js` 离屏渲染。
- 在 web 下运行 `npm run test:playground`、`npm run test:tasks`、`npm run test:cloning` 和 `npm run test:hardware`，分别检查遥操、104 个场景组合、模仿学习、主控与部署。完整遍历需要一定时间。

## 应用与 ROS 2

- [应用](./index.html#markets) 的四张效果图分别进入[科研采集](./index.html#sim/research)、[桌面教学](./index.html#sim/education)、[行业分拣](./index.html#sim/industry)、[医疗康养](./index.html#sim/care)。左上角切换应用时保留所在工具，切换后载入对应模型与上次保存的板型和接线。
- 每个应用有独立 3D 装配场景、关节尺度、任务轨迹、MuJoCo 碰撞环境、URDF 及 ROS 2 工程。详见[工作台说明](./WORKBENCH.md)。GLB 保存导出时可见的几何和姿态。接触计算使用简化几何，未包含相机图像、输送带驱动或参与者主动运动。
- 运行 `npm run test:stations` 检查四个应用的关节绑定、接线、WebGL 场景末端位置、物理抓放、障碍停机和 ROS 数据。用 `npm run test:stations -- ../applications` 可同时写出 GLB、工作区和 ZIP，输出路径必须尚未存在。已生成的首版文件见 [applications](../applications/)。
- [本地部署](./index.html#deploy) 自动验证当前方案的 18 个 URDF 关节。可导出方案 B 完整取放样例、本次仿真，或导入 Isaac Sim 发布的 JointState 记录。网页与本机工作台均可离线生成工作区。详见[部署与回放说明](./ros/README.md)。
- 在 web 目录运行 `npm run test:ros` 验证绑定和导入导出。指定空的输出目录可直接生成示例文件，例如 `npm run test:ros -- ./build/example`。工程将写入其下的 sophi_ros2_ws 及同名 ZIP。
- `src/urdf.js` 从安装参数和关节树生成 URDF。以下游 RViz 和 Isaac Sim 使用为目标，模型使用简化几何。MuJoCo 保留 MJCF 接触和执行器配置。`src/dataset.js` 负责 ROS 消息、MCAP 与关节重排，`src/rosFiles.js` 和 `ros/` 生成回放包。
 
## 工作台

- 在 [I/O 接线](./index.html#wiring/research/A12_coffee) 选择主控和「品牌选型」，配置两臂、升降和传感器。指定驱动与通信方式后在「元件设置」核对实际端口。独立的 [Arduino Q 编程接线](./index.html#wiring/arduino) 仍保留 B 方案烧录流程。
- [ROS 2 本地部署](./index.html#deploy/research/A12_coffee) 可导出主控、接线、选型计算和同任务示教。配置为模拟信号映射，未使能执行器。

[接入说明与离线走查](./WORKBENCH.md) 介绍 MuJoCo、Arduino Q、串口、ESP32 与 ROS 2。打开网页后也可通过「导出方案」下载。仿真、主板控制、编程与烧录、ROS 和分解入口依次为 `#sim`、`#device`、`#flash`、`#ros`、`#assembly`。

- 双击「启动 Arduino 工作台.command」进入[本机编程工作台](http://127.0.0.1:8765/#flash)。也可执行 `python3 tools/q_studio.py`。CodeMirror 编辑器支持 sketch.ino 和 main.py。USB 部署依赖本机 ADB 和板载 Arduino App CLI，模板只读 I/O，不驱动电机。
- `src/qStudio.jsx` 提供编辑、编译、烧录和日志，`src/qIO.js` 生成两侧接线配置，`tools/q_board_install.py` 管理板端应用，`arduino/python/io_monitor.py` 读取 SocketCAN。运行 `npm run test:studio` 测试设备替身、接口、配置冲突和反馈。
- `src/cell.js` 管理桌子、两层取件点、料箱、物块、障碍柱、双臂控制序列及接触分类。B 方案的取放任务在每个 2 ms 物理步检查接触，遇到意外接触立即暂停。
- `src/model.js` 和 `src/physics.jsx` 在浏览器内生成 MJCF、运行 MuJoCo 并记录取放全过程或手动调节最近 10 秒的关节反馈。`src/connections.jsx` 负责串口和 rosbridge，`src/flash.jsx` 负责 ESP32 单镜像写入和校验。
- 新增白色头罩、胸罩、随动肩罩与臂套、石墨色立柱外罩和圆角底盘外罩。底盘原 CAD 为 810 × 610 × 205 mm，概念外罩为 852 × 630 mm，平台面高 258 mm，另有顶部按钮。最低位离散抽检的横向余量 A 约 14.8 mm、B 约 6.8 mm，连续扫掠仍待验证。

## 比较 A 和 B

| 方案 | 滑台与安装 | 左右安装面间距 | 查看图纸 |
| --- | --- | --- | --- |
| A 外置丝杆 | 双导轨、四滑块、丝杆螺母与直装转接板 | 416 mm | [整机](./assets/SophiRobot-V2.png) · [滑台](./assets/lift.png) · [分解](./assets/assembly.png) · [背面](./assets/rear.png) · [尺寸](./assets/SophiRobot-P03-A-mount.svg) |
| B 内藏同步带 | 双导轨、四滑块、带夹与穿槽法兰座 | 400 mm | [整机](./assets/B/SophiRobot-V2.png) · [滑台](./assets/B/lift.png) · [分解](./assets/B/assembly.png) · [背面](./assets/B/rear.png) · [尺寸](./assets/SophiRobot-P03-B-mount.svg) |

- 首页与仿真页可切换方案。初次打开默认 B，允许本地存储时记住上次选择。B 的错层取放与手动调节各自使用独立的物理场景。首次进入时双肩均为 1380 mm，夹爪向下。
- 进入「手动调节」后，正面看，机器人左肩在画面右侧。分别拖动左右滑块可在 840–1440 mm 内移动，独立行程 600 mm。开启「同步移动」锁定高差，任一侧达到端点时两侧同时停止。预设与演示会退出同步。
- 「机械臂与夹爪」可逐臂前摆、外展和开合。按「双臂自然下垂」保留肩高与夹爪开度。按「重置」恢复整机初始姿态。
- 「升降细节」隐藏外罩和首关节之后的臂段。「安装分解」可选左右臂，拖动 0–100% 查看沿侧向拆分及合拢。点「查看安装尺寸」核对安装面和 U 形槽。
- 「导出方案」提供[双方案评审稿](./SophiRobot-V2.md)、仿真目标姿态 JSON、所选方案五张静态 PNG 及尺寸 SVG。姿态始终取装配状态。整机图取初始姿态，背面与特写图为左 1380 / 右 960 mm，分解图为左臂完全拆分，[底盘仰视](./assets/chassis.png)为共用轮式网格。

## 数据与限制

- 两侧机械臂可独立升降。侧装后的手臂基座水平朝外，下垂由关节角给定。为使夹爪离地，肩高区间和固定视觉头相对上一版均提高 120 mm。新顶高 1830 mm。
- `src/params.js` 管理设计参数及姿态，`src/machine.js` 构建装配，`src/interface.js` 绘制尺寸示意。`src/core.js` 含本地 SophiCore V2 MPRP 的 51 件显示网格。`src/rebot.js` 使用 [MuJoCo Menagerie / Seeed](https://github.com/google-deepmind/mujoco_menagerie/tree/main/seeed_rebot_devarm) 的简化网格和关节层级，见 [Seeed MIT](./licenses/seeed-rebot.txt)。
- 仿真与实机连接隔离。尺寸为设计值或网格读数，厂商侧装许可、重力补偿、线束、机构强度、负载、制动、防坠及连续碰撞仍待验证。姿态数据不可直接发送给硬件。

## 重新构建

在 web 目录使用 Node.js 22 和已安装 bpy 4.3、NumPy 的 Python 3.11。仅浏览无需安装。修改装配、姿态或渲染参数时，依次执行以下命令。只更新页面文案、评审稿或图片时执行最后一行。

```sh
npm ci
npm run mesh
npm run test:physics
npm run test:pick
python3.11 tools/studio.py build/A assets 1600 20
python3.11 tools/studio.py build/B assets/B 1600 20
cp build/A/*.svg build/B/*.svg assets/
npm run build
```

`npm run mesh` 分别检查底盘外廓、九组肩高下的臂座贴合面和拖链连接位置、左右分解归零、独立与同步限位，并在最低位抽查 24 组姿态的离地与横向余量。`npm run test:physics` 检查两个方案各 18 个自由度的目标跟踪与 MuJoCo 末端和 Three.js 的坐标对齐。`npm run test:pick` 验证双指接触、离台、跨层转运、自由释放、箱底支撑、复位、确定性重放和障碍暂停。Blender Cycles 从导出的网格读取三角面、法线和材质。网页构建时将图像和评审稿内嵌到 app.js，支持本地下载。离线分发保留 arduino.html、apps、pick.html、index.html、app.js、style.css、assets 和 licenses。

`npm run build` 使用 Python 3 标准库和 Node 从同一份轨迹生成两份 App Lab 包。源码在 `arduino/`、`src/arduino.jsx` 和 `tools/package-q.py`。运行 `npm run test:q` 需要本机 C++17 编译器和回环端口权限，使用包内 Sketch、模拟时钟、Bridge 替身及真实 Python HTTP 接口，验证两种板型的 18 轴目标、配对错误、板型拒绝、超时、暂停、复位与毫秒回绕。此测试不接触硬件。
