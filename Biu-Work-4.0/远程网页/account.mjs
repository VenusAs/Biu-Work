import {randomBytes, timingSafeEqual, scrypt} from 'node:crypto'
import {promisify} from 'node:util'
import {homedir} from 'node:os'
import {dirname, join} from 'node:path'
import {mkdirSync, chmodSync, lstatSync, readFileSync, writeFileSync, renameSync, existsSync, unlinkSync} from 'node:fs'

export const folder=process.env.YUNFAN_PRIVATE_DIR || join(homedir(),'.config','biu-work4-web')
const file=join(folder,'owner.json'), initial=join(folder,'initial-password')
export const derive=(input,salt)=>promisify(scrypt)(input,salt,32,{N:131072,r:8,p:1,maxmem:192*1024*1024})
function prepare(){
  mkdirSync(folder,{recursive:true,mode:0o700})
  const stat=lstatSync(folder)
  if(!stat.isDirectory() || stat.uid!==process.getuid()) throw Error('请检查专用配置目录权限')
  chmodSync(folder,0o700)
}
function save(path,data) {
  const tmp=join(dirname(path),'.'+randomBytes(12).toString('hex'))
  writeFileSync(tmp,data,{mode:0o600,flag:'wx'})
  renameSync(tmp,path)
}
function put(record){
  save(file,JSON.stringify({...record,version:randomBytes(16).toString('hex')})+'\n')
}
export function load(){
  const st=lstatSync(file)
  if(!st.isFile() || st.uid!==process.getuid() || st.nlink!==1 || (st.mode&0o077)!==0) throw Error('账号文件必须仅本人可读写')
  const config=JSON.parse(readFileSync(file,'utf8'))
  if(!/^[a-f0-9]{64}$/.test(config.hash)||!/^[a-f0-9]{32}$/.test(config.salt)||!config.version)throw Error('账号配置异常')
  return config
}
export async function setup(reset=false){
  prepare()
  if(!reset && existsSync(file))return load()
  const password=randomBytes(24).toString('base64url'),salt=randomBytes(16).toString('hex')
  const hash=(await derive(password,salt)).toString('hex')
  const {username,origin}=existsSync(file)?load():{username:'owner',origin:''}
  save(initial,password+'\n')
  put({username,hash,salt,origin})
  return load()
}
export async function verify(config,user,password){
  const key=await derive(password,config.salt)
  return timingSafeEqual(key,Buffer.from(config.hash,'hex')) && user===config.username
}
export function forgetInitial(config) {
  if(existsSync(initial) && load().version===config.version)unlinkSync(initial)
}
export function show() {
  if(!process.stdout.isTTY)throw Error('请直接在你的本机交互终端查看登录信息')
  const c=load()
  console.log('Biu-Work 4.0 · 私人网页版\n账号  '+c.username)
  if(existsSync(initial)){
    console.log('密码  '+readFileSync(initial,'utf8').trim())
    console.log('请保存到密码管理器。首次成功登录后，本机的初始明文副本会自动删除。')
  }else console.log('初始明文已删除。如忘记密码，运行 ./Biu-Work远程管理 重置密码')
}
export function changeOrigin(raw){
  const config=load()
  let origin=''
  if(raw!=='自动'){
    const parsed=new URL(raw)
    if(parsed.protocol!=='https:' || parsed.username || parsed.password || parsed.pathname!=='/' || parsed.search || parsed.hash)
      throw Error('请使用独立 HTTPS 站点根地址，例如 https://work.example.com')
    origin=parsed.origin
  }
  put({...config,origin})
}
