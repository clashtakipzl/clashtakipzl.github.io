// Members-only, read-only league lookup. No caller-controlled URLs or bearer tokens.
const origins=new Set(['https://goko1433.github.io','https://clashtakipzl.github.io'])
const valid=(t:string)=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t)
const enc=encodeURIComponent
const memo=new Map<string,{until:number,body:object}>()
const bursts=new Map<string,number[]>()
function limited(req:Request){
 const addr=req.headers.get('x-forwarded-for')?.split(',')[0]||'shared',now=Date.now()
 const hits=(bursts.get(addr)||[]).filter(t=>now-t<10000)
 if(hits.length>=24)return true
 if(bursts.size>3000)bursts.clear()
 bursts.set(addr,[...hits,now])
 return false
}
type Item=Record<string,any>
const groupTag=(s:string)=>s.startsWith('#')?s:'#'+s
function logList(rows:Item[]=[]){
 return rows.map(e=>({
  time:e.creationTime??e.battleTime??e.time,opponent:{name:e.opponentName,tag:e.opponentPlayerTag},
  automatic:e.automatic??false,stars:e.stars,destructionPercentage:e.destructionPercentage,
  trophies:e.trophies,duration:e.duration
 }))
}
async function activeMember(session:string){
 const base=Deno.env.get('SUPABASE_URL')
 const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default
 if(!base||!secret)throw Error('unavailable')
 const r=await fetch(base+'/rest/v1/rpc/la_membership',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),
  headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},
  body:JSON.stringify({session_token:session})
 })
 if(!r.ok)throw Error('unavailable')
 return (await r.json())===true
}
export async function ranked(req:Request){
 const origin=req.headers.get('origin')||''
 if(!origins.has(origin))return Response.json({error:'origin'},{status:403,headers:{'Cache-Control':'no-store','Vary':'Origin'}})
 const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'apikey, content-type, x-arena','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Max-Age':'3600','Vary':'Origin','Cache-Control':'no-store'}
 const reply=(data:object,status=200)=>Response.json(data,{status,headers:cors})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
 if(req.method!=='GET'&&req.method!=='POST')return reply({error:'method'},405)
 const key=req.headers.get('apikey')
 const published=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}')
 if(!key||!key.startsWith('sb_publishable_')||key!==published.default)return reply({error:'app_key'},401)
 const session=req.headers.get('x-arena')||''
 if(!/^[0-9a-f]{64}$/.test(session))return reply({error:'expired'},401)
 if(limited(req))return reply({error:'busy'},429)
 try{
  if(!await activeMember(session))return reply({error:'expired'},401)
 }catch{return reply({error:'unavailable'},503)}
 // Keep the same URL for successive history batches so mobile browsers can reuse CORS preflight.
 const input=req.method==='POST'?await req.text().catch(()=>''):new URL(req.url).search
 if(!input||input.length>550)return reply({error:'invalid_request'},400)
 const q=new URLSearchParams(input)
 const tag=q.get('tag')??'',scope=q.get('group'),season=q.get('season')
 if(!valid(tag)||(scope!==null&&(!valid(scope)||!/^\d{1,13}$/.test(season||''))))return reply({error:'invalid_request'},400)
 const relay=(Deno.env.get('COC_ROYALEAPI_TOKEN')||Deno.env.get('coc_royaleapi_token'))?.trim().replace(/^Bearer\s+/i,'')
 const bearer=relay||Deno.env.get('COC_TOKEN')?.trim()
 const status=!bearer?'not_configured':relay?'relay':'direct'
 if(q.get('status')==='1')return reply({configuration:status})
 const host=relay?'https://cocproxy.royaleapi.dev':bearer?'https://api.clashofclans.com':'https://proxy.clashk.ing'
 const batch=q.get('members')?.split(',')||[]
 if(batch.length&&(!scope||batch.length>8||!batch.every(valid)))return reply({error:'invalid_request'},400)
 const cacheId=[tag,scope,season,batch.join(',')].join('|')
 const old=memo.get(cacheId)
 if(!batch.length&&old&&old.until>Date.now()&&q.get('fresh')!=='1')return reply(old.body)
 const snapshotKey='group|'+tag+'|'+scope+'|'+season
 const recent=batch.length?memo.get(snapshotKey):null
 const api=async(path:string)=>{
  const r=await fetch(host+'/v1/'+path,{headers:bearer?{Authorization:'Bearer '+bearer,Accept:'application/json'}:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(6500)})
  if(!r.ok)throw Error(String(r.status))
  return await r.json()
 }
 try{
  // Reuse only a previously verified roster, for a short time and only for background logs.
  // The session is rechecked on every request, even when a roster is warm.
  const known:Item|undefined=recent&&recent.until>Date.now()?recent.body:undefined
  const p=known?.player??await api('players/'+enc(tag))
  if(p.tag!==tag)return reply({error:'wrong_player'})
  const profile={tag,name:p.name,townHallLevel:p.townHallLevel,clan:p.clan?.name,clanTag:p.clan?.tag,leagueTier:p.leagueTier}
  const id=groupTag(String(p.currentLeagueGroupTag||'')),sid=String(p.currentLeagueSeasonId||'')
  if(scope&&(scope!==id||season!==sid))return reply({error:'group_changed'})
  if(p.leagueTier?.id===105000036)return reply({profile,reason:'legend_one'})
  if(!valid(id)||!/^\d{1,13}$/.test(sid)||Number(sid)<=0)return reply({profile,reason:'unregistered'})
  const g=known?.group??await api('leaguegroup/'+enc(id)+'/'+sid+'?playerTag='+enc(tag))
  if(!g.members?.some((m:Item)=>m.playerTag===tag))return reply({error:'wrong_group'})
  if(memo.size>240)memo.clear()
  if(!known&&(!scope||batch.length)){
   const members=g.members.map((m:Item)=>({playerTag:m.playerTag,attackWinCount:m.attackWinCount,attackLoseCount:m.attackLoseCount??m.attackLossCount}))
   memo.set('group|'+tag+'|'+id+'|'+sid,{until:Date.now()+15000,body:{
    player:{tag,currentLeagueGroupTag:id,currentLeagueSeasonId:sid,leagueTier:p.leagueTier},
    group:{members,attackLogs:g.attackLogs}
   }})
  }
  if(batch.length){
   const allowed=new Set(g.members.map((m:Item)=>m.playerTag))
   const tags=[...new Set(batch)].filter(m=>allowed.has(m))
   const results:Item[]=[]
   const read=async(member:string)=>{
    const row=g.members.find((m:Item)=>m.playerTag===member)
    const count=(row.attackWinCount||0)+(row.attackLoseCount||row.attackLossCount||0)
    const cacheKey='attacks|'+[id,sid,member,count].join('|')
    const previous=memo.get(cacheKey)
    if(previous&&previous.until>Date.now())return previous.body
    try{
     const other=member===tag?g:await api('leaguegroup/'+enc(id)+'/'+sid+'?playerTag='+enc(member))
     if(!other.members?.some((m:Item)=>m.playerTag===member)||!Array.isArray(other.attackLogs))return null
     const record={tag:member,attacks:logList(other.attackLogs)}
     if(record.attacks.length===count&&record.attacks.every((e:Item)=>!e.automatic))memo.set(cacheKey,{body:record,until:Date.now()+180000})
     return record
    }catch{return null}
   }
   let cursor=0
   const worker=async()=>{
    while(cursor<tags.length){
     const entry=await read(tags[cursor++])
     if(entry)results.push(entry)
    }
   }
   await Promise.all(Array.from({length:Math.min(3,tags.length)},worker))
   if(memo.size>250)memo.clear()
   return reply({leagueGroupId:id,seasonId:sid,records:results})
  }
  const log={tag,leagueGroupId:id,seasonId:sid,attacks:logList(g.attackLogs),defenses:logList(g.defenseLogs)}
  const group={leagueGroupId:id,seasonId:sid,league:p.leagueTier,members:g.members.map((m:Item)=>({
   tag:m.playerTag,name:m.playerName,clanName:m.clanName,townHallLevel:m.townHallLevel??m.townHall,leagueTrophies:m.leagueTrophies,
   attackWins:m.attackWinCount,attackLosses:m.attackLoseCount??m.attackLossCount,defenseWins:m.defenseWinCount,
   defenseLosses:m.defenseLoseCount??m.defenseLossCount,attackStars:m.attackStarCount,placement:m.placement
  }))}
  const body=scope?{log}:{profile,group,log,source:bearer?'supercell':'clashking'}
  if(memo.size>180)memo.clear()
  memo.set(cacheId,{body,until:Date.now()+3000})
  return reply(body)
 }catch(err){
  const status=err instanceof Error?err.message:''
  return reply({error:!bearer?'not_configured':status==='403'?'token_or_ip':status==='404'?'not_found':status==='429'?'busy':'unavailable'})
 }
}
Deno.serve(ranked)

