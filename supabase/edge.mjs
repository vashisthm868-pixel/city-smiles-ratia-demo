import {Buffer} from 'node:buffer'
import clinic from './server/desk.mjs'
import inbound from './server/webhook.mjs'
import {env,dispatch,messaging,ready,privileged} from './server/clinic.mjs'
function firstKey(k){
 const values=JSON.parse(Deno.env.get(k)||'{}')
 return values.default||Object.values(values)[0]||''
}
env.CLINIC_ORIGIN='https://city-smiles-ratia-demo.vercel.app'
env.SUPABASE_SECRET_KEY=firstKey('SUPABASE_SECRET_KEYS')||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||''
env.SUPABASE_PUBLISHABLE_KEY=firstKey('SUPABASE_PUBLISHABLE_KEYS')||Deno.env.get('SUPABASE_ANON_KEY')||''
env.CITY_EDGE='yes'
Deno.serve(async req=>{
 const path=new URL(req.url).pathname.split('/').pop()
 const headers=new Headers({'Cache-Control':'no-store','Content-Type':'application/json'})
 const respond=(code,data)=>new Response(data,{status:code,headers})
 try{
  if(path==='worker'){
   const match=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('authorization')||'')
   if(req.method!=='POST'||!match||!await privileged('city_worker_valid',{candidate:match[1]}))return respond(403,'{}')
   if(!ready()||!messaging())return respond(200,'{"paused":true}')
   return respond(200,JSON.stringify({accepted:await dispatch()}))
  }
  if(path!=='clinic'&&path!=='whatsapp')return respond(404,'{}')
  if(!['GET','POST'].includes(req.method))return respond(405,'{}')
  if(path==='clinic'&&req.method==='GET'){
   const verified=await privileged('city_staff',{uid:'00000000-0000-0000-0000-000000000000'})
   return respond(200,JSON.stringify({live:ready(),database:verified===false,whatsapp:ready()&&messaging(),key:ready()?env.TURNSTILE_SITE_KEY:null}))
  }
  if(path==='clinic'&&req.headers.get('origin')!==env.CLINIC_ORIGIN)return respond(403,'{}')
  const max=path==='whatsapp'?1000000:12000
  if(Number(req.headers.get('content-length'))>max)return respond(413,'{}')
  const bytes=Buffer.from(await req.arrayBuffer())
  if(bytes.length>max)return respond(413,'{}')
  const input={method:req.method,url:req.url,headers:{...Object.fromEntries(req.headers),host:new URL(env.CLINIC_ORIGIN).host},
    body:path==='clinic'?JSON.parse(bytes.toString()):null,async *[Symbol.asyncIterator](){yield bytes}}
  let status=200
  const output={setHeader(k,v){headers.set(k,v)},status(n){status=n;return this},json(data){return respond(status,JSON.stringify(data))},end(data){return respond(status,data)}}
  return await (path==='whatsapp'?inbound:clinic)(input,output)
 }catch{return respond(503,'{"error":"Clinic service unavailable."}')}
})
