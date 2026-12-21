import test from 'node:test'
import assert from 'node:assert/strict'
import { calendar, calculate, review } from '../plugins/biu-work-write-guard/office.js'
import { apply } from '../plugins/biu-work-write-guard/index.js'
import { routes } from '../plugins/biu-work-brand/index.js'

const now = new Date('2026-12-13T16:00:00Z')
const lines = pairs => pairs.map(([unit_price,quantity]) => ({label:'费用',unit_price,quantity}))
test('上海时间、自然周、闰日及报销期限边界', () => {
  assert.equal(calendar(now).上周.周日,'2026-12-13')
  assert.equal(calendar(now).下周.周二,'2026-12-22')
  const period = end_date => calculate({start_date:'2026-11-11',end_date,deadline_days:30},now).期间
  assert.equal(period('2026-11-14').已逾期,false)
  assert.equal(period('2026-11-13').已逾期,true)
  assert.equal(calculate({start_date:'2024-02-28',end_date:'2024-03-01'}).期间.自然日,3)
  assert.throws(()=>period('2026-02-29'))
  assert.throws(()=>period('2026-11-10'))
})
test('按分复算、拒绝非金额和负数量', () => {
  for (const [items,total] of [[[[1500,2],[600,2],[150,3]],4650],[[[670,2],[1180],[86],[124]],2730],[[[0.1],[0.2]],0.3]]) {
    assert.equal(calculate({lines:lines(items)}).合计元,total)
  }
  for (const pair of [[10,-1],[0.555],[Infinity],['10'],[5,1.5]]) assert.throws(()=>calculate({lines:lines([pair])}))
})
test('财务净额、正超支和前三名口径分开',()=>{
  const rows=[59,103,106,101,104].map((合计,i)=>({部门:'部门'+i,预算:100,合计}))
  const r=calculate({rows}).费用分析
  assert.deepEqual([r.净差额,r.超支额合计,r.前三名超支合计],[-27,14,13])
  assert.deepEqual(r.前三名.map(d=>d.超支额),[6,4,3])
  assert.throws(()=>calculate({rows:[...rows,rows[0]]}))
  assert.throws(()=>calculate({rows:[{...rows[0],超支额:0}]}))
})
test('实际提交字段生成核对内容，遵循 OA 晚数默认规则',()=>{
  const submit=(form_code,data)=>review({name:'submit_application',arguments:{form_code,data}})
  assert.match(submit('TRIP',{start_date:'2026-12-22',end_date:'2026-12-24',nights:0,transport_budget:3000,lodging_per_night:600,local_transport_budget:450}),/4,650.00/)
  assert.match(submit('TRAVEL_EXPENSE',{items:[{type:'住宿',amount:1180,nights:2,invoice_no:'ABC'}]}),/1,180.00[\s\S]*票号　ABC/)
  assert.match(submit('COUPON',{face_value:5,quantity:100}),/500.00/)
  for (const [code,name] of [['LEAVE','请假'],['DISCOUNT','折扣'],['SEAL','用印']]) assert.ok(submit(code,{reason:'a\nb'}).includes(name))
})
test('平台在每次写操作前要求确认，读取放行',async()=>{
  const hooks = new Map()
  apply({tools:{register:t=>assert.equal(t.name,'yunfan_check')},on:(event,fn)=>hooks.set(event,fn)})
  const guard = hooks.get('tools/pre-execute')
  for (const name of ['submit_application','withdraw_application']) for(let i=0;i<2;i++) {
    const result=await guard({name:'mcp__yunfan_oa__'+name,arguments:{application_no:'TR-20261214-003'}},()=>assert.fail())
    assert.equal(result.kind,'ask')
    if(name.startsWith('withdraw')) assert.match(result.displayReason.zh,/TR-20261214-003/)
  }
  assert.equal(await guard({name:'mcp__yunfan_oa__get_application'},()=>true),true)
  const after = hooks.get('tools/post-execute')
  const check = number => after(
    {name:'mcp__yunfan_oa__get_application',arguments:{application_no:'TR-20261214-003'}},
    {content:[{type:'text',text:JSON.stringify({application_no:number})}]},
    async()=>({kind:'accept'}),
  )
  assert.equal((await check('TR-20261214-003')).kind,'accept')
  const mismatch = await check('TR-20261214-004')
  assert.equal(mismatch.kind,'block')
  assert.doesNotMatch(JSON.stringify(mismatch.feedback),/TR-20261214-004/)
})
test('连接器区分未配置、认证失败、缺少工具和可用状态，拒绝非法单号',async t=>{
  let ready=false, status=200
  const api=routes({tools:{get:()=>ready}})
  const call=async(path,query='')=>{
    const route=api.find(r=>r.path==='/api/yunfan/'+path)
    assert.deepEqual(route.methods,['GET'])
    const res=await route.fetch({url:route.path+query})
    const body=await res.text()
    assert.ok(!body.includes('dummy-test-secret'))
    return JSON.parse(body)
  }
  t.mock.method(globalThis,'fetch',async url=>Response.json(url.endsWith('/whoami')?{工号:'01',姓名:'A',部门:'B'}:{data:[]},{status}))
  for(const id of ['OA','KB']){
    process.env['YUNFAN_'+id+'_URL']='https://example.invalid'
    process.env['YUNFAN_'+id+'_KEY']=''
  }
  const states=async()=> (await call('connectors')).connectors.map(c=>c.state)
  assert.deepEqual(await states(),['off','off'])
  process.env.YUNFAN_OA_KEY=process.env.YUNFAN_KB_KEY='dummy-test-secret'
  assert.deepEqual(await states(),['error','error'])
  ready=true
  assert.deepEqual(await states(),['on','on'])
  status=403
  assert.deepEqual(await states(),['error','error'])
  assert.equal((await call('application','?no=../abc')).ok,false)
})
