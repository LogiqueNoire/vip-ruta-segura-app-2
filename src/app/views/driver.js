/* =========================================================
   Conductor: panel, publicar/editar, pasajeros, cobros, GPS
   ========================================================= */
const WAIT_MIN = 20;
const GPSW = { id:null, tripId:null, last:0, arrived:false };
async function loadMyTrips(){ const r = await GET('/driver/trips'); DB_.myTrips = r.trips; DB_.myInfo = { today:r.today, pendingPayments:r.pendingPayments }; cacheTrips(r.trips); return r; }
function myTrips(){ return DB_.myTrips.slice().sort((a,b) => depDate(a) - depDate(b)); }
function myNextTrip(){ const now = Date.now(); return myTrips().find(t => (t.status === 'active' || t.status === 'started') && depDate(t).getTime() + (TRIP_MIN+60)*60000 > now) || null; }
async function loadManifest(t){ const m = await GET('/driver/trips/'+encodeURIComponent(t.id)+'/manifest'); cacheTrips([Object.assign({}, trip(t.id) || {}, m.trip)]); DB_.man[t.id] = m; DB_.live[t.id] = m.live ? { lat:m.live.lat, lon:m.live.lon, speed:m.live.speed_kmh, at:m.live.updated_at } : {}; return m; }
function resumeGps(){ const st = DB_.myTrips.find(t => t.status === 'started'); if (st && GPSW.tripId !== st.id && S.role === 'conductor') startWatch(st.id); }

