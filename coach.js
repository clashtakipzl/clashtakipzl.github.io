'use strict';
const leagueCoach=(()=>{
 const dialog=$('#cup-plan'),mark=n=>n>0?'+'+fmt(n):fmt(n);
 const available=r=>r?.forecast?.thresholds?.length&&s.kind==='group'&&s.tier<36&&!s.league.trends.done&&s.league.up<s.rows.length;
 function entry(r){
  if(!available(r))return '';
  const max=s.league.max;
  return `<button class="plan-open" data-plan="${esc(r.tag)}">${icon('target',21)}<b>Kupa planı</b><span>Kalan ${max-r.a} saldırı · ${max-r.d} savunma</span>${icon('chevron-right',17)}</button>`
 }
 function open(r){
  if(!available(r)||!groupAPI.signedIn())return;
  const {max,up,trends}=s.league,{target,safeTarget,thresholds,ceiling}=r.forecast,a=max-r.a,d=max-r.d;
  const own=r.tag===s.profile?.tag?s.log?.attacks:null;
  const scored=own?.length===r.a&&own.every(x=>Number.isInteger(x.trophies)&&x.trophies>=0&&x.trophies<=40)?own.reduce((n,x)=>n+x.trophies,0):r.attackPoints;
  const split=Number.isFinite(scored)&&scored>=0&&scored<=40*r.a&&r.cups>=scored&&r.cups-scored<=40*r.d;
  const avA=split&&r.a?scored/r.a:31,avD=split&&r.d?(r.cups-scored)/r.d:9;
  const slider=(key,title,count,avg,real)=>!count?'':`<label class="plan-control"><span>${icon(key==='off'?'swords':'shield',17)} ${count} ${title} <small>${real?'Kendi ort.':'Varsayılan'} ${fmt(+avg.toFixed(1))}</small></span>
    <span><input id="plan-${key}" type="range" min="0" max="40" step="0.1" value="${avg.toFixed(1)}" aria-label="${title} başına kazanılan kupa"><output id="plan-${key}-value"></output></span></label>`;
  const choices=[['Ortanca',target],['Üst hedef',safeTarget]];
  dialog.innerHTML=`<div class="plan-heading"><div><h2 id="plan-title">Kupa planı</h2><small>${esc(r.name)} · İlk ${up} · ${clock(s.checked)}</small></div><button class="iconbtn" aria-label="Kapat" data-plan-close>${icon('x')}</button></div>
   <section id="plan-result" aria-live="polite"></section>
   <div class="plan-choices">${choices.map(([label,num])=>`<button data-goal="${num}">${label}<b>${fmt(num)}</b></button>`).join('')}<label>Hedefim<input type="number" id="plan-goal" min="0" max="${max*80}" inputmode="numeric" step="1" value="${target}"></label></div>
   ${a||d?'<h3>Kalan maç başına kupa</h3>':'<p>Tüm maçlar tamam. Sıralaman rakiplerin sonuçlarına göre değişebilir.</p>'}
   ${slider('off','saldırı',a,avA,split&&r.a)}${slider('hold','savunma',d,avD,split&&r.d)}
   <div id="plan-advice"></div><div id="plan-band"></div>
   <details><summary>Bu sayılar ne anlama geliyor?</summary>
   <p>Bu ekran açıldığı andaki grup verilerini kullanır. Yeni sonuçları almak için kapatıp tekrar aç. En fazla ${fmt(ceiling)} kupaya ulaşabilirsin.</p>
   <p>Ortanca ve üst hedef, rakiplerin tahmini yükselme sınırının sırasıyla 50. ve 90. yüzdelik değerinin bir kupa üzeridir. Her iki tarafta kazandığın kupa ayrı ayrı tam sayıya yuvarlanır.</p>
   <p>Seçtiğin sonuç, önceden hesaplanan ${fmt(thresholds.length)} rakip sınırıyla karşılaştırılır. Rakiplerin puanları yeniden hesaplanmaz. Bu oranlar yükselme olasılığını göstermez. ${trends.split?'':'Tüm savaş kayıtları gelmediği için sınırlar ön tahmindir.'}</p></details>`;
  const goal=$('#plan-goal');
  function update(){
   const g=goal.valueAsNumber;
   for(const k of ['off','hold']){
    const input=$('#plan-'+k);
    if(input)$('#plan-'+k+'-value').textContent=fmt(+input.value);
   }
   const v=goal.checkValidity()?arenaModel.scenario(r,max,+($('#plan-off')?.value||0),+($('#plan-hold')?.value||0),g):null;
   dialog.querySelectorAll('[data-goal]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.goal===g)));
   if(!v){
    $('#plan-result').textContent='0 ile '+fmt(80*max)+' arasında tam sayı gir.';
    $('#plan-advice').replaceChildren();$('#plan-band').replaceChildren();return
   }
   const ok=v.diff>=0;
   $('#plan-result').innerHTML=`<div><small>Hafta sonu</small><strong>${icon('trophy',23)} ${fmt(v.finish)}</strong></div><div><small>Hedefe göre</small><b class="${ok?'cp-good':'cp-low'}">${mark(v.diff)} kupa</b></div><span>Şimdi ${fmt(r.cups)} · Saldırı +${fmt(v.off)} · Savunma +${fmt(v.hold)}</span>`;
   const need=(name,num)=>num===null?'':`<span>${name} başına <b>${num>40?'40 yetmez':fmt(num)+' kupa'}</b></span>`;
   $('#plan-advice').innerHTML=g<=r.cups?'Bu hedefe zaten ulaştın.':g>ceiling?'Bu hedefe ulaşılamıyor. En fazla '+fmt(ceiling)+' kupa mümkün.':
    '<small>Hedef için gereken en düşük ortalama'+(a&&d?' · Diğer değer sabitken':'')+'</small>'+need('Saldırı',v.needA)+need('Savunma',v.needD);
   const over=100*v.above/v.trials,tie=100*v.tied/v.trials;
   $('#plan-band').innerHTML=`<div><b>Rakip sınırını geçiyor</b><b>${percent(over)}</b></div><div class="plan-bar"><i style="width:${over}%"></i><i style="width:${tie}%"></i></div><small>${fmt(v.trials)} senaryoda ${fmt(v.above)} üstte · ${fmt(v.tied)} eşit · ${fmt(v.trials-v.above-v.tied)} altta</small><small>Sabit rakip tahminleriyle karşılaştırma</small>`
  }
  dialog.oninput=update;
  dialog.onclick=e=>{
   if(e.target.closest('[data-plan-close]'))dialog.close();
   const btn=e.target.closest('[data-goal]');if(btn){goal.value=btn.dataset.goal;update()}
  };
  update();dialog.showModal();dialog.scrollTop=0
 }
 function form(log,side){
  const f=arenaModel.recentForm(log,side);
  if(!f||f.games.length<2)return '';
  const attack=side==='atk',diff=f.change,better=attack?diff>0:diff<0;
  return `<section class="battle-form"><div><b>${attack?'Alınan':'Verilen'} yıldız · Son ${f.games.length}</b><b>${fmt(+f.mean.toFixed(2))} ★ ort.</b></div>
   <div class="form-games">${f.games.map(e=>`<span class="${(attack?e.stars:3-e.stars)>=2?'positive':''}" title="${esc(eventClock.format(e.stamp))}"><i style="height:${3+e.stars*7}px"></i>${e.stars} ★</span>`).join('')}</div>
   <div><small>Eski → Yeni</small><small class="${diff?better?'cp-good':'cp-low':''}">${diff==null?'Saatli, otomatik olmayan kayıtlar':'Önceki 5’e göre '+mark(diff)+' ★'}</small></div></section>`
 }
 function matrix({series,grid}){
  if(!grid.length||!series.length)return '';
  const states={bench:['–','Kadro dışı'],open:['…','Saldırı bekleniyor'],miss:['×','Saldırı kaçtı'],unknown:['?','Eksik veri']};
  const names=status=>grid.filter(p=>p.cells.includes(status)).map(p=>p.name);
  const waiting=names('open'),missed=names('miss'),reached=grid.filter(p=>p.goal===0).length;
  return `<section class="cbox cwl-grid"><h3>Tur tur performans</h3>
   <p>${reached} / ${grid.length} oyuncu 8 yıldızda veya üzerinde · ${missed.length} oyuncu saldırı kaçırdı.</p>
   ${waiting.length?`<div class="cwl-wait"><b>Saldırısı kalanlar (${waiting.length})</b> ${esc(waiting.join(', '))}</div>`:''}
   <div class="cwl-scroll" tabindex="0" role="region" aria-label="Oyuncuların tur başına yıldızları"><table><thead><tr><th>Oyuncu</th>
   ${series.map(w=>`<th title="${esc(w.them.name)}">${w.round?esc(w.round)+'. tur':esc(w.end.slice(6,8)+'.'+w.end.slice(4,6))}</th>`).join('')}<th>8 ★ için</th></tr></thead>
   <tbody>${grid.map(p=>`<tr><th scope="row"><button data-c="leagueperson:${esc(p.tag)}">${esc(p.name)}</button></th>${p.cells.map((v,i)=>`<td><span class="cg-${v}" title="${esc(series[i].them.name)} · ${states[v]?.[1]||v+' yıldız'}" aria-label="${states[v]?.[1]||v+' yıldız'}">${states[v]?.[0]??v}</span></td>`).join('')}<td class="${p.goal===0?'cp-good':''}">${p.goal===null?'?':p.goal?p.goal+' ★':'Tamam'}</td></tr>`).join('')}</tbody></table></div>
   <p>0–3 alınan yıldız · × kaçırdı · … bekliyor · – kadro dışı · ? eksik veri</p>
   <p>Lig madalyasının tam payı için 8 yıldız hedeflenir. Sadece yüklenen turlardaki saldırı yıldızları sayıldı. Kesin ödülü oyunda kontrol et.</p></section>`
 }
 document.addEventListener('click',e=>{const tag=e.target.closest('[data-plan]')?.dataset.plan;if(tag)open(s.rows.find(r=>r.tag===tag))});
 window.addEventListener('la:home',()=>dialog.close());
 dialog.addEventListener('close',()=>{dialog.oninput=dialog.onclick=null;dialog.replaceChildren()});
 return {entry,form,matrix}
})();
