/* ---------- inicio guiado: presentación, bienvenida, registro por pasos */
const SLIDES = [
  { icon:'shield', t:'Sabes quién te lleva', d:'Conductores con DNI, licencia y antecedentes revisados.' },
  { icon:'seat', t:'Tu asiento, asegurado', d:'Lo eliges en el mapa y pagas con Yape, Plin o PayPal cuando esté disponible.' },
  { icon:'gps', t:'Tu familia te sigue', d:'GPS en vivo, compartes tu ubicación y tienes botón SOS.' }
];
SCREENS.onb = () => {
  const i = F.slide || 0, sl = SLIDES[i], last = i === SLIDES.length - 1;
  return '<div class="onb">'+
    '<div class="onb-top">'+mark(34)+(last ? '<span></span>' : '<button class="link" data-act="onbDone" style="color:var(--muted);text-decoration:none">Saltar</button>')+'</div>'+
    '<div class="onb-mid"><span class="onb-badge">'+ic(sl.icon,58)+'</span><h2 class="h-hero">'+sl.t+'</h2><p class="lead">'+sl.d+'</p></div>'+
    '<div class="onb-bot"><div class="dots" aria-label="Paso '+(i+1)+' de '+SLIDES.length+'">'+SLIDES.map((_,k) => '<i class="'+(k===i?'on':'')+'"></i>').join('')+'</div>'+
    '<button class="btn" data-act="onbNext">'+(last ? 'Empezar' : 'Siguiente')+' '+ic('chev',20)+'</button></div>'+
  '</div>';
};
function bigField(id, label, opt){ return field(id, label, opt).replace('<div class="fld">','<div class="fld big">'); }

/* ---------- registro en 4 pasos: DNI (RENIEC) · correo (código) · celular · contraseña */
function regStepValid(){
  const st = F.step || 1;
  if (st === 1) return F.dniToken ? true : /^\d{8}$/.test(F.dni || '');
  if (st === 2) return F.otpSent ? /^\d{6}$/.test(F.otp || '') : isEmail(F.email);
  if (st === 3) return /^9\d{8}$/.test(F.phone || '');
  return (F.pass || '').length >= 6;
}