LOAD.d_home = async () => { await refreshMe(); const r = await loadMyTrips(); const nt = myNextTrip(); let m = null; if (nt) m = await loadManifest(nt); resumeGps(); return { r, m }; };
function vBanner(){
  const c = C(); const vs = vStatus('conductor'); const lv = vLevel('conductor');
  if (vs.st === 'approved') return '';
  const msg = vs.st === 'pending' ? ['Tu verificación está en revisión','El administrador revisa tus documentos. Te avisamos por correo.'] : vs.st === 'rejected' ? ['Corrige tu verificación', vs.note || 'El administrador pidió cambios.'] : ['Completa tu verificación','Sin verificación no puedes publicar viajes. Te faltan '+(lv.total-lv.done)+' paso'+(lv.total-lv.done===1?'':'s')+'.'];
  return '<button class="card tight" data-act="nav" data-arg="verif" style="text-align:left;border-color:#F2D57A;background:#FFFBEA"><div class="off"><span class="oi" style="background:var(--gold);color:var(--ink)">'+ic('shield',22)+'</span><div><b>'+msg[0]+'</b><small>'+esc(msg[1])+'</small></div>'+ic('chev')+'</div></button>';
}
SCREENS.d_home = () => {
  const c = C(); const lv = vLevel('conductor'); const nt = myNextTrip(); const inf = DB_.myInfo; const ok = driverOk();
  const list = myTrips().filter(t => t !== nt);
  return '<header class="top brand">'+logoH(32)+'<button class="ib" data-act="tab" data-arg="d_profile" aria-label="Perfil" style="border-radius:50%;overflow:hidden">'+avatarMe(40)+'</button></header>'+
  '<main class="scr">'+
    '<section class="dhead"><div class="who">'+avatarMe(52)+'<div><b>'+esc(ME.name)+'</b><div style="margin-top:3px">'+(ok?'<span class="bdg ok">'+ic('check',12)+'Conductor verificado</span>':'<span class="bdg gold">Verificación '+lv.done+' de '+lv.total+'</span>')+'</div></div></div>'+
      '<div class="kpis"><div><small>Pasajeros hoy</small><b>'+inf.today.pax+'</b></div><div><small>Ingreso hoy</small><b>'+soles(inf.today.income).replace('S/ ','S/')+'</b></div><div><small>Calificación</small><b>'+ratingTxt('me')+'</b></div></div></section>'+
    vBanner()+
    (inf.pendingPayments ? '<button class="card tight" data-act="tab" data-arg="d_manifest" style="text-align:left;border-color:var(--gold)"><div class="off"><span class="oi" style="background:var(--gold);color:var(--ink)">'+ic('money',22)+'</span><div><b>'+inf.pendingPayments+' pago'+(inf.pendingPayments>1?'s':'')+' por confirmar</b><small>Revisa que te llegó el Yape/Plin y confirma el asiento.</small></div>'+ic('chev')+'</div></button>' : '')+
    (nt ? driverNextCard(nt) + salesPanel(nt, true) + salesActivityPanel(nt) : '<section class="card"><h3>Aún no tienes viajes publicados</h3><p style="font-size:14px;color:var(--ink2)">Publica tu primera salida y aparecerá al instante en las búsquedas de los pasajeros.</p></section>')+
    '<button class="btn" data-act="newTrip" '+(ok?'':'disabled')+'>'+ic('plus')+'Publicar un viaje</button>'+
    (list.length ? '<div class="sec-h"><h3>Tus salidas</h3></div>'+list.map(tripRow).join('') : '')+
    '<div class="sec-h"><h3>Reseñas recientes</h3>'+((C().reviews)?'<button class="link" data-act="nav" data-arg="d_reviews">Ver todas</button>':'')+'</div>'+
    (C().reviews ? '<p class="muted" style="font-size:14px">Tienes '+C().reviews+' reseña'+(C().reviews>1?'s':'')+' con un promedio de <b style="color:var(--ink)">'+ratingTxt('me')+'</b>.</p>' : '<p class="muted" style="font-size:14px">Cuando tus pasajeros califiquen el viaje, sus comentarios aparecerán aquí.</p>')+
  '</main>';
};
function tripRow(t){
  const open = t.status === 'active', cancelled = t.status === 'cancelled';
  return '<section class="card tight"><div class="kv"><b style="text-align:left">'+OFF[t.from].city+' → '+OFF[t.to].city+'</b><span style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end"><span class="bdg mute">'+dayLabel(t.date)+' · '+t.time+'</span>'+(cancelled?'<span class="bdg bad">Cancelado</span>':'')+'</span></div><div class="kv"><span>'+(t.sold||0)+' de '+t.seats+' asientos vendidos'+(t.pending?' · '+t.pending+' por confirmar':'')+'</span><b>'+soles((t.sold||0)*t.price)+'</b></div>'+
    '<div class="actions2"><button class="btn xs line" data-act="manifestOf" data-arg="'+esc(t.id)+'">'+ic('users',15)+'Pasajeros</button>'+(open?'<button class="btn xs line" data-act="editTrip" data-arg="'+esc(t.id)+'">'+ic('edit',15)+'Editar</button>':'<span></span>')+'</div>'+(open?'<button class="link" data-act="cancelTrip" data-arg="'+esc(t.id)+'" style="align-self:flex-start;color:var(--bad)">Cancelar este viaje</button>':'')+'</section>';
}
function driverNextCard(t){
  const n = t.sold || 0;
  return '<section class="card nextc"><div style="display:flex;justify-content:space-between;align-items:center"><span class="eb">Próxima salida</span><span class="bdg gold" data-dep="'+depDate(t).getTime()+'">'+untilTxt(depDate(t)-nowSim())+'</span></div>'+
    '<b style="font-family:var(--f-display);font-stretch:115%;font-weight:900;font-size:22px">'+OFF[t.from].city+' → '+OFF[t.to].city+'</b>'+
    '<div class="kv"><span>'+dateLong(t.date)+' · '+t.time+'</span><b>'+n+' de '+t.seats+' pasajeros</b></div>'+
    '<div class="occbar"><div class="ob" style="background:#3A3F48"><i style="width:'+(n/t.seats*100)+'%;background:var(--gold)"></i></div></div>'+
    '<div class="actions2"><button class="btn sm" data-act="manifestOf" data-arg="'+esc(t.id)+'">'+ic('users',18)+'Pasajeros</button><button class="btn sm line" style="background:transparent;color:#fff;border-color:#4A505C" data-act="driveOf" data-arg="'+esc(t.id)+'">'+ic('play',18)+(t.status==='started'?'Ir al mapa':'Iniciar viaje')+'</button></div></section>';
}

