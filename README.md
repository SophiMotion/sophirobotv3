# SophiRobot V3

[在线工作台](https://sophimotion.github.io/sophirobotv3/) · [仿真库](https://sophimotion.github.io/sophirobotv3/#playground) · [3D 打印上下料](https://sophimotion.github.io/sophirobotv3/#sim/research/A13_printing) · [可视化接线](https://sophimotion.github.io/sophirobotv3/#wiring/research/A13_printing/graph)

SophiMotion 双臂机器人设计、MuJoCo 仿真及 ROS 2 部署工作台。仓库名为 sophirobotv3，当前设备模型沿用 SophiRobot V2 的机械参数及命名。浏览器中可选科研、教学、行业、康养四种形态，支持键鼠遥操、示教采集、策略复测和数据导出。

![A13 打印工位](A13-review/print-final.png)

## 在线与本机运行

GitHub Pages 提供静态页面，建议使用支持 WebGL 2 和 WebAssembly 的桌面浏览器。仿真在浏览器中执行。Arduino Q 的 ADB 编译烧录依赖本机工作台。ROS 2 回放需要在目标主机运行导出的工作区。ESP32-S3 方案处于原型阶段，示例固件仅采集输入，接线图不作为已验证的施工图。

使用 Node.js 22、npm 和 Python 3 在项目根目录运行以下命令。

```sh
cd web
npm ci
npm run build:pages
python3 -m http.server 8765 --bind 127.0.0.1 --directory dist
```

打开 [本机预览](http://127.0.0.1:8765/)。离线打包使用 `npm run build`，随后可打开 `web/index.html` 或在 web 目录运行 `python3 tools/q_studio.py`。更多操作见[工作台说明](web/WORKBENCH.md)。

## 发布与验证

[Pages 工作流](.github/workflows/pages.yml)在 main 分支更新时安装锁定版本的依赖、生成网页、检查接线逻辑并发布 `web/dist/`。该目录也可单独拷贝到其他静态服务器。静态版按需读取同源的 PNG 和 MuJoCo WASM，离线版将它们嵌入 JS。

在 web 目录执行 `npm run test:wiring`、`npm run test:hardware`、`npm run test:stations`、`npm run test:review` 和 `npm run test:ros` 可分别检查接线、主控选型、四款机器人、打印场景和 ROS 2 数据。

- [项目结构和构建](web/README.md) · [设计说明](web/SophiRobot-V2.md) · [第三方许可](web/licenses/)
- [ESP32-S3 接口、固件和供电表](hardware/esp32-s3/) · [Arduino Q 模板](web/arduino/)
- [四种形态的 GLB 与 ROS 2 示例](applications/) · [A13 场景评审](A13-review/) · [ROS 2 回放](web/ros/README.md)
