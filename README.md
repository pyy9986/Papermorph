<div align="center">

# 芯片与微纳制造 · 互动课程

**把公式变成看得见的电路与工艺。**

三门中文互动微课 · 21 个学习单元 · 51 个章节 · 约 5 小时 16 分钟

[进入在线课程库](https://pyy9986.github.io/Papermorph/) · [课程地图](#课程地图) · [本地运行](#本地运行) · [许可与声明](#许可与声明)

[![Deploy GitHub Pages](https://github.com/pyy9986/Papermorph/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/pyy9986/Papermorph/actions/workflows/pages.yml)

</div>

![课程库首页：黑板风的三门互动课程与课程简介](docs/images/library.webp)

这是一个面向微电子、集成电路及相关专业学习者的中文互动课程库，收录 **VLSI 设计、MEMS 与集成电路制造** 三个主题。每节课把中文旁白、动态图解、可操作的参数演示和随堂练习放在同一个页面里：可以暂停、回退、调速，也可以拖一拖曲线里的旋钮，看看参数改变后会发生什么。

所有课程都是纯静态网页，没有后端、数据库或账号系统。学习进度只保存在当前浏览器中，首次打开也无需安装任何东西。

## 课程一览

| 课程 | 内容主线 | 单元 | 章节 | 标称时长 |
| --- | --- | ---: | ---: | ---: |
| [数字集成电路 · VLSI 设计基础](https://pyy9986.github.io/Papermorph/vlsi-design/) | MOS 器件 → CMOS 反相器 → 组合/时序逻辑 → 算术单元 → 存储器 | 8 | 21 | 约 129 分钟 |
| [微机电系统基础 · MEMS 原理与工艺](https://pyy9986.github.io/Papermorph/mems-basics/) | 微纳力学 → 静电/热执行 → 体硅微加工 → 表面微机械加工 | 5 | 13 | 约 93 分钟 |
| [集成电路制造工艺基础](https://pyy9986.github.io/Papermorph/ic-fab/) | 薄膜制备 → 光刻 → 单晶硅/热氧化 → 扩散 → 离子注入与退火 | 8 | 17 | 约 94 分钟 |
| **合计** |  | **21** | **51** | **约 316 分钟** |

> 时长按各章标称时长相加；站点共包含 579 段中文讲解音频。每节的实际进度以页面播放器显示为准。

| VLSI 设计 | MEMS 基础 | 集成电路制造 |
| --- | --- | --- |
| ![VLSI 设计基础目录](docs/images/vlsi-design.webp) | ![MEMS 基础目录](docs/images/mems-basics.webp) | ![集成电路制造工艺基础目录](docs/images/ic-fab.webp) |

## 课程地图

### [数字集成电路 · VLSI 设计基础](https://pyy9986.github.io/Papermorph/vlsi-design/)

从单个 MOS 晶体管出发，走到反相器、逻辑门、时序单元、算术电路和存储器，重点关注电路结构、工作区与延时/功耗之间的取舍。

1. **概述**：数字集成电路演进与 VLSI 设计流程
2. **CMOS 器件与制造工艺**：MOS 结构、阈值与反型；I–V 特性与短沟道效应；漏电、电容与二阶效应
3. **CMOS 反相器**：静态 VTC 与噪声容限；动态 RC 延时；动态/静态功耗与综合优化
4. **组合逻辑电路**：静态互补逻辑；逻辑努力与尺寸设计；有比逻辑、传输管与动态 CMOS
5. **时序逻辑电路**：锁存器与触发器；C²MOS、TSPC 等动态时序单元
6. **同步时序系统**：Setup/Hold、Skew/Jitter；时钟网络、异步电路与 PLL
7. **算术单元**：数据通路与全加器；高速加法器；乘法器与 Wallace 树；AI 存算芯片
8. **存储器**：ROM/Flash；6T SRAM 与 DRAM；译码、预充、灵敏放大与可靠性

### [微机电系统基础 · MEMS 原理与工艺](https://pyy9986.github.io/Papermorph/mems-basics/)

把力学、电学和传热放回微米尺度，再进入体硅与表面微加工，理解「结构为什么这样设计、工艺为什么这样做」。

1. **电学与机械学基本概念**：晶面晶向、应力应变；梁的弯曲与扭转；薄膜应力与谐振
2. **静电敏感与执行原理**：平行板驱动与吸合；叉指梳状驱动与典型 MEMS 器件
3. **热敏感与执行原理**：微尺度传热与热执行器；热电偶、热敏电阻与热式传感器
4. **MEMS 体硅微加工工艺**：各向异性湿法刻蚀；RIE 与 DRIE Bosch；SOI、键合与 SCREAM；基础微纳工艺
5. **表面微机械加工**：牺牲层释放与抗黏附；核心薄膜材料体系与多层工艺

### [集成电路制造工艺基础](https://pyy9986.github.io/Papermorph/ic-fab/)

沿着晶圆剖面，从一层薄膜、一次曝光讲到掺杂与退火，把前道核心制程串成完整的制造流程。

1. **薄膜制备基础与气相沉积**：薄膜特性；CVD；ALD 与单晶外延
2. **金属互连、PVD 与电镀**：蒸发、溅射、电镀与薄膜选型
3. **光刻系统与核心工艺流程**：曝光系统演进；匀胶显影、驻波与对准误差
4. **光刻物理光学与分辨率极限**：夫琅禾费衍射；投影光刻、OAI 与瑞利极限
5. **单晶硅与晶圆制备**：晶体结构与米勒指数；提纯、CZ/FZ 单晶生长
6. **硅的热氧化工艺**：Deal–Grove 模型；掺杂效应、界面电荷、LOCOS 与测厚
7. **高温杂质扩散**：Fick 定律、两步扩散、热预算与薄层电阻
8. **离子注入与退火**：离子注入机与射程分布；损伤退火、沟道效应与浅结

## 学习体验

- **听与看同步** — 每节 4–9 分钟，中文旁白与图解动画按时间轴同步；支持暂停、跳转、调速、字幕与快捷键。
- **动手试参数** — 在可交互的器件特性、曲线、梁结构和工艺截面上改变条件，直接观察结果。
- **随堂检验** — 练习题给出解释与反馈，而不只是对错判断。
- **进度本地保存** — 站点的学习进度保存在浏览器的 `localStorage` 中；无需登录，也不会上传到服务器。
- **自包含静态站** — 每门课都带有自己的引擎副本、音频与资源，可直接托管在 GitHub Pages 或任意静态文件服务器上。

## 本地运行

仓库不需要构建，也不需要安装前端依赖。克隆后，在仓库根目录启动一个静态 HTTP 服务器即可：

```bash
git clone https://github.com/pyy9986/Papermorph.git
cd Papermorph
python -m http.server 8765 --directory project/site
```

然后打开 <http://localhost:8765/>。请使用 HTTP 服务器，而不是直接双击 HTML 文件，否则浏览器的音频与跨文件限制可能影响播放。

只想检查静态文件完整性，也可以直接阅读 `project/site/` 下的 HTML、CSS 与 JavaScript；课程页面没有打包或编译步骤。

## 部署

站点由 GitHub Pages 自动发布：

- 发布源是 `project/site/`，入口为该目录下的 `index.html`。
- 推送到 `main` 且改动了 `project/site/**` 或部署工作流时，[`pages.yml`](.github/workflows/pages.yml) 会自动上传静态文件并部署。
- 也可以在仓库的 **Actions → Deploy GitHub Pages → Run workflow** 手动触发。
- 在线地址：<https://pyy9986.github.io/Papermorph/>。

如果 fork 后想发布自己的版本，请在仓库 **Settings → Pages → Build and deployment** 中将 **Source** 设为 **GitHub Actions**，再推送一次或手动运行工作流。

## 仓库结构

```text
.
├── .github/workflows/pages.yml   # GitHub Pages 自动部署
├── docs/images/                  # README 使用的站点预览图
├── project/site/                 # ★ 发布源：完整静态课程站
│   ├── index.html                # 课程库首页（本项目新增）
│   ├── assets/                   # 首页样式与图标
│   ├── vlsi-design/              # 数字集成电路：21 章
│   ├── mems-basics/              # 微机电系统：13 章
│   ├── ic-fab/                   # 集成电路制造：17 章
│   └── .nojekyll                 # 让 Pages 原样提供静态文件
├── README.md
└── THIRD_PARTY_NOTICES.md        # 第三方许可、内容来源与免责声明
```

每门课都是一个独立目录，通常包含：

```text
<course>/
├── index.html                    # 封面与单元目录
├── unit-art.js                   # 各单元的主题小插画
├── lib/                          # 该课自带的引擎、组件、样式与 MathJax
├── chNN/                         # 章节页面
│   ├── index.html                # 图解、旁白时间轴、交互与练习
│   └── audio/zh/                 # 该节音频与时间数据
└── img/                          # 课程使用的图片资源
```

本仓库有意只发布最终课程站与说明文档。备课时使用的原始教材 PDF、课件、制作工作区、旁白缓存、本地 QA 脚本与压缩包均未纳入版本控制，也不会随 GitHub Pages 发布。`.gitignore` 默认阻止它们被误提交。

## 更新课程

1. 在本地修改或新增 `project/site/` 下的静态文件。
2. 先在本地 HTTP 预览，确认资源路径、音频、交互与练习正常。
3. 提交并推送到 `main`，等待 **Deploy GitHub Pages** 工作流完成。
4. 打开在线地址检查刚改动的课程；若浏览器仍显示旧版本，可强制刷新一次。

每门课的 `lib/` 是独立副本，因此只更新其中一门课时不会影响另外两门课；如果修复通用引擎问题，请同步三份副本后再提交。

## 反馈

发现公式、图示、交互或文案问题时，欢迎到 [Issues](https://github.com/pyy9986/Papermorph/issues) 反馈，并注明课程与章节（例如 `vlsi-design/ch05`）。如果涉及版权或不当转载，也请通过 Issue 指出具体位置。

## 许可与声明

| 内容 | 说明 |
| --- | --- |
| Papermorph 播放引擎及相关软件代码 | MIT License，版权归其原作者所有；完整文本见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) |
| MathJax | Apache License 2.0；许可证副本随三门课的 `lib/` 一同分发 |
| 课程讲解、题目、插图与中文旁白等学习内容 | 除非另有明确说明，未授予开放许可，仅用于学习交流；权利归各自权利人所有 |
| 参考教材与课件 | 原始 PDF 不在本仓库中；本站为非官方学习笔记，不代表教材作者或机构 |

课程中的内容可能存在疏漏或错误，请以正式教材和权威资料为准。中文旁白使用 Microsoft Edge TTS 合成，相关语音服务受其提供方条款约束。

<div align="center">

**如果这些课程对你有帮助，欢迎点一个 Star ⭐，也欢迎指出问题。**

</div>