/* ---------- ventas de pasajes en tiempo real (datos reales del servidor) */
function salesStats(t){
  const m = DB_.man[t.id];
  if (m){ const s = m.seats; return { sold:s.filter(x => x.state === 'sold' || x.state === 'on').length, pend:s.filter(x => x.state === 'pending').length, boarded:s.filter(x => x.state === 'on').length, m }; }
  return { sold:t.sold || 0, pend:t.pending || 0, boarded:t.boarded || 0, m:null };
}
function waitInfo(t){ const el = (nowSim() - depDate(t))/60000; return { el }; }
function departStatus(t){
  const st = salesStats(t); const sold = st.sold, full = sold + st.pend >= t.seats; const w = waitInfo(t);
  if (t.status === 'cancelled') return { cls:'bad', t:'Viaje cancelado', d:'Esta salida ya no está disponible.' };
  if (t.status === 'finished') return { cls:'ok', t:'Viaje terminado', d:'Llegaste a '+OFF[t.to].name+'.' };
  if (t.status === 'started') return { cls:'ok', t:'Viaje en curso', d:'Tus pasajeros ven la unidad en el mapa.' };
  if (sold > 0 && st.boarded === sold && st.pend === 0 && (full || w.el >= 0)) return { cls:'ok', go:true, t:'Todos a bordo: puedes partir', d:full ? 'Vehículo lleno y todos subieron.' : 'Ya subieron todos los que pagaron.' };
  if (w.el < 0) return full ? { cls:'ok', t:'Vehículo lleno', d:'Vendiste todos los pasajes. Espera que suban tus '+sold+' pasajeros.' } : { cls:'gold', t:'Aún se venden pasajes', d:'Quedan '+(t.seats-sold-st.pend)+' asiento'+(t.seats-sold-st.pend===1?'':'s')+'. Salida programada a las '+t.time+'.'+(st.pend?' Tienes '+st.pend+' pago'+(st.pend>1?'s':'')+' por confirmar.':'') };
  if (w.el < WAIT_MIN) return { cls:'gold', t:'Esperando pasajeros', d:'Faltan '+(sold-st.boarded)+' por subir. Si no llegan en '+mmss((WAIT_MIN-w.el)*60000)+', pierden su asiento.' };
  return { cls:'ok', go:true, t:'Ya puedes partir', d:'Pasaron los 20 minutos de espera. Quien no llegó perdió su asiento.' };
}
function salesPanel(t, showConfirmSeats){
  const st = salesStats(t); const ds = departStatus(t); const m = st.m;
  const dots = Array.from({length:t.seats}, (_,i) => { const n = i+1; const s = m ? m.seats.find(x => x.seat === n && x.state !== 'released') : null; const c = !s ? 'free' : s.state === 'on' ? 'on' : s.state === 'pending' ? 'pend' : 'sold'; return '<i class="sd '+c+'" title="Asiento '+n+'">'+n+'</i>'; }).join('');
  return '<section class="card sales" id="salesbox" data-tid="'+esc(t.id)+'">'+
    '<div class="sales-h"><span class="live-dot"><span class="pulse"></span>'+(t.status === 'started'?'Seguimiento del viaje':'Venta de pasajes en vivo')+'</span><small class="muted">'+dayLabel(t.date)+' '+t.time+'</small></div>'+
    '<div class="sold"><b>'+st.sold+'</b><span>de '+t.seats+' pasajes<br>vendidos</span><em>'+soles(st.sold*t.price)+'</em></div>'+
    '<div class="seat-summary"><small>Asientos</small><div class="seatdots" aria-label="Distribución de asientos">'+dots+'</div><div class="seat-legend"><span><i class="seat-key free"></i>Libre</span><span><i class="seat-key sold"></i>Vendido</span><span><i class="seat-key pend"></i>Por confirmar</span><span><i class="seat-key on"></i>Abordó</span></div></div>'+
    '<div class="depart '+ds.cls+'">'+ic(ds.go ? 'check' : 'clock',20)+'<div><b>'+ds.t+'</b><small>'+ds.d+'</small></div></div>'+
    (ds.go && t.status === 'active' ? '<button class="btn ok" data-act="driveOf" data-arg="'+esc(t.id)+'">'+ic('play',18)+'Iniciar viaje ahora</button>' : '')+
    (showConfirmSeats && st.pend ? '<button class="btn sm line" data-act="manifestOf" data-arg="'+esc(t.id)+'">Ir a confirmar asientos</button>' : '')+
  '</section>';
}
function salesActivityPanel(t){
  const m = DB_.man[t.id], events = m ? m.feed.slice(0,4) : [];
  if (!events.length) return '';
  return '<section class="card activity"><h3>Actividad reciente</h3><ul class="feed">'+events.map(e => '<li class="'+e.k+'"><span class="fi">'+ic(e.k === 'compra' ? 'ticket' : 'flag',15)+'</span><span class="ft"><b>'+(e.k === 'compra' ? (e.confirmed ? 'Vendido asiento '+e.seat : 'Por confirmar asiento '+e.seat) : 'Asiento '+e.seat+' liberado')+'</b>'+esc(shortName(e.name))+(e.k === 'compra' ? ' · '+(e.pay === 'plin' ? 'Plin' : 'Yape') : ' · no llegó en 20 min')+'</span><small>'+agoTxt(e.at)+'</small></li>').join('')+'</ul></section>';
}

