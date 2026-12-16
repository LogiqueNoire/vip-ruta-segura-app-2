/* =========================================================
   Acciones (todas hablan con el servidor)
   ========================================================= */
const ACT = {};
ACT.terms = () => go('terms');
ACT.loginShowPass = () => { F.loginShowPass = !F.loginShowPass; render(true); };
ACT.resetStart = () => { F.resetStep = 1; F.resetEmail = F.lemail || ''; go('passwordReset'); };
ACT.resetShowPass = () => { F.resetShowPass = !F.resetShowPass; render(true); };
ACT.resetRequest = () => once(async () => {
  const email = (F.resetEmail || '').trim().toLowerCase();
  if (!isEmail(email)) return toast('Escribe un correo válido.','bad');
  await POST('/auth/password-reset/code',{email}); F.resetEmail=email; F.resetStep=2; render(); toast('Si el correo está registrado, recibirás un código en unos minutos.','gold');
});
ACT.resetComplete = () => once(async () => {
  const password=F.resetPass||'', confirm=F.resetConfirm||'';
  if (!/^\d{6}$/.test(F.resetCode||'')) return toast('Escribe el código de 6 dígitos.','bad');
  if (password.length<6) return toast('La contraseña debe tener al menos 6 caracteres.','bad');
  if (password!==confirm) return toast('Las contraseñas no coinciden.','bad');
  await POST('/auth/password-reset/confirm',{email:F.resetEmail,code:F.resetCode,password}); F={lemail:F.resetEmail}; stack=[{s:'login'}]; render(); toast('Contraseña actualizada. Ingresa con tu nueva contraseña.');
});
ACT.back = () => {
  closeSheet();
  if (cur().s === 'reg' && (F.step||1) > 1){ if (F.step === 2 && F.otpSent){ F.otpSent = false; F.otp = ''; } else F.step--; return render(); }
  if (stack.length > 1){ stack.pop(); const c = cur(); if (LOAD[c.s] && c.loaded) silentRefresh(c, true); else render(); }
  else if (ME){ tabTo(homeOf(S.role || 'pasajero')); } else { stack = [{ s:'welcome' }]; render(); }
};
ACT.nav = (s) => { if (s === 'verif') return go('verif', { role: S.role === 'conductor' ? 'conductor' : 'pasajero' }); go(s); };
ACT.saveProfile = () => once(async () => {
  const phone = (F.profilePhone != null ? F.profilePhone : ME.phone || '').trim();
  const name = (F.profileEmergName != null ? F.profileEmergName : ME.emerg.name || '').trim();
  const emergPhone = (F.profileEmergPhone != null ? F.profileEmergPhone : ME.emerg.phone || '').trim();
  const email = (F.profileEmail != null ? F.profileEmail : ME.email || '').trim().toLowerCase();
  if (!/^9\d{8}$/.test(phone)) return toast('El celular debe tener 9 dígitos y empezar con 9.','bad');
  if ((name || emergPhone) && (name.length < 2 || !/^9\d{8}$/.test(emergPhone))) return toast('Completa el nombre y celular del contacto de emergencia.','bad');
  const body = { phone }; if (name && emergPhone) body.emerg = { name, phone:emergPhone };
  if (email !== ME.email.toLowerCase()) {
    if (!isEmail(email)) return toast('Escribe un correo válido.','bad');
    if (!F.profileEmailCodeSent || F.profileEmailPending !== email) {
      await POST('/auth/code',{email}); F.profileEmailCodeSent = true; F.profileEmailPending = email; F.profileEmailCode = ''; render(true);
      return toast('Enviamos un código al correo nuevo. Escríbelo para guardar los cambios.','gold');
    }
    if (!/^\d{6}$/.test(F.profileEmailCode||'')) return toast('Escribe el código de 6 dígitos.','bad');
    const verified = await POST('/auth/verify',{email,code:F.profileEmailCode});
    body.email = email; body.emailToken = verified.emailToken;
  }
  const r = await PUT('/me/profile',body); ME = r.me;
  F.profilePhone = F.profileEmergName = F.profileEmergPhone = F.profileEmail = F.profileEmailCode = F.profileEmailPending = null; F.profileEmailCodeSent = false;
  stack.pop(); render(); toast('Perfil actualizado.');
});
ACT.tab = (s) => tabTo(s);
ACT.closeSheet = () => closeSheet();
ACT.retry = () => reload();
ACT.start = (role) => {
  if (!role){ F = {}; return go('login'); }
  if (ME){ if (role === 'conductor' && !ME.driver) return becomeDriver(); S.role = role; save(); return tabTo(homeOf(role)); }
  F = { role, step:1 }; go('reg', { role });
};
ACT.onbNext = () => { if ((F.slide||0) < SLIDES.length-1){ F.slide = (F.slide||0) + 1; render(); } else ACT.onbDone(); };
ACT.onbDone = () => { S.seenOnb = true; save(); F = {}; stack = [{ s:'welcome' }]; render(); };

