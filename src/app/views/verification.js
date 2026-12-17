/* ---------- verificación (selfie y DNI los revisa el administrador) */
function vList(role){
  const a = ME, d = C();
  const l = [
    { k:'email', ic:'chat', t:'Correo', s:'Confirmado con código', done:true, auto:true },
    { k:'dni', ic:'id', t:'DNI', s:'Validado con RENIEC', done:true, auto:true },
    { k:'dni_photo', ic:'id', t:'Foto del DNI', s:'La revisa el administrador', done:!!a.files.dni_photo },
    { k:'selfie', ic:'camera', t:'Selfie', s:'La revisa el administrador', done:!!a.files.selfie }
  ];
  if (role === 'pasajero') l.push({ k:'emerg', ic:'users', t:'Contacto de emergencia', s:'Recibe tu ubicación si activas SOS', done:!!a.emerg.name });
  else if (d){
    l.push({ k:'lic', ic:'card', t:'Licencia de conducir', s:'Categoría A-IIa o superior, con foto', done:!!(d.lic.num && d.lic.file) });
    l.push({ k:'veh', ic:'car', t:'Vehículo y fotos', s:'Placa, modelo, exterior e interior', done:!!(d.veh.model && d.veh.plate && d.veh.ext && d.veh.int) });
    l.push({ k:'soat', ic:'shield', t:'SOAT y revisión técnica', s:'Ambos vigentes, con foto del SOAT', done:!!(d.soat.until && d.soat.file && d.rt) });
    l.push({ k:'ant', ic:'doc', t:'Antecedentes policiales', s:'Certificado en PDF o foto', done:!!d.ant });
    l.push({ k:'pay', ic:'money', t:'Dónde te pagan', s:'Tu número de Yape y/o Plin', done:!!(d.yape || d.plin) });
  }
  return l;
}
function vLevel(role){ const l = vList(role); return { done:l.filter(x => x.done).length, total:l.length }; }
function vStatus(role){ if (role === 'pasajero'){ const s = ME.pax.status; return { st: s === 'none' ? 'draft' : s, note:ME.pax.note }; } const d = C(); return { st:d ? d.status : 'draft', note:d ? d.note : null }; }
const driverOk = () => !!(C() && C().status === 'approved');

