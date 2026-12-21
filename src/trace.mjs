import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { hash } from './business.mjs'
import { root, local } from './env.mjs'
import { roleTools } from './flow.mjs'

// Only event names and known enum values are exported. Business text, parameters,
// invoice numbers, session paths and identity hashes never enter this report.
const valid = ['lead', 'approval', 'policy']
const okSkills = ['biu-work-redlines', 'biu-work-templates', 'biu-work-travel']
const enumValue = (x, allowed) => (allowed.includes(x) ? x : '未知')
const times = (n) => (Number.isFinite(n) && n >= 0 ? Math.round(n / 100) / 10 + ' 秒' : '未知')
function clock(iso) {
  const v = Date.parse(iso)
  if (!Number.isFinite(v)) return '--:--:--'
  return new Date(v + 28800000).toISOString().slice(11, 19)
}
export function events() {
  const key = local().YUNFAN_OA_KEY
  if (!key) return []
  const path = join(root, 'home', 'audit', hash(key).slice(0, 20), 'events.jsonl')
  if (!existsSync(path)) return []
  return readFileSync(path, 'utf8')
    .trim()
    .split('\n')
    .flatMap((line) => {
      try {
        return [JSON.parse(line)]
      } catch {
        return []
      }
    })
}
export function summary(log) {
  const tasks = new Map()
  const conversations = new Map()
  for (const e of log) {
    if (!e.task_id) continue
    if (!tasks.has(e.task_id)) {
      const key = e.session || e.task_id
      if (!conversations.has(key)) conversations.set(key, conversations.size + 1)
      tasks.set(e.task_id, {
        conversation: conversations.get(key),
        steps: [],
        roles: new Set(),
        calls: [],
        auth: [],
        errors: 0,
        replies: 0,
        invalid: 0,
        files: [],
        oa: [],
        confirmedWrites: 0,
      })
    }
    const t = tasks.get(e.task_id)
    const add = (message) => t.steps.push(clock(e.at) + '  ' + message)
    if (e.event === 'E1') add('E1 开始')
    if (e.event === 'E2') {
      const form = enumValue(e.form, ['TRIP', 'TRAVEL_EXPENSE', 'withdraw'])
      const count = Number.isSafeInteger(e.count) && e.count > 0 ? '，' + e.count + ' 笔' : ''
      add('E2 资料已齐 ' + form + count)
    }
    if (e.event === 'format-recheck') add('重新校验 ' + enumValue(e.role, valid))
    if (e.event === 'role') t.roles.add(enumValue(e.role, valid))
    if (e.event === 'tool') {
      const role = enumValue(e.role, valid)
      const tool = enumValue(e.name, roleTools[role] || []).replace(/^mcp__yunfan_oa__/, '')
      const name = tool === 'skill' ? enumValue(e.skill, okSkills) : tool
      t.calls.push([role, name, e.ok ? '✓' : '×'].join(' '))
      if (!e.ok) t.errors++
    }
    if (e.event === 'invalid') t.invalid++
    if (e.event === 'E3') {
      t.auth.push(
        enumValue(e.action, [
          'shown',
          'invalidated',
          'confirmed',
          'asked',
          'denied',
          'unrequested',
          'allowed-once',
        ]),
      )
      const version = Number.isSafeInteger(e.version) && e.version > 0 ? ' v' + e.version : ''
      add('E3 ' + t.auth.at(-1) + version)
      if (e.action === 'allowed-once') t.confirmedWrites++
    }
    if (e.event === 'E4') {
      t.oa.push(enumValue(e.status, ['accepted', 'unknown', 'invalid', 'reconciled']))
      add('E4 ' + t.oa.at(-1) + '，距材料齐全 ' + times(e.elapsed_ms))
    }
    if (e.event === 'E5') {
      add('E5 ' + enumValue(e.result, ['draft', 'receipt', 'unknown', 'turn-end']))
      t.replies++
      t.duration = Number.isFinite(e.duration_ms) ? Math.round(e.duration_ms / 100) / 10 : null
      t.tokens = Number.isFinite(e.tokens) ? e.tokens : null
      t.cost = Number.isFinite(e.cost) ? e.cost : null
      t.files = e.files?.filter((v) => ['docx', 'xlsx', 'pptx'].includes(v)) || []
    }
  }
  return [...tasks.values()]
    .map((t, i) => ({ ...t, roles: [...t.roles], number: i + 1 }))
    .filter((t) => t.calls.length || t.replies)
}
export function describe(items, brief = false) {
  if (!items.length) return '暂无当前账号的任务记录。'
  return items
    .map((t) =>
      [
        '任务 ' +
          t.number +
          '（对话 ' +
          t.conversation +
          '）' +
          '　' +
          t.roles.join(' / ') +
          '　' +
          t.replies +
          ' 轮　' +
          t.calls.length +
          ' 次调用　' +
          t.errors +
          ' 次工具异常　' +
          t.invalid +
          ' 次校验未通过',
        (t.duration ?? '未知') +
          ' 秒　' +
          (t.tokens ?? '未知') +
          ' tokens　费用' +
          (t.cost ?? '未知') +
          '　' +
          (t.files.join('、') || '无文件'),
        '授权记录 ' +
          (t.auth.join(' → ') || '无') +
          '　放行 ' +
          t.confirmedWrites +
          ' 次　OA 回执 ' +
          (t.oa.join('、') || '无'),
        ...(brief ? t.calls.slice(-6) : [...t.steps, ...t.calls]),
      ].join('\n'),
    )
    .join('\n\n')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tasks = summary(events())
  const brief = process.argv.includes('--last')
  console.log(describe(brief ? tasks.slice(-1) : tasks, brief))
}
