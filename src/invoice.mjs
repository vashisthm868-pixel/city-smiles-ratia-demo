export const clinicPhone = '+91 99916 27080'
export const invoiceId = a => 'CS-' + a.id.replace(/-/g,'').slice(0,10).toUpperCase()
export const balance = a => Math.max(0,Math.round((a.fee-a.paid)*100)/100)
export const dueDate = a => a.due || a.date
export const needsReminder = (a,date) => balance(a)>0 && dueDate(a)<=date && !['Cancelled','No show'].includes(a.status)
const fmt = d => new Date(d+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const amount = n => '₹'+Number(n).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})
export function billingText(a,remind){
 const due=balance(a)
 if(remind&&!due)return ''
 return 'City Smiles Dental Clinic, Ratia · DEMO\n'+
 (remind?'Payment reminder for ':'Invoice ')+invoiceId(a)+' · '+fmt(a.date)+'\n'+
 (remind?'':'Total '+amount(a.fee)+' · Paid '+amount(a.paid)+'\n')+
 (due?'Balance '+amount(due)+' due '+fmt(dueDate(a))+'.':'Paid in full. Thank you.')+
 '\nClinic contact '+clinicPhone+'\nSample only. No payment is requested.'
}
// Render once for both A4 printing and the downloadable PDF, including local scripts.
export function invoiceCanvas(a){
 const c=document.createElement('canvas')
 c.width=1785;c.height=2526
 const ctx=c.getContext('2d')
 ctx.scale(3,3)
 const green='#224d40',muted='#516961',ink='#142d26',pale='#eaf4ee'
 function box(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 function text(value,x,y,size=12,bold=false,color=ink,align='left',width=500){
  ctx.fillStyle=color;ctx.textAlign=align;ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif'
  ctx.fillText(String(value),x,y,width)
 }
 const right=(t,y,size=12,color=ink)=>text(t,551,y,size,true,color,'right',220)
 const rule=y=>box(44,y,507,1,'#d3e1db')
 box(0,0,595,842,'white');box(0,0,595,9,green)
 text('City Smiles',44,66,26,true,green)
 text('DENTAL CLINIC   /   RATIA',45,86,10,true,muted)
 right('INVOICE',63,19,green);right(invoiceId(a),86)
 text('Tohana Road, opposite Sethi Sweet, Ratia, Haryana 125051',44,121,11,false,muted)
 right(clinicPhone,121,11)
 rule(140)
 text('BILLED TO',44,177,10,true,muted);right('VISIT DATE',177,10,muted)
 text(a.name,44,202,16,true,ink,'left',324);right(fmt(a.date),202,13)
 text('Dentist · '+a.doctor,44,226,11,false,muted,'left',320)
 right(balance(a)?'Due '+fmt(dueDate(a)):'Paid in full',226,11,green)
 box(44,263,507,36,green);text('SERVICE',57,286,10,true,'white');text('AMOUNT (INR)',538,286,10,true,'white','right')
 text(a.service,57,335,13,true,ink,'left',330);text("INR "+amount(a.fee).slice(1),538,335,13,true,ink,'right')
 rule(360)
 text('Invoice total',300,396);right("INR "+amount(a.fee).slice(1),396)
 text('Paid'+(a.method&&a.paid?' · '+a.method:''),300,426);right("INR "+amount(a.paid).slice(1),426)
 box(44,451,507,59,pale);text('Balance due',58,487,15,true,green);text("INR "+amount(balance(a)).slice(1),538,487,20,true,green,'right')
 text('For billing queries, call '+clinicPhone+' and quote '+invoiceId(a)+'.',44,556,11,false,muted)
 rule(730);text('SAMPLE INVOICE',44,760,11,true,green)
 text('For demonstration only. No payment is requested.',44,781,11,false,muted)
 right('1 / 1',781,10,muted)
 return c
}
// Single-page PDF with a high-resolution JPEG XObject. Offsets count bytes.
export function pdfBytes(jpeg,width,height){
 const enc=new TextEncoder(), parts=[],offsets=[0];let length=0
 function add(value){const bytes=typeof value==='string'?enc.encode(value):value;parts.push(bytes);length+=bytes.length}
 function obj(n,s){offsets[n]=length;add(n+' 0 obj\n'+s+'\nendobj\n')}
 add('%PDF-1.4\n')
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
 obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>')
 offsets[4]=length
 add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n')
 add(jpeg);add('\nendstream\nendobj\n')
 const stream='q 595 0 0 842 0 0 cm /Im Do Q\n'
 obj(5,'<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream')
 const xref=length
 add('xref\n0 6\n0000000000 65535 f \n')
 offsets.slice(1).forEach(n=>add(String(n).padStart(10,'0')+' 00000 n \n'))
 add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
 const out=new Uint8Array(length);let i=0;for(const p of parts){out.set(p,i);i+=p.length}return out
}
export function invoiceFile(a){
 const c=invoiceCanvas(a)
 const img=Uint8Array.from(atob(c.toDataURL('image/jpeg',0.94).split(',')[1]),ch=>ch.charCodeAt(0))
 return new File([pdfBytes(img,c.width,c.height)],invoiceId(a)+'.pdf',{type:'application/pdf'})
}
