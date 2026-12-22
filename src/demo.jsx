'use client'
import {invoiceFile,invoiceCanvas,invoiceId,balance,dueDate,needsReminder,billingText,clinicPhone} from './invoice.mjs'
import {useEffect,useState} from 'react'
import {LayoutDashboard,CalendarDays,Users,Wallet,ChartNoAxesCombined,Boxes,FlaskConical,Settings2,Bell,Search,Plus,ChevronLeft,ChevronRight,Clock3,CheckCheck,IndianRupee,Ellipsis,Link2,Menu,X,CalendarCheck,ClipboardList,UserRound,AlarmClock,Smartphone,MapPin,Stethoscope,FileText,ContactRound} from 'lucide-react'
const nav=['Overview','Appointments','Patients','Billing','Reports','Follow-ups','Inventory','Lab orders','Team','Booking page','Settings']
const ico=[LayoutDashboard,CalendarDays,Users,Wallet,ChartNoAxesCombined,AlarmClock,Boxes,FlaskConical,ContactRound,Link2,Settings2]
const services=['Consultation','Root canal','Teeth cleaning','Dental filling','Braces review','Crown fitting','Extraction','Implant review','General dentistry','Teeth whitening','Braces / Orthodontics','Dental implants','Kids dentistry','Cosmetic dentistry']
const statuses=['Confirmed','Waiting','In treatment','Completed','Pending','Cancelled','No show']
const times=Array.from({length:20},(_,i)=>String(9+Math.floor(i/2)).padStart(2,'0')+':'+(i%2?'30':'00'))
const portraits={'Dr. Malika':'./dr-malika.jpg','Dr. Ravi Kant':'./dr-ravi-kant.jpg'}
const sunday=d=>new Date(d+'T12:00Z').getUTCDay()===0
const slots=d=>sunday(d)?times.slice(2,10):times
const money=n=>'₹'+Number(n).toLocaleString('en-IN')
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date())
const shift=(day,n=0,m=0)=>{let d=new Date(day+'T12:00Z');if(m)d.setUTCMonth(d.getUTCMonth()+m,1);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
const fmt=(d,opt={day:'numeric',month:'short',year:'numeric'})=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{...opt,timeZone:'UTC'})
const clock=t=> (+t.slice(0,2)%12||12)+t.slice(2)+(+t.slice(0,2)<12?' AM':' PM')
const initials=n=>n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('')
const uid=()=>crypto.randomUUID()
const ok=a=>!['Cancelled','No show'].includes(a.status)
const sum=(arr,k)=>arr.reduce((s,a)=>s+Number(a[k]||0),0)
const choices=arr=>arr.map(a=><option key={a}>{a}</option>)
function demo(d){
 const visits=['Aarav Sharma','Simran Kaur','Rohan Mehta','Neha Gupta','Arjun Singh','Priya Bansal','Karan Kumar','Meera Verma','Vikram Saini','Ananya Jain','Ishita Rao','Kabir Gill'].map((name,i)=>({id:'demo'+i,name,phone:'00000000'+String(10+i),date:shift(d,[0,0,0,0,0,0,0,0,0,0,0,0][i]),time:sunday(d)?slots(d)[Math.floor(i/2)]:times[[1,2,3,4,6,7,10,12,13,14,16,18][i]],doctor:i%2?'Dr. Ravi Kant':'Dr. Malika',service:services[[1,2,0,3,4,1,5,0,2,6,3,4][i]],status:statuses[[3,3,3,2,1,0,0,0,4,0,4,0][i]],fee:[4500,2000,500,1500][i]||0,paid:[4000,2000,500][i]||0,follow:i===0?shift(d,7):''}))
 return [...visits,...[1,2,4,6,7,9,12,15,-1,-3,-5,-8].map((x,i)=>({...visits[i],id:'extra'+i,date:shift(d,x),time:slots(shift(d,x))[i%slots(shift(d,x)).length],fee:x<0?1000:0,paid:x<0?1000:0,status:x<0?'Completed':'Confirmed',follow:i===11?shift(d,2):''})),{kind:'Inventory',name:'Dental gloves',detail:'24',state:'In stock',id:'glove'},{kind:'Lab orders',name:'Aarav Sharma',detail:'Ceramic crown',date:shift(d,3),state:'Sent',id:'crown'},...['Dr. Malika','Dr. Ravi Kant'].map(name=>({kind:'Team',name,detail:'Dentist',state:'On duty',id:name}))]
}
const storageKey=window.demoLogout?'city-admin-v1':'city-demo-v1'
async function api(op,params={}){
 const stored=JSON.parse(sessionStorage.getItem(storageKey)||'{"rev":0}')
 if(op==='load')return stored
 if(op==='save'){
 const result={rev:stored.rev+1,data:params.data}
 try{sessionStorage.setItem(storageKey,JSON.stringify(result))}catch{throw Error('Demo storage is full. Try a smaller file or reset demo data.')}
 return result
 }
}
function Profile(){return <div className="profile"><img className="reception" src="./reception.jpg" alt="Clinic reception"/><div><Brand/><p>Tohana Road, opposite Sethi Sweet, Shakti Nagar, Ratia, Haryana 125051</p><p>Mon–Sat · 9 AM – 7 PM<br/>Sunday · 10 AM – 2 PM</p><div className="links">Clinic · {clinicPhone}</div></div></div>}
function Brand(){return <div className="brand"><img src="./tooth.svg" width="43" alt=""/><div>City Smiles<small>Dental Clinic · Ratia</small></div></div>}
function Calendar({day,pick,visits}){
 const [month,monthSet]=useState(day.slice(0,7)+'-01')
 useEffect(()=>monthSet(day.slice(0,7)+'-01'),[day])
 const begin=new Date(month).getUTCDay()
 return <section className="calendar"><div className="line"><h3>{fmt(month,{month:'long',year:'numeric'})}</h3><button aria-label="Previous month" onClick={()=>monthSet(shift(month,0,-1))}><ChevronLeft/></button><button aria-label="Next month" onClick={()=>monthSet(shift(month,0,1))}><ChevronRight/></button></div><div className="dates">{'SMTWTFS'.split('').map((w,i)=><small key={i}>{w}</small>)}{Array.from({length:begin+Number(shift(shift(month,0,1),-1).slice(-2))>35?42:35},(_,i)=>{const d=shift(month,i-begin);return <button key={d} aria-label={d} className={(day===d?'selected ':d===today()?'now ':'')+(d.slice(0,7)!==month.slice(0,7)?'faint ':'')+(visits.some(a=>a.date===d&&ok(a))?'dot':'')} onClick={()=>pick(d)}>{Number(d.slice(-2))}</button>})}</div></section>
}
function Field({label,name,v='',opts,...attrs}){return <label>{label}{opts?<select name={name} defaultValue={v} {...attrs}>{choices(opts)}</select>:<input name={name} defaultValue={v} {...attrs}/>}</label>}
function InvoiceActions({a,open,remind,caption}){
 const [notice,note]=useState('')
 function printInvoice(){
  const page=invoiceCanvas(a)
  page.className='selectedInvoice'
  document.body.append(page)
  const done=()=>page.remove()
  window.addEventListener('afterprint',done,{once:true})
  try{window.print()}catch{done();note('Use Download PDF to print this invoice.')}
 }
 async function deliver(share){
  try{
   const file=invoiceFile(a)
   if(share&&navigator.share&&navigator.canShare?.({files:[file]})){
    await navigator.share({files:[file],title:invoiceId(a),text:caption||billingText(a,false)})
    return
   }
   const url=URL.createObjectURL(file),link=document.createElement('a')
   link.href=url;link.download=file.name;document.body.appendChild(link);link.click();link.remove()
   setTimeout(()=>URL.revokeObjectURL(url),60000)
   note(share?'File sharing unavailable. Attach the downloaded PDF in the WhatsApp chat.':'PDF prepared. Check your downloads.')
  }catch(e){if(e.name!=='AbortError')note('Could not share. Try Print and choose Save as PDF.')}
 }
 return <div className="wide billActions">
 <div className="line"><h3>{invoiceId(a)}</h3><b>{balance(a)?money(balance(a))+' due':'Paid in full'}</b></div>
 <p>{balance(a)?'Due '+fmt(dueDate(a)):'Payment complete'} · {a.method||'Method unrecorded'}</p>
 <div className="actions"><button type="button" className="outline" onClick={()=>deliver(false)}>Download PDF</button><button type="button" className="outline" onClick={printInvoice}>Print</button><button type="button" className="outline" onClick={()=>deliver(true)}>Share message + PDF</button></div>
 {notice&&<p role="status">{notice}</p>}
 {open&&<div className="actions"><button type="button" className="primary" onClick={open}>WhatsApp invoice</button>{needsReminder(a,today())&&<button type="button" className="outline" onClick={remind}>Payment reminder</button>}</div>}
 <small>Choose WhatsApp in the share sheet and check the PDF and recipient. On desktop, attach the download manually.</small>
 </div>
}
function InvoicePrint({a}){
 const [img,setImg]=useState('')
 useEffect(()=>{setImg(invoiceCanvas(a).toDataURL('image/png'))},[a])
 return <div className="print sheet">{img&&<img src={img} alt="A4 invoice"/>}</div>
}
function DocumentPreview({visit}){
 const [img,set]=useState('')
 return <div className="documentPreview">
 <button type="button" onClick={()=>set(img?'':invoiceCanvas(visit).toDataURL('image/jpeg',.86))} aria-expanded={!!img}>
 <FileText/><span>{invoiceId(visit)}.pdf<small>{img?'Hide preview':'View attached PDF'}</small></span></button>
 {img&&<img src={img} alt="Sample invoice preview"/>}
 </div>
}
function ReminderPreview({visits,dialog}){
 const [filter,pick]=useState('Balances')
 const d=today()
 const list=visits.filter(ok).flatMap(v=>{
  const actions=[]
  const add=(category,date,title,at='10:00')=>actions.push({v,category,date,title,at})
  if(balance(v)>0){
   add('Balances',dueDate(v),'Payment due')
   add('Balances',shift(dueDate(v),3),'Overdue reminder')
  }
  if(v.follow&&v.status==='Completed'&&!visits.some(n=>n.phone===v.phone&&n.name.trim().toLowerCase()===v.name.trim().toLowerCase()&&n.date+n.time>v.date+v.time&&['Confirmed','Completed'].includes(n.status)))add('Follow-ups',v.follow,'Review reminder')
  if(v.status==='Confirmed'&&v.date>=d)add('Visits',shift(v.date,-1),'Appointment reminder',v.time)
  if(v.fee>0&&!balance(v))add('Receipts',v.date,'Paid receipt','')
  return actions
 }).filter(x=>x.category===filter).sort((a,b)=>(a.date+a.at).localeCompare(b.date+b.at))
 return <div className="reminders">
 <p>Sample schedule · India time. No messages sent. Live reminders require consent and clinic activation.</p>
 <div className="actions">{['Balances','Follow-ups','Visits','Receipts'].map(k=><button key={k} className={filter===k?'primary':'outline'} onClick={()=>pick(k)}>{k}</button>)}</div>
 <p>{filter==='Balances'?'The latest PDF goes with each reminder. Full payment stops both. A reminder within 12 hours of a new bill is skipped in live mode.':filter==='Follow-ups'?'Set a follow-up date on a completed visit. A newer confirmed booking suppresses the reminder.':filter==='Visits'?'Sent 24 hours before the visit when booked far enough ahead.':'Full payment generates a receipt.'}</p>
 {!list.length&&<p>Nothing to show for this filter.</p>}
 {list.map(({v,date,title,at,category})=><details key={v.id+title} className="reminderRow">
 <summary><b>{v.name} · {title}</b><small>{fmt(date)} {at&&' · '+clock(at)}{date===d?' · Today':date<d?' · Past':''}{['Balances','Receipts'].includes(category)?' · PDF':''}</small></summary>
 {['Balances','Receipts'].includes(category)?<><DocumentPreview visit={v}/><p>{billingText(v,category==='Balances')}</p><InvoiceActions a={v} caption={billingText(v,category==='Balances')}/><button className="outline" onClick={()=>dialog('visit',v,'Billing')}>Update payment</button></>:<><p>{category==='Visits'?'Your sample appointment is on '+fmt(v.date)+' at '+clock(v.time)+'.':'Your follow-up is due on '+fmt(date)+'. Please contact City Smiles to book a time.'}</p><button className="outline" onClick={()=>dialog('visit',v)}>Edit visit</button></>}
 </details>)}</div>
}
function WhatsAppDemo({visit,billMode}){
 const [verified,verify]=useState(false)
 const bill=!!billMode
 const valid=n=>/^[6-9]\d{9}$/.test(n)
 const [number,setNumber]=useState(valid(visit.phone||'')?visit.phone:'')
 const [kind,setKind]=useState(billMode||'Confirmation')
 const [copied,copy]=useState(false)
 const mobile=number.replace(/[\s()-]/g,'').replace(/^\+91/,'').replace(/^0(?=\d{10}$)/,'')
 const when=fmt(visit.date)+' at '+clock(visit.time)+' IST'
 const text=bill?billingText(visit,kind==='Payment reminder'):'City Smiles Dental Clinic, Ratia · DEMO\n'+(kind==='Confirmation'?'Your sample appointment is confirmed for ':'A reminder about your sample appointment on ')+when+'.\nThis is a test only. No actual appointment has been booked.'
 const url='https://wa.me/91'+mobile+'?text='+encodeURIComponent(text)
 return <div className="wa">
 <p>{bill?"Check the sample invoice before sharing.":visit.test?'Try the message using a sample appointment.':'Appointment confirmed in this demo.'}</p>
 <div className="message"><b>Send from · {clinicPhone}</b><br/>Use this account in WhatsApp on your phone or <a href="https://web.whatsapp.com/" target="_blank" rel="noopener noreferrer">link WhatsApp Web</a>. </div>
 <div className="actions">{(bill?(needsReminder(visit,today())?['Invoice','Payment reminder']:['Invoice']):['Confirmation','Reminder']).map(k=><button key={k} className={kind===k?'on':'outline'} onClick={()=>{setKind(k);copy(false)}}>{k}</button>)}</div>
 <label>Send to · Recipient number (+91)<input type="tel" autoComplete="off" placeholder="10-digit mobile number" value={number} maxLength={20} onChange={e=>{setNumber(e.target.value);verify(false)}}/></label>
 {number&&!valid(mobile)&&<small className="err">Enter a valid Indian mobile number.</small>}
 <div className="message">{text}</div>
 <label className="sender"><input type="checkbox" checked={verified} onChange={e=>verify(e.target.checked)}/>I’ve checked that WhatsApp is signed in as {clinicPhone}.</label>
 <small>WhatsApp uses the active account. The browser cannot verify or change it.</small>
 <div className="actions">{valid(mobile)&&verified?<a className="primary" href={url} target="_blank" rel="noopener noreferrer">{bill?'WhatsApp text only':'Open WhatsApp'}</a>:<button disabled className="primary">{bill?'WhatsApp text only':'Open WhatsApp'}</button>}
 <button className="outline" onClick={async()=>{try{await navigator.clipboard.writeText(text);copy(true)}catch{window.prompt('Copy this message',text)}}}>{copied?'Copied':'Copy message'}</button></div>
 {bill&&<InvoiceActions a={visit} caption={text}/>}
 <p>Check the recipient and tap Send in WhatsApp. This demo does not send messages automatically.</p></div>
}

