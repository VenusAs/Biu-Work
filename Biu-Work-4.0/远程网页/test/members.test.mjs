import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'

const folder=mkdtempSync(join(tmpdir(),'yf-accounts-'))
process.env.YUNFAN_PRIVATE_DIR=folder
const { Members }=await import('../members.mjs')
const { verify }=await import('../account.mjs')
test.after(()=>rmSync(folder,{recursive:true,force:true}))
test('注册保留管理员名，支持中文，限制空密码和重复名字',async()=>{
  const members=new Members()
  try{
    const secret=randomBytes(20).toString('hex')
    for(const name of ['AdMiN','ＡＤＭＩＮ','workOwner','../member','a b','<script>']){
      assert.ok((await members.register(name,secret,'workowner')).error)
    }
    for(const password of ['   ','abcdefgh'.slice(0,7),' '.repeat(12)]){
      assert.equal((await members.register('测试用户',password,'admin')).status,400)
    }
    const first=await members.register('测试Ab',secret,'admin')
    assert.match(first.id,/^[a-f0-9]{32}$/)
    assert.equal((await members.register(' 测试ＡＢ ',secret,'admin')).status,409)
    const record=members.get('测试ab')
    assert.ok(await verify(record,record.username,secret))
    assert.ok(!await verify(record,record.username,secret+'x'))
    const path=join(folder,'members.sqlite')
    assert.equal(statSync(path).mode&0o777,0o600)
    assert.equal(readFileSync(path).includes(secret),false)
  }finally{members.close()}
})
test('并发注册同名账号仅创建一次，重新打开数据库后仍能识别原账号',async()=>{
  const members=new Members()
  const password=randomBytes(24).toString('hex')
  const result=await Promise.all(['demo.test','Demo.Test'].map(name=>members.register(name,password,'admin')))
  members.close()
  assert.equal(result.filter(x=>x.status===409).length,1)
  const next=new Members()
  try{
    const row=next.get('demo.test')
    assert.equal(row.id,result.find(x=>x.id).id)
    assert.match(row.id,/^[a-f0-9]{32}$/)
    assert.ok(await verify(row,row.username,password))
  }finally{next.close()}
})
