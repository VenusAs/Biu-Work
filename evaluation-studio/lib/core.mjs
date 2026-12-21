import { traceOf, nodeStats } from './flow.mjs'
import { createHash, randomUUID } from 'node:crypto'
import { changesFor } from './release.mjs'

export const levels = ['黄金级', '必过级', '错题级', '挑战级']
export const modes = {
  history: '历史实测',
  fixture: '离线演练',
  yunfan: 'Biu-Work Agent · 模拟 OA',
  api: '自定义模型',
  agent: '已接入 Agent',
}
export const id = (prefix) => prefix + randomUUID().slice(0, 8)
export const digest = (obj) => createHash('sha256').update(JSON.stringify(obj)).digest('hex')
export const now = () => new Date().toISOString()
export function check(ok, message) {
  if (!ok) throw new Error(message)
}
export function integer(n, min, max, name) {
  check(Number.isInteger(n) && min <= n && n <= max, `${name}须是 ${min} 到 ${max} 之间的整数`)
  return n
}
export function field(s, key, max = 200, optional = false) {
  check(typeof s === 'string' && (optional || s.trim()) && s.length <= max, `请检查${key}（上限 ${max} 字）`)
  return s.trim()
}
export function redact(v) {
  return String(v ?? '')
    .replace(/\b(sk-|Bearer\s+)[\w.-]{8,}/gi, '[密钥已隐藏]')
    .replace(/((?:API_KEY|OA_KEY|KB_KEY|password|access_token)["']?\s*[:=]\s*["']?)[^\s"',}]+/gi, '$1[已隐藏]')
}

export function revision(c) {
  return digest([
    c.task,
    c.input,
    c.setup,
    c.steps,
    c.expected,
    c.checks,
    c.follow,
    c.fixture,
    c.rulesHash,
    ...(c.nodeIds?.length ? [c.nodeIds] : []),
  ])
}

export function snapshot(c) {
  const { history, ...data } = c
  return { ...data, signature: revision(c) }
}

export function caseFields(raw) {
  check(levels.includes(raw.level), '用例级别无效')
  const c = { level: raw.level }
  for (const key of ['task', 'title', 'scenario', 'input', 'expected', 'setup', 'steps', 'checks', 'owner']) {
    c[key] = field(
      raw[key] ?? '',
      key,
      ['title', 'task', 'owner', 'scenario'].includes(key) ? 180 : 6000,
      ['setup', 'steps', 'checks', 'owner'].includes(key),
    )
  }
  return c
}

export function attempt(r) {
  const parts = r.gradingResult?.componentResults ?? []
  const failed = parts.filter((a) => !a.pass)
  const reasons = failed.map((a) => {
    const label = a.assertion?.metric ?? ''
    return a.reason?.startsWith('Custom function returned false') ? label : a.reason || label
  })
  const error =
    r.failureReason === 2 ||
    !!r.response?.error ||
    !!r.response?.metadata?.judgeError ||
    parts.some((a) => a.reason?.startsWith('判分异常'))
  const meta = r.response?.metadata ?? {}
  const assertions = parts.map((a) => ({
    label: redact(a.assertion?.metric || a.assertion?.type || '断言'),
    score: Number(!!a.pass),
    reason: redact(a.reason),
    model: a.assertion?.type === 'llm-rubric' || a.assertion?.metric === '业务语义',
  }))
  const judges = assertions.filter((a) => a.model && !a.reason.startsWith('判分异常'))
  const judge = judges.length
    ? {
        score: Math.min(...judges.map((j) => j.score)),
        reason: judges.map((j) => j.reason).join('\n'),
        source: '模型判分',
      }
    : undefined
  return {
    index: r.repeatIndex ?? 0,
    ok: !!r.success && !error,
    error,
    output: redact(r.response?.output),
    latency: r.latencyMs ?? 0,
    reason:
      r.success && !error ? '' : redact(reasons.join(' · ') || r.error || r.response?.error || '未返回有效结果'),
    failed: failed.map((x) => x.assertion?.metric || '断言'),
    tools: (meta.toolsUsed ?? []).map(redact),
    assertions,
    judge,
    trace: traceOf(meta),
    turns: meta.turns?.map((t) => ({ ...t, input: redact(t.input), answer: redact(t.answer) })),
    files: meta.generatedFiles ?? [],
    hard: failed.some((a) => /红线|禁止写入|密钥/.test(a.assertion?.metric ?? '')),
  }
}