/* ---------- publicar / editar viaje */
SCREENS.d_create = () => {
  const c = C(); const ed = F.editTrip ? trip(F.editTrip) : null; const v = VT[ed ? ed.vtype : c.veh.type];
  if (ed && F.cdate == null){ F.cfrom = ed.from; F.cdate = ed.date; F.ctime = ed.time; F.cprice = ed.price; F.cseats = ed.seats; }
  const from = F.cfrom || 'tru';
  if (F.cdate == null) F.cdate = ymd(new Date());
  if (F.ctime == null){ const now = new Date(); const nt = TIMES.find(t => t > pad(now.getHours()+1)+':'+pad(now.getMinutes())) || '07:00'; F.ctime = nt; if (nt === '07:00' && now.getHours() >= 19) F.cdate = addDays(1); }
  if (F.cprice == null) F.cprice = v.price;
  if (F.cseats == null) F.cseats = v.seats;
  const veh = ed ? { model:ed.model, plate:ed.plate, color:ed.color, type:ed.vtype } : c.veh;
  return top(ed ? 'Editar viaje' : 'Publicar viaje')+
  '<main class="scr">'+
    '<div class="fld"><label>Sentido</label><div class="seg">'+['tru','chi'].map(k => '<button '+(ed?'disabled ':'data-act="cfrom" data-arg="'+k+'" ')+'aria-pressed="'+(from===k)+'">'+OFF[k].city+' → '+OFF[k==='tru'?'chi':'tru'].city+'</button>').join('')+'</div><span class="hint">Salida desde '+OFF[from].name+' ('+OFF[from].addr+').</span></div>'+
    '<div class="row2">'+field('cdate','Fecha',{type:'date', value:F.cdate})+field('ctime','Hora de salida',{type:'time', value:F.ctime})+'</div>'+
    '<div class="card tight"><div class="off"><span style="width:96px;flex-shrink:0">'+vehSVG(veh.type, veh.color)+'</span><div><b>'+esc(veh.model||v.label)+'</b><small><span class="plate">'+esc(veh.plate||'—')+'</span> · '+v.desc+'</small></div></div></div>'+
    '<div class="row2">'+field('cprice','Precio por asiento (S/)',{type:'number', mode:'decimal', value:F.cprice, hint:'Sugerido: '+soles(v.price)+' · entre S/ 20 y S/ 120'})+field('cseats','Asientos que ofreces',{type:'number', mode:'numeric', value:F.cseats, hint:'Máximo '+v.seats})+'</div>'+
    '<div class="note info">'+ic('info',18)+'<span>'+ (ed ? 'Los pasajeros que ya reservaron recibirán un correo con el cambio. Conservan el precio que pagaron.' : 'Las promociones (anticipada, horario valle y fechas especiales) se aplican solas. VIP asume el descuento.')+'</span></div>'+
    '<p class="hint" id="cerr"></p>'+
  '</main>'+
  '<div class="bar"><button class="btn" data-act="publish">'+ic('check')+(ed?'Guardar cambios':'Publicar viaje')+'</button></div>';
};

