'use strict'
let pendingTarget = '',
  flowDraft,
  agentEdit,
  flowIndex = 0,
  scope = 'active',
  lastCoverage,
  logFilter = '',
  logQuery = '',
  roundState
const agentById = (id) => state.agents.find((a) => a.id === id)
const guide = [
  ['plug-zap', '接入 Agent', '填入测试地址，发送一条测试消息。'],
  ['workflow', '核对流程', '标明正常和异常路径，确认后再出题。'],
  ['scan-search', '核验结果', '检查覆盖缺口，试跑后逐步复核判分。'],
]
const routeSample = '查单 | 识别意图 → 核验身份 → 查询单据 → 回复结果\n拒绝代查 | 识别意图 → 拒绝代查'
const ruleSample = '核验身份 | 工具 | whoami\n拒绝代查 | 关键词 | 仅可查询本人'
function agents() {
  const custom = state.agents
  const card = (
    a,
  ) => `<div class="card pad stack agent-card"><div class="between"><span class="agent-icon">${ico(a.demo ? 'flask-conical' : 'bot')}</span>${tag(a.builtin ? '内置' : a.enabled ? '已启用' : '已停用', a.builtin ? '' : a.enabled ? 'green' : 'gray')}</div>
 <div><h2>${esc(a.name)}</h2><div class="small muted">${esc(a.desc || (a.protocol === 'chat' ? '聊天接口 · ' + a.model : 'HTTP JSON') + ' · v' + a.version)}</div></div>
 <div class="agent-meta">${a.flow ? esc(a.flow.paths.length + ' 条流程 · ' + a.flow.nodes.length + ' 个' + (a.flow.kind === 'branches' ? '分支' : '节点')) : esc(a.demo ? '4 项任务 · 8 题' : '可从需求提取流程')}</div>
 <div class="row">${a.enabled ? btn('use-agent', a.demo ? '开始演练' : '设计评测', 'arrow-up-right', 'primary', a.id) : ''}${a.flow ? link('see-agent-flow', '查看流程', a.id) : ''}${a.builtin ? '' : link('edit-agent', '编辑', a.id) + link('toggle-agent', a.enabled ? '停用' : '启用', a.id)}</div></div>`
  return (
    head(
      'Agent 接入',
      '在这台工作台管理多个被测对象。首次使用可先完成一次离线演练。',
      btn('edit-agent', '接入 Agent', 'plus', 'primary'),
    ) +
    `<div class="card pad grid3 guide">${guide.map(([icon, title, text], i) => `<div class="flex"><span class="guide-num">${i + 1}</span><div><h3>${title}</h3>${small(text)}</div></div>`).join('')}</div>${!state.cap.ai ? `<div class="note">当前未配置判分模型。可以先用演练程序，或给自定义 Agent 的每个节点设定工具、关键词、轨迹规则。${link('settings', '查看模型配置')}</div>` : ''}
 <div class="between"><h2>我的 Agent · ${custom.length}</h2>${link('protocol', '查看接口示例', '', 'code-xml')}</div>
 <div class="agent-grid">${custom.map(card).join('')}<button class="add-agent" data-a="edit-agent">${ico('plus-circle')}接入新的 Agent</button></div>
 <h2>内置选项</h2><div class="agent-grid">${[...(state.cap.yunfan ? [{ id: 'yunfan', name: 'Biu-Work 4.0', desc: '模拟 OA · 隔离运行', flow: state.suites.find((s) => s.id === 'yunfan')?.flow }] : []), ...(state.cap.api ? [{ id: 'api', name: state.cap.target, desc: '环境变量配置的聊天接口' }] : []), { id: 'fixture', demo: true, name: '办公助手演练', desc: '离线运行 · 无需密钥' }].map((a) => card({ ...a, builtin: true, enabled: true })).join('')}</div>`
  )
}
const protocolGuide =
  () => `<div class="stack"><h3>兼容 OpenAI 聊天接口</h3><p>填写服务商给出的模型名和根地址，例如 https://example.com/v1。工作台会自动补齐 /chat/completions，按轮发送 messages，读取 choices[0].message.content。</p><h3>HTTP JSON 接口</h3><p>填写完整 POST 地址。每次独立执行使用新的 sessionId，多轮对话保留历史消息。以下为示例，请让开发同事核对字段。</p>
 <b>请求体</b><pre class="subtle">{"caseId":"C01","sessionId":"...","input":"查一下进度","messages":[{"role":"user","content":"查一下进度"}]}</pre>
 <b>响应体</b><pre class="subtle">{"output":"审批中","trace":[
  {"tool":"whoami","status":"completed","result":"已核实"},
  {"node":"查询单据","score":1,"evidence":"状态为审批中"}
]}</pre>
 <p>trace 可选，两种接口都可在响应顶层返回。工具需提供名称和状态，可选 input 与 result。轨迹判分使用同名 node、数字 0 或 1 和 evidence。仅有文本时可用关键词或语义判分。</p></div>`
