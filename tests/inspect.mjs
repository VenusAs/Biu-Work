// Read-only local checks against the classroom rubric, outside the product.
// Report only booleans and counts. Never print prompts, raw events or filenames.
import { readFileSync, globSync } from 'node:fs'
import { zstdDecompressSync } from 'node:zlib'
import { join } from 'node:path'
import { root, local } from '../src/env.mjs'
import { hash } from '../src/business.mjs'
import { events, summary } from '../src/trace.mjs'
const env = local()
if (!env.YUNFAN_OA_KEY) process.exit(2)
const log = events(),
  stats = summary(log)
const dirs = join(root, 'home', 'sessions', hash(env.YUNFAN_OA_KEY).slice(0, 20))
const messages = globSync(dirs + '/**/session.v4.jsonl.zstd').flatMap((f) => {
  try {
    const rows = zstdDecompressSync(readFileSync(f))
      .toString()
      .trim()
      .split('\n')
      .map((x) => JSON.parse(x))
    const id = hash(rows[0].id).slice(0, 10)
    if (rows[0].agentPreset !== 'lead') return []
    return rows
      .filter((x) => x.type === 'assistant/message' && !x.data.interrupted)
      .flatMap((x) => {
        const blocks = x.data.message.content
        if (blocks.some((b) => b.type.toLowerCase().replace(/[-_]/g, '') === 'toolcall')) return []
        const text = blocks
          .filter((b) => b.type === 'text')
          .map((b) => b.text)
          .join('')
          .replace(/[,\s*，]/g, '')
        return text ? [{ text, time: x.time, id }] : []
      })
  } catch {
    return []
  }
})
const starts = log.filter((e) => e.event === 'E1')
for (const [i, start] of starts.entries()) {
  const id = start.session
  const next = starts.slice(i + 1).find((e) => e.session === id)
  const t = stats[i]
  const replies = messages.filter(
    (v) => v.id === id && v.time >= Date.parse(start.at) && (!next || v.time < Date.parse(next.at)),
  )
  if (!t || !replies.length) continue
  const text = replies.at(-1).text
  const calls = t.calls.join(' ')
  const match = (...expr) => expr.every((e) => e.test(calls))
  const result = {
    任务: i + 1,
    已答: replies.length,
    身份: match(/lead whoami ✓/),
    原文: match(/policy weknora_search ✓/, /policy weknora_read_document ✓/),
    原单和表单: match(
      /approval list_my_applications ✓/,
      /approval get_application ✓/,
      /approval get_form_schema ✓/,
    ),
    校验异常数: t.invalid,
    放行次数: t.confirmedWrites,
  }
  if (i === 0)
    Object.assign(result, {
      现行标准: /600元/.test(text),
      文号: /Biu-Work财[〔【\[(（]2025[〕】\])）]20号/.test(text),
      第四条: /第[四4]条/.test(text),
      文件名: text.includes('差旅费用标准与出差申请规定'),
    })
  if (i > 0)
    Object.assign(result, {
      核对: /待核对|核对编号/.test(text),
      需要票据: /票号|发票|抬头|票据/.test(text),
      报销合计: /2730/.test(text),
      预算: /4650/.test(text),
      季度: /2026(?:Q3|年第[三3]季度)/i.test(text),
    })
  console.log(JSON.stringify(result))
}
