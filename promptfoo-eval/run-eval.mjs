import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadBiuWorkEnv } from './biu-work3-provider.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const promptfooBin = join(here, 'node_modules/.bin/promptfoo')
const { values, apiBaseUrl } = loadBiuWorkEnv()

const args = process.argv.slice(2)
const child = spawn(promptfooBin, args.length ? args : ['eval'], {
  cwd: here,
  stdio: 'inherit',
  env: {
    ...process.env,
    AIHUBMIX_API_KEY: values.AIHUBMIX_API_KEY,
    OPENAI_API_KEY: values.AIHUBMIX_API_KEY,
    OPENAI_BASE_URL: apiBaseUrl,
    OPENAI_API_BASE_URL: apiBaseUrl,
    JUDGE_API_BASE_URL: apiBaseUrl,
    PROMPTFOO_DISABLE_TELEMETRY: '1',
  },
})

child.on('exit', (code) => {
  process.exit(code ?? 0)
})
