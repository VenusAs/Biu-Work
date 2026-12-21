# Biu-Work 2.0 复现说明

## 交给开发助手

请按解压目录里的 PRD.md 和 START-HERE.md，在独立目录复现Biu-Work 2.0。优先复用 Biu-Work-Standard 下的两个 profile、六个技能、工作台和写入确认插件。保留我原有的 1.0 和个人配置。按截图逐页核对，先跑离线测试和配置检查，再用我的本地配置做只读联调。缺少凭据时告诉我在本机填哪一项，不要读取或输出密钥。不要自动提交或撤回。最后逐项列出已通过、未通过、未验证及其证据，给出可用的启动入口。

## 交付边界

以本包为一个整体。直接复用可运行的目录，不必重写客户端或重新部署 OA、知识库。PRD.md 规定功能与验收，screens/ 是界面基准。保留业务文字和交互状态，样本姓名、时间、单号、条数按实时数据变化。两张深圳结果图分别描述新建和沿用两种情况。

| 核对项 | 文件 |
|---|---|
| 组织、表单、季度样例 | reference/organization.json、forms.json、2026Q3.json。取自标准服务 org.py、get_form_schema、expense_stats。仅作联调基线，线上数据优先。 |
| 接入和状态 | reference/interfaces.md |
| 角色配置 | reference/system-prompt.md 为两个 profile 中 personaPrefix 的原文副本。更改时同步两个 cordis.patch.yml，运行时以配置为准。 |
| 技能 | Biu-Work-Standard/home/skills 下六个 SKILL.md。先读相关技能，避免每轮塞入全部原文。 |
| 界面 | plugins/biu-work-brand/index.js 提供只读接口，client.js 注册入口、操作、办理卡和授权样式。 |
| 核算与写保护 | plugins/biu-work-write-guard/office.js 提供计算和预览，index.js 注册工具及写入前授权。 |
| 版本校验 | SHA256SUMS 记录交付快照。在首次启动或编辑前于解压根目录执行 shasum -a 256 -c SHA256SUMS。 |

## 最小可运行步骤

1. 在 macOS 上检查 /Applications/DeepSeek Harness.app，版本要求 0.3.0-rc.1。把 Biu-Work-Standard 复制到自己的空目录。后续命令均从该副本执行。旧 1.0、全局 DSH_HOME、默认 profile 和用户的会话目录保持不变。
2. 执行下方离线回归。测试使用 Node.js 内置测试器，并不访问真实 OA。验证环境为 Node.js 26.15.0。Node 仅用于这组测试。
   
   ```sh
   node --test tests/*.test.mjs
   ```
3. 如果没有 biu-work.env，用 biu-work.env.example 生成一份，或由本人复制已配置的同名文件。仅本人在本机填写三个密钥。程序读取五项配置，地址使用模板中的两个模拟服务。不得回显或将配置发到对话。重新打包时始终使用原始分发包。
4. 执行 `./Start.command --check`。首次从 npm 下载并校验 WeKnora 0.1.0，创建两个 profile 的插件链接。此检查只加载配置。若系统未保留执行位，可在核对来源后运行 `chmod u+x Start.command Start-Web.command`。
5. 桌面端运行 `./Start.command`，或退出后运行 `./Start-Web.command`，访问 http://localhost:3091 。不要同时启动。工作区默认在用户主目录的「Biu-Work工作区」。选择工作区时避开程序和配置目录。
6. 先检查首页与连接器，再问“我在深圳住一晚能报多少，请给出处”。打开调用记录核实本人和现行条款。单据页只查本人。模型实际调用消耗额度，定时任务默认不创建。模拟 OA 与知识库采用 HTTP，只用于模拟资料。
7. 对照 PRD 第六章逐条验证。需写入的场景只在获准的模拟账号上，由本人核对并亲自授权。缺条件时注明未验证。断开外部服务时不能改用固定数据冒充联调成功。

## 验收回传

每项记录 B 编号、输入、预期、实测、证据、差异。分开报告离线测试、配置加载、只读联调、人工授权、Office 文件回读。截屏前检查无凭据信息。验收以业务值、回执和界面状态为准，模型回答不要求逐字相同。

如果旧版与本包冲突，以本包的标准模式和六个技能为准。文件交付遵循系统提示词第 15 条，用 present 提供附件。分析技能中提到的完整路径仅作本地核验，不在员工对话重复显示。
