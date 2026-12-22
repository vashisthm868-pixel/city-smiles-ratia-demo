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
    await import('./app.js?v=10')
  }catch(err){message.textContent=err.message}
  finally{button.disabled=false}
}
const emailField=form.elements.email
const codeField=form.elements.code
function readAccess(text){
  const email=text.match(/^\s*Email[ \t]+([^\s@]+@[^\s@]+)\s*$/mi)?.[1]
  const code=text.match(/^\s*Access code[ \t]+([\w-]{24})\s*$/mi)?.[1]
  return email&&code?{email,code}:null
}
function fill(data){
  emailField.value=data.email
  codeField.value=data.code
  message.textContent=''
  button.focus()
}
form.querySelector('#file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
    const data=file.size<=4096&&readAccess(await file.text())
    if(!data)throw Error()
    fill(data)
  }catch{message.textContent='Choose the original City-Smiles-Demo-Access.txt file.'}
  finally{e.target.value=''}
}
for(const field of [emailField,codeField]){
  field.onpaste=e=>{
    const text=e.clipboardData.getData('text')
    const data=readAccess(text)
    if(data){e.preventDefault();fill(data);return}
    const clean=text.trim().replace(field===emailField?/^email\s+/i:/^access code\s+/i,'').trim()
    if(clean!==text){e.preventDefault();field.value=clean}
  }
}
form.onsubmit=e=>{
  e.preventDefault()
  const code=codeField.value.replace(/[\s\u200b\ufeff]/g,'')
  if(!/^[\w-]{24}$/.test(code)){
    message.textContent='The code needs 24 characters. Choose your access file to fill both fields.'
    return
  }
  message.textContent=''
  openDemo({email:emailField.value.trim(),code})
}
if(!location.search)openDemo()
