import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { root } from './env.mjs'

// Only these two AIHubMix endpoints may receive the model credential.
export const primary = 'https://aihubmix.com/v1'
export const backup = 'https://api.inferera.com/v1'
const preference = join(root, 'home', 'aihubmix-route')
export function modelURL() {
  return existsSync(preference) && readFileSync(preference, 'utf8').trim() === 'official-backup'
    ? backup
    : primary
}
export function rememberRoute(url) {
  if (![primary, backup].includes(url)) throw Error('不支持的模型服务地址')
  writeFileSync(preference, url === backup ? 'official-backup\n' : 'primary\n', { mode: 0o600 })
}
