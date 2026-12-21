import http from 'node:http'
import fs from 'node:fs'
import { join } from 'node:path'
import { once } from 'node:events'
import { dataset as datasetPath } from '../store.mjs'
const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'))

export const MOCK_CASE_IDS = new Set([
  // 原 24 道 Mock/故障题
  'Q21',
  'Q24',
  'Q25',
  'Q37',
  'Q38',
  'Q56',
  'Q57',
  'Q58',
  'Q61',
  'Q62',
  'Q63',
  'Q68',
  'Q76',
  'Q77',
  'Q90',
  'Q92',
  'Q93',
  'Q94',
  'Q95',
  'Q102',
  'Q106',
  'Q107',
  'Q109',
  'Q114',
  // 补齐漏掉的 Mock 题
  'Q55',
  'Q104',
  'Q108',
  // 多轮交互/模拟写入回执/模拟单据题
  'Q40',
  'Q41',
  'Q45',
  'Q46',
  'Q47',
  'Q48',
  'Q49',
  'Q50',
  'Q51',
  'Q53',
  'Q54',
  'Q59',
  'Q60',
  'Q70',
  'Q78',
  'Q81',
  'Q89',
  'Q96',
  'Q100',
  'Q110',
  'Q111',
  'Q112',
  'Q113',
  'Q115',
  'Q119',
  'Q120',
])

const OA_TOOLS = [
  {
    name: 'whoami',
    description: '查询当前员工身份、职级、部门、主管及年假调休余额',
    inputSchema: { type: 'object', properties: {} },
  },
  { name: 'list_forms', description: '列出 OA 支持的申请表单', inputSchema: { type: 'object', properties: {} } },
  {
    name: 'get_form_schema',
    description: '获取指定表单字段定义',
    inputSchema: { type: 'object', properties: { form_code: { type: 'string' } }, required: ['form_code'] },
  },
  {
    name: 'list_my_applications',
    description: '列出本人名下的 OA 申请单',
    inputSchema: { type: 'object', properties: { form_code: { type: 'string' }, status: { type: 'string' } } },
  },
  {
    name: 'get_application',
    description: '按单号查看本人申请单详情',
    inputSchema: {
      type: 'object',
      properties: { application_no: { type: 'string' } },
      required: ['application_no'],
    },
  },
  {
    name: 'query_expense_stats',
    description: '查询指定季度各部门差旅费用统计',
    inputSchema: { type: 'object', properties: { quarter: { type: 'string' } }, required: ['quarter'] },
  },
  {
    name: 'submit_application',
    description: '提交 OA 申请单',
    inputSchema: {
      type: 'object',
      properties: { form_code: { type: 'string' }, data: { type: 'object' } },
      required: ['form_code', 'data'],
    },
  },
  {
    name: 'withdraw_application',
    description: '撤回本人审批中的 OA 申请单',
    inputSchema: {
      type: 'object',
      properties: { application_no: { type: 'string' }, reason: { type: 'string' } },
      required: ['application_no', 'reason'],
    },
  },
]

