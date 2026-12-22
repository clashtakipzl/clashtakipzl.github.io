// Browser clients never receive the service key, clash token or stored password verifiers.
const base=Deno.env.get('SUPABASE_URL')!
const origins=new Set(['https://goko1433.github.io','https://clashtakipzl.github.io'])
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default
const relay=Deno.env.get('COC_ROYALEAPI_TOKEN')||Deno.env.get('coc_royaleapi_token')
const token=(relay||Deno.env.get('COC_TOKEN')||'').trim().replace(/^Bearer\s+/i,'')
const apiHost=relay?'https://cocproxy.royaleapi.dev':'https://api.clashofclans.com'
type Row=Record<string,any>
const valid=(t:unknown)=>typeof t==='string'&&/^#[0289PYLQGRJCUV]{3,15}$/.test(t)
const enc=encodeURIComponent
async function db(req:Row){
 const res=await fetch(base+'/rest/v1/rpc/'+(['login','signup','pulse','unlock','lock','resume','recover','change','plus'].includes(req.action)?'la_portal':'la_request'),{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({req}),signal:AbortSignal.timeout(12000)})
 if(!res.ok){console.error('rpc',res.status,(await res.json().catch(()=>({}))).code);throw Error('storage')}
 return await res.json()
}
const memo=new Map<string,{until:number,data:Row}>()
async function api(path:string,life=45):Promise<Row>{
 const cached=memo.get(path)
 if(cached&&cached.until>Date.now())return cached.data
 try{
  const r=await fetch(apiHost+'/v1/'+path,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},signal:AbortSignal.timeout(8500),redirect:'error'})
  if(!r.ok)return {err:r.status}
  const data=await r.json()
  if(memo.size>85)memo.clear()
  memo.set(path,{until:Date.now()+life*1000,data})
  return data
 }catch{return {err:503}}
}
function summary(c:Row={}){
 return {name:c.name,tag:c.tag,stars:c.stars,damage:c.destructionPercentage,used:c.attacks}
}
function war(w:Row,t:string,round=0,season=''){
 if(!w.endTime||![w.clan?.tag,w.opponent?.tag].includes(t))return null
 const [c,o]=w.clan?.tag===t?[w.clan,w.opponent]:[w.opponent,w.clan]
 if(!c?.members?.length||!o?.members?.length)return null
 const player=(m:Row)=>({name:m.name,tag:m.tag,th:m.townhallLevel??m.townHallLevel,pos:m.mapPosition,
  attacks:(m.attacks||[]).map((x:Row)=>({target:x.defenderTag,stars:x.stars,pct:x.destructionPercentage,order:x.order,seconds:x.duration}))})
 return {id:w.endTime+'_'+o.tag,start:w.startTime,end:w.endTime,state:w.state,round,season,
  type:round||w.isLeagueWar||w.type==='cwl'?'cwl':'war',size:w.teamSize,max:w.attacksPerMember??(round?1:2),
  us:summary(c),them:summary(o),players:c.members.map(player),enemies:o.members.map(player)}
}
const seasonKey=(id:string)=>id?.replace(/^(\d{4}-\d{2})-01$/,'$1')
function cleanMatch(m:Row){
 return m.players.length===m.size&&m.enemies.length===m.size&&[...m.players,...m.enemies].every(p=>valid(p.tag)&&Array.isArray(p.attacks)&&p.attacks.every((a:Row)=>Number.isInteger(a.stars)&&a.stars>=0&&a.stars<=3&&Number.isFinite(a.pct)&&a.pct>=0&&a.pct<=100))
}
async function archived(path:string):Promise<Row|null>{
 try{
  const r=await fetch('https://api.clashk.ing/'+path,{redirect:'error',signal:AbortSignal.timeout(15000)})
  if(r.ok)return await r.json()
 }catch{}
 return null
}
async function clan(req:Row){
 const t=req.tag,path='clans/'+enc(t)
 const permit=await db({...req,action:'permit'})
 if(!permit.ok)return permit
 if(req.action==='season'){
  const info=await api(path)
  if(info.tag!==t||!info.isWarLogPublic)return {error:'private'}
  if(!/^\d{4}-(0[1-9]|1[0-2])(-[0-3]\d)?$/.test(req.season))return {error:'invalid'}
  try{
   const g=await archived('v2/cwl/'+enc(t)+'/group?season='+req.season)
   if(!g?.clans?.some((c:Row)=>c.tag===t)||seasonKey(g.season)!==req.season)return {error:'noRound'}
   const matches:Row[]=[],results:Row[]=[]
   for(const [i,round] of g.rounds.entries()){
    for(const w of round.warTags||[]){
     if(!w.clan||!w.opponent||!valid(w.clan.tag)||!valid(w.opponent.tag))continue
     const m=war(w,t,i+1,req.season)
     if(m&&cleanMatch(m))matches.push({...m,archive:true})
     if(w.state==='warEnded')results.push({day:i+1,a:summary(w.clan),b:summary(w.opponent)})
    }
   }
   return {matches,results,count:g.clans.length,days:g.rounds.length,league:g.warLeague?.name}
  }catch{return {error:'past'}}
 }

 if(req.action==='past'){
  const info=await api(path)
  if(info.tag!==t||!info.isWarLogPublic)return {error:'private'}
  // Only public clan tags, no player credentials, API keys or member identifiers are sent.
  try{
   const [past,seasons]=await Promise.all([archived('war/'+enc(t)+'/previous?limit=32'),archived('v2/cwl/'+enc(t)+'/seasons?limit=12')])
   if(!past&&!seasons)return {error:'past'}
   const rows=past?.items||[],matches:Row[]=[]
   for(const w of rows.slice(0,32)){
    if(w.state!=='warEnded'||!/^\d{8}T\d{6}\.\d{3}Z$/.test(w.endTime))continue
    const league=valid(w.tag)||valid(w.warTag)
    const m=war(w,t,0,league?w.endTime.slice(0,4)+'-'+w.endTime.slice(4,6):'')
    if(!m||m.players.length!==m.size||m.enemies.length!==m.size)continue
    if(!cleanMatch(m))continue
    matches.push({...m,type:league?'cwl':'war',max:league?1:m.max,archive:true})
   }
   return {matches,seasons:(seasons?.items||[]).map((x:Row)=>({season:seasonKey(x.season),state:x.state,league:x.warLeague?.name,rank:x.rank,stars:x.stars,rounds:x.rounds,size:x.warSize}))}
  }catch{return {error:'past'}}
 }
 if(req.action==='round'){
  const g=await api(path+'/currentwar/leaguegroup',45)
  const i=req.round-1, tags=g.rounds?.[i]?.warTags?.filter(valid).slice(0,5)||[]
  if(!tags.length||g.season!==req.season)return {error:'noRound'}
  let match=null
  for(let j=0;j<tags.length&&!match;j+=2){
   const wars=await Promise.all(tags.slice(j,j+2).map((id:string)=>api('clanwarleagues/wars/'+enc(id),10)))
   for(const w of wars){match=war(w,t,i+1,g.season);if(match)break}
  }
  if(!match)return {error:'noRound'}
  const out=await db({...req,action:'archive',wars:[match]})
  return out.error?out:{match}
 }
 const [c,w,g,log]=await Promise.all([api(path),api(path+'/currentwar',10),api(path+'/currentwar/leaguegroup',45),api(path+'/warlog?limit=40',45)])
 if(c.tag!==t)return {error:c.err===404?'missing':c.err===429?'slow':'clash'}
 const current=war(w,t), group=g.clans?.find((v:Row)=>v.tag===t)
 const out=await db({...req,action:'archive',wars:current?[current]:[]})
 if(out.error)return out
 const member=(v:Row)=>({name:v.name,tag:v.tag,th:v.townHallLevel??v.townhallLevel,role:v.role,level:v.expLevel,donations:v.donations})
 const rounds=(g.rounds||[]).map((r:Row,i:number)=>({day:i+1,ready:r.warTags.some(valid)}))
 return {...out,clan:{name:c.name,tag:t,level:c.clanLevel,league:c.warLeague?.name,wins:c.warWins,losses:c.warLosses,draws:c.warTies,
 streak:c.warWinStreak,members:(c.memberList||[]).map(member),roster:(group?.members||[]).map(member)},
 current:current?.id,state:w.state,warError:w.err,leagueError:g.err,logError:log.err,season:g.season,rounds,
 log:(log.items||[]).map((x:Row)=>({end:x.endTime,result:x.result,size:x.teamSize,us:summary(x.clan),them:summary(x.opponent),league:!x.opponent?.tag||x.isLeagueWar}))}
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('origin')||''
 if(!origins.has(origin))return Response.json({error:'denied'},{status:403,headers:{'Cache-Control':'no-store','Vary':'Origin'}})
 const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'apikey, content-type, x-arena','Access-Control-Allow-Methods':'OPTIONS, POST','Access-Control-Max-Age':'3600','Cache-Control':'no-store','Vary':'Origin'}
 const send=(body:Row,status=200)=>Response.json(body,{status,headers:cors})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
 const published=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default
 if(req.method!=='POST'||!published||req.headers.get('apikey')!==published)return send({error:'denied'},403)
 try{
  const raw=await req.text()
  if(raw.length>12000)return send({error:'invalid'})
  const b=JSON.parse(raw),action=b.action
  if(!['plus','login','signup','recover','resume','change','logout','pulse','members','preferences','signout_member','unlock','lock','block','rotate','clan','past','season','round','save','history'].includes(action))return send({error:'invalid'})
  const session=req.headers.get('x-arena')||''
  if(!['login','signup','recover'].includes(action)&&!/^[a-f0-9]{64}$/.test(session))return send({error:'expired'})
  const addr=req.headers.get('x-forwarded-for')?.split(',')[0]||'shared'
  const ip=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(addr+key)))).slice(0,16).join('-')
  const payload:Row={action,session,ip}
  for(const k of ['email','name','password','code','current','id','tag','season']){
   if(b[k]!==undefined){if(typeof b[k]!=='string'||b[k].length>200)return send({error:'invalid'});payload[k]=b[k]}
  }
  if(action==='plus'){
   const o=b.op
   if(typeof o!=='string'||o.length>24)return send({error:'bad_input'})
   const body:Row={action,op:o,ip,session,origin}
   for(const [field,max] of Object.entries({id:36,iban:50,recipient:100,link:320,text:800,tag:16})){
    if(b[field]!==undefined){
     if(typeof b[field]!=='string'||b[field].length>max)return send({error:'bad_input'})
     body[field]=b[field]
    }
   }
   if(Number.isInteger(b.tier))body.tier=b.tier
   if(Number.isInteger(b.th))body.th=b.th
   body.confirmed=b.confirmed===true
   const saved=await db(body)
   if(o!=='village'||saved.error||!valid(b.tag))return send(saved)
   const player=await api('players/'+enc(b.tag),45)
   if(player.tag!==b.tag)return send(saved.items?.length?{...saved,stale:true}:{error:'clash'})
   const snapshot:Row={tag:player.tag,name:player.name,th:player.townHallLevel,at:Date.now(),units:[]}
   for(const kind of ['heroes','heroEquipment','troops','spells']){
    for(const row of player[kind]||[]){
     if(row.village&&row.village!=='home'||typeof row.name!=='string'||!Number.isInteger(row.level)||!Number.isInteger(row.maxLevel)||row.maxLevel<1)continue
     snapshot.units.push({kind,name:row.name,level:row.level,max:row.maxLevel,equipped:kind==='heroes'?(row.equipment||[]).map((e:Row)=>e.name):undefined})
    }
   }
   if(!snapshot.units.length)return send({error:'clash'})
   return send(await db({...body,snapshot}))
  }
  if(action==='preferences'){
   const p=b.prefs
   if(!p||![0,10,15,30,60].includes(p.interval)||!Array.isArray(p.favs)||!Array.isArray(p.recent)||
    p.favs.length>50||p.recent.length>6||!(p.player===''||valid(p.player))||!(p.clan===''||valid(p.clan)))return send({error:'invalid'})
   const clean=(rows:Row[])=>rows.map(x=>({tag:x.tag,name:x.name.slice(0,48)}))
   if(![...p.favs,...p.recent].every(x=>x&&valid(x.tag)&&typeof x.name==='string'))return send({error:'invalid'})
   payload.prefs={player:p.player,clan:p.clan,interval:p.interval,favs:clean(p.favs),recent:clean(p.recent)}
  }
  if(action==='signout_member'&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(b.id))return send({error:'invalid'})
  if(action==='block'){
   if(typeof b.blocked!=='boolean'||!/^[0-9a-f-]{36}$/.test(b.id))return send({error:'invalid'})
   payload.blocked=b.blocked
  }
  if(action==='pulse')payload.active=b.active!==false
  if(['clan','past','season','round','save','history'].includes(action)){
   if(!valid(b.tag))return send({error:'invalid'})
   if(action==='round'){
    if(!Number.isInteger(b.round)||b.round<1||b.round>15)return send({error:'invalid'})
    payload.round=b.round
   }
   if(action==='clan'||action==='past'||action==='season'||action==='round')return send(await clan(payload))
   if(action==='save'){
    const p=b.plan
    if(!p||![15,30].includes(p.size)||!Array.isArray(p.list)||p.list.length>p.size||!p.list.every(valid)||
     new Set(p.list).size!==p.list.length||!Number.isInteger(b.rev)||b.rev<0||typeof p.note!=='string'||p.note.length>300)return send({error:'invalid'})
    payload.plan={size:p.size,list:p.list,note:p.note};payload.rev=b.rev
   }
  }
  return send(await db(payload))
 }catch{return send({error:'unavailable'},503)}
})
