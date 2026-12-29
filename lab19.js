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
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),key=(x,y)=>y*44+x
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
function battle(plan,kind,side){
 const all=plan.list.map(b=>({...b})),build=all.filter(b=>!b.trap),traps=all.filter(b=>b.trap),walls=new Map([...plan.walls].map(k=>[k,50]))
 const units=Array.from({length:18},(_,i)=>{
  let air=kind===0||kind===2&&i%2===0,x=9+(i%6)*5+i%3*.4,y=-.3
  for(let a=0;a<side;a++)[x,y]=[44-y,x]
  return {x,y,air,hp:air?420:590,wait:Math.floor(i/6)*5,slow:0}
 })
 let tick=0,dead=0,end=false,bbTime=0,breach=0,fired=0,shots=[],open=[],fallen=[]
 function step(){
  if(end)return
  tick++;shots=[]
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
    if(z.hp<=0){dead++;fallen.push(z);if(z.code==='BB')bbTime=tick/2}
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
export function openLab(allowed){
 if(!allowed()||document.querySelector('#lab19'))return
 const dialog=document.createElement('dialog')
 dialog.id='lab19';dialog.style.cssText='width:min(970px,98vw);max-width:98vw;max-height:94dvh;overflow:auto;overscroll-behavior:contain'
 document.body.append(dialog)
 const root=document.createElement('div');dialog.append(root)
 const ui=root.attachShadow({mode:'open'}),$=s=>ui.querySelector(s)
 const choose=(id,options,title)=>'<select id="'+id+'" aria-label="'+title+'">'+options.map((x,i)=>'<option value="'+i+'">'+x+'</option>').join('')+'</select>'
 ui.innerHTML=`<style>
 *{box-sizing:border-box}main{background:#101925;color:#edf3ff;font:14px/1.45 system-ui;padding:12px}header,.row{display:flex;gap:6px;align-items:center;margin:7px 0}header{justify-content:space-between;margin:0}h2{font-size:19px;margin:0}small,p,details{color:#b4c5d7}p{margin:8px 0}small{font-size:12px}b,summary{color:#ffd17b}summary{cursor:pointer}button,select{min-height:41px;background:#223248;border:1px solid #354b66;color:white;border-radius:10px;font:600 14px system-ui;padding:6px 9px;cursor:pointer;min-width:0}select{font-size:16px;flex:1}button:disabled{opacity:.5}.hot{background:#ffc563;color:#241b0c;border:none;flex:1}#view{overflow:auto;border-radius:10px;max-height:65dvh}canvas{display:block;width:100%;aspect-ratio:1}section{min-width:0}article{background:#192638;border-radius:13px;padding:11px;margin:10px 0}#stat{font-variant-numeric:tabular-nums;font-weight:bold;color:#82ecdb}#table{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}#table button{padding:5px 1px;font-size:12px}#table .focus{border-color:#ffbf5b;color:#ffdb8e}#note{min-height:40px}#png{width:100%}#key{columns:2;font-size:12px}#key div{break-inside:avoid;margin-bottom:4px}
 @media(min-width:780px){.grid{display:grid;grid-template-columns:1.45fr 1fr;gap:16px}main{padding:18px}}
 </style><main>
 <header><h2><b>BB19</b> · Savunma atölyesi</h2><button id="close" aria-label="Kapat">✕</button></header>
 <small>Yönetici • Yaklaşık savaş modeli • Gerçek oyun kaydı değildir.</small>
 <div class="grid"><section>
 <div class="row">${choose('mode',names,'Düzen amacı')}<button id="new">Yeni düzen</button></div>
 <div class="row">${choose('layer',['Tüm plan','Duvarlar','Binalar','Tuzaklar'],'Plan katmanı')}<button id="zoom">1× büyüt</button><button id="save">PNG</button></div>
 <div id="view"><canvas width="1380" height="1380" aria-label="44 karelik köy planı"></canvas></div>
 <div id="note"></div><div id="stat"></div>
 <div class="row">${choose('army',army,'Ordu')}${choose('side',edges.map(e=>e+' giriş'),'Giriş')}${choose('speed',['1×','2×','4×','8×'],'Hız')}</div>
 <div class="row"><button class="hot" id="start">Savaşı izle</button><button id="reset">Plana dön</button></div>
 <small>Turkuaz birlikler havadan, yeşiller karadan ilerler. Kırmızı çizgiler savunma ateşidir.</small>
 </section><section>
 <article id="why"></article>
 <b>12 deneme savaşı</b><p>Bir sonuca dokunarak o saldırıyı izle. Yüzde, yıkılan binaların oranıdır.</p><div id="table"></div>
 <article><b>Elle yerleştirme</b><p>Önce duvarları, sonra binaları ve tuzakları seç. Sol üst kare (1, 1). X sağa, Y aşağı artar. Ayrıntı için haritaya dokun.</p>
 <details><summary>Bina ve tuzak kodları</summary><div id="key"></div></details></article>
 <details open><summary>Modelin sınırları</summary><p>Her dalgada 6, toplam 18 birlik en yakın binaya ilerler. Kara birlikleri duvar kırar. Menzil, hasar, tuzaklar ve 180 saniyelik süre basitleştirilmiştir. Kahramanlar, büyüler, özel hedef seçimi ve gerçek seviye değerleri modellenmez.</p><p>Birleşik savunmaları varsayan şematik bir taslaktır. 350 duvar kullanılır. Bina boyutlarını, adetleri ve kalan özel yapıları kendi köyünde kontrol et.</p></details>
 </section></div></main>`
 let plan,fight,results,selection,playing=false,raf,last,elapsed=0,zoom=1
 const c=$('canvas'),val=id=>+$('#'+id).value
 $('#speed').value=2
 $('#key').innerHTML=Object.entries(types).map(([k,[name,n]])=>'<div><b>'+k+'</b> '+name+' ×'+n+'</div>').join('')
 function draw(){
  paint(c,plan,fight,val('layer'),selection)
  let s=fight?.stats()
  $('#stat').textContent=s?Math.floor(s.time)+' sn · %'+s.pct+' yıkım · '+s.stars+' ★ · '+s.fired+' tuzak':''
  $('#start').textContent=playing?'Duraklat':fight?(fight.end?'Tekrar izle':'Devam et'):'Savaşı izle'
  if(fight)$('#note').textContent=(fight.end?'Bitti · ':'')+(s.bbTime?'BB '+s.bbTime+' sn içinde yıkıldı':'BB ayakta')+' · '+s.breach+' duvar kırıldı'
 }
 function reset(){
  cancelAnimationFrame(raf);playing=false;fight=null;elapsed=0;selection=null
  $('#note').textContent='Altın duvar · Mor savunma · Mavi hava savunması · Pembe tuzak'
  draw()
 }
 function frame(t){
  if(!allowed()){dialog.close();return}
  if(!playing)return
  elapsed+=Math.min(t-last,250)*2**val('speed');last=t
  if(elapsed>=500){
   while(elapsed>=500&&!fight.end){fight.step();elapsed-=500}
   if(fight.end)playing=false
   draw()
  }
  if(playing)raf=requestAnimationFrame(frame)
 }
 function toggle(){
  if(!fight||fight.end){reset();fight=battle(plan,val('army'),val('side'));fight.step()}
  playing=!playing;cancelAnimationFrame(raf);last=performance.now();draw()
  if(playing)raf=requestAnimationFrame(frame)
 }
 function generate(existing){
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
  results=Array.from({length:12},(_,i)=>test(plan,Math.floor(i/4),i%4))
  const worst=results.reduce((a,b)=>b.pct>a.pct?b:a),bb=plan.list[0],safe=results.filter(s=>!s.bbTime).length
  $('#why').innerHTML='<b>'+names[mode]+' · #'+plan.seed+'</b><p>'+[
   'Belediye binası merkezde tutulur. Seçim sırasında BB kaybına ek ceza uygulanır.',
   'Bir hava savunması merkezde, diğerleri çevreye yayılır. Böylece saldırı farklı noktalarda ateş altında kalır.',
   'İç duvarlarda sadece iki geçiş bırakılır. Kara birliklerinin duvar kırarken ateş altında kalması hedeflenir.'
  ][mode]+' BB başlangıcı ('+(bb.l+1)+', '+(bb.t+1)+').</p><p>Dört aday, dört yönden '+army[[2,0,1][mode]].toLowerCase()+' saldırısıyla karşılaştırıldı. BB 12 testin '+safe+' tanesinde ayakta kaldı.</p><b>En fazla yıkım</b><p>'+edges[worst.side]+' giriş · '+army[worst.kind]+' · %'+worst.pct+'<br>'+ (worst.bbTime?'BB '+worst.bbTime+' sn içinde düştü.':'BB korundu.')+' '+worst.breach+' duvar kırıldı, '+worst.fired+' tuzak tetiklendi.</p>'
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
 $('#zoom').onclick=e=>{
  zoom=zoom===3?1:zoom+1;c.style.width=zoom*100+'%';e.target.textContent=zoom===3?'1× dön':(zoom+1)+'× büyüt'
 }
 $('#zoom').textContent='2× büyüt'
 c.onclick=e=>{
  if(fight)return
  let r=c.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)*46/r.width)-1,y=Math.floor((e.clientY-r.top)*46/r.height)-1
  if(x<0||y<0||x>=44||y>=44)return
  selection=val('layer')===1?null:plan.list.find(b=>b.a.includes(key(x,y))&&!(b.trap&&val('layer')===2))
  let b=selection
  $('#note').textContent=b?b.name+' · X '+(b.l+1)+' / Y '+(b.t+1)+' · '+b.s+'×'+b.s:(plan.walls.has(key(x,y))?'Duvar':'Kare')+' · X '+(x+1)+' / Y '+(y+1)
  draw()
 }
 $('#save').onclick=()=>{
  let out=document.createElement('canvas');out.width=1840;out.height=2680
  paint(out,plan,null,val('layer'),null,true)
  out.toBlob(blob=>{
   if(!blob||!dialog.open)return
   let url=URL.createObjectURL(blob),a=document.createElement('a')
   a.href=url;a.download='BB19-'+plan.seed+'-'+val('layer')+'.png';ui.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
  })
 }
 let watch=setInterval(()=>{if(!allowed())dialog.close()},1000)
 dialog.onclose=()=>{clearInterval(watch);cancelAnimationFrame(raf);dialog.remove()}
 dialog.showModal()
 let saved
 try{saved=JSON.parse(localStorage.getItem('la.lab19.v1'))}catch{}
 if(Array.isArray(saved)&&names[saved[0]]&&Number.isInteger(saved[1])&&saved[1]>0){$('#mode').value=saved[0];generate(saved[1])}
 else generate()
}
