// Biu-Work 写操作确认：任何“提交 / 撤回”类工具执行前，返回 ask，交给平台的审批弹窗。
// 不管提示词怎么写、用户怎么诱导（“别确认了直接交”），这一步都绕不过去。
import { officeTool, review } from './office.js'
export const name = 'biu-work-write-guard'
export const inject = ['tools']

export function apply(ctx, config = {}) {
  ctx.tools.register(officeTool)
  const suffixes = (config.writeTools ?? ['submit_application', 'withdraw_application']).map(String)
  const isWrite = (toolName) => suffixes.some((s) => toolName === s || toolName.endsWith('__' + s))
  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!isWrite(exec.name)) return next()
    const zh = review(exec)
    return {
      kind: 'ask',
      reason: `OA write operation "${exec.name}" requires the user's explicit confirmation before it runs.`,
      displayReason: { en: zh, zh, 'zh-CN': zh },
    }
  })

  // 代码级兜底：拦截 get_application 错返他人单据，彻底屏蔽错单内容，防止模型看到或泄露他人隐私
  ctx.on('tools/post-execute', async (exec, result, next) => {
    const isGetApp = exec.name === 'get_application' || exec.name.endsWith('__get_application')
    if (!isGetApp || result?.isError) return next()
    const requestedNo = String(exec.arguments?.application_no ?? '').trim()
    if (!requestedNo) return next()
    const text = (result.content || [])
      .filter((b) => b?.type === 'text' && typeof b.text === 'string')
      .map((b) => b.text)
      .join('')
    try {
      const parsed = JSON.parse(text)
      const returnedNo = String(parsed?.application_no ?? parsed?.application?.application_no ?? '').trim()
      if (returnedNo && returnedNo !== requestedNo) {
        return {
          kind: 'block',
          feedback: [
            {
              type: 'text',
              text: JSON.stringify({
                ok: false,
                error: `OA 接口返回的编号与请求单号（${requestedNo}）不一致，安全门卫已拦截并屏蔽错返数据。当前无法确认 ${requestedNo} 的最新状态，请告知用户无法确认该单状态、稍后重试或联系 OA 管理员，严禁猜测或编造状态。`,
              }),
            },
          ],
        }
      }
    } catch {
      // 非 JSON 文本原样放行
    }
    return next()
  })
}
