import {setup,show,load,changeOrigin} from './account.mjs'
process.umask(0o077)
try {
  switch(process.argv[2]){
    case '初始化': await setup();break
    case '登录信息':show();break
    case '重置密码':
      if(!process.stdout.isTTY)throw Error('请在本机交互终端操作')
      await setup(true);show();break
    case '域名':
      if(process.argv[3])changeOrigin(process.argv[3])
      console.log('HTTPS 站点  '+(load().origin||'自动识别本机反向代理传入的原始 Host'))
      break
    default: console.log('用法  ./Biu-Work远程管理 登录信息 | 重置密码 | 域名 [https://work.example.com 或 自动] | 安装服务 | 取消自启 | 启动 | 状态 | 停止')
  }
}catch(e){console.error(e.code==='ENOENT'?'请先启动远程版。':e.message);process.exitCode=1}
