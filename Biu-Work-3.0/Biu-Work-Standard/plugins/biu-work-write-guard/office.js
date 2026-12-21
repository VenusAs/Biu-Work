// 纯计算，无网络、持久化或 OA 写权限。金额统一按分运算。
const DAY = 86400000
const iso = ms => new Date(ms).toISOString().slice(0, 10)
function date(value) {
  const ms = Date.parse(String(value) + 'T00:00:00Z')
  if (!Number.isFinite(ms) || iso(ms) !== value) throw Error('需要有效的日期 YYYY-MM-DD')
  return ms
}
export function calendar(now = new Date()) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(now)
  const ms = date(today)
  const monday = ms - ((new Date(ms).getUTCDay() + 6) % 7) * DAY
  const week = offset => Object.fromEntries([...'一二三四五六日'].map((d, i) => ['周' + d, iso(monday + (offset*7 + i)*DAY)]))
  return { 时区: 'Asia/Shanghai', 今天: today, 上周: week(-1), 本周: week(0), 下周: week(1) }
}
function integer(n, min = 0) {
  if (!Number.isSafeInteger(n) || n < min) throw Error('数量或计算结果超出范围')
  return n
}
function cents(n) {
  if (typeof n !== 'number' || !/^\d+(\.\d{1,2})?$/.test(String(n))) throw Error('金额需为非负数字，最多两位小数')
  return integer(Math.round(n * 100))
}
function compare(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 500) throw Error('请提供 OA 费用统计 rows 数组')
  const names = new Set()
  let actual = 0, budget = 0
  const departments = rows.map(({部门, 合计, 预算, 超支额}) => {
    if (typeof 部门 !== 'string' || !部门.trim() || names.has(部门.trim())) throw Error('部门缺失或重复')
    names.add(部门.trim())
    const a = cents(合计), b = cents(预算)
    actual = integer(actual + a)
    budget = integer(budget + b)
    const diff = (a-b)/100
    if (超支额 != null && 超支额 !== diff) throw Error('请重新核对 ' + 部门 + ' 的原始统计')
    return { 部门, 合计, 预算, 超支额:diff }
  }).sort((a,b) => b.超支额 - a.超支额)
  const over = departments.filter(row => row.超支额 > 0)
  const sum = list => list.reduce((acc,row) => acc + cents(row.超支额), 0)/100
  const top = over.slice(0,3)
  return { 单位:'元', 部门数:departments.length, 实际合计:actual/100, 预算合计:budget/100,
    净差额:(actual-budget)/100, 超支部门数:over.length, 超支额合计:sum(over), 前三名:top, 前三名超支合计:sum(top), 部门明细:departments }
}
function quoteAmount({ list_price, discount }) {
  const price = integer(cents(list_price), 1)
  if (typeof discount !== 'number' || !(discount > 0 && discount <= 10) || !/^\d+(\.\d+)?$/.test(String(discount))) {
    throw Error('请传入折数，如 8.5 折填 8.5')
  }
  // Express the decimal 折数 as a fraction of ten. Round once, to the nearest fen.
  const [whole, fraction = ''] = String(discount).split('.')
  const divisor = 10n ** BigInt(fraction.length + 1)
  const numerator = BigInt(price) * BigInt(whole + fraction)
  return Number((numerator + divisor / 2n) / divisor) / 100
}
function deadline(end, days) {
  const ms = integer(days) * DAY + end
  if (!Number.isSafeInteger(ms) || ms > date('9999-12-31')) throw Error('截止日期超出范围')
  return iso(ms)
}
export function calculate({ rows, lines, quote, coupon, start_date, end_date, deadline_days, trip_end_date, claim_dates }, now) {
  const result = { ...calendar(now) }
  if ((quote != null || coupon != null) && lines != null) throw Error('报价或券面额需单独核算，不放入费用明细 lines')
  if (quote != null) result.成交价元 = quoteAmount(quote)
  if (coupon != null) {
    const face = integer(cents(coupon.face_value), 1)
    result.优惠券总面额元 = integer(face * integer(coupon.quantity, 1)) / 100
  }
  if (trip_end_date != null || claim_dates != null) {
    if (start_date != null || end_date != null || !trip_end_date || deadline_days == null)
      throw Error('报销期限试算只传行程结束日 trip_end_date、制度天数 deadline_days 和拟报销日数组 claim_dates')
    const end = date(trip_end_date)
    const due = deadline(end, deadline_days)
    const checks = claim_dates === undefined ? [result.今天] : claim_dates
    if (!Array.isArray(checks) || !checks.length) throw Error('拟报销日需为非空日期数组')
    result.报销期限 = {
      行程结束日:trip_end_date, 期限天数:deadline_days, 截止日期:due,
      逐日核对:checks.map(value => {
        const elapsed = (date(value) - end) / DAY
        return { 拟报销日:value, 结束后天数:elapsed,
          结论:elapsed < 0 ? '行程尚未结束' : value > due ? '已超期' : '期限内' }
      })
    }
  } else if (start_date != null || end_date != null || deadline_days != null) {
    const start = date(start_date), end = date(end_date)
    const nights = integer((end-start)/DAY)
    result.期间 = { 开始: start_date, 结束: end_date, 自然日: nights+1, 跨夜数: nights, 结束至今天数: (date(result.今天)-end)/DAY }
    if (deadline_days != null) {
      const due = deadline(end, deadline_days)
      Object.assign(result.期间, { 截止日期: due, 已逾期: result.今天 > due,
        核算说明:'以结束字段为真实行程结束日，仅与今天比较。如需判断拟报销日，请改用 trip_end_date 和 claim_dates 逐日核对。' })
    }
  }
  if (rows != null) result.费用分析 = compare(rows)
  if (lines != null) {
    if (!Array.isArray(lines) || !lines.length || lines.length > 500) throw Error('请提供 1 至 500 项费用')
    let total = 0
    result.明细 = lines.map(({label, unit_price, quantity = 1}) => {
      if (typeof label !== 'string' || !label.trim()) throw Error('缺少费用项目')
      const amount = integer(cents(unit_price) * integer(quantity, 1))
      total = integer(total + amount)
      return { 项目: label, 单价: unit_price, 数量: quantity, 小计: amount/100 }
    })
    result.合计元 = total/100
  }
  return result
}

