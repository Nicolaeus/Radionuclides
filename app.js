let db = { nuclides: [] };
let selected = null;
let spectrumSelected = null;
let activePeaks = [];
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const fmt = (v, d = 3) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const missing = 'Donnée non renseignée.';
const val = v => v == null || v === '' ? missing : esc(v);
const items = (arr, render = x => `<li>${val(x)}</li>`) => Array.isArray(arr) && arr.length ? `<ul>${arr.map(render).join('')}</ul>` : `<p class="muted">${missing}</p>`;
const section = (title, html) => `<section class="panel"><h2>${title}</h2>${html}</section>`;
async function loadDatabase() {
  const response = await fetch('./data/index.json');
  if (!response.ok) throw new Error('Index des radionucléides indisponible');
  const index = await response.json();
  if (!Array.isArray(index.files)) throw new Error('Format invalide : data/index.json doit contenir files[].');
  const nuclides = await Promise.all(index.files.map(async file => {
    if (typeof file !== 'string' || file.includes('..') || file.includes('/') || file.includes('\\')) throw new Error(`Nom de fiche invalide : ${file}`);
    const r = await fetch(`./data/${file}`);
    if (!r.ok) throw new Error(`Fiche indisponible : ${file}`);
    const n = await r.json();
    if (!n.id || !n.name || !Number.isFinite(n.physicalHalfLifeDays)) throw new Error(`Fiche invalide : ${file}`);
    return n;
  }));
  db = { nuclides };
  renderList(); populateDecay(); renderModules();
}
function showView(name) { $$('.view').forEach(v => v.classList.toggle('active', v.id === name + 'View')); $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === name)); window.scrollTo({top:0,behavior:'smooth'}); if (name === 'spectra') drawSpectrum(); }
$$('[data-view]').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
// Vues rendues dynamiquement : déléguer les clics pour que le retour reste actif après leur remplacement.
document.addEventListener('click', e => {
  const button = e.target.closest('#spectraView [data-view="home"]');
  if (button) showView('home');
});
function risk(n) { const g = n.dangerosite ?? n.riskGroup; return g ? `Groupe de risque ${g}${n.riskLabel ? ` · ${n.riskLabel}` : ''}` : (n.riskLabel || 'Groupe de risque non attribué'); }
function riskStyle(n) { const color = n.couleurDangerosite; return color ? ` style="background:${esc(color)};color:${(n.dangerosite ?? n.riskGroup) === 3 ? '#3b3210' : '#fff'}"` : ''; }
function tile(n) { return `<span class="element-tile"${riskStyle(n)}><small>${val(n.massNumber)}</small><b>${val(n.symbol)}</b></span>`; }
function renderList(filter = '') {
  const arr = db.nuclides.filter(n => `${n.name} ${n.symbol} ${n.massNumber}`.toLowerCase().includes(filter.toLowerCase()));
  $('#nuclideList').innerHTML = arr.map(n => `<button class="nuclide-card" data-nuclide="${esc(n.id)}">${tile(n)}<span class="nuclide-meta"><b>${val(n.name)}</b><small>${(n.emissions||[]).map(esc).join(' · ')} · T½ ${val(n.physicalHalfLifeSourceValue)}</small><span class="risk-tag"${riskStyle(n)}>${risk(n)}</span></span><span class="card-arrow">›</span></button>`).join('') || '<div class="empty">Aucun radionucléide trouvé.</div>';
  $$('[data-nuclide]').forEach(b => b.onclick = () => openNuclide(b.dataset.nuclide)); $('.count').textContent = `${arr.length} fiche${arr.length > 1 ? 's' : ''}`;
}
$('#searchInput').addEventListener('input', e => renderList(e.target.value));
function openNuclide(id) {
  selected = db.nuclides.find(n => n.id === id); if (!selected) return;
  const n = selected, rp = n.radiophysics || {}, gamma = rp.gammaX || [], usage = n.medicalUse?.indication || n.medicalUse?.description;
  let out = `<div class="detail-hero" style="--nuclide-accent:${esc(n.couleurDangerosite || '#78BCE8')}"><div class="detail-title">${tile(n)}<div><h1>${val(n.name)}</h1><p>${(n.emissions||[]).map(esc).join(' · ')}</p><span class="risk-tag"${riskStyle(n)}>${risk(n)}</span></div></div><div class="detail-stats"><div class="detail-stat"><small>Période physique</small><b>${val(n.physicalHalfLifeSourceValue)}</b></div><div class="detail-stat"><small>Raie gamma principale</small><b>${n.mainGammaLine ? `${val(n.mainGammaLine.energyKeV)} keV` : missing}</b></div><div class="detail-stat"><small>Émission principale</small><b>${val(n.mainGammaLine?.displayText)}</b></div><div class="detail-stat"><small>Usage</small><b>${val(usage)}</b></div></div></div>`;
  if (n.medicalUse) out += section('Contexte médical', `<p>${val(n.medicalUse.description)}</p>${items(n.medicalUse.radiopharmaceuticals, x=>`<li><b>${val(x.name)}</b> ${x.brand?`(${val(x.brand)})`:''} — ${val(x.indication)}</li>`)}<p><b>Administration :</b> ${val(n.medicalUse.administration)}</p><p><b>Activité :</b> ${val(n.medicalUse.usualInjectedActivity)}</p><p><b>Période effective :</b> ${(n.medicalUse.effectiveHalfLife||[]).map(x=>`${esc(x.vector)} : ${esc(x.value)}`).join(' ; ')||missing}</p><p><b>Élimination :</b> ${val(n.medicalUse.elimination)}</p>`);
  if (n.general) out += section('Généralités et production', `<p>${val(n.general.description)}</p>${(n.general.production||[]).map(x=>`<h3>${val(x.type)} — ${val(x.reaction)}</h3><p>${val(x.description)}</p><p class="fineprint">${val(x.impurities)}</p>`).join('')}`);
  out += section('Émissions principales', `<h3>Photons X et gamma</h3>${emissionTable(gamma)}${rp.betaEmax?.length?`<h3>Électrons</h3>${emissionTable(rp.betaEmax)}`:''}${rp.electrons?.length?`<h3>Électrons de conversion</h3>${emissionTable(rp.electrons)}`:''}<p>${val(rp.auger)}</p><p class="fineprint">${val(rp.sourceComparisonNote)}</p>${rp.lu177m?`<h3>Émission associée documentée</h3><p>${val(rp.lu177m.sourceText)} Période physique : ${val(rp.lu177m.physicalHalfLifeDays)} jours.</p>`:''}<p class="fineprint">${val(rp.emissionTableScope)}</p><p>${val(rp.decayChain)}</p>`);
  if(n.dosimetry) out += section('Dosimétrie', `<h3>Exposition externe</h3><p>${val(n.dosimetry.externalExposure?.basis)}</p>${n.dosimetry.externalExposure?.pointSourcePerMBq ? `<div class="data-table">${n.dosimetry.externalExposure.pointSourcePerMBq.map(x=>`<div><span>${val(x.quantity)}</span><b>10 cm : ${fmt(x['10cm'])} · 30 cm : ${fmt(x['30cm'])} · 1 m : ${fmt(x['100cm'])} µSv/h/MBq</b></div>`).join('')}</div>` : `<p>${missing}</p>`}<p>${val(n.dosimetry.externalExposure?.contaminationSkin)}</p><h3>Exposition interne</h3>${items(n.dosimetry.internalExposure, x=>`<li>${val(x.form)} — inhalation : ${val(x.inhalationEffectiveDose_uSvPerBq)} µSv/Bq, ingestion : ${val(x.ingestionEffectiveDose_uSvPerBq)} µSv/Bq</li>`)}<h3>Dosimétrie patient</h3><p>${val(n.dosimetry.patientDosimetry)}</p>`);
  if(n.detection) out += section('Détection et mesures', items(n.detection, x=>`<li><h3>${val(x.purpose)}</h3><b>${val(x.instrument)}</b><p>${val(x.recommendation)}</p>${items(x.precautions)}</li>`));
  const p=n.protection||{}, sh=n.shielding; if(n.protection||sh||n.ppe) out += section('Mesures de radioprotection', `${items(p.external, x=>`<li><b>${val(x.measure)}</b> — ${val(x.detail)}</li>`)}<h3>Écrans</h3>${p.shielding?items(p.shielding,x=>`<li>${val(x.goal||x.material)} — ${x.material?`${val(x.material)} ${val(x.thickness)}`:`Plomb ${val(x.leadMm)} mm · Acier ${val(x.steelMm)} mm`}</li>`):sh?.materials?items(sh.materials,x=>`<li>${val(x.material)} ${val(x.thickness)}</li>`):`<p>${missing}</p>`}<p>${val(p.electronShielding)}</p><h3>Prévention de l'exposition interne</h3>${items(p.internal || [n.ppe?.recommendation,n.ppe?.respiratoryProtection,n.ppe?.gloves,...(n.ppe?.afterHandling||[])].filter(Boolean))}<p class="fineprint">${val(p.important||sh?.leadApronNote)}</p><p class="fineprint">${val(p.notes)}</p>`);
  if(n.waste) out += section('Effluents et déchets', `<p><b>Déchets concernés :</b> ${val(n.waste.likelyItemsNote)}</p>${items(n.waste.securization)}<p>${val(n.waste.storage)}</p><p>${val(n.waste.releaseCriterion)}</p><p>${val(n.waste.measurementConditions)}</p><p class="fineprint">${val(n.waste.regulatoryCaution||n.waste.instrumentWarning)}</p>`);
  if(n.sources||n.sourceNotes) out += section('Sources documentaires', `<ol>${(n.sources||[]).map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${val(s.name)}</a></li>`).join('')}</ol>${(n.sourceNotes||[]).map(x=>`<p class="fineprint">${val(x.text)}</p>`).join('')}`);
  out += section('Accès rapides', `<div class="tool-grid"><button class="tool-card" data-view="decay"><b>Décroissance</b></button><button class="tool-card" data-view="protection"><b>Radioprotection</b></button><button class="tool-card" data-view="waste"><b>Déchets</b></button></div>`);
  $('#nuclideDetail').innerHTML=out; $$('[data-view]').filter(b=>$('#nuclideDetail').contains(b)).forEach(b=>b.onclick=()=>showView(b.dataset.view)); showView('nuclide'); populateDecay(); renderModules();
}
function emissionTable(arr){return arr?.length?`<div class="data-table">${arr.map(x=>`<div><span>${val(x.type||'Émission')} · ${val(x.energyKeV)} keV</span><b>${val(x.yieldPercent)} %</b></div>`).join('')}</div>`:`<p>Aucune donnée d’émission documentée.</p>`}
function populateDecay(){const s=$('#decayNuclide');s.innerHTML=db.nuclides.map(n=>`<option value="${esc(n.id)}">${val(n.name)} — ${val(n.physicalHalfLifeSourceValue)}</option>`).join(''); if(selected)s.value=selected.id; updateDecay();}
function renderModules(){
  const spectrum=$('#spectraView');
  spectrum.innerHTML=`<button class="back-link" data-view="home">← Accueil</button><p class="eyebrow">OUTIL SCIENTIFIQUE</p><h1>Spectrométrie <em>gamma</em></h1><p class="muted">${spectrumSelected?`Raies documentées pour ${esc(spectrumSelected.name)}.`:'Sélectionnez une fiche pour consulter son spectre.'}</p><div class="panel"><div class="panel-head"><div><span class="eyebrow">SIGNATURE SPECTRALE</span><h2 id="spectrumTitle">${spectrumSelected?esc(spectrumSelected.name):'Aucun radionucléide sélectionné'}</h2></div></div><select id="spectrumNuclide"><option value="">Sélectionner un radionucléide</option>${db.nuclides.map(n=>`<option value="${esc(n.id)}" ${spectrumSelected?.id===n.id?'selected':''}>${esc(n.name)}</option>`).join('')}</select><p class="muted" id="spectrumNote">${spectrumSelected?esc(spectrumSelected.spectra?.dataType||''):'Sélectionnez un radionucléide pour afficher ses données.'}</p><div class="spectrum-wrap"><canvas id="spectrumCanvas" aria-label="Spectre du radionucléide sélectionné"></canvas></div><div class="peak-list" id="peakList"></div><p class="peak-info" id="peakInfo">${spectrumSelected?'Sélectionner une raie.':'En attente de sélection d’un radionucléide.'}</p></div><div id="sourceSpectraPanel"></div>`;
  $('#spectrumNuclide').onchange=e=>{spectrumSelected=db.nuclides.find(n=>n.id===e.target.value)||null; renderModules();};
  if(spectrumSelected){activePeaks=spectrumSelected.spectra?.peaks||spectrumSelected.radiophysics?.gammaX||[];$('#peakList').innerHTML=activePeaks.map((p,i)=>`<button data-peak-index="${i}"><b>${val(p.energyKeV)} keV</b><small>${val(p.type||'Photon')} · ${val(p.yieldPercent)}%</small></button>`).join('');$$('[data-peak-index]').forEach(b=>b.onclick=()=>$('#peakInfo').textContent=`${activePeaks[Number(b.dataset.peakIndex)].type||'Photon'} de ${activePeaks[Number(b.dataset.peakIndex)].energyKeV} keV — probabilité d'émission ${activePeaks[Number(b.dataset.peakIndex)].yieldPercent} %.`);
    const experimental=Object.values(spectrumSelected.spectra||{}).filter(x=>x&&typeof x==='object'&&x.image);$('#sourceSpectraPanel').innerHTML=experimental.length?section('Spectres expérimentaux documentés',experimental.map(x=>`<figure class="source-spectrum"><img src="${esc(x.image)}" alt="${val(x.caption)}"><figcaption>${val(x.caption)}</figcaption></figure>`).join('')):'';
  } else activePeaks=[];
  renderModuleViews(); drawSpectrum();
}
function renderModuleViews(){const n=selected;
  const det=$('#detectionView');det.innerHTML=`<button class="back-link" data-view="home">← Accueil</button><p class="eyebrow">GUIDE DE MESURE</p><h1>Détection <em>& mesures</em></h1><p class="muted">${n?`Données documentées pour ${esc(n.name)}.`:'Sélectionnez une fiche radionucléide.'}</p>${n?.detection?section('Techniques de mesure',items(n.detection,x=>`<li><h3>${val(x.purpose)}</h3><b>${val(x.instrument)}</b><p>${val(x.recommendation)}</p>${items(x.precautions)}</li>`)):section('Détection',`<p>${n?'Aucune donnée de détection documentée pour cette fiche.':'Sélectionnez un radionucléide pour afficher ses recommandations.'}</p>`)}`;
  const prot=$('#protectionView'),p=n?.protection||{},sh=n?.shielding;prot.innerHTML=`<button class="back-link" data-view="home">← Accueil</button><p class="eyebrow">GUIDE OPÉRATIONNEL</p><h1>Radioprotection</h1><p class="muted">${n?`Mesures documentées pour ${esc(n.name)}.`:'Sélectionnez une fiche radionucléide.'}</p>${n?section('Exposition externe',`${items(p.external,x=>`<li><b>${val(x.measure)}</b> — ${val(x.detail)}</li>`)}<h3>Écrans documentés</h3>${p.shielding?items(p.shielding,x=>`<li>${val(x.goal)} — plomb ${val(x.leadMm)} mm, acier ${val(x.steelMm)} mm</li>`):sh?.materials?items(sh.materials,x=>`<li>${val(x.material)} ${val(x.thickness)}</li>`):`<p>${missing}</p>`}<p>${val(p.electronShielding)}</p><p class="fineprint">${val(p.important||sh?.leadApronNote)}</p>`):section('Protection',`<p>Sélectionnez un radionucléide pour afficher les moyens de protection documentés.</p>`)}${n?section('Prévention de l’exposition interne',items(p.internal||[n.ppe?.recommendation,n.ppe?.respiratoryProtection,n.ppe?.gloves,...(n.ppe?.afterHandling||[])].filter(Boolean))):''}`;
  const w=n?.waste,waste=$('#wasteView');waste.innerHTML=`<button class="back-link" data-view="home">← Accueil</button><p class="eyebrow">GUIDE OPÉRATIONNEL</p><h1>Gestion des <em>déchets</em></h1><p class="muted">${n?`Données documentées pour ${esc(n.name)}.`:'Sélectionnez une fiche radionucléide.'}</p>${w?`<div class="steps"><article><span>01</span><div><h2>Identifier</h2><p>Confirmer le radionucléide sélectionné et les déchets concernés.</p></div></article><article><span>02</span><div><h2>Mettre en sécurité</h2>${items(w.securization)}</div></article><article><span>03</span><div><h2>Entreposer et laisser décroître</h2><p>${val(w.storage)}</p>${Number.isFinite(n.tenHalfLivesDays)?`<p>Repère calculé sur ${val(n.tenHalfLivesDays/n.physicalHalfLifeDays)} périodes : ${fmt(n.tenHalfLivesDays)} jours (demi-vie physique : ${val(n.physicalHalfLifeSourceValue)}).</p>`:''}</div></article><article><span>04</span><div><h2>Contrôler</h2><p>${val(w.measurementConditions)}</p><p>${val(w.instrumentWarning)}</p></div></article><article><span>05</span><div><h2>Orienter</h2><p>${val(w.releaseCriterion)}</p></div></article></div>${w.perimeter?.length?section('Repères de périmètre',items(w.perimeter,x=>`<li><b>${val(x.threshold)}</b> — ${val(x.condition)}</li>`)):''}${w.lu177mWarning&&w.lu177mWarning!=='Sans objet pour l’iode-123.'?`<aside class="warning"><b>Information complémentaire documentée</b><p>${val(w.lu177mWarning)}</p></aside>`:''}${section('Précaution réglementaire',`<p>La durée de décroissance radioactive ne constitue pas à elle seule une autorisation d’élimination ou de rejet.</p><p>${val(w.regulatoryCaution)}</p>`)}`:section('Gestion des déchets',`<p>${n?'Aucune donnée de gestion des déchets documentée pour cette fiche.':'Sélectionnez un radionucléide pour consulter les données de gestion documentées.'}</p>`)}`;
  $$('[data-view]').forEach(b=>{if([det,prot,waste].some(v=>v.contains(b)))b.onclick=()=>showView(b.dataset.view)});
}
function drawSpectrum(){const c=$('#spectrumCanvas');if(!c||!spectrumSelected)return;const r=c.getBoundingClientRect();if(!r.width)return;const d=devicePixelRatio||1;c.width=r.width*d;c.height=230*d;const x=c.getContext('2d');x.scale(d,d);const w=r.width,h=230,L=34,R=10,T=12,B=28,peaks=activePeaks,maxE=Math.max(200,...peaks.map(p=>Number(p.energyKeV)||0))*1.12,ymax=Math.max(1,...peaks.map(p=>Number(p.yieldPercent)||0));x.clearRect(0,0,w,h);x.font='10px system-ui';x.strokeStyle='#e2eaf1';x.fillStyle='#75879a';for(let i=0;i<=4;i++){let xx=L+(w-L-R)*i/4;x.beginPath();x.moveTo(xx,T);x.lineTo(xx,h-B);x.stroke();x.fillText(Math.round(maxE*i/4),xx-8,h-8)}for(let i=0;i<=3;i++){let yy=T+(h-T-B)*i/3;x.beginPath();x.moveTo(L,yy);x.lineTo(w-R,yy);x.stroke()}const pts=[];for(let e=0;e<=maxE;e+=maxE/500){let v=.01;for(const p of peaks){const sig=Math.max(1.3,p.energyKeV*.008);v+=p.yieldPercent*Math.exp(-.5*((e-p.energyKeV)/sig)**2)}pts.push([L+(w-L-R)*e/maxE,h-B-v/ymax*(h-T-B)*.82])}x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.lineTo(w-R,h-B);x.lineTo(L,h-B);x.closePath();x.fillStyle='rgba(0,111,160,.12)';x.fill();x.beginPath();pts.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.strokeStyle='#087da9';x.lineWidth=2;x.stroke();x.fillStyle='#53677a';x.fillText('Énergie (keV)',w/2-34,h-1)}
function updateDecay(){const s=$('#decayNuclide');if(!s||!db.nuclides.length)return;const n=db.nuclides.find(x=>x.id===s.value)||db.nuclides[0],t=Math.max(0,Number($('#daysInput').value)||0),a0=Math.max(0,Number($('#initialActivity').value)||0),T=n.physicalHalfLifeDays,ratio=Math.pow(2,-t/T);$('#daysRange').value=Math.min(100,t);$('#daysOutput').textContent=`${fmt(t)} jours`;$('#remainingActivity').textContent=fmt(a0*ratio);$('#remainingUnit').textContent=$('#activityUnit').value;$('#decayProgress').style.width=`${ratio*100}%`;$('#remainingPercent').textContent=`${fmt(ratio*100,2)} % de l'activité initiale`}
['daysInput','initialActivity','activityUnit','decayNuclide'].forEach(id=>$('#'+id)?.addEventListener('input',updateDecay));$('#decayNuclide')?.addEventListener('change',e=>{selected=db.nuclides.find(n=>n.id===e.target.value)||null;renderModules()});$('#daysRange')?.addEventListener('input',e=>{$('#daysInput').value=e.target.value;updateDecay()});
window.addEventListener('resize',()=>{if($('#spectraView')?.classList.contains('active'))drawSpectrum()});
let deferredPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('#installBtn').hidden=false});$('#installBtn').addEventListener('click',async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$('#installBtn').hidden=true});
if('serviceWorker'in navigator&&location.protocol!=='file:')window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.error));
const updateButton=$('#updateAppBtn'), updateStatus=$('#updateStatus');
updateButton?.addEventListener('click',async()=>{
  if(!('serviceWorker'in navigator)){updateStatus.textContent='Les mises à jour automatiques ne sont pas disponibles dans ce navigateur.';return}
  updateButton.disabled=true;updateStatus.textContent='Recherche d’une nouvelle version…';
  try{
    const registration=await navigator.serviceWorker.getRegistration();
    if(!registration){updateStatus.textContent='Service worker indisponible. Rechargez l’application en ligne.';return}
    await registration.update();
    if(registration.waiting){updateStatus.textContent='Mise à jour trouvée. Installation…';registration.waiting.postMessage({type:'SKIP_WAITING'});return}
    if(registration.installing){updateStatus.textContent='Mise à jour en cours de téléchargement…';registration.installing.addEventListener('statechange',()=>{if(registration.installing?.state==='installed')updateStatus.textContent='Mise à jour prête. Elle sera activée dès que possible.'});return}
    updateStatus.textContent='L’application est déjà à jour.';
  }catch(error){updateStatus.textContent='Échec de la vérification. Vérifiez votre connexion puis réessayez.';console.error(error)}
  finally{updateButton.disabled=false}
});
navigator.serviceWorker?.addEventListener('controllerchange',()=>location.reload());
let detectorDevice=null;
const connectDetector=$('#connectDetectorBtn'), disconnectDetector=$('#disconnectDetectorBtn'), detectorStatus=$('#detectorStatus');
connectDetector?.addEventListener('click',async()=>{
  if(!navigator.usb){detectorStatus.textContent='WebUSB n’est pas disponible dans ce navigateur ou ce contexte.';return}
  try{
    const vendorText=$('#usbVendorId').value.trim(),productText=$('#usbProductId').value.trim();
    const parseUsbId=value=>{const normalized=value.replace(/^0x/i,'');if(!/^[\da-f]{1,4}$/i.test(normalized))return null;return Number.parseInt(normalized,16)};
    const vendorId=parseUsbId(vendorText),productId=productText?parseUsbId(productText):null;
    if(vendorId===null||vendorId===0){detectorStatus.textContent='Saisissez un identifiant vendeur USB valide en hexadécimal (par exemple 0x1234).';return}
    if(productText&&productId===null){detectorStatus.textContent='Identifiant produit invalide. Saisissez une valeur hexadécimale, par exemple 0x5678.';return}
    const filter={vendorId};if(productId!==null)filter.productId=productId;
    detectorDevice=await navigator.usb.requestDevice({filters:[filter]});
    detectorDevice.addEventListener('disconnect',()=>{detectorStatus.textContent='Détecteur déconnecté.';disconnectDetector.hidden=true;detectorDevice=null},{once:true});
    await detectorDevice.open();
    detectorStatus.textContent=`Appareil connecté : ${detectorDevice.productName||'nom non communiqué'} (fabricant : ${detectorDevice.manufacturerName||'non communiqué'}). Aucune mesure n’est lue sans protocole spécifique.`;
    disconnectDetector.hidden=false;
  }catch(error){if(error.name==='NotFoundError')detectorStatus.textContent='Aucun appareil sélectionné.';else{detectorStatus.textContent='Connexion impossible. Vérifiez le câble, les autorisations et la compatibilité du détecteur.';console.error(error)}}
});
disconnectDetector?.addEventListener('click',async()=>{try{if(detectorDevice?.opened)await detectorDevice.close()}finally{detectorDevice=null;disconnectDetector.hidden=true;detectorStatus.textContent='Détecteur déconnecté.'}});
loadDatabase().catch(e=>{$('#nuclideList').innerHTML='<div class="empty">Base de données indisponible.</div>';console.error(e)});
