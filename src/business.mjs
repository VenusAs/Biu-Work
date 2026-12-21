import { createHash } from 'node:crypto'
export const forms = ['TRIP', 'TRAVEL_EXPENSE']
export const day = (time = Date.now()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date(time))
export const assert = (condition, reason) => {
  if (!condition) throw Error(reason)
}
export function dateValue(d) {
  const value = Date.parse(d + 'T00:00:00Z')
  assert(
    Number.isFinite(value) && new Date(value).toISOString().slice(0, 10) === d,
    '请核对日期，格式为 YYYY-MM-DD',
  )
  return value / 86400000
}
// Monday starts the business week. Only use a range the employee actually
// supplied, never dates suggested in a model response or in a sample form.
export function requestedDates(text, anchor = day()) {
  const s = String(text || '').replace(/\s+/g, '')
  const match = s.match(
    /(下下|下|本|这)(?:周|星期|礼拜)([一二三四五六日天])(?:到|至|[~～—-])(?:(下下|下|本|这)?(?:周|星期|礼拜))?([一二三四五六日天])/,
  )
  const absolute = s.match(
    /(?:(\d{4})年)?(\d{1,2})月(\d{1,2})日?(?:至|到|[~～—-])(?:(\d{4})年)?(?:(\d{1,2})月)?(\d{1,2})日/,
  )
  const iso = s.match(/(\d{4}-\d{2}-\d{2})(?:到|至|[~～—-])(\d{4}-\d{2}-\d{2})/)
  const last = [match, absolute, iso].filter(Boolean).sort((a, b) => b.index - a.index)[0]
  if (!last) return null
  if (last === iso) return { start_date: iso[1], end_date: iso[2] }
  if (last === absolute) {
    const pad = (s) => s.padStart(2, '0')
    const year = absolute[1] || anchor.slice(0, 4)
    const endMonth = absolute[5] || absolute[2]
    const endYear = absolute[4] || Number(year) + Number(Number(endMonth) < Number(absolute[2]))
    return {
      start_date: [year, pad(absolute[2]), pad(absolute[3])].join('-'),
      end_date: [endYear, pad(endMonth), pad(absolute[6])].join('-'),
    }
  }
  const today = dateValue(anchor)
  const monday = today - ((today + 3) % 7)
  const offset = { 本: 0, 这: 0, 下: 7, 下下: 14 }
  const weekday = (ch) => '一二三四五六日'.indexOf(ch === '天' ? '日' : ch)
  const start = monday + offset[match[1]] + weekday(match[2])
  let end = monday + offset[match[3] || match[1]] + weekday(match[4])
  if (!match[3] && end < start) end += 7
  const fmt = (n) => new Date(n * 86400000).toISOString().slice(0, 10)
  return { start_date: fmt(start), end_date: fmt(end) }
}
export const sum = (arr) => arr.reduce((n, v) => n + Math.round(v * 100), 0) / 100
export const nights = (d) => d.nights ?? dateValue(d.end_date) - dateValue(d.start_date)
export const budget = (d) => sum([d.transport_budget, d.lodging_per_night * nights(d), d.local_transport_budget])
export const amount = (body) =>
  body.form_code === 'TRIP' ? budget(body.data) : sum(body.data.items.map((x) => x.amount))
const canonical = (v) =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, canonical(v[k])]),
        )
      : v
export const hash = (value) =>
  createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex')
