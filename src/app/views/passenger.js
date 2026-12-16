/* =========================================================
   Cargadores: cada pantalla pide al servidor lo que necesita
   ========================================================= */
const LOAD = {};
async function refreshMe(){
  const r = await GET('/me');
  if (!r.me){ const e = new Error('Tu sesión terminó. Ingresa otra vez.'); e.status = 401; throw e; }
  ME = r.me; return r;
}
async function loadBookings(){ const r = await GET('/bookings'); DB_.bookings = r.bookings; cacheDrivers(r.drivers); cacheTrips(r.bookings.map(b => b.trip)); return r; }
async function loadTripFull(id){
  const r = await GET('/trips/'+encodeURIComponent(id)); cacheTrips([r.trip]); cacheDrivers(r.drivers); DB_.pay[r.trip.id] = r.pay; setSeatState(r.trip, r.seatState); DB_.revs[r.trip.driverId] = r.reviews; return r;
}
const bookingById = id => DB_.bookings.find(b => b.id === id) || null;
function agoTxt(ts){ const m = Math.floor((Date.now() - new Date(ts).getTime())/60000); if (m < 1) return 'ahora'; if (m < 60) return 'hace '+m+' min'; if (m < 1440) return 'hace '+Math.floor(m/60)+' h'; return 'hace '+Math.floor(m/1440)+' d'; }
function revHTML(r){
  return '<div class="rev"><div class="rh"><b>'+esc(r.a||'Pasajero')+'</b><span class="stars">'+Array.from({length:5},(_,i)=>starI(12, i<r.s)).join('')+'</span></div>'+(r.t?'<p>'+esc(r.t)+'</p>':'')+
   '<div class="tags">'+(r.tags||[]).map(x => '<span class="bdg mute">'+esc(x)+'</span>').join('')+'</div><small class="muted">'+(r.at?agoTxt(r.at):'')+'</small></div>';
}
function isFinished(b){
  const t = b.trip; if (b.noShow || ['rechazado','cancelado'].indexOf(b.status) >= 0) return true;
  if (t.status === 'finished' || t.status === 'cancelled') return true;
  return t.status === 'active' && depDate(t).getTime() + (TRIP_MIN+60)*60000 < Date.now();
}
function nextBooking(){
  const up = DB_.bookings.filter(b => (b.status === 'confirmado' || b.status === 'por_confirmar') && !isFinished(b)).sort((a,b) => depDate(a.trip) - depDate(b.trip));
  return up[0] || null;
}
const statusBdg = b => b.noShow ? '<span class="bdg bad">Asiento perdido</span>' : b.status === 'rechazado' ? '<span class="bdg bad">Pago rechazado</span>' : b.status === 'cancelado' ? '<span class="bdg bad">Cancelado</span>' : b.status === 'por_confirmar' ? '<span class="bdg gold">Por confirmar</span>' : isFinished(b) ? '<span class="bdg mute">Finalizado</span>' : '<span class="bdg ok">Confirmado</span>';

