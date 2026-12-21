// Runs inside the member's network and filesystem namespaces. Only loopback and
// the three gateway-owned sockets below are available to the workspace.
import net from 'node:net'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
process.umask(0o077)
async function bridge(address, target) {
  const server=net.createServer({allowHalfOpen:true},client=>{
    const peer=net.connect(typeof target==='string'?{path:target,allowHalfOpen:true}:{...target,allowHalfOpen:true})
    // pipe() flushes pending bytes before sending FIN. Destroying both sockets
    // on any normal close truncated large JS bundles on new browser sessions.
    const abort=()=>{client.destroy();peer.destroy()}
    client.on('error',abort)
    peer.on('error',abort)
    client.pipe(peer).pipe(client)
  })
  server.listen(address)
  await once(server,'listening')
}
for(const [port,service] of [[3811,'ai'],[3812,'oa'],[3813,'kb']]){
  await bridge({host:'127.0.0.1',port},'/relay/'+service+'.sock')
}
await bridge('/entry/web.sock',{host:'127.0.0.1',port:3095})
const child=spawn(process.execPath,['/app/node_modules/@deepseek-ai/dsh/lib/bin.js','--profile','biu-work','--host','127.0.0.1','--port','3095','--no-open'],{stdio:['ignore','inherit','inherit']})
child.on('exit',code=>process.exit(code??1))
