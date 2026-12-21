export const recommendation={
 name:'yunfan_relax', host:'independent', isConcurrencySafe:()=>true,
 description:'只读午休推荐。只生成可修改的音乐和游戏建议，不自动开始，不涉及任何办公信息。track 0轻音乐 1轻快 2雨声 3海浪 4钢琴 5夜曲 6或7 Lo-Fi 8或9冥想 10或11活力。game -1不玩 0掼蛋 1雾港夜航角色扮演桌游。',
 parameters:{type:'object',additionalProperties:false,properties:{minutes:{type:'integer',minimum:1,maximum:60},track:{type:'integer',minimum:0,maximum:11},game:{type:'integer',minimum:-1,maximum:1}}},
 output:{schema:{type:'string'},render:(_,value)=>[{type:'text',text:value}]},
 async execute({minutes=5,track=0,game=-1}){
  if(![minutes,track,game].every(Number.isInteger)||minutes<1||minutes>60||track<0||track>11||game< -1||game>1)throw Error('请重新选择时长或活动')
  return JSON.stringify({minutes,track,game,曲名:['风的来信','橘色晚霞','窗边小雨','潮汐微澜','午后琴房','月光落在纸上','街角咖啡','末班电车','星云漫游','山间呼吸','晴日单车','青柠汽水'][track],活动:['只听音乐','掼蛋','雾港夜航'][game+1],状态:'等待用户预览和开始'})
 }
}
