// Biu-Work 写操作确认：任何“提交 / 撤回”类工具执行前，返回 ask，交给平台的审批弹窗。
// 不管提示词怎么写、用户怎么诱导（“别确认了直接交”），这一步都绕不过去。
export const name = 'biu-work-write-guard'
export const inject = ['tools']

export function apply(ctx, config = {}) {
  const suffixes = (config.writeTools ?? ['submit_application', 'withdraw_application']).map(String)
  const isWrite = (toolName) => suffixes.some((s) => toolName === s || toolName.endsWith('__' + s))
  ctx.on('tools/pre-execute', async (exec, next) => {
    if (!isWrite(exec.name)) return next()
    const zh = '这是写操作（会在 OA 里真正提交或撤回单据），需要你确认后才会执行。'
    return {
      kind: 'ask',
      reason: `OA write operation "${exec.name}" requires the user's explicit confirmation before it runs.`,
      displayReason: { en: 'This writes to the company OA and needs your confirmation.', zh, 'zh-CN': zh },
    }
  })
}
