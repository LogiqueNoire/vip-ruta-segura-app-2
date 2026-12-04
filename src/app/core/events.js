
/* =========================================================
   Eventos
   ========================================================= */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  let calendarClosed = false;
  if (F.calendarOpen && !e.target.closest('.date-picker-field')) {
    F.calendarOpen = false; calendarClosed = true;
  }
  if (!el || el.disabled){ if (calendarClosed) render(true); return; }
  const fn = ACT[el.dataset.act]; if (!fn) return;
  e.preventDefault(); fn(el.dataset.arg, el, e);
});
document.addEventListener('input', e => {
  const el = e.target; const k = el.dataset && el.dataset.f; if (!k) return;
  let v = el.value;
  if (['phone','otp','dni','ephone','yape','plin','profilePhone','profileEmergPhone','profileEmailCode'].indexOf(k) >= 0){ v = v.replace(/\D/g,''); if (v !== el.value) el.value = v; }
  if (k === 'opno'){ v = v.replace(/[^A-Za-z0-9-]/g,''); if (v !== el.value) el.value = v; }
  F[k] = v;
  const s = cur().s;
  if (s === 'reg'){ const b = document.getElementById('btn-next'); if (b) b.disabled = !regStepValid(); }
  if (s === 'p_pay'){ const b = document.getElementById('btn-pay'); if (b) b.disabled = !payValid(); }
});
function readImg(file, max){
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, max/Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width*k); c.height = Math.round(im.height*k); c.getContext('2d').drawImage(im,0,0,c.width,c.height); res(c.toDataURL('image/jpeg',.82)); }; im.onerror = rej; im.src = fr.result; };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
}
function readPdf(file){ return new Promise((res, rej) => { if (file.size > 3.5*1024*1024) return rej(new Error('El PDF pesa más de 3,5 MB. Sube una foto o un PDF más liviano.')); const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(file); }); }
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset && el.dataset.f === 'liccat'){ F.liccat = el.value; return; }
  if (el.dataset && el.dataset.file){
    const f = el.files && el.files[0]; if (!f) return; const key = el.dataset.file; el.value = '';
    await once(async () => {
      let url;
      try{ url = f.type === 'application/pdf' ? await readPdf(f) : await readImg(f, key === 'selfie' ? 720 : 1280); }
      catch(err){ return toast(esc(err && err.message ? err.message : 'No pudimos leer ese archivo. Prueba con otra foto.'),'bad'); }
      if (key === 'capture'){ F.capture = url; render(true); return toast('Captura lista.'); }
      toast('Subiendo…','gold');
      const r = await POST('/me/files', { kind:key, data:url }); ME = r.me; render(true); toast('Archivo guardado.');
    });
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && F.calendarOpen){ F.calendarOpen = false; render(true); return; }
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'Enter' && (e.target.tagName === 'INPUT' || e.target === document.body)){ const s = cur().s; if (s === 'reg'){ e.preventDefault(); ACT.regNext(); } else if (s === 'login'){ e.preventDefault(); ACT.doLogin(); } else if (s === 'a_users'){ e.preventDefault(); ACT.usersSearch(); } }
});
let tx0 = null;
document.addEventListener('touchstart', e => { tx0 = cur().s === 'onb' ? e.touches[0].clientX : null; }, { passive:true });
document.addEventListener('touchend', e => { if (tx0 == null) return; const dx = e.changedTouches[0].clientX - tx0; tx0 = null; if (Math.abs(dx) < 50) return; if (dx < 0) ACT.onbNext(); else if ((F.slide||0) > 0){ F.slide--; render(); } }, { passive:true });

/* =========================================================
   Relojes: cuenta regresiva, actualización automática y mapa en vivo
   ========================================================= */
