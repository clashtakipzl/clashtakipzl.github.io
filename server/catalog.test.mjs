import assert from 'node:assert/strict'
import test from 'node:test'
let handler,auth=false,external=0
const env={SUPABASE_PUBLISHABLE_KEYS:'{"default":"public"}',SUPABASE_URL:'https://db.invalid',SUPABASE_SERVICE_ROLE_KEY:'private'}
globalThis.Deno={env:{get:k=>env[k]},serve:f=>handler=f}
await import('./defense.ts')
const valid='https://link.clashofclans.com/en/?action=OpenLayout&id=TH19%3AWB%3A'+'A'.repeat(25)
globalThis.fetch=async url=>{
 if(url.startsWith('https://db.invalid/'))return Response.json(auth?{items:[]}:{error:'restricted'})
 external++
 assert(url.startsWith('https://clashcodes.com/'))
 const html=url.endsWith('/th19')?'<a href="https://clashcodes.com/th19-dragon-defense-layout"><a href="https://example.com/th19-anti-test">':valid+' '+valid.replace('TH19','TH18')
 return new Response(html,{headers:{'Content-Type':'text/html'}})
}
async function read(th){
 const req=new Request('https://test.invalid/',{method:'POST',headers:{apikey:'public',origin:'https://clashtakipzl.github.io','x-arena':'f'.repeat(64)},body:JSON.stringify({th,op:'catalog',group:'#LQP',season:'12'})})
 return (await handler(req)).json()
}
test('authenticated catalog uses fixed sources, exact TH and cached results',async()=>{
 assert.equal((await read(19)).error,'restricted');assert.equal(external,0)
 auth=true
 assert.equal((await read('test')).error,'bad_input')
 const x=await read(19)
 assert.equal(x.items.length,1);assert.equal(x.items[0].link,valid);assert.equal(x.items[0].type,'air')
 await read(19);assert.equal(external,2)
 auth=false;assert.equal((await read(19)).error,'restricted')
})
