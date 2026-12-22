export async function rpc(fn,body){
 const env=Deno.env
 const keys=JSON.parse(env.get('SUPABASE_SECRET_KEYS')||'{}')
 const key=keys.default||Object.values(keys)[0]||env.get('SUPABASE_SERVICE_ROLE_KEY')
 const r=await fetch(env.get('SUPABASE_URL')+'/rest/v1/rpc/'+fn,{
  method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)})
 if(!r.ok)throw Error('Storage error '+r.status)
 return r.json()
}