const POLL = { p_home:15000, p_ticket:5000, p_live:5000, d_home:6000, d_manifest:5000, d_live:5000, a_home:15000, a_review:15000, a_ops:8000 };
const isTyping = () => { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && app.contains(a)); };
function refreshLiveDOM(){
  const t = F.liveTrip ? trip(F.liveTrip) : null; if (!t || ['p_live','d_live'].indexOf(cur().s) < 0) return;
  const L = liveOf(t); const m = document.getElementById('map'); if (!m) return;
  m.innerHTML = mapSVG(t, !!F.follow);
  const set = (id, h) => { const el = document.getElementById(id); if (el) el.innerHTML = h; };
  const has = L.has || L.done;
  set('lv-spd', speedNow(t)+'<em>km/h</em>'); set('lv-km', (has ? Math.round((1-L.p)*ROUTE_KM) : '—')+'<em>km</em>'); set('lv-rem', has ? durTxt((1-L.p)*TRIP_MIN) : '—');
  if (L.run) set('lv-status', L.has ? (L.stale ? 'Sin señal del GPS hace '+Math.round((Date.now()-new Date(L.at))/60000)+' min' : 'En ruta · próximo punto: '+nextTown(t)) : 'Esperando la primera ubicación del conductor…');
  const bar = document.getElementById('lv-bar'); if (bar) bar.style.width = (L.p*100).toFixed(1)+'%';
}
let tick = 0, expiredWarned = false;
setInterval(() => {
  tick++;
  const c = cur();
  if (hold.until && hold.seats.length){
    if (Date.now() > hold.until + 800){
      if (!expiredWarned && (c.s === 'p_seats' || c.s === 'p_pay')){ expiredWarned = true; toast('Se acabó el tiempo de reserva. Vuelve a elegir tu asiento.','bad'); hold.seats = []; hold.until = 0; silentRefresh(c, true); }
    } else expiredWarned = false;
  }
  document.querySelectorAll('[data-hold]').forEach(el => { el.textContent = mmss(hold.until - Date.now()); });
  document.querySelectorAll('[data-dep]').forEach(el => { el.textContent = untilTxt(Number(el.dataset.dep) - nowSim().getTime()); });
  if (c.s === 'd_manifest'){ const wb = document.getElementById('waitbox'); const t = trip(F.mtrip); if (wb && t) wb.innerHTML = waitHTML(t); }
  if (tick % 2 === 0) refreshLiveDOM();
  const iv = POLL[c.s];
  if (iv && c.loaded && !document.hidden && Date.now() - (c.lastPoll || 0) >= iv && !isTyping()){ c.lastPoll = Date.now(); silentRefresh(c); }
}, 1000);

/* Red de seguridad: un fallo que ninguna pantalla manejó también se avisa con un toast. */
let lastErrToast = 0;
function unexpected(msg){ const n = Date.now(); if (n - lastErrToast < 4000) return; lastErrToast = n; toast(esc(msg || 'Algo salió mal. Inténtalo otra vez.'),'bad'); }
window.addEventListener('unhandledrejection', e => { const r = e.reason; if (r && r.status === 401 && ME) return fail(r); unexpected(r && (r.status || r.offline) ? r.message : null); });
window.addEventListener('error', e => { if (!e.message || /ResizeObserver|Script error/i.test(e.message)) return; unexpected(); });

/* =========================================================
   Arranque: sesión del servidor, pantalla de bienvenida
   ========================================================= */
stack = [{ s:'splash' }]; render();
(async () => {
  const googleResult = new URLSearchParams(location.search).get('google');
  if (googleResult === 'unavailable' || googleResult === 'error') { F.googleUnavailable = googleResult === 'unavailable'; F.googleError = googleResult === 'error'; S.seenOnb = true; history.replaceState(null,'',location.pathname); }
  const t0 = Date.now(); let r = null, bootErr = null;
  try{ r = await GET('/me'); }catch(e){ bootErr = e; }
  ME = r && r.me ? r.me : null;

  if (ME){
    if (ME.isAdmin) S.role = 'admin';
    else if (S.role === 'admin' || !S.role || (S.role === 'conductor' && !ME.driver)) S.role = ME.driver && !S.role ? null : 'pasajero';
    save();
    stack = [{ s: S.role ? homeOf(S.role) : 'welcome' }];
  } else {
    stack = [{ s: googleResult ? 'login' : (S.seenOnb ? 'welcome' : 'onb') }];
    if (r && r.blocked !== undefined) setTimeout(() => toast('Tu cuenta está bloqueada. Contacta a la central VIP.'+(r.blocked ? ' Motivo: '+esc(r.blocked) : ''),'bad'), 300);
  }
  render();
  if (bootErr) setTimeout(() => toast('No pudimos conectar con el servidor. '+esc(bootErr.message),'bad'), 300);
})();
})();
