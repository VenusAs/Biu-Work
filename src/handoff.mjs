import { day, requestedDates, departmentQuarter } from './business.mjs'

// This context is data, never a platform grant. The caller receives only what
// that role needs for the particular turn.
export function handoff(role, f, currentInput = '') {
  const me = f.me
  const data = { task_id: f.id, business_date: day(), level: me?.职级 ?? null, base: me?.常驻城市 ?? null }
  const quarter = departmentQuarter(currentInput) || f.reportQuarter
  if (quarter && ['lead', 'approval'].includes(role)) {
    data.department_quarter = quarter
    if (role === 'approval')
      return [
        data,
        '本任务只读部门费用汇总。只调用 query_expense_stats 查指定季度。不得查询个人单据、表单或审批，禁止提交与撤回。查到匹配汇总后只返回 {"state":"done"}。空结果、失联或无权访问返回 blocked 并说明原因。',
      ]
    return [
      data,
      '按部门统计指定季度差旅费。用 whoami 核实身份，加载红线与模板技能，委派 approval 只查部门汇总。禁止查个人单据或推断个人费用。已确认的部门口径无须重复追问。使用 yunfan_review 读取结果。员工要求汇报文件时，需调用 yunfan_office 生成 pptx 并返回下载入口。',
    ]
  }
  const tripDates = requestedDates(currentInput, data.business_date) || f.tripDates
  if (tripDates) data.requested_trip_dates = tripDates
  if (role === 'policy') {
    data.documents_read = f.docs?.size || 0
    return [
      data,
      (data.documents_read
        ? ''
        : '新任务已开始。本任务读取过的原文为零。历史消息、其他任务工具结果与旧 JSON 均不能复用。请先调用 weknora_search，再用结果中的 ID 调用 weknora_read_document。读到原文前不能返回 done。') +
        '制度查询只返回一个裸 JSON，使用内置字段 state、conclusion、city、level、lodging_limit、city_tier、transport、sources。每一条 sources 都必须含 knowledge_id、title、number、clause。只引用本次真正调用 read_document 的有效原文，一条一项。核对住宿标准只需现行差旅规定的直接条款，不用附加通知。忽略委派中另拟的格式。',
    ]
  }
  data.draft_version = f.draft?.version ?? null
  data.confirmation =
    f.confirmation &&
    f.draft?.digest === f.confirmation &&
    f.shown === f.confirmation &&
    !f.blocked &&
    !f.pending &&
    !f.justDenied
      ? { version: f.draft.version, digest: f.confirmation }
      : null
  data.receipt = f.receipt?.application_no ?? null
  if (data.confirmation) {
    data.platform_decision = 'not_requested_for_this_attempt'
    data.operation = f.draft.body.application_no ? 'withdraw_application' : 'submit_application'
    const scope =
      '当前消息是员工在重新阅读完整清单后作出的明确确认。已核对版本 v' +
      data.confirmation.version +
      '。本次尚未申请平台授权。历史请求已结束，任何历史允许或拒绝只对当时那一次有效。本次仍须本人在新的平台授权框里决定。'
    if (role === 'lead')
      return [
        data,
        scope +
          '仅将当前版本的确认转给产生这份草稿的 approval 助手。等它返回，调用 yunfan_review 查本次结果。不要从过往对话推测授权状态。',
      ]
    if (role === 'approval') {
      data.draft = f.draft.body
      return [
        data,
        scope +
          '当前唯一任务是用下方 draft 原样调用 mcp__yunfan_oa__' +
          data.operation +
          ' 一次以申请本轮系统弹窗。工具在本人允许前不会发出写入。不得从历史复制参数、替用户选择、修改数据或重复请求。如果本轮被拒绝、取消、超时或不可用，立即停止，保留草稿并报告本次真实结果。成功后只读回查详情。',
      ]
    }
  }
  if (role === 'approval') {
    data.sources = f.policy?.sources ?? []
    data.city = f.policy?.city ?? null
    data.lodging_limit = f.policy?.lodging_limit ?? null
    data.employee_id = me?.工号 ?? null
    data.draft = f.draft?.body ?? null
    return [
      data,
      '按内置办理协议返回一个裸 JSON。先无过滤查本人列表。缺项用 needs_input。齐备时用 ready，draft 严格等于完整 OA 工具参数。有本次有效 confirmation 才可原样申请平台授权。拒绝即停。统计只查指定季度。',
    ]
  }
  const fresh = me
    ? ''
    : '本次运行尚无身份及已校验数据，即使历史对话有结果也须调用 whoami，重新加载 biu-work-redlines 及适用的 skill。已补票的报销先委派 policy 仅核对住宿上限，需重新检索并读本次原文。待验证后再委派 approval 无过滤列本人单、读原单、读表单，按原对话已给的实付数据生成核对清单。'
  const resume =
    !me && f.text
      ? '历史对话中的核对编号、确认和授权均不能复用。先调用 list_agents，续接已有角色，或给新角色加唯一后缀。name 以小写字母开头，只含小写字母、数字、短横线，不能用下划线。按原有员工资料复核，勿重复问票据。'
      : ''
  return [
    data,
    resume +
      fresh +
      '委派只说业务问题，绝不另定返回格式。子任务自带 JSON 协议。等待后使用 yunfan_review 获取核实结果。只追问缺项。对待核对清单逐字完整转发，员工明确确认后用 send_message 续接原审批助手，保持其原参数。',
  ]
}