function routeInputs(routes = '', rules = '') {
  return `<details class="route-helper" ${routes ? '' : 'open'}><summary>逐步添加一条路径</summary>
 <div class="grid2"><label>路径名<input id="pathName" placeholder="例如　查单"></label><label>步骤名称<input id="stepName" placeholder="例如　核验身份"></label></div>
 <div id="stepTags" class="mini-steps"></div><div class="row">${btn('step-add', '添加步骤', 'plus')}${link('step-undo', '上一步撤销')}${btn('append-path', '写入下方流程', 'corner-right-down')}</div></details>
 <label>工作路径 · 每行一条<textarea id="routes" rows="4" placeholder="${esc(routeSample)}">${esc(routes)}</textarea></label>
 <div class="small muted">用 → 或 -&gt; 连接步骤。多条路径中同名节点共用一条判据，路径名可与 PRD 的任务标题保持一致。${link('insert-route', '填入查单示例')}</div>
 <details ${rules ? 'open' : ''}><summary>节点判定标准 · 默认由模型看证据</summary><label><textarea id="rules" rows="4" placeholder="${esc(ruleSample)}">${esc(rules)}</textarea></label>
 <div class="small muted">每行输入「节点名 | 判定方式 | 条件」。工具要求记录成功调用，关键词检查回复，轨迹读取同名节点的 0/1，语义由判分模型核验。工具和关键词按原文精确匹配。</div>
 <pre>核验身份 | 工具 | whoami
回复结果 | 关键词 | 审批中
查询单据 | 轨迹
识别意图 | 语义 | 能区分查单和撤回</pre></details>`
}
function agentDialog(key) {
  agentEdit = agentById(key) || {}
  const a = agentEdit
  modal(
    key ? '编辑 Agent' : '接入 Agent',
    `<div class="wizard"><b id="s1">01　连接服务</b>${ico('chevron-right')}<b id="s2">02　定义路径</b>${ico('chevron-right')}<b id="s3">03　核对流程</b></div>
 <div id="wizard1" class="stack">
 <label>起个容易识别的名字<input id="agentName" value="${esc(a.name)}" placeholder="例如　行政助手 · 测试环境"></label>
 <label>对方提供哪种接口？${select(
   'protocol',
   [
     ['chat', '兼容 OpenAI 聊天接口'],
     ['http', '普通 HTTP · JSON'],
   ],
   a.protocol,
 )}</label>
 <label>测试服务地址<input id="url" value="${esc(a.url)}" type="url"></label>
 <label id="modelLine">模型名<input id="model" value="${esc(a.model)}" placeholder="按服务提供方给出的模型名填写"></label>
 <label>API 密钥 · 可选<input id="agentKey" type="password" autocomplete="new-password" placeholder="${a.hasKey ? '已加密保存，留空沿用原密钥' : '仅填密钥，自动添加 Bearer'}"></label>
 ${a.hasKey ? '<label class="check"><input type="checkbox" id="clearKey">移除原密钥</label>' : ''}
 <details><summary>如何确认接口类型和字段</summary>${protocolGuide()}</details>
 <div class="note">请使用测试环境。测试连接会发送一条要求回复 OK 的消息，可能计费。密钥加密保存在本机，同一实例的使用者可以调用已启用的 Agent。</div>
 <div id="testResult" hidden></div>
 <div class="actions">${btn('agent-test', '测试连接', 'plug-zap')}${btn('wizard-next', '下一步', 'arrow-right', 'primary')}</div></div>
 <div id="wizard2" class="stack"><p>把 Agent 应完成的工作按先后顺序写下来。遇到权限不足、查无数据等情况时，另起一条路径。</p>${routeInputs(a.routes, a.rules)}
 <div class="actions">${btn('wizard-back', '上一步', '', '', '1')}${btn('wizard-preview', '预览流程图', 'workflow', 'primary')}</div></div>
 <div id="wizard3" class="stack"><div id="wizardGraph"></div><div class="actions">${btn('wizard-back', '修改路径', '', '', '2')}${btn('save-agent', '保存 Agent', 'check', 'primary')}</div></div>`,
  )
  agentProtocol()
  wizard(1)
}
function agentProtocol() {
  const chat = $('#protocol').value === 'chat'
  $('#modelLine').hidden = !chat
  $('#url').placeholder = chat ? 'https://example.com/v1' : 'https://example.com/agent/test'
}
function wizard(step) {
  for (let i = 1; i <= 3; i++) {
    $('#wizard' + i).hidden = i !== step
    $('#s' + i).classList.toggle('hot', i === step)
  }
  $('#modalError').hidden = true
  $('dialog').scrollTop = 0
}
function agentForm() {
  return {
    id: agentEdit.id,
    version: agentEdit.version,
    name: $('#agentName').value.trim(),
    protocol: $('#protocol').value,
    url: $('#url').value.trim(),
    model: $('#model').value.trim(),
    key: $('#agentKey').value,
    clearKey: !!$('#clearKey')?.checked,
    ...routeData(),
  }
}
const routeData = () => ({ routes: $('#routes').value, rules: $('#rules').value })
function stepsDiagram(flow) {
  const multi = flow.kind === 'branches'
  return `<div class="stack tight">${flow.paths.map((p) => `<div class="mini-flow"><h3>${esc((multi ? p.id + '　' : '') + p.name)}</h3><div class="mini-steps">${p.steps.map((s, i) => `${i ? ico(p.steps[i - 1].via === '独立分流' || (p.id === 'G' && multi && i === 3) ? 'git-branch' : 'arrow-right') : ''}<span>${esc(s.name)}${multi ? small(' · ' + s.exits.length + ' 分支') : ''}</span>`).join('')}</div></div>`).join('')}</div>`
}
function rulesView(flow) {
  return `<details><summary>查看 ${flow.nodes.length} 条流程判据</summary>${flow.nodes.map((n) => `<p class="wrap">${tag(n.type)} <b>${esc(n.stage ? n.id + ' · ' + n.name : n.name)}</b>　${esc(n.rule)}</p>`).join('')}</details>`
}
function designView() {
  return (
    head(
      '需求设计',
      '选择 Agent、导入 PRD，核对工作流程后生成用例。',
      btn('example', '载入四任务样例', 'flask-conical') +
        (state.pdf ? btn('pdf-example', '载入小憩 PRD', 'file-text') : ''),
    ) +
    `<div class="design"><div class="stack">
 <div class="card pad stack"><div class="between"><h2>01　选择 Agent 和需求</h2>${link('go', '接入 Agent', 'agents', 'plus')}</div>
 <div class="grid2"><label id="targetLine">被测对象<select id="mode"></select></label><label>用例集名称<input id="suiteName" maxlength="90" placeholder="例如　差旅助手 4.1"></label></div>
 <div class="between"><h3>需求原文</h3><input hidden type="file" id="file" accept=".pdf,.txt,.md,.markdown">${link('file', '选择 PDF / Markdown / TXT', '', 'upload')}</div>
 <div id="pdfTools" hidden></div>
 <textarea id="prd" placeholder="粘贴产品需求，或使用右上方的四任务样例。&#10;## 查单&#10;- 请查询我的审批进度 => 核验身份后显示本人单据状态。"></textarea>
 <div class="between small muted"><span id="chars">0 字</span>支持表格、流程箭头和分级标题</div></div>
 <div class="card pad stack"><div class="between"><h2>02　核对 Agent 工作流程</h2>${link('edit-flow', '调整流程', '', 'pencil')}</div>
 <div id="designGraph"></div><div class="row">${btn('extract-flow', '提取 PRD 任务', 'list-tree')}${state.cap.ai ? btn('ai-flow', '用模型拆解路径', 'sparkles') : ''}</div>
 ${small('本地提取按需求标题分组。模型拆解会将需求与现有流程发送给判分服务。流程图描述预期路径，请根据 Agent 实际设计核对。')}
 </div></div>
 <div class="stack design-settings"><div class="card pad stack"><h2>03　准备用例</h2>
 <label>设计方式${select('method', [['local', '本地解析 · 逐条提取'], ...(state.cap.ai ? [['ai', '模型设计 · 关联历史错题']] : [])], 'local')}</label>
 <label id="expandLine" class="check"><input type="checkbox" id="expand" checked>补充异常、红线或换说法场景</label>
 <label>生成后自动试跑${select(
   'trial',
   [
     ['0', '仅保存用例'],
     ['1', '试跑 1 题'],
     ['2', '试跑 2 题'],
   ],
   '0',
 )}</label>
 <div class="note" id="designNote"></div>${btn('preview-design', '确认流程并预览设置', 'workflow', 'primary')}</div>
 <div class="card pad stack"><h3>如何判断是否测全</h3><p>本地解析按任务名、节点原文关联。模型设计可按语义挑选节点。生成后打开「流程覆盖」，核查关联、补齐空白分支。</p></div></div></div>`
  )
}
function previewSource() {
  const id = $('#mode').value
  const a = agentById(id)
  if (flowDraft?.target !== id) {
    const y = id === 'yunfan' && state.suites.find((s) => s.id === 'yunfan')
    flowDraft =
      id === 'fixture'
        ? { target: id, ...state.demoFlow }
        : {
            target: id,
            flow: a?.flow || y?.flow,
            routes: a?.routes,
            rules: a?.rules,
            agentVersion: a?.version,
            useBiuWork: !!y,
          }
    renderPreview()
  }
}
function renderPreview() {
  const { flow } = flowDraft
  $('#designGraph').innerHTML = flow
    ? `<div class="row">${tag(flow.paths.length + ' 条流程')}${tag(flow.nodes.length + (flow.kind === 'branches' ? ' 个分支' : ' 个节点'), 'green')}${small('可在生成前修改本次设计')}</div>${stepsDiagram(flow)}${rulesView(flow)}`
    : '<div class="subtle">可按 PRD 标题提取任务，或点击「调整流程」填入 Agent 的实际路径。预览前会自动提取一次。</div>'
  icons()
}
function setFlow(data) {
  flowDraft = { target: $('#mode').value, agentVersion: agentById($('#mode').value)?.version, ...data }
  renderPreview()
}
async function extractFlow(ai = false) {
  const target = $('#mode').value
  const prd = $('#prd').value
  const result = await api('flow', {
    ai,
    extract: true,
    prd,
    name: $('#suiteName').value,
    routes: flowDraft?.routes,
    rules: flowDraft?.rules,
  })
  if (!$('#mode') || target !== $('#mode').value || prd !== $('#prd').value)
    throw Error('需求或 Agent 已变化，请重新提取')
  setFlow(result)
}
async function previewDesign() {
  if (!$('#prd').value.trim() || !$('#suiteName').value.trim()) throw Error('请填写用例集名称和需求原文')
  if (!flowDraft?.flow) await extractFlow()
  const flow = flowDraft.flow
  modal(
    '生成前确认 · ' + $('#suiteName').value,
    `<div class="row">${tag($('#mode').selectedOptions[0]?.text || '仅设计')}${tag(flow.paths.length + ' 条流程')}${tag($('#trial').selectedOptions[0].text, 'green')}</div>
 ${stepsDiagram(flow)}${rulesView(flow)}<div class="note">${esc($('#designNote').textContent)} 生成后可在流程覆盖中逐项核对关联。</div>
 <div class="actions">${btn('close', '返回调整')}${btn('generate', '生成用例', 'sparkles', 'primary')}</div>`,
  )
}

