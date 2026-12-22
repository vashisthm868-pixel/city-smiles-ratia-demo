import {rpc} from './worker-rpc.mjs'
const source=(mode,args)=>rpc('city_archive',{mode,args})
Deno.serve(async req=>{
 const auth=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('Authorization')||'')
 if(req.method!=='POST'||!auth)return new Response(null,{status:403})
 let manifest
 try{manifest=await source('start',{key:auth[1]})}catch{return new Response(null,{status:403})}
 const {id,tables,token}=manifest
 let parts=0,ok=false,stage='begin'
 async function send(op,p){
  stage=op
  const response=await fetch('https://tzietbxxrjakokjymmwj.supabase.co/functions/v1/receive-archive',{
   method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({op,p:{id,...p}}),redirect:'error',signal:AbortSignal.timeout(30000)})
  if(!response.ok||!(await response.json()).ok)throw Error('Archive transfer failed')
 }
 try{
  await send('begin',{tables})
  const pages=[]
  for(const [table,[n,limit]] of Object.entries(tables))for(let offset=0;offset<n;offset+=limit)pages.push({table,limit,offset})
  async function next(){
   while(pages.length){
    const page=pages.shift()
    const rows=await source('page',{...page,id})
    await send('put',{table:page.table,part:page.offset/page.limit,rows})
    parts++
   }
  }
  const workers=await Promise.allSettled([next(),next(),next()])
  if(workers.some(w=>w.status==='rejected'))throw Error('Transfer error')
  stage='check'
  await source('check',{id})
  await send('seal',{})
  ok=true
 }catch{}
 await source('finish',{id,ok,parts})
 return Response.json({ok,parts,stage},{status:ok?200:503})
})