/* ---------- inicio pasajero */
function tripDateKey(from, type, month){ return from+'|'+type+'|'+month; }
function tripDates(from, type, month){ return DB_.availability[tripDateKey(from,type,month)] || []; }
function dateSchedules(date, from=S.search.from, type=S.search.type){
  return tripDates(from,type,monthOf(date)).find(item => item.date === date) || null;
}
async function loadTripDates(month, force){
  const key = tripDateKey(S.search.from,S.search.type,month);
  if (!force && Object.prototype.hasOwnProperty.call(DB_.availability,key)) return DB_.availability[key];
  const r = await GET('/trips/dates?from='+encodeURIComponent(S.search.from)+'&month='+encodeURIComponent(month)+'&type='+encodeURIComponent(S.search.type));
  DB_.availability[key] = r.dates || [];
  return DB_.availability[key];
}
async function refreshQuickAvailability(){
  const months = [...new Set([monthOf(S.search.date),monthOf(addDays(2))])];
  await Promise.all(months.map(month => loadTripDates(month,true)));
}
function calendarHtml(month){
  const parts = month.split('-').map(Number), year = parts[0], monthIndex = parts[1]-1;
  const first = new Date(year,monthIndex,1), days = new Date(year,monthIndex+1,0).getDate();
  const available = new Map(tripDates(S.search.from,S.search.type,month).map(item => [item.date,item]));
  const cells = [];
  for (let i=0;i<first.getDay();i++) cells.push('<span class="cal-day outside" aria-hidden="true"></span>');
  for (let day=1;day<=days;day++){
    const date = year+'-'+pad(monthIndex+1)+'-'+pad(day), info = available.get(date), selected = !!info && S.search.date===date;
    const label = parseYmd(date).toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long'});
    cells.push('<button type="button" class="cal-day'+(selected?' selected':'')+(info?' has-trips':'')+'" data-act="date" data-arg="'+date+'" '+(info?'':'disabled')+' aria-pressed="'+selected+'" aria-label="'+esc(label+(info?', '+info.schedules+' horarios disponibles':', sin horarios disponibles'))+'">'+day+(info?'<i aria-hidden="true"></i>':'')+'</button>');
  }
  while (cells.length%7) cells.push('<span class="cal-day outside" aria-hidden="true"></span>');
  const prev = shiftMonth(month,-1), current = monthOf(addDays(0)), currentInfo = monthOf(S.search.date)===month ? dateSchedules(S.search.date) : null;
  const summary = currentInfo
    ? '<p class="cal-summary">'+currentInfo.schedules+' horario'+(currentInfo.schedules===1?'':'s')+' disponible'+(currentInfo.schedules===1?'':'s')+' · '+currentInfo.times.join(', ')+'</p>'
    : '<p class="cal-summary">Solo puedes elegir días con horarios disponibles.</p>';
  return '<div class="date-calendar" id="trip-calendar" role="dialog" aria-label="Elige una fecha con viajes">'+
    '<div class="cal-head"><button type="button" class="cal-nav" data-act="calendarMonth" data-arg="-1" '+(prev<current?'disabled':'')+' aria-label="Mes anterior">‹</button><b aria-live="polite">'+monthLabel(month)+'</b><button type="button" class="cal-nav" data-act="calendarMonth" data-arg="1" aria-label="Mes siguiente">›</button></div>'+
    '<div class="cal-grid" aria-label="'+esc(monthLabel(month))+'"><span class="cal-weekday">Do</span><span class="cal-weekday">Lu</span><span class="cal-weekday">Ma</span><span class="cal-weekday">Mi</span><span class="cal-weekday">Ju</span><span class="cal-weekday">Vi</span><span class="cal-weekday">Sá</span>'+cells.join('')+'</div>'+
    summary+
  '</div>';
}
LOAD.p_home = async () => {
  await refreshMe();
  await loadBookings();
  await refreshQuickAvailability();
};
SCREENS.p_home = () => {
  const a = P(), s = S.search, to = s.from === 'tru' ? 'chi' : 'tru';
  const vs = vStatus('pasajero'); const nb = nextBooking(); const ns = nextSpecial();
  const dates = [0,1,2].map(n => addDays(n)), hasSelectedDate = !!dateSchedules(s.date);
  return '<header class="top brand">'+logoH(32)+'<button class="ib" data-act="tab" data-arg="p_profile" aria-label="Perfil" style="border-radius:50%;overflow:hidden">'+avatarMe(40)+'</button></header>'+
  '<main class="scr">'+
    '<div class="home-hi"><h2 class="h-xl">Hola, '+esc(firstName(a.name))+'.<br><span>¿Cuándo viajas?</span></h2></div>'+
    (nb ? nextCard(nb) : '')+
    '<section class="card search" aria-label="Buscar viaje">'+
      '<div class="od"><div class="od-row"><span class="dot o"></span><div><small>Sales de</small><b>'+OFF[s.from].city+'</b><span>'+OFF[s.from].addr+'</span></div></div><div class="od-row"><span class="dot d"></span><div><small>Llegas a</small><b>'+OFF[to].city+'</b><span>'+OFF[to].addr+'</span></div></div><button class="swap" data-act="swap" aria-label="Invertir origen y destino">'+ic('swap',20)+'</button></div>'+
      '<div class="date-picker-field"><div class="lbl">Fecha</div><div class="chips">'+dates.map(d => {
        const info = dateSchedules(d);
        return '<button type="button" class="chip quick-date" data-act="date" data-arg="'+d+'" '+(info?'':'disabled')+' aria-pressed="'+(!!info&&s.date===d)+'">'+dayLabel(d)+'</button>';
      }).join('')+'<button type="button" class="chip datepick" data-act="toggleCalendar" aria-expanded="'+!!F.calendarOpen+'" aria-controls="trip-calendar" aria-label="Abrir calendario">'+ic('cal',16)+(hasSelectedDate?dayLabel(s.date):'Elegir fecha')+'</button></div>'+(hasSelectedDate?'':'<small class="hint">No hay horarios disponibles para esta fecha. Elige una fecha marcada en el calendario.</small>')+(F.calendarOpen?calendarHtml(F.calendarMonth||monthOf(s.date)):'')+'</div>'+
      '<div><div class="lbl" style="margin-bottom:8px">Vehículo</div><div class="chips">'+['all','auto','camioneta','minivan'].map(k => chip(k==='all'?'Todos':VT[k].label, s.type===k, 'vtype', k)).join('')+'</div></div>'+
      '<div class="paxrow"><div><div class="lbl">Pasajeros</div><small class="muted">Puedes elegir varios asientos</small></div><div class="stepper"><button data-act="pax" data-arg="-1" aria-label="Menos pasajeros">−</button><b aria-live="polite">'+s.pax+'</b><button data-act="pax" data-arg="1" aria-label="Más pasajeros">+</button></div></div>'+
      '<button class="btn" data-act="search" '+(hasSelectedDate?'':'disabled')+'>'+ic('route')+'Ver horarios disponibles</button>'+
    '</section>'+
    (vs.st !== 'approved' ? '<button class="card tight" data-act="nav" data-arg="verif" style="text-align:left;border-color:#F2D57A;background:#FFFBEA"><div class="off"><span class="oi" style="background:var(--gold);color:var(--ink)">'+ic('shield',22)+'</span><div><b>'+(vs.st==='pending'?'Tu verificación está en revisión':vs.st==='rejected'?'Corrige tu verificación':'Gana la insignia «Pasajero confiable»')+'</b><small>'+(vs.st==='pending'?'El administrador revisa tu selfie y tu DNI.':'Sube tu selfie y tu DNI. Toma 2 minutos.')+'</small></div>'+ic('chev')+'</div></button>' : '')+
    '<div class="sec-h"><h3>Promociones</h3><small class="muted">Se aplican solas</small></div>'+
    '<div class="hscroll">'+promoCards(ns)+'</div>'+
    '<div class="sec-h"><h3>Oficinas</h3></div>'+
    ['tru','chi'].map(k => '<div class="card tight"><div class="off"><span class="oi">'+ic('pin',22)+'</span><div><b>'+OFF[k].name+'</b><small>'+OFF[k].addr+'</small></div><a class="btn xs line" href="'+mapsLink(k)+'" target="_blank" rel="noopener">Mapa</a></div></div>').join('')+
  '</main>';
};
function nextCard(b){
  const t = b.trip, d = driverFor(t); const ms = depDate(t) - nowSim();
  return '<section class="card nextc"><div style="display:flex;justify-content:space-between;align-items:center"><span class="eb">Tu próximo viaje</span><span class="bdg gold" data-dep="'+depDate(t).getTime()+'">'+untilTxt(ms)+'</span></div>'+
    '<div style="display:flex;align-items:center;gap:10px"><b style="font-family:var(--f-display);font-stretch:115%;font-weight:900;font-size:22px">'+OFF[t.from].city+' → '+OFF[t.to].city+'</b></div>'+
    '<div class="kv"><span>'+dayLabel(t.date)+' · '+t.time+'</span><b>Asiento '+b.seats.join(', ')+'</b></div><div class="kv"><span>'+esc(d.model)+(b.status==='por_confirmar'?' · pago por confirmar':'')+'</span><b class="mono">'+esc(d.plate)+'</b></div>'+
    '<div class="actions2"><button class="btn sm" data-act="ticket" data-arg="'+b.id+'">'+ic('ticket',18)+'Boleto</button><button class="btn sm line" style="background:transparent;color:#fff;border-color:#4A505C" data-act="liveB" data-arg="'+b.id+'">'+ic('live',18)+'En vivo</button></div></section>';
}

/* ---------- resultados */
LOAD.p_results = async () => { const s = S.search; const r = await GET('/trips?from='+s.from+'&date='+s.date); cacheTrips(r.trips); cacheDrivers(r.drivers); DB_.results = r.trips.map(t => t.id); return r; };
SCREENS.p_results = () => {
  const s = S.search; const to = s.from === 'tru' ? 'chi' : 'tru';
  const all = (DB_.results || []).map(trip).filter(Boolean); const list = all.filter(t => s.type === 'all' || t.vtype === s.type);
  const avail = list.filter(t => t.status === 'active' && depDate(t) >= nowSim() && t.free > 0);
  return top(OFF[s.from].city+' → '+OFF[to].city, { sub: dateLong(s.date) })+
  '<main class="scr">'+
    '<div class="chips" style="flex-wrap:nowrap;overflow-x:auto;margin-inline:-16px;padding-inline:16px;scrollbar-width:none">'+['all','auto','camioneta','minivan'].map(k => chip(k==='all'?'Todos':VT[k].label, s.type===k, 'vtypeR', k)).join('')+'</div>'+
    '<p class="muted" style="font-size:13.5px"><b style="color:var(--ink)">'+avail.length+' salidas disponibles</b> · Sales de '+OFF[s.from].addr+'</p>'+
    (list.length ? list.map(tripCard).join('') : '<div class="empty"><h3 class="h-sec">'+(all.length ? 'No hay salidas con ese filtro' : 'Todavía no hay salidas publicadas para este día')+'</h3><p>'+(all.length ? '' : 'Prueba con otra fecha o con el sentido contrario.')+'</p>'+(all.length ? '<button class="btn sm line" data-act="vtypeR" data-arg="all">Ver todos los vehículos</button>' : '<button class="btn sm line" data-act="swap2">Probar el otro sentido</button>')+'</div>')+
  '</main>';
};

