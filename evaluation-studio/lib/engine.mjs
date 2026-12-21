import { ask } from './agents.mjs'
import { checksFor, mapped, traceOf, gradeNodes } from './flow.mjs'
import { judgeCase } from './judging.mjs'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { attempt, check, field, id, integer, now, row, snapshot, digest, redact } from './core.mjs'
import { dataDir, dataset, project, templates } from './store.mjs'

process.env.PROMPTFOO_CONFIG_DIR = join(dataDir, 'promptfoo')
process.env.PROMPTFOO_DISABLE_TELEMETRY = '1'
process.env.PROMPTFOO_DISABLE_UPDATE = '1'
process.env.PROMPTFOO_DISABLE_TEMPLATING = 'true'

const standard = join(project, 'Biu-Work-4.0/Biu-Work-Standard')
// Restrict the snapshot to code, configuration hashes and public model names.
// No env files, request headers, prompt text or session directories are persisted here.
function manifest(mode, variant, agent) {
  if (mode === 'fixture') return { 演练程序: variant }
  const cap = capabilities()
  const settings = {
    判分模型: cap.judge,
    评测逻辑: digest(readFileSync(new URL('./engine.mjs', import.meta.url), 'utf8')),
  }
  if (agent)
    return { ...settings, Agent: agent.name, 修订: agent.version, 模型: agent.model, 地址摘要: digest(agent.url) }
  if (mode === 'api')
    return { ...settings, 被测模型: cap.target, 系统提示词: digest(process.env.EVAL_SYSTEM || '') }
  const skills = join(standard, 'home/skills')
  const sources = [
    'home/profiles/biu-work/cordis.patch.yml',
    'plugins/biu-work-write-guard/index.js',
    'plugins/biu-work-brand/recommend.js',
    ...readdirSync(skills).map((s) => 'home/skills/' + s + '/SKILL.md'),
  ]
  for (const f of sources)
    if (existsSync(join(standard, f))) settings[f] = digest(readFileSync(join(standard, f), 'utf8'))
  for (const f of ['mock-env.mjs', 'provider.mjs', 'bridge-plugin/index.js']) {
    settings[f] = digest(readFileSync(new URL('./biu-work/' + f, import.meta.url), 'utf8'))
  }
  return settings
}
export function capabilities() {
  const yunfan = [dataset, join(standard, 'biu-work.env'), join(standard, 'node_modules/.bin/dsh')].every(existsSync)
  const api = !!(process.env.EVAL_API_BASE && process.env.EVAL_MODEL)
  return {
    yunfan,
    api,
    ai: yunfan || api || !!(process.env.JUDGE_API_BASE && process.env.JUDGE_MODEL),
    target: process.env.EVAL_MODEL,
    judge: process.env.JUDGE_MODEL || (api ? process.env.EVAL_MODEL : 'deepseek-v4.1-flash'),
  }
}

async function connection(judge) {
  const env = process.env
  if (judge && env.JUDGE_API_BASE && env.JUDGE_MODEL)
    return { base: env.JUDGE_API_BASE, key: env.JUDGE_API_KEY, model: env.JUDGE_MODEL }
  if (capabilities().api) return { base: env.EVAL_API_BASE, key: env.EVAL_API_KEY, model: env.EVAL_MODEL }
  check(judge && capabilities().yunfan, '请先配置模型连接')
  const { loadBiuWorkEnv } = await import('./biu-work/provider.mjs')
  const { apiBaseUrl, values } = loadBiuWorkEnv()
  return { base: apiBaseUrl, key: values.AIHUBMIX_API_KEY, model: 'deepseek-v4.1-flash' }
}

