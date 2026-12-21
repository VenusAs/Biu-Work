import http from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { load, verify, forgetInitial } from './account.mjs'

const loopback='127.0.0.1', host=loopback+':3092', backend='http://'+host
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
 return {origin,name:local?'yf3_local':'__Host-yf3',suffix:'; HttpOnly; Path=/; SameSite=Strict'+(local?'':'; Secure')}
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
 let config=load(),blockedUntil=0,failures=0,checking=false
 const maxAge=8*3600
 function revoke(id){
  const s=sessions.get(id)
  if(!s)return
  sessions.delete(id)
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
 async function login(req,res,site){
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(res,415,{error:'请通过登录页访问'})
  if(checking||Date.now()<blockedUntil)return reply(res,429,{error:'请稍后再试'})
  const data=await body(req)
  if(!data||typeof data.username!=='string'||typeof data.password!=='string'||data.password.length>256)return reply(res,400,{error:'请填写账号和密码'})
  const current=config
  if(checking||Date.now()<blockedUntil)return reply(res,429,{error:'请稍后再试'})
  checking=true
  try {
    if(!(await verify(current,data.username,data.password))){
      failures=Math.min(failures+1,12)
      blockedUntil=Date.now()+Math.min(60000,500*2**(failures-1))
      return reply(res,401,{error:'账号或密码不正确'})
    }
    // Exchange the owner's own launch link only over loopback, using the host's normal signed session.
    const response=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(9000),headers:{'user-agent':req.headers['user-agent']||'Biu-Work'}})
    const upstream=response.headers.getSetCookie().map(c=>c.split(';')[0]).filter(v=>v.startsWith('dsh-')&&v.split('=')[1]).join('; ')
    await response.body?.cancel()
    if(response.status!==303||!upstream||!checkConfig()||current.version!==config.version)return reply(res,503,{error:'工作台暂未就绪，请重试'})
    forgetInitial(current)
    const previous=session(req,site)
    if(previous)revoke(previous.id)
    if(sessions.size>=6)revoke(sessions.keys().next().value)
    const id=randomBytes(32).toString('hex')
    sessions.set(id,{id,upstream,connections:new Set(),origin:site.origin,until:Date.now()+maxAge*1000})
    failures=0;blockedUntil=0
    reply(res,200,{ok:true},undefined,{'Set-Cookie':site.name+'='+id+site.suffix+'; Max-Age='+maxAge})
  }finally{checking=false}
 }
 function proxy(req,res,s){
   const request=http.request({host:loopback,port:3092,method:req.method,path:req.url,headers:requestHeaders(req,s)},up=>{
     const h=responseHeaders(up)
     up.on('error',()=>res.destroy())
     if(req.url.split('?')[0]==='/'&&req.method==='GET'&&up.statusCode===200&&up.headers['content-type']?.startsWith('text/html')&&!up.headers['content-encoding']){
       const chunks=[]
       up.on('data',v=>chunks.push(v))
       up.on('end',()=>{
         if(res.destroyed)return
         const doc=Buffer.concat(chunks).toString().replace('</head>','<script src="/__yf/web.js" defer></script></head>')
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
  if(get&&path==='/__yf/session')return reply(res,s?200:401,{active:!!s})
  if(path==='/__yf/logout'&&req.method==='POST'){
    if(s)revoke(s.id)
    return reply(res,200,{ok:true},undefined,{'Set-Cookie':site.name+'='+site.suffix+'; Max-Age=0','Clear-Site-Data':'"cache"'})
  }
  if(!s){
    if(get&&(path==='/'||path==='/__yf/logout'))return reply(res,200,loginPage(),html)
    return reply(res,401,{error:'请登录Biu-Work'})
  }
  if(get&&path==='/__yf/logout')return reply(res,200,logoutPage(),html)
  if(path.startsWith('/__yf/'))return reply(res,404,{error:'未找到'})
  proxy(req,res,s)
 }
 function upgrade(req,socket,head){
  socket.on('error',()=>socket.destroy())
  const site=checkConfig()&&siteFor(req,config,port)
  const s=site&&session(req,site)
  if(!s||req.method!=='GET'||req.headers.upgrade?.toLowerCase()!=='websocket'||!safePath(req.url)){
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    return
  }
  const upstream=http.request({host:loopback,port:3092,path:req.url,headers:requestHeaders(req,s,true)})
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
 return {server,shutdown(){clearInterval(sweep);for(const id of sessions.keys())revoke(id);server.close();server.closeAllConnections()}}
}
