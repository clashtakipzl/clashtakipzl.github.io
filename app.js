'use strict';
const $=s=>document.querySelector(s),icon=(name,size=19)=>`<svg width="${size}" height="${size}" class="ico" aria-hidden="true"><use href="icons.svg#i-${name}"/></svg>`;
document.querySelectorAll('[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(k,def){try{return JSON.parse(localStorage.getItem('ligarena.'+k))??def}catch{return def}}
function remember(key,value){
 if(!document.querySelector('#club'))return save(key,value)
 window.dispatchEvent(new CustomEvent('la:setting',{detail:{key,value}}))
}
function save(k,v){try{localStorage.setItem('ligarena.'+k,JSON.stringify(v))}catch{}}
const {rules,week,calc,example}=arenaModel,fmt=n=>n.toLocaleString('tr-TR'),percent=n=>n==null?'—':n>0&&n<.1?'&lt;%0,1':n<100&&n>99.9?'&gt;%99,9':'%'+fmt(+n.toFixed(1));
const normalize=v=>{let s=v.trim();try{if(s.includes('://'))s=new URL(s).searchParams.get('tag')||'';s=decodeURIComponent(s)}catch{return ''}return '#'+s.replace(/\s/g,'').replace(/^#/,'').toUpperCase().replaceAll('O','0')};
const valid=t=>/^#[0289PYLQGRJCUV]{3,15}$/.test(t),clock=t=>new Date(t).toLocaleTimeString('tr-TR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}),enc=encodeURIComponent;
let s={},filter='all',sort='rank',dir=1,term='',page=0,feedFilter='all',limit=9,serial=0,busy=false,timer,ttl=15,favorites=[],toastTimer;
const toast=t=>{clearTimeout(toastTimer);$('#toast').textContent=t;$('#toast').className='on';toastTimer=setTimeout(()=>$('#toast').className='',3300)};
const note=t=>$('#message').innerHTML=t?icon('circle-alert')+'<span>'+esc(t)+'</span>':'';
function reset(){filter='all';term='';page=0;sort='rank';dir=1;limit=9;feedFilter='all';$('#find').value='';$('#findbar').hidden=true;$('#dashboard').className='';$('#tabs button').className='active';$('#tabs button+button').className=''}
function demo(){
 cancel();reset();$('#tag').value='';note('');
 const league=rules(35),rows=calc(example(),league);
 s={kind:'demo',tier:35,league,rows,events:[0,3,1,5,2,7,12,6,10].map((n,i)=>({player:rows[n].name,tag:rows[n].tag,type:[1,4,5,8].includes(i)?'def':'atk',time:['14:36','14:34','14:30','14:22','14:18','14:09','13:58','13:51','13:40'][i],stars:[3,2,3,2,1,2,3,3,2][i],dmg:[100,87,100,94,49,79,100,100,86][i],gain:[40,12,40,30,25,15,40,40,12][i]}))};render()
}
let lookupTimer,controller,memberCtrl,memberSelected=null,view='atk',selectedLog,logError='',lastLookup='',lastUpdate=0,pasted=false;
const errorText={
 unavailable:'Veri hizmeti şu an yanıt vermiyor.',timeout:'Bağlantı zaman aşımına uğradı.',busy:'Sorgu sınırına ulaşıldı. Biraz sonra tekrar dene.',
 no_profile:'Etiket bulunamadı. Oyundaki profilinden kopyalayarak tekrar dene.',
 group_changed:'Grup veya hafta değişti. Grubu yeniden sorgula.',wrong_group:'Kayıt bu oyuncunun haftalık grubuyla eşleşmedi.',
 missing_group:'Bu haftanın oyuncu listesi açık kaynakta henüz yok.',unregistered:'Oyuncunun aktif turnuva grubu görünmüyor.',
 not_configured:'Supercell bağlantısı henüz etkinleştirilmedi.',token_or_ip:'Sunucunun Supercell erişimi reddedildi. Anahtar ve IP ayarları kontrol edilmeli.',
 not_found:'Bu etiket için kayıt bulunamadı.',legend_one:'Efsane I haftalık grup takibine dahil değil.'
};
const errorFor=code=>errorText[code]||errorText.unavailable;
function cancel(clearGroup=true){
 if(clearGroup){clearTimeout(collectorTimer);collection?.ctrl?.abort();collection=null}
 ++serial;controller?.abort();clearTimeout(lookupTimer);clearTimeout(timer);
 busy=false;document.body.classList.remove('pending');$('#search').classList.remove('loading');$('#refresh').classList.remove('spin')
}
let collectorTimer,collection,nextCheck=0;
function beginCollection(carry,delta=[]){
 if(!carry||!s.backend||s.kind!=='group'){
  clearTimeout(collectorTimer);collection?.ctrl?.abort();collection=null
 }
 if(!s.backend||s.kind!=='group')return;
 if(!collection)collection={attacks:new Map(),retry:new Map(),busy:false,sign:'',moves:[]};
 const c=collection;
 c.priority=new Set([...delta.filter(e=>e.type==='atk'||e.type==='both').map(e=>e.tag),...(c.priority||[])]);
 c.moves=[...delta,...c.moves].slice(0,180);
 for(const r of s.rows){
  const own=r.tag===s.profile.tag?s.log?.attacks:undefined;
  c.attacks.set(r.tag,groupAPI.matchSnapshot(c.attacks.get(r.tag),own,r.a))
 }
 showCollection(c);if(!c.busy)collect(c)
}
function applyLayouts(report,tag){
 if(!report||!s.maps||!s.scanned||report.members!==s.rows.length||!Array.isArray(report.items)||portal.level()<3)return;
 s.scanned.add(tag);
 for(const item of report.items)if(s.rows.some(r=>r.tag===item.tag))s.maps.set(item.tag,item)
}
function showCollection(c){
 if(!c||collection!==c)return;
 const members=new Map(s.rows.map(r=>[r.tag,r])),all=[];
 let covered=0,complete=true;
 for(const r of s.rows){
  const log=c.attacks.get(r.tag);
  if(!log||log.length!==r.a)complete=false;
  if(!log?.length)continue;
  covered+=log.length;
  for(const e of battleEvents({attacks:log},r)){
   all.push(e);
   const other=members.get(e.oppTag);
   if(other)all.push({...e,player:other.name,tag:other.tag,opp:r.name,oppTag:r.tag,type:'def',gain:Number.isFinite(e.gain)?40-e.gain:null,mirror:true})
  }
 }
 const total=s.rows.reduce((n,r)=>n+(r.a||0),0);
 for(const e of battleEvents(s.log,s.profile)){
  if(e.type==='def'&&!all.some(x=>x.mirror&&x.tag===e.tag&&x.oppTag===e.oppTag&&x.stamp===e.stamp))all.push(e)
 }
 s.events=[...all,...c.moves.filter(e=>e.type==='move'||!complete)].sort((a,b)=>b.stamp-a.stamp);
 s.coverage=fmt(covered)+' / '+fmt(total)+' saldırı kaydı'+(total?' · %'+Math.floor(100*covered/total):'');
 window.defenseView?.update();
 const sign=s.rows.map(r=>[r.tag,r.a,r.d,r.cups].join(':')).join(',');
 if(complete&&sign!==c.sign&&s.league.trends){
  for(const r of s.rows){
   r.gains=c.attacks.get(r.tag).map(x=>x.trophies);
   r.attackPoints=r.gains.reduce((sum,v)=>sum+(Number.isFinite(v)&&v>=0&&v<=40?v:NaN),0)
  }
  calc(s.rows,s.league);c.sign=sign;render();if(memberSelected)paintMember()
 }else {feed();stamp()}
}
async function collect(c){
 if(c!==collection||c.busy||document.hidden||navigator.onLine===false)return;
 clearTimeout(collectorTimer);
 const priority=r=>c.priority.has(r.tag)?0:isFav(r.tag)?1:2;
 const pending=s.rows.filter(r=>r.a>0&&(c.attacks.get(r.tag)?.length||0)<r.a&&(c.retry.get(r.tag)||0)<Date.now()).sort((a,b)=>priority(a)-priority(b)).slice(0,8);
 if(!pending.length){
  const retry=s.rows.filter(r=>r.a>0&&(c.attacks.get(r.tag)?.length||0)<r.a).map(r=>c.retry.get(r.tag)).filter(Number.isFinite)
  if(retry.length&&ttl)collectorTimer=setTimeout(()=>collect(c),Math.max(1000,Math.min(...retry)-Date.now()))
  return
 }
 c.busy=true;const started=Date.now();let failed=false;
 const ctrl=c.ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),33000);
 try{
  const records=await groupAPI.batch(s,pending.map(r=>r.tag),ctrl.signal);
  if(c!==collection)return;
  for(const data of records){
   const r=s.rows.find(r=>r.tag===data.tag);
   if(!r||!Array.isArray(data.attacks))continue;
   applyLayouts(data.layout,r.tag);
   c.attacks.set(r.tag,groupAPI.matchSnapshot(c.attacks.get(r.tag),data.attacks,r.a))
  }
  failed=!records.length;
  for(const r of pending)if(c.attacks.get(r.tag)?.length===r.a)c.priority.delete(r.tag);
  showCollection(c)
 }catch{failed=true}finally{
  clearTimeout(timeout);c.busy=false;
  if(c===collection){
   for(const r of pending)if((c.attacks.get(r.tag)?.length||0)<r.a)c.retry.set(r.tag,Date.now()+20000);
   collectorTimer=setTimeout(()=>collect(c),failed?4000:Math.max(220,1500-(Date.now()-started)))
  }
 }
}

function home(){
 window.dispatchEvent(new Event("la:home"));
 cancel();reset();note('');$('#tag').value='';$('#dialog').close();s={kind:'landing',tier:35,rows:[],events:[],league:rules(35)};
 try{localStorage.removeItem('ligarena.last');if(location.hash)history.replaceState(null,'',location.pathname+location.search)}catch{}
 render()
}
async function load(tag,auto=false,force=false){
 if(!groupAPI.signedIn()){if(!auto)$('#account-btn').click();return}
 clearTimeout(lookupTimer);
 if(!valid(tag)){note('Geçerli bir oyuncu etiketi gir. Etiketi oyun profilinden kopyalayabilirsin.');return}
 if(auto&&busy)return;
 if(auto&&navigator.onLine===false){s.err='Çevrimdışısın.';stamp();note('Çevrimdışısın. Son veriler korunuyor.');return}
 if(!auto&&busy&&lastLookup===tag)return;
 cancel(!auto);lastLookup=tag;busy=true;
 const requested=Date.now(),id=serial,start=week(),same=s.profile?.tag===tag&&s.week===start;
 const ctrl=controller=new AbortController(),wait=setTimeout(()=>ctrl.abort(),21000);
 if(!auto){
  $('#tag').value=tag.slice(1);$('#message').innerHTML=icon('search')+' Oyuncu ve haftalık grubu aranıyor…';
  document.body.classList.add('pending')
 }
 $('#search').classList.add('loading');$('#refresh').classList.add('spin');
 try{
  syncBar();
  const data=await groupAPI.query(tag,start,ctrl.signal,force);
  if(id!==serial)return;
  const {profile,group,log,backend,issue,reason}=data;
  const tier=groupAPI.tierOf(profile.leagueTier),t=tier>=1&&tier<=36?tier:0;
  const groupId=group?.leagueGroupId,season=group?.seasonId;
  let kind=group?'group':'missing',rows=[],events=[],league=rules(t);
  const carry=same&&s.kind===kind&&s.groupId===groupId&&s.tier===t&&String(s.season)===String(season)&&backend===s.backend;
  if(!group&&auto&&same&&s.kind==='group'&&s.tier===t&&reason!=='unregistered')throw Error(reason);
  if(group){
   rows=members(group.members);league=rules(t,rows.length);
   league.incomplete=(t===35||t===34)&&rows.length!==100;
   const unchanged=carry&&rows.length===s.rows.length&&rows.every((r,i)=>['tag','cups','a','d','stars','name','clan'].every(k=>r[k]===s.rows[i][k]));
   if(unchanged){rows=s.rows;league=s.league}else calc(rows,league);
   events=battleEvents(log,profile);
   if(carry){
    const delta=changes(s.rows,rows);
    if(delta.length)toast(delta.length+' oyuncunun verisi değişti');
    events=[...delta,...events,...s.events.filter(e=>e.change||(!log&&e.tag===tag))].sort((a,b)=>b.stamp-a.stamp).slice(0,400)
   }
  }
  if(!carry||!auto)reset();
  if(force&&collection)collection.retry.clear();
  if(!carry&&memberSelected)$('#dialog').close();
  const previousEvents=new Set(s.events),maps=carry?s.maps:new Map(),scanned=carry?s.scanned:new Set();
  s={kind,maps,scanned,tier:t,profile,legend:data.legend,rows,league,events,groupId,backend,source:data.source,week:start,season,checked:Date.now(),requested,issue,reason,log,force};
  applyLayouts(log?.layout,tag);
  if(!auto&&profile?.tag===tag)window.dispatchEvent(new CustomEvent('la:player',{detail:profile}));
  note('');render();beginCollection(carry,events.filter(e=>e.change&&!previousEvents.has(e)));schedule();
  if(carry&&memberSelected&&$('#dialog').open){
   const current=s.rows.find(r=>r.tag===memberSelected.tag);
   if(current){
    const changed=current.a!==memberSelected.a||current.d!==memberSelected.d||current.cups!==memberSelected.cups;
    memberSelected=current;
    if(changed||force||Date.now()-lastUpdate>30000)readMember(current,force);
    else if(!unchanged)paintMember()
   }
  }
 }catch(e){
  if(id!==serial)return;
  const msg=errorFor(ctrl.signal.aborted?'timeout':e.message);
  if(auto){s.err=msg;stamp();$('#message').innerHTML=icon('circle-alert')+esc(msg)+' Son başarılı kontrol '+clock(s.checked);schedule(Math.max(ttl,45))}
  else{reset();s={kind:'landing',tier:35,rows:[],league:rules(35),events:[]};render();note(tag+' · '+msg)}
 }finally{
  clearTimeout(wait);if(id===serial){busy=false;document.body.classList.remove('pending');$('#search').classList.remove('loading');$('#refresh').classList.remove('spin');syncBar()}
 }
}
function inputChanged(e){
 if(!groupAPI.signedIn()){$('#tag').value='';return}
 const raw=$('#tag').value.trim(),tag=normalize(raw),wasPaste=pasted||e.inputType==='insertFromPaste';pasted=false;
 clearTimeout(lookupTimer);
 if(!raw){home();return}
 if(tag!==s.profile?.tag||!valid(tag)||busy){cancel();reset();s={kind:'landing',tier:35,rows:[],league:rules(35),events:[]};render();note('')}
 if(valid(tag)){
  lookupTimer=setTimeout(()=>load(tag),wasPaste?50:tag.length<9?900:420);
 }else if(wasPaste)note('Etiketi oyun profilinden kopyala. Örneğin # ile başlayan oyuncu kodunu kullanabilirsin.')
}
function count(r,prefix){
 if(r.missingCounts)return null;
 const w=r[prefix+'Wins']??r[prefix+'WinCount'],l=r[prefix+'Losses']??r[prefix+'LoseCount']??r[prefix+'LossCount'];
 if(w==null&&l==null)return null;
 return Number(w||0)+Number(l||0)
}
function members(list){
 return list.map((r,i)=>({name:String(r.name??r.playerName??''),tag:String(r.tag??r.playerTag??''),th:r.townHallLevel??r.townHall,clan:r.clanName,
  cups:Number(r.leagueTrophies??0),stars:r.attackStars??r.attackStarCount,a:count(r,'attack'),d:count(r,'defense'),order:Number(r.placement)||i+1
 })).sort((a,b)=>b.cups-a.cups||a.order-b.order).map((r,i)=>({...r,rank:i+1}))
}
const eventClock=new Intl.DateTimeFormat('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function battleEvents(log,p){
 const out=[];
 for(const [k,type] of [['attacks','atk'],['defenses','def']]){
  for(const item of (log?.[k]||[])){
   const raw=item.time||item.creationTime||item.battleTime;
   const date=typeof raw==='number'?raw*(raw<1e11?1000:1):Date.parse(String(raw||'').replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/,'$1-$2-$3T$4:$5:$6'));
   const stamp=Number.isFinite(date)?date:0;
   out.push({type,player:p.name,tag:p.tag,opp:item.opponent?.name||item.opponentName,oppTag:item.opponent?.tag||item.opponentPlayerTag,stamp,
    time:stamp?eventClock.format(stamp):'Saat yok',
    stars:item.stars,dmg:item.destructionPercentage,gain:item.trophies,auto:!!item.automatic,duration:item.duration});
  }
 }
 return out.sort((a,b)=>b.stamp-a.stamp)
}