/* ---------- lista de pasajeros: cobros, abordaje, calificación */
LOAD.d_manifest = async (p) => {
  await loadMyTrips(); const trips = myTrips(); if (!trips.length) return null;
  const t = (F.mtrip && trips.find(x => x.id === F.mtrip)) || (p.id && trips.find(x => x.id === p.id)) || myNextTrip() || trips[0];
  F.mtrip = t.id; return loadManifest(t);
};
SCREENS.d_manifest = (p) => {
  const trips = myTrips();
  if (!trips.length) return top('Pasajeros', { back:false })+'<main class="scr"><div class="empty">'+ic('users',40)+'<h3 class="h-sec">Todavía no tienes pasajeros</h3><p>Publica un viaje y aquí verás quién reservó, su asiento, su pago y su verificación.</p><button class="btn sm" data-act="newTrip" '+(driverOk()?'':'disabled')+'>Publicar viaje</button>'+(driverOk()?'':'<small class="muted">Primero completa tu verificación.</small>')+'</div></main>';
  const tid = F.mtrip && trips.find(t => t.id === F.mtrip) ? F.mtrip : (myNextTrip()||trips[0]).id;
  const t = trip(tid); const m = DB_.man[tid]; const rows = m ? m.seats : [];
  const on = rows.filter(s => s.state === 'on').length, no = rows.filter(s => s.state === 'released').length, pend = rows.filter(s => s.state === 'sold' || s.state === 'pending').length;
  const finished = t.status === 'finished';
  const cancelled = t.status === 'cancelled';
  return top('Pasajeros', { back:false, sub: OFF[t.from].city+' → '+OFF[t.to].city+' · '+t.time })+
  '<main class="scr manifest">'+
    (trips.length > 1 ? '<div class="tripchips">'+trips.map(x => chip(dayLabel(x.date)+' '+x.time+' · '+OFF[x.from].city.slice(0,3), x.id===tid, 'mtrip', x.id)).join('')+'</div>' : '')+
    (!finished ? '<div class="manifest-overview">'+(!cancelled ? salesPanel(t) + salesActivityPanel(t) : '<div class="note bad">'+ic('flag',18)+'<span>Este viaje fue cancelado y ya no admite reservas ni abordajes.</span></div>')+'</div>' : '')+
    '<aside class="manifest-actions">'+
      (t.status === 'active' || t.status === 'started' ? '<button class="btn dark" data-act="scan" data-arg="'+esc(t.id)+'">'+ic('camera',18)+'Escanear QR del pasajero</button>' : '')+
      '<div class="stats"><div class="stat"><small>Abordaron</small><b>'+on+'</b></div><div class="stat"><small>Por subir</small><b>'+pend+'</b></div><div class="stat"><small>No vino</small><b>'+no+'</b></div></div>'+
      (finished ? '<div class="note ok">'+ic('check',18)+'<span>Viaje terminado. Califica a tus pasajeros: ayuda a otros conductores.</span></div>' : t.status === 'active' ? '<div class="waitbox" id="waitbox">'+waitHTML(t)+'</div>' : '')+
    '</aside>'+
    '<section class="card manifest-people"><div class="manifest-section-head"><h3>Pasajeros</h3><span class="bdg mute">'+rows.length+' registro'+(rows.length===1?'':'s')+'</span></div>'+(rows.length ? rows.map(s => paxRow(t, s, finished, rows)).join('') : '<p class="muted">Aún nadie reservó en esta salida.</p>')+'</section>'+
  '</main>';
};
function waitHTML(t){
  const w = waitInfo(t);
  if (w.el < 0) return '<span class="oi" style="width:42px;height:42px;border-radius:12px;background:#EEF0F3;display:grid;place-items:center">'+ic('clock',22)+'</span><div style="flex:1"><small class="muted" style="font-weight:700">Falta para la salida</small><div class="wt">'+durTxt(-w.el)+'</div></div>';
  if (w.el < WAIT_MIN) return '<span class="oi" style="width:42px;height:42px;border-radius:12px;background:var(--gold);display:grid;place-items:center">'+ic('clock',22)+'</span><div style="flex:1"><small class="muted" style="font-weight:700">Espera de pasajeros (20 min)</small><div class="wt">'+mmss((WAIT_MIN-w.el)*60000)+'</div></div><span class="bdg gold">Esperando</span>';
  return '<span class="oi" style="width:42px;height:42px;border-radius:12px;background:var(--bad-soft);color:var(--bad);display:grid;place-items:center">'+ic('flag',22)+'</span><div style="flex:1"><small class="muted" style="font-weight:700">Pasaron los 20 minutos</small><div style="font-weight:800">Quien no abordó perdió su asiento</div></div>';
}
function paxRow(t, s, finished, rows){
  const mates = rows.filter(x => x.bookingId === s.bookingId && x.state === s.state).map(x => x.seat).sort((a,b) => a-b); const lead = mates[0] === s.seat;
  const av = avatarOf({ name:s.name, photo:s.photo }, 44);
  let acts = '';
  if (s.state === 'released') acts = '<span class="bdg bad">No llegó en 20 min · perdió el asiento</span>';
  else if (s.state === 'pending' && !lead) acts = '<span class="bdg gold">Se confirma junto con el asiento '+mates[0]+'</span>';
  else if (s.state === 'pending') acts = '<div class="acts" style="flex-wrap:wrap"><button class="btn xs line" data-act="viewPay" data-arg="'+esc(t.id)+'|'+s.seat+'">'+ic('doc',15)+'Ver pago</button><button class="btn xs ok" data-act="payOk" data-arg="'+s.paymentId+'">'+ic('check',15)+'Confirmar</button><button class="btn xs red" data-act="payNo" data-arg="'+s.paymentId+'">Rechazar</button></div>';
  else if (finished){ const r = s.myRating || 0; acts = '<div class="acts" aria-label="Calificar pasajero">'+[1,2,3,4,5].map(n => '<button class="ib" style="width:34px;height:34px;border-radius:10px;color:'+(n<=r?'var(--gold)':'#C9CDD5')+'" data-act="rpax" data-arg="'+esc(t.id)+'|'+s.seat+'|'+n+'" aria-label="'+n+' estrellas">'+starI(16)+'</button>').join('')+'</div>'; }
  else if (s.state === 'on') acts = '<span class="bdg ok">'+ic('check',12)+'Abordó</span>';
  else acts = '<div class="acts" style="align-items:center;flex-wrap:wrap"><button class="btn xs ok" data-act="board" data-arg="'+esc(t.id)+'|'+s.seat+'">'+ic('check',15)+'Abordó</button><span class="bdg gold">'+(waitInfo(t).el < 0 ? 'Por llegar' : 'Si no llega en '+Math.max(1,Math.ceil(WAIT_MIN - waitInfo(t).el))+' min, pierde el asiento')+'</span></div>';
  return '<div class="pax">'+av+'<div><div class="ph"><b>'+esc(s.name)+'</b><span class="seatno">Asiento '+s.seat+'</span></div>'+
    '<div class="meta"><span class="bdg ok">'+ic('check',11)+'DNI</span>'+(s.trusted?'<span class="bdg ok">'+ic('check',11)+'Pasajero confiable</span>':'')+'<span class="bdg mute">'+starI(11)+' '+(s.rating==null?'Nuevo':Number(s.rating).toFixed(1))+'</span>'+(s.phone?'<a class="bdg info" href="tel:'+esc(s.phone)+'">'+ic('phone',11)+fmtPhone(s.phone)+'</a>':'')+'</div>'+
    '<div class="meta"><span class="bdg '+(s.state==='pending'?'gold':'info')+'">'+ic('money',12)+(s.method==='paypal'?'PayPal':s.method==='plin'?'Plin':'Yape')+' · '+(s.state==='pending'?'Por confirmar'+(lead?' '+soles(s.amount||0)+(mates.length>1?' ('+mates.length+' asientos)':''):''):'Pagado')+'</span><span class="bdg mute mono">'+esc(s.code)+'</span></div>'+acts+'</div></div>';
}