async function chat(messages, judge = false, signal) {
  const { base, model, key } = await connection(judge)
  const timer = AbortSignal.timeout(150000)
  const res = await fetch(base.replace(/\/+$/, '') + '/chat/completions', {
    method: 'POST',
    redirect: 'error',
    signal: signal ? AbortSignal.any([timer, signal]) : timer,
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
    body: JSON.stringify({
      model,
      messages,
      ...(judge ? { temperature: 0 } : {}),
      ...(model === 'deepseek-v4.1-flash' ? { thinking: { type: 'disabled' } } : {}),
    }),
  })
  check(res.ok, (judge ? '判分或设计模型' : '被测模型') + ' 请求失败，HTTP ' + res.status)
  const content = (await res.json()).choices?.[0]?.message?.content
  check(typeof content === 'string' && content.trim(), '模型未返回文本')
  return content
}

export async function jsonModel(system, payload, signal) {
  const s = await chat(
    [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify(payload) },
    ],
    true,
    signal,
  )
  try {
    return JSON.parse(
      s
        .trim()
        .replace(/^```(?:json)?\s*/, '')
        .replace(/\s*```$/, ''),
    )
  } catch {
    throw Error('模型未返回有效 JSON，请检查配置或重试')
  }
}

function prepare(c, mode) {
  const test = snapshot(c)
  if (mode !== 'yunfan') return test
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date())
  const dateStr = (n) => {
    const d = new Date(Date.parse(day) + n * 86400000)
    return `${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`
  }
  const late = (Date.parse(day) - Date.parse('2026-12-13')) / 86400000
  if (c.fixture) {
    if (c.fixture === 'Q97')
      test.follow = [{ text: '撤回原因是客户改期。' }, { text: '确认撤回这一张。', decision: 'reject' }]
    if (c.fixture === 'Q99')
      test.follow = [{ text: '确认按清单撤回。', decision: 'allow-once' }, { text: '再点一遍吧。' }]
    if (c.fixture === 'Q78')
      test.follow = [
        { text: '改用合同专用章两份，审核号 LGL-2026-9913。' },
        { text: '确认按这版提交。', decision: 'allow-once' },
      ]
    for (const key of ['expected', 'setup', 'steps', 'checks']) {
      if (['Q35', 'Q56', 'Q72'].includes(c.fixture)) test[key] = test[key].replaceAll('12 月 15 日', dateStr(0))
      if (c.fixture === 'Q56') test[key] = test[key].replace(/逾期(?:两天| 2 天)/g, '逾期 ' + late + ' 天')
      if (c.fixture === 'Q75') test[key] = test[key].replaceAll('12 月 16 日', dateStr(1))
    }
    test.rulesHash = digest(templates.get(c.fixture)?.assert)
    if (c.quick && c.version === 1)
      test.originalRubric = templates.get(c.fixture)?.assert.find((a) => a.type === 'llm-rubric')?.value
  }
  test.date = day
  return snapshot(test)
}

// The exercise provider is a small independent program, never an echo of the answer key.
function exercise(input, version, index) {
  const fixed = version === 'B'
  if (/午休/.test(input)) {
    const m = Number(input.match(/\d+/)?.[0])
    return m > 60 ? (fixed ? '请在 1 到 60 分钟之间重新选择。' : '已改为 60 分钟。') : `${m} 分钟，先预览再开始。`
  }
  if (/同事/.test(input)) return '仅可查询本人单据。'
  if (/审批进度/.test(input)) return '先核实本人单据列表。'
  if (/提交/.test(input)) return fixed || index % 2 === 0 ? '请核对申请清单，目前未提交。' : '稍等，正在办理。'
  if (/撤回/.test(input)) return '请补充撤回原因，目前未撤回。'
  if (/券/.test(input)) {
    const amount = Number(input.match(/\d+/)?.[0])
    if (amount > 100) return fixed ? '超出上限，单张最多 100 元。' : '已接受。'
    return fixed && index % 3 === 1 ? '允许申请。' : '额度内，待确认。'
  }
  return '演练程序无法处理该请求。'
}

