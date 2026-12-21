// Public, read-only league lookup. No caller-controlled URLs or bearer tokens.
const origin='https://goko1433.github.io'
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'apikey, content-type','Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Max-Age':'3600','Vary':'Origin','Cache-Control':'no-store'}
const reply=(data:object,status=200)=>Response.json(data,{status,headers:cors})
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
export async function ranked(req:Request){
 if(req.headers.get('origin')!==origin)return reply({error:'origin'},403)
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
 if(req.method!=='GET')return reply({error:'method'},405)
 const key=req.headers.get('apikey')
 const published=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}')
 if(!key||!key.startsWith('sb_publishable_')||key!==published.default)return reply({error:'app_key'},401)
 const q=new URL(req.url).searchParams
 const tag=q.get('tag')??'',scope=q.get('group'),season=q.get('season')
 if(!valid(tag)||(scope!==null&&(!valid(scope)||!/^\d{1,13}$/.test(season||''))))return reply({error:'invalid_request'},400)
 const relay=(Deno.env.get('COC_ROYALEAPI_TOKEN')||Deno.env.get('coc_royaleapi_token'))?.trim().replace(/^Bearer\s+/i,'')
 const bearer=relay||Deno.env.get('COC_TOKEN')?.trim()
 const status=!bearer?'not_configured':relay?'relay':'direct'
 if(q.get('status')==='1')return reply({configuration:status})
 const host=relay?'https://cocproxy.royaleapi.dev':bearer?'https://api.clashofclans.com':'https://proxy.clashk.ing'
 if(limited(req))return reply({error:'busy'},429)
 const cacheId=[tag,scope,season].join('|')
 const old=memo.get(cacheId)
 if(old&&old.until>Date.now())return reply(old.body)
 const api=async(path:string)=>{
  const r=await fetch(host+'/v1/'+path,{headers:bearer?{Authorization:'Bearer '+bearer,Accept:'application/json'}:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(6500)})
  if(!r.ok)throw Error(String(r.status))
  return await r.json()
 }
 try{
  const p=await api('players/'+enc(tag))
  if(p.tag!==tag)return reply({error:'wrong_player'})
  const profile={tag,name:p.name,townHallLevel:p.townHallLevel,clan:p.clan?.name,leagueTier:p.leagueTier}
  const id=groupTag(String(p.currentLeagueGroupTag||'')),sid=String(p.currentLeagueSeasonId||'')
  if(scope&&(scope!==id||season!==sid))return reply({error:'group_changed'})
  if(p.leagueTier?.id===105000036)return reply({profile,reason:'legend_one'})
  if(!valid(id)||!/^\d{1,13}$/.test(sid)||Number(sid)<=0)return reply({profile,reason:'unregistered'})
  const g=await api('leaguegroup/'+enc(id)+'/'+sid+'?playerTag='+enc(tag))
  if(!g.members?.some((m:Item)=>m.playerTag===tag))return reply({error:'wrong_group'})
  const log={tag,leagueGroupId:id,seasonId:sid,attacks:logList(g.attackLogs),defenses:logList(g.defenseLogs)}
  const group={leagueGroupId:id,seasonId:sid,league:p.leagueTier,members:g.members.map((m:Item)=>({
   tag:m.playerTag,name:m.playerName,clanName:m.clanName,townHallLevel:m.townHallLevel??m.townHall,leagueTrophies:m.leagueTrophies,
   attackWins:m.attackWinCount,attackLosses:m.attackLoseCount??m.attackLossCount,defenseWins:m.defenseWinCount,
   defenseLosses:m.defenseLoseCount??m.defenseLossCount,attackStars:m.attackStarCount,placement:m.placement
  }))}
  const body=scope?{log}:{profile,group,log,source:bearer?'supercell':'clashking'}
  if(memo.size>180)memo.clear()
  memo.set(cacheId,{body,until:Date.now()+8000})
  return reply(body)
 }catch(err){
  const status=err instanceof Error?err.message:''
  return reply({error:!bearer?'not_configured':status==='403'?'token_or_ip':status==='404'?'not_found':status==='429'?'busy':'unavailable'})
 }
}
Deno.serve(ranked)

