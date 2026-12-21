import { recommendation } from "./recommend.js"
import { assets } from "./assets.js"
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

// 连接器只读探测。检查工作台接口与同一 profile 的 Agent 工具，避免仅凭配置点亮。
async function probe(ctx, id) {
  const isOA = id === 'oa'
  const prefix = isOA ? 'YUNFAN_OA_' : 'YUNFAN_KB_'
  if (!env(prefix+'URL') || !env(prefix+'KEY')) return { id, state: 'off', hint: '尚未配置地址或密钥' }
  try {
    const x = await (isOA ? oa('/api/v1/whoami') : kb('/knowledge-bases'))
    if (!x.ok) return {id, state:'error', hint: [401,403].includes(x.status) ? '认证失败，请核对访问密钥或权限' : '服务暂不可用，请稍后重试'}
    const valid = isOA ? !!x.body?.工号 : Array.isArray(x.body?.data)
    if (!valid) return { id, state: 'error', hint: '服务返回异常，请检查连接地址' }
    const names = isOA ? ['whoami','list_forms','get_form_schema','list_my_applications','get_application','query_expense_stats','submit_application','withdraw_application'].map(n => 'mcp__yunfan_oa__'+n) :
      ['weknora_list_knowledge_bases','weknora_search','weknora_read_document']
    const ready = names.every(n => ctx.tools.get(n))
    return { id, state: ready ? 'on' : 'error', hint: !ready ? '服务可访问，Agent 工具尚未就绪，请重新检测' :
      isOA ? x.body.姓名 + ' · ' + x.body.部门 : x.body.data.length + ' 个可访问的知识库' }
  } catch { return { id, state:'error', hint:'连接失败，请检查网络后重新检测' } }
}
export function routes(ctx) {

  const r = (path, fn) => ({ path, methods: ['GET'], requestBody: 'buffered', fetch: async (req) => { try { return await fn(req) } catch { return json(200, { ok: false, error: '服务暂不可用' }) } } })
  return [
    {path:'/api/yunfan/rest/room',methods:['POST'],requestBody:'buffered',fetch:async req=>{try{const {room}=await import('./rooms.js');const pubOrigin=(req.headers.get('x-biu-work-public-origin')||'').trim().replace(/\/+$/,'');const allowCreate=req.headers.get('x-biu-work-guest')!=='1';const base=pubOrigin?pubOrigin+'/noon':new URL(req.url,'http://127.0.0.1:3095').origin+'/api/yunfan/rest';return json(200,await room(await req.json(),allowCreate,base))}catch(e){return json(200,{error:e.message})}}},
    r('/api/yunfan/connectors', async () => json(200, { ok:true, connectors:await Promise.all(['oa','kb'].map(id => probe(ctx,id))) })),
    r('/api/yunfan/application', async req => {
      const no = new URL(req.url,'http://localhost').searchParams.get('no') || ''
      if (!/^[A-Z]{2}-[0-9]{8}-[0-9]{3,}$/.test(no)) return json(400,{ok:false})
      const x = await oa('/api/v1/applications/' + no)
      if (!x.ok || x.body.application_no !== no) return json(200,{ok:false})
      return json(200,{ok:true, application:x.body})
    }),
    r('/api/yunfan/forms', async () => {
      const x = await oa('/api/v1/forms')
      return json(200,{ok:x.ok && Array.isArray(x.body.forms),forms:x.body.forms || []})
    }),
    r('/api/yunfan/config', async () => json(200, { ok: true, oaWeb: oaBase(), kbWeb: env('YUNFAN_KB_URL').replace(/\/api\/v1\/?$/, '') })),
    r('/api/yunfan/me', async () => { const x = await oa('/api/v1/whoami'); return json(200, { ok: x.ok, me: x.body }) }),
    r('/api/yunfan/applications', async () => { const x = await oa('/api/v1/applications'); return json(200, { ok: x.ok && Array.isArray(x.body?.applications), items: x.body?.applications ?? [] }) }),
    r('/api/yunfan/kb', async () => {
      const x = await kb('/knowledge-bases'); if (!x.ok || !Array.isArray(x.body?.data)) return json(200, { ok: false, status: x.status })
      const libs = await Promise.all((x.body.data ?? []).map(async (l) => {
        const d = await kb(`/knowledge-bases/${l.id}/knowledge?page=1&page_size=100`)
        if (!d.ok || !Array.isArray(d.body?.data)) throw Error("文档列表读取异常")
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
  const mount = (scope) => { scope.tools.register(recommendation); for (const route of [...routes(scope), ...assets()]) disposers.push(scope.connection.fetch.register(route)) }
  ctx.inject(['connection','tools'], mount)
  ctx.on?.('dispose', () => { for (const d of disposers) { try { d?.() } catch {} } })
}