/* registro */
ACT.regChangeDni = () => { F.dniToken = null; F.name = ''; F.dni = ''; render(); };
ACT.regChangeEmail = () => { F.otpSent = false; F.otp = ''; render(); };
ACT.regShowPass = () => { F.showPass = !F.showPass; render(true); };
document.addEventListener('change', e => { if (e.target && e.target.id === 'f-terms'){ F.termsAccepted = e.target.checked; const b=document.getElementById('btn-next'); if (b) b.disabled=!regStepValid() || !F.termsAccepted; } });
ACT.regSend = () => once(async () => { await POST('/auth/code', { email:(F.email||'').trim().toLowerCase() }); F.otp = ''; render(true); toast('Te enviamos otro código a tu correo.','gold'); });
ACT.regNext = () => once(async () => {
  if (!regStepValid()) return;
  const st = F.step || 1;
  if (st === 1){
    if (!F.dniToken){ const r = await POST('/dni', { dni:F.dni }); F.dniToken = r.dniToken; F.name = r.name; return render(true); }
    F.step = 2; return render();
  }
  if (st === 2){
    const email = (F.email||'').trim().toLowerCase();
    if (!F.otpSent){ await POST('/auth/code', { email }); F.otpSent = true; F.otp = ''; render(); return toast('Te enviamos un código a tu correo. Revisa también el spam.','gold'); }
    const r = await POST('/auth/verify', { email, code:F.otp }); F.emailToken = r.emailToken; F.otpSent = false; F.step = 3; render(); return toast('Correo verificado.');
  }
  if (st === 3){ F.step = 4; return render(); }
  const rem = document.getElementById('f-rem'); const remember = rem ? rem.checked : true;
  const r = await POST('/auth/register', { dniToken:F.dniToken, emailToken:F.emailToken, phone:F.phone, password:F.pass, role:F.role, remember, termsAccepted:!!F.termsAccepted });
  ME = r.me; S.role = F.role; save(); F = {}; stack = [{ s:'ready' }]; render();
});
ACT.driverDocs = () => { stack = [{ s:'d_home' }, { s:'verif', p:{ role:'conductor' } }]; render(); };
ACT.doLogin = () => once(async () => {
  const err = document.getElementById('lerr'); if (err) err.textContent = '';
  let r;
  try{ r = await POST('/auth/login', { email:(F.lemail||'').trim(), password:F.lpass||'' }); }
  catch(e){ if (err) err.textContent = e.message; toast(esc(e.message),'bad'); return; }
  ME = r && r.me ? r.me : null;
  if (!ME) {
    const message = 'No pudimos cargar tu perfil. Inténtalo nuevamente.';
    if (err) err.textContent = message;
    toast(message,'bad');
    return;
  }
  F = {};
  if (ME.isAdmin) S.role = 'admin'; else if (S.role === 'admin') S.role = null; else if (S.role === 'conductor' && !ME.driver) S.role = 'pasajero';
  save();
  if (!ME.isAdmin && ME.driver && S.role !== 'pasajero' && S.role !== 'conductor'){ stack = [{ s:'welcome' }]; render(); }
  else { if (!S.role) S.role = 'pasajero'; save(); tabTo(homeOf(S.role)); }
  toast('Hola de nuevo, '+esc(firstName(ME.name))+'.');
});
ACT.continueAs = (r) => { S.role = r; save(); F = {}; tabTo(homeOf(r)); };
async function becomeDriver(){
  await once(async () => { const r = await POST('/me/driver'); ME = r.me; S.role = 'conductor'; save(); stack = [{ s:'d_home' }, { s:'verif', p:{ role:'conductor' } }]; render(); toast('Perfil de conductor creado. Sube tus documentos para que los revisemos.','gold'); });
}
ACT.ensureDriverProfile = () => once(async () => {
  const r = await POST('/me/driver');
  ME = r.me;
  render(true);
  toast('Perfil de conductor activado. Ya puedes completar la verificación.','gold');
});
ACT.switchRole = (r) => {
  closeSheet();
  if (r === 'conductor' && !ME.driver) return confirmSheet('¿Quieres manejar con VIP?', 'Crearemos tu perfil de conductor. Tendrás que subir tus documentos y esperar la aprobación del administrador.', 'Sí, quiero manejar', becomeDriver);
  S.role = r; save(); F = {}; tabTo(homeOf(r)); toast('Modo '+r+' activado.');
};
ACT.logout = () => confirmSheet('¿Cerrar sesión?', 'Tus reservas y datos quedan guardados en tu cuenta.', 'Cerrar sesión', async () => {
  let lo = null; try{ await POST('/auth/logout'); }catch(e){ lo = e; }
  stopWatch(); for (const k in VCACHE) delete VCACHE[k]; ME = null; S.role = null; save(); F = {}; hold = { tripId:null, bookingId:null, seats:[], until:0 }; stack = [{ s:'welcome' }]; render();
  if (lo) toast('No pudimos cerrar tu sesión en el servidor. Si al volver sigues dentro, cierra sesión otra vez.','bad');
});

