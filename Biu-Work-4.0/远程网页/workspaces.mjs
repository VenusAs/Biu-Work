import http from 'node:http'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { closeSync,constants,existsSync,fstatSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,rmSync,writeFileSync } from 'node:fs'
import { folder } from './account.mjs'
import { startRelays } from './relay.mjs'

const app=fileURLToPath(new URL('../Biu-Work-Standard/',import.meta.url))
const worker=fileURLToPath(new URL('./worker.mjs',import.meta.url))
const privateDir=dir=>{
  mkdirSync(dir,{mode:0o700,recursive:true})
  const st=lstatSync(dir)
  if(!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077))throw Error('工作区目录不可用')
  return dir
}
function command(id,run){
  const home=privateDir(join(privateDir(join(folder,'spaces')),id))
  const args=['--user','--scope','--quiet','-p','MemoryMax=960M','-p','TasksMax=120','-p','CPUQuota=150%','--',
    '/usr/bin/prlimit','--fsize=134217728','--nofile=2048','--','/usr/bin/bwrap','--unshare-all','--new-session','--die-with-parent','--cap-drop','ALL','--clearenv',
    '--proc','/proc','--dev','/dev','--tmpfs','/tmp','--dir','/home/member','--dir','/app/home/private']
  for(const part of ['bin','lib','lib64','share'])args.push('--ro-bind','/usr/'+part,'/usr/'+part)
  for(const part of ['bin','lib','lib64'])args.push('--symlink','usr/'+part,'/'+part)
  args.push('--ro-bind',process.execPath,'/runtime/node','--ro-bind',worker,'/runtime/worker.mjs',
    '--ro-bind',join(run,'relay'),'/relay','--bind',join(run,'entry'),'/entry')
  for(const name of ['node_modules','plugins','home/skills','home/profiles/biu-work/node_modules','home/profiles/biu-work/package.json'])args.push('--ro-bind',join(app,name),'/app/'+name)
  for(const name of ['sessions','storages'])args.push('--bind',privateDir(join(home,name)),'/app/home/'+name)
  const work=privateDir(join(home,'work'))
  args.push('--bind',work,'/work','--chdir','/work')
  const config='home/profiles/biu-work/cordis.patch.yml'
  const orig=readFileSync(join(app,config),'utf8')
  const text=orig.replace(/^        baseURL: .+$/m,'        baseURL: http://127.0.0.1:3811/v1')
  if(text===orig)throw Error('工作区模型路由未配置')
  writeFileSync(join(run,'profile.yml'),text,{mode:0o600})
  args.push('--ro-bind',join(run,'profile.yml'),'/app/'+config)
  for(const py of ['openpyxl','et_xmlfile']){
    const dir=join(homedir(),'.local/lib/python3.10/site-packages',py)
    if(existsSync(dir))args.push('--ro-bind',dir,'/python/'+py)
  }
  const env={PATH:'/runtime:/usr/bin',HOME:'/home/member',LANG:'C.UTF-8',TZ:'Asia/Shanghai',PYTHONPATH:'/python',PYTHONDONTWRITEBYTECODE:'1',
    DSH_HOME:'/app/home',DSH_AGENTS_HOME:'/app/home/private',YUNFAN_WORKDIR:'/work',YUNFAN_ACCOUNT:id,
    DSH_TELEMETRY_MODE:'OFF',DSH_PERMISSION_MODE:'workspace-write',AIHUBMIX_API_KEY:'workspace-relay',
    YUNFAN_OA_URL:'http://127.0.0.1:3812/mcp',YUNFAN_KB_URL:'http://127.0.0.1:3813',
    YUNFAN_OA_KEY:'relay-'+id,YUNFAN_KB_KEY:'workspace-relay'}
  for(const [k,v] of Object.entries(env))args.push('--setenv',k,v)
  return [...args,'--','/runtime/node','/runtime/worker.mjs']
}

