// Keep the static demo separate. Secrets and job processing stay in Supabase.
const origin='https://city-smiles-ratia-demo.vercel.app'
const base='https://zlcgdrcqcepazepeoywa.supabase.co/functions/v1/city-clinic/'
export async function proxy(req,res,route){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 if('https://'+req.headers.host!==origin)return res.status(403).json({live:false})
 if(!['GET','POST'].includes(req.method))return res.status(405).end()
 const headers={}
 const hook=route==='whatsapp'
 let body
 if(req.method==='POST'){
  if(hook){
   const parts=[];let length=0
   for await(const part of req){length+=part.length;if(length>1000000)return res.status(413).end();parts.push(Buffer.from(part))}
   body=Buffer.concat(parts)
   headers['x-hub-signature-256']=req.headers['x-hub-signature-256']||''
  }else{
   if(req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))return res.status(403).end()
   headers.origin=origin
   if(req.headers.authorization)headers.authorization=req.headers.authorization
   body=JSON.stringify(req.body)
   if(!body||body.length>12000)return res.status(413).end()
  }
  headers['content-type']='application/json'
 }
 try{
  const url=base+route+(hook?new URL(req.url,origin).search:'')
  const reply=await fetch(url,{method:req.method,headers,body,redirect:'error',signal:AbortSignal.timeout(42000)})
  const mime=reply.headers.get('content-type')||''
  res.setHeader('Content-Type',mime.startsWith('application/pdf')?'application/pdf':hook?'text/plain':'application/json')
  res.status(reply.status).end(Buffer.from(await reply.arrayBuffer()))
 }catch{res.status(503).json({error:'Service unavailable. Check the schedule before retrying.'})}
}
