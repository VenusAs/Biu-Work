import { enrich, mapped, yunfanFlow } from './flow.mjs'
import { profile } from './agents.mjs'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, existsSync, readFileSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'
import { attempt, digest, row, snapshot, summary, issues, check } from './core.mjs'

export const root = dirname(dirname(fileURLToPath(import.meta.url)))
function projectRoot() {
  if (process.env.BIU_ROOT) return resolve(process.env.BIU_ROOT)
  if (existsSync(join(root, 'promptfoo-eval'))) return root
  if (existsSync(join(root, '..', 'promptfoo-eval'))) return dirname(root)
  try {
    return dirname(
      execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim(),
    )
  } catch {
    return root
  }
}
export const project = projectRoot()
export const legacy = join(project, 'promptfoo-eval')
export const dataDir = resolve(process.env.STUDIO_DATA || join(root, '.data'))
export const dataset = join(project, '交付/Biu-Work-3.0-120题完整版/Biu-Work-3.0-120题-评测数据.json')
export const examplePDF = join(project, 'Biu-Work-4.0/小憩时光-PRD.pdf')
const read = (file) => readFileSync(file, 'utf8')
const parse = (file) => JSON.parse(read(file))
const configFiles = ['promptfooconfig.yaml', 'promptfooconfig-100.yaml'].map((f) => join(legacy, f))
export const templates = new Map(
  configFiles
    .filter(existsSync)
    .flatMap((f) => YAML.parse(read(f)).tests)
    .map((t) => [t.vars.id, t]),
)

const release = {
  'eval-100': ['分支与挑战 · 初始基线', '单轮对话，使用原 OA 环境。'],
  'eval-100-v2': ['分支与挑战 · 第二轮', '为 24 道题加入模拟数据与故障场景。'],
  'eval-100-v3': ['分支与挑战 · 第三轮', '增加错单拦截，调整审批临界值与授权边界。'],
  'eval-100-v4': [
    '分支与挑战 · 第四轮',
    '24 题改为多轮续聊，补充本地故障注入，校准相对日期。加入单号一致性检查、首轮禁止写入、审批阈值与费用复查规则。详见Biu-Work 4.0 发布评测报告。',
  ],
  'eval-20x3': ['快速回归 · 修复前', '20 题，每题执行 3 次。'],
  'eval-20x3-v2': ['快速回归 · 修复后', '更新工具参数约束、制度引用与否定语境判分，修正午休工具调用。'],
  'eval-20-v3': ['快速回归 · 单轮复测', '既有单轮快速回归记录。'],
  'eval-mock-29': ['模拟环境 · 专项验证', '对 29 道异常与模拟题进行验证。'],
}

function historicalRun(file, caseMap) {
  const name = file.slice(0, -5)
  const d = parse(join(legacy, 'output', file))
  const results = d.results?.results
  if (!Array.isArray(results) || !results.length || !d.evalId) return
  const groups = new Map()
  for (const r of results) {
    const key = r.vars?.id || (name === 'trial-result' ? '试跑原题' : '')
    if (!caseMap.has(key) && key !== '试跑原题') return
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(r)
  }
  const k = [...groups.values()][0].length
  const rows = [...groups].map(([key, rr]) => {
    const t = rr[0].testCase
    const c = snapshot(caseMap.get(key) || { id: key, task: '制度与权限', title: t.description, level: '黄金级' })
    c.input = rr[0].vars.query
    c.follow = JSON.parse(rr[0].vars.followUps || '[]')
    c.checks =
      t.assert
        ?.filter((a) => a.type === 'llm-rubric')
        .map((a) => a.value)
        .join('\n') || ''
    c.signature = digest([c.input, c.follow, t.assert])
    return row(c, rr.map(attempt), k)
  })
  const time = d.evalId.match(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/)?.[0]
  const group = /^eval-100(?:-v\d+)?$/.test(name)
    ? '分支与挑战'
    : name.startsWith('eval-20x3')
      ? '快速回归'
      : '其他'
  return {
    id: name,
    evalId: d.evalId,
    suite: 'yunfan',
    mode: 'history',
    type: release[name] ? 'full' : 'trial',
    group,
    label: release[name]?.[0] || '专项试跑 · ' + name,
    version: name,
    change: release[name]?.[1] || '原始试跑记录，无额外变更说明。',
    at: new Date(time + 'Z').toISOString(),
    k,
    rows,
    reviews: {},
    ratio: 10,
    baseline: name === 'eval-100-v4' ? 'eval-100' : null,
  }
}

