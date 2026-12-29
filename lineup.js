'use strict'
const defenseBook=(()=>{
 const linkOK=u=>typeof u==='string'&&/^https:\/\/link\.clashofclans\.com\/(?:[a-zA-Z-]{2,8}\/?)?\?action=OpenLayout&id=[A-Za-z0-9%:_=-]{5,200}$/.test(u)
 // One record per battle, viewed from the defending side.
 function rates(state){
  const rows=state.rows.map(p=>({...p,games:[],attempts:0,triples:0})),byTag=new Map(rows.map(r=>[r.tag,r]))
  const legit=e=>!e.auto&&!e.change&&Number.isInteger(e.stars)&&e.stars>=0&&e.stars<=3
  for(const e of state.events){
   const r=byTag.get(e.oppTag),attacker=byTag.get(e.tag)
   if(!r||e.type!=='atk'||!attacker||!legit(e))continue
   if(e.tag===state.profile?.tag&&e.stamp&&(!r.duel||e.stamp>r.duel.stamp))r.duel=e
   attacker.attempts++;attacker.triples+=Number(e.stars===3)
   r.games.push({stars:e.stars,tag:e.tag,stamp:e.stamp,dmg:e.dmg,cups:Number.isFinite(e.gain)?40-e.gain:null})
  }
  const mine=byTag.get(state.profile?.tag)
  const direct=(state.log?.defenses||[]).filter(e=>!e.automatic&&legit(e)).map(e=>({stars:e.stars,tag:e.opponent?.tag,stamp:Date.parse(e.time),dmg:e.destructionPercentage,cups:e.trophies}))
  if(mine&&direct.length>=mine.games.length&&direct.length<=mine.d)mine.games=direct
  for(const r of rows){
   if(r.games.length>r.d||r.d==null)r.games=[]
   r.games.sort((a,b)=>(b.stamp||0)-(a.stamp||0))
   const n=r.seen=r.games.length
   r.held=r.games.filter(e=>e.stars<3).length
   r.starsGiven=r.games.reduce((total,e)=>total+e.stars,0)
   r.rate=n?r.held/n:null
   r.average=n?r.starsGiven/n:null
   r.income=n&&r.games.every(e=>Number.isFinite(e.cups)&&e.cups>=0&&e.cups<=40)?r.games.reduce((x,e)=>x+e.cups,0)/n:null
   // Wilson lower bound rewards repeatability and prevents a 1/1 outlier dominating the list.
   const z=1.96,p=r.rate
   r.lower=n?(p+z*z/(2*n)-z*Math.sqrt((p*(1-p)+z*z/(4*n))/n))/(1+z*z/n):null
   const compared=[]
   for(const game of r.games){
    const a=byTag.get(game.tag)
    if(!a||a.attempts<6||a.attempts>a.a)continue
    const vs=r.games.filter(e=>e.tag===game.tag)
    const rest=a.attempts-vs.length
    if(rest<5)continue
    const exp=(a.triples-vs.filter(e=>e.stars===3).length)/rest
    if(exp>=0&&exp<=1)compared.push(exp-Number(game.stars===3))
   }
   r.compared=compared.length
   r.margin=compared.length>=3?compared.reduce((a,b)=>a+b,0)/compared.length:null
  }
  return rows.sort((a,b)=>(b.rate??-1)-(a.rate??-1)||b.seen-a.seen||a.rank-b.rank)
 }
 function gameLink(raw){
  if(linkOK(raw))return raw
  // Only a Supercell-issued layout code can be converted into a real link.
  if(!/^TH[0-9]{1,2}(?:%3A|:)[A-Za-z0-9%:_=-]{8,175}$/i.test(raw))return ''
  const url='https://link.clashofclans.com/tr/?action=OpenLayout&id='+raw.replace(/:/g,'%3A')
  return linkOK(url)?url:''
 }
 return {linkOK,rates,gameLink}
})()
if(typeof module!=='undefined')module.exports=defenseBook
else (()=>{
 const panel=$('#lineups'),h=esc
 let redraw=null,version=0,cache=new Map(),pending=new Map(),group=''
 const scope=()=>s.kind==='group'&&portal.level()>=3&&groupAPI.signedIn()?s.groupId+'/'+s.season:''
 const req=(op,tag,body={})=>portal.defense({op,tag,group:s.groupId,season:String(s.season),...body})
 const profile=r=>'<a class="soft" rel="noopener noreferrer" target="_blank" href="https://link.clashofclans.com/tr/?action=OpenPlayerProfile&amp;tag='+encodeURIComponent(r.tag)+'">Oyunda profili aç</a>'
 const search='<details class="lu-find"><summary>Görüntüden düzen linki bul</summary><p>Bu haftaki lig savaşında gördüğün köyün tamamını ekran görüntüsüne al. Bir arama sitesi seçip resmi orada yükle. Duvarları ve savunma binalarını karşılaştır. Eşleşirse oyun linkini buraya kaydet.</p><div class="lu-buttons"><a class="soft" target="_blank" rel="noopener noreferrer" href="https://thbases.com/en/find">ClashDex ↗</a><a class="soft" target="_blank" rel="noopener noreferrer" href="https://clash-bases.com/base-finder-from-screenshot">Clash Bases ↗</a></div><p>Görsel bu sitelere otomatik gönderilmez. Benzer sonuçlar farklı düzenler olabilir.</p></details>'
 function reset(){
  redraw=null;version++;panel.close();panel.replaceChildren();cache.clear();pending.clear();group=''
 }
 for(const name of ['la:access','la:session','la:home'])window.addEventListener(name,reset)
 function get(tag){
  const key=scope()+'/'+tag
  const item=cache.get(key)
  if(item&&Date.now()-item.at<60000)return Promise.resolve(item.data)
  if(pending.has(key))return pending.get(key)
  const job=req('get',tag).then(data=>{
   if(pending.get(key)===job){
    if(cache.size>=10)cache.delete(cache.keys().next().value)
    cache.set(key,{at:Date.now(),data})
   }
   return data
  }).finally(()=>{if(pending.get(key)===job)pending.delete(key)})
  pending.set(key,job);return job
 }
 function duelInfo(tag){
  const row=defenseBook.rates(s).find(r=>r.tag===tag),event=row?.duel
  if(!event)return ''
  return `<div class="lu-duel"><b>${h(s.profile.name)} → ${h(row.name)}</b><span>${h(event.time)} · ${h(event.stars)} ★${Number.isFinite(event.dmg)?' · %'+h(event.dmg):''}</span><small>Bu maçı oyun günlüğünde bul. Tekrarı açıksa köyü ilk asker inmeden görüntüleyebilirsin.</small></div>`
 }
 const number=n=>Number.isFinite(n)?fmt(+n.toFixed(2)):'—'
 const pct=n=>n==null?'—':percent(n*100)
 const points=v=>(v>0?'+':'')+number(v*100)+' puan'
 const update=(box,html)=>{
  if(!box||box._last===html)return
  box._last=html;box.innerHTML=html
 }
 function curve(r){
  const list=r.games.filter(e=>e.stamp).slice(0,12).reverse()
  if(!list.length)return ''
  return '<div class="dx-spark" aria-label="Eskiden yeniye verilen yıldızlar">'+list.map((e,i)=>`<span style="--t:${i*28}ms;--size:${e.stars*8+5}px" title="${h(eventClock.format(e.stamp))} · ${e.stars} yıldız" class="dx-v${e.stars}"><i></i>${e.stars}</span>`).join('')+'</div>'
 }
 function breakdown(row,rows){
  if(!row?.seen)return '<section class="dx-card"><p>Bu oyuncu için ayrıntılı savunma kaydı bekleniyor.</p></section>'
  const rivals=rows.filter(r=>r.tag!==row.tag&&r.seen)
  const defenses=rivals.reduce((n,r)=>n+r.seen,0)
  const base=defenses?rivals.reduce((n,r)=>n+r.held,0)/defenses:null
  const margin=row.margin
  const distribution=[0,1,2,3].map(k=>row.games.filter(g=>g.stars===k).length)
  return `<section class="dx-card"><div class="dx-cap">${icon('shield-check',17)} Savunma analizi <small>${row.seen} / ${row.d} kayıt</small></div>
   <div class="dx-values"><span><small>3 ★ engelleme</small><b>${pct(row.rate)}</b></span><span><small>Verilen ★</small><b>${number(row.average)}</b></span><span><small>Kupa / maç</small><b>${number(row.income)}</b></span></div>
   <div class="dx-dist">${distribution.map((n,k)=>n?`<i class="dx-v${k}" style="width:${100*n/row.seen}%"></i>`:'').join('')}</div>
   <div class="dx-keys">${distribution.map((n,k)=>`<span class="dx-v${k}">${k}★ · ${n}</span>`).join('')}</div>
   ${base!=null?`<p>Diğer köylerde üç yıldız engelleme ${pct(base)}. Fark <b class="${row.rate>=base?'cp-good':'cp-low'}">${points(row.rate-base)}</b>.</p>`:''}
   <div class="dx-note"><b>Rakiplerin gücüne göre</b>
   ${margin==null?'Karşılaştırma için en az 3 savunma ve her saldırganın başka köylere yaptığı en az 5 saldırı gerekiyor.':
   `${row.compared} karşılaşmada, saldırganların diğer köylerdeki üç yıldız oranına göre ${number(Math.abs(margin)*100)} puan ${margin>0?'daha az':margin<0?'daha çok':'farkla'} üç yıldız verildi.`}
   </div>
   ${row.seen<5?'<small>Beşten az savunma var. Sıralama hızlı değişebilir.</small>':''}
   </section>`
 }
 function pulse(){
  const el=$('#matchpulse')
  if(!el)return
  if(!scope()){el.hidden=true;update(el,'');return}
  const rows=defenseBook.rates(s),mine=rows.find(r=>r.tag===s.profile?.tag)
  if(!mine){el.hidden=true;return}
  const seen=rows.reduce((n,r)=>n+r.seen,0),held=rows.reduce((n,r)=>n+r.held,0)
  el.hidden=false
  const v=mine.rate??0
  const ring=`<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${100*v} 100"/></svg>`
  const hero=`<button class="dx-hero" data-lineup="${h(mine.tag)}"><div class="dx-dial">${ring}<strong>${pct(mine.rate)}</strong></div>
   <div><small>3 ★ ENGELLEME</small><b>${mine.seen?mine.held+' / '+mine.seen+' savunma':'Savunmalar bekleniyor'}</b>
   <span>${mine.seen?'Maç başına '+number(mine.income)+' kupa':'Ayrıntılar geldikçe güncellenir'}</span></div>
   <div class="dx-trace"><small>VERİLEN YILDIZLAR</small>${curve(mine)||'<span>Henüz kayıt yok</span>'}</div>
   ${icon('chevron-right',18)}</button>`
  if(!el.children.length)el.innerHTML='<div></div><div></div>'
  update(el.firstElementChild,hero)
  update(el.lastElementChild,`<button class="dx-group" data-lab="lineups">${icon('shield',16)} <span>Grup ortalaması <b>${seen?pct(held/seen):'—'}</b> · ${fmt(seen)} savunma</span><strong>Karşılaştır ›</strong></button>`)
 }
 function board(rows){
  const eligible=rows.filter(x=>x.seen>=5).sort((a,b)=>b.lower-a.lower||a.average-b.average)
  const best=eligible[0]
  const assets=rows.filter(r=>s.maps?.has(r.tag)).length
  return `<div class="dx-board"><div class="dx-cap">${icon('shield-check',18)} Haftalık savunmalar <small>${h(s.groupId)}</small></div>
   ${best?`<button data-lineup="${h(best.tag)}" class="dx-best"><span><small>En güçlü savunma adayı</small><b>${h(best.name)}</b></span><span><b>${pct(best.rate)}</b><small>${best.held} / ${best.seen} engelledi</small></span>${icon('chevron-right',16)}</button>`:'<p>En az beş savunma kaydı olan oyuncular geldikçe karşılaştırma açılır.</p>'}
   <p>${s.scanned?.size||0} oyuncu günlüğü kontrol edildi · ${assets} oyun kaynağı eşleşmesi</p></div>`
 }
 function source(r){
  const found=s.maps?.get(r.tag)
  if(!found)return ''
  const image=typeof found.image==='string'&&/^https:\/\/api-assets\.clashofclans\.com\/(?:layouts|bases)\/[a-z0-9_/-]+\.(?:png|webp|jpe?g)$/i.test(found.image)
  const link=defenseBook.linkOK(found.link)
  if(!image&&!link)return ''
  return `<div class="dx-source"><small>Haftalık lig kaydı · ${h(s.groupId)}</small>
    ${image?`<img src="${h(found.image)}" referrerpolicy="no-referrer" alt="Kaynaktaki haftalık düzen">`:''}
    ${link?`<div class="lu-buttons"><a class="gold" target="_blank" rel="noopener noreferrer" href="${h(found.link)}">Oyunda aç</a><button class="soft" data-copy-map="${h(found.link)}">Linki kopyala</button></div>`:''}</div>`
 }
 function show(r,data,mini){
  const auto=source(r)
  const rows=defenseBook.rates(s),row=rows.find(m=>m.tag===r.tag)
  const link=defenseBook.linkOK(data.link)?data.link:'',image=data.photo&&/^\/9j\/[a-zA-Z0-9+/=]+$/.test(data.photo)?'data:image/jpeg;base64,'+data.photo:''
  return `<section class="lu-card"><div class="lu-line"><b>${icon('shield',17)} Haftanın savunma düzeni</b>${mini?`<button class="soft" data-lineup="${h(r.tag)}">${data.revision?'İncele':'Aç'}</button>`:''}</div>
   ${auto}
   ${data.revision?`<small>Yönetici paylaşımı · ${h(eventClock.format(new Date(data.date)))}</small>`:auto?'':'<p>Bu haftaya ait doğrulanabilir düzen linki veya görseli bulunamadı.</p>'}
   ${image?`<button class="lu-img" ${mini?'data-lineup="'+h(r.tag)+'"':'data-zoom'}><img src="${image}" alt="${h(r.name)} için kaydedilen savunma düzeni"></button>`:''}
   ${link?`<div class="lu-buttons"><a class="gold" href="${h(link)}" target="_blank" rel="noopener noreferrer">Düzeni oyunda aç</a><button class="soft" data-copy-map="${h(link)}">Linki kopyala</button></div>`:''}
   ${!link&&!auto?duelInfo(r.tag):''}
   ${!auto&&!link?`<div class="lu-buttons"><a class="soft" target="_blank" rel="noopener noreferrer" href="https://www.cocbasesandstats.com/en/player/${encodeURIComponent(r.tag)}">Etiketle paylaşım ara ↗</a></div><small>CoC Bases &amp; Stats · Paylaşımlar o hafta kullanılan düzeni kanıtlamaz.</small>`:''}
   ${!link&&!mini?search:''}
   ${!mini?`<p>Lig düzeni haftalık kayıtta sabitlenir. Profilde ziyaret edilen köy farklı olabilir.</p>${profile(r)}`:''}
   </section>${!mini?breakdown(row,rows):''}`
 }
 function inline(r,expanded=false){
  const area=$('#defense-slot'),key=scope()
  if(!area||!key)return
  area.innerHTML='<p>Haftanın savunma düzeni aranıyor…</p>'
  get(r.tag).then(data=>{if(area.isConnected&&scope()===key){area.innerHTML=show(r,data,true);const details=area.querySelector('.lu-find');if(details&&expanded)details.open=true}})
  .catch(()=>{if(area.isConnected)area.innerHTML='<button class="wide" data-lineup="'+h(r.tag)+'">Düzen yüklenemedi · Tekrar dene</button>'})
 }
 const current=id=>id===version&&panel.open&&group===scope()&&!!group
 async function open(tag=''){
  if(!scope()||tag&&!s.rows.some(x=>x.tag===tag))return
  redraw=null;const id=++version
  if(tag)cache.delete(scope()+'/'+tag)
  group=scope()
  panel.innerHTML=`<div class="labhead"><h2 id="lu-title">Savunma düzenleri</h2><button class="iconbtn" data-lu-close aria-label="Kapat">${icon('x')}</button></div><div class="lu-body"><p>Bu haftanın düzenleri yükleniyor…</p></div>`
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  const body=panel.querySelector('.lu-body')
  try{
   if(!tag){
    const data=await req('list')
    if(!current(id))return
    const lookup=new Map(data.items.map(x=>[x.tag,x])),rows=s.rows
    body.innerHTML=`<div id="dx-board"></div><p>${h(s.league.title)} · ${rows.length} oyuncu · ${rows.filter(r=>lookup.has(r.tag)).length} yönetici paylaşımı</p>
     <input type="search" id="lu-find" aria-label="Oyuncu bul" placeholder="Oyuncu adı veya etiket">
     <button class="wide scout-player" id="lu-stops">${icon('shield-check',18)} 3 yıldız alamadığım köyler ${icon('chevron-right',16)}</button>
     <div class="lu-line"><select id="lu-filter"  aria-label="Düzen filtresi"><option value="all">Tüm oyuncular</option><option value="duel">Saldırdığım köyler</option><option value="held">3 yıldız alamadıklarım</option><option value="link">Linki olanlar</option><option value="photo">Görseli olanlar</option></select>
     <select id="lu-min" aria-label="En az savunma"><option value="0">Tüm savunmalar</option><option value="5">En az 5</option><option value="10">En az 10</option><option value="15">En az 15</option></select></div>
     <select id="dx-sort" aria-label="Savunma sıralaması"><option value="stable">Dengeli sıralama</option><option value="rate">Engelleme oranı</option><option value="cup">Kupa / savunma</option><option value="hard">Rakip gücüne göre fark</option></select>
     <details><summary>Sıralama nasıl hesaplanıyor?</summary><p>Dengeli sıralama üç yıldız engelleme oranının %95 Wilson aralığındaki alt sınırını kullanır. Örneğin 8/10, tek maçtaki 1/1 sonucunun önüne geçebilir. Üstteki aday için en az beş maç gerekir. Yüzdeler gözlenen oranlardır.</p><p>Rakip gücü hesabı saldırganın diğer köylere karşı üç yıldız oranı ile bu köydeki sonucunu karşılaştırır. Pozitif fark, rakiplere beklenenden az üç yıldız verildiğini gösterir. Örnekler sınırlıdır.</p></details>
     <div class="lu-line lu-meta"><small id="lu-coverage"></small><button class="soft" data-lu-reload>Yenile</button></div><p>Yalnızca yüklenen gerçek savaşlar sayılır. İlk sayı, üç yıldız verilmeyen savunmaları gösterir. Az kayıtta oran yanıltıcı olabilir.</p>
     <p id="lu-count"></p><div id="lu-rows"></div>`
    const draw=()=>{
     if(!current(id))return
     const rows=defenseBook.rates(s)
     update($('#dx-board'),board(rows))
     const sort=$('#dx-sort'),metric=({stable:'lower',hard:'margin',rate:'rate',cup:'income'})[sort.value]
     const asset=r=>s.maps?.get(r.tag)
     $('#lu-coverage').textContent=s.coverage||'Kayıtlar yükleniyor…'
     const term=$('#lu-find').value.trim().toLocaleLowerCase('tr'),kind=$('#lu-filter').value,min=+$('#lu-min').value
     const results=rows.filter(r=>r.seen>=min&&(kind==='duel'?r.duel:kind==='held'?r.duel&&r.duel.stars<3:kind==='all'||lookup.get(r.tag)?.[kind]||asset(r)?.[kind==='photo'?'image':'link'])&&(r.name+' '+r.tag).toLocaleLowerCase('tr').includes(term))
     if(kind==='held'||kind==='duel')results.sort((a,b)=>a.duel.stars-b.duel.stars||(a.duel.dmg??101)-(b.duel.dmg??101))
     else results.sort((a,b)=>(b[metric]??-10)-(a[metric]??-10)||b.seen-a.seen)
     sort.disabled=kind==='held'||kind==='duel'
     $('#lu-count').textContent=results.length+' oyuncu · '+(kind==='held'||kind==='duel'?'En düşük yıldız ve yıkım önce':sort.selectedOptions[0].textContent)
     const html=results.map(r=>{
      const map=lookup.get(r.tag)
      const measure=!sort.disabled&&metric==='income'?number(r.income)+' kupa':!sort.disabled&&metric==='margin'?r.margin==null?'—':points(r.margin):pct(r.rate)
      return `<button class="lu-row" data-lineup="${h(r.tag)}"><span>${h(r.name)}<small>${h(r.tag)} · ${r.rank}. sıra</small>${r.duel?'<small class="lu-scored">'+h(r.duel.time)+' · '+r.duel.stars+' ★'+(Number.isFinite(r.duel.dmg)?' · %'+r.duel.dmg:'')+'</small>':''}</span><span>${measure}<small>${r.seen?r.held+' / '+r.seen:'Veri yok'}</small></span><b>${(map?.link||asset(r)?.link)?'Link':(map?.photo||asset(r)?.image)?'Görsel':'Aç'}</b></button>`
     }).join('')||'<p>Bu filtreyle eşleşen kayıt yok.</p>'
     const list=$('#lu-rows')
     if(list._previous!==html){list.innerHTML=html;list._previous=html}
    }
    $('#lu-stops').onclick=()=>{$('#lu-filter').value='held';$('#lu-min').value='0';$('#lu-find').value='';draw()}
    redraw=draw
    body.querySelector('[data-lu-reload]').onclick=async e=>{
     const btn=e.currentTarget;btn.disabled=true;btn.textContent='Yenileniyor…'
     try{
      const [records]=await Promise.all([req('list'),busy?Promise.resolve():load(s.profile.tag,true,true)])
      if(!current(id))return
      lookup.clear();for(const item of records.items)lookup.set(item.tag,item)
      draw();btn.textContent=s.err?'Tekrar dene':'Yenile'
     }catch{btn.textContent='Tekrar dene'}finally{btn.disabled=false}
    }
    $('#lu-find').oninput=$('#lu-filter').onchange=$('#lu-min').onchange=$('#dx-sort').onchange=draw;draw();return
   }
   const r=s.rows.find(x=>x.tag===tag)
   const saved=await get(tag)
   if(!current(id))return
   body.innerHTML=`<button class="soft" data-lu-all>‹ Tüm grup</button><h3>${h(r.name)}</h3><p>${h(tag)} · ${r.rank}. sıra · ${r.d??'—'} savunma</p>
    ${show(r,saved,false)}
    ${portal.manager()?`<details ${saved.revision?'':'open'}><summary>${saved.revision?'Kaydı düzenle':'Link veya görüntü ekle'}</summary>
    <form id="lu-edit"><label>Oyun linki veya TH ile başlayan düzen kodu<input type="text" autocapitalize="none" autocorrect="off" name="link" placeholder="https://link.clashofclans.com/…" value="${h(saved.link)}" maxlength="320"></label>
    <label>Bu haftanın ekran görüntüsü<input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label><img id="lu-preview" alt="Yükleme önizlemesi" hidden>
    <p>Yalnızca bu oyuncunun lig savunmasıyla eşleştirdiğin kaydı ekle. Görüntüyü ve bağlantıyı düzen erişimi olan hesaplar görebilir. Kişisel bilgileri kırp.</p>
    <div class="lu-buttons"><button class="gold" type="submit">Bu haftaya kaydet</button>${saved.revision?'<button type="button" class="soft" data-lu-remove>Kaydı sil</button>':''}</div>
    <p role="alert" id="lu-error"></p></form></details>`:''}`
   if($('#lu-edit'))edit(id,r,saved)
   redraw=()=>{
    if(!current(id))return
    const rows=defenseBook.rates(s),summary=body.querySelector('.dx-card')
    if(summary)update(summary,breakdown(rows.find(a=>a.tag===tag),rows).replace('<section class="dx-card">','').replace('</section>',''))
    if(s.maps?.has(tag)&&!body.querySelector('.dx-source'))body.querySelector('.lu-card')?.insertAdjacentHTML('afterbegin',source(r))
   }
  }catch(e){if(current(id))body.innerHTML='<p>'+h(e.message)+'</p><button class="soft" data-lineup="'+h(tag)+'">Tekrar dene</button>'}
 }
 async function compress(file){
  if(file.size>20000000||!/^image\/(png|jpeg|webp|heic|heif)$/.test(file.type))throw Error('20 MB altında bir ekran görüntüsü seç.')
  const img=new Image(),url=URL.createObjectURL(file)
  try{
   img.src=url;await img.decode()
   const c=document.createElement('canvas')
   for(const [width,q] of [[1800,.82],[1550,.74],[1300,.66],[1000,.6],[800,.5]]){
    const ratio=Math.min(1,width/Math.max(img.naturalWidth,img.naturalHeight))
    c.width=Math.max(1,Math.round(img.naturalWidth*ratio));c.height=Math.max(1,Math.round(img.naturalHeight*ratio))
    c.getContext('2d').drawImage(img,0,0,c.width,c.height)
    const data=c.toDataURL('image/jpeg',q).split(',')[1]
    if(data&&data.length<=320000)return data
   }
  }finally{URL.revokeObjectURL(url)}
  throw Error('Görüntüyü kırpıp tekrar dene.')
 }
 function edit(id,r,prev){
  const form=$('#lu-edit'),error=$('#lu-error'),submit=form.querySelector('[type=submit]'),preview=$('#lu-preview')
  let photo=prev.photo?'keep':'',sequence=0
  form.elements.file.onchange=async e=>{
   const job=++sequence,file=e.target.files[0]
   photo=prev.photo?'keep':'';preview.hidden=true;error.textContent='';submit.disabled=!!file
   if(!file)return
   try{
    const blob=await compress(file)
    if(job!==sequence||!current(id))return
    photo=blob;preview.src='data:image/jpeg;base64,'+blob;preview.hidden=false;submit.disabled=false
   }catch{if(job===sequence)error.textContent='Resim okunamadı. 20 MB altında JPG veya PNG seç.'}
  }
  async function save(remove){
   if(!current(id))return
   const raw=form.elements.link.value.trim(),link=defenseBook.gameLink(raw)
   if(remove&&!confirm('Bu oyuncuya ait haftalık düzen kaydı silinsin mi?'))return
   if(!remove&&raw&&!link){error.textContent='Oyundan kopyalanmış OpenLayout bağlantısı gir.';return}
   if(!remove&&!link&&!photo){error.textContent='Bir düzen linki veya görsel seç.';return}
   const key=scope()+'/'+r.tag
   const buttons=[...form.querySelectorAll('button,input')];buttons.forEach(b=>b.disabled=true);error.textContent='Kaydediliyor…'
   try{
    await req(remove?'remove':'save',r.tag,{revision:prev.revision,...(remove?{}:{link,photo})})
    cache.delete(key);pending.delete(key)
    if(!current(id))return
    if(memberSelected?.tag===r.tag)inline(r)
    await open(r.tag)
   }catch(e){buttons.forEach(b=>b.disabled=false);error.textContent=e.message}
  }
  form.onsubmit=e=>{e.preventDefault();save(false)}
  const remove=form.querySelector('[data-lu-remove]');if(remove)remove.onclick=()=>save(true)
 }
 document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return
  const d=b.dataset
  if(d.lab==='lineups'||'luAll' in d)return open()
  if('lineup' in d)return open(d.lineup)
  if('luClose' in d)panel.close()
  if('zoom' in d)b.classList.toggle('lu-big')
  if(defenseBook.linkOK(d.copyMap)){
   try{await navigator.clipboard.writeText(d.copyMap);b.textContent='Kopyalandı'}
   catch{const i=document.createElement('input');i.value=d.copyMap;i.readOnly=true;b.replaceWith(i);i.select()}
  }
 })
 panel.onclose=()=>{redraw=null;version++;panel.replaceChildren()}
 window.defenseView={inline,update:()=>{pulse();redraw?.()},refresh:tag=>cache.delete(scope()+'/'+tag),check:()=>{pulse();if(group&&scope()!==group)reset()}}
})()
