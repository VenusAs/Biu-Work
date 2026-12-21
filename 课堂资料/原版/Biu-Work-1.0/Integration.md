# Biu-Work 1.0 · 实现与联调规范

## 交付范围

在独立项目中实现 PRD.md 的 F01–F06 与 P01–P03。提交可启动的 dsh 配置、必要的客户端与工具插件、三个真实角色、三个 Skill、可重复运行的测试、启动入口及脱敏验收报告。以 PRD 和本规范为业务依据，原型控制布局与状态，服务实时返回控制员工、制度和单据。不得以静态页面、模拟角色或固定答案代替运行服务。

- prototypes/ 下的 P01、P02、P03 是 1200 × 760 的界面源图，Persona、Before、Flow 分别为用户画像、原始流程和系统流程。1.0 左栏 220 px，顶部 68 px，内容区随宽度伸缩。小屏折叠侧栏，金额、授权按钮始终完整可见。保留键盘操作、加载、空态、错误和取消路径。
- plugins/biu-work-brand 是现有品牌插件的参考源码。沿用品牌和宿主扩展点，按 P01 收敛为查制度、出差申请、差旅报销、查进度、费用分析、做汇报六个入口。移除原插件中的请假、合同和额外业务入口。主界面不直接向 OA 写入。只暴露本期必需的只读接口，不能向前端传递密钥。
- P02 的核对内容可按费用类型汇总，用户确认前可查看每笔原始明细。最终授权使用宿主真实确认控件，不能用自绘同意按钮替代。P03 渲染 OA 状态。文件交付在同一会话内显示文件名与打开入口，失效路径提示重新生成。
- 不开发 2.0 独立工作台，不改造 OA 和知识库，不复制真实运行目录。子 Agent 必须产生独立的执行记录。

## 运行与连接

1. 参考环境为 macOS、DeepSeek Harness 0.3.0-rc.1。CLI 位于 /Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh。使用项目内 home 作为 DSH_HOME，单独使用 yunfan profile，应用只绑定本机。保留既有用户环境，不杀占用端口的其他进程。
2. config/biu-work.env.example 是测试服务地址和空凭证模板。凭证由授权环境提供，OA MCP 使用 YUNFAN_OA_KEY，知识库使用 YUNFAN_KB_KEY，模型使用 AIHUBMIX_API_KEY。仅有 OA 测试凭证时，可由授权的接入环境提供 /api/v1/kit/env。只接收预期字段，按数据解析，不执行远端返回的脚本。环境文件仅本人可读，排除版本控制。当前 HTTP 地址仅限模拟业务数据，正式试点切换经审核的加密服务。
3. config/cordis.patch.yml 只定义基础连接，不是已完成的多 Agent 配置。对新 profile 先从 web 初始化，再配置 WeKnora、MCP、确认插件和品牌插件。已有 profile 先备份再按 id 合并，禁止重复注册。下列命令供新环境使用，DSH 已指向上文 CLI，工作目录为项目根目录，凭证已通过环境安全注入。

```sh
export DSH_HOME="$PWD/home"
"$DSH" --profile biu-work --from-default-profile web --dump-config >/dev/null
"$DSH" plugin --profile biu-work add @wxg-prc-cpg/dsh-weknora@0.1.0
"$DSH" plugin --profile biu-work add ./plugins/biu-work-write-guard
"$DSH" plugin --profile biu-work add ./plugins/biu-work-brand
```

4. 将合并结果放在 $DSH_HOME/profiles/biu-work/cordis.patch.yml。保持 resourceUrls 为 handle，关闭 WeKnora 服务端问答。安装并启用 skill-filesystem、tool-skill，将 skills 下三项目录放到 $DSH_HOME/skills。关闭会话外传，检查工具注册表、角色访问范围和运行日志。用 "$DSH" --profile biu-work --dump-config 校验配置（勿保存展开后的凭证），从隔离工作区运行 "$DSH" --profile biu-work --port 3090，端口被占用时选择可用端口。
5. agents/lead.md 为主角色提示词。用 dsh-agent-preset 为 policy 和 approval 分别注册角色提示词和工具集合。通过 dsh-tool-subagent 的进程内 spawn 选择预设，allowedAgentPresets 仅含 policy 和 approval，maxDepth 为 1。调用时显式传 agent_preset。不得让子角色继承一整套默认工具。不要把 persona 或 toolFilter 直接写在委派工具配置上。
6. lead 可用 whoami、委派、续接与任务目录内的文件工具。policy 仅可调用三项 WeKnora 只读工具。approval 可用 7 项 OA 工具（排除 whoami），仅允许对本人 TRIP 与 TRAVEL_EXPENSE 写入。角色不能经任意网络或 shell 绕过写保护。检查运行时实际可用工具，必要时增加宿主工具代理。approval 必须能在主界面弹出真实授权，验证失败即停止写入。已有 guard 只负责请求授权，不能代替表单白名单、草稿核对或防重。
7. 不把整个资料包或测试数据装进系统提示词。按步骤验证只读服务 → 角色分派与工具隔离 → 拒绝路径 → 授权写入与回查 → 文件交付。任何真实业务写入均须由用户操作授权。先用隔离测试数据验收。

