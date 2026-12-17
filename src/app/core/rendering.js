/* =========================================================
   Navegación y render (cada pantalla pide sus datos al servidor)
   ========================================================= */
function cur(){ return stack[stack.length-1] || { s:'welcome', p:{} }; }
function allowed(s){
  if (s.indexOf('p_') === 0) return !!ME && !ME.isAdmin;
  if (s.indexOf('d_') === 0) return !!(ME && ME.driver);
  if (s.indexOf('a_') === 0) return !!(ME && ME.isAdmin);
  if (s === 'verif' || s === 'ready') return !!ME;
  return true;
}
const isTab = s => TABS.indexOf(s) >= 0;
const loadingHTML = s => '<main class="scr"><div class="proc"><div class="spin"></div><p class="muted">Cargando…</p></div></main>'+(isTab(s) ? navBar(s) : '');
const errorHTML = c => top('Algo salió mal', { back:stack.length > 1 })+'<main class="scr"><div class="empty">'+ic('wifi',40)+'<h3 class="h-sec">No pudimos cargar esta pantalla</h3><p>'+esc(c.err)+'</p><button class="btn sm" data-act="retry">Reintentar</button></div></main>'+(isTab(c.s) ? navBar(c.s) : '');
function render(keepScroll){
  const c = cur(); const prev = app.querySelector('.scr'); const st = keepScroll && prev ? prev.scrollTop : 0;
  phone.classList.toggle('verification-screen', c.s === 'verif');
  if (advisorFab) advisorFab.hidden = false;
  if (!allowed(c.s)){ const r = ME ? (ME.isAdmin ? 'admin' : (S.role === 'conductor' && ME.driver ? 'conductor' : 'pasajero')) : null; stack = [{ s: r ? homeOf(r) : 'welcome' }]; return render(); }
  if (LOAD[c.s] && !c.loaded){
    if (!c.loading){ c.loading = true; runLoad(c); }
    app.innerHTML = loadingHTML(c.s); return;
  }
  let html;
  try {
    html = c.err && LOAD[c.s] && !c.ok ? errorHTML(c) : SCREENS[c.s](c.p || {}) + (isTab(c.s) ? navBar(c.s) : '');
  } catch(renderErr) {
    console.error('[render]', c.s, renderErr);
    if (F.vopen) { F.vopen = null; try { html = SCREENS[c.s](c.p || {}) + (isTab(c.s) ? navBar(c.s) : ''); } catch(e2) { html = errorHTML({ err: renderErr.message }); } }
    else { html = errorHTML({ err: renderErr.message }); }
  }
  app.innerHTML = html;
  const header = app.querySelector(':scope > .top'); if (header){ header.classList.toggle('live-header',c.s === 'p_live' || c.s === 'd_live'); header.classList.toggle('profile-header',c.s === 'p_profile' || c.s === 'd_profile'); }
  const sc = app.querySelector('.scr'); if (sc){ sc.classList.toggle('live-screen',c.s === 'p_live' || c.s === 'd_live'); sc.scrollTop = st; }
  if (AFTER[c.s]) AFTER[c.s](c.p || {});
  applyTexts(app); renderEditUI();
  renderSide();
}
async function runLoad(c){
  try{ c.sig = JSON.stringify(await LOAD[c.s](c.p || {})); c.err = null; c.ok = true; if (c.k) VCACHE[c.k] = { ok:true, sig:c.sig }; }
  catch(e){ if (e.status === 401){ c.loading = false; return fail(e); } c.err = e.message; if (cur() === c) toast(esc(e.message),'bad'); }
  c.loading = false; c.loaded = true; c.lastPoll = Date.now();
  if (cur() === c) render();
}
let pollWarned = false;   // un solo aviso mientras dure la falla; se rearma cuando vuelve a funcionar
async function silentRefresh(c, force){
  if (!c || !LOAD[c.s] || c.loading || c.refreshing) return;
  c.refreshing = true;
  try{
    const sig = JSON.stringify(await LOAD[c.s](c.p || {})); c.err = null; c.ok = true; pollWarned = false;
    if (cur() === c && (force || sig !== c.sig)){ c.sig = sig; render(true); } else c.sig = sig;
  }catch(e){ if (e.status === 401) fail(e); else if (!pollWarned && cur() === c){ pollWarned = true; toast(esc(e.message),'bad'); } }
  finally{ c.refreshing = false; c.lastPoll = Date.now(); }
}
const refreshCur = () => silentRefresh(cur(), true);
function reload(){ const c = cur(); c.loaded = false; c.loading = false; c.ok = false; render(); }
const VCACHE = {};   // vistas ya cargadas: al volver se muestran al toque y se refrescan por detrás
function mk(s, p){ p = p || {}; const k = s+'|'+JSON.stringify(p); const h = VCACHE[k]; const e = { s, p, k };
  if (h && h.ok && LOAD[s]){ e.loaded = true; e.ok = true; e.sig = h.sig; e.lastPoll = 0; e.stale = true; } return e; }
