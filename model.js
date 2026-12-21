'use strict';
const arenaModel=(()=>{
const promotion=[0,50,50,50,50,50,50,50,40,40,35,40,35,30,40,35,30,40,35,30,35,30,30,35,30,25,35,30,25,20,20,20,20,15,5,3,0];
function rules(t,n=100){
 const title=t>=34?['Efsane Ligi III','Efsane Ligi II','Efsane Ligi I'][t-34]:t?['İskelet','Barbar','Okçu','Büyücü','Valkür','Cadı','Golem','P.E.K.K.A','Titan','Ejderha','Elektro Ejderha'][Math.floor((t-1)/3)]+' Ligi '+t:'Ligsiz';
 const max=t===36?8:t===35?30:t===34?24:t>=31?18:t>=28?14:t>=19?12:t>=13?10:t>=7?8:t?6:0;
 const down=t<=1||t===36?0:t<8?5:t<11?10:t<20||t>=33?15:20;
 return {title,max,up:t===35?Math.min(3,n):t===34?Math.min(5,n):Math.round(n*promotion[t]/100),down:Math.round(n*down/100),rate:promotion[t]};
}
function week(time=Date.now()){const w=604800;return Math.floor((time/1000-363600)/w)*w+363600}
function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
function calc(rows,league){
 const n=rows.length,{up,down,max}=league,rand=rng(33074),trials=2400;
 league.trends=null;const valid=n>1&&up+down<=n&&(!league.incomplete)&&up>0&&max&&rows.every(r=>[r.cups,r.a,r.d].every(k=>Number.isInteger(k)&&k>=0)&&r.a<=max&&r.d<=max&&r.cups<=40*(r.a+r.d));
 rows.forEach((r,i)=>{r.top=100*r.rank/n;r.zone=r.rank<=up?'up':r.rank>n-down?'down':'stay';r.chance=r.risk=null;r.expected=null;r.delta=up?r.cups-rows[up-1].cups:null});
 if(!valid)return rows;
 // Estimate points per attack from the group's observed stars, then shrink residual form toward the group.
 let attacks=0,stars=0;
 for(const r of rows){if(r.a&&Number.isFinite(r.stars)){attacks+=r.a;stars+=r.stars}}
 const base=attacks?Math.max(9,Math.min(39,stars/attacks*13.2)):31;
 const stats=rows.map(r=>{
  let form=(r.cups-r.a*base-r.d*(40-base))/(r.a+r.d+6);
  const count=2*max-r.a-r.d;
  return {off:Math.min(40,Math.max(0,base+form)),def:Math.min(40,Math.max(0,40-base+form)),count,prom:0,dem:0,total:0,rankSum:0,first:0};
 });
 const cuts=[],order=rows.map((r,i)=>i),scores=new Float64Array(n);
 for(let k=0;k<trials;k++){
  for(let i=0;i<n;i++){
   const r=rows[i],s=stats[i];let pts=r.cups;
   // Four equal-value trials per battle keep each result between zero and forty.
   const shift=(rand()+rand()+rand()-1.5)*7/Math.sqrt(1+(r.a+r.d)/6);
   for(let j=0;j<s.count;j++){
    const p=((j<max-r.a?s.off:s.def)+shift)/40;
    pts+=10*((rand()<p)+(rand()<p)+(rand()<p)+(rand()<p));
   }
   s.total+=pts;scores[i]=pts+(s.count?rand():1-r.rank/(n+1));
  }
  order.sort((a,b)=>scores[b]-scores[a]);
  cuts.push(Math.floor(scores[order[up-1]]));
  stats[order[0]].first++;
  for(let i=0;i<n;i++)stats[order[i]].rankSum+=i+1;
  for(let i=0;i<up;i++)stats[order[i]].prom++;
  for(let i=n-down;i<n;i++)stats[order[i]].dem++;
 }
 cuts.sort((a,b)=>a-b);
 league.trends={floor:cuts[Math.floor(trials*.1)],median:cuts[Math.floor(trials*.5)],high:cuts[Math.floor(trials*.9)]};
 return rows.map((r,i)=>Object.assign(r,{expectedRank:Math.round(stats[i].rankSum/trials),first:stats[i].first*100/trials,chance:100*stats[i].prom/trials,risk:100*stats[i].dem/trials,expected:Math.round(stats[i].total/trials)}));
}
function example(){
 const random=rng(414),names=['KaraKartal','VALKYRIE','NightWolf','Bora TR','Ares','Shadow','Hakan','Yıldırım','Poseidon','Umut','Vortex','Maverick','Türk Beyi','Aylin','Storm','Demir','Efe','Joker','Ejder','Phoenix'];
 let rows=Array.from({length:100},(_,i)=>{
  let a=26-Math.floor(random()*7),d=20+Math.floor(random()*7);
  let cups=i<4?[1204,1190,1179,1151][i]:Math.round(a*33+d*7+(random()-.5)*130);if(i<4){a=26;d=26}
  return {name:names[i%20]+(i<20?'':' '+(i+1)),tag:'ÖRNEK '+(i+1),cups,a,d,th:i%4?19:18,stars:Math.round(a*(2.3+random()*.5))};
 }).sort((a,b)=>b.cups-a.cups);
 rows.forEach((r,i)=>{r.rank=i+1;if(i<20)r.name=names[i];else r.name=names[i%20]+' '+(i+1)});
 return rows;
}
return {calc,rules,week,example};
})();
if(typeof module!=='undefined')module.exports=arenaModel;
