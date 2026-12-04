/* =========================================================
   Administrador: resumen, revisión de documentos, usuarios, operación
   ========================================================= */
const ADM = () => DB_.adm;
LOAD.a_home = async () => { await refreshMe(); const r = await GET('/admin/summary'); DB_.adm.summary = r; return r; };
SCREENS.a_home = () => {
  const s = ADM().summary || { users:0, drivers:0, reviews:0, trips:0, bookings:0, pay_pending:0, revenue:0, incidents:0 };
  const tile = (n, label, sub, act, arg, hot) => '<button class="card tight" data-act="'+act+'" data-arg="'+arg+'" style="text-align:left'+(hot?';border-color:var(--gold)':'')+'"><div class="off"><span class="oi" style="'+(hot?'background:var(--gold);color:var(--ink)':'')+'">'+ic(n,22)+'</span><div><b>'+label+'</b><small>'+sub+'</small></div>'+ic('chev')+'</div></button>';
  return '<header class="top brand">'+logoH(32)+'<button class="ib" data-act="logout" aria-label="Cerrar sesión">'+ic('logout',20)+'</button></header>'+
  '<main class="scr">'+
    '<section class="dhead"><div class="who">'+avatarMe(52)+'<div><b>'+esc(ME.name)+'</b><div style="margin-top:3px"><span class="bdg info">Administrador</span></div></div></div>'+
      '<div class="kpis"><div><small>Usuarios</small><b>'+s.users+'</b></div><div><small>Conductores</small><b>'+s.drivers+'</b></div><div><small>Cobrado</small><b>'+soles(s.revenue).replace('S/ ','S/')+'</b></div></div></section>'+
    tile('shield','Revisiones pendientes', s.reviews+' por aprobar (selfie, DNI, documentos)','tab','a_review', s.reviews>0)+
    tile('money','Pagos por confirmar', s.pay_pending+' pendientes con los conductores','opsGo','pagos', s.pay_pending>0)+
    tile('alert','Incidentes abiertos', s.incidents+' (SOS y reportes de calificaciones bajas)','opsGo','incidentes', s.incidents>0)+
    tile('route','Viajes activos', s.trips+' publicados · '+s.bookings+' reservas confirmadas','opsGo','viajes', false)+
    (EDIT.can ? '<button class="btn dark" data-act="editOpen">'+ic('edit')+'Editar textos de la app</button>' : '')+
  '</main>';
};

const fileLink = (url, label) => /^\/api\/files\//.test(url||'') ? '<button class="thumb" data-act="viewFile" data-arg="'+esc(url)+'"><img src="'+esc(url)+'" alt="'+esc(label)+'" loading="lazy" onerror="this.parentNode.classList.add(\'pdf\');this.remove()"><span>'+esc(label)+'</span></button>' : '<span class="thumb none"><span>'+esc(label)+'<br>falta</span></span>';
LOAD.a_review = async () => { const r = await GET('/admin/reviews'); DB_.adm.reviews = r.reviews; return r; };
SCREENS.a_review = () => {
  const list = ADM().reviews || [];
  return top('Revisión', { back:false, sub:list.length+' por revisar' })+
  '<main class="scr review-list">'+
    (list.length ? list.map(r => '<section class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>'+esc(r.name)+'</b><span class="bdg '+(r.role==='conductor'?'gold':'info')+'">'+(r.role==='conductor'?'Conductor':'Pasajero')+'</span></div>'+
      '<div class="kv"><span>DNI</span><b class="mono">'+esc(r.dni||'—')+'</b></div><div class="kv"><span>Correo</span><b style="font-size:13px">'+esc(r.email)+'</b></div><div class="kv"><span>Celular</span><b>'+esc(fmtPhone(r.phone))+'</b></div>'+
      (r.emerg ? '<div class="kv"><span>Emergencia</span><b style="font-size:13px">'+esc(r.emerg)+'</b></div>' : '')+
      Object.keys(r.data||{}).map(k => '<div class="kv"><span>'+esc(k)+'</span><b style="font-size:13px;text-align:right">'+esc(r.data[k])+'</b></div>').join('')+
      '<div class="thumbs">'+Object.keys(r.files||{}).map(k => fileLink(r.files[k], k)).join('')+'</div>'+
      '<p class="hint">Compara la selfie con la foto del DNI y revisa que cada documento se lea y esté vigente.</p>'+
      '<div class="actions2"><button class="btn ok" data-act="reviewDo" data-arg="'+r.userId+'|'+r.role+'|approve">'+ic('check',18)+'Aprobar</button><button class="btn line" data-act="reviewDo" data-arg="'+r.userId+'|'+r.role+'|reject">Rechazar</button></div></section>').join('')
      : '<div class="empty">'+ic('shield',40)+'<h3 class="h-sec">Todo al día</h3><p>No hay verificaciones pendientes.</p></div>')+
  '</main>';
};

