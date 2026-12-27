# SophiRobot V3

[在线工作台](https://sophimotion.github.io/sophirobotv3/) · [工作流编排](https://sophimotion.github.io/sophirobotv3/#workflow) · [仿真库](https://sophimotion.github.io/sophirobotv3/#playground) · [SophiStudio](https://sophimotion.github.io/sophirobotv3/#studio) · [研发 Wiki](https://sophimotion.github.io/sophirobotv3/#wiki) · [3D 打印上下料](https://sophimotion.github.io/sophirobotv3/#sim/research/A13_printing) · [硬件选型](https://sophimotion.github.io/sophirobotv3/#wiring/research/A13_printing/parts) · [可视化接线](https://sophimotion.github.io/sophirobotv3/#wiring/research/A13_printing/graph)

SophiMotion 双臂机器人设计、MuJoCo 仿真及 ROS 2 部署工作台。仓库名为 sophirobotv3，当前设备模型沿用 SophiRobot V2 的机械参数及命名。浏览器中可选科研、教学、行业、康养四种形态，支持键鼠遥操、示教采集、策略复测和数据导出。

![A13 打印工位](A13-review/print-final.png)

## 工作流编排

从「整机设计」右侧进入「工作流编排」，SophiMotion 主线在 M03 确定系统接口后，分为机械、嵌入式与算法三路，各含五个节点。三路在 M04 汇合。SophiGo 教育和 ProFabX 工程模型保留独立的分支设置。拖动节点调整顺序，在右侧配置执行角色、技能、输入输出和细分步骤。「试运行」检查依赖并生成执行批次，不会向设备发送命令。

改动保存在当前浏览器。使用「导出工作流」生成 JSON、Markdown 执行单或独立 HTML。旧版工作流的草稿可通过「更多操作」导入 JSON。AI 编排支持离线预排，仅在用户配置服务并点击生成后才向该服务发送编排请求。请勿把密钥填入任务正文。

## 工作台介绍

从「工作台」右上角打开[工作台介绍](https://sophimotion.github.io/sophirobotv3/#roadmap)，可查看结构验证、样机联调、在线仿真和端侧部署四个研发阶段。关闭介绍后回到当前场景。

点击[工作台](https://sophimotion.github.io/sophirobotv3/#sim/research)左上角的机型图片，从科研平台、教学实验、行业工位和医疗康养中选择机型。点击「仿真场景」可按分类、名称或编号浏览 26 个场景的缩略图。切换机型会保留当前场景，切换场景会保留机型。选中图片后直接进入 MuJoCo，点击「开始演示」播放。

## 研发 Wiki

从 [Wiki](https://sophimotion.github.io/sophirobotv3/#wiki) 按周查阅 Fab Academy 和 MIT CBA 的作业与讲义。通过搜索框查找作者、技术主题或工作流编号。每周都可跳转到相关工程节点，查看项目练习、交付物与验收条件。右上角支持导出整库 ZIP、全量或单周 JSONL。

[分周资料和检索字段](web/wiki/README.md) · [双臂机械设计](https://sophimotion.github.io/sophirobotv3/#wiki/12) · [系统集成](https://sophimotion.github.io/sophirobotv3/#wiki/16)

## SophiStudio 项目目录

在「工作台」右侧打开 [SophiStudio](https://sophimotion.github.io/sophirobotv3/#studio)，按分类浏览，或用 Ctrl / ⌘ + K 搜索项目名称和用途。分类可直接分享，例如[机器人设计](https://sophimotion.github.io/sophirobotv3/#studio/robotics)。项目在新标签页打开，保留当前检索条件。原应用继续由各自站点维护，运行时需要联网，部分硬件工具还需要本地服务。

目录随站点打包，预览图按需加载。网页版首次打开目录时读取 [SophiStudio 官网](https://sophistudio.com/) 的版本标记。新版发布时只解析公开分类、项目文字和网址，不执行远程脚本。网络异常、格式变化或链接校验失败时保留内置目录。直接打开本地 HTML 和板端应用时使用内置版本。

在 `web` 目录执行以下命令，可从已更新的 SophiStudio 发布仓库刷新内置目录和预览图。同步只读取指定 Git 版本，常规构建无需访问该仓库。

```sh
npm run sync:studio -- /path/to/workflow origin/main
npm run test:gallery
npm run build:pages
```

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

在 web 目录执行 `npm run test:products` 可检查产品图、规格、接线与程序是否一致。执行 `npm run test:wiring`、`npm run test:hardware`、`npm run test:stations`、`npm run test:review` 和 `npm run test:ros` 可分别检查接线、主控选型、四款机器人、打印场景和 ROS 2 数据。

- [项目结构和构建](web/README.md) · [设计说明](web/SophiRobot-V2.md) · [第三方许可](web/licenses/)
- [ESP32-S3 接口、固件和供电表](hardware/esp32-s3/) · [Arduino Q 模板](web/arduino/)
- [四种形态的 GLB 与 ROS 2 示例](applications/) · [A13 场景评审](A13-review/) · [ROS 2 回放](web/ros/README.md)
