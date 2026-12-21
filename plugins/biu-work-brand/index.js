import { fileFor, turnInfo } from '../../src/download.mjs'
export const name = 'biu-work-brand'
export const inject = ['connection']
export function apply(ctx) {
  const register = (path, fetch) =>
    ctx.connection.fetch.register({
      path: '/api/yunfan/' + path,
      methods: ['GET'],
      requestBody: 'buffered',
      fetch,
    })
  const json = (body) => Response.json(body, { headers: { 'Cache-Control': 'no-store' } })
  const me = register('me', async () => {
    if (!process.env.YUNFAN_OA_KEY) return json({ ok: false, preview: true })
    try {
      const res = await fetch(new URL('/api/v1/whoami', process.env.YUNFAN_OA_URL), {
        headers: { Authorization: 'Bearer ' + process.env.YUNFAN_OA_KEY },
        redirect: 'error',
        signal: AbortSignal.timeout(10000),
      })
      if (res.ok) {
        const { 姓名, 部门, 职级 } = await res.json()
        if (姓名 && 部门 && 职级) return json({ ok: true, me: { 姓名, 部门, 职级 } })
      }
    } catch {}
    return json({ ok: false })
  })
  const file = register('file', (req) => fileFor(new URL(req.url).searchParams.get('id')))
  const turn = register('turn', (req) => {
    const p = new URL(req.url).searchParams
    return json(turnInfo(p.get('session'), p.get('seq')))
  })
  ctx.on('dispose', () => {
    me?.()
    file?.()
    turn?.()
  })
}
