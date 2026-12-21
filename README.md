<div align="center">

<img src="./media/logo.svg" alt="Biu-Work 蓝色帆船标志" width="88" height="88" />

# Biu-Work · AI 办公助手

**说清出差计划，让 Agent 查制度、算预算、准备申请，再把 Excel 和 Word 交给你核对。**

<p>
  <img src="https://img.shields.io/badge/Biu--Work-4.0-356AE6" alt="Biu-Work 4.0" />
  <img src="https://img.shields.io/badge/Node.js-24.22.3-43853D" alt="Node.js 24.22.3" />
  <img src="https://img.shields.io/badge/DeepSeek_Harness-0.3.0--rc.1-4263EB" alt="DeepSeek Harness 0.3.0-rc.1" />
  <img src="https://img.shields.io/badge/Promptfoo-120_cases-7654CE" alt="Promptfoo 120 道评测题" />
  <img src="https://img.shields.io/badge/Ubuntu_%C2%B7_macOS-Web-35435C" alt="Ubuntu 与 macOS 网页版" />
</p>

[操作演示](#demo)　·　[快速开始](#start)　·　[接口说明](#api)　·　[评测结果](#evaluation)　·　[更多文档](#docs)

</div>

---

出差前，员工要翻制度、查同程申请、算三天两晚的预算。月底，财务要把各部门差额汇成一页 PPT，还要解释为什么「超支前三合计」和「公司净超支」对不上。

**Biu-Work** 把模拟 OA、公司知识库和办公文件放进同一个网页工作台。你可以追问条款、修改某一笔费用、下载草稿。提交和撤回前，工作台会请你核对并授权。

> [!TIP]
> **没有课堂账号也能体验。** 直接打开[五分钟演示 PDF](./交付/Biu-Work-3.0-五分钟客户演示/传统办公与Biu-Work-五分钟演示.pdf)，或在本机[启动午休时光](#start)。有 Node.js 和 Chromium 还可以[离线复现下面的申请流程](#tests)。

<a id="demo"></a>

## 🎬 操作演示

**「北京去深圳拜访华南电子谈续约。请先核对。」**

![Biu-Work 4.0 操作实录，从首页发起深圳出差申请，选择飞机经济舱，核对 4,650 元预算后拒绝写入](./media/demo.gif)

上图录自 4.0 的本地模拟测试。选择经济舱后，往返机票 3,000 元、两晚住宿 1,200 元、市内交通 450 元，合计 **4,650 元**。在最后一步点「拒绝」，本次 OA 写入 **0 次**。

| 你想办的事 | 可以直接这样问 |
| --- | --- |
| 查制度 | 我在深圳住一晚能报多少？P5 呢？请对照调整通知，附上文号和条款。 |
| 防止重复报销 | 查一下 2026 年 12 月 8 日至 10 日的上海出差，有关联报销吗？现在到谁审批了？只查询。 |
| 做财务季报 | 把 2026 年第三季度差旅费做成一页 PPT。列出所有部门，分别算超支前三合计、全部超支合计和公司净超支。 |

## 📊 工作流程

```mermaid
flowchart LR
    A[描述任务] --> B[查制度和 OA 原单]
    B --> C{信息齐全吗}
    C -->|缺资料| D[追问缺项]
    D --> B
    C -->|齐全| E[核算金额]
    E --> F[交付答复或文件]
    E --> G[展示待核对清单]
    G -->|本人确认| H{本次授权}
    H -->|允许一次| I[提交并查回执]
    H -->|拒绝| J[停止写入]
```

## ✨ 功能特性

| 能力 | 在工作台里能做什么 |
| --- | --- |
| 📚 制度检索 | 在 WeKnora 查原文和调整通知，核对适用日期、职级、文号与条款 |
| ✈️ 差旅与报销 | 查同程单、关联原申请、逐笔复算，发现缺票、超标或重复报销时提示处理 |
| 🧾 日常审批 | 准备请假、用印、报价和券申请，查看审批进度，按单核对撤回操作 |
| 📈 文件交付 | 生成 Excel 预算、Word 行程、一页 PowerPoint 汇报和给主管的说明 |
| 👥 多人使用 | 远程版支持注册、并发登录，按账号分别保存会话和工作区文件 |
| ⏰ 定时任务 | 设置审批简报、出差检查、到期提醒和每周回顾 |
| 🎧 午休时光 | 设定 1 至 60 分钟的休息时间，听音乐、玩掼蛋或合作桌游「雾港夜航」，到时响铃 |

### 午休时光 · 可独立运行

工作台里点 **连接器 → 午休时光**。想自己玩可以选电脑对手，也可以创建房间邀请同事。独立服务默认只供本机访问，多设备联机请使用团队部署的网页入口。

<details>
<summary>查看午休首页、音乐和两款游戏</summary>

![午休时光的 15 分钟计时、掼蛋、雾港夜航与今日听单](./media/noon.png)

</details>

## 🧱 技术栈

| 层 | 实现 |
| --- | --- |
| 工作台 | DeepSeek Harness `0.3.0-rc.1`、JavaScript、CSS、Web Audio |
| Agent | 通过 AIHubMix 调用 `deepseek-v4.1-flash`，按任务加载六项办公技能 |
| 业务集成 | OA MCP、WeKnora、金额与日期核验工具、写入授权插件 |
| 网页部署 | Node.js、WebSocket、Ubuntu 用户级 systemd 服务、HTTPS 反向代理 |
| 测试与评测 | Node.js Test Runner、Playwright、Promptfoo、SQLite |

## 📁 目录结构

```text
Biu-Work-4.0/                   # 当前版本
├── Biu-Work-Standard/
│   ├── home/skills/            # 差旅、表单、模板、制度、红线、分析
│   ├── plugins/                # 工作台界面、午休时光、写入授权
│   ├── tests/                  # 单元测试与模拟浏览器流程
│   └── biu-work.env.example    # 五项配置的空白模板
├── 远程网页/                   # 注册登录、会话与工作区管理
└── reference/                  # OA 表单参考数据
evaluation-studio/              # 本地评测工作台
promptfoo-eval/                 # 评测用例与执行器
交付/                           # 演示、复测记录和评测集
Biu-Work-2.0/、Biu-Work-3.0/     # 历史版本
src/、agents/、skills/          # 根目录保留的 1.0 差旅助手
```

<a id="start"></a>

## 🚀 快速开始

### 1. 下载项目

以下命令使用 Bash。推荐 **Node.js 24.22.3** 和 npm。4.0 支持的 Node.js 版本范围见 [package.json](./Biu-Work-4.0/Biu-Work-Standard/package.json)。

```bash
git clone https://github.com/VenusAs/Biu-Work.git
cd Biu-Work
```

### 2. 先体验午休时光，无需密钥

```bash
./Biu-Work-4.0/启动午休时光
```

打开 <http://127.0.0.1:3093/>，选「15 分钟」并点击「开始午休」。保留浏览器标签页和声音权限。回到终端按 Ctrl+C 停止。

### 3. 在 Ubuntu 启动完整工作台

从仓库根目录运行。完整对话需要课堂模型、模拟 OA 和知识库三项凭据。没有凭据可以跳到[离线测试](#tests)。

```bash
cd Biu-Work-4.0/Biu-Work-Standard
npm ci --ignore-scripts
test -f biu-work.env || cp biu-work.env.example biu-work.env
chmod 600 biu-work.env
```

在本机编辑 `biu-work.env`，按下表补齐三个 Key。保存后在同一终端执行以下命令。

```bash
cd ..
./启动Biu-Work4 --check
./启动Biu-Work4 --no-open
```

点击终端中 `dsh web` 输出的本机链接，进入「连接器」，确认 OA 和公司知识库均已连接。`--check` 只验证本地配置能否加载。链接内含会话令牌，请勿分享。

## ⚙️ 配置

| 变量 | 用途 |
| --- | --- |
| `AIHUBMIX_API_KEY` | 模型调用凭据，对话与定时任务会使用模型额度 |
| `YUNFAN_OA_URL`、`YUNFAN_OA_KEY` | 课堂 OA 的 MCP 地址和访问凭据 |
| `YUNFAN_KB_URL`、`YUNFAN_KB_KEY` | WeKnora 根地址和只读检索凭据 |

保留[配置模板](./Biu-Work-4.0/Biu-Work-Standard/biu-work.env.example)中的地址。Linux 启动器会校验两个服务地址，接入自建服务还需调整适配代码。`YUNFAN_*` 和 `/api/yunfan/` 沿用原有接口命名。

> [!WARNING]
> **仅使用模拟数据。** 课堂 OA 和知识库使用 HTTP。远程版各账号的文件与对话分开保存，但所有注册用户共用同一个 OA 身份、知识库权限和模型额度。开放注册前请限制访问范围，避免接入真实单据或内部资料。

<a id="api"></a>

## 📡 网页接口

下表列出前端使用的部分内部接口。访问业务数据需要有效的登录会话。详见[登录网关](./Biu-Work-4.0/远程网页/gateway.mjs)和[工作台插件](./Biu-Work-4.0/Biu-Work-Standard/plugins/biu-work-brand/index.js)。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/register` | 打开远程版注册页 |
| POST | `/__yf/register`、`/__yf/login` | 注册或登录 |
| GET | `/api/yunfan/connectors` | 检查 OA 和知识库的连接状态 |
| GET | `/api/yunfan/me`、`/api/yunfan/applications` | 查看共享 OA 身份或其单据列表 |
| GET | `/api/yunfan/kb`、`/api/yunfan/skills` | 查看当前可用知识库和技能 |
| POST | `/__yf/logout` | 结束当前浏览器会话 |

## 🤖 Agent 如何办理申请

1. **查原单。** 先查本人已有申请和现行制度。若同程单已存在，优先核对原单。
2. **算明细。** 工具复算日期、每笔费用和审批条件。修改金额或行程后，再核对更新后的清单。
3. **本人决定是否写入。** 保持默认的「工作区内修改」权限。核对清单后，在下一轮确认，再检查授权卡上的事项、金额和日期。
4. **看回执。** 「允许一次」只针对本次操作。若没有回执，先在「我的单据」查状态，避免重复提交。

## 🖥️ 部署方式

| 使用方式 | 启动入口 |
| --- | --- |
| Ubuntu 本机 | 按快速开始启动，工作台默认监听 `127.0.0.1:3095` |
| Ubuntu 远程网页 | 完成密钥配置后，先停止手动启动的工作台，再按[远程部署指南](./Biu-Work-4.0/远程网页/README.md)配置 3094 登录网关与 HTTPS |
| macOS 桌面 | 安装匹配的 DeepSeek Harness `0.3.0-rc.1`，按照[桌面版说明](./Biu-Work-4.0/Biu-Work-Standard/README.md)启动 `Start.command` |

远程网关负责启动内部工作台。只向用户提供 HTTPS 登录入口，保留 3095 和独立午休服务 3093 的本机访问限制。

<a id="tests"></a>

## 🧪 测试

在仓库根目录执行。下列测试使用本地模拟数据，无需模型或 OA 密钥。

```bash
cd Biu-Work-4.0/Biu-Work-Standard
npm ci --ignore-scripts
npm test
node --test ../远程网页/test/*.test.mjs

# 可选，首次安装浏览器后运行完整的模拟对话
npx playwright-core install chromium
npm run test:web
```

浏览器测试覆盖补充信息、拒绝授权、沿用原单、独立试算和跨年报销期限。运行结束后可在 `Biu-Work-4.0/验收样本/` 查看截图。

<a id="evaluation"></a>

### 4.0 发布评测

下表来自 [2026 年 12 月 16 日的评测报告](./Biu-Work-4.0/Agent评测报告.md)。20 道快速回归题各运行三次，另有 100 道分支与挑战题。两组按各自口径统计。

| 测试集 | 初始结果 | 4.0 结果 |
| --- | ---: | ---: |
| 快速回归，按 60 次尝试统计 | 45/60（75%） | **54/60（90%）** |
| 分支与挑战，按 100 道题统计 | 51/100（51%） | **87/100（87%）** |

快速回归中有 **16/20** 题连续三次通过。报告列出了其余问题及复测过程。要查看题目和判分标准，可打开[120 题题卡](./交付/Biu-Work-3.0-120题完整版/Biu-Work-3.0-120题-流程和题卡.pdf)，或从仓库根目录启动本地评测工作台。

```bash
cd evaluation-studio
npm ci --ignore-scripts
npm start
```

评测工作台默认地址为 <http://127.0.0.1:15680/>，仅供本机使用。

---

<a id="docs"></a>

## 📚 更多文档

| 文档 | 适合谁看 |
| --- | --- |
| [五分钟客户演示](./交付/Biu-Work-3.0-五分钟客户演示/) | 向出差员工和财务人员演示，可下载 HTML 在本机打开 |
| [4.0 发布说明](./Biu-Work-4.0/README.md) | 了解错单拦截、二次确认和费用核验 |
| [服务与账号管理](./Biu-Work-4.0/远程网页/README.md) | 配置反向代理、注册和多端登录 |
| [评测工作台](./evaluation-studio/README.md) | 从需求建立用例、复核失败项、对比不同版本 |
| [1.0 验收记录](./进度.md) · [2.0 上手指南](./Biu-Work-2.0/开始使用.md) · [3.0 功能说明](./Biu-Work-3.0/README.md) | 查阅旧版本的运行方式和演进记录 |

<details>
<summary>展开 1.0 差旅助手的完整操作与复测指南</summary>

以下说明只适用于仓库根目录的 1.0 差旅助手。你可以查制度、准备出差申请、按票报销、查进度或撤回、分析季度费用，也能拿到预算表、行程单和一页汇报。

#### 课堂验收

老师提供了 [1.0 需求文档](课堂资料/原版/Biu-Work-1.0/PRD.md)。本阶段交付一个可以启动演示的版本，并按 A01 到 A08 留下验证记录。你负责在 Biu-Work 里试用、核对业务信息和决定是否授权。交付时对照脱敏调用记录、OA 实际结果和能打开的 Office 文件。2.0 是可选进阶，另建目录。

**接着上次做**　先看[进度与验收记录](进度.md)。一个任务用一段对话，补票、改单、重新核对都在原对话里完成。

#### 课堂演示顺序

以下四步可以直接用现有材料演示，不用再提交或撤回任何单据。

1. **查制度。** 在 Biu-Work 新建任务，问「我去上海出差，住宿还是每晚 550 元吗？」对照本人职级、本次现行结论 600 元/晚及云帆财〔2025〕20 号第四条。
2. **说明报销怎样避免重复。** 打开[首次拒绝记录](验收样本/拒绝后核对.txt)，再看[受理后核对](验收样本/上海受理后核对.txt)。第一次拒绝后没增加单据。重新核对并授权后，五笔费用合计 2,730 元，只生成一张审批中的报销单。可从[脱敏记录](验收样本/实机脱敏记录.txt)查看授权和查单过程。
3. **核对出差申请。** 在原工作区打开 `交付/深圳出差草稿/` 里的预算表和行程单，核对 12 月 22 日至 24 日、三天两晚、4,650 元。点击 Excel 的 E8 查看合计公式。申请仍是草稿，给主管的说明未发送。
4. **汇报季度费用。** 打开 `交付/季度汇报/` 里的一页 PPT。按实际减预算的差额排序，销售部、市场部和实施交付部合计超支 9.5 万元。这个数仅统计前三个超支部门。

源码包只带[老师样例生成的 Office 文件](验收样本/离线测试/Biu-Work产出/)和脱敏记录。样例单号只用于演示。课堂本人文件保留在原工作区，核对结果见[深圳草稿](验收样本/深圳草稿核对.txt)和[季度汇报](验收样本/实机季报核对.txt)。

#### 启动

在本项目终端执行

```sh
./启动Biu-Work
```

按住 Ctrl 或 ⌘ 点击终端的 `dsh web` 本机链接。首次如有「预览版说明」，点「继续」。左下角应显示本人的模拟姓名、部门和职级。快捷问题会填入输入框，按发送才执行。链接带登录凭证，留在自己的设备上。结束后在启动终端按 Ctrl+C。

请使用 Node.js 24.22.3 或更高的 24.x，也可用 26.13.1 及以上。解压后进入项目目录，执行 `npm ci --ignore-scripts`，随后在交互终端用 `./配置Biu-Work` 输入本人保管的课堂 OA Key。仅首次或更换账号时配置。如果解压工具未保留执行权限，先运行 `chmod +x 启动Biu-Work 配置Biu-Work`。

1.0 已关闭 DeepSeek Harness 的思考模式。主角色与两个子角色共用同一模型路由，重启后仍保持关闭。审批和资料核对独立运行。

#### 怎么判断办好了

| 任务 | 看哪里 |
|---|---|
| 查制度 | 看第一句的现行结论，再对照文件名、文号和条款。打开「轨迹」查看身份、检索和读原文的记录。 |
| 申请出差 | 核对目的地、起止日、事由、往返交通、住宿和市内交通预算。受理后在 OA 核对 TR 单号。 |
| 差旅报销 | 只关联本人已通过且未报销的原单。核对每笔日期、票号、抬头和金额。受理后在 OA 核对 EX 单号。 |
| 查单或撤回 | 当前审批人以重新查单的结果为准。只有本人审批中的差旅测试单可以撤回。 |
| 费用分析 | 核对季度、单位和来源。按实际支出减预算的差额从高到低排序。 |
| 文件交付 | 对话下方有下载入口。原件保存在 `办公区/Biu-Work产出/`。重新生成文件时不重复提交申请。 |

**只有本人可以授权。** 「确认提交」或「确认撤回」表示你认可当前明细。系统授权框中的「允许一次」只针对这次操作。发现不一致就点「拒绝」。关闭和拒绝都会停止写入。更改任何字段都要重新核对。回执不明时先查单。单号表示 OA 已受理，审批结果须另查。

#### 维护和复测

| 命令 | 用途 |
|---|---|
| `./启动Biu-Work --check` | 验证本地配置可加载，隐藏密钥值 |
| `./启动Biu-Work --online-check` | 只读核验 OA、WeKnora，再向课堂模型发一条短消息，消耗少量模型用量 |
| `./启动Biu-Work --preview --no-open` | 无凭据预览首页 |
| `npm test` | 离线验证业务规则和三种 Office 文件 |
| `node tests/browser.mjs` | 用本机 Chromium 验证首页和窄屏，需 Playwright 对应浏览器 |
| `node tests/browser.mjs --expense` | 通过本机模拟服务检查补票、核对和真实系统授权控件，不点击允许 |
| `node tests/browser.mjs --expense --repair` | 模拟制度来源、审批数据及展示格式出错，验证修正后重新核对 |
| `node tests/browser.mjs --flow` | 在隔离环境检查三角色、三项技能和出差申请核对 |
| `node tests/browser.mjs --status` | 检查模拟 OA 审批链、当前审批人与查看入口 |
| `node tests/browser.mjs --over-limit` | 检查超标拦截、保留原始金额且不出现授权框 |
| `node tests/browser.mjs --withdraw` | 以本机模拟单核对撤回原因和单独的授权框，测试不放行 |
| `node tests/browser.mjs --files` | 比对浏览器下载和落盘的汇报文件 |
| `npm run trace` | 查看当前账号的脱敏调用、耗时、用量、授权事件和回执 |
| `node tests/verify-oa.mjs` | 只读对照课堂本人单据、申请状态与脱敏回执 |
| `node tests/verify-office.mjs` | 只读对照应用产出的深圳单据及季度汇报与课堂 OA，输出不含姓名或单号 |
| `node tests/verify-office.mjs --draft` | 核对本次 12 月 22 日至 24 日深圳练习的最新未提交文件、逐日安排与预算公式 |
| `node tests/verify-office.mjs --report` | 单独核对应用产出的一页季报，对照 2026 年第三季度 OA 部门汇总 |
| `node tests/verify-office.mjs --offline` | 离线核对样例公式、三天行程及汇报各部门的实际、预算、差额和排名 |
| `npm run bundle` | 在 `交付/` 生成可迁移的源码包，带脱敏调用记录和校验文件 |

只用课堂模拟数据。OA 与 WeKnora 是老师指定的 HTTP 测试服务。模型走 HTTPS，主站超时时本项目可按 [AIHubMix 官方说明](https://api.aihubmix.com/blog/june-2026-release-spotlight-20-new-models)切换同一服务的备用线路。使用 `./启动Biu-Work --primary --online-check` 复查主站并在全通过时切回，使用 `--official-backup` 选择备用线路，重启后生效。

老师的资料保留在 `课堂资料/`，程序使用 `agents/`、`skills/`、`plugins/` 和 `src/`。项目运行环境在 `home/`，测试证据在 `验收样本/`。提交代码时不要附上 `biu-work.env`、运行目录、办公区、私密链接、完整会话或个人截图。

</details>

## 📄 许可

DeepSeek Harness 的许可条款见[第三方许可声明](./Biu-Work-4.0/Biu-Work-Standard/THIRD_PARTY_LICENSE.txt)。仓库尚未为 Biu-Work 自有代码和资料指定统一的开源许可证。
