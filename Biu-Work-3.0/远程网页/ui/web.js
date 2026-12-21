;(()=>{
 const form=document.querySelector('#yf-login')
 if(form){
   const password=form.querySelector('#key'),toggle=form.querySelector('#show'),button=form.querySelector('[type=submit]')
   toggle.onclick=()=>{password.type=password.type==='password'?'text':'password';toggle.textContent=password.type==='text'?'隐藏':'显示'}
   form.onsubmit=async event=>{
     event.preventDefault()
     button.disabled=true
     const alert=form.querySelector('[role=alert]')
     alert.textContent=''
     try{
       const res=await fetch('/__yf/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:form.querySelector('#who').value.trim(),password:password.value})})
       const result=await res.json()
       if(!res.ok||!result.ok){alert.textContent=result.error||'登录失败，请重试';return}
       password.value=''
       location.replace('/')
     }catch{alert.textContent='登录服务暂不可用，请稍后重试'}
     finally{button.disabled=false}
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
 function mount(){
   const bar=document.querySelector('.yf-actions')
   if(!bar||bar.querySelector('#yf-logout'))return
   const button=document.createElement('button')
   button.type='button';button.title='退出远程登录';button.setAttribute('aria-label','退出远程登录')
   button.id='yf-logout';button.textContent='退出'
   button.onclick=()=>{if(confirm('退出Biu-Work 远程登录？'))logout()}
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
