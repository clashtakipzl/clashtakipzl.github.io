'use strict';
// This browser key is public by design. Supercell credentials stay in Supabase.
const groupAPI=(()=>{
 const endpoint='https://vhfwytsguugetlhnveox.supabase.co/functions/v1/ranked', appKey='sb_publishable_X1uv-H29_8V2R8CGZGfzAw_WuJ5OGcm';
 const enc=encodeURIComponent,valid=t=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t);
 const cache=new Map();
 function trim(){if(cache.size>180)cache.clear()}
 let session='',onExpire=null
 function setSession(value,expired){
  if(value!==session){cache.clear();if(typeof window!=='undefined')window.dispatchEvent(new Event('la:session'))}
  session=value||'';onExpire=expired
 }
 const signedIn=()=>Boolean(session)
 async function direct(tag,signal,scope=''){
  const key=session
  if(!key)throw Error('expired')
  const params='tag='+enc(tag)+scope
  const res=await fetch(endpoint,{method:'POST',body:params,headers:{apikey:appKey,'x-arena':key},signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error'})
  if(key!==session)throw Error('expired')
  if(res.status===401){onExpire?.();throw Error('expired')}
  if(!res.ok)throw Error(res.status===429?'busy':res.status===404?'not_found':'unavailable')
  const result=await res.json()
  if(key!==session)throw Error('expired')
  return result
 }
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
 async function query(tag,week,signal,force=false){
  const result=await direct(tag,signal,force?'&fresh=1':'');
  if(result.profile?.tag===tag){
   if(result.group&&!compatible(result.group,result.profile,week,true))return {profile:result.profile,backend:true,reason:'wrong_group'};
   return {...result,backend:true,log:sameLog(result.log,tag,result.group||{})?result.log:null}
  }
  throw Error(result.error||'unavailable')
 }
 async function log(r,state,signal,force=false){
  if(!session)throw Error('expired')
  const key=[state.backend,state.groupId,state.season,r.tag,r.a,r.d,r.cups].join('/');
  const prev=cache.get(key);
  if(!force&&prev&&prev.until>Date.now())return prev.log;
  const res=await direct(r.tag,signal,'&group='+enc(state.groupId)+'&season='+enc(state.season)+(force?'&fresh=1':''))
  if(res.error)throw Error(res.error)
  const data=res.log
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
 async function histories(tags,signal,fresh=false){
  if(!Array.isArray(tags)||!tags.length||tags.length>5||!tags.every(valid))throw Error('invalid')
  const scope='&view=battles'+(tags.length>1?'&members='+enc(tags.slice(1).join(',')):'')+(fresh?'&fresh=1':'')
  const x=await direct(tags[0],signal,scope)
  if(!Array.isArray(x.records))throw Error(x.error||'unavailable')
  return x.records.filter(r=>tags.includes(r.tag)&&Array.isArray(r.items))
 }
 async function leaders(signal){
  const x=await direct('',signal,'&view=leaders')
  if(!Array.isArray(x.items)||!x.items.length)throw Error(x.error||'unavailable')
  return x
 }
 return {leaders,histories,setSession,signedIn,query,log,batch,tierOf,compatible,sameLog,matchSnapshot}
})();
if(typeof module!=='undefined')module.exports=groupAPI;