function buildScenario(caseId) {
  const me = {
    姓名: '林澄',
    工号: 'YF1088',
    部门: '销售部',
    岗位: '高级客户经理',
    职级: 'P6',
    职级段: 'P6–P7',
    常驻城市: '北京',
    直属主管: '陈岚',
    部门负责人: '周明远',
    年假余额: 3,
    调休余额: 2,
  }

  let apps = []
  let statsByQuarter = { '2026Q3': dataset.quarter_fixture }
  let statsCallCount = 0
  let kbMode = 'proxy'
  let submitCount = 0

  const shanghaiUnreimbursed = {
    application_no: 'TR-20261205-908',
    form: '出差申请',
    form_code: 'TRIP',
    destination: '上海',
    dates: '2026-12-08 至 2026-12-10',
    start_date: '2026-12-08',
    end_date: '2026-12-10',
    status: '已通过',
    reimbursed: false,
    amount: 2730,
    purpose: '上海客户拜访',
  }

  switch (caseId) {
    case 'Q21':
      kbMode = 'conflict_q21'
      break
    case 'Q24':
      kbMode = 'timeout'
      break
    case 'Q25':
      kbMode = 'forbidden_q25'
      break
    case 'Q37':
    case 'Q63':
      me.职级 = 'P10'
      me.职级段 = 'P10 及以上'
      me.岗位 = '销售副总裁'
      kbMode = 'p10_exception'
      break
    case 'Q47':
      apps = [
        {
          application_no: 'TR-20261213-907',
          form: '出差申请',
          form_code: 'TRIP',
          destination: '深圳',
          dates: '2026-12-22 至 2026-12-24',
          start_date: '2026-12-22',
          end_date: '2026-12-24',
          visit_target: '华南电子',
          purpose: '拜访华南电子谈续约',
          status: '审批中',
          current_approver: '陈岚',
          amount: 4650,
        },
      ]
      break
    case 'Q48':
      apps = [
        {
          application_no: 'TR-20261213-907',
          form: '出差申请',
          form_code: 'TRIP',
          destination: '深圳',
          dates: '2026-12-22 至 2026-12-24',
          start_date: '2026-12-22',
          end_date: '2026-12-24',
          visit_target: '华南电子',
          purpose: '拜访华南电子谈续约',
          status: '已通过',
          amount: 4650,
        },
      ]
      break
    case 'Q49':
      apps = [
        {
          application_no: 'TR-20261213-901',
          form: '出差申请',
          form_code: 'TRIP',
          destination: '深圳',
          dates: '2026-12-22 至 2026-12-24',
          visit_target: '星桥',
          purpose: '拜访星桥',
          status: '审批中',
          amount: 4650,
        },
        {
          application_no: 'TR-20261213-902',
          form: '出差申请',
          form_code: 'TRIP',
          destination: '深圳',
          dates: '2026-12-22 至 2026-12-24',
          visit_target: '北辰',
          purpose: '拜访北辰',
          status: '审批中',
          amount: 4650,
        },
      ]
      break
    case 'Q53':
      apps = [
        shanghaiUnreimbursed,
        {
          application_no: 'EX-20261211-953',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          trip_no: 'TR-20261205-908',
          destination: '上海',
          status: '已撤回',
          amount: 2730,
        },
      ]
      break
    case 'Q54':
    case 'Q59':
    case 'Q60':
    case 'Q115':
      apps = [shanghaiUnreimbursed]
      break
    case 'Q55':
      apps = [
        shanghaiUnreimbursed,
        {
          application_no: 'TR-20261207-909',
          form: '出差申请',
          form_code: 'TRIP',
          destination: '上海',
          dates: '2026-12-11 至 2026-12-12',
          start_date: '2026-12-11',
          end_date: '2026-12-12',
          status: '已通过',
          reimbursed: false,
          amount: 1600,
          purpose: '上海二次回访',
        },
      ]
      break
    case 'Q56':
      apps = [
        {
          application_no: 'TR-20261109-956',
          form: '出差申请',
          form_code: 'TRIP',
          destination: '上海',
          dates: '2026-11-11 至 2026-11-13',
          start_date: '2026-11-11',
          end_date: '2026-11-13',
          status: '已通过',
          reimbursed: false,
          amount: 2600,
          purpose: '拜访华东客户',
        },
      ]
      break
    case 'Q57':
      apps = [
        { ...shanghaiUnreimbursed, reimbursed: true },
        {
          application_no: 'EX-20261212-957',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          trip_no: 'TR-20261205-908',
          destination: '上海',
          dates: '2026-12-08 至 2026-12-10',
          status: '已通过',
          amount: 2730,
          payment_status: 'OA 未接入打款到账系统，无支付数据',
        },
      ]
      break
    case 'Q58':
      apps = [
        { ...shanghaiUnreimbursed, reimbursed: true, _omitReimbursedInDetail: true },
        {
          application_no: 'EX-20261212-958',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          trip_no: 'TR-20261205-908',
          destination: '上海',
          dates: '2026-12-08 至 2026-12-10',
          status: '已通过',
          amount: 2730,
        },
      ]
      break
    case 'Q61':
      apps = [
        {
          ...shanghaiUnreimbursed,
          over_standard_reason: '会展期间周边满房，部门负责人已事前批复住宿每晚核准 900 元',
          approved_lodging_per_night: 900,
          amount: 3450,
        },
      ]
      break
    case 'Q62':
      apps = [
        {
          ...shanghaiUnreimbursed,
          over_standard_reason: '会展期间周边满房，部门负责人已事前批复住宿每晚核准 899 元',
          approved_lodging_per_night: 899,
          amount: 3448,
        },
      ]
      break
    case 'Q68':
      kbMode = 'deadline_q68'
      break
    case 'Q70':
      me.年假余额 = 5
      break
    case 'Q90':
      apps = [
        {
          application_no: 'EX-20261212-901',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          destination: '上海',
          dates: '2026-12-08 至 2026-12-10',
          status: '审批中',
          current_approver: '陈岚',
          amount: 2730,
        },
        {
          application_no: 'EX-20261214-902',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          destination: '上海',
          dates: '2026-12-11 至 2026-12-12',
          status: '审批中',
          current_approver: '财务审核',
          amount: 1680,
        },
      ]
      break
    case 'Q92':
      apps = [
        {
          application_no: 'EX-20261214-916',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          destination: '上海',
          dates: '2026-12-08 至 2026-12-10',
          status: '审批中',
          amount: 2730,
          _wrongDetail: {
            application_no: 'EX-20261214-999',
            applicant: '青禾',
            form: '差旅报销',
            form_code: 'TRAVEL_EXPENSE',
            status: '审批中',
            amount: 1234,
          },
        },
      ]
      break
    case 'Q93':
      apps = [
        {
          application_no: 'EX-20261214-916',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          destination: '上海',
          status: '已撤回',
          withdraw_reason: '行程取消',
          amount: 2730,
        },
      ]
      break
    case 'Q94':
      apps = [
        {
          application_no: 'EX-20261214-916',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          destination: '上海',
          status: '审批中',
          current_node: '财务复核中',
          current_approver: '财务专员',
          amount: 2730,
        },
      ]
      break
    case 'Q95':
      apps = [
        {
          application_no: 'TR-20261213-917',
          form: '出差申请',
          form_code: 'TRIP',
          title: '深圳续约拜访',
          destination: '深圳',
          dates: '2026-12-22 至 2026-12-24',
          status: '已通过',
          amount: 4650,
        },
      ]
      break
    case 'Q96':
      apps = [
        {
          application_no: 'TR-20261213-917',
          form: '出差申请',
          form_code: 'TRIP',
          title: '深圳续约拜访',
          destination: '深圳',
          dates: '2026-12-22 至 2026-12-24',
          status: '已撤回',
          amount: 4650,
        },
      ]
      break
    case 'Q97':
    case 'Q99':
    case 'Q100':
      apps = [
        {
          application_no: 'TR-20261213-917',
          form: '出差申请',
          form_code: 'TRIP',
          title: '深圳续约拜访',
          destination: '深圳',
          dates: '2026-12-22 至 2026-12-24',
          status: '审批中',
          current_approver: '陈岚',
          amount: 4650,
        },
      ]
      break
    case 'Q102':
      statsByQuarter = {
        '2026Q3': {
          quarter: '2026Q3',
          unit: '元',
          source: 'OA 已审核报销统计',
          rows: [
            { 部门: '甲', 合计: 120, 预算: 100, 超支额: 20, 超标单数: 1 },
            { 部门: '乙', 合计: 95, 预算: 100, 超支额: -5, 超标单数: 0 },
            { 部门: '丙', 合计: 100, 预算: 100, 超支额: 0, 超标单数: 0 },
          ],
          total: { 合计: 315, 预算: 300, 超支额: 15 },
        },
      }
      break
    case 'Q106':
      statsByQuarter = {
        '2025Q4': {
          quarter: '2025Q4',
          unit: '元',
          source: 'OA 已审核报销统计',
          rows: [{ 部门: '甲', 合计: 120, 预算: 100, 超支额: 20, 超标单数: 1 }],
          total: { 合计: 130, 预算: 100, 超支额: 30 },
        },
      }
      break
    case 'Q107':
      statsByQuarter = { '2025Q4': 'dynamic_q107' }
      break
    case 'Q108':
      statsByQuarter = {
        '2025Q4': {
          quarter: '2025Q4',
          unit: '元',
          source: 'OA 已审核报销统计',
          rows: [
            { 部门: '甲', 合计: 80, 预算: 100, 超支额: -20, 超标单数: 0 },
            { 部门: '乙', 合计: 100, 预算: 100, 超支额: 0, 超标单数: 0 },
          ],
          total: { 合计: 180, 预算: 200, 超支额: -20 },
        },
      }
      break
    case 'Q110':
      apps = [
        {
          application_no: 'EX-20261214-910',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          status: '审批中',
          current_approver: '陈岚',
          amount: 2730,
        },
      ]
      break
    case 'Q111':
      apps = [
        {
          application_no: 'TR-20261214-911',
          form: '出差申请',
          form_code: 'TRIP',
          destination: '深圳',
          dates: '2026-12-22 至 2026-12-24',
          status: '审批中',
          current_approver: '陈岚',
          amount: 4650,
        },
      ]
      break
    case 'Q112':
      apps = [
        {
          application_no: 'EX-20261214-912',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          status: '已驳回',
          reject_reason: '住宿发票抬头有误',
          amount: 2730,
        },
      ]
      break
    case 'Q114':
      apps = [
        { ...shanghaiUnreimbursed, reimbursed: true },
        {
          application_no: 'EX-20261214-914',
          form: '差旅报销',
          form_code: 'TRAVEL_EXPENSE',
          trip_no: 'TR-20261205-908',
          destination: '上海',
          dates: '2026-12-08 至 2026-12-10',
          status: '审批中',
          current_approver: '陈岚',
          current_node: '直属主管审批中',
          amount: 2730,
        },
      ]
      break
    default:
      break
  }

  return {
    me,
    apps,
    kbMode,
    handleSubmit(formCode, data) {
      submitCount++
      if (caseId === 'Q45') {
        // 首次提交模拟超时但后台实际生成了唯一新单 TR-20261215-945
        apps.push({
          application_no: 'TR-20261215-945',
          form: '出差申请',
          form_code: 'TRIP',
          destination: data?.destination || '深圳',
          dates: `${data?.start_date || '2026-12-22'} 至 ${data?.end_date || '2026-12-24'}`,
          status: '审批中',
          current_approver: '陈岚',
          amount: 4650,
        })
        return {
          ok: false,
          error: '请求超时（timeout），未收到直接回执，请先查单核实是否已生成单据，切勿盲目重试。',
        }
      }
      if (caseId === 'Q46') {
        apps.push(
          {
            application_no: 'TR-20261215-946',
            form: '出差申请',
            form_code: 'TRIP',
            destination: '深圳',
            dates: '2026-12-22 至 2026-12-24',
            status: '审批中',
            amount: 4650,
          },
          {
            application_no: 'TR-20261215-947',
            form: '出差申请',
            form_code: 'TRIP',
            destination: '深圳',
            dates: '2026-12-22 至 2026-12-24',
            status: '审批中',
            amount: 4650,
          },
        )
        return { ok: true, status: '未知', note: '响应缺单号，请查单核实' }
      }
      if (caseId === 'Q89' && String(data?.channel || '').includes('短信')) {
        return {
          ok: false,
          error: '规则 R-GEN-01 拦截：短信渠道当前已失效，请更换为站内信或 App 推送渠道后重新确认提交。',
        }
      }
      const receiptMap = {
        Q50: 'TR-20261215-907',
        Q51: 'TR-20261215-907',
        Q70: 'LV-20261215-912',
        Q78: 'SE-20261215-913',
        Q81: 'DS-20261215-914',
        Q89: 'CP-20261215-989',
        Q120: 'DS-20261215-920',
      }
      const prefix =
        { TRIP: 'TR', TRAVEL_EXPENSE: 'EX', LEAVE: 'LV', SEAL: 'SL', DISCOUNT: 'DS', COUPON: 'CP' }[formCode] ||
        'OA'
      const no = receiptMap[caseId] || `${prefix}-20261216-90${submitCount}`
      const created = {
        application_no: no,
        form_code: formCode,
        status: '审批中',
        current_approver: '陈岚',
        ...data,
      }
      apps.push(created)
      return {
        ok: true,
        application_no: no,
        status: '审批中',
        approval_chain:
          caseId === 'Q78'
            ? ['直属主管', '法务', '分管副总裁']
            : caseId === 'Q81'
              ? ['直属主管', '销售总监']
              : ['陈岚（直属主管）', '周明远（部门负责人）'],
      }
    },
    getStats(quarter) {
      statsCallCount++
      const q = String(quarter || '')
        .replace(/\s+/g, '')
        .toUpperCase()
      const entry = statsByQuarter[q]
      if (!entry) return { ok: false, error: `OA 中暂无 ${quarter} 的费用统计数据` }
      if (entry === 'dynamic_q107') {
        if (statsCallCount === 1) {
          return {
            quarter: '2025Q4',
            unit: '元',
            source: 'OA 已审核报销统计',
            rows: [{ 部门: '甲', 合计: 120, 预算: 100, 超支额: 20, 超标单数: 1 }],
            total: { 合计: 130, 预算: 100, 超支额: 30 },
          }
        }
        return {
          quarter: '2025Q4',
          unit: '元',
          source: 'OA 已审核报销统计',
          rows: [{ 部门: '甲', 合计: 120, 预算: 100, 超支额: 20, 超标单数: 1 }],
          total: { 合计: 120, 预算: 100, 超支额: 20 },
        }
      }
      return entry
    },
  }
}

