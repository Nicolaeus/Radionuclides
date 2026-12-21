let db = { nuclides: [] };
let selected = null;
let spectrumSelected = null;
let activePeaks = [];

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fmt=(v,d=3)=>Number(v).toLocaleString('fr-FR',{maximumFractionDigits:d});
async function loadDatabase() {
  const indexResponse = await fetch('./data/index.json');

  if (!indexResponse.ok) {
    throw new Error('Index des radionucléides indisponible');
  }

  const index = await indexResponse.json();

  const files = await Promise.all(
    index.files.map(async file => {
      const response = await fetch(`./data/${file}`);

      if (!response.ok) {
        throw new Error(`Fiche indisponible : ${file}`);
      }

      return response.json();
    })
  );

  db = { nuclides: files };

  renderList();
  populateDecay();
  populateSpectrum();
}
function showView(name){$$('.view').forEach(v=>v.classList.toggle('active',v.id===name+'View'));$$('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===name));window.scrollTo({top:0,behavior:'smooth'});if(name==='spectra')drawSpectrum();}
$$('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
function labelRisk(n){return n.dangerosite?`Groupe de risque ${n.dangerosite} · ${n.riskLabel}`:(n.riskLabel||'Groupe de risque non attribué');}
function riskTagStyle(n){return n.dangerosite&&n.couleurDangerosite?` style="background:${n.couleurDangerosite};color:${n.dangerosite===3?'#3b3210':'#fff'}"`:'';}
function elementTileStyle(n) {if (!n.couleurDangerosite) return '';return `style="background:${n.couleurDangerosite};border-color:${n.couleurDangerosite};color:#fff;"`;}
function renderList(filter=''){let arr=db.nuclides.filter(n=>(n.name+' '+n.symbol+' '+n.massNumber).toLowerCase().includes(filter.toLowerCase()));$('#nuclideList').innerHTML=arr.map(n=>`<button class="nuclide-card" data-nuclide="${n.id}"><span class="element-tile" ${elementTileStyle(n)}><small>${n.massNumber}</small><b>${n.symbol}</b></span><span class="nuclide-meta"><b>${n.name}</b><small>${n.emissions.join(' · ')} · T½ ${n.physicalHalfLifeSourceValue}</small><span class="risk-tag"${riskTagStyle(n)}>${labelRisk(n)}</span></span><span class="card-arrow">›</span></button>`).join('')||'<div class="empty">Aucun radionucléide trouvé.</div>';$$('[data-nuclide]').forEach(b=>b.onclick=()=>openNuclide(b.dataset.nuclide));$('.count').textContent=`${arr.length} fiche${arr.length>1?'s':''}`;}
$('#searchInput').addEventListener('input',e=>renderList(e.target.value));
function section(title,html){return `<section class="panel"><h2>${title}</h2>${html}</section>`}

function openNuclide(id){selected=db.nuclides.find(n=>n.id===id);if(!selected)return;const n=selected, rp=n.radiophysics, peaks=rp.gammaX||[]; 
let out=`<div class="detail-hero" style="--nuclide-accent:${n.couleurDangerosite || '#78BCE8'}"><div class="detail-title"><span class="element-tile" ${elementTileStyle(n)}><small>${n.massNumber}</small><b>${n.symbol}</b></span><div><h1>${n.name}</h1><p>${n.emissions.join(' · ')}</p><span class="risk-tag"${riskTagStyle(n)}>${labelRisk(n)}</span></div></div><div class="detail-stats"><div class="detail-stat"><small>Période physique</small><b>${n.physicalHalfLifeSourceValue}</b></div><div class="detail-stat"><small>Raie gamma principale</small><b>${n.mainGammaLine.energyKeV} keV</b></div><div class="detail-stat"><small>Émission principale</small><b>${n.mainGammaLine.displayText}</b></div><div class="detail-stat"><small>Usage</small><b>${n.id==='i123'?'Diagnostic / SPECT':'Thérapeutique'}</b></div></div></div>`;
if(n.medicalUse)out+=section('Contexte médical',`<p>${n.medicalUse.description}</p><ul>${n.medicalUse.radiopharmaceuticals.map(x=>`<li><b>${x.name}</b> ${x.brand?'('+x.brand+')':''} — ${x.indication}</li>`).join('')}</ul><p><b>Administration :</b> ${n.medicalUse.administration}</p><p><b>Activité :</b> ${n.medicalUse.usualInjectedActivity}</p><p><b>Période effective :</b> ${(n.medicalUse.effectiveHalfLife||[]).map(x=>x.vector+' : '+x.value).join(' ; ')||'Dépend du vecteur et du patient.'}</p><p><b>Élimination :</b> ${n.medicalUse.elimination}</p>`);
out+=section('Signature spectrale',`<p>Raie gamma principale : <b>${n.mainGammaLine.displayText}</b>.</p><button class="secondary-btn" id="goSpectrum">Explorer le spectre interactif →</button><p class="fineprint">${n.spectra?.dataType||''}</p>`);
if(n.general)out+=section('Généralités et production',`<p>${n.general.description}</p>${(n.general.production||[]).map(x=>`<h3>${x.type} — ${x.reaction}</h3><p>${x.description}</p><p class="fineprint">${x.impurities||''}</p>`).join('')}`);
out+=section('Émissions principales',`<h3>Photons X et gamma</h3><div class="data-table">${peaks.map(x=>`<div><span>${x.type||'X / γ'} · ${x.energyKeV} keV</span><b>${x.yieldPercent} %</b></div>`).join('')}</div>${rp.betaEmax?.length?`<h3>Électrons</h3><div class="data-table">${rp.betaEmax.map(x=>`<div><span>${x.type||'Électron'} · ${x.energyKeV} keV</span><b>${x.yieldPercent} %</b></div>`).join('')}</div>`:''}${rp.auger?`<p>${rp.auger}</p>`:''}${rp.sourceComparisonNote?`<p class="fineprint">${rp.sourceComparisonNote}</p>`:''}${rp.lu177m?`<h3>Vigilance : Lu-177m</h3><p>${rp.lu177m.sourceText} Période physique : ${rp.lu177m.physicalHalfLifeDays} jours.</p>`:''}<p class="fineprint">${rp.emissionTableScope||''}</p><p>${rp.decayChain||''}</p>`);
if(n.dosimetry?.externalExposure)out+=section('Dosimétrie et exposition externe',`<p>${n.dosimetry.externalExposure.basis}</p><div class="data-table">${n.dosimetry.externalExposure.pointSourcePerMBq.map(x=>`<div><span>${x.quantity}</span><b>10 cm : ${fmt(x['10cm'])} · 30 cm : ${fmt(x['30cm'])} · 1 m : ${fmt(x['100cm'])} µSv/h/MBq</b></div>`).join('')}</div><p>${n.dosimetry.externalExposure.contaminationSkin||''}</p><p>${n.dosimetry.patientDosimetry||''}</p>`);
if(n.detection)out+=section('Détection et mesures',n.detection.map(x=>`<h3>${x.purpose}</h3><p><b>${x.instrument}</b></p><p>${x.recommendation||''}</p>${(x.precautions||[]).map(t=>`<p class="fineprint">${t}</p>`).join('')}`).join(''));
const prot=n.protection||{external:[],shielding:(n.shielding?.materials||[]).map(m=>({goal:n.shielding.purpose,leadMm:m.material==='Plomb'?parseFloat(m.thickness):null,steelMm:m.material==='Acier'?parseFloat(m.thickness):null,material:m.material,thickness:m.thickness})),internal:[n.ppe?.recommendation,n.ppe?.respiratoryProtection,n.ppe?.gloves,...(n.ppe?.afterHandling||[])].filter(Boolean),important:n.shielding?.leadApronNote||'',notes:''};
if(n.protection||n.shielding||n.ppe)out+=section('Mesures de radioprotection',`${prot.external?.map(x=>`<div class="shield-row"><span>${x.measure.slice(0,2).toUpperCase()}</span><div><b>${x.measure}</b><small>${x.detail}</small></div></div>`).join('')||''}${prot.shielding?`<h3>Écrans — données documentées</h3><div class="data-table">${prot.shielding.map(x=>`<div><span>${x.goal||x.material}</span><b>${x.material?`${x.material} ${x.thickness}`:`Plomb ${x.leadMm} mm · Acier ${x.steelMm} mm`}</b></div>`).join('')}</div>`:''}${prot.electronShielding?`<p>${prot.electronShielding}</p>`:''}${prot.internal?`<h3>Prévention de la contamination interne</h3><ul>${prot.internal.map(x=>`<li>${x}</li>`).join('')}</ul>`:''}<p class="fineprint">${prot.important||''}</p><p class="fineprint">${prot.notes||''}</p>`);
if(n.waste)out+=section('Effluents et déchets',`<p><b>Déchets concernés :</b> ${n.waste.likelyItemsNote}</p><ul>${n.waste.securization.map(x=>`<li>${x}</li>`).join('')}</ul><p>${n.waste.storage}</p><p>${n.waste.releaseCriterion}</p><p>${n.waste.measurementConditions}</p><p class="fineprint">${n.waste.regulatoryCaution||n.waste.instrumentWarning||''}</p>`);
if(n.sourceNotes||n.sources)out+=section('Sources documentaires',`<ol>${(n.sources||[]).map(s=>`<li><a href="${s.url}" target="_blank" rel="noopener">${s.name}</a></li>`).join('')}</ol>${(n.sourceNotes||[]).map(x=>`<p class="fineprint">${x.text}</p>`).join('')}`);
out+=section('Accès rapides',`<div class="tool-grid"><button class="tool-card" data-view="decay"><span class="tool-icon">◷</span><b>Décroissance</b><small>Calculer l'activité</small></button><button class="tool-card" data-view="protection"><span class="tool-icon">⬡</span><b>Radioprotection</b><small>Principes de prévention</small></button></div>`);
$('#nuclideDetail').innerHTML=out;$('#goSpectrum').onclick=()=>{populateSpectrum(n.id);showView('spectra')};$$('#nuclideDetail [data-view]').forEach(b=>b.onclick=()=>showView(b.dataset.view));showView('nuclide');}
function populateDecay(){let s=$('#decayNuclide');s.innerHTML=db.nuclides.map(n=>`<option value="${n.physicalHalfLifeDays}">${n.name} — ${n.physicalHalfLifeSourceValue}</option>`).join('');updateDecay();}
function populateSpectrum(id = '') {
  const s = $('#spectrumNuclide');

  s.innerHTML = `
    <option value="">-- Sélectionner un radionucléide --</option>
    ${db.nuclides.map(n =>
      `<option value="${n.id}">${n.name}</option>`
    ).join('')}
  `;

  const initialId = id || selected?.id || '';

  s.value = initialId;

  if (s.value) {
    setSpectrumNuclide(s.value);
  } else {
    clearSpectrum();
  }

  s.onchange = () => {
    if (s.value) {
      setSpectrumNuclide(s.value);
    } else {
      clearSpectrum();
    }
  };
}
function clearSpectrum() {
  spectrumSelected = null;
  activePeaks = [];

  $('#spectrumTitle').textContent = 'Aucun radionucléide sélectionné';

  $('#spectrumNote').textContent =
    'Sélectionnez un radionucléide pour afficher son spectre.';

  $('#peakList').innerHTML = '';

  $('#peakInfo').textContent =
    'En attente de sélection d’un radionucléide.';

  $('#sourceSpectraPanel').hidden = true;

  const canvas = $('#spectrumCanvas');

  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}
function setSpectrumNuclide(id) {
  spectrumSelected = db.nuclides.find(n => n.id === id);
  let n = spectrumSelected;
  if (!n) { clearSpectrum(); return; }

  activePeaks = n.spectra?.peaks || n.radiophysics?.gammaX || [];

  $('#spectrumTitle').textContent = n.name;
  $('#spectrumNote').textContent = n.spectra?.dataType || n.radiophysics?.emissionTableScope || '';
  $('#sourceSpectraPanel').hidden = n.id !== 'lu177';

  $('#peakList').innerHTML = activePeaks.map((p, i) =>
    `<button data-peak-index="${i}" class="${i === 0 ? 'selected' : ''}">
      <b>${p.energyKeV} keV</b>
      <small>${p.type || 'Photon'} · ${p.yieldPercent}%</small>
    </button>`
  ).join('');

  $$('[data-peak-index]').forEach(b => b.onclick = () => {
    let p = activePeaks[Number(b.dataset.peakIndex)];
    $$('[data-peak-index]').forEach(x => x.classList.remove('selected'));
    b.classList.add('selected');
    $('#peakInfo').textContent = `${p.type || 'Photon'} de ${p.energyKeV} keV — probabilité d'émission ${p.yieldPercent} %.`;
  });

  $('#peakInfo').textContent = activePeaks.length
    ? `Sélectionner une raie. Raie principale : ${n.mainGammaLine.displayText}.`
    : 'Aucune donnée spectrale disponible.';

  drawSpectrum();
}
function drawSpectrum(){let c=$('#spectrumCanvas');if (!c || !spectrumSelected) return;let r=c.getBoundingClientRect();if(!r.width)return;let d=window.devicePixelRatio||1;c.width=r.width*d;c.height=230*d;let x=c.getContext('2d');x.scale(d,d);let w=r.width,h=230,L=34,R=10,T=12,B=28,peaks=activePeaks||[];let maxE=Math.max(200,...peaks.map(p=>p.energyKeV))*1.12;let ymax=Math.max(1,...peaks.map(p=>p.yieldPercent));x.clearRect(0,0,w,h);x.font='10px system-ui';x.strokeStyle='#e2eaf1';x.fillStyle='#75879a';for(let i=0;i<=4;i++){let xx=L+(w-L-R)*i/4;x.beginPath();x.moveTo(xx,T);x.lineTo(xx,h-B);x.stroke();x.fillText(Math.round(maxE*i/4),xx-8,h-8)}for(let i=0;i<=3;i++){let yy=T+(h-T-B)*i/3;x.beginPath();x.moveTo(L,yy);x.lineTo(w-R,yy);x.stroke()}let pts=[];for(let e=0;e<=maxE;e+=maxE/500){let v=.01;for(let p of peaks){let sig=Math.max(1.3,p.energyKeV*.008);v+=p.yieldPercent*Math.exp(-.5*((e-p.energyKeV)/sig)**2)}pts.push([L+(w-L-R)*e/maxE,h-B-v/ymax*(h-T-B)*.82])}x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.lineTo(w-R,h-B);x.lineTo(L,h-B);x.closePath();x.fillStyle='rgba(0,111,160,.12)';x.fill();x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.strokeStyle='#087da9';x.lineWidth=2;x.stroke();peaks.forEach(p=>{let xx=L+(w-L-R)*p.energyKeV/maxE,yy=h-B-p.yieldPercent/ymax*(h-T-B)*.82;x.beginPath();x.arc(xx,yy,3.2,0,Math.PI*2);x.fillStyle='#ee947b';x.fill()});x.fillStyle='#53677a';x.fillText('Énergie (keV)',w/2-34,h-1);}
function updateDecay(){if(!$('#decayNuclide'))return;let t=Math.max(0,Number($('#daysInput').value)||0),a0=Math.max(0,Number($('#initialActivity').value)||0),T=Number($('#decayNuclide').value)||1,ratio=Math.pow(2,-t/T),a=a0*ratio;$('#daysRange').value=Math.min(100,t);$('#daysOutput').textContent=`${fmt(t)} jours`;$('#remainingActivity').textContent=fmt(a);$('#remainingUnit').textContent=$('#activityUnit').value;$('#decayProgress').style.width=`${ratio*100}%`;$('#remainingPercent').textContent=`${fmt(ratio*100,2)} % de l'activité initiale`;}
['daysInput','initialActivity','activityUnit','decayNuclide'].forEach(id=>$('#'+id)?.addEventListener('input',updateDecay));$('#daysRange')?.addEventListener('input',e=>{$('#daysInput').value=e.target.value;updateDecay()});
$('#compareBtn')?.addEventListener('click',()=>{$('#compareInfo').hidden=!$('#compareInfo').hidden});
let deferredPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('#installBtn').hidden=false});$('#installBtn').addEventListener('click',async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$('#installBtn').hidden=true});window.addEventListener('resize',()=>{if($('#spectraView').classList.contains('active'))drawSpectrum()});if('serviceWorker'in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.error));
loadDatabase().catch(e=>{$('#nuclideList').innerHTML='<div class="empty">Base de données indisponible.</div>';console.error(e)});