SCREENS.reg = (p) => {
  if (!F.role) F.role = p.role || 'pasajero';
  const st = F.step || 1, r = F.role;
  const bar = '<div class="segbar" aria-label="Paso '+st+' de 4">'+[1,2,3,4].map(k => '<i class="'+(k<=st?'on':'')+'"></i>').join('')+'</div>';
  let body = '', btn = '';
  if (st === 1){
    body = '<h2 class="h-xl">¿Cuál es tu DNI?</h2><p class="muted">Lo validamos con RENIEC para saber quién eres. Así '+(r==='pasajero'?'tu conductor':'el pasajero')+' puede confiar en ti.</p>'+
      bigField('dni','DNI',{ph:'8 dígitos', mode:'numeric', max:8, ro:!!F.dniToken})+
      (F.dniToken ? '<div class="note ok">'+ic('check',18)+'<span>Hola, <b>'+esc(F.name)+'</b>. Este es el nombre que verán en tu cuenta.</span></div><button class="link" data-act="regChangeDni" style="align-self:flex-start">No soy yo / cambiar DNI</button>' : '');
    btn = F.dniToken ? 'Siguiente: tu correo' : 'Validar mi DNI';
  } else if (st === 2){
    if (!F.otpSent){ body = '<h2 class="h-xl">¿Cuál es tu correo?</h2><p class="muted">Te enviamos un código de 6 dígitos para confirmar que es tuyo.</p>'+bigField('email','Correo',{type:'email', ph:'tucorreo@gmail.com', auto:'email'}); btn = 'Enviarme el código'; }
    else { body = '<h2 class="h-xl">Escribe el código</h2><p class="muted">Lo enviamos a <b>'+esc((F.email||'').trim().toLowerCase())+'</b>. Revisa también tu carpeta de spam. <button class="link" data-act="regChangeEmail">Cambiar correo</button></p>'+bigField('otp','Código de 6 dígitos',{ph:'• • • • • •', mode:'numeric', max:6, auto:'one-time-code'})+'<button class="link" data-act="regSend" style="align-self:flex-start">Reenviar código</button>'; btn = 'Verificar y seguir'; }
  } else if (st === 3){
    body = '<h2 class="h-xl">¿Cuál es tu celular?</h2><p class="muted">Lo usamos para coordinar el viaje'+(r==='conductor'?' con tus pasajeros':' con tu conductor')+'.</p>'+bigField('phone','Celular',{ph:'9XX XXX XXX', mode:'numeric', max:9, auto:'tel'});
    btn = 'Siguiente: tu contraseña';
  } else {
    body = '<h2 class="h-xl">Crea tu contraseña</h2><p class="muted">Mínimo 6 caracteres.</p>'+bigField('pass','Contraseña',{type:F.showPass?'text':'password', ph:'••••••', auto:'new-password'})+
      '<div class="check"><input type="checkbox" id="f-terms" '+(F.termsAccepted?'checked':'')+'><span>Acepto los <button class="link" data-act="terms" type="button">términos y condiciones</button> y la política de privacidad.</span></div>'+
      '<label class="check"><input type="checkbox" id="f-rem" '+(F.noRemember?'':'checked')+'> Recordar mi cuenta en este celular</label>';
    btn = 'Crear mi cuenta';
  }
  return top(r === 'pasajero' ? 'Cuenta de pasajero' : 'Cuenta de conductor', { sub:'Paso '+st+' de 4' })+
    '<main class="scr reg">'+bar+body+
      '<button class="btn reg-next" id="btn-next" data-act="regNext" '+(regStepValid() && (st !== 4 || F.termsAccepted)?'':'disabled')+'>'+btn+' '+ic('chev',20)+'</button>'+
    '</main>';
};
AFTER.reg = () => { const i = app.querySelector('.reg input:not([readonly])'); if (i && !('ontouchstart' in window)) i.focus(); };
SCREENS.ready = () => {
  const r = S.role;
  return '<div class="onb"><div class="onb-mid" style="align-items:center;text-align:center"><span class="onb-badge ok">'+ic('check',62)+'</span><h2 class="h-hero">Listo, '+esc(firstName(ME.name))+'.</h2>'+
    '<p class="lead">'+(r==='conductor' ? 'Tu correo y tu DNI ya están validados. Para publicar viajes sube tus documentos: el administrador los revisa.' : 'Tu correo y tu DNI ya están validados. Ahora elige tu viaje.')+'</p></div>'+
    '<div class="onb-bot">'+(r!=='conductor' ? '<button class="btn" data-act="tab" data-arg="p_home">Buscar mi viaje '+ic('chev',20)+'</button>' : '<button class="btn" data-act="driverDocs">Subir mis documentos '+ic('chev',20)+'</button><button class="btn line" data-act="tab" data-arg="d_home">Ver mi panel primero</button>')+'</div></div>';
};
SCREENS.login = () => top('Ingresar')+
  '<main class="scr reg login-form"><h2 class="h-xl">Hola de nuevo</h2><p class="muted">Ingresa con tu correo y tu contraseña.</p>'+
    bigField('lemail','Correo',{type:'email', ph:'tucorreo@gmail.com', auto:'email'})+bigField('lpass','Contraseña',{type:F.loginShowPass?'text':'password', ph:'••••••', auto:'current-password'})+
    '<button class="link" data-act="resetStart" style="align-self:flex-start">¿Olvidaste tu contraseña?</button>'+
    '<p class="hint err" id="lerr"></p>'+(F.googleUnavailable?'<p class="hint">El acceso con Google requiere GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en la configuración del servidor.</p>':'')+(F.googleError?'<p class="hint err">No pudimos validar tu acceso con Google. Inténtalo de nuevo.</p>':'')+'<a class="btn line" href="/api/auth/google">Continuar con Google</a><small class="muted">Al continuar aceptas los <button class="link" data-act="terms">términos y condiciones</button>.</small>'+
    '<span class="muted">¿No tienes cuenta? <button class="link" data-act="tab" data-arg="welcome">Créala en 2 minutos</button></span><button class="btn" data-act="doLogin">Ingresar '+ic('chev',20)+'</button><a class="btn line" href="https://wa.me/51972295066?text=Hola%2C%20necesito%20ayuda%20con%20VIP%20Ruta%20Segura" target="_blank" rel="noopener">'+ic('chat',18)+'Hablar con un asesor</a></main>';

SCREENS.passwordReset = () => top('Recuperar contraseña')+
  '<main class="scr reg password-reset-form"><h2 class="h-xl">'+(F.resetStep===2?'Crea una contraseña nueva':'Recupera tu cuenta')+'</h2><p class="muted">'+(F.resetStep===2?'Escribe el código de 6 dígitos que enviamos a '+esc(F.resetEmail||'')+'.':'Te enviaremos un código temporal al correo asociado a tu cuenta.')+'</p>'+
  (F.resetStep===2?bigField('resetCode','Código de 6 dígitos',{ph:'• • • • • •',mode:'numeric',max:6,auto:'one-time-code'})+bigField('resetPass','Nueva contraseña',{type:F.resetShowPass?'text':'password',ph:'Mínimo 6 caracteres',auto:'new-password'})+bigField('resetConfirm','Repite la contraseña',{type:F.resetShowPass?'text':'password',ph:'Repite la contraseña',auto:'new-password'}):bigField('resetEmail','Correo',{type:'email',ph:'tucorreo@gmail.com',auto:'email'}))+
  '<p class="hint">Si no ves el mensaje, revisa la carpeta de spam.</p></main><div class="bar"><button class="btn" data-act="'+(F.resetStep===2?'resetComplete':'resetRequest')+'">'+(F.resetStep===2?'Guardar contraseña':'Enviarme el código')+' '+ic('chev',20)+'</button></div>';

