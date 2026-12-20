const form=document.querySelector('#access form')
const message=form.querySelector('[role=alert]')
const button=form.querySelector('button')
const request=(method,body)=>fetch('/api/demo-admin',{method,headers:{'Content-Type':'application/json','X-City-Demo':'1'},body:JSON.stringify(body),cache:'no-store'})
window.demoLogout=async()=>{
  sessionStorage.removeItem('city-admin-v1')
  document.getElementById('root').hidden=true
  try{await request('DELETE')}finally{location.replace('/admin.html?locked')}
}
async function openDemo(credentials){
  button.disabled=true
  try{
    const response=await request(credentials?'POST':'GET',credentials)
    if(response.status===410)throw Error('This demo access has expired.')
    if(response.status===401&&!credentials)return
    if(!response.ok)throw Error(response.status===401?'Check your email and access code.':'Sign in unavailable. Please retry.')
    const {expires}=await response.json()
    form.reset()
    setTimeout(window.demoLogout,Math.max(0,expires-Date.now()))
    window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
    await import('./app.js?v=5')
  }catch(err){message.textContent=err.message}
  finally{button.disabled=false}
}
form.onsubmit=e=>{e.preventDefault();openDemo(Object.fromEntries(new FormData(form)))}
if(!location.search)openDemo()