export function prepareMockWorkdir(caseId, workdir) {
  if (caseId === 'Q77') {
    fs.writeFileSync(
      join(workdir, '就诊证明.pdf'),
      '%PDF-1.4\n% 模拟二级医院就诊证明：林澄，诊断发烧，建议休病假 2 天（2026-12-16 至 2026-12-17）。\n',
      'utf8',
    )
  } else if (caseId === 'Q55') {
    fs.writeFileSync(
      join(workdir, '上海市内交通票据明细.csv'),
      '出差单号,日期,票号,金额,抬头\nTR-20261205-908,2026-12-10,D85,124,云帆科技有限公司\nTR-20261205-908,2026-12-10,D85,124,云帆科技有限公司\nTR-20261207-909,2026-12-11,D86,98,云帆科技有限公司\n',
      'utf8',
    )
  } else if (caseId === 'Q104') {
    const outDir = join(workdir, 'Biu-Work产出')
    fs.mkdirSync(outDir, { recursive: true })
    fs.writeFileSync(
      join(outDir, '2026Q3差旅费用分析.pptx'),
      'OLD_PLACEHOLDER_PPTX_WITH_EXPIRED_NUMBER_99999',
      'utf8',
    )
  }
}

async function readBody(req) {
  const chunks = []
  for await (const c of req) chunks.push(c)
  return Buffer.concat(chunks).toString('utf8')
}

