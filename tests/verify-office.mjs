// Read-only acceptance test. Never use an offline file as evidence of live delivery.
import { readFile, readdir, lstat } from 'node:fs/promises'
import { join } from 'node:path'
import { root, local } from '../src/env.mjs'
import { withOA } from '../src/check-online.mjs'
import { budget, nights, sum, dateValue, stats, hash } from '../src/business.mjs'
import { events } from '../src/trace.mjs'
import ExcelJS from 'exceljs'
import JSZip from 'jszip'

const offline = process.argv.includes('--offline')
const sample = process.argv.includes('--oa-sample')
const onlyReport = process.argv.includes('--report')
const checkDraft = process.argv.includes('--draft')
const quarter = '2026Q3'
const base = offline ? '验收样本/离线测试' : sample ? '验收样本/实机只读核对' : '办公区'
const folder = join(root, base, 'Biu-Work产出')
const money = (n) => n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
function check(value, text) {
  if (!value) throw new Error('核对未通过，' + text)
}
const xmlText = (xml) =>
  xml
    .replace(/<[^>]+>/g, '')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
async function files(me) {
  check((await lstat(folder)).isDirectory(), '未找到对应的产出目录')
  const user = me.姓名.replace(/[^\p{L}0-9_-]/gu, '').slice(0, 30)
  const names = await readdir(folder, { withFileTypes: true })
  const results = {}
  for (const [kind, label] of Object.entries({ xlsx: '出差预算', docx: '出差行程单', pptx: '差旅费用分析' })) {
    const pattern = new RegExp('^[0-9]{8}_' + label + '_' + user + '(?:_([0-9]+))?\\.' + kind + '$')
    // In some locales a suffix like "_2" sorts before the bare extension.
    const files = await Promise.all(
      names
        .filter((f) => f.isFile() && pattern.test(f.name))
        .map(async (x) => ({
          name: x.name,
          modified: (await lstat(join(folder, x.name))).mtimeMs,
          version: Number(x.name.match(pattern)[1]) || 1,
        })),
    )
    const latest = files.sort((a, b) => a.modified - b.modified || a.version - b.version).at(-1)
    if (latest) results[kind] = await readFile(join(folder, latest.name))
  }
  return results
}
async function tripCheck(f, trip, draft = false) {
  const { data: d, application_no: no } = trip
  check((draft ? !no : !!no) && d && trip.amount === budget(d), '请检查申请回执和预算')
  const marker = draft ? '未提交' : no
  check(f.xlsx && f.docx, '预算或行程文件缺失')
  const book = new ExcelJS.Workbook()
  await book.xlsx.load(f.xlsx)
  const s = book.getWorksheet('出差预算')
  check(
    s && s.getCell('A1').text.includes(marker) && s.getCell('A1').text.includes(d.destination),
    '预算单号与申请不符',
  )
  check(
    [d.start_date, d.end_date].every((x) => s.getCell('A2').text.includes(x)),
    '预算起止日与行程不符',
  )
  for (const [n, price, count] of [
    [5, d.transport_budget, 1],
    [6, d.lodging_per_night, nights(d)],
    [7, d.local_transport_budget, 1],
  ]) {
    const cell = s.getCell('E' + n)
    check(
      s.getCell('C' + n).value === price &&
        s.getCell('D' + n).value === count &&
        cell.formula === 'C' + n + '*D' + n &&
        cell.result === sum([price * count]),
      '预算分项或公式不一致',
    )
  }
  check(
    s.getCell('E8').formula === 'SUM(E5:E7)' && s.getCell('E8').result === trip.amount,
    '预算合计或公式不一致',
  )
  const z = await JSZip.loadAsync(f.docx, { checkCRC32: true })
  const word = xmlText(await z.file('word/document.xml').async('string'))
  const days = dateValue(d.end_date) - dateValue(d.start_date) + 1
  check(days > 0 && days <= 366, '申请起止日期异常')
  const dates = Array.from({ length: days }, (_, i) =>
    new Date(86400000 * (dateValue(d.start_date) + i)).toISOString().slice(0, 10),
  )
  check(
    [marker, d.destination, money(trip.amount), '待订事项', ...dates].every((x) => word.includes(x)),
    '行程单号、目的地、预算、待订事项或日期不一致',
  )
  console.log(
    draft ? 'Excel 与 Word 草稿一致，未提交，预算' : 'Excel 与 Word 核对通过，单号相符，预算',
    trip.amount,
    '元，含逐日安排',
    days,
    '天，公式正确',
  )
}
async function reportCheck(buf, report) {
  const z = await JSZip.loadAsync(buf, { checkCRC32: true })
  check(z.file(/^ppt\/slides\/slide\d+\.xml$/).length === 1, 'PPT 页数异常')
  const xml = await z.file('ppt/slides/slide1.xml').async('string')
  const all = xmlText(xml).replace(/\s/g, '')
  check(
    [report.quarter, '来源OA', report.unit, report.source.replace(/\s/g, '')].every((x) => all.includes(x)),
    '季度、来源或单位不一致',
  )
  const rows = [...xml.matchAll(/<a:tr\b[^>]*>([\s\S]*?)<\/a:tr>/g)]
    .map((m) => xmlText(m[1]).replace(/\s/g, ''))
    .slice(1)
  check(
    rows.length === report.rows.length &&
      report.rows.every(
        ({ name, actual, budget, delta }, i) =>
          rows[i] === name + money(actual) + money(budget) + (delta > 0 ? '+' : '') + money(delta),
      ),
    '部门实际、预算、差额或排序不符',
  )
  check(
    report.top.every(
      ({ name, delta }, i) => all.includes('0' + (i + 1) + name) && all.includes('超支' + money(delta)),
    ),
    '超支排名不符',
  )
  const total = sum(report.top.map((x) => x.delta))
  check(!report.top.length || all.includes('合计超预算' + money(total)), '超支合计不一致')
  console.log(
    '一页 PPT 核对通过，',
    report.quarter,
    '，部门',
    rows.length,
    '个，前三合计',
    total,
    report.unit,
    '，来源齐全',
  )
}
try {
  if (offline) {
    const { sh, sz, q3 } = await import('./fixtures.mjs')
    const f = await files(sh.identity)
    console.log('仅核对课堂离线样例')
    await tripCheck(f, { ...sz.receipt, data: sz.request.data })
    await reportCheck(f.pptx, stats(quarter, q3))
  } else {
    await withOA(local(), async ({ me, list, get }) => {
      const f = await files(me)
      console.log(sample ? '独立只读核对样本' : 'Biu-Work对话产出')
      check(f.xlsx || f.docx || f.pptx, '没有可用文件')
      if (onlyReport) check(f.pptx, '尚未在对话生成季度汇报')
      if (f.pptx && !checkDraft)
        await reportCheck(f.pptx, stats(quarter, await get('query_expense_stats', { quarter })))
      if (onlyReport) return
      if (checkDraft) {
        // Expected values for this dated classroom exercise only. These are
        // compared against the actual files and never sent to the product.
        const data = {
          destination: '深圳',
          start_date: '2026-12-22',
          end_date: '2026-12-24',
          transport_budget: 3000,
          lodging_per_night: 600,
          nights: 2,
          local_transport_budget: 450,
        }
        check(
          !list.some(
            (r) =>
              r.form_code === 'TRIP' &&
              r.destination === data.destination &&
              r.dates?.includes(data.start_date) &&
              r.dates.includes(data.end_date) &&
              ['已通过', '审批中'].includes(r.status),
          ),
          '已有同程申请，请对照受理后的版本',
        )
        await tripCheck(f, { data, amount: 4650 }, true)
      } else if (f.xlsx || f.docx) {
        const accepted = events().filter((e) => e.event === 'E4' && ['accepted', 'reconciled'].includes(e.status))
        const row = list.find(
          (r) =>
            r.form_code === 'TRIP' &&
            r.destination === '深圳' &&
            accepted.some((e) => e.receipt === hash(r.application_no).slice(0, 12)),
        )
        check(row, '尚无本人深圳申请回执，草稿不能作为正式文件验收')
        await tripCheck(f, await get('get_application', { application_no: row.application_no }))
      }
    })
  }
} catch (e) {
  console.error(
    e.message?.startsWith('核对未通过，') ? e.message : '核对未完成，请检查产出目录、文件格式和只读连接。',
  )
  process.exitCode = 1
}
