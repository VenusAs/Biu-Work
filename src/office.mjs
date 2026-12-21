import { mkdir, writeFile, readFile, lstat } from 'node:fs/promises'
import { join } from 'node:path'
import ExcelJS from 'exceljs'
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  Footer,
  HeadingLevel,
} from 'docx'
import pptxgen from 'pptxgenjs'
import JSZip from 'jszip'
import { assert, budget, nights, dateValue, day, sum } from './business.mjs'
const font = 'Microsoft YaHei',
  blue = '1F6FEB',
  ink = '162B51',
  red = 'D93025',
  light = 'F6F8FA'
const money = (n) => n.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
const footer = (me) => '云帆科技 · ' + me.部门 + ' · 内部资料'
function ref(p) {
  const byDocument = new Map()
  for (const r of p.sources) {
    const key = '《' + r.title.replace(/^[《]|[》]$/g, '') + '》' + r.number
    if (!byDocument.has(key)) byDocument.set(key, new Set())
    byDocument.get(key).add(r.clause)
  }
  const order = (s) => {
    const match = /^第([一二三四五六七八九十])条$/.exec(s)
    return match ? '一二三四五六七八九十'.indexOf(match[1]) : 99
  }
  return [...byDocument]
    .map(([title, parts]) => title + ' ' + [...parts].sort((a, b) => order(a) - order(b)).join('、'))
    .join('。')
}
const period = (d) => d.start_date + ' 至 ' + d.end_date
function explanation(me, t, no) {
  const action = !no ? '请核对预算。' : t.status === '审批中' ? '请在 OA 审批。' : '请查阅。'
  const title = t.data.destination + '出差，' + period(t.data)
  const tail = '。预算 ' + money(budget(t.data)) + ' 元，' + (no || '暂未提交') + '。' + action + '——' + me.姓名
  return title + '，' + t.data.purpose.slice(0, Math.max(0, 119 - title.length - tail.length)) + tail
}
async function excel({ me, trip, policy }) {
  const d = trip.data,
    book = new ExcelJS.Workbook()
  const sheet = book.addWorksheet('出差预算', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      printArea: 'A1:F10',
      printTitlesRow: '1:4',
      margins: { top: 0.25, bottom: 0.25, left: 0.25, right: 0.25, header: 0.1, footer: 0.1 },
    },
  })
  const widths = [19, 28, 14, 10, 16, 50]
  widths.forEach((w, i) => {
    sheet.getColumn(i + 1).width = w
  })
  function line(n, s) {
    sheet.mergeCells('A' + n + ':F' + n)
    sheet.getCell('A' + n).value = s
  }
  line(1, d.destination + '出差预算　/　' + (trip.application_no || '草稿 · 未提交'))
  line(
    2,
    me.姓名 +
      '　' +
      me.部门 +
      ' · ' +
      me.职级 +
      '　｜　' +
      d.destination +
      ' ' +
      (policy.city_tier || '') +
      '　｜　' +
      period(d),
  )
  line(3, '事由　' + d.purpose)
  sheet.getRow(4).values = ['费用类型', '明细', '单价（元）', '数量', '小计（元）', '依据']
  const economy =
    d.transport_mode === '飞机' && typeof policy.transport === 'string' && policy.transport.includes('经济舱')
  const rows = [
    ['城市间交通', (economy ? '飞机经济舱' : d.transport_mode) + '往返估算', d.transport_budget, 1],
    ['住宿', '每晚预算 × 晚数', d.lodging_per_night, nights(d)],
    ['市内交通', '全程预算', d.local_transport_budget, 1],
  ]
  rows.forEach(([type, desc, c, q], i) => {
    const r = i + 5
    sheet.getRow(r).values = [
      type,
      desc,
      c,
      q,
      { formula: 'C' + r + '*D' + r, result: sum([c * q]) },
      ref(policy),
    ]
  })
  sheet.getRow(8).values = [
    '合计',
    '',
    '',
    '',
    { formula: 'SUM(E5:E7)', result: budget(d) },
    '预算估算，按实际票据报销',
  ]
  line(10, footer(me))
  sheet.eachRow((row, n) => {
    row.height =
      n === 1
        ? 38
        : n >= 5 && n <= 7
          ? Math.max(64, Math.ceil(ref(policy).length / 23) * 17)
          : n === 3
            ? Math.max(30, Math.ceil(d.purpose.length / 60) * 18)
            : 28
    row.eachCell({ includeEmpty: true }, (cell, i) => {
      cell.alignment = {
        vertical: 'middle',
        horizontal: n === 4 ? 'center' : i > 2 && i < 6 ? 'right' : 'left',
        indent: 1,
        wrapText: true,
      }
      cell.font = {
        name: font,
        size: n === 1 ? 16 : 10,
        bold: [1, 4, 8].includes(n),
        color: { argb: n === 4 ? 'FFFFFFFF' : 'FF' + ink },
      }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF' + (n === 4 ? blue : n === 8 ? 'E3EEFF' : n % 2 ? light : 'FFFFFF') },
      }
      if ((i === 3 || i === 5) && n > 4)
        cell.numFmt = Number.isInteger(cell.value?.result ?? cell.value) ? '#,##0' : '#,##0.00'
    })
  })
  // ExcelJS exports the calculation ID but omits workbook calculation preferences.
  const packageFile = await JSZip.loadAsync(await book.xlsx.writeBuffer())
  const xml = await packageFile.file('xl/workbook.xml').async('string')
  packageFile.file(
    'xl/workbook.xml',
    xml.replace(
      /<calcPr\b[^>]*\/>/,
      '<calcPr calcMode="autoNoTable" iterate="1" iterateCount="100" iterateDelta="0.001" fullCalcOnLoad="1"/>',
    ),
  )
  const bytes = await packageFile.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
  const copy = new ExcelJS.Workbook()
  await copy.xlsx.load(bytes)
  const total = copy.worksheets[0].getCell('E8')
  assert(total.formula === 'SUM(E5:E7)' && total.result === budget(d), '预算回读不一致')
  return bytes
}
async function word({ me, trip, policy }) {
  const d = trip.data
  function para(text, opts = {}) {
    return new Paragraph({
      spacing: { after: 100, before: 60 },
      children: [new TextRun({ text, font, color: ink, size: 21, ...opts })],
    })
  }
  function table(rows, widths) {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      columnWidths: widths.map((p) => Math.round(96.6 * p)),
      rows: rows.map(
        (values, i) =>
          new TableRow({
            tableHeader: i === 0,
            cantSplit: true,
            children: values.map(
              (s, j) =>
                new TableCell({
                  width: { size: widths[j], type: WidthType.PERCENTAGE },
                  margins: { top: 60, left: 110, bottom: 50, right: 110 },
                  shading: { fill: i === 0 ? blue : i % 2 ? light : 'FFFFFF' },
                  children: [para(s, { bold: i === 0, color: i ? ink : 'FFFFFF' })],
                }),
            ),
          }),
      ),
    })
  }
  const days = dateValue(d.end_date) - dateValue(d.start_date) + 1
  assert(days > 0 && days <= 366, '行程日期异常')
  const dates = Array.from({ length: days }, (_, i) =>
    new Date((dateValue(d.start_date) + i) * 86400000).toISOString().slice(0, 10),
  )
  const agenda = dates.map((date, i) => [
    date,
    '时间待定',
    [
      i === 0 ? '乘' + d.transport_mode + '前往' + d.destination : '',
      days < 3 ? d.purpose : i === 0 ? '确认会面安排' : i === days - 1 ? '整理会谈纪要和后续事项' : d.purpose,
      i === days - 1 ? '返程' : '',
    ]
      .filter(Boolean)
      .join('，'),
    d.destination,
  ])
  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 1050, bottom: 1000, left: 1120, right: 1120 } } },
        footers: { default: new Footer({ children: [para(footer(me), { size: 17, color: '577099' })] }) },
        children: [
          para('出差行程单', { size: 42, bold: true }),
          para(period(d) + '　·　预算合计 ' + money(budget(d)) + ' 元', { color: blue, size: 24, bold: true }),
          table(
            [
              ['出差人', '部门与职级', '目的地', '出差单号'],
              [me.姓名, me.部门 + ' · ' + me.职级, d.destination, trip.application_no || '草稿 · 未提交'],
            ],
            [17, 27, 21, 35],
          ),
          para('事由　' + d.purpose),
          para('每日安排（拟）', { bold: true, size: 26 }),
          table([['日期', '时间', '安排', '地点'], ...agenda], [22, 18, 44, 16]),
          para('待订事项', { bold: true, size: 26 }),
          para(
            '确认客户时间，预订往返' + d.transport_mode + '和' + nights(d) + '晚住宿，安排当地交通。尚未代订。',
          ),
          para('标准与依据', { bold: true, size: 26 }),
          para('住宿标准 ' + money(policy.lodging_limit) + ' 元/晚。'),
          para(
            '交通　' +
              (typeof policy.transport === 'string' && policy.transport.trim()
                ? policy.transport.trim().replace(/[;；]/g, '。').replace(/。?$/, '。')
                : '按公司差旅制度核算，实际以票据为准。'),
          ),
          para('依据　' + ref(policy), { size: 19, color: '455B76' }),
        ],
      },
    ],
  })
  const buf = await Packer.toBuffer(doc),
    z = await JSZip.loadAsync(buf)
  const xml = await z.file('word/document.xml').async('string')
  assert(
    dates.every((x) => xml.includes(x)) &&
      xml.includes(trip.application_no || '草稿') &&
      xml.includes(money(budget(d))),
    '行程回读不一致',
  )
  return buf
}
async function ppt({ me, report: r }) {
  const ppt = new pptxgen()
  ppt.layout = 'LAYOUT_WIDE'
  ppt.author = '云帆科技'
  const slide = ppt.addSlide()
  const label = (text, x, y, w, h, size, extra = {}) =>
    slide.addText(text, {
      x,
      y,
      w,
      h,
      fontFace: font,
      fontSize: size,
      color: ink,
      margin: 0,
      valign: 'middle',
      fit: 'shrink',
      ...extra,
    })
  const n = r.top.length,
    unit = r.unit,
    total = sum(r.top.map((x) => x.delta))
  label(r.quarter + '   /   差旅费用分析', 0.58, 0.32, 10, 0.38, 15, { bold: true, color: blue })
  label(
    n ? '超支前' + n + '个部门合计超预算 ' + money(total) + ' ' + unit : '当季没有部门超出差旅预算',
    0.56,
    0.82,
    12.2,
    0.64,
    29,
    { bold: true },
  )
  const row = (a, bold, color, fill) =>
    a.map((text, i) => ({ text, options: { color, bold, fill, align: i ? 'right' : 'left' } }))
  const rows = [
    row(['部门', '实际（' + unit + '）', '预算', '差额'], true, 'FFFFFF', blue),
    ...r.rows.map((x, i) =>
      row(
        [x.name, money(x.actual), money(x.budget), (x.delta > 0 ? '+' : '') + money(x.delta)],
        i < n,
        x.delta > 0 ? red : ink,
        i % 2 ? 'FFFFFF' : light,
      ),
    ),
  ]
  slide.addTable(rows, {
    x: 0.6,
    y: 1.86,
    w: 7.55,
    h: 4.56,
    colW: [2.05, 2, 1.8, 1.7],
    fontFace: font,
    fontSize: Math.min(14, 122 / rows.length),
    rowH: 4.56 / rows.length,
    margin: [0.04, 0.11, 0.04, 0.11],
    valign: 'middle',
    border: { type: 'none' },
    autoPage: false,
  })
  r.top.forEach((x, i) => {
    label('0' + (i + 1) + '    ' + x.name, 8.68, 1.84 + i * 1.08, 4, 0.36, 16, { bold: true })
    label(
      '实际 ' + money(x.actual) + '，超支 ' + money(x.delta) + ' ' + unit,
      8.68,
      2.25 + i * 1.08,
      4.1,
      0.42,
      13,
      { color: red },
    )
  })
  label('建议', 8.68, 5.26, 4, 0.37, 15, { bold: true, color: blue })
  label(
    n ? '请优先复核上述部门的出差频次与交通、住宿单价。' : '继续按月核对实际支出与预算。',
    8.68,
    5.72,
    4,
    0.72,
    14,
  )
  label('来源  OA ' + r.quarter + ' · ' + r.source, 0.6, 6.84, 8, 0.36, 11, { color: '51688B' })
  label(footer(me), 8.5, 6.84, 4.2, 0.36, 11, { align: 'right', color: '51688B' })
  const buf = await ppt.write({ outputType: 'nodebuffer' }),
    z = await JSZip.loadAsync(buf)
  const xml = await z.file('ppt/slides/slide1.xml').async('string')
  assert(
    z.file(/^ppt\/slides\/slide\d+\.xml$/).length === 1 &&
      xml.includes(r.quarter) &&
      r.top.every((x) => xml.includes(money(x.delta))),
    '汇报回读不一致',
  )
  return buf
}
export async function deliver(kind, state, base) {
  const [label, generate] =
    { xlsx: ['出差预算', excel], docx: ['出差行程单', word], pptx: ['差旅费用分析', ppt] }[kind] || []
  assert(generate && state.me?.姓名 && state.me?.部门, '请先核实身份与文件类型')
  if (kind === 'pptx') assert(state.report, '请先查询指定季度的 OA 统计')
  else assert(state.trip?.data && state.policy?.sources?.length, '缺少已核对的行程或制度依据')
  const dir = join(base, 'Biu-Work产出')
  await mkdir(dir, { recursive: true, mode: 0o700 })
  assert((await lstat(dir)).isDirectory(), '请检查产出目录')
  const buf = await generate(state)
  const stem =
    day().replaceAll('-', '') + '_' + label + '_' + state.me.姓名.replace(/[^\p{L}0-9_-]/gu, '').slice(0, 30)
  for (let i = 0; i < 1000; i++) {
    const name = stem + (i ? '_' + (i + 1) : '') + '.' + kind
    const path = join(dir, name)
    try {
      await writeFile(path, buf, { mode: 0o600, flag: 'wx' })
    } catch (e) {
      if (e.code === 'EEXIST') continue
      throw e
    }
    assert((await readFile(path)).equals(Buffer.from(buf)), '落盘验证失败')
    return {
      path,
      name,
      note: kind === 'pptx' ? '' : explanation(state.me, state.trip, state.trip.application_no),
    }
  }
  throw Error('同名文件过多，请整理产出目录')
}
