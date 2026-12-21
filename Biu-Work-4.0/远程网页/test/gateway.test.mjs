import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { request } from 'node:http'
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
 const url=new URL('http://127.0.0.1:3095/');url.searchParams.set('token','unit');const g=createGateway({loginUrl:url})
 g.server.listen(0,'127.0.0.1')
 await once(g.server,'listening')
 t.after(()=>g.shutdown())
 const req=path=>new Promise((resolve,reject)=>{
  import('node:http').then(({get})=>get({host:'127.0.0.1',port:g.server.address().port,path,headers:{Host:'127.0.0.1:3094'}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject))
 })
 assert.equal(await req('/'),200)
 for(const path of ['/api/yunfan/me','/api/yunfan/rest/room','/files/','/biu-work.env','/__yf/session','/api/remote.mux'])assert.equal(await req(path),401)
})
test('同一账号可并发登录 20 个浏览器，满额、重新登录和退出均不挤掉其他人',async t=>{
 const cfg=await setup(true)
 const password=readFileSync(join(folder,'initial-password'),'utf8').trim()
 const credentials={username:cfg.username,password}
 const loginUrl='http://127.0.0.1:3095/?token=unit'
 t.mock.method(globalThis,'fetch',async url=>{
   assert.equal(String(url),loginUrl)
   return new Response(null,{status:303,headers:{'Set-Cookie':'dsh-test=unit; HttpOnly'}})
 })
 const g=createGateway({loginUrl})
 t.after(()=>g.shutdown())
 g.server.listen(0,'127.0.0.1')
 await once(g.server,'listening')
 const send=(action,cookie='',data)=>new Promise((resolve,reject)=>{
   const headers={Host:'127.0.0.1:3094',Origin:'http://127.0.0.1:3094',Cookie:cookie,'Content-Type':'application/json'}
   const req=request({host:'127.0.0.1',port:g.server.address().port,path:'/__yf/'+action,method:data?'POST':'GET',headers},r=>{
     r.resume()
     resolve({status:r.statusCode,cookie:r.headers['set-cookie']?.[0].split(';')[0]})
   })
   req.on('error',reject)
   req.end(JSON.stringify(data))
 })
 const login=cookie=>send('login',cookie,credentials)
 const status=async cookie=>(await send('session',cookie)).status
 const clients=await Promise.all(Array.from({length:20},()=>login()))
 assert.ok(clients.every(c=>c.status===200&&c.cookie))
 const cookies=clients.map(c=>c.cookie)
 assert.equal(new Set(cookies).size,20)
 assert.equal((await login()).status,409)
 assert.ok((await Promise.all(cookies.map(status))).every(code=>code===200))
 const renewed=await login(cookies[0])
 assert.equal(renewed.status,200)
 assert.equal(await status(cookies[0]),401)
 assert.equal((await send('logout',renewed.cookie,{})).status,200)
 assert.equal(await status(renewed.cookie),401)
 assert.equal((await login()).status,200)
 assert.equal(await status(cookies[1]),200)
 assert.equal(await status(cookies[19]),200)
 changeOrigin('https://work.example.test')
 assert.equal(await status(cookies[1]),401)
 assert.equal(await status(cookies[19]),401)
 changeOrigin('自动')
})
test('午休时光公网联机：房主建房生成公网 /noon/ 链接，未登录访客可免登录入房并同步，且不能私自建房',async t=>{
 const { room }=await import('../../Biu-Work-Standard/plugins/biu-work-brand/rooms.js')
 const cfg=await setup(true)
 const password=readFileSync(join(folder,'initial-password'),'utf8').trim()
 const loginUrl='http://127.0.0.1:3095/?token=unit'
 t.mock.method(globalThis,'fetch',async(u,init={})=>{
   const s=String(u)
   if(s===loginUrl)return new Response(null,{status:303,headers:{'Set-Cookie':'dsh-test=unit; HttpOnly'}})
   if(s==='http://127.0.0.1:3095/api/yunfan/rest/room'){
     const h=init.headers||{}
     const allowCreate=h['x-biu-work-guest']!=='1'
     const base=(h['x-biu-work-public-origin']||'')+'/noon'
     const q=JSON.parse(init.body||'{}')
     try{
       return new Response(JSON.stringify(await room(q,allowCreate,base)),{status:200,headers:{'content-type':'application/json'}})
     }catch(e){
       return new Response(JSON.stringify({error:e.message}),{status:200,headers:{'content-type':'application/json'}})
     }
   }
   throw Error('unexpected fetch: '+s)
 })
 const g=createGateway({loginUrl})
 t.after(()=>g.shutdown())
 g.server.listen(0,'127.0.0.1')
 await once(g.server,'listening')
 const port=g.server.address().port
 const call=(path,{method='GET',cookie='',data}={})=>new Promise((resolve,reject)=>{
   const headers={Host:'work.example.test','X-Forwarded-Proto':'https',Origin:'https://work.example.test'}
   if(cookie)headers.Cookie=cookie
   if(data!==undefined)headers['Content-Type']='application/json'
   const req=request({host:'127.0.0.1',port,path,method,headers},r=>{
     const chunks=[]
     r.on('data',c=>chunks.push(c))
     r.on('end',()=>resolve({status:r.statusCode,headers:r.headers,text:Buffer.concat(chunks).toString('utf8')}))
   })
   req.on('error',reject)
   req.end(data!==undefined?JSON.stringify(data):undefined)
 })
 // 1. 未登录访客访问 /noon/ 页面与安全边界
 assert.equal((await call('/noon')).status,302)
 const page=await call('/noon/')
 assert.equal(page.status,200)
 assert.match(page.text,/<!doctype html>/i)
 assert.equal((await call('/noon/../index.html')).status,404)
 assert.equal((await call('/api/yunfan/me')).status,401)
 // 2. 未登录访客尝试直接建房被拦截
 const badCreate=JSON.parse((await call('/noon/room',{method:'POST',data:{op:'create',kind:0}})).text)
 assert.match(badCreate.error,/请先登录/)
 // 3. 房主登录并建房，拿到公网 /noon/#join0-<32hex> 链接
 const loginRes=await call('/__yf/login',{method:'POST',data:{username:cfg.username,password}})
 assert.equal(loginRes.status,200)
 const hostCookie=loginRes.headers['set-cookie'][0].split(';')[0]
 const created=JSON.parse((await call('/noon/room',{method:'POST',cookie:hostCookie,data:{op:'create',kind:0}})).text)
 assert.ok(!created.error,created.error)
 assert.match(created.link,/^https:\/\/work\.example\.test\/noon\/#join0-[a-f0-9]{32}$/)
 assert.equal(created.me,0)
 // 4. 未登录访客凭邀请码加入同一个房间
 const guest=JSON.parse((await call('/noon/room',{method:'POST',data:{op:'join',kind:0,code:created.code}})).text)
 assert.ok(!guest.error,guest.error)
 assert.equal(guest.me,1)
 assert.equal(guest.players.filter(Boolean).length,2)
 // 5. 房主轮询可见 2 人同房，开局后双方同步
 const hostPoll=JSON.parse((await call('/noon/room',{method:'POST',cookie:hostCookie,data:{op:'poll',code:created.code,id:created.id}})).text)
 assert.equal(hostPoll.players.filter(Boolean).length,2)
 const started=JSON.parse((await call('/noon/room',{method:'POST',cookie:hostCookie,data:{op:'start',code:created.code,id:created.id}})).text)
 assert.ok(!started.error,started.error)
 assert.ok(started.state)
 const guestPoll=JSON.parse((await call('/noon/room',{method:'POST',data:{op:'poll',code:created.code,id:guest.id}})).text)
 assert.ok(!guestPoll.error,guestPoll.error)
 assert.ok(guestPoll.state)
 // 6. 清理房间
 await call('/noon/room',{method:'POST',cookie:hostCookie,data:{op:'leave',code:created.code,id:created.id}})
})
