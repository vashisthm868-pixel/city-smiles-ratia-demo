import {PGlite} from '@electric-sql/pglite'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dispatch,env} from '../server/clinic.mjs'
const db=new PGlite()
await db.exec("create role anon;create role authenticated;create role service_role;")
await db.exec(readFileSync('supabase/clinic.sql','utf8').replace('clock_timestamp()', "current_setting('test.clock')::timestamptz"))
const clock=async d=>db.exec("set test.clock='2027-01-"+d+"+05:30'")
const act=async(op,p={})=>(await db.query("select public.city_action($1,$2) as v",[op,JSON.stringify(p)])).rows[0].v
Object.assign(env,{WA_ENABLED:'true',WA_TOKEN:'mock',WA_VERSION:'mock',WA_PHONE_ID:'mock',WA_VERIFY_TOKEN:'mock',META_APP_SECRET:'mock'})
const out=[]
let attachments=0
async function graph(path,body){
 if(path.startsWith('?'))return {display_phone_number:'+91 99916 27080'}
 if(path==='/media'){
  assert.equal((await body.get('file').text()).slice(0,4),'%PDF')
  return {id:'pdf'+(++attachments)}
 }
 const {template:t}=JSON.parse(body)
 if(['invoice','receipt','due','overdue'].includes(t.name.slice(12)))assert.equal(t.components[0].parameters[0].document.id,'pdf'+attachments)
 out.push(t.name.slice(12))
 return {messages:[{id:'message'+out.length}]}
}
async function check(...expected){
 await dispatch(act,graph,12)
 assert.deepEqual(out.splice(0),expected)
}
await clock('04 09:00')
const sample={name:'Example',dentist:'Dr. Malika',phone:'919000000000',source:'staff',date:'2027-01-05',time:'11:00',consent:true}
let v=await act('create',sample)
const update=async(op,p)=>v=await act(op,{id:v.id,revision:v.revision,...p})
await check('confirmation')
await clock('04 11:00');await check('tomorrow')
await clock('05 12:00')
const bill={fee:4500,paid:400,due:'2027-01-07'}
await update('bill',bill)
await assert.rejects(update('follow',{follow:'2027-01-05'}))
await update('follow',{follow:'2027-01-12'})
await check('invoice')
await clock('07 09:59');await check()
await clock('07 10:00');await check('due');await check()
await clock('08 14:00');await update('bill',{...bill,paid:2000});await check('invoice')
await clock('10 10:00');await check('overdue')
await update('bill',{...bill,paid:4500});await check('receipt')
assert.equal(attachments,5)
assert.equal((await act('list',{view:'follow'}))[0].payments.length,3)
await clock('12 10:00');await check('followup');await check()
await update('follow',{follow:'2027-01-15'})
await update('follow',{follow:null})
await clock('15 10:00');await check()
await update('follow',{follow:'2027-01-16'})
const b=await act('create',{...sample,date:'2027-01-18'})
await check('confirmation')
await clock('16 10:00');await check()
await clock('19 11:00')
assert.equal((await act('list',{view:'missed'})).length,1)
await check()
v=b
await update('bill',{...bill,due:'2027-01-20'})
await check('invoice')
await clock('20 10:00')
const sending=await act('claim')
assert.equal(sending.kind,'due')
await update('bill',{...bill,due:'2027-01-20',paid:4500})
assert.equal(await act('current',sending),false)
await act('finish',{id:sending.id,state:'void'})
await dispatch(act,async path=>{if(path.startsWith('?'))return graph(path);throw Error('upload failed')})
const issues=await act('list',{view:'review'})
assert.equal(issues.length,1)
await act('reviewed',{id:v.id,job:issues[0].messages.find(m=>m.state==='review').id})
assert.equal((await act('list',{view:'review'})).length,0)
await clock('23 10:00');await check()
await db.close()
console.log('Scheduled dispatch, PDF, partial payment, suppression and review tests passed')