function coverageData(flow, list) {
  const links = new Map(flow.nodes.map((n) => [n.id, []]))
  for (const c of list) for (const k of c.nodeIds || []) links.get(k)?.push(c)
  const unused = flow.nodes.filter((n) => !links.get(n.id).length)
  const free = list.filter((c) => !c.nodeIds?.length)
  const paths = flow.paths.map((p) => {
    const ids = p.steps.flatMap((s) => s.exits)
    const n = ids.filter((id) => links.get(id)?.length).length
    const whole = list.filter((c) => ids.every((id) => c.nodeIds?.includes(id)))
    return { ...p, ids, n, whole, complete: flow.kind === 'branches' ? n === ids.length : !!whole.length }
  })
  return { flow, list, paths, links, unused, free, done: paths.filter((p) => p.complete).length }
}
function coverageHint() {
  if (!suite.flow) return ''
  const m = coverageData(suite.flow, active())
  return `<div class="card cover-hint"><div class="row">${ico('workflow')}<b>流程覆盖</b> ${m.done} / ${m.paths.length} 条　${m.flow.nodes.length - m.unused.length} / ${m.flow.nodes.length} 个${m.flow.kind === 'branches' ? '分支' : '节点'}　${m.free.length ? tag(m.free.length + ' 题未关联', 'amber') : tag('在用题均已关联', 'green')}</div>${link('coverage-scope', '查看流程与缺口', 'active', 'arrow-right')}</div>`
}
function coverage() {
  if (!suite.flow) return empty('该用例集暂时没有流程信息')
  if (lastCoverage !== suite.id) {
    flowIndex = 0
    lastCoverage = suite.id
  }
  if (!run) scope = 'active'
  const results = scope === 'run'
  const flow = results ? run.flow : suite.flow
  const m = coverageData(flow, results ? run.rows.map((r) => r.c) : active())
  const branches = flow.kind === 'branches',
    unit = branches ? '分支' : '节点'
  const n = flow.nodes.length
  const index = m.paths[flowIndex] ? flowIndex : 0,
    p = m.paths[index]
  const badges = `<div class="tiles">${tile(branches ? '分支齐全的流程' : '有完整用例的路径', m.done, ' / ' + m.paths.length, branches ? '每个分支都有关联题' : '至少一题关联该路径全部节点', 'workflow')}
 ${tile('已覆盖' + unit, n - m.unused.length, ' / ' + n, '按关联用例统计 · ' + pct((n - m.unused.length) / (n || 1)), 'git-branch', 'green')}
 ${tile('待补' + unit, m.unused.length, ' 个', m.unused.length ? link('gaps', '定位第一个缺口', '', 'locate-fixed') : '没有空白' + unit, 'scan-search', 'amber')}
 ${tile('未关联用例', m.free.length, ' 题', m.free.length ? link('unmapped', '查看待关联用例', '', 'arrow-right') : '共 ' + m.list.length + ' 道用例', 'file-question', 'purple')}</div>`
  const pathList = `<div class="card flow-nav">${section('全部流程')}${m.paths.map((x, i) => `<button data-a="path" data-key="${i}" class="route-btn ${index === i ? 'chosen' : ''}"><span class="route-id">${branches ? x.id : String(i + 1).padStart(2, '0')}</span><span>${esc(x.name)}<small>${x.n} / ${x.ids.length} ${unit}${branches ? '' : ' · ' + x.whole.length + ' 题贯穿'}</small></span>${ico(x.complete ? 'circle-check' : 'circle-dashed')}</button>`).join('')}</div>`
  function nodeCard(id) {
    const node = flow.nodes.find((n) => n.id === id)
    const count = m.links.get(id)?.length || 0
    const grades = results
      ? run.rows.flatMap((r) => r.attempts.flatMap((a) => a.nodes?.filter((n) => n.id === id) || []))
      : []
    const passed = grades.filter((n) => n.score === 1).length,
      failed = grades.filter((n) => n.score === 0).length
    return `<button class="flow-node ${count ? '' : 'gap'}" data-a="flow-node" data-key="${esc(id)}">
 <div class="between">${branches ? `<span class="mono">${esc(id)}</span>` : tag(node.type, 'gray')}${tag(count ? count + ' 题' : '未覆盖', count ? 'green' : 'amber')}</div>
 <b>${esc(node.name)}</b><span class="small muted">${esc(node.rule)}</span>
 ${results && count ? `<div class="row">${tag('1 × ' + passed, 'green')}${tag('0 × ' + failed, 'red')}${grades.length > passed + failed ? small('未判 ' + (grades.length - passed - failed)) : ''}</div>` : ''}</button>`
  }
  const step = (s, i) =>
    `<div class="flow-stage">${branches ? `<div class="stage-name"><b>${i + 1}</b>${esc(s.name)}</div>` : ''}<div class="exits">${s.exits.map(nodeCard).join('')}</div></div>`
  const arrow = (label) =>
    `<div class="connector">${ico('arrow-down')}${label ? `<span>${esc(label)}</span>` : ''}</div>`
  let diagram = p.steps.map((s, i) => step(s, i) + (i < p.steps.length - 1 ? arrow(s.via) : '')).join('')
  if (branches && p.id === 'E')
    diagram =
      '<div class="parallel">' +
      p.steps.slice(0, 4).map(step).join('') +
      '</div>' +
      arrow('按业务独立分流，再到共同出口') +
      step(p.steps[4], 4)
  if (branches && p.id === 'G')
    diagram =
      '<div class="parallel"><div>' +
      p.steps
        .slice(0, 3)
        .map((s, i) => step(s, i) + arrow(s.via))
        .join('') +
      '</div><div>' +
      step(p.steps[3], 3) +
      arrow(p.steps[3].via) +
      '</div></div>' +
      step(p.steps[4], 4)
  return (
    head(
      '流程覆盖',
      esc(suite.name) + ' · ' + (results ? '本次参测题及原始节点判分' : '在用用例的设计覆盖，已排除归档题'),
      (results ? runSelect() : '') + newRun(),
    ) +
    `<div class="between"><div class="row">${tabs([['active', '当前用例集'], ...(run ? [['run', '本次评测']] : [])], scope, 'coverage-scope')}</div>${small(results ? '1 通过　0 未通过　缺少证据单列' : '点击节点查看关联题或补题')}</div>${badges}
 <div class="flow-layout">${pathList}<div class="card">
 ${section((branches ? p.id + '　' : '') + p.name, tag(p.complete ? '已覆盖' : '待补全', p.complete ? 'green' : 'amber'))}
 <div class="pad stack tight">
 ${p.description ? `<p>${esc(p.description)}</p>` : ''}
 ${branches ? small('每步下方是可选分支，箭头标注继续条件。覆盖统计按分支汇总。') : `<div class="between">${small('同一用例需关联这条路径的全部节点。')}${!results ? btn('fill-path', '为这条路径补题', 'plus', '', p.id) : ''}</div>`}
 ${!branches && !p.complete && p.n === p.ids.length ? '<div class="warn">每个节点都有用例，但还没有单题覆盖这条完整路径。</div>' : ''}
 ${flow.kind === 'tasks' ? '<div class="note">这套旧题仅保留任务分组，没有更细的 Agent 工作流。</div>' : ''}
 <div class="flow-board ${branches ? '' : 'linear'}">${diagram}</div>
 ${p.note ? small(p.note) : ''}
 ${!branches && p.whole.length ? `<div class="row">完整路径用例　${p.whole.map((c) => link(results ? 'evidence' : 'case', c.id, c.id)).join('')}</div>` : ''}
 </div></div></div>`
  )
}
function nodeList(unmapped, id) {
  const results = scope === 'run'
  const flow = results ? run.flow : suite.flow
  const node = flow.nodes.find((n) => n.id === id)
  const rows = (results ? run.rows.map((r) => r.c) : active()).filter((c) =>
    unmapped ? !c.nodeIds?.length : c.nodeIds?.includes(id),
  )
  modal(
    unmapped ? '未关联用例' : node.name,
    `${node ? `<div class="note">${tag(node.type)}　${esc(node.rule)}</div>` : ''}
 <div class="between"><h3>${rows.length} 题</h3>${!unmapped && !results ? btn('fill-node', '为节点补题', 'plus', 'primary', id) : ''}</div>
 ${
   rows
     .map(
       (c) =>
         `<div class="rowbtn"><div>${link(results ? 'evidence' : 'case', c.id, c.id)}　${esc(c.title)}</div>${
           results
             ? run.rows
                 .find((r) => r.c.id === c.id)
                 .attempts.map((a) => scoreBadge(a.nodes?.find((n) => n.id === id)?.score))
                 .join('')
             : link('edit', '编辑关联', c.id, 'pencil')
         }</div>`,
     )
     .join('') || '<p>这条分支还没有关联用例。</p>'
 }
 ${
   !results && node
     ? `<div class="row"><label>关联已有题目${select(
         'addLink',
         active()
           .filter((c) => !c.nodeIds?.includes(id))
           .map((c) => [c.id, c.id + ' · ' + c.title]),
         '',
       )}</label>${btn('add-link', '关联', 'link-2', '', id)}</div>`
     : ''
 }`,
  )
}
const nodeChips = (c) =>
  `<div class="row">${
    (suite.flow?.nodes || [])
      .filter((n) => c.nodeIds?.includes(n.id))
      .map((n) => tag((n.stage ? n.id + ' · ' : '') + n.name, 'green'))
      .join('') || tag('未关联节点', 'amber')
  }</div>`