LOAD.a_users = async () => { const r = await GET('/admin/users?q='+encodeURIComponent(F.uq||'')); DB_.adm.users = r.users; return r; };
SCREENS.a_users = () => {
  const list = ADM().users || [];
  return top('Usuarios', { back:false })+
  '<main class="scr">'+
    '<div class="row2" style="grid-template-columns:1fr auto;align-items:end">'+field('uq','Buscar por nombre, correo, DNI o celular',{ph:'Ej. juan', value:F.uq})+'<button class="btn" style="height:48px" data-act="usersSearch">Buscar</button></div>'+
    (list.length ? list.map(u => '<section class="card tight"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>'+esc(u.name)+'</b><span style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">'+(u.isAdmin?'<span class="bdg info">Admin</span>':'')+(u.driver?'<span class="bdg '+(u.driver==='approved'?'ok':'gold')+'">Conductor '+({approved:'aprobado',pending:'en revisión',draft:'incompleto',rejected:'rechazado'}[u.driver])+'</span>':'')+(u.pax==='approved'?'<span class="bdg ok">Confiable</span>':'')+(u.blocked?'<span class="bdg bad">Bloqueado</span>':'')+'</span></div>'+
      '<div class="kv"><span>Correo</span><b style="font-size:13px">'+esc(u.email)+'</b></div><div class="kv"><span>DNI · celular</span><b style="font-size:13px">'+esc(u.dni||'—')+' · '+esc(fmtPhone(u.phone)||'—')+'</b></div>'+
      (u.blocked && u.reason ? '<div class="note bad">'+ic('alert',18)+'<span>'+esc(u.reason)+'</span></div>' : '')+
      (u.isAdmin ? '' : '<button class="btn sm '+(u.blocked?'line':'')+'" data-act="'+(u.blocked?'unblockUser':'blockUser')+'" data-arg="'+u.id+'">'+(u.blocked?'Desbloquear cuenta':'Bloquear cuenta')+'</button>')+'</section>').join('') : '<div class="empty"><p>No encontramos usuarios con ese dato.</p></div>')+
  '</main>';
};

