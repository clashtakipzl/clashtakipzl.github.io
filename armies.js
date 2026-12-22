'use strict';
// Supercell game identifiers and Turkish names. Reference: https://github.com/ClashKingInc/clashy.go/tree/main/static
const ArmyBook=(()=>{
 const troops={"0": "Barbar", "1": "Okçu", "2": "Goblin", "3": "Dev", "4": "Duvar Yıkıcı", "5": "Balon", "6": "Büyücü", "7": "Şifacı", "8": "Ejderha", "9": "P.E.K.K.A", "10": "Minyon", "11": "Domuz Binicisi", "12": "Valkyrie", "13": "Golem", "15": "Cadı", "17": "Lav Tazısı", "22": "Atıcı", "23": "Bebek Ejderha", "24": "Madenci", "26": "Süper Barbar", "27": "Süper Okçu", "28": "Süper Duvar Yıkıcı", "29": "Süper Dev", "30": "Buz Büyücüsü", "31": "Öfkeli Barbar", "32": "Sinsi Okçu", "33": "Beta Minyon", "34": "Boksör Dev", "35": "Bombacı", "36": "Yüce P.E.K.K.A", "37": "Top Arabası", "38": "Hava İndirme Balonu", "41": "Bebek Ejderha", "42": "Gece Cadısı", "45": "Koçbaşı", "47": "Kraliyet Hayaleti", "48": "Bal Kabaklı Barbar", "50": "Dev İskelet", "51": "Tokmak", "52": "Zeplin", "53": "Yeti", "55": "Sinsi Goblin", "56": "Süper Madenci", "57": "Roket Balon", "58": "Buz Golemi", "59": "Elektro Ejderha", "61": "İskelet Fıçısı", "62": "Kaya Balonu", "63": "Cehennem Ejderhası", "64": "Süper Valkür", "65": "Ejderha Binicisi", "66": "Süper Cadı", "67": "M.E.K.A", "70": "Planör Binicisi", "72": "Parti Büyücüsü", "75": "Uçan Kışla", "76": "Buz Tazısı", "80": "Süper Atıcı", "81": "Süper Ejderha", "82": "Kelle Avcısı", "83": "Süper Büyücü", "84": "Süper Minyon", "87": "Tomruk Fırlatıcı", "91": "Alev Atıcı", "92": "Savaş Köstebeği", "94": "Koç Binicisi", "95": "Elektro Titan", "97": "Çırak Koruyucu", "98": "Süper Domuz Binicisi", "101": "Okçu Barbar", "102": "Cadı Golem", "103": "Domuz Büyücü", "104": "Lav Balon", "106": "Elektroateş Büyücüsü", "109": "Yıkım Cadısı", "110": "Orman Binicisi", "118": "C.O.O.K.I.E", "119": "Havai Fişekçi", "120": "Azur Ejderha", "121": "Forvet Barbar", "122": "Atıcı Dev", "123": "Druid", "125": "Süpürgeli Cadı", "130": "Buz Minyonu", "132": "Mızrakçı", "135": "Birlik Atıcı", "136": "Tahsildar", "142": "Yılan Fıçısı", "147": "Süper Yeti", "150": "Fırın", "156": "Dev Dev", "157": "K.A.N.E", "158": "Sopacı", "159": "YEETer", "167": "Meteor Golemi", "177": "Meteor Golemi", "185": "Fil Binicisi", "188": "Uçan Taşıyıcı", "190": "Yeti Levazımatçı", "194": "Totem Atıcı", "195": "Okçu Barbar Takımı", "196": "Dev Büyücü Takımı", "197": "Duvar Yıkıcı Takım", "198": "Minyon Takımı", "199": "Balon Takımı", "200": "Golem Cadı Takımı", "201": "Domuz Binicisi Takımı", "202": "Madenci Takımı", "203": "İyileştirici Takımı", "204": "P.E.K.K.A Titan Takımı", "205": "Ejderha Takımı", "206": "Yavru Ejderha Takımı"}
 const spells={"0": "Yıldırım Büyüsü", "1": "İyileştirme Büyüsü", "2": "Öfke Büyüsü", "3": "Atlama Büyüsü", "5": "Dondurma Büyüsü", "6": "Noel Baba'nın Sürprizi", "9": "Zehir Büyüsü", "10": "Deprem Büyüsü", "11": "Hızlandırma Büyüsü", "16": "Klon Büyüsü", "17": "İskelet Büyüsü", "28": "Yarasa Büyüsü", "35": "Görünmezlik Büyüsü", "53": "Geri Çağırma Büyüsü", "70": "Sarmaşık Büyüsü", "73": "Buzul Böceği Sürüsü", "98": "Canlandırma Büyüsü", "109": "Buz Bloku Büyüsü", "120": "Totem Büyüsü", "123": "Sinir Büyüsü", "153": "Kahraman Büyüsü"}
 const heroes={"0": "Barbar Kral", "1": "Okçu Kraliçe", "2": "Büyük Koruyucu", "3": "Savaş Makinesi", "4": "Kraliyet Şampiyonu", "5": "Savaş Helikopteri", "6": "Minyon Prens", "7": "Ejder Dükü"}
 const equipment={"0": "Barbar Kuklası", "1": "Öfke Şişesi", "2": "Okçu Kuklası", "3": "Görünmezlik Şişesi", "4": "Sonsuz Büyük Kitap", "5": "Hayat Taşı", "6": "Uçan Kalkan", "7": "Kraliyet Taşı", "8": "Deprem Çizmeleri", "9": "Domuz Binicisi Kuklası", "10": "Dev Eldiven", "11": "Vampir Bıyığı", "12": "Hız Şişesi", "13": "Roket Mızrak", "14": "Dikenli Top", "15": "Donmuş Ok", "16": "Monolit Ok", "17": "Dev Ok", "19": "Azim Meşalesi", "20": "Şifacı Kuklası", "22": "Alev Topu", "24": "Öfke Taşı", "32": "Yılan Bilekliği", "34": "Şifa Büyük Kitabı", "35": "Kara Taç", "39": "Sihirli Ayna", "40": "Elektro Çizmeler", "41": "Lav Balon Kuklası", "42": "Yandaş Kukla", "43": "Kara Küre", "44": "Metal Pantolon", "47": "Asil Demir", "48": "Aksiyon Figürü", "49": "Meteor Asası", "50": "Buz Tanesi", "51": "Sopadan At", "52": "Ateşten Kalp", "53": "Sırt Roketi", "56": "Sersemletici Tabanca", "57": "Alev Üfleyen", "59": "Elektro Dişler", "60": "İntikam Destesi", "61": "Portal Kolyesi", "63": "Blizzard Axe"}
 const pets={"0": "L.A.S.S.I", "1": "Koca Öküz", "2": "Elektro Baykuş", "3": "Tek Boynuzlu At", "4": "Anka Kuşu", "7": "Zehirli Kertenkele", "8": "Kazıcı", "9": "Buzul Morsu", "10": "Ruh Tilkisi", "11": "Öfkeli Jel", "16": "Hapşırık", "17": "Açgözlü Kuzgun"}
 const space={"0": 1, "1": 1, "2": 1, "3": 5, "4": 2, "5": 5, "6": 4, "7": 14, "8": 20, "9": 25, "10": 2, "11": 5, "12": 8, "13": 30, "15": 12, "17": 30, "22": 6, "23": 10, "24": 6, "26": 5, "27": 12, "28": 8, "29": 10, "30": 4, "31": 4, "32": 3, "33": 3, "34": 18, "35": 12, "36": 22, "37": 16, "38": 15, "41": 12, "42": 14, "45": 4, "47": 8, "48": 1, "50": 20, "51": 1, "52": 1, "53": 18, "55": 3, "56": 24, "57": 8, "58": 15, "59": 30, "61": 5, "62": 1, "63": 15, "64": 20, "65": 25, "66": 40, "67": 10, "70": 12, "72": 4, "75": 1, "76": 40, "80": 30, "81": 40, "82": 6, "83": 10, "84": 12, "87": 1, "91": 1, "92": 1, "94": 12, "95": 32, "97": 20, "98": 12, "101": 3, "102": 41, "103": 7, "104": 21, "106": 14, "109": 26, "110": 20, "118": 10, "119": 10, "120": 40, "121": 12, "122": 15, "123": 16, "125": 20, "130": 4, "132": 16, "135": 1, "136": 4, "142": 8, "147": 35, "150": 18, "156": 50, "157": 75, "158": 60, "159": 45, "167": 40, "177": 40, "185": 24, "188": 1, "190": 80, "194": 28, "195": 15, "196": 25, "197": 8, "198": 12, "199": 16, "200": 55, "201": 48, "202": 48, "203": 70, "204": 1, "205": 85, "206": 1}
 space[204]=46;space[206]=26
 const title=(dict,id,kind)=>dict[id]||kind+' #'+id
 function decode(code){
  if(typeof code!=='string'||!/^[hidus][0-9hidusxmpe_-]{2,1399}$/.test(code))return null
  const army={u:[],s:[],i:[],d:[],h:[]},used=new Set()
  for(const [,kind,part] of code.matchAll(/([hidus])([^hidus]*)/g)){
   if(!part||used.has(kind))return null
   used.add(kind)
   for(const item of part.split('-')){
    if(kind==='h'){
     const match=/^(\d{1,4})(m\d+)?(?:p(\d+))?(?:e(\d+(?:_\d+)*))?$/.exec(item)
     if(!match)return null
     const [,id,mode='',pet,gear]=match,eq=gear?gear.split('_').sort():[]
     army.h.push({hero:title(heroes,id,'Kahraman'),gear:eq.map(i=>title(equipment,i,'Ekipman')),key:[id,mode,pet,...eq].join(':'),text:[title(heroes,id,'Kahraman'),pet&&title(pets,pet,'Hayvan'),...eq.map(i=>title(equipment,i,'Ekipman'))].filter(Boolean).join(' · ')})
    }else{
     const pair=/^([1-9]\d{0,2})x(\d{1,5})$/.exec(item)
     if(!pair)return null
     const n=+pair[1],id=+pair[2],spell=kind==='s'||kind==='d'
     const name=spell?title(spells,id,'Büyü'):title(troops,id,'Birim')
     army[kind].push({n,id,name,text:n+'× '+name,key:n+'x'+id,weight:n*(space[id]||1)})
    }
   }
  }
  if(!army.u.length)return null
  for(const key of ['u','i','s','d'])army[key].sort((a,b)=>b.weight-a.weight||a.id-b.id)
  const key=Object.keys(army).map(k=>k+army[k].map(a=>a.key).sort().join(',')).join('|')
  return {...army,key,code,url:'https://link.clashofclans.com/tr/?action=CopyArmy&army='+encodeURIComponent(code)}
 }
 function stamp(t){
  return Date.parse(String(t).replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/,'$1-$2-$3T$4:$5:$6'))
 }
 const ranked=r=>r.mode==='ranked'||r.mode==='legend'
 const mean=(rows,k)=>{const v=rows.map(r=>r[k]).filter(Number.isFinite);return v.length?v.reduce((a,b)=>a+b,0)/v.length:null}
 function group(rows){
  const grouped=new Map()
  for(const r of rows){
   const army=decode(r.code)
   if(!army)continue
   if(!grouped.has(army.key))grouped.set(army.key,{army,rows:[]})
   grouped.get(army.key).rows.push(r)
  }
  return [...grouped.values()].map(({army,rows})=>({army,rows,count:rows.length,players:new Set(rows.map(r=>r.tag)).size,
    stars:mean(rows,'stars'),dmg:mean(rows,'dmg'),triples:rows.filter(r=>r.stars===3).length}))
    .sort((a,b)=>b.count-a.count||b.triples-a.triples||b.stars-a.stars||b.dmg-a.dmg)
 }
 function collect(records,{mode='rank',side='atk',start=0}={}){
  const rows=[]
  for(const {tag,items} of records)for(const r of items){
   const date=stamp(r.time)
   if(!Number.isFinite(date)||date<start||typeof r.attack!=='boolean'||(side!=='all'&&r.attack!==(side==='atk')))continue
   if(mode==='rank'?!ranked(r):mode!=='all'&&mode!==r.mode)continue
   rows.push({...r,tag,date})
  }
  return rows.sort((a,b)=>b.date-a.date)
 }
 function equipmentUse(groups){
  const result=new Map()
  for(const group of groups)for(const hero of group.army.h){
   if(!hero.gear.length)continue
   const key=hero.hero+' / '+hero.gear.join(' + ')
   if(!result.has(key))result.set(key,{hero:hero.hero,gear:hero.gear,count:0,triples:0})
   const row=result.get(key)
   row.count+=group.count;row.triples+=group.triples
  }
  return Array.from(result.values()).sort((a,b)=>b.count-a.count||b.triples-a.triples)
 }
 return {decode,collect,group,stamp,mean,equipmentUse}
})()
if(typeof module!=='undefined')module.exports=ArmyBook
