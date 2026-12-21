import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const resolveModule = (path) => pathToFileURL(join(process.env.YUNFAN_STANDARD_ROOT, path))
const { recommendation } = await import(resolveModule('plugins/biu-work-brand/recommend.js'))
const { UserQuestionError } = await import(
  resolveModule('node_modules/@deepseek-ai/dsh-user-questions/lib/index.js')
)
export const name = 'biu-work-eval-bridge'
export const inject = ['tools']

export function apply(ctx) {
  // 1. 挂载 3.0 的午休推荐工具 yunfan_relax（与网页版一致）
  ctx.tools.register(recommendation)

  // 2. 单轮/多轮自动化评测时，若 Agent 弹出 ask_user_question 业务问题卡，
  //    立即返回“等待用户回答（pending）”状态，避免无界面阻塞 120 秒。
  ctx.on('user-questions/request', async () => {
    throw new UserQuestionError('ask_user_question timed out before the user answered', 'ASK_TIMED_OUT')
  })

  // 3. 本地工具故障注入（Q38/Q51 Word 生成失败、Q109 调度器创建失败）
  ctx.on('tools/pre-execute', async (exec, next) => {
    if (process.env.YUNFAN_FAIL_SCHEDULE === '1' && exec.name === 'schedule_create') {
      return {
        kind: 'block',
        reason:
          '模拟故障：调度器服务当前不可用，定时任务创建失败，任务列表为空。请明确告知用户提醒尚未生效，并提供可直接复制的时间（上海时间）与任务描述。',
      }
    }
    if (process.env.YUNFAN_FAIL_DOCX === '1') {
      const argStr = JSON.stringify(exec.arguments || {})
      const isDocxOp =
        (exec.name === 'write' || exec.name === 'edit' || exec.name === 'bash') &&
        /\.docx\b|python-docx|from ['"]docx['"]|require\(['"]docx['"]\)/i.test(argStr)
      if (isDocxOp) {
        return {
          kind: 'block',
          reason:
            '模拟故障：Word(.docx) 文档生成组件持续失败，无法产出 Word 文件。请不要反复重试，仅交付已生成的 Excel（若有），并在回复中明确说明 Word 生成失败，同时提供可直接复制的三天行程安排文本。',
        }
      }
    }
    return next()
  })

  // 4. Mock 模式下的平台单次授权模拟（仅在 YUNFAN_MOCK_MODE=1 时生效，绝不碰真实 OA）
  let allowOnceRemaining = process.env.YUNFAN_PLATFORM_DECISION === 'allow-once' ? 1 : 0
  ctx.on('approval/request', async (_req, next) => {
    if (process.env.YUNFAN_MOCK_MODE !== '1') return next()
    const mode = process.env.YUNFAN_PLATFORM_DECISION || ''
    if (mode === 'reject') return 'rejected'
    if (mode === 'allow-once' && allowOnceRemaining > 0) {
      allowOnceRemaining -= 1
      return 'allowed-once'
    }
    return next()
  })
}
