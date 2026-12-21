;(()=>{
const N=globalThis.Noon
const tag=(op,text,style='light',off=false)=>`<button data-op="${op}" class="${style}" ${off?'disabled':''}>${text}</button>`
const card=(c,picked=false,small=false)=>`<button class="poker ${[1,3].includes(N.suit(c))||N.rank(c)===14?'red':''} ${picked?'picked':''}" ${small?'disabled':'data-op="c'+c+'" aria-pressed="'+picked+'"'} aria-label="${N.name(c)}">${N.name(c)}${N.wild(c)?'<sup>配</sup>':''}</button>`
window.makeGame=(kind,root,api)=>{
 let paused=false,disposed=false,busy=false,seat=0,session=null,local=null,me=0,selected=[],state=null,last='',next=0,started=false
 const invitation=location.hash.match(/^#join([01])-([a-f0-9]{32})$/)
 const guest=invitation&&+invitation[1]===kind
 const gp=document.querySelector('#gpause')
 const rules=kind?'共同操控一条船。16 步内找到三枚透镜，返回灯塔点亮灯光。每次航行、调查、驱雾或使用航标消耗一步，雾值达到 10 则失败。每回合查看天气，角色专长自动生效。':'两副牌共 108 张，对家组队，打 2，红桃 2 可配除王外的牌。支持单、对、三、三带二、五张顺子、三连对、钢板、炸弹、同花顺和四王。同花顺大于五张炸弹，小于六张炸弹。队友走完可接风。午休单局按名次结算，不跨局进贡。'
 const explain=()=>`<details class="help"><summary>查看规则</summary>${rules}</details>`
 const label=i=>kind?N.roles[i]:(i+1)+' 号位'
 function entry(){
   gp.hidden=true
   const roles=kind?`<div class="noonRoles">${N.roles.map((x,i)=>tag('r'+i,x+'<small>'+N.skills[i]+'</small>',seat===i?'primary':'light')).join('')}</div>`:''
   root.innerHTML=`<div class="welcome ${kind?'harbor':''}"><small>${kind?'协作冒险　 /　 16 回合':'双副牌　 /　 四人对家'}</small><h2>${kind?'大雾将至，为船队点亮归航灯':'一局掼蛋，和对家一起争上游'}</h2><p>${kind?'选择角色，与同伴探索五处遗迹，找齐三枚透镜。':'1、3 号对 2、4 号。你先出牌，红桃 2 可以配牌。'}</p></div>${roles}
   <div class="noonActions">${tag('solo','和电脑玩','primary')}${location.protocol==='file:'?'':guest?tag('join','加入同事的房间'):tag('create','创建联机房间')}</div>
   <p class="sub">${location.protocol==='file:'?'离线版支持人机。联机请在工作台或午休服务中打开。':guest?'加入后由房主开局，已被选的角色将自动顺延。':'支持公网同房间联机（免登录加入）。房主分享邀请链接，空位由电脑补齐，房间最长 45 分钟。'}</p>${explain()}`
 }
 function draw(force=false){
  if(disposed)return
  const signature=JSON.stringify([state?.step,!!state,session?.players,paused])
  if(last===signature&&!force)return
  last=signature
  const keep=root.querySelector('details')?.open
  if(!session&&!local){entry();return}
  gp.hidden=!state
  const people=session?.players||Array.from({length:4},(_,i)=>i===me)
  const owner=session?.owner??me
  const seats=people.map((p,i)=>`<div class="noonSeat ${state?.turn===i&&!state.done?'current':''}"><b>${label(i)}</b><small>${i===me?'你':p?'同事':state?'电脑':'空位'}${state&&!kind?' · '+(state.counts[i]?state.counts[i]+' 张':'已出完'):''}</small></div>`).join('')
  let html=`<div class="noonSeats">${seats}</div>`
  if(!state){
   html+=`<div class="noonBox"><h3>${people.filter(Boolean).length} / 4 位已入座</h3>${me===owner?`<p>把这个公网邀请链接发给同事（对方免登录直接进入同一房间），等他们入座后再开局。</p><input id="invite" aria-label="同事邀请链接" readonly value="${session.link}"><div class="noonActions">${tag('copy','复制邀请链接')}${tag('start','开始对局','primary')}</div>`:'已入座，等待房主开局。'}</div>`
  }else if(paused){
   html+=`<div class="noonBox"><h3>${session?'本机已暂停操作':'已暂停'}</h3><p>${session?'联机对局仍在进行。':'准备好时继续。'}</p>${tag('resume','继续游戏','primary')}</div>`
  }else{
   const s=state,my=s.turn===me&&!s.done
   if(s.done)html+=`<div class="noonBox"><h2>${s.done}</h2>${owner===me?tag('again','再来一局','primary'):'等待房主再次开局'}</div>`
   else html+=`<div class="noonTurn">${my?'轮到你了':'等待'+label(s.turn)+'行动'}　·　${kind?N.skills[s.turn]:'你和 '+((me^2)+1)+' 号是队友'}</div>`
   if(kind){
    const here=s.pos
    html+=`<div class="voyage"><div class="spread"><strong>第 ${Math.min(16,s.step+1)} / 16 步</strong><span>透镜 ${s.light} / 3</span><span>雾 ${s.fog} / 10　${s.done?'':'＋'+s.weather[s.step]}</span></div>
    <div class="harborMap">${N.places.map((x,i)=>tag('s'+i,x+'<small>'+(i===here?'◆ 船在此处':!i?'最后归航':s.found.includes(i)?'已取透镜':s.visited.includes(i)?'已调查':s.beacon===i?'有透镜':'驶往这里')+'</small>',i===here?'here':'island',!my||i===here)).join('')}</div>
    <p>${N.tales[here]}</p></div><div class="noonActions">${tag('search','调查','primary',!my||!here||s.visited.includes(here))}${tag('beacon','航标指路','light',!my||!!s.beacon||s.light===3)}${tag('clear','驱雾','light',!my)}${tag('light','点亮灯塔','primary',!my||!!here||s.light<3)}</div>`
   }else{
    html+=`<div class="felt"><span>${s.base?(s.owner+1)+' 号 · '+s.base.label:'新一轮 · 自由领出'}</span><div class="cards">${s.pile.map(c=>card(c,false,true)).join('')}</div><small>${s.last||'打 2　·　红桃 2 为配牌'}</small></div>
    <div class="cards hand">${s.hand.map(c=>card(c,selected.includes(c))).join('')}</div>
    <div class="noonActions">${tag('hint','提示','light',!my)}${tag('reset','重选','light',!my)}${tag('pass','不要','light',!my||!s.base)}${tag('play','出牌','primary',!my)}</div>`
   }
   html+=`<div class="turnLog">${s.log.slice(0,kind?4:2).map(x=>'<p>'+x+'</p>').join('')}</div>`
  }
  root.innerHTML=html+`<div class="noonActions">${tag('exit',session&&me===owner?'解散房间':'退出牌桌','light')}</div>`+explain()
  if(keep)root.querySelector('details').open=true
 }
 const req=async(op,a)=>{
   const r=await fetch('room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,seat,kind,code:session?.code||invitation?.[2],id:session?.id,a,step:state?.step}),keepalive:op==='leave',signal:AbortSignal.timeout(4500)})
   if(!r.ok)throw Error('未连接午休服务，请使用工作台或联机版')
   const result=await r.json()
   if(result.error)throw Error(result.error)
   return result
 }
 let warned=false
 async function net(op,a){
  if(busy)return
  busy=true
  try{
   const r=await req(op,a)
   if(disposed||!r.id)return
   session=r;me=r.me;if(r.state&&!state)api.onStart()
   if(r.state?.step!==state?.step)selected=[]
   state=r.state;warned=false;draw()
  }catch(e){
   if(!warned||op!=='poll')api.toast(e.message.includes('JSON')?'请通过午休联机服务打开':e.message)
   warned=true
   if(/房间已结束|座位已释放/.test(e.message)){session=null;state=null;entry()}
  }finally{busy=false}
 }
 function refresh(){state=N.view(local,me);selected=[];next=Date.now()+690;draw(true)}
 function pause(){paused=true;gp.textContent='继续';draw(true)}
 function resume(){if(!api.canPlay())return api.toast('请先继续午休计时');paused=false;gp.textContent='暂停';draw(true)}
 root.onclick=async e=>{
  const op=e.target.closest('[data-op]')?.dataset.op
  if(!op)return
  if(op==='exit'){
    if(session&&me===session.owner&&!confirm('解散后同事也会离开本局，确认解散？'))return
    if(session)req('leave').catch(()=>{})
    local=session=state=null;paused=false;last='';gp.textContent='暂停';entry();return
  }
  if(op==='copy'){
    const x=root.querySelector('#invite');x.select()
    try{await navigator.clipboard.writeText(x.value);api.toast('已复制公网邀请链接，可发给同事直接加入')}catch{api.toast('已选中，请手动复制')}
    return
  }
  if(!api.canPlay())return api.toast('请先继续午休计时')
  if(op==='resume')return resume()
  if(paused||busy)return
  if(/^r\d$/.test(op)){seat=+op[1];entry();return}
  if(op==='solo'||op==='again'&&!session){api.onStart();me=seat;local=N.deal(kind,me);refresh();return}
  if(['create','start','join','again'].includes(op))return net(op==='again'?'start':op)
  if(!state||state.done||state.turn!==me)return
  if(/^c\d+$/.test(op)){const c=+op.slice(1);selected=selected.includes(c)?selected.filter(v=>v!==c):[...selected,c];draw(true);return}
  if(op==='hint'||op==='reset'){
    selected=op==='hint'?N.suggest(state.hand,state.base):[]
    if(op==='hint'&&!selected.length)api.toast('没有常规组合可压，试试配牌或过牌')
    draw(true);return
  }
  if(op==='play'&&!selected.length)return api.toast('请先点选手牌')
  const a=kind?(/^s\d$/.test(op)?+op[1]:op):op==='pass'?[]:selected
  if(session)return net('move',a)
  try{N.play(local,me,a);refresh()}catch(e){api.toast(e.message)}
 }
 const interval=setInterval(()=>{
  if(session)net('poll')
  else if(local&&!paused&&api.canPlay()&&!local.done&&local.turn!==me&&Date.now()>next){N.play(local,local.turn,N.bot(local));refresh()}
 },470)
 entry()
 return {pause,resume,isPaused:()=>paused,toggle:()=>paused?resume():pause(),destroy(){disposed=true;clearInterval(interval);if(session)req('leave').catch(()=>{});root.onclick=null}}
}
})()
