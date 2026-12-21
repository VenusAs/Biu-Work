import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { oa } from './env.mjs'
const files = new Map()
const cards = new Map()
export function progressCard(value) {
  if (!value || !/^(?:EX|TR)-[\dA-Z-]+$/.test(value.application_no) || !value.status) return null
  const id = value.application_no
  const flow = Array.isArray(value.approval_flow) ? value.approval_flow : []
  const reject = flow.find((s) => s.状态 === '已驳回' || s.状态 === '驳回')
  const chain = flow.length
    ? flow.map((s) => [s.节点, s.审批人, s.状态].filter(Boolean).join(' · '))
    : value.approval_chain
  const result = {
    id,
    status: value.status,
    amount: value.amount,
    title: value.title,
    chain: Array.isArray(chain) ? chain : [],
  }
  if (value.status === '审批中') result.waiting = value.current_approver
  if (value.status === '已驳回')
    result.reason = [reject?.审批人, reject?.时间, value.reject_reason || reject?.意见]
      .filter(Boolean)
      .join(' · ')
  if (value.url) {
    try {
      const link = new URL(value.url, oa)
      if (
        [oa, 'http://localhost:8001', 'http://127.0.0.1:8001'].includes(link.origin) &&
        link.pathname === '/app/' + id
      )
        result.url = oa + link.pathname
    } catch {}
  }
  return result
}
export function closeTurn(id, seq, flow) {
  const entry = { files: flow.newFiles || [], status: progressCard(flow.newStatus) }
  if (entry.files.length || entry.status) cards.set(id + '-' + seq, entry)
  flow.newFiles = []
  flow.newStatus = null
}
export function turnInfo(id, seq) {
  return cards.get(id + '-' + seq) || {}
}
export function registerFile(path, name) {
  const id = randomUUID()
  files.set(id, { path, name })
  return '/api/yunfan/file?id=' + id
}
export function fileFor(id) {
  const file = files.get(id)
  try {
    if (file && fs.lstatSync(file.path).isFile())
      return new Response(fs.readFileSync(file.path), {
        headers: {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      })
  } catch {}
  return new Response('链接已失效，请在原对话中只重新生成此文件。', {
    status: 404,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
  })
}