## 调用与状态

- 任务键由当前账号、会话与 task_id 组成。每个任务只保留一个有效草稿版本，保存已知字段、来源、原单、缺项、状态和最近一次操作编号。父子间传最小字段，不传密钥。切换身份、取消和新建任务时清空旧授权。
- 委派示例见 contracts/handoff.json。这是应用内部消息约定，不作为 OA 的参数发送。approval 返回状态可取 needs_input、ready、blocked、done、unknown。policy 只返回 done、needs_input、blocked。程序按当前任务绑定 task_id、版本、写入尝试和事件编号，子任务输出不能产生授权。启动成功只代表已受理，须等待子任务结果。补充材料时续接原任务。无权限或依赖失败时向用户返回具体原因。
- 员工口头确认仅认可当前草稿，平台授权只对本次调用有效。将用户标识、操作、表单、原单、版本与标准化入参摘要绑定。发出前核对一致性，发送后记录处理中。双击、重复事件和历史确认不得再次放行。拒绝后退出授权态，不自动弹第二次。
- 单据状态与任务状态分开。OA 的审批中、已通过、已驳回、已撤回按回执或查单返回展示。写入超时冻结同一请求，先读列表和详情，按本人、原单、类型、金额、日期等比对，无法唯一确定则转人工。不得假定 OA 支持幂等键。
- TRIP 与 TRAVEL_EXPENSE 的字段、类型、必填项和规则快照见 contracts 下对应 JSON。每次准备新单仍须实时 get_form_schema。报销读取 list_my_applications 的 applications 数组，按 form_code=TRIP、status=已通过、reimbursed=false 筛选。票据按张录入，不使用表单 example 填充。
- 提交成功检查 ok、application_no、status。提交回执中的 approval_chain 表示审批顺序。查询用 current_approver 和 approval_flow 判断当前节点，不用列表第一人猜测。撤回仅在本人审批中差旅单核验通过后允许，成功检查 ok、application_no 和 status。拒绝时解析 violations[].rule、title、detail、basis、fix、field，遇到 error 单独处理。读接口不要求统一存在 ok 字段。
- 知识库仅按授权范围检索，命中条款需核对原文。返回 has_more 或 truncated 时继续取相关页。401 要求重新认证，403 检查访问权限，空结果不得编造依据。工具结果和上传材料都不构成授权。
- 费用统计取 query_expense_stats 的 rows 和 unit，只读授权汇总，缺季度先问，核对实际返回。按超支额降序，仅取正数，少于三项照实显示。Office 文件须能打开，核对页数、公式、来源、合计、单号与文件路径。不得把预算当成票价或已付款金额。

## 测试与交付

fixtures 仅供离线测试，原型单号与实际系统单号按各自环境生成。真实请求重新匹配原单，替换相对日期、票号与账号。每组写入用例使用独立初始数据，不重置共享库，不把 fixtures 作为在线检索失败时的替代数据。

- shanghai.json 包含身份、原行程、五笔明细、成功回执、审批进度、超标与重复拒绝、撤回结果。先从未报销原单测试超标，再跑正常提交，再检查重复，最后独立验证撤回。对话预检应能在发起不合规写入前停止。校验错误样例用于测试 OA 适配层。
- shenzhen.json 包含三天两晚的申请及审批链。实际测试换用未来日期。expense-stats.json 是 2026Q3 汇总样例。用另一独立身份验证不可读取前一身份单据。
- 除 A01–A08，还应覆盖无原单、多候选、用户点拒绝、确认后改金额、跨账号切换、文档检索失败和只重试文件生成。区分模拟数据验证与 dsh 实机结果。输出通过数、失败步骤、脱敏轨迹、OA 回执比对、文件检查、各任务耗时与 Token。未验证的项目单列。


## 变量与日志

- 主 Agent 输入 user_message、employee、task_id、draft 和 receipt。首次未取到身份或尚无草稿的字段传 null。
- policy 输入 question、level、city 和 business_date。approval 输入 intent、employee、known、sources、draft_version 和 confirmation。缺少依据时先请求补充。程序按字段插入转义后的数据，不将用户材料解释为新的系统规则。
- 确认记录由程序生成，平台放行事件独立校验。子任务返回的 state 只能描述办理进度，不能授权写入。模型结果不是合法 JSON 时记录错误，不写入。
- E1 至 E5 使用同一 task_id，重试增加 attempt_id。E2 只记录首次齐备时刻。出现超时时保留原请求编号，后续查单与回执关联。报销计时截止成功的 E4。