// The only writable mounts are specific to this random member ID. Pin the
// worker socket by inode so a workspace cannot redirect the host to another path.
async function start(instance,closed) {
  const run=mkdtempSync('/tmp/yf4-space-')
  const relays=[]
  let child,fd,done=false
  const finish=()=>{
    if(done)return
    done=true
    closed(instance)
    if(fd!==undefined)closeSync(fd)
    for(const relay of relays){relay.close();relay.closeAllConnections()}
    rmSync(run,{recursive:true,force:true})
  }
  instance.stop=()=>{if(child)child.kill('SIGTERM');else finish()}
  try{
    privateDir(join(run,'entry'))
    await startRelays(privateDir(join(run,'relay')),relays)
    if(done)throw Error('已关闭')
    child=spawn('/usr/bin/systemd-run',command(instance.id,run),{stdio:['ignore','pipe','pipe']})
    const path=await new Promise((resolve,reject)=>{
      let out=''
      const timer=setTimeout(()=>reject(Error('启动超时')),45000)
      child.once('error',err=>{clearTimeout(timer);reject(err);finish()})
      child.once('exit',()=>{clearTimeout(timer);reject(Error('独立工作区进程结束'));finish()})
      child.stderr.on('data',chunk=>{
        if(process.env.YF_LOCAL_DEBUG==='1')console.error(chunk.toString().replace(/token=\S+/g,'token=…').slice(0,340))
      })
      child.stdout.on('data',chunk=>{
        if(instance.socketPath)return
        out=(out+chunk.toString()).slice(-8192)
        const match=out.match(/http:\/\/127\.0\.0\.1:3095\/(\?token=[\w.-]{20,})(?=\s|\x1b)/)
        if(match){clearTimeout(timer);resolve('/'+match[1]);out=''}
      })
    })
    fd=openSync(join(run,'entry/web.sock'),0o10000000|constants.O_NOFOLLOW)
    if(!fstatSync(fd).isSocket())throw Error('工作区连接异常')
    instance.socketPath='/proc/self/fd/'+fd
    instance.path=path
    return instance
  }catch(error){instance.stop();throw error}
}
export function target(space){
  if(!space)return {host:'127.0.0.1',port:3095}
  if(!space.socketPath||space.dead)throw Error('独立工作区离线')
  return {socketPath:space.socketPath,agent:false}
}
export function exchange(space,userAgent){
  return new Promise((resolve,reject)=>{
    const req=http.get({...target(space),path:space.path,headers:{host:'127.0.0.1:3095','user-agent':userAgent||'Biu-Work'},signal:AbortSignal.timeout(9000)},res=>{
      res.resume()
      const cookie=(res.headers['set-cookie']||[]).map(v=>v.split(';')[0]).filter(v=>/^dsh-[^=]+=.+/.test(v)).join('; ')
      if(res.statusCode===303&&cookie)resolve(cookie)
      else reject(Error('工作区暂未就绪'))
    })
    req.on('error',reject)
  })
}
export function workspaces(onExit){
  const running=new Map()
  const closed=entry=>{
    entry.dead=true
    clearTimeout(entry.timer)
    if(running.get(entry.id)===entry)running.delete(entry.id)
    onExit(entry)
  }
  return {
    async acquire(id){
      if(!/^[0-9a-f]{32}$/.test(id))throw Error('无效账号')
      let entry=running.get(id)
      if(!entry){
        if(running.size>=20)throw Error('工作区使用中')
        entry={id,refs:0}
        running.set(id,entry)
        entry.ready=start(entry,closed)
      }
      clearTimeout(entry.timer)
      entry.refs++
      return entry.ready
    },
    release(entry){
      if(!entry||entry.dead||--entry.refs>0)return
      entry.timer=setTimeout(()=>{if(!entry.refs)entry.stop()},10000)
      entry.timer.unref()
    },
    close(){for(const entry of running.values())entry.stop()}
  }
}
