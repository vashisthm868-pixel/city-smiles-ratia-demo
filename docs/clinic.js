'use strict'
const $=s=>document.querySelector(s),app=$('#app'),staff=location.pathname.endsWith('/staff.html')
const esc=x=>String(x??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
const india='Asia/Kolkata',today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:india}).format(new Date())
const dateOf=d=>new Intl.DateTimeFormat('sv-SE',{timeZone:india}).format(new Date(d))
const time=d=>new Date(new Date(d).getTime()+19800000).toISOString().slice(11,16)
const label=d=>new Date(d).toLocaleString('en-IN',{timeZone:india,dateStyle:'medium',timeStyle:'short'})
const cash=n=>'₹'+Number(n).toLocaleString('en-IN')
const button=(text,op,css='')=>'<button type="button" class="'+css+'" data-op="'+op+'">'+text+'</button>'
const select=(name,values,current)=>'<select required name="'+name+'">'+values.map(x=>'<option '+(current===x?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'
let config,token='',visits=[],day=today(),view='schedule',timeout,busy=false,seen='',idle
function notify(message){$('#message').textContent=message;clearTimeout(timeout);timeout=setTimeout(()=>$('#message').textContent='',6500)}
function lock(){token='';visits=[];$('#tools').replaceChildren();app.replaceChildren();location.reload()}
function resetTimer(){clearTimeout(idle);if(token)idle=setTimeout(lock,15*60000)}
for(const event of ['click','keydown'])document.addEventListener(event,resetTimer)
async function api(op,data={}){
 const response=await fetch('/api/clinic',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({...data,op}),cache:'no-store'})
 if(response.status===401&&token)lock()
 if(response.ok&&op==='invoice')return response.blob()
 const result=await response.json()
 if(!response.ok)throw Error(result.error||'Unable to save changes')
 return result
}
function schedule(v){
 return '<label>Dentist'+select('dentist',['Dr. Malika','Dr. Ravi Kant'],v?.dentist)+'</label><label>Date<input required name="date" type="date" min="'+today()+'" max="'+dateOf(Date.now()+179*86400000)+'" value="'+(v?dateOf(v.slot):day<today()?today():day)+'"></label><label>Available time · IST<select name="time" required><option value="">Select date</option></select></label>'
}
async function slots(form){
 const f=form.elements,d=f.date.value,dr=f.dentist.value,field=f.time
 field.innerHTML='<option value="">Checking…</option>'
 if(!d)return
 const used=await api('slots',{date:d,dentist:dr})
 if(f.date.value!==d||f.dentist.value!==dr)return
 const sun=new Date(d+'T12:00Z').getUTCDay()===0
 let html=''
 for(let m=sun?600:540;m<(sun?840:1140);m+=30){
  const t=String(Math.floor(m/60)).padStart(2,'0')+':'+(m%60?'30':'00')
  if(!used.includes(t)&&new Date(d+'T'+t+':00+05:30')>new Date())html+='<option>'+t+'</option>'
 }
 field.innerHTML='<option value="">'+(html?'Choose time':'No times available')+'</option>'+html
}
function newVisit(){
 app.innerHTML='<section class="compact"><h1>'+(staff?'New appointment':'Request an appointment')+'</h1><p>Mon–Sat 9 AM–7 PM · Sun 10 AM–2 PM</p><form class="form" id="new"><label>Name<input required name="name" maxlength="80" minlength="2" autocomplete="off"></label><label>Mobile · +91<input type="tel" name="phone" pattern="[6-9][0-9]{9}" required placeholder="10 digits"></label>'+schedule()+'<label class="wide opt"><input type="checkbox" name="consent"> '+(staff?'The patient agreed':'I agree')+' to receive appointment updates, follow-up reminders, PDF invoices and payment reminders from City Smiles on WhatsApp. Optional. Reply STOP to opt out.</label><small class="wide">City Smiles uses these details for scheduling and billing. Do not include medical information. Contact +91 99916 27080 for changes.</small>'+(staff?'':'<div id="challenge" class="wide"></div>')+'<button class="wide">'+(staff?'Save confirmed appointment':'Request appointment')+'</button></form>'+(staff?button('Back','back','light'):'<p>Wait for clinic confirmation before visiting.</p>')+'</section>'
 slots($('#new')).catch(e=>notify(e.message))
 if(!staff){
  const js=document.createElement('script');js.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  js.onload=()=>window.turnstile.render('#challenge',{sitekey:config.key,size:'flexible'})
  js.onerror=()=>notify('Verification unavailable. Call the clinic.')
  document.head.append(js)
 }
}
function followPanel(v,i){
 if(v.status!=='Completed')return ''
 return '<details '+(view==='follow'?'open':'')+'><summary>Follow-up · '+esc(v.follow_date||'Not scheduled')+'</summary>'+
 '<form class="form" id="follow'+i+'"><label>Review date<input name="follow" type="date" required min="'+new Date(Date.parse([today(),dateOf(v.slot)].sort().pop())+86400000).toISOString().slice(0,10)+'" value="'+esc(v.follow_date)+'"></label><button>Schedule follow-up</button></form>'+
 (v.follow_date?button('Close follow-up','closeFollow','light'):'')+'<small>Choose a future date within two years. One reminder at 10 AM IST if opted in and delivery is active. This does not reserve a slot.</small></details>'
}
function ledger(v){
 if(!v.payments?.length)return ''
 let last=0
 return '<details><summary>Payment history · '+v.payments.length+'</summary>'+v.payments.map(row=>{
  const amount=row.paid-last
  last=row.paid
  return '<p>'+esc(label(row.at))+'<br>Received '+cash(amount)+' · Balance '+cash(row.fee-row.paid)+'</p>'
 }).join('')+'</details>'
}
function card(v,i){
 const booked=v.status==='Confirmed',pending=v.status==='Pending',active=booked||pending
 const due=v.due||[today(),dateOf(v.slot)].sort().pop()
 return '<section data-idx="'+i+'"><span class="pill">'+esc(v.status)+' · '+esc(v.source)+'</span><h2>'+esc(v.patient)+'</h2><p>'+esc(label(v.slot))+' · '+esc(v.dentist)+'<br>+'+esc(v.phone)+'</p><small>'+(v.consent_at?'WhatsApp opted in':'WhatsApp off')+'</small><div class="actions">'+(pending?button('Confirm','confirm'):'')+(active?button('Cancel visit','cancel','light'):'')+(v.consent_at?button('Opt out','stop','light'):'')+'</div>'+
 (active?'<details><summary>Reschedule</summary><form class="form" id="move'+i+'">'+schedule(v)+'<button>Confirm new slot</button></form></details>':'')+
 (v.fee?'<p class="hint">Paid '+cash(v.paid)+' of '+cash(v.fee)+' · '+cash(v.fee-v.paid)+' due</p>'+button('Download PDF','invoice','light'):'')+
 (booked||v.status==='Completed'?'<details><summary>Invoice and payments</summary><form class="form" id="bill'+i+'"><label>Fee (₹)<input name="fee" type="number" min="1" required value="'+v.fee+'"></label><label>Total paid so far (₹)<input name="paid" type="number" min="'+v.paid+'" required value="'+v.paid+'"></label><label>Due date<input type="date" name="due" min="'+dateOf(v.slot)+'" value="'+due+'" required></label><button>Save bill</button></form><small>Saving completes this visit. Enter cumulative payments in whole rupees.</small></details>':'')+
 ledger(v)+followPanel(v,i)+'<details '+(view==='review'?'open':'')+'><summary>WhatsApp history</summary>'+v.messages.map(m=>'<p>'+esc(m.kind)+(['invoice','receipt','due','overdue'].includes(m.kind)?' · PDF':'')+' · '+esc(m.state)+'<small>'+esc(label(m.run_at))+' '+esc(m.detail)+'</small>'+(['failed','review'].includes(m.state)?'<button type="button" class="light" data-op="reviewed" data-job="'+Number(m.id)+'">Mark reviewed</button>':'')+'</p>').join('')+'</details></section>'
}
async function dashboard(){
 const rows=await api('list',{view,date:day})
 visits=rows
 app.innerHTML='<div class="bar"><h1>Clinic desk</h1>'+button('New appointment','new')+button('Refresh','back','light')+'</div><div class="actions">'+['schedule','requests','due','follow','missed','review'].map((x,i)=>button(['Schedule','Pending requests','Unpaid invoices','Follow-ups','Past unclosed visits','Delivery issues'][i],x,x===view?'':'light')).join('')+(view==='schedule'?'<input id="day" type="date" value="'+day+'">':'')+'</div><p id="pending"></p>'+(!config.whatsapp?'<p class="hint">WhatsApp delivery is paused. Check configuration before sending.</p>':'')+'<div class="grid">'+(rows.map(card).join('')||'<section>No matching visits.</section>')+'</div>'
 await checkPending()
}
async function checkPending(){
 if(!token||!$('#pending')||document.hidden)return
 const rows=await api('list',{date:day,view:'requests'})
 const now=rows.map(x=>x.id).join(',')
 if($('#pending'))$('#pending').textContent=rows.length+' pending requests · Open Pending requests to review.'
 if(now&&now!==seen&&rows.length)notify('New appointment requests are waiting.')
 seen=now
}
async function run(fn){
 if(busy)return
 busy=true;app.querySelectorAll('button').forEach(b=>b.disabled=true)
 try{await fn()}catch(e){notify(e.message);if(!staff&&window.turnstile)window.turnstile.reset()}finally{busy=false;app.querySelectorAll('button').forEach(b=>b.disabled=false)}
}
app.addEventListener('change',e=>{
 if(e.target.id==='day'&&e.target.value){day=e.target.value;run(dashboard)}
 else if(['date','dentist'].includes(e.target.name))slots(e.target.form).catch(e=>notify(e.message))
})
app.addEventListener('toggle',e=>{
 const form=e.target.querySelector('form')
 if(e.target.open&&form?.id.startsWith('move'))slots(form).catch(e=>notify(e.message))
},true)
app.addEventListener('click',e=>{
 const op=e.target.dataset.op;if(!op)return
 run(async()=>{
  if(op==='new')return newVisit()
  if(op==='back')return dashboard()
  if(['schedule','requests','due','follow','missed','review'].includes(op)){view=op;return dashboard()}
  const v=visits[e.target.closest('section').dataset.idx]
  if(op==='invoice'){
   const url=URL.createObjectURL(await api(op,{id:v.id})),link=document.createElement('a')
   link.href=url;link.download='City-Smiles-'+v.number+'.pdf';link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);return
  }
  if(op==='closeFollow'||op==='reviewed'){
   if(!confirm(op==='reviewed'?'Mark as checked without resending?':'Close this follow-up and stop its reminder?'))return
   await api(op==='reviewed'?op:'follow',{id:v.id,job:Number(e.target.dataset.job),follow:null,revision:v.revision})
   await dashboard();notify('Saved');return
  }
  if(op==='cancel'&&!confirm('Cancel this appointment?'))return
  if(op==='stop'&&!confirm('Stop WhatsApp messages for this number across all visits?'))return
  await api(op,{id:v.id,revision:v.revision,phone:v.phone})
  await dashboard();notify('Saved')
 })
})
app.addEventListener('submit',e=>{
 e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f))
 run(async()=>{
  if(f.id==='login'){
   const result=await api('login',d);token=result.token;f.reset();resetTimer()
   $('#tools').innerHTML=button('Sign out','logout','light');$('#tools').onclick=lock
   return dashboard()
  }
  if(f.id==='new'){
   await api(staff?'create':'book',{...d,consent:!!d.consent,challenge:d['cf-turnstile-response'],source:new URLSearchParams(location.search).get('source')})
   if(!staff){app.innerHTML='<section class="compact"><h1>Request received</h1><p>Your appointment is pending clinic confirmation. Call +91 99916 27080 for changes.</p></section>';return}
   day=d.date;view='schedule'
  }else{
   const v=visits[f.closest('section').dataset.idx]
   if(f.id.startsWith('follow')){
    await api('follow',{id:v.id,revision:v.revision,follow:d.follow})
    await dashboard();notify('Follow-up saved');return
   }
   const billing=f.id.startsWith('bill')
   if(billing&&!confirm('Save fee ₹'+d.fee+' and total received ₹'+d.paid+'?'))return
   await api(billing?'bill':'reschedule',{...d,id:v.id,revision:v.revision,fee:Number(d.fee),paid:Number(d.paid)})
   if(!billing){day=d.date;view='schedule'}
  }
  await dashboard();notify('Saved')
 })
})
async function start(){
 config=await (await fetch('/api/clinic',{cache:'no-store'})).json()
 if(!config.live)throw Error('Inactive')
 if(!staff)return newVisit()
 app.innerHTML='<section class="compact"><h1>Staff sign-in</h1><form id="login" class="form"><label class="wide">Email<input name="email" type="email" required autocomplete="username"></label><label class="wide">Password<input name="password" type="password" required autocomplete="current-password"></label><button>Sign in</button></form></section>'
 setInterval(()=>checkPending().catch(()=>{}),30000)
}
start().catch(()=>{app.innerHTML='<section class="compact"><span class="pill">Setup pending</span><h1>'+(staff?'Staff portal':'Online booking')+'</h1><p>This service is not accepting information yet. Please contact City Smiles Dental Clinic in Ratia.</p><a class="button" href="tel:+919991627080">Call +91 99916 27080</a></section>'})
