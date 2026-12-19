import {ready,messaging,equal,validSignature,rpc} from '../server/clinic.mjs'
export const config={api:{bodyParser:false}}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 if(!ready()||'https://'+req.headers.host!==process.env.CLINIC_ORIGIN||!process.env.WA_VERIFY_TOKEN)return res.status(503).end()
 if(req.method==='GET'){
  const u=new URL(req.url,process.env.CLINIC_ORIGIN).searchParams
  if(u.get('hub.mode')==='subscribe'&&equal(u.get('hub.verify_token'),process.env.WA_VERIFY_TOKEN))return res.end(u.get('hub.challenge'))
  return res.status(403).end()
 }
 if(req.method!=='POST'||!messaging())return res.status(403).end()
 const parts=[];let size=0
 for await(const chunk of req){size+=chunk.length;if(size>1000000)return res.status(413).end();parts.push(Buffer.from(chunk))}
 const raw=Buffer.concat(parts)
 if(!validSignature(raw,req.headers['x-hub-signature-256']))return res.status(401).end()
 for(const entry of JSON.parse(raw).entry||[])for(const change of entry.changes||[]){
  const x=change.value
  if(x?.metadata?.phone_number_id!==process.env.WA_PHONE_ID)continue
  for(const m of x.messages||[])if(/^(stop|unsubscribe|बंद)$/i.test(m.text?.body?.trim()))await rpc('stop',{phone:m.from})
  for(const s of x.statuses||[])if(['sent','delivered','read','failed'].includes(s.status))await rpc('status',{mid:s.id,state:s.status})
 }
 res.status(200).end()
}
