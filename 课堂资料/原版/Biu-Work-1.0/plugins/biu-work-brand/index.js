// Biu-Work 前端插件 · 宿主侧：给界面提供几个只读接口（挂在 dsh 自己的 /api 上，key 只在宿主侧，不进浏览器）
//   GET /api/yunfan/me            我是谁（OA whoami）
//   GET /api/yunfan/applications  我的单据（OA）
//   GET /api/yunfan/kb            知识库：有哪些库、每个库有哪些文档（WeKnora，只读 key）
//   GET /api/yunfan/kb/chunks?id= 某篇文档切成了哪些片
//   GET /api/yunfan/skills        已装的技能（$DSH_HOME/skills/*/SKILL.md）
//   GET /api/yunfan/config        OA / 知识库网页地址
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

export const name = 'biu-work-brand'

const env = (k, d = '') => (process.env[k] ?? d).trim()
const oaBase = () => env('YUNFAN_OA_URL').replace(/\/mcp\/?$/, '').replace(/\/$/, '')
const kbBase = () => { const b = env('YUNFAN_KB_URL').replace(/\/$/, ''); return b.endsWith('/api/v1') ? b : b + '/api/v1' }

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } })
}
async function getJson(url, headers) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 15000)
  try {
    const r = await fetch(url, { headers, signal: ctrl.signal })
    const body = await r.json().catch(() => ({}))
    return { ok: r.ok, status: r.status, body }
  } finally { clearTimeout(t) }
}
const oa = (path) => getJson(oaBase() + path, { Authorization: 'Bearer ' + env('YUNFAN_OA_KEY') })
const kb = (path) => getJson(kbBase() + path, { 'X-API-Key': env('YUNFAN_KB_KEY') })

function readSkills() {
  const home = env('DSH_HOME') || join(homedir(), '.dsh')
  const dir = join(home, 'skills')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => {
    try {
      const text = readFileSync(join(dir, d.name, 'SKILL.md'), 'utf8')
      const fm = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? ''
      const pick = (k) => (new RegExp('^' + k + ':\\s*(.*)$', 'm').exec(fm)?.[1] ?? '').trim()
      const title = (/^#\s+(.+)$/m.exec(text.slice(fm.length + 8))?.[1] ?? '').trim()
      return { id: pick('name') || d.name, title: title || d.name, description: pick('description') }
    } catch { return null }
  }).filter(Boolean)
}

function routes() {
  const r = (path, fn) => ({ path, methods: ['GET'], requestBody: 'buffered', fetch: async (req) => { try { return await fn(req) } catch (e) { return json(200, { ok: false, error: String(e?.message ?? e) }) } } })
  return [
    r('/api/yunfan/config', async () => json(200, { ok: true, oaWeb: oaBase(), kbWeb: env('YUNFAN_KB_URL').replace(/\/api\/v1\/?$/, '') })),
    r('/api/yunfan/me', async () => { const x = await oa('/api/v1/whoami'); return json(200, { ok: x.ok, me: x.body }) }),
    r('/api/yunfan/applications', async () => { const x = await oa('/api/v1/applications'); return json(200, { ok: x.ok, items: x.body?.applications ?? [] }) }),
    r('/api/yunfan/kb', async () => {
      const x = await kb('/knowledge-bases'); if (!x.ok) return json(200, { ok: false, status: x.status })
      const libs = await Promise.all((x.body.data ?? []).map(async (l) => {
        const d = await kb(`/knowledge-bases/${l.id}/knowledge?page=1&page_size=100`)
        return { id: l.id, name: l.name, description: l.description, docs: (d.body?.data ?? []).map((k) => ({ id: k.id, title: k.title, status: k.parse_status, updated: k.updated_at ?? k.created_at })) }
      }))
      const order = ['公司通用库', '财务与差旅库', '人事制度库', '法务制度库', '销售制度库', '运营制度库', '历史文件库（已废止）']
      libs.sort((a, b) => (order.indexOf(a.name) + 99) % 99 - (order.indexOf(b.name) + 99) % 99)
      return json(200, { ok: true, libraries: libs })
    }),
    r('/api/yunfan/kb/chunks', async (req) => {
      const id = new URL(req.url, 'http://x').searchParams.get('id') ?? ''
      if (!/^[0-9a-f-]{20,}$/i.test(id)) return json(200, { ok: false, error: 'bad id' })
      const x = await kb(`/chunks/${id}?page=1&page_size=100`)
      return json(200, { ok: x.ok, total: x.body?.total ?? 0, chunks: (x.body?.data ?? []).map((c) => ({ index: c.chunk_index, content: c.content, start: c.start_at, end: c.end_at })) })
    }),
    r('/api/yunfan/skills', async () => json(200, { ok: true, skills: readSkills() })),
  ]
}

export function apply(ctx) {
  const disposers = []
  const mount = (scope) => { for (const route of routes()) disposers.push(scope.connection.fetch.register(route)) }
  try {
    if (typeof ctx.inject === 'function') ctx.inject(['connection'], mount)
    else if (ctx.connection?.fetch?.register) mount(ctx)
  } catch {}
  ctx.on?.('dispose', () => { for (const d of disposers) { try { d?.() } catch {} } })
}
