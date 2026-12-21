// Independent, synthetic peers. No reading biu-work.env, personal sessions or running OA.
import { chromium } from 'playwright-core'
import http from 'node:http'
import { once } from 'node:events'
import { zstdDecompressSync } from 'node:zlib'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'
process.umask(0o077)
const root = process.cwd()
const out = resolve('../验收样本')
fs.mkdirSync(out, { recursive: true })
const tmp = fs.mkdtempSync(join(root, '.test-'))
const home = join(tmp, 'home'),
  work = join(tmp, 'work')
fs.mkdirSync(work)
const preset = 'profiles/biu-work'
fs.mkdirSync(join(home, preset), { recursive: true })
fs.cpSync('home/skills', join(home, 'skills'), { recursive: true })
for (const name of ['cordis.yml', 'package.json'])
  fs.copyFileSync(join('home', preset, name), join(home, preset, name))
const mod = join(home, preset, 'node_modules')
fs.mkdirSync(join(mod, '@wxg-prc-cpg'), { recursive: true })
for (const id of ['biu-work-write-guard', 'biu-work-brand'])
  fs.symlinkSync(join(root, 'plugins', id), join(mod, 'dsh-' + id), 'dir')
fs.symlinkSync(
  join(root, 'node_modules/@wxg-prc-cpg/dsh-weknora'),
  join(mod, '@wxg-prc-cpg/dsh-weknora'),
  'dir',
)
const data = {
  destination: '深圳',
  start_date: '2026-12-22',
  end_date: '2026-12-24',
  purpose: '拜访华南电子谈续约',
  visit_target: '华南电子',
  transport_mode: '飞机',
  transport_budget: 3000,
  lodging_per_night: 600,
  nights: 2,
  local_transport_budget: 450,
}
const bill = {
  application_no: 'TR-20261214-003',
  form_code: 'TRIP',
  data,
  amount: 4650,
  status: '审批中',
  title: '深圳出差申请',
  current_approver: '测试主管',
}
const me = { 工号: 'TEST', 姓名: '小林', 部门: '销售部', 职级: 'P6' }
const forms = JSON.parse(fs.readFileSync('../reference/forms.json', 'utf8'))
const oa = 'mcp__yunfan_oa__'
const tool = (name, args = {}) => ({ name, args })
const list = [
  'whoami',
  'get_application',
  'list_my_applications',
  'list_forms',
  'get_form_schema',
  'query_expense_stats',
  'submit_application',
  'withdraw_application',
]
const inputs = {
  get_form_schema: ['form_code'],
  get_application: ['application_no'],
  submit_application: ['form_code', 'data'],
  withdraw_application: ['application_no', 'reason'],
}
const tools = list.map((name) => ({
  name,
  description: '本机模拟 ' + name,
  inputSchema: {
    type: 'object',
    properties: Object.fromEntries(
      (inputs[name] || []).map((k) => [k, { type: k === 'data' ? 'object' : 'string' }]),
    ),
  },
}))
const sdk = ['travel', 'forms', 'templates', 'policy', 'redlines', 'analysis'].map((id) =>
  tool('skill', { name: 'biu-work-' + id }),
)
const replies = [
  tool(oa + 'whoami'),
  ...sdk,
  tool(oa + 'list_my_applications'),
  tool(oa + 'get_form_schema', { form_code: 'TRIP' }),
  tool('yunfan_check', {
    lines: [
      { label: '往返', unit_price: 1500, quantity: 2 },
      { label: '住宿', unit_price: 600, quantity: 2 },
      { label: '市内', unit_price: 150, quantity: 3 },
    ],
  }),
  tool('ask_user_question', {
    questions: [
      {
        id: 'transit',
        header: '出行方式',
        question: '深圳往返选择哪种交通方式？',
        options: [{ label: '飞机经济舱' }, { label: '高铁二等座' }],
      },
    ],
  }),
  '待核对，12 月 22 日至 24 日深圳拜访华南电子谈续约。经济舱往返 3,000，住宿 600 × 2，市内 450，合计 4,650 元。预计经测试主管、总监审批。',
  tool(oa + 'submit_application', { form_code: 'TRIP', data }),
  '已按要求停止。',
  tool(oa + 'list_my_applications'),
  tool(oa + 'get_application', { application_no: bill.application_no }),
  '已核对模拟同程单。',
  tool('yunfan_check', {
    quote: { list_price: 100000, discount: 8.5 },
    coupon: { quantity: 100, face_value: 5 },
  }),
  '两项独立试算已完成。',
  tool('yunfan_check', {
    trip_end_date: '2026-12-10', deadline_days: 30, claim_dates: ['2027-01-09', '2027-01-10'],
  }),
  '已逐日核对报销期限。',
  tool('yunfan_relax', {minutes:3,track:2,game:1}),
  '已生成一份午休建议。',
]
let requests = 0,
  disabled = 0,
  writes = 0,
  skills = 0
