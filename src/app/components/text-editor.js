/* atajos del panel lateral de escritorio */
ACT.jump = (go_) => {
  closeSheet();
  if (go_ === 'landing'){ stack = [{ s:'landing' }]; return render(); }
  if (go_ === 'welcome'){ stack = [{ s:'welcome' }]; return render(); }
  if (!ME) return toast('Ingresa o crea tu cuenta para ver esta pantalla.','gold');
  if (go_ === 'd_verif'){ if (!ME.driver) return toast('Primero activa tu perfil de conductor en tu perfil.','gold'); S.role = 'conductor'; save(); stack = [{ s:'d_home' }, { s:'verif', p:{ role:'conductor' } }]; return render(); }
  if (go_ === 'd_manifest'){ if (!ME.driver) return toast('Primero activa tu perfil de conductor en tu perfil.','gold'); S.role = 'conductor'; save(); return tabTo('d_manifest'); }
  if (ME.isAdmin) return toast('Estás como administrador.','gold');
  S.role = 'pasajero'; save();
  if (go_ === 'live') return tabTo('p_live');
  tabTo('p_home');
};

function renderSide(){
  const side = document.getElementById('side'); if (!side || side.dataset.done === (EDIT.can ? '2' : '1')) return; side.dataset.done = EDIT.can ? '2' : '1';
  side.innerHTML = (EDIT.can ? '<button class="btn dark" data-act="editOpen">'+ic('edit',18)+'Editar textos de la app</button>' : '')+'<div class="slogo">'+logoH(46)+'</div><h2>Prototipo V3 navegable</h2><p>App para pasajeros y conductores entre Trujillo y Chiclayo. Cada cambio sale del feedback del Laboratorio 07. Toca «Ver» para ir directo a esa parte de la app.</p>'+
    '<ul class="chg">'+CHANGES.map(c => '<li><span class="src">'+c.src+'</span><span class="fb">'+c.fb+'</span><span class="ch">'+c.ch+'</span><button class="btn xs dark" data-act="jump" data-arg="'+c.go+'">Ver</button></li>').join('')+'</ul>'+
    '<p class="hint">Cuentas, viajes, pagos y avisos son reales: se guardan en el servidor.</p>';
}
function applyTexts(root){
  if (!root || !Object.keys(TX).some(k => k !== '__ts' && TX[k] != null)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentNode && /^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(n => {
    const raw = n.nodeValue; const t = raw.trim(); if (!t) return;
    const orig = ORIGTXT.get(n) || t; const v = TX[orig];
    if (v != null && v !== t){ ORIGTXT.set(n, orig); n.nodeValue = raw.replace(t, v); }
  });
  root.querySelectorAll && root.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(el => {
    const orig = el.dataset.ph || el.placeholder; const v = TX['ph:'+orig];
    if (v != null){ el.dataset.ph = orig; el.placeholder = v; }
  });
}

const EDIT_SCREENS = [
  ['onb0','Presentación 1'],['onb1','Presentación 2'],['onb2','Presentación 3'],['welcome','¿Qué quieres hacer?'],
  ['reg1','Registro · DNI'],['reg2','Registro · correo'],['reg2b','Registro · código'],['reg3','Registro · celular'],['reg4','Registro · contraseña'],
  ['login','Ingresar'],['landing','¿Qué es VIP? (página larga)']
];
function editGo(v){
  F = {};
  if (/^onb\d$/.test(v)){ F.slide = +v.slice(3); stack = [{ s:'onb' }]; }
  else if (v === 'welcome' || v === 'login' || v === 'landing'){ stack = [{ s:v }]; }
  else if (/^reg/.test(v)){ F = { role:'pasajero', step: v === 'reg1' ? 1 : v === 'reg3' ? 3 : v === 'reg4' ? 4 : 2, dni:'12345678', dniToken:'x', name:'Camila Rojas', email:'camila@gmail.com', phone:'912345678' }; if (v === 'reg2b') F.otpSent = true; stack = [{ s:'welcome' }, { s:'reg', p:{ role:'pasajero' } }]; }
  render();
}

function renderEditUI(){
  const bar = document.getElementById('editbar'); if (!bar) return;
  phone.classList.toggle('editmode', EDIT.on && EDIT.mode === 'edit');
  let fab = phone.querySelector('.edit-fab');
  if (EDIT.can && !EDIT.on){ if (!fab){ fab = document.createElement('button'); fab.className = 'edit-fab'; fab.dataset.act = 'editOpen'; fab.textContent = '✎ EDITAR TEXTOS'; phone.appendChild(fab); } }
  else if (fab) fab.remove();
  if (!EDIT.on){ bar.hidden = true; return; }
  bar.hidden = false;
  bar.innerHTML = '<div class="eb-row"><span class="eb-title">'+ic('edit',16)+'Editando textos</span>'+
      '<div class="seg"><button data-act="editMode" data-arg="nav" aria-pressed="'+(EDIT.mode==='nav')+'">Navegar</button><button data-act="editMode" data-arg="edit" aria-pressed="'+(EDIT.mode==='edit')+'">Editar</button></div></div>'+
    '<div class="eb-row"><select id="edit-go" aria-label="Ir a pantalla"><option value="">Ir a pantalla…</option>'+EDIT_SCREENS.map(o => '<option value="'+o[0]+'">'+o[1]+'</option>').join('')+'</select>'+
      '<button class="btn xs" data-act="editSave" '+(EDIT.dirty?'':'disabled')+'>Guardar'+(EDIT.dirty?' ('+EDIT.dirty+')':'')+'</button><button class="btn xs line" data-act="editClose" style="background:transparent;color:#fff;border-color:#4A505C">Salir</button></div>'+
    '<small>'+(EDIT.mode==='edit' ? 'Toca cualquier texto para cambiarlo.' : 'Usa la app normal para llegar a otra pantalla.')+'</small>';
}
ACT.editOpen = () => { EDIT.on = true; EDIT.mode = 'edit'; renderEditUI(); toast('Toca cualquier texto para cambiarlo.','gold'); };
ACT.editMode = (m) => { EDIT.mode = m; renderEditUI(); };
ACT.editClose = () => {
  if (EDIT.dirty) return confirmSheet('¿Salir sin guardar?', 'Tienes '+EDIT.dirty+' cambio'+(EDIT.dirty>1?'s':'')+' sin guardar. Si sales, solo se verán en esta pantalla hasta que recargues.', 'Salir sin guardar', () => { EDIT.on = false; renderEditUI(); }, true);
  EDIT.on = false; renderEditUI();
};
function textTarget(e){
  let node = null;
  try{
    if (document.caretRangeFromPoint){ const r = document.caretRangeFromPoint(e.clientX, e.clientY); if (r && r.startContainer.nodeType === 3) node = r.startContainer; }
    else if (document.caretPositionFromPoint){ const r = document.caretPositionFromPoint(e.clientX, e.clientY); if (r && r.offsetNode.nodeType === 3) node = r.offsetNode; }
  }catch(_){}
  if (node && node.nodeValue.trim() && e.target.contains(node)) return node;
  let el = e.target;
  while (el && el !== app){
    const t = Array.from(el.childNodes).find(n => n.nodeType === 3 && n.nodeValue.trim());
    if (t) return t;
    el = el.parentElement;
  }
  return null;
}
function openTextEditor(node, ph){
  const current = ph ? ph.placeholder : node.nodeValue.trim();
  const orig = ph ? (ph.dataset.ph || ph.placeholder) : (ORIGTXT.get(node) || current);
  const changed = ph ? TX['ph:'+orig] != null : TX[orig] != null;
  sheet('<div class="txed"></div><h3>Cambiar texto</h3>'+(changed ? '<small class="muted">Original: «'+esc(orig)+'»</small>' : '')+
    '<div class="fld"><label for="f-txed">'+(ph ? 'Texto de ayuda del campo' : 'Nuevo texto')+'</label><textarea id="f-txed" rows="3" style="min-height:90px">'+esc(current)+'</textarea></div>'+
    (/\d/.test(orig) ? '<p class="hint">Este texto tiene números o datos que la app cambia sola (precios, horas, nombres). Tu cambio se verá solo cuando aparezca exactamente igual.</p>' : '')+
    '<div class="actions2">'+(changed ? '<button class="btn line" id="tx-reset">Volver al original</button>' : '<button class="btn line" data-act="closeSheet">Cancelar</button>')+'<button class="btn" id="tx-ok">Aplicar</button></div>');
  const ta = document.getElementById('f-txed'); ta.focus(); ta.select();
  const key = ph ? 'ph:'+orig : orig;
  const done = (val) => {
    closeSheet();
    TX[key] = val; TX.__ts = Date.now(); EDIT.dirty++;
    if (ph){ ph.dataset.ph = orig; ph.placeholder = val == null ? orig : val; }
    else { ORIGTXT.set(node, orig); node.nodeValue = node.nodeValue.replace(node.nodeValue.trim(), val == null ? orig : val); }
    applyTexts(app); renderEditUI();
    toast('Texto cambiado. Toca «Guardar» para que todos lo vean.','gold');
  };
  document.getElementById('tx-ok').addEventListener('click', () => { const v = ta.value.replace(/\s+/g,' ').trim(); if (!v) return toast('El texto no puede quedar vacío.','bad'); done(v === orig ? null : v); });
  const rs = document.getElementById('tx-reset'); if (rs) rs.addEventListener('click', () => done(null));
}
['pointerdown','mousedown'].forEach(t => document.addEventListener(t, e => { if (EDIT.on && EDIT.mode === 'edit' && app.contains(e.target)) e.preventDefault(); }, true));
document.addEventListener('click', e => {
  if (!(EDIT.on && EDIT.mode === 'edit') || !app.contains(e.target)) return;
  e.preventDefault(); e.stopPropagation();
  const f = e.target.closest('input[placeholder],textarea[placeholder]');
  if (f) return openTextEditor(null, f);
  const n = textTarget(e); if (n) openTextEditor(n, null);
}, true);
document.addEventListener('change', e => { if (e.target.id === 'edit-go' && e.target.value){ editGo(e.target.value); } }, true);
function buildDoc(){
  const json = JSON.stringify(TX).replace(/</g,'\\u003c');
  const body = ORIG_BODY.replace(/(<script type="application\/json" id="vip-texts">)[\s\S]*?(<\/script>)/, (m, a, b) => a + json + b);
  return '<!doctype html><html><head>'+ORIG_HEAD+'</head><body>'+body+'</body></html>';
}
function saveFail(err){
  const c = err && err.code;
  if (c === 'conflict') return toast('Se guardó otra versión al mismo tiempo. La app se va a recargar.','gold');
  if (c === 'not_writer' || c === 'not_granted' || c === 'consent_required' || c === 'not_declared'){ EDIT.can = false; EDIT.on = false; renderEditUI(); return toast('Este enlace es de solo lectura para ti. Pide a la dueña que haga el cambio.','bad'); }
  if (c === 'rate_limited') return toast('Guardaste muchas veces seguidas. Espera unos segundos y vuelve a guardar.','bad');
  if (c === 'too_large') return toast('Los textos son demasiado largos para guardarlos.','bad');
  toast('No se pudo guardar. Revisa tu conexión y toca «Guardar» otra vez.','bad');
}
ACT.editSave = async () => {
  if (!ART || !EDIT.dirty) return;
  const json = JSON.stringify(TX, null, 1);
  toast('Guardando…','gold');
  try{
    await ART.publish({ 'textos.json': { content: json, contentType: 'application/json' } });
    EDIT.dirty = 0; renderEditUI(); toast('Guardado. Todos los que abran el enlace ya ven los textos nuevos.');
  }catch(err){
    const c = err && err.code;
    if (c === 'capability_disabled' || c === 'capability_removed' || c === 'invalid_content'){
      try{ await ART.publish(buildDoc()); EDIT.dirty = 0; return; }catch(e2){ return saveFail(e2); }
    }
    saveFail(err);
  }
};
(function loadTexts(){
  try{
    fetch('textos.json', { cache:'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
      if (j && typeof j === 'object' && (j.__ts||0) > (TX.__ts||0)){ TX = j; render(true); }
    }).catch(() => {});
  }catch(e){}
  if (window.claude && typeof window.claude.use === 'function'){
    Promise.all([window.claude.use('artifact'), window.claude.use('user')]).then(async ([a, u]) => {
      ART = a; let can = false;
      try{ can = !!(a && u && await u.canEdit()); }catch(e){ can = false; }
      EDIT.can = can; renderSide(); if (cur().s.indexOf('profile') > 0) render(true); else renderEditUI();
    }).catch(() => {});
  }
})();