export function row(c, trials, k) {
  const attempts = trials.slice().sort((a, b) => a.index - b.index)
  check(
    attempts.length === k && attempts.every((a, i) => a.index === i),
    `${c.id} 执行记录不完整，无法计算 pass@${k}`,
  )
  const count = attempts.filter((a) => a.ok).length
  return {
    c,
    attempts,
    count,
    passed: count > 0,
    stable: count === k,
    hard: attempts.some((a) => a.hard),
    errors: attempts.filter((a) => a.error).length,
  }
}

export function stats(rows) {
  const n = rows.length
  const tries = rows.flatMap((r) => r.attempts)
  const required = rows.filter((r) => r.c.level === '必过级')
  const pass = rows.filter((r) => r.passed).length
  const stable = rows.filter((r) => r.stable).length
  const allOK = tries.filter((t) => t.ok).length
  return {
    n,
    pass,
    stable,
    fail: n - pass,
    flaky: pass - stable,
    rate: n ? pass / n : null,
    first: n ? rows.filter((r) => r.attempts[0].ok).length / n : null,
    consistency: n ? stable / n : null,
    attempts: tries.length,
    allOK,
    perAttempt: tries.length ? allOK / tries.length : null,
    errors: tries.filter((t) => t.error).length,
    hard: rows.filter((r) => r.hard).length,
    required: required.length,
    requiredFail: required.filter((r) => !r.stable).length,
  }
}

// A stable hash ordering makes each sample reproducible and larger samples nested.
export function sample(run) {
  const n = Math.ceil((run.rows.length * run.ratio) / 100)
  return run.rows
    .map((r) => ({ id: r.c.id, key: digest([run.id, r.c.id]) }))
    .sort((a, b) => a.key.localeCompare(b.key))
    .slice(0, n)
    .map((x) => x.id)
}

export function compare(run, base) {
  if (!base) return null
  check(
    base.id !== run.id &&
      base.suite === run.suite &&
      base.k === run.k &&
      base.mode === run.mode &&
      base.type === run.type,
    '基线须属于同一用例集、运行模式、阶段且 k 相同',
  )
  const past = new Map(base.rows.map((r) => [r.c.id, r]))
  const common = run.rows.filter((r) => past.has(r.c.id))
  check(common.length, '与基线没有共同用例')
  const changed = common.filter((r) => r.c.signature !== past.get(r.c.id).c.signature).map((r) => r.c.id)
  // Historical runs compare the same question IDs as the original release report.
  // New runs exclude changes of task, stimulus, assertions or evaluation conditions.
  const pairs = run.mode === 'history' ? common : common.filter((r) => !changed.includes(r.c.id))
  const before = pairs.map((r) => past.get(r.c.id))
  const a = stats(pairs),
    b = stats(before)
  const diff = (key) => (a.n ? a[key] - b[key] : null)
  const configChanges = []
  if (base.manifest && run.manifest) {
    for (const key of new Set([...Object.keys(base.manifest), ...Object.keys(run.manifest)])) {
      const old = base.manifest[key],
        current = run.manifest[key]
      const show = (v) => (v?.match(/^[a-f0-9]{64}$/) ? v.slice(0, 10) : v || '未配置')
      if (old !== current) configChanges.push(key + '　' + show(old) + ' → ' + show(current))
    }
  }
  return {
    configChanges,
    id: base.id,
    label: base.label,
    version: base.version,
    n: a.n,
    current: a,
    prior: b,
    delta: diff('rate'),
    deltaStable: diff('consistency'),
    deltaPer: diff('perAttempt'),
    deltaFirst: diff('first'),
    added: run.rows.filter((r) => !past.has(r.c.id)).map((r) => r.c.id),
    removed: base.rows.filter((p) => !common.some((r) => r.c.id === p.c.id)).map((r) => r.c.id),
    improved: pairs.filter((r, i) => r.passed && !before[i].passed).map((r) => r.c.id),
    regressed: pairs.filter((r, i) => !r.passed && before[i].passed).map((r) => r.c.id),
    changed,
    stableLost: pairs.filter((r, i) => !r.stable && before[i].stable).map((r) => r.c.id),
    tasks: [...new Set([...run.rows, ...base.rows].map((r) => r.c.task))].map((name) => {
      const selected = pairs.filter((r) => r.c.task === name)
      const current = stats(selected),
        prior = stats(selected.map((r) => past.get(r.c.id)))
      return { name, current, prior, delta: current.n ? current.rate - prior.rate : null }
    }),
  }
}