function App(){
 const [state,set]=useState(null),[day,pick]=useState(''),[view,go]=useState(0),[q,search]=useState(''),[modal,show]=useState(null),[msg,tell]=useState(''),[err,error]=useState(''),[busy,lock]=useState(false),[menu,open]=useState(false),[filter,select]=useState('All'),[draft,edit]=useState({}),[tab,change]=useState('Visit'),[chart,mark]=useState({}),[tooth,focus]=useState(11),[slot,dateSet]=useState(''),[doctor,assign]=useState(''),[start,from]=useState(''),[end,to]=useState('')
 const [changed,setChanged]=useState(false)
 const [businessDay,setDay]=useState(today)
 useEffect(()=>{const timer=setInterval(()=>setDay(today()),60000);return()=>clearInterval(timer)},[])
 useEffect(()=>{
  if(!state||sessionStorage.demoAlerts!=='on'||!('Notification' in window)||Notification.permission!=='granted'||!('serviceWorker' in navigator))return
  const count=state.data.filter(a=>!a.kind&&needsReminder(a,businessDay)).length
  if(!count||sessionStorage.lastBillNotice===businessDay)return
  sessionStorage.lastBillNotice=businessDay
  navigator.serviceWorker.ready.then(reg=>reg.showNotification('City Smiles · Demo',{body:'Review outstanding invoices in Billing.',tag:'billing-due',icon:'./tooth.svg'})).catch(()=>sessionStorage.removeItem('lastBillNotice'))
 },[state,businessDay])

 function route(i){change('Visit');edit({});assign('');dateSet(today());mark({});go(i);search('');select('All');open(false);show(null);error('');window.scrollTo(0,0);window.history.replaceState(null,'',i===9?'#booking':i===3?'#billing':location.pathname)}
 useEffect(()=>{const d=today();pick(d);from(d.slice(0,7)+'-01');to(d);if(location.hash==='#reminders'){go(3);show('reminders');window.history.replaceState(null,'',location.pathname)}if(location.hash==='#billing')go(3);if(location.hash==='#dues'){go(3);select('Due now')}if(/^#sender=/.test(location.hash)||/^#whatsapp(?:=[6-9]\d{9})?$/.test(location.hash)){edit({test:true,phone:'',date:shift(d,1),time:'11:00'});show('wa');window.history.replaceState(null,'',location.pathname)}if(location.hash==='#booking'){go(9);dateSet(d)}
 api('load').then(async r=>{if(!r.rev){r.data=demo(d);try{r.rev=(await api('save',r)).rev}catch(e){r=await api('load');if(!r.rev)throw e}}const names={'Dr. Kaur':'Dr. Malika','Dr. Mehta':'Dr. Ravi Kant'}
 r.data=r.data.map(a=>a.kind==='Team'&&Object.hasOwn(names,a.name)?{...a,name:names[a.name]}:Object.hasOwn(names,a.doctor)?{...a,doctor:names[a.doctor]}:a)
 set(r)}).catch(e=>error(e.message))
 if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
 },[])
 useEffect(()=>{if(!msg)return;let t=setTimeout(()=>tell(''),4500);return ()=>clearTimeout(t)},[msg])
 useEffect(()=>{const key=e=>{if(e.key==='Escape'){show(null);open(false);error('')}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[])
 if(!state)return <center style={{padding:80}}>{err||'Opening City Smiles…'}{err&&<button onClick={()=>location.reload()}>Retry</button>}</center>
 const all=state.data,visits=all.filter(a=>!a.kind).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)),doctors=all.filter(a=>a.kind==='Team'&&a.detail==='Dentist').map(a=>a.name),daily=visits.filter(a=>a.date===day),active=daily.filter(ok),pending=visits.filter(a=>a.status==='Pending'),done=active.filter(a=>a.status==='Completed'),people=Array.from(new Map(visits.map(a=>[a.phone+a.name,a])).values()).reverse()
 const historyOf=a=>visits.filter(b=>a.name===b.name&&a.phone===b.phone).reverse()
 const matches=a=>[a.name,a.phone,a.service,a.doctor,a.detail,a.status].join(' ').toLowerCase().includes(q.trim().toLowerCase())
 const bills=visits.filter(a=>a.fee>0).reverse(),range=visits.filter(a=>a.date>=start&&a.date<=end)
 const payable=bills.filter(a=>needsReminder(a,today()))
 const list=(q?visits.slice().reverse():view===2?people:view===3?bills:view===5?visits.filter(a=>a.follow&&ok(a)).sort((a,b)=>a.follow.localeCompare(b.follow)):daily).filter(a=>matches(a)&&(filter==='All'||(filter==='Due now'&&needsReminder(a,today()))||filter===a.status||(filter==='Due'&&a.fee>a.paid)||(filter==='Paid'&&a.paid>=a.fee)))
 function dialog(type,a={},t='Visit'){setChanged(false);if(view===9&&(type==='visit'||type==='wa'))route(1);edit(a);show(type);error('');change(t);mark(a.chart||{});focus(11);dateSet(a.date||day);assign(a.doctor||doctors[0])}
 async function save(data,message,alert=false){
 lock(true);error('')
 try{const {rev}=await api('save',{data,rev:state.rev});set({data,rev});show(null);tell(message)
 if(alert&&sessionStorage.demoAlerts==='on')alerts('auto')
 return true
 }catch(e){error(e.message)}finally{lock(false)}
 }
 async function submit(e){
 e.preventDefault();let f=Object.fromEntries(new FormData(e.currentTarget));let a={...draft,...f,id:draft.id||uid()}
 if(a.name&&!a.name.trim())return error('Enter a name.')
 if(modal==='record'){a.kind=nav[view]}
 else{
 a.fee=+a.fee||0;a.paid=+a.paid||0;a.chart=chart
 if(tab==='Billing'&&modal==='visit'&&a.due&&a.due<a.date)return error('Due date cannot be earlier than the visit.')
 if(a.paid>a.fee)return error('Payment exceeds the visit fee.')
 if(!a.status)a.status='Pending'
 if(a.due&&a.due<a.date&&a.date!==draft.date)a.due=a.date
 if(!slots(a.date).includes(a.time)&&(!draft.id||draft.date!==a.date||draft.time!==a.time))return error('Choose a time within clinic hours.')
 if(!a.time||ok(a)&&visits.some(b=>b.id!==a.id&&ok(b)&&a.date===b.date&&a.doctor===b.doctor&&a.time===b.time))return error('This time is unavailable. Choose another slot.')
 if(!draft.id&&a.date+'T'+a.time<new Date(Date.now()+19800000).toISOString().slice(0,16))return error('Choose a future time in India.')
 }
 if(await save([...all.filter(b=>b.id!==a.id),a],a.kind?'Record saved':draft.id?'Visit updated':'Appointment saved',!draft.id&&!a.kind)){
 if(!a.kind){pick(a.date);if(tab==='Billing'&&modal==='visit'){dialog('visit',a,'Billing');tell('Invoice saved');return}if(a.status==='Confirmed'&&tab==='Visit'&&modal==='visit')dialog('wa',a);if(view===9){edit({});mark({});dateSet(today());assign('');show('success');tell('Demo request saved')}}
 }
 }
 async function alerts(mode){
 try{
 if(mode==='remove'){sessionStorage.removeItem('demoAlerts');return tell('Demo alerts disabled')}
 if(!('serviceWorker'in navigator&&'Notification'in window))throw Error('This browser does not support device alerts. Use the bell in the dashboard.')
 if(mode==='enable'&&await Notification.requestPermission()==='granted')sessionStorage.demoAlerts='on'
 if(Notification.permission!=='granted'||sessionStorage.demoAlerts!=='on')throw Error('Enable alerts first and allow notifications in your browser.')
 const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Device alerts unavailable')),4500))])
 await reg.showNotification('City Smiles · Demo',{body:mode==='auto'?'New demo appointment. Check the dashboard.':'Test notification on this device.',icon:'./tooth.svg'})
 if(mode!=='auto')tell('Demo notification sent on this device')
 }catch(e){tell(e.message)}
 }
 const newVisit=()=>dialog('visit',{date:day<today()?today():day})
 function book(a){dialog('visit',{name:a.name,phone:a.phone,date:a.follow>=today()?a.follow:today(),doctor:a.doctor,service:a.service,chart:a.chart})}
 const overview=view===0&&!q
 const stats=[['Appointments',active.length,CalendarDays,'Scheduled'],['Completed',done.length,CalendarCheck,'Visits finished'],['Pending',active.filter(a=>a.status==='Pending').length,Clock3,'Awaiting approval'],['Collected',money(sum(daily,'paid')),IndianRupee,'Visit payments']]
 const statcards=items=><div className="stats">{items.map(([title,n,I,sub],i)=><section key={title}><span className={'square c'+i}><I/></span><div><small>{title}</small><strong>{n}</strong></div></section>)}</div>
 function avatar(a){return <span className={'avatar c'+(a.name.charCodeAt(0)+a.name.length)%6}>{initials(a.name)}</span>}
 const booking=()=> <form autoComplete="off" key={draft.id||state.rev} onSubmit={submit} className="form">
 <Field name="name" label="Patient name" v={draft.name} placeholder="Full name" required maxLength={70}/>
 <Field name="phone" label="Mobile number" type="tel" pattern="[0-9]{10}" v={draft.phone} placeholder="10 digits" required/>
 <Field name="service" label="Treatment" opts={services} v={draft.service}/>
 <Field name="doctor" label="Dentist" opts={[...new Set([...doctors,...(draft.doctor?[draft.doctor]:[])])]} v={doctor||doctors[0]} onChange={e=>assign(e.target.value)}/>
 <Field name="date" label="Date" type="date" min={draft.id?undefined:today()} v={slot||day} required onChange={e=>dateSet(e.target.value)}/>
 <label>Time · IST<select name="time" required key={slot+doctor} defaultValue={draft.time||''}><option disabled value="">Select time</option>{times.filter(t=>slots(slot||day).includes(t)||(draft.id&&draft.date===slot&&draft.time===t)).map(t=><option key={t} value={t} disabled={visits.some(b=>b.id!==draft.id&&ok(b)&&b.date===(slot||day)&&b.doctor===(doctor||doctors[0])&&b.time===t)||(!draft.id&&(slot||day)+'T'+t<new Date(Date.now()+19800000).toISOString().slice(0,16))}>{clock(t)}</option>)}</select></label>
 {(view!==9||modal==='visit')&&<><Field name="status" label="Status" opts={statuses} v={draft.status||'Confirmed'}/><Field name="follow" label="Follow-up date" type="date" v={draft.follow}/></>}
 <small className="wide">{sunday(slot||day)?"Sunday · 10 AM – 2 PM":"Monday to Saturday · 9 AM – 7 PM"} · 30-minute demo slots</small><button className="primary wide" disabled={busy}>{view===9&&modal!=='visit'?'Request appointment':draft.id?'Save changes':'Book appointment'}</button></form>
 const rows=<section className="schedule"><div className="line heading"><h3>{q?'Search results':view===2?'Patient directory':view===3?'Invoices':view===5?'Recall list':day===today()?"Today’s schedule":fmt(day)}</h3>{!q&&[0,1].includes(view)&&<><button className="outline" aria-label="Previous day" onClick={()=>pick(shift(day,-1))}><ChevronLeft/></button><button className="outline" onClick={()=>pick(today())}>Today</button><button aria-label="Next day" className="outline" onClick={()=>pick(shift(day,1))}><ChevronRight/></button></>}{view!==2&&<select aria-label="Filter" className="filter" value={filter} onChange={e=>select(e.target.value)}>{choices(['All',...(view===3?['Paid','Due','Due now']:statuses)])}</select>}</div>
 <div className="row labels"><span>{view===5?'Follow-up':view===2?'Last entry':view===3?'Visit':'Time'}</span><span>Patient</span><span>{view===3?'Fee':'Treatment'}</span><span>{view===3?'Balance':view===2?'Visits':'Status'}</span><span/></div>
 {list.map(a=><button key={a.id} className="row" onClick={()=>dialog('visit',a,view===2?'History':view===3?'Billing':'Visit')}><span>{view===5||view===2||view===3?fmt(view===5?a.follow:a.date,{day:'numeric',month:'short'}):clock(a.time)}{q&&<small>{fmt(a.date)}</small>}</span><span className="person">{avatar(a)}<b>{a.name}<small>{view===2?a.phone:a.doctor}</small><small className="mobile">{a.service}</small></b></span><span>{view===3?money(a.fee):a.service}</span><span>{view===3?<b>{money(balance(a))}<small>{balance(a)?(needsReminder(a,today())?'Due now':'Due '+fmt(dueDate(a))):'Paid'}</small></b>:view===2?historyOf(a).length:<i className={'badge b'+statuses.indexOf(a.status)}>{a.status}</i>}</span><Ellipsis/></button>)}
 {!list.length&&<center>No matching records</center>}</section>
 const report=<><section className="pad line"><Field name="from" label="From" v={start} type="date" onChange={e=>from(e.target.value)}/><Field name="to" label="To" type="date" v={end} onChange={e=>to(e.target.value)}/><button onClick={()=>window.print()}><FileText/> Print</button></section>{statcards([['Visits',range.length,CalendarDays],['Billed',money(sum(range,'fee')),Wallet],['Collected',money(sum(range,'paid')),IndianRupee],['Due',money(sum(range,'fee')-sum(range,'paid')),Clock3]])}<div className="cols">{[statuses,services].map((arr,i)=><section className="pad" key={i}><h3>{i?'Treatments':'Visit outcomes'}</h3>{arr.map(n=>{let count=range.filter(a=>a[i?'service':'status']===n).length;return <p key={n}>{n} <b style={{float:'right'}}>{count}</b><progress max={range.length||1} value={count}/></p>})}</section>)}</div></>
 const side=<div className="stack"><Calendar day={day} pick={pick} visits={visits}/><section className="pad"><div className="line"><h3>Booking requests</h3><span className="count">{pending.length}</span></div>{pending.map(a=><button className="request" key={a.id} onClick={()=>dialog('visit',a)}>{avatar(a)}<b>{a.name}<small>{fmt(a.date,{day:'numeric',month:'short'})} · {clock(a.time)}</small></b><ChevronRight/></button>)}{!pending.length&&<p>All requests reviewed</p>}</section></div>
 const tools=view>=6&&view<=8
 const fields=[['Quantity',['In stock','Low stock','Order placed']],['Lab work',['Sent','Ready','Received','Delivered']],['Role',['On duty','Off duty','On leave']]][view-6]
 return <><aside className={menu?'open':''}><Brand/><button className="mobile close" onClick={()=>open(false)}><X/></button>{nav.map((n,i)=>{let I=ico[i];return <div key={n}>{[0,5,9].includes(i)&&<small className="group">{i===0?'Workspace':i===5?'Practice':'Clinic'}</small>}<button className={view===i?'on':''} onClick={()=>route(i)}><I/>{n}{i===3&&payable.length>0&&<span className="count">{payable.length}</span>}{i===1&&pending.length>0&&<span className="count">{pending.length}</span>}</button></div>})}<a className="foot" href="https://www.citysmilesratia.com/" target="_blank" rel="noreferrer"><MapPin/> citysmilesratia.com</a></aside>
 <main><header><button className="mobile" aria-label="Menu" onClick={()=>open(true)}><Menu/></button><div className="search"><Search/><input placeholder="Search patients, treatments…" value={q} onChange={e=>{search(e.target.value);select('All')}}/>{q&&<button onClick={()=>search('')}><X/></button>}</div><span className="demo">Demo clinic</span><button className="bell" aria-label="Notifications" onClick={()=>dialog('alerts')}><Bell/>{(pending.length>0||payable.length>0)&&<em/>}</button><button className="user" onClick={()=>route(10)}><span className="avatar c0">CS</span><b>City Smiles<small>Administrator</small></b></button></header>
 <div className="notice">{window.demoLogout?<button onClick={window.demoLogout}>Demo admin · Sign out</button>:'Demo only'} · Use fictional data · No real bookings<button onClick={()=>dialog('wa',{test:true,date:shift(today(),1),time:'11:00'})}>Test WhatsApp</button><button onClick={()=>dialog('reminders')}>Reminders & PDFs</button><a href="./staff.html#training">Practice training</a><button onClick={()=>route(view===9?0:9)}>{view===9?'Open dashboard':'Try booking'}</button></div><article><div className="title"><div><h1>{q?'Search':overview?'Clinic overview':nav[view]}</h1><p>{overview||view===1?fmt(day,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+' · Ratia, Haryana':'City Smiles Dental Clinic · Ratia'}</p></div>{(view<6&&view!==4||tools)&&<button className="primary" onClick={tools?()=>dialog('record'):newVisit}><Plus/>{tools?['Add item','Add order','Add member'][view-6]:'New appointment'}</button>}</div>
 {err&&!modal&&<p className="err">{err}</p>}
 {overview&&statcards(stats)}
 {view===3&&!q&&statcards([['Invoices',bills.length,FileText],['Billed',money(sum(bills,'fee')),Wallet],['Collected',money(sum(bills,'paid')),IndianRupee],['Outstanding',money(sum(bills,'fee')-sum(bills,'paid')),Clock3]])}
 {view===3&&!q&&<section className="dueBanner"><div><b>{payable.length} {payable.length===1?'invoice':'invoices'} due now · {money(payable.reduce((n,a)=>n+balance(a),0))}</b><small>Open an unpaid invoice to review the WhatsApp reminder.</small></div><button className="outline" onClick={()=>select(filter==='Due now'?'All':'Due now')}>{filter==='Due now'?'All invoices':'Show due now'}</button></section>}
 {q?rows:view<2?<div className="grid">{rows}{side}</div>:view===4?report:tools?<section className="pad"><h3>{nav[view]}</h3>{all.filter(a=>a.kind===nav[view]).map(a=><button className="request" key={a.id} onClick={()=>dialog('record',a)}>{view===8&&Object.hasOwn(portraits,a.name)&&<img className="portrait" alt="" src={portraits[a.name]}/>}<b>{a.name}<small>{fields[0]} · {a.detail} {a.date&&' · '+fmt(a.date)}</small></b>{a.state}<ChevronRight/></button>)}</section>:view===9?<section className="pad narrow"><Profile/><div className="doctors">{Object.entries(portraits).map(([n,url])=><div key={n}><img src={url} alt=""/><div><b>{n}</b><small>BDS · Dental surgeon</small></div></div>)}</div><h2>Request an appointment</h2><p>Use fictional details. After submitting, open the bell to confirm your test request in this tab.</p>{booking()}</section>:view===10?<section className="pad narrow"><Profile/><hr/><h3><Smartphone/> Local test notifications</h3><p>While the demo is open, you can receive alerts for bookings and a daily prompt to review due payments. Patient messages require staff approval. On iPhone, add this app to your Home Screen and open it there first.</p><div className="actions"><button className="primary" onClick={()=>alerts('enable')}>Enable alerts</button><button className="outline" onClick={()=>alerts('test')}>Send test</button><button onClick={()=>alerts('remove')}>Disable on this device</button></div><hr/><h3>Interactive demonstration</h3><p>This tab stores test records until you close it. Team entries are roster records. They do not grant access. Use fictional data only.</p><button className="outline" onClick={()=>{if(confirm('Replace all test data with the original examples?'))save(demo(today()),'Demo restored')}}>Reset demo data</button></section>:rows}
 <footer>Interactive demo · Sample patients, shifts and fees · Use fictional data only</footer></article></main>
 {modal&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)show(null)}}><section role="dialog" aria-modal="true" className="dialog"><div className="line"><h2>{modal==='reminders'?'Reminder preview':(modal==='wa'||modal==='invoiceWA'||modal==='dueWA')?'WhatsApp message':modal==='record'?nav[view]:modal==='alerts'?'Notifications':modal==='success'?'Request received':draft.name||'New appointment'}</h2><button aria-label="Close" onClick={()=>show(null)}><X/></button></div>
 {modal==='reminders'?<ReminderPreview visits={visits} dialog={dialog}/>:['wa','invoiceWA','dueWA'].includes(modal)?<><WhatsAppDemo visit={draft} billMode={modal==='invoiceWA'?'Invoice':modal==='dueWA'?'Payment reminder':null}/>{modal!=='wa'&&<button className="outline" onClick={()=>dialog('visit',draft,'Billing')}>Back to invoice</button>}</>:modal==='alerts'?<>{payable.length>0&&<button className="outline" onClick={()=>{route(3);select('Due now')}}>Payments due · {payable.length}</button>}<h3>Booking requests</h3>{pending.map(a=><button className="request" key={a.id} onClick={()=>dialog('visit',a)}>{avatar(a)}<b>{a.name}<small>{fmt(a.date)} · {clock(a.time)}</small></b>Review</button>)}<button className="outline" onClick={()=>route(10)}>Phone alert settings</button></>:modal==='success'?<p>Demo request for {fmt(day)}. No real appointment was made.<button className="primary" onClick={()=>dialog('alerts')}>Review booking requests</button></p>:modal==='record'?<form className="form" onSubmit={submit}><Field name="name" label={view===7?'Patient':'Name'} required v={draft.name}/><Field name="detail" label={fields[0]} type={view===6?'number':'text'} min="0" opts={view===8?['Dentist','Assistant','Receptionist']:undefined} v={draft.detail} required/><Field name="state" label="Status" opts={fields[1]} v={draft.state}/>{view===7&&<Field name="date" label="Due date" type="date" v={draft.date} required/>}<button disabled={busy} className="primary wide">Save</button></form>:<>
 {draft.id&&<><p>{fmt(draft.date)} · {clock(draft.time)} · {draft.service}</p><div className="tabs">{['Visit','Chart','Notes & Rx','Billing','Files','History'].map(n=><button className={tab===n?'on':''} key={n} onClick={()=>{setChanged(false);change(n)}}>{n}</button>)}</div></>}
 {tab==='Visit'?<>{booking()}{draft.status==='Pending'&&<button className="outline" onClick={async()=>{const confirmed={...draft,status:'Confirmed'};if(await save(all.map(a=>a.id===draft.id?confirmed:a),'Request confirmed'))dialog('wa',confirmed)}} disabled={busy}>Confirm request</button>}{draft.id&&draft.status==='Confirmed'&&<button className="primary" onClick={()=>dialog('wa',draft)}>WhatsApp saved appointment</button>}</>:tab==='Files'?<><p>Sample X-rays, consent documents and reports · PNG, JPEG or PDF up to 1 MB. Use fictional data only.</p><input type="file" disabled={busy} accept="image/png,image/jpeg,application/pdf" onChange={async e=>{
 const f=e.target.files[0]; if(!f)return
 if(f.size>1000000)return error('Choose a file under 1 MB.')
 lock(true)
 try{
 if(!['image/jpeg','image/png','application/pdf'].includes(f.type))throw Error('Select a sample PNG, JPEG or PDF.')
 const url=await new Promise((resolve,reject)=>{const reader=new FileReader(); reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Cannot read file'));reader.readAsDataURL(f)})
 const entry={id:uid(),name:f.name,url}
 await save(all.map(a=>a.id===draft.id?{...a,files:[...(a.files||[]),entry]}:a),'File added')
 }catch(e){error(e.message)}finally{lock(false)}
 }}/>{draft.files?.map(f=><p key={f.id}><a href={f.url} download={f.name}>{f.name}</a></p>)}</>:tab==='History'?<><button className="outline" onClick={()=>book(draft)}>Schedule follow-up</button>{historyOf(draft).map(a=><button key={a.id} className="request" onClick={()=>dialog('visit',a)}><b>{fmt(a.date)} · {a.service}<small>{a.notes||a.doctor}</small></b>{a.status}</button>)}</>:<form onSubmit={submit} onChange={()=>setChanged(true)} className="form" key={tab}>
 {tab==='Chart'?<div className="wide"><h3>Adult tooth chart · FDI</h3><div className="teeth">{[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28,48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38].map(t=><button type="button" key={t} className={tooth===t?'selected':chart[t]&&chart[t]!=='Unmarked'?'marked':''} onClick={()=>focus(t)}><svg width="20" height="24" viewBox="0 0 28 32" fill="none" stroke="currentColor"><path d="M14 4C5 -1 0 5 4 14Q6 29 10 29C12 29 11 18 14 18S16 29 18 29Q22 29 24 14C28 5 23 -1 14 4Z"/></svg>{t}</button>)}</div><label>Tooth {tooth}<select value={chart[tooth]||'Unmarked'} onChange={e=>mark({...chart,[tooth]:e.target.value})}>{choices(['Unmarked','Healthy','Caries','Missing','Filled','Crown','Root canal','Implant','Planned treatment'])}</select></label><p>{Object.entries(chart).filter(([k,v])=>v!=='Unmarked').map(([k,v])=>k+' · '+v).join(' / ')}</p></div>:tab==='Billing'?<><Field label="Visit fee (₹)" name="fee" min="0" type="number" required v={draft.fee||0}/><Field label="Total paid (₹)" name="paid" min="0" type="number" required v={draft.paid||0}/><Field name="method" label="Method" opts={['Cash','UPI','Card','Bank transfer']} v={draft.method}/><Field name="due" label="Payment due date" type="date" min={draft.date} v={dueDate(draft)} required/></>:<>{[['history','Medical history & allergies'],['notes','Clinical notes'],['plan','Treatment plan'],['rx','Prescription draft · clinician entry only']].map(([k,n])=><label key={k} className="wide">{n}<textarea name={k} defaultValue={draft[k]} maxLength={1500}/></label>)}</>}
 <button className="primary wide" disabled={busy}>{tab==='Billing'?'Save invoice':'Save changes'}</button>{tab==='Billing'?(changed?<small className="wide">Save changes before printing or sending.</small>:draft.fee>0?<InvoiceActions a={draft} open={()=>dialog('invoiceWA',draft)} remind={()=>dialog('dueWA',draft)}/>:<small className="wide">Enter a fee and save to create an invoice.</small>):tab!=='Chart'&&<button type="button" className="outline wide" onClick={()=>window.print()}>Print saved {tab==='Billing'?'invoice':'prescription draft'}</button>}</form>}
 </>}
 {err&&<p className="err">{err}</p>}<footer>Demo only · Use fictional information</footer></section></div>}
 {msg&&<div className="toast" role="status">{msg}</div>}
 {(modal==='invoiceWA'||(modal==='visit'&&tab==='Billing'&&draft.fee>0&&!changed))&&<InvoicePrint a={draft}/>}
 {modal==='visit'&&tab==='Notes & Rx'&&<div className="print"><Brand/><h2>{tab==='Billing'?'Invoice':'Prescription draft'} · SAMPLE ONLY</h2>{draft.id}<p>{draft.name} · {fmt(draft.date)} · {draft.doctor}</p>{draft.service}<hr/>{tab==='Billing'?<p>Fee {money(draft.fee)} · Paid {money(draft.paid)} {draft.method} · Balance {money(draft.fee-draft.paid)}</p>:<p style={{whiteSpace:'pre-wrap'}}>{draft.rx}</p>}<p>Demonstration document. Invalid for clinical or financial use.</p></div>}</>
}

import {createRoot} from 'react-dom/client'; createRoot(document.getElementById('root')).render(<App/>);