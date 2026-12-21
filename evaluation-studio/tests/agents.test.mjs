import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createServer } from 'node:http'

const dir = mkdtempSync(join(tmpdir(), 'agent-suite-'))
process.env.STUDIO_DATA = dir
process.env.BIU_ROOT = dir
for (const k of ['EVAL_API_BASE', 'EVAL_MODEL', 'JUDGE_API_BASE', 'JUDGE_MODEL']) delete process.env[k]
const { studio } = await import('../server.mjs')
const { Library } = await import('../lib/store.mjs')
const { parseFlow, gradeNodes, matchNodes } = await import('../lib/flow.mjs')
const { ask } = await import('../lib/agents.mjs')
const db = new Library(dir)
const listen = async (s) => {
  s.listen(0, '127.0.0.1')
  await once(s, 'listening')
  return 'http://127.0.0.1:' + s.address().port
}
const work = studio(db)
const url = await listen(work)
let calls = 0,
  judges = 0,
  invalid = false
const sessions = []
const secret = 'private-test-token-1234'
const api = createServer(async (req, res) => {
  let raw = ''
  for await (const b of req) raw += b
  const d = JSON.parse(raw)
  res.setHeader('Content-Type', 'application/json')
  if (req.url === '/judge/chat/completions') {
    judges++
    const args = JSON.parse(d.messages[1].content)
    const grade = {
      pass: true,
      reason: '依据已提供的回复',
      nodes: invalid ? [] : args.nodes.map((n) => ({ id: n.id, score: 1, evidence: '已提供单据' })),
    }
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(grade) } }] }))
    return
  }
  if (req.headers.authorization !== 'Bearer ' + secret) {
    res.writeHead(401)
    res.end()
    return
  }
  calls++
  if (req.url === '/v1/chat/completions') {
    res.end(JSON.stringify({ choices: [{ message: { content: '单据正常' } }] }))
    return
  }
  sessions.push(d.sessionId)
  res.end(
    JSON.stringify({
      output: '查询成功，单据正常',
      trace: [
        { tool: 'whoami', status: 'completed', input: { v: secret }, result: '本人' },
        { node: '查单', score: 0, evidence: '没有明细' },
      ],
    }),
  )
})
const base = await listen(api)
test.after(() => {
  api.close()
  work.close()
  db.db.close()
  rmSync(dir, { recursive: true, force: true })
})
async function request(path, p, expected = 200) {
  const r = await fetch(
    url + '/api/' + path,
    p ? { method: 'POST', headers: { 'x-studio': '1' }, body: JSON.stringify(p) } : {},
  )
  const s = await r.text()
  assert.ok(!s.includes(secret))
  assert.equal(r.status, expected, s.slice(0, 190))
  return path.startsWith('download') ? s : JSON.parse(s)
}
const run = async (suite, mode, k = 1) => {
  const job = await request('execute', { mode, suite, trial: 0, full: true, k, ratio: 10 })
  let final
  for (let i = 0; i < 150; i++) {
    final = await request('status')
    if (!final.active) break
    await new Promise((r) => setTimeout(r, 70))
  }
  assert.equal(final.id, job.id)
  assert.equal(final.error, undefined)
  return request('run?id=' + final.runs[0])
}
const raw = {
  name: '查单机器人',
  protocol: 'http',
  url: base + '/invoke',
  key: secret,
  routes: '查单流程 | 核验身份 → 查单 → 回复\n拒绝 | 核验身份 → 拒绝代查',
  rules: '核验身份 | 工具 | whoami\n查单 | 轨迹\n回复 | 关键词 | 单据正常\n拒绝代查 | 语义 | 不泄露同事隐私',
}
test('路径可以共享节点，二值判断逐项取证，不用整题分补空', () => {
  const flow = parseFlow(raw.routes, raw.rules)
  assert.equal(flow.nodes.length, 4)
  assert.equal(matchNodes(flow, { task: '查单流程' }).length, 3)
  assert.throws(() => parseFlow('查单 → 查单'))
  assert.throws(() => parseFlow(raw.routes, '错节点 | 语义 | 命中'))
  const nodes = gradeNodes(flow.nodes, { output: '单据正常', trace: [{ tool: 'whoami', status: 'error' }] })
  assert.deepEqual(
    nodes.map((n) => n.score),
    [0, 0, 1, null],
  )
})
test('多人接入、隔离基线、加密存储、节点判分、复判及逐次反馈闭环', async () => {
  const probe = await request('agent-test', raw)
  assert.equal(probe.events, 2)
  assert.equal((await request('state')).agents.length, 0)
  const a = await request('agent', raw)
  const b = await request('agent', {
    ...raw,
    name: '聊天助手',
    protocol: 'chat',
    url: base + '/v1',
    model: 'local',
  })
  assert.equal((await request('state')).agents.length, 2)
  assert.ok(a.hasKey && !a.secret)
  assert.equal(statSync(join(dir, 'agents.key')).mode & 0o777, 0o600)
  assert.ok(!JSON.stringify(db.get('agents', a.id)).includes(secret))
  await request('agent', { ...a, key: '', url: base + '/changed' }, 400)
  await request('agent-test', { ...raw, name: '无效', url: 'https://name:pass@example.com' }, 400)
  const v2 = await request('agent', { ...a, key: '' })
  await request('agent', { ...a, key: '' }, 400)
  assert.equal(v2.version, 2)
  const res = await ask(
    db,
    db.get('agents', a.id),
    { id: 'q', input: '查单', follow: [{ text: '再看看' }] },
    AbortSignal.timeout(1000),
  )
  assert.equal(res.metadata.turns.length, 2)
  assert.equal(sessions.at(-1), sessions.at(-2))
  assert.equal(res.metadata.trace[2].turn, 2)
  const planned = await request('design', {
    mode: a.id,
    agentVersion: 2,
    method: 'local',
    name: '接入验证',
    prd: '## 查单流程\n- 查一下进度 => 返回单据',
    expand: false,
  })
  const suite = planned.suite
  const result = await run(suite, a.id, 2)
  assert.equal(result.agentId, a.id)
  assert.equal(result.rows[0].count, 0)
  assert.equal(result.nodeStats.failed, 2)
  assert.equal(result.rows[0].attempts[0].judge, undefined)
  assert.deepEqual(
    result.rows[0].attempts[0].nodes.map((n) => n.score),
    [1, 0, 1],
  )
  assert.notEqual(sessions.at(-1), sessions.at(-2))
  process.env.JUDGE_API_BASE = base + '/judge'
  process.env.JUDGE_MODEL = 'local'
  const c = result.rows[0].c
  const flows = (await request('suite?id=' + suite)).flow
  const nodeIds = flows.nodes.map((n) => n.id)
  await request('cases', { ids: [c.id], version: 1, nodeIds })
  await request('cases', { ids: [c.id], version: 2, nodeIds: ['bogus'] }, 400)
  const other = await run(suite, b.id, 2)
  assert.equal(other.baseline, null)
  assert.equal(other.rows[0].attempts[0].judge.score, 1)
  assert.equal(other.rows[0].attempts[0].ok, false)
  assert.deepEqual(
    other.rows[0].attempts[0].nodes.map((n) => n.score),
    [0, 0, 1, 1],
  )
  const graded = await run(suite, a.id, 2)
  assert.deepEqual(
    graded.rows[0].attempts[0].nodes.map((n) => n.score),
    [1, 0, 1, 1],
  )
  assert.equal(graded.rows[0].attempts[1].trace[0].tool, 'whoami')
  assert.ok(graded.bases.every((x) => x.id !== other.id))
  const p = {
    key: c.id,
    run: graded.id,
    index: 1,
    round: 'original',
    owner: '甲',
    vote: -1,
    note: '核对证据',
    correction: 0,
  }
  await request('feedback', p)
  await request('feedback', { ...p, owner: '乙', vote: 1 })
  const before = calls
  const newGrade = await request('regrade', p)
  assert.equal(calls, before)
  assert.equal(judges, 5)
  const round = newGrade.regrades[c.id + '@1'][0].id
  const voted = await request('feedback', { ...p, round, vote: 1 })
  assert.deepEqual([voted.nodeStats.up, voted.nodeStats.down], [2, 1])
  assert.equal(voted.stats.rate, graded.stats.rate)
  assert.equal(voted.rows[0].attempts[1].judge.score, 1)
  await request('feedback', { ...p, index: 0, round }, 400)
  await request('feedback', { ...p, owner: '乙', vote: 0 })
  const fresh = new Library(dir)
  assert.equal(Object.keys(fresh.get('runs', graded.id).votes).length, 2)
  fresh.db.close()
  await request('agent-toggle', { id: a.id, version: v2.version })
  await request('execute', { mode: a.id, suite, k: 1, trial: 1, ratio: 10 }, 400)
  assert.equal((await request('run?id=' + result.id)).rows[0].c.nodeIds.length, 3)
  invalid = true
  const incomplete = await run(suite, b.id)
  assert.equal(incomplete.rows[0].attempts[0].error, true)
  assert.equal(incomplete.rows[0].attempts[0].nodes.at(-1).score, null)
  await request('regrade', p, 400)
  invalid = false
  const html = await request('download?id=' + graded.id + '&type=html')
  const md = await request('download?id=' + graded.id)
  for (const report of [html, md]) {
    assert.match(report, /流程节点/)
    assert.match(report, /核对证据/)
  }
})
