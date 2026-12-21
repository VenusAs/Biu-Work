import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
let project
const loader = {
  load({ factory }) {
    project = factory(() => ({ Component: class {} })).projectFlow
  },
}
const src = readFileSync(new URL('../plugins/biu-work-brand/client.js', import.meta.url), 'utf8')
runInNewContext(src.replace('return module.exports;', 'return {projectFlow};'), {
  window: { __ModuleLoader__: loader },
  document: {},
  fetch: async () => ({ json: async () => ({ ok: false }) }),
})
function view(...calls) {
  const nodes = new Map(calls.map((root, i) => [i, { kind: 'tool-call', data: { root } }]))
  return project(
    {
      timeline: { turns: new Map([[1, { status: 'closed' }]]) },
      locations: { getTurn: () => [...nodes.keys()] },
      nodes,
    },
    1,
  )
}
const call = (name, value) => ({
  name: 'mcp__yunfan_oa__' + name,
  kind: 'tool-result',
  content: [{ type: 'text', text: JSON.stringify(value) }],
})
const existing = call('get_application', { application_no: 'TR-20261214-001', amount: 4650, status: '审批中' })
test('B04 查到不同候选单时不代选，单据不能算本次新单', () => {
  const a = view(existing, call('get_application', { application_no: 'TR-20261214-002', status: '已通过' }))
  assert.equal(a.bill, undefined)
  assert.equal(a.readOnly, true)
})
test('B09、B10 写入必须有真实布尔成功值和有效编号才显示新回执', () => {
  for (const name of ['submit_application', 'withdraw_application']) {
    for (const body of [
      { ok: true, application_no: '待确认' },
      { ok: 'false', application_no: 'TR-20261214-001' },
      { ok: true },
    ]) {
      const a = view(existing, call(name, body))
      assert.notEqual(a.status, '已收到回执')
      assert.equal(a.bill, undefined)
    }
  }
})
test('B10 写入未返回、超时或被拒时不沿用之前查到的单号', () => {
  const req = { name: 'mcp__yunfan_oa__submit_application', phase: 'start' }
  assert.equal(view(existing, req).status, '结果待核实')
  for (const error of ['TIMEOUT', 'DENIED']) {
    const row = view(existing, { ...req, kind: 'tool-result', isError: true, error: { code: error } })
    assert.equal(row.bill, undefined)
    assert.notEqual(row.status, '已收到回执')
    assert.equal(row.calls.at(-1).received, false)
  }
})
test('B07 同一问题的折扣和优惠券分开显示，不产生相加的合计', async () => {
  const { officeTool } = await import('../plugins/biu-work-write-guard/office.js')
  const args = { quote: { list_price: 100000, discount: 8.5 }, coupon: { face_value: 5, quantity: 100 } }
  const result = await officeTool.execute(args)
  const value = JSON.parse(result)
  assert.equal(value.成交价元, 85000)
  assert.equal(value.优惠券总面额元, 500)
  assert.equal(value.合计元, undefined)
  const flow = view({
    name: 'yunfan_check',
    kind: 'tool-result',
    argsRaw: JSON.stringify(args),
    content: [{ type: 'text', text: result }],
  })
  assert.equal(flow.calls[0].label, '核算')
  assert.match(flow.calls[0].note, /成交价.*85,000.*券总面额.*500/)
  assert.equal(flow.readOnly, true)
})
