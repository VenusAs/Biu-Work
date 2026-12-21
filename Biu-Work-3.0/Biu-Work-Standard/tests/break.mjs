import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const b=await chromium.launch({headless:true}),root=process.argv[2]||'http://127.0.0.1:3093/'
try{
 const work=root==='work'
 const p=await b.newPage({viewport:{width:1360,height:910}})
 const q=await b.newPage({viewport:{width:390,height:830}})
 for(const page of [p,q]){page.setDefaultTimeout(3900);page.on('pageerror',e=>console.log('err',e.message.slice(0,80)))}
 await p.addInitScript(()=>{window.notes=0;const fn=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){window.notes++;return fn.apply(this,args)}})
 let f=p
 if(work){
  const url=fs.readFileSync(0,'utf8').match(/http:\/\/127\.0\.0\.1:3092\/\?token=[\w.-]+/)[0]
  await p.goto(url);await p.waitForTimeout(1900)
  for(const t of ['继续','稍后配置']){const e=p.getByText(t,{exact:true}).first();if(await e.isVisible())await e.click()}
  await p.locator('.yf-plug').click()
  await p.locator('#biu-work-break-open').click();f=p.frameLocator('#biu-work-break-frame')
 }else await p.goto(root)
 const click=s=>f.locator(s).first().click()
 const op=a=>click('[data-op="'+a+'"]')
 const act=a=>click('[data-a="'+a+'"]')
 await f.locator('[data-game="0"]').waitFor()
 assert.equal(await f.locator('[data-game]').count(),2)
 if(!work&&process.env.TEMP3)await p.screenshot({path:process.env.TEMP3+'/noondesk.png',fullPage:true})
 await act('timer')
 await f.locator('body').evaluate(()=>{const now=Date.now();Date.now=()=>now+3600000})
 await f.locator('[data-a=extend]').waitFor()
 assert.equal(await f.locator('body').evaluate(()=>window.notes),6)
 await f.locator('dialog [data-a=end]').click()
 console.log('clock and chime OK')
 for(let i=0;i<2;i++){
  if(work){await p.waitForTimeout(200);await p.locator('#biu-work-break-open').click()}
  await click('[data-game="'+i+'"]')
  await op('solo')
  if(i===0){assert.equal(await f.locator('.hand button').count(),27);await op('hint');await op('play')}
  else await op('s1')
  await f.locator('.turnLog p').first().waitFor()
  await op('exit')
  if(!root.startsWith('file:')){
   await op('create')
   await p.waitForTimeout(450)
   console.log('create',await f.locator('#toast').innerText())
   const url=await f.locator('#invite').inputValue()
   await q.goto('about:blank');await q.goto(url)
   await q.locator('[data-op=join]').click()
   await f.getByText('2 / 4 位已入座').waitFor()
   await op('start')
   if(i===0){await op('hint');await op('play')}else await op('s1')
   await q.getByText(/轮到你了/).waitFor()
   await q.locator(i?'[data-op=search]':'[data-op=pass]').click()
   await f.locator('.turnLog p').nth(1).waitFor()
   console.log('network',i,'OK')
   p.once('dialog',d=>d.accept());await op('exit')
  }
  await act('end')
 }
 if(!work){
  await p.setViewportSize({width:390,height:844})
  if(process.env.TEMP3)await p.screenshot({path:process.env.TEMP3+'/noonmobile.png',fullPage:true})
  await act('single');await p.waitForFunction(()=>document.querySelector('audio').currentTime>.1)
 }
 console.log('PASS')
}catch(e){console.log(e.message.replace(/token=.*/g,'').slice(0,380));process.exitCode=1}finally{await b.close()}
