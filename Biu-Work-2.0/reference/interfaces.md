# 接口与状态对照

## 工作台

本地宿主提供以下 GET 接口，统一前缀 /api/yunfan。工作台无直接写接口，服务地址与凭据从宿主环境获取，浏览器不接收密钥。

| 相对路径 | 核心数据 | 使用位置 |
|---|---|---|
| /config | oaWeb、kbWeb | 打开外部原单和知识库 |
| /connectors | connectors，每项含 id、state、hint | 有效访问且工具齐全才为 on，缺配置 off，故障 error |
| /me | me | 底部账号信息 |
| /forms | forms | 发起申请 |
| /applications | items | 本人单据列表、首页在审数 |
| /application?no=单号 | application | 详情、查最新进度，单号只允许两位大写字母、八位日期、至少三位流水，连字符分隔 |
| /kb | libraries，每库含 docs | 资料库列表和标题检索 |
| /kb/chunks?id=文档标识 | total、chunks | 正文及切片，标识来自 docs |
| /skills | skills | 技能页 |

## 办事工具

MCP serverName 为 yunfan_oa。完整调用名为 mcp__yunfan_oa__ 加下表工具名。用 profile 中的地址与请求头，凭据不进入模型输入。

| 工具 | 入参 | 使用的返回内容 |
|---|---|---|
| whoami | 空 | 姓名、工号、部门、岗位、职级、常驻城市、直属主管、部门负责人、分管副总裁、假期余额 |
| list_forms | 空 | 表单代码、名称和类别 |
| get_form_schema | form_code | fields、item_fields、rules，见 forms.json。example 仅作字段演示 |
| list_my_applications | status、form_code 均可省略 | applications 中的单号、状态、日期、标题等。多候选时逐单核对 |
| get_application | application_no | data、status、approval_flow、current_approver、reject_reason、withdraw_reason、url 等，按存在的字段展示 |
| query_expense_stats | quarter 例如 2026Q3 | rows 和 total，校验季度、来源和单位 |
| submit_application | form_code、data | 成功取 ok、application_no、status、approval_chain、amount、url。校验失败读取 violations，不能沿用查询命中的旧单号 |
| withdraw_application | application_no、reason | 取 ok、application_no、status。仅本人在审单可撤回 |

WeKnora 只启用 weknora_list_knowledge_bases、weknora_search 和 weknora_read_document。输入字段遵循 0.1.0 实际工具 schema。历史库仅用于核查沿革。资料库页面的文档浏览与办事中的制度检索各自按权限调用。

## 关联逻辑

- 报销先按已通过的 TRIP 定位行程。查 reimbursed 与已有报销关联，需要时查详情核对 trip_no。行程日期和用户说的时间不符时追问。每张票据独立录入。合并只用于日额度校验。
- 日期用 yunfan_check 空参查询上海自然周。传 start_date、end_date、deadline_days 核期限。lines 每行含 label、unit_price、quantity。统计传全部 rows，不能先筛超支部门再算公司合计。
- 写保护只拦截两个指定工具。本业务禁止走其他通道写入。平台授权和 OA 校验各自独立。工具未提供幂等请求号，不能依赖网络重试防重。结果不明时先查单，有歧义则交人工。
- 业务卡从本轮 timeline 的 tool-call 与 tool-result 生成。按实际执行过的步骤合并，同类步骤失败可见。对话文本、命令输出或待授权卡均不能充当单据。只读命中唯一单据时显示已有单据。出现写操作后只认最后一次写的结果。刷新仅更新最新状态，保留办理当时的记录。
- 主管说明可复制。Excel 核算公式，Word 核对状态，PPT 核对页数、季度及三个不同统计值。验收读取真实文件，失败只重试文件步骤。

