const test=require('node:test')
const assert=require('node:assert/strict')
const {ranking,events,outcome,standings}=require('../clan-model.js')
const hit=(target,stars,pct,order)=>({target,stars,pct,order})
const player=(tag,attacks=[])=>({tag,name:tag,attacks})
const base={max:2,state:'warEnded',us:{stars:3,damage:80},them:{stars:3,damage:70},
 players:[player('A',[hit('X',2,85,1)]),player('B',[hit('X',3,100,4)]),player('C')],
 enemies:[player('X',[hit('A',1,70,2),hit('B',0,20,5)]),player('Y',[hit('A',2,80,3)])]}
test('full stars to attacker even against an already starred village',()=>{
 const [b,a,c]=ranking([base])
 assert.equal(b.tag,'B');assert.equal(b.stars,3);assert.equal(a.stars,2)
 assert.equal(a.held,2);assert.equal(a.defenses.length,2)
 assert.equal(b.held,0);assert.equal(b.def,1);assert.equal(c.def,0)
 assert.equal(c.missed,2);assert.equal(c.damage,null)
})
test('aggregate the best attack received separately per war',()=>{
 const rows=ranking([base,base])
 assert.equal(rows[1].held,4);assert.equal(rows[0].stars,6)
 assert.deepEqual(events(base).map(a=>a.order),[1,4])
})
test('preparation is excluded, active attacks are not counted as missed',()=>{
 assert.deepEqual(ranking([{...base,state:'preparation'}]),[])
 const r=ranking([{...base,state:'inWar'}])[2]
 assert.equal(r.missed,0); assert.equal(r.left,2)
})
test('damage breaks tied wars, equal damage is a draw',()=>{
 assert.equal(outcome(base),'Galibiyet')
 assert.equal(outcome({...base,them:base.us}),'Beraberlik')
})
test('equal stars and damage rank fewer stars conceded first',()=>{
 const r=ranking([{...base,players:[player('A',[hit('X',3,100,1)]),player('B',[hit('Y',3,100,2)])]}])
 assert.equal(r[0].tag,'B')
})
test('group standings count wins and show raw stars separately',()=>{
 const a={tag:'a',name:'A',stars:45,damage:100},b={tag:'b',name:'B',stars:44,damage:99}
 const ranked=standings([{a,b},{a,b:{...b,stars:45,damage:100}}])
 assert.deepEqual(ranked.map(r=>[r.name,r.points,r.stars,r.against,r.wins,r.draws]),[['A',100,90,89,1,1],['B',89,89,90,0,1]])
})
test('most recent finished war ignores live and preparation rounds and input ordering',()=>{
 const {lastFinished}=require('../clan-model.js')
 const recent={...base,end:'20261209T130000.000Z'}
 const active={...base,end:'20261210T150000.000Z',state:'inWar'}
 assert.equal(lastFinished([active,recent,{...base,end:'20261130T200000.000Z'},{...active,state:'preparation'}]),recent)
 assert.equal(lastFinished([active]),null)
})
