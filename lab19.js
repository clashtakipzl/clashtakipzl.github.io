// BB19 planning model. Units, ranges and damage are normalized scenario parameters.
const types={
 BB:['Belediye binası',1,4,0,0,420],KK:['Klan kalesi',1,3,0,0,230],MO:['Monolit',1,3,10,19],HS:['Hava savunması',5,3,9,19,95,'h'],
 XB:['X yayı',4,3,10,10],CE:['Cehennem kulesi',3,2,8,16],DF:['Dikenli kule',2,3,0,0,220],
 HF:['Havai fişek kulesi',2,3,9,14],AT:['Ateş püskürtücü',2,3,8,13],IN:['İntikam kulesi',1,3,9,11],
 CK:['Çoklu okçu kulesi',3,3,9,12],ST:['Seken top',3,3,8,16,170,'k'],SB:['Süper büyücü kulesi',2,3,7,13],
 HV:['Havan',4,3,9,8,100,'k'],BT:['Bomba kulesi',2,3,6,12,110,'k'],TS:['Gizli Tesla',5,2,6,9,80],
 UK:['Hava üfleyici',2,2,8,0,65,'h'],BK:['Büyü kulesi',2,2,5,0],CD:['Çok dişlili kule',1,3,8,11],BY:['Büyücü kulesi',2,3,7,9],
 KU:['İnşaatçı kulübesi',5,2,5,5,75],KM:['Koruyucu tapınağı',1,3],KA:['Kahraman salonu',1,4],OK:['Ordu kampı',4,4],
 LA:['Laboratuvar',1,4],AD:['Altın deposu',4,3,0,0,155],ID:['İksir deposu',4,3,0,0,155],KD:['Kara iksir deposu',1,3,0,0,165],
 AM:['Altın madeni',7,3],IT:['İksir toplayıcı',7,3],KS:['Kara iksir sondası',3,3],KI:['Kışla',1,3],KR:['Kara kışla',1,3],BF:['Büyü fabrikası',1,3],KF:['Kara büyü fabrikası',1,3],DE:['Demirci',1,3],EV:['Hayvan evi',1,3],AA:['Atölye',1,4],TK:['Takım kışlası',1,3],
 G:['Giga bomba',1,2,0,105,0,'*'],D:['Dev bomba',8,2,0,70,0,'k'],T:['Kasırga',1,1,0,0,0,'*'],M:['Güdümlü hava mayını',9,1,0,85,0,'h'],H:['Hava bombası',8,1,0,45,0,'h'],Y:['Yaylı tuzak',10,1,0,40,0,'k'],B:['Bomba',8,1,0,30,0,'k'],I:['İskelet tuzağı',4,1,0,25,0,'*']
}
const names=['Merkez kalesi','Hava çemberi','Kara kapanı'],army=['Hava','Kara','Karma'],edges=['Üst','Sağ','Alt','Sol']
const dist=(a,b)=>Math.sqrt((a.x-b.x)**2+(a.y-b.y)**2),key=(x,y)=>y*44+x
function design(seed,mode){
 let n=seed,rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
 const walls=new Set(),used=new Set(),list=[],slots=[],mid={x:22,y:22}
 const o=3+Math.floor(rand()*2)
 for(let i=o;i<=o+36;i++)for(let j=o;j<=o+36;j+=9){walls.add(key(i,j));walls.add(key(j,i))}
 // Reuse wall segments from open passages as short baffles.
 const gaps=mode===2?2:mode===1?6:4
 while(walls.size>345-gaps)walls.delete(key(o+9*(1+Math.floor(rand()*3)),o+4+9*Math.floor(rand()*4)))
 while(walls.size<350)walls.add(key(o+4+9*Math.floor(rand()*4),o+2+9*Math.floor(rand()*4)))
 walls.forEach(k=>used.add(k))
 for(let i=0;i<8;i++)for(let j=0;j<8;j++)slots.push({x:o+3+4*i+Math.floor(i/2),y:o+3+4*j+Math.floor(j/2)})
 for(let i=0;i<14;i++)for(let side of [1.5,42.5]){
  slots.push({x:1.5+i*3,y:side,outer:true})
  if(i>0&&i<13)slots.push({x:side,y:1.5+i*3,outer:true})
 }
 function cells(l,t,s){let a=[];for(let i=l;i<l+s;i++)for(let j=t;j<t+s;j++)a.push(key(i,j));return a}
 for(const code of ['BB','OK','KA','AA','LA',...Object.keys(types).filter(k=>types[k][2]!==4)]){
  const [name,count,s,r=0,p=0,hp=r?150:65,target='*']=types[code],trap=code.length===1
  for(let i=0;i<count;i++){
   let best=Infinity,b
   function tryAt(x,y,outer=false){
    const l=Math.floor(x-s/2),t=Math.floor(y-s/2)
    if(l<0||t<0||l+s>44||t+s>44)return
    let a=cells(l,t,s)
    if(a.some(k=>used.has(k)))return
    let q={x:l+s/2,y:t+s/2},d=dist(q,mid)
    let goal=code==='BB'?[1,6,8][mode]:trap?(code==='T'||code==='G'?6:13):['KK','MO','CE','IN'].includes(code)?6:code==='HS'?(mode===1?12:10):r||code==='DF'?14:21
    let score=Math.abs(d-goal)+rand()*(trap?5:4)+(outer&&(r||code==='DF')?10:0)
    if(code==='HS'&&i===0&&mode===1)score=d
    if(!trap||s>1)for(let z of list)if(z.code===code)score+=Math.max(0,(code==='HS'?15:10)-dist(q,z))*3
    if(score<best){best=score;b={...q,l,t,s,code,name,r,p,hp,target,trap,a}}
   }
   if(trap){for(let j=0;j<250;j++)tryAt(Math.floor(rand()*44)+s/2,Math.floor(rand()*44)+s/2)}
   else for(let z of slots)tryAt(z.x,z.y,z.outer)
   if(!b)for(let y=0;y<44;y++)for(let x=0;x<44;x++)tryAt(x+s/2,y+s/2)
   if(!b)throw Error('Yer bulunamadı')
   b.a.forEach(k=>used.add(k));list.push(b)
  }
 }
 return {list,walls,seed,mode,gaps}
}
function battle(plan,kind,side,v=0){
 const all=plan.list.map(b=>({...b})),build=all.filter(b=>!b.trap),traps=all.filter(b=>b.trap),walls=new Map([...plan.walls].map(k=>[k,50]))
 const units=Array.from({length:18},(_,i)=>{
  let air=kind===0||kind===2&&i%2===0,x=9+(i%6)*5+i%3*.4,y=-.3
  if(v)x+=((v-1)%12-5.5)*1.45
  for(let a=0;a<side;a++)[x,y]=[44-y,x]
  return {x,y,air,hp:(air?420:590)*(v ? .8+Math.floor((v-1)/12)*.1:1),wait:Math.floor(i/6)*5,slow:0}
 })
 let tick=0,dead=0,end=false,bbTime=0,breach=0,fired=0,shots=[],open=[],fallen=[]
 function step(){
  if(end)return
  tick++;shots=[];for(const z of units){z.fromX=z.x;z.fromY=z.y}
  let alive=units.filter(u=>u.hp>0&&tick>u.wait)
  for(let u of alive){
   if(u.slow>0){u.slow--;continue}
   let z=null,d=Infinity
   for(let b of build)if(b.hp>0){let v=dist(u,b)-b.s/2;if(v<d){d=v;z=b}}
   if(!z)break
   let l=dist(u,z)||1,x=u.x+(z.x-u.x)/l*.67,y=u.y+(z.y-u.y)/l*.67,k=key(Math.floor(x),Math.floor(y))
   if(!u.air&&x>=0&&x<44&&y>=0&&y<44&&walls.has(k)){
    let h=walls.get(k)-14
    if(h<=0){walls.delete(k);open.push(k);breach++}else walls.set(k,h)
    shots.push([u,{x:k%44+.5,y:Math.floor(k/44)+.5},'#ffd483']);continue
   }
   if(d>(u.air?1.5:.38)){u.x=x;u.y=y}
   else{
    z.hp-=u.air?12:15;shots.push([u,z,'#fff3b1'])
    if(z.code==='DF')u.hp-=16
    if(z.hp<=0){z.fell=tick/2;dead++;fallen.push(z);if(z.code==='BB')bbTime=tick/2}
   }
   for(let t of traps)if(!t.spent&&(t.target==='*'||t.target===(u.air?'h':'k'))&&dist(t,u)<1.7){
    t.spent=true;fired++;shots.push([t,u,'#f784ff']);u.hp-=t.p
    if(t.code==='T')u.slow=8
   }
  }
  for(let b of build)if(b.hp>0&&b.r){
   let target=null,min=b.r
   for(let u of alive)if(u.hp>0&&(b.target==='*'||b.target===(u.air?'h':'k'))){
    let d=dist(u,b);if(d<min){min=d;target=u}
   }
   if(target){
    if((b.code==='UK'||b.code==='BK')&&tick%8===0)target.slow=2
    if(b.p){target.hp-=b.p;shots.push([b,target,'#ff746e'])}
   }
  }
  end=dead===build.length||tick>=360||!units.some(u=>u.hp>0)
 }
 function stats(){return {pct:Math.floor(dead*100/build.length),stars:+!!bbTime+ +(dead*2>=build.length)+ +(dead===build.length),bbTime,breach,fired,time:tick/2,kind,side}}
 return {step,stats,all,units,open,fallen,get shots(){return shots},get end(){return end}}
}
function test(plan,k,s){let b=battle(plan,k,s);while(!b.end)b.step();return b.stats()}
function paint(c,plan,fight,layer,selected,save=false){
 const g=c.getContext('2d'),unit=c.width/46
 g.setTransform(unit,0,0,unit,unit,unit)
 function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
 function label(str,x,y,size,color='#fff',align='center'){
  g.fillStyle=color;g.font='bold '+size+'px system-ui';g.textAlign=align;g.textBaseline='middle';g.fillText(str,x,y)
 }
 function dot(x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,7);g.fill()}
 rect(-1,-1,46,c.height/unit,'#0b1723')
 for(let i=0;i<44;i++){
  if(i%2===0||i===43){label(i+1,i+.5,-.5,.62);label(i+1,-.5,i+.5,.62)}
  for(let j=0;j<44;j++)rect(i,j,.96,.96,(Math.floor(i/5)+Math.floor(j/5))%2?'#193844':'#16313b')
 }
 for(let k of plan.walls)if(!fight?.open.includes(k)){
  let x=k%44,y=Math.floor(k/44)
  rect(x,y,.96,.96,'#94724e');rect(x+.04,y+.04,.86,.72,'#ffda97')
 }
 for(let b of fight?.all||plan.list){
  let {x,y,s,l,t,code,trap,hp}=b
  if(!fight&&(layer===1||layer===2&&trap))continue
  if(hp<=0&&!trap){label('×',x,y,1.4,'#778892');continue}
  if(b.spent)continue
  g.globalAlpha=!fight&&layer===3&&!trap?.24:1
  if(trap){dot(x,y,s*.49,'#bc3874');label(code,x,y,s*.68)}
  else{
   rect(l+.07,t+.07,s-.14,s-.14,'#08131f')
   rect(l+.14,t+.14,s-.28,s-.43,code==='BB'?'#c56708':code==='HS'?'#116da1':b.r||code==='DF'?'#634bb0':'#296459')
   label(code,x,y-.04,s*.46)
  }
  g.globalAlpha=1
 }
 if(selected&&!fight){
  g.strokeStyle='white';g.lineWidth=.16
  g.strokeRect(selected.l,selected.t,selected.s,selected.s)
 }
 if(fight){
  g.lineWidth=.11
  for(let [a,b,color] of fight.shots){g.strokeStyle=color;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()}
  for(let u of fight.units)if(u.hp>0&&fight.stats().time*2>u.wait){
   dot(u.x,u.y,.62,'#061320');dot(u.x,u.y,.47,u.air?'#65ebff':'#a9ff57')
  }
 }
 if(save){
  label('BB19   /   '+names[plan.mode]+'   #'+plan.seed+'   •   '+['Tüm plan','Duvarlar','Binalar','Tuzaklar'][layer],0,45,1,'#ffda97','left')
  Object.entries(types).forEach(([code,[name,n]],i)=>label(code+'  '+name+' ×'+n,Math.floor(i/17)*15,46.6+i%17*1.03,.72,'#e8f2ff','left'))
  label('Şematik plan • Sol üst kare (1, 1) • Boyut ve adetleri oyunda kontrol et.',0,64.5,.84,'#ffda97','left')
 }
}
const project=(x,y)=>[46+x-y,4+(x+y)*.68]
function invert(u,v){const q=(v-4)/.68;return [(q+u-46)/2,(q-u+46)/2]}
function place(b,l,t){
 const a=[]
 for(let i=0;i<b.s;i++)for(let j=0;j<b.s;j++)a.push(key(l+i,t+j))
 return {...b,x:l+b.s/2,y:t+b.s/2,l,t,a}
}
function validPlan(p){
 if(p.walls.size>350)return false
 const cells=new Set(p.walls)
 for(const k of cells)if(!Number.isInteger(k)||k<0||k>=1936)return false
 for(const b of p.list){
  if(b.off)continue
  if(!Number.isInteger(b.l)||!Number.isInteger(b.t)||b.l<0||b.t<0||b.l+b.s>44||b.t+b.s>44)return false
  for(const k of b.a){if(cells.has(k))return false;cells.add(k)}
 }
 return true
}
function encode(p){return JSON.stringify([p.seed,p.mode,[...p.walls],p.list.map(b=>[b.l,b.t,!!b.off]),!!p.edited])}
function decode(str){
 const [seed,mode,walls,positions,edited]=JSON.parse(str)
 if(!Number.isInteger(seed)||seed<1||!Number.isInteger(mode)||!names[mode])throw Error()
 const p=design(seed,mode)
 p.list=p.list.map((b,i)=>({...place(b,...positions[i]),off:!!positions[i][2]}));p.walls=new Set(walls);p.edited=edited
 if(!validPlan(p))throw Error()
 return p
}
const grounds=new WeakMap()
function iso(c,p,f,layer,sel,overlay,ghost,labels,phase=1){
 if(f&&overlay!==4)overlay=0
 let g=c.getContext('2d'),u=c.width/92
 g.setTransform(u,0,0,u,0,0)
 function poly(color,...pts){
  g.beginPath();for(let i=0;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1])
  g.closePath();g.fillStyle=color;g.fill()
 }
 function oval(x,y,w,h,color){g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()}
 function tile(x,y,s,color){let h=s*.68;poly(color,x-s,y,x,y-h,x+s,y,x,y+h)}
 function box(x,y,r,h,a,b,d){
  let v=r*.68
  poly(b,x-r,y,x,y+v,x,y+v-h,x-r,y-h)
  poly(d,x+r,y,x,y+v,x,y+v-h,x+r,y-h)
  tile(x,y-h,r,a)
 }
 function text(x,y,s,v,col='#fff6d9'){
  g.textAlign='center';g.textBaseline='middle';g.font='bold '+s+'px system-ui';g.lineWidth=.19;g.strokeStyle='#0c1e29';g.strokeText(v,x,y);g.fillStyle=col;g.fillText(v,x,y)
 }
 const snow=overlay===4
 const cacheable=overlay===0||overlay===4
 const screen=g
 let ground=grounds.get(c)
 if(!cacheable||!ground||ground.snow!==snow){
 if(cacheable){
  ground=document.createElement('canvas');ground.width=c.width;ground.height=c.height;ground.snow=snow;grounds.set(c,ground)
  g=ground.getContext('2d');g.setTransform(u,0,0,u,0,0)
 }
 g.fillStyle=snow?'#26435a':'#16433a';g.fillRect(0,0,92,69)
 for(let i=0;i<530;i++){
  let x=(i*31.7)%94,y=(i*i*1.913)%72,s=1.1+i%5*.32
  if(Math.abs(x-46)+Math.abs(y-34)/.68<46)continue
  oval(x,y,s,.45*s,'#102e33')
  for(let j=0;j<3;j++){
   let w=s*(.8-j*.14),h=y-j*.53*s
   poly((snow?['#41607b','#95bdcb','#e1faff']:['#125043','#227756','#54a854'])[j],x-w,h,x,h-s*1.4,x+w,h,x,h+.25*s)
  }
 }
 box(46,35,44.8,1.08,snow?'#deeff5':'#b7d766','#796344','#513c34')
 for(let x=0;x<44;x++)for(let y=0;y<44;y++){
  let [a,b]=project(x+.5,y+.5)
  tile(a,b,1.02,snow?['#acd3df','#bedfe6'][(x+y)%2]:['#80b950','#89c258'][(x+y)%2])
  if(overlay===1||overlay===2){
   let total=0
   for(const z of p.list)if(z.r&&z.p&&(z.target==='*'||z.target===(overlay===1?'h':'k'))&&(z.x-x-.5)**2+(z.y-y-.5)**2<=z.r*z.r)total+=z.p
   tile(a,b,1.02,total>55?'#bb153cbb':total>25?'#ef731f99':total?'#ffdc4966':'#288ca57a')
  }
 }
 }
 if(cacheable){g=screen;g.drawImage(ground,0,0,92,69)}
 const objects=[]
 for(let k of p.walls)if(!f?.open.includes(k))objects.push({x:k%44+.5,y:Math.floor(k/44)+.5,wall:true})
 for(let b of f?.all||p.list)if(!b.spent&&(f||layer!==1&&!(layer===2&&b.trap)))objects.push(b)
 objects.sort((a,b)=>a.x+a.y-b.x-b.y)
 for(const b of objects){
  let [x,y]=project(b.x,b.y),s=b.s,k=b.code
  if(b.wall){
   box(x,y,.94,.61,'#475365','#273244','#162337')
   box(x,y-.58,.88,.22,'#ffdf96','#ba7952','#814742')
   tile(x,y-.81,.52,'#5e6061');continue
  }
  if(!f&&layer===3&&!b.trap)g.globalAlpha=.22
  if(!b.trap&&b.hp<=0){
   if(f&&f.stats().time-b.fell<1){
    for(let j=0;j<8;j++)oval(x+Math.cos(j*5)*phase*2.1,y-Math.sin(j*3)*phase-1,.42,.51,j%2?'#ffe15c':'#ee6530')
   }
   tile(x,y,s*.84,'#695f43');for(let i=-1;i<2;i++)box(x+i*.6,y+Math.sin(i)*.4,.48,.35,'#b3a48f','#725849','#3c3736');continue
  }
  if(b.trap){
   oval(x,y,.6*s,.4*s,'#403133')
   oval(x,y-.26,.52*s,.43*s,b.target==='h'?'#348eb9':'#d34454')
   text(x,y-.28,.82,k);continue
  }
  oval(x+.27,y+.24,s*.98,s*.6,'#23382c88')
  const r=s*.84
  box(x,y,r,.38,'#cfb790','#887458','#635447')
  y-=.38
  let h=1
  if(k==='BB'){
   box(x,y,3,1.65,'#fbb963','#b64b38','#712739')
   box(x,y-1.62,3.2,.33,'#ffd578','#dd9638','#8f4630')
   box(x,y-2,2.6,1.15,'#48c8c7','#16738c','#204064')
   for(let off of [-2,2])box(x+off,y-2,.73,1.15,'#ffd466','#ba7139','#9b4434')
   poly('#fff7ae',x-1,y-3,x,y-5,x+1,y-3,x,y-2)
   h=2.6
  }else if(k==='HS'||k==='CE'||k==='MO'||k==='TS'||k==='DF'||k==='IN'){
   h=k==='MO'?3.6:2.6
   box(x,y,r*.74,h*.62,'#834685','#48416b','#262841')
   box(x,y-h*.6,r*.86,.26,'#ffe583','#cd8141','#8d4c33')
   for(let i of (k==='HS'||k==='DF'?[-.7,0,.7]:[0])){
    const a=x+i,t=y-h*.71+Math.abs(i)*.38
    poly(k==='HS'?'#62ecfd':k==='MO'?'#cd97ff':'#ff7745',a-.51,t,a,t-1.7,a+.51,t,a,t+.41)
    poly('#fff4c9',a-.51,t,a,t-1.7,a,t+.41)
   }
  }else if(k==='XB'||k==='CK'||k==='CD'){
   h=1.35
   box(x,y,r*.69,h,'#d6b474','#8d544d','#5b343e')
   box(x,y-h,r*.85,.38,'#4c6270','#263d4c','#132838')
   for(let off of k==='CK'?[-.76,.76]:[0]){
    poly('#ffc057',x-1.42+off,y-2,x+off,y-2.94,x+1.42+off,y-2,x+off,y-2.47)
    box(x+off,y-1.6,.28,1.3,'#faf0be','#cf7342','#a53623')
   }
  }else if(b.r||k==='KK'){
   h=k==='HV'||k==='ST'?1:1.85
   box(x,y,r*.78,h,'#a98990','#765b6c','#493953')
   box(x,y-h,r*.92,.34,'#ffd588','#ad6841','#7f4136')
   if(['ST','HV','BT','HF','AT'].includes(k)){
    oval(x,y-h-.5,1.24,.86,'#263849')
    oval(x+.45,y-h-.96,.76,.58,'#9dabb4');oval(x+.45,y-h-.99,.53,.41,'#132131')
   }else{
    box(x,y-h-.28,r*.61,.48,'#746097','#43416a','#242342')
    for(let a of [-.64,.64])box(x+a,y-h-.52,.34,.63,'#ffdc85','#c07838','#71413a')
   }
  }else if(['ID','AD','IT','KD','AM','KS'].includes(k)){
   let col=['AD','AM'].includes(k)?'#ffd354':k==='KD'?'#493c69':'#ed78cf'
   box(x,y,r*.72,1.02,'#f2cd83','#9b5a39','#673d39')
   oval(x,y-1.18,r*.7,r*.48,col);oval(x-.5,y-1.46,.37,.16,'#fffa')
  }else{
   box(x,y,r*.72,1.05,'#ffe6b8','#e9b974','#93533b')
   poly('#ec7751',x-r*.92,y-1,x,y-2.95,x,y+.13)
   poly('#a73f37',x+r*.92,y-1,x,y-2.95,x,y+.13)
   h=1.48
  }
  if(f&&b.hp<p.list[f.all.indexOf(b)].hp){
   g.fillStyle='#421e33';g.fillRect(x-1.5,y-h-1.7,3,.32)
   g.fillStyle='#7bf489';g.fillRect(x-1.5,y-h-1.7,3*b.hp/p.list[f.all.indexOf(b)].hp,.32)
  }
  if(labels||b===sel)text(x,y-h*.58,.97,k)
  g.globalAlpha=1
 }
 if(!f&&sel){
  let [x,y]=project(sel.x,sel.y)
  tile(x,y,sel.s,'#00ffff42')
  if(sel.r){oval(x,y,sel.r*1.414,sel.r*.962,'#fff7bc36');g.lineWidth=.17;g.strokeStyle='#fff';g.stroke()}
  text(x,y-4,1.35,sel.name)
 }
 if(ghost)tile(...project(ghost.x,ghost.y),ghost.s,ghost.ok?'#2cfbbbcc':'#ee3244ce')
 if(f){
  for(let [a,b,color] of f.shots){
   let [x,y]=project(a.x,a.y),[l,t]=project(b.x,b.y)
   g.beginPath();g.moveTo(x,y-1);g.lineTo(l,t-1);g.strokeStyle=color+'77';g.lineWidth=.13;g.stroke()
   oval(x+(l-x)*phase,y-1+(t-y)*phase,.31,.31,color)
   oval(l,t-1,.54,.5,'#ffe180')
  }
  for(let z of f.units)if(z.hp>0&&f.stats().time*2>z.wait){
   const [x,y]=project(z.fromX+(z.x-z.fromX)*phase,z.fromY+(z.y-z.fromY)*phase)
   oval(x,y,.76,.45,'#14242caa')
   if(z.air)poly('#4deefd',x-1.7,y-2.5,x,y-2,x+1.7,y-2.5,x,y-.5)
   else box(x,y,.76,1,'#b7ff80','#4a8d40','#214139')
   oval(x,y-(z.air?1.8:1.15),.49,.48,'#fdf2c2')
  }
 }
}