/* ---------- detalle del viaje */
LOAD.p_trip = p => loadTripFull(p.id);
SCREENS.p_trip = (p) => {
  const t = trip(p.id); if (!t) return top('Viaje')+'<main class="scr"><div class="empty">Este viaje ya no está disponible.</div></main>';
  const d = driverFor(t), v = VT[t.vtype]; const tab = F.vtab || 'ext'; const free = t.free;
  const pr = promoFor(t); const unit = t.price, fin = pr ? unit*(1-pr.pct/100) : unit;
  const ph = d.photos || {};
  let gal = '';
  if (tab === 'ext') gal = ph.ext ? '<img src="'+esc(ph.ext)+'" alt="Foto exterior del vehículo">' : vehSVG(t.vtype, d.color);
  else if (tab === 'int') gal = ph.int ? '<img src="'+esc(ph.int)+'" alt="Foto del interior">' : seatMap(t,false);
  else gal = ph.bag ? '<img src="'+esc(ph.bag)+'" alt="Foto de la maletera">' : '<div style="display:flex;gap:14px;align-items:center;padding:8px 4px"><span class="oi" style="width:64px;height:64px;border-radius:18px;background:var(--asphalt);color:var(--gold);display:grid;place-items:center">'+ic('bag',32)+'</span><div><b>Equipaje incluido</b><p style="font-size:14px;color:var(--ink2)">'+v.bags+'. Si llevas algo más grande, avísale al conductor.</p></div></div>';
  const revs = DB_.revs[t.driverId] || [];
  return top(t.time+' · '+v.label, { sub: OFF[t.from].city+' → '+OFF[t.to].city+' · '+dayLabel(t.date) })+
  '<main class="scr">'+
    '<section class="hero-veh"><div class="gal-cap"><span class="eb">Conoce tu vehículo</span><span class="plate">'+esc(d.plate)+'</span></div>'+gal+
      '<div class="seg" role="tablist">'+[['ext','Exterior'],['int','Interior'],['bag','Maletera']].map(x => '<button role="tab" data-act="vtab" data-arg="'+x[0]+'" aria-pressed="'+(tab===x[0])+'">'+x[1]+'</button>').join('')+'</div>'+
      '<div class="amen">'+v.feats.map((f,i) => '<span>'+ic(['snow','belt','bolt','users'][i],16)+f+'</span>').join('')+'</div>'+
      (ph.ext || ph.int ? '' : '<small class="muted">Ilustración de referencia: el conductor aún no subió fotos.</small>')+
    '</section>'+
    '<section class="note info">'+ic('bag',20)+'<span><b>Equipaje incluido por asiento:</b> '+esc(v.bags)+'. Si llevas más, consulta al conductor antes de reservar.</span></section>'+
    '<section class="card"><div class="drvcard">'+avatarOf(d,58)+'<div><b>'+esc(d.name)+'</b><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:3px">'+verBadge(d)+'<span class="stars">'+starI(13)+ratingTxt(d.id)+'</span><small class="muted">'+(d.trips ? d.trips.toLocaleString('es-PE')+' viajes · ' : '')+'desde '+d.since+'</small></div></div></div>'+
      (d.verified ? '<ul class="checks"><li>'+ic('check',15)+'DNI validado</li><li>'+ic('check',15)+'Licencia '+esc(d.lic)+' revisada</li><li>'+ic('check',15)+'SOAT y revisión técnica</li><li>'+ic('check',15)+'Antecedentes revisados</li></ul>' : '')+'</section>'+
    '<section class="card"><h3>Recorrido</h3><div class="timeline">'+
      '<div class="tl-dot"><i></i><em></em></div><div class="tl-t"><b>'+t.time+'</b>'+OFF[t.from].name+'<br><small class="muted">'+OFF[t.from].addr+'</small> · <a href="'+mapsLink(t.from)+'" target="_blank" rel="noopener" style="color:var(--info);font-weight:700;font-size:13px">Cómo llegar</a></div>'+
      '<div class="tl-dot"><i class="g"></i></div><div class="tl-t" style="padding-bottom:0"><b>'+addMin(t.time,TRIP_MIN)+'</b>'+OFF[t.to].name+'<br><small class="muted">'+OFF[t.to].addr+'</small></div>'+
    '</div><div class="note">'+ic('clock',18)+'<span>Llega 15 min antes. El conductor espera como máximo 20 min después de la salida; si no llegas, pierdes el asiento.</span></div></section>'+
    '<section class="card"><div class="sec-h" style="margin:0"><h3>Reseñas</h3><span class="stars">'+starI(14)+ratingTxt(d.id)+' <small class="muted" style="font-weight:600">('+(d.reviews||0)+')</small></span></div>'+
      (revs.length ? revs.map(revHTML).join('') : '<p class="muted" style="font-size:14px">Aún no tiene reseñas. Sé la primera persona en calificarlo.</p>')+
    '</section>'+
  '</main>'+
  '<div class="bar"><div class="tot"><small>'+(pr?pr.name+' −'+pr.pct+'%':'Por asiento')+'</small><b>'+soles(fin)+'</b></div><button class="btn" data-act="toSeats" data-arg="'+esc(t.id)+'" '+(free===0||depDate(t)<nowSim()||t.status!=='active'?'disabled':'')+'>Elegir mi asiento ('+free+' libres)</button></div>';
};

/* ---------- asientos (se guardan en el servidor 10 minutos) */
LOAD.p_seats = async (p) => {
  let t = trip(p.id);
  if (!t){ const full = await loadTripFull(p.id); t = full.trip; }
  const r = await GET('/trips/'+encodeURIComponent(p.id)+'/seats');
  if (r.trip){ cacheTrips([r.trip]); t = r.trip; }
  setSeatState(t, r.seatState); syncHold(t); return Object.assign({}, r, { trip:t });
};
function syncHold(t){ const si = seatInfo(t); hold.tripId = t.id; hold.seats = si.holding.slice(); hold.until = si.holdUntil ? Date.parse(si.holdUntil) : 0; hold.bookingId = si.holdId || null; }
function holdTotal(t, sel){
  const pr = promoFor(t);
  return { pr, sub:sel*t.price, total: sel * t.price * (pr ? 1 - pr.pct/100 : 1) };
}
SCREENS.p_seats = (p) => {
  const t = trip(p.id); if (!t) return top('Asientos')+'<main class="scr"><div class="empty">Este viaje ya no está disponible.</div></main>';
  const si = seatInfo(t); const sel = si.holding.length; const occ = si.occupied.length; const others = occ - sel;
  const free = t.seats - occ; const ht = holdTotal(t, sel); const d = driverFor(t);
  return top('Elige tu asiento', { sub: t.time+' · '+VT[t.vtype].label+' · '+d.plate })+
  '<main class="scr">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div class="occbar" style="flex:1;min-width:160px"><small class="muted" style="font-weight:700"><span id="occtxt">'+free+' libres · '+sel+' elegidos · '+others+' ocupados</span></small><div class="ob"><i style="width:'+(others/t.seats*100)+'%;background:#B7BCC5"></i><i style="width:'+(sel/t.seats*100)+'%;background:var(--gold)"></i></div></div>'+
    (sel ? '<span class="holdchip">'+ic('clock',15)+'Guardado por <b data-hold class="tab">'+mmss(hold.until-Date.now())+'</b></span>' : '')+'</div>'+
    seatMap(t, true)+ legend()+
    (S.search.pax > 1 ? '<div class="note info">'+ic('info',18)+'Reserva un asiento por operación. Repite el proceso para cada pasajero.</div>' : '')+
  '</main>'+
  '<div class="bar"><div class="tot"><small>'+(sel ? 'Asiento'+(sel>1?'s':'')+' '+si.holding.slice().sort((a,b)=>a-b).join(', ')+(ht.pr?' · '+ht.pr.name+' −'+ht.pr.pct+'%':'') : 'Elige un asiento')+'</small><b>'+soles(ht.total)+'</b></div><button class="btn" data-act="toPay" '+(sel?'':'disabled')+'>Ir a pagar '+ic('chev',20)+'</button></div>';
};

