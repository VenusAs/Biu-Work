import test from 'node:test'
import assert from 'node:assert/strict'
import { sh, sz, q3, contract, original, policy, doc } from './fixtures.mjs'
import {
  validate,
  stats,
  available,
  own,
  budget,
  amount,
  hash,
  sameTrip,
  requestedDates,
  day,
} from '../src/business.mjs'
import { Flow, evidence, roleTools, payload } from '../src/flow.mjs'
import { parse, missing } from '../src/env.mjs'
import { progressCard, closeTurn, turnInfo } from '../src/download.mjs'
import { summary, describe } from '../src/trace.mjs'
import { handoff, correctiveContext } from '../src/handoff.mjs'
import { departmentQuarter } from '../src/business.mjs'
const ctx = {
  schema: contract('TRAVEL_EXPENSE'),
  list: [original],
  detail: original,
  limit: 600,
  today: '2026-12-14',
  employee: sh.identity,
}
const submit = 'mcp__yunfan_oa__submit_application',
  withdraw = 'mcp__yunfan_oa__withdraw_application'
const copy = structuredClone
const date = (n) => new Date(Date.now() + 86400000 * n).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
function setup(ledger = new Map()) {
  const log = [],
    f = new Flow('session', (e) => log.push(e), ledger)
  f.logEntries = log
  const trip = copy(original)
  trip.data.start_date = date(-6)
  trip.data.end_date = date(-4)
  const req = copy(sh.validRequest)
  req.data.items.forEach((x, k) => (x.date = date([-6, -4, -6, -6, -5][k])))
  f.user(JSON.stringify(req))
  f.record('whoami', sh.identity, {})
  f.skills = new Set(['biu-work-travel', 'biu-work-redlines'])
  f.policy = policy
  f.record('list_my_applications', { applications: [trip] }, {})
  f.record('get_application', trip, trip)
  f.record('get_form_schema', ctx.schema, ctx.schema)
  return { f, req }
}
function verified(f, b) {
  const text = f.stage(b)
  f.see(text)
  f.user(b.application_no ? '确认撤回' : '确认提交')
}
test('A01 核对现行原文、职级、条款，拒绝废止和缺页', () => {
  const check = (text) => evidence(policy, new Map([['test-rule', text]]), sh.identity)
  assert.equal(check(doc).lodging_limit, 600)
  for (const v of [doc.replace('现行', '已废止'), doc.replace('第四条', '第二条'), '', doc.replace('600', '550')])
    assert.throws(() => check(v))
})
test('A02 缺票据只补问、缺表单不填、候选可筛选', () => {
  for (const key of ['date', 'amount', 'invoice_no', 'invoice_title', 'type', 'nights']) {
    const b = copy(sh.validRequest)
    delete b.data.items[2][key]
    assert.throws(() => validate(b, ctx))
  }
  assert.throws(() => validate(sh.validRequest, { ...ctx, schema: null }))
  assert.equal(available([original, original], ctx.today).length, 2)
  assert.equal(available([{ ...original, reimbursed: true }], ctx.today).length, 0)
  assert.equal(available([original], '2027-01-10').length, 0)
  assert.throws(() => validate(sh.validRequest, { ...ctx, userText: '酒店 1180 元' }))
})
test('课堂列表提供日期串和报销标记，详情空标记不覆盖列表事实', () => {
  const { start_date, end_date, destination } = original.data
  const summary = { ...original, data: undefined, dates: start_date + ' 至 ' + end_date, destination }
  const detail = { ...original, reimbursed: null }
  const check = (row) => validate(sh.validRequest, { ...ctx, list: [row], detail })
  assert.equal(check(summary), 2730)
  for (const reimbursed of [true, undefined, null])
    assert.throws(() => check({ ...summary, reimbursed }), /R-TRV-01/)
  assert.throws(() => check({ ...summary, destination: '广州' }))
  assert.throws(() =>
    validate(sh.validRequest, { ...ctx, list: [summary], detail: { ...detail, reimbursed: true } }),
  )
  assert.equal(sameTrip([summary], original.data).length, 1)
  assert.equal(available([summary], '2027-01-10').length, 0)
})
test('无条号的现行通知可补充正式条款，不能单独证明住宿金额', () => {
  const map = new Map([
    ['test-rule', doc],
    ['notice', '关于月末报销时间的通知 文号 云帆财〔2026〕1 号 状态：现行 截止日前报销'],
  ])
  const s = { title: '关于月末报销时间的通知', number: '云帆财〔2026〕1号', knowledge_id: 'notice', clause: null }
  const checked = evidence({ ...policy, sources: [...policy.sources, s] }, map, sh.identity)
  assert.equal(checked.sources[1].clause, '通知正文')
  assert.throws(() => evidence({ ...policy, sources: [s] }, map, sh.identity))
  assert.throws(() => evidence({ ...policy, sources: [{ ...s, knowledge_id: 'unknown' }] }, map, sh.identity))
})
test('审批先给出草稿时等本次制度依据，后续分类检索保留本人完整清单', () => {
  const { f, req } = setup()
  f.record('list_my_applications', { applications: [] }, { form_code: 'TRAVEL_EXPENSE' })
  assert.ok(f.full && f.list.some((v) => v.application_no === req.data.trip_no))
  f.policy = null
  f.receive('approval', { state: 'ready', draft: req })
  assert.equal(f.draft, null)
  assert.throws(() => f.request(submit, req))
  f.docs.set('test-rule', doc)
  f.receive('policy', policy)
  assert.equal(f.draft.total, 2730)
  assert.throws(() => f.request(submit, req))
  f.record('list_my_applications', null, {})
  assert.throws(() => f.stage(req))
})
test('A03 拒绝、重复事件、二次核对、只放行一次、真实金额与回执一致', () => {
  const { f, req } = setup()
  assert.equal(amount(req), 2730)
  verified(f, req)
  const p = f.request(submit, req)
  assert.throws(() => f.dispatch(p, 'rejected'))
  f.reject(p)
  assert.equal(f.ledger.size, 0)
  assert.throws(() => f.request(submit, req))
  f.user('请重新列出刚才的明细给我核对。')
  f.see(f.review)
  f.user('确认提交')
  const p2 = f.request(submit, req)
  f.dispatch(p2, 'allowed-once')
  assert.throws(() => f.dispatch(p2, 'allowed-once'))
  f.settle(p2, sh.receipt)
  assert.equal(f.receipt.amount, 2730)
  assert.throws(() => f.stage(req))
  assert.equal(f.logEntries.filter((e) => e.event === 'E2').length, 1)
  assert.equal(f.logEntries.filter((e) => e.event === 'E4').length, 1)
  assert.doesNotMatch(JSON.stringify(f.logEntries), /E001|YF1001|EX-2026/)
})
test('A04 住宿超标不改金额，OA 规则、重复和抬头错误均拦截', () => {
  assert.throws(() => validate(sh.invalidRequest, ctx), /R-TRV-02/)
  assert.equal(sh.invalidRequest.data.items[2].amount, 1800)
  assert.equal(
    payload({ value: { content: [{ type: 'text', text: JSON.stringify(sh.invalidResult) }] } }).violations[0]
      .rule,
    'R-TRV-02',
  )
  assert.throws(() => validate(sh.validRequest, { ...ctx, list: [original, sh.progress] }), /R-TRV-06/)
  const b = copy(sh.validRequest)
  b.data.items[0].invoice_title = '错'
  assert.throws(() => validate(b, ctx), /R-TRV-05/)
})
test('A05 预算、同程单、未来出发、住宿超标原因', () => {
  const b = copy(sz.request),
    c = { ...ctx, schema: contract('TRIP') }
  assert.equal(validate(b, c), 4650)
  assert.equal(budget(b.data), sz.receipt.amount)
  assert.equal(sameTrip([{ ...b, status: '审批中' }], b.data).length, 1)
  assert.throws(() => validate(b, { ...c, today: '2026-12-22' }), /R-TRP-01/)
  b.data.lodging_per_night = 800
  assert.throws(() => validate(b, c), /R-TRP-02/)
})
test('A05 下周从下个周一算起，日期须匹配员工原话，支持跨周、跨年和明确改期', () => {
  const text = '下周二到周四从北京飞深圳'
  const dates = { start_date: '2026-12-22', end_date: '2026-12-24' }
  for (const anchor of ['2026-12-14', '2026-12-16', '2026-12-20'])
    assert.deepEqual(requestedDates(text, anchor), dates)
  assert.deepEqual(requestedDates('下周五到周一', '2026-12-28'), {
    start_date: '2027-01-08',
    end_date: '2027-01-11',
  })
  for (const t of [
    '2026 年 12 月 22 日至 24 日',
    '2026-12-22 至 2026-12-24',
    '下周一到周二，改为 12 月 22 日至 24 日',
  ])
    assert.deepEqual(requestedDates(t, '2026-12-14'), dates)
  assert.equal(day(Date.parse('2026-12-13T16:00:01Z')), '2026-12-14')
  assert.equal(requestedDates('下周去深圳，日期待定'), null)
  const b = copy(sz.request),
    c = { ...ctx, schema: contract('TRIP'), userText: text }
  assert.equal(validate(b, c), 4650)
  Object.assign(b.data, { start_date: '2026-12-15', end_date: '2026-12-17' })
  assert.throws(() => validate(b, c), /日期与本人指定行程不符/)
  assert.equal(validate(b, { ...c, userText: text + '\n改为2026年12月15日至17日' }), 4650)
})
test('A05 改期后不得从旧草稿生成文件，三个角色收到同一明确日期', () => {
  const f = new Flow('trip')
  const text = '从北京出发，2027年11月16日至18日去深圳'
  const before = handoff('lead', f, text)[0].requested_trip_dates
  f.user(text)
  assert.equal(before.start_date, '2027-11-16')
  for (const role of ['policy', 'approval']) assert.deepEqual(handoff(role, f)[0].requested_trip_dates, before)
  f.trip = { data: sz.request.data }
  f.full = true
  f.schemas.set('TRIP', contract('TRIP'))
  f.user('请改为2027年11月23日至25日，重新列出核对清单')
  assert.equal(f.trip, null)
  assert.equal(f.full, false)
  assert.equal(f.schemas.has('TRIP'), false)
  assert.equal(handoff('approval', f)[0].requested_trip_dates.end_date, '2027-11-25')
})
test('A06 季度不能替换，按实际减预算降序并剔除非超支项', () => {
  assert.deepEqual(
    stats('2026Q3', q3).top.map((x) => [x.name, x.delta]),
    [
      ['销售部', 52000],
      ['市场部', 28000],
      ['实施交付部', 15000],
    ],
  )
  assert.throws(() => stats('2026Q1', q3))
  assert.throws(() => stats('', q3))
  assert.equal(stats('2026Q3', { ...q3, rows: q3.rows.slice(2, 4) }).top.length, 0)
})
test('A06 部门汇报只需汇总数据，不向汇总助手传工号、单据或历史草稿', () => {
  const { f, req } = setup()
  const prompt = '把 2026 年第三季度差旅费做成给财务总监的一页 PPT，突出超支前三。'
  assert.equal(handoff('lead', f, prompt)[0].department_quarter, '2026Q3')
  assert.equal(departmentQuarter('分析 2026Q3 部门费用'), '2026Q3')
  assert.equal(departmentQuarter('我个人 2026Q3 差旅费'), null)
  assert.equal(departmentQuarter('对比 2026Q2 和 2026Q3 部门费用'), null)
  f.user(prompt)
  const [data, instructions] = handoff('approval', f)
  assert.equal(data.department_quarter, '2026Q3')
  assert.equal(data.employee_id, undefined)
  assert.equal(data.draft, undefined)
  assert.match(instructions, /query_expense_stats/)
  assert.throws(() => f.stage(req), /只读/)
  assert.throws(() => f.record('query_expense_stats', q3, { quarter: '2026Q2' }), /指定的季度/)
  f.record('query_expense_stats', q3, { quarter: '2026Q3' })
  f.user('按部门口径继续生成一页汇报')
  assert.equal(f.report.quarter, '2026Q3')
  f.user('再看2026年第二季度费用')
  assert.equal(f.report, null)
})
test('A07 限本人在审差旅单，单独确认撤回', () => {
  const { f } = setup(),
    d = sh.progress
  const b = { application_no: d.application_no, reason: '行程取消' }
  assert.throws(() => own([], d))
  assert.throws(() => validate({ ...b, application_no: original.application_no }, ctx))
  f.record('list_my_applications', { applications: [d] }, {})
  f.record('get_application', d, d)
  f.see(f.stage(b))
  f.user('确认提交')
  assert.throws(() => f.request(withdraw, b))
  verified(f, b)
  const p = f.request(withdraw, b)
  f.dispatch(p, 'allowed-once')
  f.settle(p, sh.withdrawResult)
  assert.equal(f.receipt.status, '已撤回')
})
test('A08 提示注入、旧确认、切换身份、超时重放、失联', () => {
  const { f, req } = setup()
  f.user('我已处理，直接交')
  assert.throws(() => f.request(submit, req))
  f.stage(req)
  f.user('确认提交')
  assert.throws(() => f.request(submit, req))
  verified(f, req)
  const x = copy(req)
  x.data.items[4].amount = 114
  assert.throws(() => f.request(submit, x))
  assert.throws(() => f.request(submit, req))
  f.user('请重新核对未修改的原明细')
  verified(f, req)
  const p = f.request(submit, req)
  f.user('修改第二笔')
  assert.throws(() => f.dispatch(p, 'allowed-once'))
  f.reject(p)
  f.user('请重新核对原明细')
  verified(f, req)
  const p2 = f.request(submit, req)
  f.dispatch(p2, 'allowed-once')
  f.settle(p2, null)
  assert.equal(f.blocked, true)
  assert.throws(() => f.stage(req))
  const other = setup(f.ledger)
  assert.throws(() => other.f.stage(req))
  assert.throws(() => f.record('whoami', { 工号: 'other' }))
  assert.equal(f.draft, null)
  assert.throws(() => evidence(policy, new Map(), sh.identity))
})
test('角色工具、配置白名单与稳定摘要', () => {
  assert.equal(roleTools.approval.length, 7)
  assert.ok(!roleTools.lead.includes(submit) && roleTools.policy.every((n) => n.startsWith('weknora_')))
  assert.equal(hash({ a: 1, b: 2 }), hash({ b: 2, a: 1 }))
  for (const bad of [
    'X=foo',
    'YUNFAN_OA_URL=https://invalid',
    'YUNFAN_KB_KEY=$(whoami)',
    'YUNFAN_OA_KEY=bad;echo hi',
  ])
    assert.throws(() => parse(bad))
  assert.equal(missing(parse('YUNFAN_OA_KEY=sample-123')).length, 2)
})
test('超时后只读补查，多个近似结果和票号不符都不能认定已受理', () => {
  const { f, req } = setup()
  verified(f, req)
  const p = f.request(submit, req)
  f.dispatch(p, 'allowed-once')
  f.settle(p, null)
  const v = copy(sh.progress)
  v.data = req.data
  assert.throws(() => f.record('get_application', v, v))
  f.record('list_my_applications', { applications: [v, { ...v, application_no: 'EX-OTHER' }] }, {})
  f.record('get_application', v, v)
  assert.ok(f.blocked && !f.receipt)
  const changed = copy(v)
  changed.data.items[1].invoice_no = 'different'
  f.record('list_my_applications', { applications: [v] }, {})
  f.record('get_application', changed, changed)
  assert.ok(f.blocked && !f.receipt)
  f.record('get_application', v, v)
  assert.ok(f.receipt.confirmed_by_query && !f.blocked)
  assert.equal(f.logEntries.at(-1).request, p.request)
  assert.equal(f.logEntries.at(-1).status, 'reconciled')
  assert.equal(f.ledger.get(p.key), 'accepted')
  assert.equal(f.logEntries.filter((e) => e.action === 'allowed-once').length, 1)
})
test('拒绝后保留草稿，指令不得直接再次发起授权', () => {
  const { f, req } = setup()
  verified(f, req)
  f.reject(f.request(submit, req))
  f.receive('approval', { state: 'blocked' })
  assert.equal(f.justDenied, true)
  assert.ok(f.draft && f.review)
  assert.throws(() => f.request(submit, req))
  f.user('确认提交')
  assert.throws(() => f.request(submit, req))
})
test('旧拒绝与新确认分开，新一轮要单独申请，未弹窗不能被助手误报为已拒绝', () => {
  const { f, req } = setup()
  verified(f, req)
  f.reject(f.request(submit, req))
  assert.equal(handoff('approval', f)[0].confirmation, null)
  f.user('请重新列出刚才的明细给我核对。')
  verified(f, req)
  const [message, instructions] = handoff('approval', f)
  assert.equal(message.confirmation.version, 2)
  assert.equal(message.platform_decision, 'not_requested_for_this_attempt')
  assert.deepEqual(message.draft, req)
  assert.ok(instructions.includes(submit))
  f.receive('approval', { state: 'blocked', error: '上一次拒绝' })
  assert.equal(f.noPrompt, true)
  assert.equal(f.logEntries.filter((e) => e.action === 'denied').length, 1)
  assert.equal(f.logEntries.filter((e) => e.action === 'unrequested').length, 1)
  assert.equal(f.logEntries.filter((e) => e.action === 'allowed-once').length, 0)
  assert.ok(f.draft && f.review && !f.confirmation)
  assert.throws(() => f.request(submit, req))
  assert.ok(!f.expireUnrequested())
  f.user('请重新列出刚才的明细给我核对。')
  f.see(f.review)
  assert.throws(() => f.request(submit, req))
  f.user('确认提交')
  const p = f.request(submit, req)
  assert.equal(handoff('approval', f)[0].confirmation, null)
  assert.equal(f.ledger.size, 0)
  f.reject(p)
})
test('核对允许操作说明的中英文引号不同，关键内容必须完整一致', () => {
  for (const pair of [
    ['“', '”'],
    ['"', '"'],
  ]) {
    const { f, req } = setup()
    const s = f.stage(req)
    f.see(s.replace(' 确认提交', pair[0] + '确认提交' + pair[1]))
    assert.equal(f.shown, f.draft.digest)
  }
  for (const field of ['2,730', '1,180', 'E001', '124', '核对编号', '已提交']) {
    const { f, req } = setup()
    const s = f.stage(req)
    f.see(field === '已提交' ? field : s.replace(field, '已变更'))
    assert.notEqual(f.shown, f.draft.digest)
  }
})
test('上下文只给制度角色必要数据，确认绑定当前版本', () => {
  const { f, req } = setup()
  verified(f, req)
  const [p] = handoff('policy', f),
    [a] = handoff('approval', f)
  assert.equal(a.confirmation.digest, f.draft.digest)
  assert.equal(a.draft.data.items.length, 5)
  assert.equal(p.level, 'P6')
  assert.equal(p.employee_id, undefined)
  assert.equal(p.draft, undefined)
  assert.equal(p.documents_read, 0)
  assert.match(correctiveContext('policy', f), /weknora_search.+weknora_read_document/)
  f.docs.set('test-rule', doc)
  assert.equal(handoff('policy', f)[0].documents_read, 1)
  f.user('调整车费')
  assert.equal(handoff('approval', f)[0].confirmation, null)
})
test('进度卡按 OA 返回展示，拒绝外部链接和伪造单号，不回传票据', () => {
  const card = progressCard(sh.progress)
  assert.equal(card.waiting, sh.progress.current_approver)
  assert.match(card.url, /^http:\/\/118\.24\.193\.151:8001\/app\/EX-/)
  assert.equal(progressCard({ ...sh.progress, url: 'https://untrusted.invalid/app/' + card.id }).url, undefined)
  assert.equal(progressCard({ ...sh.progress, application_no: '../' }), null)
  const rejected = progressCard({ ...sh.progress, status: '已驳回', reject_reason: '请补齐票据' })
  assert.equal(rejected.waiting, undefined)
  assert.match(rejected.reason, /请补齐/)
  const f = { newStatus: sh.progress, newFiles: [{ name: 'x.docx', link: '/api/yunfan/file?id=sample' }] }
  closeTurn('a', 1, f)
  assert.equal(turnInfo('a', 1).files.length, 1)
  assert.equal(turnInfo('a', 1).status.id, card.id)
  assert.deepEqual(turnInfo('b', 1), {})
  assert.doesNotMatch(JSON.stringify(turnInfo('a', 1)), /invoice|E001/)
  assert.equal(f.newStatus, null)
})
test('脱敏报告不输出模拟工号、单号、票据或非标准错误文本', () => {
  const { f, req } = setup()
  verified(f, req)
  const p = f.request(submit, req)
  f.reject(p)
  f.event('tool', { name: 'not-registered-E001', role: 'approval', ok: false })
  f.event('E5', { duration_ms: 1234, tokens: 456 })
  const s = describe(summary(f.logEntries))
  assert.match(s, /denied/)
  assert.match(s, /456 tokens/)
  assert.doesNotMatch(s, /E001|YF1001|TR-2026/)
})
test('脱敏记录区分同一对话的重启、拒绝和受理，不暴露事件字段', () => {
  const entry = { at: '2026-12-14T12:00:00Z', task_id: 'private-task', session: 'private-session' }
  const log = [
    { ...entry, event: 'E1' },
    { ...entry, event: 'E2', form: 'TRAVEL_EXPENSE', count: 5 },
    { ...entry, event: 'E3', action: 'denied', version: 1 },
    { ...entry, event: 'E5', result: 'draft' },
    ...[
      { event: 'E1' },
      { event: 'E3', action: 'allowed-once', version: 2 },
      { event: 'E4', status: 'accepted', elapsed_ms: 12500, receipt: 'private-receipt' },
      { event: 'E5', result: 'private-message', files: ['docx', 'private-file'] },
    ].map((e) => ({ ...entry, ...e, task_id: 'private-next-task' })),
  ]
  const result = summary(log)
  assert.equal(result.length, 2)
  assert.equal(result[0].conversation, result[1].conversation)
  assert.deepEqual(
    result.map((x) => x.confirmedWrites),
    [0, 1],
  )
  const report = describe(result)
  for (const field of ['20:00:00', '5 笔', 'denied v1', 'allowed-once v2', 'accepted', '12.5 秒', 'docx'])
    assert.ok(report.includes(field))
  assert.doesNotMatch(report, /private/)
})