SCREENS.terms = () => top('Términos y privacidad')+
  '<main class="scr reg"><article class="card tight legal"><p><b>VIP Ruta Segura</b><br>Última actualización: 16 de diciembre de 2026</p>'+
  '<h3>1. Alcance del servicio</h3><p>VIP Ruta Segura facilita la búsqueda y coordinación de viajes compartidos entre pasajeros y conductores en la ruta Trujillo–Chiclayo. La plataforma permite consultar viajes, solicitar asientos, compartir información del trayecto y contactar a las partes. La disponibilidad depende de cada viaje publicado.</p>'+
  '<h3>2. Cuenta y datos correctos</h3><p>Debes brindar información verdadera y mantenerla actualizada. La cuenta es personal: protege tu contraseña y avísanos si sospechas que alguien accedió a ella. Podemos solicitar validación de identidad y documentos para proteger a la comunidad. Los conductores solo pueden publicar tras completar la verificación indicada en la app.</p>'+
  '<h3>3. Reservas y pagos</h3><p>Una solicitud de asiento queda sujeta a disponibilidad y confirmación según el flujo mostrado en la app. Con Yape o Plin, pagas directamente al conductor, quien verifica la operación y confirma o rechaza el comprobante; VIP Ruta Segura no recibe esos pagos. Cuando PayPal esté disponible, el cobro se realiza a la cuenta de VIP Ruta Segura en dólares estadounidenses al tipo de cambio mostrado antes de pagar. El asiento se confirma al completarse el cobro. Si el viaje se cancela tras un pago con PayPal, solicita la devolución a VIP Ruta Segura por el canal de atención. Revisa el monto, destino y condiciones del viaje antes de pagar.</p>'+
  '<h3>4. Compromisos de pasajeros y conductores</h3><p>Ambas partes deben respetar el horario, la ruta acordada, las normas de tránsito y el trato respetuoso. El conductor debe mantener documentación y vehículo habilitados; el pasajero debe llegar puntualmente y cuidar sus pertenencias. No se permiten conductas ilegales, discriminación, acoso ni información engañosa.</p><p>Equipaje incluido por pasajero: en auto y minivan, una maleta mediana y una mochila; en camioneta, una maleta grande y una mochila. Consulta al conductor antes de reservar si llevas equipaje adicional o voluminoso. El espacio disponible depende del vehículo y de los demás pasajeros.</p>'+
  '<h3>5. Seguridad y emergencias</h3><p>La función SOS permite enviar una alerta a tu contacto de emergencia y a la central cuando esté disponible. La ubicación depende de los permisos y señal del dispositivo. El SOS no reemplaza una llamada a emergencias ni garantiza respuesta inmediata; si hay peligro, llama a los servicios locales. Verifica siempre la placa y los datos del vehículo antes de subir.</p>'+
  '<h3>6. Ubicación y privacidad</h3><p>Usamos los datos de cuenta, contacto, reservas, verificaciones y ubicación que aportes para operar viajes, brindar soporte, atender alertas y prevenir abusos. Solo compartimos los datos necesarios con las personas involucradas en tu viaje o con personal autorizado para seguridad y soporte. Si eliges PayPal, ese proveedor procesa el cobro y guardamos los identificadores de la orden y de la transacción para asociarlos con tu reserva. Puedes decidir cuándo compartir tu ubicación desde la app y retirar el permiso del dispositivo. Conservamos la información durante el tiempo necesario para estos fines y obligaciones aplicables.</p>'+
  '<h3>7. Disponibilidad y responsabilidad</h3><p>Buscamos mantener la plataforma disponible y segura, pero puede haber interrupciones por conectividad, mantenimiento o servicios externos. Cada usuario es responsable de cumplir sus obligaciones y de verificar los detalles del viaje. La plataforma facilita el contacto y la coordinación; no sustituye las precauciones personales ni los acuerdos directos entre pasajeros y conductores.</p>'+
  '<h3>8. Ayuda, reclamos y cambios</h3><p>Para consultas o reclamos, escribe al WhatsApp de atención <a href="https://wa.me/51972295066" target="_blank" rel="noopener">+51 972 295 066</a>. Podemos actualizar estos términos para reflejar cambios del servicio; mostraremos la fecha de actualización en esta pantalla. El uso continuado después de una actualización implica aceptar los términos vigentes.</p>'+
  '<h3>9. Referencias y aceptación</h3><p>Este texto toma como referencia la <a href="https://www.gob.pe/institucion/congreso-de-la-republica/normas-legales/243470" target="_blank" rel="noopener">Ley N.° 29733 de Protección de Datos Personales</a> y su <a href="https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus" target="_blank" rel="noopener">Reglamento, D.S. N.° 016-2024-JUS</a>. Al crear una cuenta declaras que leíste estos términos y la política de privacidad. Si no estás de acuerdo, no continúes con el registro.</p></article></main>';
