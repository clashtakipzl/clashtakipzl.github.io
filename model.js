'use strict';
const arenaModel=(()=>{
const promotion=[0,50,50,50,50,50,50,50,40,40,35,40,35,30,40,35,30,40,35,30,35,30,30,35,30,25,35,30,25,20,20,20,20,15,5,3,0];
function rules(t,n=100){
 const title=t>=31&&t<=33?'Elektro '+t:t>=25&&t<=27?'Titan '+t:t>=34?['Efsane Ligi III','Efsane Ligi II','Efsane Ligi I'][t-34]:t?['İskelet','Barbar','Okçu','Büyücü','Valkür','Cadı','Golem','P.E.K.K.A','Titan','Ejderha','Elektro Ejderha'][Math.floor((t-1)/3)]+' Ligi '+t:'Ligsiz';
 const max=t===36?8:t===35?30:t===34?24:t>=31?18:t>=28?14:t>=19?12:t>=13?10:t>=7?8:t?6:0;
 const down=t<=1||t===36?0:t<8?5:t<11?10:t<20||t>=33?15:20;
 return {title,max,up:t===35?Math.min(3,n):t===34?Math.min(5,n):Math.round(n*promotion[t]/100),down:Math.round(n*down/100),rate:promotion[t]};
}
function week(time=Date.now()){const w=604800;return Math.floor((time/1000-363600)/w)*w+363600}
function rng(seed){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
function calc(rows,league){
 const n=rows.length,{up,down,max}=league,rand=rng(33074),trials=2400;
 league.trends=null;
 const valid=n>1&&up+down<=n&&!league.incomplete&&up>0&&max&&rows.every(r=>[r.cups,r.a,r.d].every(k=>Number.isInteger(k)&&k>=0)&&r.a<=max&&r.d<=max&&r.cups<=40*(r.a+r.d));
 rows.forEach(r=>{r.top=100*r.rank/n;r.zone=r.rank<=up?'up':r.rank>n-down?'down':'stay';r.chance=r.risk=r.expected=r.expectedRank=r.first=r.forecast=null;r.delta=up&&up<=n?r.cups-rows[up-1].cups:null});
 if(!valid)return rows;
 const total=rows.reduce((s,r)=>s+r.a,0),split=rows.every(r=>!r.a||Number.isFinite(r.attackPoints)&&r.attackPoints>=0&&r.attackPoints<=40*r.a&&r.cups>=r.attackPoints&&r.cups-r.attackPoints<=40*r.d);
 const scored=split?rows.reduce((s,r)=>s+(r.attackPoints||0),0):0;
 const history=split?rows.flatMap(r=>r.gains||[]):[];
 const useHistory=total>=30&&history.length===total&&history.every(v=>Number.isInteger(v)&&v>=0&&v<=40)&&history.reduce((n,x)=>n+x,0)===scored;
 const base=split?(scored+31*60)/(total+60):31;
 const attackers=[],defenders=[],cuts=[],order=rows.map((r,i)=>i),scores=new Float64Array(n);
 const stats=rows.map((r,i)=>{
  // Independent attack and defense estimates. Without detailed logs, distribute the observed residual by exposure.
  const residual=r.cups-r.a*base-r.d*(40-base),denom=r.a*r.a+0.65*r.d*r.d+9*r.a+14*r.d||1;
  const attack=split?((r.attackPoints||0)-base*r.a)/(r.a+9):residual*r.a/denom;
  const defense=split?(r.cups-(r.attackPoints||0)-(40-base)*r.d)/(r.d+16):residual*.65*r.d/denom;
  for(let j=r.a;j<max;j++)attackers.push(i);
  for(let j=r.d;j<max;j++)defenders.push(i);
  return {places:new Uint8Array(trials),totals:new Uint16Array(trials),targets:new Uint16Array(trials),attack,defense,off:0,def:0,offSD:3.1/Math.sqrt(1+r.a/9),defSD:2.1/Math.sqrt(1+r.d/16),prom:0,dem:0,total:0,rankSum:0,first:0}
 });
 const unbalanced=attackers.length!==defenders.length;
 const slots=Math.max(attackers.length,defenders.length);
 while(attackers.length<slots)attackers.push(-1);
 while(defenders.length<slots)defenders.push(-1);
 for(let k=0;k<trials;k++){
  for(let i=0;i<n;i++){
   const r=rows[i],s=stats[i];
   scores[i]=r.cups+(r.a===max&&r.d===max?1-r.rank/(n+1):rand());
   s.off=s.attack+(rand()+rand()+rand()-1.5)*2*s.offSD;
   s.def=s.defense+(rand()+rand()+rand()-1.5)*2*s.defSD;
  }
  for(let i=slots-1;i>0;i--){
   const j=Math.floor(rand()*(i+1)),tmp=defenders[i];defenders[i]=defenders[j];defenders[j]=tmp
  }
  // Pair remaining attacks and defenses. Each paired match always allocates exactly 40 trophies.
  for(let i=0;i<slots;i++){
   const a=attackers[i];let d=defenders[i];
   if(a===d&&a>=0){
    for(let offset=1;offset<slots;offset++){
     const j=(i+offset)%slots;
     if(defenders[j]!==a&&attackers[j]!==a){defenders[i]=defenders[j];defenders[j]=a;break}
    }
   }
  }
  for(let i=0;i<slots;i++){
   const a=attackers[i],d=defenders[i];
   const target=Math.max(0,Math.min(40,base+(a<0?0:stats[a].off)-(d<0?0:stats[d].def)));
   let pts;
   if(useHistory){
    // Bootstrap actual trophy values, with a 60-battle prior and a bounded correction for form.
    const j=Math.floor(rand()*(total+60)),v=j<total?history[j]:31;
    const z=target>base?v+(40-v)*(target-base)/(40-base):v*target/base;
    pts=Math.floor(z+rand());
   }else{
    const p=target/40;
    pts=10*((rand()<p)+(rand()<p)+(rand()<p)+(rand()<p))
   }
   if(a>=0)scores[a]+=pts;
   if(d>=0)scores[d]+=40-pts
  }
  order.sort((a,b)=>scores[b]-scores[a]);
  cuts.push(Math.floor(scores[order[up-1]]));stats[order[0]].first++;
  for(let i=0;i<n;i++){
   const j=order[i],record=stats[j],score=Math.floor(scores[j]);
   record.rankSum+=i+1;record.total+=score;record.places[k]=i+1;record.totals[k]=score;
   // Excluding the player gives the score needed to beat the last qualifying rival outright.
   record.targets[k]=up<n?Math.floor(scores[order[i<up?up:up-1]])+1:0;
  }
  for(let i=0;i<up;i++)stats[order[i]].prom++;
  for(let i=n-down;i<n;i++)stats[order[i]].dem++;
 }
 cuts.sort((a,b)=>a-b);
 const lo=trials/10,hi=trials*9/10,done=slots===0;
 league.trends={floor:cuts[lo],median:cuts[trials/2],high:cuts[hi],split,useHistory,done,unbalanced,total};
 const ceiling=r=>r.cups+40*(2*max-r.a-r.d);
 return rows.map((r,i)=>{
  const x=stats[i],places=x.places.sort(),scores=x.totals.sort(),targets=x.targets.sort();
  const locked=done?r.rank<=up:rows.filter(o=>o!==r&&ceiling(o)>=r.cups).length<up;
  const out=done?r.rank>up:rows.filter(o=>o!==r&&o.cups>ceiling(r)).length>=up;
  return Object.assign(r,{expectedRank:Math.round(x.rankSum/trials),first:x.first*100/trials,chance:100*x.prom/trials,risk:100*x.dem/trials,expected:Math.round(x.total/trials),
   forecast:{thresholds:targets,best:places[lo],worst:places[hi],low:scores[lo],high:scores[hi],target:targets[trials/2],safeTarget:targets[hi],locked,out,ceiling:ceiling(r)}})
 })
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
// The threshold includes the extra trophy needed to avoid a tie.
function scenario(r,max,attack,defense,goal){
 const a=max-r.a,d=max-r.d,thresholds=r.forecast?.thresholds;
 if(!thresholds?.length||![a,d,goal,r.cups].every(x=>Number.isInteger(x)&&x>=0)||![attack,defense].every(x=>Number.isFinite(x)&&x>=0&&x<=40))return null;
 const off=Math.round(a*attack),hold=Math.round(d*defense),finish=r.cups+off+hold;
 const minimum=(count,other)=>count?Math.max(0,Math.ceil((goal-r.cups-other)*10/count)/10):null;
 let above=0,tied=0;
 for(const t of thresholds){
  if(finish>=t)above++;
  else if(finish===t-1)tied++
 }
 return {off,hold,finish,diff:finish-goal,needA:minimum(a,hold),needD:minimum(d,off),above,tied,trials:thresholds.length}
}
function recentForm(log,side){
 const list=(log||[]).filter(e=>e.type===side&&!e.auto&&Number.isFinite(e.stamp)&&e.stamp>0&&Number.isInteger(e.stars)&&e.stars>=0&&e.stars<=3).sort((a,b)=>b.stamp-a.stamp);
 if(!list.length)return null;
 const avg=xs=>xs.reduce((n,e)=>n+e.stars,0)/xs.length;
 const current=list.slice(0,5),previous=list.slice(5,10);
 return {games:current.reverse(),mean:avg(current),change:previous.length===5?Math.round((avg(current)-avg(previous))*10)/10:null}
}
return {calc,rules,week,example,scenario,recentForm};
})();
if(typeof module!=='undefined')module.exports=arenaModel;
