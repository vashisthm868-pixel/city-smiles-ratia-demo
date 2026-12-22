import {Buffer} from 'node:buffer'
import {env,sender,rpc,ready,messaging,dispatch,fail,equal} from './clinic.mjs'
const dentists=['Dr. Malika','Dr. Ravi Kant']
function valid(ok){if(!ok)fail(400,'Check all required fields.')}
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 try{
  const live=ready()&&'https://'+req.headers.host===env.CLINIC_ORIGIN
  if(req.method==='GET')return res.json({live,whatsapp:live&&messaging(),key:live?env.TURNSTILE_SITE_KEY:null})
  if(!live)fail(503,'Clinic setup pending. Online bookings are closed.')
  if(req.method!=='POST')fail(405,'Method not allowed')
  if(env.CITY_EDGE!=='yes'&&env.CRON_SECRET?.length>=32&&equal(req.headers.authorization,'Bearer '+env.CRON_SECRET))return res.json({accepted:await dispatch()})
  if(req.headers.origin!==env.CLINIC_ORIGIN||!req.headers['content-type']?.startsWith('application/json'))fail(403,'Invalid request')
  const p=req.body||{},op=p.op
  // All staff operations use city_desk with a verified second factor.
  if(!['slots','book'].includes(op))fail(403,'Use the staff desk.')
  valid(/^\d{4}-\d\d-\d\d$/.test(p.date)&&dentists.includes(p.dentist))
  if(op==='slots')return res.json(await rpc('slots',{date:p.date,dentist:p.dentist}))
  valid(/^\d\d:(00|30)$/.test(p.time))
  const data={actor:'public',date:p.date,time:p.time,dentist:p.dentist}
   valid(typeof p.name==='string'&&p.name.trim().length>=2&&p.name.length<=80&&typeof p.phone==='string'&&/^[6-9]\d{9}$/.test(p.phone))

    valid(typeof p.challenge==='string'&&p.challenge.length>0)
    const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:p.challenge}),signal:AbortSignal.timeout(5000)})
    const check=await verify.json()
    if(!check.success||check.hostname!==new URL(env.CLINIC_ORIGIN).hostname)fail(400,'Please retry the booking verification.')
   Object.assign(data,{source:p.source==='google'?'google':'website',name:p.name,phone:'91'+p.phone,consent:p.consent===true,notifyStaff:/^91[6-9][0-9]{9}$/.test(env.STAFF_ALERT_PHONE)&&env.STAFF_ALERT_PHONE!==sender})
  const v=await rpc('create',data)
  // Successful writes are independent of network failures at the messaging provider.
  if(messaging())try{await dispatch(rpc,undefined,1)}catch{}
  return res.json({saved:true,status:v.status})
 }catch(e){return res.status(e.status||503).json({error:e.status?e.message:'Service unavailable. Check the schedule before retrying.'})}
}
