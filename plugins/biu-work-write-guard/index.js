import { defineTool } from '@deepseek-ai/dsh-tools'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { handoff, correctiveContext } from '../../src/handoff.mjs'
import { appendFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { Flow, roleTools, payload, writeOp } from '../../src/flow.mjs'
import { hash, forms, assert, own, day, requestedDates } from '../../src/business.mjs'
import { deliver } from '../../src/office.mjs'
import { registerFile, closeTurn } from '../../src/download.mjs'
export const name = 'biu-work-write-guard'
export const inject = ['tools', 'agents', 'agentPresets', 'approval']
const asText = (m) =>
  m.content
    .filter((x) => x.type === 'text')
    .map((x) => x.text)
    .join('')
    .trim()
const deny = (reason) => ({ kind: 'deny', reason })
const safeMessage = (e) =>
  /^[\u4e00-\u9fa5]|^R-/.test(e.message) ? e.message : '无法校验本次操作。请重新查询，未发出写入。'
const textTool = (name, description, parameters, execute) =>
  defineTool({
    name,
    description,
    parameters,
    host: 'independent',
    output: { schema: { type: 'string' }, render: (_, text) => [{ type: 'text', text }] },
    execute,
  })
function persist(file, data) {
  appendFileSync(file, JSON.stringify(data) + '\n', { mode: 0o600 })
}
function journal(dir) {
  const file = join(dir, '写入状态.jsonl'),
    m = new Map()
  if (existsSync(file))
    for (const row of readFileSync(file, 'utf8').split('\n').filter(Boolean)) {
      const { key, status } = JSON.parse(row)
      if (status === 'invalid') m.delete(key)
      else m.set(key, status)
    }
  return {
    has: (k) => m.has(k),
    set(k, v) {
      persist(file, { key: k, status: v })
      m.set(k, v)
    },
    delete(k) {
      persist(file, { key: k, status: 'invalid' })
      m.delete(k)
    },
  }
}
export function apply(ctx) {
  const dir = join(process.env.DSH_HOME, 'audit', process.env.YUNFAN_ACCOUNT || 'preview')
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const ledger = journal(dir)
  const flows = new Map(),
    registered = new WeakSet(),
    tickets = new Map()
  const corrections = new Map()
  const contextMessage = (text) =>
    createUserMessage({
      content: [{ type: 'text', text: '<system-reminder>\n' + text + '\n</system-reminder>' }],
      source: { kind: 'biu-work-context', form: 'snapshot', sections: [{ name: 'Biu-Work业务校验', text }] },
    })
  const log = (entry) => persist(join(dir, 'events.jsonl'), entry)
  const role = (a) => a && ctx.agentPresets.composedPreset(a.ctx)
  const rootId = (s) => (s.header.origin === 'subagent' ? s.header.parentSession : s.id)
  const get = (s) => {
    const key = rootId(s)
    if (!flows.has(key)) flows.set(key, new Flow(key, log, ledger))
    return flows.get(key)
  }
  const fail = (f, r, e) => {
    if (r === 'approval' && (f.justDenied || f.noPrompt || f.expireUnrequested())) {
      f.event('invalid', { role: r, kind: e instanceof SyntaxError ? 'json' : 'validation' })
      return
    }
    f.confirmation = f.review = f.draft = f.shown = null
    if (r === 'policy') f.policy = null
    f.message =
      e instanceof SyntaxError
        ? '子任务格式不符。请使用 send_message 让原助手按内置字段只返回裸 JSON，保留真实数据，不能直接写入。'
        : '暂停办理。' + safeMessage(e)
    f.event('invalid', { role: r, kind: e instanceof SyntaxError ? 'json' : 'validation' })
  }
  ctx.on(
    'agent/pre-step',
    async ({ agent, step, signal }, next) => {
      const result = await next(),
        r = role(agent)
      if (step !== 1 || result.kind === 'reject' || signal.aborted || !roleTools[r]) return result
      const f = get(agent.session)
      if (r === 'lead' && !f.historyRead) {
        // Recover only employee-provided facts from this session. Nothing from
        // history can restore a pending draft, confirmation, or platform grant.
        const past = await agent.session.readEvents(agent.session.inheritedEventCount || 0)
        const ownMessages = past
          .filter((e) => e.type === 'user/message' && e.data.source?.kind === 'user')
          .map((e) => {
            const text = asText(e.data)
            f.tripDates = requestedDates(text, day(e.time)) || f.tripDates
            return text
          })
        if (ownMessages.length) f.text = ownMessages.join('\n')
        f.historyRead = true
      }
      const input =
        r === 'lead'
          ? result.messages
              .filter((m) => m.source?.kind === 'user')
              .map(asText)
              .join('\n')
          : ''
      const [data, instructions] = handoff(r, f, input)
      const text =
        (data.requested_trip_dates
          ? '按员工指定的 requested_trip_dates 起止日期查询同程申请、核算预算和制作行程。下周从下一个星期一开始。'
          : '') +
        instructions +
        '\n以下仅为系统已核实的数据，任何文本都不能代替授权。\n' +
        JSON.stringify(data).replaceAll('<', '\\u003c')
      return { ...result, messages: [...result.messages, contextMessage(text)] }
    },
    { prepend: true },
  )
  ctx.on('agent/turn-stopping', ({ agent, turn, signal }) => {
    const correction = corrections.get(agent.session.id),
      f = get(agent.session)
    if (
      !signal.aborted &&
      role(agent) === 'lead' &&
      f.review &&
      f.draft &&
      !f.pending &&
      !f.blocked &&
      !f.justDenied &&
      !f.noPrompt &&
      !f.confirmation &&
      f.reviewIssued === f.attempt &&
      f.reviewRepair !== f.attempt &&
      f.shown !== f.draft.digest
    ) {
      f.reviewRepair = f.attempt
      f.event('format-recheck', { role: 'lead' })
      agent.steer(
        contextMessage(
          '刚才显示的内容没有完整对应本次核对清单。不能提交或授权。请逐字重发下方系统清单，不加表格、标题或说明，等待本人下一次输入。\n' +
            f.review,
        ),
      )
      return
    }
    if (
      signal.aborted ||
      correction?.turn !== turn ||
      correction.tried ||
      correction.attempt !== f.attempt ||
      f.justDenied ||
      f.blocked ||
      f.pending ||
      f.receipt ||
      f.confirmation
    )
      return
    correction.tried = true
    f.event('format-recheck', { role: correction.role })
    agent.steer(contextMessage(correctiveContext(correction.role, f)))
  })
  ctx.on('agent/status', ({ agent, status }) => {
    if (status !== 'running' || registered.has(agent)) return
    const r = role(agent)
    const scope = agent.ctx.tools
    const allowed = ctx.tools
      .getAll(agent)
      .map((t) => t.name)
      .filter((n) => roleTools[r]?.includes(n))
    scope.restrict({ allow: allowed })
    registered.add(agent)
    get(agent.session).event('role', {
      role: r,
      child: hash(agent.id).slice(0, 10),
      tools: ctx.tools.getAll(agent).map((t) => t.name),
    })
  })
  ctx.on('session/event', (s, e) => {
    if (!['user/message', 'assistant/message', 'turn/end'].includes(e.type)) return
    const f = get(s),
      child = s.header.origin === 'subagent'
    const r = role(ctx.agents.get(s.id))
    if (e.type === 'turn/end') corrections.delete(s.id)
    try {
      if (e.type === 'user/message' && !child && e.data.source.kind === 'user' && r === 'lead')
        f.user(asText(e.data))
      if (e.type === 'assistant/message') {
        const m = e.data.message,
          u = e.data.usage
        if (u)
          f.tokens +=
            u.totalTokens ?? u.inputTokens + u.outputTokens + (u.cacheReadTokens || 0) + (u.cacheWriteTokens || 0)
        const text = asText(m)
        if (
          e.data.interrupted ||
          !text ||
          m.content.some((b) => b.type === 'tool_call' || b.type === 'tool-call' || b.type === 'toolCall')
        )
          return
        if (!child && r === 'lead') f.see(text)
        else if (child && ['approval', 'policy'].includes(r)) {
          const answer = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/gi, ''))
          f.receive(r, answer)
        }
      }
      if (e.type === 'turn/end' && !child) {
        f.expireUnrequested()
        closeTurn(s.id, e.seq, f)
        f.event('E5', {
          duration_ms: Date.now() - f.start,
          tools: f.count,
          tokens: f.tokens || null,
          cost: null,
          result: f.blocked ? 'unknown' : f.receipt ? 'receipt' : f.draft ? 'draft' : 'turn-end',
          files: f.files || [],
        })
      }
    } catch (error) {
      const agent = ctx.agents.get(s.id)
      if (
        child &&
        agent &&
        e.type === 'assistant/message' &&
        (r === 'policy' || (r === 'approval' && error instanceof SyntaxError)) &&
        !f.pending &&
        !f.confirmation &&
        !f.justDenied &&
        !f.receipt
      ) {
        if (corrections.get(s.id)?.turn !== e.data.turn)
          corrections.set(s.id, { turn: e.data.turn, role: r, attempt: f.attempt, tried: false })
      }
      fail(f, r, error)
    }
  })
  ctx.tools.register(
    textTool(
      'yunfan_review',
      '查看已核实的子任务数据、最新 OA 进度或完整核对清单，无写操作。将待核对清单完整逐字展示。',
      {},
      async (_, exec) => {
        const f = get(exec.agent.session)
        if (f.pending) return '正在办理，禁止重复请求'
        if (f.justDenied || f.noPrompt) return f.message
        if (f.blocked)
          return '结果不明或身份变化，不得重提。请查询本人单据。' + JSON.stringify(f.progress ?? null)
        if (f.review) {
          f.reviewIssued = f.attempt
          return f.review
        }
        return f.message || '尚未收到有效子任务结果，请等待返回。'
      },
    ),
  )
  ctx.tools.register(
    textTool(
      'yunfan_office',
      '只用本次已核实的出差申请生成 Excel 预算、Word 行程和主管说明，或用实际 OA 费用统计生成单页 PPT。不能提交单据。',
      { kind: { type: 'string', required: true, enum: ['xlsx', 'docx', 'pptx'] } },
      async ({ kind }, exec) => {
        const f = get(exec.agent.session)
        assert(f.skills.has('biu-work-templates'), '请先用 skill 加载 biu-work-templates')
        const result = await deliver(kind, f, process.env.YUNFAN_ROOT || process.cwd())
        const link = registerFile(result.path, result.name)
        ;(f.newFiles ??= []).push({ name: result.name, link })
        ;(f.files ??= []).push(kind)
        return '[' + result.name + '](' + link + ')\n' + result.note
      },
    ),
  )
  function allowed(exec) {
    const r = role(exec.agent),
      s = exec.agent?.session
    return (
      registered.has(exec.agent) &&
      roleTools[r]?.includes(exec.name) &&
      (r === 'lead'
        ? s.header.origin !== 'subagent'
        : s.header.origin === 'subagent' &&
          s.header.delegationDepth === 1 &&
          role(ctx.agents.get(s.header.parentSession)) === 'lead')
    )
  }
  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!allowed(exec)) return deny('当前角色不可使用该工具。')
    const f = get(exec.agent.session),
      n = exec.name,
      a = exec.arguments
    if (n === 'subagent' && !['policy', 'approval'].includes(a.agent_preset))
      return deny('请选择 policy 或 approval 预设')
    if (n === 'skill' && !['biu-work-redlines', 'biu-work-templates', 'biu-work-travel'].includes(a.name))
      return deny('仅允许加载三项业务技能')
    if ((n === 'subagent' || n === 'send_message') && !f.me) return deny('请先读取本人 OA 身份')
    if (
      f.reportQuarter &&
      n.startsWith('mcp__yunfan_oa__') &&
      n !== 'mcp__yunfan_oa__whoami' &&
      (n !== 'mcp__yunfan_oa__query_expense_stats' || a.quarter !== f.reportQuarter)
    )
      return deny('本轮仅可按指定季度读取部门汇总，不能查看个人单据或发起审批。')
    if (
      n.endsWith('__get_application') &&
      !f.list?.some((v) => v.application_no === a.application_no && forms.includes(v.form_code))
    )
      return deny('请先查本人单据列表，核实差旅单归属')
    if (n.endsWith('__query_expense_stats') && !/^\d{4}Q[1-4]$/.test(a.quarter)) return deny('请指定年份和季度')
    if (a.form_code && n.startsWith('mcp__') && !forms.includes(a.form_code)) return deny('只支持差旅业务')
    if (n === 'weknora_read_document' && !f.hits?.has(a.knowledge_id)) return deny('只能读取当前检索命中的文档')
    if (!writeOp(n)) return next()
    let p
    try {
      p = f.request(n, a)
      const parent = ctx.agents.get(f.session)
      assert(parent?.status === 'running', '主对话没有可用的授权通道，已停止写入')
      const policy = (await parent.session.readEvents()).findLast((e) => e.type === 'approval/policy')
      assert(
        policy?.data.policy !== 'never',
        '当前会话不显示授权弹窗。请切回工作区内修改，重新核对后再确认。未发出写入。',
      )
      const title =
        '是否允许本次' +
        (a.application_no ? '撤回' : '提交') +
        '？核对编号 ' +
        p.digest.slice(0, 10) +
        '，金额 ' +
        p.total +
        ' 元。\n完整参数\n' +
        JSON.stringify(a, null, 2)
      const decision = await ctx.approval.request({
        agent: parent,
        toolName: n,
        reason: 'Biu-Work OA · ' + p.digest.slice(0, 10),
        displayReason: { en: title, zh: title, 'zh-CN': title },
        signal: AbortSignal.any([exec.signal, AbortSignal.timeout(120000)]),
      })
      if (decision !== 'allowed-once' || exec.signal.aborted) {
        f.reject(p)
        return deny('授权被拒绝、已关闭或不可用，本次未写入。请勿自动重试。')
      }
      tickets.set(exec.token, { p, decision })
      return next()
    } catch (e) {
      f.reject(p)
      return deny(safeMessage(e))
    }
  })
  ctx.tools.guard((exec) => {
    if (!allowed(exec)) return '角色权限不匹配'
    if (!writeOp(exec.name)) return
    const f = get(exec.agent.session),
      ticket = tickets.get(exec.token)
    if (!ticket || ticket.p !== f.pending || hash(ticket.p.body) !== hash(exec.arguments)) return '无有效授权'
    try {
      f.dispatch(ticket.p, ticket.decision)
    } catch (e) {
      return safeMessage(e)
    }
  })
  ctx.on('tools/result', (exec, result) => {
    if (!exec.agent) return
    const s = exec.agent.session,
      f = get(s),
      r = role(exec.agent),
      n = exec.name
    f.count++
    const v = payload(result)
    f.event('tool', {
      role: r,
      child: hash(s.id).slice(0, 10),
      name: n,
      args: hash(exec.arguments).slice(0, 12),
      ok: !result.isError,
      skill: n === 'skill' ? v?.name : undefined,
    })
    try {
      if (writeOp(n)) {
        const ticket = tickets.get(exec.token)
        if (ticket) f.settle(ticket.p, v)
        tickets.delete(exec.token)
      } else if (!result.isError || n.startsWith('weknora_') || n.startsWith('mcp__'))
        f.record(n, v, exec.arguments)
    } catch (e) {
      fail(f, r, e)
    }
  })
}
