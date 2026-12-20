import {createHash,timingSafeEqual} from 'node:crypto'
const verifier=Buffer.from('79e0547e20987b104b1c23f0978cea776e4ad7aa71e4f0e33fba1d2202a1be58','hex')
const digest=s=>createHash('sha256').update(s).digest('hex')
const end=Date.parse('2026-12-27T00:00:00+05:30')
const cookie='__Host-smilesDemo'
export default function handler(req,res){
  res.setHeader('Cache-Control','private, no-store')
  const finish=(status,body)=>res.status(status).json(body)
  const set=(val,seconds)=>res.setHeader('Set-Cookie',cookie+'='+val+'; HttpOnly; Secure; Path=/; SameSite=Strict; Max-Age='+seconds)
  if(!['POST','GET','DELETE'].includes(req.method))return finish(405,{})
  if(req.headers['x-city-demo']!=='1'||(req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return finish(403,{})
  if(req.method==='DELETE'){set('',0);return finish(200,{})}
  const now=Date.now()
  if(now>=end)return finish(410,{})
  const login=req.method==='POST'
  const {email,code}=login?req.body||{}:{}
  if(login&&(typeof email!=='string'||typeof code!=='string'||!/^[-_A-Za-z0-9]{24}$/.test(code)))return finish(401,{})
  const [saved,deadline]=(req.headers.cookie||'').split(/; */).find(v=>v.startsWith(cookie+'='))?.split('=')[1]?.split('.')||[]
  const token=login?digest(email.trim().toLowerCase()+'\n'+code):saved
  const expires=login?Math.min(now+7200000,end):Number(deadline)
  if(!token||!timingSafeEqual(Buffer.from(digest(token),'hex'),verifier)||!Number.isFinite(expires)||expires<=now||expires>end)return finish(401,{})
  if(login)set(token+'.'+expires,Math.floor((expires-now)/1000))
  return finish(200,{expires,role:'Demo admin'})
}
