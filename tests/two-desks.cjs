// Local integration test only. Uses a throwaway database, two separate browser contexts
// and an EventSource transport fixture instead of Supabase authentication and WebSockets.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
const {PGlite}=require('@electric-sql/pglite')
const read=p=>fs.readFileSync(p,'utf8')
async function main(){
 const db=new PGlite()
 const sql=name=>read('supabase/'+name+'.sql')
 const fixture=read('tests/practice.mjs').split('const sql=name=>')[1].split('await db.exec(\x60')[1].split('\x60)')[0]
 await db.exec(fixture)
 for(const code of [sql('clinic'),sql('access').split('create extension')[0],sql('practice'),sql('sync').split('alter publication')[0]])await db.exec(code)
 await db.exec("insert into city_smiles.staff_access(email,staff_role,account,display_name,registration) values ('staff@demo.invalid','owner',auth.uid(),'Demo','DEMO');set role authenticated;set test.aal='aal2'")
 const clients=new Set()
 const query=async (op,p)=>(await db.query('select public.city_desk($1,$2) as v',[op,JSON.stringify(p)])).rows[0].v
 const version=async()=>Number((await db.query('select version from public.city_clock')).rows[0]?.version)
 let latest=await version()
 const clientMock=`
 const makeClient=()=>{
  let signal,stream
  const query={select:()=>query,eq:()=>query,abortSignal:()=>query,maybeSingle:async()=>({data:await fetch('/clock').then(r=>r.json())})}
  const ch={on:(type,filter,cb)=>{signal=cb;return ch},subscribe:cb=>{
   stream=new EventSource('/events')
   stream.onopen=()=>cb('SUBSCRIBED')
   stream.onmessage=e=>signal({new:{version:Number(e.data)}})
   stream.onerror=()=>cb('CHANNEL_ERROR')
   return ch}}
  return {from:()=>query,channel:()=>ch,removeChannel:()=>stream.close(),
   rpc:async(name,x)=>name==='city_health'?{data:{}}:fetch('/rpc',{method:'POST',body:JSON.stringify(x)}).then(r=>r.json())}
 }
 const supa=makeClient()
 `
 const source=read('src/practice.jsx').replace(/^const supa=.*$/m,clientMock)
 .replace('if(demo)call(\'me\').then(enter)',"call('me').then(enter)")
 const js=require('esbuild').buildSync({stdin:{contents:source,resolveDir:process.cwd()+'/src',loader:'jsx'},bundle:true,jsx:'automatic',write:false}).outputFiles[0].text
 const server=require('node:http').createServer(async(req,res)=>{
  const url=req.url.split('?')[0]
  const json=x=>{res.setHeader('content-type','application/json');res.end(JSON.stringify(x))}
  if(url==='/events'){
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'})
   res.write(': connected\n\n');clients.add(res);req.on('close',()=>clients.delete(res));return
  }
  if(url==='/clock')return json({version:await version()})
  if(url==='/rpc'){
   let raw='';for await (const part of req)raw+=part
   try{const {op,p}=JSON.parse(raw);const data=await query(op,p)
    const v=await version()
    if(v>latest){latest=v;for(const c of clients)c.write('data: '+v+'\n\n')}
    return json({data})
   }catch(e){return json({error:{message:e.message,code:e.code}})}
  }
  if(url==='/practice.js'){res.setHeader('content-type','text/javascript');return res.end(js)}
  if(['/staff.html','/practice.css','/tooth.svg'].includes(url)){
   res.setHeader('content-type',url.endsWith('.css')?'text/css':url.endsWith('.svg')?'image/svg+xml':'text/html')
   return res.end(read('docs'+url))
  }
  res.writeHead(404);res.end()
 }).listen(0,'127.0.0.1')
 let b
 try{
  b=await chromium.launch({executablePath:process.env.TEST_CHROME||undefined,args:['--no-sandbox','--disable-gpu']})
  const a=await b.newPage(),d=await b.newPage()
  const errors=[]
  for(const page of [a,d]){
   page.on('pageerror',e=>errors.push(e.message))
   page.setDefaultTimeout(6000)
   await page.goto('http://127.0.0.1:'+server.address().port+'/staff.html')
   await page.getByText('Live sync',{exact:true}).waitFor()
  }
  const click=(page,label)=>page.getByRole('button',{name:label,exact:true}).first().click()
  await click(a,'New patient')
  await a.fill('[name=name]','Sample Example')
  await a.fill('[name=phone]','9000000000')
  const start=Date.now()
  await click(a,'Register patient')
  await d.getByText('Sample Example').click()
  console.log('New patient visible on second browser in',Date.now()-start,'ms')
  await d.fill('[name=allergies]','Draft B')
  await a.fill('[name=allergies]','Saved by A')
  await click(a,'Save history')
  await d.getByText(/Your draft is preserved/).waitFor()
  assert.equal(await d.inputValue('[name=allergies]'),'Draft B')
  await click(d,'Save history')
  await d.getByText('Reload patient before editing').waitFor()
  assert.equal((await query('patient',{pid:(await query('search',{}))[0].id})).allergies,'Saved by A')
  d.once('dialog',x=>x.accept());await click(d,'Reload latest')
  await d.getByText('Allergies · Saved by A',{exact:true}).waitFor()
  await d.context().setOffline(true)
  await d.getByText(/Offline · data/).waitFor()
  await d.fill('[name=allergies]','offline')
  await click(d,'Save history')
  await d.getByText(/Keep this form open/).waitFor()
  await d.context().setOffline(false)
  await d.getByText(/Live sync|Polling · 30s/).first().waitFor()
  assert.equal(await d.inputValue('[name=allergies]'),'offline')
  assert.deepEqual(errors,[])
  console.log('Draft preservation, stale-write refusal, offline block and reconnect passed')
 }finally{await b?.close();for(const s of clients)s.end();server.close();await db.close()}
}
main().catch(e=>{console.error(e.message);process.exit(1)})