function changes(old,rows){
 const before=new Map(old.map(r=>[r.tag,r])),out=[];
 for(const r of rows){
  const o=before.get(r.tag);if(!o)continue;
  const a=r.a-o.a,d=r.d-o.d,delta=r.cups-o.cups,jump=o.rank-r.rank;
  if(!delta&&!jump&&!a&&!d)continue;
  let text=[];if(a>0)text.push(a+' saldırı');if(d>0)text.push(d+' savunma');if(jump)text.push(o.rank+'. → '+r.rank+'. sıra');
  out.push({player:r.name,tag:r.tag,type:a&&d?'both':a?'atk':d?'def':'move',time:clock(Date.now()),stamp:Date.now(),change:text.join(' · ')||'Kupa değişimi',gain:delta})
 }
 return out;
}
function schedule(delay=ttl){
 clearTimeout(timer);nextCheck=0;if(!s.profile||s.kind==='manual'||!ttl||document.hidden)return;
 const ms=Math.max(2000,delay*1000-(s.err?0:Date.now()-(s.requested||Date.now())));
 nextCheck=Date.now()+ms;
 timer=setTimeout(()=>load(s.profile.tag,true),ms)
}

function syncBar(){
 const bar=$('#syncbar');
 if(!bar)return;
 bar.hidden=(s.kind!=='group'&&!s.legend)||!groupAPI.signedIn();
 if(bar.hidden)return;
 const wait=Math.max(0,Math.ceil((nextCheck-Date.now())/1000));
 const status=navigator.onLine===false?'Çevrimdışı · Son kayıt':busy?'Kontrol ediliyor…':!ttl?'Elle yenileme':s.err?'Tekrar denenecek · '+wait+' sn':'Sonraki kontrol · '+wait+' sn';
 $('#synctime').innerHTML='<span>Son kontrol '+clock(s.checked)+'</span><span>'+status+'</span>';
 $('#syncnow').disabled=busy||navigator.onLine===false;
 $('#syncnow').classList.toggle('is-updating',busy);
 bar.classList.toggle('offline',navigator.onLine===false||!!s.err)
}
function timeLeft(){
 syncBar();
 const node=$('#countdown');if(!node)return;
 let left=Math.max(0,Math.floor(((s.week||week())+604800)-Date.now()/1000));
 const units=[86400,3600,60,1].map((t,i)=>{let x=Math.floor(left/t);left%=t;return String(x).padStart(2,'0')+['g','sa','dk','sn'][i]});
 node.textContent=units.join(' ')
}
function stamp(){
 syncBar();
 if($('#coverage'))$('#coverage').textContent=s.coverage||'';
 $('#stamp').innerHTML=s.kind==='demo'?'Örnek savaş sonuçları':s.kind==='manual'?'Elle girilen grup':(s.backend&&s.source!=='clashking'?'Supercell':'ClashKing')+' · '+esc(s.err||'')+(s.err?'<br>':'')+'Son kontrol '+clock(s.checked)+' · '+(ttl?ttl+' sn arayla':'Duraklatıldı')
}
const zoneTitle={up:'Yükselme',stay:'Ligde kalma',down:'Düşme'};
function render(){
 window.defenseView?.check();window.antiCheck?.();
 const l=s.league,p=s.profile,landing=s.kind==='landing',empty=s.kind==='missing',sample=s.kind==='demo',manual=s.kind==='manual';
 const me=p&&s.rows.find(r=>r.tag===p.tag);
 document.body.classList.toggle('landing',landing);
 document.body.classList.toggle('missing',empty);
 $('#intro').hidden=!landing;
 $('#statusbox').hidden=!empty;
 $('#overview').hidden=true;
 $('#notice').innerHTML='';
 $('#summary').innerHTML=`<div class="league"><img src="badge.webp" alt=""><div><h2>${esc(l.title)} ${sample||manual?'<small class="sample">'+(sample?'Örnek grup':'Elle girildi')+'</small>':''}</h2>
 <div class="muted">${p?'<button data-action="favorite" aria-label="Favoriyi değiştir" class="fav '+(isFav(p.tag)?'marked':'')+'">'+icon('star',17)+'</button><b>'+esc(p.name)+'</b> '+esc(p.tag):icon('users',17)+' '+(landing?(s.tier===36?'Dünya sıralaması':'100 kişilik haftalık grup'):s.rows.length+' oyuncu')}${p?.townHallLevel?' · BB '+esc(p.townHallLevel):''}</div></div></div>
 ${l.max?'<div class="stat win">'+icon('chevrons-up',24)+'<div><small>Yükselme</small><b>'+(s.tier===36?'En üst lig':s.tier>=34||(!empty&&!landing)?'İlk '+l.up:'İlk %'+l.rate)+'</b></div></div><div class="stat battle">'+icon('swords',22)+'<div><small>'+(s.tier===36?'Günlük':'Haftalık')+' saldırı</small><b>'+l.max+' hak</b></div></div>':''}
 ${s.tier&&s.tier!==36?'<div class="stat remaining">'+icon('clock-3',22)+'<div><small>Haftanın bitimine</small><b id="countdown"></b></div></div>':''}`;
 timeLeft();
 if(typeof scout!=='undefined'&&typeof scout.render==='function')scout.render();
 if(landing)return;
 if(s.legend){$('#statusbox').hidden=true;return}
 if(empty){
  const n=!s.tier?'Aktif lig kaydı yok.':errorFor(s.reason),hint=s.issue?errorFor(s.issue):'';
  $('#statusbox').innerHTML=`<div class="stateicon">${icon('users',24)}</div><div><h2>${s.tier===36?'Efsane I':s.tier?'Haftalık grup bekleniyor':'Turnuva bulunamadı'}</h2><p>${esc(n)} ${esc(hint)}</p><small>${s.backend&&s.source!=='clashking'?'Supercell':'ClashKing'} · Son kontrol ${clock(s.checked)}${ttl?' · '+ttl+' sn arayla':''}</small></div><div class="btnrow"><button class="soft" data-action="refresh">${icon('refresh-cw',16)} Yenile</button>${s.tier===36?'':'<button class="soft" data-action="import">Grup gir</button>'}</div>`;
  return
 }
 if(me){
  const cutoff=me.rank<=l.up?s.rows[l.up]:s.rows[l.up-1];
  const gap=(!l.up||!cutoff||l.incomplete)?'':me.cups===cutoff.cups?'Yükselme sınırında kupa eşitliği':me.rank<=l.up?(me.cups-cutoff.cups)+' kupa öndesin · '+(l.up+1)+'. sıraya göre':(cutoff.cups-me.cups+1)+' kupa daha · '+l.up+'. sırayı geçmek için';
  $('#notice').innerHTML=`<button class="notice mypos" data-action="me"><b>${me.rank}. sıra</b> · ${fmt(me.cups)} kupa · Yükselme şansı ${promotionLabel(me)} ${icon('chevron-right')}</button>${gap?'<div class="gapinfo">'+gap+'</div>':''}`
 }
 if(me)$('#notice').insertAdjacentHTML('beforeend',leagueCoach.entry(me));
 if(s.kind==='group'&&!l.trends)note('Grup veya savaş sayıları eksik. Yetersiz veriden tahmin üretilmedi.');
 if(l.trends){
  $('#overview').hidden=false;
  const used=s.rows.reduce((a,r)=>a+r.a,0),defended=s.rows.reduce((a,r)=>a+r.d,0),available=s.rows.length*l.max;
  $('#overview').innerHTML=`<div><small>Güncel yükselme sınırı</small><strong>${fmt(s.rows[l.up-1].cups)} kupa</strong></div><div><small>${l.trends.split?'Tahmini kapanış sınırı':'Kapanış ön tahmini'}</small><strong>${fmt(l.trends.median)} kupa</strong></div><div><small>Yapılan saldırılar</small><strong>${fmt(used)} / ${fmt(available)}</strong></div><div><small>Alınan savunmalar</small><strong>${fmt(defended)} / ${fmt(available)}</strong></div><button class="soft" data-action="insights">${icon('chart-column')} Grup analizi</button>`
 }
 $('#tabletitle').textContent='Grup Sıralaması';$('#feedtitle').textContent='Savaş Akışı';
 $('#refresh').hidden=sample||manual;$('#refresh').classList.remove('spin');$('#filtertext').textContent=({all:'Tümü',fav:'Favoriler',...zoneTitle})[filter];
 table();feed();stamp()
}
function recentBattle(log,group=false){
 const item=(log||[]).filter(x=>!x.change&&!x.auto&&!x.mirror&&x.stamp&&['def','atk'].includes(x.type)).sort((a,b)=>b.stamp-a.stamp)[0]
 if(!item)return ''
 const against=item.opp||item.oppTag||'Rakip'
 const pair=group?(item.type==='def'?against+' → '+item.player:item.player+' → '+against):against
 return `<div class="recent-battle"><div>${icon(item.type==='atk'?'swords':'shield',17)} ${group?'Son kayıtlı savaş':'Son savaş · '+(item.type==='atk'?'Saldırı':'Savunma')}</div>
 <b dir="auto">${esc(pair)}</b><small>${esc(item.time)} · ${esc(item.stars??'—')} ★ · %${esc(item.dmg??'—')} · ${Number.isFinite(item.gain)?'+'+item.gain+' kupa':'Kupa yok'}</small></div>`
}
function promotionLabel(r){
 if(r.chance===0&&!r.forecast?.out)return '&lt;%0,1'
 if(r.chance===100&&!r.forecast?.locked)return '&gt;%99,9'
 return percent(r.chance)
}
function outlook(r,l){
 const f=r?.forecast,t=l.trends
 if(!f||!t)return ''
 if(t.done)return '<p>Tüm haklar tamamlandı. Mevcut sıralamada '+r.rank+'. sırada, '+(f.locked?'yükselme bölgesinde.':'yükselme bölgesinin dışında.')+'</p>'
 const gap=Math.max(0,f.target-r.cups),left=2*l.max-r.a-r.d
 const msg=f.locked?'Rakiplerin kalan haklarıyla bu oyuncuyu yükselme bölgesinin dışına itmesi mümkün görünmüyor.':f.out?'Kalan tüm savaşlardan en yüksek kupa alınsa bile yükselme sırasına ulaşılamıyor.':
  !left?'Tüm haklar tamamlandı. Sonuç rakiplerin kalan savaşlarına bağlı.':
  gap>f.ceiling-r.cups?'Ortanca hedef ulaşılabilir en yüksek kupanın üzerinde. Daha düşük bir kapanış sınırı gerekiyor.':
  gap?'Ortanca hedef için kalan '+left+' karşılaşmadan toplam '+fmt(gap)+' kupa, karşılaşma başına ortalama '+fmt(+(gap/left).toFixed(2))+' kupa gerekiyor.':'Ortanca hedefe ulaşıldı. Rakiplerin sonuçları hedefi değiştirebilir.'
 return '<h3>Yükselme senaryosu</h3>'+metrics([['Sıra aralığı',f.best+'–'+f.worst],['Kupa aralığı',fmt(f.low)+'–'+fmt(f.high)],['Ortanca hedef',fmt(f.target)+' kupa'],['Yüksek hedef',fmt(f.safeTarget)+' kupa']])+
 '<p>'+msg+'</p><p>Aralıklar 2.400 simülasyonun ortadaki %80’ini kapsar. Hedefler, yükselme çizgisindeki rakibi geçmek için gereken kupanın ortanca ve 90. yüzdelik değerleridir. Sonuç garantisi vermez.</p>'
}
function modelNote(l){
 const t=l.trends
 if(!t)return 'Eksik veya tutarsız veriler nedeniyle olasılık hesaplanamadı.'
 if(t.done)return 'Tüm savaşlar tamamlandı. Mevcut sıralama esas alındı.'
 return (t.useHistory?fmt(t.total)+' saldırının gerçek kupa dağılımı ve savunma performansı kullanıldı.':t.split&&t.total?'Saldırı ve savunma kupaları ayrı hesaplandı.':'Ön tahmin, mevcut kupa ve savaş sayılarına dayanıyor.')+
 (t.unbalanced?' Saldırı ve savunma toplamları farklı. Eksik eşleşmeler için ortalama rakip varsayıldı.':'')+' Tüm hakların kullanılacağı varsayılır. Eşit kupalarda sıralama değişebilir.'
}
function insights(){
 const l=s.league,n=s.rows.length,att=s.rows.reduce((a,r)=>a+r.a,0),def=s.rows.reduce((a,r)=>a+r.d,0);
 const next=s.rows[l.up],last=s.rows[l.up-1];
 const best=[...s.rows].sort((a,b)=>b.chance-a.chance).slice(0,5);
 modal('Grup analizi',`<p>${esc(l.title)} · ${n} oyuncu ${s.groupId?' · '+esc(s.groupId):''}</p>
 ${recentBattle(s.events,true)}
 ${metrics([['Kalan saldırı',fmt(n*l.max-att)],['Kalan savunma',fmt(n*l.max-def)],['Tahmini sınır',fmt(l.trends.median)+' kupa'],['Orta %80 aralığı',fmt(l.trends.floor)+'–'+fmt(l.trends.high)]])}
 <p>${next?'Yükselme sınırındaki '+esc(last.name)+' ile hemen arkasındaki '+esc(next.name)+' arasında '+fmt(last.cups-next.cups)+' kupa var.':''}</p>
 ${outlook(s.rows.find(r=>r.tag===s.profile?.tag),l)}
 <h3>En yüksek yükselme ihtimalleri</h3>${best.map(r=>'<button class="wide" data-row="'+s.rows.indexOf(r)+'"><span>'+r.rank+'. '+esc(r.name)+'</span><b>'+promotionLabel(r)+'</b></button>').join('')}
 <p>${modelNote(l)}</p>`)
}
function metrics(items){return '<div class="details">'+items.map(([k,v])=>'<div><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>'}
function feed(){
 const events=s.events.filter(e=>feedFilter==='all'?!e.mirror:e.type===feedFilter||e.type==='both');
 $('#feedtabs').innerHTML=Object.entries({all:'Tümü',atk:'Saldırı',def:'Savunma'}).map(([k,t])=>`<button data-feed="${k}" class="${feedFilter===k?'sel':''}">${t}</button>`).join('');
 $('#feed').innerHTML=events.slice(0,limit).map(e=>{
  const i=s.rows.findIndex(r=>r.tag===e.tag);
  return i>=0?'<button class="eventLink" data-row="'+i+'">'+eventHTML(e)+'</button>':eventHTML(e)
 }).join('')+(events.length>limit?'<button class="wide" data-action="more">Daha fazla göster</button>':'')+(!events.length?'<div class="empty">'+icon('activity',32)+'<p>'+(s.kind==='manual'?'Bu tabloda savaş kaydı bulunmuyor.':'Henüz bu filtreyle eşleşen bir sonuç yok.')+'</p></div>':'')
}

function table(){
 const cols=[['rank','Sıra'],['name','Oyuncu'],['cups','Kupa'],['a','Saldırı'],['d','Savunma'],['chance','Yükselme']];
 let list=s.rows.filter(r=>(filter==='all'||filter===r.zone||filter==='fav'&&isFav(r.tag))&&(!term||(r.name+' '+r.tag).toLocaleLowerCase('tr').includes(term)||(r.name+' '+r.tag).toLowerCase().includes(term)));
 list.sort((a,b)=>{
  if(a[sort]==null||b[sort]==null)return Number(a[sort]==null)-Number(b[sort]==null);
  return dir*(sort==='name'?a.name.localeCompare(b.name,'tr'):a[sort]-b[sort]);
 });
 const max=Math.max(0,Math.ceil(list.length/12)-1);page=Math.max(0,Math.min(page,max));
 const drawn=list.slice(page*12,page*12+12);
 $('#ranking').className='';
 $('#ranking').innerHTML='<div class="row thead">'+cols.map(([k,t])=>`<button data-sort="${k}" aria-label="${t} · ${(sort===k?dir===1:!['rank','name'].includes(k))?'azalan':'artan'} sırala" class="${sort===k?'sorted':''}">${t}${icon(sort===k?dir>0?'chevron-up':'chevron-down':'arrow-up-down',13)}</button>`).join('')+'</div>'+drawn.map((r,i)=>{
 const rank=+r.rank,c=r.chance,idx=s.rows.indexOf(r),m=r.tag===s.profile?.tag;
 let line=sort==='rank'&&dir===1&&!term&&filter==='all'&&idx===s.league.up?'<div class="cut">'+icon('chevrons-up',15)+' Yükselme sınırı</div>':'';
 return line+`<button class="row entry ${m?'mine':''}" data-row="${idx}">
 <span class="place"><b class="rank r${rank}">${rank}</b></span><span class="identity"><span class="crest c${idx%7}">${icon(idx%3===0?'crown':idx%3===1?'zap':'swords',17)}</span><span><b dir="auto">${esc(r.name)}</b><small>${esc(r.clan||r.tag)}</small></span></span>

 <span class="score">${icon('trophy',16)}${fmt(r.cups)}</span>
 <span class="attacks" aria-label="Saldırı ${r.a??'bilinmiyor'}">${r.a==null?'—':r.a+'<small>/'+s.league.max+'</small>'}</span>
 <span class="defenses" aria-label="Savunma ${r.d??'bilinmiyor'}">${r.d==null?'—':r.d+'<small>/'+s.league.max+'</small>'}</span><span class="chance ${c>=65?'good':c>=20?'mid':'low'}"><span>${promotionLabel(r)}</span><span class="bar"><i style="width:${c||0}%"></i></span></span>
 </button>`
 }).join('')+(drawn.length?'':'<p class="empty">Bu listede oyuncu bulunamadı.</p>');
 $('#pages').innerHTML=`<span>${list.length?page*12+1:0}–${page*12+drawn.length} / ${list.length} oyuncu</span><div><button class="iconbtn" data-action="prev" aria-label="Önceki sayfa" ${page?'':'disabled'}>${icon('chevron-left')}</button> ${page+1} / ${max+1} <button class="iconbtn" data-action="next" aria-label="Sonraki sayfa" ${page>=max?'disabled':''}>${icon('chevron-right')}</button></div>`
}
function eventHTML(e){
 const def=e.type==='def',move=e.type==='move',stars=Number.isInteger(e.stars)?[0,1,2].map(i=>'<i class="'+(i<e.stars?'lit':'')+'">'+icon('star',14)+'</i>').join(''):'';
 return `<div class="event"><span class="eventicon ${e.type}">${icon(move?'chart-no-axes-combined':def?'shield':'swords',20)}</span><div><b dir="auto">${esc(e.player)}</b><small>${esc(e.change||(e.opp?e.opp:(def?'Savunma':'Saldırı')))}</small></div><div class="result"><span>${stars}${e.dmg!=null?' %'+esc(e.dmg):''}</span><small>${esc(e.time)}</small></div><b class="gain ${e.gain<0?'loss':''}">${e.gain!=null?(e.gain>0?'+':'')+esc(e.gain)+icon('trophy',14):'—'}</b></div>`
}

const isFav=t=>favorites.some(r=>r.tag===t);
function modal(title,content){
 $('#modal').innerHTML='<div class="modalhead"><h2>'+esc(title)+'</h2><button class="iconbtn" data-action="close" aria-label="Kapat">'+icon('x')+'</button></div>'+content;
 if(!$('#dialog').open)$('#dialog').showModal();$('#dialog').scrollTop=0
}
function toggleFav(p){
 if(!valid(p.tag))return;
 const old=isFav(p.tag);
 if(!old&&favorites.length>=50){toast('En fazla 50 favori kaydedebilirsin.');return}
 favorites=old?favorites.filter(r=>r.tag!==p.tag):[{name:p.name,tag:p.tag},...favorites];
 remember('favs',favorites);toast(old?'Favorilerden çıkarıldı':'Favorilere eklendi');render()
}
function detail(r){
 if(!r)return;
 memberCtrl?.abort();
 modal(r.name,'<div id="person"></div>');
 memberSelected=r;view='atk';selectedLog=null;logError='';
 readMember(r)
}
async function readMember(r,force=false){
 memberCtrl?.abort();const ctrl=memberCtrl=new AbortController(),state=s;
 if(force)window.defenseView?.refresh(r.tag);
 const deadline=setTimeout(()=>ctrl.abort(),21000);
 try{
  lastUpdate=Date.now();logError='';
  if(state.kind==='group'){
   if(!force&&r.tag===state.profile.tag&&state.log)selectedLog=battleEvents(state.log,r);
   else{
    if(!selectedLog)paintMember();
    const reload=$('[data-action="reloadLog"]');
    if(reload){reload.disabled=true;reload.textContent='Kontrol ediliyor…'}
    const log=await groupAPI.log(r,state,ctrl.signal,force);
    if(memberCtrl!==ctrl||memberSelected?.tag!==r.tag)return;
    applyLayouts(log.layout,r.tag);
    selectedLog=battleEvents(log,r)
    if(s.groupId===state.groupId&&s.season===state.season&&s.profile?.tag===r.tag)s.log=log
   }
  }else{
   selectedLog=state.events.filter(e=>e.tag===r.tag);
   if(state.kind==='manual'&&state.manualLogs?.[r.tag])selectedLog=battleEvents(state.manualLogs[r.tag],r);
  }
 }catch(e){
  if(memberCtrl!==ctrl)return;
  logError=errorFor(ctrl.signal.aborted?'timeout':e.message)
 }finally{
  clearTimeout(deadline);
  if(memberCtrl===ctrl&&memberSelected?.tag===r.tag)paintMember()
 }
}
function paintMember(){
 const el=$('#person'),r=memberSelected;if(!el||!r)return;
 const real=valid(r.tag),max=s.league.max,hasCounts=r.a!=null&&r.d!=null;
 const tabs=[['atk','Saldırılar',r.a],['def','Savunmalar',r.d],['analysis','Analiz',null]];
 const oldScroll=$('#dialog').scrollTop;
 const expanded=!!el.querySelector('.lu-find[open]');
 el.innerHTML=`<div class="profileline"><span>${esc(r.tag)} · ${esc(s.league.title)}${s.kind==='demo'?' · Örnek':''}</span>${real?'<button class="iconbtn '+(isFav(r.tag)?'marked':'')+'" data-save="'+esc(r.tag)+'" aria-label="Favoriyi değiştir">'+icon('star',17)+'</button>':''}</div>
 <div class="quick"><span><small>Sıra</small><b>${r.rank} / ${s.rows.length}</b></span><span><small>Kupa</small><b>${fmt(r.cups)}</b></span><span><small>Yükselme</small><b class="good">${promotionLabel(r)}</b></span></div>
 <div class="switches">${tabs.map(([k,title,n])=>`<button class="${view===k?'sel':''}" data-view="${k}">${title}${n==null?'':' ('+n+')'}</button>`).join('')}</div><div id="journal"></div>`;
 if(real&&s.kind==='group'&&portal.level())el.querySelector('.quick').insertAdjacentHTML('afterend',(portal.level()>=3?'<button class="wide scout-player" data-lineup="'+esc(r.tag)+'">'+icon('shield',16)+' Savunma düzeni '+icon('chevron-right',16)+'</button>':'')+'<button class="wide scout-player" data-scout-player="'+esc(r.tag)+'">'+icon('swords',16)+' Ordular ve son savaşlar '+icon('chevron-right',16)+'</button>');
 const box=$('#journal');
 if(view==='analysis'){
  const need=r.delta==null||r.rank<=s.league.up||!s.league.trends||s.league.trends.done?null:Math.max(0,1-r.delta);
  box.innerHTML=leagueCoach.entry(r)+recentBattle(selectedLog)+metrics([['Yüzdelik dilim','İlk '+percent(r.top)],['Tahmini sıra',r.expectedRank?r.expectedRank+'.':'—'],['Tahmini son kupa',r.expected??'—'],['Birincilik şansı',percent(r.first)],['Ligde kalma',r.chance==null?'—':percent(Math.max(0,100-r.chance-r.risk))],['Düşme ihtimali',percent(r.risk)],['Kalan saldırı',hasCounts?max-r.a:'—'],['Kalan savunma',hasCounts?max-r.d:'—'],['Sınırla fark',r.delta==null?'—':(r.delta>0?'+':'')+r.delta],['En yüksek olası kupa',hasCounts?r.cups+(2*max-r.a-r.d)*40:'—']])+
   (need!=null?'<p>'+(need?'Bugünkü yükselme sınırını geçmek için '+need+' kupa daha gerekiyor.':'Şu an yükselme sınırının üzerinde.')+' Sınır diğer oyuncuların sonuçlarıyla değişir.</p>':'')+
   outlook(r,s.league)+'<p>'+modelNote(s.league)+'</p>';
 }else{
  const atk=view==='atk',events=(selectedLog||[]).filter(e=>e.type===view),matches=events.filter(e=>!e.auto),recordCount=atk?r.a:r.d;
  const mean=k=>{const vals=matches.map(e=>e[k]).filter(Number.isFinite);return vals.length?fmt(+(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(2)):'—'};
  const rated=matches.filter(e=>Number.isFinite(e.stars)),triples=rated.filter(e=>e.stars===3).length;
  const gains=events.filter(e=>Number.isFinite(e.gain)),points=gains.reduce((sum,e)=>sum+e.gain,0);
  const msg=logError||(!selectedLog?'Savaşlar sorgulanıyor…':s.kind==='manual'&&!events.length?'Elle girilen sayılarda tekil savaş kayıtları yok.':!events.length?(recordCount===0?'Henüz bu türde bir savaş yok.':'Kaynak bu savaşların ayrıntısını göndermedi.'):'');
  box.innerHTML=(!atk&&s.kind==="group"&&portal.level()>=3?'<div id="defense-slot"></div>':'')+(events.length?metrics([[atk?'Ortalama yıldız':'Verilen yıldız ort.',mean('stars')],[atk?'Ortalama yıkım':'Alınan yıkım',mean('dmg')==='—'?'—':'%'+mean('dmg')],[atk?'Üç yıldız oranı':'Üç yıldız engelleme',rated.length?percent((atk?triples:rated.length-triples)*100/rated.length):'—'],['Kayıtlardaki kupa',gains.length?fmt(points):'—']]):'')+
   leagueCoach.form(events,view)+
   (msg?'<p class="logMsg">'+esc(msg)+'</p>':'')+
   (events.length&&recordCount!=null&&recordCount!==events.length?'<p class="logMsg">'+recordCount+' savaşın '+events.length+' kaydı mevcut. Ortalamalar görünen kayıtlara aittir.</p>':'')+
   events.map(e=>eventHTML({...e,player:e.auto?'Otomatik savunma':e.opp||e.oppTag||'Rakip bilgisi yok',opp:null,change:(e.oppTag||'')+(e.duration?' · '+e.duration+' sn':'')||undefined})).join('')+
   (s.kind==='group'?'<button class="wide" data-action="reloadLog">'+icon('refresh-cw',16)+' Savaşları yenile</button>':'')
 }
 if(view==='def'&&$('#defense-slot'))window.defenseView?.inline(r,expanded);
 $('#dialog').scrollTop=oldScroll
}


function applyImport(){
 try{
 let raw=$('#raw').value.trim(),tier=Number($('#tier').value),rows,manualLogs=Object.create(null);
 if(raw.startsWith('{')||raw.startsWith('[')){
  const j=JSON.parse(raw),data=j.group?.members||j.members||j;rows=members(data);
  for(const m of data)if(m.attacks||m.defenses||m.attackLogs||m.defenseLogs)manualLogs[m.tag||m.playerTag]={attacks:m.attacks||m.attackLogs,defenses:m.defenses||m.defenseLogs};
  if(j.log?.tag)manualLogs[j.log.tag]=j.log;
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
 cancel();reset();note('');s={kind:'manual',tier,league,rows:calc(rows,league),events:[],manualLogs};render();$('#dialog').close();
 if(rows.length<100)note('Hesap yalnızca girdiğin '+rows.length+' oyuncuyu kapsıyor. Eksik rakipler yüzdeleri değiştirir.');
 }catch{$('#importerr').textContent='Satırları kontrol et. Her satırda isim, kupa, kullanılan saldırı ve savunma sayısı olmalı. Kupa toplamı savaş başına 40’ı aşamaz.'}
}
const actions={
 close:()=>$('#dialog').close(),
 home:()=>{home();scrollTo(0,0)},insights,reloadLog:()=>readMember(memberSelected,true),where:()=>modal('Oyuncu etiketi nerede?', '<p>Clash of Clans’ta sol üstteki profil resmine dokun. Oyuncu adının altındaki # ile başlayan etiketi kopyala. Buradaki arama alanına yapıştırdığında grubun otomatik aranır.</p><button class="gold wide" data-action="focusField">Etiket gir</button>'),focusField:()=>{$('#dialog').close();actions.top()},
 top:()=>{scrollTo({top:0,behavior:'smooth'});$('#tag').focus({preventScroll:true})},
 me:()=>detail(s.rows.find(r=>r.tag===s.profile.tag)),
 favorite:()=>toggleFav(s.profile),
 favs:()=>modal('Favorilerim',favorites.map(p=>`<div class="saved"><button data-load="${esc(p.tag)}">${esc(p.name)}<small>${esc(p.tag)}</small></button><button class="iconbtn marked" data-remove="${esc(p.tag)}" aria-label="Favoriden çıkar">${icon('star')}</button></div>`).join('')||'<p>Henüz favori oyuncun yok. Bir oyuncu aradıktan sonra adının yanındaki yıldıza dokun.</p>'),
 find:()=>{const b=$('#findbar');b.hidden=!b.hidden;if(b.hidden){term='';$('#find').value='';table()}else $('#find').focus()},
 filter:()=>modal('Sıralamayı filtrele',Object.entries({all:'Tümü',...zoneTitle,...(s.profile?{fav:'Favoriler'}:{})}).map(([k,t])=>`<button class="wide" data-filter="${k}">${t}${filter===k?icon('check'):''}</button>`).join('')),
 prev:()=>{page--;table();$('.board').scrollIntoView({block:'start'})},
 next:()=>{page++;table();$('.board').scrollIntoView({block:'start'})},
 more:()=>{limit+=20;feed()},
 refresh:()=>{if(!busy&&s.profile)load(s.profile.tag,true,true)},
 stand:()=>{$('#dashboard').className='';$('#tabs button').className='active';$('#tabs button+button').className=''},
 events:()=>{$('#dashboard').className='showfeed';$('#tabs button').className='';$('#tabs button+button').className='active'},
 help:()=>modal('Lig takibi nasıl çalışır?',`<p>Clash of Clans profilindeki # ile başlayan etiketi veya oyuncu bağlantısını yapıştır. İlk girişte etiket alanı boştur. Favorilerin hesabına kaydedilir.</p>
 <h3>Haftalık grup</h3><p>Oyuncunun aktif grubu sezon, lig ve etiket üzerinden doğrulanır. Grup üyesine dokunarak o oyuncunun saldırı ve savunma kayıtlarını incele. Efsane I ekranında dünya ilk 100 sıralaması ve oyuncunun son savaşları yer alır.</p>
 <h3>Kupa planı</h3><p>Haftalık grupta kendi sıranın altından veya diğer oyuncuların Analiz sekmesinden açabilirsin. Kalan maçlar için ortalama kupayı değiştirip hedefi dene. Savaş sekmelerinde son beş kayıt önceki beş ile karşılaştırılır.</p> <h3>Savaş akışı</h3><p>Sayfa açıkken iki kontrol arasında değişen saldırı, savunma, kupa ve sıralar gösterilir. Değişim saati tespit anıdır. Ayrıntılı savaşlarda kaynağın bildirdiği saat kullanılır. Tümü sekmesi her karşılaşmayı saldıran taraf üzerinden bir kez gösterir. Savunma sekmesinde aynı maçın savunmadaki oyuncuya kalan kupası gösterilir. Sonuçlar gecikebilir veya toplu gelebilir. Devam eden saldırı bilgisi sunulmaz.</p>
 <h3>Yüzde hesabı</h3><p>İlk yüzde, sıranın grup büyüklüğüne oranıdır. Lig kurallarına ve grup büyüklüğüne göre yükselme ve düşme sınırları yuvarlanır. Eşit kupada kaynağın sırası esas alınır.</p>
 <p>2.400 simülasyonda tüm kalan hakların kullanılacağı varsayılır. Başlangıç ortalaması saldırıda 31, savunmada 9 kupadır. Saldırı ve savunma performansı ayrı tahmin edilir. Tüm saldırılar yüklenince ortalamalar gerçek kupa dağılımıyla güncellenir. Kalan saldırılar ve savunmalar rastgele eşleştirilir ve maç başına 40 kupa paylaştırılır. Eşit tahminlerde sıra kura ile belirlenir. Yüzdeler resmî sonuç veya garanti değildir.</p><button class="wide" data-action="import">Kendi grup listemi gir</button><button class="wide" data-action="sample">Örnek grubu incele</button>`),
 sample:()=>{$('#dialog').close();demo()},
 settings:()=>modal('Takip ayarları',`<label>Kontrol aralığı<select id="interval">${[10,15,30,60,0].map(t=>'<option value="'+t+'" '+(ttl===t?'selected':'')+'>'+(t?t+' saniye':'Sadece elle yenile')+'</option>').join('')}</select></label><p>Kontroller yalnızca sayfa görünürken çalışır. Veri kaynağı daha seyrek güncellenebilir.</p><button class="gold wide" data-action="saveSettings">Kaydet</button><button class="wide" data-action="import">Grup listesini içe aktar</button><details><summary>Veri bağlantısı</summary><p>Önce LigArena sunucusuyla Supercell grubu sorgulanır. Sıralama önce gelir. Savaş geçmişi arka planda tamamlanır. Devam eden saldırılar gösterilemez.</p></details>`),
 saveSettings:()=>{ttl=Number($('#interval').value);remember('ttl',ttl);$('#dialog').close();if(s.profile)load(s.profile.tag,true);toast('Takip ayarları kaydedildi')},
 import:()=>modal('Grup listesini gir',`<label>Lig<select id="tier">${Array.from({length:35},(_,i)=>'<option value="'+(i+1)+'" '+(i+1===(s.tier&&s.tier<36?s.tier:35)?'selected':'')+'>'+rules(i+1).title+'</option>').reverse().join('')}</select></label><p>Her satıra isim veya etiket, kupa, yapılan saldırı ve alınan savunma sayısını gir. Excel tablosu ya da grup JSON verisi de yapıştırabilirsin.</p><textarea id="raw" rows="6" placeholder="Kartal, 523, 14, 11&#10;Fırtına, 492, 12, 10"></textarea><label class="check"><input type="checkbox" id="partial"> Eksik listeyle hesapla</label><p id="importerr"></p><button class="gold wide" data-action="applyImport">Yüzdeleri hesapla</button>`),
 applyImport
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(!groupAPI.signedIn()&&d.action&&d.action!=='home'&&d.action!=='close'){$('#account-btn').click();return}
 if(d.action)actions[d.action]();
 if(d.view){view=d.view;paintMember();$('#dialog').scrollTop=0}
 if(d.row!=null)detail(s.rows[+d.row]);
 if(d.sort){dir=d.sort===sort?-dir:['rank','name'].includes(d.sort)?1:-1;sort=d.sort;page=0;table()}
 if(d.filter){filter=d.filter;page=0;$('#dialog').close();render()}
 if(d.feed){feedFilter=d.feed;limit=9;feed()}
 if(d.load){$('#dialog').close();load(d.load);scrollTo(0,0)}
 if(d.save){const r=s.rows.find(r=>r.tag===d.save);if(r){toggleFav(r);paintMember()}}
 if(d.remove){toggleFav({tag:d.remove});actions.favs()}
});
$('#dialog').addEventListener('close',()=>{memberCtrl?.abort();memberSelected=null});
$('#dialog').addEventListener('click',e=>{if(e.target===$('#dialog'))$('#dialog').close()});
$('#find').oninput=e=>{term=e.target.value.toLocaleLowerCase('tr').trim();page=0;table()};
$('#tag').addEventListener('paste',()=>pasted=true);
$('#tag').addEventListener('input',inputChanged);
$('#search').onsubmit=e=>{e.preventDefault();$('#tag').blur();load(normalize($('#tag').value))};
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);clearTimeout(collectorTimer)}else if(s.profile&&!busy){if(ttl)load(s.profile.tag,true);else if(collection)collect(collection)}});
setInterval(timeLeft,1000);
home();
window.addEventListener('offline',()=>{clearTimeout(timer);clearTimeout(collectorTimer);collection?.ctrl?.abort();syncBar()});
function reconnect(){
 if(!document.hidden&&s.profile&&groupAPI.signedIn()&&!busy)load(s.profile.tag,true,true)
}
window.addEventListener('online',reconnect);
window.addEventListener('pageshow',e=>{if(e.persisted)reconnect()});
