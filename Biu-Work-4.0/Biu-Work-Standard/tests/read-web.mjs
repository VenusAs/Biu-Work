import { chromium } from 'playwright-core'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
process.umask(0o077)
const base = '../验收样本'
mkdirSync(base, { recursive: true })
const url = readFileSync(0, 'utf8').match(/http:\/\/127\.0\.0\.1:3095\/\?token=[\w.-]+/)?.[0]
if (!url) throw Error('缺少本机服务链接')
const browser = await chromium.launch({ headless: true })
const p = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1440, height: 920 } })
p.setDefaultTimeout(8000)
let step = '启动'
const wait = (ms) => p.waitForTimeout(ms)
const text = (s) => p.getByText(s, { exact: true }).first()
const shot = async (name) =>
  process.argv.includes('--no-shots')
    ? undefined
    : p.screenshot({
        path: base + '/' + name + '.png',
        mask: [p.locator('.yf-id'), p.locator('.yf-row'), p.locator('.yf-hint,.yf-sinfo,.yf-smeta')],
        maskColor: '#e7ecf4',
      })
const goto = async (s) => {
  step = s
  await text(s).click()
  await wait(950)
}
try {
  await p.goto(url)
  await wait(2000)
  for (const t of ['继续', '稍后配置']) if (await text(t).isVisible()) await text(t).click()
  await wait(700)
  const result = await p.evaluate(async () => {
    const get = async (path) => await fetch('/api/yunfan/' + path).then((r) => r.json())
    const [a, b, c, d, e, f] = await Promise.all(
      ['me', 'connectors', 'skills', 'forms', 'applications', 'kb'].map(get),
    )
    const inReview = e.items?.filter((x) => x.status === '审批中')
    const first = inReview?.find((x) => x.form_code === 'TRAVEL_EXPENSE')
    const detail = first && (await get('application?no=' + encodeURIComponent(first.application_no)))
    const article = f.libraries?.flatMap((x) => x.docs).find((x) => x.title.includes('差旅费用标准'))
    const chunks = article && (await get('kb/chunks?id=' + encodeURIComponent(article.id)))
    return {
      身份: !!a.me?.工号,
      连接器: b.connectors?.map((x) => [x.id, x.state]),
      技能: c.skills?.length,
      表单: d.forms?.length,
      单据: e.items?.length,
      在审: inReview?.length,
      报销详情: detail?.ok && detail.application?.amount === 2730 && detail.application?.status === '审批中',
      资料库: f.libraries?.length,
      文档: f.libraries?.reduce((s, x) => s + x.docs.length, 0),
      切片: chunks?.chunks?.length,
    }
  })
  console.log(result)
  step = '首页'
  await shot('工作台')
  console.log(
    '首页',
    await p.locator('.yf-progress').count(),
    '入口',
    await p.locator('.yf-shortcuts button').count(),
  )
  assert.equal(result.连接器?.filter((x) => x[1] === 'on').length, 2)
  assert.equal(result.技能, 6)
  assert.equal(result.表单, 6)
  assert.ok(result.身份 && result.切片 > 0)
  await p.locator('.yf-shortcuts button').first().click()
  await wait(450)
  console.log(
    '草稿有内容',
    await p.evaluate(() =>
      [...document.querySelectorAll('textarea,[contenteditable=true]')].some(
        (x) => (x.value || x.innerText || '').trim().length > 4,
      ),
    ),
  )
  step = '连接器'
  await p.locator('.yf-plug').click()
  await text('重新检测').waitFor()
  await wait(1000)
  console.log('连接器', /2\s*\/\s*9/.test(await p.locator('body').innerText()))
  await shot('连接器')
  await p
    .locator('.yf-tab')
    .filter({ hasText: /^已连接$/ })
    .click()
  assert.equal(await p.locator('.yf-service').count(), 2)
  await p
    .locator('.yf-tab')
    .filter({ hasText: /^未连接$/ })
    .click()
  assert.equal(await p.locator('.yf-service').count(), 7)
  console.log('已连接与未连接筛选计数 2 和 7')
  await goto('技能')
  console.log('技能页', await p.locator('.yf-card code').count())
  await shot('技能')
  await goto('我的单据')
  await p.locator('.yf-row.yf-form').first().waitFor()
  assert.equal(await p.locator('.yf-row.yf-form').count(), result.单据)
  console.log('单据行', await p.locator('.yf-row.yf-form').count())
  await p.locator('.yf-tab').filter({ hasText: '审批中' }).first().click()
  console.log('在审行', await p.locator('.yf-row.yf-form').count())
  if (result.在审) {
    await p.locator('.yf-row.yf-form').first().click()
    await text('请Biu-Work协助撤回').waitFor()
    console.log('在审详情有撤回入口，未点击')
    await p.locator('.yf-head button').filter({ hasText: '我的单据' }).first().click()
  }
  step = '已通过的单据'
  await p.locator('.yf-tab').filter({ hasText: '已通过' }).click()
  await p.locator('.yf-row.yf-form').first().click()
  await text('申请明细').waitFor()
  assert.equal(await text('请Biu-Work协助撤回').count(), 0)
  console.log('本人已通过详情无撤回入口')
  await p.locator('.yf-head button').filter({ hasText: '我的单据' }).first().click()
  await text('发起申请').click()
  await p.locator('.yf-card.yf-form').first().waitFor()
  assert.equal(await p.locator('.yf-card.yf-form').count(), 6)
  console.log('申请选择页有六类表单，无写入')
  await goto('资料库')
  await p
    .locator('.yf-page')
    .getByText(/财务与差旅库/)
    .first()
    .click()
  await p
    .locator('.yf-page')
    .getByText(/差旅费用标准与出差申请规定/)
    .first()
    .click()
  await wait(750)
  console.log('制度原文', /第四条/.test(await p.locator('.yf-page').innerText()))
  await shot('资料库')
  await text('查看切片').click()
  assert.equal(await p.locator('.yf-chunk pre').count(), result.切片)
  await text('阅读正文').click()
  assert.match(await p.locator('.yf-page').innerText(), /第四条/)
  console.log('原始切片和正文可切换')
} catch (e) {
  console.log('检查未完成', step, e.name)
  process.exitCode = 1
} finally {
  await browser.close()
}