/* ---------- en ruta: el GPS es el del celular del conductor */
function dTrip(){ const trips = myTrips(); return (F.dtrip && trips.find(t => t.id === F.dtrip)) || trips.find(t => t.status === 'started') || myNextTrip(); }
LOAD.d_live = async () => { await loadMyTrips(); const t = dTrip(); if (!t) return null; resumeGps(); return loadManifest(t); };
SCREENS.d_live = () => {
  const t = dTrip();
  if (!t) return top('En ruta', { back:false })+'<main class="scr"><div class="empty">'+ic('route',40)+'<h3 class="h-sec">Sin viaje en curso</h3><p>Cuando inicies una salida, tu ubicación se transmite a los pasajeros y a la central.</p><button class="btn sm" data-act="tab" data-arg="d_home">Ir al panel</button></div></main>';
  F.liveTrip = t.id;
  return top('En ruta', { back:false, sub: OFF[t.from].city+' → '+OFF[t.to].city+' · '+t.time })+'<main class="scr">'+liveView(t, 'd')+'</main>';
};
let gpsWarned = false;
function startWatch(tid){
  if (!navigator.geolocation) return toast('Tu navegador no tiene GPS.','bad');
  stopWatch(); GPSW.tripId = tid; GPSW.arrived = false;
  GPSW.id = navigator.geolocation.watchPosition(pos => {
    const c = pos.coords; const spd = c.speed != null && isFinite(c.speed) ? Math.round(c.speed*3.6) : null;
    DB_.live[tid] = { lat:c.latitude, lon:c.longitude, speed:spd || 0, at:new Date().toISOString() };
    const now = Date.now();
    if (now - GPSW.last >= 8000){ GPSW.last = now; POST('/trips/'+encodeURIComponent(tid)+'/location', { lat:c.latitude, lon:c.longitude, speed:spd }).then(() => { gpsWarned = false; }).catch(e => { if (e.status === 409) return stopWatch(); if (!gpsWarned){ gpsWarned = true; toast('No pudimos enviar tu ubicación. Revisa tu internet; seguimos intentando.','bad'); } }); }
    const t = trip(tid); if (t && !GPSW.arrived && liveOf(t).p >= 0.985 && t.status === 'started'){ GPSW.arrived = true; finishTripNow(tid, true); }
  }, err => { stopWatch(); toast(err && err.code === 1 ? 'Activa el permiso de ubicación del navegador para transmitir tu GPS.' : 'No pudimos leer tu GPS. Revisa que esté encendido.','bad'); if (cur().s === 'd_live') render(true); }, { enableHighAccuracy:true, maximumAge:5000, timeout:25000 });
}
function stopWatch(){ if (GPSW.id != null){ try{ navigator.geolocation.clearWatch(GPSW.id); }catch(e){} } GPSW.id = null; GPSW.tripId = null; }
async function finishTripNow(tid, auto){
  try{ await POST('/trips/'+encodeURIComponent(tid)+'/finish'); stopWatch(); const t = trip(tid); if (t) t.status = 'finished'; await loadMyTrips().catch(()=>{}); render(true); const destination = t && OFF[t.to] ? OFF[t.to].city : 'destino'; toast(auto ? 'Llegaste a tu destino. Viaje terminado.' : 'Llegada a '+destination+' confirmada. Ya puedes calificar a tus pasajeros.'); }
  catch(e){ GPSW.arrived = false; fail(e); }
}

