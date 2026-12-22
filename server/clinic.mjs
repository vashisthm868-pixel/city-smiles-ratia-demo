import {PDFDocument,StandardFonts,rgb} from 'pdf-lib'
import {timingSafeEqual,createHmac} from 'node:crypto'
import process from 'node:process'
import {Buffer} from 'node:buffer'
export const env=typeof Deno==='undefined'?process.env:{...Deno.env.toObject()}
export const sender='919991627080'
export const equal=(x,y)=>!!x&&!!y&&Buffer.byteLength(x)===Buffer.byteLength(y)&&timingSafeEqual(Buffer.from(x),Buffer.from(y))
export function validSignature(bytes,signature){
 return !!env.META_APP_SECRET&&equal(signature,'sha256='+createHmac('sha256',env.META_APP_SECRET).update(bytes).digest('hex'))
}
export const ready=()=>env.CLINIC_ENABLED==='true'&&(env.CITY_EDGE==='yes'||(env.STAFF_USER_IDS&&env.CRON_SECRET?.length>=32)||false)&&['SUPABASE_URL','SUPABASE_SECRET_KEY','SUPABASE_PUBLISHABLE_KEY','TURNSTILE_SECRET','TURNSTILE_SITE_KEY','CLINIC_ORIGIN'].every(k=>!!env[k])
export const messaging=()=>env.WA_ENABLED==='true'&&['WA_PHONE_ID','WA_TOKEN','WA_VERSION','META_APP_SECRET','WA_VERIFY_TOKEN'].every(k=>!!env[k])
export function fail(status,message){throw Object.assign(new Error(message),{status})}
export const rpc=(op,p={})=>privileged('city_action',{op,p})
export async function privileged(name,body){
 const res=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:env.SUPABASE_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(7000)})
 if(!res.ok){
  const e=await res.json().catch(()=>({}))
  if(e.code==='23505')fail(409,'This slot was just booked. Choose another time.')
  if(e.message==='stale visit')fail(409,'This visit changed. Refresh and try again.')
  if(['P0001','23514','22007','22008','22P02','23502'].includes(e.code))fail(400,'Check the time, payment, due date and visit status.')
  fail(503,'Database unavailable. Check the clinic setup.')
 }
 return res.json()
}
export async function staff(token){
 if(!token||!token.startsWith('Bearer '))fail(401,'Sign in to continue.')
 const r=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:token},signal:AbortSignal.timeout(6000)})
 if(!r.ok)fail(401,'Sign in again.')
 const user=await r.json()
 if(!user.id||!user.email_confirmed_at||!(env.CITY_EDGE==='yes'?await privileged('city_staff',{uid:user.id}):env.STAFF_USER_IDS.split(',').map(s=>s.trim()).includes(user.id)))fail(403,'This account does not have clinic access.')
 return user.id
}
export const localDate=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(d))
const pretty=d=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'}).format(new Date(d))
const hour=d=>new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',hour:'numeric',minute:'2-digit'}).format(new Date(d))
const cash=n=>'INR '+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2})
const ref=v=>'CS-'+String(v.number).padStart(6,'0')
export async function pdf(v){
 const doc=await PDFDocument.create(), page=doc.addPage([595,842])
 const normal=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold)
 const ink=rgb(.09,.22,.2),green=rgb(.13,.33,.26)
 function line(value,x,y,size=12,heavy=false,right=false){
  const font=heavy?bold:normal
  page.drawText(value,{x:right?x-font.widthOfTextAtSize(value,size):x,y:842-y,size,font,color:ink})
 }
 page.drawRectangle({x:0,y:832,width:595,height:10,color:green})
 line('City Smiles Dental Clinic',40,64,21,true);line(v.fee===v.paid?'PAID RECEIPT':'INVOICE',555,64,16,true,true)
 line('Tohana Road, Ratia, Haryana 125051   |   +91 99916 27080',40,90,11)
 line(ref(v)+' / '+v.bill_rev,555,90,11,true,true)
 line('Visit date',40,158);line(pretty(v.slot),555,158,12,true,true)
 line('Patient reference',40,188);line('Mobile ending '+v.phone.slice(-4),555,188,12,true,true)
 line('Dental services',40,249,14,true);line(cash(v.fee),555,249,14,true,true)
 line('Payments received to date',40,291);line(cash(v.paid),555,291,12,true,true)
 page.drawRectangle({x:40,y:443,width:515,height:56,color:rgb(.9,.96,.93)})
 line('Balance due',52,377,16,true);line(cash(v.fee-v.paid),540,377,16,true,true)
 line(v.paid===v.fee?'Paid in full. Thank you.':'Payment due '+pretty(v.due),40,445,13,true)
 line('For billing queries, call +91 99916 27080 and quote '+ref(v)+'.',40,720,11)
 line('Payment summary. This document is not a GST tax invoice.',40,746,10)
 return Buffer.from(await doc.save())
}
export function template(job,media){
 const v=job.visit,k=job.kind
 const billing=['invoice','receipt','due','overdue'].includes(k)
 if(billing&&!media)throw Error('Invoice attachment required')
 const args=k==='followup'?[pretty(v.follow_date)]:billing?[ref(v),cash(v.fee),cash(v.paid),cash(v.fee-v.paid),pretty(v.due)]:[pretty(v.slot),hour(v.slot)+' IST']
 const components=[{type:'body',parameters:args.map(text=>({type:'text',text}))}]
 if(media)components.unshift({type:'header',parameters:[{type:'document',document:{id:media,filename:ref(v)+'-'+v.bill_rev+'.pdf'}}]})
 return {messaging_product:'whatsapp',to:k==='staff_alert'?env.STAFF_ALERT_PHONE:v.phone,type:'template',template:{name:'city_smiles_'+k,language:{code:env.WA_LANGUAGE||'en_US'},components}}
}
async function graph(path,body){
 const r=await fetch('https://graph.facebook.com/'+env.WA_VERSION+'/'+env.WA_PHONE_ID+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+env.WA_TOKEN,...(typeof body==='string'?{'Content-Type':'application/json'}:{})},body,signal:AbortSignal.timeout(7000)})
 const data=await r.json()
 if(!r.ok)throw Error('Meta error '+Number(data.error?.code||r.status))
 return data
}
export async function dispatch(db=rpc,send=graph,count=4){
 if(!messaging())return 0
 const info=await send('?fields=display_phone_number')
 if(String(info.display_phone_number).replace(/\D/g,'')!==sender)fail(503,'WhatsApp sender mismatch. Delivery paused.')
 let accepted=0
 for(let i=0;i<count;i++){
  const job=await db('claim')
  if(!job)break
  let outcome
  try{
   let media
   if(job.kind==='staff_alert'&&(!/^91[6-9][0-9]{9}$/.test(env.STAFF_ALERT_PHONE)||env.STAFF_ALERT_PHONE===sender))throw Error('Staff contact unavailable')
   if(['invoice','receipt','due','overdue'].includes(job.kind)){
    const body=new FormData()
    body.set('messaging_product','whatsapp')
    body.set('file',new Blob([await pdf(job.visit)],{type:'application/pdf'}),'invoice.pdf')
    media=(await send('/media',body)).id
    if(!media)throw Error('Missing media')
   }
   if(!await db('current',{id:job.id})) {await db('finish',{id:job.id,state:'void'});continue}
   const result=await send('/messages',JSON.stringify(template(job,media)))
   const mid=result.messages?.[0]?.id
   if(!mid)throw Error('Unknown result')
   outcome={state:'accepted',mid};accepted++
  }catch(e){outcome={state:'review',detail:/^Meta error [0-9]+$/.test(e.message)?e.message:'Check delivery before contacting the patient'}}
  await db('finish',{id:job.id,...outcome})
 }
 return accepted
}