/* ---------- pago: Yape/Plin al conductor o PayPal en línea ---------- */
LOAD.p_pay = async () => {
  const t = trip(hold.tripId); if (!t) return null;
  const selected = hold.seats.slice(), until = hold.until, bookingId = hold.bookingId;
  const r = await loadTripFull(t.id);
  try { DB_.paypal = await GET('/paypal/config'); } catch (_) { DB_.paypal = { enabled:false }; }
  if (selected.length && !seatInfo(r.trip).holding.length) {
    const state = seatInfo(r.trip), occupied = new Set(state.occupied);
    selected.forEach(seat => occupied.add(seat));
    setSeatState(r.trip, Object.assign({}, state, {
      occupied:[...occupied], holding:selected, holdUntil:until ? new Date(until).toISOString() : null, holdId:bookingId
    }));
  }
  syncHold(r.trip); return r;
};
function payMethods(t){ const p = DB_.pay[t.id] || {}; const methods = ['yape','plin'].filter(m => p[m]); if (DB_.paypal?.enabled) methods.push('paypal'); return methods; }
const fmtPhone = s => String(s||'').replace(/(\d{3})(\d{3})(\d{3})/,'$1 $2 $3');
const PAYPAL_PENDING_KEY = 'vip.paypal.pending';
let paypalPendingMemory = null;
function pendingPaypal(){ if (paypalPendingMemory) return paypalPendingMemory; try { return JSON.parse(sessionStorage.getItem(PAYPAL_PENDING_KEY) || 'null'); } catch (_) { return null; } }
function savePendingPaypal(payload){ paypalPendingMemory = payload; try { sessionStorage.setItem(PAYPAL_PENDING_KEY, JSON.stringify(payload)); } catch (_) {} }
async function completePaypal(){
  const pending = pendingPaypal(); if (!pending) throw new Error('No encontramos un pago PayPal pendiente de registrar.');
  const r = await POST('/bookings/'+encodeURIComponent(pending.bookingId)+'/paypal/complete', pending);
  paypalPendingMemory = null; try { sessionStorage.removeItem(PAYPAL_PENDING_KEY); } catch (_) {}
  const bid = r.booking.id; hold = { tripId:null, bookingId:null, seats:[], until:0 };
  stack = [{ s:'p_home' }, { s:'p_ticket', p:{ bid, fresh:true } }]; render();
  toast('Pago con PayPal registrado. Tu asiento está confirmado.','ok');
}
SCREENS.p_pay = () => {
  const t = trip(hold.tripId); const si = t ? seatInfo(t) : null;
  if ((!t || !si.holding.length) && pendingPaypal()) return top('Pago PayPal')+'<main class="scr"><div class="note info"><span>PayPal capturó el pago, pero falta terminar el registro de tu reserva. No vuelvas a pagar.</span></div><button class="btn dark" data-act="paypalRetry">Completar mi reserva</button><p class="hint">Si no se completa, contacta a VIP Ruta Segura e indica la operación '+esc(pendingPaypal().captureId)+'.</p></main>';
  if (!t || !si.holding.length) return top('Pago')+'<main class="scr"><div class="empty"><h3 class="h-sec">Tu reserva expiró</h3><p>Vuelve a elegir tu asiento.</p><button class="btn sm" data-act="back">Volver</button></div></main>';
  const d = driverFor(t); const ms = payMethods(t); const m = ms.indexOf(F.method) >= 0 ? F.method : ms[0]; F.method = m;
  const choices = DB_.paypal?.enabled ? ms : [...ms, 'paypal'];
  const ht = holdTotal(t, si.holding.length); const num = (DB_.pay[t.id] || {})[m];
  const label = m === 'yape' ? 'Yape' : m === 'plin' ? 'Plin' : 'PayPal';
  const manual = m !== 'paypal';
  return top('Pago', { sub: 'Paso final' })+
  '<main class="scr">'+
    '<section class="card tight"><div class="off">'+avatarOf(d,40)+'<div><b>'+OFF[t.from].city+' → '+OFF[t.to].city+'</b><small>'+dateLong(t.date)+' · '+t.time+' · '+esc(d.model)+' <span class="plate">'+esc(d.plate)+'</span></small></div></div><div class="divider"></div>'+
      '<div class="kv"><span>Asiento'+(si.holding.length>1?'s':'')+' '+si.holding.slice().sort((a,b)=>a-b).join(', ')+' × '+soles(t.price)+'</span><b>'+soles(ht.sub)+'</b></div>'+
      (ht.pr ? '<div class="kv"><span style="color:var(--ok);font-weight:700">'+ht.pr.name+' (−'+ht.pr.pct+'%)</span><b style="color:var(--ok)">−'+soles(ht.sub-ht.total)+'</b></div>' : '')+
      '<div class="kv" style="font-size:16px"><span style="color:var(--ink);font-weight:800">Total a pagar</span><b style="font-size:18px">'+soles(ht.total)+'</b></div>'+
      '<span class="holdchip" style="align-self:flex-start">'+ic('clock',15)+'Asiento guardado por <b data-hold class="tab">'+mmss(hold.until-Date.now())+'</b></span>'+
    '</section>'+
    '<div class="lbl">Elige cómo pagar</div><div class="methods" role="group" aria-label="Método de pago">'+choices.map(x => '<button class="meth meth-'+x+'" data-act="method" data-arg="'+x+'" aria-pressed="'+(m===x)+'"'+(x==='paypal'&&!DB_.paypal?.enabled?' disabled title="PayPal pendiente de activación"':'')+'><img src="assets/payments/'+x+(x==='paypal'?'.svg':'.png')+'" alt="" aria-hidden="true"><span>'+({yape:'Yape',plin:'Plin',paypal:'PayPal'}[x])+'</span>'+(x==='paypal'&&!DB_.paypal?.enabled?'<small>Pendiente de activación</small>':'')+'</button>').join('')+'</div>'+
    (ms.length ? (manual ? '<section class="card"><ol class="steps" style="margin:0"><li><div><b>Paga '+soles(ht.total)+' por '+label+'</b><span>Al número <b class="mono">'+fmtPhone(num)+'</b> a nombre de <b>'+esc(shortName(d.name))+'</b>.</span></div></li><li><div><b>Guarda tu comprobante</b><span>Anota el número de operación y toma una captura.</span></div></li><li><div><b>Súbelo aquí</b><span>El conductor revisa que le llegó y confirma tu asiento.</span></div></li></ol>'+
      '<button class="btn sm line" data-act="copyNum" data-arg="'+num+'">'+ic('copy',16)+'Copiar número</button></section>'+
      '<section class="card">'+field('opno','Número de operación',{ph:'Ej. 12345678', max:20, value:F.opno})+uplBox('capture','Captura de tu pago','Foto o captura del comprobante', F.capture, 'camera')+'</section>' :
      '<section class="card paypal-checkout"><div class="paypal-summary"><img src="assets/payments/paypal.svg" alt="PayPal"><div><b>Cobro seguro con PayPal</b><small>Se cobrará aproximadamente USD '+(ht.total/DB_.paypal.penPerUsd).toFixed(2)+' · Tipo de cambio: S/ '+Number(DB_.paypal.penPerUsd).toFixed(3)+' por USD</small></div></div><p class="hint">El cobro lo recibe VIP Ruta Segura. El asiento se confirma automáticamente al completar el pago.</p>'+(pendingPaypal()?.bookingId === hold.bookingId ? '<div class="note info"><span>PayPal ya capturó este pago. Completa el registro de tu reserva; no vuelvas a pagar.</span></div><button class="btn dark" data-act="paypalRetry">Completar mi reserva</button>' : '<div id="paypal-buttons" aria-live="polite"></div>')+'<p id="paypal-error" class="hint" hidden></p></section>') :
      '<div class="note bad">'+ic('alert',18)+'<span>Este conductor aún no configuró Yape o Plin y PayPal está pendiente de activación. Elige otro viaje o inténtalo más tarde.</span></div>')+
    (!hold.bookingId ? '<div class="note info">'+ic('info',18)+'<span>Make aceptó la petición, pero aún no confirmó una reserva. Puedes revisar el pago; el envío del comprobante se habilitará cuando exista una reserva confirmada.</span></div>' : '')+
    (manual && ms.length ? '<div class="note info">'+ic('lock',18)+'<span>El pago va directo al conductor. Tu asiento queda <b>por confirmar</b> hasta que él lo apruebe; recibirás un correo cuando esté listo.</span></div>' : '')+
  '</main>'+
  (manual && ms.length ? '<div class="bar"><div class="tot"><small>Total</small><b>'+soles(ht.total)+'</b></div><button class="btn" id="btn-pay" data-act="pay" '+(payValid()&&hold.bookingId?'':'disabled')+'>Ya pagué · enviar comprobante</button></div>' : '');
};
function payValid(){ return /^[A-Za-z0-9-]{5,20}$/.test((F.opno||'').trim()) && !!F.capture; }
let paypalSdkPromise;
function loadPaypalSdk(){
  if (window.paypal) return Promise.resolve(window.paypal);
  if (!paypalSdkPromise) paypalSdkPromise = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = 'https://www.paypal.com/sdk/js?client-id='+encodeURIComponent(DB_.paypal.clientId)+'&currency=USD&intent=capture&locale=es_PE&components=buttons';
    script.onload = () => window.paypal ? resolve(window.paypal) : reject(new Error('PayPal no cargó.'));
    script.onerror = () => reject(new Error('No se pudo conectar con PayPal.'));
    document.head.appendChild(script);
  }).catch(e => { paypalSdkPromise = null; throw e; });
  return paypalSdkPromise;
}
AFTER.p_pay = () => {
  const b = document.getElementById('btn-pay'); if (b) b.disabled = !payValid() || !hold.bookingId;
  const box = document.getElementById('paypal-buttons'); if (!box) return;
  const showError = e => { const el = document.getElementById('paypal-error'); if (el){ el.hidden=false; el.textContent=e?.message || 'No se pudo completar el pago. Inténtalo de nuevo.'; } };
  if (!hold.bookingId) return showError(new Error('Tu reserva expiró. Vuelve a elegir tu asiento.'));
  loadPaypalSdk().then(sdk => {
    if (!box.isConnected) return;
    return sdk.Buttons({
      style:{ layout:'vertical', shape:'pill', label:'paypal' },
      createOrder: async (_, actions) => {
        const r = await POST('/bookings/'+hold.bookingId+'/paypal/quote'); hold.until = Date.parse(r.holdUntil);
        return actions.order.create({ purchase_units:[{ reference_id:r.bookingId, custom_id:r.bookingId,
          amount:{ currency_code:'USD', value:r.usdAmount } }], application_context:{ shipping_preference:'NO_SHIPPING' } });
      },
      onApprove: async (_, actions) => {
        try {
          const details = await actions.order.capture();
          const unit = (details.purchase_units || []).find(x => String(x.reference_id) === String(hold.bookingId));
          const capture = unit?.payments?.captures?.find(x => x.status === 'COMPLETED');
          if (details.status !== 'COMPLETED' || !capture?.id || capture.amount?.currency_code !== 'USD')
            throw new Error('PayPal aún no confirmó el cobro. Revisa tu cuenta antes de intentar de nuevo.');
          const payload = { bookingId:hold.bookingId, orderId:details.id, captureId:capture.id,
            status:capture.status, currency:capture.amount.currency_code, usdAmount:capture.amount.value, referenceId:unit.reference_id };
          savePendingPaypal(payload);
          await completePaypal();
        } catch(e){ showError(e); fail(e); }
      },
      onError: showError
    }).render(box);
  }).catch(showError);
};


