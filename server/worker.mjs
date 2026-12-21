// Optional server for the official Clash of Clans API. Keep COC_TOKEN in Worker secrets.
const origin = 'https://goko1433.github.io';
const valid = tag => /^#[0289PYLQGRJCUV]{3,15}$/.test(tag);
const enc = encodeURIComponent;
function reply(data, status=200) {
 return Response.json(data,{status,headers:{'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
export default {
 async fetch(req,env) {
  if(req.method!=='GET'||req.headers.get('Origin')!==origin)return reply({error:'Forbidden'},403);
  const tag = new URL(req.url).searchParams.get('tag');
  if(!valid(tag))return reply({error:'Invalid tag'},400);
  if(!env.COC_TOKEN)return reply({error:'Missing server configuration'},503);
  // Only enable the third-party relay explicitly. Its IP must be registered on the developer portal.
  const host = env.USE_ROYALEAPI==='yes'?'https://cocproxy.royaleapi.dev':'https://api.clashofclans.com';
  const api=async path=>{
   const res=await fetch(host+'/v1/'+path,{redirect:'error',headers:{authorization:'Bearer '+env.COC_TOKEN},signal:AbortSignal.timeout(6500)});
   if(!res.ok)throw new Error(String(res.status));
   return res.json();
  };
  try {
   const p=await api('players/'+enc(tag));
   const profile={tag:p.tag,name:p.name,townHallLevel:p.townHallLevel,leagueTier:p.leagueTier};
   const id=p.currentLeagueGroupTag,season=p.currentLeagueSeasonId;
   if(!valid(id)||!Number.isSafeInteger(+season)||+season<=0)return reply({profile});
   const g=await api('leaguegroup/'+enc(id)+'/'+Number(season)+'?playerTag='+enc(tag));
   const group={leagueGroupId:id,seasonId:season,league:p.leagueTier,members:g.members?.map(m=>({
    playerTag:m.playerTag,playerName:m.playerName,clanName:m.clanName,townHallLevel:m.townHallLevel??m.townHall,
    leagueTrophies:m.leagueTrophies,attackWinCount:m.attackWinCount,attackLoseCount:m.attackLoseCount,
    defenseWinCount:m.defenseWinCount,defenseLoseCount:m.defenseLoseCount,attackStarCount:m.attackStarCount,placement:m.placement
   }))};
   const convert=records=>(records||[]).map(e=>({time:e.creationTime||e.battleTime||e.time,opponent:{name:e.opponentName},stars:e.stars,destructionPercentage:e.destructionPercentage,trophies:e.trophies}));
   return reply({profile,group,log:{attacks:convert(g.attackLogs),defenses:convert(g.defenseLogs)}});
  }catch(e){
   return reply({error:'Upstream unavailable'},[403,404,429,503].includes(+e.message)?+e.message:502);
  }
 }
};