export function checkFields(data, fields, label = '') {
  assert(fields?.length && data && typeof data === 'object' && !Array.isArray(data), '请重新读取 OA 表单')
  assert(
    Object.keys(data).every((k) => fields.some((f) => k === f.key)),
    '包含本表单以外的字段',
  )
  for (const f of fields) {
    const v = data[f.key],
      name = label + (f.label || f.key)
    if (v == null || v === '') {
      assert(!f.required, '还缺' + name)
      continue
    }
    if (f.type === 'items') assert(Array.isArray(v) && v.length, '请逐笔补充票据')
    else if (f.type === 'money')
      assert(
        Number.isFinite(v) &&
          v > 0 &&
          Number.isSafeInteger(Math.round(v * 100)) &&
          Math.abs(v * 100 - Math.round(v * 100)) < 1e-6,
        name + '须为正数，最多两位小数',
      )
    else if (f.type === 'int') assert(Number.isSafeInteger(v) && v > 0, name + '须为正整数')
    else if (f.type === 'date') dateValue(v)
    else if (f.type === 'enum') assert(f.options.includes(v), '请核对' + name)
    else
      assert(typeof v === 'string' && v.trim() && v.length <= 2000 && !/[\u0000-\u0008]/.test(v), '请核对' + name)
  }
}
export function available(list, today = day()) {
  return list.filter((x) => {
    if (x.form_code !== 'TRIP' || x.status !== '已通过' || x.reimbursed !== false) return false
    const end = tripData(x).end_date
    return !end || inWindow(end, today)
  })
}
// The MCP list uses a single dates string. Detail records have separate dates.
function tripData(x) {
  const [start_date, end_date] = String(x.dates ?? '').match(/\d{4}-\d{2}-\d{2}/g) ?? []
  return { start_date, end_date, ...x, ...x.data }
}
function inWindow(end, today) {
  const n = dateValue(today) - dateValue(end)
  return n >= 0 && n <= 30
}
export function own(list, detail) {
  const mine = list?.find((x) => x.application_no === detail?.application_no)
  assert(
    mine && forms.includes(mine.form_code) && mine.form_code === detail.form_code,
    '仅支持本人名下的差旅单据',
  )
  return mine
}
export function sameTrip(list, d) {
  return list.filter(
    (x) =>
      x.form_code === 'TRIP' &&
      ['已通过', '审批中'].includes(x.status) &&
      ['destination', 'start_date', 'end_date'].every((k) => tripData(x)[k] === d[k]),
  )
}
// Match a lost receipt using both the employee's latest list and its detail.
// A single approximate match or a missing field must never imply completion.
export function recoveredReceipt(p, list, v) {
  if (!p?.sent || !Array.isArray(list) || !v?.application_no || !v.status) return false
  const b = p.body,
    d = b.data
  const possible = list.filter((row) => {
    if (b.application_no) return row.application_no === b.application_no && row.status === '已撤回'
    if (row.form_code !== b.form_code || row.amount !== p.total) return false
    if (b.form_code === 'TRAVEL_EXPENSE') return (row.trip_no ?? row.data?.trip_no) === d.trip_no
    return ['destination', 'start_date', 'end_date'].every((k) => tripData(row)[k] === d[k])
  })
  if (
    possible.length !== 1 ||
    possible[0].application_no !== v.application_no ||
    possible[0].status !== v.status ||
    v.amount !== p.total
  )
    return false
  if (b.application_no) return v.status === '已撤回' && v.application_no === b.application_no
  if (v.form_code !== b.form_code || !v.data) return false
  if (b.form_code === 'TRIP') return Object.keys(d).every((k) => d[k] === v.data[k])
  if (v.data.trip_no !== d.trip_no || v.data.items?.length !== d.items.length) return false
  const key = (x) =>
    hash([x.invoice_no, x.invoice_title, x.type, x.amount, x.date, x.nights ?? null, x.note || ''])
  return hash(v.data.items.map(key).sort()) === hash(d.items.map(key).sort())
}
export function validate(body, { schema, list, detail, employee, limit, today = day(), userText, tripDates }) {
  assert(employee?.工号 && employee?.职级, '请重新连接 OA')
  assert(Array.isArray(list), '请先查本人单据')
  if (body?.application_no) {
    assert(
      Object.keys(body).sort().join() === 'application_no,reason' &&
        body.application_no === detail?.application_no,
      '请重新核对撤回单号',
    )
    assert(own(list, detail).status === '审批中' && detail.status === '审批中', '只可撤回审批中的本人差旅单')
    assert(typeof body.reason === 'string' && body.reason.trim() && body.reason.length <= 500, '请补充撤回原因')
    return detail.amount
  }
  const { form_code: code, data: d } = body
  assert(
    Object.keys(body).sort().join() === 'data,form_code' && forms.includes(code) && schema?.form_code === code,
    '只支持本人差旅，需读取当前表单',
  )
  checkFields(d, schema.fields)
  const capped = Number(employee.职级.replace(/^P/, '')) < 10
  if (code === 'TRIP') {
    const requiredDates = tripDates === undefined ? requestedDates(userText, today) : tripDates
    if (requiredDates)
      assert(
        d.start_date === requiredDates.start_date && d.end_date === requiredDates.end_date,
        '日期与本人指定行程不符，请重新核对 ' +
          requiredDates.start_date +
          ' 至 ' +
          requiredDates.end_date +
          ' 的同程单、制度和表单',
      )
    const duration = dateValue(d.end_date) - dateValue(d.start_date)
    assert(
      duration >= 0 && duration <= 365 && dateValue(d.start_date) > dateValue(today),
      'R-TRP-01 请核对未来行程日期',
    )
    assert(nights(d) <= duration, '住宿晚数超过行程')
    assert(!sameTrip(list, d).length, '已有同程申请，请查原单，避免重复提交')
    assert(!capped || d.local_transport_budget <= 150 * (duration + 1), 'R-TRP-03 市内交通预算超标')
    assert(Number.isFinite(limit) && limit > 0, '尚未核实住宿标准')
    assert(d.lodging_per_night <= limit || d.over_standard_reason?.trim(), 'R-TRP-02 请补充超标说明')
  } else {
    const source = own(list, detail)
    // The classroom OA reports "reimbursed" in list_my_applications, but returns
    // null on get_application. Always require an explicit false in the list.
    assert(
      d.trip_no === detail?.application_no &&
        source.status === '已通过' &&
        source.reimbursed === false &&
        detail.status === '已通过' &&
        [null, undefined, false].includes(detail.reimbursed),
      'R-TRV-01 请选本人已通过且未报销的原单',
    )
    const trip = detail.data
    const summary = tripData(source)
    assert(
      ['destination', 'start_date', 'end_date'].every((k) => !summary[k] || summary[k] === trip[k]),
      '列表与原单行程不一致，请重新查询',
    )
    assert(inWindow(trip.end_date, today), 'R-TRV-04 原单不在报销期内')
    assert(
      !list.some(
        (x) =>
          x.form_code === 'TRAVEL_EXPENSE' &&
          (x.trip_no ?? x.data?.trip_no) === d.trip_no &&
          ['已通过', '审批中'].includes(x.status),
      ),
      'R-TRV-06 已有报销单',
    )
    const ids = new Set(),
      local = new Map()
    let roomNights = 0
    for (const [i, item] of d.items.entries()) {
      const prefix = '第' + (i + 1) + '笔'
      checkFields(item, schema.item_fields, prefix)
      assert(!ids.has(item.invoice_no.trim().toUpperCase()), prefix + '票号重复')
      ids.add(item.invoice_no.trim().toUpperCase())
      assert(item.invoice_title === '云帆科技有限公司', 'R-TRV-05 ' + prefix + '抬头不符')
      assert(item.date >= trip.start_date && item.date <= trip.end_date, prefix + '费用日期与原单不符')
      if (userText !== undefined) {
        const t = userText.replace(/[,，](?=\d{3}\b)/g, '')
        assert(
          t.includes(item.invoice_no) &&
            t.includes(item.invoice_title) &&
            t.match(/\d+(?:\.\d+)?/g)?.some((n) => Number(n) === item.amount),
          prefix + '票号、抬头或实付金额未经本人提供',
        )
      }
      if (item.type === '住宿') {
        assert(Number.isInteger(item.nights) && item.nights > 0, prefix + '请提供住宿晚数')
        roomNights += item.nights
        assert(roomNights <= nights(trip), '住宿晚数超出原单，请核对')
        assert(Number.isFinite(limit) && limit > 0, '尚未核实住宿标准')
        const rate = item.amount / item.nights
        assert(
          rate <= limit ||
            (trip.over_standard_reason &&
              d.over_standard_approval_no === d.trip_no &&
              rate <= trip.lodging_per_night),
          'R-TRV-02 ' + prefix + '住宿超标，请核对事前审批，保留原金额',
        )
      } else if (item.type === '市内交通') {
        local.set(item.date, sum([local.get(item.date) ?? 0, item.amount]))
        assert(!capped || local.get(item.date) <= 150, 'R-TRV-03 ' + prefix + '当日市内交通超标')
      }
    }
    assert(amount(body) <= 50000, 'R-GEN-02 报销合计超限，请向财务核实')
  }
  return amount(body)
}
export function departmentQuarter(text) {
  const s = String(text || '').replace(/\s/g, '')
  if (
    !/部门|差旅|费用|超支|汇报|报告|PPT/i.test(s) ||
    /本人|个人|我的(?:差旅|费用|报销|单据)|撤回|查单|报销申请/.test(s)
  )
    return null
  const parts = [...s.matchAll(/(\d{4})(?:年)?(?:Q([1-4])|第?([一二三四1-4])季度)/gi)]
  if (parts.length !== 1) return null
  const [, year, q, ordinal] = parts[0]
  const n = q || Number(ordinal) || '一二三四'.indexOf(ordinal) + 1
  return year + 'Q' + n
}
export function stats(q, data) {
  assert(/^\d{4}Q[1-4]$/.test(q), '请指定年份和季度')
  const actual = data?.quarter
    ?.replace(/\s/g, '')
    .replace(/年第([一二三四1-4])季度/, (_, i) => 'Q' + ('一二三四'.includes(i) ? '一二三四'.indexOf(i) + 1 : i))
  assert(q === actual && data.unit && data.source, 'OA 返回季度或来源不符，请重新查询')
  assert(Array.isArray(data.rows) && data.rows.length, '该季度暂无可用数据')
  const rows = data.rows
    .map((r) => {
      assert(r.部门 && Number.isFinite(r.合计) && Number.isFinite(r.预算), 'OA 汇总数据不完整')
      return { name: r.部门, actual: r.合计, budget: r.预算, delta: sum([r.合计, -r.预算]) }
    })
    .sort((a, b) => b.delta - a.delta)
  return {
    quarter: q,
    unit: data.unit,
    source: data.source,
    rows,
    top: rows.filter((r) => r.delta > 0).slice(0, 3),
  }
}
