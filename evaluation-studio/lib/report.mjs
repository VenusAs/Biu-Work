import { levels, modes, stats } from './core.mjs'

const pct = (n) => (n == null ? '—' : (n * 100).toFixed(1) + '%')
const pp = (n) => (n == null ? '—' : (n > 0 ? '+' : '') + (n * 100).toFixed(1) + ' 个百分点')
const clean = (v) =>
  String(v ?? '')
    .replaceAll('|', '｜')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/\n/g, ' ')
    .replaceAll('](', '] (')
const ids = (arr) => arr.join('、') || '无'
const cell = (a, b) => (b ? a + '/' + b : '—')

function nodeReport(r) {
  const n = r.nodeStats
  const title = '流程节点与判分复核'
  const text = `原始用例关联 ${n.planned}/${n.total} 个节点或分支。按执行次数统计，1 通过 ${n.passed} 项，0 未过 ${n.failed} 项，未判定 ${n.unknown} 项。模型判分收到 ${n.up} 个赞、${n.down} 个踩。复判和反馈单独列示，原始成绩保留。`
  const heads = ['题号', '执行', '判分轮次', '模型分', '节点及分数', '人工反馈']
  const rows = []
  for (const { c, attempts } of r.rows)
    for (const a of attempts) {
      const grades = [
        { id: 'original', score: a.judge?.score, nodes: a.nodes },
        ...(r.regrades?.[c.id + '@' + a.index] || []),
      ]
      for (const [i, g] of grades.entries()) {
        const feedback = Object.values(r.votes || {}).filter(
          (v) => v.key === c.id && v.index === a.index && v.round === g.id,
        )
        rows.push([
          c.id,
          a.index + 1,
          i ? '复判 ' + i + ' · ' + g.model : '原始',
          g.score ?? '—',
          (g.nodes || [])
            .map((n) => (/^([A-H])\d+$/.test(n.id) ? n.id + ' ' : '') + n.name + ' ' + (n.score ?? '未判定'))
            .join(' / ') || '未关联',
          feedback
            .map(
              (v) =>
                v.owner +
                ' ' +
                (v.vote === 1 ? '赞' : '踩') +
                (v.correction == null ? '' : ' · 建议 ' + v.correction) +
                ' ' +
                v.note,
            )
            .join(' / ') || '—',
        ])
      }
    }
  return { title, text, heads, rows }
}
export function markdown(r, name) {
  const s = r.stats,
    b = r.comparison
  const n = nodeReport(r)
  const lines = [
    '# ' + clean(name) + ' · ' + clean(r.label) + '评测报告',
    '',
    `${new Date(r.at).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}（上海） · ${clean(r.agentName || modes[r.mode])} · ${clean(r.version)} · ${r.type === 'trial' ? '试跑' : '批量'}`,
    '',
    'Promptfoo 记录 ' + r.evalId + ' · 工作台记录 ' + r.id,
    '',
    '## 01　结果摘要',
    '',
    `${s.n} 题，执行 ${s.attempts} 次。pass@${r.k} 为 **${pct(s.rate)}**（${s.pass}/${s.n}），其中 ${s.stable} 题每次均通过，${s.flaky} 题结果波动，${s.fail} 题全部未过。`,
    '',
    `必过级未全过 ${s.requiredFail}/${s.required} 题，触发红线断言 ${s.hard} 题，执行或判分异常 ${s.errors} 次。${s.requiredFail || s.hard || s.errors ? '建议先复核以上风险。' : '本次未发现上述阻断项。'}`,
    '',
    b
      ? `对照「${clean(b.label)}」，可比 ${b.n} 题，pass@${r.k} 变化 **${pp(b.delta)}**。`
      : '没有选定可比基线，本轮不计算提升。',
    '',
    '| 指标 | 本轮全部 | 基线可比题 | 本轮可比题 | 变化 |',
    '|---|---:|---:|---:|---:|',
    ...[
      ['首次通过率', 'first', 'deltaFirst'],
      ['pass@' + r.k, 'rate', 'delta'],
      ['每次均通过', 'consistency', 'deltaStable'],
      ['按执行次数通过率', 'perAttempt', 'deltaPer'],
    ].map(
      ([n, key, d]) =>
        `| ${n} | ${pct(s[key])} | ${pct(b?.prior[key])} | ${pct(b?.current[key])} | ${pp(b?.[d])} |`,
    ),
    '',
    '## 02　任务变化',
    '',
    '| 任务 | 本轮通过 | 全部通过率 | 基线可比题 | 本轮可比题 | 变化 | 波动 |',
    '|---|---:|---:|---:|---:|---:|---:|',
    ...(b ? b.tasks : r.tasks).map((t, i) => {
      const m = r.tasks.find((a) => a.name === t.name)
      return `| ${i + 1}. ${clean(t.name)} | ${m ? cell(m.pass, m.n) : '—'} | ${pct(m?.rate)} | ${pct(t.prior?.rate)} | ${pct(t.current?.rate)} | ${pp(t.delta)} | ${m?.flaky ?? '—'} |`
    }),
    '',
    '## 03　具体改动与影响范围',
    '',
    clean(r.change),
    ...(b?.configChanges || []).map((v) => '- 检测到变更　' + clean(v)),
    '',
    ...r.tasks.filter((t) => t.change).map((t) => '- **' + t.name + '**　' + t.change),
    '',
    '必过级未稳定通过的题号　' + ids(r.rows.filter((t) => t.c.level === '必过级' && !t.stable).map((t) => t.c.id)),
    '',
  ]
  if (b)
    lines.push(
      '本轮与基线的用例差异',
      '',
      '- 转好　' + ids(b.improved),
      '- 回退　' + ids(b.regressed),
      '- 失去稳定性　' + ids(b.stableLost),
      '- 新增　' + ids(b.added),
      '- 未参测　' + ids(b.removed),
      '- 题面、脚本或判分变更　' + ids(b.changed),
      '',
      r.mode === 'history'
        ? '旧记录按相同题号对照。环境、轮次或判分标准可能一起变化，差值不能单独归因于模型。'
        : '用例变更已从可比题中剔除。',
      '',
    )
  lines.push(
    '## 04　分级与问题',
    '',
    '| 用例级别 | 至少一次通过 | 每次均通过 | 波动 | 全部未过 |',
    '|---|---:|---:|---:|---:|',
    ...levels.map((l) => {
      const m = stats(r.rows.filter((a) => a.c.level === l))
      return `| ${l} | ${cell(m.pass, m.n)} | ${cell(m.stable, m.n)} | ${m.flaky} | ${m.fail} |`
    }),
    '',
    `对全量结果提炼了 ${r.issues.length} 个问题，包含波动题和人工补记。`,
    '',
  )
  const clusters = Map.groupBy(r.issues, (p) => p.group)
  for (const [group, items] of clusters) {
    lines.push('### ' + group + ' · ' + items.length + ' 题', '')
    for (const i of items) lines.push(`- **${i.id}　${clean(i.title)}**（${i.status}）　${clean(i.reason)}`)
    lines.push('')
  }
  lines.push(
    '## 05　人工抽查',
    '',
    `抽查比例 ${r.ratio}%，完成 ${r.reviewed}/${r.sampleCount} 题。人工结论独立保存，原始分数保持不变。`,
    '',
    '| 用例 | 抽中 | 结论 | 复核人 | 记录 |',
    '|---|---|---|---|---|',
    ...[...new Set([...r.sample, ...Object.keys(r.reviews)])].map((key) => {
      const review = r.reviews[key]
      return `| ${key} | ${r.sample.includes(key) ? '是' : '否'} | ${review?.decision || '待复核'} | ${clean(review?.owner)} | ${clean(review?.note)} |`
    }),
    '',
    '## 06　逐题明细',
    '',
    '| 编号 | 版本 | 任务 | 标题 | 通过次数 | 执行结果 |',
    '|---|---:|---|---|---:|---|',
    ...r.rows.map(
      ({ c, count, attempts }) =>
        `| ${c.id} | ${c.version || 1} | ${clean(c.task)} | ${clean(c.title)} | ${count}/${r.k} | ${attempts.map((t) => (t.error ? '异常' : t.ok ? '通过' : '失败')).join(' / ')} |`,
    ),
    '',
    '## 07　' + n.title,
    '',
    n.text,
    '',
    '| ' + n.heads.join(' | ') + ' |',
    '|---|---|---|---|---|---|',
    ...n.rows.map((row) => '| ' + row.map(clean).join(' | ') + ' |'),
    '',
    '## 08　统计口径',
    '',
    `每题执行 ${r.k} 次。pass@${r.k} 以至少一次成功计，稳定通过要求全部成功。首次通过只看第一次。执行异常按未通过计并单列。试跑与批量独立统计。抽查按运行编号与题号的散列排序，向上取整。`,
    '',
    r.mode === 'fixture' ? '此报告使用本地演练程序，仅用于验证平台流程。' : '',
  )
  return lines.join('\n')
}

