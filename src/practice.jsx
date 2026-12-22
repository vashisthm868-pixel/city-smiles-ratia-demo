import {watchDesk} from './sync.js'
import {useState as state,useEffect as effect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {createClient} from '@supabase/supabase-js'
import {training} from './training.js'
import {Users,CalendarDays,Package,FlaskConical,Wallet,ShieldCheck,LogOut,ChevronRight,Plus,Printer} from 'lucide-react'
const demo=location.hash==='#training',zone='Asia/Kolkata'
const date=(d=Date.now())=>new Date(d).toLocaleDateString('sv-SE',{timeZone:zone})
const time=d=>new Date(d).toLocaleTimeString('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit'})
const stamp=d=>date(d)+' · '+time(d)
const money=n=>'₹'+Number(n).toLocaleString('en-IN')
const phone=p=>'+91 '+p.slice(2)
const dentists=['Dr. Malika','Dr. Ravi Kant'],methods=['Cash','UPI','Card','Bank']
const supa=demo?null:createClient('https://zlcgdrcqcepazepeoywa.supabase.co','sb_publishable_KKimIzNzxWZX_RimRDXJ2Q_EV_T7KON',{auth:{persistSession:false,detectSessionInUrl:false,autoRefreshToken:true}})
const call=demo?training(date()):async(op,p={})=>{
 const {data,error}=await supa.rpc('city_desk',{op,p})
 if(error){
  if(error.code==='PGRST303'||error.code==='PGRST301'||['Staff access required','Session expired','Second factor required'].includes(error.message))location.reload()
  throw Error(error.code==='P0001'?error.message:error.code==='23505'?'Duplicate payment or occupied time. Refresh before retrying.':error.code==='23514'?'Check the amounts, dates and required fields.':'Request unsuccessful. Check your session and connection before retrying.')
 }
 return data
}
function Form({save,children,title='Save',className=''}) {
 const [busy,set]=state(false),[err,error]=state(''),guard=useRef(false)
 return <form className={className} onSubmit={async e=>{
  e.preventDefault();if(guard.current)return
  guard.current=true;set(true);error('')
  try{await save(Object.fromEntries(new FormData(e.currentTarget)))}catch(x){error(x.message)}
  finally{guard.current=false;set(false)}
 }}>{children}{err&&<p className="error wide" role="alert">{err}</p>}<button disabled={busy} className="primary">{busy?'Saving…':title}</button></form>
}
function Field({label,name,value,opts,type='text',optional=false,wide=false,...rest}){
 const attr={name,required:!optional,defaultValue:value??'',...rest}
 return <label className={wide?'wide':''}>{label}{opts?<select {...attr}>{opts.map(o=><option key={o}>{o}</option>)}</select>:type==='area'?<textarea rows="3" maxLength="4000" {...attr}/>:<input type={type} {...attr}/>}</label>
}
function Login({enter}){
 const [factor,setFactor]=state(null),[qr,setQR]=state('')
 async function login(d){
  if(!factor){
   const result=await supa.auth.signInWithPassword(d)
   if(result.error)throw Error('Check your staff account and password.')
   const factors=await supa.auth.mfa.listFactors()
   if(factors.error)throw Error('Could not load your authenticator.')
   if(factors.data.totp.length){setFactor(factors.data.totp[0].id);return}
   const enroll=await supa.auth.mfa.enroll({factorType:'totp',issuer:'City Smiles Ratia',friendlyName:'Clinic '+Date.now()})
   if(enroll.error)throw Error('Authenticator setup unavailable. Contact your administrator.')
   setQR(enroll.data.totp.qr_code);setFactor(enroll.data.id);return
  }
  const result=await supa.auth.mfa.challengeAndVerify({factorId:factor,code:d.code.trim()})
  if(result.error)throw Error('Check your current authenticator code.')
  setQR('')
  try{enter(await call('me'))}catch(err){await supa.auth.signOut({scope:'local'});setFactor(null);throw err}
 }
 return <main className="login"><section><Brand/><h1>{factor?'Verify identity':'Staff sign in'}</h1>
 <p>{factor?'Use the six-digit code from your authenticator.':'For activated clinic accounts. Two-step verification is required.'}</p>
 {qr&&<><p>Scan this code with your authenticator. Keep it private.</p><img width="205" src={qr} alt="Authenticator setup"/></>}
 <Form key={factor||'login'} save={login} title={factor?'Verify':'Continue'}>{factor?<Field label="Authenticator code" name="code" pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code"/>:<><Field label="Email" name="email" type="email" autoComplete="username"/><Field label="Password" name="password" type="password" autoComplete="current-password"/></>}</Form>
 <a href="./staff.html#training" onClick={e=>{e.preventDefault();location.hash='training';location.reload()}}>Open sample workspace →</a></section></main>
}
function Brand(){return <div className="brand"><img src="./tooth.svg" alt="" width="40"/><div><b>City Smiles</b><small>Dental Clinic · Ratia</small></div></div>}
const kinds=['Overview','Dental chart','Treatment','Prescription','Documents','Lab','Visits']
const numbered=[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28,48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]
const findings=['Clear','Watch','Decay','Filling','Crown','Missing','Implant','Root canal','Bridge']
function Teeth({a,add}){
 const [teeth,set]=state(a.teeth),[n,choose]=state(11)
 return <><h2>Adult dental chart</h2><p>FDI numbering · Patient’s right on the left. Clear removes a marking.</p>
 <div className="arch">{numbered.map((i,j)=><button key={i} title={i+' · '+(teeth[i]||'Unmarked')} className={'tooth t'+findings.indexOf(teeth[i])+(n===i?' picked':'')} onClick={()=>choose(i)}><svg viewBox="0 0 30 38"><path d="M15 4 Q1 -3 3 13 L7 32 Q10 40 12 27 Q15 14 18 27 Q20 40 23 32 L27 13 Q29 -3 15 4Z"/></svg>{i}</button>)}</div>
 <h3>Tooth {n} · {teeth[n]||'Unmarked'}</h3><div className="bar">{findings.map((x,i)=><button key={x} className={'t'+i} onClick={()=>{const next={...teeth};if(i)next[n]=x;else delete next[n];set(next)}}>{x}</button>)}</div>
 <p>{Object.entries(teeth).map(([i,x])=>i+' '+x).join(' · ')}</p>
 <Form save={d=>add('exam',{teeth,...d})} title="Save chart"><Field label="Examination notes" type="area" name="notes" wide optional/></Form></>
}
function PersonForm({a,save}){return <Form title={a?'Update patient':'Register patient'} save={d=>save({...d,phone:'91'+d.phone,dob:d.dob||null})}>
 <Field label="Full name" name="name" value={a?.name} maxLength={80} minLength={2}/>
 <Field label="Mobile · +91" name="phone" type="tel" pattern="[6-9][0-9]{9}" maxLength={10} value={a?.phone.slice(2)}/>
 <Field label="Date of birth" name="dob" type="date" max={date()} value={a?.dob} optional/>
 <Field label="Address" name="address" value={a?.address} optional maxLength={400}/></Form>}
function Download({entry,pid}){return <Form title="Download file" save={async()=>{
 const f=await call('file',{id:entry.id,pid})
 const url=URL.createObjectURL(new Blob([Uint8Array.from(atob(f.data),c=>c.charCodeAt(0))],{type:f.mime}))
 const a=document.createElement('a');a.href=url;a.download='Document-'+entry.id+'.'+f.mime.split('/')[1];a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}}/>}
function Patient({a,ctx}){
 const {run,open,me,tab,setTab,print}=ctx
 const clinical=me.role!=='reception'
 const [edit,setEdit]=state('')
 const save=async(op,p)=>{await run(op,{pid:a.id,rev:a.rev,...p});setEdit('')}
 const add=(kind,body,extra)=>save('entry',{kind,body,...extra})
 const tabs=clinical?kinds:['Overview','Visits']
 const entries=a.entries.filter(e=>({exam:'Dental chart',history:'Overview',rx:'Prescription',plan:'Treatment',file:'Documents',consent:'Documents',lab:'Lab'})[e.kind]===tab)
 return <><div className="line"><div><small>CS-{a.chart_no} · {phone(a.phone)} · {a.dob||'DOB unknown'}</small><h1>{a.name}</h1></div><button onClick={()=>setTab('Visits')}>Book visit</button></div>
 {clinical&&a.allergies&&<p className="warn">Allergies · {a.allergies}</p>}
 <div className="bar tabs">{tabs.map(k=><button key={k} className={tab===k?'selected':''} onClick={()=>{setEdit('');setTab(k)}}>{k}</button>)}</div>
 <section>
 {tab==='Overview'&&<><div className="line"><h2>Patient details</h2><button onClick={()=>setEdit(edit?'':'edit')}>Edit details</button></div>
 <p>{a.address||'Address unrecorded'}</p>
 {edit&&<PersonForm a={edit==='edit'?a:null} save={d=>edit==='edit'?save('edit',d):save('register',d)}/>}
 <details><summary>Optional contact permissions</summary><p>Only select channels explicitly agreed to by this patient. These create staff tasks. No greetings or review requests are sent automatically.</p>
 <Form title="Save permissions" save={d=>save('preferences',{greeting:!!d.greeting,review:!!d.review})}>
 <label><input name="greeting" type="checkbox" defaultChecked={!!a.greeting_at}/> Birthday greetings</label>
 <label><input name="review" type="checkbox" defaultChecked={!!a.review_at}/> Request feedback</label></Form></details>
 <h3>Family members</h3><div className="bar">{a.relatives.map(x=><button key={x.id} onClick={()=>open(x.id)}>{x.name}</button>)}<button onClick={()=>setEdit('family')}><Plus/> Add relative</button></div>
 {clinical&&<><h2>Medical history</h2><Form save={d=>add('history',d)} title="Save history"><Field label="Known allergies" name="allergies" maxLength={1200} value={a.allergies} optional/><Field label="Health history and existing medicines" type="area" name="history" value={a.history} optional/></Form></>}</>}
 {tab==='Dental chart'&&<Teeth a={a} add={add}/>}
 {tab==='Treatment'&&<><h2>Treatment plan</h2><Form title="Save plan update" save={d=>add('plan',d)}>
 <Field name="title" label="Treatment / tooth"/><Field name="cost" type="number" min="0" label="Estimate (₹)"/><Field label="Planned sittings" name="sessions" type="number" value={1} min="1"/><Field label="Stage" name="stage" opts={['Proposed','Accepted','In progress','Completed','Stopped']}/><Field label="Sitting number and work done" name="notes" type="area" wide/></Form></>}
 {tab==='Prescription'&&<><h2>New prescription</h2><p>{me.name} · {me.registration||'Registration number required'}</p><Form title="Save prescription" save={d=>{if(confirm('Save a permanent prescription entry for '+a.name+'?'))return add('rx',d)}}>
 <Field name="medicines" label="Medicines, strength, dose, route, frequency and duration" type="area" wide/>
 <Field name="notes" label="Instructions and review" type="area" wide optional/>
 <label className="wide"><input type="checkbox" required/> I have checked the patient, allergies and prescription.</label></Form></>}
 {tab==='Documents'&&<><h2>X-rays and documents</h2><Form title="Save file" save={async d=>{
 const file=d.file;if(file.size>2097152||!['image/jpeg','image/png','application/pdf'].includes(file.type))throw Error('Use JPG, PNG or PDF up to 2 MB.')
 const data=await new Promise((res,rej)=>{const reader=new FileReader();reader.onload=()=>res(reader.result.split(',')[1]);reader.onerror=()=>rej(Error('Cannot read file'));reader.readAsDataURL(file)})
 await add('file',{title:d.title,mime:file.type},{data})}}>
 <Field label="Document name" name="title"/><Field label="JPG, PNG or PDF · 2 MB" type="file" name="file" accept="application/pdf,image/jpeg,image/png"/></Form>
 <h2>Consent log</h2><p>Upload the signed copy above. This log records the decision.</p>
 <Form title="Record decision" save={d=>add('consent',d)}><Field name="signer" label="Patient or guardian"/><Field name="decision" label="Decision" opts={['Agreed','Declined','Withdrawn']}/><Field type="area" label="Procedure, form version and document reference" name="text" wide/></Form></>}
 {tab==='Lab'&&<><h2>Lab order</h2><Form title="Save order update" save={d=>add('lab',d)}><Field name="order" label="Order reference"/><Field name="title" label="Laboratory and work"/><Field name="due" type="date" label="Return date"/><Field name="stage" label="Status" opts={['Sent','Received','Remake','Delivered']}/></Form></>}
 {tab==='Visits'&&<><Booking save={d=>save('create',d)}/>{a.visits.map(v=><Visit key={v.id+":"+v.revision} v={v} a={a} ctx={ctx}/>)}<h2>Payment history</h2>{a.payments.map((m,i)=><p key={i}>{stamp(m.created_at)} · {m.method} · {money(m.amount)} · {m.memo}</p>)}</>}
 </section>
 {entries.length>0&&<h2>Record history</h2>}{entries.map(e=><section key={e.id}><small>{stamp(e.created_at)} · {e.author} · {e.kind}</small>
 {Object.entries(e.body).filter(([k,v])=>v&&!['patient','chart_no','dob'].includes(k)).map(([k,v])=><p key={k}><b>{k}</b> · {typeof v==='object'?Object.entries(v).map(x=>x.join(' ')).join(', '):v}</p>)}
 {e.kind==='rx'&&<button onClick={()=>print({e,a})}><Printer/> Print for signature</button>}{e.kind==='file'&&<Download entry={e} pid={a.id}/>}</section>)}</>
}
function Booking({save,v}){
 return <><h2>{v?'Move appointment':'New appointment'}</h2><Form title={v?'Confirm new slot':'Book visit'} save={d=>{
 const at=Date.parse(d.date+'T'+d.time+':00+05:30')
 const sun=new Date(d.date+'T00:00Z').getUTCDay()===0
 if(!Number.isFinite(at)||at<=Date.now()||at>Date.now()+180*86400000||!/:00$|:30$/.test(d.time)||(sun?d.time<'10:00'||d.time>='14:00':d.time<'09:00'||d.time>='19:00'))throw Error('Choose a future half-hour slot within 180 days during clinic hours.')
 return save({...d,consent:!!d.consent})}}>
 <Field name="date" label="Date" type="date" min={date()} value={v?date(v.slot):date()}/><Field name="time" label="Time · India" type="time" step={1800} value={v?time(v.slot):'11:00'}/>
 <Field name="dentist" label="Dentist" opts={dentists} value={v?.dentist||dentists[0]}/>
 {!v&&<label><input type="checkbox" name="consent"/> Patient opted in to WhatsApp appointment, follow-up and billing messages.</label>}</Form>
 <small>Mon–Sat 9 AM to 7 PM · Sun 10 AM to 2 PM · Every 30 minutes</small></>
}
function Visit({v,ctx,a}){
 const {run,open,me,print}=ctx
 const [err,error]=state('')
 const linked=v.patient_id,active=['Confirmed','Pending'].includes(v.status)
 const last=a?.payments.find(x=>x.visit===v.id)
 const action=async(op,p={})=>run(op,{id:v.id,revision:v.revision,...p})
 const click=async(op,p)=>{if(confirm('Confirm '+op+' for '+v.patient+'?'))try{await action(op,p)}catch(e){error(e.message)}}
 return <article><small>{stamp(v.slot)} · {v.dentist} · {v.status} · {v.consent_at?'Opted in':'WhatsApp off'}</small>
 <div className="line"><h3>{v.patient} · {phone(v.phone)}</h3>{linked&&!a&&<button onClick={()=>open(linked,'Visits')}>Open patient <ChevronRight/></button>}</div>
 {err&&<p className="error">{err}</p>}
 {!linked&&<Form title="Link patient" save={async d=>{
 const found=(await call('search',{q:v.phone})).find(x=>String(x.chart_no)===d.no&&x.phone===v.phone)
 if(!found)throw Error('Register the patient with the same mobile in Patients first.')
 if(confirm('Link this booking to '+found.name+' · CS-'+found.chart_no+'?'))await action('link',{pid:found.id})}}>
 <Field label="Existing chart number · verify patient first" name="no" type="number"/></Form>}
 <div className="bar">{v.status==='Pending'&&<button onClick={()=>click('confirm')}>Confirm</button>}{active&&<button onClick={()=>click('cancel')}>Cancel visit</button>}{v.consent_at&&<button onClick={()=>click('stop',{phone:v.phone})}>Stop WhatsApp for number</button>}</div>
 {active&&<details><summary>Reschedule</summary><Booking v={v} save={d=>action('reschedule',d)}/></details>}
 {v.fee>0&&<div className="line"><p><b>{money(v.fee-v.paid)} outstanding</b> · {money(v.paid)} paid · Due {v.due}</p>{a&&<button onClick={()=>print({a,v,last})}><Printer/>Invoice / PDF</button>}</div>}
 {a&&['Confirmed','Completed'].includes(v.status)&&<details><summary>Billing and instalments</summary>
 <Form title="Save bill" save={d=>{
 const amount=Number(d.amount),net=Number(d.fee)-Number(d.discount)
 if(net<1||v.paid+amount>net)throw Error('Check fee and payments.')
 if(confirm('Complete visit with net fee '+money(net)+' and new payment '+money(amount)+'?'))return action('bill',{...d,request:crypto.randomUUID()})
 }}>
 <Field type="number" min="1" name="fee" label="Gross fee (₹)" value={v.fee+(last?.discount||0)}/><Field type="number" min="0" name="discount" label="Discount (₹)" value={last?.discount||0}/>
 <Field type="number" min="0" name="amount" label="New payment only (₹)" value={0}/><Field name="method" label="Method" opts={methods}/><Field name="due" label="Due date" type="date" min={date(v.slot)} value={v.due||[date(),date(v.slot)].sort().pop()}/><Field name="memo" label="Reference / correction reason" optional maxLength={300}/>
 </Form>
 {me.role==='owner'&&v.paid>0&&<Form title="Record refund" save={d=>{if(confirm('Record a refund and reopen the balance? This does not transfer funds.'))return action('refund',{...d,request:crypto.randomUUID()})}}>
 <Field name="amount" type="number" label="Refund (₹)" min="1" max={v.paid}/><Field name="method" label="Method" opts={methods}/><Field name="memo" label="Reason" maxLength={300}/></Form>}</details>}
 {v.status==='Completed'&&<details><summary>Follow-up · {v.follow_date||'Not scheduled'}</summary><Form title="Schedule" save={d=>action('follow',d)}><Field name="follow" type="date" label="Follow-up date" min={date(Date.now()+86400000)} value={v.follow_date}/></Form>{v.follow_date&&<button onClick={()=>click('follow',{follow:null})}>Close follow-up</button>}{!v.follow_date&&<button onClick={()=>{const d=new Date(date()+'T12:00:00Z');const day=d.getUTCDate();d.setUTCMonth(d.getUTCMonth()+7,0);d.setUTCDate(Math.min(day,d.getUTCDate()));click('follow',{follow:date(d)})}}>Review in six months</button>}</details>}
 {v.messages?.length>0&&<details><summary>Message history</summary>{v.messages.map(m=><p key={m.id}>{m.kind} · {stamp(m.run_at)} · {m.state} {m.detail} {['failed','review'].includes(m.state)&&<button onClick={()=>click('reviewed',{job:m.id})}>Mark reviewed</button>}</p>)}</details>}
 </article>
}
function Paper({doc,close}){
 const {a,v,e,last}=doc
 return <div className="paper"><section><div className="line"><Brand/><button onClick={close}>Close</button></div><p>Tohana Road, Ratia, Haryana 125051 · +91 99916 27080</p>
 {demo&&<h3>TRAINING ONLY · INVALID FOR CLINICAL OR FINANCIAL USE</h3>}
 <h1>{e?'Prescription':v.paid===v.fee?'Payment receipt':'Invoice'}</h1>
 <p>{e?stamp(e.created_at):date(v.slot)} · {e?.body.patient||a.name} · Patient CS-{a.chart_no}</p>
 {e?<><h2>Rx</h2><p>{e.body.medicines}</p><p>{e.body.notes}</p><h3>{e.author} · Registration {e.registration}</h3><p>Record {e.id}</p><h3>Doctor signature ____________________</h3><p>Valid only after clinician review and signature.</p></>:<>
 <h3>CS-{String(v.number).padStart(6,'0')} / {v.bill_rev||1}</h3>
 {[['Dental services',v.fee+(last?.discount||0)],['Discount',last?.discount||0],['Net total',v.fee],['Paid to date',v.paid],['Outstanding',v.fee-v.paid]].map(([k,n])=><div className="line amount" key={k}>{k}<b>{money(n)}</b></div>)}
 <p>{v.paid===v.fee?'Paid in full':'Payment due '+v.due}</p><small>Payment summary · Not a GST tax invoice</small></>}
 <button className="primary" onClick={()=>window.print()}><Printer/>Print / Save PDF</button></section></div>
}
function exportRows(rows){
 const keys=['created_at','number','dentist','kind','method','amount','memo']
 const cell=x=>'"'+String(x??'').replace(/^[\s]*[=+@-]/,m=>typeof x==='number'?m:"'"+m).replaceAll('"','""')+'"'
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+[keys,...rows.map(x=>keys.map(k=>x[k]))].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv'}))
 a.download='City-Smiles-'+date()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function Reports({rows,ctx,set,params}){
 const sum=arr=>arr.reduce((n,x)=>n+x.amount,0)
 const income=rows.filter(r=>r.number),expenses=rows.filter(r=>!r.number)
 return <><section><Form save={set} title="Show report"><Field label="From" name="start" type="date" value={params.start}/><Field label="To" name="end" type="date" value={params.end}/></Form>
 <div className="stats">{[['Net collections',sum(income)],['Expenses',-sum(expenses)],['Net cash flow',sum(rows)]].map(([k,n])=><div key={k}><small>{k}</small><h2>{money(n)}</h2></div>)}</div>
 {dentists.map(d=><p key={d}>{d} · {money(sum(income.filter(m=>m.dentist===d)))}</p>)}
 <button onClick={()=>exportRows(rows)}>Export CSV for Excel</button></section>
 <section><details><summary>Record expense or staff payment</summary><Form title="Record" save={d=>ctx.run('expense',{...d,request:crypto.randomUUID()})}>
 <Field name="kind" label="Category" opts={['expense','salary','commission']}/><Field name="method" label="Method" opts={methods}/><Field label="Amount (₹)" name="amount" type="number" min="1"/><Field name="memo" label="Description" maxLength={300}/></Form></details>
 {rows.map((x,i)=><article key={i}><small>{stamp(x.created_at)} · {x.kind} · {x.method}</small><b>{money(x.amount)}</b> {x.memo}</article>)}</section></>
}

const menus=[['search','Patients',Users],['list','Appointments',CalendarDays],['tasks','Follow-ups',CalendarDays],['labs','Lab orders',FlaskConical],['stock','Inventory',Package],['report','Accounts',Wallet],['team','Team',Users],['audit','Activity',ShieldCheck]]
function TeamForm({x,run}){
 return <Form title={x?'Save access':'Prepare staff access'} save={d=>{
  if(confirm('Update access for '+d.email+'? No email will be sent.'))return run('roster',{...d,enabled:d.enabled==='Enabled'})
 }}>
 <Field name="name" label="Staff name" value={x?.name}/><Field name="email" type="email" label="Clinic-approved email" value={x?.email} readOnly={!!x}/>
 <Field name="role" opts={['reception','dentist']} label="Role" value={x?.role||'reception'}/>
 <Field name="registration" label="Dentist registration" value={x?.registration} optional/>
 <Field name="enabled" label="Access" opts={['Enabled','Disabled']} value={x&&!x.enabled?'Disabled':'Enabled'}/></Form>
}
function Tasks({rows,ctx}){
 const [hi,language]=state(false)
 const drafts={
  'Birthday':['Happy birthday from City Smiles Dental Clinic, Ratia!','सिटी स्माइल्स डेंटल क्लिनिक, रतिया की ओर से आपको जन्मदिन की शुभकामनाएँ।'],
  'Review request':['Thank you for visiting City Smiles, Ratia. We welcome your honest feedback about your visit.','सिटी स्माइल्स, रतिया आने के लिए धन्यवाद। कृपया अपने अनुभव के बारे में अपनी राय साझा करें।'],
  'Six-month recall':['Your six-month check-up is due. Call City Smiles, Ratia on 9991627080 to arrange a visit.','आपकी छह महीने की जाँच का समय आ गया है। समय लेने के लिए सिटी स्माइल्स, रतिया को 9991627080 पर कॉल करें।'],
  'Follow-up due':['Your follow-up is due. Call City Smiles, Ratia on 9991627080 to arrange a visit.','आपके फ़ॉलो-अप का समय आ गया है। अपॉइंटमेंट के लिए सिटी स्माइल्स, रतिया को 9991627080 पर कॉल करें।']
 }
 return <section><div className="line"><b>Staff review · No automatic sending</b><button onClick={()=>language(!hi)}>{hi?'English':'हिन्दी'}</button></div>
 <p>Check consent and message history before contact. Marking handled closes the task only.</p>
 {rows.map(x=><article key={x.id+x.task}><small>{x.due} · {x.reason}</small><h3>{x.name} · {phone(x.phone)}</h3>
 <p>{drafts[x.reason][+hi]}</p><button onClick={()=>ctx.open(x.id,'Visits')}>Check visits</button>
 <Form title="Mark handled" save={()=>ctx.run('close_task',{pid:x.id,task:x.task})}/></article>)}</section>
}
function Desk({me}){
 const [page,go]=state('search'),[params,set]=state({}),[rows,load]=state(null),[tab,setTab]=state('Overview')
 const [err,error]=state(''),[notice,tell]=state(''),[doc,print]=state(null),[tick,refresh]=state(0),[pulse,bump]=state(0)
 const seq=useRef(0)
 const dirty=useRef(false),writing=useRef(false),deferred=useRef(false),onSignal=useRef(null)
 const [sync,status]=state('Connecting…'),[stale,flag]=state(false),[backup,health]=state(null)
 const clear=()=>{dirty.current=false;deferred.current=false;flag(false)}
 const mark=()=>{dirty.current=true}
 const safeMove=()=>!dirty.current||confirm('Discard unsaved changes and reload?')
 onSignal.current=()=>{
  if(writing.current){deferred.current=true;return}
  if(dirty.current||doc){flag(true);return}
  if(page==='register')return
  bump(n=>n+1)
 }
 effect(()=>{
  if(demo)return
  return watchDesk(supa,{changed:()=>onSignal.current(),status,lock:()=>location.reload()})
 },[])
 effect(()=>{
  if(demo||me.role!=='owner')return
  let live=true
  async function check(){
   const r=await supa.rpc('city_health')
   if(live)health(r.data||{status:'unavailable'})
  }
  check();const h=setInterval(check,600000)
  return ()=>{live=false;clearInterval(h)}
 },[])
 const owner=me.role==='owner',clinical=me.role!=='reception'
 const options=menus.filter(([id])=>!(['report','team','audit'].includes(id)&&!owner)&&!(id==='labs'&&!clinical))
 const move=(op,p={})=>{if(!safeMove())return;clear();seq.current++;load(null);error('');tell('');go(op);set({...p})}
 const open=(id,t='Overview')=>{if(!safeMove())return;clear();setTab(t);move('patient',{pid:id})}
 const start=op=>move(op,op==='list'?{date:date(),view:'schedule'}:op==='report'?{start:date().slice(0,7)+'-01',end:date()}: {})
 const run=async(op,p)=>{
  const here=seq.current
  if(writing.current)throw Error('A save is already in progress.')
  if(!demo&&!navigator.onLine)throw Error('Offline. Keep this form open until reconnected.')
  writing.current=true
  let r
  try{r=await call(op,p)}finally{writing.current=false;if(deferred.current)flag(true)}
  if(here!==seq.current)return
  clear()
  if(op==='register')open(r.id)
  else{load(null);refresh(n=>n+1)}
  tell('Saved successfully')
 }
 const ctx={me,open,run,tab,setTab:t=>{if(safeMove()){clear();setTab(t);refresh(n=>n+1)}},print}
 effect(()=>{
  let active=true
  seq.current++
  if(page==='register'){load([]);return}
  call(page,params).then(r=>{if(active){
   if(dirty.current){flag(true);return}
   error('');load(r)
  }}).catch(e=>{if(active){if(dirty.current)flag(true);else error(e.message)}})
  return ()=>{active=false}
 },[page,params,tick,pulse])
 effect(()=>{
  if(demo)return
  let timer
  const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>{document.querySelector('#root').hidden=true;supa.auth.signOut({scope:'local'}).finally(()=>location.reload())},900000)}
  reset();window.addEventListener('pointerdown',reset);window.addEventListener('keydown',reset)
  const back=e=>{if(e.persisted)location.reload()}
  window.addEventListener('pageshow',back)
  return ()=>{clearTimeout(timer);window.removeEventListener('pointerdown',reset);window.removeEventListener('keydown',reset);window.removeEventListener('pageshow',back)}
 },[])
 effect(()=>{if(notice){const t=setTimeout(()=>tell(''),3500);return ()=>clearTimeout(t)}},[notice])
 const [pending,ping]=state(null)
 const lastIds=useRef(null)
 effect(()=>{
  if(demo)return
  let alive=true
  const poll=()=>{call('list',{view:'requests',date:date()}).then(x=>{if(alive){
  if(lastIds.current&&x.some(v=>!lastIds.current.has(v.id))&&window.Notification?.permission==='granted'){
   try{navigator.serviceWorker?.ready.then(r=>r.showNotification('City Smiles',{body:'New appointment request. Open the staff desk.',tag:'clinic-request'})).catch(()=>{})}catch{}
  }
  lastIds.current=new Set(x.map(v=>v.id));ping(x.length)
 }}).catch(()=>{})}
  poll();const timer=setInterval(poll,60000);return ()=>{alive=false;clearInterval(timer)}
 },[])
 return <><header><Brand/><div className="line"><span>{me.name} · {me.role}</span><button onClick={async()=>{try{await supa?.auth.signOut({scope:'local'})}finally{location.replace('./staff.html')}}}><LogOut/>{demo?'Exit training':'Sign out'}</button></div></header>
 <div className="layout"><aside>{options.map(([id,name,Icon])=><button key={id} className={(page==='patient'||page==='register'?'search':page)===id?'selected':''} onClick={()=>start(id)}><Icon/>{name}</button>)}</aside>
 <main onInput={e=>{if(e.target.closest('form')&&!(page==='search'||page==='audit'||e.target.name==='start'||e.target.name==='end'))mark()}} onClickCapture={e=>{if(e.target.closest('.arch + h3 + .bar button'))mark()}}>
 {!demo&&<div className="line"><b role="status">{sync}</b>
 {backup&&<small className={!backup.last||Date.now()-Date.parse(backup.last)>108000000||backup.status==='failed'?'warn':''}>Backup · {backup.last?stamp(backup.last)+' IST':'Not verified'} · {backup.status}</small>}</div>}
 {stale&&<p className="warn" role="status">New data available. Your draft is preserved. Check changes before saving. <button onClick={()=>move(page,params)}>Reload latest</button></p>}
 <div className="line"><small>{demo?'TRAINING · Sample data only · Resets on reload':'City Smiles · India time'} · WhatsApp paused</small>
 {page!=='register'&&<button onClick={()=>move(page,params)}>Refresh</button>}</div>
 {!demo&&window.Notification&&<button onClick={async()=>{try{if(await Notification.requestPermission()==='granted'){await navigator.serviceWorker.register('./sw.js');tell('Alerts active while this staff page is open.')}else tell('Notifications are disabled.')}catch{tell('Notifications unavailable on this browser.')}}}>Enable booking alerts</button>}
 {pending>0&&<button onClick={()=>move('list',{view:'requests',date:date()})}>{pending} appointment requests</button>}
 {notice&&<p className="success" role="status">{notice}</p>}
 {err?<p className="error">{err}</p>:rows===null?<p>Opening…</p>:<div key={tick}>
 {page!=='patient'&&<h1>{page==='register'?'New patient':menus.find(x=>x[0]===page)[1]}</h1>}
 {page==='register'&&<section><PersonForm save={d=>run('register',d)}/></section>}
 {page==='search'&&<section><div className="line"><Form title="Search" save={set}><Field label="Name, phone or chart number" name="q" value={params.q} optional/></Form><button onClick={()=>start('register')}><Plus/>New patient</button></div>
 <small>Showing up to 60 matches</small>{rows.map(a=><button className="person" key={a.id} onClick={()=>open(a.id)}><span className="avatar">{a.name[0]}</span><span>{a.name}<small>CS-{a.chart_no} · {a.dob||'DOB unknown'}</small></span><span>{phone(a.phone)}</span><ChevronRight/></button>)}</section>}
 {page==='patient'&&<Patient key={rows.id+":"+rows.rev} a={rows} ctx={ctx}/>}
 {page==='list'&&<><div className="bar tabs">{Object.entries({schedule:'Schedule',requests:'Requests',due:'Unpaid',follow:'Follow-ups',missed:'Past open visits',review:'Delivery issues'}).map(([k,t])=><button className={params.view===k?'selected':''} key={k} onClick={()=>move('list',{...params,view:k})}>{t}</button>)}</div><section>
 {params.view==='schedule'&&<input aria-label="Schedule date" type="date" value={params.date} onChange={e=>{if(e.target.value)move('list',{...params,date:e.target.value})}}/>}
 <p>Book a new visit from a patient’s record.</p>{rows.map(v=><Visit key={v.id+":"+v.revision} v={v} ctx={ctx}/>)}{rows.length===250&&<p>First 250 matches shown.</p>}</section></>}
 {page==='tasks'&&<Tasks rows={rows} ctx={ctx}/>}{page==='report'&&<Reports rows={rows} ctx={ctx} params={params} set={set}/>}
 {page==='stock'&&<section><Form title="Add item" save={d=>run('adjust',{...d,qty:+d.qty,minimum:+d.minimum})}><Field label="Supply" name="item"/><Field label="Quantity" type="number" name="qty" min="0"/><Field label="Low stock threshold" type="number" name="minimum" min="0"/></Form>
 {rows.map(x=><article key={x.id}><div className="line"><h3>{x.item} · {x.qty}</h3>{x.qty<=x.minimum&&<b className="warn">Low stock</b>}</div>
 <Form title="Adjust stock" save={d=>run('adjust',{id:x.id,rev:x.rev,qty:+d.qty})}><Field label="Change (+ received / − used)" type="number" name="qty" min={-x.qty}/></Form></article>)}</section>}
 {page==='labs'&&rows.map((e,i)=><section key={i}><b>{e.name} · {e.body.order}</b><p>{e.body.title} · {e.body.due} · {e.body.stage}</p><button onClick={()=>open(e.patient_id,'Lab')}>Open order</button></section>)}
 {page==='team'&&<section><p>Assign access only after verifying staff identity. Save again after account activation to link a verified email. This screen sends no invitations.</p><TeamForm run={run}/></section>}
 {page==='team'&&rows.map((x,i)=><section key={i}>{x.name||x.email||'Pending'} · {x.role} · {!x.enabled?'Disabled':x.linked?'Linked':'Awaiting activation'}{x.role!=='owner'&&<details><summary>Edit staff access</summary><TeamForm x={x} run={run}/></details>}</section>)}
 {page==='audit'&&<section><small>Last 200 actions</small>{rows.map((x,i)=><article key={i}>{stamp(x.at)} · {x.display_name} · {x.action}<small>{x.ref}</small></article>)}</section>}
 {Array.isArray(rows)&&rows.length===0&&page!=='register'&&<p>No matching records.</p>}</div>}</main></div>{doc&&<Paper doc={doc} close={()=>print(null)}/>}</>
}
function App(){const [me,enter]=state(null);effect(()=>{if(demo)call('me').then(enter)},[]);return me?<Desk me={me}/>:demo?<p>Loading…</p>:<Login enter={enter}/>}
createRoot(document.querySelector('#root')).render(<App/>)

