import { readFileSync } from 'node:fs'
import { secret, kit, save, fixed, missing, local } from './env.mjs'
try {
  local()
  const [oa, model, kb] = readFileSync(0, 'utf8').split('\n')
  const env = process.argv.includes('--manual')
    ? { ...fixed, YUNFAN_OA_KEY: secret(oa), AIHUBMIX_API_KEY: secret(model), YUNFAN_KB_KEY: secret(kb) }
    : await kit(oa)
  if (!env || missing(env).length) process.exit(42)
  save(env)
  console.log('已保存到本项目私有配置。请回到对话说“配好了”。')
} catch (e) {
  console.error(
    /^[\u4e00-\u9fa5]|^OA 认证/.test(e.message) ? e.message : '无法连接课堂服务或配置解析失败，未修改原配置。',
  )
  process.exitCode = 1
}
