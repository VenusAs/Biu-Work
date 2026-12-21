import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { chmodSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { folder, derive } from './account.mjs'

const normalize=name=>name.normalize('NFKC').trim()
export const identifier=name=>normalize(name).toLowerCase()
const allowed=/^[\p{L}\p{N}][\p{L}\p{N}_.-]{1,31}$/u
const reserved=new Set(['admin','administrator','owner','root','system','管理员','系统管理员','Biu-Work官方'])

export class Members {
  constructor() {
    const dir=lstatSync(folder)
    if(!dir.isDirectory()||dir.uid!==process.getuid()||(dir.mode&0o077)!==0)throw Error('请检查用户数据目录权限')
    const file=join(folder,'members.sqlite')
    const st=lstatSync(file,{throwIfNoEntry:false})
    if(st&&(!st.isFile()||st.uid!==process.getuid()||st.nlink!==1))throw Error('用户数据库文件异常')
    this.db=new DatabaseSync(file)
    chmodSync(file,0o600)
    this.db.exec(`PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS members(
        id TEXT PRIMARY KEY, username TEXT NOT NULL, canonical TEXT NOT NULL UNIQUE,
        salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL
      ) STRICT;`)
  }
  get(name) {
    return this.db.prepare('SELECT id,username,salt,hash FROM members WHERE canonical=?').get(identifier(name))
  }
  async register(name,password,owner){
    const username=normalize(name),key=identifier(name)
    if(!allowed.test(username))return {status:400,error:'用户名需为 2 至 32 个字符，可用中英文、数字、下划线、点和短横线，开头请用文字或数字。'}
    if([...password].length<8||!password.trim()||password.length>256)return {status:400,error:'密码至少需要 8 个字符，不能全为空格。'}
    const taken={status:409,error:'该用户名已被使用，请换一个。'}
    if(key===identifier(owner)||reserved.has(key)||this.get(username))return taken
    const salt=randomBytes(16).toString('hex')
    const hash=(await derive(password,salt)).toString('hex')
    const id=randomBytes(16).toString('hex')
    const info=this.db.prepare('INSERT INTO members (id,username,canonical,salt,hash,created) VALUES (?,?,?,?,?,?) ON CONFLICT(canonical) DO NOTHING')
      .run(id,username,key,salt,hash,Date.now())
    return info.changes===1?{id,username}:taken
  }
  close(){this.db.close()}
}
