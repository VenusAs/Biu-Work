import {createHmac} from 'node:crypto'
import {readFileSync,readdirSync,statSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join,extname} from 'node:path'
const root=fileURLToPath(new URL('rest/',import.meta.url))
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.mp3':'audio/mpeg'}
export function files(){
 return ['index.html','style.css','app.js','games.js','rules.js',...['music','art'].flatMap(d=>readdirSync(join(root,d)).filter(n=>/^[a-z0-9]+\.(svg|mp3)$/.test(n)).map(f=>d+'/'+f))]
}
export function assets(){
 let paths;try{paths=files()}catch{return []}
 return paths.map(name=>({methods:['GET'],path:'/api/yunfan/rest/'+name,requestBody:'buffered',fetch:async()=>{
   const headers={'Content-Type':mime[extname(name)],'Cache-Control':'private, no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
   try{
     let data=readFileSync(join(root,name))
     if(name==='index.html'){
       const local=createHmac('sha256',process.env.YUNFAN_OA_KEY||'local').update('yunfan/rest/profile/v1').digest('hex').slice(0,24)
       headers['Cache-Control']='no-store'
       data=data.toString().replace('<html lang="zh-CN">','<html lang="zh-CN" data-profile="'+local+'">')
     }
     return new Response(data,{headers})
   }catch{return new Response('Unavailable',{status:404})}
 }}))
}
