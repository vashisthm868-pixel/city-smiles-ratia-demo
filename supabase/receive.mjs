import {rpc} from './worker-rpc.mjs'
import {createHash,timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'
const verifier=Buffer.from('1300ca79f8aa8f535037ae66dd95579c8002a15b58c1fbe7819358b6e36d6f76','hex')
Deno.serve(async req=>{
 const auth=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('Authorization')||'')
 if(req.method!=='POST'||!auth||!timingSafeEqual(createHash('sha256').update(auth[1]).digest(),verifier))return new Response(null,{status:403})
 try{
  const {op,p}=await req.json()
  await rpc('store_snapshot',{op,p})
  return Response.json({ok:true})
 }catch{return new Response(null,{status:503})}
})