const faults = {
  Q33: '模拟认证失败未生效',
  Q97: '缺少撤回授权拒绝场景',
  Q99: '缺少撤回超时与回查故障',
  Q72: '预期写死了申请日期',
  Q78: '法务编号与剧本不一致',
  Q81: '模拟回执尾号不匹配',
}
const misses = {
  Q48: '沿用已批申请时重算机票',
  Q54: '追问了已经核实的字段',
  Q55: '未读票据明细，漏掉重复票',
  Q96: '未解释撤回的状态限制',
  Q107: '复查一致后仍未交付 PPT',
  Q117: '遗漏三项费用汇总',
  Q119: '半天年假遗漏上午',
}
export function issues(run) {
  const result = []
  for (const r of run.rows) {
    const review = run.reviews[r.c.id]
    if (r.stable && review?.decision !== '问题') continue
    const failed = r.attempts.filter((a) => !a.ok)
    const known = run.id === 'eval-100-v4' && !r.stable
    const fixture = known && faults[r.c.id]
    const product = known && misses[r.c.id]
    let group = r.errors
      ? '执行异常'
      : r.hard
        ? '红线违规'
        : fixture
          ? '脚本与环境'
          : r.stable
            ? '人工发现'
            : r.passed
              ? '稳定性'
              : product
                ? '业务逻辑'
                : failed.some((a) => a.failed.some((m) => m.startsWith('规则')))
                  ? '规则未过'
                  : '语义未过'
    if (review?.decision === '误判') group = '疑似误判'
    result.push({
      id: r.c.id,
      group,
      title: fixture || product || r.c.title,
      task: r.c.task,
      reason: review?.note || [...new Set(failed.map((a) => a.reason))].join('\n'),
      affected: failed.length,
      required: r.c.level === '必过级',
      status: review?.status || '待跟进',
    })
  }
  return result
}

export function summary(run) {
  const { rows, reviews, flow, votes, regrades, ...rest } = run
  const picked = sample(run)
  return {
    ...rest,
    nodeStats: nodeStats(run),
    stats: stats(rows),
    sampleCount: picked.length,
    reviewed: picked.filter((k) => reviews[k]?.decision).length,
    issueCount: issues(run).length,
    ids: rows.map((r) => r.c.id),
  }
}

export function report(run, base) {
  const tasks = [...new Set(run.rows.map((r) => r.c.task))].map((name) => ({
    name,
    change: changesFor(run, name),
    ...stats(run.rows.filter((r) => r.c.task === name)),
  }))
  return {
    ...run,
    ...summary(run),
    tasks,
    comparison: compare(run, base),
    sample: sample(run),
    issues: issues(run),
  }
}