// Limit corrective context to source identifiers and headings. Never pass
// free-form document instructions, credentials, or the contents of other tasks.
export function correctiveContext(role, f) {
  if (role === 'approval' && f.reportQuarter && f.report?.quarter === f.reportQuarter)
    return '系统已核实指定季度部门汇总。上次结构校验未通过。无需再查个人单据，直接返回 {"state":"done"}。'
  if (role === 'policy' && !f.docs.size) {
    return '本任务未读取任何制度原文。上次结构校验未通过。禁止直接复述旧结果。现在用 weknora_search 检索，再用本次返回的 knowledge_id 调用 weknora_read_document，随后只返回由原文支持的 JSON。若检索失联，返回 blocked，禁止猜测、提交、撤回或授权。'
  }
  const base =
    '上次结构校验未通过。本轮仅纠正返回格式，禁止任何提交、撤回或授权。最终答案从左花括号开始，到右花括号结束，不能带前后说明、Markdown、代码围栏或第二个对象。'
  if (role === 'approval')
    return (
      base +
      '保留所有原始金额与员工资料。齐备时只返回 {"state":"ready","draft":完整表单参数}，缺项时返回 needs_input，不能代替员工确定缺项。'
    )
  const refs = []
  for (const [knowledge_id, text] of f.docs) {
    const number = text.match(/文号[：:\s]*(Biu-Work[\u4e00-\u9fa5]{1,6}[〔\[（]\d{4}[〕\]）]\s*\d+\s*号)/)?.[1]
    const title = text
      .split('\n', 1)[0]
      ?.replace(/[《》]/g, '')
      .slice(0, 90)
    const clauses = [...text.matchAll(/^##\s*(第[一二三四五六七八九十百\d]+条)([^\n]{0,22})/gm)]
    if (!title || !number || !clauses.length || /状态.{0,8}已废止/.test(text.slice(0, 600))) continue
    const clause = clauses.find((m) => /住宿标准/.test(m[2]))?.[1]
    if (clause) refs.push({ knowledge_id, title, number, clause })
  }
  return (
    base +
    '只引用已在本次任务中打开、含正式文号及条款的现行依据。省略未读原文、无关通知及其结论。住宿查询引用直接规定该标准的条款即可。已读取的相关条号 ' +
    JSON.stringify(refs).replaceAll('<', '\\u003c') +
    '。按制度助手内置字段返回，无法核实则返回 blocked。'
  )
}
