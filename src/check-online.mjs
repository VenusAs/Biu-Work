import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createTools, resolveConfig, WeknoraClient } from '@wxg-prc-cpg/dsh-weknora'
import { payload, roleTools } from './flow.mjs'
import { assert } from './business.mjs'
import { modelURL, backup, primary } from './model.mjs'
const signal = () => AbortSignal.timeout(30000)
export async function withOA(env, read) {
  const client = new Client(
    { name: 'biu-work-readonly', version: '1.0' },
    { capabilities: {}, versionNegotiation: { mode: 'auto' } },
  )
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(env.YUNFAN_OA_URL), {
        requestInit: { headers: { Authorization: 'Bearer ' + env.YUNFAN_OA_KEY }, redirect: 'error' },
      }),
      { signal: signal() },
    )
    const list = (await client.listTools(undefined, { signal: signal() })).tools.map((t) => t.name)
    const names = ['whoami', ...roleTools.approval.map((n) => n.split('__').at(-1))]
    assert(
      names.every((n) => list.includes(n)),
      '缺少 OA 工具',
    )
    const fetchRead = async (name, args = {}) => {
      assert(
        ['whoami', 'list_my_applications', 'get_application', 'get_form_schema', 'query_expense_stats'].includes(
          name,
        ),
        '诊断工具仅支持只读操作',
      )
      const result = await client.callTool({ name, arguments: args }, { signal: signal() })
      assert(!result.isError, '读取失败')
      return payload({ value: result })
    }
    const me = await fetchRead('whoami')
    assert(me?.工号 && me?.职级, '无法读取当前身份')
    const docs = await fetchRead('list_my_applications')
    assert(Array.isArray(docs?.applications), '无法读取本人单据')
    const get = (name, args) => {
      if (name === 'get_application')
        assert(
          docs.applications.some(
            (d) => d.application_no === args?.application_no && ['TRIP', 'TRAVEL_EXPENSE'].includes(d.form_code),
          ),
          '仅能读取本人差旅单据',
        )
      if (name === 'get_form_schema')
        assert(['TRIP', 'TRAVEL_EXPENSE'].includes(args?.form_code), '仅检查差旅表单')
      return fetchRead(name, args)
    }
    return await read({ me, list: docs.applications, get })
  } finally {
    await client.close().catch(() => {})
  }
}
export const checkOA = (env) => withOA(env, () => '身份和本人单据读取成功，8 项 OA 工具已注册')
export function readerKB(env) {
  const cfg = resolveConfig({
    baseUrl: env.YUNFAN_KB_URL,
    apiKey: env.YUNFAN_KB_KEY,
    maxResults: 6,
    maxChunkChars: 1200,
    requestTimeoutMs: 30000,
    resourceUrls: 'handle',
    tools: { listKnowledgeBases: true, search: true, readDocument: true, ask: false },
  })
  const tools = createTools(new WeknoraClient(cfg), cfg)
  const get = (suffix, args = {}) =>
    tools.find((t) => t.name === 'weknora_' + suffix).execute(args, { signal: signal() })
  return get
}
export async function checkKB(env) {
  const get = readerKB(env)
  const list = await get('list_knowledge_bases')
  assert(list.count > 0, '无可见知识库')
  const hits = await get('search', { query: '差旅费用标准与出差申请规定 住宿标准' })
  const knowledge_id = hits.results?.[0]?.knowledge_id
  assert(knowledge_id, '未检索到差旅制度')
  const text = await get('read_document', { knowledge_id })
  assert(text?.content && text.knowledge_id === knowledge_id, '无法读取制度原文')
  return '已列库、检索并读取原文'
}
export async function checkModel(env, endpoint = modelURL()) {
  assert([primary, backup].includes(endpoint), '模型地址不匹配')
  const r = await fetch(endpoint + '/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + env.AIHUBMIX_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'deepseek-v4.1-flash',
      thinking: { type: 'disabled' },
      messages: [{ role: 'user', content: '连接测试。请只回复“收到”。' }],
      max_tokens: 256,
    }),
    signal: signal(),
    redirect: 'error',
  })
  if (!r.ok) {
    const body = await r.text()
    const reason = /insufficient|余额|quota|额度/i.test(body)
      ? '额度不足'
      : /model.{0,30}(?:not found|unavailable)|模型不可用/i.test(body)
        ? '模型不可用'
        : /cloudflare|captcha/i.test(body)
          ? '网络访问受限'
          : ''
    throw Error('模型 HTTP ' + r.status + ' ' + reason)
  }
  const json = await r.json()
  assert(
    json.choices?.[0]?.message?.content,
    json.choices?.[0]?.finish_reason === 'length' ? '模型输出达到长度限制' : '模型无回复',
  )
  assert(
    !json.choices[0].message.reasoning_content && !json.usage?.completion_tokens_details?.reasoning_tokens,
    '模型仍返回思考内容',
  )
  return '已指定关闭思考，未返回思考内容，用量 ' + (json.usage?.total_tokens ?? '未知') + ' tokens'
}
export async function diagnostics(env, endpoint = modelURL()) {
  let ok = true
  for (const [name, fn] of Object.entries({
    'OA MCP': checkOA,
    WeKnora: checkKB,
    AIHubMix: (env) => checkModel(env, endpoint),
  })) {
    try {
      console.log(name, '通过', await fn(env))
    } catch (e) {
      ok = false
      const transport = String(e.cause?.code ?? '')
      const reason = /401/.test(e.message)
        ? '认证失败，请核对本机 Key'
        : name === 'WeKnora' && /403/.test(e.message)
          ? '无权限，请核对访问范围与 resourceUrls 设定'
          : /^模型 (?:HTTP \d{3}) ?(?:额度不足|网络访问受限|模型不可用)?$|^模型(?:输出达到长度限制|无回复)$|^未检索到差旅制度$|^无法读取制度原文$|^无可见知识库$/.test(
                e.message,
              )
            ? e.message
            : /^(?:E[A-Z_]{3,23}|UND_ERR_[A-Z_]+|CERT_[A-Z_]+|UNABLE_TO_[A-Z_]+)$/.test(transport)
              ? transport
              : e.name === 'TimeoutError'
                ? '连接超时'
                : '请检查服务地址、权限、数据或网络'
      console.log(name, '未通过', reason)
    }
  }
  return ok
}