export function openLab(allowed){
 if(!allowed()||document.querySelector('#lab19'))return
 const dialog=document.createElement('dialog')
 dialog.id='lab19';dialog.style.cssText='width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;border-radius:0;border:0;background:#0b1820;overflow:auto;overscroll-behavior:contain'
 document.body.append(dialog)
 const root=document.createElement('div');dialog.append(root)
 const ui=root.attachShadow({mode:'open'}),$=s=>ui.querySelector(s)
 const choose=(id,options,title)=>'<select id="'+id+'" aria-label="'+title+'">'+options.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select>'
 ui.innerHTML=`<style>
 *{box-sizing:border-box}main{background:#101925;color:#edf3ff;font:14px/1.45 system-ui;padding:12px}header,.row{display:flex;gap:6px;align-items:center;margin:7px 0}header{justify-content:space-between;margin:0}h2{font-size:19px;margin:0}small,p,details{color:#b4c5d7}p{margin:8px 0}small{font-size:12px}b,summary{color:#ffd17b}summary{cursor:pointer}button,select{min-height:41px;background:#223248;border:1px solid #354b66;color:white;border-radius:10px;font:600 14px system-ui;padding:6px 9px;cursor:pointer;min-width:0}select{font-size:16px;flex:1}button:disabled{opacity:.5}.hot{background:#ffc563;color:#241b0c;border:none;flex:1}#view{overflow:auto;border-radius:10px;max-height:65dvh}canvas{display:block;width:100%;aspect-ratio:1}section{min-width:0}article{background:#192638;border-radius:13px;padding:11px;margin:10px 0}#stat{font-variant-numeric:tabular-nums;font-weight:bold;color:#82ecdb}#table{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}#table button{padding:5px 1px;font-size:12px}#table .focus{border-color:#ffbf5b;color:#ffdb8e}#note{min-height:40px}#png{width:100%}#key{columns:2;font-size:12px}#key div{break-inside:avoid;margin-bottom:4px}
 @media(min-width:780px){.grid{display:grid;grid-template-columns:1.45fr 1fr;gap:16px}main{padding:18px}}
 main{background:linear-gradient(#0b2329,#0f1623);max-width:1380px;margin:auto;min-height:100dvh;padding:max(10px,env(safe-area-inset-top)) 10px max(16px,env(safe-area-inset-bottom))}
 header{padding:3px 0}h2{letter-spacing:-.6px}b{color:#ffd287}button,select{border-color:#375155;background:#173338}button:active{background:#34605b}
 article{background:#132731;border:1px solid #203b48}#view{height:auto;max-height:none;aspect-ratio:4/3;background:#19352c;scrollbar-width:none}
 canvas{touch-action:none;aspect-ratio:4/3;user-select:none;-webkit-touch-callout:none}#note{color:#d1ebdd;min-height:24px;font-size:13px}
 #stock,.strip{display:flex;gap:6px;overflow:auto;margin:6px 0}#stock button,.strip button{flex:none}#report button{width:100%;margin:3px 0}
 .strip select{min-width:100px}#left{color:#aee7c4;white-space:nowrap}details{padding:6px 2px}
 @media(max-width:430px){button{font-size:13px;padding:6px 7px}select{padding:5px 4px}#speed{max-width:65px}}
 </style><main>
 <header><h2><b>BB19</b> · Savunma atölyesi</h2><button id="close" aria-label="Kapat">✕</button></header>
 <small>Yönetici • Yaklaşık savaş modeli • Gerçek oyun kaydı değildir.</small>
 <div class="grid"><section>
 <div class="row">${choose('mode',names,'Düzen amacı')}<button id="new">Yeni düzen</button></div>
 <div class="row">${choose('layer',['Tüm plan','Duvarlar','Binalar','Tuzaklar'],'Plan katmanı')}<button id="zoom">1× büyüt</button><button id="save">PNG</button></div>
 <div class="row">${choose('tool',['Gez / Seç','Taşı / Yerleştir','Duvar çiz','Duvar sil','Listeye al'],'Düzenleme aracı')}${choose('overlay',['Çayır','Hava hasarı','Kara hasarı','Kareli plan','Kar vadisi'],'Görünüm')}</div>
 <div id="stock"></div>
 <div id="view"><canvas width="1656" height="1242" aria-label="44 karelik köy planı"></canvas></div>
 <div id="note"></div><div class="row"><button id="undo">Geri al</button><button id="redo">İleri</button><label><input id="labels" type="checkbox"> Kodlar</label><small id="left"></small></div>
 <details><summary>Planlarım ve düzenleme yardımı</summary><div class="row">${choose('slot',['Plan 1','Plan 2','Plan 3','Plan 4','Plan 5'],'Kayıt')}<button id="store">Kaydet</button><button id="load">Yükle</button></div>
 <p>İki parmakla yakınlaş. Gezinirken binaya dokunarak menzilini gör. Taşı modunda sürükle. Yeni duvar çizmek için önce bazı duvarları sil. Listeye al ile yapıyı kaldır, sonra üstten seçip boş alana dokun. Kaydet seçili cihaz kaydını değiştirir.</p>
 <button id="empty">Boş araziden başla</button></details>
 <div id="stat"></div>
 <div class="row">${choose('army',army,'Ordu')}${choose('side',edges.map(e=>e+' giriş'),'Giriş')}${choose('speed',['1×','2×','4×','8×'],'Hız')}</div>
 <div class="row"><button class="hot" id="start">Savaşı izle</button><button id="reset">Plana dön</button></div>
 <small>Turkuaz birlikler havadan, yeşiller karadan ilerler. Kırmızı çizgiler savunma ateşidir.</small>
 </section><section>
 <div class="row"><button id="test" class="hot">Test et</button><button id="batch">1.008 savaş</button></div><div id="report"></div>
 <article id="why"></article>
 <b>12 deneme savaşı</b><p>Bir sonuca dokunarak o saldırıyı izle. Yüzde, yıkılan binaların oranıdır.</p><div id="table"></div>
 <article><b>Elle yerleştirme</b><p>Önce duvarları, sonra binaları ve tuzakları seç. İzometrik görünümde üst köşe (1, 1). X sağ alta, Y sol alta artar. Isı haritasında kırmızı en yoğun ateş alanıdır. Ayrıntı için haritaya dokun.</p>
 <details><summary>Bina ve tuzak kodları</summary><div id="key"></div></details></article>
 <details open><summary>Modelin sınırları</summary><p>1.008 savaşta 12 saldırı türü ve yön kombinasyonu, 12 başlangıç konumu ve 7 farklı dayanıklılık düzeyi denenir. Her dalgada 6, toplam 18 birlik en yakın binaya ilerler. Kara birlikleri duvar kırar. Menzil, hasar, tuzaklar ve 180 saniyelik süre basitleştirilmiştir. Kahramanlar, büyüler, özel hedef seçimi ve gerçek seviye değerleri modellenmez.</p><p>Birleşik savunmaları varsayan şematik bir taslaktır. 350 duvar kullanılır. Bina boyutlarını, adetleri ve kalan özel yapıları kendi köyünde kontrol et.</p></details>
 </section></div></main>`
 let plan,fight,results,selection,playing=false,raf,last,elapsed=0,zoom=1
 const c=$('canvas'),val=id=>+$('#'+id).value
 $('#speed').value=2
 $('#key').innerHTML=Object.entries(types).map(([k,[name,n]])=>'<div><b>'+k+'</b> '+name+' ×'+n+'</div>').join('')
 const view=$('#view'),undo=[],redo=[],points=new Map()
 let ghost=null,drag=null,pinch=null,dirty=false,worker=null,version=0,inventory=null
 function remember(old){
  undo.push(old);if(undo.length>30)undo.shift();redo.length=0
 }
 function stopBatch(){
  worker?.terminate();worker=null;version++
  $('#batch').textContent='1.008 savaş';$('#report').innerHTML=''
 }
 function changed(message){
  stopBatch();dirty=true;plan.edited=true;ghost=null;inventory=null
  $('#table').innerHTML='';$('#why').textContent='Düzen değişti. Savaşları yenilemek için “Test et” seç.'
  reset();$('#note').textContent=message
 }
 function restore(str){
  const next=decode(str);plan=next;$('#mode').value=plan.mode
  stopBatch();dirty=false;inventory=null;evaluatePlan()
 }
 function save(slot){try{localStorage.setItem('la.board19.'+slot,encode(plan));$('#note').textContent='Bu cihazda kaydedildi · '+slot}catch{$('#note').textContent='Kayıt alanı kullanılamıyor.'}}
 $('#store').onclick=()=>save(val('slot')+1)
 $('#load').onclick=()=>{
  try{const old=encode(plan);restore(localStorage.getItem('la.board19.'+(val('slot')+1)));remember(old)}
  catch{$('#note').textContent='Kayıt bulunamadı.'}
 }
 for(const [id,a,b] of [['undo',undo,redo],['redo',redo,undo]])$('#'+id).onclick=()=>{
  if(!a.length)return
  b.push(encode(plan));restore(a.pop())
 }
 $('#test').onclick=()=>{dirty=false;evaluatePlan()}
 $('#overlay').onchange=()=>{selection=null;draw()}
 $('#labels').onchange=draw
 $('#tool').onchange=()=>{inventory=null;reset()}
 $('#empty').onclick=()=>{
  if(!confirm('Bütün yapılar listeye, duvarlar stoka dönsün mü?'))return
  remember(encode(plan));plan.walls.clear()
  plan.list=plan.list.map(b=>({...b,off:true}));changed('Yapı listesinden seçip araziye dokun.')
 }
 $('#stock').onclick=e=>{
  let item=e.target.closest('[data-code]');if(!item)return
  reset();$('#layer').value=0;inventory=plan.list.find(b=>b.off&&b.code===item.dataset.code)
  $('#tool').value=1;$('#note').textContent=inventory.name+' için boş bir kareye dokun.'
 }
 function updateStock(){
  const count={}
  for(let b of plan.list)if(b.off)count[b.code]=(count[b.code]||0)+1
  $('#stock').innerHTML=Object.entries(count).map(([k,n])=>'<button data-code="'+k+'">'+types[k][0]+' ×'+n+'</button>').join('')
  $('#left').textContent=(350-plan.walls.size)+' duvar kaldı'
  const incomplete=Object.keys(count).length>0
  $('#start').disabled=$('#test').disabled=$('#batch').disabled=incomplete
  if(incomplete)$('#why').textContent='Test için listedeki tüm binaları ve tuzakları yerleştir.'
 }
 function scale(z,x,y){
  const r=view.getBoundingClientRect(),a=x===undefined?r.width/2:x-r.left,b=y===undefined?r.height/2:y-r.top
  let old=zoom;zoom=Math.max(1,Math.min(5,z))
  c.style.width=zoom*100+'%'
  view.scrollLeft=(view.scrollLeft+a)*zoom/old-a
  view.scrollTop=(view.scrollTop+b)*zoom/old-b
  $('#zoom').textContent=zoom>=4.95?'1× dön':Math.min(5,Math.floor(zoom)+1)+'× büyüt'
 }
 $('#zoom').onclick=()=>scale(zoom>=4.95?1:Math.floor(zoom)+1)
 const coord=e=>{
  let r=c.getBoundingClientRect(),u=(e.clientX-r.left)*92/r.width,v=(e.clientY-r.top)*69/r.height
  return val('overlay')===3?[u/2-1,v*46/69-1]:invert(u,v)
 }
 const inside=(x,y)=>x>=0&&x<44&&y>=0&&y<44
 function at(x,y){return inside(x,y)&&plan.list.find(b=>!b.off&&b.a.includes(key(x,y)))}
 function wall(a,b){
  let [x,y]=a,dx=b[0]-x,dy=b[1]-y,n=Math.min(90,Math.max(Math.abs(dx),Math.abs(dy)))
  for(let i=0;i<=n;i++){
   let l=x+Math.round(dx*i/(n||1)),t=y+Math.round(dy*i/(n||1)),k=key(l,t)
   if(!inside(l,t))continue
   if(val('tool')===3)plan.walls.delete(k)
   else if(plan.walls.size<350&&!at(l,t))plan.walls.add(k)
  }
 }
 function candidate(x,y){
  const b=drag.b,l=Math.floor(x-drag.dx+.5),t=Math.floor(y-drag.dy+.5)
  let next={...place(b,l,t),off:false}
  const list=plan.list.map(z=>z===b?next:z)
  return {next,list,ok:validPlan({...plan,list})}
 }
 function two(){
  const [a,b]=[...points.values()]
  return [Math.hypot(a[0]-b[0],a[1]-b[1])||1,(a[0]+b[0])/2,(a[1]+b[1])/2]
 }
 function cancelDrag(){
  if(drag?.wall)plan.walls=new Set(drag.before)
  drag=ghost=null;draw()
 }
 c.onpointerdown=e=>{
  e.preventDefault();c.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY])
  if(points.size>1){cancelDrag();pinch=two();return}
  let [x,y]=coord(e),l=Math.floor(x),t=Math.floor(y),b=inventory||at(l,t),tool=val('tool')
  if(!inventory&&b&&(val('layer')===1||val('layer')===2&&b.trap))b=null
  drag={px:e.clientX,py:e.clientY,l,t,b,dx:b?.off?b.s/2:x-b?.l,dy:b?.off?b.s/2:y-b?.t,pan:fight||tool===0||tool===1&&!b,sx:view.scrollLeft,sy:view.scrollTop,old:encode(plan)}
  if(!fight&&(tool===2||tool===3)){
   drag.wall=true;drag.before=[...plan.walls];drag.prev=[l,t];wall([l,t],[l,t]);draw()
  }
 }
 c.onpointermove=e=>{
  if(!points.has(e.pointerId))return
  points.set(e.pointerId,[e.clientX,e.clientY])
  if(points.size>1){const q=two();scale(zoom*q[0]/pinch[0],q[1],q[2]);pinch=q;return}
  if(!drag)return
  let dx=e.clientX-drag.px,dy=e.clientY-drag.py
  if(Math.hypot(dx,dy)<4&&!drag.moved)return
  drag.moved=true
  if(drag.pan){view.scrollLeft=drag.sx-dx;view.scrollTop=drag.sy-dy;return}
  let [x,y]=coord(e)
  if(drag.wall){let next=[Math.floor(x),Math.floor(y)];wall(drag.prev,next);drag.prev=next}
  else if(drag.b&&val('tool')===1){let q=candidate(x,y);ghost={...q.next,ok:q.ok}}
  draw()
 }
 c.onpointercancel=e=>{points.delete(e.pointerId);cancelDrag()}
 c.onpointerup=e=>{
  points.delete(e.pointerId)
  if(!drag||fight){drag=null;return}
  const {l,t,b,old,moved}=drag
  let message=''
  if(drag.wall){if(old!==encode(plan))message='Duvarlar güncellendi.';else if(val('tool')===2&&plan.walls.size===350)$('#note').textContent='350 duvar yerleşik. Önce duvar sil.'}
  else if(b&&val('tool')===4&&!moved){b.off=true;message=b.name+' listeye döndü.'}
  else if(b&&val('tool')===1&&(moved||b.off)){
   let q=candidate(...coord(e))
   if(q.ok){plan.list=q.list;message=b.name+' · X '+(q.next.l+1)+' / Y '+(q.next.t+1)}
   else $('#note').textContent='Yer dolu veya sınır dışında.'
  }else if(!moved&&inside(l,t)){
   selection=b||null
   $('#note').textContent=b?b.name+' · '+b.s+'×'+b.s+' · X '+(b.l+1)+' / Y '+(b.t+1)+(b.r?' · Menzil '+b.r:''):'X '+(l+1)+' / Y '+(t+1)+(plan.walls.has(key(l,t))?' · Duvar':'')
  }
  ghost=drag=null
  if(message){remember(old);changed(message)}else draw()
 }
 let variant=0
 function batch(){
  if(worker){stopBatch();return}
  if(dirty)evaluatePlan()
  reset();const token=++version
  const src='const dist='+dist+',key='+key+';'+battle+';onmessage=e=>{let p=e.data,out=[];for(let i=0;i<1008;i++){let k=i%3,s=Math.floor(i/3)%4,v=1+Math.floor(i/12),b=battle(p,k,s,v);while(!b.end)b.step();out.push({...b.stats(),v});if(i%36===35)postMessage(i+1)}postMessage(out)}'
  let url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
  try{worker=new Worker(url)}catch{ $('#report').textContent='Bu tarayıcıda toplu test açılamadı.';return }finally{URL.revokeObjectURL(url)}
  $('#batch').textContent='Durdur'
  worker.onerror=()=>{stopBatch();$('#report').textContent='Toplu test kesildi.'}
  worker.onmessage=e=>{
   if(token!==version)return
   if(typeof e.data==='number'){$('#report').textContent=e.data+' / 1.008 savaş';return}
   const rows=e.data;worker.terminate();worker=null;$('#batch').textContent='1.008 savaş'
   $('#report').innerHTML='<p>84 farklı giriş ve güç kombinasyonu × 12 senaryo. En yıkıcı saldırıları izle.</p>'
   for(let i=0;i<3;i++){
    const group=rows.filter(r=>r.kind===i),top=group.reduce((a,b)=>a.pct>=b.pct?a:b)
    let button=document.createElement('button')
    button.textContent=army[i]+' · Ort. %'+Math.round(group.reduce((a,b)=>a+b.pct,0)/group.length)+' · 3★ '+group.filter(r=>r.stars===3).length+'/336 · ▶ %'+top.pct
    button.onclick=()=>{reset();$('#army').value=i;$('#side').value=top.side;variant=top.v;toggle();view.scrollIntoView({block:'center'})}
    $('#report').append(button)
   }
  }
  worker.postMessage(plan)
 }
 $('#batch').onclick=batch

 function draw(){
  let flat=val('overlay')===3,sc={...plan,list:plan.list.filter(b=>!b.off)}
  if(c.height!==(flat?1656:1242)){c.height=flat?1656:1242;c.style.aspectRatio=view.style.aspectRatio=flat?'1':'4/3'}
  if(flat)paint(c,sc,fight,val('layer'),selection)
  else iso(c,sc,fight,val('layer'),selection,val('overlay'),ghost,$('#labels').checked,fight&&!fight.end?Math.min(1,elapsed/500):1)
  if(!fight)updateStock()
  let s=fight?.stats()
  $('#stat').textContent=s?Math.floor(s.time)+' sn · %'+s.pct+' yıkım · '+s.stars+' ★ · '+s.fired+' tuzak':''
  $('#start').textContent=playing?'Duraklat':fight?(fight.end?'Tekrar izle':'Devam et'):'Savaşı izle'
  if(fight)$('#note').textContent=(fight.end?'Bitti · ':'')+(s.bbTime?'BB '+s.bbTime+' sn içinde yıkıldı':'BB ayakta')+' · '+s.breach+' duvar kırıldı'
 }
 function reset(){
  variant=0;cancelAnimationFrame(raf);playing=false;fight=null;elapsed=0;selection=null
  $('#note').textContent='Bina bilgisi için dokun · İki parmakla yakınlaş'
  draw()
 }
 let painted=0
 function frame(t){
  if(!allowed()){dialog.close();return}
  if(!playing)return
  elapsed+=Math.min(t-last,250)*2**val('speed');last=t
  if(elapsed>=500){
   while(elapsed>=500&&!fight.end){fight.step();elapsed-=500}
   if(fight.end)playing=false
  }
  if(!playing||t-painted>=40){draw();painted=t}
  if(playing)raf=requestAnimationFrame(frame)
 }
 function toggle(){
  if(!fight||fight.end){const v=variant;reset();variant=v;fight=battle(plan,val('army'),val('side'),v);fight.step()}
  playing=!playing;cancelAnimationFrame(raf);last=performance.now();draw()
  if(playing)raf=requestAnimationFrame(frame)
 }
 function generate(existing){
  if(plan)remember(encode(plan));stopBatch();inventory=null;dirty=false
  let mode=val('mode'),best=Infinity
  for(let i=0;i<(existing?1:4);i++){
   let candidate=design(existing||Math.floor(Math.random()*900000)+100000,mode)
   let score=0
   for(let j=0;j<4;j++){
    let s=test(candidate,[2,0,1][mode],j)
    score+=s.pct+(mode===0&&s.bbTime?50:0)
   }
   if(score<best){plan=candidate;best=score}
  }
  try{localStorage.setItem('la.lab19.v1',JSON.stringify([mode,plan.seed]))}catch{}
  evaluatePlan()
 }
 function evaluatePlan(){
  dirty=false
  if(plan.list.some(b=>b.off)) {changed('Eksik yapıları yerleştir.');return}
  let mode=plan.mode
  results=Array.from({length:12},(_,i)=>test(plan,Math.floor(i/4),i%4))
  const worst=results.reduce((a,b)=>b.pct>a.pct?b:a),bb=plan.list[0],safe=results.filter(s=>!s.bbTime).length
  $('#why').innerHTML='<b>'+names[mode]+' · #'+plan.seed+'</b><p>'+[
   'Belediye binası merkezde tutulur. Seçim sırasında BB kaybına ek ceza uygulanır.',
   'Bir hava savunması merkezde, diğerleri çevreye yayılır. Böylece saldırı farklı noktalarda ateş altında kalır.',
   'İç duvarlarda sadece iki geçiş bırakılır. Kara birliklerinin duvar kırarken ateş altında kalması hedeflenir.'
  ][mode]+' BB başlangıcı ('+(bb.l+1)+', '+(bb.t+1)+').</p><p>Dört aday, dört yönden '+army[[2,0,1][mode]].toLowerCase()+' saldırısıyla karşılaştırıldı. BB 12 testin '+safe+' tanesinde ayakta kaldı.</p><b>En fazla yıkım</b><p>'+edges[worst.side]+' giriş · '+army[worst.kind]+' · %'+worst.pct+'<br>'+ (worst.bbTime?'BB '+worst.bbTime+' sn içinde düştü.':'BB korundu.')+' '+worst.breach+' duvar kırıldı, '+worst.fired+' tuzak tetiklendi.</p>'
  if(plan.edited)$('#why').innerHTML='<b>Özel yerleşim</b><p>BB ('+(bb.l+1)+', '+(bb.t+1)+') · '+plan.walls.size+' duvar. BB 12 saldırının '+safe+' tanesinde korundu.</p><p>En çok hasar '+edges[worst.side].toLowerCase()+' girişten '+army[worst.kind].toLowerCase()+' saldırısında oluştu (%'+worst.pct+'). '+(worst.kind===0?'Bu kanattaki hava savunmalarının menzillerini kontrol et.':'Bu kanattaki geçişleri ve tuzakları gözden geçir.')+'</p>'
  $('#table').innerHTML=results.map((s,i)=>'<button data-i="'+i+'" class="'+(s===worst?'focus':'')+'">'+army[s.kind]+' · '+edges[s.side]+'<br>%'+s.pct+' / '+s.stars+' ★</button>').join('')
  $('#army').value=worst.kind;$('#side').value=worst.side
  reset()
 }
 $('#table').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  const s=results[b.dataset.i];$('#army').value=s.kind;$('#side').value=s.side;reset();toggle()
  $('#view').scrollIntoView({block:'center'})
 }
 $('#start').onclick=toggle;$('#reset').onclick=reset
 for(let id of ['army','side','layer'])$('#'+id).onchange=reset
 $('#mode').onchange=$('#new').onclick=()=>generate()
 $('#close').onclick=()=>dialog.close()
 $('#save').onclick=()=>{
  let out=document.createElement('canvas'),sc={...plan,list:plan.list.filter(b=>!b.off)}
  if(val('overlay')===3){out.width=1840;out.height=2680;paint(out,sc,null,val('layer'),null,true)}
  else{out.width=2944;out.height=2208;iso(out,sc,null,val('layer'),null,val('overlay'),null,$('#labels').checked)}
  out.toBlob(blob=>{
   if(!blob||!dialog.open)return
   let url=URL.createObjectURL(blob),a=document.createElement('a')
   a.href=url;a.download='BB19-'+plan.seed+'-'+val('layer')+'.png';ui.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
  })
 }
 let watch=setInterval(()=>{if(!allowed())dialog.close()},1000)
 dialog.onclose=()=>{stopBatch();clearInterval(watch);cancelAnimationFrame(raf);dialog.remove()}
 dialog.showModal()
 let saved
 try{saved=JSON.parse(localStorage.getItem('la.lab19.v1'))}catch{}
 if(Array.isArray(saved)&&names[saved[0]]&&Number.isInteger(saved[1])&&saved[1]>0){$('#mode').value=saved[0];generate(saved[1])}
 else generate()
}