/* verificación */
ACT.vopen = (k) => { F.vopen = F.vopen === k ? null : k; render(true); };
ACT.saveEmerg = () => once(async () => {
  const n = (F.ename != null ? F.ename : ME.emerg.name).trim(), ph = F.ephone != null ? F.ephone : ME.emerg.phone;
  if (n.length < 2) return toast('Escribe el nombre de tu contacto.','bad'); if (!/^9\d{8}$/.test(ph)) return toast('El celular debe tener 9 dígitos y empezar con 9.','bad');
  const r = await PUT('/me/profile', { emerg:{ name:n, phone:ph } }); ME = r.me; F.vopen = null; render(true); toast('Contacto de emergencia guardado.');
});
async function putDriver(body, okMsg){ const r = await PUT('/me/driver', body); ME = r.me; F.vopen = null; render(true); toast(okMsg); }
ACT.saveLic = () => once(async () => { const c = C(); const num = (F.licnum != null ? F.licnum : c.lic.num).toUpperCase().trim(); await putDriver({ lic_num:num, lic_cat:F.liccat || c.lic.cat }, c.lic.file ? 'Licencia guardada.' : 'Datos guardados. Falta subir la foto de la licencia.'); });
ACT.vtypeReg = (x) => { F.vtype = x; render(true); };
ACT.saveVeh = () => once(async () => { const c = C(); await putDriver({ vtype:F.vtype || c.veh.type, model:F.vmodel != null ? F.vmodel : c.veh.model, plate:(F.vplate != null ? F.vplate : c.veh.plate).toUpperCase().trim() }, 'Vehículo guardado.'); });
ACT.saveSoat = () => once(async () => { const c = C(); const rt = document.getElementById('f-rt'); await putDriver({ soat_until:F.soat != null ? F.soat : c.soat.until, rt_ok:!!(rt && rt.checked) }, 'SOAT y revisión técnica guardados.'); });
ACT.savePay = () => once(async () => { const c = C(); const y = F.yape != null ? F.yape : c.yape, p = F.plin != null ? F.plin : c.plin; if (!y && !p) return toast('Pon al menos un número de Yape o Plin.','bad'); await putDriver({ yape_phone:y||'', plin_phone:p||'' }, 'Listo: te pagarán a ese número.'); });
ACT.submitReview = (role) => once(async () => { const r = await POST('/me/submit', { role }); ME = r.me; render(true); toast('Enviado. El administrador lo revisará y te avisamos por correo.'); });