export class Library {
  constructor(dir = dataDir) {
    mkdirSync(dir, { mode: 0o700, recursive: true })
    this.dir = dir
    this.agents = new Map()
    this.db = new DatabaseSync(join(dir, 'library.sqlite'))
    this.db.exec(
      'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS entries (kind TEXT,id TEXT, value TEXT NOT NULL, PRIMARY KEY(kind,id))',
    )
    this.suites = new Map()
    this.cases = new Map()
    this.runs = new Map()
    for (const r of this.db.prepare('SELECT * FROM entries').all()) this[r.kind].set(r.id, JSON.parse(r.value))
    this.warnings = []
  }
  save(kind, ...items) {
    const put = this.db.prepare('INSERT OR REPLACE INTO entries VALUES(?,?,?)')
    this.db.exec('BEGIN IMMEDIATE')
    try {
      for (const item of items) put.run(kind, item.id, JSON.stringify(item))
      this.db.exec('COMMIT')
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
    for (const item of items) this[kind].set(item.id, item)
  }
  get(kind, id) {
    check(this[kind].has(id), '找不到指定记录')
    return this[kind].get(id)
  }
  sorted() {
    return [...this.runs.values()].sort((a, b) => b.at.localeCompare(a.at))
  }
  compatible(run) {
    return this.sorted().filter(
      (b) =>
        b.at < run.at &&
        b.suite === run.suite &&
        b.k === run.k &&
        b.type === run.type &&
        b.mode === run.mode &&
        b.agentId === run.agentId &&
        b.rows.some((p) => run.rows.some((r) => p.c.id === r.c.id)),
    )
  }
  info() {
    const runs = this.sorted()
    const past = new Map()
    for (const run of runs)
      for (const r of run.rows) {
        if (!past.has(r.c.id))
          past.set(r.c.id, { last: r.stable ? '稳定通过' : r.passed ? '波动' : '未通过', failed: 0 })
        past.get(r.c.id).failed += r.attempts.length - r.count
      }
    return {
      agents: [...this.agents.values()].map(profile),
      suites: [...this.suites.values()].map(({ prd, ...s }) => s),
      cases: [...this.cases.values()].map((c) => ({
        id: c.id,
        suite: c.suite,
        task: c.task,
        nodeIds: mapped(c, this.suites.get(c.suite)?.flow),
        title: c.title,
        scenario: c.scenario,
        level: c.level,
        active: c.active,
        owner: c.owner,
        version: c.version,
        quick: c.quick,
        source: c.source,
        turns: 1 + (c.follow?.length || 0),
        parent: c.parent,
        fromRun: c.fromRun,
        tags: c.tags,
        ...past.get(c.id),
      })),
      runs: runs.map(summary),
      warnings: this.warnings,
    }
  }
  previousFailures(key) {
    return this.sorted().flatMap((run) => {
      const entry = run.rows.find((r) => r.c.id === key)
      if (!entry) return []
      const issue = issues(run).find((i) => i.id === key)
      return [{ run: run.id, label: run.label, at: run.at, k: run.k, count: entry.count, issue }]
    })
  }
  sync() {
    const data = existsSync(dataset) ? parse(dataset) : null
    if (data && !this.suites.has('yunfan')) {
      const cases = data.cases.map((c) => {
        const template = templates.get(c.id)
        return {
          id: c.id,
          suite: 'yunfan',
          task: c.topic,
          title: c.title,
          scenario: c.category,
          input: c.prompt,
          setup: c.setup,
          steps: c.steps,
          expected: c.end_state,
          checks: c.checks.map((a) => `[${a.level} · ${a.evidence}] ${a.criterion}`).join('\n'),
          level: c.group.replace('集', '级'),
          tags: c.rules,
          quick: c.quick,
          origin: c.origin,
          source: c.source_type + ' · ' + c.source_id,
          follow: JSON.parse(template?.vars.followUps || '[]'),
          branches: c.branches.map((b) => ({ id: b, ...data.branches[b] })),
          rules: c.rules.map((code) => Object.values(data.rules).find((r) => r.code === code)).filter(Boolean),
          rulesHash: digest(template?.assert),
          fixture: c.id,
          owner: '',
          version: 1,
          active: true,
          history: [],
        }
      })
      this.save('cases', ...cases)
      this.save('suites', {
        id: 'yunfan',
        name: 'Biu-Work',
        source: 'Biu-Work 3.0 · 120 题完整版',
        prd: Object.entries(data.flows)
          .map(([k, [n, d, , extra]]) => k + ' ' + n + '\n' + d + '\n' + extra)
          .join('\n\n'),
      })
    }
    for (const suite of this.suites.values()) {
      if (suite.flow) continue
      const tasks = [...new Set([...this.cases.values()].filter((c) => c.suite === suite.id).map((c) => c.task))]
      const flow =
        suite.id === 'yunfan' && data
          ? yunfanFlow(data)
          : {
              kind: 'tasks',
              nodes: tasks.map((name, i) => ({ id: 'T' + i, name, type: '语义', rule: '核验本题预期及检查点' })),
              paths: tasks.map((name, i) => ({
                id: 'P' + i,
                name,
                steps: [{ name, exits: ['T' + i], via: '结束' }],
              })),
            }
      this.save('suites', { ...suite, flow })
    }
    for (const old of this.runs.values()) {
      if (old.flow) continue
      const flow = this.suites.get(old.suite)?.flow
      if (!flow) continue
      const copy = { ...old, flow }
      if (old.mode === 'history' && existsSync(join(legacy, 'output', old.id + '.json'))) {
        try {
          const source = historicalRun(old.id + '.json', this.cases)
          if (source?.evalId === old.evalId) {
            for (const r of copy.rows) {
              const rr = source.rows.find((v) => v.c.id === r.c.id)
              if (!rr) continue
              for (const a of r.attempts) {
                const t = rr.attempts.find((x) => x.index === a.index)
                if (t && t.ok === a.ok && t.output === a.output)
                  Object.assign(a, { trace: t.trace, judge: t.judge, assertions: t.assertions })
              }
            }
          }
        } catch {
          this.warnings.push('历史证据未补全 ' + old.id)
        }
      }
      this.save('runs', enrich(copy, flow))
    }
    const out = join(legacy, 'output')
    if (!existsSync(out)) return
    this.warnings = []
    const imported = []
    for (const file of readdirSync(out).filter((f) => /^[\w-]+\.json$/.test(f))) {
      if (this.runs.has(file.slice(0, -5))) continue
      try {
        const run = historicalRun(file, this.cases)
        if (run) {
          run.flow = this.suites.get('yunfan')?.flow
          imported.push(enrich(run, run.flow))
        } else this.warnings.push(file + ' 未匹配原题，未自动导入')
      } catch (e) {
        this.warnings.push(file + ' 暂未导入，请检查格式或等待文件写完')
      }
    }
    for (const run of imported.sort((a, b) => a.at.localeCompare(b.at))) {
      const options = this.compatible(run).filter((b) => b.group === run.group)
      run.baseline = options.find((b) => b.id === run.baseline)?.id || options[0]?.id || null
      this.save('runs', run)
    }
  }
}