const day = { type: 'string', description: 'YYYY-MM-DD，按上海时间' }
export const officeTool = {
  name: 'yunfan_check', host: 'independent', isConcurrencySafe: () => true,
  description: '只读。核实报销期限用 trip_end_date（行程结束日）、deadline_days（制度天数）、claim_dates（全部拟报销日），不用 start_date 或 end_date。空参查今天和自然周。实际起止日算天数和晚数。折扣用 quote，优惠券用 coupon，可同时传两个对象，分别计算，禁止混入 lines。lines 只对同一笔费用按单价和数量求和，总额数量填 1。完整 rows 核算季度排名、前三和净差额。不审批、不提交。',
  parameters: { type:'object', additionalProperties:false, properties:{
    quote: { type:'object', required:['list_price','discount'], additionalProperties:false, properties:{
      list_price:{type:'number',description:'标准报价（元）'}, discount:{type:'number', maximum:10, description:'折数，8.5 折填 8.5'}
    }},
    coupon: { type:'object', required:['face_value','quantity'], additionalProperties:false, properties:{
      face_value:{type:'number',description:'单张面额（元）'}, quantity:{type:'integer',minimum:1}
    }},
    rows:{type:'array',items:{type:'object',required:['部门','合计','预算'],properties:{
      部门:{type:'string'},合计:{type:'number'},预算:{type:'number'},超支额:{type:'number'}
    }}},
    start_date:{...day,description:'实际出发日 YYYY-MM-DD，仅计算行程时使用'},
    end_date:{...day,description:'实际返回日 YYYY-MM-DD，不能填拟报销日'},
    deadline_days:{ type:'integer',minimum:0,description:'现行制度规定的期限天数，从行程结束日后开始计算' },
    trip_end_date:{...day,description:'核对报销期限的唯一基准日，即行程结束日 YYYY-MM-DD'},
    claim_dates:{type:'array',minItems:1,items:day,description:'用户询问的所有拟报销日。与 trip_end_date、deadline_days 一起传，省略时核对上海今天'},
    lines: { type:'array', items:{ type:'object', required:['label','unit_price'], additionalProperties:false,
      properties:{ label:{type:'string'}, unit_price:{type:'number',minimum:0}, quantity:{type:'integer',minimum:1} } } }
  } },
  output: { schema:{type:'string'}, render:(_, value) => [{type:'text', text:value}] },
  async execute(args) { return JSON.stringify(calculate(args)) }
}

