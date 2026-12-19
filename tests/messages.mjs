import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {createHmac} from 'node:crypto'
import {dispatch,validSignature,template,sender,pdf} from '../server/clinic.mjs'
import handler from '../server/desk.mjs'
import {PDFDocument} from 'pdf-lib'
const env=process.env
env.CLINIC_ENABLED='false'
const response={setHeader(){},status(s){this.code=s;return this},json(v){this.data=v}}
await handler({method:'POST',headers:{}},response)
assert.equal(response.code,503)
Object.assign(env,{WA_ENABLED:'true',WA_TOKEN:'mock',WA_VERSION:'mock',WA_PHONE_ID:'mock',WA_VERIFY_TOKEN:'mock',META_APP_SECRET:'mock',STAFF_ALERT_PHONE:'919000000011'})
const bytes=Buffer.from('sample')
assert(!validSignature(bytes,'sha256=wrong'))
assert(validSignature(bytes,'sha256='+createHmac('sha256','mock').update(bytes).digest('hex')))
const v={patient:'Example Patient',number:12,phone:'919000000000',slot:'2026-12-22T05:30:00Z',due:'2026-12-24',fee:5000,paid:3000,bill_rev:1}
const file=await pdf(v)
assert.equal((await PDFDocument.load(file)).getPageCount(),1)
if(process.env.PDF_SAMPLE)writeFileSync(process.env.PDF_SAMPLE,file)
let claimed=0
await assert.rejects(dispatch(async()=>{claimed++},async()=>({display_phone_number:'another'})),/mismatch/)
assert.equal(claimed,0)
for(const kind of ['staff_alert','request','confirmation','rescheduled','cancelled','tomorrow','invoice','receipt','due','overdue']){
 const bill=['invoice','receipt','due','overdue'].includes(kind)
 const job={id:1,visit:kind==='receipt'?{...v,paid:v.fee}:v,kind}
 let result,media=false,sent
 const mock=async(op,p)=>{if(op==='claim')return job;if(op==='current')return true;if(op==='finish')result=p}
 const graph=async(path,body)=>{
  if(path.startsWith('?'))return {display_phone_number:'+91 99916 27080'}
  if(path==='/media'){media=true;assert.equal(body.get('file').type,'application/pdf');return {id:'file-id'}}
  assert.equal(path,'/messages');sent=JSON.parse(body);return {messages:[{id:'mock-id'}]}
 }
 assert.equal(await dispatch(mock,graph,1),1)
 assert.equal(media,bill);assert.equal(result.state,'accepted')
 assert.equal(sent.to,kind==='staff_alert'?env.STAFF_ALERT_PHONE:v.phone)
 assert.equal(sent.template.name,'city_smiles_'+kind)
 assert(!JSON.stringify(sent).includes(v.patient))
 if(bill)assert.equal(sent.template.components[0].parameters[0].document.id,'file-id')
 else assert.equal(sent.template.components[0].parameters[1].text,'11:00 AM IST')
}
assert.equal(sender,'919991627080')
console.log('Sender, PDF, template, routing and webhook checks passed')
