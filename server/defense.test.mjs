import {PGlite} from '@electric-sql/pglite'
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite({extensions:{pgcrypto}})
try{
await db.exec('create schema extensions;create extension pgcrypto with schema extensions;create role anon;create role authenticated;create role service_role')
for(const name of ['arena','plus','activity','defense'])await db.exec(readFileSync(new URL(name+'.sql',import.meta.url),'utf8'))
for(const k of 'abc')await db.query("insert into arena.people(email,nickname,passhash,owner,helper,session_hash,expires) values($1,'test','unused',$2,$3,encode(extensions.digest($4::text,'sha256'),'hex'),now()+interval '1 hour')",[k+'@example.invalid',k==='a',k==='b',k.repeat(64)])
const call=async(k,op,extra={})=>(await db.query('select public.la_defense($1) as res',[JSON.stringify({session:k.repeat(64),op,season:'12',group:'#9L9U',tag:'#PJJ',...extra})])).rows[0].res
assert.equal((await call('c','list')).error,'restricted')
assert.equal((await call('x','get')).error,'expired')
assert.equal((await call('a','save',{link:'https://example.org'})).error,'bad_input')
assert.equal((await call('b','save',{photo:'abcd'})).error,'bad_input')
const link='https://link.clashofclans.com/tr?action=OpenLayout&id=TH18%3ATEST'
const photo='/9j/AAH/2Q=='
let {revision}=await call('b','save',{photo,link})
assert(revision)
assert.equal((await call('a','list')).items[0].photo,true)
assert.equal((await call('a','get')).photo,photo)
assert.equal((await call('b','get',{season:'13'})).link,null)
assert.equal((await call('a','list',{group:'#QQQL'})).items.length,0)
assert.equal((await call('b','save',{link})).error,'conflict')
assert.equal((await call('c','get')).error,'restricted')
revision=(await call('a','save',{photo:'keep',revision})).revision
assert.equal((await call('a','get')).photo,photo)
assert.equal((await call('a','remove',{revision})).ok,true)
assert.equal((await call('b','list')).items.length,0)
console.log('PASS defense permissions, revisions, season and group isolation, image and link validation, removal')
}finally{await db.close()}