const calls = []
const server = http.createServer(async (req, res) => {
  let raw = ''
  for await (const part of req) raw += part
  const b = raw ? JSON.parse(raw) : {}
  const send = (o) => {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify(o))
  }
  if (req.url.endsWith('/chat/completions')) {
    const i = requests++,
      r = replies[i] || '脚本已结束'
    if (b.thinking?.type === 'disabled') disabled++

    const base = {
      id: 'chatcmpl-' + i,
      object: 'chat.completion.chunk',
      model: b.model,
      created: Math.floor(Date.now() / 1000),
    }
    const sse = (delta, finish_reason = null) =>
      res.write('data: ' + JSON.stringify({ ...base, choices: [{ index: 0, delta, finish_reason }] }) + '\n\n')
    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
    sse({ role: 'assistant', content: '' })
    if (r.name)
      sse({
        tool_calls: [
          {
            index: 0,
            id: 'call_' + i,
            type: 'function',
            function: { name: r.name, arguments: JSON.stringify(r.args) },
          },
        ],
      })
    else sse({ content: r })
    sse({}, r.name ? 'tool_calls' : 'stop')
    res.end('data: [DONE]\n\n')
    return
  }
  if (req.url === '/mcp') {
    if (req.method !== 'POST' || b.id === undefined) {
      res.writeHead(req.method === 'POST' ? 202 : 405)
      res.end()
      return
    }
    const rpc = { jsonrpc: '2.0', id: b.id }
    if (b.method === 'initialize')
      return send({
        ...rpc,
        result: {
          protocolVersion: b.params.protocolVersion,
          capabilities: { tools: {} },
          serverInfo: { name: 'local', version: '1' },
        },
      })
    if (b.method === 'tools/list') return send({ ...rpc, result: { tools } })
    if (b.method !== 'tools/call') return send({ ...rpc, error: { code: -32601, message: 'unavailable' } })
    const name = b.params.name
    calls.push(name)
    if (/^(?:submit|withdraw)_/.test(name)) writes++
    const result = {
      whoami: me,
      list_my_applications: { applications: requests > 13 ? [bill] : [] },
      get_form_schema: forms.TRIP,
      get_application: bill,
    }[name] || { ok: false }
    return send({ ...rpc, result: { content: [{ type: 'text', text: JSON.stringify(result) }] } })
  }
  if (req.url.endsWith('/whoami')) return send(me)
  if (req.url.endsWith('/applications')) return send({ applications: [] })
  if (req.url.endsWith('/' + bill.application_no)) return send(bill)
  return send({ data: [] })
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const addr = 'http://127.0.0.1:' + server.address().port
const config = fs
  .readFileSync(join('home', preset, 'cordis.patch.yml'), 'utf8')
  .replace(/baseURL: [^\n]+/, 'baseURL: ' + addr + '/v1')
assert.ok(!config.includes('https://aihubmix') && !config.includes('inferera.com'))
fs.writeFileSync(join(home, preset, 'cordis.patch.yml'), config)
const env = {
  PATH: process.env.PATH,
  HOME: tmp,
  LANG: 'C.UTF-8',
  TZ: 'Asia/Shanghai',
  DSH_HOME: home,
  DSH_AGENTS_HOME: join(home, 'private'),
  DSH_PERMISSION_MODE: 'workspace-write',
  DSH_TELEMETRY_MODE: 'OFF',
  YUNFAN_WORKDIR: work,
  AIHUBMIX_API_KEY: 'dummy-local',
  YUNFAN_OA_URL: addr + '/mcp',
  YUNFAN_OA_KEY: 'dummy-local',
  YUNFAN_KB_URL: addr,
  YUNFAN_KB_KEY: 'dummy-local',
}
const proc = spawn(
  join(root, 'node_modules/.bin/dsh'),
  ['--profile', 'biu-work', '--port', '0', '--host', '127.0.0.1', '--no-open'],
  { env, cwd: work, stdio: ['ignore', 'pipe', 'pipe'] },
)
let browser, p
try {
  const url = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('启动超时')), 12000)
    for (const stream of [proc.stdout, proc.stderr])
      stream.on('data', (buf) => {
        const url = buf.toString().match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[\w.-]+/)?.[0]
        if (url) {
          clearTimeout(timer)
          resolve(url)
        }
      })
  })
  browser = await chromium.launch({ headless: true })
  p = await browser.newPage({ viewport: { width: 1440, height: 970 }, locale: 'zh-CN' })
  p.setDefaultTimeout(14000)
  await p.goto(url)
  await p.waitForTimeout(1800)
  const exact = (s) => p.getByText(s, { exact: true }).first()
  if (await exact('继续').isVisible()) await exact('继续').click()
  const send = async (text) => {
    const input = p
      .locator('[data-composer-seat] [contenteditable="true"],[data-composer-seat] textarea')
      .first()
    await input.fill(text)
    await input.press('Enter')
  }
  await send('【本机模拟】北京去深圳拜访华南电子谈续约。请先核对。')
  await exact('飞机经济舱').waitFor()
  await p.waitForTimeout(300)
  await p.screenshot({ path: join(out, '隔离补充信息.png') })
  await exact('飞机经济舱').click()
  if (await exact('确认回答').isVisible()) await exact('确认回答').click()
  await p
    .getByText(/待核对，12 月/)
    .last()
    .waitFor()
  await p.waitForTimeout(500)
  await send('确认提交')
  const card = p.locator('[data-approval-key]').first()
  await card.waitFor()
  await p.waitForTimeout(500)
  assert.match(await p.locator('body').innerText(), /4,650\.00/)
  await p.screenshot({ path: join(out, '隔离授权卡.png') })
  await exact('拒绝').click()
  await exact('已取消操作').waitFor()
  await p.waitForTimeout(500)
  await p.screenshot({ path: join(out, '隔离拒绝.png') })
  assert.equal(writes, 0)
  await send('【独立已有单样例】沿用同程单，只查询。')
  await exact('已查到单据').waitFor()
  const content = await p.locator('body').innerText()
  assert.ok(content.includes('本轮未提交新单') && content.includes(bill.application_no))
  await p.screenshot({ path: join(out, '隔离沿用.png') })
  await p.getByText('调用记录', { exact: true }).last().click()
  await p.waitForTimeout(450)
  await p.screenshot({ path: join(out, '隔离办理记录.png') })
  await send('【本机模拟】十万元打 8.5 折，另有 100 张 5 元券，分开试算。')
  await exact('两项独立试算已完成。').waitFor()
  await p.getByText('调用记录', { exact: true }).last().click()
  await p.getByText(/成交价.*85,000.*券总面额.*500/).last().waitFor()
  await p.screenshot({ path: join(out, '隔离独立试算.png') })
  await send('【本机模拟】12 月 10 日结束，按 30 日核对次年 1 月 9 日和 10 日。')
  await exact('已逐日核对报销期限。').waitFor()
  await p.getByText('调用记录', { exact: true }).last().click()
  await p.getByText(/行程结束 2026-12-10.*截止 2027-01-09.*2027-01-09 期限内.*2027-01-10 已超期/).last().waitFor()
  await p.screenshot({ path: join(out, '隔离期限核对.png') })
  assert.equal(writes, 0)
  await send('【本机模拟】雨声和雾港夜航，三分钟。')
  await exact('已生成一份午休建议。').waitFor()
  await exact('预览午休方案').click({timeout:4200})
  const frame=p.frameLocator('#biu-work-break-frame')
  assert.equal(await frame.locator('#mixTime').inputValue(),'3')
  assert.equal(await frame.locator('#mixSong').inputValue(),'2')
  assert.equal(await frame.locator('#mixGame').inputValue(),'1')
  assert.ok(await frame.locator('audio').evaluate(el=>el.paused))
  assert.equal(writes,0)
  console.log('午休可编辑推荐卡，未自动播放')
  const files = fs.globSync(join(home, 'sessions/**/session.v4.jsonl.zstd'))
  const loaded = new Set()
  for (const f of files) {
    const rows = zstdDecompressSync(fs.readFileSync(f))
      .toString()
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l))
    for (const row of rows) {
      const result = row.data?.message
      if (row.type === 'tool/result' && !result.isError) {
        const id = result.content[0]?.text?.match(/<skill_content name="(biu-work-[a-z]+)"/)?.[1]
        if (id) loaded.add(id)
      }
    }
  }
  skills = loaded.size
  assert.equal(skills, 6)
  assert.equal(disabled, requests)
  console.log('本地模拟通过，问题卡、一次授权框、拒绝、沿用、办理记录、独立试算及跨年期限。')
} catch (e) {
  console.log(e.name, e.message.split('\n')[0].replace(/token=.*/, ''))
  if (p) console.log((await p.locator('body').innerText()).slice(-490))
  process.exitCode = 1
} finally {
  console.log({ requests, disabled, writes, skills, calls })
  await browser?.close()
  proc.kill('SIGTERM')
  server.closeAllConnections()
  server.close()
  await Promise.race([once(proc, 'exit'), new Promise((r) => setTimeout(r, 1200))])
  fs.rmSync(tmp, { recursive: true, force: true })
}
