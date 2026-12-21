import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { report, row, sample, stats, issues, snapshot, compare, redact } from '../lib/core.mjs'

const dir = mkdtempSync(join(tmpdir(), 'eval-studio-'))
process.env.STUDIO_DATA = dir
const { Library, dataset, examplePDF, templates, legacy } = await import('../lib/store.mjs')
const { samplePRD, parseLocal, design, pdfText, reuse } = await import('../lib/design.mjs')
const { Scheduler, jsonModel } = await import('../lib/engine.mjs')
const { markdown } = await import('../lib/report.mjs')
const { studio } = await import('../server.mjs')
const db = new Library()
test.after(() => {
  db.db.close()
  rmSync(dir, { recursive: true, force: true })
})

function result(id, bits, extra = {}) {
  const c = snapshot({ id, task: '任务一', level: '必过级', title: '测试', input: id, ...extra })
  return row(
    c,
    [...bits].map((b, index) => ({ index, ok: b === '1', reason: '失败', failed: [], error: b === 'E' })),
    bits.length,
  )
}

test('pass@k、稳定通过、异常和漏掉的尝试不能混在一起', () => {
  const rows = [result('X', '011'), result('Y', '0E0'), result('Z', '111')]
  const s = stats(rows)
  assert.equal(s.pass, 2)
  assert.equal(s.first, 1 / 3)
  assert.equal(s.consistency, 1 / 3)
  assert.equal(s.perAttempt, 5 / 9)
  assert.equal(s.requiredFail, 2)
  assert.equal(s.errors, 1)
  assert.throws(() => row(rows[0].c, rows[0].attempts.slice(1), 3), /不完整/)
  assert.throws(() => row(rows[0].c, Array(3).fill(rows[0].attempts[0]), 3), /不完整/)
  assert.equal(issues({ rows, reviews: {} }).length, 2)
  assert.equal(issues({ rows, reviews: { Z: { decision: '问题' } } }).length, 3)
  assert.ok(!redact('sk-12345678901234').includes('123456'))
})
test('抽样向上取整、重复可复现、扩大比例保留原样本', () => {
  const run = { id: 's', ratio: 10, rows: Array.from({ length: 13 }, (_, i) => result('c' + i, '11')) }
  assert.equal(sample(run).length, 2)
  assert.deepEqual(sample(run), sample({ ...run, rows: run.rows.toReversed() }))
  const more = sample({ ...run, ratio: 20 })
  assert.equal(more.length, 3)
  assert.deepEqual(more.slice(0, 2), sample(run))
})
test('只比较同一 k 的共同用例，单列新增、未测与改题', () => {
  const a = { id: 'a', k: 1, rows: [result('X', '0'), result('Y', '1'), result('Z', '0'), result('D', '1')] }
  const b = {
    id: 'b',
    k: 1,
    rows: [result('X', '1'), result('Y', '0'), result('Z', '1', { input: '变了' }), result('N', '1')],
  }
  const diff = compare(b, a)
  assert.equal(diff.n, 2)
  assert.equal(diff.delta, 0)
  assert.deepEqual(
    [diff.added, diff.removed, diff.changed, diff.improved, diff.regressed],
    [['N'], ['D'], ['Z'], ['X'], ['Y']],
  )
  assert.throws(() => compare({ ...b, k: 3 }, a), /基线/)
})
test('PRD 拆分主路径、越界值、表格、引文和防重复', async () => {
  const items = parseLocal('## 预约\n设置 5 分钟 => 允许 1 至 60 分钟', '需求')
  assert.equal(items.length, 5)
  assert.equal(items.filter((c) => c.level === '必过级').length, 2)
  const table = parseLocal('|任务|操作|预期结果|\n|---|---|---|\n|提交|提交申请|未经授权不得提交|', '验收')
  assert.equal(table[0].task, '提交')
  assert.equal(table[0].level, '必过级')
  assert.equal(table[1].input.includes('取消'), true)
  const { cases } = await design(db, { name: '测试', prd: '申请 => 需确认\n申请 => 需确认' })
  assert.equal(cases.length, 1)
  assert.ok(cases[0].source)
})
test('本项目 PDF 表格按列提取，不把预期拼到输入里', { skip: !existsSync(examplePDF) }, async () => {
  const parsed = await pdfText(readFileSync(examplePDF))
  const rows = parseLocal(parsed.acceptance, '试题', false)
  const c = rows.find((x) => x.title.startsWith('C09'))
  assert.ok(rows.length >= 16)
  assert.match(c.expected, /无效值不启动/)
  assert.doesNotMatch(c.input, /无效值不启动/)
})
test(
  '只读导入，原始 100 题两版及 20×3 一致',
  { skip: !existsSync(dataset) || templates.size !== 120 },
  async () => {
    // 原始回答不随源码分发。缺少本地报告时，用题号和每次的通过标记重建测试输入。
    const scores = JSON.parse(readFileSync(new URL('./history-scores.json', import.meta.url), 'utf8'))
    let out = join(legacy, 'output')
    if (!Object.keys(scores).every((name) => existsSync(join(out, name + '.json')))) {
      out = mkdtempSync(join(dir, 'history-'))
      for (const [name, { at, scores: byCase }] of Object.entries(scores)) {
        const results = Object.entries(byCase).flatMap(([id, bits]) =>
          [...bits].map((bit, repeatIndex) => ({
            vars: { id, query: id }, testCase: {}, repeatIndex, success: bit === '1',
          })),
        )
        writeFileSync(join(out, name + '.json'), JSON.stringify({ evalId: at, results: { results } }))
      }
    }
    db.sync(out)
    db.sync(out)
    assert.equal([...db.cases.values()].filter((c) => c.suite === 'yunfan').length, 120)
    assert.equal(db.warnings.length, 0)
    const a = db.get('runs', 'eval-100-v4')
    const b = db.get('runs', 'eval-100')
    const r = report(a, b)
    assert.equal(r.stats.pass, 87)
    assert.equal(r.issues.length, 13)
    assert.equal(r.comparison.improved.length, 44)
    assert.equal(r.comparison.regressed.length, 8)
    assert.match(markdown(r, 'Biu-Work'), /\+36.0 个百分点/)
    const quick = stats(db.get('runs', 'eval-20x3-v2').rows)
    assert.deepEqual([quick.pass, quick.stable, quick.attempts, quick.allOK], [19, 16, 60, 54])
    const { suite } = await design(db, { name: '新项目', prd: '帮我查单据 => 禁止展示他人内容' })
    const ref = suite.references[0]
    const c = reuse(db, suite.id, ref.id)
    assert.equal(c.parent, ref.id)
    assert.throws(() => reuse(db, suite.id, ref.id), /已.*加入/)
  },
)
test('Promptfoo SDK 分开试跑与全量，两版对比，报告不受后续编辑影响', async () => {
  const { suite, cases } = await design(db, { name: '演练', prd: samplePRD, expand: true })
  const scheduler = new Scheduler(db)
  const params = { suite: suite.id, mode: 'fixture', trial: 2, full: true, k: 3, ratio: 20 }
  assert.throws(() => scheduler.start({ ...params, k: 0 }), /整数/)
  assert.throws(() => scheduler.start({ ...params, ratio: 101 }), /整数/)
  for (const variant of ['A', 'B']) {
    const job = scheduler.start({ ...params, variant })
    assert.throws(() => scheduler.start(params), /正在执行/)
    await scheduler.pending
    assert.equal(job.error, undefined)
    assert.equal(job.runs.length, 2)
    const trial = db.get('runs', job.runs[0])
    assert.equal(stats(trial.rows).attempts, 2)
    const last = db.get('runs', job.runs[1])
    assert.equal(stats(last.rows).attempts, 24)
    assert.equal(sample(last).length, 2)
    assert.ok(last.evalId)
    if (variant === 'B') {
      const r = report(last, db.get('runs', last.baseline))
      assert.equal(r.comparison.delta, 0.25)
      assert.deepEqual(r.comparison.configChanges, ['演练程序　A → B'])
      assert.equal(r.tasks.length, 4)
      assert.equal(r.stats.stable, 7)
      db.save('cases', { ...cases[0], input: '改题' })
      assert.notEqual(last.rows[0].c.input, '改题')
    }
  }
})