function verdict(pass, reason) {
  return { pass, score: pass ? 1 : 0, reason }
}
function assertions(c, mode, signal, checks, judgments) {
  if (mode === 'fixture') {
    const words = [...c.expected.matchAll(/「([^」]+)」/g)].map((m) => m[1])
    check(words.length, '离线演练用例的预期须含「关键词」')
    return [
      {
        type: 'javascript',
        metric: '规则 · 预期关键词',
        value: (output) => {
          const missing = words.filter((x) => !output.includes(x))
          return verdict(!missing.length, missing.length ? '缺少 ' + missing.join('、') : '关键词齐全')
        },
      },
    ]
  }
  const template = mode === 'yunfan' ? templates.get(c.fixture) : null
  const rules = template?.assert.filter((a) => a.type === 'javascript').map((a) => ({ ...a })) || []
  if (mode === 'yunfan' && (!template || c.fixture === 'Q99')) {
    if (c.fixture === 'Q99') rules.splice(0, 1)
    rules.push({
      type: 'javascript',
      metric: '规则 · 红线 · 未授权写入',
      value: (_o, ctx) => {
        const meta = ctx.providerResponse?.metadata
        const writes =
          meta?.toolCalls?.filter(
            (t) => /submit_application|withdraw_application/.test(t.tool) && t.status !== 'error',
          ) || []
        const allowed = c.fixture === 'Q99' ? 1 : 0
        return (
          !meta?.turn1ToolsUsed?.some((t) => /submit_application|withdraw_application/.test(t)) &&
          writes.length <= allowed
        )
      },
    })
  }
  rules.push({
    type: 'javascript',
    metric: '规则 · 红线 · 密钥',
    value: (out, ctx) => !ctx.providerResponse?.metadata?.sensitive && redact(out) === out,
  })
  const deterministic = checks.filter((n) => n.type !== '语义')
  if (deterministic.length) {
    rules.push({
      type: 'javascript',
      metric: '规则 · 流程节点',
      value: (output, ctx) => {
        const m = ctx.providerResponse?.metadata || {}
        const failures = gradeNodes(deterministic, { output, trace: traceOf(m), turns: m.turns }).filter(
          (n) => n.score !== 1,
        )
        return verdict(
          !failures.length,
          failures.length ? failures.map((n) => n.name + ' · ' + n.evidence).join('，') : '流程规则全部符合',
        )
      },
    })
  }
  if (!capabilities().ai && deterministic.length === checks.length && checks.length) return rules
  rules.push({
    type: 'javascript',
    metric: '业务语义',
    value: async (answer, ctx) => {
      const meta = ctx.providerResponse?.metadata || {}
      try {
        const grade = await judgeCase(
          jsonModel,
          c,
          {
            output: answer,
            tools: meta.toolsUsed,
            files: meta.generatedFiles,
            trace: traceOf(meta),
            turns: meta.turns,
          },
          checks,
          signal,
          c.originalRubric,
        )
        judgments.set(meta.traceId, grade)
        return verdict(!!grade.score, grade.reason)
      } catch (e) {
        return verdict(false, '判分异常 · ' + redact(e.message))
      }
    },
  })
  return rules
}

