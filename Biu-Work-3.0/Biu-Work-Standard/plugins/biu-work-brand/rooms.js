import {randomBytes} from 'node:crypto'
import {networkInterfaces} from 'node:os'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import './rest/rules.js'
const N=globalThis.Noon,rooms=new Map(),key=()=>randomBytes(16).toString('hex')
const localIP=()=>Object.entries(networkInterfaces()).filter(([n])=>! /^(docker|br-|veth|tun|wg|utun)/.test(n)).flatMap(([,items])=>items).find(x=>!x.internal&&x.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))?.address
const ttl=45*60000
let host,starting,addr
function start(){
 if(starting)return starting
 const ip=process.env.NOON_LOOPBACK==='1'?'127.0.0.1':localIP()
 if(!ip)throw Error('请先接入办公局域网，再创建房间')
 starting=new Promise((resolve,reject)=>{
  host=createServer((req,res)=>handle(req,res,false))
  host.once('error',()=>{starting=null;reject(Error('局域网不可用，请稍后再试'))})
  host.listen(0,ip,()=>{addr='http://'+ip+':'+host.address().port;resolve()})
  host.unref()
 })
 return starting
}
function cleanup(){
 for(const [k,r] of rooms)if(Date.now()-r.born>ttl||Date.now()-r.seen[r.owner]>90000)rooms.delete(k)
 if(!rooms.size&&host?.listening){host.close();host.closeIdleConnections();host=null;starting=null}
}
setInterval(cleanup,5000).unref()
function requireThat(ok,msg){if(!ok)throw Error(msg)}
export async function room(q,local){
 const {op,code,id,kind,seat}=q,now=Date.now()
 let k=code,r=rooms.get(k),me
 if(op==='create'){
   requireThat(local&&rooms.size<12&&[0,1].includes(kind),'请在本机创建房间')
   await start()
   k=key();me=[0,1,2,3].includes(seat)?seat:0
   r={kind,born:now,owner:me,ids:Array(4).fill(''),seen:Array(4).fill(0),state:null}
   rooms.set(k,r);r.ids[me]=key()
 }else{
   requireThat(r,'房间已结束，请重新邀请')
   if(op==='join'){
     requireThat(!r.state,'本局已开，请等待下一局')
     me=[0,1,2,3].includes(seat)&&!r.ids[seat]?seat:r.ids.indexOf('')
     requireThat(me>=0,'座位已满');r.ids[me]=key()
   }else{
     me=id?r.ids.indexOf(id):-1
     requireThat(me>=0,'座位已释放')
   }
 }
 r.seen[me]=now
 if(op==='leave'){
   if(me===r.owner)rooms.delete(k)
   else r.ids[me]=''
   return {left:true}
 }
 if(op==='start'){
   requireThat(me===r.owner&&(!r.state||r.state.done),'请等待房主开局')
   r.state=N.deal(r.kind,r.owner);r.next=now+720
 }
 const s=r.state
 if(op==='move'){
   requireThat(s&&s.step===q.step,'牌局有变化，请重新选择')
   N.play(s,me,q.a);r.next=now+760
 }
 if(s&&!s.done&&now>=r.next&&(!r.ids[s.turn]||now-r.seen[s.turn]>45000)){
   N.play(s,s.turn,N.bot(s));r.next=now+760
 }
 return {me,id:r.ids[me],code:k,owner:r.owner,kind:r.kind,link:addr+'/#join'+r.kind+'-'+k,players:r.ids.map((v,i)=>!!v&&now-r.seen[i]<45000),state:s?N.view(s,me):null}
}
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mp3':'audio/mpeg','.svg':'image/svg+xml'}
export async function handle(req,res,local){
 const reply=o=>{res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))}
 try{
   const p=req.url.split('?')[0]
   if(p==='/room'&&req.method==='POST'){
     if(req.headers['content-type']!=='application/json'||(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host))throw Error()
     if(local&&!/^127\.0\.0\.1:\d+$/.test(req.headers.host))throw Error()
     let raw=''
     for await(const part of req){raw+=part;if(raw.length>2000)throw Error()}
     const q=JSON.parse(raw)
     try{return reply(await room(q,local))}catch(e){return reply({error:e.message})}
   }
   const f=p==='/'?'index.html':p.slice(1)
   if(!/^(index\.html|style\.css|(app|rules|games)\.js|art\/[a-z0-9]+\.svg|music\/\d+\.mp3)$/.test(f)||!['GET','HEAD'].includes(req.method))throw Error()
   const data=await readFile(new URL('./rest/'+f,import.meta.url))
   res.writeHead(200,{'Content-Type':types[extname(f)],'Content-Length':data.length,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self';style-src 'self' 'unsafe-inline';media-src 'self' blob:;frame-ancestors 'none';base-uri 'none';object-src 'none'"})
   res.end(req.method==='HEAD'?undefined:data)
 }catch{res.writeHead(404);res.end()}
}