const names = { TRIP:'出差申请', TRAVEL_EXPENSE:'差旅报销', LEAVE:'请假调休', DISCOUNT:'报价折扣', COUPON:'优惠券发放', SEAL:'合同用印' }
const labels = {
  trip_no:'关联出差单', description:'说明', over_standard_approval_no:'超标审批单', destination:'目的地', start_date:'开始日期', end_date:'结束日期',
  purpose:'事由', visit_target:'拜访对象', transport_mode:'交通方式', transport_budget:'往返交通费（元）', lodging_per_night:'住宿单价（元）',
  nights:'晚数', local_transport_budget:'市内交通费（元）', over_standard_reason:'超标说明', leave_type:'假别', days:'天数', reason:'原因', medical_cert:'医院证明',
  doc_name:'文件', doc_type:'文件类型', counterparty:'对方单位', contract_amount:'合同金额（元）', seal_type:'印章', legal_review_no:'法务审核编号', copies:'份数',
  customer_name:'客户', product:'产品', list_price:'原价（元）', discount:'折扣（折）', campaign_name:'活动', face_value:'面额（元）', quantity:'张数', threshold:'门槛（元）',
  valid_days:'有效天数', channel:'渠道', type:'类型', date:'日期', amount:'金额（元）', invoice_no:'票号', invoice_title:'发票抬头', note:'备注'
}
const clean = x => String(typeof x === 'object' ? JSON.stringify(x) : x).replace(/[\r\n\t\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ' ')
const field = ([k, v]) => clean(Object.hasOwn(labels,k) ? labels[k] : k) + '　' + clean(v)
function amount(code, data) {
  let lines
  if (code === 'TRAVEL_EXPENSE') lines = data.items.map(x => ({label:x.type, unit_price:x.amount}))
  if (code === 'TRIP') {
    const nights = integer(data.nights || (date(data.end_date)-date(data.start_date))/DAY)
    lines = [{label:'往返',unit_price:data.transport_budget},{label:'市内',unit_price:data.local_transport_budget}]
    if (nights) lines.push({label:'住宿',unit_price:data.lodging_per_night, quantity:nights})
  }
  if (code === 'COUPON') lines = [{label:'优惠券',unit_price:data.face_value,quantity:integer(data.quantity,1)}]
  if (lines) return calculate({lines}).合计元
}
export function review(exec) {
  const args = exec.arguments || {}
  const end = '允许一次将立即写入 OA。如需修改，请先拒绝，再说明改动。'
  if (exec.name.endsWith('withdraw_application')) {
    return ['Biu-Work OA · 撤回申请','单号　' + clean(args.application_no || '未提供'),'原因　' + clean(args.reason || '未填写'), end].join('\n')
  }
  const {form_code:code, data} = args
  const title = Object.hasOwn(names,code) ? names[code] : clean(code || '申请')
  const rows = ['Biu-Work OA · 提交' + title]
  if (!data || typeof data !== 'object') return rows.concat('参数异常，请拒绝并核对申请内容。').join('\n')
  try {
    const total = amount(code, data)
    if (total != null) rows.push('合计　¥ ' + total.toLocaleString('zh-CN', {minimumFractionDigits:2}))
  } catch { rows.push('无法核算合计，请先拒绝并核对金额。') }
  for (const entry of Object.entries(data)) {
    if (entry[0] !== 'items' || !Array.isArray(entry[1])) rows.push(field(entry))
    else entry[1].forEach((it, i) => rows.push('第 ' + (i+1) + ' 笔　' + Object.entries(it || {}).map(field).join(' · ')))
  }
  return rows.concat(end).join('\n')
}