/* búsqueda */
ACT.swap = () => once(async () => {
  S.search.from = S.search.from === 'tru' ? 'chi' : 'tru'; F.calendarOpen = false; save();
  await refreshQuickAvailability();
  render(true);
});
ACT.swap2 = () => { S.search.from = S.search.from === 'tru' ? 'chi' : 'tru'; save(); reload(); };
ACT.date = (d) => {
  if (!dateSchedules(d)) return toast('No hay horarios disponibles en esa fecha con los filtros elegidos.','gold');
  S.search.date = d; F.calendarMonth = monthOf(d); F.calendarOpen = false; save(); render(true);
};
ACT.toggleCalendar = () => once(async () => {
  const open = !F.calendarOpen;
  if (open){
    F.calendarMonth = monthOf(S.search.date);
    await loadTripDates(F.calendarMonth,true);
  }
  F.calendarOpen = open;
  render(true);
});
ACT.calendarMonth = (delta) => once(async () => {
  const month = shiftMonth(F.calendarMonth||monthOf(S.search.date),Number(delta));
  if (month < monthOf(addDays(0))) return;
  await loadTripDates(month,true);
  F.calendarMonth = month;
  render(true);
});
ACT.vtype = (k) => once(async () => {
  S.search.type = k; F.calendarOpen = false; save();
  await refreshQuickAvailability();
  render(true);
});
ACT.vtypeR = (k) => { S.search.type = k; save(); render(true); };
ACT.pax = (n) => { S.search.pax = Math.max(1, Math.min(8, S.search.pax + Number(n))); save(); render(true); };
ACT.search = () => {
  if (!dateSchedules(S.search.date)) return toast('Elige una fecha con horarios disponibles.','gold');
  F.calendarOpen = false;
  go('p_results');
};
ACT.open = (id) => { F.vtab = 'ext'; go('p_trip', { id }); };
ACT.vtab = (x) => { F.vtab = x; render(true); };

