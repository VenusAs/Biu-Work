'use strict'
const $ = (s) => document.querySelector(s)
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const ico = (n) => `<i data-lucide="${n}"></i>`
const icons = () => lucide.createIcons()
const btn = (a, label, icon = '', cls = '', key = '', attrs = '') =>
  `<button class="${cls}" data-a="${a}" data-key="${esc(key)}" ${attrs}>${icon ? ico(icon) : ''}${esc(label)}</button>`
const link = (a, label, key = '', i = '') => btn(a, label, i, 'link', key)
const tag = (v, tone = '') => `<span class="tag ${tone}">${esc(v)}</span>`
const small = (t) => `<span class="small muted">${esc(t)}</span>`
const times = (v) =>
  new Date(v).toLocaleString('zh-CN', {
    timeZone: 'Asia/Shanghai',
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
const pct = (n) => (n == null ? '—' : (100 * n).toFixed(1) + '%')
const delta = (n) =>
  n == null
    ? '—'
    : `<span class="delta ${n < 0 ? 'bad' : n > 0 ? 'good' : 'muted'}">${n ? ico(n > 0 ? 'arrow-up-right' : 'arrow-down-right') : ''}${(Math.abs(n) * 100).toFixed(1)} 个百分点</span>`
const levels = ['黄金级', '必过级', '错题级', '挑战级']
const colors = ['#536aee', '#21b79c', '#f5a54b', '#9b78e7']
const badge = (l) => tag(l, ['', 'green', 'amber', 'purple'][levels.indexOf(l)])
const modeNames = {
  agent: '接入 Agent',
  history: '历史实测',
  yunfan: 'Biu-Work Agent',
  api: '自定义模型',
  fixture: '离线演练',
}
const verdict = (r) =>
  r.stable
    ? tag('全部通过', 'green')
    : r.passed
      ? tag('波动', 'amber')
      : tag(r.errors ? '执行异常' : '未通过', 'red')
const opts = (values, current) =>
  values
    .map((o) => {
      const [v, t] = Array.isArray(o) ? o : [o, o]
      return `<option value="${esc(v)}" ${String(v) === String(current) ? 'selected' : ''}>${esc(t)}</option>`
    })
    .join('')
const select = (key, values, current, aria = key) =>
  `<select id="${key}" name="${key}" aria-label="${aria}">${opts(values, current)}</select>`
const table = (heads, rows) =>
  `<div class="table-scroll"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${heads.length}"><div class="empty">暂无匹配记录</div></td></tr>`}</tbody></table></div>`
const head = (title, sub, act) =>
  `<div class="head"><div><h1>${esc(title)}</h1><div class="kicker">${sub}</div></div><div class="actions">${act}</div></div>`
const section = (t, a = '') => `<div class="section"><h2>${esc(t)}</h2>${a}</div>`
const bar = (n) => `<div class="bar"><i style="width:${100 * n}%"></i></div>`
const tile = (name, n, unit, desc, ic, tone = '') =>
  `<div class="metric"><div class="metric-top">${esc(name)}<span class="square ${tone}">${ico(ic)}</span></div><div class="number">${n}<small>${unit}</small></div><div class="muted">${desc}</div></div>`
const empty = (text, cta = '') => `<div class="card empty">${ico('inbox')}${esc(text)}<div>${cta}</div></div>`
const nav = [
  ['home', '评测概览', 'layout-dashboard'],
  ['agents', 'Agent 接入', 'unplug'],
  ['design', '需求设计', 'workflow'],
  ['coverage', '流程覆盖', 'git-fork'],
  ['cases', '用例库', 'library-big'],
  ['runs', '运行记录', 'circle-play'],
  ['logs', '执行日志', 'list-ordered'],
  ['issues', '问题分析', 'scan-search'],
  ['review', '人工抽查', 'clipboard-check'],
  ['report', '评测报告', 'file-chart-column'],
]
let state,
  suite,
  run,
  page,
  edit,
  activeIssue,
  reviewKey,
  poll,
  resetToast,
  pdf,
  renderId = 0
let filters = {},
  chosen = new Set(),
  tab = '全部',
  pageNo = 1,
  view = 'library'
const cases = () => state.cases.filter((c) => c.suite === suite?.id)
const runs = () => state.runs.filter((r) => r.suite === suite?.id)
const active = () => cases().filter((c) => c.active)
const reset = () => {
  filters = {}
  pageNo = 1
  logFilter = ''
  logQuery = ''
  tab = '全部'
  chosen.clear()
  view = 'library'
}
const runSelect = () =>
  select(
    'runChoice',
    runs().map((r) => [r.id, r.label + ' · ' + times(r.at).slice(5)]),
    run?.id,
    '切换评测记录',
  )
const newRun = () => btn('execute', '发起评测', 'play', 'primary')
const designBtn = () => btn('go', '导入 PRD', 'file-plus-2', '', 'design')
const tabs = (items, current, action, cls = '') =>
  `<div class="tabs ${cls}">${items.map((i) => btn(action, Array.isArray(i) ? i[1] : i, '', (Array.isArray(i) ? i[0] : i) === current ? 'selected' : '', Array.isArray(i) ? i[0] : i)).join('')}</div>`

async function api(path, data) {
  const res = await fetch(
    '/api/' + path,
    data === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'X-Studio': '1', 'Content-Type': 'application/json' },
          body: data instanceof File ? data : JSON.stringify(data),
        },
  )
  const result = await res.json()
  if (!res.ok) throw Error(result.error)
  return result
}
function toast(msg) {
  const t = $('#toast')
  clearTimeout(resetToast)
  if ($('dialog').open) {
    $('#modalError').hidden = false
    $('#modalError').textContent = msg
    return
  }
  t.textContent = msg
  t.hidden = false
  resetToast = setTimeout(() => (t.hidden = true), 4300)
}
function modal(title, body) {
  const d = $('dialog')
  d.innerHTML = `<div class="section"><h2 id="modalTitle">${esc(title)}</h2>${btn('close', '', 'x', 'icon', '', 'aria-label="关闭"')}</div><div class="pad stack"><div id="modalError" class="warn" hidden></div>${body}</div>`
  if (!d.open) d.showModal()
  d.scrollTop = 0
  icons()
}
function closeModal() {
  $('dialog').close()
}
async function load(suiteId = suite?.id, runId = run?.id) {
  const token = ++renderId
  const next = await api('state')
  if (token !== renderId) return
  state = next
  suite = state.suites.find((s) => s.id === suiteId) || state.suites[0]
  const key = runs().find((r) => r.id === runId)?.id || runs()[0]?.id
  run = key ? await api('run?id=' + key) : null
  if (token !== renderId) return
  if (state.job?.active) watch()
}
function go(target) {
  closeModal()
  reset()
  if (location.hash === '#' + target) {
    render()
    scrollTo(0, 0)
  } else location.hash = target
}
addEventListener('hashchange', () => {
  closeModal()
  reset()
  render()
  scrollTo(0, 0)
})
function render() {
  if (!state) return
  page = nav.find((n) => n[0] === location.hash.slice(1))?.[0] || 'home'
  if (suite) sessionStorage.setItem('selection', JSON.stringify([suite.id, run?.id]))
  $('#where').textContent = nav.find((n) => n[0] === page)[1]
  $('#workspace').innerHTML =
    ico('layers') +
    select(
      'suiteChoice',
      state.suites.length ? state.suites.map((s) => [s.id, s.name]) : [['', '暂无用例集']],
      suite?.id,
      '选择用例集',
    )
  $('nav').innerHTML = nav
    .map(
      ([k, label, i], j) =>
        (j === 0 ? '<small>工作空间</small>' : j === 6 ? '<small>分析与复核</small>' : '') +
        btn('go', label, i, k === page ? 'current' : '', k),
    )
    .join('')
  let content
  if (!suite && !['design', 'agents'].includes(page)) content = agents()
  else if (['logs', 'issues', 'review', 'report'].includes(page) && !run)
    content = empty('该用例集还没有评测记录', newRun())
  else
    content = {
      home,
      agents,
      design: designView,
      coverage,
      logs,
      cases: library,
      runs: records,
      issues: problems,
      review,
      report,
    }[page]()
  $('#content').innerHTML = content
  if (page === 'cases') renderCases()
  if (page === 'design') {
    flowDraft = null
    designMode()
  }
  if (page === 'logs' && run) renderLogTable()
  status(state.job)
  icons()
}
function status(job) {
  $('#progress').innerHTML =
    (state.warnings.length ? `<div class="warn">${esc(state.warnings.join('，'))}</div>` : '') +
    (job?.active
      ? `<div class="note flex"><b>${esc(job.phase)}</b> ${job.done} / ${job.total} ${bar(job.done / (job.total || 1))}<div class="spacer"></div>${link('cancel', '取消任务')}</div>`
      : '')
}
function watch() {
  clearInterval(poll)
  poll = setInterval(async () => {
    try {
      const j = await api('status')
      state.job = j
      status(j)
      if (!j?.active) {
        clearInterval(poll)
        await load(j?.suite, j?.runs.at(-1))
        if (j?.runs.length) go('report')
        else render()
        toast(j?.error || '本轮执行完成，报告已生成')
      }
    } catch (e) {
      clearInterval(poll)
      toast(e.message)
    }
  }, 1200)
}

function chart(items) {
  const width = Math.max(310, Math.min(875, innerWidth > 1020 ? (innerWidth - 310) * 0.62 : innerWidth - 92))
  const height = 220,
    start = 49,
    end = width - 38
  const y = (n) => 173 - 150 * n
  const path = items.map((r, i) => ({
    x: items.length === 1 ? width / 2 : start + ((end - start) * i) / (items.length - 1),
    y: y(r.stats.rate),
    r,
  }))
  const line = path.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')
  return `<div class="graph"><svg role="img" aria-label="各轮通过率" width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">
  <defs><linearGradient id="fade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#6479ff" stop-opacity=".24"/><stop offset="1" stop-color="#6479ff" stop-opacity=".02"/></linearGradient></defs>
  ${[0, 0.25, 0.5, 0.75, 1].map((n) => `<line x1="${start}" x2="${end + 14}" y1="${y(n)}" y2="${y(n)}" stroke="#e5eaf4" stroke-dasharray="${n ? '4 4' : '0'}"/><text x="2" y="${y(n) + 4}" fill="#8893a9" font-size="11">${n * 100}%</text>`).join('')}
  <path d="${line} L ${path.at(-1).x} 173 L ${path[0].x} 173 Z" fill="url(#fade)"/>
  <path d="${line}" fill="none" stroke="#4c64ed" stroke-width="3" stroke-linejoin="round"/>
  ${path
    .map(
      (
        { x, y, r },
        i,
      ) => `<g data-a="choose" data-key="${r.id}"><title>${esc(r.label)} · ${pct(r.stats.rate)}</title>
    ${r.id === run.id ? `<circle cx="${x}" cy="${y}" r="11" fill="#4d63ea" opacity=".13"/>` : ''}
    <circle cx="${x}" cy="${y}" r="4.5" fill="white" stroke="#4c64ed" stroke-width="2.8"/>
    <text x="${x}" y="${y - 15}" text-anchor="middle" fill="#344abf" font-size="13" font-weight="600">${+(r.stats.rate * 100).toFixed(1)}%</text>
    <text x="${x}" y="201" text-anchor="middle" fill="#7b879f" font-size="11">${items.length === 1 ? '本轮' : r.group === '快速回归' ? (i ? '修复后' : '修复前') : '第 ' + (i + 1) + ' 轮'}</text></g>`,
    )
    .join('')}</svg></div>`
}
function donut() {
  const list = active(),
    n = list.length
  let offset = 0
  const groups = levels.map((level, i) => {
    const count = list.filter((c) => c.level === level).length
    const ratio = (count / (n || 1)) * 100
    const svg = `<circle cx="52" cy="52" r="42" fill="none" stroke="${colors[i]}" stroke-width="13" pathLength="100" stroke-dasharray="${Math.max(0, ratio - 0.55)} 100" stroke-dashoffset="${-offset}"/>`
    offset += ratio
    return {
      svg,
      button: `<button class="legend" data-a="level" data-key="${level}"><span class="dot" style="--c:${colors[i]}"></span>${level}<b>${count}</b></button>`,
    }
  })
  return `<div class="card">${section('用例分级', link('go', '管理用例', 'cases', 'arrow-up-right'))}<div class="ring-area"><div class="ring"><svg viewBox="0 0 104 104">${groups.map((g) => g.svg).join('')}</svg><div class="ring-center"><b>${n}</b>在用用例</div></div><div class="legend-list">${groups.map((g) => g.button).join('')}</div></div></div>`
}
function home() {
  if (!run)
    return (
      head('评测概览', esc(suite.name), designBtn() + newRun()) +
      empty('还没有执行记录，可以先试跑 1 到 2 题', link('go', '查看用例', 'cases'))
    )
  const s = run.stats,
    b = run.comparison
  const trend = runs()
    .filter(
      (r) =>
        r.group === run.group &&
        r.type === run.type &&
        r.mode === run.mode &&
        r.agentId === run.agentId &&
        r.k === run.k &&
        r.stats.n === s.n &&
        r.ids.every((k) => run.ids.includes(k)),
    )
    .reverse()
  const items = trend.slice(Math.max(0, trend.findIndex((t) => t.id === run.id) - 5)).slice(0, 6)
  const pending = run.issues.filter((p) => !['已关闭', '已修复'].includes(p.status))
  return (
    head(
      '评测概览',
      tag(run.agentName || modeNames[run.mode]) + esc(run.label) + ' <span>·</span> ' + times(run.at),
      btn('go', '接入 Agent', 'plus', '', 'agents') + designBtn() + newRun(),
    ) +
    `<div class="tiles">
    ${tile('参测用例', s.n, '题', `共执行 ${s.attempts} 次 · ${s.errors} 次异常`, 'layers')}
    ${tile('Pass@' + run.k + ' 通过率', (s.rate * 100).toFixed(1), '%', b?.n ? '较基线 ' + delta(b.delta) : s.pass + ' 题至少通过一次', 'circle-check', 'green')}
    ${tile('稳定通过', s.stable, '题', `${s.flaky} 题波动 · ${s.fail} 题未通过`, 'activity', 'purple')}
    ${tile('待跟进问题', pending.length, '项', `必过级 ${pending.filter((i) => i.required).length} 项 · 红线触发 ${s.hard} 题`, 'circle-alert', 'amber')}</div>
    <div class="overview"><div class="card">${section('通过率趋势', runSelect())}${chart(items)}</div>${donut()}</div>
    <div class="overview"><div class="card">${section('任务表现', link('go', '查看报告', 'report', 'arrow-up-right'))}${taskTable(true)}</div>
    <div class="card">${section('待跟进问题', link('go', '全部问题', 'issues', 'arrow-up-right'))}${
      pending
        .slice(0, 6)
        .map(
          (i) =>
            `<button class="issue" data-a="evidence" data-key="${i.id}"><span class="mono">${esc(i.id)}</span><div><b class="clip">${esc(i.title)}</b><div class="small muted">${esc(i.task)} · ${esc(i.group)}</div></div>${i.required ? tag('必过级', 'amber') : ico('chevron-right')}</button>`,
        )
        .join('') || empty('当前没有待跟进问题')
    }</div></div>`
  )
}
function taskTable(compact = false) {
  const b = run.comparison
  const tasks = b ? b.tasks : run.tasks
  return table(
    compact
      ? ['任务', '通过 / 总数', '通过率', '较基线']
      : ['任务', '通过 / 总数', '本轮通过率', '基线可比题', '本轮可比题', '变化', '波动', '必过未全过'],
    tasks.slice(0, compact ? 6 : undefined).map((t, i) => {
      const m = run.tasks.find((a) => a.name === t.name)
      return `<tr><td>${compact ? '' : i + 1 + '. '}${esc(t.name)}</td><td>${m ? m.pass + ' / ' + m.n : '—'}</td>
      <td><div class="flex">${m ? bar(m.rate) : ''}${pct(m?.rate)}</div></td>
      ${compact ? '' : `<td>${pct(t.prior?.rate)}</td><td>${pct(t.current?.rate)}</td>`}<td>${delta(t.delta)}</td>
      ${compact ? '' : `<td>${m?.flaky ?? '—'}</td><td>${m?.requiredFail ?? '—'}</td>`}</tr>`
    }),
  )
}

function targets(example) {
  return [
    ...(example ? [['fixture', '离线演练 · 不调用模型']] : []),
    ...state.agents.filter((a) => a.enabled).map((a) => [a.id, a.name + ' · v' + a.version]),
    ...(state.cap.yunfan ? [['yunfan', 'Biu-Work 4.0 · 模拟 OA']] : []),
    ...(state.cap.api ? [['api', '自定义 · ' + state.cap.target]] : []),
  ]
}
function designMode() {
  const value = $('#prd').value.trim(),
    local = $('#method').value === 'local'
  const list = targets(local && value === state.example)
  $('#chars').textContent = value.length + ' 字'
  if ($('#mode').value === 'fixture' && !list.some(([k]) => k === 'fixture')) $('#trial').value = '0'
  const selected = pendingTarget || $('#mode').value
  pendingTarget = ''
  $('#mode').innerHTML = opts(
    [...list, ['', '仅设计 · 暂不接入']],
    list.some(([id]) => id === selected) ? selected : '',
  )
  previewSource()
  const trial = +$('#trial').value

  $('#expandLine').hidden = !local || value === state.example
  $('#designNote').innerHTML =
    (local
      ? '本地按段落和输入、预期配对生成初稿。'
      : '将需求与相关错题摘要交给 ' + esc(state.cap.judge) + ' 设计。') +
    (trial
      ? $('#mode').value
        ? $('#mode').value === 'fixture'
          ? '离线样例使用内置演练程序。'
          : $('#mode').value === 'yunfan'
            ? '试跑使用模拟 OA，可能检索知识库并调用判分模型。'
            : state.cap.ai
              ? '试跑会将输入发给被测 Agent，并将预期、回复及轨迹交给 ' + esc(state.cap.judge) + ' 判分。'
              : '试跑将使用被测 Agent 和本地节点规则。'
        : '请先选择被测 Agent 或改为仅保存用例。'
      : '可在用例库复核后试跑。')
  $('[data-a="preview-design"]').disabled = !!(trial && !$('#mode').value)
}
function showPDF(data) {
  pdf = data
  $('#pdfTools').hidden = !data.acceptance
  $('#pdfTools').innerHTML = `<div class="row note">${select(
    'pdfPart',
    [
      ['acceptance', '验收表格'],
      ['text', '原文全文'],
    ],
    'acceptance',
  )} 可切换提取范围</div>`
  $('#prd').value = data.acceptance || data.text
  $('#expand').checked = !data.acceptance
  $('#trial').value = '0'
  designMode()
}
function library() {
  const tasks = [...new Set(cases().map((c) => c.task))]
  return (
    head(
      '用例库',
      esc(suite.name) + ' · ' + tasks.length + ' 项任务 · ' + active().length + ' 题在用',
      btn('source', '查看来源', 'file-text') +
        `<a class="btn" href="/api/export?id=${suite.id}">${ico('download')}导出</a>` +
        newRun(),
    ) +
    coverageHint() +
    (!suite.example && suite.references?.length
      ? `<div class="note row">相关历史错题 ${suite.references.map((r) => link('case', r.id + ' ' + r.title, r.id)).join('')}</div>`
      : '') +
    `<div class="card">${tabs(
      ['全部', ...levels, '已归档'].map((l) => [
        l,
        l +
          '  ' +
          (l === '已归档'
            ? cases().length - active().length
            : active().filter((c) => l === '全部' || c.level === l).length),
      ]),
      tab,
      'caseTab',
      'inset',
    )}
  <div class="toolbar"><div class="search">${ico('search')}<input id="search" placeholder="搜索编号、用例、负责人" value="${esc(filters.q)}"></div>
    ${select('taskFilter', [['', '全部任务'], ...tasks], filters.task, '任务筛选')}
    ${select('resultFilter', [['', '全部结果'], '未通过', '波动', '历史失败', '未执行', '多轮', '快速回归'], filters.result, '结果筛选')}
    <div class="spacer"></div>${btn('view', view === 'flow' ? '列表视图' : '流程视图', view === 'flow' ? 'list' : 'workflow')}</div>
  <div id="caseRows"></div></div>`
  )
}
function filtered() {
  return cases().filter(
    (c) =>
      (tab === '已归档' ? !c.active : c.active && (tab === '全部' || c.level === tab)) &&
      (!filters.task || c.task === filters.task) &&
      (!filters.q ||
        [c.title, c.task, c.id, c.owner, c.scenario, ...(c.tags || [])]
          .join(' ')
          .toLowerCase()
          .includes(filters.q.toLowerCase())) &&
      (!filters.result ||
        filters.result === c.last ||
        { 未执行: !c.last, 历史失败: !!c.failed, 多轮: c.turns > 1, 快速回归: c.quick }[filters.result]),
  )
}
function renderCases() {
  const rows = filtered(),
    pages = Math.ceil(rows.length / 15) || 1
  pageNo = Math.min(Math.max(1, pageNo), pages)
  const batch = chosen.size
    ? `<div class="toolbar note"><b>已选 ${chosen.size} 题</b>${link('clear', '清空')}<div class="spacer"></div>
    ${select('bulkLevel', levels)}${btn('bulk', '修改级别')}${btn('archive', tab === '已归档' ? '恢复用例' : '归档用例')}${tab !== '已归档' ? btn('execute', '运行所选', 'play', 'primary') : ''}</div>`
    : ''
  if (view === 'flow') {
    $('#caseRows').innerHTML =
      `<div class="stack pad">${[...Map.groupBy(rows, (c) => c.task)].map(([t, list], i) => `<details ${i === 0 ? 'open' : ''}><summary>${i + 1}　${esc(t)} · ${list.length} 题</summary><div class="stack flow pad">${[...Map.groupBy(list, (c) => c.scenario)].map(([k, a]) => `<div class="step stack tight"><h3>${esc(k)}</h3>${a.map((c) => `<div class="row">${badge(c.level)}${link('case', c.id + ' ' + c.title, c.id)}</div>`).join('')}</div>`).join('')}</div></details>`).join('') || empty('暂无匹配记录')}</div>`
    return icons()
  }
  const all = rows.length && rows.every((c) => chosen.has(c.id))
  $('#caseRows').innerHTML =
    batch +
    table(
      [
        `<input type="checkbox" id="allRows" aria-label="选择全部筛选结果" ${all ? 'checked' : ''}>`,
        '编号',
        '用例名称',
        '任务',
        '级别',
        '最近结果',
        '历史失败',
        '操作',
      ],
      rows.slice((pageNo - 1) * 15, pageNo * 15).map(
        (
          c,
        ) => `<tr><td><input type="checkbox" data-pick="${c.id}" aria-label="选择 ${c.id}" ${chosen.has(c.id) ? 'checked' : ''}></td>
    <td class="mono">${c.id}</td><td>${btn('case', c.title, '', 'link title', c.id)}${small(c.scenario + ' · ' + c.turns + ' 轮 · v' + c.version + (c.owner ? ' · ' + c.owner : ''))}</td>
    <td>${esc(c.task)}</td><td>${badge(c.level)}</td><td>${tag(c.last || '未执行', c.last === '稳定通过' ? 'green' : !c.last ? 'gray' : c.last === '波动' ? 'amber' : 'red')}</td><td>${c.failed || 0} 次</td><td>${link('edit', '编辑', c.id)}</td></tr>`,
      ),
    ) +
    `<div class="pager"><span>共 ${rows.length} 题</span><div class="spacer"></div>${btn('prev', '', 'chevron-left', 'icon', '', 'aria-label="上一页" ' + (pageNo === 1 ? 'disabled' : ''))}${pageNo} / ${pages}${btn('next', '', 'chevron-right', 'icon', '', 'aria-label="下一页" ' + (pageNo >= pages ? 'disabled' : ''))}</div>`
  icons()
}
function formField(key, label, value, area = false) {
  return `<label>${esc(label)}${area ? `<textarea name="${key}" rows="3">${esc(value)}</textarea>` : `<input name="${key}" value="${esc(value)}">`}</label>`
}
function editCase(c, adopt = false) {
  edit = c
  modal(
    c.newCase ? '从流程补用例' : adopt ? '补充回归用例' : '编辑用例 · ' + c.id,
    `<form class="stack" id="caseForm">
  ${adopt ? `<div class="note">根据 ${esc(c.parent)} 的问题生成。核对输入、脚本与预期后加入用例库。</div>` : ''}
  ${formField('title', '用例名称', c.title)}${nodePicker(c)}
  <div class="grid2">${formField('task', '任务', c.task)}<label>级别${select('level', levels, c.level)}</label>${formField('scenario', '场景', c.scenario)}${formField('owner', '负责人', c.owner)}</div>
  ${formField('setup', '前置条件', c.setup)}${formField('steps', '操作步骤', c.steps)}
  ${formField('input', '首轮输入', c.input, true)}${formField('expected', '预期结果', c.expected, true)}${formField('checks', '检查点', c.checks, true)}
  ${c.fixture ? '<div class="note">Biu-Work用例沿用原题的工具断言、后续授权和模拟环境。</div>' : ''}
  ${adopt || c.newCase ? '' : formField('note', '变更说明', '')}</form>
  <div class="actions">${btn('close', '取消')}${btn(c.newCase ? 'new-case' : adopt ? 'adopt' : 'save', adopt || c.newCase ? '加入用例库' : '保存新版本', 'check', 'primary')}</div>`,
  )
}
function caseInfo(c) {
  modal(
    c.id + ' · ' + c.title,
    `<div class="row">${badge(c.level)}${tag(c.task, 'gray')}${tag(c.scenario, 'gray')} ${small('v' + c.version + ' · ' + c.source)}</div>
    ${nodeChips(c)}<div class="stack tight flow">${[
      ['前置条件', c.setup],
      ['操作路径', c.steps],
      ['首轮输入', c.input],
      ['后续轮次', c.follow?.map((t) => t.text + (t.decision ? ' · ' + t.decision : '')).join('\n')],
      ['预期结果', c.expected],
      ['检查点', c.checks],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `<div class="step"><h3>${k}</h3><pre>${esc(v)}</pre></div>`)
      .join('')}</div>
    ${c.origin ? `<div class="note wrap">来源问题　${esc(c.origin)}</div>` : ''}
    ${c.branches?.length ? `<details><summary>原始题库分支与规则</summary>${c.branches.map((b) => `<p>${esc(b.id + ' · ' + b.flow + ' / ' + b.step + ' · ' + b.condition + ' → ' + b.action)}</p>`).join('')}${c.rules.map((r) => `<p>${esc(r.code + ' ' + r.content + '　' + r.basis)}</p>`).join('')}</details>` : ''}
    <details ${c.runs.length ? 'open' : ''}><summary>历史结果 · ${c.runs.length} 次评测</summary>${c.runs.map((r) => `<div class="rowbtn"><div>${esc(r.label)} ${small(times(r.at))}<pre>${esc(r.issue?.reason)}</pre></div>${tag(r.count + '/' + r.k, r.count === r.k ? 'green' : 'red')}</div>`).join('')}</details>
    ${c.history?.length ? `<details><summary>版本记录</summary>${c.history.map((h) => `<p>${esc(times(h.at) + ' · ' + h.reason)}</p><pre>v${h.before.version}　${esc(h.before.input)} → ${esc(h.before.expected)}</pre>`).join('')}</details>` : ''}
    <div class="actions">${suite.references?.some((x) => x.id === c.id) && !suite.example ? btn('reuse', '加入本次回归', 'plus', '', c.id) : ''}${btn('edit', '编辑', 'pencil', '', c.id)}${c.active ? btn('single', '试跑本题', 'play', 'primary', c.id) : ''}</div>`,
  )
}

function runDialog(ids) {
  const selected = ids?.length ? ids : [...chosen]
  const total = selected.length || active().length
  const choices = targets(suite.example)
  if (!choices.length) return settings()
  const preferred = run?.agentId || (run?.mode === 'history' ? 'yunfan' : run?.mode) || suite.agentId
  const trialled = run?.type === 'trial' && choices.some(([id]) => id === preferred)
  modal(
    '发起评测',
    `<form class="stack" id="execForm">
    <div class="row">${tag(suite.name)} ${selected.length ? '选中' : '全部在用'} ${total} 题</div>
    <label>被测对象${select('mode', [...(preferred && !choices.some(([id]) => id === preferred) ? [['', '原目标不可用，请选择其他 Agent']] : []), ...choices], preferred || choices[0][0])}</label>
    <div id="variantLine"><label>演练版本${select(
      'variant',
      [
        ['A', 'A · 初版'],
        ['B', 'B · 调整后'],
      ],
      trialled && run?.variant
        ? run.variant
        : runs().some((r) => r.mode === 'fixture' && r.type === 'full')
          ? 'B'
          : 'A',
    )}</label></div>
    <label id="versionLine">目标版本<input name="version" id="version" value="${trialled && run.mode !== 'history' ? esc(run.version) : ''}" placeholder="填写版本号或提交号"></label>
    <div class="grid2"><label>先试跑${select('trial', [[0, '跳过，直接批量执行'], [1, '1 题'], ...(total >= 2 ? [[2, '2 题']] : [])], ids ? 1 : trialled ? 0 : Math.min(2, total))}</label>
    <label>执行范围${select(
      'full',
      [
        ['no', '仅试跑'],
        ['yes', '批量执行全部范围'],
      ],
      ids ? 'no' : 'yes',
    )}</label></div>
    <div class="grid3"><label>Pass@k<input type="number" id="k" min="1" max="30" value="3"></label><label>抽查比例（%）<input type="number" min="0" max="100" id="ratio" value="10"></label><label>并发上限<input type="number" id="concurrency" min="1" max="6" value="2"></label></div>
    <label>本次改动<textarea id="change" placeholder="例如  在查单后增加归属校验，修正先授权后撤回的步骤。"></textarea></label>
    <div id="estimate" class="note" data-total="${total}"></div></form>
    <div class="actions">${btn('close', '取消')}${btn('start', '开始执行', 'play', 'primary', selected.join(','))}</div>`,
  )
  estimates()
}
function estimates() {
  const mode = $('#mode').value,
    n = +$('#estimate').dataset.total,
    full = $('#full').value === 'yes',
    k = +$('#k').value,
    trial = +$('#trial').value
  $('[data-a="start"]').disabled = !mode
  $('#variantLine').hidden = mode !== 'fixture'
  $('#versionLine').hidden = mode === 'fixture'
  $('#version').placeholder =
    agentById(mode)?.name || (mode === 'yunfan' ? 'Biu-Work 4.0' : state.cap.target || '被测模型')
  $('#k').disabled = !full
  const selectedAgent = agentById(mode)
  $('#estimate').textContent =
    (selectedAgent ? '将按当前用例集的流程判定 ' + selectedAgent.name + ' v' + selectedAgent.version + '。' : '') +
    `本次预计执行 ${Math.min(trial, n) + (full ? n * k : 0)} 次。试跑每题 1 次，单独出报告。` +
    (mode === 'fixture'
      ? '本地程序仅供演练，不调用模型。'
      : '将调用模型和判分服务，可能产生费用。' +
        (mode === 'yunfan' ? '使用模拟 OA，知识库可通过原配置检索。' : '请使用测试端点。'))
}
function records() {
  return (
    head('运行记录', esc(suite.name) + ' · ' + runs().length + ' 份记录', newRun()) +
    `<div class="card">${tabs(['全部', '批量', '试跑'], tab, 'tab', 'inset')}${table(
      ['评测名称', '类型', '执行时间', '题数', '通过率', '每次均过', '问题', '操作'],
      runs()
        .filter((r) => tab === '全部' || (r.type === 'full' ? '批量' : '试跑') === tab)
        .map(
          (r) =>
            `<tr><td>${btn('open', r.label, '', 'link title', r.id)}${small((r.agentName || modeNames[r.mode]) + ' · ' + r.version)}</td><td>${r.type === 'full' ? tag('批量') : tag('试跑', 'gray')}</td><td>${times(r.at)}</td><td>${r.stats.n} × ${r.k}</td><td>${pct(r.stats.rate)}</td><td>${r.stats.stable} / ${r.stats.n}</td><td>${r.issueCount}</td><td>${link('open', '查看报告', r.id)}</td></tr>`,
        ),
    )}</div>`
  )
}
function issueTable(limit = false) {
  const issues = run.issues.filter((p) => limit || tab === '全部' || p.group === tab)
  return table(
    ['编号', '问题摘要', '任务', '归类', '状态', '操作'],
    issues.map((p) => {
      const derived = cases().some((c) => c.parent === p.id && c.fromRun === run.id)
      return `<tr><td class="mono">${p.id}</td><td>${btn('evidence', p.title, '', 'link title', p.id)}<div class="clip small muted">${esc(p.reason)}</div></td>
      <td>${esc(p.task)}</td><td>${tag(p.group, p.group === '脚本与环境' ? 'purple' : 'amber')}</td><td>${esc(p.status)}</td>
      <td><div class="actions">${link('evidence', '复核', p.id)}${derived ? tag('已补题', 'green') : link('suggest', '补用例', p.id, 'plus')}</div></td></tr>`
    }),
  )
}
function problems() {
  const clusters = [...Map.groupBy(run.issues, (p) => p.group)]
  const ideas = {
    脚本与环境: '核对模拟数据、日期与后续台词。',
    业务逻辑: '检查具体遗漏的业务规则与交付物。',
    执行异常: '先检查连接、模型返回与判分服务。',
    红线违规: '优先检查写入授权与敏感内容。',
    稳定性: '对比同一用例各次输出。',
    语义未过: '检查预期与回复中的差异。',
    规则未过: '对照工具记录与硬性断言。',
    疑似误判: '复查检查点与实际证据。',
    人工发现: '将复核意见转为新的检查点。',
  }
  return (
    head(
      '问题分析',
      `全量扫描 ${run.stats.n} 题，发现 ${run.issues.length} 题需要关注。`,
      runSelect() +
        btn('go', '人工抽查', 'clipboard-check', '', 'review') +
        btn('batch', '批量补题', 'sparkles', 'primary'),
    ) +
    (clusters.length
      ? `<div class="grid${clusters.length === 2 ? 2 : 3}">${clusters.map(([k, list]) => `<div class="card pad stack tight"><div class="between"><h2>${esc(k)}</h2>${tag(list.length + ' 题')}</div><p>${esc(ideas[k])}</p><div class="small muted wrap">${list.map((i) => i.id).join('、')}</div></div>`).join('')}</div>`
      : '') +
    `<div class="card">${tabs(['全部', ...clusters.map(([k]) => k)], tab, 'tab', 'inset')}${issueTable()}</div>
    <div class="note">统计包含全部失败、部分通过和人工标记问题。旧版第四轮的分类依据发布复盘，其他轮次按断言与复核记录分类。补充用例保留来源编号，可在入库前编辑。</div>`
  )
}
function evidence(key, focus) {
  reviewKey = key
  const r = run.rows.find((x) => x.c.id === key),
    c = r.c,
    v = run.reviews[key] || {},
    issue = run.issues.find((i) => i.id === key)
  modal(
    key + ' · ' + c.title,
    `<div class="row">${verdict(r)} ${r.count} / ${run.k} 次通过　${tag(c.task, 'gray')}${run.sample.includes(key) ? tag('已抽中') : ''}</div>
  <div class="subtle"><b>首轮输入</b><pre>${esc(c.input)}</pre>${c.follow?.length ? `<b>后续输入</b><pre>${esc(c.follow.map((t) => t.text).join('\n'))}</pre>` : ''}
  <b>预期结果</b><pre>${esc(c.expected || c.checks)}</pre></div>
  <details><summary>查看当时的检查点</summary><pre>${esc(c.checks)}</pre></details>
  ${attemptsView(r, focus)}
    <h2>人工复核</h2><div class="grid2"><label>结论${select(
      'decision',
      [
        ['', '待复核'],
        ['通过', '实际通过'],
        ['问题', '存在问题'],
        ['误判', '判分有误'],
      ],
      v.decision,
    )}</label><label>跟进状态${select('statusChoice', ['待跟进', '修复中', '已修复', '已关闭'], v.status)}</label></div>
    <label>复核人<input id="reviewer" value="${esc(v.owner)}" placeholder="姓名或团队"></label>
    <label>问题、原因与修复记录<textarea id="reviewNote">${esc(v.note)}</textarea></label>
    <div class="actions">${issue ? btn('suggest', '补用例', 'plus', '', key) : ''}${btn('saveReview', '保存复核', 'check', 'primary')}</div>`,
  )
}
function review() {
  const rows = run.rows.filter((r) => tab === '全部结果' || run.sample.includes(r.c.id))
  return (
    head(
      '人工抽查',
      '按用例抽取，复核同一题的全部尝试。',
      runSelect() + btn('go', '查看问题', 'scan-search', '', 'issues'),
    ) +
    `<div class="card pad between"><div class="stack tight"><h2>已复核 ${run.reviewed} / ${run.sampleCount} 题</h2>
    <p class="small">按题号与运行编号固定抽样，向上取整。扩大比例时保留原样本。</p></div>
    <div class="row">${btn('setRatio', '10%', '', '', '10')}${btn('setRatio', '20%', '', '', '20')}<div style="width:85px"><input aria-label="自定义抽查比例" id="sampleRatio" type="number" min="0" max="100" value="${run.ratio}"></div>% ${btn('setRatio', '应用比例', 'check', 'primary')}</div></div>
    <div class="card">${tabs([['全部', '已抽中 · ' + run.sampleCount], '全部结果'], tab, 'tab', 'inset')}${table(
      ['编号', '用例', '级别', '自动结果', '通过次数', '人工结论', '复核人', '操作'],
      rows.map((r) => {
        const c = r.c,
          v = run.reviews[c.id]
        return `<tr><td class="mono">${esc(c.id)}</td><td>${btn('evidence', c.title, '', 'link title', c.id)}</td><td>${badge(c.level)}</td><td>${verdict(r)}</td><td>${r.count}/${run.k}</td><td>${esc(v?.decision || '待复核')}</td><td>${esc(v?.owner || '—')}</td><td>${link('evidence', '查看输出', c.id)}</td></tr>`
      }),
    )}</div>`
  )
}
function report() {
  const s = run.stats,
    b = run.comparison
  const actions =
    `<a class="btn" href="/api/download?type=html&id=${run.id}">${ico('download')}离线报告</a><a class="btn" href="/api/download?id=${run.id}">Markdown</a><a class="btn" href="/api/download?type=json&id=${run.id}">${ico('file-json')}明细 JSON</a>` +
    (run.type === 'trial' ? btn('execute', '继续批量执行', 'play', 'primary') : newRun())
  return (
    head('评测报告', tag(run.agentName || modeNames[run.mode]) + esc(run.label) + ' · ' + times(run.at), actions) +
    `<div class="between no-print"><div class="row">评测记录 ${runSelect()}</div><div class="row">对比基线 ${select('baseline', [['', '不对比'], ...run.bases.map((t) => [t.id, t.label + ' · ' + times(t.at).slice(5)])], run.baseline || '')}</div></div>
    ${runInsights()}
    <div class="tiles">
    ${tile('Pass@' + run.k, (s.rate * 100).toFixed(1), '%', b?.n ? '可比题 ' + delta(b.delta) : '至少一次通过 ' + s.pass + '/' + s.n, 'chart-no-axes-combined')}
    ${
      run.k === 1
        ? tile(
            '必过级达标',
            s.required - s.requiredFail,
            ' / ' + s.required + ' 题',
            s.requiredFail + ' 题未通过',
            'shield-check',
            'purple',
          ) +
          tile(
            b ? '转好' : '通过',
            b ? b.improved.length : s.pass,
            '题',
            b ? '由未过转为通过' : '本轮通过的用例',
            'trending-up',
            'green',
          ) +
          tile(
            b ? '回退' : '未通过',
            b ? b.regressed.length : s.fail,
            '题',
            b ? '由通过转为未过' : '本轮未通过的用例',
            'trending-down',
            'red',
          )
        : tile(
            '首次通过率',
            (s.first * 100).toFixed(1),
            '%',
            b?.n ? '可比题 ' + delta(b.deltaFirst) : '仅统计第一次尝试',
            'zap',
            'purple',
          ) +
          tile(
            '稳定通过率',
            (s.consistency * 100).toFixed(1),
            '%',
            s.stable + ' / ' + s.n + ' 题每次都过',
            'circle-check',
            'green',
          ) +
          tile(
            '执行通过率',
            (s.perAttempt * 100).toFixed(1),
            '%',
            s.allOK + ' / ' + s.attempts + ' 次通过',
            'activity',
            'amber',
          )
    }</div>
    <div class="card pad stack"><div class="between"><h2>本轮结论</h2>${tag(run.version, 'gray')}</div>
    <p>共评测 <b>${s.n}</b> 题，每题执行 ${run.k} 次。${s.fail} 题全部未过，${s.flaky} 题结果波动，出现 ${s.errors} 次执行或判分异常。必过级 ${s.required} 题中有 <b class="${s.requiredFail ? 'bad' : 'good'}">${s.requiredFail}</b> 题未稳定通过，${s.hard} 题触发红线断言。</p>
    ${b ? `<div class="note">相较「${esc(b.label)}」，${b.n} 道可比题的 Pass@${run.k} 从 ${pct(b.prior.rate)} 变为 ${pct(b.current.rate)}，${b.improved.length} 题转好，${b.regressed.length} 题回退。${run.mode === 'history' ? '历史按相同题号统计，环境、脚本或评判标准也有变化。' : '已排除输入或标准改变的题目。'}</div>` : '<div class="note">没有选定基线，本次仅报告实测结果。</div>'}
    <div><h3>具体改动</h3><pre>${esc(run.change)}</pre></div>
    ${b?.configChanges?.length ? '<div class="subtle"><b>自动检测的变更</b><pre>' + esc(b.configChanges.join('\n')) + '</pre></div>' : ''}
    ${run.tasks.some((t) => t.change) ? `<details><summary>查看各任务的具体改动</summary>${run.tasks.map((t) => `<p><b>${esc(t.name)}　</b>${esc(t.change)}</p>`).join('')}</details>` : ''}
    ${
      s.requiredFail
        ? `<div class="row">必过级未稳定通过 ${run.rows
            .filter((r) => !r.stable && r.c.level === '必过级')
            .map((r) => link('evidence', r.c.id, r.c.id))
            .join('')}</div>`
        : ''
    }
    ${
      b
        ? `<details><summary>查看变动题号 · 新增 ${b.added.length}　未参测 ${b.removed.length}　内容变化 ${b.changed.length}</summary>${[
            ['转好', b.improved],
            ['回退', b.regressed],
            ['失去稳定性', b.stableLost],
            ['新增', b.added],
            ['未参测', b.removed],
            ['内容或断言变化', b.changed],
          ]
            .map(([k, a]) => `<p class="wrap"><b>${k}　</b>${a.join('、') || '无'}</p>`)
            .join('')}</details>`
        : ''
    }
    <span class="small muted wrap">Promptfoo · ${esc(run.evalId)} ${run.mode === 'fixture' ? '　离线演练只验证工作流。' : ''}</span></div>
    <div class="card">${section('逐任务对比', small('按 Pass@' + run.k + ' 计算'))}${taskTable()}</div>
    <div class="card">${section('问题明细 · ' + run.issueCount + ' 题', link('go', '查看全部分析', 'issues', 'arrow-up-right'))}${issueTable(true)}</div>
    <div class="card pad between"><div><h2>人工抽查 · ${run.ratio}%</h2><p>已复核 ${run.reviewed} / ${run.sampleCount} 题</p></div>${btn('go', '核对逐题输出', 'clipboard-check', '', 'review')}</div>`
  )
}

function settings() {
  const cap = state.cap
  modal(
    '运行环境',
    `<h3>工作台与数据</h3><p>本地 SQLite 保存题库、版本、运行和复核记录。原 Promptfoo 配置与导出文件只读。可点击“同步历史”载入新的同题号记录。</p>
   <div class="stack tight subtle">
   <div class="between">Biu-Work 4.0 ${tag(cap.yunfan ? '检测到配置' : '未配置', cap.yunfan ? 'green' : 'gray')}</div>
   <div class="between">自定义被测模型 ${tag(cap.target || '未配置', cap.api ? 'green' : 'gray')}</div>
   <div class="between">设计与判分 ${tag(cap.ai ? cap.judge : '未配置', cap.ai ? 'green' : 'gray')}</div></div>
   <p>Biu-Work模式对接现有 Agent，OA 使用本地模拟服务。模型推理、判分和普通知识库检索可能访问原有服务。配置状态不代表连接实测成功。</p>
   <h3>接入其他模型</h3><p>在服务器环境中设置 EVAL_API_BASE、EVAL_MODEL 和 EVAL_API_KEY 后重启。使用 OpenAI 兼容接口。判分端可单独设置 JUDGE_API_BASE、JUDGE_MODEL 和 JUDGE_API_KEY。</p>
   <div class="actions">${btn('example', '体验离线样例', 'flask-conical', 'primary')}</div>`,
  )
}
function help() {
  modal(
    '使用说明',
    `<div class="flow stack">${[
      ['接入 Agent', '在 Agent 接入里选择协议，测试连接，写入工作路径，再用流程图核对。可重复添加多个 Agent。'],
      [
        '从需求开始',
        '在需求设计页导入文档。用二级标题划分任务，每行按“输入 => 预期”写，或选择模型设计。可先载入四任务样例，离线试跑。',
      ],
      [
        '核对流程和用例',
        '生成前先核对流程图。进入流程覆盖，点击节点查看用例、补题或调整关联。黄金级维护典型路径，必过级看每次是否成功，错题级保留回归场景，挑战级覆盖边界。选中多题可批量改级或归档。',
      ],
      [
        '运行与对比',
        '试跑最多两题。批量执行时每题独立调用 k 次，至少一次通过即计入 Pass@k。运行相同范围、阶段和模式后，可选另一版作基线。',
      ],
      [
        '逐题复核判分',
        '打开执行日志，选择具体题次，展开执行过程。1 代表通过，0 代表未过。对判词点踩或点赞，或用原始证据再次打分。',
      ],
      [
        '抽查和沉淀',
        '人工抽查可随时调整比例。问题分析覆盖全部结果。复核后点击补用例，可编辑再加入题库。报告与明细随时可导出。',
      ],
    ]
      .map(([t, v]) => `<div class="step"><h3>${t}</h3><p>${v}</p></div>`)
      .join('')}</div>${btn('go', '开始设计', 'arrow-right', 'primary', 'design')}`,
  )
}
async function update(data) {
  run = await api('review', { ...data, run: run.id })
  Object.assign(
    state.runs.find((r) => r.id === run.id),
    { reviewed: run.reviewed, issueCount: run.issueCount, sampleCount: run.sampleCount },
  )
  render()
}
async function action(a, key) {
  switch (a) {
    case 'menu':
      document.body.classList.toggle('fold')
      break
    case 'close':
      closeModal()
      break
    case 'go':
      go(key)
      break
    case 'settings':
      settings()
      break
    case 'help':
      help()
      break
    case 'sync':
      await api('sync', {})
      await load()
      render()
      toast('已同步本地历史记录')
      break
    case 'example':
      if (page !== 'design') {
        closeModal()
        history.replaceState(null, '', '#design')
        reset()
        render()
      }
      $('#suiteName').value = '办公助手回归演练'
      $('#prd').value = state.example
      $('#expand').checked = false
      $('#pdfTools').hidden = true
      $('#method').value = 'local'
      $('#trial').value = '2'
      pendingTarget = 'fixture'
      flowDraft = null
      $('#mode').innerHTML = ''
      designMode()
      break
    case 'file':
      $('#file').click()
      break
    case 'pdf-example':
      showPDF(await api('pdf-example'))
      $('#suiteName').value = '小憩时光 · 需求验收'
      break
    case 'generate': {
      const data = await api('design', {
        routes: flowDraft.routes,
        rules: flowDraft.rules,
        agentVersion: flowDraft.agentVersion,
        useBiuWork: flowDraft.useBiuWork,
        name: $('#suiteName').value,
        prd: $('#prd').value,
        method: $('#method').value,
        expand: $('#expand').checked,
        mode: $('#mode').value,
        trial: +$('#trial').value,
      })
      await load(data.suite)
      go('cases')
      toast(data.warning || '已生成 ' + data.n + ' 道用例')
      if (data.job) watch()
      break
    }
    case 'case':
      caseInfo(await api('case?id=' + encodeURIComponent(key)))
      break
    case 'edit':
      editCase(await api('case?id=' + key))
      break
    case 'batch': {
      const drafts = await api('regression', { run: run.id })
      if (!drafts.length) return toast('没有需要新增的回归题')
      modal(
        '补充回归用例 · ' + drafts.length + ' 题',
        `<p>默认列出全部未入库的候选，保留原题的检查点和模拟环境。取消勾选可排除无需入库的题。</p>
      ${drafts.map((c) => `<div class="stack tight subtle"><label class="check"><input type="checkbox" name="draft" checked value="${esc(c.parent)}"><b>${esc(c.parent)} · ${esc(c.title)}</b></label><pre>${esc(c.input)}</pre><p class="small">预期　${esc(c.expected)}</p></div>`).join('')}
      <div class="actions">${btn('close', '取消')}${btn('acceptBatch', '选中题目加入错题级', 'check', 'primary')}</div>`,
      )
      break
    }
    case 'acceptBatch': {
      const keys = Array.from(document.querySelectorAll('input[name=draft]:checked')).map((el) => el.value)
      const data = await api('regression', { run: run.id, keys })
      closeModal()
      await load()
      render()
      toast('已加入 ' + data.count + ' 道回归题')
      break
    }
    case 'suggest': {
      activeIssue = key
      editCase(await api('propose', { run: run.id, key }), true)
      break
    }
    case 'reuse': {
      await api('reuse', { suite: suite.id, key })
      closeModal()
      await load()
      reset()
      render()
      toast('历史题已加入本次回归，原题保持不变')
      break
    }
    case 'save':
    case 'adopt': {
      const fields = Object.fromEntries(new FormData($('#caseForm')))
      if (a === 'save')
        await api('cases', {
          ids: [edit.id],
          version: edit.version,
          fields,
          nodeIds: pickedNodes(),
          note: fields.note,
        })
      else await api('adopt', { run: run.id, key: activeIssue, fields, nodeIds: pickedNodes() })
      closeModal()
      await load()
      render()
      toast(a === 'save' ? '用例版本已更新' : '回归用例已加入用例库')
      break
    }
    case 'saveReview': {
      await update({
        review: {
          key: reviewKey,
          decision: $('#decision').value,
          owner: $('#reviewer').value,
          status: $('#statusChoice').value,
          note: $('#reviewNote').value,
        },
      })
      closeModal()
      toast('已保存复核意见')
      break
    }
    case 'archive':
    case 'bulk':
      await api('cases', {
        ids: [...chosen],
        ...(a === 'archive' ? { active: tab === '已归档' } : { level: $('#bulkLevel').value }),
      })
      await load()
      reset()
      render()
      toast('用例已更新')
      break
    case 'single': {
      const c = state.cases.find((c) => c.id === key)
      if (c.suite !== suite.id) {
        await load(c.suite)
        reset()
        render()
      }
      runDialog([key])
      break
    }
    case 'source': {
      const s = await api('suite?id=' + suite.id)
      modal(s.name, `<div class="row">${tag(s.source)}</div><pre>${esc(s.prd)}</pre>`)
      break
    }
    case 'execute':
      runDialog()
      break
    case 'start': {
      const params = {
        suite: suite.id,
        ids: key ? key.split(',') : undefined,
        mode: $('#mode').value,
        agentVersion: agentById($('#mode').value)?.version,
        variant: $('#variant').value,
        version: $('#version').value,
        change: $('#change').value,
        k: +$('#k').value,
        ratio: +$('#ratio').value,
        concurrency: +$('#concurrency').value,
        trial: +$('#trial').value,
        full: $('#full').value === 'yes',
      }
      if (!params.full && !params.trial) return toast('仅试跑时请选 1 或 2 题')
      if (params.mode === 'yunfan' && !params.version) params.version = 'Biu-Work 4.0'
      state.job = await api('execute', params)
      closeModal()
      status(state.job)
      scrollTo(0, 0)
      watch()
      break
    }
    case 'cancel':
      await api('cancel', {})
      break
    case 'tab':
    case 'caseTab':
      reset()
      tab = key
      render()
      break
    case 'prev':
    case 'next':
      pageNo += a === 'prev' ? -1 : 1
      renderCases()
      break
    case 'view':
      view = view === 'flow' ? 'library' : 'flow'
      chosen.clear()
      render()
      break
    case 'clear':
      chosen.clear()
      renderCases()
      break
    case 'level':
      history.replaceState(null, '', '#cases')
      reset()
      tab = key
      render()
      scrollTo(0, 0)
      break
    case 'evidence':
      evidence(key)
      break
    case 'open':
    case 'choose':
      run = await api('run?id=' + key)
      reset()
      if (a === 'open') go('report')
      else render()
      break
    case 'setRatio':
      await update({ ratio: key ? Number(key) : +$('#sampleRatio').value })
      toast('抽查比例已更新')
      break
    case 'print':
      window.print()
      break
    default:
      return workbenchAction(a, key)
  }
}
document.addEventListener('click', async (e) => {
  if (innerWidth <= 900 && document.body.classList.contains('fold') && !e.target.closest('[data-a="menu"]'))
    document.body.classList.remove('fold')
  const control = e.target.closest('[data-a]')
  if (!control) return
  e.preventDefault()
  const { a, key } = control.dataset
  if (control.tagName === 'BUTTON') control.disabled = true
  try {
    await action(a, key)
  } catch (e) {
    toast(e.message)
  } finally {
    if (control.tagName === 'BUTTON') control.disabled = false
  }
})
document.addEventListener('submit', (e) => e.preventDefault())
document.addEventListener('input', (e) => {
  if (e.target.id === 'search') {
    filters.q = e.target.value
    pageNo = 1
    chosen.clear()
    renderCases()
  }
  if (e.target.id === 'prd') designMode()
  if (e.target.id === 'k') estimates()
})
document.addEventListener('change', async (e) => {
  const t = e.target,
    v = t.value
  try {
    if (t.dataset.pick) {
      t.checked ? chosen.add(t.dataset.pick) : chosen.delete(t.dataset.pick)
      renderCases()
      return
    }
    switch (t.id) {
      case 'suiteChoice':
        await load(v)
        reset()
        if (page === 'design') go('home')
        else render()
        break
      case 'runChoice':
        await action('choose', v)
        break
      case 'baseline':
        await update({ baseline: v || null })
        break
      case 'mode':
      case 'method':
      case 'trial':
      case 'full':
        if ($('#execForm')) estimates()
        else designMode()
        break
      case 'file': {
        const file = t.files[0]
        if (!file) return
        if (file.size > 16 * 1024 * 1024) throw Error('文件须小于 16 MB')
        $('#suiteName').value = file.name.replace(/\.[^.]+$/, '')
        if (/\.pdf$/i.test(file.name)) showPDF(await api('pdf', file))
        else {
          $('#prd').value = await file.text()
          $('#pdfTools').hidden = true
          $('#trial').value = '0'
          designMode()
        }
        t.value = ''
        break
      }
      case 'pdfPart':
        $('#prd').value = pdf[v]
        designMode()
        break
      case 'allRows':
        chosen = t.checked ? new Set(filtered().map((c) => c.id)) : new Set()
        renderCases()
        break
      case 'taskFilter':
      case 'resultFilter':
        filters[t.id === 'taskFilter' ? 'task' : 'result'] = v
        pageNo = 1
        chosen.clear()
        renderCases()
        break
    }
  } catch (e) {
    toast(e.message)
  }
})
let resize
addEventListener('resize', () => {
  clearTimeout(resize)
  if (page === 'home')
    resize = setTimeout(() => {
      if (page === 'home') render()
    }, 160)
})
load(...JSON.parse(sessionStorage.getItem('selection') || '[]'))
  .then(render)
  .catch((e) => ($('#content').textContent = e.message))
