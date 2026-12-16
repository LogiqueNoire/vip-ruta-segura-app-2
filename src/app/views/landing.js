/* =========================================================
   Pantallas
   ========================================================= */
const SCREENS = {};
const AFTER = {};

SCREENS.splash = () => '<div class="splash">'+mark(96)+'<div style="text-align:center"><div style="font-family:var(--f-display);font-stretch:120%;font-weight:900;font-size:26px">Ruta segura</div></div><p>Trujillo ⇄ Chiclayo</p><div class="road-load" aria-hidden="true"></div></div>';

const CHANGES = [
  { src:'Sprint Review · 08-10-26', fb:'Los botones INGRESAR no llevaban a ninguna pantalla.', ch:'Entrada por perfil con tarjetas y la app recuerda tu perfil.', go:'welcome' },
  { src:'Prueba PVIP-01', fb:'Mucho texto, colores oscuros y botones de más.', ch:'Diseño claro, menos texto y una acción principal por pantalla.', go:'landing' },
  { src:'Sprint Review · 08-10-26', fb:'El asiento no se guardaba y podía repetirse.', ch:'Asientos por colores, aviso si está ocupado y disponibilidad que baja al reservar.', go:'seats' },
  { src:'Prueba PVIP-01', fb:'Lo más difícil fue ingresar como conductor.', ch:'Registro de 3 datos y verificación por pasos, sin trabar el ingreso.', go:'d_verif' },
  { src:'Sprint Review · 08-10-26', fb:'Cada chofer debe tener su panel y la regla de 15 minutos.', ch:'Panel del conductor con ventas en vivo y el asiento se libera solo a los 20 min.', go:'d_manifest' },
  { src:'Grupo 02 · 15-10-26', fb:'Faltan filtros de verificación de pasajeros y conductores.', ch:'Insignias de verificación en ambos perfiles (DNI, licencia, SOAT, antecedentes).', go:'trip' },
  { src:'Grupo 01', fb:'Ver fotos del interior de la camioneta antes de reservar.', ch:'Sección «Conoce tu vehículo»: exterior, interior y maletera.', go:'trip' },
  { src:'Grupo 02 y Grupo 03', fb:'Precios muy estables, faltan promociones.', ch:'Descuentos por anticipación, horario valle y fechas especiales.', go:'home' },
  { src:'Prueba PVIP-01', fb:'Compartir el viaje en tiempo real y botón SOS (importancia 5).', ch:'GPS del vehículo en el mapa, compartir ubicación y SOS.', go:'live' }
];