/* ---------- boleto */
LOAD.p_ticket = async (p) => { const r = await GET('/bookings/'+encodeURIComponent(p.bid)); const i = DB_.bookings.findIndex(b => b.id === r.booking.id); if (i >= 0) DB_.bookings[i] = r.booking; else DB_.bookings.push(r.booking); cacheTrips([r.booking.trip]); cacheDrivers(r.drivers); return r; };
SCREENS.p_ticket = (p) => {
  const b = bookingById(p.bid); if (!b) return top('Boleto')+'<main class="scr"><div class="empty">No encontramos este boleto.</div></main>';
  const t = b.trip, d = driverFor(t); const ok = b.status === 'confirmado';
  const pm = b.payMethod === 'paypal' ? 'PayPal' : b.payMethod === 'plin' ? 'Plin' : 'Yape';
  return top('Tu boleto', { sub: 'Código '+b.code })+
  '<main class="scr">'+
    (b.status === 'por_confirmar' ? '<div class="note">'+ic('clock',18)+'<span><b>Comprobante enviado.</b> '+esc(shortName(d.name))+' revisa que le llegó tu '+pm+' y confirma tu asiento. Esta pantalla se actualiza sola y te avisamos por correo.</span></div>' : '')+
    (b.status === 'confirmado' && p.fresh ? '<div class="note ok">'+ic('check',18)+'<span><b>Pago confirmado con '+pm+'.</b> Asiento'+(b.seats.length>1?'s':'')+' '+b.seats.join(', ')+' reservado'+(b.seats.length>1?'s':'')+' a tu nombre.</span></div>' : '')+
    (b.status === 'rechazado' ? '<div class="note bad">'+ic('alert',18)+'<span><b>El conductor no pudo confirmar tu pago.</b> '+esc(b.payNote||'')+' Tu asiento se liberó; puedes reservar de nuevo.</span></div>' : '')+
    (b.status === 'cancelado' ? '<div class="note bad">'+ic('alert',18)+'<span><b>Este viaje se canceló.</b> '+(b.payMethod === 'paypal' ? 'Solicita la devolución a VIP Ruta Segura por WhatsApp.' : b.payMethod ? 'Coordina la devolución con el conductor.' : 'Puedes reservar otra salida.')+'</span></div>' : '')+
    (b.noShow ? '<div class="note bad">'+ic('clock',18)+'<span>No abordaste en los 20 minutos de espera y el asiento se liberó.</span></div>' : '')+
    '<article class="ticket"><div class="th"><span class="eb">Boleto de viaje · '+dateLong(t.date)+'</span><div class="cities"><div><b>'+OFF[t.from].city+'</b><small>'+t.time+'</small></div><div class="mid"></div><div style="text-align:right"><b>'+OFF[t.to].city+'</b><small>'+addMin(t.time,TRIP_MIN)+' aprox.</small></div></div></div>'+
      '<div class="perf"><i></i><i></i></div>'+
      '<div class="tb"><div class="tgrid"><div><small>Asiento</small><b>'+b.seats.join(', ')+'</b></div><div><small>Vehículo</small><b>'+VT[t.vtype].label+'</b></div><div><small>Placa</small><b class="mono">'+esc(d.plate)+'</b></div></div>'+
      '<div class="drvcard">'+avatarOf(d,46)+'<div><b>'+esc(d.name)+'</b><div style="display:flex;gap:6px;margin-top:3px">'+verBadge(d)+'<span class="stars">'+starI(12)+ratingTxt(d.id)+'</span></div></div></div>'+
      '<div class="kv"><span>Embarque</span><b>'+OFF[t.from].name+'<br><small class="muted" style="font-weight:600">'+OFF[t.from].addr+'</small></b></div>'+
      '<div class="kv"><span>'+(ok?'Pagado':'Monto')+'</span><b>'+soles(b.total)+' · '+pm+'</b></div>'+
      (ok ? '<div class="divider"></div><div class="tqr"><div id="tqr"></div><div><small class="muted" style="font-weight:700">Muéstralo al subir</small><div class="code">'+b.code+'</div><small class="muted">El conductor escanea este QR. Compara la foto y la placa antes de subir.</small></div></div>' : '')+
      '</div></article>'+
    (ok ? '<div class="note">'+ic('clock',18)+'<span>Llega a la oficina 15 min antes. El conductor espera 20 min después de la salida; si no llegas, pierdes el asiento.</span></div>' : '')+
    (ok || b.status === 'por_confirmar' ? '<div class="actions2"><button class="btn dark" data-act="liveB" data-arg="'+b.id+'">'+ic('live',18)+'Ver en vivo</button><button class="btn line" data-act="share" data-arg="'+esc(t.id)+'">'+ic('share',18)+'Compartir</button></div>' : '')+
    '<button class="btn line" data-act="tab" data-arg="p_trips">Ir a mis viajes</button>'+
  '</main>';
};
AFTER.p_ticket = (p) => { const b = bookingById(p.bid); const el = document.getElementById('tqr'); if (b && el && b.status === 'confirmado') drawQR(el, 'VIP|'+b.code+'|'+b.trip.id+'|'+b.seats.join('-'), 104); };
function drawQR(el, text, size){
  try{ if (window.QRCode){ new window.QRCode(el, { text, width:size, height:size, colorDark:'#16181D', colorLight:'#FFFFFF', correctLevel: window.QRCode.CorrectLevel.M }); return; } }catch(e){}
  el.innerHTML = '<div style="width:'+size+'px;height:'+size+'px;display:grid;place-items:center;border:2px dashed #C4C8D0;border-radius:12px;font-family:var(--f-mono);font-size:12px;text-align:center;padding:10px">'+esc(text.split('|').slice(-3).join(' '))+'</div>';
}