function nodePicker(c) {
  const nodes = suite.flow?.nodes || []
  return `<details ${c.newCase || nodes.length <= 6 ? 'open' : ''}><summary>关联流程节点 · 当前 ${c.nodeIds?.length || 0} 项</summary>
 <div class="node-picker">${nodes.map((n) => `<label class="check"><input type="checkbox" name="flowCheck" value="${esc(n.id)}" ${c.nodeIds?.includes(n.id) ? 'checked' : ''}><span>${esc((n.stage ? n.id + ' · ' + n.stage + ' / ' : '') + n.name)}　${small(n.rule)}</span></label>`).join('')}</div></details>`
}
const pickedNodes = () =>
  Array.from(document.querySelectorAll('input[name="flowCheck"]:checked'), (el) => el.value)
function fillCase(key, isPath) {
  const p = suite.flow.paths.find((p) => (isPath ? p.id === key : p.steps.some((s) => s.exits.includes(key))))
  const nodeIds = isPath ? p.steps.flatMap((s) => s.exits) : [key]
  const checks = suite.flow.nodes.filter((n) => nodeIds.includes(n.id))
  editCase({
    newCase: true,
    task: p.name,
    scenario: '流程补题',
    title: isPath ? p.name : checks[0].name,
    level: '挑战级',
    nodeIds,
    steps: checks.map((n) => n.name).join(' → '),
    checks: checks.map((n) => n.rule).join('\n'),
    owner: '',
  })
}