SCREENS.verif = (p) => {
  const role = p.role || S.role;
  if (role === 'conductor' && !C()) return top('Verificación', { sub:'Conductor' })+
    '<main class="scr verification"><section class="card"><h2 class="h-sec">Activa tu perfil de conductor</h2><p class="muted">Necesitamos crear tu perfil antes de que puedas cargar la licencia, los datos del vehículo y los demás documentos.</p><button class="btn dark" data-act="ensureDriverProfile">Activar perfil</button></section></main>';
  const lv = vLevel(role); const steps = vList(role); const done = lv.done === lv.total; const vs = vStatus(role);
  let body = steps.map(st => {
    const k = st.k, ok = st.done, open = F.vopen === k;
    return '<div class="vstep '+(ok?'done ':'')+(open?'open':'')+'"><button '+(st.auto?'disabled':'data-act="vopen" data-arg="'+k+'"')+' aria-expanded="'+open+'"><span class="vi">'+ic(ok?'check':st.ic,20)+'</span><span class="vt"><b>'+st.t+'</b><small>'+(ok ? (st.auto ? st.s : 'Guardado · toca para cambiarlo') : st.s)+'</small></span>'+(ok?'<span class="bdg ok">Listo</span>':ic('chev',18))+'</button>'+(open ? '<div class="vb">'+vBody(role,k)+'</div>' : '')+'</div>';
  }).join('');
  let footer = '';
  if (vs.st === 'approved') footer = '<div class="note ok">'+ic('shield',18)+'<span>'+(role==='pasajero' ? 'Cuenta verificada: los conductores verán tu insignia de pasajero confiable.' : 'Tu cuenta está verificada. Ya puedes publicar viajes y los pasajeros verán tu insignia.')+'</span></div>';
  else if (vs.st === 'pending') footer = '<div class="note info">'+ic('clock',18)+'<span><b>En revisión.</b> El administrador revisa tus documentos y te avisamos por correo apenas lo termine.</span></div>';
  else footer = (vs.st === 'rejected' ? '<div class="note bad">'+ic('alert',18)+'<span><b>No pudimos aprobarte.</b> '+esc(vs.note||'')+' Corrige lo que se indica y vuelve a enviar.</span></div>' : '')+
    '<button class="btn dark" data-act="submitReview" data-arg="'+role+'" '+(done?'':'disabled')+'>Enviar a revisión</button>'+(done ? '' : '<p class="hint" style="text-align:center">Completa los pasos de arriba para poder enviar.</p>');
  return top('Verificación', { sub: role==='pasajero'?'Pasajero':'Conductor' })+
  '<main class="scr verification">'+
    '<div class="card tight"><div class="kv"><b style="text-align:left">'+(vs.st==='approved' ? (role==='pasajero'?'Pasajero confiable':'Conductor verificado') : 'Tu verificación')+'</b><b>'+lv.done+' de '+lv.total+'</b></div><div class="vbar"><i style="width:'+(lv.done/lv.total*100)+'%"></i></div><small class="muted">'+(role==='pasajero'?'Puedes reservar sin esto. La selfie, el DNI y tu contacto de emergencia te dan la insignia de confianza.':'Completa todos los pasos y envíalos: sin la aprobación del administrador no puedes publicar viajes. Tus documentos solo los ve el equipo de VIP.')+'</small></div>'+
    body + footer +
  '</main>';
};
const uplBox = (key, label, hint, img, icon) => '<label class="upl">'+(img && !/\.pdf/.test(img)?'<img src="'+esc(img)+'" alt="'+esc(label)+'">':'<span class="ph">'+ic(icon||'camera',24)+'</span>')+'<span><b style="display:block">'+label+'</b><small class="muted">'+hint+'</small></span><input type="file" accept="'+(key==='ant'||key==='soat'||key==='lic'?'image/*,application/pdf':'image/*')+'"'+(key==='selfie'?' capture="user"':'')+' data-file="'+key+'" aria-label="'+label+'"></label>';
function vBody(role, k){
  const a = ME, c = C();
  if (k === 'dni_photo') return uplBox('dni_photo','Foto de tu DNI','Que se lea el número y se vea tu cara', a.files.dni_photo, 'id');
  if (k === 'selfie') return uplBox('selfie','Tómate una selfie','Con buena luz y sin lentes oscuros', a.files.selfie, 'camera');
  if (k === 'emerg') return '<div class="row2">'+field('ename','Nombre',{ph:'Ej. Mamá', value:a.emerg.name})+field('ephone','Celular',{mode:'numeric', max:9, ph:'9XX XXX XXX', value:a.emerg.phone})+'</div><button class="btn sm dark" data-act="saveEmerg">Guardar contacto</button>';
  if (!c) return '<p class="muted" style="font-size:14px;padding:4px 0">Cargando perfil de conductor…</p>';
  const lic = c.lic || {}, veh = c.veh || {}, soat = c.soat || {};
  if (k === 'lic') return '<div class="row2">'+field('licnum','N.º de licencia',{ph:'Q12345678', max:9, value:lic.num||''})+'<div class="fld"><label for="f-liccat">Categoría</label><select id="f-liccat" data-f="liccat">'+['A-I','A-IIa','A-IIb','A-IIIa','A-IIIb','A-IIIc'].map(x => '<option'+((F.liccat||lic.cat)===x?' selected':'')+'>'+x+'</option>').join('')+'</select></div></div>'+uplBox('lic','Foto de la licencia','Por delante, que se lea el número', lic.file, 'card')+'<button class="btn sm dark" data-act="saveLic">Guardar licencia</button>';
  if (k === 'veh'){
    const vt = F.vtype || veh.type || 'auto';
    return '<div class="fld"><label>Tipo de vehículo</label><div class="seg">'+['auto','camioneta','minivan'].map(x => '<button data-act="vtypeReg" data-arg="'+x+'" aria-pressed="'+(vt===x)+'">'+VT[x].label+'</button>').join('')+'</div></div>'+
      '<div class="row2">'+field('vmodel','Marca y modelo',{ph:'Ej. Hyundai H-1', value:veh.model||''})+field('vplate','Placa',{ph:'T4B-912', max:7, value:veh.plate||''})+'</div>'+
      '<div class="veh-upload-heading"><b>Fotos del vehículo</b><small>Exterior e interior son obligatorias para la verificación.</small></div>'+
      uplBox('veh_ext','Foto exterior','Que se vea la placa', veh.ext, 'car')+uplBox('veh_int','Foto del interior','Los pasajeros la verán en «Conoce tu vehículo»', veh.int, 'seat')+uplBox('veh_bag','Foto de la maletera (opcional)','Ayuda al pasajero a saber qué equipaje entra', veh.bag, 'bag')+
      '<button class="btn sm dark" data-act="saveVeh">Guardar vehículo</button>';
  }
  if (k === 'soat') return field('soat','SOAT vigente hasta',{type:'date', value:soat.until||''})+uplBox('soat','Foto del SOAT','PDF o foto', soat.file, 'shield')+'<label class="check"><input type="checkbox" id="f-rt" '+(c.rt?'checked':'')+'> Tengo la revisión técnica vigente</label><button class="btn sm dark" data-act="saveSoat">Guardar</button>';
  if (k === 'ant') return uplBox('ant','Certificado de antecedentes','PDF o foto, emitido hace menos de 3 meses', c.ant, 'doc');
  if (k === 'pay') return '<p style="font-size:14px;color:var(--ink2)">Los pasajeros te pagan directo a este número y tú confirmas el pago en la app. Pon al menos uno.</p><div class="row2">'+field('yape','Número de Yape',{mode:'numeric', max:9, ph:'9XX XXX XXX', value:c.yape})+field('plin','Número de Plin',{mode:'numeric', max:9, ph:'9XX XXX XXX', value:c.plin})+'</div><button class="btn sm dark" data-act="savePay">Guardar</button>';
  return '';
}
