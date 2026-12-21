import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
export const root = fileURLToPath(new URL('../', import.meta.url))
export const oa = 'http://118.24.193.151:8001'
export const fixed = { YUNFAN_OA_URL: oa + '/mcp', YUNFAN_KB_URL: 'http://118.24.193.151:8002' }
const keys = ['AIHUBMIX_API_KEY', 'YUNFAN_OA_KEY', 'YUNFAN_KB_KEY']
const location = join(root, 'biu-work.env')
export function secret(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_.~+\/=-]{6,1024}$/.test(value))
    throw Error('Key 为空或格式不符，请仅粘贴课堂 Key。')
  return value
}
export function parse(raw) {
  if (typeof raw !== 'string' || raw.length > 16384) throw Error('配置格式不符')
  const env = {}
  for (let line of raw.split(/\r?\n/)) {
    line = line.trim()
    if (!line || line.startsWith('#')) continue
    const m = line.match(/^(?:export\s+)?([A-Z_]+)\s*=\s*(.*)$/)
    if (!m || ![...keys, ...Object.keys(fixed)].includes(m[1]) || Object.hasOwn(env, m[1]))
      throw Error('配置包含未知字段或重复项')
    let [, k, v] = m
    v = v.replace(/^(["'])(.*)\1$/, '$2')
    if (k in fixed && v !== fixed[k]) throw Error('服务地址与课堂模板不一致')
    env[k] = k in fixed ? v : v ? secret(v) : ''
  }
  return { ...fixed, ...env }
}
export function local() {
  if (!fs.existsSync(location)) return { ...fixed }
  const s = fs.lstatSync(location)
  if (!s.isFile() || s.uid !== process.getuid() || s.nlink !== 1) throw Error('请使用本人拥有的普通配置文件')
  if (s.mode & 0o077) fs.chmodSync(location, 0o600)
  return parse(fs.readFileSync(location, 'utf8'))
}
export const missing = (env) => keys.filter((k) => !env[k])
export function save(env) {
  const tmp = location + '.' + randomUUID() + '.tmp'
  const data =
    Object.keys({ ...fixed, ...Object.fromEntries(keys.map((k) => [k, null])) })
      .map((k) => k + '=' + (env[k] || ''))
      .join('\n') + '\n'
  parse(data)
  fs.writeFileSync(tmp, data, { mode: 0o600, flag: 'wx' })
  fs.renameSync(tmp, location)
}
export async function kit(key) {
  const res = await fetch(oa + '/api/v1/kit/env', {
    headers: { Authorization: 'Bearer ' + secret(key) },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  })
  if (res.status === 401) throw Error('OA 认证失败，请核对本机 OA Key。')
  if ([403, 404, 503].includes(res.status)) return null
  if (!res.ok) throw Error('未能领取配置，OA 状态 ' + res.status)
  let text = await res.text()
  if (text.trimStart().startsWith('{')) {
    const obj = JSON.parse(text)
    text = obj.env ?? obj.content ?? obj
    if (typeof text === 'object')
      text = Object.entries(text)
        .map(([k, v]) => k + '=' + v)
        .join('\n')
  }
  const env = parse(text)
  if (env.YUNFAN_OA_KEY && env.YUNFAN_OA_KEY !== key) throw Error('返回的 OA 身份不匹配，未保存。')
  return { ...env, YUNFAN_OA_KEY: key }
}
