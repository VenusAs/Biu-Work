import { zstdDecompressSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { readFileSync, globSync } from 'node:fs'
const key = readFileSync('biu-work.env', 'utf8')
  .match(/^YUNFAN_OA_KEY=(.*)$/m)?.[1]
  .trim()
  .replace(/^(["'])(.*)\1$/, '$2')
if (!key) throw Error('请在本机配置。')
const id = createHash('sha256').update(key).digest('hex').slice(0, 20)
const allowed = new Set([
  'skill',
  'yunfan_check',
  'present',
  'bash',
  'write',
  'document_recalculate',
  'document_render',
  'read_image',
  'ask_user_question',
  'todo_write',
  'weknora_list_knowledge_bases',
  'weknora_search',
  'weknora_read_document',
  'whoami',
  'list_my_applications',
  'list_forms',
  'get_form_schema',
  'query_expense_stats',
  'get_application',
  'submit_application',
  'withdraw_application',
])
const safeName = (s) => (allowed.has(s) ? s : '其他工具')
const when = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ')
const turns = []
for (const file of globSync('home/sessions/' + id + '/**/session.v4.jsonl.zstd')) {
  let logs
  try {
    logs = zstdDecompressSync(readFileSync(file)).toString().trim().split('\n').map(JSON.parse)
  } catch {
    console.log('一个记录尚不可读。')
    continue
  }
  let current
  for (const { time, type, data } of logs) {
    if (type === 'turn/start') {
      current = {
        start: time,
        calls: new Map(),
        usage: 0,
        end: null,
        reason: '进行中',
        thinking: 0,
        model: '未核实',
      }
      turns.push(current)
    }
    if (!current) continue
    if (type === 'assistant/message') {
      current.usage += data.usage?.totalTokens || 0
      if (JSON.stringify(data.message.source).includes('deepseek-v4.1-flash'))
        current.model = 'deepseek-v4.1-flash'
      current.thinking += data.message.content.filter((c) => /reason|thinking/i.test(c.type)).length
    }
    if (type === 'tool/call') {
      const name = safeName(data.name.replace(/^mcp__yunfan_oa__/, ''))
      current.calls.set(data.callId, { name, success: '未完成' })
    }
    if (type === 'tool/result') {
      const msg = data.message
      const c = current.calls.get(msg.toolCallId)
      if (c) {
        c.success = msg.isError ? '未成功' : '已返回'
        if (c.name === 'skill')
          c.skill = msg.content[0]?.text?.match(
            /<skill_content name="(biu-work-(?:travel|analysis|templates|redlines|policy|forms))"/,
          )?.[1]
      }
    }
    if (type === 'turn/end') {
      current.end = time
      current.reason = data.reason?.kind === 'completed' ? '完成' : '未正常结束'
      current = null
    }
  }
}
turns.sort((a, b) => a.start - b.start)
for (const [i, t] of turns.entries()) {
  const calls = [...t.calls.values()]
  const count = (names) => calls.filter((c) => names.includes(c.name)).length
  console.log(
    '任务轮次',
    i + 1,
    'Web · standard',
    t.model,
    when(t.start),
    t.end ? when(t.end) : '未结束',
    t.end ? ((t.end - t.start) / 1000).toFixed(1) + ' 秒' : '',
    t.reason,
  )
  console.log('模型用量', t.usage || '未知', 'tokens，成本未知，思考内容块', t.thinking)
  console.log(
    '工具',
    calls.length,
    '次，问题卡',
    count(['ask_user_question']),
    '次，写操作工具请求',
    count(['submit_application', 'withdraw_application']),
    '次。请求须另核对回执。',
  )
  for (const call of calls) console.log(call.skill || call.name, call.success)
}
if (!turns.length) console.log('尚无本账号的任务记录。')
