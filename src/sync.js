// Never treat a change notification as a patient record. Re-read through the desk RPC.
export function watchDesk(client,{changed,status,lock},interval=30000){
 let active=true,connected=false,version=-1,timer,sequence=0
 function pulse(n){
  if(!active||!Number.isSafeInteger(n)||n<=version)return
  version=n
  clearTimeout(timer)
  timer=setTimeout(()=>{if(active)changed()},250)
 }
 async function probe(){
  const ticket=++sequence
  try{
   if(!navigator.onLine)throw Error()
   const {data,error}=await client.from('city_clock').select('version').eq('id',1).abortSignal(AbortSignal.timeout(8000)).maybeSingle()
   if(!active||sequence!==ticket)return
   if(error){if(['PGRST301','PGRST303','42501'].includes(error.code))return lock();throw error}
   if(!data)return lock()
   status(connected?'Live sync':'Polling · 30s')
   pulse(data.version)
  }catch{if(active&&ticket===sequence)status('Offline · data may be stale')}
 }
 const channel=client.channel('clinic-clock')
 .on('postgres_changes',{event:'UPDATE',schema:'public',table:'city_clock'},event=>pulse(event.new.version))
 .subscribe(s=>{if(!active)return;connected=s==='SUBSCRIBED';probe()})
 const visible=()=>{if(!document.hidden)probe()}
 const offline=()=>{sequence++;status('Offline · data may be stale')}
 window.addEventListener('online',probe);window.addEventListener('offline',offline)
 document.addEventListener('visibilitychange',visible)
 const check=setInterval(probe,interval)
 probe()
 return ()=>{active=false;clearTimeout(timer);clearInterval(check);client.removeChannel(channel)
 window.removeEventListener('online',probe);window.removeEventListener('offline',offline);document.removeEventListener('visibilitychange',visible)}
}
