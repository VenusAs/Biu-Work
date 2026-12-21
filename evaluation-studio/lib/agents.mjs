import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { field, check, id, now, redact } from './core.mjs'
import { parseFlow, preview } from './flow.mjs'

function vault(db) {
  const file = join(db.dir, 'agents.key')
  if (!existsSync(file)) writeFileSync(file, randomBytes(32), { flag: 'wx', mode: 0o600 })
  return readFileSync(file)
}
function crypt(db, agent, key) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', vault(db), iv)
  cipher.setAAD(Buffer.from(agent.id + ' ' + agent.url))
  return Buffer.concat([iv, cipher.update(key, 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('base64')
}
function reveal(db, agent) {
  if (!agent.secret) return ''
  try {
    const bytes = Buffer.from(agent.secret, 'base64')
    const c = createDecipheriv('aes-256-gcm', vault(db), bytes.subarray(0, 12))
    c.setAAD(Buffer.from(agent.id + ' ' + agent.url))
    c.setAuthTag(bytes.subarray(-16))
    return Buffer.concat([c.update(bytes.subarray(12, -16)), c.final()]).toString()
  } catch {
    throw Error('无法读取 Agent 凭据，请重新填写密钥')
  }
}

export function profile({ secret, ...a }) {
  return { ...a, hasKey: !!secret }
}

function validateURL(raw, protocol) {
  let u
  try {
    u = new URL(field(raw, '接口地址', 1200))
  } catch {
    throw Error('请填写完整的接口地址，包含 https://')
  }
  check(!u.search && !u.hash && !u.username && !u.password, '地址不能包含凭据、参数或片段，请单独填写密钥')
  check(
    u.protocol === 'https:' ||
      (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)),
    '请使用 HTTPS 或本机 HTTP 接口',
  )
  if (protocol === 'chat' && !u.pathname.replace(/\/+$/, '').endsWith('/chat/completions'))
    u.pathname = u.pathname.replace(/\/+$/, '') + '/chat/completions'
  return u.href
}

export async function configure(db, p, test = false) {
  const old = p.id ? db.get('agents', p.id) : null
  check(!old || p.version === old.version, '其他人已经修改了这个 Agent，请刷新')
  const protocol = p.protocol
  check(['chat', 'http'].includes(protocol), '请选择接口类型')
  const a = {
    id: old?.id || id('agent-'),
    name: field(p.name, 'Agent 名称', 60),
    protocol,
    url: validateURL(p.url, protocol),
    model: protocol === 'chat' ? field(p.model, '模型', 128) : '',
    version: (old?.version || 0) + 1,
    at: now(),
    enabled: old?.enabled ?? true,
  }
  check(![...db.agents.values()].some((x) => x.id !== a.id && x.name === a.name), '这个名称已使用，请换一个')
  const key = field(p.key || '', '密钥', 4096, true)
  check(!/[\s\x00-\x1f]/.test(key), '密钥不能包含空格或换行')
  if (key) a.secret = crypt(db, a, key)
  else if (old?.secret && !p.clearKey) {
    check(old.url === a.url && old.protocol === a.protocol, '接口变更后请重新填写密钥，或勾选移除密钥')
    a.secret = old.secret
  }
  if (test) {
    const result = await ask(
      db,
      a,
      { input: '连通性测试。请只回复 OK，不要调用工具或更改数据。', id: 'connection-test', follow: [] },
      AbortSignal.timeout(30000),
    )
    return { ok: true, output: preview(result.output, 180), events: result.metadata.trace.length }
  }
  a.routes = field(p.routes, '流程', 12000)
  a.rules = field(p.rules || '', '判定标准', 24000, true)
  a.flow = parseFlow(a.routes, a.rules)
  db.save('agents', a)
  return profile(a)
}
export function toggle(db, p) {
  const a = db.get('agents', p.id)
  check(p.version === a.version, '请刷新后重试')
  const next = { ...a, enabled: !a.enabled, version: a.version + 1, at: now() }
  db.save('agents', next)
  return profile(next)
}

const asText = (x) => (typeof x === 'string' ? x : JSON.stringify(x ?? ''))
export async function ask(db, a, c, signal) {
  const key = reveal(db, a)
  const clean = (v) => redact(key ? String(v).replaceAll(key, '[密钥已隐藏]') : v)
  const sessionId = randomUUID(),
    messages = [],
    turns = [],
    trace = []
  let sensitive = false
  const chat = a.protocol === 'chat'
  for (const input of [c.input, ...c.follow.map((f) => f.text)]) {
    const started = Date.now(),
      turn = turns.length + 1
    messages.push({ role: 'user', content: input })
    try {
      const res = await fetch(a.url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(150000)]),
        headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) },
        body: JSON.stringify(chat ? { model: a.model, messages } : { input, messages, caseId: c.id, sessionId }),
      })
      check(
        res.ok,
        'Agent 请求失败，HTTP ' +
          res.status +
          (res.status === 401 ? '，请检查密钥' : res.status === 404 ? '，请核对接口路径' : ''),
      )
      let body
      try {
        body = await res.json()
      } catch {
        throw Error('接口没有返回 JSON，请检查地址和协议')
      }
      const output = chat ? body?.choices?.[0]?.message?.content : body?.output
      check(
        typeof output === 'string' && output.trim() && output.length <= 200000,
        chat ? '请检查 choices[0].message.content 文本' : '请检查 output 文本字段',
      )
      if (output !== clean(output)) sensitive = true
      messages.push({ role: 'assistant', content: output })
      turns.push({ input: clean(input), answer: clean(output), turn, ms: Date.now() - started })
      if (Array.isArray(body.trace)) {
        check(body.trace.length <= 300, '每轮轨迹最多 300 项')
        for (const e of body.trace) {
          if (!e || typeof e !== 'object' || (!e.node && !e.tool)) continue
          trace.push({
            turn,
            node: preview(clean(e.node || ''), 100),
            tool: preview(clean(e.tool || ''), 150),
            status: preview(clean(e.status || ''), 60),
            score: [0, 1].includes(e.score) ? e.score : null,
            input: preview(clean(asText(e.input)), 500),
            result: preview(clean(asText(e.result ?? e.evidence)), 900),
          })
        }
      }
    } catch (error) {
      if (c.id === 'connection-test') throw error
      if (!turns.some((t) => t.turn === turn))
        turns.push({ turn, input: clean(input), ms: Date.now() - started, answer: '' })
      return {
        error: '第 ' + turn + ' 轮 · ' + clean(error.message),
        metadata: { turns, trace, toolsUsed: trace.map((t) => t.tool).filter(Boolean) },
      }
    }
  }
  return {
    output:
      turns.length === 1
        ? turns[0].answer
        : turns.map((t) => '用户 · ' + t.input + '\n回复 · ' + t.answer).join('\n\n'),
    metadata: { trace, turns, sensitive, toolsUsed: trace.map((e) => e.tool).filter(Boolean) },
  }
}
