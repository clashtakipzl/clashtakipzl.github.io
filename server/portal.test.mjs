// Local only, uses in-memory PostgreSQL. Install @electric-sql/pglite as a dev dependency.
import {PGlite} from '@electric-sql/pglite'
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite({extensions:{pgcrypto}})
const sql=f=>readFileSync(new URL(f,import.meta.url),'utf8')
const exec=s=>db.exec(s)
const id=k=>k.repeat(64)
const call=async(k,op,extra={})=>(await db.query('select public.la_portal($1) as res',[JSON.stringify({origin:'https://shop.example',session:id(k),ip:'test',action:'plus',op,...extra})])).rows[0].res
try{
await exec('create schema extensions;create extension pgcrypto with schema extensions;create role anon;create role authenticated;create role service_role')
await exec(sql('arena.sql'))
for(const k of 'abcd')await exec("insert into arena.people(email,nickname,passhash,owner,helper,session_hash,expires) values('"+k+"@example.invalid','test','unused',"+(k==='a')+","+(k==='b')+",encode(extensions.digest('"+id(k)+"','sha256'),'hex'),now()+interval '1 hour')")
await exec(sql('plus.sql'))
for(const k of 'abcd'){
 const res=await call(k,null,{action:'resume'})
 assert.equal(res.level,'ab'.includes(k)?3:0)
 assert.equal(res.merchant,k==='a')
 assert.equal(res.sales,false)
}
assert.equal((await call('a','orders')).enabled,false)
assert.equal((await call('b','orders')).error,'restricted')
assert.equal((await call('c','ask',{tier:2})).error,'closed')
assert.equal((await call('c','village',{tag:'#PQJ'})).error,'restricted')
await exec("update arena.store set enabled=true,host='https://shop.example'")
assert.equal((await call('c','ask',{tier:3,origin:'https://clashtakipzl.github.io'})).error,'closed')
assert.equal((await call('c','ask',{tier:100})).error,'bad_input')
for(let cycle=0;cycle<2;cycle++){
 const out=await call('c','ask',{tier:3,amount:1})
 const o=out.orders[0];assert.equal(o.amount,200)
 const ref={id:o.id}
 assert.equal((await call('c','ask',{tier:3})).error,'pending_order')
 assert.equal((await call('a','approve',{...ref,confirmed:true})).error,'order_state')
 assert.equal((await call('a','send',{...ref,iban:'TR00',recipient:'Test'})).error,'iban')
 const c='0'.repeat(22),iban='TR'+String(98-292700%97).padStart(2,'0')+c
 assert.equal((await call('a','send',{...ref,iban,recipient:'Test',text:'Özel mesaj'})).orders[0].status,'sent')
 assert.equal((await call('d','report',ref)).error,'restricted')
 assert.equal((await call('d','shop')).orders.length,0)
 assert.equal((await call('c','shop')).orders[0].iban,iban)
 assert.equal((await call('c','shop')).orders[0].message,'Özel mesaj')
 assert.equal((await call('c',null,{action:'pulse'})).bill.status,'sent')
 assert.equal((await call('c','report',{...ref,text:'x'.repeat(301)})).error,'bad_input')
 assert.equal((await call('c','report',{...ref,text:'Ödedim'})).orders[0].status,'reported')
 assert.equal((await call('c','report',ref)).error,'order_state')
 assert.equal((await call('a','orders')).orders[0].response,'Ödedim')
 assert.equal((await call('a',null,{action:'pulse'})).bill.reported,1)
 assert.equal((await call('b',null,{action:'pulse'})).bill,null)
 for (const k of 'bcd')assert.equal((await call(k,'approve',{...ref,confirmed:true})).error,'restricted')
 assert.equal((await call('a','approve',ref)).error,'order_state')
 const res=(await call('a','approve',{...ref,confirmed:true})).orders
 assert.equal(res[0].status,'approved')
 assert.equal(res[0].iban,null);assert.equal(res[0].message,null);assert.equal(res[0].response,null)
 assert.equal(Date.parse(res[0].ends)-Date.parse(res[0].starts),30*86400000)
 if(cycle)assert.equal(res[0].starts,res[1].ends)
 assert.equal((await call('a','approve',{...ref,confirmed:true})).error,'order_state')
 assert.equal((await call('c','shop')).level,3)
}
assert.equal((await call('c','village',{tag:'#PPY',snapshot:{ok:true}})).items[0].data.ok,true)
const layout={text:'Test',th:17,link:'https://link.clashofclans.com/en?action=OpenLayout&id=TH17%3AABC'}
assert.equal((await call('c','createLayout',layout)).error,'restricted')
assert.equal((await call('a','createLayout',{...layout,link:'javascript:alert(1)'})).error,'bad_input')
const created=(await call('b','createLayout',layout)).items[0]
assert.equal((await call('c','layouts')).items[0].url,layout.link)
assert.equal((await call('a','deleteLayout',{id:created.id})).items.length,0)
for(let i=0;i<3;i++)assert.equal((await call('c','askCoach',{text:'Soru '+i})).left,2-i)
assert.equal((await call('c','askCoach',{text:'Soru 4'})).error,'quota')
const q=(await call('b','questions')).items[0]
assert.equal((await call('b','answer',{id:q.id,text:'Yanıt'})).items[0].answer,'Yanıt')
await exec("update arena.orders set starts=now()-interval '31 days',ends=now()-interval '1 day'")
assert.equal((await call('c','layouts')).error,'restricted')
for (const tier of [1,2]){
 const o=(await call('d','ask',{tier})).orders[0]
 assert.equal(o.amount,tier*50)
 assert.equal((await call(tier===1?'a':'d',tier===1?'reject':'cancel',{id:o.id})).orders.find(x=>x.id===o.id).status,tier===1?'rejected':'cancelled')
}
console.log('OK • Auth, roles, closed shop, prices, private IBAN, approval, expiry, renewal, layouts, history, questions, cancellation')
} catch(e){console.error(e.message,e.where||'',e.stack?.split('\n').filter(x=>x.includes('.test.mjs')).join(''));process.exitCode=1} finally{await db.close()}
