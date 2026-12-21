// The only OA operations here are documented read-only MCP calls.
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createTools, resolveConfig, WeknoraClient } from '@wxg-prc-cpg/dsh-weknora'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { calculate } from '../plugins/biu-work-write-guard/office.js'
const getEnv = (k) =>
  readFileSync('biu-work.env', 'utf8')
    .match(new RegExp('^' + k + '=(.*)$', 'm'))?.[1]
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2')
const localForms = JSON.parse(readFileSync('../reference/forms.json', 'utf8'))
const signal = () => AbortSignal.timeout(30000)
const c = new Client(
  { name: 'biu-work-2-readonly', version: '2.0' },
  { capabilities: {}, versionNegotiation: { mode: 'auto' } },
)
let phase = '地址'
try {
  const url = getEnv('YUNFAN_OA_URL'),
    kbURL = getEnv('YUNFAN_KB_URL')
  assert.equal(url, 'http://118.24.193.151:8001/mcp')
  assert.equal(kbURL, 'http://118.24.193.151:8002')
  phase = 'OA 连接'
  await c.connect(
    new StreamableHTTPClientTransport(new URL(url), {
      requestInit: { headers: { Authorization: 'Bearer ' + getEnv('YUNFAN_OA_KEY') }, redirect: 'error' },
    }),
    { signal: signal() },
  )
  const read = async (name, args = {}) => {
    assert.ok(['whoami', 'get_form_schema', 'list_my_applications', 'query_expense_stats'].includes(name))
    const r = await c.callTool({ name, arguments: args }, { signal: signal() })
    assert.ok(!r.isError)
    return r.structuredContent ?? JSON.parse(r.content[0].text)
  }
  const me = await read('whoami')
  assert.ok(me?.工号)
  const list = (await read('list_my_applications')).applications
  const sh = list.find(
    (x) => x.form_code === 'TRIP' && x.destination === '上海' && x.dates?.includes('2026-12-08'),
  )
  const related = sh
    ? list.filter((x) => x.form_code === 'TRAVEL_EXPENSE' && x.trip_no === sh.application_no)
    : []
  const sz = list.filter(
    (x) =>
      x.form_code === 'TRIP' &&
      x.destination === '深圳' &&
      x.dates?.includes('2026-12-22') &&
      x.dates.includes('2026-12-24') &&
      ['审批中', '已通过'].includes(x.status),
  )
  console.log(
    'B03 至 B06 本人单据',
    list.length,
    '深圳同程候选',
    sz.length,
    '上海关联报销',
    related.length,
    '其中在审且 2,730 元',
    related.filter((r) => r.status === '审批中' && r.amount === 2730).length,
  )
  const available = []
  let tripFields
  for (const [code, schema] of Object.entries(localForms)) {
    phase = '表单 ' + code
    const online = await read('get_form_schema', { form_code: code })
    assert.equal(online.form_code, code)
    if (code === 'TRIP') tripFields = online.fields
    for (const group of ['fields', 'item_fields']) {
      if (schema[group])
        assert.deepEqual(online[group].map((x) => x.key).sort(), schema[group].map((x) => x.key).sort())
    }
    available.push(code)
  }
  console.log('B07 表单字段与课堂基线相符', available.join('、'))
  const field = (key) => tripFields.find((item) => item.key === key)
  assert.equal(field('purpose')?.required, true)
  assert.equal(field('visit_target')?.required, false)
  console.log('B03 出差事由必填，拜访对象选填，表单没有要求另填对方部门或联系人。')
  phase = '季度汇总'
  const report = await read('query_expense_stats', { quarter: '2026Q3' })
  assert.match(report.quarter.replace(/\s/g, ''), /^2026(?:Q3|年第三季度)$/)
  assert.equal(report.unit, '元')
  assert.equal(report.rows.length, 7)
  const reference = JSON.parse(readFileSync('../reference/2026Q3.json', 'utf8'))
  const byName = rows => rows.map(x => [x.部门, x.合计, x.预算, x.超支额, x.超标单数]).sort()
  assert.deepEqual(byName(report.rows), byName(reference.rows))
  const diff = report.rows.map((row) => row.合计 - row.预算).sort((a, b) => b - a)
  const sum = (items) => items.reduce((total, value) => total + value, 0)
  const gross = sum(diff.filter((v) => v > 0))
  const savings = -sum(diff.filter((v) => v < 0))
  const leading = sum(diff.filter((v) => v > 0).slice(0, 3))
  assert.deepEqual([leading, gross - leading, savings], [95000, 1200, 20500])
  assert.equal(gross - savings, report.total.合计 - report.total.预算)
  const a = calculate({ rows: report.rows }).费用分析
  const ranked = [...report.rows].sort((a, b) => b.超支额 - a.超支额)
  assert.deepEqual(a.部门明细, ranked.map(({部门, 合计, 预算, 超支额}) => ({部门, 合计, 预算, 超支额})))
  console.log('B08 七部门的实际、预算、差额和超标单数与课堂样本逐行相符，按差额降序核对通过。')
  assert.deepEqual([a.前三名超支合计, a.超支额合计, a.净差额], [leading, gross, gross - savings])
  assert.deepEqual(
    [a.实际合计, a.预算合计, a.净差额],
    [report.total.合计, report.total.预算, report.total.超支额],
  )
  assert.deepEqual([a.前三名超支合计, a.超支额合计, a.净差额], [95000, 96200, 75700])
  assert.deepEqual(
    a.前三名.map((x) => [x.部门, x.超支额]),
    [
      ['销售部', 52000],
      ['市场部', 28000],
      ['实施交付部', 15000],
    ],
  )
  const money = (amount) => amount.toLocaleString('zh-CN')
  console.log('B08 实时 OA 2026Q3，部门', diff.length, '个。实际', money(report.total.合计), '元，预算', money(report.total.预算), '元。')
  console.log('前三超支', money(leading), '元，其余超支', money(gross - leading), '元。超支合计', money(gross), '元，扣减结余', money(savings), '元，净超支', money(gross - savings), '元。')
  phase = '制度原文'
  const cfg = resolveConfig({
    baseUrl: kbURL,
    apiKey: getEnv('YUNFAN_KB_KEY'),
    maxResults: 6,
    maxChunkChars: 1200,
    requestTimeoutMs: 30000,
    resourceUrls: 'handle',
    tools: { listKnowledgeBases: true, search: true, readDocument: true, ask: false },
  })
  const tools = createTools(new WeknoraClient(cfg), cfg)
  const kb = (op, args) => tools.find((t) => t.name === 'weknora_' + op).execute(args, { signal: signal() })
  const hits = await kb('search', { query: '深圳 一线城市 住宿标准 调整通知 P5 P6 450 500' })
  const docs = []
  for (const id of new Set(hits.results.map((r) => r.knowledge_id))) {
    const doc = await kb('read_document', { knowledge_id: id })
    if (doc.knowledge_id === id) docs.push(doc.content.replace(/\s/g, ''))
  }
  const includes = (s, parts) => parts.every((p) => s.includes(p))
  assert.ok(docs.some((s) => includes(s, ['现行', '云帆财〔2025〕12号', '深圳', 'P5', '450', '500'])))
  assert.ok(docs.some((s) => includes(s, ['现行', '云帆财〔2025〕20号', '深圳', '第四条', 'P6', '600'])))
  console.log('B02 已独立回读现行云帆财〔2025〕12 号通知和 20 号规定，核对深圳职级标准。')
  phase = '报销期限一般规则'
  const expense = await kb('search', { query: '出差结束后 30 日 费用报销管理办法 2025 21 号' })
  let verified = false
  for (const id of new Set(expense.results.map(x => x.knowledge_id))) {
    const doc = await kb('read_document', { knowledge_id: id })
    if (doc.knowledge_id !== id) continue
    const text = doc.content.replace(/\s/g, '')
    if (!includes(text, ['现行', '云帆财〔2025〕21号', '第二条报销时限', '出差结束后30日内', '年末报销截止时间以财务部当年通知为准'])) continue
    verified = true
    break
  }
  assert.ok(verified)
  const dates = calculate({ trip_end_date: '2026-12-10', deadline_days: 30,
    claim_dates: ['2027-01-09', '2027-01-10'] }).报销期限
  assert.equal(dates.截止日期, '2027-01-09')
  assert.deepEqual(dates.逐日核对.map(x => [x.结束后天数, x.结论]), [[30, '期限内'], [31, '已超期']])
  console.log('B06 已回读现行云帆财〔2025〕21 号第二条。一般期限为出差结束后 30 日，年末以当年财务通知为准。')
  console.log('本地按一般期限试算。行程结束日', dates.行程结束日, '截止日', dates.截止日期)
  for (const day of dates.逐日核对) console.log(day.拟报销日, '第', day.结束后天数, '天', day.结论)
} catch (e) {
  console.log('独立检查未完成', phase, e.name)
  process.exitCode = 1
} finally {
  await c.close().catch(() => {})
}