function show(){ const c = cur(); render(); if (c.stale){ c.stale = false; silentRefresh(c, true); } }
function go(s, p){ stack.push(mk(s, p)); show(); }
function tabTo(s){ stack = [mk(s, {})]; show(); }

/* ---------- avisos y hojas */
let toastT = null;
function toast(msg, kind){
  const old = phone.querySelector('.toast'); if (old) old.remove();
  const el = document.createElement('div'); el.className = 'toast '+(kind||'ok'); el.setAttribute('role','status');
  el.innerHTML = ic(kind==='bad'?'alert':kind==='gold'?'info':'check',20)+'<span>'+msg+'</span>';
  if (!app.querySelector('.nav') && !app.querySelector('.bar')) el.style.bottom = '20px';
  applyTexts(el); phone.appendChild(el); clearTimeout(toastT); toastT = setTimeout(() => el.remove(), kind === 'bad' ? 5200 : 3600);
}
function sheet(html){ closeSheet(); const bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>'+html+'</div>'; bg.addEventListener('click', e => { if (e.target === bg) closeSheet(); }); if (!bg.querySelector('.txed')) applyTexts(bg); phone.appendChild(bg); const f = bg.querySelector('button,a,input,textarea'); if (f) f.focus(); }
function closeSheet(){ stopScan(); const s = phone.querySelector('.sheet-bg'); if (s) s.remove(); }
function confirmSheet(title, text, okLabel, onOk, danger){
  sheet('<h3>'+title+'</h3><p style="color:var(--ink2)">'+text+'</p><div class="actions2"><button class="btn line" data-act="closeSheet">Cancelar</button><button class="btn '+(danger?'red':'dark')+'" id="cs-ok">'+okLabel+'</button></div>');
  document.getElementById('cs-ok').addEventListener('click', () => { closeSheet(); onOk(); });
}
// Hoja con un cuadro de texto (motivo de rechazo, bloqueo, etc.)
function reasonSheet(title, text, okLabel, onOk){
  sheet('<h3>'+title+'</h3><p style="color:var(--ink2);font-size:14px">'+text+'</p><div class="fld"><textarea id="f-reason" rows="3" maxlength="160" placeholder="Escribe el motivo"></textarea></div><div class="actions2"><button class="btn line" data-act="closeSheet">Cancelar</button><button class="btn red" id="rs-ok">'+okLabel+'</button></div>');
  document.getElementById('rs-ok').addEventListener('click', () => { const v = document.getElementById('f-reason').value.trim(); if (v.length < 3) return toast('Escribe el motivo.','bad'); closeSheet(); onOk(v); });
}
function copyText(txt, okMsg){
  if (navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt).then(() => toast(okMsg || 'Mensaje copiado. Pégalo en WhatsApp o SMS.'), () => fallbackCopy(txt)); }
  else fallbackCopy(txt);
}
function fallbackCopy(txt){ const box = phone.querySelector('.msgbox'); if (box){ const r = document.createRange(); r.selectNodeContents(box); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); toast('Texto seleccionado. Cópialo manualmente.','gold'); } else toast('Cópialo manualmente: '+esc(txt),'gold'); }

