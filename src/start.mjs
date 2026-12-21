import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { local, missing, root } from './env.mjs'
import { prepare, profile, home, dsh, cwd } from './profile.mjs'
import { hash } from './business.mjs'
import { modelURL, rememberRoute, primary, backup } from './model.mjs'
async function port(preferred) {
  return new Promise((resolve, reject) => {
    const s = createServer()
    s.once('error', (e) => (e.code === 'EADDRINUSE' && preferred ? resolve(port(0)) : reject(e)))
    s.listen(preferred, '127.0.0.1', () => {
      const number = s.address().port
      s.close(() => resolve(number))
    })
  })
}
const config = local()
const env = prepare()
for (const k of [
  'YUNFAN_OA_KEY',
  'AIHUBMIX_API_KEY',
  'YUNFAN_KB_KEY',
  'DSH_PERMISSION_MODE',
  'DSH_BUNDLED_SKILL_DIR',
])
  delete env[k]
const options = process.argv.slice(2)
const preview = missing(config).length > 0 || options.includes('--preview')
const id = preview ? 'preview' : hash(config.YUNFAN_OA_KEY).slice(0, 20)
env.YUNFAN_ACCOUNT = id
env.DSH_AGENTS_HOME = join(home, 'private')
env.DSH_PERMISSION_MODE = 'workspace-write'
env.DSH_TELEMETRY_MODE = 'OFF'
env.YUNFAN_ROOT = cwd
if (!preview) Object.assign(env, config)
else console.log('尚未连接课堂账号。仅可预览界面，请在本机终端运行 ./配置Biu-Work 。')
const args = ['--profile', 'biu-work']
const check = spawnSync(dsh, [...args, '--dump-config'], { cwd, env, stdio: 'ignore' })
const declared =
  readFileSync(join(profile, 'cordis.patch.yml'), 'utf8') + readFileSync(join(profile, 'package.json'), 'utf8')
if (
  check.status !== 0 ||
  ![
    'biu-work-lead',
    'biu-work-policy',
    'biu-work-approval',
    'biu-work-write-guard',
    'biu-work-brand',
    'deepseek-v4.1-flash',
  ].every((x) => declared.includes(x))
)
  throw Error('配置核验失败，已停止启动。')
if (options.includes('--check')) {
  console.log(
    'dsh',
    JSON.parse(readFileSync(join(root, 'node_modules/@deepseek-ai/dsh/package.json'))).version,
    '· biu-work 配置可加载，已检查三个角色和两个项目插件。',
  )
  console.log('未配置项', missing(config).join('、') || '无。尚需实际联调。')
  process.exit(0)
}
if (options.includes('--online-check')) {
  if (preview) {
    console.log('缺少本地配置，未发出网络请求。')
    process.exit(2)
  }
  const { diagnostics } = await import('./check-online.mjs')
  const endpoint = options.includes('--official-backup')
    ? backup
    : options.includes('--primary')
      ? primary
      : modelURL()
  console.log('本次模型地址', endpoint)
  const ok = await diagnostics(config, endpoint)
  if (ok && endpoint !== modelURL()) {
    rememberRoute(endpoint)
    console.log('本项目的模型线路已保存，重启后生效。')
  }
  process.exit(ok ? 0 : 1)
}
const number = await port(3090)
const child = spawn(
  dsh,
  [
    ...args,
    '--host',
    '127.0.0.1',
    '--port',
    String(number),
    ...(options.includes('--no-open') || (!env.DISPLAY && process.platform === 'linux') ? ['--no-open'] : []),
  ],
  { cwd, env, stdio: ['inherit', 'pipe', 'pipe'] },
)
for (const file of [child.stdout, child.stderr])
  file.on('data', (buf) => {
    let line = buf.toString()
    if (!preview)
      for (const key of [config.YUNFAN_OA_KEY, config.AIHUBMIX_API_KEY, config.YUNFAN_KB_KEY])
        line = line.replaceAll(key, '[已隐藏]')
    if (preview || /127\.0\.0\.1:\d+/.test(line)) process.stdout.write(line)
    else if (/\[E\]|\bERROR\b/.test(line)) console.error('宿主报告错误，请检查配置及网络。')
  })
child.on('exit', (code) => {
  process.exitCode = code ?? 0
})
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal))
