import { randomUUID } from 'node:crypto'
import {
  assert,
  hash,
  forms,
  validate,
  own,
  stats,
  recoveredReceipt,
  requestedDates,
  day,
  departmentQuarter,
} from './business.mjs'
const prefix = 'mcp__yunfan_oa__'
export const roleTools = {
  lead: [
    'skill',
    'subagent',
    'send_message',
    'wait_agent',
    'list_agents',
    'yunfan_office',
    'yunfan_review',
    prefix + 'whoami',
  ],
  policy: ['weknora_list_knowledge_bases', 'weknora_search', 'weknora_read_document'],
  approval: [
    'list_forms',
    'get_form_schema',
    'list_my_applications',
    'get_application',
    'query_expense_stats',
    'submit_application',
    'withdraw_application',
  ].map((s) => prefix + s),
}
export const writeOp = (name) => [prefix + 'submit_application', prefix + 'withdraw_application'].includes(name)
const flat = (s) => String(s).replace(/[\s《》【】〔〕[\]（）()#*，,。·：:]+/g, '')
const display = (n) => Number(n).toLocaleString('zh-CN', { maximumFractionDigits: 2 })
const action = (body) => (body?.application_no ? '撤回' : '提交')
const getKey = (body) => body.application_no || body.data?.trip_no
export function matchesReview(review, text) {
  const body = review?.split('\n\n').slice(0, -1).join('\n\n')
  return Boolean(body && flat(text).includes(flat(body)))
}
export function printReview(d, me, original) {
  const b = d.body,
    x = b.data,
    withdraw = b.application_no,
    expense = b.form_code === 'TRAVEL_EXPENSE'
  const desc = withdraw ? '撤回申请' : expense ? '差旅报销' : '出差申请'
  const lines = [
    '待核对 · ' + desc + ' · v' + d.version + ' · 核对编号 ' + d.digest.slice(0, 10),
    '申请人 ' + me.姓名 + '（' + me.工号 + '）',
  ]
  if (withdraw)
    lines.push('单号 ' + withdraw + ' · ' + original.title + ' · ' + original.status, '撤回原因 ' + b.reason)
  else {
    const t = expense ? original.data : x
    lines.push(t.destination + '　' + t.start_date + ' 至 ' + t.end_date, '事由 ' + t.purpose)
    if (expense) {
      lines.push('关联出差单 ' + x.trip_no)
      const totals = new Map()
      x.items.forEach((i, k) => {
        totals.set(i.type, Math.round(((totals.get(i.type) || 0) + i.amount) * 100) / 100)
        lines.push(
          k +
            1 +
            '. ' +
            [
              i.type,
              i.date,
              i.invoice_no,
              i.invoice_title,
              display(i.amount) + ' 元',
              i.nights ? i.nights + ' 晚' : '',
              i.note,
            ]
              .filter(Boolean)
              .join(' · '),
        )
      })
      lines.push([...totals].map(([k, v]) => k + ' ' + display(v) + ' 元').join(' / '))
      if (x.over_standard_approval_no) lines.push('超标审批 ' + x.over_standard_approval_no)
      if (x.description) lines.push(x.description)
    } else {
      lines.push(
        '往返' +
          x.transport_mode +
          ' ' +
          display(x.transport_budget) +
          ' 元，住宿 ' +
          display(x.lodging_per_night) +
          ' 元/晚 × ' +
          (x.nights ?? Math.round((Date.parse(x.end_date) - Date.parse(x.start_date)) / 86400000)) +
          ' 晚，市内交通 ' +
          display(x.local_transport_budget) +
          ' 元',
      )
      if (x.visit_target) lines.push('拜访对象 ' + x.visit_target)
      if (x.over_standard_reason) lines.push('超标说明 ' + x.over_standard_reason)
    }
    const chain = [me.直属主管 || '直属主管']
    if (expense) chain.push('财务审核')
    else if (d.total > 3000 || x.over_standard_reason) chain.push(me.部门负责人 || '部门负责人')
    if (!expense && d.total > 10000) chain.push(me.分管副总裁 || '分管副总裁')
    lines.push('预计审批 ' + chain.join(' → ') + '（以 OA 为准）')
  }
  lines.push('合计 ' + display(d.total) + ' 元', '核对无误请回复 确认' + action(b) + '，随后仍需本人在平台授权。')
  return lines.join('\n\n')
}
export function evidence(p, docs, me) {
  assert(p.state === 'done' && p.conclusion && Array.isArray(p.sources) && p.sources.length, '未取得完整制度依据')
  let hasClause = false
  for (const r of p.sources) {
    const text = docs.get(r.knowledge_id)
    assert(
      r.title &&
        r.number &&
        text &&
        [r.title, r.number].every((x) => flat(x).length > 1 && flat(text).includes(flat(x))),
      '仅引用本次已读原文，核对每一项标题和文号，勿将检索摘要列入 sources',
    )
    const notice =
      /通知》?$/.test(r.title) && /状态[：:\s]*现行/.test(text) && !/第[一二三四五六七八九十百\d]+条/.test(text)
    if (notice && [null, undefined, '', '通知正文', '正文', '全文'].includes(r.clause)) {
      r.clause = '通知正文'
    } else {
      assert(
        r.clause && flat(r.clause).length > 1 && flat(text).includes(flat(r.clause)),
        '请用原文的单个条号，附加通知无条号时写通知正文',
      )
      hasClause = true
    }
    assert(!/状态.{0,8}已废止/.test(text.slice(0, 600)), '已废止制度不能作为依据')
  }
  if (p.lodging_limit != null) {
    assert(
      hasClause &&
        me?.职级 === p.level &&
        p.city &&
        Number.isFinite(p.lodging_limit) &&
        p.lodging_limit > 0 &&
        p.sources.some(
          (s) =>
            s.clause !== '通知正文' &&
            docs
              .get(s.knowledge_id)
              .match(/\d+(?:\.\d+)?/g)
              ?.map(Number)
              .includes(p.lodging_limit),
        ),
      '住宿标准、职级或城市未经核实',
    )
  }
  return p
}
export function payload(result) {
  if (result.isError) return null
  let v = result.value?.structuredContent ?? result.value
  if (Array.isArray(v?.content)) {
    const text = v.content.find((b) => b.type === 'text')?.text
    try {
      v = JSON.parse(text)
    } catch {
      return null
    }
  }
  if (v?.result && Object.keys(v).length === 1) v = v.result
  return v
}
export class Flow {
  constructor(session, log = () => {}, ledger = new Map()) {
    this.session = session
    this.id = randomUUID()
    this.log = log
    this.ledger = ledger
    this.start = Date.now()
    this.version = this.count = this.tokens = 0
    this.text = ''
    this.skills = new Set()
    this.docs = new Map()
    this.details = new Map()
    this.schemas = new Map()
  }
  event(event, more = {}) {
    this.log({
      event,
      at: new Date().toISOString(),
      task_id: this.id,
      attempt_id: this.attempt,
      session: hash(this.session).slice(0, 10),
      employee: this.me ? hash(this.me.工号).slice(0, 12) : null,
      ...more,
    })
  }
  user(text) {
    this.attempt = randomUUID()
    this.justDenied = false
    this.noPrompt = false
    this.candidate = null
    if (!this.started) {
      this.event('E1', { model: 'deepseek-v4.1-flash', version: '1.0-r2' })
      this.started = true
    }
    this.text += '\n' + text
    this.last = text
    const quarter = departmentQuarter(text)
    if (quarter || /个人|本人|申请|撤回|查单/.test(text)) this.reportQuarter = quarter
    if (this.reportQuarter && this.report?.quarter !== this.reportQuarter) this.report = null
    const dates = requestedDates(text, day())
    const changedDates = dates && hash(dates) !== hash(this.tripDates || null)
    if (dates) this.tripDates = dates
    if (changedDates && this.trip && !this.trip.application_no) {
      this.trip = this.candidate = null
      this.message = '行程日期已变动。按新日期重新查询同程单并核对预算，旧文件失效。'
      this.full = false
      this.schemas.delete('TRIP')
    }
    this.confirmation = null
    const d = this.draft
    if (
      d &&
      this.shown === d.digest &&
      ['确认' + action(d.body), '核对无误，确认' + action(d.body)].includes(
        text.trim().replace(/[。！!]$/, ''),
      ) &&
      !this.pending
    ) {
      this.confirmation = d.digest
      this.event('E3', { version: d.version, digest: d.digest, action: 'confirmed' })
    } else {
      if (d) this.event('E3', { version: d.version, action: 'invalidated' })
      this.shown = null
      if (changedDates || !/重新列|再列|重新核对|刚才的明细/.test(text)) {
        this.draft = null
        this.review = null
      }
    }
  }
  see(text) {
    // The final line explains what to type. Only the review body, through its
    // total, defines the transaction. Never change punctuation in the OA data.
    if (!this.justDenied && !this.noPrompt && !this.pending && this.draft && matchesReview(this.review, text)) {
      this.shown = this.draft.digest
      this.event('E3', { version: this.draft.version, action: 'shown', digest: this.shown })
    }
  }
  // An assistant's description of an earlier refusal is not a platform event.
  // Expire this attempt, keep its facts for a new review, and never retry it.
  expireUnrequested() {
    if (!this.confirmation || !this.draft || this.pending || this.justDenied || this.blocked) return false
    this.confirmation = this.shown = null
    this.noPrompt = true
    this.event('E3', { action: 'unrequested', version: this.draft.version })
    this.message =
      '本轮没有发起新的系统弹窗，没有发出写入。旧授权不能沿用。请等本人要求重新展示明细，重新核对后再确认。'
    return true
  }
  record(name, value, args) {
    const tool = name.replace(prefix, '')
    if (tool === 'skill') {
      if (value?.name) this.skills.add(value.name)
      return
    }
    if (tool === 'whoami') {
      if (!value?.工号 || (this.me && this.me.工号 !== value.工号)) {
        this.me =
          this.confirmation =
          this.draft =
          this.review =
          this.policy =
          this.report =
          this.trip =
          this.receipt =
          this.list =
          this.allMine =
          this.progress =
          this.newStatus =
            null
        this.pending = this.uncertain = this.candidate = this.shown = null
        this.text = ''
        this.details.clear()
        this.schemas.clear()
        this.docs.clear()
        this.blocked = true
        throw Error('身份变化或认证失败，请重新连接 OA 并新建任务。')
      }
      this.me = value
    }
    if (tool === 'get_form_schema') {
      this.schemas.delete(args.form_code)
      if (value?.form_code === args.form_code) this.schemas.set(args.form_code, value)
    }
    if (tool === 'list_my_applications') {
      const rows = value?.applications
      if (!Array.isArray(rows)) {
        this.list = this.allMine = null
        this.full = false
        this.details.clear()
      } else if (!args.status && !args.form_code) {
        this.list = this.allMine = rows
        this.full = true
        if (this.uncertain) this.refreshedAfterFailure = true
      } else if (this.allMine) {
        // A later filtered query only supersedes its own portion of the list.
        // Never drop evidence of a past reimbursement outside that portion.
        const ids = new Set(rows.map((x) => x.application_no))
        const unchanged = this.allMine.filter(
          (x) =>
            !ids.has(x.application_no) &&
            ((args.form_code && x.form_code !== args.form_code) || (args.status && x.status !== args.status)),
        )
        this.list = this.allMine = [...unchanged, ...rows]
      } else {
        this.list = rows
        this.full = false
      }
    }
    if (tool === 'get_application') {
      this.details.delete(args.application_no)
      assert(value?.application_no === args.application_no, '单据读取失败')
      own(this.list, value)
      this.details.set(value.application_no, value)
      this.progress = value
      this.newStatus = value
      const p = this.uncertain
      if (p && this.full && this.refreshedAfterFailure && recoveredReceipt(p, this.list, value)) {
        this.event('E4', {
          request: p.request,
          status: 'reconciled',
          receipt: hash(value.application_no).slice(0, 12),
          elapsed_ms: Date.now() - this.ready,
        })
        this.ledger.set(p.key, 'accepted')
        this.receipt = {
          application_no: value.application_no,
          amount: value.amount,
          status: value.status,
          url: value.url,
          confirmed_by_query: true,
        }
        if (p.body.form_code === 'TRIP') this.trip = { data: value.data, ...this.receipt }
        this.uncertain = null
        this.blocked = false
      }
    }
    if (tool === 'query_expense_stats') {
      this.report = null
      assert(!this.reportQuarter || args.quarter === this.reportQuarter, '请按员工指定的季度查询部门汇总')
      this.report = stats(args.quarter, value)
    }
    if (tool === 'weknora_search') {
      this.policy = null
      this.hits ??= new Set()
      for (const h of [...(value?.results || []), ...(value?.documents || [])])
        if (h.knowledge_id) this.hits.add(h.knowledge_id)
    }
    if (tool === 'weknora_read_document') {
      const id = args.knowledge_id
      assert(this.hits?.has(id) && value?.content && value.knowledge_id === id, '需要读取本次检索命中的原文')
      this.docs.set(id, (value.page > 1 ? this.docs.get(id) || '' : '') + value.title + '\n' + value.content)
    }
  }
  receive(role, answer) {
    if (role === 'policy') {
      this.policy = null
      assert(
        ['done', 'blocked', 'needs_input'].includes(answer?.state),
        '请按制度助手内置约定返回 state 及有效的原文来源',
      )
      if (answer.state === 'done') this.policy = evidence(answer, this.docs, this.me)
      if (this.policy && this.candidate?.attempt === this.attempt && this.candidate) {
        const body = this.candidate.body
        this.candidate = null
        return this.stage(body)
      }
      this.message = JSON.stringify(answer)
      return
    }
    assert(['done', 'ready', 'needs_input', 'blocked', 'unknown'].includes(answer.state), '审批任务返回状态异常')
    if (this.justDenied || this.noPrompt) return
    if (this.expireUnrequested()) return
    if (answer.state === 'ready') {
      if (
        !answer.draft?.application_no &&
        forms.includes(answer.draft?.form_code) &&
        !this.policy &&
        !this.confirmation &&
        !this.pending
      ) {
        this.draft = this.review = this.shown = null
        this.candidate = { body: structuredClone(answer.draft), attempt: this.attempt }
        this.message =
          '收到待校验的草稿。请先委派 policy 核实目的地、职级与住宿标准并读取有效原文，随后调用 yunfan_review。材料未核实，不能请求确认。'
        return
      }
      return this.stage(answer.draft)
    }
    if (answer.state === 'needs_input' || answer.state === 'blocked')
      this.confirmation = this.draft = this.review = null
    this.message = JSON.stringify({
      state: answer.state,
      missing: answer.missing,
      summary: answer.summary,
      error: answer.error,
      receipt: this.receipt,
      progress: this.progress,
      report: this.report,
    })
  }
  context(body) {
    const detail = this.details.get(getKey(body))
    if (!body.application_no) {
      const city = body.form_code === 'TRIP' ? body.data.destination : detail?.data.destination
      assert(
        this.policy?.city === city && this.policy?.level === this.me?.职级,
        '需要按本人职级、行程和目的地重新查询制度',
      )
    }
    return {
      employee: this.me,
      schema: this.schemas.get(body.form_code),
      list: this.list,
      detail,
      limit: this.policy?.lodging_limit,
      userText: this.text,
      tripDates: this.tripDates || null,
    }
  }
  stage(body) {
    assert(!this.reportQuarter, '部门汇总任务只读，不办理单据')
    assert(!this.pending && !this.blocked, '当前请求正在核对，禁止重提')
    this.draft = this.shown = this.confirmation = this.review = this.candidate = null
    assert(this.full, '请先无过滤查询本人的全部单据')
    assert(this.skills.has('biu-work-redlines') && this.skills.has('biu-work-travel'), '请先加载差旅办理与红线技能')
    const context = this.context(body)
    const total = validate(body, context)
    const version = ++this.version
    const digest = hash([this.me.工号, this.session, this.id, action(body), version, body])
    assert(Number.isFinite(total), '请核对金额')
    const key = hash([
      this.me.工号,
      body.application_no
        ? ['撤回', body.application_no]
        : body.form_code === 'TRIP'
          ? ['TRIP', body.data.destination, body.data.start_date, body.data.end_date]
          : ['EX', body.data.trip_no],
    ])
    assert(!this.ledger.has(key), '相同业务已受理或回执不明，请先查单')
    this.draft = { digest, body: structuredClone(body), version, total, key }
    this.review = printReview(this.draft, this.me, context.detail)
    this.message = this.review
    this.newStatus = null
    if (body.form_code === 'TRIP') this.trip = { data: body.data }
    if (!this.ready) {
      this.event('E2', { form: body.form_code ?? 'withdraw', count: body.data?.items?.length ?? 0 })
      this.ready = Date.now()
    }
    return this.review
  }
  request(name, args) {
    const d = this.draft
    assert(
      this.me && !this.blocked && !this.pending && d && this.confirmation === d.digest && this.shown === d.digest,
      '尚未对当前版本完成核对，请先展示完整明细并等员工明确确认',
    )
    try {
      assert(
        name === prefix + (d.body.application_no ? 'withdraw_application' : 'submit_application') &&
          hash(d.body) === hash(args),
        '申请已变更，必须重新核对',
      )
      assert(!this.ledger.has(d.key), '禁止重复办理，请查单')
      validate(args, this.context(args))
    } catch (error) {
      this.expireUnrequested()
      throw error
    }
    this.confirmation = this.shown = null
    this.pending = { ...d, request: randomUUID(), attempt: this.attempt }
    this.event('E3', { version: d.version, action: 'asked', digest: d.digest, request: this.pending.request })
    return this.pending
  }
  reject(p) {
    if (!p || p !== this.pending || p.sent) return
    this.pending = null
    this.justDenied = true
    this.event('E3', { action: 'denied', request: p.request, version: p.version })
    this.message =
      '本人未授权，本次操作没有发出，已保留原草稿。请等待本人要求重新列出明细并重新确认，不得直接重试。'
  }
  dispatch(p, grant) {
    assert(
      p &&
        p === this.pending &&
        !p.sent &&
        grant === 'allowed-once' &&
        !this.blocked &&
        this.attempt === p.attempt &&
        this.draft?.digest === p.digest &&
        !this.ledger.has(p.key),
      '无有效的一次性授权',
    )
    validate(p.body, this.context(p.body))
    this.ledger.set(p.key, 'unknown')
    p.sent = true
    this.event('E3', { action: 'allowed-once', request: p.request, version: p.version })
  }
  settle(p, v) {
    if (!p || p !== this.pending) return
    if (!p.sent) return this.reject(p)
    const b = p.body
    const success =
      v?.ok === true &&
      v.application_no &&
      v.status &&
      (b.application_no
        ? v.application_no === b.application_no && v.status === '已撤回'
        : v.application_no.startsWith(b.form_code === 'TRIP' ? 'TR-' : 'EX-') && v.amount === p.total)
    const status = success
      ? 'accepted'
      : v?.ok === false && (v.violations?.length || v.error)
        ? 'invalid'
        : 'unknown'
    this.event('E4', {
      request: p.request,
      status,
      receipt: success ? hash(v.application_no).slice(0, 12) : null,
      rules: v?.violations?.map((x) => x.rule),
      elapsed_ms: Date.now() - this.ready,
    })
    if (status === 'invalid') this.ledger.delete(p.key)
    else if (success) {
      this.receipt = v
      this.progress = null
      this.newStatus = v
      this.ledger.set(p.key, 'accepted')
      if (b.form_code === 'TRIP') this.trip = { data: b.data, ...v }
    } else {
      this.blocked = true
      this.uncertain = p
      this.refreshedAfterFailure = false
      this.list = this.allMine = this.progress = this.newStatus = null
      this.full = false
      this.details.clear()
    }
    this.message = status === 'unknown' ? '回执不明，禁止重提。请核对本人单据。' : JSON.stringify(v)
    this.pending = this.draft = this.review = null
  }
}
