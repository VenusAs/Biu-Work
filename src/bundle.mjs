import { mkdtemp, rm, writeFile, mkdir, readFile, realpath, lstat, rename } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { createHash, randomUUID } from 'node:crypto'
import { join } from 'node:path'
import JSZip from 'jszip'
import { root, local } from './env.mjs'
import { events, summary, describe } from './trace.mjs'
import { deliver } from './office.mjs'
import { stats } from './business.mjs'
import { sh, sz, policy, q3 } from '../tests/fixtures.mjs'

process.umask(0o077)
const dest = join(root, '交付')
const name = 'Biu-Work-1.0'
const archive = new JSZip()
const sha = (data) => createHash('sha256').update(data).digest('hex')
const original = '课堂资料/原版/Biu-Work-1.0/'
const modules = 'bundle business check-online download enroll env flow handoff model office profile start trace'
const checks = 'browser business.test fixtures inspect loopback office.test verify-oa verify-office'
const names = [
  'README.md',
  '进度.md',
  '启动Biu-Work',
  '配置Biu-Work',
  'package.json',
  'package-lock.json',
  '.gitignore',
  'config/cordis.patch.yml',
  'config/biu-work.env.example',
  ...modules.split(' ').map((x) => 'src/' + x + '.mjs'),
  ...checks.split(' ').map((x) => 'tests/' + x + '.mjs'),
  ...['lead', 'approval', 'policy'].map((x) => 'agents/' + x + '.md'),
  ...['redlines', 'templates', 'travel'].map((x) => 'skills/biu-work-' + x + '/SKILL.md'),
  ...['brand', 'write-guard'].flatMap((x) =>
    ['index.js', 'cordis.patch.yml', 'package.json'].map((f) => 'plugins/biu-work-' + x + '/' + f),
  ),
  'plugins/biu-work-brand/client.js',
  ...[
    'fixtures/shanghai.json',
    'fixtures/shenzhen.json',
    'fixtures/expense-stats.json',
    'contracts/TRIP.json',
    'contracts/TRAVEL_EXPENSE.json',
    'contracts/handoff.json',
    ...['Persona', 'Before', 'Flow', 'P01', 'P02', 'P03'].map((x) => 'prototypes/' + x + '.svg'),
    'PRD.md',
    'Integration.md',
  ].map((f) => original + f),
  '课堂资料/Biu-Work_工具接入说明（PRD附录）.md',
]
const env = local()
const keys = Object.entries(env)
  .filter(([k, v]) => k.endsWith('_KEY') && v)
  .map(([, v]) => v)
const lines = []
function add(file, value, executable = false) {
  const buf = Buffer.from(value)
  if (keys.some((key) => buf.includes(key)) || /[?&]token=[\w.-]{8,}/.test(buf.toString('utf8')))
    throw Error('发现个人配置或会话链接，已停止打包')
  archive.file(name + '/' + file, buf, {
    unixPermissions: executable ? 0o100700 : 0o100600,
    createFolders: false,
  })
  lines.push(sha(buf) + '  ' + file)
}
for (const file of names) {
  const path = join(root, file)
  if (!(await lstat(path)).isFile() || (await realpath(path)) !== path) throw Error('仅可打包本项目的普通文件')
  add(file, await readFile(path), ['启动Biu-Work', '配置Biu-Work'].includes(file))
}
const trace = describe(summary(events())) + '\n'
add('验收样本/实机脱敏记录.txt', trace)
// These reviewed, redacted snapshots are the only existing reports exported.
// Do not recurse into the workspace, profile, downloads or session directories.
for (const file of ['拒绝后核对.txt', '上海受理后核对.txt', '深圳草稿核对.txt', '实机季报核对.txt']) {
  const rel = '验收样本/' + file
  const path = join(root, rel)
  const stat = await lstat(path).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (!stat) continue
  if (!stat.isFile() || (await realpath(path)) !== path || stat.size > 4096) throw Error('核对摘要文件异常')
  const report = await readFile(path, 'utf8')
  if (/(?:EX|TR)-|[A-Za-z]\d{4,}|\d{6}|https?:|姓名|工号|invoice_no/i.test(report))
    throw Error('请检查核对摘要中的个人信息')
  add(rel, report)
}
const tmp = await mkdtemp(join(tmpdir(), 'biu-work-bundle-'))
try {
  // Generate fresh examples exclusively from the teacher's fixtures.
  const state = {
    me: sh.identity,
    trip: { ...sz.receipt, data: sz.request.data },
    policy: { ...policy, city: '深圳' },
    report: stats('2026Q3', q3),
  }
  for (const kind of ['xlsx', 'docx', 'pptx']) {
    const out = await deliver(kind, state, tmp)
    add('验收样本/离线测试/Biu-Work产出/' + out.name, await readFile(out.path))
  }
} finally {
  await rm(tmp, { recursive: true, force: true })
}
add('SHA256SUMS', lines.sort().join('\n') + '\n')
const content = await archive.generateAsync({ type: 'nodebuffer', platform: 'UNIX', compression: 'DEFLATE' })
await JSZip.loadAsync(content, { checkCRC32: true })
await mkdir(dest, { recursive: true })
if ((await realpath(dest)) !== dest) throw Error('交付目录不是本机项目目录')
const zipfile = join(dest, name + '.zip')
const temp = zipfile + '.' + randomUUID() + '.tmp'
await writeFile(temp, content, { flag: 'wx' })
await rename(temp, zipfile)
await writeFile(zipfile + '.sha256', sha(content) + '  ' + name + '.zip\n')
console.log('已生成交付包和 SHA256 校验文件，共', lines.length, '份文件。样例仅含课堂离线数据。')