/* asientos: se guardan en el servidor 10 minutos; si otra persona lo toma antes, avisa */
ACT.toSeats = (id) => { hold = { tripId:id, bookingId:null, seats:[], until:0 }; go('p_seats', { id }); };
async function holdSeats(t, seat, liberar){
  try{
    const r = await POST('/trips/'+encodeURIComponent(t.id)+'/hold', { seat:Number(seat), liberar:Boolean(liberar) });
    if (r.seatState) {
      setSeatState(t, r.seatState); syncHold(t);
    } else {
      throw new Error('El servidor no devolvió el estado actualizado del asiento.');
    }
    return r;
  }catch(e){
    if (e.status === 409 && e.data && e.data.taken){
      toast(esc(e.message),'bad');
      try{ const r = await GET('/trips/'+encodeURIComponent(t.id)+'/seats'); setSeatState(t, r.seatState); syncHold(t); }catch(_){}
      render(true); return null;
    }
    throw e;
  }
}
ACT.seat = (n) => once(async () => {
  n = Number(n); const t = trip(hold.tripId); const si = seatInfo(t);
  if (si.mine.indexOf(n) >= 0 && si.holding.indexOf(n) < 0) return toast('Este asiento ya es tuyo.','bad');
  if (si.occupied.indexOf(n) >= 0 && si.holding.indexOf(n) < 0){ toast('Este asiento ya fue reservado. Elige otro.','bad'); try{ const r = await GET('/trips/'+encodeURIComponent(t.id)+'/seats'); setSeatState(t, r.seatState); syncHold(t); }catch(_){} return render(true); }
  const adding = si.holding[0] !== n;
  const r = await holdSeats(t, n, !adding); if (!r) return;
  render(true);
  const left = t.seats - seatInfo(t).occupied.length;
  toast(adding ? 'Asiento '+n+' reservado. Quedan '+left+' asiento'+(left===1?'':'s')+'.' : 'Asiento '+n+' liberado.', adding ? 'ok' : 'gold');
});
ACT.toPay = () => { if (!hold.seats.length) return; go('p_pay'); };
ACT.method = (m) => { F.method = m; render(true); };
ACT.copyNum = (n) => copyText(n, 'Número copiado. Pégalo en tu app Yape o Plin.');
ACT.pay = () => once(async () => {
  if (!payValid()) return; const t = trip(hold.tripId);
  if (!hold.bookingId) return toast('Tu reserva expiró. Vuelve a elegir tu asiento.','bad');
  sheet('<div class="proc"><div class="spin"></div><h3>Enviando tu comprobante…</h3><p class="muted">No cierres la app.</p></div>');
  let r;
  try{ r = await POST('/bookings/'+hold.bookingId+'/pay', { method:F.method, opNo:F.opno.trim(), capture:F.capture }); }
  catch(e){ closeSheet(); if (e.status === 409){ render(true); } throw e; }
  closeSheet(); F.opno = ''; F.capture = null; const bid = r.booking.id;
  hold = { tripId:null, bookingId:null, seats:[], until:0 };
  stack = [{ s:'p_home' }, { s:'p_ticket', p:{ bid, fresh:true } }]; render();
  toast('Comprobante enviado. El conductor lo confirmará en breve.','gold');
});
ACT.paypalRetry = () => once(async () => { await completePaypal(); });
ACT.ticket = (bid) => go('p_ticket', { bid });
ACT.liveB = (bid) => { if (S.role !== 'pasajero') return; tryGeo(); go('p_live', { bid }); };
ACT.follow = () => { F.follow = !F.follow; render(true); };
ACT.share = (id) => {
  const t = trip(id); tryGeo(); const a = P(); const msg = shareMsg(t);
  const num = a && a.emerg && a.emerg.phone ? '51'+a.emerg.phone : '';
  const sharing = S.sharing && S.sharing.tripId === t.id;
  sheet('<h3>Comparte tu viaje</h3><p class="muted" style="font-size:14px">Tu ubicación sale '+curPos(t).src+'.</p><div class="msgbox" id="sharemsg">'+esc(msg)+'</div>'+
    '<a class="btn ok" href="https://wa.me/'+num+'?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener">'+ic('chat',18)+'Enviar por WhatsApp'+(a && a.emerg.name ? ' a '+esc(a.emerg.name) : '')+'</a>'+
    '<div class="actions2"><button class="btn line" data-act="copyShare" data-arg="'+esc(t.id)+'">'+ic('copy',18)+'Copiar</button><button class="btn '+(sharing?'line':'dark')+'" data-act="toggleShare" data-arg="'+esc(t.id)+'">'+(sharing?'Dejar de compartir':'Marcar como compartido')+'</button></div>'+
    (a && !a.emerg.name ? '<p class="hint">Agrega un contacto de emergencia en tu perfil para enviárselo directo.</p>' : ''));
};
ACT.copyShare = (id) => copyText(shareMsg(trip(id)));
ACT.toggleShare = (id) => { if (S.sharing && S.sharing.tripId === id){ S.sharing = null; toast('Dejaste de compartir tu viaje.','gold'); } else { S.sharing = { tripId:id, name:(P() && P().emerg.name) || 'tu contacto', since:Date.now() }; toast('Viaje compartido con '+esc(S.sharing.name)+'.'); } save(); closeSheet(); render(true); };
ACT.stopShare = () => { S.sharing = null; save(); render(true); };
ACT.sos = (id) => {
  const t = trip(id); tryGeo(); const a = P() || { emerg:{} }; const pos = curPos(t); const d = driverFor(t);
  const msg = 'ALERTA VIP Ruta Segura: necesito ayuda. Voy de '+OFF[t.from].city+' a '+OFF[t.to].city+' en '+d.model+' placa '+d.plate+'. Mi ubicación: https://www.google.com/maps?q='+pos.lat.toFixed(5)+','+pos.lon.toFixed(5);
  const num = a.emerg && a.emerg.phone ? '51'+a.emerg.phone : '';
  sheet('<h3 style="color:var(--bad)">Botón SOS</h3><p style="color:var(--ink2);font-size:14px">Envía tu ubicación y los datos de la unidad. Si estás en peligro, llama a emergencias.</p>'+
    '<a class="btn red" href="https://wa.me/'+num+'?text='+encodeURIComponent(msg)+'" target="_blank" rel="noopener">'+ic('alert',18)+'Alertar por WhatsApp'+(a.emerg && a.emerg.name ? ' a '+esc(a.emerg.name) : '')+'</a>'+
    '<button class="btn dark" data-act="reportCentral" data-arg="'+esc(t.id)+'">'+ic('flag',18)+'Avisar a la central VIP</button>'+
    '<div class="emerg"><div><b>105</b><small>Policía</small></div><div><b>116</b><small>Bomberos</small></div><div><b>106</b><small>SAMU</small></div></div>'+
    '<p class="hint">Marca estos números desde tu teléfono. La app no hace la llamada por ti.</p>');
};
ACT.reportCentral = (id) => once(async () => { const pos = curPos(trip(id)); await POST('/incidents', { tripId:id, lat:pos.lat, lon:pos.lon }); closeSheet(); toast('Alerta enviada a la central VIP con tu ubicación.','gold'); });