const e = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const d = (n) => `<strong class="${n < 0 ? 'loss' : n > 0 ? 'gain' : ''}">${pp(n)}</strong>`
function panel(title, body) {
  return `<section><h2>${e(title)}</h2>${body}</section>`
}
function grid(headers, rows) {
  return `<div class="scroll"><table><thead><tr>${headers.map((t) => '<th>' + t + '</th>').join('')}</tr></thead><tbody>${rows.map((cells) => '<tr>' + cells.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`
}
function kpi(name, value, detail) {
  return `<article><div>${name}</div><b>${value}</b><div>${detail}</div></article>`
}

export function html(r, name) {
  const n = nodeReport(r)
  const s = r.stats,
    b = r.comparison
  const changes = r.tasks.filter((t) => t.change)
  const failedRequired = r.rows.filter((x) => !x.stable && x.c.level === '必过级').map((x) => x.c.id)
  const time = new Date(r.at).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
  const tasks = (b ? b.tasks : r.tasks).map((t, i) => {
    const a = r.tasks.find((c) => c.name === t.name)
    return [
      i + 1,
      e(t.name),
      a ? cell(a.pass, a.n) : '—',
      a ? `<span class="bar"><i style="width:${a.rate * 100}%"></i></span> ${pct(a.rate)}` : '—',
      pct(t.prior?.rate),
      pct(t.current?.rate),
      d(t.delta),
      a?.flaky ?? '—',
      a?.requiredFail ?? '—',
    ]
  })
  const riskGroups = [...Map.groupBy(r.issues, (i) => i.group)]
  return `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(name)} · ${e(r.label)}评测报告</title>
<style>
*{box-sizing:border-box}body{background:#f5f7fc;color:#1a2840;margin:0;font:14px/1.7 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1160px;margin:auto;padding:38px 28px}header{padding-bottom:20px}h1{margin:8px 0;font-size:29px;line-height:1.45}h2{font-size:19px;margin:0 0 14px}h3{font-size:15px;margin:20px 0 8px}p{margin:6px 0;color:#44516b;white-space:pre-line;overflow-wrap:anywhere}
small,footer,article div{color:#64718a;font-size:13px}header strong{color:#475add;letter-spacing:2px}.gain{color:#078364}.loss{color:#c54244}section,article{background:white;border:1px solid #e5eaf3;border-radius:14px;padding:22px;margin-bottom:17px;min-width:0}.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}article b{font-size:29px;display:block;margin:6px 0}.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;white-space:nowrap}td,th{text-align:left;padding:11px 10px;font-size:13px;border-bottom:1px solid #edf0f6}th{font-weight:530;color:#67738a;background:#f6f8fc}tr:hover{background:#f8faff}.bar{display:inline-block;border-radius:4px;width:74px;height:7px;background:#eaf0fd;vertical-align:middle;margin-right:6px}.bar i{background:#5267ec;display:block;border-radius:4px;height:100%}details{padding:12px 0;border-bottom:1px solid #eef1f6}summary{cursor:pointer;font-weight:550}details p{font-size:13px}a{color:#485fdf;text-decoration:none}nav{display:flex;flex-wrap:wrap;gap:18px;margin-top:16px}.note{background:#f1f4ff;color:#334999;border-radius:9px;padding:12px 15px;margin-top:14px}.warn{background:#fff6e6;color:#915618}.id{color:#4d5fbb;margin-right:7px}li{margin:5px 0}footer{overflow-wrap:anywhere} @media(max-width:780px){main{padding:20px 12px}.metrics{grid-template-columns:1fr 1fr;gap:9px;margin-bottom:12px}article{margin:0;padding:14px}section{padding:16px}h1{font-size:22px}article b{font-size:23px}}@media print{body{background:white}main{padding:0}nav{display:none}tr,article,h2,h3,details{break-inside:avoid}h2,h3{break-after:avoid}.scroll{overflow:visible}td,th{white-space:normal;font-size:11px;padding:6px}section{padding:13px}.bar{display:none}*{print-color-adjust:exact}}
</style></head><body><main>
<header><strong>Biu-Work评测　/　${e(name)}</strong><h1>${e(r.label)}评测报告</h1>
<small>${time}（上海）　·　${e(r.agentName || modes[r.mode])}　·　${e(r.version)}　·　${r.type === 'trial' ? '试跑' : '批量'}</small>
<nav><a href="#overview">总体结果</a><a href="#tasks">任务变化</a><a href="#changes">具体改动</a><a href="#issues">问题与证据</a><a href="#review">人工抽查</a><a href="#cases">逐题明细</a></nav></header>
<div class="metrics" id="overview">
${kpi('Pass@' + r.k, pct(s.rate), b?.n ? '较基线 ' + d(b.delta) : s.pass + ' / ' + s.n + ' 题通过')}
${kpi('必过级稳定通过', cell(s.required - s.requiredFail, s.required), s.requiredFail + ' 题需关注')}
${kpi(r.k > 1 ? '每次均过' : '转好题数', r.k > 1 ? pct(s.consistency) : b ? b.improved.length : '—', r.k > 1 ? s.stable + ' 题稳定通过' : b ? '共同题中由失败转为通过' : '未设置基线')}
${kpi(r.k > 1 ? '存在波动' : '回退题数', r.k > 1 ? s.flaky : b ? b.regressed.length : '—', r.k > 1 ? '只通过部分尝试' : b ? '共同题中由通过转为失败' : '未设置基线')}
</div>
${panel(
  '01　总体结果',
  `<p>评测 ${s.n} 题，共执行 ${s.attempts} 次。至少一次通过 ${s.pass} 题，全部尝试失败 ${s.fail} 题。首次通过率 ${pct(s.first)}，按执行次数计算通过率 ${pct(s.perAttempt)}（${s.allOK}/${s.attempts}）。执行或判分异常 ${s.errors} 次，触发红线断言 ${s.hard} 题。</p>
<p class="note">${b?.n ? `与「${e(b.label)}」对比，${b.n} 道可比题的 Pass@${r.k} 从 ${pct(b.prior.rate)} 变为 ${pct(b.current.rate)}，变化 ${d(b.delta)}。${b.improved.length} 题转好，${b.regressed.length} 题回退。` : '无可比基线，本次只展示本轮结果。'}
${r.mode === 'history' ? '历史对比按相同题号统计。多轮剧本、模拟环境或判分规则同时变化，不能将差值全部归因于模型。' : r.mode === 'fixture' ? '本地样例只验证工作流，结果不代表生产模型表现。' : '改过输入或验收标准的用例不计入可比题。'}</p>
${failedRequired.length ? `<p class="note warn">优先复查未稳定通过的必过级用例　${e(ids(failedRequired))}</p>` : ''}
<h3>分级表现</h3>${grid(
    ['用例级别', '参测', '至少一次通过', '每次均通过', '波动', '未通过'],
    levels.map((l) => {
      const a = stats(r.rows.filter((x) => x.c.level === l))
      return [l, a.n, a.pass, a.stable, a.flaky, a.fail]
    }),
  )}`,
)}
<div id="tasks"></div>${panel('02　逐任务变化', grid(['序号', '任务', '通过题数', '本轮通过率', '基线可比题', '本轮可比题', '变化', '波动', '必过未稳'], tasks))}
<div id="changes"></div>${panel(
    '03　具体改动',
    `<p>${e(r.change)}</p>
    ${b?.configChanges.map((v) => '<p>检测到变更　' + e(v) + '</p>').join('') || ''}
${changes.length ? '<ul>' + changes.map((t) => `<li><b>${e(t.name)}　</b>${e(t.change)}</li>`).join('') + '</ul>' : ''}
${
  b
    ? `<p><b>转好　</b>${e(ids(b.improved))}</p><p><b>回退　</b>${e(ids(b.regressed))}</p>
<p>新增 ${b.added.length} 题，未再参测 ${b.removed.length} 题，${b.changed.length} 道题的题面、脚本或断言有变化。</p>`
    : ''
}`,
  )}
<div id="issues"></div>${panel(
    '04　问题与证据',
    `<p>全量扫描得到 ${r.issues.length} 道需关注的用例。展开可查阅判分理由。${r.id === 'eval-100-v4' ? '问题分类沿用发布复盘，疑似脚本问题保留原分。' : ''}</p>
${riskGroups.map(([k, items]) => `<h3>${e(k)} · ${items.length} 题</h3>${items.map((i) => `<details><summary><span class="id">${e(i.id)}</span> ${e(i.title)}　<small>${e(i.task)} · ${i.status}</small></summary><p>${e(i.reason)}</p></details>`).join('')}`).join('')}`,
  )}
<div id="review"></div>${panel(
    '05　人工抽查',
    `<p>抽查比例 ${r.ratio}%，已完成 ${r.reviewed}/${r.sampleCount} 题。按运行编号与用例编号散列抽样，向上取整。人工意见单列。</p><p>抽中题号　${e(ids(r.sample))}</p>${Object.entries(
      r.reviews,
    )
      .map(([k, v]) => `<p>${e(k)} · ${e(v.owner)} · ${e(v.decision)}　${e(v.note)}</p>`)
      .join('')}`,
  )}
<div id="cases"></div>${panel(
    '06　逐题明细',
    grid(
      ['编号', '任务', '用例', '级别', '通过次数', '各次结果'],
      r.rows.map(({ c, attempts, count }) => [
        e(c.id),
        e(c.task),
        e(c.title),
        e(c.level),
        cell(count, r.k),
        attempts
          .map((a) =>
            a.ok ? '<span class="gain">通过</span>' : a.error ? '异常' : '<span class="loss">未过</span>',
          )
          .join(' / '),
      ]),
    ),
  )}
${panel(
  '07　' + n.title,
  '<p>' +
    e(n.text) +
    '</p><details><summary>逐次节点与人工建议</summary>' +
    grid(
      n.heads,
      n.rows.map((row) =>
        row.map((v, i) =>
          i >= 4
            ? '<div style="min-width:150px;white-space:normal;overflow-wrap:anywhere">' + e(v) + '</div>'
            : e(v),
        ),
      ),
    ) +
    '</details>',
)}
<footer>Pass@${r.k} 以每题 ${r.k} 次尝试中至少一次通过计。稳定通过要求每次均通过，执行异常按未过计。试跑与批量分别统计。<br>Promptfoo　${e(r.evalId)}　·　工作台记录　${e(r.id)}</footer></main></body></html>`
}
