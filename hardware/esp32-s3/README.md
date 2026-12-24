# SophiMotion ESP32-S3 下位机原型

[打开 A13 接线图](http://127.0.0.1:8765/#wiring/research/A13_printing/graph)后选择 Jetson Orin NX 和 SophiMotion ESP32-S3。这里保存科研平台默认分配，网页改线后请从当前工作台重新导出。

[端子表](terminal_map.csv)包含现场配电、回流、隔离、逻辑侧、驱动和反馈连接。[供电清单](power.csv)区分传感器自耗、预留容量和待核项。[ROS 2 工作区](orin-nx-ros2.zip)包含同一版表格、引脚配置、[输入采集程序](sophi_motion/sophi_motion.ino)和 A13 的 MuJoCo 示例轨迹。

## 接插件分配

| 接口 | 功能 | 原型板端子 | 逻辑侧 |
|---|---|---|---|
| J1 | 左上限位 | 1 棕 VCC，2 蓝 GND，3 黑 SIGNAL | 隔离 DI1 → GPIO8 |
| J2 | 左下限位 | 同 J1 | 隔离 DI2 → GPIO9 |
| J3 | 右上限位 | 同 J1 | 隔离 DI3 → GPIO10 |
| J4 | 右下限位 | 同 J1 | 隔离 DI4 → GPIO11 |
| J5 | 左外置编码器 | 1 +5 V，2 0 V，3/4 A+/A−，5/6 B+/B− | AM26LV32E → GPIO4 / 5 |
| J6 | 右外置编码器 | 同 J5 | AM26LV32E → GPIO6 / 7 |
| J7 | 逻辑电源 | 1 +5 V，2 GND | 预留 1 A，稳压到 3.3 V |
| USB | 上位机通信 | D− / D+ | GPIO19 / 20 |

J1–J4 示例使用[欧姆龙 E2B-M12KS04-WP-C2 2M](https://www.ia.omron.com/data_pdf/cat/e2b_d116-e1_1_6_csm1012652.pdf?id=3203)三线 NPN 常闭接近开关，要求金属检测目标。棕线接现场 24 V，蓝线接现场 0 V，黑线接隔离输入。每只自耗最多 10 mA，另计输入负载。假设隔离输出导通下拉、逻辑侧 3.3 V 上拉，正常 LOW，触发 HIGH。切换干接点需另配对应输入回路。禁止将现场 24 V 接入 GPIO 或跨接隔离两侧地。

## 程序与限制

[ESP32-S3-WROOM-1-N8](https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32s3/schematic-checklist.html) 使用 Arduino-ESP32 3.0.5，目标 ESP32S3 Dev Module，启用 USB CDC On Boot。

```sh
arduino-cli compile -b esp32:esp32:esp32s3:CDCOnBoot=cdc sophi_motion
```

USB CDC 按 115200 bps 配置，每约 20 ms 输出一行 CSV，依次为左编码器计数、左上限位、左下限位、右编码器计数、右上限位、右下限位。1 表示触发。编码器按 A 相上升沿计数、B 相判向。量产前需验证方向、最高频率及丢计数。

双臂和升降规划接上位机的四路 USB-CAN，固件仅采集输入。ROS 2 示例用于轨迹回放与配置检查，不控制实机。J1–J7 是拟定编号，未制作 PCB 或实测。实际接线前还需确认端子方向、隔离器电路、独立供电防反灌、保护和断电制动。软件限位不承担硬件急停或垂直轴防坠功能。