/* calificación */
ACT.rate = (bid) => { F.rs = 0; F.rtags = []; F.rbad = []; F.rtext = ''; go('p_rate', { bid }); };
ACT.rstar = (n) => { F.rs = Number(n); render(true); };
ACT.rtag = (x) => { F.rtags = F.rtags || []; const i = F.rtags.indexOf(x); if (i >= 0) F.rtags.splice(i,1); else F.rtags.push(x); render(true); };
ACT.rbad = (x) => { F.rbad = F.rbad || []; const i = F.rbad.indexOf(x); if (i >= 0) F.rbad.splice(i,1); else F.rbad.push(x); render(true); };
ACT.sendRate = (bid) => once(async () => {
  if (!F.rs) return;
  await POST('/bookings/'+encodeURIComponent(bid)+'/rate', { stars:F.rs, tags:F.rtags||[], flags:F.rbad||[], comment:(F.rtext||'').trim() });
  F.rs = 0; F.rtags = []; F.rbad = []; F.rtext = ''; F.ttab = 'past'; stack = [{ s:'p_trips' }]; render();
  toast('Gracias. Tu calificación ya aparece en el perfil del conductor.');
});
ACT.ttab = (x) => { F.ttab = x; render(true); };

/* conductor: viajes */
ACT.cfrom = (k) => { F.cfrom = k; render(true); };
const clearTripForm = () => ['cfrom','cdate','ctime','cprice','cseats','editTrip'].forEach(k => delete F[k]);
ACT.newTrip = () => { if (!driverOk()) return toast('Primero completa tu verificación y espera la aprobación.','bad'); clearTripForm(); go('d_create'); };
ACT.editTrip = (id) => { clearTripForm(); F.editTrip = id; go('d_create'); };
ACT.publish = () => once(async () => {
  const err = document.getElementById('cerr'); const bad = m => { if (err){ err.textContent = m; err.className = 'hint err'; } toast(esc(m),'bad'); };
  const ed = F.editTrip ? trip(F.editTrip) : null; const v = VT[ed ? ed.vtype : C().veh.type];
  const price = Number(F.cprice), seats = Math.round(Number(F.cseats));
  if (!F.cdate || daysFromToday(F.cdate) < 0) return bad('Elige una fecha de hoy en adelante.');
  if (!/^\d{2}:\d{2}$/.test(F.ctime||'')) return bad('Escribe la hora de salida.');
  if (depDate({ date:F.cdate, time:F.ctime }) < new Date()) return bad('Esa hora ya pasó. Elige una hora futura.');
  if (!(price >= 20 && price <= 120)) return bad('El precio debe estar entre S/ 20 y S/ 120.');
  if (!(seats >= 1 && seats <= v.seats)) return bad('Puedes ofrecer de 1 a '+v.seats+' asientos.');
  if (ed) await PUT('/trips/'+encodeURIComponent(ed.id), { date:F.cdate, time:F.ctime, price, seats });
  else await POST('/trips', { from:F.cfrom || 'tru', date:F.cdate, time:F.ctime, price, seats });
  clearTripForm(); stack = [{ s:'d_home' }]; render();
  toast(ed ? 'Cambios guardados. Avisamos por correo a quienes ya reservaron.' : 'Viaje publicado. Ya aparece en las búsquedas de pasajeros.');
});
ACT.cancelTrip = (id) => { const t = trip(id); confirmSheet('¿Cancelar este viaje?', 'Salida '+t.date+' · '+t.time+'. Los pasajeros con reserva recibirán un correo y sus asientos se liberan. Si ya pagaron, tendrás que devolverles el dinero.', 'Sí, cancelar viaje', () => once(async () => { await POST('/trips/'+encodeURIComponent(id)+'/cancel', {}); await loadMyTrips(); render(true); toast('Viaje cancelado. Avisamos a los pasajeros.','gold'); }), true); };
ACT.manifestOf = (id) => { F.mtrip = id; tabTo('d_manifest'); };
ACT.mtrip = (id) => { F.mtrip = id; reload(); };
ACT.driveOf = (id) => { F.dtrip = id; tabTo('d_live'); };
ACT.startTrip = (id) => once(async () => {
  if (!navigator.geolocation) return toast('Tu navegador no tiene GPS: no se puede transmitir el viaje.','bad');
  await POST('/trips/'+encodeURIComponent(id)+'/start'); const t = trip(id); if (t) t.status = 'started';
  startWatch(id); await loadMyTrips().catch(() => {}); render(true); toast('Viaje iniciado. Tus pasajeros ya ven la unidad en el mapa.');
});
ACT.gpsOn = (id) => { startWatch(id); setTimeout(() => render(true), 600); toast('Activando tu GPS…','gold'); };
ACT.finishTrip = (id) => { const t = trip(id); confirmSheet('¿Confirmar llegada a '+OFF[t.to].city+'?', 'Tus pasajeros verán que llegaste a destino y podrán calificar el viaje.', 'Confirmar llegada', () => once(() => finishTripNow(id, false))); };
ACT.board = (arg) => once(async () => {
  const p = arg.split('|'); const tid = p.slice(0,-1).join('|'), s = p[p.length-1];
  const r = await POST('/trips/'+encodeURIComponent(tid)+'/board', { seat:Number(s) }); toast(esc(firstName(r.name))+' abordó. Asiento '+s+'.'); refreshCur();
});
ACT.scan = (id) => {
  sheet('<h3>Escanear boleto</h3><p class="muted" style="font-size:14px">Apunta la cámara al QR del boleto del pasajero.</p><div class="scanbox"><video id="scanv" playsinline muted></video></div><p class="hint" id="scanmsg">Abriendo la cámara…</p>'+field('scancode','O escribe el código del boleto',{ph:'VIP-XXXX', max:8})+'<div class="actions2"><button class="btn line" data-act="closeSheet">Cerrar</button><button class="btn dark" data-act="scanManual" data-arg="'+esc(id)+'">Validar código</button></div>');
  startScan(id);
};
ACT.scanManual = (id) => once(async () => { const v = (F.scancode||'').trim(); if (v.length < 4) return toast('Escribe el código del boleto.','bad'); await boardByCode(id, v); });
ACT.viewPay = (arg) => {
  const p = arg.split('|'); const s = p.pop(); const tid = p.join('|'); const row = (DB_.man[tid] || { seats:[] }).seats.find(x => String(x.seat) === s); if (!row) return;
  sheet('<h3>Pago de '+esc(shortName(row.name))+'</h3><div class="kv"><span>Monto</span><b>'+soles(row.amount||0)+'</b></div><div class="kv"><span>Método</span><b>'+(row.method==='plin'?'Plin':'Yape')+'</b></div><div class="kv"><span>N.º de operación</span><b class="mono">'+esc(row.opNo)+'</b></div>'+(row.capture?'<img src="'+esc(row.capture)+'" alt="Captura del pago" style="width:100%;border-radius:12px;max-height:46vh;object-fit:contain;background:#F7F8FA">':'')+'<p class="hint">Abre tu app y confirma que el pago llegó con ese número de operación.</p><div class="actions2"><button class="btn red" data-act="payNo" data-arg="'+row.paymentId+'">Rechazar</button><button class="btn ok" data-act="payOk" data-arg="'+row.paymentId+'">Confirmar</button></div>');
};
ACT.payOk = (id) => { closeSheet(); once(async () => { await POST('/payments/'+encodeURIComponent(id)+'/confirm'); toast('Pago confirmado. Avisamos al pasajero por correo.'); await refreshCur(); }); };
ACT.payNo = (id) => reasonSheet('¿Rechazar este pago?', 'El asiento se libera y avisamos al pasajero con tu motivo (por ejemplo: «no me llegó el Yape»).', 'Rechazar pago', v => once(async () => { await POST('/payments/'+encodeURIComponent(id)+'/reject', { note:v }); toast('Pago rechazado. El asiento quedó libre.','gold'); await refreshCur(); }));
ACT.rpax = (arg) => once(async () => { const p = arg.split('|'); const n = Number(p.pop()), s = p.pop(), tid = p.join('|'); await POST('/trips/'+encodeURIComponent(tid)+'/pax-rate', { seat:Number(s), stars:n }); await refreshCur(); });

