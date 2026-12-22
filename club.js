'use strict';
(()=>{
const root=$('#club'),landing=$('#league-home'),popup=$('#cdialog'),btn=$('#account-btn b');
const url='https://vhfwytsguugetlhnveox.supabase.co/functions/v1/club',apikey='sb_publishable_X1uv-H29_8V2R8CGZGfzAw_WuJ5OGcm'
const h=esc,I=icon,roles={leader:'Lider',coLeader:'Yardımcı lider',admin:'Büyük',member:'Üye'}
let token='',me=null,screen='login',target='account',data=null,tag='',players=[],selected=[],size=15,noteText='',revision=0,
 scope='all',warId='',sub='cwl',chosenSeason='',termM='',termP='',onlineOnly=false,dirty=false,loading=false,requests=0,info='',busyForm=false,memberTime=0
const can=()=>me&&(me.owner||me.helper)&&!me.change
const label=()=>me?.owner?'Yönetici':me?.helper?'Yönetici yardımcısı':'Üye'
const errors={denied:'Site bağlantısını kontrol et.',invalid:'Alanları kontrol et. Yeni parola en az 10 karakter, en fazla 72 bayt olmalı.',taken:'Bu e-posta kullanılamıyor.',login:'Giriş bilgilerini veya kurtarma kodunu kontrol et.',gate:'Panel parolası hatalı.',forbidden:'Bu bölüm için yetkin yok.',expired:'Oturum kapandı. Lütfen tekrar giriş yap.',slow:'İstek sınırına ulaştın. Bir süre sonra tekrar dene.',unavailable:'Sunucuya ulaşılamadı. Yeniden dene.',clash:'Supercell şu anda yanıt vermiyor.',missing:'Klan bulunamadı. Oyuncu etiketi yerine klan etiketini gir.',conflict:'Başka bir yönetici kadroyu değiştirdi. Son listeyi yükleyip seçimini yeniden yap.',private:'Klanın savaş günlüğü herkese açık değil.',noRound:'Bu tur için savaş bilgisi henüz yok.',past:'Geçmiş saldırı arşivi şu an yanıt vermiyor.',change:'İlk girişte parolanı yenile.'}
async function api(action,body={},keepalive=false){
 const key=token,ctrl=new AbortController(),stop=setTimeout(()=>ctrl.abort(),33000)
 let x
 try{
  const r=await fetch(url,{method:'POST',headers:{apikey,'Content-Type':'application/json',...(key?{'x-arena':key}:{})},body:JSON.stringify({...body,action}),signal:ctrl.signal,cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',keepalive})
  x=await r.json()
 }catch{throw Error(errors.unavailable)}finally{clearTimeout(stop)}
 if(key!==token)throw Error('Oturum değişti.')
 if(x.error){
  if(x.error==='expired'){clear();if(!root.hidden)go('login')}
  if(x.error==='forbidden'&&me?.helper){me.helper=false;drop();if(!root.hidden)go('clan')}
  throw Error(errors[x.error]||errors.unavailable)
 }
 return x
}
function drop(){data=null;chosenSeason='';scope='all';sub='cwl';tag='';selected=[];noteText='';revision=0;dirty=false;requests++;loading=false;info='';popup.close();popup.innerHTML=''}
function clear(){drop();me=null;token='';players=[];target='account';termM='';termP='';btn.textContent='Giriş yap';root.innerHTML=''}
function hide(){root.hidden=true;landing.hidden=false;document.body.classList.remove('in-club');popup.close();root.innerHTML='';scrollTo(0,0)}
function warn(m){const box=$('#cmsg');if(box&&!root.hidden){box.textContent=m;box.scrollIntoView({block:'nearest'})}else toast(m)}
function show(title,body){
 popup.innerHTML=`<div class="modalhead"><h2>${h(title)}</h2><button class="iconbtn" data-c="close" aria-label="Kapat">${I('x')}</button></div>${body}`
 if(!popup.open)popup.showModal();popup.scrollTop=0
}
const date=v=>v?new Date(v.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/,'$1-$2-$3T$4:$5:$6')).toLocaleString('tr-TR',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Istanbul'}):'—'
const duration=v=>[v>=3600?Math.floor(v/3600)+' sa':'',v>=60?Math.floor(v%3600/60)+' dk':'',v<60?v+' sn':''].filter(Boolean).join(' ')
const pretty=n=>Number.isFinite(n)?n.toLocaleString('tr-TR',{maximumFractionDigits:2}):'—'
const percentOf=(a,b)=>b?'%'+pretty(100*a/b):'—',pct=n=>Number.isFinite(n)?'%'+pretty(n):'—'
const link=(a,t,i='',cls='')=>`<button type="button" class="${cls}" data-c="${a}">${i?I(i,17):''}${h(t)}</button>`
const field=(name,text,type='text',attr='')=>`<label>${text}<input name="${name}" type="${type}" ${attr} required></label>`
const pw=(name='password',text='Parola',fresh=false)=>field(name,text,'password',fresh?'autocomplete="new-password" minlength="10" maxlength="72" placeholder="En az 10 karakter"':'autocomplete="current-password" maxlength="72"')
const authEmail=field('email','E-posta','email','inputmode="email" autocapitalize="none" autocomplete="email" maxlength="190" placeholder="ornek@mail.com"')
const submit=t=>`<button class="gold" type="submit">${t}${I('chevron-right')}</button>`
function go(next){
 if(next==='clan')target='clan'
 if(!me&&!['login','recover','signup'].includes(next))next='login'
 if(me?.change)next='change'
 if(next==='admin'&&!me?.owner)next='account'
 if(next==='clan'&&!can())next='unlock'
 screen=next;root.hidden=false;landing.hidden=true;document.body.classList.add('in-club')
 const tabs=me&&!me.change?[['account','Hesabım','users'],...(me.owner?[['admin','Yönetici','crown']]:[]),['clan',me.owner?'Klan yönetimi':'Yardımcı paneli','swords']]:[]
 const current=next==='unlock'?'clan':next==='change'?'account':next
 root.innerHTML=`<div class="cbar">${link('back','Lig takibi','chevron-left')}${me?link('logout','Çıkış yap'):'<small>ÜYELİK</small>'}</div>
 ${tabs.length?'<div class="ctabs">'+tabs.map(([k,t,i])=>link(k,t,i,current===k?'on':'')).join('')+'</div>':''}
 <div id="cmsg" role="status"></div><div id="cbody"></div>`
 const out=$('#cbody')
 if(next==='admin'){out.innerHTML=`<div class="ctitle"><div><span class="eyebrow">YÖNETİCİ</span><h1>Üye takibi</h1></div>${link('refreshM','Yenile','refresh-cw','soft')}</div>
 <div id="mstats"></div><div class="cbox"><div class="cbar"><input type="search" id="msearch" placeholder="Ad veya e-posta ara" aria-label="Üye ara" value="${h(termM)}">${link('online',onlineOnly?'Tüm üyeler':'Çevrimiçi','wifi','soft')}</div><div id="mlist"></div></div>
 <p class="chint">Son 100 saniyede görünür sekmeden sinyal gönderen üyeler çevrimiçi sayılır. Süreler yaklaşık değerlerdir. Saatler Türkiye saatidir.</p>
 <details class="cbox"><summary>Yardımcı paneli parolasını değiştir</summary><form data-form="rotate">${pw('password','Yeni panel parolası',true)}<p>Bu işlem tüm yardımcı panellerini kilitler. Üye oturumları açık kalır.</p>${submit('Değiştir ve kilitle')}</form></details>`
 drawMembers();refreshM()
 }else if(next==='clan'){clanShell()}
 else if(next==='account'){
  out.innerHTML=`<div class="cgrid"><section class="cbox"><span class="eyebrow">${label()}</span><h1>${h(me.name)}</h1><p>${h(me.email)}</p>
   ${link('change','Parolamı değiştir','shield-check','soft')}<p>Oturum bu sekmede en fazla 12 saat açık kalır. Sayfayı yenilediğinde yeniden giriş gerekir.</p></section>
   <section class="cbox"><span class="eyebrow">PANELLER</span>${me.owner?link('admin','Üyeleri yönet','users','cnav'):''}
   ${link('clan',me.owner?'Klan yönetimi':'Yönetici yardımcısı','swords','cnav')}
   ${me.helper?link('lock','Yardımcı panelini kilitle','shield','soft'):''}
   <p>${me.owner?'Ana yönetici hesabı yardımcı rolüne geçirilemez.':'Klan analizleri ve kadro planlama için yardımcı paneli parolası gerekir.'}</p></section></div>`
 }else{
  const title={login:'Giriş yap',signup:'Üye ol',recover:'Parolayı sıfırla',unlock:'Yardımcı paneli',change:'Parolanı değiştir'}[next]
  const email=['login','signup','recover'].includes(next)
  out.innerHTML=`<div class="authcard"><div class="authvisual"><div class="overline"><span></span> LİGARENA</div><h2>${next==='unlock'?'Klan yönetimi':'Savaş merkezi'}</h2><p>${next==='unlock'?'Üye hesabın açık. Klan verileri ve kadro planı için panel parolasını gir.':'Savaş sonuçları, oyuncu performansı ve bir sonraki lig kadrosu.'}</p></div>
  <div class="authform"><h1>${title}</h1>
  ${me?.change?'<p>İlk girişte geçici parolanı değiştir. Yeni parolanı yalnızca sen bilmelisin.</p>':''}
  ${next==='unlock'&&me.blocked?'<p>Yönetici bu hesabın panel erişimini kapattı.</p>':`<form data-form="${next}">
  ${next==='signup'?field('name','Görünen ad','text','minlength="2" maxlength="32" autocomplete="nickname"'):''}
  ${email?authEmail:''}${next==='recover'?field('code','Kurtarma kodu','text','autocomplete="off" maxlength="32"'):''}
  ${next==='change'?pw('current','Mevcut parola'):''}
  ${next==='unlock'?pw('password','Yardımcı paneli parolası'):next==='login'?pw():pw('password',next==='signup'?'Parola':'Yeni parola',true)}
  ${next==='signup'?'<p>E-posta giriş adı olarak kullanılır, doğrulama iletisi gönderilmez. Ana yönetici adını, e-postanı, bağlantı durumunu ve sitede geçirdiğin süreyi görür. Kaydın ardından kurtarma kodunu sakla.</p>':''}
  ${submit(next==='unlock'?'Paneli aç':title)}</form>`}
  <div class="cauthlinks">${next==='login'?link('signup','Üye ol')+link('recover','Parolamı unuttum'):email?link('login','Girişe dön'):me.change?'':link('account','Hesabıma dön')}</div>
  </div></div>`
 }
 scrollTo(0,0)
}
function membersOnly(rows){players=rows;memberTime=Date.now();drawMembers()}
async function refreshM(){try{const x=await api('members');if(screen==='admin')membersOnly(x.members||[])}catch(e){warn(e.message)}}
const stats=items=>'<div class="cstats">'+items.map(([a,b])=>`<div><small>${h(a)}</small><strong>${h(b)}</strong></div>`).join('')+'</div>'
function drawMembers(){
 if(!$('#mlist'))return
 $('#mstats').innerHTML=stats([['Üye',players.length],['Çevrimiçi',players.filter(p=>p.online).length],['Yardımcı',players.filter(p=>p.helper).length],['Toplam süre',duration(players.reduce((n,p)=>n+p.total,0))]])
 $('#mlist').innerHTML=players.filter(m=>(!onlineOnly||m.online)&&(m.name+' '+m.email).toLocaleLowerCase('tr').includes(termM.toLocaleLowerCase('tr'))).map(m=>`
 <div class="mrow"><div><b><i class="cdot ${m.online?'lit':''}"></i>${h(m.name)}</b><small>${h(m.email)}</small></div>
 <div>${m.online?'Çevrimiçi · '+duration(m.run):'Çevrimdışı'}<small>Son görülme · ${date(m.seen)}</small><small>Son giriş · ${date(m.login)}</small></div>
 <div>${duration(m.total)}<small>Toplam süre</small></div>
 <div>${m.owner?'Yönetici':m.blocked?'Erişim kapalı':m.helper?'Yardımcı':'Üye'}<small>Kayıt · ${date(m.created).split(' ').slice(0,3).join(' ')}</small></div>
 ${!m.owner?link('block:'+m.id,m.blocked?'İzin ver':'Paneli engelle','','soft'):''}</div>`).join('')||'<p>Gösterilecek üye yok.</p>'
}


function clanShell(){
 const auto=s.profile?.clanTag
 $('#cbody').innerHTML=`<div class="ctitle"><div><span class="eyebrow">${label()}</span><h1>Klan merkezi</h1></div>${me.helper?link('lock','Kilitle','shield','soft'):''}</div>
 <form class="clookup" data-form="clan"><input name="tag" aria-label="Klan etiketi" placeholder="# Klan etiketi" autocapitalize="characters" autocorrect="off" maxlength="20" required value="${h(tag||auto||'')}">${submit('Klanı getir')}</form>
 <div id="clanbody"></div>`
 drawClan()
}
function mergeWar(w){
 if(!w?.them?.tag)return
 const same=x=>x.id===w.id||(x.them.tag===w.them.tag&&x.end.slice(0,8)===w.end.slice(0,8))
 const at=data.wars.findIndex(same)
 if(at<0)data.wars.push(w)
 else if((!w.archive&&w.round)||(w.round&&data.wars[at].archive)||(data.wars[at].state!=='warEnded'&&w.state==='warEnded'))data.wars[at]=w
 data.wars.sort((a,b)=>b.end.localeCompare(a.end))
}
function resetPlan(){
 const p=data.plan;selected=[...(p?.data.list||[])];size=p?.data.size||15;noteText=p?.data.note||'';revision=p?.rev||0;dirty=false
}
async function openClan(t){
 if(!valid(t))throw Error('Geçerli bir klan etiketi gir.')
 if(dirty&&!confirm('Kaydedilmemiş kadro değişiklikleri silinsin mi?'))return
 const id=++requests
 const result=await api('clan',{tag:t})
 if(id!==requests||!can())return
 const old=t===tag?data?.wars||[]:[]
 const changed=t!==tag
 data=result;tag=t;resetPlan();old.filter(w=>w.archive).forEach(mergeWar)
 data.groups=Object.create(null);data.seasons=[];if(changed){scope='all';sub='cwl';chosenSeason='';termP='';warId=''}
 if(!data.wars.some(w=>w.id===warId))warId=data.current||data.wars[0]?.id||''
 loading=true;info='Önceki savaşlar yükleniyor…';drawClan()
 const notices=[]
 let missing=0
 try{
  const prev=await api('past',{tag:t})
  if(id!==requests)return
  prev.matches.forEach(mergeWar);data.seasons=prev.seasons||[]
 }catch(e){notices.push(e.message)}
 if(id!==requests)return
 const ready=result.rounds.filter(d=>d.ready).reverse()
 for(const d of ready){
  if(id!==requests)return
  if(data.wars.some(w=>w.season===data.season&&w.round===d.day&&w.state==='warEnded'))continue
  info='Lig savaşları yükleniyor · '+d.day+'. tur';drawClan()
  try{
   const x=await api('round',{tag:t,round:d.day,season:data.season})
   if(id!==requests)return
   mergeWar(x.match)
  }catch{missing++}
 }
 if(id!==requests)return
 if(missing)notices.push(missing+' lig turunun ayrıntıları henüz yok.')
 if(data.warError===403||data.logError===403)notices.push('Klanın savaş günlüğü gizli.')
 else if(data.warError||data.logError)notices.push('Bazı Supercell kayıtları şu an alınamadı.')
 if(!warId)warId=data.wars[0]?.id||''
 loading=false;info=notices.join(' ');drawClan()
}
function listWars(){
 return data.wars.filter(w=>scope==='all'||w.type===scope||w.season===scope)
}
const withDetail=w=>w.type==='cwl'?'Lig '+(w.season||'')+(w.round?' · '+w.round+'. tur':''):'Klan savaşı'
function drawClan(){
 const el=$('#clanbody');if(!el||!can())return
 if(!data){
  el.innerHTML=`<div class="cbox emptyclan">${I('swords',38)}<h2>Savaşa hazırlık</h2><p>Klanını bulduğunda son saldırıları inceleyebilir, lig performansını karşılaştırabilir ve ortak kadroyu kaydedebilirsin.</p></div>`
  return
 }
 const c=data.clan
 const seasons=knownSeasons()
 const opts=[['all','Tüm savaşlar'],['war','Klan savaşları'],['cwl','Lig savaşları'],...seasons.map(a=>[a,'Lig · '+a])]
 if(!opts.some(o=>o[0]===scope)&&/^\d{4}-\d{2}$/.test(scope))opts.push([scope,'Lig · '+scope])
 const ws=listWars(),rows=WarBook.ranking(ws)
 el.innerHTML=`<div class="clanhead"><div class="cbar"><div><small>${h(c.tag)} · Seviye ${h(c.level)}</small><h2>${h(c.name)}</h2></div>
 <b>${h(c.members.length)} / 50 üye</b></div><div class="cbar"><span>${h(c.league||'Ligsiz')}</span><span>${h(c.wins??'—')} galibiyet · ${h(c.streak??'—')} seri</span></div></div>
 <div class="ctabs sub">${[['cwl','Lig sonuçları','trophy'],['wars','Savaşlar','swords'],['analysis','Klan analizi','chart-column'],['plan','Kadro','users']].map(([k,t,i])=>link('tab:'+k,t,i,k===sub?'on':'')).join('')}</div>
 <div class="cbar cfilter" ${sub==='cwl'?'hidden':''}><select id="scope" aria-label="Savaş türü">${opts.map(([v,l])=>`<option value="${h(v)}" ${v===scope?'selected':''}>${h(l)}</option>`).join('')}</select><small>${ws.length} ayrıntılı savaş</small></div>
 ${info?'<p class="cinfo">'+h(info)+'</p>':''}
 <div id="cresult"></div>
 <p class="chint">Güncel veriler ve savaş günlüğü Supercell’den gelir. Geçmiş ayrıntılar LigArena kayıtları ve herkese açık ClashKing arşiviyle tamamlanır. Analiz yalnızca ayrıntıları alınabilen savaşları kapsar. Saatler Türkiye saatidir.</p>`
 const body=$('#cresult')
 if(sub==='cwl'){
  const options=knownSeasons()
  if(!options.includes(chosenSeason))chosenSeason=options[0]||''
  if(chosenSeason&&!data.groups[chosenSeason])fetchGroup(chosenSeason)
  body.innerHTML=resultsView()
 }
 if(sub==='wars')body.innerHTML=warsView(ws)
 if(sub==='analysis')body.innerHTML=analytics(ws,rows)
 if(sub==='plan')planView(body)
 if(sub!=='cwl'&&data.groups[scope]?.pending)body.insertAdjacentHTML('afterbegin','<p class="cinfo">Sezon ayrıntıları alınıyor…</p>')
}
function warsView(ws){
 const w=ws.find(w=>w.id===warId)||ws[0];warId=w?.id||''
 const ev=w?WarBook.events(w).reverse():[]
 const log=data.log.filter(x=>scope==='all'||(scope==='war'?!x.league:x.league&&(scope==='cwl'||x.end.slice(0,6)===scope.replace('-',''))))
 const picker=w?`<div class="cbox"><select id="warpick" aria-label="Savaş seç">${ws.map((x,i)=>`<option value="${i}" ${w===x?'selected':''}>${h(date(x.end).split(' ').slice(0,3).join(' '))} · ${h(x.them.name)} · ${h(withDetail(x))}</option>`).join('')}</select>
 <div class="warhead"><small>${h(withDetail(w))} · ${h(w.size)} × ${h(w.size)} · ${WarBook.outcome(w)}</small>
 <div class="vs"><div>${h(w.us.name)}<strong>${h(w.us.stars)} ★</strong><small>${pct(w.us.damage)} · ${h(w.us.used)} saldırı</small></div>
 <em>VS</em><div>${h(w.them.name)}<strong>${h(w.them.stars)} ★</strong><small>${pct(w.them.damage)} · ${h(w.them.used)} saldırı</small></div></div>
 <small>${w.state==='preparation'?'Başlangıç · '+date(w.start):'Bitiş · '+date(w.end)} · ${w.archive?'Açık arşiv':'Supercell'}</small></div>
 ${w.state!=='preparation'?`<h3>Savaş sıralaması</h3><p>Alınan toplam yıldız ve rakibe verilen en yüksek yıldız. Çizgi, saldırı gelmediğini gösterir.</p><div class="clog">${starTable(WarBook.ranking([w]),true)}</div>`:ws.some(x=>x.state==='warEnded')?link('war:'+ws.findIndex(x=>x.state==='warEnded'),'Son tamamlanan savaşı gör','trophy','soft'):''}
 <h3 style="margin-top:18px">Son saldırılar</h3>
 ${ev.length?`<div class="clog">${ev.map(a=>`<button class="hit" data-c="single:${h(a.player.tag)}"><small>${h(a.order)}.</small><span>${h(a.player.name)}<small>→ ${h(a.enemy?.name||a.target)} · BB ${h(a.enemy?.th??'—')}</small></span><b>${h(a.stars)} ★<small>${pct(a.pct)}</small></b></button>`).join('')}</div>`:`<p>${w.state==='preparation'?'Hazırlık sürüyor. Önceki sonuçlar için yukarıdan savaş seç.':'Saldırı kaydı yok.'}</p>`}
 <details><summary>Savaş kadrosu · ${w.players.length} oyuncu</summary>${w.players.slice().sort((a,b)=>a.pos-b.pos).map(p=>`<div class="line"><span>${h(p.pos)}. ${h(p.name)}</span><small>BB ${h(p.th)} · ${p.attacks.length}/${h(w.max)} saldırı</small></div>`).join('')}</details>
 </div>`:'<section class="cbox"><p>Bu seçimde ayrıntılı savaş yok. Açık sonuçları savaş günlüğünde görebilirsin.</p></section>'
 return `<div class="cgrid split">${picker}<section class="cbox"><h3>Savaş günlüğü</h3><p>Lig satırları sezon toplamını gösterir.</p><div class="clog">${log.map(x=>{
  const m=ws.find(v=>v.them.tag===x.them.tag&&v.end.slice(0,8)===x.end.slice(0,8))
  return `<button class="history" ${m?'data-c="war:'+ws.indexOf(m)+'"':x.league?'data-c="season:'+h(x.end.slice(0,4)+'-'+x.end.slice(4,6))+'"':'disabled'}>
  <span>${x.league?'Lig sezonu':h(x.them.name||'Rakip')}<small>${date(x.end)} · ${h(x.size)} kişi</small></span>
  <b class="${x.result==='win'?'wintext':x.result==='lose'?'losetext':''}">${h(x.us.stars)}${x.league?' ★':' – '+h(x.them.stars)}<small>${x.league?'Sezon':m?'İncele':'Yalnızca özet'}</small></b></button>`
 }).join('')||'<p>Bu filtrede günlük kaydı yok.</p>'}</div></section></div>`
}
function knownSeasons(){
 const all=[data.season,...(data.seasons||[]).map(x=>x.season),...data.wars.map(w=>w.season),...data.log.filter(x=>x.league).map(x=>x.end.slice(0,4)+'-'+x.end.slice(4,6))]
 return [...new Set(all.filter(a=>/^\d{4}-(0[1-9]|1[0-2])(-[0-3]\d)?$/.test(a)))].sort().reverse()
}
const month=a=>new Date((a.length===7?a+'-01':a)+'T12:00:00Z').toLocaleString('tr-TR',{day:a.length>7?'numeric':undefined,month:'long',year:'numeric'})
async function fetchGroup(y){
 const ref=data
 if(!y||!ref||ref.groups[y])return
 ref.groups[y]={pending:true}
 try{
  const x=await api('season',{tag,season:y})
  if(ref!==data)return
  x.matches.forEach(mergeWar);ref.groups[y]=x
 }catch{ref.groups[y]={failed:true}}
 if(data===ref&&((sub==='cwl'&&chosenSeason===y)||(sub!=='cwl'&&scope===y)))drawClan()
}
function resultsView(){
 const seasons=knownSeasons()
 if(!seasons.length)return `<div class="cbox"><h3>Klan Savaşı Ligleri</h3><p>${loading?'Sezonlar yükleniyor…':'Bu klanın erişilebilir lig kaydı bulunamadı.'}</p></div>`
 if(!seasons.includes(chosenSeason))chosenSeason=seasons[0]
 const y=chosenSeason,g=data.groups[y]||{},rec=data.seasons?.find(x=>x.season===y)
 const group=WarBook.standings(g.results||[]),us=group.find(x=>x.tag===tag)
 const series=data.wars.filter(x=>x.season===y&&x.type==='cwl').sort((a,b)=>a.end.localeCompare(b.end))
 const done=series.filter(w=>w.state==='warEnded'),ranking=WarBook.ranking(series.slice().reverse())
 const summary=data.log.find(x=>x.league&&x.end.slice(0,6)===y.slice(0,7).replace('-','')&&(!rec||rec.stars===x.us.stars))
 const complete=group.length>0&&group.length===g.count&&group.every(x=>x.games===g.days)
 const stars=done.reduce((n,w)=>n+w.us.stars,0),gave=done.reduce((n,w)=>n+w.them.stars,0)
 const wins=done.filter(w=>WarBook.outcome(w)==='Galibiyet').length,losses=done.filter(w=>WarBook.outcome(w)==='Mağlubiyet').length
 const total=summary?.us.stars??rec?.stars??(complete?us?.points:null)
 const count=rec?.rounds
 const record=count?[count.won,count.tied,count.lost]:[wins,done.length-wins-losses,losses]
 const conflict=complete&&Number.isFinite(total)&&us?.points!==total
 const verified=complete&&!conflict
 return `<div class="cbar seasonbar"><h2>Klan Savaşı Ligleri</h2><select id="seasonpick" aria-label="Lig sezonu">${seasons.map(s=>`<option value="${s}" ${s===y?'selected':''}>${month(s)}</option>`).join('')}</select></div>
 <div class="cbox seasonhero"><div class="cbar"><span class="eyebrow">${h(g.league||rec?.league||'Klan ligi')}</span><small>${h(rec?.size||series[0]?.size||summary?.size||'—')} kişi · ${verified?'Tamamlandı':h(done.length)+' tur kaydı'}</small></div>
 <div class="leaguefig"><div><strong>${rec?.rank?h(rec.rank)+'.':verified&&us?(group.indexOf(us)+1)+'.':'—'}</strong><small>Grup sırası</small></div><div><strong>${h(total??'—')} ★</strong><small>Bonuslu toplam</small></div>
 <div><strong>${count||done.length?record.map(h).join(' / '):'—'}</strong><small>Gal. / Ber. / Mağ.</small></div></div>
 <p>${done.length?`Alınan ${h(stars)} ★ &nbsp; · &nbsp; Verilen ${h(gave)} ★ ${total===stars+10*wins&&done.length?' &nbsp; · &nbsp; Galibiyet bonusu +'+(10*wins):''}`:'Tur ayrıntıları bekleniyor.'}</p></div>
 ${g.pending?'<p class="cinfo">Grup tablosu yükleniyor…</p>':''}
 <div class="cgrid resultsgrid">
 <section class="cbox"><h3>Tur sonuçları</h3>
 ${series.map((w,i)=>`<button class="history" data-c="round:${i}"><span><small>${w.round?h(w.round)+'. tur · ':''}${date(w.end).split(' ').slice(0,2).join(' ')}</small>${h(w.them.name)}</span><b class="${WarBook.outcome(w)==='Galibiyet'?'wintext':WarBook.outcome(w)==='Mağlubiyet'?'losetext':''}">${h(w.us.stars)} – ${h(w.them.stars)}<small>${WarBook.outcome(w)}</small></b>${I('chevron-right',16)}</button>`).join('')||'<p>Tur kaydı yok.</p>'}
 </section>
 <section class="cbox"><h3>Grup sıralaması</h3>
 ${group.length?`<div class="cteam cthead"><span>Klan</span><span>G</span><span>Aldığı</span><span>Verdiği</span><span>Toplam</span></div>
 ${group.map((r,i)=>`<div class="cteam ${r.tag===tag?'ourteam':''}"><span>${verified?i+1+'. ':''}${h(r.name)}</span><span>${r.wins}</span><span>${r.stars}</span><span>${r.against}</span><b>${r.points}</b></div>`).join('')}
 <p>${verified?'G, galibiyet sayısıdır. Toplama her galibiyet için 10 yıldız eklenir.':'Kayıtlar eksik veya uyuşmuyor. Görünen toplamlar yalnızca yüklenen maçlara ait.'}</p>`:`<p>${g.pending?'Sonuçlar alınıyor…':'Grubun tüm klanlarına ait sonuçlar alınamadı.'}</p>${g.failed?link('retry','Yeniden dene','refresh-cw','soft'):''}`}
 </section></div>
 <section class="cbox"><div class="cbar"><h3>Lig oyuncuları</h3>${link('fromseason','Kadro kur','users','soft')}</div>
 <p>${h(month(y))} · ${ranking.length} oyuncu. Sıralama alınan yıldız, ortalama yıkım ve daha az verilen yıldız sırasıyla hesaplanır. Çizgi savunma olmadığını gösterir.</p>
 ${starTable(ranking,false,true)}</section>`
}

function starTable(rows,one=false,league=false){return ` <div class="ranked cthead"><span>Oyuncu</span><span>Saldırı</span><span>Aldığı</span><span>Verdiği</span><span>Yıkım</span></div>
 ${rows.map((r,i)=>`<button class="ranked" data-c="${one?'single':league?'leagueperson':'person'}:${h(r.tag)}"><span>${i+1}. ${h(r.name)}<small>${r.wars} savaş · ${r.missed} kaçan</small></span><span>${r.attacks}</span><b>${r.stars} ★</b><span class="against">${r.def?r.held+" ★":"—"}</span><span>${pct(r.damage)}</span></button>`).join('')||'<p>Analiz için yeterli saldırı kaydı bulunmuyor.</p>'}`}
function analytics(ws,rows){
 const done=ws.filter(w=>w.state==='warEnded'),active=ws.filter(w=>w.state==='inWar')
 const sum=k=>rows.reduce((n,r)=>n+r[k],0),a=sum('attacks')
 const wins=done.filter(w=>WarBook.outcome(w)==='Galibiyet').length
 const last=ws.flatMap(w=>WarBook.events(w).reverse())[0]
 return `${stats([['Galibiyet',wins+' / '+done.length],['Üç yıldız',percentOf(sum('triples'),a)],['Ort. yıkım',pct(a?sum('pct')/a:null)],['Kaçan hak',sum('missed')]])}
 <div class="cgrid"><div class="cbox"><h3>Son saldırı</h3>${last?`<button class="cnav" data-c="person:${h(last.player.tag)}">${h(last.player.name)} · ${h(last.stars)} ★ · ${pct(last.pct)}</button><small>Hedef · ${h(last.enemy?.name||last.target)} · ${h(last.seconds??'—')} sn</small>`:'<p>Henüz saldırı yok.</p>'}</div>
 <div class="cbox"><h3>Son 10 savaşta yıkım</h3><div class="trend">${done.slice(0,10).reverse().map(w=>`<div title="${h(w.them.name)} · ${pct(w.us.damage)}"><i style="height:${Number(w.us.damage)||0}%"></i><b>${Math.round(w.us.damage)}%</b></div>`).join('')}</div></div></div>
 <div class="cbox"><div class="cbar"><h3>Oyuncu sıralaması</h3><small>${a} saldırı</small></div><p>En çok yıldız alan önde. Eşitlikte ortalama yıkıma, ardından daha az yıldız vermeye bakılır. Her savaşta rakibin köyden aldığı en yüksek yıldız sayılır. Çizgi, saldırı gelmediğini gösterir. ${active.length?'Süren savaşta '+sum('left')+' hak kaldı.':''}</p>
${starTable(rows)}</div>`
}
function person(id,one=false,season=false){
 const r=WarBook.ranking((season?data.wars.filter(w=>w.season===chosenSeason):listWars()).filter(w=>!one||w.id===warId)).find(p=>p.tag===id)
 if(!r)return
 function log(events,def=false){
  return events.slice().sort((a,b)=>b.war.end.localeCompare(a.war.end)||b.order-a.order).map(a=>`<div class="line"><span>${h(a.enemy?.name||a.target)} · BB ${h(a.enemy?.th??'—')}<small>${h(a.war.them.name)} · ${date(a.war.end).split(' ').slice(0,3).join(' ')} · ${h(a.order)}. saldırı</small></span><b>${h(a.stars)} ★ · ${pct(a.pct)}<small>${h(a.seconds??'—')} sn</small></b></div>`).join('')||'<p>Kayıt yok.</p>'
 }
 show(r.name,`<p>${h(id)} · BB ${h(r.th)} · ${r.wars} savaş</p>${stats([['Ort. yıldız',pretty(r.avg)],['Ort. yıkım',pct(r.damage)],['Üç yıldız',percentOf(r.triples,r.attacks)],['Kaçan hak',r.missed]])}
 <p>Aldığı · ${r.stars} ★ &nbsp; Verdiği · ${r.def?r.held+' ★':'Saldırı yok'} &nbsp; Kalan · ${r.left}</p>
 <details open><summary>Saldırılar · ${r.log.length}</summary>${log(r.log)}</details><details><summary>Savunmalar · ${r.defenses.length}</summary>${log(r.defenses,true)}</details>`)
}

function membersByScore(){
 const scored=new Map(WarBook.ranking(listWars()).map((r,i)=>[r.tag,{...r,index:i}]))
 const eligible=new Set(data.clan.roster.map(x=>x.tag))
 return data.clan.members.map(m=>({...m,rank:scored.get(m.tag),eligible:!eligible.size||eligible.has(m.tag)}))
  .sort((a,b)=>Number(b.eligible)-Number(a.eligible)||(a.rank?.index??999)-(b.rank?.index??999)||b.th-a.th)
}
function planView(body){
 body.innerHTML=`<div class="cgrid split"><section class="cbox">
 <div class="cbar"><h3>Klan üyeleri</h3><small>${data.clan.members.length} oyuncu</small></div>
 <p>${data.clan.roster.length?'Aktif lig havuzu dışındakiler seçilemez.':'Aktif lig havuzu yok. Güncel klan üyelerinden plan yapabilirsin.'} Seçtiğin savaşlara göre sıralanır.</p>
 <input id="psearch" type="search" placeholder="Oyuncu ara" aria-label="Kadroda oyuncu ara" value="${h(termP)}">
 <div class="clog" id="cplayers"></div></section>
 <section class="cbox lineup"><div class="cbar"><h3>Sonraki savaş</h3><select id="size" aria-label="Kadro boyutu">${[15,30].map(n=>`<option ${n===size?'selected':''} value="${n}">${n} × ${n}</option>`).join('')}</select></div>
 <div id="chosen"></div><textarea maxlength="300" id="pnote" placeholder="Tur, yedekler ve plan notları" aria-label="Kadro notu">${h(noteText)}</textarea>
 <div class="ctools">${link('save','Kadroyu kaydet','bookmark','gold')+link('copy','Kopyala','copy','soft')+link('restore','Yeniden yükle','refresh-cw','soft')}</div>
 <div id="savedstatus"></div><p>Yardımcılar ve ana yönetici aynı taslağı görür. Bu liste oyundaki kadroyu değiştirmez.</p>
 </section></div>`
 planRows()
}
function planRows(){
 if(!$('#cplayers'))return
 const members=membersByScore(),filter=termP.toLocaleLowerCase('tr')
 $('#cplayers').innerHTML=members.filter(m=>(m.name+' '+m.tag).toLocaleLowerCase('tr').includes(filter)).map(m=>{
  const r=m.rank,on=selected.includes(m.tag)
  return `<div class="line pick"><button data-c="person:${h(m.tag)}" ${r?'':'disabled'}><span>${h(m.name)}<small>BB ${h(m.th)} · ${h(roles[m.role]||'Üye')}${m.eligible?'':' · Havuz dışı'}</small></span><b>${r?'Aldı '+r.stars+' · Verdi '+(r.def?r.held:'—'):'—'}<small>${r?r.attacks+' saldırı · '+pct(r.damage):'Kayıt yok'}</small></b></button>
  <button class="iconbtn ${on?'picked':''}" data-c="pick:${h(m.tag)}" aria-label="${h(m.name)} ${on?'çıkar':'ekle'}" ${!on&&(!m.eligible||selected.length>=size)?'disabled':''}>${I(on?'check':'plus',17)}</button></div>`
 }).join('')||'<p>Sonuç yok.</p>'
 $('#chosen').innerHTML=`<div class="cbar"><strong>${selected.length} / ${size} seçildi</strong>${link('empty','Temizle')}</div><div class="progress"><i style="width:${selected.length/size*100}%"></i></div>
 <div class="clog">${selected.map((t,i)=>{const m=members.find(x=>x.tag===t);return `<button class="line" data-c="pick:${h(t)}">${i+1}. ${h(m?.name||t)} ${!m?.eligible?' · Uygun değil':''}${I('x',15)}</button>`}).join('')||'<p>Üyenin yanındaki + simgesiyle kadroya ekle. İsme dokunarak geçmişini gör.</p>'}</div>`
 savedStatus()
}
function savedStatus(){
 if($('#savedstatus'))$('#savedstatus').textContent=dirty?'Kaydedilmemiş değişiklikler':data?.plan?'Kaydedildi · '+data.plan.editor+' · '+date(data.plan.updated):'Henüz kayıt yok'
}
async function saveTeam(){
 if(selected.some(t=>!membersByScore().some(m=>m.tag===t&&m.eligible)))throw Error('Uygun olmayan oyuncuları çıkar.')
 const ref=data,plan={list:[...selected],size,note:noteText}
 const x=await api('save',{tag,rev:revision,plan})
 if(ref!==data)return
 data.plan=x.plan;revision=x.plan.rev;dirty=JSON.stringify([selected,size,noteText])!==JSON.stringify([plan.list,plan.size,plan.note])
 savedStatus();toast('Kadro kaydedildi')
}
function copyTeam(){
 const members=membersByScore()
 const str=[data.clan.name+' · '+selected.length+'/'+size,...selected.map((t,i)=>(i+1)+'. '+(members.find(x=>x.tag===t)?.name||t)),noteText].join('\n')
 return navigator.clipboard?.writeText(str).then(()=>toast('Liste kopyalandı')).catch(()=>show('Kadro',`<textarea readonly>${h(str)}</textarea>`))||show('Kadro',`<textarea readonly>${h(str)}</textarea>`)
}
function setUser(x){
 const {session,code,...profile}=x
 if(session)token=session
 me=profile;btn.textContent='Hesabım'
 if(me.change)return go('change')
 const dest=me.owner&&target!=='clan'?'admin':target
 go(dest)
 if(code)show('Kurtarma kodun',`<p>Bu kod yalnızca bir kez gösterilir. Parolanı unutursan hesabını kurtarmak için gerekir. Güvenli bir yere kaydet ve kimseye gönderme.</p><code id="rc">${h(code)}</code><div class="ctools">${link('copycode','Kopyala','copy','soft')+link('close','Kaydettim','check','gold')}</div>`)
}
async function pulse(){
 if(!token||!me||me.change)return
 try{
  const x=await api('pulse',{active:!document.hidden},document.hidden)
  if(!me)return
  const lost=me.helper&&!x.helper;me=x
  if(lost){drop();if(!root.hidden)go('clan');toast('Panel kilitlendi')}
 }catch(e){if(!token)warn(e.message)}
}
document.addEventListener('visibilitychange',pulse)
window.addEventListener('pagehide',()=>{if(token)api('pulse',{active:false},true).catch(()=>{})})
setInterval(()=>{if(!document.hidden)pulse()},45000)
setInterval(()=>{if(me?.owner&&!document.hidden&&!root.hidden&&screen==='admin'&&Date.now()-memberTime>26000)refreshM()},30000)
root.addEventListener('submit',async ev=>{
 ev.preventDefault()
 const f=ev.target,action=f.dataset.form,body=Object.fromEntries(new FormData(f)),b=f.querySelector('button[type=submit]')
 if(busyForm)return
 busyForm=true;const before=b.innerHTML;b.textContent='Bekle…';b.disabled=true;$('#cmsg').textContent=''
 try{
  if(action==='clan'){await openClan(normalize(body.tag));return}
  if(action==='rotate'&&!confirm('Yardımcı paneli parolası değişsin ve açık yardımcı panelleri kilitlensin mi?'))return
  const x=await api(action,body)
  if(action==='rotate'){f.reset();membersOnly(x.members);toast('Yardımcı parolası değişti');return}
  if(action==='unlock')target='clan'
  setUser(x)
 }catch(e){warn(e.message)}finally{busyForm=false;b.innerHTML=before;b.disabled=false}
})
root.addEventListener('input',e=>{
 const t=e.target
 if(t.id==='msearch'){termM=t.value;drawMembers()}
 if(t.id==='psearch'){termP=t.value;planRows()}
 if(t.id==='pnote'){noteText=t.value;dirty=true;savedStatus()}
})
root.addEventListener('change',e=>{
 const t=e.target
 if(t.id==='seasonpick'){chosenSeason=t.value;scope=chosenSeason;drawClan()}
 if(t.id==='scope'){scope=t.value;warId='';if(knownSeasons().includes(scope))fetchGroup(scope);drawClan()}
 if(t.id==='warpick'){warId=listWars()[+t.value]?.id;drawClan()}
 if(t.id==='size'){if(selected.length>+t.value){toast('Önce kadroyu küçült.');t.value=size;return}size=+t.value;dirty=true;planRows()}
})
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.club){target=b.dataset.club;go(target);return}
 if(['home','top','favs'].includes(b.dataset.action)&&!root.hidden){hide();return}
 if(!b.dataset.c)return
 const [a,v]=b.dataset.c.split(':')
 if($('#cmsg'))$('#cmsg').textContent=''
 try{
  if(a==='close'){popup.close();return}
  if(a==='back'){hide();return}
  if(a==='logout'){
   if(dirty&&!confirm('Kaydedilmemiş kadro silinsin mi?'))return
   b.disabled=true
   try{await api('logout')}finally{clear();hide();toast('Oturum kapatıldı')}
   return
  }
  if(a==='copycode'){await navigator.clipboard.writeText($('#rc').textContent);toast('Kurtarma kodu kopyalandı');return}
  if(['account','login','signup','recover','admin','clan','change'].includes(a)){if(a==='account'||a==='clan')target=a;go(a);return}
  if(a==='refreshM')return refreshM()
  if(a==='online'){onlineOnly=!onlineOnly;b.textContent=onlineOnly?'Tüm üyeler':'Çevrimiçi';drawMembers();return}
  if(a==='block'){
   const m=players.find(p=>p.id===v)
   if(m&&confirm(m.name+' için yardımcı paneli erişimi '+(m.blocked?'açılsın':'engellensin')+' mı?'))membersOnly((await api('block',{id:v,blocked:!m.blocked})).members)
   return
  }
  if(a==='lock'){
   if(dirty&&!confirm('Kaydedilmemiş seçimler silinsin mi?'))return
   await api('lock');me.helper=false;drop();go('account');return
  }
  if(!can()||!data)return
  if(a==='tab'){if(v==='cwl'&&/^\d{4}-\d{2}$/.test(scope))chosenSeason=scope;if(v==='wars'&&sub==='cwl'){scope='all';warId=data.current||''}sub=v;drawClan();$('.ctabs.sub').scrollIntoView({block:'start'})}
  if(a==='war'){warId=listWars()[+v]?.id;drawClan();$('#cresult').scrollIntoView()}
  if(a==='season'){chosenSeason=scope=v;sub='cwl';drawClan();$('#cresult').scrollIntoView()}
  if(a==='round'){
   const w=data.wars.filter(w=>w.season===chosenSeason&&w.type==='cwl').sort((a,b)=>a.end.localeCompare(b.end))[+v]
   if(w){warId=w.id;scope=chosenSeason;sub='wars';drawClan();$('#cresult').scrollIntoView()}
  }
  if(a==='leagueperson')person(v,false,true)
  if(a==='fromseason'){sub='plan';scope=chosenSeason;drawClan();$('#cresult').scrollIntoView()}
  if(a==='retry'){delete data.groups[chosenSeason];drawClan()}
  if(a==='person'||a==='single')person(v,a==='single')
  if(a==='pick'){
   if(selected.includes(v))selected=selected.filter(x=>x!==v)
   else if(selected.length<size)selected.push(v)
   dirty=true;planRows()
  }
  if(a==='empty'&&confirm('Kadro seçimlerini temizlemek istiyor musun?')){selected=[];dirty=true;planRows()}
  if(a==='copy')await copyTeam()
  if(a==='save'){b.disabled=true;try{await saveTeam()}finally{b.disabled=false}}
  if(a==='restore'&&(!dirty||confirm('Değişiklikleri bırakıp kayıtlı kadroyu yükle?'))){
   const ref=data,x=await api('history',{tag});if(data!==ref)return
   data.plan=x.plan;resetPlan();drawClan()
  }
 }catch(e){warn(e.message)}
})
popup.onclose=()=>{popup.innerHTML=''}
})();
