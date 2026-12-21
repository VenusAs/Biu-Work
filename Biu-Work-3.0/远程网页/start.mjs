import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:net'
import { setup } from './account.mjs'
import { createGateway } from './gateway.mjs'

process.umask(0o077)
const loopback='127.0.0.1'
const webPort=3094
const root=fileURLToPath(new URL('../', import.meta.url))
const checkPort=port=>new Promise((resolve,reject)=>{
  const s=createServer()
  s.once('error',()=>reject(Error('端口 '+port+' 已被占用，请先检查对应的 3.0 服务。')))
  s.listen(port,loopback,()=>s.close(()=>resolve()))
})
await setup()
await Promise.all([checkPort(3092),checkPort(webPort)])
const env={...process.env}
delete env.YUNFAN_PRIVATE_DIR
const child=spawn('./启动Biu-Work3',['--no-open'],{cwd:root,env,stdio:['ignore','pipe','pipe']})
let gateway,stopping=false,carry=''
function stop(exitCode){
 if(stopping)return
 stopping=true
 process.exitCode=exitCode
 gateway?.shutdown()
 if(child.exitCode===null)child.kill('SIGTERM')
}
const timer=setTimeout(()=>{ console.error('工作台启动超时');stop(1) },80000)
timer.unref()
child.on('error',()=>{console.error('未能启动Biu-Work工作台');stop(1)})
child.stderr.on('data',()=>console.error('工作台报告异常，请本机执行 ./启动Biu-Work3 --check 检查配置。'))
child.stdout.on('data',chunk=>{
 if(gateway||stopping)return
 carry=(carry+chunk.toString()).slice(-8192)
 const match=carry.match(/http:\/\/127\.0\.0\.1:3092\/\?token=[\w.-]{20,}(?=\s|\x1b)/)
 if(!match)return
 clearTimeout(timer)
 carry=''
 gateway=createGateway({loginUrl:match[0],port:webPort})
 gateway.server.on('error',()=>{console.error('远程入口启动异常');stop(1)})
 gateway.server.listen(webPort,loopback,()=>console.log('Biu-Work 3.0 个人网页已启动  http://127.0.0.1:3094/'))
})
child.on('exit',()=>{if(!stopping){console.error('工作台已退出');stop(1)}})
for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>stop(0))