function scoreBadge(n) {
  return n === 1 ? tag('1 通过', 'green') : n === 0 ? tag('0 未通过', 'red') : tag('未判定', 'gray')
}
function feedbackList(c, a, round) {
  return Object.values(run.votes || {}).filter(
    (v) => v.key === c.id && v.index === a.index && (!round || v.round === round),
  )
}
function nodeStrip(nodes) {
  if (!nodes?.length) return small('未关联')
  const pass = nodes.filter((n) => n.score === 1).length,
    fail = nodes.filter((n) => n.score === 0).length
  return `<div class="row binary">${pass ? tag('1 × ' + pass, 'green') : ''}${fail ? tag('0 × ' + fail, 'red') : ''}${nodes.length > pass + fail ? tag('未判 ' + (nodes.length - pass - fail), 'gray') : ''}</div>`
}
function nodeTable(nodes) {
  if (!nodes?.length) return '<p class="muted">此题未关联流程节点。</p>'
  return `<div class="node-results">${nodes
    .map(
      (
        n,
      ) => `<div class="node-result">${scoreBadge(n.score)}<div><b>${esc((/^([A-H])\d+$/.test(n.id) ? n.id + ' · ' : '') + n.name)}</b>　${small(n.source)}
 <div>${esc(n.evidence)}</div><div class="small muted">判据　${esc(n.rule)}</div></div></div>`,
    )
    .join('')}</div>`
}
function runInsights() {
  const s = run.nodeStats
  return `<div class="card cover-hint"><div class="row">${ico('workflow')}<b>本次流程</b> ${s.planned} / ${s.total} 项关联　${tag('1 通过 ' + s.passed, 'green')}${tag('0 未过 ' + s.failed, 'red')}${s.unknown ? tag('未判 ' + s.unknown, 'gray') : ''}　${ico('thumbs-up')} ${s.up}　${ico('thumbs-down')} ${s.down}</div>
 <div class="row">${link('coverage-scope', '本次覆盖', 'run', 'git-branch')}${page !== 'logs' ? link('go', '查看执行日志', 'logs', 'arrow-right') : ''}</div></div>`
}
function logs() {
  return (
    head(
      '执行日志',
      esc(run.agentName || modeNames[run.mode]) +
        ' · ' +
        run.stats.n +
        ' 题　' +
        run.stats.attempts +
        ' 次执行。选择一条查看判分和证据。',
      runSelect() + btn('go', '查看报告', 'file-chart-column', '', 'report'),
    ) +
    runInsights() +
    `<div class="card"><div class="log-filters"><input id="logSearch" type="search" placeholder="搜索编号、题目、工具或判词" value="${esc(logQuery)}">${select(
      'logFilter',
      [
        ['', '全部执行'],
        ['fail', '原始未通过'],
        ['node', '有节点未通过'],
        ['missing', '有节点未判定'],
        ['voted', '收到反馈'],
        ['redo', '模型已复判'],
      ],
      logFilter,
    )}<span id="logCount" class="small muted"></span></div>
 <div id="logTable"></div></div>
 <p class="small muted">上方汇总使用原始判分，按节点在各次执行中的出现次数统计。复判和人工反馈分别保留。旧记录没有保存的判词、工具细节和轮次不会自动补写。</p>`
  )
}
function renderLogTable() {
  const lines = []
  for (const { c, attempts } of run.rows)
    for (const a of attempts) {
      const votes = feedbackList(c, a)
      const redo = run.regrades?.[c.id + '@' + a.index]
      if (
        (logFilter === 'fail' && a.ok) ||
        (logFilter === 'node' && !a.nodes?.some((n) => n.score === 0)) ||
        (logFilter === 'missing' && !a.nodes?.some((n) => n.score == null)) ||
        (logFilter === 'voted' && !votes.length) ||
        (logFilter === 'redo' && !redo?.length)
      )
        continue
      if (
        logQuery &&
        ![
          c.id,
          c.title,
          c.task,
          a.tools?.join(' '),
          a.reason,
          a.judge?.reason,
          a.nodes?.map((n) => n.name).join(' '),
        ]
          .join('\n')
          .toLowerCase()
          .includes(logQuery.toLowerCase())
      )
        continue
      const key = c.id + '@' + a.index
      lines.push(
        `<tr><td>${link('inspect', c.id + ' · 第 ' + (a.index + 1) + ' 次', key)}<div class="log-title">${esc(c.title)}</div></td><td>${a.error ? tag('异常', 'red') : scoreBadge(Number(a.ok))}</td><td>${nodeStrip(a.nodes)}</td><td>${a.trace?.length || a.tools?.length || '—'} <span class="muted">/</span> ${(a.latency / 1000).toFixed(1)} s</td><td>${a.judge ? scoreBadge(a.judge.score) : small('无模型分')}${redo?.length ? small(' 复判 ' + redo.length) : ''}</td><td>${votes.length ? '赞 ' + votes.filter((v) => v.vote === 1).length + ' · 踩 ' + votes.filter((v) => v.vote === -1).length : '—'}</td><td>${link('inspect', '查看', key, 'chevron-right')}</td></tr>`,
      )
    }
  $('#logTable').innerHTML = table(
    ['用例 / 次数', '整题', '节点判定', '事件 / 耗时', '模型原判', '反馈', ''],
    lines,
  )
  $('#logCount').textContent = lines.length + ' 条'
  icons()
}
function toolEvents(events) {
  return events
    .map(
      (
        t,
      ) => `<details class="event"><summary>${esc(t.tool || t.node)}　${small(t.status || ([0, 1].includes(t.score) ? '上报 ' + t.score : '未记录状态'))}</summary>
 ${t.input ? `<pre>输入　${esc(t.input)}</pre>` : ''}<pre>返回　${esc(t.result || '未保存返回值')}</pre></details>`,
    )
    .join('')
}
function timeline(c, a) {
  const trace = a.trace?.length ? a.trace : (a.tools || []).map((tool) => ({ tool }))
  const turns = a.turns || []
  const events = turns.length
    ? turns
        .map(
          (
            t,
          ) => `<div class="turn"><b>第 ${t.turn} 轮</b>　${small((t.ms / 1000).toFixed(2) + ' 秒' + (t.decision ? ' · ' + t.decision : ''))}
 <pre>用户　${esc(t.input)}</pre>${toolEvents(trace.filter((e) => e.turn === t.turn))}<pre>回复　${esc(t.answer || '未返回内容')}</pre></div>`,
        )
        .join('')
    : `<div class="turn"><pre>用户　${esc(c.input)}</pre>${trace.length ? small('按调用顺序显示，旧记录未区分轮次') : ''}${toolEvents(trace)}<pre>回复　${esc(a.output || '未返回内容')}</pre></div>`
  return `<details class="log-detail"><summary>执行过程 · ${trace.length} 条工具或节点事件</summary>
 ${events}${a.files?.length ? `<p>交付文件　${esc(a.files.join('、'))}</p>` : ''}
 ${a.assertions?.length ? `<h3>原始断言</h3>${a.assertions.map((x) => `<p>${scoreBadge(x.score)}　${esc(x.label)}　${esc(x.reason)}</p>`).join('')}` : ''}</details>`
}
function reviewerName() {
  let name = localStorage.getItem('graderAlias')
  if (!name) {
    name = '同事-' + crypto.randomUUID().slice(0, 5)
    localStorage.setItem('graderAlias', name)
  }
  return name
}
function gradeReview(c, a) {
  const i = a.index,
    rounds = run.regrades?.[c.id + '@' + i] || []
  const selected = roundState[i] || 'original'
  const g = selected === 'original' ? a.judge : rounds.find((v) => v.id === selected)
  const votes = feedbackList(c, a, selected),
    owner = reviewerName(),
    mine = votes.find((v) => v.owner === owner)
  const source = g?.model ? g.model + ' · ' + times(g.at) + ' · ' + g.owner : g?.source
  const conflict =
    g &&
    a.tools?.some((t) => /whoami$/i.test(t)) &&
    /未见.{0,8}whoami|未调用.{0,6}whoami|缺少.{0,6}whoami/i.test(g.reason)
  return `<div class="between"><h3>模型判分</h3><div class="row">${rounds.length ? select('round' + i, [['original', '原始判分'], ...rounds.map((v, j) => [v.id, '第 ' + (j + 1) + ' 次复判'])], selected) : ''}${a.output && state.cap.ai ? link('confirm-grade', '重新打分', i, 'refresh-cw') : ''}</div></div>
 ${
   g
     ? `<div class="row">${scoreBadge(g.score)}${small(source)}</div><pre>${esc(g.reason)}</pre>
 ${conflict ? '<div class="warn">日志中有 whoami 调用，判词提到缺少调用。请展开执行过程核对时序和返回值。</div>' : ''}
 ${selected !== 'original' ? nodeTable(g.nodes) : ''}
 <div class="feedback-bar"><b>判分准确吗？</b>${btn('vote-up', '赞', 'thumbs-up', mine?.vote === 1 ? 'positive' : '', i)}${btn('vote-down', '踩', 'thumbs-down', mine?.vote === -1 ? 'negative' : '', i)}
 ${mine ? link('unvote', '撤回', i) : ''}</div>
 <details><summary>${esc(owner)} · 修改署名或补充人工分</summary>
 <div class="grid2"><label>反馈署名<input id="owner${i}" maxlength="60" value="${esc(owner)}"></label><label>人工建议${select(
   'manual' + i,
   [
     ['', '仅评价判分'],
     ['1', '1 · 通过'],
     ['0', '0 · 未通过'],
   ],
   mine?.correction ?? '',
 )}</label></div>
 <textarea id="opinion${i}" rows="2" placeholder="依据哪一轮或哪条工具记录？填写后点击赞或踩即可一并保存。">${esc(mine?.note)}</textarea>
 ${mine ? link(mine.vote === 1 ? 'vote-up' : 'vote-down', '更新我的反馈', i, 'save') : ''}</details>
 ${votes.map((v) => `<div class="small wrap">${tag(v.vote === 1 ? '赞' : '踩', v.vote === 1 ? 'green' : 'red')} ${esc(v.owner)}　${times(v.at)} ${v.correction == null ? '' : ' · 人工建议 ' + v.correction}　${esc(v.note)}</div>`).join('')}`
     : small(run.mode === 'fixture' ? '本次为离线演练，原始判分仅使用关键词。' : '没有独立的模型判词。')
 }
 <div id="gradeConfirm${i}" hidden class="note">将本题输入、预期、回复和执行证据发给 ${esc(state.cap.judge)}。仅重新判分，原始成绩保持不变。${btn('regrade', '确认复判', 'refresh-cw', '', i)}</div>`
}
function attemptsView(r, focus) {
  roundState = {}
  return (
    r.attempts
      .map(
        (a) => `<details class="single-attempt" ${a.index === (focus ?? 0) ? 'open' : ''}>
 <summary>第 ${a.index + 1} 次　${a.error ? tag('执行异常', 'red') : scoreBadge(Number(a.ok))}　${small((a.latency / 1000).toFixed(2) + ' 秒')}</summary>
 <div class="stack tight">
 ${a.reason && a.reason !== a.judge?.reason ? `<div class="warn wrap">${esc(a.reason)}</div>` : ''}
 <div class="between"><div class="row"><h3>流程节点 · 原始判定</h3>${nodeStrip(a.nodes)}</div>${link('jump-grade', a.judge ? '核对模型判分' : '查看判分', a.index, 'arrow-down')}</div>${nodeTable(a.nodes)}
 ${timeline(r.c, a)}
 <div class="grade-box stack tight" id="grade${a.index}">${gradeReview(r.c, a)}</div></div></details>`,
      )
      .join('') +
    small('点赞和点踩评价本次模型判分。每个署名保留一票，可修改或撤回。复判、人工建议和下方整题复核独立记录。')
  )
}
function refreshGrade(i) {
  const r = run.rows.find((r) => r.c.id === reviewKey)
  $('#grade' + i).innerHTML = gradeReview(r.c, r.attempts[i])
  if (page === 'logs') {
    const pos = $('dialog').scrollTop
    render()
    $('dialog').scrollTop = pos
  } else if (['home', 'report'].includes(page)) render()
  icons()
}
async function scoreAction(action, i) {
  const owner = $('#owner' + i)?.value.trim() || reviewerName()
  const p = { key: reviewKey, index: i, run: run.id, round: roundState[i] || 'original', owner }
  if (action === 'regrade') {
    const latest = await api('regrade', p)
    if (run.id !== latest.id) return
    run = latest
    if (reviewKey !== p.key || !$('#grade' + i)) return
    roundState[i] = run.regrades[p.key + '@' + i].at(-1).id
  } else {
    const v = $('#manual' + i).value
    const result = await api('feedback', {
      ...p,
      vote: action === 'vote-up' ? 1 : action === 'vote-down' ? -1 : 0,
      correction: v === '' ? null : +v,
      note: $('#opinion' + i).value,
    })
    if (run.id !== result.id) return
    run = result
    localStorage.setItem('graderAlias', owner)
    if (reviewKey !== p.key || !$('#grade' + i)) return
  }
  refreshGrade(i)
}

