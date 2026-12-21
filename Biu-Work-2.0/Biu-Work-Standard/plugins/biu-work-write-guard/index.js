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
}
