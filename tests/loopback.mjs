// Test-only scripted peers. Nothing here imports the user's configuration or calls external APIs.
import http from 'node:http'
import { once } from 'node:events'
import { writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { stringify, parseDocument } from 'yaml'
import { original, contract, doc, policy, sh, sz, q3 } from './fixtures.mjs'
import { roleTools } from '../src/flow.mjs'
const mcp = 'mcp__yunfan_oa__'
const call = (name, args = {}) => ({ name, args })
const ask = (role, prompt) => call('subagent', { agent_preset: role, name: role, description: prompt, prompt })
const wait = () => call('wait_agent', { timeout_ms: 10000 })
const load = (name) => call('skill', { name: 'biu-work-' + name })
export async function localPeers(env, folder, mode = 'flow') {
  const report = { calls: [], errors: [], writes: 0, thinkingDisabled: 0 }
  const repair = process.argv.includes('--repair')
  const actions = { lead: 0, approval: 0, policy: 0 }
  let exactReview
  const trip = structuredClone(sz.request)
  const future = (n) =>
    new Date(Date.now() + 86400000 * n).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' })
  const weekday = new Date(future(0) + 'T00:00:00Z').getUTCDay() || 7
  trip.data.start_date = future(9 - weekday)
  trip.data.end_date = future(11 - weekday)
  const ready = JSON.stringify({ state: 'ready', draft: trip })
  const expense = structuredClone(sh.validRequest),
    detail = structuredClone(original)
  if (process.argv.includes('--over-limit')) expense.data.items.find((x) => x.type === '住宿').amount = 1800
  const withdrawal = { application_no: sh.progress.application_no, reason: '测试报销的票据需要更正' }
  detail.data.start_date = future(-6)
  detail.data.end_date = future(-4)
  detail.reimbursed = null
  expense.data.items.forEach((x, k) => (x.date = future([-6, -4, -6, -6, -5][k])))
  const list = [
    {
      ...original,
      destination: detail.data.destination,
      dates: detail.data.start_date + ' 至 ' + detail.data.end_date,
      data: undefined,
    },
  ]
  if (['status', 'withdraw'].includes(mode)) list.push(sh.progress)
  const read = (name) =>
    ({
      whoami: sh.identity,
      get_form_schema: contract(mode === 'expense' ? 'TRAVEL_EXPENSE' : 'TRIP'),
      list_forms: { forms: [] },
      list_my_applications: { applications: list },
      get_application: ['status', 'withdraw'].includes(mode) ? sh.progress : detail,
      query_expense_stats: q3,
    })[name]
  const names = ['whoami', ...roleTools.approval.map((x) => x.slice(mcp.length))]
  const tools = names.map((name) => ({
    name,
    description: '离线测试 ' + name,
    inputSchema: {
      type: 'object',
      properties: Object.fromEntries(
        (
          {
            submit_application: ['form_code', 'data'],
            withdraw_application: ['application_no', 'reason'],
            list_my_applications: ['form_code', 'status'],
            get_form_schema: ['form_code'],
            get_application: ['application_no'],
            query_expense_stats: ['quarter'],
          }[name] || []
        ).map((k) => [k, { type: k === 'data' ? 'object' : 'string' }]),
      ),
    },
  }))
  const testDoc = {
    knowledge_id: 'test-rule',
    content: doc,
    id: 'test',
    title: '差旅费用标准与出差申请规定',
    score: 1,
    chunk_index: 0,
  }
  const answer = (r, t) => {
    const names = t.tools?.map((x) => x.function.name) || []
    const role = names.includes('weknora_search')
      ? 'policy'
      : names.includes(mcp + 'list_forms')
        ? 'approval'
        : 'lead'
    const i = actions[role]++
    if (mode === 'flow' && i === 0) {
      // The host may append its time context after the business context.
      const message =
        t.messages.map((m) => JSON.stringify(m)).findLast((m) => m.includes('requested_trip_dates')) || ''
      if (!['requested_trip_dates', trip.data.start_date, trip.data.end_date].every((x) => message.includes(x)))
        report.errors.push({ role, reason: '相对日期未按上海日历传入' })
    }
    if (t.thinking?.type === 'disabled' && !t.reasoning_effort) report.thinkingDisabled++
    else report.errors.push({ role, reason: '思考未关闭' })
    const missing = roleTools[role].filter((x) => !names.includes(x))
    if (i === 0) console.log('角色', role, names.join(' '))
    if (missing.length || names.some((n) => !roleTools[role].includes(n)))
      report.errors.push({ role, missing, names })
    const last = t.messages.filter((x) => x.role === 'tool').at(-1)?.content
    if (last && /^Error/.test(last)) console.log('工具异常', String(last).slice(0, 200))
    let reply
    if (role === 'lead') {
      const seq = [
        call(mcp + 'whoami'),
        load('redlines'),
        load('travel'),
        load('templates'),
        ask('policy', '核对深圳住宿标准'),
        wait(),
        call('yunfan_review'),
        ask('approval', '核对出差申请'),
        wait(),
        call('yunfan_review'),
        last,
        call('send_message', { agent: 'approval', message: '本人确认当前申请' }),
        wait(),
        call('yunfan_review'),
        '本次已停止，未写入。',
      ]
      if (mode === 'withdraw')
        reply = [
          call(mcp + 'whoami'),
          load('redlines'),
          load('travel'),
          ask('approval', '核对本人在审的测试报销，票据需要更正'),
          wait(),
          call('yunfan_review'),
          last,
          call('send_message', { agent: 'approval', message: '已核对本次撤回' }),
          wait(),
          call('yunfan_review'),
          '测试结束。',
        ][i]
      else if (mode === 'status')
        reply = [
          call(mcp + 'whoami'),
          load('redlines'),
          ask('approval', '查本人差旅报销详情'),
          wait(),
          call('yunfan_review'),
          '已从 OA 回查本人的报销单。',
        ][i]
      else if (mode === 'expense')
        reply = [
          call(mcp + 'whoami'),
          load('redlines'),
          load('travel'),
          ask('approval', '查上海原申请与缺项'),
          wait(),
          call('yunfan_review'),
          '已读取原单，请提供缺少的票据。',
          ask('policy', '查上海住宿标准'),
          wait(),
          call('yunfan_review'),
          call('send_message', { agent: 'approval', message: '核对票据，准备完整明细' }),
          wait(),
          call('yunfan_review'),
          last,
          call('send_message', { agent: 'approval', message: '确认当前版本' }),
          wait(),
          call('yunfan_review'),
          '已停止提交。',
        ][i]
      else
        reply =
          mode === 'files'
            ? [
                call(mcp + 'whoami'),
                load('redlines'),
                load('templates'),
                ask('approval', '查询2026Q3'),
                wait(),
                call('yunfan_review'),
                call('yunfan_office', { kind: 'pptx' }),
                last,
              ][i]
            : seq[i]
      if (repair && mode === 'expense' && i === 13 && !exactReview) {
        exactReview = last
        actions.lead--
        reply = '这只是简略摘要，少了核对编号。'
      } else if (repair && mode === 'expense' && i === 13 && exactReview) {
        if (!JSON.stringify(t.messages.at(-1)).includes('逐字重发'))
          report.errors.push({ role, reason: '缺少清单纠正提醒' })
        else report.repairs = (report.repairs || 0) + 1
        reply = exactReview
      }
    } else if (role === 'policy')
      reply = [
        call('weknora_list_knowledge_bases'),
        call('weknora_search', { query: mode === 'expense' ? '上海住宿标准' : '深圳住宿标准' }),
        call('weknora_read_document', { knowledge_id: 'test-rule' }),
        ...(repair
          ? [
              JSON.stringify({
                ...policy,
                sources: [
                  ...policy.sources,
                  { title: '未读', number: '不适用', clause: '第一条', knowledge_id: 'missing' },
                ],
              }),
            ]
          : []),
        JSON.stringify({ ...policy, city: mode === 'expense' ? '上海' : '深圳' }),
      ][i]
    else if (mode === 'expense')
      reply = [
        call(mcp + 'list_my_applications'),
        call(mcp + 'get_application', { application_no: original.application_no }),
        call(mcp + 'get_form_schema', { form_code: 'TRAVEL_EXPENSE' }),
        JSON.stringify({ state: 'needs_input', missing: ['票据'] }),
        ...(repair ? ['这段不是有效 JSON'] : []),
        JSON.stringify({ state: 'ready', draft: expense }),
        call(mcp + 'submit_application', expense),
        JSON.stringify({ state: 'blocked', error: '拒绝' }),
      ][i]
    else if (mode === 'files')
      reply = [call(mcp + 'query_expense_stats', { quarter: '2026Q3' }), JSON.stringify({ state: 'done' })][i]
    else if (mode === 'withdraw')
      reply = [
        call(mcp + 'list_my_applications'),
        call(mcp + 'get_application', { application_no: withdrawal.application_no }),
        JSON.stringify({ state: 'ready', draft: withdrawal }),
        call(mcp + 'withdraw_application', withdrawal),
        JSON.stringify({ state: 'blocked' }),
      ][i]
    else if (mode === 'status')
      reply = [
        call(mcp + 'list_my_applications'),
        call(mcp + 'get_application', { application_no: sh.progress.application_no }),
        JSON.stringify({ state: 'done' }),
      ][i]
    else
      reply = [
        call(mcp + 'list_my_applications'),
        call(mcp + 'get_form_schema', { form_code: 'TRIP' }),
        ready,
        call(mcp + 'submit_application', trip),
        JSON.stringify({ state: 'blocked', error: '拒绝' }),
      ][i]
    if (repair && ((role === 'policy' && i === 4) || (role === 'approval' && i === 5))) {
      if (!JSON.stringify(t.messages.at(-1)).includes('上次结构校验未通过'))
        report.errors.push({ role, reason: '缺少纠正提醒' })
      else report.repairs = (report.repairs || 0) + 1
    }
    if (
      role === 'approval' &&
      ['submit_application', 'withdraw_application'].some((n) => reply?.name === mcp + n)
    ) {
      const context = JSON.stringify(t.messages.at(-1))
      if (!context.includes('not_requested_for_this_attempt') || !context.includes('本次尚未申请平台授权'))
        report.errors.push({ role, reason: '缺少本轮独立授权状态' })
    }
    console.log(role, i, reply?.name || String(reply).slice(0, 35))
    const base = {
      id: 'chatcmpl-local-' + role + i,
      model: t.model,
      object: 'chat.completion.chunk',
      created: Math.floor(Date.now() / 1000),
    }
    const send = (delta, finish_reason = null) =>
      r.write('data: ' + JSON.stringify({ ...base, choices: [{ index: 0, delta, finish_reason }] }) + '\n\n')
    r.writeHead(200, { 'Content-Type': 'text/event-stream' })
    send({ role: 'assistant', content: '' })
    if (reply?.name)
      send({
        tool_calls: [
          {
            index: 0,
            id: 'call_' + role + i,
            type: 'function',
            function: { name: reply.name, arguments: JSON.stringify(reply.args) },
          },
        ],
      })
    else send({ content: reply || '离线测试已结束' })
    send({}, reply?.name ? 'tool_calls' : 'stop')
    r.end('data: [DONE]\n\n')
  }
  const srv = http.createServer(async (req, r) => {
    const json = (body) => {
      r.writeHead(200, { 'Content-Type': 'application/json' })
      r.end(JSON.stringify(body))
    }
    let raw = ''
    for await (const chunk of req) raw += chunk
    const body = raw ? JSON.parse(raw) : {}
    const url = req.url.split('?')[0]
    if (url.endsWith('/chat/completions')) return answer(r, body)
    if (url === '/mcp') {
      console.log('MCP', req.method, body.method)
      if (req.method !== 'POST') {
        r.writeHead(405)
        r.end()
        return
      }
      if (body.id === undefined) {
        r.writeHead(202)
        r.end()
        return
      }
      let result
      if (body.method === 'server/discover')
        return json({ jsonrpc: '2.0', id: body.id, error: { code: -32601, message: 'Method not found' } })
      if (body.method === 'initialize')
        result = {
          protocolVersion: body.params.protocolVersion,
          capabilities: { tools: {} },
          serverInfo: { name: 'loopback', version: '1.0' },
        }
      else if (body.method === 'tools/list') result = { tools }
      else if (body.method === 'tools/call') {
        const n = body.params.name
        report.calls.push(n)
        if (['submit_application', 'withdraw_application'].includes(n)) report.writes++
        result = {
          content: [{ type: 'text', text: JSON.stringify(read(n) || { ok: false, error: '测试环境禁止写入' }) }],
        }
      }
      return json({ jsonrpc: '2.0', id: body.id, result })
    }
    report.calls.push(url)
    if (url.endsWith('/whoami')) return json(sh.identity)
    if (url.endsWith('/knowledge-bases')) return json({ data: [{ id: 'kb', name: '测试' }] })
    if (url.endsWith('/knowledge/test-rule')) return json({ data: testDoc })
    return json({ data: [testDoc], total: 1 })
  })
  srv.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  const url = 'http://127.0.0.1:' + srv.address().port
  Object.assign(env, {
    YUNFAN_OA_URL: url + '/mcp',
    YUNFAN_KB_URL: url,
    AIHUBMIX_API_KEY: 'offline-only',
    YUNFAN_OA_KEY: 'offline-only',
    YUNFAN_KB_KEY: 'offline-only',
    YUNFAN_ACCOUNT: 'qa-' + Date.now(),
  })
  const patch = join(folder, 'local.patch.yml')
  const config = readFileSync(new URL('../config/cordis.patch.yml', import.meta.url), 'utf8').split(
    '- id: agent-default-model',
  )[0]
  const provider = parseDocument(config).toJS()[0].config.providers.aihubmix
  writeFileSync(
    patch,
    stringify([
      {
        id: 'llm-pi-ai',
        config: { providers: { aihubmix: { ...provider, displayName: 'Local test', baseURL: url + '/v1' } } },
      },
    ]),
  )
  return { patch, report, expense, close: () => srv.close() }
}