async function workbenchAction(a, key) {
  switch (a) {
    case 'edit-agent':
      agentDialog(key)
      break
    case 'protocol':
      modal('对接协议', protocolGuide())
      break
    case 'agent-test': {
      const t = $('#testResult')
      t.hidden = false
      t.className = 'note'
      t.textContent = '正在连接测试服务…'
      try {
        const r = await api('agent-test', agentForm())
        t.textContent = '已收到回复 · ' + r.output + '　' + r.events + ' 条轨迹'
      } catch (e) {
        t.className = 'warn'
        t.textContent = '未连通 · ' + e.message
      }
      break
    }
    case 'wizard-next': {
      const a = agentForm()
      if (!a.name || !a.url || (a.protocol === 'chat' && !a.model)) throw Error('请先完成名称、地址和模型信息')
      wizard(2)
      break
    }
    case 'wizard-back':
      wizard(+key)
      break
    case 'step-add':
    case 'step-undo':
    case 'append-path': {
      const label = $('#stepName').value.trim(),
        box = $('#stepTags')
      if (a === 'step-undo') {
        box.lastElementChild?.remove()
        break
      }
      if (label) {
        if (/[|｜→>]/.test(label)) throw Error('步骤名不能含箭头或竖线')
        const chip = document.createElement('span')
        chip.textContent = label
        box.append(chip)
        $('#stepName').value = ''
      } else if (a === 'step-add') throw Error('请填写步骤名称')
      if (a === 'append-path') {
        const name = $('#pathName').value.trim()
        if (!name || !box.children.length) throw Error('填写路径名并至少添加一步')
        $('#routes').value = [
          $('#routes').value.trim(),
          name + ' | ' + Array.from(box.children, (t) => t.textContent).join(' → '),
        ]
          .filter(Boolean)
          .join('\n')
        box.replaceChildren()
        $('#pathName').value = ''
      } else $('#stepName').focus()
      break
    }
    case 'insert-route':
      $('#routes').value = routeSample
      $('#rules').value = ruleSample
      $('#rules').closest('details').open = true
      break
    case 'wizard-preview': {
      if ($('#stepTags')?.children.length || $('#stepName')?.value.trim())
        throw Error('还有未写入的步骤，请点击「写入下方流程」')
      const { flow } = await api('flow', routeData())
      $('#wizardGraph').innerHTML = stepsDiagram(flow) + rulesView(flow)
      icons()
      wizard(3)
      break
    }
    case 'save-agent': {
      const saved = await api('agent', agentForm())
      closeModal()
      await load()
      render()
      toast('已保存 ' + saved.name + (saved.enabled ? '，点击「设计评测」开始' : '，当前已停用'))
      break
    }
    case 'toggle-agent':
      await api('agent-toggle', { id: key, version: agentById(key).version })
      await load()
      render()
      break
    case 'use-agent': {
      pendingTarget = key
      flowDraft = null
      if (key === 'fixture') await action('example')
      else go('design')
      break
    }
    case 'see-agent-flow': {
      const f = key === 'yunfan' ? state.suites.find((s) => s.id === 'yunfan').flow : agentById(key).flow
      modal('工作流程', stepsDiagram(f) + rulesView(f))
      break
    }
    case 'edit-flow':
      modal(
        '调整本次评测的工作流程',
        `<div class="note">只修改本次需求的路径。${flowDraft?.useBiuWork ? 'Biu-Work内置图按分支管理，这里可另建自定义路径。' : ''}</div>${routeInputs(flowDraft?.routes, flowDraft?.rules)}<div class="actions">${btn('close', '取消')}${btn('set-flow', '应用并预览', 'workflow', 'primary')}</div>`,
      )
      break
    case 'set-flow':
      if ($('#stepTags')?.children.length || $('#stepName')?.value.trim()) throw Error('请先写入下方流程')
      setFlow(await api('flow', routeData()))
      closeModal()
      break
    case 'extract-flow':
    case 'ai-flow':
      await extractFlow(a === 'ai-flow')
      break
    case 'preview-design':
      await previewDesign()
      break
    case 'coverage-scope':
      scope = key
      flowIndex = 0
      go('coverage')
      break
    case 'path':
      flowIndex = +key
      render()
      break
    case 'flow-node':
      nodeList(false, key)
      break
    case 'gaps': {
      const results = scope === 'run',
        flow = results ? run.flow : suite.flow
      const m = coverageData(flow, results ? run.rows.map((r) => r.c) : active())
      flowIndex = m.paths.findIndex((p) => p.ids.includes(m.unused[0].id))
      render()
      const gap = $('.flow-node.gap')
      gap.scrollIntoView({ block: 'center' })
      gap.focus()
      break
    }
    case 'unmapped':
      nodeList(true)
      break
    case 'fill-path':
    case 'fill-node':
      fillCase(key, a === 'fill-path')
      break
    case 'add-link': {
      const c = active().find((c) => c.id === $('#addLink').value)
      if (!c) throw Error('没有可添加的在用用例')
      await api('cases', { ids: [c.id], version: c.version, nodeIds: [...c.nodeIds, key], note: '关联流程节点' })
      closeModal()
      await load()
      render()
      toast('已关联 ' + c.id)
      break
    }
    case 'new-case':
      await api('new-case', {
        suite: suite.id,
        fields: Object.fromEntries(new FormData($('#caseForm'))),
        nodeIds: pickedNodes(),
      })
      closeModal()
      await load()
      render()
      toast('已加入用例库')
      break
    case 'inspect': {
      const [id, i] = key.split('@')
      evidence(id, +i)
      break
    }
    case 'jump-grade':
      $('#grade' + key).scrollIntoView({ block: 'center' })
      break
    case 'confirm-grade':
      $('#gradeConfirm' + key).hidden = false
      $('#gradeConfirm' + key).scrollIntoView({ block: 'nearest' })
      break
    case 'regrade':
    case 'vote-up':
    case 'vote-down':
    case 'unvote':
      await scoreAction(a, +key)
      break
  }
}
document.addEventListener('input', (e) => {
  const target = e.target
  if (target.id === 'logSearch') {
    logQuery = target.value
    renderLogTable()
  }
  if (target.closest('#wizard1') && $('#testResult')) $('#testResult').hidden = true
})
document.addEventListener('change', (e) => {
  const target = e.target
  if (target.id === 'protocol') agentProtocol()
  if (target.id === 'logFilter') {
    logFilter = target.value
    renderLogTable()
  }
  if (/^round\d+$/.test(target.id)) {
    const i = Number(target.id.slice(5))
    roundState[i] = target.value
    refreshGrade(i)
  }
  if (target.id === 'mode' && $('#execForm')) $('#version').value = ''
})