/* ---------- ubicación del celular (para compartir y SOS) */
function tryGeo(){ if (!navigator.geolocation) return; try{ navigator.geolocation.getCurrentPosition(p => { GEO = { lat:p.coords.latitude, lon:p.coords.longitude, acc:p.coords.accuracy, t:Date.now() }; }, () => {}, { enableHighAccuracy:true, timeout:8000, maximumAge:30000 }); }catch(e){} }
function curPos(t){
  if (GEO && Date.now() - GEO.t < 120000) return { lat:GEO.lat, lon:GEO.lon, src:'del GPS de tu celular' };
  const l = DB_.live[t.id]; if (l && l.lat != null) return { lat:l.lat, lon:l.lon, src:'del GPS de la unidad' };
  const o = t.from === 'tru' ? ROUTE[0] : ROUTE[ROUTE.length-1]; return { lat:o.lat, lon:o.lon, src:'de la oficina de salida (aún no hay GPS)' };
}
function shareMsg(t){
  const d = driverFor(t), L = liveOf(t), pos = curPos(t);
  const url = 'https://www.google.com/maps?q='+pos.lat.toFixed(5)+','+pos.lon.toFixed(5);
  const eta = L.run && L.has ? addMin(pad(new Date().getHours())+':'+pad(new Date().getMinutes()), Math.round((1-L.p)*TRIP_MIN)) : addMin(t.time, TRIP_MIN);
  return 'Hola, estoy viajando con VIP Ruta Segura de '+OFF[t.from].city+' a '+OFF[t.to].city+'.\nUnidad: '+d.model+', placa '+d.plate+'.\nConductor: '+d.name+(d.verified?' (verificado)':'')+'.\nSalida '+t.time+', llegada aprox. '+eta+'.\nMi ubicación ahora: '+url;
}

/* ---------- escáner de QR (cámara del conductor) */
const SCANR = { stream:null, timer:null, busy:false };
function stopScan(){ if (SCANR.timer){ clearInterval(SCANR.timer); SCANR.timer = null; } if (SCANR.stream){ SCANR.stream.getTracks().forEach(t => t.stop()); SCANR.stream = null; } SCANR.busy = false; }
async function startScan(tid){
  const msg = document.getElementById('scanmsg'), vid = document.getElementById('scanv');
  const say = (m, bad) => { const e = document.getElementById('scanmsg'); if (e){ e.textContent = m; e.className = 'hint'+(bad?' err':''); } };
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return say('Este navegador no abre la cámara. Escribe el código del boleto abajo.', true);
  try{ SCANR.stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ ideal:'environment' } }, audio:false }); }
  catch(e){ return say('No pudimos abrir la cámara. Da permiso al navegador o escribe el código abajo.', true); }
  if (!vid || !document.getElementById('scanv')){ stopScan(); return; }
  vid.srcObject = SCANR.stream; try{ await vid.play(); }catch(e){}
  const det = ('BarcodeDetector' in window) ? new window.BarcodeDetector({ formats:['qr_code'] }) : null;
  const cv = document.createElement('canvas'); const cx = cv.getContext('2d', { willReadFrequently:true });
  say('Apunta al QR del boleto…');
  SCANR.timer = setInterval(async () => {
    if (SCANR.busy || !vid.videoWidth) return;
    let text = null;
    try{
      if (det){ const r = await det.detect(vid); if (r && r.length) text = r[0].rawValue; }
      else if (window.jsQR){ cv.width = vid.videoWidth; cv.height = vid.videoHeight; cx.drawImage(vid, 0, 0); const im = cx.getImageData(0, 0, cv.width, cv.height); const q = window.jsQR(im.data, im.width, im.height); if (q) text = q.data; }
    }catch(e){}
    if (text){ SCANR.busy = true; await boardByCode(tid, text); setTimeout(() => { SCANR.busy = false; }, 2500); }
  }, 350);
}
async function boardByCode(tid, text){
  const say = (m, bad) => { const e = document.getElementById('scanmsg'); if (e){ e.textContent = m; e.className = 'hint'+(bad?' err':''); } };
  try{
    const r = await POST('/trips/'+encodeURIComponent(tid)+'/board', { code:text });
    say((r.already ? 'Ya había abordado: ' : 'Abordó: ')+r.name+' · asiento '+r.seats.join(', ')+'.');
    toast((r.already ? 'Ya estaba a bordo: ' : 'Abordó: ')+esc(firstName(r.name))+' · asiento '+r.seats.join(', ')+'.');
    silentRefresh(cur(), true);
  }catch(e){ say(e.message, true); toast(esc(e.message),'bad'); }
}
