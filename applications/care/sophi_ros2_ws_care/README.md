# SophiMotion P03 · ROS 2 本地回放

建议在 Ubuntu 24.04 配合 ROS 2 Jazzy Desktop 使用，需安装 rosbag2_storage_mcap、robot_state_publisher、RViz2 和 colcon。使用独立的仿真 ROS_DOMAIN_ID，避免与实机、Isaac Sim 或其他 /clock 源共用。此工程只发布关节状态、变换、时钟和可视化标记，不包含执行器接口、学习策略或训练权重。

## 回放

在含 src 的工作区目录执行下列命令。先核对本机的 ROS 2 安装路径以及示例域 42 是否已被其他系统使用。

```bash
source /opt/ros/jazzy/setup.bash
export ROS_DOMAIN_ID=42
ros2 bag info src/sophi_p03_care/data/bag
colcon build --packages-select sophi_p03_care
source install/setup.bash
ros2 launch sophi_p03_care replay.launch.py
```

启动约 3 秒后播放一遍。无显示器可在启动命令后加 rviz:=false。若 RViz 启动较慢，保持 launch 运行，在另一终端加载相同环境并在第一次播放结束后执行 `ros2 bag play src/sophi_p03_care/data/bag --clock 100`。完成后 Ctrl+C 退出。也可在相同环境启动 rosbridge，网页的 ROS 2 页订阅 /sophi/care/replay/joint_states。保持仿真网络与实机环境隔离。

## 数据说明

- description/robot.urdf 是以 base_link 为根的定基模型。几何与惯量已简化，速度及力矩参数只供仿真。左右臂采用机器人自身坐标，X 前、Y 左、Z 上。滑台零点为 855.6 mm，滑台和四个指爪用 m，12 个旋转轴用 rad。
- data/manifest.json 列出模型版本、数据来源、绑定和采样范围。data/joint_states.jsonl 每行一条 sensor_msgs/msg/JointState。按名称映射，数据以 header.stamp 排序。data/bag 为相同时间戳的 ROS 2 MCAP，话题为 /sophi/care/replay/joint_states。
- MuJoCo 取放记录另含 description/scene.xml、data/fixtures.json 与 data/scene.jsonl。后者按 stamp 对齐，ctrl 为 18 轴位置伺服器的目标输入，objects 为两个自由物块的 [x,y,z,qw,qx,qy,qz] 顺序拼接，fault 标记干涉。RViz 通过 MarkerArray 可视化桌子和料箱。以 JointState 回放姿态，不会重新计算接触力。
- 外部记录只导入关节数据。如需保留相机、点云、力传感器或其他话题，另存原始 bag。数据集可用于离线评估和训练前处理，实际部署策略另需模型推理节点、驱动与安全验证。

## 从 Isaac Sim 录制

1. 在 Isaac Sim 导入 description/robot.urdf，固定基座，保留关节名称，核对米制比例、初始姿态与驱动增益。桌子和物块需在 Isaac 场景中单独布置，URDF 只描述机器人。
2. 启用 ROS 2 Bridge。将关节状态发布器指向机器人的 Articulation，使用仿真时钟，在 /isaac/joint_states 发布 18 个活动关节。设置与录制终端一致的 ROS_DOMAIN_ID。
3. 录制前执行 `ros2 topic echo /isaac/joint_states --once` 核对名称与时间。然后运行 `ros2 bag record -s mcap -o isaac_trial /isaac/joint_states`，完成单次实验后 Ctrl+C 停止。不要在同一段中复位仿真时钟。
4. 回到网页的「本地部署 → Isaac Sim」导入未压缩 MCAP 或 JointState JSONL。每段至多 32 MB、30000 帧、24 小时。要求一个 JointState 话题、完整同名的 18 轴、时间戳严格递增、位置在模型范围内。导出时只重映射回放话题，不执行输入文件中的程序。

[ROS 2 robot_state_publisher](https://github.com/ros/robot_state_publisher) · [rosbag2](https://github.com/ros2/rosbag2) · [Isaac Sim URDF](https://docs.isaacsim.omniverse.nvidia.com/latest/importer_exporter/import_urdf.html)


## 医疗康养 · 轮椅旁物品递送

供长者和行动不便者取用。放稳后双臂撤回，交接限于托盘。人体、轮椅均为静态简化模型，仅作概念仿真。

默认接线说明。双侧常闭限位，升降节点 41 / 42。人体间距来自仿真，未连接真实传感器。

本次主板和接线以 config/io.json 为准，仅供核对，不连接驱动。

config/task.json 包含左右臂示例关键帧。请在 data/scene.jsonl 查看实际记录，位置单位为米，角度单位为弧度。

clearance 记录运动几何体和静态人体、轮椅之间的最小间距下界，单位为毫米。仅适用于本次仿真的简化碰撞体。