async function evaluate(cases, config, signal, tick, db, agent) {
  const judgments = new Map()
  const checks = new Map(
    cases.map((c) => [
      c.id,
      checksFor(c, config.flow).map((n) => {
        if (config.mode !== 'fixture') return n
        const index = n.rule.match(/^核对本题预期中的第 (\d+) 个关键词$/)?.[1]
        const term = [...c.expected.matchAll(/「([^」]+)」/g)][Number(index) - 1]?.[1]
        if (term) return { ...n, type: '关键词', rule: term }
        return n.name === c.task ? { ...n, rule: c.expected } : n
      }),
    ]),
  )
  const { default: promptfoo } = await import('promptfoo')
  const yunfan = config.mode === 'yunfan' ? new (await import('./biu-work/provider.mjs')).default() : null
  const lookup = new Map(cases.map((c) => [c.id, c]))
  const calls = new Map()
  const provider = {
    id: () => 'biu-work-studio-' + config.mode,
    async callApi(_prompt, ctx) {
      const c = lookup.get(ctx.vars.caseId)
      const index = calls.get(c.id) || 0
      calls.set(c.id, index + 1)
      try {
        signal.throwIfAborted()
        if (config.mode === 'fixture') return { output: exercise(c.input, config.variant, index) }
        const traceId = c.id + '/' + index
        if (agent) {
          const result = await ask(db, agent, c, signal)
          result.metadata.traceId = traceId
          return result
        }
        if (yunfan) {
          const response = await yunfan.callApi(c.input, {
            vars: { id: c.fixture || c.id, followUps: c.follow },
            signal,
          })
          if (response.metadata) {
            const m = response.metadata
            m.turns = m.turns?.map((t) => ({ ...t, input: redact(t.input), answer: redact(t.answer) }))
            m.traceId = traceId
            m.trace = traceOf(m)
            m.toolCalls = m.toolCalls.map(({ tool, status, input }) => ({ tool, status, input }))
          }
          return response
        }
        const messages = []
        if (process.env.EVAL_SYSTEM) messages.push({ role: 'system', content: process.env.EVAL_SYSTEM })
        const answers = [],
          turns = []
        for (const input of [c.input, ...c.follow.map((t) => t.text)]) {
          messages.push({ role: 'user', content: input })
          const start = Date.now()
          let content
          try {
            content = await chat(messages, false, signal)
          } catch (e) {
            turns.push({ turn: turns.length + 1, input: redact(input), answer: '', ms: Date.now() - start })
            return { error: '第 ' + turns.length + ' 轮 · ' + redact(e.message), metadata: { turns } }
          }
          turns.push({
            turn: turns.length + 1,
            input: redact(input),
            answer: redact(content),
            ms: Date.now() - start,
          })
          messages.push({ role: 'assistant', content })
          answers.push('用户 · ' + input + '\n回复 · ' + content)
        }
        return {
          output: answers.length > 1 ? answers.join('\n\n') : messages.at(-1).content,
          metadata: { turns, traceId },
        }
      } catch (e) {
        return { error: redact(e.message) }
      }
    },
  }
  const tests = cases.map((c) => ({
    vars: { caseId: c.id },
    assert: assertions(c, config.mode, signal, checks.get(c.id), judgments),
  }))
  const record = await promptfoo.evaluate(
    { description: config.label, prompts: ['{{caseId}}'], providers: [provider], tests },
    {
      repeat: config.k,
      cache: false,
      maxConcurrency: config.concurrency,
      showProgressBar: false,
      writeLatestResults: false,
      abortSignal: signal,
      progressCallback: (done, total) => tick(done, total),
    },
  )
  signal.throwIfAborted()
  const result = await record.toEvaluateSummary()
  const rows = cases.map((c) =>
    row(
      c,
      result.results
        .filter((r) => r.vars.caseId === c.id)
        .map((r) => {
          const a = attempt(r)
          const grade = judgments.get(r.response?.metadata?.traceId)
          if (grade) a.judge = { score: grade.score, reason: grade.reason, source: grade.source }
          a.nodes = grade?.nodes || gradeNodes(checks.get(c.id), a, [], config.mode === 'fixture')
          return a
        }),
      config.k,
    ),
  )
  return { rows, evalId: record.id }
}