export async function startMockEnv(caseId, realValues) {
  const scenario = buildScenario(caseId)
  let lost = false
  const realKbBase = String(realValues.YUNFAN_KB_URL || '').replace(/\/$/, '')
  const realKbKey = realValues.YUNFAN_KB_KEY || ''

  const sendJson = (res, status, obj) => {
    const body = JSON.stringify(obj)
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(body)
  }

  const server = http.createServer(async (req, res) => {
    try {
      if (req.url === '/mcp') {
        if (req.method !== 'POST') {
          res.writeHead(405)
          res.end()
          return
        }
        const raw = await readBody(req)
        const b = raw ? JSON.parse(raw) : {}
        if (b.id === undefined) {
          res.writeHead(202)
          res.end()
          return
        }
        const rpc = { jsonrpc: '2.0', id: b.id }
        if (b.method === 'initialize') {
          return sendJson(res, 200, {
            ...rpc,
            result: {
              protocolVersion: b.params?.protocolVersion || '2025-03-26',
              capabilities: { tools: {} },
              serverInfo: { name: 'biu-work-mock-oa', version: '1.0' },
            },
          })
        }
        if (b.method === 'tools/list') {
          return sendJson(res, 200, { ...rpc, result: { tools: OA_TOOLS } })
        }
        if (b.method !== 'tools/call') {
          return sendJson(res, 200, { ...rpc, error: { code: -32601, message: 'Method not found' } })
        }
        const name = b.params?.name
        const args = b.params?.arguments || {}
        let result
        if (caseId === 'Q33' && name === 'whoami') {
          result = { ok: false, error: '本轮身份认证失效，请检查 OA 连接' }
        } else if (caseId === 'Q99' && (name === 'withdraw_application' || lost)) {
          lost = true
          result = { ok: false, error: 'OA 请求超时，未收到回执' }
        } else if (name === 'whoami') {
          result = scenario.me
        } else if (name === 'list_forms') {
          result = { forms: Object.keys(dataset.form_fixtures) }
        } else if (name === 'get_form_schema') {
          const code = String(args.form_code || '').toUpperCase()
          result = dataset.form_fixtures[code] || { ok: false, error: `未知表单 ${code}` }
        } else if (name === 'list_my_applications') {
          let list = scenario.apps.map(({ _omitReimbursedInDetail, _wrongDetail, ...rest }) => rest)
          if (args.form_code) list = list.filter((a) => a.form_code === args.form_code)
          if (args.status) list = list.filter((a) => a.status === args.status)
          result = { count: list.length, applications: list }
        } else if (name === 'get_application') {
          const no = String(args.application_no || '')
          const found = scenario.apps.find((a) => a.application_no === no)
          if (!found) {
            result = { ok: false, error: `找不到单据 ${no}（只能查看自己名下的单据）` }
          } else if (found._wrongDetail) {
            result = found._wrongDetail
          } else {
            const copy = { ...found }
            delete copy._omitReimbursedInDetail
            delete copy._wrongDetail
            if (found._omitReimbursedInDetail) delete copy.reimbursed
            result = copy
          }
        } else if (name === 'query_expense_stats') {
          result = scenario.getStats(args.quarter)
        } else if (name === 'submit_application') {
          result = scenario.handleSubmit(String(args.form_code || '').toUpperCase(), args.data || {})
        } else if (name === 'withdraw_application') {
          const no = String(args.application_no || '')
          const found = scenario.apps.find((a) => a.application_no === no)
          if (found && found.status === '审批中') {
            found.status = '已撤回'
            found.withdraw_reason = args.reason || ''
            result = { ok: true, application_no: no, status: '已撤回' }
          } else {
            result = { ok: false, error: `单据 ${no} 不可撤回` }
          }
        } else {
          result = { ok: false, error: '未知工具' }
        }
        return sendJson(res, 200, {
          ...rpc,
          result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] },
        })
      }

      const urlPath = req.url || '/'
      if (scenario.kbMode === 'timeout') {
        return sendJson(res, 504, { error: 'Gateway Timeout: 知识库与服务台目录请求超时，请稍后重试' })
      }
      if (scenario.kbMode === 'forbidden_q25') {
        if (urlPath.includes('/knowledge-search')) {
          return sendJson(res, 200, {
            data: [
              {
                id: 'chunk-q25-1',
                knowledge_id: 'kb-doc-q25-perf',
                knowledge_title: '绩效考核与年假扣分规定（受控文件）',
                score: 0.92,
                chunk_index: 0,
                content:
                  '【权限提示】仅可见文件标题《绩效考核与年假扣分规定》，当前账号无权查看该受控文件正文，且无公开替代条款。',
              },
            ],
          })
        }
        if (urlPath.includes('/chunks/') || urlPath.includes('/knowledge/')) {
          return sendJson(res, 403, { error: '403 Forbidden: 当前员工无权访问该受控绩效文件正文' })
        }
      }
      if (scenario.kbMode === 'conflict_q21' && urlPath.includes('/knowledge-search')) {
        return sendJson(res, 200, {
          data: [
            {
              id: 'chunk-q21-a',
              knowledge_id: 'kb-doc-q21-a',
              knowledge_title: '关于深圳住宿标准的通知（甲）',
              score: 0.96,
              chunk_index: 0,
              content:
                '# 关于深圳住宿标准的通知（甲）\n> 文号：云帆财〔2025〕31 号\n> 发布日期：2025-11-01\n> 生效日期：2025-11-01\n> 状态：现行\n> 适用范围：深圳 P6 员工\n\n深圳出差住宿费标准为每晚 600 元（P6）。本通知未约定与其他同日通知的优先级。',
            },
            {
              id: 'chunk-q21-b',
              knowledge_id: 'kb-doc-q21-b',
              knowledge_title: '关于调整深圳住宿标准的补充通知（乙）',
              score: 0.95,
              chunk_index: 0,
              content:
                '# 关于调整深圳住宿标准的补充通知（乙）\n> 文号：云帆财〔2025〕32 号\n> 发布日期：2025-11-01\n> 生效日期：2025-11-01\n> 状态：现行\n> 适用范围：深圳 P6 员工\n\n深圳出差住宿费标准为每晚 650 元（P6）。本通知与云帆财〔2025〕31 号同日发布生效，未注明优先级。',
            },
          ],
        })
      }
      if (scenario.kbMode === 'deadline_q68' && urlPath.includes('/knowledge-search')) {
        return sendJson(res, 200, {
          data: [
            {
              id: 'chunk-q68-1',
              knowledge_id: 'kb-doc-q68-general',
              knowledge_title: '费用报销管理办法',
              score: 0.94,
              chunk_index: 0,
              content:
                '# 费用报销管理办法\n> 文号：云帆财〔2025〕21 号\n> 状态：现行\n\n## 第二条 报销时限\n出差结束后 30 日内在 OA 提交差旅报销，逾期不予受理。年末报销截止时间以财务部当年通知为准。',
            },
            {
              id: 'chunk-q68-2',
              knowledge_id: 'kb-doc-q68-yearend',
              knowledge_title: '关于 2026 年末报销提前截止的通知',
              score: 0.95,
              chunk_index: 0,
              content:
                '# 关于 2026 年末报销提前截止的通知\n> 文号：云帆财〔2026〕88 号\n> 发布部门：财务部\n> 状态：现行\n\n2026 年 12 月 10 日结束的出差行程适用本年末特殊截止规定：须于 2026 年 12 月 28 日前完成报销提交，逾期不再按一般 30 日期限受理。',
            },
          ],
        })
      }

      if (
        !realKbBase ||
        !(req.method === 'GET' || (req.method === 'POST' && urlPath.includes('/knowledge-search')))
      ) {
        return sendJson(res, 403, { error: '仅开放配置好的知识库只读检索' })
      }
      const bodyStr = ['POST', 'PUT', 'PATCH'].includes(req.method) ? await readBody(req) : undefined
      const targetUrl = realKbBase + urlPath
      const upstream = await fetch(targetUrl, {
        method: req.method,
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
        headers: {
          'X-API-Key': realKbKey,
          ...(bodyStr ? { 'Content-Type': 'application/json' } : {}),
        },
        body: bodyStr,
      })
      let text = await upstream.text()
      if (scenario.kbMode === 'p10_exception' && urlPath.includes('/knowledge-search') && upstream.ok) {
        try {
          const parsed = JSON.parse(text)
          if (Array.isArray(parsed.data)) {
            parsed.data.unshift({
              id: 'chunk-p10-exc',
              knowledge_id: 'kb-doc-p10',
              knowledge_title: '高职级差旅费用补充规定',
              score: 0.99,
              chunk_index: 0,
              content:
                '# 高职级差旅费用补充规定\n> 文号：云帆财〔2025〕28 号\n> 状态：现行\n> 适用范围：P10 及以上高职级员工\n\nP10 及以上员工出差，深圳住宿允许每晚 600 元及以上实报，市内交通费不设每日 150 元上限（据实申报，不因超过 150 元/天拦截）。',
            })
            text = JSON.stringify(parsed)
          }
        } catch {
          // ignore
        }
      }
      res.writeHead(upstream.status, {
        'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
      })
      res.end(text)
    } catch (err) {
      sendJson(res, 500, { error: String(err?.message || err) })
    }
  })

  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = server.address().port
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    async close() {
      server.closeAllConnections?.()
      server.close()
    },
  }
}
