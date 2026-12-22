const {test}=require('node:test')
const assert=require('node:assert/strict')
const api=require('../league.js')
const {calc,rules,example,week}=require('../model.js')
const start=week(), tier={id:105000035}
const profile={leagueTier:tier,tag:'#PUU0000'}
const data={league:tier,leagueGroupId:'#QQQ2222',seasonId:String(start),members:[profile,{tag:'#PUU000P'}]}
test('group must contain requested player and match current week and league',()=>{
 assert(api.compatible(data,profile,start))
 for(const miss of [{league:{id:105000036}},{seasonId:start-604800},{members:[{tag:'#2QG000'},{tag:'#228890'}]},{members:[profile,profile]}]){
  assert(!api.compatible({...data,...miss},profile,start))
 }
})
test('battle log must belong to the selected player and group',()=>{
 const log={tag:profile.tag,leagueGroupId:data.leagueGroupId,seasonId:start}
 assert(api.sameLog(log,profile.tag,data))
 assert(!api.sameLog(log,'#PUU000P',data))
 assert(!api.sameLog({...log,seasonId:start-604800},profile.tag,data))
 assert(!api.sameLog({...log,leagueGroupId:'#PUUU2'},profile.tag,data))
})
test('Monday 05:00 UTC rollover',()=>{
 assert.equal(week(Date.parse('2026-12-21T05:00Z')),1797829200)
 assert.equal(week(Date.parse('2026-12-21T04:59Z')),1797829200-604800)
})
test('Legend II has 3 promotion and 15 demotion slots in 100',()=>{
 const l=rules(35),rows=calc(example(),l)
 for(const [k,n] of [['chance',3],['risk',15],['first',1]])assert(Math.abs(rows.reduce((sum,r)=>sum+r[k],0)-n*100)<1e-6)
 assert(l.trends.floor<=l.trends.median&&l.trends.median<=l.trends.high)
 assert(rows.every(r=>r.expected>=r.cups&&r.expected<=r.cups+(60-r.a-r.d)*40))
})
test('no predictions when missing counts, no invented match results',()=>{
 const rows=example(); rows[0].a=null
 assert(calc(rows,rules(35)).every(r=>r.chance===null))
})
test('completed week ranks become final',()=>{
 const rows=calc(example().map(r=>({...r,a:30,d:30})),rules(35))
 assert(rows.every(r=>r.chance===(r.rank<=3?100:0)&&r.risk===(r.rank>85?100:0)))
})
test('partial week switches to separate estimates when all attack logs arrive',()=>{
 const l=rules(35),rows=Array.from({length:100},(_,i)=>({rank:i+1,a:i<10?10:0,d:1,cups:i<10?328:8}))
 calc(rows,l)
 assert.equal(l.trends.split,false)
 rows.slice(0,10).forEach(r=>r.attackPoints=320)
 calc(rows,l)
 assert.equal(l.trends.split,true)
 assert(Math.abs(rows.reduce((sum,r)=>sum+r.chance,0)-300)<1e-6)
 assert(Math.abs(rows.reduce((sum,r)=>sum+r.expected,0)-120000)<=50)
})
test('delayed player history retains earlier attacks and excludes newer results until the group catches up',()=>{
 const a={time:'2026-12-21T09:00Z'},b={time:'2026-12-21T10:00Z'},c={time:'2026-12-21T11:00Z'}
 assert.deepEqual(api.matchSnapshot([a,b],[a],3),[a,b])
 assert.deepEqual(api.matchSnapshot([],[c,b,a],2),[a,b])
 assert.deepEqual(api.matchSnapshot([a,b],[c,b,a],3),[c,b,a])
 assert.deepEqual(api.matchSnapshot([a,b],undefined,0),[])
})
test('guest requests never go to a provider and a rejected session has no fallback',async t=>{
 const calls=[]
 t.mock.method(global,'fetch',async (url,opts)=>{
   calls.push({url,opts})
   return new Response('{"error":"expired"}',{status:401})
 })
 api.setSession('')
 await assert.rejects(api.query(profile.tag,start),/expired/)
 await assert.rejects(api.log(profile,{}),/expired/)
 await assert.rejects(api.batch({profile,groupId:'test'},[profile.tag]),/expired/)
 assert.equal(calls.length,0)
 let expired=false
 api.setSession('test-session',()=>{expired=true;api.setSession('')})
 await assert.rejects(api.query(profile.tag,start),/expired/)
 assert.equal(expired,true)
 assert.equal(calls.length,1)
 assert.equal(calls[0].opts.headers['x-arena'],'test-session')
 assert(!calls[0].url.includes('test-session'))
 assert(!api.signedIn())
})

test('promotion bands use actual attack totals and exclude the player from the rival cutoff',()=>{
 const rows=Array.from({length:100},(_,i)=>({rank:i+1,a:30,d:30,cups:1200,gains:Array(30).fill(30),attackPoints:900}))
 const l=rules(35)
 calc(rows,l)
 assert(l.trends.done&&l.trends.useHistory)
 for(const r of rows){
  assert.equal(r.forecast.best,r.rank)
  assert.equal(r.forecast.worst,r.rank)
  assert.equal(r.forecast.locked,r.rank<=3)
  assert.equal(r.forecast.target,1201)
 }
 rows[0].d=null
 calc(rows,l)
 assert.equal(l.trends,null)
 assert(rows.every(r=>!r.forecast&&r.chance===null))
})
test('partial week with recorded results produces bounded ranges and flags incomplete pairings',()=>{
 const rows=Array.from({length:100},(_,i)=>({rank:i+1,a:27,d:i?27:26,cups:i?1080:1090,attackPoints:810,gains:Array(27).fill(30)}))
 const l=rules(35)
 calc(rows,l)
 assert(l.trends.useHistory&&l.trends.unbalanced)
 for(const r of rows){
  const x=r.forecast
  assert(x.low>=r.cups&&x.high>=x.low&&x.high<=x.ceiling)
  assert(x.best>=1&&x.best<=x.worst&&x.worst<=100)
  assert(x.target<=x.safeTarget)
 }
 assert(Math.abs(rows.reduce((a,r)=>a+r.chance,0)-300)<1e-6)
})