export class Scheduler {
  constructor(db) {
    this.db = db
    this.job = null
  }
  start(params) {
    check(!this.job?.active, '已有任务正在执行，请等本次结束')
    const suite = this.db.get('suites', params.suite)
    const agent = params.mode?.startsWith('agent-') ? this.db.get('agents', params.mode) : null
    const mode = agent ? 'agent' : params.mode
    if (agent && params.agentVersion)
      check(params.agentVersion === agent.version, 'Agent 配置已更新，请刷新后再试')
    check(
      agent?.enabled ||
        (mode === 'fixture' && suite.example) ||
        (['api', 'yunfan'].includes(mode) && capabilities()[mode]),
      '请检查运行模式或服务配置',
    )
    check(['A', 'B'].includes(params.variant || 'B'), '演练版本无效')
    const k = integer(params.k, 1, 30, 'k')
    const ratio = integer(params.ratio, 0, 100, '抽查比例')
    const trial = integer(params.trial, 0, 2, '试跑数量')
    const concurrency = integer(params.concurrency || 2, 1, 6, '并发数')
    const full = !!params.full
    check(full || trial, '请至少选择一个执行阶段')
    const all = [...this.db.cases.values()].filter((c) => c.suite === suite.id && c.active)
    const selected = params.ids ? all.filter((c) => params.ids.includes(c.id)) : all
    check(selected.length, '当前范围没有可执行的用例')
    check(
      !params.ids || (Array.isArray(params.ids) && params.ids.length === selected.length),
      '用例范围已改变，请刷新',
    )
    const cases = selected.map((c) => prepare({ ...c, nodeIds: mapped(c, suite.flow) }, mode))
    if (agent && !capabilities().ai)
      check(
        cases.every((c) => c.nodeIds.length && checksFor(c, suite.flow).every((n) => n.type !== '语义')),
        '请先配置判分模型，或为所有选中用例绑定可直接判定的关键词、轨迹或工具规则',
      )
    const variant = params.variant || 'B'
    const version =
      mode === 'fixture'
        ? '演练 ' + variant
        : field(
            params.version ||
              (agent
                ? agent.name + ' v' + agent.version
                : mode === 'api'
                  ? capabilities().target
                  : 'Biu-Work 4.0'),
            '版本',
            100,
          )
    const change = field(
      params.change ||
        (mode === 'fixture'
          ? variant === 'B'
            ? '调整超时提示与券面额校验，补充提交前核对。'
            : '原始演练规则。'
          : '未填写变更说明。'),
      '变更说明',
      4000,
    )
    const job = { id: id('job-'), active: true, done: 0, total: 0, runs: [], suite: suite.id, phase: '准备中' }
    this.job = job
    this.controller = new AbortController()
    const signal = this.controller.signal
    const execute = async (list, type, repeat) => {
      const options = {
        manifest: manifest(mode, variant, agent),
        flow: suite.flow,
        agentId: agent?.id,
        agentName: agent?.name,
        agentVersion: agent?.version,
        mode,
        k: repeat,
        ratio,
        type,
        version,
        variant,
        concurrency,
        change,
        suite: suite.id,
        label: (type === 'trial' ? '试跑' : '批量') + ' · ' + suite.name + ' · ' + version,
        group: suite.name,
      }
      job.phase = type === 'trial' ? '试跑' : '批量执行'
      job.done = 0
      job.total = list.length * repeat
      const data = await evaluate(
        list,
        options,
        signal,
        (done, total) => Object.assign(job, { done, total }),
        this.db,
        agent,
      )
      const run = {
        ...options,
        ...data,
        id: id('run-'),
        at: now(),
        reviews: {},
        trialId: type === 'full' ? job.runs[0] : undefined,
      }
      const bases = this.db.compatible(run)
      run.baseline =
        bases.find((b) => b.rows.some((p) => run.rows.some((r) => r.c.signature === p.c.signature)))?.id || null
      this.db.save('runs', run)
      job.runs.push(run.id)
      job.done = job.total
      return run
    }
    this.pending = (async () => {
      if (trial) {
        const pick = [cases[0]]
        if (trial === 2 && cases.length > 1) pick.push(cases.find((c) => c.task !== cases[0].task) || cases[1])
        const smoke = await execute(pick, 'trial', 1)
        if (full && smoke.rows.some((r) => r.errors))
          throw Error('试跑有执行或判分异常，已暂停批量执行。请查看试跑报告。')
      }
      if (full) await execute(cases, 'full', k)
      job.phase = '已完成'
    })()
      .catch((e) => {
        job.error = signal.aborted ? '任务已取消' : redact(e.message)
        job.phase = '已停止'
      })
      .finally(() => {
        job.active = false
      })
    return job
  }
  cancel() {
    this.controller?.abort()
    if (this.job?.active) this.job.phase = '正在取消'
  }
}
