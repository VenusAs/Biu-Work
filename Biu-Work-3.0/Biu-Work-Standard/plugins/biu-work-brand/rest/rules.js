// 午休牌桌与雾港夜航共用规则。浏览器本地对局和联机房主使用同一套判定。
;(()=>{
const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A','小王','大王'],suits=['♠','♥','♣','♦']
const rank=c=>c%54>=52?c%54-39:(c%54)%13
const suit=c=>Math.floor(c%54/13), wild=c=>c%54===13
const name=c=>rank(c)>12?ranks[rank(c)]:suits[suit(c)]+ranks[rank(c)]
const high=x=>x===0?13:x>12?x+1:x
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const labels=['单张','对子','三张','三带二','顺子','三连对','钢板','炸弹','同花顺','四王']
const seq=(n)=>Array.from({length:15-n},(_,i)=>Array.from({length:n},(_,j)=>(12+i+j)%13)).filter((_,i)=>i<=14-n)
function beats(x,b){return !b||x.b!==b.b?(!b||x.b>b.b):x.k===b.k&&x.h>b.h}
function judge(cards,base){
 if(!cards.length||cards.length>10)return null
 let found=null
 const add=(k,h,b=0)=>{const x={k,h,b,label:labels[k]};if(beats(x,base)&&(!found||beats(x,found)))found=x}
 const n=cards.length,normal=cards.filter(c=>!wild(c)),w=n-normal.length,rr=normal.map(rank)
 if(n===4&&rr.length===4&&rr.every(x=>x>12))add(9,20,30)
 if(n===1)add(0,high(rank(cards[0])))
 if(n>=2&&new Set(rr).size<=1){
  const r=rr[0]??0
  if(r<=12||!w){
   if(n<=3)add(n-1,high(r))
   else if(r<=12)add(7,high(r),n*2)
  }
 }
 if(n===5||n===6){
  const counts=Array(15).fill(0);for(const r of rr)counts[r]++
  if(n===5)for(let a=0;a<13;a++)if(counts[a]&&counts[a]<=3)for(let b=0;b<15;b++){
    if(a!==b&&counts[b]<=2&&(b<13||counts[b]===2)&&counts[a]+counts[b]===rr.length)add(3,high(a))
  }
  for(const size of n===5?[1]:[2,3]){
   for(const [v,row] of seq(n/size).entries()){
    if(rr.every(r=>row.includes(r)&&counts[r]<=size)){
     add(size+3,v)
     if(n===5&&new Set(normal.map(suit)).size===1)add(8,v,11)
    }
   }
  }
 }
 return found
}
function suggest(hand,base){
 const buckets=Array.from({length:15},()=>[]),out=[]
 for(const c of hand)buckets[rank(c)].push(c)
 function tryIt(a){const m=judge(a,base);if(m)out.push({a,m})}
 for(const g of buckets)for(let i=1;i<=g.length;i++)tryIt(g.slice(0,i))
 if(!base||base.k===3)for(const a of buckets)if(a.length>=3)for(const b of buckets)if(a!==b&&b.length>=2)tryIt(a.slice(0,3).concat(b.slice(0,2)))
 for(const [count,len] of [[1,5],[2,3],[3,2]]){
  if(base&&base.k!==count+3&&count!==1)continue
  for(const row of seq(len))if(row.every(r=>buckets[r].length>=count))tryIt(row.flatMap(r=>buckets[r].slice(0,count)))
 }
 if(buckets[13].length+buckets[14].length===4)tryIt([...buckets[13],...buckets[14]])
 return out.sort((a,b)=>(b.a.length===hand.length)-(a.a.length===hand.length)||a.m.b-b.m.b||b.a.length-a.a.length||a.m.h-b.m.h)[0]?.a||[]
}
const roles=['领航员','气象师','档案师','灯塔守望者'],skills=['启航净雾 1 点','驱雾强化至 5 点','调查时净雾 2 点','点亮航标时净雾 2 点']
const places=['灯塔','盐仓','钟楼','旧船坞','星台','图书馆']
const tales=['长明灯等待三枚透镜。','盐粒间露出了银色的反光。','停摆的钟面指向暗室。','一封浸湿的日志卡在甲板下。','星图透出一行坐标。','旧航海图背面有一处折痕。']
function deal(kind,first=0){
 const s={kind,turn:first,step:0,log:[],done:'',last:''}
 if(kind===0){
  const cards=shuffle(Array.from({length:108},(_,i)=>i))
  s.hands=Array.from({length:4},(_,i)=>cards.slice(i*27,i*27+27).sort((a,b)=>high(rank(a))-high(rank(b))||suit(a)-suit(b)))
  s.ranking=[];s.pile=[];s.base=null;s.owner=-1;s.passes=0
 }else{
  Object.assign(s,{pos:0,fog:2,visited:[],lenses:shuffle([1,2,3,4,5]).slice(0,3),weather:shuffle([1,1,2,1,2,1,1,2,1,2,1,1,2,1,1,2]),light:0})
 }
 return s
}
function play(s,i,a){
 if(s.done||s.turn!==i)throw Error('请等待你的回合')
 let msg=''
 if(s.kind===0){
  const h=s.hands[i]
  if(!Array.isArray(a)||new Set(a).size!==a.length||!a.every(c=>h.includes(c)))throw Error('请重新选牌')
  if(a.length){
   const m=judge(a,s.base)
   if(!m)throw Error(s.base?'牌型不符或没有压过桌面牌':'暂不支持这个组合，请调整选牌')
   s.base=m;s.pile=a;s.owner=i;s.passes=0
   s.hands[i]=h.filter(c=>!a.includes(c))
   msg=m.label+' '+a.map(name).join(' ')
   if(!s.hands[i].length)s.ranking.push(i)
   const first=s.ranking[0]
   if(s.ranking.length>=3||s.ranking.includes(first^2)){
     const n=s.ranking.indexOf(first^2)
     s.done=(first%2?'2、4':'1、3')+' 号队获胜 · '+(n===1?'双上，升 3 级':n===2?'升 2 级':'升 1 级')
   }
  }else{
   if(!s.base)throw Error('新一轮请先出牌')
   s.passes++;msg='过牌'
  }
  if(!s.done){
   do{s.turn=(s.turn+1)%4}while(!s.hands[s.turn].length)
   if(s.passes>=s.hands.filter(h=>h.length).length-(s.hands[s.owner].length?1:0)){
    s.turn=s.hands[s.owner].length?s.owner:s.owner^2
    s.base=null;s.passes=0;s.pile=[];msg+=' · '+(s.turn+1)+' 号领出'
   }
  }
 }else{
   const x=s.pos
   if(Number.isInteger(a)&&a>=0&&a<=5&&a!==x){
     s.pos=a;msg='驶向'+places[a]+'。'+tales[a]
     if(i===0)s.fog--
   }else if(a==='search'&&x&&!s.visited.includes(x)){
     s.visited.push(x)
     if(s.lenses.includes(x)){s.light++;msg='在'+places[x]+'找到透镜！'}
     else{msg='没有透镜，找到了驱雾灯油。';s.fog-=2}
     if(i===2)s.fog-=2
   }else if(a==='clear'){s.fog-=i===1?5:3;msg='点亮雾灯，驱散迷雾'}
   else if(a==='light'&&x===0&&s.light===3){
     msg='灯塔照亮了港湾';s.done='全员胜利 · 归航的船队看见了灯火'
   }else if(a==='beacon'&&!s.beacon){
     s.beacon=s.lenses.find(v=>!s.visited.includes(v))
     if(!s.beacon)throw Error('已集齐透镜')
     msg='航标指向'+places[s.beacon];if(i===3)s.fog-=2
   }else throw Error('此行动暂不可用')
   s.fog=Math.max(0,s.fog)+s.weather[s.step];s.turn=(i+1)%4
   if(!s.done&&(s.fog>=10||s.step>=15))s.done='大雾封港 · 下次试试早点点亮雾灯'
 }
 s.step++;s.last=(s.kind?roles[i]:i+1+' 号')+' · '+msg;s.log=[s.last,...s.log].slice(0,5)
}
function bot(s){
 const i=s.turn
 if(!s.kind){
  let move=suggest(s.hands[i],s.base)
  if(s.base&&s.owner===(i^2)&&move.length!==s.hands[i].length)return []
  return move
 }
 if(s.light===3&&s.pos===0)return 'light'
 if(s.fog+s.weather[s.step]>=10||i===1&&s.fog>=5)return 'clear'
 if(s.light===3)return 0
 if(s.pos&&!s.visited.includes(s.pos))return 'search'
 if(!s.beacon&&i===3)return 'beacon'
 if(s.beacon&&!s.visited.includes(s.beacon))return s.beacon
 return places.findIndex((_,k)=>k&&!s.visited.includes(k))
}
function view(s,me){
 const {hands,lenses,...data}=s
 if(!s.kind){data.hand=hands[me];data.counts=hands.map(h=>h.length)}
 else data.found=s.visited.filter(k=>lenses.includes(k))
 return data
}
globalThis.Noon={rank,suit,name,roles,skills,places,tales,deal,play,bot,view,suggest,judge,wild}
})()
