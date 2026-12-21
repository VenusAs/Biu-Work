import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const folder=mkdtempSync(join(tmpdir(),'yf-private-test-'))
process.env.YUNFAN_PRIVATE_DIR=folder
const { siteFor,createGateway }=await import('../gateway.mjs')
const { setup,load,verify,changeOrigin }=await import('../account.mjs')
test.after(()=>rmSync(folder,{recursive:true,force:true}))
const allow=(headers,method='GET',origin='')=>siteFor({headers,method},{origin},3094)
test('本地预览与 HTTPS 入口使用不同的会话标识',()=>{
 const a=allow({host:'127.0.0.1:3094'})
 const b=allow({host:'work.example.test','x-forwarded-proto':'https'})
 assert.ok(a&&b)
 assert.notEqual(a.name,b.name)
 assert.match(b.suffix,/Secure/)
 assert.match(b.suffix,/HttpOnly/)
 assert.match(b.suffix,/SameSite=Strict/)
})
test('要求代理使用 HTTPS，站点锁定和实时连接均检查来源',()=>{
 const h={host:'work.example.test','x-forwarded-proto':'https'}
 assert.equal(allow({host:h.host}),undefined)
 assert.equal(allow({...h,upgrade:'websocket'}),undefined)
 assert.ok(allow({...h,upgrade:'websocket',origin:'https://work.example.test'}))
 assert.equal(allow({...h,origin:'https://other.example.test'},'POST'),undefined)
 assert.equal(allow(h,'GET','https://other.example.test'),undefined)
 assert.equal(allow({host:'localhost:3094','x-forwarded-host':'work.example.test'}),undefined)
})
test('首次密码、重置和指定域名的配置独立于工作区',async()=>{
 const cfg=await setup()
 const initial=join(folder,'initial-password')
 const value=readFileSync(initial,'utf8').trim()
 assert.equal(statSync(initial).mode&0o777,0o600)
 assert.ok(await verify(cfg,'owner',value))
 assert.ok(!await verify(cfg,'owner','not-a-real-password'))
 assert.ok(!readFileSync(join(folder,'owner.json'),'utf8').includes(value))
 changeOrigin('https://work.example.test')
 assert.equal(load().origin,'https://work.example.test')
 writeFileSync(join(folder,'owner.json'),JSON.stringify({...load(),username:'admin'}))
 const next=await setup(true)
 assert.equal(next.origin,'https://work.example.test')
 assert.equal(next.username,'admin')
 assert.ok(!await verify(next,'admin',value))
 assert.ok(await verify(next,'admin',readFileSync(initial,'utf8').trim()))
 changeOrigin('自动')
})
test('未登录时不返回工作台、附件、联机接口或私密文件',async t=>{
 await setup()
 const url=new URL('http://127.0.0.1:3092/');url.searchParams.set('token','unit');const g=createGateway({loginUrl:url})
 g.server.listen(0,'127.0.0.1')
 await once(g.server,'listening')
 t.after(()=>g.shutdown())
 const req=path=>new Promise((resolve,reject)=>{
  import('node:http').then(({get})=>get({host:'127.0.0.1',port:g.server.address().port,path,headers:{Host:'127.0.0.1:3094'}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject))
 })
 assert.equal(await req('/'),200)
 for(const path of ['/api/yunfan/me','/api/yunfan/rest/room','/files/','/biu-work.env','/__yf/session','/api/remote.mux'])assert.equal(await req(path),401)
})
