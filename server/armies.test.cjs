const test=require('node:test'),assert=require('node:assert/strict')
const book=require('../armies.js'),{rules}=require('../model.js')
const code='h0p8e63_10-1p9e48_39u7x147-2x109s1x35'
test('army permalink, ordering and equipment variants',()=>{
 const decoded=book.decode(code)
 assert.equal(decoded.url,'https://link.clashofclans.com/tr/?action=CopyArmy&army='+code)
 assert.equal(decoded.key,book.decode('h1p9e39_48-0p8e10_63u2x109-7x147s1x35').key)
 assert.notEqual(decoded.key,book.decode(code.replace('63','52')).key)
 assert.equal(book.decode('javascript:alert(1)'),null)
 assert.equal(book.decode(code+'&q=x'),null)
})
test('only matching sides, time ranges, modes and valid codes are counted',()=>{
 const a={time:'20261201T123456.000Z',attack:true,mode:'ranked',stars:3,code}
 const records=[{tag:'#PPY',items:[a,{...a,stars:1},{...a,code:''},{...a,attack:false},{...a,mode:'homeVillage'}]}]
 const rows=book.collect(records),g=book.group(rows)[0]
 assert.deepEqual([rows.length,g.count,g.stars,g.triples],[3,2,2,1])
 assert.equal(book.collect(records,{side:'def'}).length,1)
 assert.equal(book.collect(records,{start:Date.UTC(2026,11,2)}).length,0)
})
test('weekly and daily league limits',()=>{
 assert.deepEqual([25,26,27,33,34,35,36].map(n=>rules(n).max),[12,12,12,18,24,30,8])
 assert.equal(rules(33).title,'Elektro 33')
})
test('gear pairs count actual uses and triples for each hero',()=>{
 const groups=book.group([{code,stars:3},{code,stars:2},{code:code.replace('63','52'),stars:3}])
 const kits=book.equipmentUse(groups)
 assert.equal(kits.length,3)
 assert.deepEqual([kits[0].count,kits[0].triples],[3,2])
})
