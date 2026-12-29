'use strict'
const defenseBook=(()=>{
 const linkOK=u=>typeof u==='string'&&/^https:\/\/link\.clashofclans\.com\/(?:[a-zA-Z-]{2,8}\/?)?\?action=OpenLayout&id=[A-Za-z0-9%:_=-]{5,200}$/.test(u)
 function rates(state){
  const rows=state.rows.map(p=>({...p,held:0,seen:0,starsGiven:0})),byTag=new Map(rows.map(r=>[r.tag,r]))
  // Direct and mirrored records may be the same battle. Count only the attacking side.
  for(const e of state.events){
   const r=byTag.get(e.oppTag)
   if(!r||e.type!=='atk'||!byTag.has(e.tag)||e.change||e.auto||!Number.isInteger(e.stars)||e.stars<0||e.stars>3)continue
   r.seen++;r.held+=Number(e.stars<3);r.starsGiven+=e.stars
  }
  for(const r of rows){
   if(r.seen>r.d||r.d==null)r.seen=0
   r.rate=r.seen?r.held/r.seen:null
  }
  return rows.sort((a,b)=>(b.rate??-1)-(a.rate??-1)||b.seen-a.seen||a.rank-b.rank)
 }
 return {linkOK,rates}
})()
if(typeof module!=='undefined')module.exports=defenseBook
else (()=>{
 const panel=$('#lineups'),h=esc
 let version=0,cache=new Map(),pending=new Map(),group=''
 const scope=()=>s.kind==='group'&&portal.level()>=3&&groupAPI.signedIn()?s.groupId+'/'+s.season:''
 const req=(op,tag,body={})=>portal.defense({op,tag,group:s.groupId,season:String(s.season),...body})
 const profile=r=>'<a class="soft" rel="noopener noreferrer" target="_blank" href="https://link.clashofclans.com/tr/?action=OpenPlayerProfile&amp;tag='+encodeURIComponent(r.tag)+'">Oyunda profili aç</a>'
 const search='<details class="lu-find"><summary>Görüntüden düzen linki bul</summary><p>Bu haftaki lig savaşında gördüğün köyün tamamını ekran görüntüsüne al. Bir arama sitesi seçip resmi orada yükle. Duvarları ve savunma binalarını karşılaştır. Eşleşirse oyun linkini buraya kaydet.</p><div class="lu-buttons"><a class="soft" target="_blank" rel="noopener noreferrer" href="https://thbases.com/en/find">ClashDex ↗</a><a class="soft" target="_blank" rel="noopener noreferrer" href="https://clash-bases.com/base-finder-from-screenshot">Clash Bases ↗</a></div><p>Görsel bu sitelere otomatik gönderilmez. Benzer sonuçlar farklı düzenler olabilir.</p></details>'
 function reset(){
  version++;panel.close();panel.replaceChildren();cache.clear();pending.clear();group=''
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
 function show(r,data,mini){
  const link=defenseBook.linkOK(data.link)?data.link:'',image=data.photo&&/^\/9j\/[a-zA-Z0-9+/=]+$/.test(data.photo)?'data:image/jpeg;base64,'+data.photo:''
  return `<section class="lu-card"><div class="lu-line"><b>${icon('shield',17)} Haftanın savunma düzeni</b>${mini?`<button class="soft" data-lineup="${h(r.tag)}">${data.revision?'İncele':'Aç'}</button>`:''}</div>
   ${data.revision?`<small>Yönetici paylaşımı · ${h(eventClock.format(new Date(data.date)))}</small>`:'<p>Bu hafta için düzen paylaşılmadı. Oyun, oyuncu etiketinden lig köyünün resmini veya linkini vermiyor.</p>'}
   ${image?`<button class="lu-img" ${mini?'data-lineup="'+h(r.tag)+'"':'data-zoom'}><img src="${image}" alt="${h(r.name)} için kaydedilen savunma düzeni"></button>`:''}
   ${link?`<div class="lu-buttons"><a class="gold" href="${h(link)}" target="_blank" rel="noopener noreferrer">Düzeni oyunda aç</a><button class="soft" data-copy-map="${h(link)}">Linki kopyala</button></div>`:''}
   ${!link?search:''}
   ${!mini?`<p>Lig düzeni haftalık kayıtta sabitlenir. Profilde ziyaret edilen köy farklı olabilir.</p>${profile(r)}`:''}
   </section>`
 }
 function inline(r){
  const area=$('#defense-slot'),key=scope()
  if(!area||!key)return
  area.innerHTML='<p>Haftanın savunma düzeni aranıyor…</p>'
  get(r.tag).then(data=>{if(area.isConnected&&scope()===key)area.innerHTML=show(r,data,true)})
  .catch(()=>{if(area.isConnected)area.innerHTML='<button class="wide" data-lineup="'+h(r.tag)+'">Düzen yüklenemedi · Tekrar dene</button>'})
 }
 const current=id=>id===version&&panel.open&&group===scope()&&!!group
 async function open(tag=''){
  if(!scope()||tag&&!s.rows.some(x=>x.tag===tag))return
  const id=++version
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
    const lookup=new Map(data.items.map(x=>[x.tag,x])),rows=defenseBook.rates(s)
    body.innerHTML=`<h3>Üç yıldızı en çok engelleyenler</h3><p>${h(s.league.title)} · ${rows.length} oyuncu · ${rows.filter(r=>lookup.has(r.tag)).length} düzen</p>
     <input type="search" id="lu-find" aria-label="Oyuncu bul" placeholder="Oyuncu adı veya etiket">
     <div class="lu-line"><select id="lu-filter" aria-label="Düzen filtresi"><option value="all">Tüm oyuncular</option><option value="link">Linki olanlar</option><option value="photo">Görseli olanlar</option></select>
     <select id="lu-min" aria-label="En az savunma"><option value="0">Tüm savunmalar</option><option value="5">En az 5</option><option value="10">En az 10</option><option value="15">En az 15</option></select></div>
     <p>Yalnızca yüklenen gerçek savaşlar sayılır. İlk sayı, üç yıldız verilmeyen savunmaları gösterir. Az kayıtta oran yanıltıcı olabilir.</p>
     <div id="lu-rows"></div>`
    const draw=()=>{
     const term=$('#lu-find').value.trim().toLocaleLowerCase('tr'),kind=$('#lu-filter').value,min=+$('#lu-min').value
     $('#lu-rows').innerHTML=rows.filter(r=>r.seen>=min&&(kind==='all'||lookup.get(r.tag)?.[kind])&&(r.name+' '+r.tag).toLocaleLowerCase('tr').includes(term)).map(r=>{
      const map=lookup.get(r.tag)
      return `<button class="lu-row" data-lineup="${h(r.tag)}"><span>${h(r.name)}<small>${h(r.tag)} · ${r.rank}. sıra</small></span><span>${percent(r.rate==null?null:r.rate*100)}<small>${r.seen?r.held+' / '+r.seen:'Veri yok'}</small></span><b>${map?.link?'Link':map?.photo?'Görsel':'Aç'}</b></button>`
     }).join('')||'<p>Bu filtreyle eşleşen kayıt yok.</p>'
    }
    $('#lu-find').oninput=$('#lu-filter').onchange=$('#lu-min').onchange=draw;draw();return
   }
   const r=s.rows.find(x=>x.tag===tag)
   const saved=await get(tag)
   if(!current(id))return
   body.innerHTML=`<button class="soft" data-lu-all>‹ Tüm grup</button><h3>${h(r.name)}</h3><p>${h(tag)} · ${r.rank}. sıra · ${r.d??'—'} savunma</p>
    ${show(r,saved,false)}
    ${portal.manager()?`<details ${saved.revision?'':'open'}><summary>${saved.revision?'Kaydı düzenle':'Link veya görüntü ekle'}</summary>
    <form id="lu-edit"><label>Oyundaki düzen bağlantısı<input type="url" name="link" placeholder="https://link.clashofclans.com/…" value="${h(saved.link)}" maxlength="320"></label>
    <label>Bu haftanın ekran görüntüsü<input name="file" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label><img id="lu-preview" alt="Yükleme önizlemesi" hidden>
    <p>Yalnızca bu oyuncunun lig savunmasıyla eşleştirdiğin kaydı ekle. Görüntüyü ve bağlantıyı düzen erişimi olan hesaplar görebilir. Kişisel bilgileri kırp.</p>
    <div class="lu-buttons"><button class="gold" type="submit">Bu haftaya kaydet</button>${saved.revision?'<button type="button" class="soft" data-lu-remove>Kaydı sil</button>':''}</div>
    <p role="alert" id="lu-error"></p></form></details>`:''}`
   if($('#lu-edit'))edit(id,r,saved)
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
   const link=form.elements.link.value.trim()
   if(remove&&!confirm('Bu oyuncuya ait haftalık düzen kaydı silinsin mi?'))return
   if(!remove&&link&&!defenseBook.linkOK(link)){error.textContent='Oyundan kopyalanmış OpenLayout bağlantısı gir.';return}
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
 panel.onclose=()=>{version++;panel.replaceChildren()}
 window.defenseView={inline,check:()=>{if(group&&scope()!==group)reset()}}
})()
