;(()=>{
 const form=document.querySelector('#yf-login')
 if(form){
   const password=form.querySelector('#key'),toggle=form.querySelector('#show'),button=form.querySelector('[type=submit]')
   const signup=location.pathname==='/register'
   if(signup){
     document.title='注册账号 · Biu-Work 4.0'
     document.querySelector('header p').textContent='创建账号，开启你的独立工作区'
     const user=form.querySelector('#who')
     form.querySelector('[for=who]').textContent='用户名'
     user.placeholder='2 至 32 个字符，支持中英文和数字'
     user.maxLength=32
     password.autocomplete='new-password'
     password.placeholder='至少 8 个字符'
     form.querySelector('#notice').hidden=false
     button.textContent='注册并进入工作台'
     document.querySelector('.switch span').textContent='已有账号？'
     const link=document.querySelector('.switch a')
     link.href='/'
     link.textContent='返回登录'
     document.querySelector('footer').lastChild.textContent='仅需用户名和密码，请妥善保存密码'
   }
   const label=button.textContent
   toggle.onclick=()=>{password.type=password.type==='password'?'text':'password';toggle.textContent=password.type==='text'?'隐藏':'显示'}
   form.onsubmit=async event=>{
     event.preventDefault()
     if(button.disabled)return
     button.disabled=true
     button.textContent=signup?'正在创建独立工作区…':'正在打开工作台…'
     form.setAttribute('aria-busy','true')
     const alert=form.querySelector('[role=alert]')
     alert.textContent=''
     try{
       const res=await fetch(signup?'/__yf/register':'/__yf/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:form.querySelector('#who').value.trim(),password:password.value})})
       const result=await res.json().catch(()=>({error:res.status===429?'操作较快，请稍后再试。':'服务暂不可用，请稍后再试。'}))
       if(!res.ok||!result.ok){alert.textContent=result.error||'登录失败，请重试';return}
       password.value=''
       location.replace('/')
     }catch{alert.textContent='登录服务暂不可用，请稍后重试'}
     finally{button.disabled=false;button.textContent=label;form.removeAttribute('aria-busy')}
   }
   return
 }
 async function logout(){
   try{
     const res=await fetch('/__yf/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})
     if(res.ok){location.replace('/');return}
   }catch{}
   alert('未能确认退出，请检查网络后重试。')
 }
 const confirmButton=document.querySelector('#yf-signout')
 if(confirmButton){confirmButton.onclick=logout;return}
 const member=decodeURIComponent(document.currentScript?.dataset.member||'')
 function mount(){
   if(member){
     const info=document.querySelector('.yf-connector-help')
     if(info&&!info.dataset.shared){
       info.dataset.shared='true'
       info.querySelector('summary').textContent='关于共享连接器'
       const notes=info.querySelectorAll('p')
       notes.forEach((p,i)=>{
         if(i===0)p.textContent='当前账号为 '+member+'。对话和工作区文件各自保存，OA 和知识库由后台统一接入。所有人能查看同一批单据，提交或撤回前请核对。'
         else p.remove()
       })
     }
   }
   const bar=document.querySelector('.yf-actions')
   if(!bar||bar.querySelector('#yf-logout'))return
   const button=document.createElement('button')
   button.type='button';button.title='退出远程登录';button.setAttribute('aria-label','退出远程登录')
   button.id='yf-logout';button.textContent='退出'
   button.onclick=()=>{if(confirm('退出当前浏览器的登录？其他浏览器将保持在线。'))logout()}
   if(member){
     const badge=document.createElement('span')
     badge.textContent=member
     badge.title='独立工作区 · '+member+' · OA 身份共用'
     badge.style.cssText='display:block;align-self:center;max-width:14ch;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;font-size:13px;color:var(--yf-sub,#626b7f)'
     bar.append(badge)
     button.title='退出 '+member
   }
   bar.append(button)
 }
 const observer=new MutationObserver(mount)
 observer.observe(document.body,{childList:true,subtree:true})
 mount()
 const check=async()=>{
   try{
     const res=await fetch('/__yf/session',{cache:'no-store'})
     if(res.status===401||res.status===403)location.replace('/')
   }catch{}
 }
 addEventListener('pageshow',check)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
 setInterval(check,30000)
})()
