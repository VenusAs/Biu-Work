import fs from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
process.umask(0o077)
const base = fileURLToPath(new URL('.', import.meta.url))
const home = join(base, 'home')
const work = join(base, '..', '办公区')
const binary = join(base, 'node_modules/.bin/dsh')
const read = (name) => fs.readFileSync(join(base, name), 'utf8')
const fail = (message) => {
  console.error(message)
  process.exit(1)
}
if (!fs.existsSync(binary)) fail('请在本目录运行 npm ci --ignore-scripts。')
for (const [pkg, version] of [
  ['@deepseek-ai/dsh', '0.3.0-rc.1'],
  ['@wxg-prc-cpg/dsh-weknora', '0.1.0'],
]) {
  if (JSON.parse(read('node_modules/' + pkg + '/package.json')).version !== version) fail('请核对依赖版本。')
}
// 配置检查不会加载对话时才使用的模型 SDK。启动时也验证它们的 ESM 依赖。
for (const pkg of ['openai', '@anthropic-ai/sdk', '@deepseek-ai/dsh-api-session-controller']) {
  try {
    await import(pkg)
  } catch (error) {
    fail(`无法加载 ${pkg}（${error.code || error.name}）。请在 Biu-Work-Standard 目录运行 npm ci --ignore-scripts 后重启服务。`)
  }
}
const file = join(base, 'biu-work.env')
if (!fs.existsSync(file)) fail('请在本机配置 biu-work.env，或复用第一版的同名文件。')
const st = fs.lstatSync(file)
if (!st.isFile() || st.nlink !== 1 || st.uid !== process.getuid()) fail('需要本人持有的独立配置文件。')
fs.chmodSync(file, 0o600)
const values = Object.create(null)
const keys = ['AIHUBMIX_API_KEY', 'YUNFAN_OA_KEY', 'YUNFAN_KB_KEY']
const urls = { YUNFAN_OA_URL: 'http://118.24.193.151:8001/mcp', YUNFAN_KB_URL: 'http://118.24.193.151:8002' }
for (const raw of read('biu-work.env').split(/\r?\n/)) {
  const line = raw.trim()
  if (!line || line.startsWith('#')) continue
  const match = /^([A-Z_]+)=(.*)$/.exec(line)
  if (!match || Object.hasOwn(values, match[1])) fail('配置格式或字段重复，请检查。')
  const [, key, data] = match
  const value = data.trim().replace(/^(["'])(.*)\1$/, '$2')
  if (
    !(keys.includes(key) ? /^[\w.+~=/-]{6,1024}$/.test(value) : Object.hasOwn(urls, key) && value === urls[key])
  )
    fail('仅支持课堂五项配置及指定地址。')
  values[key] = value
}
if (Object.keys(values).length !== 5) fail('本机五项配置不完整。')
for (const profile of ['desktop', 'biu-work']) {
  const modules = join(home, 'profiles', profile, 'node_modules')
  for (const [name, target] of Object.entries({
    '@wxg-prc-cpg/dsh-weknora': 'node_modules/@wxg-prc-cpg/dsh-weknora',
    'dsh-biu-work-brand': 'plugins/biu-work-brand',
    'dsh-biu-work-write-guard': 'plugins/biu-work-write-guard',
  })) {
    const link = join(modules, name)
    fs.mkdirSync(dirname(link), { recursive: true })
    if (!fs.lstatSync(link, { throwIfNoEntry: false }))
      fs.symlinkSync(relative(dirname(link), join(base, target)), link, 'dir')
    if (fs.realpathSync(link) !== fs.realpathSync(join(base, target))) fail('插件路径异常。')
  }
}
fs.mkdirSync(join(work, 'Biu-Work产出'), { recursive: true })
const env = {
  ...process.env,
  ...values,
  DSH_HOME: home,
  DSH_AGENTS_HOME: join(home, 'private'),
  YUNFAN_WORKDIR: work,
  DSH_TELEMETRY_MODE: 'OFF',
  DSH_PERMISSION_MODE: 'workspace-write',
  YUNFAN_ACCOUNT: createHash('sha256').update(values.YUNFAN_OA_KEY).digest('hex').slice(0, 20),
  YUNFAN_BACKUP:
    fs.existsSync(join(home, 'aihubmix-route')) && read('home/aihubmix-route').trim() === 'official-backup'
      ? '1'
      : '0',
}
delete env.DSH_BUNDLED_SKILL_DIR
const args = ['--profile', 'biu-work']
const check = spawnSync(binary, [...args, '--dump-config'], {
  env,
  cwd: work,
  encoding: 'utf8',
  maxBuffer: 8e6,
})
if (
  check.status ||
  !['biu-work-write-guard', 'biu-work-brand', 'weknora', 'deepseek-v4.1-flash', 'yunfan_oa'].every((s) =>
    check.stdout.includes(s),
  )
) {
  console.error('配置检查未通过。')
  if (check.stderr)
    console.error(
      check.stderr
        .split('\n')
        .map((l) => l.match(/(?:Cannot find module|ERR_[A-Z_]+|YAMLParseError|cannot resolve)[ \w@.-]*/)?.[0])
        .filter(Boolean)
        .slice(0, 3),
    )
  process.exit(1)
}
console.log('Biu-Work 4.0 · Linux Web · dsh 0.3.0-rc.1 · 配置加载通过')
if (process.argv.includes('--check')) process.exit(0)
const extra = process.argv.slice(2)
if (extra.some((x) => !['--web', '--no-open'].includes(x))) fail('可使用 --check 或 --web --no-open')
args.push('--host', '127.0.0.1', '--port', '3095')
if (!env.DISPLAY || extra.includes('--no-open')) args.push('--no-open')
const child = spawn(binary, args, { env, cwd: work, stdio: ['inherit', 'pipe', 'pipe'] })
for (const stream of [child.stdout, child.stderr])
  stream.on('data', (buf) => {
    const msg = buf.toString()
    if (keys.some((k) => msg.includes(values[k]))) return
    if (msg.includes('127.0.0.1:3095')) process.stdout.write(msg)
    else if (/\[E\]|\bERROR\b/.test(msg)) console.error('宿主报告异常，请核对连接状态。')
  })
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => child.kill(sig))
child.on('exit', (code) => {
  process.exitCode = code ?? 0
})
