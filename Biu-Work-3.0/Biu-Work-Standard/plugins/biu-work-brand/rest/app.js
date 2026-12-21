'use strict';
(() => {
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s))
const main=$('#main'), dock=$('#dock'), dialog=$('#modal'), audio=$('#audio')
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const embedded=window.parent!==window && location.hash.startsWith('#work')
const scope=embedded ? 'work-'+(document.documentElement.dataset.profile||'local'):'guest'
const storageKey='yf-rest-v1-'+scope
const send=(action)=>{if(embedded)parent.postMessage({source:'biu-work-break',action},location.origin)}
document.body.classList.toggle('embedded',embedded)
let memory=false, prefs={}
try{prefs=JSON.parse(localStorage.getItem(storageKey)||'{}')||{};localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{memory=true}
let toastId
function toast(s){const el=dialog.open ? $('#warn') : $('#toast');if(!el)return;el.textContent=s;clearTimeout(toastId);toastId=setTimeout(()=>{el.textContent=''},3400)}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{memory=true;toast('本次可玩，退出后不保存')}}
const icons={
 play:'M8 5v14l11-7z', pause:'M7 5h3v14H7zM15 5h3v14h-3z',next:'M5 5v14l10-7z M19 5v14',prev:'M19 5v14L9 12z M5 5v14',
 close:'M6 6l12 12M6 18 18 6',right:'M9 6l6 6-6 6',back:'M15 6l-6 6 6 6',fold:'M4 17h16',up:'M6 14l6-6 6 6',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
 music:'M9 18a3 3 0 1 1-3-3h3V5l11-2v12a3 3 0 1 1-3-3h3M9 9l11-2',
 game:'M7 6h10c4 0 5 8 5 11s-3 3-5 1l-2-2H9l-2 2c-2 2-5 2-5-1S3 6 7 6z M6 11h4M8 9v4M15 12h.2M18 10h.2',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
 sound:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
 settings:'M12 3c-6 0-10 4-10 9s4 9 9 9c2 0 3-1 2-3-1-3 0-4 3-4h2c6 0 4-11-6-11z M7 11h.3 M10 7.5h.3 M15 7.5h.3M18 10.5h.3',
 heart:'M12 20C-5 10 6-1 12 7c6-8 17 3 0 13Z', upload:'M12 16V3M6 9l6-6 6 6M4 15v5h16v-5',
 leaf:'M4 21c0-5 3-8 10-12M6 17C0 6 16 7 20 3c0 14-7 18-14 14Z',
 wave:'M3 9v6M8 6v12M13 3v18M18 7v10M22 10v4',
 loop:'M17 2l4 4-4 4M21 6H8a5 5 0 0 0-5 5M7 22l-4-4 4-4M3 18h13a5 5 0 0 0 5-5',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2M12 21v2M1 12h2M21 12h2M5 5l1 1M18 18l1 1M5 19l1-1M18 6l1-1',
 spark:'M10 3Q10 12 2 12Q10 12 10 21Q10 12 18 12Q10 12 10 3M19 2v6m-3-3h6'
}
const ic=(key,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true" fill="${['play','pause','prev','next'].includes(key)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]||icons.play}"/></svg>`
const btn=(action,label,icon,cls='ico')=>`<button class="${cls}" title="${label}" aria-label="${label}" data-a="${action}">${ic(icon)}</button>`
const cats=['轻音乐','自然之声','钢琴','Lo-Fi','冥想','活力']
const minutes=[82,70,80,80,90,75,72,67,107,93,61,56]
let library=['风的来信','橘色晚霞','窗边小雨','潮汐微澜','午后琴房','月光落在纸上','街角咖啡','末班电车','星云漫游','山间呼吸','晴日单车','青柠汽水'].map((name,i)=>({name,i,cat:cats[Math.floor(i/2)],src:'music/'+i+'.mp3',cover:'art/m'+i+'.svg',len:minutes[i]}))
const games=[['掼蛋','四人对家 · 单局制','两副牌，四人组队。可邀请同事，也可以和电脑玩。'],['雾港夜航','角色扮演 · 合作桌游','与队友扮演四名船员，在大雾封港之前修复灯塔。']]
const themes={green:'清新自然',night:'梦幻星空',peach:'可爱治愈',simple:'极简留白'}
const modes=['听完就停','顺序播放','随机播放','单曲循环']
let page='home', filter='全部', query='', gameId=-1, game=null, mode=0, index=-1, bag=[], mini=false
let active=false, limit=15, explicit=false, until=0, rest=0, paused=false, expired=false, resumeAudio=false, one=false, fade=1, fadeHandle, ticket=0, loadedURL='', loading=false, playError=false
let vol=prefs.volume??.2, muted=!!prefs.mute, snd, context
const mm=sec=>{const s=Math.max(0,Math.ceil(sec||0));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
const left=()=>expired?0:paused?rest:Math.max(0,until-Date.now())
const timeText=()=>expired?'时间到了':until?mm(left()/1000):one?'听完即停':'未计时'
function unlock(){
 try{context ||= new (window.AudioContext||window.webkitAudioContext)();if(context.state==='suspended')context.resume().catch(()=>{})}catch{}
}
document.addEventListener('click',unlock,true)
function bell(){
 if(muted)return toast('已全部静音，请先恢复声音')
 unlock()
 if(!context)return toast('当前浏览器无法播放提醒音')
 const t=context.currentTime
 for(const [offset,f,amp] of [[0,659,.062],[.31,880,.046]]){
   for(const [factor,a] of [[1,amp],[2.004,amp*.12],[3.01,amp*.038]]){
    const o=context.createOscillator(),g=context.createGain(),at=t+offset
    o.frequency.value=f*factor;g.gain.setValueAtTime(.00001,at);g.gain.linearRampToValueAtTime(a,at+.014)
    g.gain.exponentialRampToValueAtTime(.00001,at+1.65/factor)
    o.connect(g).connect(context.destination);o.start(at);o.stop(at+1.7)
   }
 }
}
function sound(f=490){
 if(!prefs.fx||muted||paused||expired)return
 try{
  context ||= new (window.AudioContext||window.webkitAudioContext)()
  if(context.state==='suspended')context.resume()
  const osc=context.createOscillator(),gain=context.createGain(),now=context.currentTime
  osc.frequency.value=f;gain.gain.setValueAtTime(.043,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.33);osc.connect(gain).connect(context.destination);osc.start();osc.stop(now+.36)
 }catch{}
}
function volume(){
 audio.muted=muted||vol===0
 try{audio.volume=vol*fade}catch{}
 const q=$('#quiet'); q.title=muted?'恢复声音':'全部静音';q.setAttribute('aria-label',q.title);q.innerHTML=ic(muted?'mute':'sound')
 $$('.volIcon').forEach(x=>{x.innerHTML=ic(muted?'mute':'sound');x.title=q.title;x.setAttribute('aria-label',q.title)})
}
function theme(){
 const k=themes[prefs.theme]?prefs.theme:'green'
 document.documentElement.dataset.theme=k
 document.body.classList.toggle('reduced', k==='simple'||(prefs.reduced??matchMedia('(prefers-reduced-motion: reduce)').matches))
 game?.motion?.()
}
const modal=(title,inside,kind='')=>{
 dialog.innerHTML=`<div class="spread"><h2 id="dlgtitle">${title}</h2>${btn('dismiss','关闭','close')}</div>${inside}<div role="status" id="warn" class="muted"></div>`
 dialog.dataset.kind=kind
 if(!dialog.open)dialog.showModal()
}
function settings(){
 modal('主题与设置',`<p>选择你喜欢的风景</p><div class="themeGrid">${Object.entries(themes).map(([k,v],i)=>`<button style="background:${['#296858','#414371','#a24659','#414743'][i]}" class="${k===(prefs.theme||'green')?'sel':''}" data-themeid="${k}">${v}</button>`).join('')}</div>
 <label><input type="checkbox" data-pref="fx" ${prefs.fx?'checked':''}>游戏音效</label>
 <label><input type="checkbox" data-pref="chime" ${prefs.chime!==false?'checked':''}>到时轻铃</label><button data-a="tryBell" class="light">试听轻铃</button>
 <label><input type="checkbox" data-pref="reduced" ${document.body.classList.contains('reduced')?'checked':''}>减少动态效果</label>
 <p class="sub">音乐音量</p><input type="range" aria-label="音乐音量" data-vol min="0" max="100" value="${vol*100}" style="width:100%">
 <p class="sub">音量不可调时请用设备音量键。收藏与游戏进度保存在此浏览器。共用设备上可手动清除。</p>
 <button data-a="clear" class="danger">清除本机午休数据</button>`)
}
function timing(){
 modal('午休时长',`<p class="sub">${active?'本次剩余 '+timeText()+'，确认后重新计时。':'选好时长后，可直接听音乐、玩游戏或安静休息。'}</p>
 <div class="chips">${[3,5,10,15,20,30,0].map(n=>`<button data-time="${n}" class="${n===limit?'sel':''}">${n?n+' 分钟':'不计时'}</button>`).join('')}</div>
 <div class="row"><label>自定义 <input type="number" id="custom" min="1" max="60" step="1" value="${limit||5}"> 分钟</label><button class="light" data-a="custom">设定</button></div>
 <p class="sub">到时音乐会渐停，游戏暂停。锁屏或切出浏览器后，提醒可能延迟。</p>
 <div class="row">${active?`<button data-a="hold" class="primary">${expired?'再休息 3 分钟':paused?'继续午休':'暂停午休'}</button><button class="second" data-a="end">结束午休</button>`:'<button class="primary" data-a="timer">只计时</button>'}</div>`,'timer')
}
function chooseTime(n){
 if(!Number.isInteger(n)||n<0||n>60)return
 explicit=true;limit=n
 if(active){one=false;rest=limit*60000;until=limit?Date.now()+rest:0;if(expired)resume()}
 dialog.close();if(!game)render();drawDock();toast(n?'已选 '+n+' 分钟':'已关闭计时')
}
function start(single=false){
 if(active)return
 active=true;paused=expired=false;one=single;rest=(single&&!explicit?0:limit)*60000;until=rest?Date.now()+rest:0
 drawDock()
}
function stopFade(){clearInterval(fadeHandle);fade=1;volume()}
function stopPlayer(){
 ticket++;loading=false;playError=false;audio.pause();audio.removeAttribute('src');audio.load()
 if(loadedURL)URL.revokeObjectURL(loadedURL);loadedURL='';index=-1;stopFade()
}
function end(returnOffice=true){
 active=expired=paused=resumeAudio=one=false;until=rest=0;limit=15;explicit=false;mode=0;bag=[];stopPlayer()
 for(const t of library.slice(12))URL.revokeObjectURL(t.src)
 library=library.slice(0,12);filter='全部';query='';$('#files').value=''
 if(dialog.open)dialog.close()
 navigate('home');drawDock()
 if(embedded&&(returnOffice||mini))send('close')
}
let resumeGame=false
function freeze(done=false){
 if(paused||!active)return
 resumeGame=game&&!game.isPaused()
 rest=left();paused=true;expired=done;resumeAudio=!audio.paused||loading
 game?.pause()
 if(loading){ticket++;loading=false;playError=true;audio.pause()}
 if(!done||audio.paused||document.hidden)audio.pause()
 else{
   const t=Date.now();fadeHandle=setInterval(()=>{fade=Math.max(0,1-(Date.now()-t)/2800);volume()
     if(fade===0){audio.pause();stopFade();drawDock()}},80)
 }
 drawDock()
 if(done){
   if(prefs.chime!==false&&!muted)bell()
   if(!mini&&!document.hidden)finishPrompt()
 }
}
function finishPrompt(){modal('休息时间到了',`<p class="sub">伸个懒腰，喝口水。单机已暂停，联机中的同事仍可继续。</p><div class="actions"><button class="primary" data-a="end">${embedded?'结束并返回':'结束午休'}</button><button class="second" data-a="extend">再休息 3 分钟</button></div>`,'finished')}
function resume(){
 if(!paused)return
 if(dialog.open)dialog.close()
 paused=expired=false;until=rest?Date.now()+rest:0
 stopFade()
 if(resumeGame&&game&&!mini&&!document.hidden)game.resume()
 if(resumeAudio&&index>=0){if(playError)play(index);else playCurrent()}
 resumeAudio=false;drawDock()
}
function extend(){rest=180000;one=false;resume()}
function tick(){
 if(!active)return
 if(until&&!paused&&Date.now()>=until)freeze(true)
 $$('[data-count]').forEach(x=>{x.textContent=timeText()})
}
setInterval(tick,300)
document.addEventListener('visibilitychange',()=>{if(document.hidden)game?.pause();else{tick();if(expired&&!mini)finishPrompt()}})
window.addEventListener('pageshow',tick)
function fold(){
 if(!embedded)return
 if(!active){send('close');return}
 if(dialog.open)dialog.close()
 game?.pause();mini=true;document.body.classList.add('mini');drawDock();send('fold')
}
function expand(){
 mini=false;document.body.classList.remove('mini');send('expand');drawDock();if(expired)finishPrompt()
}
window.addEventListener('message',e=>{
 if(!embedded||e.source!==parent||e.origin!==location.origin)return
 if(e.data?.type==='expand')expand()
 if(e.data?.type==='fold')fold()
 if(e.data?.type==='recommend'){expand();suggest(e.data.plan)}
})
const tile=(i)=>`<button class="gameCard" data-game="${i}"><img src="art/g${i}.svg" alt=""><span class="spread"><span><strong>${games[i][0]}</strong><small>${games[i][1]}</small></span><span class="playDot">${ic('play',14)}</span></span></button>`
const album=t=>`<button class="album" data-play="${t.i}"><img src="${t.cover}" alt=""><span><strong>${esc(t.name)}</strong><small>${t.cat} · ${mm(t.len)}</small></span><span class="playDot">${ic('play',14)}</span></button>`
const clockButton=()=>`<button class="pill" data-a="timing">${ic('clock',17)}<span ${active?'data-count':''}>${active?timeText():limit?limit+' 分钟':'不计时'}</span></button>`
const section=(name,action,more)=>`<div class="section"><h2>${name}</h2><button class="more" data-a="${action}">${more}${ic('right',16)}</button></div>`
function home(){
 return `<section class="hero">
 <div class="eyebrow">${ic('leaf',18)}${active?'午休进行中':'午间休息'}</div>
 <h1>${active?'自在这一刻':limit?'给自己'+({3:'三',5:'五',10:'十',15:'十五',30:'三十'}[limit]||' '+limit+' ')+'分钟':'慢慢来，不赶时间'}</h1>
 <p class="sub">离开工作片刻，到点用一声轻铃提醒你。</p>
 <div class="timerSelect">${ic('clock',18)}${[5,10,15,30].map(n=>`<button data-time="${n}" class="${limit===n?'sel':''}">${n} 分钟</button>`).join('')}<button data-a="timing">更多</button></div>
 <div class="actions"><button class="primary" data-a="timer">${ic('clock')}${active?'查看计时':'开始午休'}</button><button class="second" data-a="single">${ic('music')}听一首</button><button class="second" data-a="games">${ic('game')}去牌桌</button></div>
 <button data-a="suggest" class="float"><img alt="" src="art/m2.svg">${ic('wave',17)} 随心搭配 ${ic('right',16)}</button>
 </section>
 ${section('午间牌桌','games','全部游戏')}<div class="gameGrid">${games.map((_,i)=>tile(i)).join('')}</div>
 ${section('今日听单','music','全部音乐')}<div class="albums">${[0,2,4,6].map(i=>album(library[i])).join('')}</div>
 <div class="foot">${ic('leaf',15)} Biu-Work 3.0　午休时光</div>`
}
function title(name,sub){return `<div class="titleLine"><div><h1>${name}</h1><p class="sub">${sub}</p></div>${clockButton()}</div>`}
function arcade(){
 return title('午间牌桌','和电脑玩一局，或邀请同事一起入座。')+`<div class="gameGrid">${games.map((_,i)=>tile(i)).join('')}</div>`
}
function music(){
 return title('音乐空间','六种心情，十二段原创声音。也可以听你自己的歌。')+`<div class="bar"><input type="search" id="query" placeholder="搜索曲名、风格或标签" aria-label="搜索音乐" value="${esc(query)}"><div class="row"><button class="light" data-a="local">${ic('upload',17)}本机选曲</button><button class="second" data-a="mode">${ic('loop',17)}${modes[mode]}</button></div></div>
 <div class="chips">${['全部',...cats,'收藏','本机'].map(c=>`<button data-filter="${c}" class="${filter===c?'sel':''}">${c}</button>`).join('')}</div><div class="trackbox" id="songs"></div><p class="foot">本机音频仅在当前页面使用，结束午休后自动移除。</p>`
}
function results(){
 const keys=['舒缓 轻柔','温暖 放松','雨声 白噪音 雨天','海浪 大海 白噪音','钢琴曲 piano','夜晚 钢琴曲','工作 低保真','城市 节拍','助眠 安静','呼吸 放松','清晨 运动','明快 夏天']
 return library.filter(t=>(filter==='全部'||t.cat===filter||filter==='收藏'&&prefs.likes?.includes(t.i))&&(t.name+' '+t.cat+' '+(keys[t.i]||'')).toLowerCase().includes(query.trim().toLowerCase()))
}
function songs(){
 if(!$('#songs'))return
 $('#songs').innerHTML=results().map(t=>`<div class="song"><button class="choose ${t.i===index?'sel':''}" data-play="${t.i}"><img alt="" src="${t.cover}"><span class="flex"><strong class="ellipsis">${esc(t.name)}</strong><small>${t.cat}　${t.i<12?'Biu-Work原创':'仅在本机'}</small></span></button><small class="length">${t.len?mm(t.len):''}</small>${t.i<12?btn('like-'+t.i,prefs.likes?.includes(t.i)?'取消收藏':'收藏','heart','ico '+(prefs.likes?.includes(t.i)?'liked':'')):btn('remove-'+t.i,'移除','close')}${btn('play-'+t.i,t.i===index&&!audio.paused?'暂停':'播放',t.i===index&&!audio.paused?'pause':'play')}</div>`).join('')||`<div class="empty"><p>${query?'没有找到这首歌，试试其他关键词。':filter==='收藏'?'点曲目右侧的爱心，即可收藏。':'还没选本机音乐。'}</p><button class="light" data-a="reset">查看全部</button></div>`
}
function render(){
 if(game)return
 $$('nav button').forEach(b=>b.classList.toggle('active',b.dataset.a===page))
 main.innerHTML=(memory?'<p class="notice">本次可玩，退出后不保存。</p>':'')+(page==='music'?music():page==='games'?arcade():home())
 songs()
}
function navigate(where){
 game?.destroy();game=null;gameId=-1;page=where;render();window.scrollTo(0,0)
}
function openGame(i){
 if(paused)return expired?finishPrompt():timing()
 if(!games[i])return
 navigate('games')
 main.innerHTML=`<div class="spread gameTitle"><button data-a="games" class="second">${ic('back',17)}午间牌桌</button><div class="row">${btn('music','选择音乐','music')}${clockButton()}</div></div><div class="playarea"><div class="spread"><h2>${games[i][0]}</h2><button id="gpause" class="light">暂停</button></div><p class="sub">${games[i][2]}</p><div id="game"></div></div>`
 try{
  game=window.makeGame(i,$('#game'),{sound,toast,stored:prefs['game'+i],store:v=>{prefs['game'+i]=v;save()},onStart:()=>start(),canPlay:()=>!paused&&!expired&&!mini})
  gameId=i;one=false;$('#gpause').onclick=()=>game.toggle();drawDock()
 }catch{navigate('games');toast('游戏暂时无法加载，请重试或换一个游戏')}
}
let queue=[],recent=-1
function find(i){return library.find(t=>t.i===i)}
async function play(i,single=false,keep=false){
 const t=find(i);if(!t)return
 if(paused)return expired?finishPrompt():timing()
 if(!keep){queue=(page==='music'?results():library).map(t=>t.i);if(!queue.includes(i))queue=[i];bag=[]}
 stopPlayer()
 const id=++ticket;index=i;recent=i;loading=true;drawDock()
 try{
   if(i<12){
    const res=await fetch(t.src,{credentials:'same-origin'})
    if(!res.ok)throw Error()
    const blob=await res.blob();if(id!==ticket)return
    loadedURL=URL.createObjectURL(blob);audio.src=loadedURL
   }else audio.src=t.src
   volume()
   await audio.play()
   if(ticket!==id)return
   loading=false;start(single);drawDock();songs()
 }catch(e){
   if(ticket!==id)return
   loading=false;playError=true;drawDock()
   toast(e.name==='NotAllowedError'?'轻点播放，开始听歌':'无法播放，请重试或换首歌')
 }
}
function playCurrent(){
 if(index<0)return
 const id=ticket
 audio.play().then(()=>{if(id===ticket){start();drawDock()}}).catch(()=>{if(id===ticket)toast('请点播放或更换曲目')})
}
function toggle(){
 if(paused)return expired?finishPrompt():timing()
 if(loading){stopPlayer();drawDock();return}
 if(playError)return play(index)
 if(index<0)return navigate('music')
 if(audio.paused)playCurrent();else audio.pause()
}
function skip(dir,auto=false){
 if(index<0||paused)return
 queue=queue.filter(i=>find(i))
 const pos=queue.indexOf(index)
 if(!queue.length)return
 if(auto&&mode===1&&pos===queue.length-1)return
 if(mode===2&&dir>0&&queue.length>1){
    if(!bag.length)bag=queue.filter(i=>i!==index)
    const next=bag.splice(Math.floor(Math.random()*bag.length),1)[0]
    return play(next,false,true)
 }
 play(queue[(pos+dir+queue.length)%queue.length],false,true)
}
audio.onended=()=>{
 if(expired||paused)return
 if(one&&mode===0){end(false);toast('这一首听完了');return}
 if(mode===3){audio.currentTime=0;playCurrent()}
 else if(mode)skip(1,true)
 else drawDock()
}
audio.onplay=audio.onpause=()=>{drawDock();songs();if(dialog.open&&dialog.dataset.kind==='player')player()}
audio.onloadedmetadata=()=>{if(find(index)&&Number.isFinite(audio.duration)){find(index).len=Math.round(audio.duration);songs()}}
function progress(){
 $$('[data-pos]').forEach(x=>x.textContent=mm(Math.floor(audio.currentTime)))
 $$('[data-seek]').forEach(x=>{if(!x.matches(':active'))x.value=audio.duration?audio.currentTime/audio.duration*1000:0})
}
audio.ontimeupdate=progress
function seek(t){return `<div class="seek"><span data-pos>${mm(audio.currentTime)}</span><input type="range" data-seek min="0" max="1000" value="0" aria-label="播放进度"><span>${mm(t.len)}</span></div>`}
function controls(){return `<div class="controls">${btn('prev','上一首','prev','ico wide')}${btn('toggle',loading?'取消加载':playError?'重试':audio.paused?'播放':'暂停',audio.paused?'play':'pause','primary')}${btn('next','下一首','next','ico wide')}</div>`}
function drawDock(){
 const t=find(index),show=!!t||active
 dock.hidden=!show;document.body.classList.toggle('docked',show)
 if(!show){dock.innerHTML='';return}
 dock.innerHTML=`<div class="wrap">
 ${mini?btn('expand','展开午休','up'):''}
 ${t?`<img class="cover" src="${t.cover}" alt=""><button class="name" data-a="player"><span class="ellipsis">${loading?'加载中…':playError?'重试播放':esc(t.name)}<small>${t.cat}</small></span></button>${controls()}${seek(t)}${btn('mode',modes[mode],'loop','ico wide')}<input class="volume" type="range" aria-label="音乐音量" data-vol min="0" max="100" value="${vol*100}">`:`<strong class="flex wide">${gameId<0?'安静午休':games[gameId][0]}</strong><button data-a="${mini?'expand':'music'}" class="wide light">${ic('music',17)}选音乐</button>`}
 ${btn('quiet',muted?'恢复声音':'全部静音',muted?'mute':'sound','ico volIcon')}
 ${active?`<button class="pill" data-a="${mini?'expand':'timing'}">${ic('clock',16)}<span data-count>${timeText()}</span></button>
 ${btn('hold',expired?'延长三分钟':paused?'继续午休':'暂停午休',paused?'play':'pause','ico wide')}`:''}
 <button data-a="end" class="end" title="结束午休">结束</button></div>`
 progress()
}
function player(){
 const t=find(index);if(!t)return
 modal('正在聆听',`<div style="text-align:center"><img class="nowcover" src="${t.cover}" alt=""><h3>${esc(t.name)}</h3><p class="sub">${t.cat}　${t.i<12?'Biu-Work原创':'本机音乐'}</p>${seek(t)}<div class="center">${btn('prev','上一首','prev')}${btn('toggle',audio.paused?'播放':'暂停',audio.paused?'play':'pause','primary')}${btn('next','下一首','next')}</div><div class="center"><button class="light" data-a="mode">${modes[mode]}</button>${clockButton()}</div><div class="center">${btn('quiet','全部静音',muted?'mute':'sound','ico volIcon')}<input type="range" aria-label="播放音量" data-vol min="0" max="100" value="${vol*100}"></div></div>`,'player');progress()
}
function chooseMode(){
 modal('播放方式',`<div class="chips">${modes.map((x,i)=>`<button data-mode="${i}" class="${mode===i?'sel':''}">${x}</button>`).join('')}</div><p class="sub">顺序和随机使用本次选曲时的列表。切换方式不会重置计时。</p>`)
}
function suggest(plan={}){
 const song=Number.isInteger(plan.track)&&plan.track>=0&&plan.track<12?plan.track:2
 const game=Number.isInteger(plan.game)&&games[plan.game]?plan.game:-1
 const m=Number.isInteger(plan.minutes)&&plan.minutes>0&&plan.minutes<=60?plan.minutes:limit||15
 modal('随心搭配',`<p class="sub">选好音乐和活动，按自己的节奏休息。</p>
 <label for="mixSong">背景音乐</label><select id="mixSong">${library.slice(0,12).map(t=>`<option value="${t.i}" ${t.i===song?'selected':''}>${t.cat}　${t.name}</option>`).join('')}<option value="-1">安静无声</option></select>
 <label for="mixGame">活动</label><select id="mixGame"><option value="-1">不玩游戏</option>${games.map(([title],i)=>`<option value="${i}" ${i===game?'selected':''}>${title}</option>`).join('')}</select>
 <label for="mixTime">时长（分钟）</label><input type="number" id="mixTime" min="1" max="60" value="${m}">
 <p class="sub">所选音乐循环播放，到时渐停。${active?'开始后会替换当前午休。':''}</p>
 <div class="row"><button data-a="mix" class="primary">开始午休</button><button data-a="change" class="light">换一个</button><button data-a="silent">只计时</button></div>`,'mix')
}
function mix(silent){
 const i=+$('#mixSong').value,g=+$('#mixGame').value,m=+$('#mixTime').value
 if(!Number.isInteger(m)||m<1||m>60)return toast('请输入 1 至 60 的整数')
 dialog.close();end(false);limit=m;explicit=true;render()
 if(!silent&&g>=0)openGame(g)
 if(!silent&&i>=0){mode=3;play(i)}else if(!active)start()
}
let localID=12
$('#files').onchange=e=>{
 for(const f of e.target.files){
  if(!f.type.startsWith('audio/')&&!/\.(mp3|wav|m4a|ogg)$/i.test(f.name)){toast('请选择音频文件');continue}
  library.push({name:f.name,i:localID++,cat:'本机',src:URL.createObjectURL(f),cover:'art/m5.svg'})
 }
 e.target.value='';filter='本机';query='';render()
}
document.addEventListener('input',e=>{
 const x=e.target
 if(x.id==='query'){query=x.value;songs()}
 if(x.hasAttribute('data-vol')){vol=+x.value/100;prefs.volume=vol;volume();save();$$('[data-vol]').forEach(b=>b.value=x.value)}
 if(x.hasAttribute('data-seek')&&Number.isFinite(audio.duration)){audio.currentTime=audio.duration*x.value/1000;progress()}
 if(x.dataset.pref){prefs[x.dataset.pref]=x.checked;save();theme();if(x.dataset.pref==='fx')sound()}
})
function run(a){
 if(a.startsWith('play-')){const i=+a.slice(5);return i===index?toggle():play(i)}
 if(a.startsWith('like-')){let i=+a.slice(5);let h=new Set(prefs.likes||[]);if(h.has(i))h.delete(i);else h.add(i);prefs.likes=[...h];save();songs();return}
 if(a.startsWith('remove-')){
   const i=+a.slice(7);if(index===i)stopPlayer()
   URL.revokeObjectURL(find(i).src);library=library.filter(t=>t.i!==i);bag=[];drawDock();songs();return
 }
 switch(a){
 case 'home':case 'music':case 'games':navigate(a);break
 case 'timing':expired?finishPrompt():timing();break
 case 'hold':expired?extend():paused?resume():(dialog.close(),freeze());break
 case 'close':case 'end':end();break
 case 'fold':fold();break
 case 'expand':expand();break
 case 'quiet':prefs.mute=muted=!muted;volume();save();break
 case 'tryBell':bell();break
 case 'settings':settings();break
 case 'dismiss':dialog.close();break
 case 'suggest':suggest({game:1});break
 case 'change':$('#mixSong').value=String((+$('#mixSong').value+1+Math.floor(Math.random()*10))%12);break
 case 'mix':case 'silent':mix(a==='silent');break
 case 'extend':extend();break
 case 'custom':{const n=+$('#custom').value;if(n>=1&&n<=60&&Number.isInteger(n))chooseTime(n);else toast('请填写 1 至 60 之间的整数');break}
 case 'timer':if(active)return timing();if(!limit)return toast('先选一个时长');dialog.close();start();render();break
 case 'toggle':toggle();break
 case 'prev':skip(-1);break
 case 'next':skip(1);break
 case 'mode':chooseMode();break
 case 'player':mini?expand():player();break
 case 'single':mode=0;play((recent+1)%12,true);break
 case 'local':$('#files').click();break
 case 'reset':query='';filter='全部';render();break
 case 'clear':modal('清除本机午休数据','<p class="sub">将结束午休并删除当前入口的收藏、偏好和游戏存档。无法恢复，不影响其他文件。</p><div class="row"><button class="danger" data-a="confirmClear">确认清除</button><button data-a="dismiss">取消</button></div>');break
 case 'confirmClear':end(false);prefs={};vol=.2;muted=false;try{localStorage.removeItem(storageKey)}catch{}theme();volume();render();toast('已清除');break
 }
}
document.addEventListener('click',e=>{
 const x=e.target.closest('button');if(!x)return
 const d=x.dataset
 if(d.a)return run(d.a)
 if(d.time!=null)return chooseTime(+d.time)
 if(d.themeid){prefs.theme=d.themeid;theme();save();settings();return}
 if(d.filter){filter=d.filter;render();return}
 if(d.play!=null){return index===+d.play?toggle():play(+d.play)}
 if(d.mode!=null){mode=+d.mode;bag=[];if(mode)one=false;dialog.close();if(!game)render();drawDock();return}
 if(d.game!=null)openGame(+d.game)
})
dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog.open&&embedded)fold()})
$('[data-a="settings"]').innerHTML=ic('settings')
$('[data-a="fold"]').innerHTML=ic('fold')
$('[data-a="close"]').innerHTML=ic('close')
theme();volume();render();send('ready')
var joined=location.hash.match(/^#join([01])-[a-f0-9]{32}$/)
if(joined)openGame(+joined[1])
})()
window.addEventListener('hashchange',()=>{if(/^#join[01]-[a-f0-9]{32}$/.test(location.hash))location.reload()})
