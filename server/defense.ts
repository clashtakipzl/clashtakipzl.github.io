// Validate the app session and roles inside la_defense for every request, including image reads.
const originSet=new Set(['https://clashtakipzl.github.io','https://goko1433.github.io'])
const base=Deno.env.get('SUPABASE_URL')!
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default
const published=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')||''
 if(!originSet.has(origin))return new Response(null,{status:403})
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'apikey, content-type, x-arena','Access-Control-Allow-Methods':'OPTIONS, POST','Vary':'Origin','Cache-Control':'no-store'}
 const send=(obj:unknown,status=200)=>Response.json(obj,{status,headers})
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST'||!published||req.headers.get('apikey')!==published)return send({error:'denied'},403)
 const session=req.headers.get('x-arena')||''
 if(!/^[a-f0-9]{64}$/.test(session))return send({error:'expired'},401)
 try{
  const raw=await req.text()
  if(raw.length>322000)return send({error:'bad_input'},400)
  const {op,group,tag,season,link,revision,photo}=JSON.parse(raw)
  if(!['list','save','remove','get'].includes(op)||[group,tag,season,link,revision,photo].some(x=>x!=null&&typeof x!=='string'))return send({error:'bad_input'},400)
  const result=await fetch(base+'/rest/v1/rpc/la_defense',{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({req:{session,op,group,tag,season,link,revision,photo}}),signal:AbortSignal.timeout(14000)})
  return result.ok?send(await result.json()):send({error:'unavailable'},503)
 }catch{return send({error:'unavailable'},503)}
})
