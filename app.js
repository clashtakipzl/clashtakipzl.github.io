'use strict';
const $=s=>document.querySelector(s),icon=(name,size=19)=>`<svg width="${size}" height="${size}" class="ico" aria-hidden="true"><use href="icons.svg#i-${name}"/></svg>`;
document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(k,def){try{return JSON.parse(localStorage.getItem('ligarena.'+k))??def}catch{return def}}
function save(k,v){try{localStorage.setItem('ligarena.'+k,JSON.stringify(v))}catch{}}
const {rules,week,calc,example}=arenaModel,fmt=n=>n.toLocaleString('tr-TR'),percent=n=>n==null?'—':n>0&&n<.1?'&lt;%0,1':n<100&&n>99.9?'&gt;%99,9':'%'+fmt(+n.toFixed(1));
const normalize=v=>{let s=v.trim();try{if(s.includes('://'))s=new URL(s).searchParams.get('tag')||'';s=decodeURIComponent(s)}catch{return ''}return '#'+s.replace(/\s/g,'').replace(/^#/,'').toUpperCase().replaceAll('O','0')};
const valid=t=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t),clock=t=>new Date(t).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}),enc=encodeURIComponent;
let s={},filter='all',sort='rank',dir=1,term='',page=0,feedFilter='all',limit=9,serial=0,busy=false,timer,ttl=read('ttl',15),favorites=read('favs',[]),worker=read('worker',''),toastTimer;
const toast=t=>{clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').className='on';toastTimer=setTimeout(()=>$('#toast').className='',3300)};
const note=t=>$('#message').innerHTML=t?icon('circle-alert')+'<span>'+esc(t)+'</span>':'';
function reset(){filter='all';term='';page=0;sort='rank';dir=1;limit=9;feedFilter='all';$('#find').value='';$('#findbar').hidden=true;$('#dashboard').className='';$('#tabs button').className='active';$('#tabs button+button').className=''}
function demo(){
 ++serial;clearTimeout(timer);reset();busy=false;document.body.classList.remove('pending');$('#search').classList.remove('loading');$('#tag').value='';note('');
 const league=rules(35),rows=calc(example(),league);
 s={kind:'demo',tier:35,league,rows,events:[0,3,1,5,2,7,12,6,10].map((n,i)=>({player:rows[n].name,tag:rows[n].tag,type:[1,4,5,8].includes(i)?'def':'atk',time:['14:36','14:34','14:30','14:22','14:18','14:09','13:58','13:51','13:40'][i],stars:[3,2,3,2,1,2,3,3,2][i],dmg:[100,87,100,94,49,79,100,100,86][i],gain:[40,12,40,30,25,15,40,40,12][i]}))};render()
}
async function json(path,signal,host='https://api.clashk.ing/v2/'){
 const r=await fetch(host+path,{cache:'no-store',signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!r.ok)throw Error(r.status===429?'Sorgu sınırına ulaşıldı. Biraz sonra tekrar dene.':'Veri servisine ulaşılamadı ('+r.status+').');
 return r.json();
}
function members(list){
 return list.map((r,i)=>({name:r.name??r.playerName,tag:r.tag??r.playerTag,th:r.townHallLevel??r.townHall,clan:r.clanName,cups:r.leagueTrophies??0,stars:r.attackStars??r.attackStarCount,a:(r.attackWins??r.attackWinCount??0)+(r.attackLosses??r.attackLoseCount??r.attackLossCount??0),d:(r.defenseWins??r.defenseWinCount??0)+(r.defenseLosses??r.defenseLoseCount??r.defenseLossCount??0),order:r.placement??i+1})).sort((a,b)=>b.cups-a.cups||a.order-b.order).map((r,i)=>({...r,rank:i+1}))
}
function battleEvents(log,p){
 let out=[];
 for(const [k,type] of [['attacks','atk'],['defenses','def']]){
  for(const item of (log?.[k]||[])){
   if(item.automatic||!item.time)continue;
   const stamp=Date.parse(item.time.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/,'$1-$2-$3T$4:$5:$6'));
   if(!Number.isFinite(stamp))continue;
   out.push({type,player:p.name,tag:p.tag,opp:item.opponent?.name,stamp,time:new Date(stamp).toLocaleString('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}),stars:item.stars,dmg:item.destructionPercentage,gain:item.trophies});
  }
 }
 return out.sort((a,b)=>b.stamp-a.stamp)
}
function changes(old,rows,global){
 const before=new Map(old.map(r=>[r.tag,r])),out=[];
 for(const r of rows){
  const o=before.get(r.tag);if(!o)continue;
  const a=r.a-o.a,d=r.d-o.d,delta=r.cups-o.cups,jump=o.rank-r.rank;
  if(!delta&&!jump&&!a&&!d)continue;
  let text=[];if(a>0)text.push(a+' saldırı');if(d>0)text.push(d+' savunma');if(jump)text.push(o.rank+'. → '+r.rank+'. sıra');
  out.push({player:r.name,tag:r.tag,type:global?'move':a&&d?'both':a?'atk':d?'def':'move',time:clock(Date.now()),stamp:Date.now(),change:text.join(' · ')||'Kupa değişimi',gain:delta})
 }
 return out;
}
function schedule(delay=ttl){
 clearTimeout(timer);if(!s.profile||s.kind==='manual'||!ttl||document.hidden)return;
 timer=setTimeout(()=>load(s.profile.tag,true),delay*1000)
}
async function load(tag,auto=false){
 if(!valid(tag)){note('Geçerli bir oyuncu etiketi gir. Etiketi oyun profilinden kopyalayabilirsin.');return}
 if(auto&&busy)return;
 const id=++serial,ctrl=new AbortController(),wait=setTimeout(()=>ctrl.abort(),18000),get=p=>json(p,ctrl.signal);
 clearTimeout(timer);busy=true;note('');if(!auto){$('#message').innerHTML=icon('search')+' Oyuncu ve grup bilgileri aranıyor…';document.body.classList.add('pending')}$('#search').classList.add('loading');$('#refresh').classList.add('spin');
 const path='player/'+enc(tag),start=week(),same=s.profile?.tag===tag&&s.week===start;
 try{
 let profile,group,log,history=[],backend=false,err='';
 if(worker){
  try{
   const direct=await json('?tag='+enc(tag),ctrl.signal,worker);
   if(direct.profile.tag!==tag)throw Error();
   profile=direct.profile;group=direct.group;log=direct.log;backend=true;
  }catch{err='Özel bağlantı yanıt vermedi. Açık kaynağa geçildi.'}
 }
 if(!profile){
  const [search,h]=await Promise.all([get('player/search?query='+enc(tag)),get(path+'/ranked/history').catch(()=>null)]);
  profile=search.items?.find(r=>r.tag===tag);
  const entry=h?.items?.find(i=>Number(i.seasonId)>=start-43200&&Number(i.seasonId)<start+604800);
  if(entry&&!profile)profile={...entry,leagueTier:entry.league};
  if(!profile)throw Error('Bu etiket veri kaynağında bulunamadı. Etiketi veya oyuncunun kayıt durumunu kontrol et.');
  if(!h)err='Grup sorgusu yanıt vermedi.';
  if(entry?.leagueGroupId){
   [group,log]=await Promise.all([get('ranked/'+enc(entry.seasonId)+'/groups/'+enc(entry.leagueGroupId)).catch(()=>null),get(path+'/ranked/'+enc(entry.seasonId)+'/battlelog').catch(()=>null)]);
   if(!group)err='Grup listesi şu anda alınamadı.';
  }
 }
 if(id!==serial)return;
 let tier=(group?.league?.id||profile.leagueTier?.id||105000000)-105000000;
 if(tier<0||tier>36)tier=0;
 let rows,league,events=[],kind,groupId;
 if(group?.members?.some(m=>(m.tag??m.playerTag)===tag)&&tier>0&&tier<36){
  kind='group';groupId=group.leagueGroupId;rows=members(group.members);league=rules(tier,rows.length);
  if(group.maxBattles>0&&group.maxBattles<=56)league.max=group.maxBattles;
  if(same&&s.groupId===groupId&&s.kind==='group'&&rows.length===s.rows.length&&rows.every((r,i)=>['tag','cups','a','d','stars'].every(k=>r[k]===s.rows[i][k]))) rows=s.rows;
  else calc(rows,league);
  events=battleEvents(log,profile);
 }else{
  if(same&&s.kind==='group'&&auto)throw Error('Grup listesine ulaşılamadı. Son başarılı veri korunuyor.');
  kind='global';league=rules(tier);
  const [general,past]=await Promise.all([tier?get('leaderboard/league/'+(105000000+tier)).catch(()=>null):null,same&&s.history?.length?s.history:get(path+'/league/history').then(p=>p.items).catch(()=>[])]);
  if(id!==serial)return;
  if(!general&&tier&&same&&s.rows.length&&auto)throw Error('Lig sıralaması yenilenemedi. Son veri korunuyor.');
  rows=(general?.items||[]).map(m=>({rank:m.rank,tag:m.tag,name:m.name,clan:m.clan?.name,th:m.townhall_level,cups:m.trophies}));
  history=past||[];
  if(tier&&!general)err='Lig geneli alınamadı.';
 }
 if(id!==serial)return;
 const carry=same&&kind===s.kind&&s.groupId===groupId&&tier===s.tier;
 if(!auto||!carry)reset();
 if(carry){
  const delta=changes(s.rows,rows,kind==='global');
  if(delta.length)toast(delta.length+' oyuncunun verisi değişti');
  events=[...delta,...events,...s.events.filter(e=>e.change)].sort((a,b)=>b.stamp-a.stamp).slice(0,400)
 }
 s={kind,tier,profile,rows,league,events,history,groupId,backend,week:start,checked:Date.now(),err};
 if(!auto){$('#tag').value=tag.slice(1);save('last',tag);setHash(tag)}
 note('');render();schedule();
 }catch(e){
 if(id!==serial)return;
 const msg=e.name==='AbortError'?'Bağlantı zaman aşımına uğradı.':e instanceof TypeError?'Veri kaynağına erişilemiyor. Bağlantını kontrol et.':e.message;
 if(auto){s.err=msg;stamp()}else note(tag+' · '+msg);
 schedule(Math.max(ttl,45))
 }finally{
 clearTimeout(wait);if(id===serial){busy=false;document.body.classList.remove('pending');$('#search').classList.remove('loading');$('#refresh').classList.remove('spin')}
 }
}
function setHash(tag){try{history.replaceState(null,'',location.pathname+(tag||''))}catch{}}
function timeLeft(){
 const node=$('#countdown');if(!node)return;
 let left=Math.max(0,Math.floor(((s.week||week())+604800)-Date.now()/1000));
 const units=[86400,3600,60,1].map((t,i)=>{let x=Math.floor(left/t);left%=t;return String(x).padStart(2,'0')+['g','sa','dk','sn'][i]});
 node.textContent=units.join(' ')
}
function stamp(){
 $('#stamp').innerHTML=s.kind==='demo'?'Örnek savaş sonuçları':s.kind==='manual'?'Elle girilen grup':(s.backend?'Supercell':'ClashKing')+' · '+esc(s.err||'')+(s.err?'<br>':'')+'Son kontrol '+clock(s.checked)+' · '+(ttl?ttl+' sn arayla':'Duraklatıldı')
}
const zoneTitle={up:'Yükselme',stay:'Ligde kalma',down:'Düşme'};
function render(){
 const l=s.league,p=s.profile,global=s.kind==='global',sample=s.kind==='demo',manual=s.kind==='manual';
 const me=p&&s.rows.find(r=>r.tag===p.tag);
 $('#summary').innerHTML=`<div class="league"><img src="badge.webp" alt=""><div><h2>${esc(l.title)} ${sample||manual?'<small class="sample">'+(sample?'Örnek grup':'Elle girildi')+'</small>':''}</h2>
 <div class="muted">${p?'<button data-action="favorite" aria-label="Favoriyi değiştir" class="fav '+(isFav(p.tag)?'marked':'')+'">'+icon('star',17)+'</button><b>'+esc(p.name)+'</b> '+esc(p.tag):icon('users',17)+' '+s.rows.length+' oyuncu'}${p?.townHallLevel?' · BB '+esc(p.townHallLevel):''}</div></div></div>
 ${l.max?'<div class="stat win">'+icon('chevrons-up',24)+'<div><small>Yükselme</small><b>'+(s.tier===36?'En üst lig':s.tier>=34||!global?'İlk '+l.up:'İlk %'+l.rate)+'</b></div></div><div class="stat battle">'+icon('swords',22)+'<div><small>'+(s.tier===36?'Günlük':'Haftalık')+' saldırı</small><b>'+l.max+' hak</b></div></div>':''}
 ${s.tier&&s.tier!==36?'<div class="stat remaining">'+icon('clock-3',22)+'<div><small>Haftanın bitimine</small><b id="countdown"></b></div></div>':''}`;
 timeLeft();
 $('#notice').innerHTML=global?`<div class="notice">${icon('info')}<div><strong>${!s.tier?'Aktif lig kaydı yok.':s.tier===36?'En üst ligde haftalık terfi yok.':'Bu haftanın grup listesi kaynaktan gelmedi.'}</strong> ${s.tier?'Aşağıdaki liste lig genelini gösterir. Grup yüzdesi hesaplanamaz.':''}</div>${s.tier&&s.tier<36?'<button data-action="import">Grup gir</button>':''}<button data-action="past">Geçmiş</button></div>`:me?`<button class="notice mypos" data-action="me"><b>${me.rank}. sıradasın</b> · ${me.cups} kupa · Yükselme şansı ${percent(me.chance)} ${icon('chevron-right')}</button>`:'';
 $('#tabletitle').textContent=global?'Lig Geneli':'Lig Sıralaması';$('#tabs button+button').innerHTML=icon('activity')+(global?'Lig Hareketleri':'Savaş Akışı');$('#feedtitle').textContent=global?'Lig Hareketleri':'Savaş Akışı';
 $('#refresh').hidden=sample||manual;$('#refresh').classList.remove('spin');$('#filtertext').textContent=({all:'Tümü',fav:'Favoriler',...zoneTitle})[filter];
 table();feed();stamp()
}
function table(){
 const global=s.kind==='global',cols=global?[['rank','Sıra'],['name','Oyuncu'],['th','BB'],['cups','Kupa']]:[['rank','Sıra'],['name','Oyuncu'],['cups','Kupa'],['a','Saldırı'],['chance','Yükselme']];
 let list=s.rows.filter(r=>(filter==='all'||filter===r.zone||filter==='fav'&&isFav(r.tag))&&(!term||(r.name+' '+r.tag).toLocaleLowerCase('tr').includes(term)||(r.name+' '+r.tag).toLowerCase().includes(term)));
 list.sort((a,b)=>dir*(sort==='name'?a.name.localeCompare(b.name,'tr'):a[sort]-b[sort]));
 const max=Math.max(0,Math.ceil(list.length/12)-1);page=Math.max(0,Math.min(page,max));
 const drawn=list.slice(page*12,page*12+12);
 $('#ranking').className=global?'general':'';
 $('#ranking').innerHTML='<div class="row thead">'+cols.map(([k,t])=>`<button data-sort="${k}" class="${sort===k?'sorted':''}">${t}${icon(sort===k?dir>0?'chevron-up':'chevron-down':'arrow-up-down',13)}</button>`).join('')+'</div>'+drawn.map((r,i)=>{
 const rank=+r.rank,c=r.chance,idx=s.rows.indexOf(r),m=r.tag===s.profile?.tag;
 let line=!global&&sort==='rank'&&dir===1&&!term&&filter==='all'&&idx===s.league.up?'<div class="cut">'+icon('chevrons-up',15)+' Yükselme sınırı</div>':'';
 return line+`<button class="row entry ${m?'mine':''}" data-row="${idx}">
 <span class="place"><b class="rank r${rank}">${rank}</b></span><span class="identity"><span class="crest c${idx%7}">${icon(idx%3===0?'crown':idx%3===1?'zap':'swords',17)}</span><span><b dir="auto">${esc(r.name)}</b><small>${esc(r.clan||r.tag)}</small></span></span>
 ${global?'<span>'+esc(r.th||'—')+'</span>':''}
 <span class="score">${icon('trophy',16)}${fmt(r.cups)}</span>
 ${global?'':`<span class="attacks">${r.a}<small>/${s.league.max}</small></span><span class="chance ${c>=65?'good':c>=20?'mid':'low'}"><span>${percent(c)}</span><span class="bar"><i style="width:${c||0}%"></i></span></span>`}
 </button>`
 }).join('')+(drawn.length?'':'<p class="empty">Bu listede oyuncu bulunamadı.</p>');
 $('#pages').innerHTML=`<span>${list.length?page*12+1:0}–${page*12+drawn.length} / ${list.length} oyuncu</span><div><button class="iconbtn" data-action="prev" aria-label="Önceki sayfa" ${page?'':'disabled'}>${icon('chevron-left')}</button> ${page+1} / ${max+1} <button class="iconbtn" data-action="next" aria-label="Sonraki sayfa" ${page>=max?'disabled':''}>${icon('chevron-right')}</button></div>`
}
function eventHTML(e){
 const def=e.type==='def',move=e.type==='move',stars=Number.isInteger(e.stars)?[0,1,2].map(i=>'<i class="'+(i<e.stars?'lit':'')+'">'+icon('star',14)+'</i>').join(''):'';
 return `<div class="event"><span class="eventicon ${e.type}">${icon(move?'chart-no-axes-combined':def?'shield':'swords',20)}</span><div><b dir="auto">${esc(e.player)}</b><small>${esc(e.change||((def?'Savunma':'Saldırı')+(e.opp?' · '+e.opp:'')))}</small></div><div class="result"><span>${stars}${e.dmg!=null?' %'+esc(e.dmg):''}</span><small>${esc(e.time)}</small></div><b class="gain ${e.gain<0?'loss':''}">${e.gain!=null&&e.gain!==0?(e.gain>0?'+':'')+esc(e.gain)+icon('trophy',14):'—'}</b></div>`
}
function feed(){
 const global=s.kind==='global',events=s.events.filter(e=>feedFilter==='all'||e.type===feedFilter||e.type==='both');
 $('#feedtabs').innerHTML=!global?Object.entries({all:'Tümü',atk:'Saldırı',def:'Savunma'}).map(([k,t])=>`<button data-feed="${k}" class="${feedFilter===k?'sel':''}">${t}</button>`).join(''):'';
 $('#feed').innerHTML=events.slice(0,limit).map(eventHTML).join('')+(events.length>limit?'<button class="wide" data-action="more">Daha fazla göster</button>':'')+(!events.length?'<div class="empty">'+icon('activity',32)+'<p>'+(global?'Yeni kupa ve sıra değişiklikleri burada görünecek.':s.kind==='manual'?'Bu tabloda savaş kaydı bulunmuyor.':'Bu filtrede henüz savaş sonucu yok.')+'</p></div>':'')+(global&&s.history?.length?'<h3 class="sub">Geçmiş sezonlar</h3>'+pastRows(s.history.slice(0,4)):'')
}
function pastRows(rows){return rows.map(x=>'<div class="past"><span>'+esc(x.season||x.seasonId)+'</span><b>'+(x.rank?'#'+fmt(x.rank):x.placement?x.placement+'.':'—')+'</b><span class="score">'+icon('trophy',16)+fmt(x.trophies??x.leagueTrophies??0)+'</span></div>').join('')}

const isFav=t=>favorites.some(r=>r.tag===t);
function modal(title,content){
 $('#modal').innerHTML='<div class="modalhead"><h2>'+esc(title)+'</h2><button class="iconbtn" data-action="close" aria-label="Kapat">'+icon('x')+'</button></div>'+content;
 if(!$('#dialog').open)$('#dialog').showModal();$('#dialog').scrollTop=0
}
function toggleFav(p){
 if(!valid(p.tag))return;
 const old=isFav(p.tag);
 favorites=old?favorites.filter(r=>r.tag!==p.tag):[{name:p.name,tag:p.tag},...favorites];
 save('favs',favorites);toast(old?'Favorilerden çıkarıldı':'Favorilere eklendi');render()
}
function detail(r){
 const real=valid(r.tag),group=s.kind!=='global';
 let items=group?[['Grup sırası',r.rank+' / '+s.rows.length],['Yüzdelik dilim','İlk '+percent(r.top)],['Kupa',fmt(r.cups)],['Sınırla fark',r.delta==null?'—':(r.delta>0?'+':'')+r.delta],['Saldırı',r.a+' / '+s.league.max],['Savunma',r.d+' / '+s.league.max],['Kalan saldırı',Math.max(0,s.league.max-r.a)],['Toplam saldırı yıldızı',esc(r.stars??'—')],['Yükselme ihtimali',percent(r.chance)],['Düşme ihtimali',percent(r.risk)],['Ligde kalma',r.chance==null?'—':percent(Math.max(0,100-r.chance-r.risk))],['Tahmini son kupa',r.expected??'—']]:[['Lig geneli',r.rank+'.'],['Kupa',fmt(r.cups)],['Belediye binası',r.th||'—'],['Klan',esc(r.clan||'—')]];
 modal(r.name,`<p>${esc(r.tag)} · ${esc(s.league.title)}${s.kind==='demo'?' · Örnek grup':''}</p><div class="details">${items.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')}</div>
 ${group?'<p>Oranlar 2.400 olası sonuç üzerinden hesaplanır. Eksik veya tutarsız kayıtlarda tahmin gösterilmez.</p>':''}
 ${real?'<div class="btnrow"><button class="gold" data-load="'+esc(r.tag)+'">Ligini aç</button><button class="soft" data-save="'+esc(r.tag)+'">'+icon('star')+(isFav(r.tag)?'Favoriden çıkar':'Favoriye ekle')+'</button></div>':''}<div id="personal"></div>`);
 if(s.kind==='group'&&real&&!s.backend){
 const box=$('#personal');box.innerHTML='<p>Savaş kayıtları alınıyor…</p>';
 json('player/'+enc(r.tag)+'/ranked/'+s.week+'/battlelog',AbortSignal.timeout(10000)).then(log=>{box.innerHTML=battleEvents(log,r).map(eventHTML).join('')||'<p>Bireysel savaş kaydı yok.</p>'}).catch(()=>box.innerHTML='<p>Savaş ayrıntıları alınamadı.</p>')
 }else if(group)$('#personal').innerHTML=s.events.filter(e=>e.tag===r.tag).map(eventHTML).join('')
}
function applyImport(){
 try{
 let raw=$('#raw').value.trim(),tier=Number($('#tier').value),rows;
 if(raw.startsWith('{')||raw.startsWith('[')){
  const j=JSON.parse(raw);rows=members(j.members||j);
 }else{
  rows=raw.split(/\n/).filter(x=>x.trim()).map((line,i)=>{
   const [id,c,a,d]=line.split(/[,;\t]/).map(t=>t.trim());
   if(!id||!c||!a||!d)throw Error();
   return {name:id,tag:valid(normalize(id))?normalize(id):'Satır '+(i+1),cups:+c,a:+a,d:+d}
  }).sort((a,b)=>b.cups-a.cups).map((r,i)=>({...r,rank:i+1}))
 }
 if(rows.length<2||rows.length>100||rows.some(r=>!r.name||!r.tag||![r.cups,r.a,r.d].every(v=>Number.isInteger(v)&&v>=0)))throw Error();
 if(rows.length<100&&!$('#partial').checked){$('#importerr').textContent='Listede '+rows.length+' oyuncu var. Eksik listeyle yapılan hesap tüm grubu temsil etmez. Onay kutusunu işaretleyerek devam edebilirsin.';return}
 const league=rules(tier,rows.length);
 if(tier>=34)league.up=Math.min(rows.length,tier===35?3:5);
 if(league.up+league.down>rows.length)league.down=0;
 if(rows.some(r=>r.a>league.max||r.d>league.max||r.cups>40*(r.a+r.d)))throw Error();
 ++serial;clearTimeout(timer);busy=false;document.body.classList.remove('pending');$('#search').classList.remove('loading');reset();note('');s={kind:'manual',tier,league,rows:calc(rows,league),events:[]};render();$('#dialog').close();
 if(rows.length<100)note('Hesap yalnızca girdiğin '+rows.length+' oyuncuyu kapsıyor. Eksik rakipler yüzdeleri değiştirir.');
 }catch{$('#importerr').textContent='Satırları kontrol et. Her satırda isim, kupa, kullanılan saldırı ve savunma sayısı olmalı. Kupa toplamı savaş başına 40’ı aşamaz.'}
}
const actions={
 close:()=>$('#dialog').close(),
 home:()=>{setHash('');save('last','');demo();scrollTo(0,0)},
 top:()=>{scrollTo({top:0,behavior:'smooth'});$('#tag').focus({preventScroll:true})},
 me:()=>detail(s.rows.find(r=>r.tag===s.profile.tag)),
 favorite:()=>toggleFav(s.profile),
 favs:()=>modal('Favorilerim',favorites.map(p=>`<div class="saved"><button data-load="${esc(p.tag)}">${esc(p.name)}<small>${esc(p.tag)}</small></button><button class="iconbtn marked" data-remove="${esc(p.tag)}" aria-label="Favoriden çıkar">${icon('star')}</button></div>`).join('')||'<p>Henüz favori oyuncun yok. Bir oyuncu aradıktan sonra adının yanındaki yıldıza dokun.</p>'),
 find:()=>{const b=$('#findbar');b.hidden=!b.hidden;if(b.hidden){term='';$('#find').value='';table()}else $('#find').focus()},
 filter:()=>modal('Sıralamayı filtrele',Object.entries({all:'Tümü',...(s.kind!=='global'?zoneTitle:{}),...(s.profile?{fav:'Favoriler'}:{})}).map(([k,t])=>`<button class="wide" data-filter="${k}">${t}${filter===k?icon('check'):''}</button>`).join('')),
 prev:()=>{page--;table();$('.board').scrollIntoView({block:'start'})},
 next:()=>{page++;table();$('.board').scrollIntoView({block:'start'})},
 more:()=>{limit+=20;feed()},
 refresh:()=>{if(!busy&&s.profile)load(s.profile.tag,true)},
 stand:()=>{$('#dashboard').className='';$('#tabs button').className='active';$('#tabs button+button').className=''},
 events:()=>{$('#dashboard').className='showfeed';$('#tabs button').className='';$('#tabs button+button').className='active'},
 past:()=>modal('Kayıtlı sezonlar',pastRows(s.history)||'<p>Kaynakta geçmiş sezon kaydı bulunamadı.</p>'),
 help:()=>modal('Lig takibi nasıl çalışır?',`<p>Clash of Clans profilindeki # ile başlayan etiketi veya oyuncu bağlantısını gir. Aradığın son etiket ve favorilerin bu cihazda saklanır.</p>
 <h3>Grup ve lig geneli</h3><p>Grup listesi gelirse oyuncuya dokunarak kalan hakları, yüzdelik dilimi ve tahminleri görebilirsin. Grup bulunamazsa kaynağın lig genelindeki en fazla 500 kaydı gösterilir. Bu liste haftalık gruba ait değildir.</p>
 <h3>Savaş akışı</h3><p>Sayfa açıkken iki kontrol arasında değişen saldırı, savunma, kupa ve sıralar gösterilir. Değişim saati tespit anıdır. Ayrıntılı savaşlarda kaynağın bildirdiği saat kullanılır. Sonuçlar gecikebilir veya toplu gelebilir. Devam eden saldırı bilgisi sunulmaz.</p>
 <h3>Yüzde hesabı</h3><p>İlk yüzde, sıranın grup büyüklüğüne oranıdır. Lig kurallarına ve grup büyüklüğüne göre yükselme ve düşme sınırları yuvarlanır. Eşit kupada kaynağın sırası esas alınır.</p>
 <p>2.400 simülasyonda tüm kalan hakların kullanılacağı varsayılır. Grup yıldız ortalaması ve oyuncunun kupa performansı kullanılır. Yıldız yoksa başlangıç ortalaması saldırıda 31, savunmada 9 kupadır. Her savaşta 0–40 kupa modellenir. Eşit tahminlerde sıra kura ile belirlenir. Yüzdeler resmî sonuç veya garanti değildir.</p><button class="wide" data-action="import">Kendi grup listemi gir</button><button class="wide" data-action="sample">Örnek grubu incele</button>`),
 sample:()=>{$('#dialog').close();actions.home()},
 settings:()=>modal('Takip ayarları',`<label>Kontrol aralığı<select id="interval">${[10,15,30,60,0].map(t=>'<option value="'+t+'" '+(ttl===t?'selected':'')+'>'+(t?t+' saniye':'Sadece elle yenile')+'</option>').join('')}</select></label><p>Kontroller yalnızca sayfa görünürken çalışır. Veri kaynağı daha seyrek güncellenebilir.</p><button class="gold wide" data-action="saveSettings">Kaydet</button><button class="wide" data-action="import">Grup listesini içe aktar</button><details><summary>Supercell sunucu bağlantısı</summary><p>Varsayılan kaynak ClashKing. Kendi sunucunu kurduysan HTTPS adresini gir. Etiket bu sunucuya gönderilir. Buraya API anahtarı girme.</p><input id="worker" type="url" value="${esc(worker)}" placeholder="https://…workers.dev"><a href="https://github.com/goko1433/Clash/blob/main/server/SETUP.md" target="_blank" rel="noopener">Sunucu kurulumu</a></details>`),
 saveSettings:()=>{
  const v=$('#worker').value.trim();
  if(v&&!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/?$/i.test(v)){toast('Yalnızca HTTPS sunucu adresini gir.');return}
  worker=v;ttl=Number($('#interval').value);save('worker',v);save('ttl',ttl);$('#dialog').close();if(s.profile)load(s.profile.tag);toast('Takip ayarları kaydedildi')
 },
 import:()=>modal('Grup listesini gir',`<label>Lig<select id="tier">${Array.from({length:35},(_,i)=>'<option value="'+(i+1)+'" '+(i+1===(s.tier&&s.tier<36?s.tier:35)?'selected':'')+'>'+rules(i+1).title+'</option>').reverse().join('')}</select></label><p>Her satıra isim veya etiket, kupa, yapılan saldırı ve alınan savunma sayısını gir. Excel tablosu ya da grup JSON verisi de yapıştırabilirsin.</p><textarea id="raw" rows="6" placeholder="Kartal, 523, 14, 11&#10;Fırtına, 492, 12, 10"></textarea><label class="check"><input type="checkbox" id="partial"> Eksik listeyle hesapla</label><p id="importerr"></p><button class="gold wide" data-action="applyImport">Yüzdeleri hesapla</button>`),
 applyImport
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.action)actions[d.action]();
 if(d.row!=null)detail(s.rows[+d.row]);
 if(d.sort){dir=d.sort===sort?-dir:['rank','name'].includes(d.sort)?1:-1;sort=d.sort;page=0;table()}
 if(d.filter){filter=d.filter;page=0;$('#dialog').close();render()}
 if(d.feed){feedFilter=d.feed;limit=9;feed()}
 if(d.load){$('#dialog').close();load(d.load);scrollTo(0,0)}
 if(d.save){const r=s.rows.find(r=>r.tag===d.save);if(r)toggleFav(r);$('#dialog').close()}
 if(d.remove){toggleFav({tag:d.remove});actions.favs()}
});
$('#dialog').addEventListener('click',e=>{if(e.target===$('#dialog'))$('#dialog').close()});
$('#find').oninput=e=>{term=e.target.value.toLocaleLowerCase('tr').trim();page=0;table()};
$('#search').onsubmit=e=>{e.preventDefault();$('#tag').blur();load(normalize($('#tag').value))};
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(timer);else if(s.profile&&ttl&&!busy)load(s.profile.tag,true)});
setInterval(timeLeft,1000);
function start(){const t=normalize(location.hash||read('last',''));demo();if(valid(t)){$('#tag').value=t.slice(1);load(t)}}
window.addEventListener('hashchange',start);start();