SCREENS.landing = () => {
  const ns = nextSpecial();
  return '<header class="top brand">'+logoH(34)+'<button class="btn sm dark" data-act="start" data-arg="">Ingresar</button></header>'+
  '<main class="scr land">'+
   '<section class="hero">'+
     '<p class="eb">Panamericana Norte · 3 h 20 min</p>'+
     '<h2 class="h-hero">Tu asiento seguro entre Trujillo y Chiclayo.</h2>'+
     '<p class="lead">Reserva en auto, camioneta o minivan con conductores verificados. Sigue el viaje en el mapa y comparte tu ubicación con tu familia.</p>'+
     '<div class="hero-art">'+heroScene()+'</div>'+
     '<div class="cta2"><button class="btn" data-act="start" data-arg="pasajero">'+ic('seat')+'Reservar mi asiento</button><button class="btn line" data-act="start" data-arg="conductor">'+ic('wheel')+'Quiero manejar con VIP</button></div>'+
     '<ul class="trust"><li>'+ic('shield',16)+'Conductores verificados</li><li>'+ic('gps',16)+'GPS en vivo</li><li>'+ic('card',16)+'Yape y Plin</li></ul>'+
   '</section>'+
   '<section><p class="eb">El problema</p><h3 class="h-sec">Viajar entre ciudades no debería darte nervios</h3><p style="color:var(--ink2)">En muchos colectivos no sabes quién maneja, tu asiento no está asegurado y tu familia no sabe por dónde vas. VIP Ruta Segura junta todo en una app: conductor verificado, asiento confirmado y el viaje visible en el mapa.</p></section>'+
   '<section><p class="eb">Cómo funciona</p><h3 class="h-sec">Reservas en menos de 2 minutos</h3><ol class="steps">'+
     '<li><div><b>Elige horario y vehículo</b><span>Salidas desde las 5:30 a. m. en ambas oficinas. Ves la foto del conductor y del vehículo antes de pagar.</span></div></li>'+
     '<li><div><b>Escoge tu asiento y paga</b><span>El mapa de asientos te muestra cuáles están libres. Pagas con Yape o Plin.</span></div></li>'+
     '<li><div><b>Viaja con el GPS encendido</b><span>Ves por dónde va la unidad, compartes tu ubicación y, al llegar, calificas el viaje.</span></div></li>'+
   '</ol></section>'+
   '<section><p class="eb">Seguridad</p><h3 class="h-sec">Filtros para los dos lados del viaje</h3><div class="grid2">'+
     feat('id','Conductor con DNI y licencia','Validamos DNI, licencia A-IIa o superior, SOAT y revisión técnica.')+
     feat('doc','Antecedentes revisados','Cada conductor sube su certificado de antecedentes policiales.')+
     feat('phone','Pasajeros verificados','Celular con código SMS, DNI y selfie. El conductor sabe a quién recoge.')+
     feat('gps','GPS de la unidad','La ruta se ve en vivo durante todo el viaje.')+
     feat('share','Comparte tu viaje','Envía tu ubicación, la placa y el conductor por WhatsApp.')+
     feat('alert','Botón SOS','Alerta a tu contacto de emergencia con tu ubicación.')+
   '</div></section>'+
   '<section><p class="eb">Flota</p><h3 class="h-sec">Solo autos, camionetas y minivans</h3><div class="fleet">'+
     ['auto','camioneta','minivan'].map(k => '<div class="fl">'+vehSVG(k, k==='auto'?'#B9C4D2':k==='camioneta'?'#3A3F48':'#ECEEF1')+'<div><b>'+VT[k].label+'</b><small>'+VT[k].desc+'</small></div><div class="pr"><small>aprox.</small>'+soles(VT[k].price)+'</div></div>').join('')+
   '</div></section>'+
   '<section><p class="eb">Promociones</p><h3 class="h-sec">Paga menos si planificas</h3><div class="hscroll">'+promoCards(ns)+'</div></section>'+
   '<section><p class="eb">Pagos</p><h3 class="h-sec">Paga como ya pagas todos los días</h3><div class="pay-logos"><span class="pm"><img src="assets/payments/yape.png" alt="Yape"></span><span class="pm"><img src="assets/payments/plin.png" alt="Plin"></span></div><p class="hint">Pagas directo al Yape o Plin del conductor y él confirma tu pago: tu asiento queda bloqueado para nadie más.</p></section>'+
   '<section><p class="eb">Oficinas</p><h3 class="h-sec">Sales y llegas a una oficina, no a la pista</h3>'+
     ['tru','chi'].map(k => '<div class="card tight"><div class="off"><span class="oi">'+ic('pin',22)+'</span><div><b>'+OFF[k].name+'</b><small>'+OFF[k].addr+'</small></div><a class="btn xs line" href="'+mapsLink(k)+'" target="_blank" rel="noopener">Cómo llegar</a></div></div>').join('')+
   '</section>'+
   '<section><p class="eb">Lo que nos dijeron en las pruebas</p><h3 class="h-sec">Cada comentario cambió algo de la app</h3><div class="hscroll">'+
     CHANGES.map(c => '<div class="quote"><span class="src">'+c.src+'</span><q>'+c.fb+'</q><span class="fix">'+ic('check',15)+c.ch+'</span></div>').join('')+
   '</div></section>'+
   '<section class="faq"><p class="eb">Preguntas frecuentes</p>'+
     faq('¿Cuánto equipaje puedo llevar?','Por asiento: en auto y minivan, 1 maleta mediana y 1 mochila; en camioneta, 1 maleta grande y 1 mochila. Si llevas equipaje adicional o voluminoso, consulta al conductor antes de reservar.')+
     faq('¿Cuánto tiempo me espera el conductor?','Llega 15 minutos antes. El conductor espera como máximo 20 minutos después de la hora de salida; si no llegas, pierdes tu asiento.')+
     faq('¿Cómo sé que el conductor es el correcto?','Antes de subir, compara la foto, el nombre y la placa con los que ves en tu boleto. Si algo no coincide, no subas y repórtalo desde la app.')+
   '</section>'+
   '<section><div class="cta2"><button class="btn" data-act="start" data-arg="pasajero">Empezar ahora</button></div></section>'+
   '<section class="foot"><b>VIP Ruta Segura</b><span>Prototipo V3 · Diseño de Productos Digitales · Laboratorio 07. Equipo: Diaz Huaman, Herrada Moncada y Vargas Garcia.</span><span>El pago va directo al Yape o Plin del conductor y él confirma tu asiento. Tus documentos solo los ve el equipo de VIP.</span></section>'+
  '</main>';
};
function feat(icn, b, s){ return '<div class="feat"><span class="fi">'+ic(icn,19)+'</span><b>'+b+'</b><span>'+s+'</span></div>'; }
function faq(q, a){ return '<details><summary>'+q+'</summary><p>'+a+'</p></details>'; }
function promoCards(ns){
  return '<div class="promo"><span class="pct">−10%</span><b>Reserva anticipada</b><span>Compra con 2 días o más de anticipación.</span></div>'+
    '<div class="promo light"><span class="pct">−10%</span><b>Horario valle</b><span>Salidas entre 10:00 a. m. y 3:00 p. m.</span></div>'+
    '<div class="promo light"><span class="pct">−10%</span><b>'+esc(ns.n)+'</b><span>'+dateLong(ymd(ns.d))+'. También Fiestas Patrias, Navidad y Año Nuevo.</span></div>';
}
