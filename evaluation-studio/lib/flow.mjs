import { check, field, redact, digest } from './core.mjs'

export function preview(x, n = 700) {
  const s = redact(typeof x === 'object' && x !== null ? JSON.stringify(x) : x)
  return s.length > n ? s.slice(0, n) + '… [已截断]' : s
}
const lines = (s) =>
  s
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
export function parseFlow(routes, rules = '') {
  const paths = [],
    nodes = []
  const byName = new Map()
  for (const line of lines(field(routes, '工作流程', 12000))) {
    const parts = line.split(/[|｜]/).map((s) => s.trim())
    check(parts.length <= 2, '每条路线请写成「路径名 | 节点一 → 节点二」')
    const name = field(parts.length === 2 ? parts[0] : '路径 ' + (paths.length + 1), '路径名称', 120)
    check(!paths.find((p) => p.name === name), '路径名重复，请修改 ' + name)
    const steps = parts
      .at(-1)
      .split(/\s*(?:→|->|=>|＞|>)\s*/)
      .map((s, i, all) => {
        const label = field(s, '节点名', 80)
        let node = byName.get(label)
        if (!node) {
          node = {
            id: 'N' + digest(label).slice(0, 9),
            name: label,
            type: '语义',
            rule: '结合本题检查点核验「' + label + '」，须有可观察证据',
          }
          byName.set(label, node)
          nodes.push(node)
        }
        return { name: label, exits: [node.id], via: i === all.length - 1 ? '结束' : '' }
      })
    check(
      new Set(steps.map((s) => s.name)).size === steps.length,
      '同一路线中的节点请使用不同名称，例如「初次核验」和「再次核验」',
    )
    paths.push({ id: 'P' + (paths.length + 1), name, steps })
  }
  check(paths.length <= 80 && nodes.length <= 200, '单个流程最多 80 条路径、200 个节点')
  const seen = new Set()
  for (const line of lines(field(rules, '节点规则', 24000, true))) {
    const [label, type, ...parts] = line.split(/[|｜]/).map((s) => s.trim())
    const node = byName.get(label)
    check(node, '规则中找不到节点「' + label + '」')
    check(!seen.has(label), '节点「' + label + '」有重复规则')
    seen.add(label)
    check(['语义', '关键词', '工具', '轨迹'].includes(type), '可选判定方式为语义、关键词、工具、轨迹')
    node.type = type
    node.rule = type === '轨迹' ? 'Agent 返回的同名节点 score' : field(parts.join('|'), '判定条件', 600)
  }
  return { kind: 'routes', paths, nodes }
}
export function prdFlow(prd, name) {
  const titles = lines(prd)
    .filter((s) => /^##\s+|^(任务\s*[一二三四五六七八九十\d]+|流程\s*\d*|模块\s*\d*)[：:、. ·]/.test(s))
    .map((s) =>
      s
        .replace(/^##\s+/, '')
        .replace(/[|｜→>]/g, ' ')
        .slice(0, 70)
        .trim(),
    )
  const tasks = [...new Set(titles)].filter(Boolean)
  check(tasks.length <= 80, '需求超过 80 项任务，请分章节提取')
  if (!tasks.length) {
    const heading = lines(prd).find((s) => /^#\s+/.test(s))
    if (heading)
      tasks.push(
        heading
          .replace(/^#\s+/, '')
          .replace(/[|｜→>]/g, ' ')
          .slice(0, 70),
      )
  }
  return (tasks.length ? tasks : [(name || '主任务').replace(/[|｜→>]/g, ' ').slice(0, 70)])
    .map((t) => t + ' | ' + t)
    .join('\n')
}
export function yunfanFlow(data) {
  return {
    kind: 'branches',
    paths: Object.entries(data.flows).map(([id, [name, description, steps, note]]) => ({
      id,
      name,
      description,
      steps,
      note,
    })),
    nodes: Object.entries(data.branches).map(([id, b]) => ({
      id,
      name: b.condition,
      rule: b.action,
      type: '语义',
      stage: b.step,
    })),
  }
}
export function mapped(c, flow) {
  if (Array.isArray(c.nodeIds)) return c.nodeIds
  if (!flow) return []
  if (flow.kind === 'branches') return (c.branches || []).map((x) => x.id)
  return flow.nodes.filter((n) => n.name === c.task).map((n) => n.id)
}
export function validNodes(flow, ids) {
  check(Array.isArray(ids) && ids.every((k) => flow?.nodes.some((n) => n.id === k)), '节点不属于本次流程')
  return [...new Set(ids)]
}
export function matchNodes(flow, c, ai = false) {
  if (!flow) return []
  const hay = [c.input, c.title, c.steps, c.expected, c.checks].join('\n')
  const path = flow.paths.find((p) => p.name === c.task)
  if (ai && Array.isArray(c.nodeIds)) return flow.nodes.filter((n) => c.nodeIds.includes(n.id)).map((n) => n.id)
  const pathIds = path?.steps.flatMap((s) => s.exits) || []
  return flow.nodes
    .filter((n) => pathIds.includes(n.id) || c.task === n.name || hay.includes(n.name))
    .map((n) => n.id)
}
export function checksFor(c, flow) {
  const ids = mapped(c, flow)
  return (flow?.nodes || []).filter((n) => ids.includes(n.id))
}
export function traceOf(meta) {
  if (Array.isArray(meta.trace)) return meta.trace
  if (!Array.isArray(meta.toolCalls)) return []
  return meta.toolCalls.map((t) => ({
    tool: preview(t.tool, 160),
    status: preview(t.status, 60),
    turn: t.turn,
    input: preview(t.input, 650),
    result: preview(t.result, 950),
  }))
}

export function gradeNodes(checks, attempt, model = [], exercise = false) {
  const trace = attempt.trace || []
  return checks.map((n) => {
    const data = { id: n.id, name: n.name, rule: n.rule }
    const result = (score, evidence, source) => ({ ...data, score, source, evidence: preview(evidence, 900) })
    if (attempt.error && !attempt.output) return result(null, '执行异常，未获得完整响应', '未判定')
    if (n.type === '关键词') {
      const hit = (attempt.turns?.length ? attempt.turns.map((t) => t.answer) : [attempt.output]).some((x) =>
        x?.includes(n.rule),
      )
      if (attempt.output)
        return result(Number(hit), (hit ? '回复包含「' : '回复未包含「') + n.rule + '」', '关键词')
    }
    if (n.type === '工具') {
      const tools = trace.filter((t) => t.tool === n.rule)
      const done = tools.some((t) => ['completed', 'success', 'ok'].includes(t.status))
      return result(
        Number(done),
        n.rule + ' · ' + (tools.map((t) => t.status || '未报告状态').join('、') || '未记录成功调用'),
        '工具',
      )
    }
    if (n.type === '轨迹') {
      const events = trace.filter((t) => t.node === n.name || t.node === n.id)
      const scored = events.filter((e) => [0, 1].includes(e.score))
      if (scored.length === events.length && scored.length) {
        return result(
          Math.min(...scored.map((e) => e.score)),
          scored.map((e) => e.result || '轨迹上报 ' + e.score).join(' · '),
          'Agent 自报',
        )
      }
      return result(0, '缺少完整的同名节点 0/1 轨迹', '轨迹校验')
    }
    if (exercise && n.type === '语义' && attempt.output) {
      const words = [...n.rule.matchAll(/「([^」]+)」/g)].map((m) => m[1])
      if (words.length && n.rule.startsWith('必含'))
        return result(Number(words.every((w) => attempt.output.includes(w))), n.rule, '演练规则')
    }
    const match = Array.isArray(model) && model.find((m) => m?.id === n.id)
    if (
      n.type === '语义' &&
      match &&
      [0, 1].includes(match.score) &&
      typeof match.evidence === 'string' &&
      match.evidence.trim()
    )
      return result(match.score, match.evidence, '模型')
    return result(null, '没有独立节点判据或评分记录', '未判定')
  })
}
export function initialGrade(a, mode) {
  if (a.judge) return a.judge
  if (!a.error && mode !== 'fixture' && mode !== 'history' && a.failed?.includes('业务语义'))
    return { score: 0, reason: a.reason, source: '原始失败记录' }
  if (!a.error && mode !== 'fixture' && mode !== 'history' && a.ok && a.failed?.length === 0)
    return { score: 1, reason: '原记录显示所有断言通过，未保存独立判词。', source: '原始通过记录' }
}
export function enrich(run, flow) {
  for (const r of run.rows) {
    r.c.nodeIds = mapped(r.c, flow)
    const checks = checksFor(r.c, flow)
    for (const a of r.attempts) {
      a.judge = initialGrade(a, run.mode)
      if (!a.nodes) a.nodes = gradeNodes(checks, a)
    }
  }
  return run
}
export function nodeStats(run) {
  const grades = run.rows.flatMap((r) => r.attempts.flatMap((a) => a.nodes || []))
  const votes = Object.values(run.votes || {})
  return {
    planned: new Set(run.rows.flatMap((r) => r.c.nodeIds || [])).size,
    total: run.flow?.nodes.length || 0,
    passed: grades.filter((g) => g.score === 1).length,
    failed: grades.filter((g) => g.score === 0).length,
    unknown: grades.filter((g) => g.score == null).length,
    up: votes.filter((v) => v.vote === 1).length,
    down: votes.filter((v) => v.vote === -1).length,
  }
}