LOAD.d_reviews = async () => { const r = await GET('/drivers/me/reviews'); DB_.revs.me = r.reviews; return r; };
SCREENS.d_reviews = () => top('Tus reseñas')+'<main class="scr"><section class="card">'+((DB_.revs.me||[]).map(revHTML).join('') || '<p class="muted">Sin reseñas aún.</p>')+'</section></main>';

/* ---------- perfil del conductor */
LOAD.d_profile = refreshMe;
SCREENS.d_profile = () => {
  const c = C(); const v = VT[c.veh.type]; const vs = vStatus('conductor');
  const docs = [['DNI', ME.dni], ['Licencia', c.lic.num ? c.lic.num+' · '+c.lic.cat : null], ['SOAT', c.soat.until ? 'Vence '+parseYmd(c.soat.until).toLocaleDateString('es-PE') : null], ['Revisión técnica', c.rt ? 'Vigente' : null], ['Antecedentes', c.ant ? 'Subido' : null], ['Cobro', [c.yape && 'Yape '+fmtPhone(c.yape), c.plin && 'Plin '+fmtPhone(c.plin)].filter(Boolean).join(' · ') || null]];
  return top('Perfil', { back:false })+
  '<main class="scr profile-screen">'+
    '<section class="card profile-hero">'+avatarMe(72)+'<div class="profile-identity"><h2 class="h-sec">'+esc(ME.name)+'</h2><span>'+esc(ME.email)+'</span><span>'+esc(fmtPhone(ME.phone))+'</span></div>'+verBadge({verified:vs.st==='approved'})+'</section>'+
    '<button class="btn line" data-act="nav" data-arg="editProfile">Editar mis datos</button>'+vBanner()+
    '<h3 class="profile-heading">Tu actividad</h3>'+
    '<section class="card profile-vehicle"><div class="profile-vehicle-media">'+(c.veh.ext?'<img src="'+esc(c.veh.ext)+'" alt="Tu vehículo">':vehSVG(c.veh.type, c.veh.color))+'</div><div class="profile-vehicle-info"><h3>Tu vehículo</h3><b>'+esc(c.veh.model||v.label)+'</b><span class="plate">'+esc(c.veh.plate||'—')+'</span><small class="muted">'+v.desc+'</small><button class="btn sm line" data-act="nav" data-arg="verif">Editar vehículo</button></div></section>'+
    '<section class="card"><h3>Documentos</h3>'+docs.map(d => '<div class="kv"><span>'+d[0]+'</span>'+(d[1]?'<b>'+esc(d[1])+' <span style="color:var(--ok)">✓</span></b>':'<span class="bdg gold">Pendiente</span>')+'</div>').join('')+'<button class="btn sm line" data-act="nav" data-arg="verif">Actualizar documentos</button></section>'+
    '<button class="btn line" data-act="nav" data-arg="d_reviews">'+starI(18)+'Mis reseñas</button><h3 class="profile-heading">Ayuda y cuenta</h3>'+
    '<a class="btn line" href="https://wa.me/51972295066?text=Hola%2C%20necesito%20ayuda%20con%20VIP%20Ruta%20Segura" target="_blank" rel="noopener">'+ic('chat')+'Hablar con un asesor por WhatsApp</a><button class="link" data-act="terms">Términos y privacidad</button>'+
    (EDIT.can ? '<button class="btn dark" data-act="editOpen">'+ic('edit')+'Editar textos de la app</button>' : '')+
    '<button class="btn line" data-act="switchRole" data-arg="pasajero">'+ic('seat')+'Cambiar a modo pasajero</button>'+
    '<button class="btn line" data-act="logout">'+ic('logout')+'Cerrar sesión</button>'+
  '</main>';
};
