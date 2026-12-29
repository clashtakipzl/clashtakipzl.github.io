// Run with Node 24+. Stub both external services and Deno's HTTP entry point.
import {test} from 'node:test'
import assert from 'node:assert/strict'
const env={SUPABASE_PUBLISHABLE_KEYS:'{"default":"sb_publishable_test"}',SUPABASE_URL:'https://db.invalid',SUPABASE_SERVICE_ROLE_KEY:'test',COC_TOKEN:'test'}
globalThis.Deno={serve:()=>{},env:{get:k=>env[k]}}
const {ranked}=await import('./ranked.ts')
const tag='#8PQQ',second='#8QPP',code='TH18:WB:TEST_only_999',layout='https://link.clashofclans.com/tr/?action=OpenLayout&id=TH18%3AWB%3ATEST_only_999'
let level=3
const roster=[{playerTag:tag,attackWinCount:1,homeLayout:layout},{playerTag:second,attackWinCount:1}]
const profile={tag,currentLeagueGroupTag:'#PPP',currentLeagueSeasonId:'12',leagueTier:{id:105000035}}
globalThis.fetch=async url=>{
 if(url.includes('la_read_level'))return Response.json(level)
 if(url.includes('/players/'))return Response.json(profile)
 return Response.json({members:roster,defenseLogs:[],attackLogs:[{opponentPlayerTag:second,stars:2,opponentLayout:code}]})
}
async function read(opts=''){
 const req=new Request('https://test.invalid/',{method:'POST',headers:{apikey:'sb_publishable_test',origin:'https://clashtakipzl.github.io','x-arena':'e'.repeat(64)},body:'tag=%238PQQ'+opts})
 return await (await ranked(req)).json()
}
test('weekly source, attacker association and cross-role cache isolation',async()=>{
 const r=await read()
 assert.deepEqual(r.log.layout.items,[{tag:second,link:layout}])
 const batch='&group=%23PPP&season=12&members=%238QPP'
 assert((await read(batch)).records[0].layout)
 level=0
 assert.equal((await read()).log.layout,undefined)
 assert.equal((await read(batch)).records[0].layout,undefined)
 level=3
 globalThis.fetch=async url=>url.includes('la_read_level')?Response.json(level):url.includes('/players/')?Response.json(profile):Response.json({members:roster,defenseLogs:[{layout:'https://malicious.invalid/'},{automatic:true,layout:code}],attackLogs:[]})
 assert.deepEqual((await read('&fresh=1')).log.layout.items,[])
 assert.equal((await read('&group=%23PPP&season=13')).error,'group_changed')
})
