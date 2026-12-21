import http from 'node:http'
import { Members, identifier } from './members.mjs'
import { workspaces, exchange, target } from './workspaces.mjs'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { load, verify, forgetInitial } from './account.mjs'

const noonTypes={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mp3':'audio/mpeg','.svg':'image/svg+xml'}
const noonCsp="default-src 'self';style-src 'self' 'unsafe-inline';media-src 'self' blob:;frame-ancestors 'none';base-uri 'none';object-src 'none'"

const loopback='127.0.0.1', host=loopback+':3095', backend='http://'+host
const maxSessions=20
const read=path=>readFileSync(new URL(path,import.meta.url))
const loginPage=()=>read('./ui/login.html'), logoutPage=()=>read('./ui/logout.html')
const landscape=read('../Biu-Work-Standard/plugins/biu-work-brand/rest/art/valley.svg')
const uiScript=read('./ui/web.js')
const baseHeaders={
  'Cache-Control':'private, no-store',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'SAMEORIGIN',
  'Cross-Origin-Resource-Policy':'same-origin',
}
const contentPolicy="default-src 'none';style-src 'unsafe-inline';img-src 'self';script-src 'self';connect-src 'self';frame-ancestors 'none';form-action 'self';base-uri 'none'"
const html='text/html; charset=utf-8'
function reply(res,code,body,type='application/json; charset=utf-8',headers={}){
 if(res.headersSent)return res.destroy()
 res.writeHead(code,{...baseHeaders,'Content-Type':type,'Content-Security-Policy':contentPolicy,...headers})
 res.end(typeof body==='string'||Buffer.isBuffer(body)?body:JSON.stringify(body))
}

// The only listener is loopback. The local TLS terminator must set X-Forwarded-Proto and preserve Host.
export function siteFor(req,config,port){
 const h=req.headers,authority=h.host?.toLowerCase()
 if(!authority||!/^[a-z0-9.-]+(?::\d{1,5})?$/.test(authority))return
 const local=[loopback+':'+port,'localhost:'+port].includes(authority)
 if(local){
   if(h.forwarded||Object.keys(h).some(x=>x.startsWith('x-forwarded-'))||h['x-real-ip'])return
 }else if(h['x-forwarded-proto']!=='https')return
 let origin
 try{origin=new URL((local?'http://':'https://')+authority).origin}catch{return}
 if(!local && config.origin && config.origin!==origin)return
 const guarded=req.headers.upgrade||!['GET','HEAD'].includes(req.method)
 if((guarded||h.origin)&&h.origin!==origin)return
 if(h['sec-fetch-site']==='cross-site' && h['sec-fetch-mode']!=='navigate')return
 return {origin,name:local?'yf4_local':'__Host-yf4',suffix:'; HttpOnly; Path=/; SameSite=Strict'+(local?'':'; Secure')}
}
function cookie(req,name){
 const hits=(req.headers.cookie||'').split(';').map(v=>v.trim()).filter(v=>v.startsWith(name+'='))
 if(hits.length!==1)return ''
 const value=hits[0].slice(name.length+1)
 return /^[a-f0-9]{64}$/.test(value)?value:''
}
async function body(req) {
 let len=0
 const chunks=[]
 for await(const chunk of req){
  len+=chunk.length
  if(len>2048)return null
  chunks.push(chunk)
 }
 try{return JSON.parse(Buffer.concat(chunks).toString())}catch{return null}
}
function safePath(path){
 if(!path?.startsWith('/')||path.startsWith('//')||path.includes('\\'))return false
 const url=new URL(path,backend)
 return url.origin===backend&&!url.searchParams.has('token')&&url.pathname!=='/connect'
}
function requestHeaders(req,session,ws=false){
 const h={host,cookie:session.upstream}
 for(const k of ['accept','accept-language','user-agent','content-type','content-length','range','if-range','if-none-match','if-modified-since','sec-fetch-dest','sec-fetch-mode','sec-fetch-site','sec-ch-ua','sec-ch-ua-platform','sec-ch-ua-mobile','last-event-id']){
   if(req.headers[k]!==undefined)h[k]=req.headers[k]
 }
 if(req.headers.origin)h.origin=backend
 if(req.headers.referer)h.referer=backend+'/'
 if(ws){
  h.connection='Upgrade'
  h.upgrade='websocket'
  for(const k of ['sec-websocket-key','sec-websocket-version','sec-websocket-protocol','sec-websocket-extensions'])if(req.headers[k])h[k]=req.headers[k]
 }
 return h
}
const strip=['connection','keep-alive','transfer-encoding','upgrade','proxy-authenticate','proxy-authorization','set-cookie','access-control-allow-origin','access-control-allow-credentials','alt-svc','trailer']
function responseHeaders(up){
 const h={...up.headers,...baseHeaders}
 for(const k of strip)delete h[k]
 delete h['cache-control']
 delete h['x-frame-options']
 delete h['referrer-policy']
 delete h['cross-origin-resource-policy']
 delete h['x-content-type-options']
 if(h.location?.startsWith(backend+'/'))h.location=h.location.slice(backend.length)
 return h
}
export function createGateway({loginUrl,port=3094}){
 const url=new URL(loginUrl)
 if(url.origin!==backend || url.pathname!=='/' || !url.searchParams.has('token'))throw Error('工作台入口异常')
 const sessions=new Map()
 const members=new Members()
 const pool=workspaces(space=>{
   for(const [id,s] of sessions)if(s.space===space)revoke(id)
 })
 let memberBlockedUntil=0
 let config=load(),blockedUntil=0,failures=0
 let loginTail=Promise.resolve(),pendingLogins=0
 let noonUpstream='',noonFetching=null
 const maxAge=8*3600
 async function getNoonUpstream(force=false){
   if(noonUpstream&&!force)return noonUpstream
   if(noonFetching)return noonFetching
   noonFetching=(async()=>{
     try{
       const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(9000),headers:{'user-agent':'BiuWork Noon Bridge'}})
       const ck=r.headers.getSetCookie().map(c=>c.split(';')[0]).filter(v=>v.startsWith('dsh-')&&v.split('=')[1]).join('; ')
       await r.body?.cancel()
       if(r.status===303&&ck)noonUpstream=ck
       return noonUpstream
     }finally{noonFetching=null}
   })()
   return noonFetching
 }
 async function handleNoon(req,res,site,s){
   const path=req.url.split('?')[0]
   const get=['GET','HEAD'].includes(req.method)
   if(get&&path==='/noon'){
     res.writeHead(302,{...baseHeaders,Location:'/noon/'});res.end();return
   }
   if(req.method==='POST'&&(path==='/noon/room'||(s?.space&&path==='/api/yunfan/rest/room'))){
     if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(res,415,{error:'请通过午休页面访问'})
     const data=await body(req)
     if(!data||typeof data!=='object')return reply(res,400,{error:'请求格式不正确'})
     if(!s){
       if(data.op==='create')return reply(res,200,{error:'请先登录Biu-Work 创建房间，或通过房主的邀请链接加入'})
       if(typeof data.code!=='string'||!/^[a-f0-9]{32}$/.test(data.code))return reply(res,200,{error:'邀请链接无效或已过期'})
     }
     const callBackend=async(ck)=>{
       const r=await fetch(backend+'/api/yunfan/rest/room',{
         method:'POST',
         signal:AbortSignal.timeout(9000),
         headers:{
           'content-type':'application/json',
           cookie:ck,
           'x-biu-work-public-origin':site.origin,
           'x-biu-work-guest':s?'0':'1',
         },
         body:JSON.stringify(data),
       })
       return r
     }
     try{
       let ck=s&&!s.space?s.upstream:await getNoonUpstream(false)
       if(!ck)return reply(res,503,{error:'午休联机服务暂未就绪，请稍后重试'})
       let up=await callBackend(ck)
       if((!s||s.space)&&(up.status===401||up.status===403)){
         ck=await getNoonUpstream(true)
         if(ck)up=await callBackend(ck)
       }
       const txt=await up.text()
       return reply(res,up.ok?200:502,up.ok?txt:{error:'午休联机服务暂时不可用'},'application/json; charset=utf-8')
     }catch{
       return reply(res,502,{error:'午休联机服务连接中断'})
     }
   }
   if(!get)return reply(res,405,{error:'不支持的请求'})
   const rel=path==='/noon/'?'index.html':path.slice('/noon/'.length)
   if(!/^(index\.html|style\.css|(app|rules|games)\.js|art\/[a-z0-9]+\.svg|music\/\d+\.mp3)$/.test(rel))return reply(res,404,{error:'未找到'})
   try{
     const data=await readFile(new URL('../Biu-Work-Standard/plugins/biu-work-brand/rest/'+rel,import.meta.url))
     res.writeHead(200,{
       'Content-Type':noonTypes[extname(rel)],
       'Content-Length':data.length,
       'X-Content-Type-Options':'nosniff',
       'Cache-Control':'no-cache',
       'Referrer-Policy':'no-referrer',
       'Content-Security-Policy':noonCsp,
     })
     res.end(req.method==='HEAD'?undefined:data)
   }catch{
     return reply(res,404,{error:'未找到'})
   }
 }
 function revoke(id){
  const s=sessions.get(id)
  if(!s)return
  sessions.delete(id)
  pool.release(s.space)
  for(const connection of s.connections)connection.destroy()
  s.connections.clear()
  s.upstream=''
 }
 function checkConfig(){
   let latest
   try{latest=load()}catch{}
   if(!latest||config.version!==latest.version){
     for(const id of sessions.keys())revoke(id)
     if(!latest)return false
     config=latest;failures=0;blockedUntil=0
   }
   for(const [id,s] of sessions)if(s.until<=Date.now())revoke(id)
   return true
 }
 const sweep=setInterval(checkConfig,2000)
 sweep.unref()
 function session(req,site){
  const id=cookie(req,site.name)
  const s=sessions.get(id)
  return s&&s.origin===site.origin&&s.until>Date.now()?s:undefined
 }
 const registerBudget=new Map()
 function allowRegistration(req){
   const now=Date.now()
   const key=req.headers['x-real-ip']||req.socket.remoteAddress
   for(const [ip,item] of registerBudget)if(item.until<=now)registerBudget.delete(ip)
   let item=registerBudget.get(key)
   if(!item){
     if(registerBudget.size>=4096)return false
     item={until:now+60000,count:0}
     registerBudget.set(key,item)
   }
   return ++item.count<=6
 }
 function full(member,previous){
   const count=[...sessions.values()].filter(s=>!!s.space===!!member).length
   return count>=maxSessions&&!previous
 }
 async function login(req,res,site,register=false){
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(res,415,{error:'请通过登录页访问'})
  const current=config
  const data=await body(req)
  if(!data||typeof data.username!=='string'||!data.username.trim()||data.username.length>64||typeof data.password!=='string'||!data.password||data.password.length>256)return reply(res,400,{error:'请填写用户名和密码'})
  const previous=session(req,site)
  if(previous&&(register||identifier(data.username)!==identifier(previous.username)))return reply(res,409,{error:'请先退出当前账号。'})
  if(register&&!allowRegistration(req))return reply(res,429,{error:'注册次数较多，请稍后再试。'})
  const owner=identifier(data.username)===identifier(current.username)
  const tooSoon=()=>!register&&(owner?Date.now()<blockedUntil:Date.now()<memberBlockedUntil)
  if(pendingLogins>=maxSessions||tooSoon())return reply(res,429,{error:'请稍后再试'})
  // Serialize the memory-intensive scrypt step, not workspace startup.
  const previousLogin=loginTail
  const slot=Promise.withResolvers()
  loginTail=slot.promise
  pendingLogins++
  let member
  await previousLogin
  try{
    if(res.destroyed)return
    if(tooSoon())return reply(res,429,{error:'请稍后再试'})
    if(!checkConfig()||current.version!==config.version)return reply(res,409,{error:'登录配置已更新，请重新登录'})
    if(register){
      member=await members.register(data.username,data.password,current.username)
      if(member.error)return reply(res,member.status,{error:member.error})
    }else{
      member=owner?null:members.get(data.username)
      const record=member||current
      const valid=await verify(record,member?member.username:data.username,data.password)
      if(!valid||(!owner&&!member)){
        if(owner){
          failures=Math.min(failures+1,12)
          blockedUntil=Date.now()+Math.min(60000,500*2**(failures-1))
        }else memberBlockedUntil=Date.now()+500
        return reply(res,401,{error:'账号或密码不正确'})
      }
      if(owner){failures=0;blockedUntil=0}
    }
  }finally{
    pendingLogins--
    slot.resolve()
  }
  if(res.destroyed)return
  const note=register?'账号已创建。':''
  const busy=()=>reply(res,409,{error:note+'登录已满，请稍后再登录。'})
  if(full(member,previous))return busy()
  let space,upstream,accepted=false
  try{
    if(member){
      space=await pool.acquire(member.id)
      upstream=await exchange(space,req.headers['user-agent'])
    }else{
      const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(9000),headers:{'user-agent':req.headers['user-agent']||'Biu-Work'}})
      upstream=response.headers.getSetCookie().map(c=>c.split(';')[0]).filter(v=>v.startsWith('dsh-')&&v.split('=')[1]).join('; ')
      await response.body?.cancel()
      if(response.status!==303||!upstream)throw Error('工作台不可用')
    }
    if(res.destroyed)return
    if(space?.dead||!checkConfig()||current.version!==config.version)throw Error('配置变化')
    if(full(member,session(req,site)))return busy()
    if(!member)forgetInitial(current)
    if(previous)revoke(previous.id)
    const id=randomBytes(32).toString('hex')
    sessions.set(id,{id,space,username:member?.username||current.username,upstream,connections:new Set(),origin:site.origin,until:Date.now()+maxAge*1000})
    accepted=true
    reply(res,200,{ok:true},undefined,{'Set-Cookie':site.name+'='+id+site.suffix+'; Max-Age='+maxAge,'Clear-Site-Data':'"cache", "storage"'})
  }catch{
    if(!res.destroyed)reply(res,503,{error:note+'工作台暂未就绪，请稍后登录。'})
  }finally{
    if(!accepted)pool.release(space)
  }
 }
 function proxy(req,res,s,site){
   const reqHeaders=requestHeaders(req,s)
   if(site?.origin){
     reqHeaders['x-biu-work-public-origin']=site.origin
     reqHeaders['x-biu-work-guest']='0'
   }
   const request=http.request({...target(s.space),method:req.method,path:req.url,headers:reqHeaders},up=>{
     const h=responseHeaders(up)
     up.on('error',()=>res.destroy())
     if(req.url.split('?')[0]==='/'&&req.method==='GET'&&up.statusCode===200&&up.headers['content-type']?.startsWith('text/html')&&!up.headers['content-encoding']){
       const chunks=[]
       up.on('data',v=>chunks.push(v))
       up.on('end',()=>{
         if(res.destroyed)return
         const marker=s.space?' data-member="'+encodeURIComponent(s.username)+'"':''
         const doc=Buffer.concat(chunks).toString().replace('</head>','<script src="/__yf/web.js"'+marker+' defer></script></head>')
         delete h.etag
         h['content-length']=Buffer.byteLength(doc)
         res.writeHead(200,h);res.end(doc)
       })
       return
     }
     res.writeHead(up.statusCode,h)
     up.pipe(res)
   })
   request.on('error',()=>{if(!res.destroyed)reply(res,502,{error:'工作台连接暂时中断'})})
   s.connections.add(request)
   res.once('close',()=>{s.connections.delete(request);if(!res.writableFinished)request.destroy()})
   req.on('error',()=>request.destroy())
   req.pipe(request)
 }
 async function handle(req,res){
  if(!checkConfig())return reply(res,503,{error:'服务配置不可用'})
  const site=siteFor(req,config,port)
  if(!site)return reply(res,403,{error:'请使用已配置的 HTTPS 站点'})
  const path=req.url.split('?')[0]
  const get=['GET','HEAD'].includes(req.method)
  if(!safePath(req.url))return reply(res,400,{error:'请从首页登录'})
  if(get&&path==='/__yf/valley.svg')return reply(res,200,landscape,'image/svg+xml')
  if(get&&path==='/__yf/web.js')return reply(res,200,uiScript,'text/javascript; charset=utf-8')
  if(req.method==='POST'&&path==='/__yf/login')return login(req,res,site)
  const s=session(req,site)
  if(req.method==='POST'&&path==='/__yf/register')return login(req,res,site,true)
  if(get&&path==='/register')return s?reply(res,303,'',html,{Location:'/'}):reply(res,200,loginPage(),html)
  if(path==='/noon'||path.startsWith('/noon/')||(s?.space&&req.method==='POST'&&path==='/api/yunfan/rest/room'))return handleNoon(req,res,site,s)
  if(get&&path==='/__yf/session')return reply(res,s?200:401,{active:!!s})
  if(path==='/__yf/logout'&&req.method==='POST'){
    if(s)revoke(s.id)
    return reply(res,200,{ok:true},undefined,{'Set-Cookie':site.name+'='+site.suffix+'; Max-Age=0','Clear-Site-Data':'"cache", "storage"'})
  }
  if(!s){
    if(get&&(path==='/'||path==='/__yf/logout'))return reply(res,200,loginPage(),html)
    return reply(res,401,{error:'请登录Biu-Work'})
  }
  if(get&&path==='/__yf/logout')return reply(res,200,logoutPage(),html)
  if(path.startsWith('/__yf/'))return reply(res,404,{error:'未找到'})
  if(s.space&&get&&path==='/api/yunfan/config')return reply(res,200,{ok:true,oaWeb:'http://118.24.193.151:8001',kbWeb:'http://118.24.193.151:8002'})
  if(req.headers['service-worker']==='script')return reply(res,403,{error:'不支持后台脚本'})
  proxy(req,res,s,site)
 }
 function upgrade(req,socket,head){
  socket.on('error',()=>socket.destroy())
  const site=checkConfig()&&siteFor(req,config,port)
  const s=site&&session(req,site)
  if(!s||req.method!=='GET'||req.headers.upgrade?.toLowerCase()!=='websocket'||!safePath(req.url)){
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    return
  }
  const upstream=http.request({...target(s.space),path:req.url,headers:requestHeaders(req,s,true)})
  s.connections.add(socket)
  socket.once('close',()=>{s.connections.delete(socket);upstream.destroy()})
  upstream.on('error',()=>socket.destroy())
  upstream.on('response',r=>{r.resume();socket.destroy()})
  upstream.on('upgrade',(resp,peer,first)=>{
    peer.on('error',()=>socket.destroy())
    if(socket.destroyed||!sessions.has(s.id)){peer.destroy();return}
    const headers=['HTTP/1.1 101 Switching Protocols','Upgrade: websocket','Connection: Upgrade']
    for(const k of ['sec-websocket-accept','sec-websocket-protocol','sec-websocket-extensions'])if(resp.headers[k])headers.push(k+': '+resp.headers[k])
    socket.write(headers.join('\r\n')+'\r\n\r\n')
    socket.setTimeout(0);peer.setTimeout(0)
    if(first.length)socket.write(first)
    if(head.length)peer.write(head)
    socket.on('close',()=>peer.destroy())
    peer.on('close',()=>socket.destroy())
    peer.pipe(socket);socket.pipe(peer)
  })
  upstream.end()
 }
 const server=http.createServer({headersTimeout:10000,requestTimeout:120000,keepAliveTimeout:5000},(req,res)=>{
   handle(req,res).catch(()=>{if(!res.destroyed)reply(res,503,{error:'工作台尚未就绪，请稍后再试'})})
 })
 server.on('upgrade',(req,socket,head)=>{try{upgrade(req,socket,head)}catch{socket.destroy()}})
 return {server,shutdown(){clearInterval(sweep);for(const id of sessions.keys())revoke(id);pool.close();members.close();server.close();server.closeAllConnections()}}
}
