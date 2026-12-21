// Classroom acceptance helper. The client is restricted to read-only calls.
import { local } from '../src/env.mjs'
import { hash, amount } from '../src/business.mjs'
import { events } from '../src/trace.mjs'
import { withOA } from '../src/check-online.mjs'

const audit = events()
const receipts = audit.filter((e) => e.event === 'E4' && ['accepted', 'reconciled'].includes(e.status))
// Compare the exact payload first. The classroom API fills omitted invoice
// notes with '' and unused nights with null when it reads an expense back.
function matchesSubmission(v) {
  const data = structuredClone(v.data)
  const matched = () => {
    const digest = hash({ form_code: v.form_code, data }).slice(0, 12)
    return audit.some(
      (e) => e.event === 'tool' && e.ok && e.name === 'mcp__yunfan_oa__submit_application' && e.args === digest,
    )
  }
  if (matched()) return true
  if (v.form_code === 'TRAVEL_EXPENSE') {
    for (const item of data.items) {
      if (item.note === '') delete item.note
      if (item.type !== '住宿' && item.nights === null) delete item.nights
    }
  }
  return matched()
}
function verifyAuthorization(receipt) {
  if (!receipt) return false
  const before = audit
    .slice(0, audit.indexOf(receipt))
    .filter((e) => e.task_id === receipt.task_id && e.event === 'E3')
  const grants = before.filter((e) => e.request === receipt.request && e.action === 'allowed-once')
  const asked = before.find((e) => e.request === receipt.request && e.action === 'asked')
  if (!asked?.digest || grants.length !== 1 || before.indexOf(asked) >= before.indexOf(grants[0])) return false
  const prior = before.slice(0, before.indexOf(asked))
  const confirmation = prior.at(-1)
  const shown = prior.at(-2)
  return (
    confirmation?.action === 'confirmed' &&
    shown?.action === 'shown' &&
    [shown, confirmation].every((e) => e.digest === asked.digest && e.version === asked.version) &&
    confirmation.attempt_id === asked.attempt_id &&
    asked.attempt_id === grants[0].attempt_id
  )
}
const states = ['已通过', '审批中', '已撤回', '已驳回']
const status = (row) => (states.includes(row?.status) ? row.status : '待核实')
try {
  await withOA(local(), async ({ list, get }) => {
    console.log('本人单据总数', list.length)
    const trips = list.filter((r) => r.form_code === 'TRIP')
    const expenses = list.filter((r) => r.form_code === 'TRAVEL_EXPENSE')
    const sh = trips.filter(
      (r) => r.destination === '上海' && r.dates?.includes('2026-12-08') && r.dates?.includes('2026-12-10'),
    )
    const matching = expenses.filter((r) => sh.some((t) => t.application_no === r.trip_no))
    console.log(
      '对应上海原单数',
      sh.length,
      '明确未报销',
      sh.filter((r) => r.reimbursed === false).length,
      '关联报销单数',
      matching.length,
    )
    console.log(
      '本人深圳行程数',
      trips.filter((r) => r.destination === '深圳').length,
      '本人在审差旅数',
      [...expenses, ...trips].filter((r) => r.status === '审批中').length,
    )
    for (const row of [...expenses, ...trips]) {
      const id = hash(row.application_no).slice(0, 12)
      const receipt = receipts.findLast((r) => r.receipt === id)
      if (!receipt && !matching.includes(row)) continue
      const v = await get('get_application', { application_no: row.application_no })
      const ok = v?.application_no === row.application_no && v?.form_code === row.form_code
      if (!ok) {
        console.log('列表与详情不匹配')
        continue
      }
      const result = {
        表单: v.form_code,
        状态: status(v),
        关联程序回执: !!receipt,
        同版核对且一次授权: verifyAuthorization(receipt),
        金额: v.amount,
        列表一致: v.status === row.status && v.amount === row.amount,
        明细合计一致: amount({ form_code: v.form_code, data: v.data }) === v.amount,
        对应提交参数: matchesSubmission(v),
        有当前审批人: !!v.current_approver,
        流程节点数: v.approval_flow?.length,
      }
      if (v.form_code === 'TRAVEL_EXPENSE') {
        const items = v.data.items
        Object.assign(result, {
          票据数: items.length,
          票号唯一: new Set(items.map((x) => x.invoice_no)).size === items.length,
          合规抬头: items.every((x) => x.invoice_title === '云帆科技有限公司'),
          原单一致: sh.some((r) => r.application_no === v.data.trip_no),
          五笔金额一致:
            items
              .map((i) => i.amount)
              .sort((a, b) => a - b)
              .join(',') === '86,124,670,670,1180',
        })
      }
      console.log(JSON.stringify(result))
    }
  })
} catch {
  console.log('只读核对未完成，请检查本人配置和 OA 连接。')
  process.exitCode = 1
}
