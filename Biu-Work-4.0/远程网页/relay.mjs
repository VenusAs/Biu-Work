import http from 'node:http'
import https from 'node:https'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { join } from 'node:path'

// The account's process sees placeholders only. Forward selected calls to the
// configured classroom services without passing through browser credentials.
function destinations(){
  const read=path=>readFileSync(new URL('../Biu-Work-Standard/'+path,import.meta.url),'utf8')
  const keys=Object.create(null)
  for(const line of read('biu-work.env').split(/\r?\n/)){
    const match=/^([A-Z_]+)=(.*)$/.exec(line.trim())
    if(match)keys[match[1]]=match[2].trim().replace(/^(["'])(.*)\1$/,'$2')
  }
  const model=read('home/aihubmix-route').trim()==='official-backup'?'api.inferera.com':'aihubmix.com'
  return {
    ai:{origin:'https://'+model, auth:{authorization:'Bearer '+keys.AIHUBMIX_API_KEY}},
    oa:{origin:new URL(keys.YUNFAN_OA_URL).origin,auth:{authorization:'Bearer '+keys.YUNFAN_OA_KEY}},
    kb:{origin:new URL(keys.YUNFAN_KB_URL).origin,auth:{'x-api-key':keys.YUNFAN_KB_KEY}}
  }
}
function allowed(kind,method,path){
  if(kind==='ai')return method==='POST'&&path==='/v1/chat/completions'
  if(kind==='oa')return (path==='/mcp'&&['POST','GET','DELETE'].includes(method))||
    (method==='GET'&&/^\/api\/v1\/(whoami|forms|applications(\/[A-Z]{2}-\d{8}-\d{3,})?)$/.test(path))
  return (method==='GET'&&/^\/api\/v1\/(knowledge-bases(\/[\w-]+\/knowledge)?|knowledge\/[\w-]+|chunks\/[\w-]+)$/.test(path))||
    (method==='POST'&&path==='/api/v1/knowledge/search')
}
function select(headers,names){
  const clean={}
  for(const name of names)if(headers[name]!==undefined)clean[name]=headers[name]
  return clean
}
async function forward(kind,route,req,res) {
  const reject=(code=502)=>{if(res.headersSent)return res.destroy();res.writeHead(code);res.end()}
  if(!allowed(kind,req.method,req.url.split('?')[0]))return reject(403)
  const headers={...select(req.headers,['content-type','accept','mcp-session-id','mcp-protocol-version','last-event-id']),...route.auth}
  const chunks=[]
  let size=0
  for await(const chunk of req){
    size+=chunk.length
    if(size>12*1024*1024)return reject(413)
    chunks.push(chunk)
  }
  let data=Buffer.concat(chunks)
  if(kind==='ai'){
    let body
    try{body=JSON.parse(data)}catch{return reject(400)}
    if(body?.model!=='deepseek-v4.1-flash'||!Array.isArray(body.messages)||body.n>1)return reject(400)
    data=Buffer.from(JSON.stringify(body))
  }
  if(data.length)headers['content-length']=data.length
  const transport=route.origin.startsWith('https:')?https:http
  const outbound=transport.request(route.origin,{method:req.method,path:req.url,headers,timeout:180000},up=>{
    up.on('error',()=>res.destroy())
    res.writeHead(up.statusCode,select(up.headers,['content-type','cache-control','mcp-session-id','mcp-protocol-version','retry-after']))
    up.pipe(res)
  })
  outbound.on('error',()=>reject())
  outbound.on('timeout',()=>outbound.destroy())
  res.once('close',()=>outbound.destroy())
  outbound.end(data)
}
export async function startRelays(dir,servers){
  for(const [kind,route] of Object.entries(destinations())){
    let inFlight=0
    const server=http.createServer({headersTimeout:10000,requestTimeout:60000},(req,res)=>{
      if(inFlight>=(kind==='ai'?3:16)){res.writeHead(429);res.end();return}
      inFlight++
      res.once('close',()=>inFlight--)
      forward(kind,route,req,res).catch(()=>{if(!res.headersSent)res.writeHead(502);res.end()})
    })
    server.maxConnections=32
    servers.push(server)
    server.listen(join(dir,kind+'.sock'))
    await once(server,'listening')
  }
}
