import fs from 'node:fs'
import { join, relative } from 'node:path'
import { spawnSync } from 'node:child_process'
import { stringify } from 'yaml'
import { root } from './env.mjs'
import { modelURL, primary } from './model.mjs'
export const dsh = join(root, 'node_modules/.bin/dsh')
export const home = join(root, 'home')
export const profile = join(home, 'profiles/biu-work')
export const cwd = join(root, '办公区')
const read = (p) => fs.readFileSync(join(root, p), 'utf8')
const yamlEntry = (id, slug, config) => ({ id, name: '@deepseek-ai/dsh-' + slug, ...(config ? { config } : {}) })
function preset(role) {
  const plugins = [
    yamlEntry('persona', 'persona', {
      prefix: read('agents/' + role + '.md'),
      complete: true,
      includeRuntimeContext: false,
    }),
    yamlEntry('time-context', 'time-context'),
  ]
  if (role === 'lead')
    plugins.push(
      yamlEntry('tool-skill', 'tool-skill'),
      yamlEntry('tool-subagent', 'tool-subagent', {
        provider: 'spawn',
        toolName: 'subagent',
        allowedAgentPresets: ['policy', 'approval'],
        maxDepth: 1,
        modelSelection: false,
        modelDiscovery: false,
      }),
      yamlEntry('tool-subagent-control', 'tool-subagent-control', { interrupt: false }),
    )
  return yamlEntry('biu-work-' + role, 'agent-preset', {
    id: role,
    name: { lead: 'Biu-Work', policy: '制度查询', approval: '审批办理' }[role],
    order: ['lead', 'policy', 'approval'].indexOf(role) + 1,
    plugins,
  })
}
export function prepare(testRoot) {
  const home = join(testRoot || root, 'home')
  const cwd = join(testRoot || root, '办公区')
  const profile = join(home, 'profiles/biu-work')
  process.umask(0o077)
  const env = { ...process.env, DSH_HOME: home, DSH_TELEMETRY_MODE: 'OFF' }
  for (const p of [home, cwd]) fs.mkdirSync(p, { recursive: true, mode: 0o700 })
  if (!fs.existsSync(join(profile, 'package.json'))) {
    const init = spawnSync(dsh, ['--profile', 'biu-work', '--from-default-profile', 'web', '--dump-config'], {
      env,
      cwd,
      stdio: ['ignore', 'ignore', 'inherit'],
    })
    if (init.status !== 0) throw Error('初始化 biu-work 配置失败，请检查项目依赖')
  }
  fs.cpSync(join(root, 'skills'), join(home, 'skills'), { recursive: true })
  const packagePath = join(profile, 'package.json')
  const pkg = JSON.parse(fs.readFileSync(packagePath))
  const base = ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-web-app']
  const modules = {
    '@wxg-prc-cpg/dsh-weknora': 'node_modules/@wxg-prc-cpg/dsh-weknora',
    'dsh-biu-work-brand': 'plugins/biu-work-brand',
    'dsh-biu-work-write-guard': 'plugins/biu-work-write-guard',
  }
  for (const [k, v] of Object.entries(modules)) {
    const link = join(profile, 'node_modules', k)
    fs.mkdirSync(join(link, '..'), { recursive: true })
    if (!fs.existsSync(link)) fs.symlinkSync(join(root, v), link, 'dir')
    pkg.dependencies[k] = k.startsWith('@') ? '0.1.0' : 'link:' + relative(profile, join(root, v))
  }
  pkg.dsh.profile.bundles = [...base, ...Object.keys(modules)]
  const json = JSON.stringify(pkg, null, 2) + '\n'
  if (fs.readFileSync(packagePath, 'utf8') !== json) fs.writeFileSync(packagePath, json)
  let config = read('config/cordis.patch.yml').replace(
    '        headers:',
    '        reconnect: { enabled: false }\n        startupTimeoutMs: 10000\n        headers:',
  )
  if (!testRoot) config = config.replace(primary, modelURL())
  config = config
    .replace(
      "name: '@wxg-prc-cpg/dsh-weknora'",
      'name: \'@wxg-prc-cpg/dsh-weknora\'\n  disabled: !!js "!process.env.YUNFAN_KB_KEY"',
    )
    .replace(
      "name: '@deepseek-ai/dsh-mcp-client'",
      'name: \'@deepseek-ai/dsh-mcp-client\'\n      disabled: !!js "!process.env.YUNFAN_OA_KEY"',
    )
  config += `
- id: session-persistence-jsonl
  config:
    root: !!js dshHomePath('sessions', process.env.YUNFAN_ACCOUNT || 'preview')
- id: storage-json
  config:
    root: !!js dshHomePath('storages', process.env.YUNFAN_ACCOUNT || 'preview')
`
  const off = [
    'ui-settings-models',
    'ui-settings-account',
    'ui-account-notifications',
    'preset-standard',
    'preset-chat',
    'preset-ptc',
    'preset-minimal',
    'preset-cordis',
    'session-log-deepseek',
    'session-telemetry-otel',
    'desktop-product-telemetry',
    'product-analytics',
    'message-feedback',
    'ui-message-feedback',
    'command-feedback',
    'session-title-llm',
    'ui-agent-preset',
    'ui-model-selection',
    'tool-agent-team',
    'tool-session-control',
    'ui-schedule',
    'upstream-skills',
    'ui-settings-session-log',
    'plugin-package-inventory-deepseek',
  ]
  config +=
    '\n' +
    stringify(
      [
        { id: 'workspace-controller', config: { documentsDirectory: cwd } },
        ...off.map((id) => ({ id, disabled: true })),
        { id: 'agent-preset-registry', config: { default: 'lead' } },
        {
          id: 'skill-filesystem',
          disabled: false,
          config: { includeDefaultRoots: false, customSkillDirs: [join(home, 'skills')], watch: false },
        },
        { id: 'system-prompt', config: { personaPrefix: '你是Biu-Work，按当前角色分工为员工服务。' } },
        { insert: ['lead', 'policy', 'approval'].map(preset) },
      ],
      { lineWidth: 0 },
    )
  const path = join(profile, 'cordis.patch.yml')
  if (!fs.existsSync(path) || fs.readFileSync(path, 'utf8') !== config) {
    if (fs.existsSync(path)) fs.copyFileSync(path, path + '.previous')
    fs.writeFileSync(path, config)
  }
  return env
}
