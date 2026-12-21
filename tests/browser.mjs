import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'
import { prepare, dsh } from '../src/profile.mjs'
const output = '验收样本'
const base = resolve(output, '隔离环境')
const cwd = join(base, '办公区')
const env = prepare(base)
for (const k of ['YUNFAN_OA_KEY', 'AIHUBMIX_API_KEY', 'YUNFAN_KB_KEY', 'YUNFAN_OA_URL', 'YUNFAN_KB_URL'])
  delete env[k]
Object.assign(env, {
  YUNFAN_ACCOUNT: 'test',
  YUNFAN_ROOT: cwd,
  DSH_AGENTS_HOME: join(base, 'home', 'private'),
  DSH_PERMISSION_MODE: 'workspace-write',
})
delete env.DSH_BUNDLED_SKILL_DIR
mkdirSync(output, { recursive: true })
const files = process.argv.includes('--files')
const overLimit = process.argv.includes('--over-limit')
const expense = overLimit || process.argv.includes('--expense')
const withdraw = process.argv.includes('--withdraw')
const status = process.argv.includes('--status')
const peers =
  status || withdraw || expense || files || process.argv.includes('--flow')
    ? await (
        await import('./loopback.mjs')
      ).localPeers(
        env,
        process.cwd() + '/' + output,
        withdraw ? 'withdraw' : status ? 'status' : files ? 'files' : expense ? 'expense' : 'flow',
      )
    : null
