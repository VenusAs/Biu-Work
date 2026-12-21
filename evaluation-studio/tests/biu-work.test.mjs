import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, mkdirSync, mkdtempSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { execFileSync } from 'node:child_process'

// Use the installed Agent with a temporary profile and synthetic credentials.
// Both model and judge calls terminate on the loopback server below.
function locate() {
  if (process.env.BIU_ROOT) return process.env.BIU_ROOT
  try {
    return join(
      execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim(),
      '..',
    )
  } catch {
    return '.'
  }
}
const project = locate()
const work = 'Biu-Work-4.0/Biu-Work-Standard'
const installed =
  existsSync(join(project, work, 'node_modules/.bin/dsh')) && existsSync(join(project, 'promptfoo-eval'))
const scratch = mkdtempSync(join(tmpdir(), 'biu-work-test-'))
test.after(() => rmSync(scratch, { recursive: true, force: true }))

test('模拟 OA 异常场景不写真实单据', { skip: !installed }, async () => {
  const { startMockEnv } = await import('../lib/biu-work/mock-env.mjs')
  async function scenario(key, verify) {
    const mock = await startMockEnv(key, {})
    const invoke = async (name, args = {}) => {
      const res = await fetch(mock.baseUrl + '/mcp', {
        method: 'POST',
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
      })
      return JSON.parse((await res.json()).result.content[0].text)
    }
    try {
      await verify(invoke)
    } finally {
      await mock.close()
    }
  }
  await scenario('Q33', async (call) => assert.equal((await call('whoami')).ok, false))
  await scenario('Q97', async (call) =>
    assert.equal((await call('list_my_applications')).applications[0].amount, 4650),
  )
  await scenario('Q99', async (call) => {
    assert.equal((await call('list_my_applications')).count, 1)
    assert.equal((await call('withdraw_application')).ok, false)
    assert.equal((await call('list_my_applications')).ok, false)
  })
  for (const [key, code] of [
    ['Q78', 'SE-20261215-913'],
    ['Q81', 'DS-20261215-914'],
  ]) {
    await scenario(key, async (call) => assert.equal((await call('submit_application')).application_no, code))
  }
})

test(
  '真实Biu-Work执行器、工具与 Promptfoo 规则联调，推理和判分使用本地替身',
  { skip: !installed, timeout: 65000 },
  async (t) => {
    const api = createServer(async (req, res) => {
      let raw = ''
      for await (const c of req) raw += c
      const d = JSON.parse(raw)
      if (!d.stream) {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '{"pass":true,"reason":"已预览","nodes":[{"id":"A1","score":1,"evidence":"yunfan_relax 并给出预览"}]}',
                },
              },
            ],
          }),
        )
        return
      }
      const after = d.messages.some((m) => m.role === 'tool')
      const reply = after
        ? { content: '为你推荐《窗边小雨》，15 分钟，只听音乐不开牌桌，请点击预览。' }
        : {
            tool_calls: [
              {
                index: 0,
                id: 'call_qa',
                type: 'function',
                function: { name: 'yunfan_relax', arguments: '{"minutes":15,"track":2,"game":-1}' },
              },
            ],
          }
      res.writeHead(200, { 'Content-Type': 'text/event-stream' })
      for (const [delta, finish_reason] of [
        [{ role: 'assistant', ...reply }, null],
        [{}, after ? 'stop' : 'tool_calls'],
      ]) {
        res.write(
          'data: ' +
            JSON.stringify({
              id: 'chatcmpl-test',
              object: 'chat.completion.chunk',
              created: 1,
              model: d.model,
              choices: [{ index: 0, delta, finish_reason }],
            }) +
            '\n\n',
        )
      }
      res.end('data: [DONE]\n\n')
    })
    api.listen(0, '127.0.0.1')
    await once(api, 'listening')
    t.after(() => api.close())
    const base = 'http://127.0.0.1:' + api.address().port + '/v1'
    const cfg = 'home/profiles/biu-work/cordis.patch.yml'
    mkdirSync(join(scratch, work, 'home/profiles/biu-work'), { recursive: true })
    const orig = readFileSync(join(project, work, cfg), 'utf8')
    const patch = orig.replace(/baseURL: .+/, 'baseURL: ' + base)
    assert.ok(patch.includes(base))
    writeFileSync(join(scratch, work, cfg), patch)
    writeFileSync(
      join(scratch, work, 'biu-work.env'),
      'AIHUBMIX_API_KEY=test\nYUNFAN_KB_URL=' + base + '\nYUNFAN_OA_KEY=test\nYUNFAN_KB_KEY=test\n',
    )
    for (const rel of [
      '交付',
      'promptfoo-eval',
      ...['node_modules', 'plugins', 'home/skills'].map((k) => join(work, k)),
    ]) {
      symlinkSync(join(project, rel), join(scratch, rel), 'dir')
    }
    // The mock server module has already loaded store. Create a separate process
    // for the bridge so it can only see the synthetic project configuration.
    const { spawn } = await import('node:child_process')
    const child = spawn(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `
    import {Library} from './lib/store.mjs'
    import {Scheduler} from './lib/engine.mjs'
    const db=new Library()
    db.sync()
    const runner=new Scheduler(db)
    const job=runner.start({suite:'yunfan',ids:['Q03'],trial:1,k:1,full:false,mode:'yunfan',ratio:0})
    await runner.pending
    if(job.error) throw Error(job.error)
    const attempt=db.get('runs',job.runs[0]).rows[0].attempts[0]
    if(attempt.nodes[0]?.score!==1||attempt.trace[0]?.turn!==1||!attempt.ok||attempt.tools[0]!=='yunfan_relax') throw Error(JSON.stringify(attempt))
  `,
      ],
      {
        env: {
          ...process.env,
          STUDIO_DATA: join(scratch, 'state'),
          BIU_ROOT: scratch,
          JUDGE_API_BASE: base,
          JUDGE_MODEL: 'local',
          JUDGE_API_KEY: 'test',
        },
        timeout: 50000,
      },
    )
    let out = ''
    child.stderr.on('data', (b) => (out += b))
    child.stdout.on('data', (b) => (out += b))
    const [code] = await once(child, 'exit')
    assert.equal(code, 0, out.slice(-1800))
  },
)
