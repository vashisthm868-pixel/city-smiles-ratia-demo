import {Buffer} from 'node:buffer'
import {env,sender,rpc,ready,messaging,staff,dispatch,fail,pdf,equal} from './clinic.mjs'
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
  if(op==='login'){
   valid(typeof p.email==='string'&&typeof p.password==='string')
   const r=await fetch(env.SUPABASE_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:p.email,password:p.password}),signal:AbortSignal.timeout(8000)})
   if(!r.ok)fail(401,'Check your sign-in details.')
   const session=await r.json()
   await staff('Bearer '+session.access_token)
   return res.json({token:session.access_token})
  }
  if(['slots','book','create','reschedule','list'].includes(op))valid(/^\d{4}-\d\d-\d\d$/.test(p.date))
  if(['slots','book','create','reschedule'].includes(op))valid(dentists.includes(p.dentist))
  if(op==='slots')return res.json(await rpc('slots',{date:p.date,dentist:p.dentist}))
  const actor=op==='book'?'public':await staff(req.headers.authorization)
  if(op==='list')return res.json(await rpc('list',{date:p.date,view:p.view}))
  if(op==='reviewed'){
   valid(Number.isSafeInteger(p.job)&&p.job>0)
   return res.json(await rpc(op,{id:p.id,job:p.job,actor}))
  }
  if(op==='invoice'){
   const visit=await rpc('invoice',{id:p.id})
   if(!visit)fail(404,'Invoice unavailable')
   res.setHeader('Content-Type','application/pdf')
   res.setHeader('Content-Disposition','inline; filename="City-Smiles-'+visit.number+'.pdf"')
   return res.end(await pdf(visit))
  }
  valid(['book','create','confirm','cancel','reschedule','bill','follow','stop'].includes(op))
  if(op==='stop'){
   valid(/^91[6-9]\d{9}$/.test(p.phone));return res.json(await rpc('stop',{phone:p.phone}))
  }
  const data={actor,id:p.id,revision:p.revision,date:p.date,time:p.time,dentist:p.dentist}
  if(['book','create','reschedule'].includes(op))valid(/^\d\d:(00|30)$/.test(p.time))
  if(op==='follow'){
   valid(p.follow===null||/^\d{4}-\d\d-\d\d$/.test(p.follow))
   data.follow=p.follow
  }
  if(op==='bill'){
   valid(Number.isSafeInteger(p.fee)&&Number.isSafeInteger(p.paid)&&/^\d{4}-\d\d-\d\d$/.test(p.due))
   Object.assign(data,{fee:p.fee,paid:p.paid,due:p.due})
  }
  if(['book','create'].includes(op)){
   valid(typeof p.name==='string'&&p.name.trim().length>=2&&p.name.length<=80&&typeof p.phone==='string'&&/^[6-9]\d{9}$/.test(p.phone))
   if(op==='book'){
    valid(typeof p.challenge==='string'&&p.challenge.length>0)
    const verify=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:p.challenge}),signal:AbortSignal.timeout(5000)})
    const check=await verify.json()
    if(!check.success||check.hostname!==new URL(env.CLINIC_ORIGIN).hostname)fail(400,'Please retry the booking verification.')
   }
   Object.assign(data,{source:op==='create'?'staff':p.source==='google'?'google':'website',name:p.name,phone:'91'+p.phone,consent:p.consent===true,notifyStaff:/^91[6-9][0-9]{9}$/.test(env.STAFF_ALERT_PHONE)&&env.STAFF_ALERT_PHONE!==sender})
  }
  const v=await rpc(op==='book'?'create':op,data)
  // Successful writes are independent of network failures at the messaging provider.
  if(messaging())try{await dispatch(rpc,undefined,1)}catch{}
  return res.json({saved:true,status:v.status})
 }catch(e){return res.status(e.status||503).json({error:e.status?e.message:'Service unavailable. Check the schedule before retrying.'})}
}