/* ---------- mis viajes */
LOAD.p_trips = loadBookings;
SCREENS.p_trips = () => {
  const tab = F.ttab || 'up';
  const list = DB_.bookings.filter(b => tab === 'up' ? !isFinished(b) : isFinished(b)).sort((a,b) => tab==='up' ? depDate(a.trip)-depDate(b.trip) : depDate(b.trip)-depDate(a.trip));
  return top('Mis viajes', { back:false })+
  '<main class="scr">'+
    '<div class="seg"><button data-act="ttab" data-arg="up" aria-pressed="'+(tab==='up')+'">Próximos</button><button data-act="ttab" data-arg="past" aria-pressed="'+(tab==='past')+'">Realizados</button></div>'+
    (list.length ? list.map(b => {
      const t = b.trip, d = driverFor(t); const fin = isFinished(b); const canRate = t.status === 'finished' && b.status === 'confirmado';
      return '<section class="card tight"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b style="font-family:var(--f-display);font-stretch:112%;font-weight:850;font-size:18px">'+OFF[t.from].city+' → '+OFF[t.to].city+'</b>'+statusBdg(b)+'</div>'+
        '<div class="kv"><span>'+dayLabel(t.date)+' · '+t.time+'</span><b>Asiento '+b.seats.join(', ')+'</b></div><div class="kv"><span>'+esc(shortName(d.name))+' · '+esc(d.model)+'</span><b class="mono">'+esc(d.plate)+'</b></div>'+
        (b.noShow ? '<div class="note bad">'+ic('clock',18)+'<span>No llegaste en los 20 minutos de espera y el asiento se liberó.</span></div>' : '')+
        (b.status === 'rechazado' ? '<div class="note bad">'+ic('alert',18)+'<span>El conductor no confirmó tu pago'+(b.payNote?': '+esc(b.payNote):'')+'.</span></div>' : '')+
        '<div class="actions2">'+(canRate ? (b.rated ? '<span class="bdg ok" style="justify-content:center;padding:10px">'+ic('check',14)+'Ya calificaste</span>' : '<button class="btn sm" data-act="rate" data-arg="'+b.id+'">'+starI(16)+'Calificar</button>') : (fin ? '<span></span>' : '<button class="btn sm" data-act="ticket" data-arg="'+b.id+'">Boleto</button>'))+(b.status==='confirmado' || b.status==='por_confirmar' ? '<button class="btn sm line" data-act="liveB" data-arg="'+b.id+'">'+(fin?'Ver recorrido':'En vivo')+'</button>' : '<button class="btn sm line" data-act="ticket" data-arg="'+b.id+'">Detalle</button>')+'</div></section>';
    }).join('') : '<div class="empty">'+ic('ticket',40)+'<h3 class="h-sec">'+(tab==='up'?'Aún no tienes viajes reservados':'Todavía no terminas ningún viaje')+'</h3><p>'+(tab==='up'?'Busca una salida y elige tu asiento.':'Cuando llegues a tu destino, aquí podrás calificar al conductor.')+'</p>'+(tab==='up'?'<button class="btn sm" data-act="tab" data-arg="p_home">Buscar viaje</button>':'')+'</div>')+
  '</main>';
};

