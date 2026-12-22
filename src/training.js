// In-memory training fixture. Never calls the clinic API.
export function training(today){
 const id=()=>crypto.randomUUID(), now=()=>new Date().toISOString()
 const me={role:'owner',name:'Demo dentist',registration:'Sample only'}
 const roster=[{...me,linked:true,enabled:true}],people=[],visits=[],stock=[],money=[],events=[],files=new Map()
 function add(p){const a={id:id(),chart_no:people.length+1,name:p.name,phone:p.phone,dob:p.dob,address:p.address||'',family:p.pid,rev:1,teeth:{},entries:[]};people.unshift(a);return a}
 const tasks=[]
 const first=add({name:'Aarav Sharma',phone:'910000000000',dob:'1995-11-24'})
 tasks.push({id:first.id,name:first.name,phone:first.phone,task:'sample',reason:'Follow-up due',due:today})
 first.teeth={16:'Filling',21:'Watch'};first.allergies='Not yet reviewed'
 add({name:'Neha Gupta',phone:'910000000001'})
 people.reverse()
 stock.push({id:id(),item:'Gloves',qty:4,minimum:5,rev:1})
 function book(a,p){let v={id:id(),patient_id:a.id,patient:a.name,phone:a.phone,number:visits.length+1,slot:p.date+'T'+p.time+':00+05:30',dentist:p.dentist,status:'Confirmed',fee:0,paid:0,revision:1,messages:[],consent_at:p.consent?now():null};visits.push(v);return v}
 book(first,{date:today,time:'11:00',dentist:'Dr. Malika'})
 return async(op,p={})=>{
  const a=people.find(x=>x.id===p.pid),v=visits.find(x=>x.id===p.id)
  events.unshift({action:op,display_name:me.name,at:now()})
  if(op==='me')return me
  if(op==='tasks')return structuredClone(tasks)
  if(op==='close_task'){const i=tasks.findIndex(t=>t.task===p.task&&t.id===p.pid);if(i>=0)tasks.splice(i,1);return {}}
  if(op==='preferences'){a.greeting_at=p.greeting?now():null;a.review_at=p.review?now():null;a.rev++;return {}}
  if(op==='search')return people.filter(x=>(x.name+x.phone+x.chart_no).toLowerCase().includes((p.q||'').toLowerCase()))
  if(op==='register')return add(p)
  if(op==='patient')return structuredClone({...a,visits:visits.filter(x=>x.patient_id===a.id),payments:money.filter(x=>x.pid===a.id),relatives:people.filter(x=>x!==a&&(x.family||x.id)===(a.family||a.id))})
  if(op==='edit'){Object.assign(a,{name:p.name,phone:p.phone,address:p.address,dob:p.dob});a.rev++;return a}
  if(op==='entry'){
   const e={id:id(),kind:p.kind,patient_id:a.id,body:{...p.body,patient:a.name,chart_no:a.chart_no},created_at:now(),author:me.name,registration:me.registration}
   if(p.kind==='history')Object.assign(a,p.body)
   if(p.kind==='exam')a.teeth=p.body.teeth
   if(p.kind==='file')files.set(e.id,{data:p.data,mime:p.body.mime})
   a.entries.unshift(e);a.rev++;return e
  }
  if(op==='file')return files.get(p.id)
  if(op==='create'||op==='reschedule'){
   if(visits.some(x=>x.id!==p.id&&x.status!=='Cancelled'&&x.dentist===p.dentist&&x.slot.startsWith(p.date+'T'+p.time)))throw Error('Slot already booked')
   if(op==='create')return book(a,p)
   v.slot=p.date+'T'+p.time+':00+05:30';v.dentist=p.dentist;v.status='Confirmed'
  }
  if(op==='cancel')v.status='Cancelled'
  if(op==='confirm')v.status='Confirmed'
  if(op==='follow')v.follow_date=p.follow
  if(op==='stop')visits.filter(x=>x.phone===p.phone).forEach(x=>x.consent_at=null)
  if(op==='list')return structuredClone(visits.filter(x=>p.view==='follow'?x.follow_date:p.view==='due'?x.fee>x.paid:p.view==='requests'?x.status==='Pending':p.view==='missed'?x.status==='Confirmed'&&Date.parse(x.slot)<Date.now()-1800000:p.view==='review'?false:x.slot.startsWith(p.date)))
  if(['bill','refund','expense'].includes(op)){
   const amount=op==='bill'?p.amount:-p.amount
   if(v){
    const fee=op==='bill'?p.fee-p.discount:v.fee
    if(fee<=0||v.paid+amount>fee||v.paid+amount<0)throw Error('Check payment and balance')
    Object.assign(v,{fee,paid:v.paid+amount,due:p.due||v.due,status:'Completed'})
   }
   money.unshift({amount,kind:op==='bill'?'payment':p.kind||op,created_at:now(),pid:v?.patient_id,visit:v?.id,method:p.method,memo:p.memo,discount:p.discount||0,number:v?.number,dentist:v?.dentist})
  }
  if(op==='report')return money.filter(m=>today>=p.start&&today<=p.end)
  if(op==='stock')return structuredClone(stock)
  if(op==='adjust'){
   const row=stock.find(x=>x.id===p.id)
   if(!row)stock.push({...p,id:id(),rev:1})
   else if(row.qty+p.qty<0)throw Error('Insufficient stock')
   else row.qty+=p.qty
  }
  if(op==='labs')return people.flatMap(x=>x.entries.filter((e,i)=>e.kind==='lab'&&x.entries.findIndex(m=>m.kind==='lab'&&m.body.order===e.body.order)===i).map(e=>({...e,name:x.name})))
  if(op==='audit')return events
  if(op==='team')return structuredClone(roster)
  if(op==='roster'){
   const x=roster.find(x=>x.email===p.email)
   if(x)Object.assign(x,p)
   else roster.push({...p,linked:false})
  }
  if(v)v.revision++
  return {}
 }
}
