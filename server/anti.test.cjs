const test=require('node:test'),assert=require('node:assert/strict')
const model=require('../anti.js')
test('anti-meta ignores defenses, unknown and malformed codes, separates army styles',()=>{
 const row={code:'u10x8-1x5',stars:3,attack:true}
 const result=model.learn([row,{...row,attack:false},{...row,code:''},{...row,code:'u20x59'}])
 assert.equal(result.used,2);assert.equal(result.style,'air');assert.equal(result.types.air,2)
 assert.equal(model.learn([{...row,code:'u8x132'}]).style,'ground')
 assert.equal(model.learn([]).used,0)
})
test('share codes and map sectors stay inside boundaries',()=>{
 for(const style of ['air','mixed','ground'])for(let i=0;i<12;i++){
  const points=model.map(style,i)
  assert.equal(new Set(points.map(([t,x,y])=>x+','+y)).size,15)
  assert(points.every(([t,x,y])=>Math.abs(x)<=3&&Math.abs(y)<=3))
  assert.equal(model.parse('19-'+style+'-'+i).style,style)
 }
 assert.equal(model.parse('19-javascript-0'),null)
})
test('several confirmed holds rank higher than one isolated success',()=>{
 const {rates}=require('../lineup.js')
 const rows=[{tag:'a',a:11,d:0},{tag:'b',a:0,d:10},{tag:'c',d:1}]
 const events=Array.from({length:11},(_,i)=>({type:'atk',tag:'a',oppTag:i===10?'c':'b',stars:i<2?3:2}))
 const sorted=rates({rows,events}).sort((a,b)=>b.lower-a.lower)
 assert.equal(sorted[0].tag,'b')
})
test('new attack pattern changes the plan only for sufficiently large, distinct dated samples',()=>{
 const waves=Array.from({length:40},(_,date)=>({attack:true,date,stars:2,code:date<26?'u8x132':'u10x8'}))
 const current=model.learn(waves)
 assert.equal(current.trend.override,true)
 assert.equal(current.trend.now,14)
 assert.equal(current.style,'air')
 assert.equal(model.learn(waves.slice(1)).style,'ground')
 assert.equal(model.learn(waves.map(x=>({...x,date:1}))).trend,null)
})