const child = spawn(
  dsh,
  [
    '--profile',
    'biu-work',
    ...(peers ? ['--patch', peers.patch] : []),
    '--host',
    '127.0.0.1',
    '--port',
    '0',
    '--no-open',
  ],
  { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] },
)
let browser
try {
  const url = await new Promise((resolve, reject) => {
    let log = ''
    const timer = setTimeout(() => reject(Error('无法启动预览')), 24000)
    for (const stream of [child.stdout, child.stderr])
      stream.on('data', (chunk) => {
        log += chunk.toString()
        const match = log.match(/http:\/\/127\.0\.0\.1:\d+\/\?token=[\w.-]+/)
        if (match) {
          clearTimeout(timer)
          resolve(match[0])
        }
        console.log(
          chunk
            .toString()
            .replace(/token=[\w.-]+/g, '***')
            .slice(0, 600),
        )
      })
    child.once('exit', () => {
      clearTimeout(timer)
      reject(Error('预览已退出'))
    })
  })
  if (peers) {
    const { checkOA, checkKB } = await import('../src/check-online.mjs')
    console.log('本地只读检查', await checkOA(env), await checkKB(env))
  }
  browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1200, height: 760 }, locale: 'zh-CN' })
  page.setDefaultTimeout(5000)
  page.on('pageerror', (err) => console.log('UI', err.message.slice(0, 150)))
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type()))
      console.log(
        msg.type(),
        msg
          .text()
          .replace(/token=[\w.-]+/g, '***')
          .slice(0, 140),
      )
  })
  await page.goto(url)
  await page.waitForTimeout(2500)
  const cont = page.getByText('继续', { exact: true })
  if (await cont.count()) await cont.first().click()
  const later = page.getByText('稍后配置', { exact: true })
  if (await later.count()) await later.first().click()
  await page.waitForTimeout(850)
  console.log((await page.locator('body').innerText()).slice(0, 500))

  if (!peers) await page.screenshot({ path: output + '/首页.png' })
  assert.equal(await page.locator('.yf-grid button').count(), 6)
  await page.getByRole('button', { name: '查制度', exact: true }).click()
  await page.waitForTimeout(300)
  const draft = await page
    .locator('[data-composer-seat] [contenteditable="true"],[data-composer-seat] textarea')
    .first()
    .evaluate((x) => x.value || x.innerText)
  assert.match(draft, /上海/)
  if (peers) {
    const editor = page
      .locator('[data-composer-seat] [contenteditable="true"],[data-composer-seat] textarea')
      .first()
    await editor.fill(
      withdraw
        ? '【离线联调】我的在审测试报销票据需要更正，帮我撤回。'
        : overLimit
          ? '【离线联调】上海住宿两晚 1800 元，无超标审批，按原值核对。'
          : status
            ? '【离线联调】我的报销单现在到谁了？'
            : expense
              ? '【离线联调】上海住宿两晚，共 1,180 元。'
              : files
                ? '【离线联调】用实际 OA 统计生成 2026Q3 单页汇报。'
                : '【离线联调】下周二到周四从北京飞深圳，按制度审核申请草稿。',
    )
    await editor.press('Enter')
    try {
      if (withdraw) {
        await page
          .getByText(/待核对 · 撤回申请/)
          .first()
          .waitFor({ timeout: 12000 })
        const t = await page.locator('body').innerText()
        for (const v of ['测试报销的票据需要更正', '2,730 元', '审批中', '核对编号']) assert.ok(t.includes(v))
        await editor.fill('确认撤回')
        await editor.press('Enter')
        await page.locator('[data-approval-key]').waitFor({ timeout: 12000 })
        assert.equal(peers.report.writes, 0)
        assert.deepEqual(peers.report.errors, [])
        await page.screenshot({ path: output + '/离线撤回授权.png' })
        console.log('撤回独立授权框已显示，无写入')
      } else if (status) {
        const link = page.getByRole('link', { name: '查看 OA 单据' })
        await link.waitFor({ timeout: 10000 })
        assert.match(await link.getAttribute('href'), /^http:\/\/118\.24\.193\.151:8001\/app\/EX-/)
        const result = await page.locator('.yf-result').innerText()
        for (const v of ['正在等李娜', '2,730', '审批中', '财务审核']) assert.ok(result.includes(v))
        assert.equal(peers.report.writes, 0)
        assert.deepEqual(peers.report.errors, [])
        await page.screenshot({ path: output + '/离线查单.png' })
      } else if (files) {
        await page
          .getByText(/差旅费用分析.*\.pptx/)
          .last()
          .waitFor({ timeout: 12000 })
        await page.waitForTimeout(450)
        const link = page.locator('a[href*="/api/yunfan/file"]').last()
        console.log(
          '文件入口',
          await page.locator('a').evaluateAll((xs) => xs.map((x) => [x.innerText, x.pathname]).slice(-5)),
        )
        if (!(await link.count()))
          console.log(
            '文件显示方式',
            await page
              .getByText(/差旅费用分析.*\.pptx/)
              .last()
              .evaluate((e) => e.parentNode.outerHTML.slice(-1100)),
          )
        const [download] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }), link.click()])
        assert.match(download.suggestedFilename(), /差旅费用分析.+\.pptx$/)
        assert.deepEqual(
          readFileSync(await download.path()),
          readFileSync(join(cwd, 'Biu-Work产出', download.suggestedFilename())),
        )
        assert.ok(peers.report.calls.includes('query_expense_stats'))
        assert.deepEqual(peers.report.errors, [])
        assert.equal(peers.report.writes, 0)
        console.log('浏览器下载与落盘文件逐字节一致')
      } else {
        if (expense) {
          await page
            .getByText(/已读取原单，请提供缺少的票据/)
            .first()
            .waitFor({ timeout: 11000 })
          assert.ok(peers.report.calls.includes('get_application'))
          assert.ok(peers.report.calls.includes('get_form_schema'))
          assert.equal(peers.report.writes, 0)
          await editor.fill(
            peers.expense.data.items
              .map(
                (v) => v.date + ' ' + v.type + ' ' + v.amount + ' 元（' + v.invoice_no + '），' + v.invoice_title,
              )
              .join('。'),
          )
          await editor.press('Enter')
        }
        if (overLimit) {
          await page
            .getByText(/R-TRV-02/)
            .first()
            .waitFor({ timeout: 12000 })
          const t = await page.locator('body').innerText()
          assert.match(t, /1,?800 元/)
          assert.doesNotMatch(t, /待核对 · 差旅报销/)
          assert.equal(await page.locator('[data-approval-key]').count(), 0)
          assert.equal(peers.report.writes, 0)
          assert.deepEqual(peers.report.errors, [])
          await page.screenshot({ path: output + '/离线超标拦截.png' })
          console.log('超标拦截 R-TRV-02，保留原始金额，未申请授权')
        } else {
          await page
            .getByText(expense ? /待核对 · 差旅报销/ : /待核对 · 出差申请/)
            .first()
            .waitFor({ timeout: 11000 })
          await page.waitForTimeout(400)
          if (expense) assert.match(await page.locator('body').innerText(), /2,730 元/)
          await page.screenshot({ path: output + (expense ? '/离线报销.png' : '/离线核对.png') })
          await editor.fill('确认提交')
          await editor.press('Enter')
          await page.locator('[data-approval-key]').waitFor({ timeout: 12000 })
          await page.screenshot({ path: output + (expense ? '/离线报销授权.png' : '/离线授权.png') })
          // No decision is made for the user. Close the isolated preview without accepting.
          assert.equal(peers.report.writes, 0)
          assert.deepEqual(peers.report.errors, [])
          assert.ok(peers.report.calls.includes('/api/v1/chunks/test-rule'))
          assert.ok(peers.report.calls.includes('get_form_schema'))
          if (process.argv.includes('--repair')) assert.equal(peers.report.repairs, 3)
          console.log('本机授权框出现，无写入')
        }
      }
    } finally {
      console.log('本机联调', peers.report, (await page.locator('body').innerText()).slice(-480))
      if (!expense && !status && !withdraw)
        await page.screenshot({ path: output + (files ? '/离线文件.png' : '/离线联调.png') })
    }
  } else {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(500)
    await page.screenshot({ path: output + '/小屏.png' })
    console.log('快捷问题已填入，未发送')
  }
} finally {
  peers?.close()
  await browser?.close()
  if (child.exitCode === null) {
    child.kill('SIGTERM')
    await once(child, 'exit').catch(() => {})
  }
}