/* administrador */
ACT.viewFile = (url) => { if (!url) return toast('No hay archivo.','gold'); sheet('<img src="'+esc(url)+'" alt="Documento" style="width:100%;border-radius:12px;max-height:60vh;object-fit:contain;background:#F7F8FA" onerror="this.outerHTML=\'<p class=muted>Este archivo no es una imagen (puede ser PDF).</p>\'"><a class="btn line" href="'+esc(url)+'" target="_blank" rel="noopener">Abrir en otra pestaña</a>'); };
ACT.reviewDo = (arg) => {
  const p = arg.split('|'); const send = (note) => once(async () => { const r = await POST('/admin/review', { userId:p[0], role:p[1], decision:p[2], note }); if (r.status !== (p[2] === 'approve' ? 'approved' : 'rejected')) throw new Error('No se guardó el cambio de estado. Vuelve a cargar la revisión.'); toast(p[2] === 'approve' ? 'Conductor aprobado. Ya puede publicar viajes.' : 'Solicitud rechazada. Avisamos por correo.', p[2] === 'approve' ? 'ok' : 'gold'); await refreshCur(); });
  if (p[2] === 'approve') confirmSheet('¿Aprobar?', 'Confirma que la selfie coincide con el DNI y que los documentos son válidos y están vigentes.', 'Sí, aprobar', () => send(''));
  else reasonSheet('¿Rechazar la solicitud?', 'Escribe qué debe corregir. El usuario lo verá y podrá volver a enviar.', 'Rechazar', send);
};
ACT.usersSearch = () => reload();
ACT.blockUser = (id) => reasonSheet('¿Bloquear esta cuenta?', 'No podrá ingresar. Si es conductor, se cancelan sus viajes activos y se avisa a sus pasajeros.', 'Bloquear', v => once(async () => { await POST('/admin/users/'+encodeURIComponent(id)+'/block', { blocked:true, reason:v }); toast('Cuenta bloqueada.','gold'); await refreshCur(); }));
ACT.unblockUser = (id) => once(async () => { await POST('/admin/users/'+encodeURIComponent(id)+'/block', { blocked:false }); toast('Cuenta desbloqueada.'); await refreshCur(); });
ACT.opsGo = (tab) => { F.otab = tab; tabTo('a_ops'); };
ACT.otab = (tab) => { F.otab = tab; reload(); };
ACT.pstat = (k) => { F.pstat = k; reload(); };
ACT.adminCancelTrip = (id) => reasonSheet('¿Cancelar este viaje?', 'Se avisa por correo a los pasajeros con reserva.', 'Cancelar viaje', v => once(async () => { await POST('/admin/trips/'+encodeURIComponent(id)+'/cancel', { reason:v }); toast('Viaje cancelado.','gold'); await refreshCur(); }));
ACT.resolveInc = (id) => once(async () => { await POST('/admin/incidents/'+encodeURIComponent(id)+'/resolve'); toast('Incidente resuelto.'); await refreshCur(); });