/* ---------- en vivo (pasajero y conductor): la posición es la del celular del conductor */
function liveView(t, who){
  const L = liveOf(t), d = driverFor(t); const follow = !!F.follow; const departure = departStatus(t);
  const rem = (1 - L.p) * TRIP_MIN; const kmLeft = Math.round((1 - L.p) * ROUTE_KM);
  const arrived = L.done;
  const routeState = arrived ? 'finished' : L.run ? 'active' : '';
  const routeLabel = arrived ? 'Llegada' : L.run ? 'En ruta' : 'Pendiente';
  const nPax = (DB_.man[t.id] && DB_.man[t.id].seats ? DB_.man[t.id].seats.filter(s => s.state === 'sold' || s.state === 'on').length : 0);
  let status = arrived ? 'Llegó a '+OFF[t.to].name : (L.run ? (L.has ? (L.stale ? 'Sin señal del GPS hace '+Math.round((Date.now()-new Date(L.at))/60000)+' min' : 'En ruta · próximo punto: '+nextTown(t)) : 'Esperando la primera ubicación del conductor…') : (t.status === 'cancelled' ? 'Viaje cancelado' : 'Esperando la salida en '+OFF[t.from].name));
  return '<div class="live-layout"><aside class="live-map-col"><div class="map" id="mapbox"><div id="map">'+mapSVG(t, follow)+'</div><span class="live-pill"><span class="pulse '+(L.run&&!L.stale?'':'off')+'"></span><span id="lv-pill">'+(L.run?(L.stale?'Sin señal':'GPS en vivo'):arrived?'Viaje terminado':'GPS listo')+'</span></span><div class="mtools"><button data-act="follow" aria-pressed="'+follow+'" aria-label="'+(follow?'Ver ruta completa':'Seguir al vehículo')+'">'+ic(follow?'expand':'gps',20)+'</button></div></div></aside><div class="live-info-col">'+
    '<div class="card tight"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><b id="lv-status" style="font-size:15px">'+status+'</b></div><div class="progress-line"><i id="lv-bar" style="width:'+(L.p*100).toFixed(1)+'%"></i></div><div class="trip-route" aria-label="Ruta de '+esc(OFF[t.from].city)+' a '+esc(OFF[t.to].city)+'"><div class="point"><small>Salida</small><b>'+esc(OFF[t.from].city)+'</b><small>'+esc(t.time)+'</small></div><div class="route-state '+routeState+'">'+routeLabel+'</div><div class="point"><small>Llegada</small><b>'+esc(OFF[t.to].city)+'</b><small>'+esc(addMin(t.time,TRIP_MIN))+'</small></div></div></div>'+
    '<div class="stats"><div class="stat"><small>Velocidad</small><b id="lv-spd">'+speedNow(t)+'<em>km/h</em></b></div><div class="stat"><small>Faltan</small><b id="lv-km">'+(L.has||arrived?kmLeft:'—')+'<em>km</em></b></div><div class="stat"><small>Tiempo</small><b id="lv-rem" style="font-size:17px">'+(L.has||arrived?durTxt(rem):'—')+'</b></div></div>'+
    (who === 'p' ? '<div class="card tight"><div class="drvcard">'+avatarOf(d,44)+'<div><b>'+esc(d.name)+'</b><div style="display:flex;gap:6px;align-items:center;margin-top:2px;flex-wrap:wrap">'+verBadge(d)+'<span class="plate">'+esc(d.plate)+'</span><small class="muted">'+esc(d.model)+'</small></div></div></div></div>'
                 : '<div class="note '+(GPSW.id!=null?'ok':'')+'">'+ic('wifi',18)+'<span>'+(t.status==='started' ? (GPSW.tripId===t.id && GPSW.id!=null ? 'Transmitiendo tu ubicación a tus pasajeros y a la central VIP. Mantén esta pantalla abierta.' : 'El viaje está en curso pero no se está transmitiendo tu ubicación. Toca «Activar GPS».') : 'Al iniciar, tus '+nPax+' pasajeros verán la unidad en el mapa con el GPS de tu celular.')+'</span></div>')+
    (S.sharing && S.sharing.tripId === t.id && who === 'p' ? '<div class="sharepill">'+ic('share',18)+'<span>Compartiendo tu viaje con '+esc(S.sharing.name)+'</span><button class="link" data-act="stopShare" style="margin-left:auto;color:#0B5A3C">Detener</button></div>' : '')+
    '<div class="actions2">'+(who==='p' ? '<button class="btn dark" data-act="share" data-arg="'+esc(t.id)+'">'+ic('share',18)+'Compartir ubicación</button>' :
      (arrived ? '<button class="btn dark" data-act="manifestOf" data-arg="'+esc(t.id)+'">Calificar pasajeros</button>' :
       t.status === 'started' ? '<button class="btn dark" data-act="'+(GPSW.tripId===t.id && GPSW.id!=null?'finishTrip':'gpsOn')+'" data-arg="'+esc(t.id)+'">'+(GPSW.tripId===t.id && GPSW.id!=null?ic('flag',18)+'Confirmar llegada a '+esc(OFF[t.to].city):ic('gps',18)+'Activar GPS')+'</button>' :
       '<button class="btn dark" '+(departure.go?'data-act="startTrip" data-arg="'+esc(t.id)+'"':'disabled')+'>'+ic(departure.go?'play':'clock',18)+(departure.go?'Iniciar viaje':'Esperando salida')+'</button>'))+'<button class="btn sos" data-act="sos" data-arg="'+esc(t.id)+'">'+ic('alert',18)+'SOS</button></div>'+
    (who === 'd' && t.status === 'active' && !departure.go ? '<p class="hint">'+esc(departure.d)+'</p>' : '')+
    (arrived && who === 'p' ? liveArrived(t) : '')+
    (t.status === 'started' && who === 'd' ? '<button class="link" data-act="finishTrip" data-arg="'+esc(t.id)+'" style="align-self:center;color:var(--muted)">Ya llegué a '+esc(OFF[t.to].city)+': confirmar llegada</button>' : '')+
    '</div></div>';
}
function liveArrived(t){
  const b = DB_.bookings.find(x => x.trip.id === t.id && x.status === 'confirmado'); if (!b) return '';
  return '<section class="card" style="border-color:var(--ok)"><h3>Llegaste a '+OFF[t.to].city+'</h3><p style="font-size:14px;color:var(--ink2)">¿Cómo te fue con '+esc(firstName(driver(t.driverId).name))+'? Tu calificación ayuda a otros pasajeros.</p>'+(!b.rated?'<button class="btn" data-act="rate" data-arg="'+b.id+'">'+starI(18)+'Calificar viaje</button>':'<span class="bdg ok">'+ic('check',13)+'Gracias por calificar</span>')+'</section>';
}
function liveBooking(p){ let b = p.bid ? bookingById(p.bid) : null; if (!b) b = nextBooking() || DB_.bookings.filter(x => x.status === 'confirmado').sort((x,y) => depDate(y.trip)-depDate(x.trip))[0] || null; return b; }
LOAD.p_live = async (p) => {
  if (!DB_.bookings.length || !p.bid) await loadBookings();
  const b = liveBooking(p); if (!b) return null;
  const r = await GET('/trips/'+encodeURIComponent(b.trip.id)+'/live'); cacheTrips([r.trip]); cacheDrivers(r.drivers); DB_.live[r.trip.id] = r.live || {}; return r;
};
SCREENS.p_live = (p) => {
  const b = liveBooking(p); const t = b ? trip(b.trip.id) || b.trip : null;
  if (!t) return top('En vivo', { back:false })+'<main class="scr"><div class="empty">'+ic('gps',44)+'<h3 class="h-sec">Aquí verás tu viaje en el mapa</h3><p>Cuando reserves, podrás seguir la unidad por la Panamericana Norte con el GPS del conductor, compartir tu ubicación y usar el botón SOS.</p><button class="btn sm" data-act="tab" data-arg="p_home">Buscar viaje</button></div></main>';
  F.liveTrip = t.id;
  return top('Viaje en vivo', { back: stack.length > 1, sub: OFF[t.from].city+' → '+OFF[t.to].city+' · '+t.time })+'<main class="scr">'+liveView(t, 'p')+'</main>';
};

