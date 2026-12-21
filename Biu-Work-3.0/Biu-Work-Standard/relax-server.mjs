import {createServer} from 'node:http'
import {handle} from './plugins/biu-work-brand/rooms.js'
const port=Number(process.env.REST_PORT||3093)
createServer((req,res)=>handle(req,res,true)).listen(port,'127.0.0.1',()=>console.log('午休时光  http://127.0.0.1:'+port+'/'))