LOAD.a_ops = async () => {
  const tab = F.otab || 'pagos';
  if (tab === 'pagos'){ const r = await GET('/admin/payments?status='+(F.pstat||'pendiente')); DB_.adm.payments = r.payments; return r; }
  if (tab === 'viajes'){ const r = await GET('/admin/trips'); DB_.adm.trips = r.trips; return r; }
  const r = await GET('/admin/incidents'); DB_.adm.incidents = r.incidents; return r;
};
SCREENS.a_ops = () => {
  const tab = F.otab || 'pagos'; const A_ = ADM(); let body = '';
  if (tab === 'pagos'){
    const st = F.pstat || 'pendiente'; const list = A_.payments || [];
    body = '<div class="chips">'+['pendiente','confirmado','rechazado'].map(k => chip(k[0].toUpperCase()+k.slice(1)+'s', st===k, 'pstat', k)).join('')+'</div>'+
      (list.length ? list.map(p => '<section class="card tight"><div style="display:flex;justify-content:space-between;align-items:center"><b>'+soles(p.amount)+' · '+(p.method==='plin'?'Plin':'Yape')+'</b><span class="bdg '+(p.status==='confirmado'?'ok':p.status==='rechazado'?'bad':'gold')+'">'+p.status+'</span></div>'+
        '<div class="kv"><span>Pasajero → conductor</span><b style="font-size:13px;text-align:right">'+esc(shortName(p.passenger))+' → '+esc(shortName(p.driver))+'</b></div><div class="kv"><span>'+esc(p.trip)+'</span><b class="mono">'+esc(p.code)+'</b></div><div class="kv"><span>N.º de operación</span><b class="mono">'+esc(p.opNo)+'</b></div>'+(p.note?'<small class="muted">'+esc(p.note)+'</small>':'')+
        '<div class="actions2"><button class="btn xs line" data-act="viewFile" data-arg="'+esc(p.capture||'')+'">'+ic('doc',15)+'Ver captura</button>'+(p.status==='pendiente'?'<span></span>':'<span></span>')+'</div>'+
        (p.status==='pendiente' ? '<div class="actions2"><button class="btn xs ok" data-act="payOk" data-arg="'+p.id+'">'+ic('check',15)+'Confirmar</button><button class="btn xs red" data-act="payNo" data-arg="'+p.id+'">Rechazar</button></div>' : '')+'</section>').join('') : '<div class="empty"><p>No hay pagos '+st+'s.</p></div>');
  } else if (tab === 'viajes'){
    const list = A_.trips || [];
    body = list.length ? list.map(t => '<section class="card tight"><div class="kv"><b style="text-align:left">'+OFF[t.from].city+' → '+OFF[t.to].city+'</b><span class="bdg '+(t.status==='cancelled'?'bad':t.status==='finished'?'mute':'ok')+'">'+({active:'Activo',started:'En curso',finished:'Terminado',cancelled:'Cancelado'}[t.status])+'</span></div>'+
      '<div class="kv"><span>'+dayLabel(t.date)+' · '+t.time+'</span><b>'+t.sold+' de '+t.seats+' · '+soles(t.price)+'</b></div><div class="kv"><span>Conductor</span><b style="font-size:13px">'+esc(t.driverName)+' · <span class="mono">'+esc(t.plate)+'</span></b></div>'+
      (t.status==='active'||t.status==='started' ? '<button class="link" data-act="adminCancelTrip" data-arg="'+esc(t.id)+'" style="align-self:flex-start;color:var(--bad)">Cancelar viaje</button>' : '')+'</section>').join('') : '<div class="empty"><p>Aún no hay viajes publicados.</p></div>';
  } else {
    const list = A_.incidents || [];
    body = list.length ? list.map(i => '<section class="card tight" style="'+(i.status==='abierto'?'border-color:var(--bad)':'')+'"><div class="kv"><b style="text-align:left;color:'+(i.kind==='sos'?'var(--bad)':'var(--ink)')+'">'+(i.kind==='sos'?'SOS':'Reporte de calificación')+'</b><span class="bdg '+(i.status==='abierto'?'bad':'ok')+'">'+i.status+'</span></div>'+
      '<div class="kv"><span>Usuario</span><b style="font-size:13px">'+esc(i.user||'—')+(i.phone?' · <a href="tel:'+esc(i.phone)+'">'+esc(fmtPhone(i.phone))+'</a>':'')+'</b></div>'+(i.trip?'<div class="kv"><span>'+esc(i.trip)+'</span><b style="font-size:13px">'+esc(i.driver||'')+' · <span class="mono">'+esc(i.plate||'')+'</span></b></div>':'')+
      ((i.issues||[]).length ? '<div class="tags">'+i.issues.map(x => '<span class="bdg bad">'+esc(x)+'</span>').join('')+'</div>' : '')+
      (i.lat!=null ? '<a class="btn xs line" href="https://www.google.com/maps?q='+i.lat+','+i.lon+'" target="_blank" rel="noopener">'+ic('pin',15)+'Ver ubicación</a>' : '')+'<small class="muted">'+agoTxt(i.at)+'</small>'+
      (i.status==='abierto' ? '<button class="btn sm dark" data-act="resolveInc" data-arg="'+i.id+'">Marcar como resuelto</button>' : '')+'</section>').join('') : '<div class="empty"><p>No hay incidentes.</p></div>';
  }
  return top('Operación', { back:false })+
  '<main class="scr"><div class="seg">'+[['pagos','Pagos'],['viajes','Viajes'],['incidentes','Incidentes']].map(x => '<button data-act="otab" data-arg="'+x[0]+'" aria-pressed="'+(tab===x[0])+'">'+x[1]+'</button>').join('')+'</div>'+body+'</main>';
};


SCREENS.welcome = () => {
  const accs = ME ? (ME.isAdmin ? ['admin'] : ['pasajero'].concat(ME.driver ? ['conductor'] : [])) : [];
  const names = { pasajero:'Cuenta de pasajero', conductor:'Cuenta de conductor', admin:'Administrador' };
  return '<div class="onb welcome-screen">'+
    '<div class="onb-top">'+logoH(40)+'</div>'+
    '<div class="onb-mid" style="justify-content:flex-start;padding-top:28px"><h2 class="h-hero">¿Qué quieres hacer?</h2>'+
      (ME && ME.isAdmin ? '' : '<button class="choice" data-act="start" data-arg="pasajero"><span class="ci">'+ic('seat',28)+'</span><span><b>Quiero viajar</b><small>Reservo mi asiento</small></span>'+ic('chev',24)+'</button>'+
      '<button class="choice dark" data-act="start" data-arg="conductor"><span class="ci">'+ic('wheel',28)+'</span><span><b>Quiero manejar</b><small>Publico mis viajes</small></span>'+ic('chev',24)+'</button>')+
      accs.map(r => '<button class="choice line" data-act="continueAs" data-arg="'+r+'"><span class="ci">'+avatarMe(44)+'</span><span><b>Seguir como '+esc(firstName(ME.name))+'</b><small>'+names[r]+'</small></span>'+ic('chev',24)+'</button>').join('')+
    '</div>'+
    '<div class="onb-bot" style="align-items:center">'+(ME ? '' : '<span class="muted">¿Ya tienes cuenta? <button class="link" data-act="start" data-arg="">Ingresar</button></span>')+'<div class="actions2"><button class="link" data-act="nav" data-arg="landing" style="color:var(--muted)">¿Qué es VIP Ruta Segura?</button><button class="link" data-act="terms">Términos y privacidad</button></div></div>'+
  '</div>';
};
