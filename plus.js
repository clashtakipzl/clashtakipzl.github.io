'use strict'
const portal=(()=>{
 const panel=$('#plus-panel'),h=esc
 const plans=[null,['Ordu',50,'Oyuncu ve grup orduları, dünya ilk 10 analizi, ekipman ikilileri, savaş günlüğü ve oyunda açılan ordu bağlantıları.'],['Köy',100,'Ordu paketine ek olarak gelişim, seviye envanteri, günlük geçmiş ve LigArena dosyasıyla karşılaştırma.'],['Strateji',200,'Köy paketine ek olarak yönetici seçkisi köy düzenleri ve 30 günde 3 strateji sorusu.']]
 const state={asked:'Yanıt bekleniyor',sent:'IBAN iletildi',reported:'Ödeme bildirildi',approved:'Onaylandı',cancelled:'İptal edildi',rejected:'Reddedildi'}
 const titles={village:'Köy gelişimi',layouts:'Köy düzenleri',questions:'Strateji soruları',orders:'Ödeme yönetimi',shop:'Paketlerim'}
 let user,api,page='',sequence=0,target='',list=[],compare=null,filter='',inFlight=false
 const level=()=>user?.owner||user?.helper?3:user?.level||0
 const manager=()=>Boolean(user?.owner||user?.helper)
 const boss=()=>Boolean(user?.owner&&user?.merchant)
 const available=k=>!!user&&({orders:boss(),shop:user?.sales&&!manager(),questions:level()>=3,layouts:level()>=3,village:level()>=2})[k]
 const time=t=>new Date(t).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
 const btn=(key,title,cls='soft',extra='')=>'<button type="button" class="'+cls+'" data-pro="'+key+'" '+extra+'>'+h(title)+'</button>'
 const go=(k,text=titles[k])=>available(k)?btn(k,text):''
 const text=t=>'<p class="labnote">'+h(t)+'</p>'
 const chip=t=>'<span class="pro-chip">'+h(t)+'</span>'
 const input=(name,label,n,attr='')=>'<label>'+label+'<input name="'+name+'" maxlength="'+n+'" required '+attr+'></label>'
 const form=(op,fields,submit,id='')=>'<form data-op="'+op+'" data-id="'+h(id)+'">'+fields+'<button type="submit" class="gold">'+h(submit)+'</button></form>'
 const out=()=>$('#pro-out')
 function close(){
  sequence++;panel.removeAttribute('aria-busy');panel.close();panel.replaceChildren();page='';list=[];compare=null;target='';filter='';inFlight=false
 }
 function bind(me,fn){
  const prev=level(),old=user
  user=me;api=fn
  if(!me||old?.email!==me.email||prev!==level()||old?.sales!==me.sales||old?.merchant!==me.merchant){
   close();window.dispatchEvent(new Event('la:access'))
  }
 }
 function nav(){
  return '<div id="plus-nav" class="pro-row">'+go('village')+go('layouts')+go('questions')+go('orders','Ödemeler'+(user?.pending?' · '+user.pending:''))+go('shop')+'</div>'
 }
 const cards=wrap=>[['village','chart-column','Seviyeler ve geçmiş'],['layouts','shield','Oyun bağlantıları'],['questions','circle-question-mark','Soru ve yanıt'],['shop','crown','Talep ve erişim']].map(([k,ic,line])=>available(k)?wrap(k,titles[k],ic,line).replace('data-lab','data-pro'):'').join('')
 function summary(){
  const sel=plans.slice(1).map(([name,price,desc],i)=>'<article class="pro-plan"><header><b>'+h(name)+'</b><strong>'+price+' TL</strong></header>'+text(desc)+(page==='shop'&&!list.some(r=>r.priority<3)&&(!user.until||level()===i+1)?btn('buy',user.until?'30 gün uzatma talebi':'Talep gönder','gold','data-tier="'+(i+1)+'"'):'')+'</article>').join('')
  return text('Tek seferlik ödeme • 30 gün • Otomatik yenileme yok. Aynı paket yeniden onaylanırsa 30 gün kalan sürenin sonuna eklenir. Paketler yönetici yetkisi vermez.')+'<div class="pro-plans">'+sel+'</div>'
 }
 function order(row){
  const own=page==='orders',open=row.priority<3,ready=['sent','reported'].includes(row.status)
  const ref=h(row.id.slice(0,8).toUpperCase()),id='data-id="'+h(row.id)+'"'
  return '<article class="recipe"><div class="labcaption"><b>'+h(plans[row.tier][0])+' · '+row.amount+' TL</b>'+chip(state[row.status])+'</div>'+
   (own?text(row.name+' · '+row.email):'')+text('Talep '+ref+' · '+time(row.created))+
   (row.ends?text('Erişim dönemi '+time(row.starts)+' – '+time(row.ends)):'')+
   (row.iban?'<div class="bank"><b>'+h(row.recipient)+'</b><code>'+h(row.iban)+'</code>'+text('Havale açıklamasına '+ref+' yazılmalı.')+btn('copy','IBAN’ı kopyala','soft',id)+'</div>':'')+
   (open&&user.sales?'<div class="pro-row">'+(own?
    (row.status==='asked'?form('send',input('recipient','Hesap sahibi',100,'minlength="3" autocomplete="off"')+input('iban','Türkiye IBAN',50,'placeholder="TR…" autocomplete="off"'),'Özel yanıt gönder',row.id):btn('approve','Ödeme geldi · Onayla','gold',id))+btn('reject','Reddet','soft',id):
    (row.status==='sent'?btn('report','Havaleyi yaptım','gold',id):'')+(row.status!=='reported'?btn('cancel','Talebi iptal et','soft',id):''))+'</div>':'')+'</article>'
 }
 function payment(data){
  list=data.orders
  const own=page==='orders'
  const status=own?(data.enabled?'Ödeme banka hesabına geçince tutarı ve talep kodunu kontrol et. Üyenin bildirimi tek başına paket açmaz.':'Satışa kapalı • Üyeler talep gönderemez ve IBAN alamaz. Paket önizlemesini yalnızca sen görebilirsin.'):
   (data.until?'Aktif paket • '+plans[data.level][0]+' · '+time(data.until)+' tarihine kadar':'Ücretsiz lig takibi')+' • Talebinin yanıtını burada görebilirsin. Ödemeyi yönetici kontrol edip onaylar.'
  out().innerHTML='<div class="pro-lead">'+text(status)+'</div>'+
    (own&&data.enabled?'<details><summary>Paketler</summary>'+summary()+'</details>':'')+
    (own&&!data.enabled?summary():'')+
    '<div class="labcaption"><h3>'+(own?'Ödeme talepleri':'Taleplerim')+'</h3>'+btn('refresh','Yenile')+'</div>'+
    (list.length?list.map(order).join(''):text('Henüz talep yok.'))+(!own?summary():'')
 }
 function layouts(){
  const ths=[...new Set(list.map(v=>v.th))].sort((a,b)=>b-a)
  if(filter&&!ths.includes(+filter))filter=''
  out().innerHTML=(manager()?'<details><summary>Doğruladığım düzeni ekle</summary>'+
   form('createLayout',input('text','Düzen adı',70,'minlength="2" placeholder="Örn. Merkez savunma"')+input('th','Belediye binası',2,'type="number" min="1" max="30"')+input('link','Oyundan kopyalanan düzen bağlantısı',320,'type="url" placeholder="https://link.clashofclans.com/…"'),'Seçkiye ekle')+'</details>':'')+
   text('Yöneticilerin seçtiği köy düzenleri. Oyunda açmadan önce belediye binası seviyeni kontrol et.')+
   (list.length?'<div class="pick">'+['',...ths].map(k=>btn('th',k?'BB '+k:'Tümü','','data-v="'+k+'" aria-pressed="'+(String(k)===filter)+'"')).join('')+'</div>':'')+
   (list.filter(r=>!filter||r.th===+filter).map(r=>'<article class="recipe">'+chip('BB '+r.th)+'<h3>'+h(r.label)+'</h3>'+text(time(r.added))+'<div class="pro-row"><a class="gold" rel="noopener noreferrer" target="_blank" href="'+h(r.url)+'">Oyunda aç</a>'+(r.canRemove?btn('deleteLayout','Kaldır','soft','data-id="'+h(r.id)+'"'):'')+'</div></article>').join('')||text('Henüz bir düzen eklenmedi.'))
 }
 function questions(data){
  list=data.items
  const reply=(id='')=>form(id?'answer':'askCoach','<label>'+(id?'Yanıt':'Strateji sorun')+'<textarea name="text" minlength="'+(id?2:5)+'" maxlength="'+(id?800:500)+'" required></textarea></label>',id?'Yanıtı gönder':'Yöneticilere sor',id)
  out().innerHTML='<div class="labcaption">'+chip(manager()?list.filter(q=>!q.answer).length+' yanıtsız':data.left+' / 3 soru hakkı')+btn('refresh','Yenile')+'</div>'+
   (!manager()&&data.left?text('İki yönetici de sorunu görebilir. Ödeme bilgisi veya parola yazma.')+reply():'')+
   (list.map(q=>'<article class="recipe"><b>'+h(q.nickname)+'</b>'+text(time(q.asked))+'<p>'+h(q.subject)+'</p>'+(q.answer?'<div class="pro-lead">'+text('Yanıt · '+time(q.answered))+'<p>'+h(q.answer)+'</p></div>':manager()?reply(q.id):text('Yanıt bekleniyor.'))+'</article>').join('')||text('Henüz soru yok.'))
 }
 const kinds={heroes:'Kahramanlar',heroEquipment:'Ekipman',troops:'Birlikler',spells:'Büyüler'}
 const tagForm=()=>form('village',input('tag','Oyuncu etiketi',18,'autocapitalize="characters" placeholder="# Oyuncu" value="'+h(target)+'"'),'İncele')
 const key=u=>u.kind+'|'+u.name
 function village(){
  if(!list.length){out().innerHTML=tagForm();return}
  const curr=list[0].data,units=curr.units,prior=compare||list.at(-1)?.data,older=compare||list.length>1
  const map=new Map(prior.units.map(u=>[key(u),u]))
  const changes=units.filter(u=>map.has(key(u))&&map.get(key(u)).level!==u.level)
  const pct=xs=>xs.length?Math.round(100*xs.reduce((n,u)=>n+u.level,0)/xs.reduce((n,u)=>n+u.max,0)):0
  const data=units.filter(u=>!filter||filter===u.kind).sort((a,b)=>(b.max-b.level)-(a.max-a.level))
  out().innerHTML='<details><summary>Başka köy incele</summary>'+tagForm()+'</details><div class="pro-lead"><div class="labcaption"><h3>'+h(curr.name)+'</h3>'+chip('BB '+curr.th)+'</div>'+text(curr.tag+' · '+time(curr.at))+
   '<div class="pro-total"><b>%'+pct(units)+'</b><span>Seviye ilerlemesi<br>'+units.filter(u=>u.level>=u.max).length+' / '+units.length+' azami seviyede</span></div>'+
   '<progress value="'+pct(units)+'" max="100"></progress></div>'+
   text('Oran, listelenen ana köy birimlerinin toplam seviyesini oyunun bildirdiği azami seviyelere böler. Binalar, duvarlar, açılmamış birimler ve yükseltme süreleri hesaba katılmaz.')+
   '<details><summary>Köy geçmişi · '+list.length+' gün</summary>'+text('İncelediğin her gün için hesabında son bir kayıt kalır. Aynı oyuncunun bir önceki LigArena JSON dosyasını cihazında karşılaştırabilirsin.')+
   '<div class="pro-row">'+btn('export','JSON indir')+'<label class="soft">Dosya karşılaştır<input id="pro-file" type="file" accept=".json,application/json" hidden></label></div>'+
   list.map((o,i)=>'<div class="labcaption"><span>'+h(o.day)+' · %'+pct(o.data.units)+'</span>'+btn('past',i?'Karşılaştır':'İlk kayda dön','soft','data-i="'+i+'"')+'</div>').join('')+'</details>'+
   (older?text(time(prior.at)+' ile karşılaştırıldığında '+changes.length+' ortak birimin seviyesi değişti.'):'')+
   '<div class="pick">'+Object.entries(kinds).map(([k,label])=>btn('kind',label+' · '+units.filter(v=>v.kind===k).length,'','data-v="'+k+'" aria-pressed="'+(k===filter)+'"')).join('')+'</div>'+
   (data.map(u=>{
    const delta=older&&map.has(key(u))?u.level-map.get(key(u)).level:0
    return '<div class="pro-unit"><span><b>'+h(u.name)+'</b>'+(u.equipped?.length?text(u.equipped.join(' • ')):'')+'</span><b>'+(delta?'<em>'+(delta>0?'+':'')+delta+'</em> ':'')+u.level+' / '+u.max+'</b><progress value="'+u.level+'" max="'+u.max+'"></progress></div>'
   }).join('')||text('Bu kategoride birim bildirilmedi.'))
 }
 function warning(msg){const box=$('#pro-err');if(box){box.textContent=msg;box.scrollIntoView({block:'nearest'})}}
 async function run(op,body={}){
  if(!available(page)||inFlight)return
  const ver=++sequence
  inFlight=true;panel.setAttribute('aria-busy','true');$('#pro-err').textContent=''
  const status=$('#pro-status');status.textContent='Güncelleniyor…'
  try{
   const data=await api('plus',{...body,op})
   if(sequence!==ver||!panel.open)return
   if(page==='orders'||page==='shop')payment(data)
   if(page==='layouts'){list=data.items;layouts()}
   if(page==='questions')questions(data)
   if(page==='village'){
    list=data.items;compare=null;target=body.tag;filter='heroes';village()
    if(data.stale)warning('Canlı profil alınamadı. Son kaydı görüyorsun.')
   }
   panel.scrollTop=0
  }catch(e){
   if(sequence===ver){
    if(!out().innerHTML)out().innerHTML=page==='village'?tagForm():btn('refresh','Tekrar dene')
    warning(e.message)
   }
  }finally{if(sequence===ver){inFlight=false;panel.removeAttribute('aria-busy');status.textContent=''}}
 }
 function open(k){
  close();page=k
  panel.innerHTML='<div class="labhead"><h2 id="plus-title">'+titles[k]+'</h2>'+btn('exit','Kapat')+'</div><div id="pro-err" role="alert"></div><small id="pro-status" role="status"></small><div id="pro-out"></div>'
  panel.showModal()
  if(k==='village'){
   target=s.profile?.tag||user.prefs?.player||''
   if(!valid(target)){out().innerHTML=tagForm();return}
   return run(k,{tag:target})
  }
  run(k)
 }
 panel.addEventListener('cancel',e=>{e.preventDefault();close()})
 panel.addEventListener('submit',e=>{
  e.preventDefault()
  const f=e.target,b=Object.fromEntries(new FormData(f))
  if(f.dataset.id)b.id=f.dataset.id
  if(b.th)b.th=Number(b.th)
  if(b.tag){b.tag=normalize(b.tag);if(!valid(b.tag))return warning('Oyuncu etiketini kontrol et.')}
  if(f.dataset.op==='send'&&!confirm('Bu IBAN ve hesap adı yalnızca talep sahibine gönderilsin mi?'))return
  run(f.dataset.op,b)
 })
 panel.addEventListener('change',async e=>{
  if(e.target.id!=='pro-file'||!e.target.files?.length||!list.length)return
  const id=sequence,file=e.target.files[0]
  try{
   if(file.size>200000)throw Error()
   const obj=JSON.parse(await file.text())
   if(id!==sequence||page!=='village')return
   if(obj.tag!==target||!Number.isFinite(obj.at)||!Array.isArray(obj.units)||!obj.units.length||obj.units.length>500||!obj.units.every(u=>typeof u.name==='string'&&Object.hasOwn(kinds,u.kind)&&Number.isInteger(u.level)&&u.level>=0&&u.level<500))throw Error()
   compare=obj;village();$('#pro-err').textContent=''
  }catch{if(id===sequence)warning('Bu köye ait geçerli bir LigArena JSON dosyası seç.')}
 })
 document.addEventListener('click',async e=>{
  if(e.target===panel){close();return}
  const el=e.target.closest('[data-pro]');if(!el)return
  const {pro:k,id,v,i,tier}=el.dataset
  if(available(k)){open(k);return}
  if(!panel.open||!panel.contains(el))return
  if(k==='exit'){close();return}
  if(inFlight||!available(page))return
  if(k==='refresh'){run(page);return}
  if(k==='th'){filter=v;layouts();return}
  if(k==='kind'){filter=v;village();return}
  if(k==='past'){compare=+i?list[+i].data:null;village();return}
  if(k==='export'){
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(list[0].data)],{type:'application/json'}))
   a.download='LigArena-'+target.slice(1)+'-'+list[0].day+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000);return
  }
  if(k==='buy'&&confirm(plans[tier][0]+' · '+plans[tier][1]+' TL • 30 gün. Talep gönderilsin mi? Otomatik tahsilat yapılmaz.'))return run('ask',{tier:+tier})
  const obj=list.find(r=>r.id===id);if(!obj)return
  if(k==='copy'){
   try{await navigator.clipboard.writeText(obj.iban);el.textContent='Kopyalandı'}catch{warning('IBAN metnine basılı tutarak kopyalayabilirsin.')}return
  }
  const verify={reject:'Talebi reddetmek istiyor musun?',cancel:'Ödeme yapmadıysan talebi iptal etmek istiyor musun?',report:'Havaleyi yaptığını yöneticiye bildirmek istiyor musun?',approve:obj.email+' için '+obj.amount+' TL banka hesabına geçti mi? Onaylarsan 30 günlük erişim tanımlanacak.',deleteLayout:'Bu düzeni seçkiden kaldırmak istiyor musun?'}
  if(verify[k]&&confirm(verify[k]))run(k,{id,confirmed:k==='approve'})
 })
 window.addEventListener('la:session',close)
 return {nav,cards,bind,level}
})()
