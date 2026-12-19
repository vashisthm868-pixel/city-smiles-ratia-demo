import {balance,billingText,needsReminder,invoiceId} from './src/invoice.mjs'
import assert from 'node:assert/strict'
const a={id:'demo0',name:'Aarav Sharma',service:'Root canal',doctor:'Dr. Malika',date:'2026-12-19',fee:4500,paid:4000,method:'UPI',status:'Completed',due:'2026-12-20'}
assert.equal(balance(a),500)
assert(!needsReminder(a,'2026-12-19'))
assert(needsReminder(a,'2026-12-20'))
assert(needsReminder(a,'2026-12-21'))
assert(!needsReminder({...a,status:'Cancelled'},'2026-12-21'))
assert(!needsReminder({...a,paid:4500},'2026-12-21'))
assert.equal(billingText({...a,paid:4500},true),'')
const text=billingText(a,true)
for(const word of ['₹500.00','20 Dec 2026','+91 99916 27080',invoiceId(a)])assert(text.includes(word))
for(const word of [a.name,a.service,a.doctor]) assert(!text.includes(word))
console.log('Billing tests passed')
