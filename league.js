'use strict';
// This browser key is public by design. Supercell credentials stay in Supabase.
const groupAPI=(()=>{
 const endpoint='https://vhfwytsguugetlhnveox.supabase.co/functions/v1/ranked', appKey='sb_publishable_X1uv-H29_8V2R8CGZGfzAw_WuJ5OGcm';
 const enc=encodeURIComponent,valid=t=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t);
 const cache=new Map();
 function trim(){if(cache.size>180)cache.clear()}
 async function call(url,signal,server=false){
  const res=await fetch(url,{headers:server?{apikey:appKey}:{},signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error'});
  if(!res.ok)throw Error(res.status===429?'busy':res.status===404?'not_found':'unavailable');
  return res.json();
 }
 const open=(path,signal)=>call('https://api.clashk.ing/v2/'+path,signal);
 const direct=(tag,signal,scope='')=>call(endpoint+'?tag='+enc(tag)+scope,signal,true);
 const tierOf=l=>Number(l?.id)-105000000;
 function compatible(g,p,week,official=false){
  const tier=tierOf(p?.leagueTier);
  if(!g||!(tier>=1&&tier<=35)||tierOf(g.league)!==tier||!valid(g.leagueGroupId)||!g.seasonId)return false;
  if(!official&&!(+g.seasonId>=week-43200&&+g.seasonId<week+604800))return false;
  if(!Array.isArray(g.members)||g.members.length<2||g.members.length>100)return false;
  const keys=new Set(g.members.map(m=>m.tag??m.playerTag));
  return keys.size===g.members.length&&keys.has(p.tag)&&[...keys].every(valid)
 }
 function sameLog(data,tag,g){
  return data&&data.tag===tag&&data.leagueGroupId===g.leagueGroupId&&String(data.seasonId)===String(g.seasonId)
 }
 async function query(tag,week,signal){
  let result=await direct(tag,signal).catch(()=>({error:'unavailable'}));
  if(result.profile?.tag===tag){
   if(result.group&&!compatible(result.group,result.profile,week,true))return {profile:result.profile,backend:true,reason:'wrong_group'};
   return {...result,backend:true,log:sameLog(result.log,tag,result.group||{})?result.log:null}
  }
  if(signal.aborted)throw Error('timeout');
  const path='player/'+enc(tag)+'/ranked/';
  // Both the seasonal index and the explicit current-group route can supply the group ID.
  const [players,hist,current]=await Promise.all([open('player/search?query='+enc(tag),signal).catch(()=>null),open(path+'history',signal).catch(()=>null),open(path+week+'/group',signal).catch(()=>null)]);
  const hit=hist?.items?.find(i=>i.tag===tag&&+i.seasonId>=week-43200&&+i.seasonId<week+604800);
  const live=current?.player?.tag===tag&&current?.members?.some(m=>m.tag===tag)&&String(current.season)===String(week)?current:null;
  let profile=players?.items?.find(p=>p.tag===tag) || (live&&{tag,name:live.player.name,townHallLevel:live.player.town_hall,leagueTier:{id:live.league_tier_id}}) || (hit&&{...hit,leagueTier:hit.league});
  if(!profile)throw Error(!players?'unavailable':'no_profile');
  const gid=live?.group_tag||hit?.leagueGroupId,season=live?.season||hit?.seasonId;
  const base={profile,backend:false,issue:result.error};
  if(tierOf(profile.leagueTier)===36)return {...base,reason:'legend_one'};
  if(!valid(gid)||!season)return {...base,reason:hist||current?'missing_group':'unavailable'};
  const [g,log]=await Promise.all([
   open('ranked/'+enc(season)+'/groups/'+enc(gid),signal).catch(()=>null),
   open(path+enc(season)+'/battlelog',signal).catch(()=>null)
  ]);
  let group=g;
  if(!g&&live)group={leagueGroupId:gid,seasonId:season,league:{id:live.league_tier_id},members:live.members.map(m=>({name:m.name,tag:m.tag,placement:m.placement,townHallLevel:m.town_hall,leagueTrophies:m.league_trophies,missingCounts:true}))};
  if(!compatible(group,profile,week)||group.leagueGroupId!==gid||String(season)!==String(group.seasonId))return {...base,reason:'wrong_group'};
  return {...base,group,log:sameLog(log,tag,group)?log:null}
 }
 async function log(r,state,signal,force=false){
  const key=[state.backend,state.groupId,state.season,r.tag,r.a,r.d,r.cups].join('/');
  const prev=cache.get(key);
  if(!force&&prev&&prev.until>Date.now())return prev.log;
  let data;
  if(state.backend){
   const res=await direct(r.tag,signal,'&group='+enc(state.groupId)+'&season='+enc(state.season));
   if(res.error)throw Error(res.error);
   data=res.log
  }else data=await open('player/'+enc(r.tag)+'/ranked/'+enc(state.season)+'/battlelog',signal);
  if(!sameLog(data,r.tag,{leagueGroupId:state.groupId,seasonId:state.season}))throw Error('group_changed');
  trim();cache.set(key,{log:data,until:Date.now()+15000});return data
 }
 async function batch(state,tags,signal){
  const scope='&group='+enc(state.groupId)+'&season='+enc(state.season)+'&members='+enc(tags.join(','));
  const res=await direct(state.profile.tag,signal,scope);
  if(res.leagueGroupId!==state.groupId||String(res.seasonId)!==String(state.season)||!Array.isArray(res.records))return [];
  return res.records.filter(x=>tags.includes(x.tag))
 }
 // Player logs and the group leaderboard can be cached at different times by the provider.
 function matchSnapshot(previous=[],incoming=[],count){
  if(!Number.isInteger(count)||count<=0)return [];
  const trimLog=rows=>{
   if(rows.length<=count)return rows;
   if(!rows.every(e=>Number.isFinite(Date.parse(e.time))))return [];
   return rows.slice().sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)).slice(0,count)
  };
  const old=trimLog(previous),latest=trimLog(incoming);
  return latest.length>=old.length?latest:old
 }
 return {query,log,batch,tierOf,compatible,sameLog,matchSnapshot}
})();
if(typeof module!=='undefined')module.exports=groupAPI;