test('本地兼容接口验证模型设计、多轮上下文、判分和错误停跑', async (t) => {
  const calls = []
  let broken = false
  const server = createServer(async (req, res) => {
    let body = ''
    for await (const b of req) body += b
    const { messages } = JSON.parse(body)
    calls.push(messages)
    if (broken) {
      res.writeHead(503)
      res.end()
      return
    }
    let content = '好的'
    if (messages[0].role === 'system') {
      content = messages[0].content.includes('设计师')
        ? JSON.stringify({
            cases: [
              {
                task: '任务一',
                input: '第一轮',
                title: '续聊',
                expected: '好的',
                follow: ['再问一次'],
                source: '确认',
              },
            ],
          })
        : '{"pass":true,"reason":"符合预期"}'
    }
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ choices: [{ message: { content } }] }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  process.env.EVAL_API_BASE = 'http://127.0.0.1:' + server.address().port
  process.env.EVAL_MODEL = 'local-stub'
  process.env.JUDGE_API_BASE = process.env.EVAL_API_BASE
  process.env.JUDGE_MODEL = 'local-stub'
  process.env.JUDGE_API_KEY = process.env.EVAL_API_KEY = 'test'
  delete process.env.EVAL_SYSTEM
  const { suite } = await design(db, { name: '端到端', prd: '确认', method: 'ai' }, jsonModel)
  const sched = new Scheduler(db)
  const params = { mode: 'api', suite: suite.id, trial: 1, full: true, k: 2, ratio: 0 }
  const job = sched.start(params)
  await sched.pending
  assert.equal(job.error, undefined)
  assert.equal(calls.filter((m) => m.length === 3).length, 3)
  assert.equal(db.get('runs', job.runs[1]).rows[0].count, 2)
  broken = true
  const failure = sched.start(params)
  await sched.pending
  assert.equal(failure.runs.length, 1)
  assert.match(failure.error, /暂停/)
})

test('复核写回、补题、去重、持久化和跨域限制', async (t) => {
  const app = studio(db)
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  t.after(() => app.close())
  const url = 'http://127.0.0.1:' + app.address().port + '/api/'
  const post = (path, body, headers = {}) =>
    fetch(url + path, { method: 'POST', headers: { 'X-Studio': '1', ...headers }, body: JSON.stringify(body) })
  const run = db.sorted().find((r) => r.mode === 'fixture' && r.type === 'full')
  const key = run.rows[0].c.id
  const input = {
    run: run.id,
    ratio: 10,
    review: { key, decision: '问题', note: '人工发现', owner: '质量组', status: '待跟进' },
  }
  assert.equal((await post('review', input, { Origin: 'https://example.invalid' })).status, 400)
  const d = await (await post('review', input)).json()
  assert.equal(d.sampleCount, 1)
  assert.equal(d.reviews[key].decision, '问题')
  const params = { run: run.id, key }
  const fields = await (await post('propose', params)).json()
  const fresh = await (await post('adopt', { ...params, fields })).json()
  assert.equal(fresh.parent, key)
  assert.equal(fresh.level, '错题级')
  assert.equal((await post('adopt', { ...params, fields })).status, 400)
  const drafts = await (await post('regression', params)).json()
  assert.ok(drafts.length)
  assert.ok(!drafts.some((c) => c.parent === key))
  const keys = drafts.map((c) => c.parent)
  const adopted = await (await post('regression', { ...params, keys })).json()
  assert.equal(adopted.count, keys.length)
  assert.equal((await post('regression', { ...params, keys })).status, 400)
  const page = await (await fetch(url + 'download?type=html&id=' + run.id)).text()
  assert.match(page, /逐题明细/)
  assert.match(page, /人工发现/)
  const reopen = new Library()
  assert.equal(reopen.get('cases', fresh.id).parent, key)
  assert.equal(reopen.get('runs', run.id).reviews[key].note, '人工发现')
  reopen.db.close()
})