/* ---------- calificar */
SCREENS.p_rate = (p) => {
  const b = bookingById(p.bid); if (!b) return top('Califica tu viaje')+'<main class="scr"><div class="empty">No encontramos este viaje.</div></main>';
  const t = b.trip, d = driverFor(t);
  const st = F.rs || 0; const tags = F.rtags || []; const bad = F.rbad || [];
  const words = ['','Muy malo','Malo','Regular','Bueno','Excelente'];
  return top('Califica tu viaje')+
  '<main class="scr">'+
    '<div style="display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding-top:6px">'+avatarOf(d,76)+'<h2 class="h-sec">¿Cómo estuvo tu viaje con '+esc(firstName(d.name))+'?</h2><small class="muted">'+OFF[t.from].city+' → '+OFF[t.to].city+' · '+dateLong(t.date)+'</small></div>'+
    '<div class="bigstars" role="radiogroup" aria-label="Calificación">'+[1,2,3,4,5].map(n => '<button role="radio" aria-checked="'+(st===n)+'" class="'+(n<=st?'on':'')+'" data-act="rstar" data-arg="'+n+'" aria-label="'+n+' estrella'+(n>1?'s':'')+'">'+starI(44)+'</button>').join('')+'</div>'+
    '<p style="text-align:center;font-weight:800;min-height:20px">'+(words[st]||'Toca las estrellas')+'</p>'+
    '<div><div class="lbl" style="margin-bottom:8px">¿Qué te gustó?</div><div class="tagpick">'+RATE_TAGS.map(x => chip(x, tags.indexOf(x)>=0, 'rtag', x)).join('')+'</div></div>'+
    (st && st <= 3 ? '<div><div class="lbl" style="margin-bottom:8px">¿Algo salió mal? Lo revisa la central</div><div class="tagpick">'+BAD_TAGS.map(x => chip(x, bad.indexOf(x)>=0, 'rbad', x)).join('')+'</div></div>' : '')+
    '<div class="fld"><label for="f-rtext">Cuéntanos tu experiencia (opcional)</label><textarea id="f-rtext" data-f="rtext" maxlength="300" placeholder="Ej. Salimos puntual y el conductor manejó con cuidado.">'+esc(F.rtext||'')+'</textarea></div>'+
  '</main>'+
  '<div class="bar"><button class="btn" data-act="sendRate" data-arg="'+b.id+'" '+(st?'':'disabled')+'>Enviar calificación</button></div>';
};

/* ---------- perfil pasajero */
SCREENS.editProfile = () => {
  const a = ME || {}, emerg = a.emerg || {};
  return top('Editar perfil')+'<main class="scr reg profile-edit">'+
    '<h2 class="h-xl">Tus datos</h2><p class="muted">Mantén actualizado tu celular para coordinar tus viajes.</p>'+
    '<div class="fld"><label>Nombre</label><input value="'+esc(a.name||'')+'" readonly><small class="muted">Validado con tu documento de identidad.</small></div>'+
    '<div class="profile-photo-edit">'+avatarMe(72)+'<div><b>Foto de perfil</b><small class="muted">Visible para tus compañeros de viaje.</small><label class="btn sm line" for="profile-photo-input">Cambiar foto</label><input id="profile-photo-input" type="file" accept="image/*" data-file="profile_photo" hidden></div></div>'+
    field('profileEmail','Correo',{type:'email',value:a.email||'',auto:'email'})+
    (F.profileEmailCodeSent?field('profileEmailCode','Código enviado al correo nuevo',{mode:'numeric',max:6,ph:'6 dígitos'}):'<small class="muted">Si cambias el correo, te enviaremos un código para confirmarlo.</small>')+
    field('profilePhone','Celular',{value:a.phone||'',mode:'numeric',max:9,auto:'tel',ph:'9XX XXX XXX'})+
    '<h3 class="profile-heading">Contacto de emergencia</h3><p class="muted">Le podrás enviar una alerta si activas SOS.</p>'+
    field('profileEmergName','Nombre del contacto',{value:emerg.name||'',ph:'Nombre y apellido'})+
    field('profileEmergPhone','Celular del contacto',{value:emerg.phone||'',mode:'numeric',max:9,ph:'9XX XXX XXX'})+
    '<button class="btn" data-act="saveProfile">Guardar cambios</button></main>';
};
LOAD.p_profile = refreshMe;
SCREENS.p_profile = () => {
  const a = P(); const lv = vLevel('pasajero'); const vs = vStatus('pasajero');
  return top('Perfil', { back:false })+
  '<main class="scr profile-screen">'+
    '<section class="card profile-hero">'+avatarMe(72)+'<div class="profile-identity"><h2 class="h-sec">'+esc(a.name)+'</h2><span>'+esc(a.email)+'</span><span>'+esc(fmtPhone(a.phone))+'</span></div>'+(vs.st==='approved'?'<span class="bdg ok">'+ic('shield',13)+'Pasajero confiable</span>':vs.st==='pending'?'<span class="bdg gold">Verificación en revisión</span>':'<span class="bdg gold">Verificación '+lv.done+' de '+lv.total+'</span>')+'</section>'+
    '<button class="btn line" data-act="nav" data-arg="editProfile">Editar mis datos</button><h3 class="profile-heading">Tu seguridad</h3>'+
    '<button class="card tight" data-act="nav" data-arg="verif" style="text-align:left"><div class="off"><span class="oi">'+ic('shield',22)+'</span><div><b>Verificación de identidad</b><small>DNI ✓ · Correo ✓ · Selfie '+(a.files.selfie?'✓':'pendiente')+' · Foto del DNI '+(a.files.dni_photo?'✓':'pendiente')+'</small></div>'+ic('chev')+'</div></button>'+
    '<button class="card tight" data-act="nav" data-arg="verif" style="text-align:left"><div class="off"><span class="oi">'+ic('users',22)+'</span><div><b>Contacto de emergencia</b><small>'+(a.emerg.name?esc(a.emerg.name)+' · '+esc(a.emerg.phone):'Agrega a alguien de confianza')+'</small></div>'+ic('chev')+'</div></button>'+
    '<h3 class="profile-heading">Ayuda y cuenta</h3>'+
    '<div class="card tight"><div class="off"><span class="oi">'+ic('card',22)+'</span><div><b>Cómo se paga</b><small>Yape o Plin directo al conductor; PayPal confirma tu asiento al completar el cobro</small></div></div></div>'+
    '<button class="card tight" data-act="nav" data-arg="landing" style="text-align:left"><div class="off"><span class="oi">'+ic('info',22)+'</span><div><b>Conoce VIP Ruta Segura</b><small>Cómo funciona, seguridad, flota y preguntas</small></div>'+ic('chev')+'</div></button>'+
    '<a class="btn line" href="https://wa.me/51972295066?text=Hola%2C%20necesito%20ayuda%20con%20VIP%20Ruta%20Segura" target="_blank" rel="noopener">'+ic('chat')+'Hablar con un asesor por WhatsApp</a><button class="link" data-act="terms">Términos y privacidad</button>'+
    (EDIT.can ? '<button class="btn dark" data-act="editOpen">'+ic('edit')+'Editar textos de la app</button>' : '')+
    '<button class="btn line" data-act="switchRole" data-arg="conductor">'+ic('wheel')+(a.driver?'Cambiar a modo conductor':'Quiero manejar con VIP')+'</button>'+
    '<button class="btn line" data-act="logout">'+ic('logout')+'Cerrar sesión</button>'+
  '</main>';
};
