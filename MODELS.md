# 模型、数据与运行依赖

## 模型与服务

本项目无需模型权重，没有模型下载目录、API 密钥、远程推理或第三方在线地图依赖。未部署 DeepSeek 或其他大模型，未调用外部生成服务。

- parse.cjs 以本地中文规则拆分餐品、地点、时间和积分。无法确定时留空，由用户手填。protocol.cjs 与 logic.cjs 负责 TT/1 消息、半径与规则判断、主人确认和状态机。消息格式参考 [A2A 规范](https://a2a-protocol.org/latest/specification/)，没有接入外部 A2A 服务。
- 语音输入仅在用户点击、浏览器支持 [SpeechRecognition.processLocally](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/processLocally) 且本机具备中文识别能力时启用。应用不自动安装语言包，不上传语音。浏览器提供的识别引擎型号和权重版本不由本项目控制。未验证实体设备中文听写，可直接打字。
- [Geolocation API](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition) 仅用于单次本机推荐。定位能力与系统权限由浏览器和操作系统提供，应用不接收设备坐标。底图与地标目录本地读取。桌面提醒为可选浏览器功能。
- dolphin.svg 为本地 AI 辅助绘制插图，页面标明来源。运行不需要图像模型。

## 可核验的版本

| 组件 | 来源、许可 | 用途和安装位置 |
|---|---|---|
| Node.js 24.22.3 | [Node.js 发行档案](https://nodejs.org/dist/v24.22.3/) · [许可与第三方声明](https://github.com/nodejs/node/blob/v24.22.3/LICENSE) | 运行时，系统 PATH 中的 node.exe。使用内置 node:sqlite、http、crypto 等，无 npm 生产依赖 |
| SQLite 3.54.1 | [SQLite 公有领域说明](https://sqlite.org/copyright.html) | 随 Node 提供，可用 node:sqlite 执行 SELECT sqlite_version() 查询版本 |
| Leaflet 1.9.4 | [发行说明与下载](https://leafletjs.com/download.html) · [BSD-2-Clause](geo11/vendor/LICENSE) | 随包 geo11/vendor，无需在线加载 |
| OpenStreetMap | [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) | 2026-12-19 武汉珞珈山片区提取数据，geo11/sites.js 与 geo11/wuhan.js。可用 [源数据和构建说明](geo11/source/README.md) 重建 |
| Playwright 1.62.1 | [Microsoft Playwright](https://playwright.dev/) · [Apache-2.0](https://github.com/microsoft/playwright/blob/main/LICENSE) | 仅复测或录制需要。安装至测试机器可解析的 node_modules，配合 [Microsoft Edge](https://www.microsoft.com/edge)（本次 159.0.4402.55，按微软软件条款） |
| FFmpeg 9.0.2 | [FFmpeg 官方站](https://ffmpeg.org/) · [许可依据构建配置](https://ffmpeg.org/legal.html) | 仅制作视频使用，含 libx264 的构建通过环境变量 FFMPEG 指定，不随工程分发 |
