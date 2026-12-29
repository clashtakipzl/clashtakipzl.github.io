'use strict'
const counterPlan=(()=>{
 const sky=new Set([5,7,8,10,17,23,57,59,63,65,76,81,84,104,110,120,194,199,206])
 const siege=new Set([51,52,62,75,87,91,92,188])
 const book=typeof module!=='undefined'?require('./armies.js'):ArmyBook
 function learn(rows){
  const units=new Map(),types={air:0,ground:0,mixed:0}
  let used=0,perfect=0
  const timed=[]
  for(const row of rows){
   const army=book.decode(row.code)
   if(!army||row.attack!==true||!Number.isInteger(row.stars)||row.stars>3||row.stars<0)continue
   const core=army.u.filter(u=>!siege.has(u.id)&&u.weight>0)
   if(!core.length)continue
   const sum=core.reduce((s,t)=>s+t.weight,0),flight=core.reduce((s,t)=>s+(sky.has(t.id)?t.weight:0),0)/sum
   const type=flight>=.60?'air':flight<=.30?'ground':'mixed'
   if(Number.isFinite(row.date))timed.push({date:row.date,type})
   types[type]++;used++;perfect+=+(row.stars===3)
   const counted=new Set()
   for(const t of core){
    const u=units.get(t.id)||{id:t.id,name:t.name,num:0,triples:0,share:0}
    if(!counted.has(t.id)){u.num++;u.triples+=+(row.stars===3);counted.add(t.id)}
    u.share+=t.weight/sum;units.set(t.id,u)
   }
  }
  if(!used)return {used,total:rows.length,types,units:[],style:'mixed'}
  const list=[...units.values()]
  for(const u of list){
   const rate=(u.triples+5*(perfect/used))/(u.num+5)
   u.score=(.35*u.num+.65*u.share)*(.6+.4*rate)
  }
  list.sort((a,b)=>b.score-a.score||b.num-a.num)
  const style=types.air/used>=.5&&types.air>types.ground?'air':types.ground/used>=.5&&types.ground>types.air?'ground':'mixed'
  const n=Math.min(100,Math.floor(timed.length/2))
  let trend=null
  if(n>=20){
   timed.sort((a,b)=>b.date-a.date)
   const groups=[timed.slice(0,n),timed.slice(n,n*2)]
   if(groups[0][n-1].date>groups[1][0].date){
    const deltas=Object.keys(types).map(type=>{
     const [now,then]=groups.map(g=>g.filter(r=>r.type===type).length)
     return {type,now,then,n,delta:now-then}
    }).sort((a,b)=>b.delta-a.delta||b.now-a.now)
    const change=deltas[0]
    if(change.delta>0)trend={...change,override:change.type!==style&&change.delta/n>=.15&&change.now/n>=.6}
   }
  }
  return {style:trend?.override?trend.type:style,trend,used,total:rows.length,units:list,types,perfect}
 }
 function parse(code){
  const m=/^(1[0-9]|[4-9])-(air|ground|mixed)-([0-9]|1[01])$/.exec(code||'')
  return m?{th:+m[1],style:m[2],seed:+m[3]}:null
 }
 function map(style,seed){
  const turn=seed%4,variation=Math.floor(seed/4)
  const rotate=([x,y])=>{for(let i=0;i<turn;i++)[x,y]=[-y,x];return [x,y]}
  const center=style==='air'?[0,-1]:style==='ground'?[1,0]:[0,1]
  const air=style==='air'?[[0,-3],[3,0],[0,3],[-3,0]]:[[-2,-2],[2,-2],[2,2],[-2,2]]
  const points=[['BB',...rotate(center)],...air.map(p=>['H',...rotate(p)])]
  const busy=new Set(points.map(p=>p.slice(1).join()))
  const add=(type,options,count)=>{
   for(const p of options){
    const q=rotate(p)
    if(busy.has(q.join()))continue
    busy.add(q.join());points.push([type,...q])
    if(!--count)break
   }
  }
  const split=[[-1,-2],[1,2],[2,-1],[-2,1],[0,0],[-1,0]]
  const outer=[[0,3],[-3,0],[0,-3],[3,0],[2,2],[-2,-2],[2,-2],[-2,2]]
  const shift=(a,n)=>[...a.slice(n),...a.slice(0,n)]
  add('K',shift(split,variation),3)
  add('A',shift(outer,variation),3)
  add('T',shift([[3,1],[-3,-1],[1,-3],[-1,3],[3,-1],[-3,1]],variation),4)
  return points
 }
 return {learn,parse,map}
})()
if(typeof module!=='undefined')module.exports=counterPlan
else (()=>{
 const panel=$('#anti'),styleNames={air:'Hava',ground:'Kara',mixed:'Dengeli'},h=esc
 const preset=counterPlan.parse(new URL(location.href).searchParams.get('plan'))
 let state=null,serial=0,timer=0,automatic=!!preset
 const fallback=[
  [19,'air','th19-dragon-defense-layout','en/?action=OpenLayout&id=TH19%3AWB%3AAAAAIwAAAALFeFixC-vfKWXdOUOA6D3_'],
  [19,'ground','th19-anti-thrower-base-link-legends','es/?action=OpenLayout&id=TH19%3AHV%3AAAAADAAAAALiAfGokeu9ZtWUdQndi-_a'],
  [19,'mixed','10-legends-th19baselinks-for-unbeatable-war-defense','en/?action=OpenLayout&id=TH19%3AHV%3AAAAASAAAAAIyC_aCQyBs6FpWhxRgf-1J'],
  [18,'mixed','10-legends-th18baselinks-for-unbeatable-war-defense','en/?action=OpenLayout&id=TH18%3AWB%3AAAAALgAAAAKEKtaRQAfGa5t36ejPdaoE']
 ].map(([th,type,slug,q])=>({th,type,source:'https://clashcodes.com/'+slug,link:'https://link.clashofclans.com/'+q}))
 function counter(unit){
  if(!unit)return ''
  const id=unit.id
  const tactic=[8,59,65,81].includes(id)?'Yüksek canlı binaları aralıklı tut. Hava savunmalarını tek büyü alanında birleştirme.':
   [132,22,80].includes(id)?'Uzaktan atışlara karşı iki önemli hedefi aynı duvarın arkasına dizme. İkinci hedefi daha derine al.':
   [5,17].includes(id)?'Hava bombalarını ilk tankın rotasından ayırıp balonların toplanacağı savunmanın arkasına koy.':
   [110,95,204].includes(id)?'İç savunmaları tek hat yerine iki yola böl. Bir büyüyle iki ağır savunmanın aynı anda devre dışı kalmasını zorlaştır.':'Yoğun kullanılan bu birime karşı aynı savunmaları tek koridorda toplama. Dostluk savaşında iki farklı giriş yönünü dene.'
  return '<div class="dx-note"><b>'+h(unit.name)+' için dene</b>'+tactic+'</div>'
 }
 function strategy(style){
  return ({
   air:['Hava savunmalarını dört farklı yaklaşma hattına yay.','Hava patlatıcılarını aynı yöne çevirmek yerine iki çapraz hattı koru.','Ejderhaların savunmadan savunmaya hızla ilerlememesi için ana hedefleri ayır.'],
   ground:['Duvarların girişlerini karşılıklı değil, kaydırarak yerleştir.','Alan hasarı veren savunmaları farklı bölmelere koy. Tek bir girişle ikisine de ulaşılmasın.','Merkeze giden koridora yay ve dev bomba hattı yerleştir. Yan yollarda boşluk bırak.'],
   mixed:['Belediye binasıyla ana hasar odağını ayrı bölmelerde tut.','Hava savunmasını tek köşeye toplama. İki yandaki alan hasarını dengele.','Tuzakları yalnızca merkeze koyma. Dış kısımda bir yön değiştirme hattı bırak.']
  })[style]
 }
 function diagram(style,seed){
  const pos=(x,y)=>[178+(x-y)*20,117+(x+y)*13]
  const tile=(x,y,r)=>[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]].map(p=>pos(...p).join()).join(' ')
  const color={BB:'#ffc755',H:'#71c3ff',K:'#bd9aff',A:'#53dda9',T:'#ff8a7f'}
  let grid=''
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)grid+='<polygon points="'+tile(i,j,.49)+'" fill="'+((i+j)%2?'#1c3440':'#203e48')+'"/>'
  const markers=counterPlan.map(style,seed).map(([key,x,y],i)=>{
   const [l,t]=pos(x,y),c=color[key]
   return `<g style="--t:${i*26}ms" class="am-pin"><polygon points="${tile(x,y,.47)}" stroke="${c}" fill="${c}" fill-opacity=".25"/><path d="M${l} ${t}v-7" stroke="${c}"/><circle cx="${l}" cy="${t-9}" r="${key==='BB'?13:10}" fill="#101e2a" stroke="${c}" stroke-width="1.6"/><text x="${l}" y="${t-5}" fill="${c}" font-size="11" text-anchor="middle" font-weight="900">${key}</text></g>`
  }).join('')
  return `<svg viewBox="0 0 356 224" role="img" aria-label="${styleNames[style]} savunması için taktik şema"><polygon points="${tile(0,0,3.62)}" transform="translate(0 6)" fill="#0d2027" stroke="#365862"/>${grid}<polygon points="${tile(0,0,3.5)}" stroke="#58838e" fill="none"/><polygon points="${tile(0,0,1.5)}" fill="none" stroke="#d3f3f5" opacity=".7" stroke-dasharray="4 3"/>${markers}</svg>`
 }
 function draw(){
  const x=state,m=x.model
  const mode=x.style||m.style
  const choices=Object.keys(styleNames)
  const units=m.units.slice(0,5),trend=m.trend
  const list=[...(x.catalog||[]),...fallback].filter(item=>item.th===x.th&&defenseBook.linkOK(item.link)&&item.link.includes('id=TH'+x.th+'%3A')&&/^https:\/\/clashcodes\.com\/[a-z0-9-]+$/.test(item.source)&&choices.includes(item.type))
  const unique=Array.from(new Map(list.map(t=>[t.link.split('id=')[1],t])).values()).sort((a,b)=>Number(b.type===mode)-Number(a.type===mode))
  const best=unique.filter(u=>u.type===mode||u.type==='mixed')
  const pick=best.length?best[x.pick%best.length]:null
  const head=$('#am-content')
  head.innerHTML=`<div class="am-tools"><select aria-label="Analiz kapsamı" id="am-scope">${[10,25,50,100].map(n=>`<option value="${n}" ${n===x.count?'selected':''}>İlk ${n} oyuncu</option>`).join('')}</select>
   <select id="am-th" aria-label="Belediye binası">${Array.from({length:16},(_,i)=>19-i).map(k=>`<option value="${k}" ${k===x.th?'selected':''}>BB ${k}</option>`).join('')}</select>
   <button class="iconbtn" data-am="sync" aria-label="Metayı yenile" ${x.busy?'disabled':''}>${icon('refresh-cw',17)}</button></div>
   <p role="status">${h(x.status)}</p>
   ${m.used?`<div class="am-box"><div class="dx-cap">${icon('swords',16)} Saldırı eğilimi <small>${m.used} / ${m.total} kod</small></div>
    <div class="dx-values">${choices.map(k=>`<span><small>${styleNames[k]}</small><b>${percent(100*m.types[k]/m.used)}</b></span>`).join('')}</div>
    ${trend?`<div class="dx-note"><b>${styleNames[trend.type]} saldırıları artıyor</b>Önceki ${trend.n} saldırıda ${percent(100*trend.then/trend.n)} → son ${trend.n} saldırıda ${percent(100*trend.now/trend.n)}.${trend.override&&!x.style?' Otomatik plan son eğilime uyarlandı.':''}</div>`:''}
    <div class="am-bars">${units.map(u=>`<div><div><b>${h(u.name)}</b><small>${u.num} maç · ${u.triples} üç yıldız</small></div><div class="am-line"><i style="width:${100*u.num/m.used}%"></i></div></div>`).join('')}</div>
    <p>Çubuklar kullanım sıklığını gösterir. Sıralamada kullanım, kapasite payı ve üç yıldız başarısı birlikte değerlendirilir.</p></div>`:''}
    <div class="am-box"><div class="dx-cap">${icon('shield-check',17)} Yerleşim planı <small>Varyasyon ${x.seed+1}/12</small></div>
    <div class="am-tabs">${['',...choices].map(k=>`<button data-mode-am="${k}" aria-pressed="${k===x.style}">${k?styleNames[k]:'Oto'}</button>`).join('')}</div>
    <p>${x.style?'Seçilen plan':m.used?'Önerilen plan':'Genel plan'} · <b>${styleNames[mode]}</b>${units.length?' · En baskın birlik '+h(units[0].name):''}</p>
    <div class="am-map">${diagram(mode,x.seed)}</div>
    <div class="am-legend"><b>BB</b> Belediye &nbsp; <b>H</b> Hava &nbsp; <b>K</b> Kritik savunma &nbsp; <b>A</b> Alan hasarı &nbsp; <b>T</b> Tuzak</div>
    <p>Bölge şemasıdır. İşaretler tek tek bina sayısı veya oyun koordinatı göstermez.</p>
    ${counter(units[0])}<ol>${strategy(mode).map(t=>'<li>'+t+'</li>').join('')}</ol>
    <div class="lu-buttons"><button class="soft" data-am="roll">Yeni plan</button><button class="soft" data-am="share">Plan linkini al</button></div></div>
   <div class="am-box"><div class="dx-cap">${icon('gamepad-2',18)} Oyunda denenebilir düzenler</div>
   <p>ClashCodes tarafından paylaşılmış gerçek oyun linkleri. Üstteki şemadan ve grup oyuncularının köylerinden bağımsızdır.</p>
   ${pick?`<h3>BB ${x.th} · ${styleNames[pick.type]} savunması</h3>
    <a class="am-source" href="${h(pick.source)}" rel="noopener noreferrer" target="_blank">Görüntü ve kaynak ↗</a>
    <div class="lu-buttons"><a class="gold" href="${h(pick.link)}" rel="noopener noreferrer" target="_blank">Oyunda aç</a><button class="soft" data-am="copy">Linki kopyala</button></div>
    ${best.length>1?`<button class="wide" data-am="next">Sonraki düzen · ${x.pick%best.length+1} / ${best.length}</button>`:''}`:'<p>Bu seviyeye uygun doğrulanabilir bağlantı bulunamadı.</p>'}
    <small>${x.checked?'Son bağlantı taraması · '+new Date(x.checked).toLocaleDateString('tr-TR',{day:'numeric',month:'short'})+' '+clock(x.checked):x.wait?'Kaynak aranıyor…':'Canlı liste alınamadı · Kayıtlı seçki'}</small></div>
    <details><summary>Analiz nasıl güncelleniyor?</summary><p>Açık ve görünürken 15 dakikada bir güncellenir. Bu haftanın grubu ve oyuncu başına son 50 kayıt kullanılır. Kodu bulunmayan maçlar ve savunma kayıtları sıralamaya katılmaz. Oyuncu havuzu büyüdükçe daha fazla sorgu yapılır.</p><p>Birliğin kullanıldığı maç oranı %35, ortalama kapasite payı %65 ağırlık taşır. Başarı etkisi az örnekte genel ortalamaya yaklaştırılır. Hava birlikleri kapasitenin %60 ve üzerini oluşturuyorsa hava, %30 ve altındaysa kara sayılır. Baskın tür yoksa dengeli plan seçilir. En az 40 tarihli kayıtta son iki eşit örnek karşılaştırılır. Örnek başına en fazla 100 saldırı kullanılır. Bir tür en az 15 yüzde puan artarak son örnekte %60 veya üstüne çıkarsa otomatik plan o türe geçer.</p><p>BB 18 ve 19 için sunucu, uygulama kapalıyken de 6 saatte bir düzen arar. Son 7 günde bulunan bağlantılar listelenir. Diğer seviyeler açıldığında taranır.</p></details>`
  x.chosen=pick?.link
  $('#am-th').onchange=e=>{x.th=+e.target.value;x.pick=0;catalog(x)}
  $('#am-scope').onchange=e=>{x.count=+e.target.value;read(x,false)}
 }
 async function catalog(x){
  const th=x.th,id=++x.catalogId
  x.catalog=[];x.checked=null;x.wait=true;draw()
  const data=await portal.defense({op:'catalog',th,group:s.groupId,season:String(s.season)}).catch(()=>null)
  if(state!==x||id!==x.catalogId)return
  x.catalog=Array.isArray(data?.items)?data.items:[];x.checked=x.catalog.length?data.checked:null;x.wait=false;draw()
 }
 async function read(x,force){
  clearTimeout(timer);x.ctrl?.abort()
  const ctrl=x.ctrl=new AbortController(),token=++serial,players=s.rows.slice(0,x.count)
  x.busy=true;x.status='Bu haftanın saldırıları inceleniyor…';draw()
  const logs=[],stop=setTimeout(()=>ctrl.abort(),100000)
  try{
   for(let i=0;i<players.length;i+=5){
    const part=await scout.battles(players.slice(i,i+5).map(v=>v.tag),ctrl.signal,force).catch(()=>[])
    if(x!==state||token!==serial||ctrl.signal.aborted)break
    logs.push(...part)
    const label=$('#am-content [role=status]')
    if(label)label.textContent=Math.min(i+5,players.length)+' / '+players.length+' oyuncu kontrol edildi'
   }
   if(state!==x||token!==serial)return
   const tags=new Set(s.rows.map(p=>p.tag))
   const rows=ArmyBook.collect(logs,{mode:'ranked',side:'atk',start:s.week*1000}).filter(r=>tags.has(r.oppTag)&&r.date<(s.week+604800)*1000)
   if((logs.length&&logs.length>=(x.samples||0))||x.previous!==x.count){
    x.samples=logs.length
    const latest=counterPlan.learn(rows)
    if(!x.lockedSeed&&latest.used){
     x.seed=(Math.floor(s.week/604800)+latest.units.slice(0,3).reduce((sum,u,i)=>sum+(i+1)*u.id,0))%12
    }
    x.model=latest;x.previous=x.count
    x.status=logs.length+' / '+players.length+' oyuncu · '+clock(Date.now())+' · '+(x.model.used?'Haftalık lig grubu':'Geçerli ordu kodu yok. Genel plan gösteriliyor.')
   }else x.status='Sorgu başarısız. Önceki analiz korunuyor.'
  }finally{
   clearTimeout(stop)
   if(state===x&&token===serial){
    x.busy=false;draw()
    timer=setTimeout(()=>{if(!document.hidden&&state===x){catalog(x);read(x,false)}},900000)
    x.last=Date.now()
   }
  }
 }
 const key=()=>s.kind==='group'&&portal.level()>=3&&groupAPI.signedIn()?s.groupId+'/'+s.season:''
 function close(){
  clearTimeout(timer);state?.ctrl?.abort();state=null;panel.close();panel.replaceChildren()
 }
 function open(mode){
  if(!key())return
  const x=state={group:key(),lockedSeed:!!mode,style:mode?.style||'',seed:mode?.seed||0,th:mode?.th||s.profile.townHallLevel||19,count:10,pick:0,catalogId:0,model:counterPlan.learn([]),status:''}
  panel.innerHTML='<div class="labhead"><h2 id="am-title">Anti-meta atölyesi</h2><button class="iconbtn" data-am="close" aria-label="Kapat">'+icon('x')+'</button></div><div id="am-content" class="lu-body"></div>'
  panel.showModal();panel.scrollTop=0;catalog(x);read(x,false)
 }
 panel.oncancel=e=>{e.preventDefault();close()}
 document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return
  const action=b.dataset.am
  if(b.dataset.lab==='anti'){open();return}
  const x=state
  if(!x)return
  if(action==='close'){close();return}
  if('modeAm' in b.dataset){x.style=b.dataset.modeAm;x.pick=0;draw()}
  if(action==='roll'){x.lockedSeed=true;x.seed=(x.seed+1)%12;draw()}
  if(action==='next'){x.pick++;draw()}
  if(action==='sync'&&!x.busy){catalog(x);read(x,true)}
  if(action==='copy'||action==='share'){
   const url=new URL(location.pathname,location.origin);url.searchParams.set('plan',[x.th,x.style||x.model.style,x.seed].join('-'))
   const link=action==='copy'?x.chosen:url.href
   if(!link)return
   try{await navigator.clipboard.writeText(link);b.textContent='Kopyalandı'}catch{const i=document.createElement('input');i.value=link;i.readOnly=true;b.replaceWith(i);i.select()}
  }
 })
 document.addEventListener('visibilitychange',()=>{if(state&&!state.busy&&!document.hidden&&Date.now()-state.last>=900000){catalog(state);read(state,false)}})
 for(const name of ['la:home','la:access','la:session'])window.addEventListener(name,close)
 window.antiCheck=()=>{
  if(state&&state.group!==key())close()
  if(automatic&&key()){automatic=false;open(preset)}
 }
})()
