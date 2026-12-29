'use strict';
const scout=(()=>{
 const book=ArmyBook,panel=$('#scout'),guide=$('#league-guide'),cards=$('#scouting'),elite=$('#elite')
 const n=x=>Number.isFinite(x)?fmt(+x.toFixed(2)):'—'
 const shortTime=x=>new Date(x).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 const avg=(rows,k)=>book.mean(rows,k)
 const wrap=(id,title,i,small)=>'<button type="button" data-lab="'+id+'">'+icon(i,22)+'<span><b>'+esc(title)+'</b><small>'+esc(small)+'</small></span>'+icon('chevron-right',16)+'</button>'
 let world,focus,abort,eliteCtrl,eliteTag='',eliteEntries,eliteTime=0,eliteError=false,guideTier=35
 const memo=new Map()
 const armyLabel=a=>a.u.slice(0,2).map(t=>t.name).join(' + ')
 const controls=(field,opts,selected)=>'<div class="pick">'+opts.map(([k,v])=>'<button type="button" data-'+field+'="'+k+'" aria-pressed="'+(selected===k)+'">'+esc(v)+'</button>').join('')+'</div>'
 const best=r=>r?.rank?'#'+n(r.rank):'—'
 function guideView(){
  guideTier=s.tier;const l=rules(guideTier),leg=guideTier===36
  guide.innerHTML=controls('tier',[[36,'Efsane I'],[35,'Efsane II'],[34,'Efsane III'],[33,'Elektro 33'],[27,'Titan']],guideTier>=25&&guideTier<=27?27:guideTier)+
    (guideTier<=27?controls('tier',[[25,'Titan 25'],[26,'Titan 26'],[27,'Titan 27']],guideTier):'')
  const elements=$('#intro .welcome')
  elements.querySelector('h2').innerHTML=icon('chart-column')+l.title+' · '+(leg?'Dünya sırası':'Grup dağılımı')
  elements.querySelector('p').textContent=leg?'Günde 8 saldırı · Haftalık düşme kontrolü':'Haftada '+l.max+' saldırı · 100 kişilik grup örneği'
  const below=guideTier===34?'Elektro 33':rules(guideTier-1).title,above=leg?'':rules(guideTier+1).title
  const zones=leg?[['crown','En üst lig','Efsane I','Yükselme yok'],['shield-check','Ligde kalma','İlk 10.000','Hafta sonunda'],['chevrons-down','Düşme','10.001 ve altı','Efsane II’ye düşer']]:
   [['chevrons-up','Yükselme','1–'+l.up+'. sıra',above],['shield-check','Ligde kalma',(l.up+1)+'–'+(100-l.down)+'. sıra',l.title],['chevrons-down','Düşme',(101-l.down)+'–100. sıra',below]]
  $('#intro .zones').innerHTML=zones.map(([i,label,range,title])=>'<div><span>'+icon(i,17)+label+'</span><b>'+range+'</b><small>'+title+'</small></div>').join('')
  const badge=$('#summary img')
  if(badge&&guideTier!==35)badge.hidden=true
 }
 function render(){
  const landing=s.kind==='landing',weekly=s.kind==='group',legend=!!s.legend,active=groupAPI.signedIn()
  guide.hidden=!landing
  if(landing)guideView()
  if(!landing&&s.tier!==35&&$('#summary img'))$('#summary img').hidden=true
  cards.hidden=!active||(!landing&&!weekly&&!legend&&s.kind!=='missing')
  cards.innerHTML=cards.hidden?'':(portal.level()&&s.profile?wrap('mine','Oyuncu orduları','swords','Saldırı ve savunma'):'')+
    (portal.level()>=3&&weekly?wrap('anti','Anti-meta atölyesi','target','Plan ve oyun linkleri'):'')+
    (portal.level()>=3&&weekly?wrap('lineups','Savunma düzenleri','shield','Görüntüler ve linkler'):'')+
    (portal.level()&&weekly?wrap('group','Grup orduları','users','İlk 10 oyuncu'):'')+
    (portal.level()?wrap('meta','Popüler ordular','crown','Dünya ilk 10'):'')+wrap('world','Efsane I','trophy','Dünya ilk 100')+
    (weekly?wrap('compare','Karşılaştır','chart-column','İki oyuncu'):'')+portal.cards(wrap)
  elite.hidden=!legend
  if(!legend){
   eliteCtrl?.abort();eliteTag='';eliteEntries=null;eliteTime=0;eliteError=false;elite.innerHTML=''
  }else{
   if(eliteTag!==s.profile.tag){eliteCtrl?.abort();eliteTag=s.profile.tag;eliteTime=0;eliteEntries=null;eliteError=false}
   paintLegend()
   if(!eliteTime||Date.now()-eliteTime>45000||s.force){s.force=false;getLegend(s.profile.tag)}
  }
 }
 function board(signal){
  if(world&&Date.now()-world.loaded<60000)return Promise.resolve(world)
  return groupAPI.leaders(signal).then(data=>{
   if(signal.aborted||!groupAPI.signedIn())throw Error('expired')
   return world={...data,loaded:Date.now()}
  })
 }
 async function battles(tags,signal,fresh=false){
  let records=[],pending=[]
  for(const t of [...new Set(tags.filter(valid))]){
   const row=memo.get(t)
   if(!fresh&&row&&Date.now()-row.fetched<45000)records.push(row)
   else pending.push(t)
  }
  for(let i=0;i<pending.length;i+=5){
   if(signal.aborted)throw Error('cancelled')
   const part=await groupAPI.histories(pending.slice(i,i+5),signal,fresh).catch(()=>[])
   if(signal.aborted||!groupAPI.signedIn())throw Error('cancelled')
   for(const row of part){
    if(memo.size>=60)memo.delete(memo.keys().next().value)
    row.fetched=Date.now();memo.set(row.tag,row);records.push(row)
   }
  }
  if(!records.length)throw Error('unavailable')
  return records
 }
 async function getLegend(tag){
  eliteCtrl?.abort()
  const ctrl=eliteCtrl=new AbortController()
  eliteTime=Date.now()
  const deadline=setTimeout(()=>ctrl.abort(),19000)
  try{
   await Promise.allSettled([board(ctrl.signal).then(()=>{if(eliteCtrl===ctrl)paintLegend()}),
    battles([tag],ctrl.signal).then(x=>{if(eliteCtrl===ctrl){eliteEntries=x;eliteError=false;paintLegend()}}).catch(()=>{if(eliteCtrl===ctrl){eliteError=true;paintLegend()}})])
  }finally{clearTimeout(deadline)}
 }
 function paintLegend(){
  if(!s.legend||elite.hidden||!groupAPI.signedIn())return
  const l=s.legend,entry=world?.items.find(p=>p.tag===s.profile.tag)
  const rank=entry?.rank||l.rank
  const rows=book.collect(eliteEntries||[],{mode:'legend',side:'all'})
  const at=rows.filter(x=>x.attack),df=rows.filter(x=>!x.attack)
  const days=new Map()
  for(const r of rows){
   const k=new Date(r.date).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short'})
   if(!days.has(k))days.set(k,[])
   days.get(k).push(r)
  }
  elite.innerHTML='<div class="labtitle">'+icon('crown')+' Efsane I · Sezon özeti</div>'+
   metrics([['Kupa',n(l.cups)],['Dünya sırası',rank?'#'+n(rank):'Veri yok'],['En iyi sezon',best(l.best)],['Efsane kupası',n(l.total)]])+
   '<p class="labnote">'+(rank?(rank<=10000?'Şu anda ilk 10.000 içinde.':'Şu anda düşme bölgesinde.'):'Dünya sırası doğrulanamadı.')+' Hafta sonunda ilk 10.000 içinde kalanlar ligde kalır.</p>'+
   (eliteError?'<p class="labnote">Günlük yenilenemedi. Yenile düğmesiyle tekrar dene.</p>':'')+
   (!eliteEntries?(eliteError?'':'<p class="labnote">Savaşlar yükleniyor…</p>'):!rows.length?'<p class="labnote">Son kayıtlarda Efsane I savaşı yok.</p>':
    '<div class="labtitle">'+icon('swords')+' Son Efsane savaşları</div>'+
    metrics([['Alınan yıldız',n(at.reduce((a,b)=>a+b.stars,0))+' / '+at.length+' saldırı'],['Verilen yıldız',n(df.reduce((a,b)=>a+b.stars,0))+' / '+df.length+' savunma']])+
    ['atk','def'].map(side=>leagueCoach.form(rows.map(x=>({type:x.attack?'atk':'def',stamp:x.date,stars:x.stars,auto:x.automatic})),side)).join('')+
    [...days.entries()].map(([day,list])=>{
     const own=list.filter(x=>x.attack),other=list.filter(x=>!x.attack)
     const stat=xs=>xs.length?xs.length+' maç · '+xs.reduce((a,b)=>a+b.stars,0)+' ★':'—'
     return '<div class="dayline"><b>'+esc(day)+'</b><span>'+stat(own)+'</span><span>'+stat(other)+'</span></div>'
    }).join('')+'<p class="labnote">Türkiye takvim gününe göre saldırı ve savunma. Son 50 kayıtla sınırlı olduğu için günler eksik kalabilir.</p>'+
    rows.slice(0,4).map(rowHTML).join(''))+
    (portal.level()?'<button class="wide" data-lab="mine">Tüm kayıtları ve orduları incele '+icon('chevron-right')+'</button>':'')
 }
 function rowHTML(r){
  const a=portal.level()&&book.decode(r.code)
  return '<div class="warrow">'+icon(r.attack?'swords':'shield',17)+'<div><b>'+esc(r.opponent||r.oppTag||'Rakip')+'</b><small>'+(r.attack?'Saldırı':'Savunma')+' · '+esc(shortTime(r.date))+'</small></div><div><b>'+n(r.stars)+' ★</b><small>%'+n(r.dmg)+'</small></div>'+(a?'<a class="openarm" target="_blank" rel="noopener noreferrer" href="'+esc(a.url)+'">Ordu</a>':'<span>—</span>')+'</div>'
 }
 function heading(title){
  panel.innerHTML='<div class="labhead"><h2 id="scout-title">'+esc(title)+'</h2><button class="iconbtn" data-lab="close" aria-label="Kapat">'+icon('x')+'</button></div><div id="labbody"></div>'
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
 }
 const body=()=>$('#labbody')
 async function open(mode,payload=null,force=false){
  if(!groupAPI.signedIn()||(!portal.level()&&!['compare','world'].includes(mode)))return
  abort?.abort()
  const ctrl=abort=new AbortController(),signal=ctrl.signal
  const x=focus={mode,payload,period:'all',side:'atk',type:'rank',sort:'uses',limit:8,modeTab:'army'}
  if(mode==='compare'){heading('Oyuncu karşılaştır');compare();return}
  const title={mine:'Oyuncu orduları',player:'Oyuncu orduları',world:'Efsane I · Dünya ilk 100',meta:'Dünya liderlerinin orduları',group:'Grubun en popüler orduları',clan:'Klan orduları'}[mode]
  heading(title)
  body().innerHTML='<div class="scout-load" role="status">'+icon('refresh-cw')+' '+(mode==='world'?'Dünya sıralaması getiriliyor…':'Savaş kayıtları inceleniyor…')+'</div>'
  const timer=setTimeout(()=>ctrl.abort(),38000)
  try{
   let players
   if(mode==='world'||mode==='meta'){
    const result=await board(signal)
    if(focus!==x||!panel.open)return
    if(mode==='world'){worldTable(result);return}
    players=result.items.slice(0,10);x.caption='Efsane I · Dünya ilk '+players.length;x.type='legend'
   }else if(mode==='group'){
    players=s.rows.slice(0,10);x.caption=s.league.title+' · Grubun ilk '+players.length;x.type='ranked'
   }else if(mode==='clan'){
    players=payload.members.slice(0,10);x.caption=payload.name+' · Üye listesindeki ilk '+players.length
   }else{
    const player=payload||s.profile
    players=[player];x.caption=player.name+' · '+player.tag
    if(s.legend)x.type='legend'
   }
   x.players=players
   x.records=await battles(players.map(r=>r.tag),signal,force)
   if(focus!==x||!panel.open)return
   if(!book.collect(x.records,{mode:x.type,side:'atk'}).length&&x.players.length===1)x.type='all'
   paint()
  }catch{
   if(focus===x&&panel.open)body().innerHTML='<p>Veriler şu anda alınamadı.</p><button class="wide" data-lab="retry">Tekrar dene</button>'
  }finally{clearTimeout(timer)}
 }
 function worldTable(board){
  body().innerHTML='<p class="labnote">Supercell · '+esc(shortTime(board.checked))+' · Oyuncuya dokunarak profilini aç.</p>'+(portal.level()?'<button class="wide scout-player" data-lab="meta">'+icon('swords')+' İlk 10 oyuncunun orduları</button>':'')+board.items.map(r=>{
   const d=r.previousRank>0?r.previousRank-r.rank:0
   return '<button class="worldrow" data-visit="'+esc(r.tag)+'"><b>'+r.rank+'</b><span><b>'+esc(r.name)+'</b><small>'+esc(r.clan||r.tag)+'</small></span><small class="'+(d>0?'good':'')+'">'+(d?(d>0?'▲ ':'▼ ')+Math.abs(d):'')+'</small><strong>'+n(r.cups)+' '+icon('trophy',14)+'</strong></button>'
  }).join('')
 }
 function compare(){
  const choices=s.rows.map((r,i)=>'<option value="'+i+'">'+r.rank+'. '+esc(r.name)+' · '+esc(r.tag)+'</option>').join('')
  body().innerHTML='<div class="duel"><select aria-label="İlk oyuncu">'+choices+'</select><select aria-label="İkinci oyuncu">'+choices+'</select></div><div id="duelstats"></div>'
  const [a,b]=body().querySelectorAll('select')
  a.value=String(Math.max(0,s.rows.findIndex(r=>r.tag===s.profile?.tag)))
  b.value=a.value==='0'?'1':'0'
  const draw=()=>{
   const x=s.rows[+a.value],y=s.rows[+b.value]
   if(!x||!y)return
   const lines=[['Sıra',r=>r.rank+'.'],['Kupa',r=>n(r.cups)],['Saldırı',r=>n(r.a)],['Savunma',r=>n(r.d)],['Kalan saldırı',r=>r.a==null?'—':n(s.league.max-r.a)],['Kalan savunma',r=>r.d==null?'—':n(s.league.max-r.d)],['Yıldız',r=>n(r.stars)],['Yükselme',r=>promotionLabel(r)],['Tahmini kupa',r=>n(r.expected)],['Düşme riski',r=>percent(r.risk)]]
   $('#duelstats').innerHTML=lines.map(([k,v])=>'<div class="duelline"><b>'+v(x)+'</b><span>'+k+'</span><b>'+v(y)+'</b></div>').join('')+
    '<p class="labnote">'+(x.tag===y.tag?'Farklı bir rakip seç.':x.cups===y.cups?'İki oyuncunun kupası eşit.':esc((x.cups>y.cups?x:y).name)+' '+n(Math.abs(x.cups-y.cups))+' kupa önde.')+' Tahminler karşılaştırmanın açıldığı andaki verilere dayanır.</p>'
  }
  a.onchange=b.onchange=draw;draw()
 }
 function armyCard(g,i,total){
  const a=g.army
  const specs=[['Birlikler',a.u],['Büyüler',a.s],['Klan kalesi',a.i.concat(a.d)],['Kahramanlar ve ekipman',a.h]]
  const label=armyLabel(a)
  return '<article class="recipe"><div class="recipe-name"><span>'+(i+1)+'</span><h3>'+esc(label)+'</h3><b>'+percent(g.count*100/total)+'</b></div>'+
   '<div class="loadout">'+a.u.slice(0,4).map(r=>'<span>'+esc(r.text)+'</span>').join('')+'</div>'+
   '<div class="rates"><span>Kullanım<b>'+g.count+' / '+total+'</b></span><span>Üç yıldız<b>'+percent(100*g.triples/g.count)+'</b></span><span>Yıldız<b>'+n(g.stars)+' ★</b></span><span>Yıkım<b>%'+n(g.dmg)+'</b></span></div>'+
   '<details><summary>Ordu ayrıntıları · '+g.players+' oyuncu</summary>'+specs.filter(([,rows])=>rows.length).map(([label,rows])=>'<h4>'+label+'</h4><div>'+rows.map(v=>esc(v.text)).join(label.startsWith('Kahraman')?'<br>':' · ')+'</div>').join('')+
   '<h4>Son kullanım</h4><div>'+esc(shortTime(g.rows[0].date))+' · '+g.triples+' üç yıldız</div></details>'+
   '<div class="copyrow"><a class="gold" href="'+esc(a.url)+'" target="_blank" rel="noopener noreferrer">'+icon('gamepad-2',18)+' Oyunda aç</a><button class="soft" data-copyarmy="'+i+'">'+icon('copy',16)+' Linki kopyala</button></div></article>'
 }
 function paint(){
  const x=focus,now=Date.now(),start=x.period==='day'?now-86400000:x.period==='week'?week(now)*1000:0
  const rows=book.collect(x.records,{mode:x.type,side:x.side,start}),stats=book.group(rows)
  const total=stats.reduce((sum,r)=>sum+r.count,0)
  const play=x.modeTab==='army',gear=x.modeTab==='gear'
  const kits=gear?book.equipmentUse(stats):[]
  const kitView=()=>'<p class="labnote">Her kahraman için ekipman ikilisinin kullanım payı, ekipmanı bilinen savaşlardan hesaplanır.</p>'+(
   kits.slice(0,x.limit).map(k=>{
    const uses=kits.filter(v=>v.hero===k.hero).reduce((n,r)=>n+r.count,0)
    return '<article class="recipe"><div class="labcaption"><b>'+esc(k.hero)+'</b><strong>'+percent(k.count*100/uses)+'</strong></div><div class="loadout">'+k.gear.map(g=>'<span>'+esc(g)+'</span>').join('')+'</div><div class="labnote">'+k.count+' / '+uses+' kullanım · '+k.triples+' üç yıldız ('+percent(100*k.triples/k.count)+')</div></article>'
   }).join('')||'<p>Bu savaşlarda ekipman bilgisi yok.</p>')
  if(x.sort==='triples')stats.sort((a,b)=>(b.triples+1)/(b.count+2)-(a.triples+1)/(a.count+2)||b.count-a.count)
  x.stats=stats
  const modes=[['rank','Lig maçları'],['all','Tüm savaşlar'],['homeVillage','Köy savaşları'],['legend','Efsane I'],['ranked','Haftalık lig']]
  for(const m of new Set(x.records.flatMap(a=>a.items.map(r=>r.mode))))if(!modes.some(([k])=>m===k))modes.push([m,({clanWar:'Klan savaşı',clanWarLeague:'Klan Ligi'})[m]||m])
  const select=(id,title,list,chosen)=>'<select data-option="'+id+'" aria-label="'+title+'">'+list.map(([k,v])=>'<option value="'+esc(k)+'" '+(chosen===k?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select>'
  const terms=x.side==='def'?'Savunmada karşılaşılan ordular':'Saldırıda kullanılan ordular'
  const reload='<button class="iconbtn" data-lab="retry" aria-label="Savaşları yeniden getir">'+icon('refresh-cw',17)+'</button>'
  body().innerHTML='<div class="labcaption"><b>'+esc(x.caption)+'</b>'+reload+'</div>'+
   controls('tabmode',[['army','Ordular'],['gear','Ekipmanlar'],['battles','Savaş günlüğü']],x.modeTab)+
   '<div class="duel">'+select('type','Savaş türü',modes,x.type)+select('period','Dönem',[['all','Son kayıtlar'],['week','Bu hafta'],['day','Son 24 saat']],x.period)+'</div>'+
   controls('side',[['atk','Saldırı'],['def','Savunma']],x.side)+
   '<p class="labnote">'+n(x.records.length)+' / '+x.players.length+' oyuncu · '+rows.length+' savaş · '+total+' ordu kodu. Oyuncu başına son 50 kayda kadar. '+(x.records.length!==x.players.length?'Bazı oyuncuların kayıtlarına ulaşılamadı. ':'')+(x.mode==='clan'?'Klan üyelerinin herkese açık savaşları. Klan savaşı filtresi kayıtta bu bilgi varsa görünür. ':'')+(play?'Yüzdeler kodu bulunan savaşlar içindir.':'')+'</p>'+
   (!rows.length?'<p class="scout-empty">Bu seçimde savaş bulunamadı. Dönemi veya savaş türünü değiştir.</p>':
    gear?kitView():play?'<div class="labtitle">'+icon(x.side==='def'?'shield':'swords',18)+terms+'</div>'+
     (total?controls('order',[['uses','En çok kullanılan'],['triples','Üç yıldız başarısı']],x.sort)+
     (x.sort==='triples'?'<p class="labnote">Az kullanılan orduların etkisini dengelemek için sıralamada bir başarılı ve bir başarısız örnek eklenir. Kartlardaki oranlar gerçek sonuçlardır.</p>':'')+
     stats.slice(0,x.limit).map((g,i)=>armyCard(g,i,total)).join(''):'<p>Bu savaşlarda ordu kodu paylaşılmamış.</p>'):
    metrics([[x.side==='atk'?'Alınan yıldız':'Verilen yıldız',n(rows.reduce((a,b)=>a+b.stars,0))],['Yıkım ortalaması','%'+n(avg(rows,'dmg'))]])+
    rows.slice(0,x.limit).map(r=>rowHTML({...r,opponent:(x.players.length>1?(x.players.find(p=>p.tag===r.tag)?.name||r.tag)+' · ':'')+(r.opponent||r.oppTag||'Rakip')})).join(''))+
    ((gear?kits:play?stats:rows).length>x.limit?'<button class="wide" data-lab="more">Daha fazla göster</button>':'')+
    '<p class="labnote">Son sorgu '+esc(shortTime(Math.min(...x.records.map(r=>r.checked))))+' · Supercell savaş günlüğü</p>'
 }
 panel.addEventListener('change',e=>{
  const k=e.target.dataset.option
  if(!['type','period'].includes(k)||!focus)return
  focus[k]=e.target.value;focus.limit=8;paint()
 })
 function close(){
  abort?.abort();focus=null;panel.close();panel.replaceChildren()
 }
 panel.addEventListener('cancel',e=>{e.preventDefault();close()})
 document.addEventListener('click',async e=>{
  if(e.target===panel){close();return}
  const b=e.target.closest('button');if(!b)return
  const d=b.dataset
  if(d.tier&&guide.contains(b)&&s.kind==='landing'){
   guideTier=+d.tier;s.tier=guideTier;s.league=rules(guideTier);window.render();return
  }
  if(!groupAPI.signedIn())return
  if(d.visit&&valid(d.visit)){
   close();$('#dialog').close();load(d.visit);scrollTo(0,0);return
  }
  if(d.scoutPlayer){
   const player=s.rows.find(p=>p.tag===d.scoutPlayer)
   if(player)open('player',player)
   return
  }
  if(['mine','world','meta','group','compare'].includes(d.lab)){open(d.lab);return}
  if(!focus)return
  if(d.lab==='close'){close();return}
  if(d.lab==='retry'){open(focus.mode,focus.payload,true);return}
  if(d.lab==='more'){focus.limit+=10;paint();return}
  if(d.copyarmy!==undefined){
   const url=focus.stats[+d.copyarmy]?.army.url
   if(!url)return
   try{await navigator.clipboard.writeText(url);b.textContent='Kopyalandı'}
   catch{
    let input=b.closest('.recipe').querySelector('input')
    if(!input){input=document.createElement('input');input.readOnly=true;input.setAttribute('aria-label','Ordu bağlantısı');b.closest('.recipe').append(input)}
    input.value=url;input.focus();input.select()
   }
   return
  }
  for(const [k,target] of [['side','side'],['tabmode','modeTab'],['order','sort']])if(d[k]){
   focus[target]=d[k];focus.limit=8;paint();return
  }
 })
 function reset(){
  close();world=null;memo.clear();eliteCtrl?.abort();eliteTag='';eliteTime=0;eliteEntries=null;elite.innerHTML='';cards.innerHTML=''
 }
 window.addEventListener('la:session',reset)
 window.addEventListener('la:access',()=>{reset();$('#dialog').close();$('#modal').replaceChildren();render()})
 return {render,battles,clan:c=>open('clan',c)}
})()
scout.render()
