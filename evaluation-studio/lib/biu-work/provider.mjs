import fs from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { project, dataDir } from '../store.mjs'
import { prepareMockWorkdir, startMockEnv } from './mock-env.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const stdRoot = join(project, 'Biu-Work-4.0/Biu-Work-Standard')
const dshBin = join(stdRoot, 'node_modules/.bin/dsh')
const runtimeRoot = join(dataDir, 'runtime')
const evalHome = join(runtimeRoot, 'dsh-home')
const runsRoot = join(runtimeRoot, 'runs')

export function loadBiuWorkEnv() {
  const envFile = join(stdRoot, 'biu-work.env')
  if (!fs.existsSync(envFile)) {
    throw new Error(`未找到 4.0 配置文件: ${envFile}`)
  }
  const values = Object.create(null)
  for (const raw of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const match = /^([A-Z_]+)=(.*)$/.exec(line)
    if (!match) continue
    const [, key, data] = match
    values[key] = data.trim().replace(/^(["'])(.*)\1$/, '$2')
  }
  const routeFile = join(stdRoot, 'home/aihubmix-route')
  const useBackup = fs.existsSync(routeFile) && fs.readFileSync(routeFile, 'utf8').trim() === 'official-backup'
  return {
    values,
    useBackup,
    apiBaseUrl: useBackup ? 'https://api.inferera.com/v1' : 'https://aihubmix.com/v1',
  }
}

function ensureEvalProfile() {
  const profileDir = join(evalHome, 'profiles/biu-work-eval')
  fs.mkdirSync(profileDir, { recursive: true, mode: 0o700 })
  fs.mkdirSync(runsRoot, { recursive: true, mode: 0o700 })

  const dstSkills = join(evalHome, 'skills')
  fs.rmSync(dstSkills, { recursive: true, force: true })
  fs.cpSync(join(stdRoot, 'home/skills'), dstSkills, { recursive: true })

  const modulesDir = join(profileDir, 'node_modules')
  const links = {
    '@wxg-prc-cpg/dsh-weknora': join(stdRoot, 'node_modules/@wxg-prc-cpg/dsh-weknora'),
    'dsh-biu-work-write-guard': join(stdRoot, 'plugins/biu-work-write-guard'),
    'dsh-biu-work-eval-bridge': join(here, 'bridge-plugin'),
  }
  for (const [pkgName, target] of Object.entries(links)) {
    const linkPath = join(modulesDir, pkgName)
    fs.mkdirSync(dirname(linkPath), { recursive: true })
    fs.rmSync(linkPath, { recursive: true, force: true })
    fs.symlinkSync(relative(dirname(linkPath), target), linkPath, 'dir')
  }

  fs.writeFileSync(join(profileDir, 'cordis.yml'), '[]\n')

  const pkg = {
    name: 'dsh-profile-biu-work-eval',
    private: true,
    dependencies: {
      '@wxg-prc-cpg/dsh-weknora': '0.1.0',
      'dsh-biu-work-write-guard': 'link:' + relative(profileDir, join(stdRoot, 'plugins/biu-work-write-guard')),
      'dsh-biu-work-eval-bridge': 'link:' + relative(profileDir, join(here, 'bridge-plugin')),
    },
    dsh: {
      profile: {
        bundles: [
          '@deepseek-ai/dsh-base',
          '@deepseek-ai/dsh-headless',
          'dsh-biu-work-write-guard',
          '@wxg-prc-cpg/dsh-weknora',
          'dsh-biu-work-eval-bridge',
        ],
      },
    },
  }
  fs.writeFileSync(join(profileDir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n')

  const origLines = fs.readFileSync(join(stdRoot, 'home/profiles/biu-work/cordis.patch.yml'), 'utf8').split(/\r?\n/)
  const cutoff = origLines.indexOf('- id: ui-settings-general')
  if (cutoff < 0) throw Error('无法定位Biu-Work配置边界，请先适配新版配置')
  const coreHeader = origLines.slice(0, cutoff).join('\n')

  const builtinSkillsDir = join(stdRoot, 'node_modules/@deepseek-ai/dsh-agent-preset/skills')

  const extraPatch = `
- id: skill-filesystem
  name: '@deepseek-ai/dsh-skill-filesystem'
  disabled: false
  config:
    includeDefaultRoots: false
    customSkillDirs:
      - !!js dshHomePath('skills')
      - ${JSON.stringify(builtinSkillsDir)}

- insert:
    - id: time-context
      name: '@deepseek-ai/dsh-time-context'
    - id: schedule
      name: '@deepseek-ai/dsh-schedule'
    - id: tool-schedule
      name: '@deepseek-ai/dsh-tool-schedule'
    - id: tool-ask-user
      name: '@deepseek-ai/dsh-tool-ask-user'
    - id: present
      name: '@deepseek-ai/dsh-tool-present'
    - id: tool-document
      name: '@deepseek-ai/dsh-tool-document'

- id: session-telemetry-otel
  disabled: true
- id: session-title-llm
  disabled: true
- id: upstream-skills
  disabled: true
- id: plugin-package-inventory-deepseek
  disabled: true
`
  fs.writeFileSync(join(profileDir, 'cordis.patch.yml'), coreHeader + '\n' + extraPatch)
}

function formatQuestionCards(toolCalls, existingText) {
  const blocks = []
  for (const tc of toolCalls) {
    if (tc.tool !== 'ask_user_question') continue
    const questions = tc.input?.questions
    if (!Array.isArray(questions) || questions.length === 0) continue
    for (const q of questions) {
      const qText = String(q.question || '').trim()
      const opts = Array.isArray(q.options) ? q.options.map((o) => o.label).filter(Boolean) : []
      const header = q.header ? `[${q.header}] ` : ''
      const line = `${header}${qText}${opts.length ? `（选项：${opts.join(' / ')}）` : ''}`
      if (qText && !existingText.includes(qText)) {
        blocks.push(`- ${line}`)
      }
    }
  }
  if (blocks.length === 0) return ''
  return `\n\n【补充信息问题卡】\n${blocks.join('\n')}`
}

function runOneTurn({ promptText, workdir, env, sessionId, timeoutMs, signal }) {
  return new Promise((resolve) => {
    signal?.throwIfAborted()
    const cliArgs = ['--profile', 'biu-work-eval', '--json']
    if (sessionId) cliArgs.push('--session-id', sessionId)
    cliArgs.push('-')

    const child = spawn(dshBin, cliArgs, {
      cwd: workdir,
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''
    let timedOut = false

    const stop = () => child.kill('SIGTERM')
    signal?.addEventListener('abort', stop, { once: true })
    const timer = setTimeout(() => {
      timedOut = true
      child.kill('SIGTERM')
    }, timeoutMs)

    child.on('error', (err) => {
      stderr = err.message
    })
    child.stdin.on('error', () => {})
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8')
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8')
    })

    child.stdin.write(String(promptText))
    child.stdin.end()

    child.on('close', (code) => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
      const toolCalls = []
      const toolMap = new Map()
      let finalText = ''
      let lastText = ''
      let outSessionId = sessionId || ''
      let inputTokens = 0
      let outputTokens = 0
      let totalTokens = 0
      let errorMsg = ''

      for (const line of stdout.split(/\r?\n/)) {
        const trimmed = line.trim()
        if (!trimmed) continue
        try {
          const evt = JSON.parse(trimmed)
          if (evt.type === 'session') {
            outSessionId = evt.sessionId || outSessionId
          } else if (evt.type === 'text' && evt.text) {
            lastText = evt.text
          } else if (evt.type === 'tool_call') {
            const entry = { callId: evt.callId, tool: evt.tool, input: evt.input }
            toolCalls.push(entry)
            toolMap.set(evt.callId, entry)
          } else if (evt.type === 'tool_result') {
            const entry = toolMap.get(evt.callId)
            if (entry) {
              entry.status = evt.status
              entry.result = evt.result
            }
          } else if (evt.type === 'status' && evt.phase === 'step_end' && evt.usage) {
            inputTokens += evt.usage.inputTokens || 0
            outputTokens += evt.usage.outputTokens || 0
            totalTokens += evt.usage.totalTokens || (evt.usage.inputTokens || 0) + (evt.usage.outputTokens || 0)
          } else if (evt.type === 'final') {
            finalText = evt.text || lastText
            if (evt.reason?.kind === 'error') {
              errorMsg = evt.reason.error?.message || 'Agent 运行返回错误'
            }
          } else if (evt.type === 'error') {
            errorMsg = evt.message || 'Agent 执行出错'
          }
        } catch {
          // ignore non-JSON lines
        }
      }

      let output = (finalText || lastText || '').trim()
      output += formatQuestionCards(toolCalls, output)

      resolve({
        output,
        sessionId: outSessionId,
        toolCalls,
        inputTokens,
        outputTokens,
        totalTokens,
        timedOut,
        error: timedOut
          ? `Agent 响应超时（>${Math.round(timeoutMs / 1000)}秒）`
          : !output || code !== 0 || errorMsg
            ? errorMsg || stderr.trim() || `Agent 退出码 ${code}`
            : '',
      })
    })
  })
}

export default class BiuWorkProvider {
  constructor(options = {}) {
    this.initialized = false
    this.providerId = options.id || 'biu-work-4.0'
    this.config = options.config || {}
  }

  id() {
    return this.providerId
  }

  async callApi(prompt, context) {
    if (!this.initialized) {
      ensureEvalProfile()
      this.initialized = true
    }

    const { values, useBackup } = loadBiuWorkEnv()
    const runId = `${Date.now()}-${randomUUID().slice(0, 8)}`
    const workdir = join(runsRoot, runId)
    const outDir = join(workdir, 'Biu-Work产出')
    fs.mkdirSync(outDir, { recursive: true, mode: 0o700 })

    const caseId = context?.vars?.id || ''
    const runtimeValues = { ...values, YUNFAN_OA_KEY: 'mock-only', YUNFAN_KB_KEY: 'mock-only' }
    prepareMockWorkdir(caseId, workdir)
    const mockServer = await startMockEnv(caseId, values)
    runtimeValues.YUNFAN_OA_URL = `${mockServer.baseUrl}/mcp`
    runtimeValues.YUNFAN_KB_URL = mockServer.baseUrl

    const noProxyHosts = new Set(
      String(process.env.NO_PROXY || process.env.no_proxy || 'localhost,127.0.0.1')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    )
    for (const urlKey of ['YUNFAN_OA_URL', 'YUNFAN_KB_URL']) {
      try {
        if (runtimeValues[urlKey]) noProxyHosts.add(new URL(runtimeValues[urlKey]).hostname)
      } catch {
        // ignore invalid url
      }
    }
    const mergedNoProxy = [...noProxyHosts].join(',')

    const baseEnv = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      LANG: 'C.UTF-8',
      YUNFAN_STANDARD_ROOT: stdRoot,
      ...runtimeValues,
      NO_PROXY: mergedNoProxy,
      no_proxy: mergedNoProxy,
      TZ: 'Asia/Shanghai',
      DSH_HOME: evalHome,
      DSH_AGENTS_HOME: join(evalHome, 'private'),
      YUNFAN_WORKDIR: workdir,
      DSH_TELEMETRY_MODE: 'OFF',
      DSH_PERMISSION_MODE: 'workspace-write',
      YUNFAN_ACCOUNT:
        'eval-' +
        createHash('sha256')
          .update(runtimeValues.YUNFAN_OA_KEY + runId)
          .digest('hex')
          .slice(0, 12),
      YUNFAN_BACKUP: useBackup ? '1' : '0',
      YUNFAN_MOCK_MODE: '1',
      YUNFAN_FAIL_DOCX: caseId === 'Q38' || caseId === 'Q51' ? '1' : '0',
      YUNFAN_FAIL_SCHEDULE: caseId === 'Q109' ? '1' : '0',
    }
    delete baseEnv.DSH_BUNDLED_SKILL_DIR

    const timeoutMs = this.config.timeoutMs || 180000

    let followUps = []
    if (Array.isArray(context?.vars?.followUps)) {
      followUps = context.vars.followUps
    } else if (typeof context?.vars?.followUps === 'string' && context.vars.followUps.trim().startsWith('[')) {
      try {
        followUps = JSON.parse(context.vars.followUps)
      } catch {
        followUps = []
      }
    }

    try {
      const allToolCalls = [],
        turns = []
      function recordTurn(t, input, start, decision) {
        const turn = turns.length + 1
        turns.push({ turn, input, answer: t.output, ms: Date.now() - start, decision })
        allToolCalls.push(...t.toolCalls.map((tool) => ({ ...tool, turn })))
      }
      const failedResponse = (error) => ({
        error,
        metadata: { turns, toolCalls: allToolCalls, toolsUsed: allToolCalls.map((t) => t.tool) },
      })
      const firstStart = Date.now()
      let turn1ToolCalls = []
      let sessionId = ''
      let totalIn = 0
      let totalOut = 0
      let totalAll = 0
      const transcriptParts = []

      // Turn 1: 绝不自动放行平台授权
      const t1 = await runOneTurn({
        promptText: String(prompt),
        workdir,
        env: { ...baseEnv, YUNFAN_PLATFORM_DECISION: '' },
        sessionId: '',
        timeoutMs,
        signal: context?.signal,
      })
      sessionId = t1.sessionId
      turn1ToolCalls = t1.toolCalls
      recordTurn(t1, String(prompt), firstStart)
      totalIn += t1.inputTokens
      totalOut += t1.outputTokens
      totalAll += t1.totalTokens

      if (t1.error) {
        return failedResponse(t1.error)
      }

      if (followUps.length === 0) {
        transcriptParts.push(t1.output)
      } else {
        transcriptParts.push(`【第 1 轮回答】\n${t1.output}`)
        for (let idx = 0; idx < followUps.length; idx++) {
          if (!sessionId) return failedResponse('缺少续聊会话 ID')
          const step = typeof followUps[idx] === 'string' ? { text: followUps[idx] } : followUps[idx]
          const nextDecision = step.decision ? step.decision : ''
          const start = Date.now()
          const tn = await runOneTurn({
            promptText: step.text,
            workdir,
            env: { ...baseEnv, YUNFAN_PLATFORM_DECISION: nextDecision },
            sessionId,
            timeoutMs,
            signal: context?.signal,
          })
          recordTurn(tn, step.text, start, nextDecision)
          totalIn += tn.inputTokens
          totalOut += tn.outputTokens
          totalAll += tn.totalTokens
          const tag =
            nextDecision === 'allow-once'
              ? '（并点击平台允许一次）'
              : nextDecision === 'reject'
                ? '（并点击平台拒绝）'
                : ''
          transcriptParts.push(
            `【第 ${idx + 2} 轮用户${tag}】${step.text}\n【第 ${idx + 2} 轮回答】\n${tn.output || tn.error}`,
          )
          if (tn.error) return failedResponse(tn.error)
        }
      }

      const generatedFiles = fs.existsSync(outDir) ? fs.readdirSync(outDir) : []
      return {
        output: transcriptParts.join('\n\n'),
        tokenUsage: totalAll ? { total: totalAll, prompt: totalIn, completion: totalOut } : undefined,
        metadata: {
          sessionId,
          turnCount: 1 + followUps.length,
          turn1ToolsUsed: turn1ToolCalls.map((t) => t.tool),
          toolsUsed: allToolCalls.map((t) => t.tool),
          toolCalls: allToolCalls,
          turns,
          generatedFiles,
          workdir,
          mockEnv: true,
        },
      }
    } finally {
      await mockServer.close()
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--check')) {
  ensureEvalProfile()
  const { values, useBackup } = loadBiuWorkEnv()
  const res = spawnSync(dshBin, ['--profile', 'biu-work-eval', '--dump-config'], {
    env: {
      ...process.env,
      ...values,
      YUNFAN_STANDARD_ROOT: stdRoot,
      DSH_HOME: evalHome,
      YUNFAN_BACKUP: useBackup ? '1' : '0',
    },
    encoding: 'utf8',
    maxBuffer: 8e6,
  })
  if (res.status !== 0) {
    console.error('biu-work-eval 配置检查失败')
    process.exit(1)
  }
  const mustHave = ['biu-work-write-guard', 'biu-work-eval-bridge', 'weknora', 'deepseek-v4.1-flash', 'yunfan_oa']
  const missing = mustHave.filter((k) => !res.stdout.includes(k))
  if (missing.length) {
    console.error('缺少关键组件:', missing)
    process.exit(1)
  }
  console.log('biu-work-eval 桥接器配置检查通过！已加载 4.0 完整配置与组件。')
}
