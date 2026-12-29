const {test}=require('node:test'),assert=require('node:assert/strict')
const {scenario,recentForm}=require('../model.js'),{rounds}=require('../clan-model.js'),{rates,linkOK}=require('../lineup.js')
test('all attacks used, custom defense goal and ties are distinct',()=>{
 const r={cups:1186,a:30,d:10,forecast:{thresholds:[1280,1346,1347,1350]}}
 const x=scenario(r,30,0,8,1350)
 assert.equal(x.finish,1346);assert.equal(x.above,2);assert.equal(x.tied,1)
 assert.equal(x.needD,8.2);assert.equal(x.needA,null)
 assert.equal(scenario(r,30,0,41,1350),null)
})
test('recent form ignores automated defenses, unknown dates and opposing side',()=>{
 const log=Array.from({length:10},(_,i)=>({type:'def',stamp:i+1,stars:i>=5?1:3}))
 assert.equal(recentForm([...log,{type:'def',stamp:11,auto:true,stars:3},{type:'atk',stamp:12,stars:3},{type:'def',stars:3}],'def').change,-2)
})
test('CWL distinguishes missed, benched, waiting, zero and incomplete stars',()=>{
 const series=['warEnded','warEnded','warEnded','inWar','warEnded'].map((state,i)=>({state,players:[{tag:'x'},{tag:i===1?'b':'a',attacks:i===0||i===3?[]:[{stars:i===2?0:null}]}]}))
 assert.deepEqual(rounds(series,[{tag:'a'}]).grid[0].cells,['miss','bench',0,'open','unknown'])
})
test('defense uses a single side, excludes automatic and changes',()=>{
 const e={type:'atk',tag:'a',oppTag:'b',stars:2}
 const rows=rates({rows:[{tag:'a',d:0},{tag:'b',d:5}],events:[e,{...e,type:'def'},{...e,auto:true},{...e,change:'yes'},{...e,stars:3}]})
 assert.equal(rows[0].rate,.5);assert.equal(rows[0].seen,2);assert.equal(rows[1].rate,null)
})
test('accept only official village links',()=>{
 const url='https://link.clashofclans.com/tr/?action=OpenLayout&id=TH18%3ATEST'
 assert(linkOK(url));assert(!linkOK(url.replace('OpenLayout','CopyArmy')));assert(!linkOK(url.replace('.com','.com.bad')));assert(!linkOK('javascript:alert(1)'))
})
