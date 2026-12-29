'use strict';
const WarBook=(()=>{
 function events(w){
  const enemies=new Map(w.enemies.map(p=>[p.tag,p]))
  return w.players.flatMap(p=>p.attacks.map(a=>({...a,player:p,enemy:enemies.get(a.target)})))
   .sort((a,b)=>a.order-b.order)
 }
 function ranking(wars){
  const rows=new Map()
  for(const w of wars){
   if(w.state==='preparation')continue
   for(const p of w.players){
    if(!rows.has(p.tag))rows.set(p.tag,{tag:p.tag,name:p.name,th:p.th,wars:0,attacks:0,stars:0,triples:0,pct:0,missed:0,left:0,held:0,def:0,log:[],defenses:[]})
    const r=rows.get(p.tag);r.wars++
    const unused=Math.max(0,w.max-p.attacks.length)
    if(w.state==='warEnded')r.missed+=unused
    else if(w.state==='inWar')r.left+=unused
    const incoming=w.enemies.flatMap(e=>e.attacks.filter(a=>a.target===p.tag).map(a=>({...a,enemy:e,war:w})))
    if(incoming.length){r.def++;r.held+=Math.max(...incoming.map(a=>a.stars));r.defenses.push(...incoming)}
   }
   for(const a of events(w)){
    const r=rows.get(a.player.tag)
    r.attacks++;r.stars+=a.stars;r.triples+=+(a.stars===3);r.pct+=a.pct
    r.log.push({...a,war:w})
   }
  }
  return [...rows.values()].map(r=>({...r,damage:r.attacks?r.pct/r.attacks:null,avg:r.attacks?r.stars/r.attacks:null}))
   .sort((a,b)=>b.stars-a.stars||(b.damage??-1)-(a.damage??-1)||a.held-b.held||a.missed-b.missed||a.name.localeCompare(b.name,'tr'))
 }
 function outcome(w){
  if(w.state==='preparation')return 'Hazırlık'
  if(w.state!=='warEnded')return 'Sürüyor'
  const diff=w.us.stars-w.them.stars||w.us.damage-w.them.damage
  return diff>0?'Galibiyet':diff<0?'Mağlubiyet':'Beraberlik'
 }
 function standings(results){
  const groups=new Map()
  for(const pair of results){
   for(const [t,o] of [[pair.a,pair.b],[pair.b,pair.a]]){
    if(!groups.has(t.tag))groups.set(t.tag,{tag:t.tag,name:t.name,wins:0,losses:0,draws:0,stars:0,against:0,damage:0,games:0,points:0})
    const c=groups.get(t.tag),diff=t.stars-o.stars||t.damage-o.damage
    c.games++;c.stars+=t.stars;c.against+=o.stars;c.damage+=t.damage
    if(diff>0)c.wins++
    else if(diff<0)c.losses++
    else c.draws++
    c.points=c.stars+10*c.wins
   }
  }
  return [...groups.values()].sort((a,b)=>b.points-a.points||b.damage-a.damage)
 }
 function lastFinished(wars){
  return wars.filter(w=>w.state==='warEnded'&&w.end).reduce((last,w)=>!last||w.end>last.end?w:last,null)
 }
 function rounds(wars,rows){
  const series=wars.filter(w=>['warEnded','inWar'].includes(w.state)&&w.players.length);
  const members=series.map(w=>new Map(w.players.map(p=>[p.tag,p])));
  const grid=rows.map(r=>{
   const cells=series.map((w,i)=>{
    const p=members[i].get(r.tag);
    if(!p)return 'bench';
    if(!p.attacks.length)return w.state==='inWar'?'open':'miss';
    const stars=p.attacks[0].stars;
    return Number.isInteger(stars)&&stars>=0&&stars<=3?stars:'unknown'
   });
   const goal=cells.includes('unknown')?null:Math.max(0,8-cells.reduce((v,n)=>typeof n==='number'?v+n:v,0));
   return {name:r.name,tag:r.tag,cells,goal}
  });
  return {series,grid}
 }
 return {events,ranking,outcome,standings,lastFinished,rounds}
})();
if(typeof module!=='undefined')module.exports=WarBook;
