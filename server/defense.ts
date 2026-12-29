// Validate the app session and roles inside la_defense for every request, including image reads.
const originSet=new Set(['https://clashtakipzl.github.io','https://goko1433.github.io'])
const base=Deno.env.get('SUPABASE_URL')!
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default
const published=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default
// Recheck public ClashCodes category pages on demand. No player identifiers leave LigArena.
const cache=new Map<number,{until:number,task:Promise<any>}>()
const originHost='https://clashcodes.com/'
function category(slug:string){
 return /dragon|anti-air|anti-edrag|lavaloon/.test(slug)?'air':/thrower|root-rider|bowler|anti-ground|titan/.test(slug)?'ground':'mixed'
}
async function page(url:string){
 const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(4500),headers:{Accept:'text/html'}})
 if(!r.ok||!r.headers.get('content-type')?.includes('text/html'))throw Error('missing')
 return (await r.text()).slice(0,700000).replace(/&(?:amp|#038|#38);/g,'&')
}
async function collectCatalog(th:number){
 const html=await page(originHost+'bases/th'+th)
 const slugs=Array.from(new Set([...html.matchAll(/href="https:\/\/clashcodes\.com\/([a-z0-9-]{5,155})"/g)].map(m=>m[1])))
 .filter(slug=>new RegExp('(?:^|-)th'+th+'(?:-|[a-z]|$)').test(slug)&&/legends?|ranked|war-|anti-|dragon|thrower/.test(slug)&&!/obstacle|progress|troll|farm/.test(slug))
 const shortlist=Array.from(new Set(['air','ground','mixed'].flatMap(type=>slugs.filter(s=>category(s)===type).slice(0,1)).concat(slugs.slice(0,2)))).slice(0,4)
 const result=await Promise.all(shortlist.map(async slug=>{
  try{
   const source=originHost+slug,article=await page(source)
   const urls=Array.from(new Set(article.match(/https:\/\/link\.clashofclans\.com\/(?:[a-zA-Z-]{2,8}\/?)?\?action=OpenLayout&id=TH[0-9]{1,2}%3A(?:HV|WB)%3A[A-Za-z0-9_-]{16,100}/g)||[]))
   return urls.filter(url=>url.includes('id=TH'+th+'%3A')).slice(0,5).map(link=>({link,source,type:category(slug),th}))
  }catch{return []}
 }))
 const items=result.flat()
 return {items,checked:Date.now()}
}
function catalog(th:number){
 const previous=cache.get(th)
 if(previous&&previous.until>Date.now())return previous.task
 const task=collectCatalog(th).catch(()=>({items:[],checked:Date.now()}))
 cache.set(th,{until:Date.now()+6*3600000,task})
 task.then(x=>{if(!x.items.length)cache.delete(th)})
 return task
}
async function research(p:unknown){
 const result=await fetch(base+'/rest/v1/rpc/la_research',{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({p}),signal:AbortSignal.timeout(4000)})
 if(!result.ok)throw Error('research')
 return await result.json()
}
async function current(th:number){
 if(th===18||th===19){
  const saved=await research({op:'read',th}).catch(()=>null)
  if(saved?.items?.length&&saved.checked>Date.now()-7*3600000)return saved
  const live=await catalog(th)
  if(live.items.length||!saved?.items?.length)return live
  return saved
 }
 return await catalog(th)
}
async function scheduled(req:Request){
 try{
  const {ticket}=await req.json()
  if(!/^[a-f0-9-]{36}$/.test(ticket))return new Response(null,{status:403})
  const {th}=await research({op:'claim',ticket})
  if(th!==18&&th!==19)return new Response(null,{status:403})
  const data=await collectCatalog(th)
  const recorded=await research({op:'record',th,items:data.items})
  return Response.json({th,count:recorded.found})
 }catch{return new Response(null,{status:503})}
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')||''
 if(!origin&&req.method==='POST'&&req.headers.get('x-research')==='scheduled')return scheduled(req)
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
  const payload=JSON.parse(raw)
  const {group,tag,season,link,revision,photo,th}=payload
  const browse=payload.op==='catalog',op=browse?'list':payload.op
  if(browse&&(!Number.isInteger(th)||th<4||th>19))return send({error:'bad_input'},400)
  if(!['list','save','remove','get'].includes(op)||[group,tag,season,link,revision,photo].some(x=>x!=null&&typeof x!=='string'))return send({error:'bad_input'},400)
  const result=await fetch(base+'/rest/v1/rpc/la_defense',{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({req:{session,op,group,tag,season,link,revision,photo}}),signal:AbortSignal.timeout(14000)})
  if(!result.ok)return send({error:'unavailable'},503)
  const data=await result.json()
  if(browse&&!data.error&&Array.isArray(data.items))return send(await current(th))
  return send(data)
 }catch{return send({error:'unavailable'},503)}
})
