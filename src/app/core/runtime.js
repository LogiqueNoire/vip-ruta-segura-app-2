(function(){
'use strict';
const app = document.getElementById('app');
const phone = document.getElementById('phone');
const advisorFab = document.querySelector('.advisor-fab');
const ORIG_HEAD = document.head.innerHTML, ORIG_BODY = document.body.innerHTML;
/* Textos editados por la dueña: { "texto original": "texto nuevo" }. __ts decide qué copia es la más reciente. */
let TX = {};
try{ TX = JSON.parse(document.getElementById('vip-texts').textContent || '{}') || {}; }catch(e){ TX = {}; }
const ORIGTXT = new WeakMap();
const EDIT = { on:false, mode:'edit', dirty:0, can:false };
let ART = null;

/* =========================================================
   Utilidades
   ========================================================= */
const pad = n => String(n).padStart(2,'0');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const soles = n => 'S/ ' + (Math.round(n*100)/100).toFixed(2);
function hash(s){ let h = 2166136261; s = String(s); for (let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h,16777619); } return h>>>0; }
function rng(seed){ let a = hash(seed); return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a>>>15, 1 | a); t = t + Math.imul(t ^ t>>>7, 61 | t) ^ t; return ((t ^ t>>>14)>>>0)/4294967296; }; }
function shuffle(arr, r){ const a = arr.slice(); for (let i=a.length-1;i>0;i--){ const j = Math.floor(r()*(i+1)); [a[i],a[j]] = [a[j],a[i]]; } return a; }
function ymd(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
function addDays(n){ const d = new Date(); d.setDate(d.getDate()+n); return ymd(d); }
function parseYmd(s){ const p = s.split('-').map(Number); return new Date(p[0],p[1]-1,p[2]); }
function daysFromToday(s){ return Math.round((parseYmd(s) - parseYmd(ymd(new Date())))/864e5); }
function monthOf(s){ return String(s).slice(0,7); }
function shiftMonth(s, delta){ const p = s.split('-').map(Number), d = new Date(p[0],p[1]-1+delta,1); return d.getFullYear()+'-'+pad(d.getMonth()+1); }
function monthLabel(s){ const p = s.split('-').map(Number), label = new Date(p[0],p[1]-1,1).toLocaleDateString('es-PE',{month:'long',year:'numeric'}); return label.charAt(0).toUpperCase()+label.slice(1); }
function addMin(t,m){ const p = t.split(':').map(Number); let tot = p[0]*60+p[1]+m; tot = ((tot%1440)+1440)%1440; return pad(Math.floor(tot/60))+':'+pad(tot%60); }
function depDate(t){ if (t.dep) return new Date(t.dep); const d = parseYmd(t.date); const p = t.time.split(':').map(Number); d.setHours(p[0],p[1],0,0); return d; }
function nowSim(){ return new Date(); }
function dayLabel(s){ const n = daysFromToday(s); if (n===0) return 'Hoy'; if (n===1) return 'Mañana'; if (n===2) return 'Pasado mañana'; return parseYmd(s).toLocaleDateString('es-PE',{weekday:'short',day:'numeric',month:'short'}); }
function dateLong(s){ const t = parseYmd(s).toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long'}); return t.charAt(0).toUpperCase()+t.slice(1); }
function mmss(ms){ ms = Math.max(0,ms); const s = Math.floor(ms/1000); return pad(Math.floor(s/60))+':'+pad(s%60); }
function durTxt(min){ min = Math.max(0,Math.round(min)); const h = Math.floor(min/60), m = min%60; return h ? (h+' h '+pad(m)+' min') : (m+' min'); }
function untilTxt(ms){ if (ms <= 0) return 'Ya salió'; const min = Math.round(ms/60000); if (min < 60) return 'Sale en '+min+' min'; if (min < 1440) return 'Sale en '+durTxt(min); return 'Sale el '+dateLong(ymd(new Date(Date.now()+ms))); }
function firstName(n){ return String(n||'').trim().split(/\s+/)[0] || ''; }
function shortName(n){ const p = String(n||'').trim().split(/\s+/); return p.length>1 ? p[0]+' '+p[1].charAt(0)+'.' : p[0]; }
function code(r){ const c = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s=''; for (let i=0;i<4;i++) s += c[Math.floor((r?r():Math.random())*c.length)]; return s; }

/* =========================================================
   Íconos
   ========================================================= */
const I = {
  back:'<path d="M15 18l-6-6 6-6"/>', chev:'<path d="M9 6l6 6-6 6"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>',
  swap:'<path d="M7 4v16M7 4L3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14.5c2.2 0 3.8 1.2 4.5 3.5"/>',
  shield:'<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pin:'<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  share:'<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/>',
  alert:'<path d="M12 3L2 20h20z"/><path d="M12 10v4M12 17.5v.01"/>',
  card:'<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  ticket:'<path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2.5 2.5 0 0 0 0 5v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2.5 2.5 0 0 0 0-5z"/><path d="M14 6v12" stroke-dasharray="2 2.5"/>',
  live:'<circle cx="12" cy="12" r="2.5"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 16.2a6 6 0 0 0 0-8.4M5 5a10 10 0 0 0 0 14M19 19a10 10 0 0 0 0-14"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bag:'<rect x="5" y="7" width="14" height="13" rx="2"/><path d="M9 7V4h6v3M9 11v5M15 11v5"/>',
  phone:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  id:'<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.6-1.5 1.7-2.2 3-2.2s2.4.7 3 2.2M14 10h4M14 13.5h3"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  wheel:'<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M3.5 12H10M14 12h6.5M12 14v6.5"/>',
  route:'<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
  money:'<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/>',
  logout:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  snow:'<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
  bolt:'<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  belt:'<path d="M6 3l12 18M4 14h16"/>',
  gps:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  chat:'<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/>',
  eye:'<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:'<path d="m15 18-.722-3.25"/><path d="M2 8a10.645 10.645 0 0 0 20 0"/><path d="m20 15-1.726-2.05"/><path d="m4 15 1.726-2.05"/><path d="m9 18 .722-3.25"/><path d="m2 2 20 20"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  doc:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  car:'<path d="M4 16v-4l2-5h12l2 5v4z"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/><path d="M4 12h16"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  play:'<path d="M7 4.5v15l12-7.5z"/>', pause:'<path d="M8 5v14M16 5v14"/>',
  expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  seat:'<path d="M7 4h7a2 2 0 0 1 2 2v7H8a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1zM6 13h12l1 4H7zM9 17v3M16 17v3"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  star:'<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  wifi:'<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a4.5 4.5 0 0 1 6.4 0"/><circle cx="12" cy="19" r="1"/>'
};
function ic(n, s){ s = s || 20; return '<svg class="i" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(I[n]||'')+'</svg>'; }
function starI(s, fill){ s = s || 14; return '<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="'+(fill===false?'none':'currentColor')+'" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">'+I.star+'</svg>'; }

/* =========================================================
   Marca (versión clara del logo del equipo)
   ========================================================= */
function mark(h){
  return '<svg class="lg" viewBox="0 0 100 64" height="'+h+'" aria-hidden="true">'+
   '<defs><linearGradient id="vipg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD24A"/><stop offset=".55" stop-color="#F2B705"/><stop offset="1" stop-color="#C98F00"/></linearGradient></defs>'+
   '<g transform="translate(1.6 1.6)" fill="#8E6200"><path d="M2 8h12l8 24 8-24h12L28 44H16z"/><path d="M45 29h10v15H45z"/><path d="M50 2a10 10 0 0 1 10 10c0 6-6 11-10 15-4-4-10-9-10-15A10 10 0 0 1 50 2z"/><path fill-rule="evenodd" d="M64 8h18c10 0 16 6 16 14s-6 14-16 14h-7v8H64zM75 17v10h6c3 0 5-2 5-5s-2-5-5-5z"/></g>'+
   '<g fill="url(#vipg)"><path d="M2 8h12l8 24 8-24h12L28 44H16z"/><path d="M45 29h10v15H45z"/><path fill-rule="evenodd" d="M50 2a10 10 0 0 1 10 10c0 6-6 11-10 15-4-4-10-9-10-15A10 10 0 0 1 50 2zm0 6.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z"/><path fill-rule="evenodd" d="M64 8h18c10 0 16 6 16 14s-6 14-16 14h-7v8H64zM75 17v10h6c3 0 5-2 5-5s-2-5-5-5z"/></g>'+
   '<path d="M4 58C34 54 70 52 96 38" fill="none" stroke="#23262D" stroke-width="7" stroke-linecap="round"/>'+
   '<path d="M8 57.4C36 53.6 70 51.6 93 39.6" fill="none" stroke="#FFFFFF" stroke-width="1.2" stroke-dasharray="4 4"/>'+
  '</svg>';
}
function logoH(h){
  return '<span style="display:inline-flex;align-items:center;gap:8px" aria-label="VIP Ruta segura" role="img">'+mark(h)+
    '<span style="display:flex;flex-direction:column;line-height:1"><b style="font-family:var(--f-display);font-stretch:118%;font-weight:900;font-size:'+Math.round(h*.42)+'px;letter-spacing:-.01em">Ruta segura</b><small style="font-weight:700;font-size:'+Math.max(9,Math.round(h*.27))+'px;color:var(--muted);letter-spacing:.06em">TRUJILLO ⇄ CHICLAYO</small></span></span>';
}

/* =========================================================
   Datos del servicio
   ========================================================= */
const TRIP_MIN = 200;   // 3 h 20 min por la Panamericana Norte
const TIMES = ['05:30','07:00','08:30','10:00','11:30','13:00','14:30','16:00','17:30','19:00','20:30'];
const OFF = {
  tru:{ city:'Trujillo', name:'Oficina Trujillo', addr:'Av. Túpac Amaru con Av. Miraflores', q:'Av. Túpac Amaru y Av. Miraflores, Trujillo, La Libertad' },
  chi:{ city:'Chiclayo', name:'Oficina Chiclayo', addr:'Av. José Balta con Pasaje Nazareth', q:'Av. José Balta y Pasaje Nazareth, Chiclayo, Lambayeque' }
};
const mapsLink = k => 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(OFF[k].q);
const VT = {
  auto:{ label:'Auto', seats:4, price:60, layout:[['D',1],[2,3,4]], desc:'Sedán · 4 pasajeros', bags:'1 maleta mediana y 1 mochila por pasajero', feats:['Aire acondicionado','Cinturón en cada asiento','Cargador USB','GPS de la unidad'] },
  camioneta:{ label:'Camioneta', seats:6, price:50, layout:[['D',1],[2,3,4],[5,6]], desc:'SUV 7 plazas · 6 pasajeros', bags:'1 maleta grande y 1 mochila por pasajero', feats:['Aire acondicionado','Cinturón en cada asiento','Cargador USB','Más espacio para piernas'] },
  minivan:{ label:'Minivan', seats:8, price:40, layout:[['D',1,2],[3,4,5],[6,7,8]], desc:'Van · 8 pasajeros', bags:'1 maleta mediana y 1 mochila por pasajero', feats:['Aire acondicionado','Cinturón en cada asiento','Cargador USB','Ideal para grupos y familias'] }
};
const SPECIAL = [{md:'07-28',n:'Fiestas Patrias'},{md:'07-29',n:'Fiestas Patrias'},{md:'10-31',n:'Día de la Canción Criolla'},{md:'11-01',n:'Día de Todos los Santos'},{md:'12-24',n:'Nochebuena'},{md:'12-25',n:'Navidad'},{md:'12-31',n:'Fin de año'},{md:'01-01',n:'Año Nuevo'}];
const RATE_TAGS = ['Puntual','Manejo seguro','Vehículo limpio','Amable','Respetó la ruta','Buen trato al equipaje'];
const BAD_TAGS = ['Exceso de velocidad','Se desvió de la ruta','Me cobró extra','Placa distinta a la app'];

function promoFor(t){
  const list = [];
  if (daysFromToday(t.date) >= 2) list.push({ k:'ant', name:'Reserva anticipada', pct:10 });
  const sp = SPECIAL.find(x => x.md === t.date.slice(5)); if (sp) list.push({ k:'esp', name:sp.n, pct:10 });
  const h = +t.time.slice(0,2); if (h >= 10 && h < 15) list.push({ k:'val', name:'Horario valle', pct:10 });
  list.sort((a,b) => b.pct - a.pct);
  return list[0] || null;
}
function nextSpecial(){
  const today = new Date(); const y = today.getFullYear();
  const all = SPECIAL.map(s => { let d = new Date(y, +s.md.slice(0,2)-1, +s.md.slice(3)); if (d < parseYmd(ymd(today))) d = new Date(y+1, d.getMonth(), d.getDate()); return { d, n:s.n }; }).sort((a,b) => a.d - b.d);
  return all[0];
}

/* =========================================================
   Estado y API: todo lo importante vive en el servidor (Neon).
   Aquí solo se guardan preferencias de pantalla en este navegador.
   ========================================================= */
const KEY = 'vipRutaSegura.v4';
try{ localStorage.removeItem('vipRutaSegura.v3'); }catch(e){}   // la demo antigua guardaba contraseñas en claro
function DEF(){ return { role:null, search:{from:'tru', date:ymd(new Date()), type:'all', pax:1}, seenOnb:false, sharing:null }; }
let S = load();
function load(){ try{ const raw = localStorage.getItem(KEY); if (raw){ const o = Object.assign(DEF(), JSON.parse(raw)); if (daysFromToday(o.search.date) < 0) o.search.date = ymd(new Date()); return o; } }catch(e){} return DEF(); }
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }

let ME = null;            // usuario con sesión (GET /api/me)
let F = {};               // valores temporales de formularios
let stack = [];           // historial de pantallas
let hold = { tripId:null, bookingId:null, seats:[], until:0 };
let GEO = null;           // ubicación real del celular, si el navegador la entrega
const DB_ = { trips:{}, drivers:{}, seats:{}, pay:{}, revs:{}, bookings:[], myTrips:[], myInfo:{ today:{pax:0,income:0}, pendingPayments:0 }, man:{}, live:{}, adm:{}, availability:{} };

const P = () => ME;
const C = () => (ME && ME.driver) || null;
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v||'').trim());

async function api(method, path, body){
  let r; const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 45000);
  try{ r = await fetch('/api'+path, { method, credentials:'same-origin', signal:ac.signal, headers: body !== undefined ? { 'Content-Type':'application/json' } : undefined, body: body !== undefined ? JSON.stringify(body) : undefined }); }
  catch(e){ const er = new Error('Sin conexión o muy lenta. Revisa tu internet e inténtalo otra vez.'); er.offline = true; throw er; }
  finally{ clearTimeout(to); }
  let j = null; try{ j = await r.json(); }catch(e){}
  if (!r.ok){ const er = new Error((j && j.error) || 'Algo salió mal. Inténtalo otra vez.'); er.status = r.status; er.data = j; throw er; }
  return j;
}
const GET = p => api('GET', p), POST = (p, b) => api('POST', p, b || {}), PUT = (p, b) => api('PUT', p, b);
function fail(e){
  if (e && e.status === 401 && ME){ ME = null; stack = [{ s:'welcome' }]; render(); return toast('Tu sesión terminó. Ingresa otra vez.','bad'); }
  toast(esc((e && e.message) || 'Algo salió mal.'), 'bad');
}
let busy = false;
async function once(fn){ if (busy) return; busy = true; try{ return await fn(); }catch(e){ fail(e); }finally{ busy = false; } }

/* ---------- cachés de lo que llega del servidor */
function cacheDrivers(m){ if (m) Object.assign(DB_.drivers, m); }
function cacheTrips(list){ (list||[]).forEach(t => { DB_.trips[t.id] = t; }); }
function trip(id){ return id ? DB_.trips[id] || null : null; }
function myDriverView(){
  const c = ME.driver;
  return { id:ME.id, name:ME.name, verified:c.status === 'approved', rating:c.rating, reviews:c.reviews, trips:0, since:new Date().getFullYear(), photo:ME.files.profile_photo || ME.files.selfie, photos:{ ext:c.veh.ext, int:c.veh.int, bag:c.veh.bag }, vtype:c.veh.type, model:c.veh.model, plate:c.veh.plate, color:c.veh.color, lic:c.lic.cat };
}
function driver(id){ return DB_.drivers[id] || (ME && ME.driver && id === ME.id ? myDriverView() : { id, name:'Conductor', verified:false, photos:{}, lic:'—', color:'#ECEEF1', model:'', plate:'' }); }
function driverFor(t){ const d = driver(t.driverId); return Object.assign({}, d, { model:t.model || d.model, plate:t.plate || d.plate, color:t.color || d.color, vtype:t.vtype }); }
const ratingTxt = id => { const d = id === 'me' ? { rating: C() && C().rating } : driver(id); return d.rating == null ? 'Nuevo' : Number(d.rating).toFixed(1); };
function seatInfo(t){ return DB_.seats[t.id] || { occupied:[], mine:[], holding:[], holdUntil:null }; }
const takenCount = t => t.taken != null ? Math.max(0, Number(t.taken) || 0) : ((DB_.seats[t.id] || {}).occupied || []).length;
const freeCount = t => Math.max(0, t.seats - takenCount(t));
function setSeatState(t, st){ DB_.seats[t.id] = st; }

function homeOf(role){ return role === 'admin' ? 'a_home' : role === 'conductor' ? 'd_home' : 'p_home'; }

/* =========================================================
   Ilustraciones (vehículos y personas)
   ========================================================= */
function vehSVG(type, color, opt){
  opt = opt || {};
  color = color || '#ECEEF1';
  const dark = ['#3A3F48','#2B4A7A','#B8372F'].indexOf(color) >= 0;
  const stroke = dark ? 'rgba(0,0,0,.35)' : 'rgba(22,24,29,.35)';
  const glass = '#BFD5E4';
  const wheel = (cx,cy,r) => '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="#23262D"/><circle cx="'+cx+'" cy="'+cy+'" r="'+(r*.48)+'" fill="#C9CDD4"/><circle cx="'+cx+'" cy="'+cy+'" r="'+(r*.16)+'" fill="#23262D"/>';
  let body = '';
  if (type === 'auto'){
    body = '<path d="M14 64C14 54 20 50 30 49L64 46 86 28C90 25 95 24 100 24H140C147 24 152 26 157 31L174 47 196 51C204 53 208 57 208 64V68C208 71 206 72 203 72H18C15 72 14 71 14 68Z" fill="'+color+'" stroke="'+stroke+'" stroke-width="1.5"/>'+
      '<path d="M90 31L121 30V45L72 46Z" fill="'+glass+'"/><path d="M127 30H146L165 45H127Z" fill="'+glass+'"/>'+
      '<path d="M18 59H202" stroke="#F2B705" stroke-width="3"/><path d="M124 47V68" stroke="'+stroke+'"/><rect x="197" y="54" width="9" height="4" rx="2" fill="#FFE08A"/><rect x="14" y="54" width="6" height="5" rx="1.5" fill="#E0523F"/>'+
      wheel(58,72,14)+wheel(168,72,14);
  } else if (type === 'camioneta'){
    body = '<path d="M12 68V44C12 40 15 38 19 38L44 36 62 16C65 13 69 12 74 12H150C156 12 160 14 163 19L178 38 200 42C206 43 209 47 209 53V68C209 71 207 73 204 73H17C14 73 12 71 12 68Z" fill="'+color+'" stroke="'+stroke+'" stroke-width="1.5"/>'+
      '<path d="M66 18H98V36H48Z" fill="'+glass+'"/><path d="M104 18H132V36H104Z" fill="'+glass+'"/><path d="M138 18H152L168 36H138Z" fill="'+glass+'"/>'+
      '<rect x="70" y="8" width="80" height="3.5" rx="1.5" fill="#23262D"/><path d="M16 56H205" stroke="#F2B705" stroke-width="3"/><path d="M101 38V68M135 38V68" stroke="'+stroke+'"/>'+
      '<rect x="199" y="47" width="9" height="5" rx="2" fill="#FFE08A"/><rect x="12" y="46" width="5" height="7" rx="1.5" fill="#E0523F"/>'+
      wheel(52,73,15)+wheel(170,73,15);
  } else {
    body = '<path d="M10 69V22C10 15 14 12 21 12H148C155 12 159 14 163 19L186 42C200 44 210 48 210 56V69C210 72 208 74 205 74H15C12 74 10 72 10 69Z" fill="'+color+'" stroke="'+stroke+'" stroke-width="1.5"/>'+
      '<path d="M16 19H48V38H16Z" fill="'+glass+'"/><path d="M54 19H96V38H54Z" fill="'+glass+'"/><path d="M102 19H140V38H102Z" fill="'+glass+'"/><path d="M146 19H157L177 40H146Z" fill="'+glass+'"/>'+
      '<path d="M14 54H206" stroke="#F2B705" stroke-width="3"/><path d="M99 40V70" stroke="'+stroke+'"/><rect x="200" y="50" width="8" height="5" rx="2" fill="#FFE08A"/><rect x="10" y="46" width="5" height="8" rx="1.5" fill="#E0523F"/>'+
      wheel(50,74,14)+wheel(172,74,14);
  }
  const shadow = '<ellipse cx="110" cy="86" rx="96" ry="4" fill="rgba(22,24,29,.12)"/>';
  const attrs = opt.attrs || '';
  return '<svg class="veh" viewBox="0 0 220 92" '+attrs+' role="img" aria-label="'+esc(VT[type] ? VT[type].label : 'Vehículo')+'">'+shadow+body+'</svg>';
}
const SKIN = ['#C68B59','#8D5524','#E0AC69','#B57A4B','#D9A27A','#A86B3C'];
const HAIR = ['#1E1A17','#2B1D14','#3B2A1E','#121212','#4A3326'];
const SHIRT = ['#23262D','#1F5FD1','#0F7D53','#8E6200','#5B4BC4','#C2352B'];
const BGS = ['#FFF3C7','#E6EDFC','#E1F4EA','#FCE9E7','#EEF0F3','#F3E8FF'];
function avatarSVG(p, size){
  size = size || 44;
  const skin = SKIN[(p.skin||0)%SKIN.length], hair = HAIR[(p.hair||0)%HAIR.length], shirt = SHIRT[(p.shirt != null ? p.shirt : hash(p.name||'x'))%SHIRT.length], bg = BGS[hash(p.name||'a')%BGS.length];
  const back = p.long ? '<path d="M17 32Q15 12 32 12Q49 12 47 32V47Q42 44 42 30Q34 22 24 25Q22 32 22 47Q17 44 17 32Z" fill="'+hair+'"/>' : '';
  const front = p.long ? '<path d="M20 28Q20 14 32 14Q44 14 45 27Q38 19 26 22Q23 24 20 28Z" fill="'+hair+'"/>' : '<path d="M20 27Q20 13 32 13Q44 13 44 27Q41 19 32 19Q24 19 20 27Z" fill="'+hair+'"/>';
  return '<svg class="avatar" width="'+size+'" height="'+size+'" viewBox="0 0 64 64" role="img" aria-label="'+esc(p.name||'Foto')+'"><circle cx="32" cy="32" r="32" fill="'+bg+'"/>'+back+'<path d="M10 64Q12 45 32 44Q52 45 54 64Z" fill="'+shirt+'"/><rect x="28" y="36" width="8" height="9" rx="3" fill="'+skin+'"/><circle cx="32" cy="28" r="12" fill="'+skin+'"/>'+front+'</svg>';
}
function verBadge(d){ return d.verified ? '<span class="bdg ok">'+ic('check',12)+'Verificado</span>' : '<span class="bdg gold">En revisión</span>'; }

function heroScene(){
  return '<svg viewBox="0 0 360 190" role="img" aria-label="Minivan VIP en la Panamericana Norte rumbo a Chiclayo">'+
    '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF4CF"/><stop offset="1" stop-color="#FFFDF6"/></linearGradient></defs>'+
    '<rect width="360" height="190" fill="url(#sky)"/>'+
    '<circle cx="292" cy="46" r="22" fill="#F2B705" opacity=".9"/><circle cx="292" cy="46" r="34" fill="#F2B705" opacity=".14"/>'+
    '<path d="M0 118Q50 92 110 108T230 100T360 106V190H0Z" fill="#EADBB8"/>'+
    '<path d="M0 126Q70 110 150 122T300 114T360 120V190H0Z" fill="#E2CC9C"/>'+
    '<path d="M58 118V96M58 104L50 98M58 101L66 95" stroke="#7E9B6C" stroke-width="3" stroke-linecap="round"/>'+
    '<g transform="translate(300 86)"><rect x="-2" y="18" width="4" height="40" fill="#23262D"/><rect x="-36" y="0" width="72" height="24" rx="4" fill="#23262D"/><text x="0" y="16" text-anchor="middle" font-family="Archivo, sans-serif" font-weight="800" font-size="11" fill="#F2B705" style="font-stretch:115%">CHICLAYO →</text></g>'+
    '<rect x="0" y="146" width="360" height="30" fill="#2A2E36"/><rect x="0" y="146" width="360" height="3" fill="#F2B705"/><rect x="0" y="173" width="360" height="3" fill="#F2B705"/>'+
    '<path class="dash-move" d="M-40 161H400" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="22 18"/>'+
    '<g transform="translate(96 82)">'+vehSVG('minivan','#FFFFFF',{attrs:'width="170" height="71"'})+'</g>'+
    '<g transform="translate(176 46)"><path d="M0 0a11 11 0 0 1 11 11c0 7-11 17-11 17S-11 18-11 11A11 11 0 0 1 0 0z" fill="#23262D"/><circle cx="0" cy="11" r="4" fill="#F2B705"/></g>'+
  '</svg>';
}

/* =========================================================
   Mapa de la ruta (Panamericana Norte)
   ========================================================= */
const MAP = { W:360, H:470, lonW:-80.12, lonE:-78.82, latN:-6.50, latS:-8.36 };
function prj(lat, lon){ return [ (lon - MAP.lonW)/(MAP.lonE - MAP.lonW)*MAP.W, (lat - MAP.latN)/(MAP.latS - MAP.latN)*MAP.H ]; }
const ROUTE = [
  {lat:-8.1040,lon:-79.0300,n:'Trujillo',off:'tru'},{lat:-8.0700,lon:-79.0580},{lat:-7.9700,lon:-79.1250},
  {lat:-7.7917,lon:-79.2233,n:'Chocope'},{lat:-7.7317,lon:-79.3008,n:'Paiján'},{lat:-7.6100,lon:-79.3900},
  {lat:-7.4295,lon:-79.5044,n:'San Pedro de Lloc'},{lat:-7.3000,lon:-79.4800,n:'Ciudad de Dios'},{lat:-7.2270,lon:-79.4290,n:'Chepén'},
  {lat:-7.1200,lon:-79.5100},{lat:-6.9990,lon:-79.6180,n:'Mocupe'},{lat:-6.8640,lon:-79.8190,n:'Reque'},{lat:-6.7700,lon:-79.8405,n:'Chiclayo',off:'chi'}
];
const COAST = [[-6.62,-80.02],[-6.70,-79.99],[-6.77,-79.97],[-6.836,-79.937],[-6.90,-79.89],[-6.94,-79.865],[-7.02,-79.80],[-7.10,-79.73],[-7.17,-79.69],[-7.26,-79.63],[-7.34,-79.588],[-7.40,-79.575],[-7.47,-79.55],[-7.55,-79.51],[-7.62,-79.48],[-7.70,-79.44],[-7.78,-79.39],[-7.86,-79.32],[-7.95,-79.24],[-8.02,-79.17],[-8.08,-79.12],[-8.13,-79.06],[-8.18,-79.02],[-8.225,-78.985],[-8.32,-78.90]];
const PORTS = [{n:'Pimentel',lat:-6.836,lon:-79.937},{n:'Puerto Eten',lat:-6.94,lon:-79.865},{n:'Pacasmayo',lat:-7.40,lon:-79.575},{n:'Puerto Malabrigo',lat:-7.70,lon:-79.44},{n:'Huanchaco',lat:-8.08,lon:-79.12}];
const PTS = ROUTE.map(r => prj(r.lat, r.lon));
const CUM = [0]; for (let i=1;i<PTS.length;i++){ CUM.push(CUM[i-1] + Math.hypot(PTS[i][0]-PTS[i-1][0], PTS[i][1]-PTS[i-1][1])); }
const TOTAL = CUM[CUM.length-1];
function hav(a,b){ const R=6371, toR=x=>x*Math.PI/180; const dLat=toR(b.lat-a.lat), dLon=toR(b.lon-a.lon); const h=Math.sin(dLat/2)**2+Math.cos(toR(a.lat))*Math.cos(toR(b.lat))*Math.sin(dLon/2)**2; return 2*R*Math.asin(Math.sqrt(h)); }
let ROUTE_KM = 0; for (let i=1;i<ROUTE.length;i++) ROUTE_KM += hav(ROUTE[i-1], ROUTE[i]); ROUTE_KM = Math.round(ROUTE_KM * 1.07);
function along(q){
  q = Math.max(0, Math.min(1, q)); const target = q * TOTAL; let i = 0;
  while (i < CUM.length-2 && CUM[i+1] < target) i++;
  const seg = (CUM[i+1]-CUM[i]) || 1, f = (target - CUM[i]) / seg;
  return { x:PTS[i][0]+(PTS[i+1][0]-PTS[i][0])*f, y:PTS[i][1]+(PTS[i+1][1]-PTS[i][1])*f, i, f, lat:ROUTE[i].lat+(ROUTE[i+1].lat-ROUTE[i].lat)*f, lon:ROUTE[i].lon+(ROUTE[i+1].lon-ROUTE[i].lon)*f };
}

/* ---------- GPS en vivo: la posición viene del celular del conductor */
function avatarOf(d, size){ if (d && d.photo) return '<img class="avatar" src="'+esc(d.photo)+'" width="'+size+'" height="'+size+'" alt="'+esc(d.name||'Foto')+'" style="object-fit:cover">'; return avatarSVG(d || {}, size); }
function avatarMe(size){ const photo = ME && ME.files && (ME.files.profile_photo || ME.files.selfie); if (photo) return '<img class="avatar" src="'+esc(photo)+'" width="'+size+'" height="'+size+'" alt="Tu foto" style="object-fit:cover">'; const n = (ME && ME.name) || 'Tú'; return avatarSVG({ name:n, skin:hash(n)%6, hair:hash(n+'h')%5 }, size); }

// Proyecta una coordenada sobre la ruta para saber el avance (0 = Trujillo, 1 = Chiclayo).
function snapRoute(lat, lon){
  const p = prj(lat, lon); let best = { d:1e9, i:0, f:0 };
  for (let i = 0; i < PTS.length - 1; i++){
    const ax = PTS[i][0], ay = PTS[i][1], bx = PTS[i+1][0], by = PTS[i+1][1]; const dx = bx - ax, dy = by - ay; const l2 = dx*dx + dy*dy || 1;
    const f = Math.max(0, Math.min(1, ((p[0]-ax)*dx + (p[1]-ay)*dy) / l2)); const x = ax + dx*f, y = ay + dy*f; const d = Math.hypot(p[0]-x, p[1]-y);
    if (d < best.d) best = { d, i, f };
  }
  const q = (CUM[best.i] + (CUM[best.i+1] - CUM[best.i]) * best.f) / TOTAL;
  return { x:p[0], y:p[1], i:best.i, f:best.f, q, off:best.d };
}
function liveOf(t){
  const l = DB_.live[t.id] || {}; const run = t.status === 'started', done = t.status === 'finished';
  const pt = l.lat != null ? snapRoute(l.lat, l.lon) : null;
  const q = done ? 1 : pt ? pt.q : 0; const p = t.from === 'tru' ? q : 1 - q;
  const stale = l.at ? (Date.now() - new Date(l.at).getTime()) > 120000 : false;
  return { p, run, done, pt, speed:l.speed || 0, at:l.at || null, stale, has:!!pt };
}
function posOf(t){
  const L = liveOf(t);
  if (L.pt) return { x:L.pt.x, y:L.pt.y, i:L.pt.i, f:L.pt.f, lat:DB_.live[t.id].lat, lon:DB_.live[t.id].lon };
  const q = t.from === 'tru' ? 0 : 1; const a = along(q); return { x:a.x, y:a.y, i:a.i, f:a.f, lat:a.lat, lon:a.lon };
}
function nextTown(t){
  const L = liveOf(t); const q = t.from === 'tru' ? L.p : 1 - L.p; const target = q*TOTAL;
  const named = ROUTE.map((r,i) => ({ r, d:CUM[i] })).filter(o => o.r.n);
  if (t.from === 'tru'){ const n = named.find(o => o.d > target + 0.5); return n ? n.r.n : 'Chiclayo'; }
  const rev = named.slice().reverse(); const n = rev.find(o => o.d < target - 0.5); return n ? n.r.n : 'Trujillo';
}
function speedNow(t){ const L = liveOf(t); return L.run && !L.stale ? Math.round(L.speed) : 0; }

function mapSVG(t, follow){
  const L = liveOf(t); const pos = posOf(t);
  let s = 1, tx = 0, ty = 0;
  if (follow){ s = 2.7; tx = MAP.W/2 - pos.x*s; ty = MAP.H*0.48 - pos.y*s; }
  const T = (x,y) => (x*s+tx).toFixed(1)+','+(y*s+ty).toFixed(1);
  const TL = (lat,lon) => { const p = prj(lat,lon); return T(p[0],p[1]); };
  const XY = (lat,lon) => { const p = prj(lat,lon); return [p[0]*s+tx, p[1]*s+ty]; };
  let o = '<svg viewBox="0 0 '+MAP.W+' '+MAP.H+'" role="img" aria-label="Mapa de la ruta Trujillo – Chiclayo con la posición del vehículo">';
  o += '<rect width="'+MAP.W+'" height="'+MAP.H+'" fill="#F3F1EA"/>';
  // dunas suaves
  [[-7.15,-79.62,40],[-7.62,-79.30,46],[-6.95,-79.55,34],[-7.95,-79.05,30]].forEach(d => { const c = XY(d[0],d[1]); o += '<ellipse cx="'+c[0].toFixed(1)+'" cy="'+c[1].toFixed(1)+'" rx="'+(d[2]*s)+'" ry="'+(d[2]*.45*s)+'" fill="#EADBB8" opacity=".55"/>'; });
  // graticula
  if (!follow){
    [-7,-7.5,-8].forEach(lat => { const y = prj(lat,-79)[1]; o += '<path d="M0 '+y.toFixed(1)+'H'+MAP.W+'" stroke="#16181D" stroke-opacity=".07" stroke-dasharray="3 4"/><text x="'+(MAP.W-6)+'" y="'+(y-4).toFixed(1)+'" text-anchor="end" font-size="8.5" font-family="IBM Plex Mono, monospace" fill="#757B87">'+Math.abs(lat).toFixed(1).replace('.0','')+'°S</text>'; });
    [-79.5,-79].forEach(lon => { const x = prj(-7,lon)[0]; o += '<path d="M'+x.toFixed(1)+' 0V'+MAP.H+'" stroke="#16181D" stroke-opacity=".07" stroke-dasharray="3 4"/><text x="'+(x+4).toFixed(1)+'" y="'+(MAP.H-8)+'" font-size="8.5" font-family="IBM Plex Mono, monospace" fill="#757B87">'+Math.abs(lon).toFixed(1).replace('.0','')+'°O</text>'; });
  }
  // océano
  const ocean = COAST.map(c => TL(c[0],c[1])).concat([TL(-8.6,-78.9), TL(-8.6,-80.6), TL(-6.3,-80.6), TL(-6.3,-80.02)]).join(' ');
  o += '<polygon points="'+ocean+'" fill="#D5E7F2"/>';
  o += '<polyline points="'+COAST.map(c => TL(c[0],c[1])).join(' ')+'" fill="none" stroke="#A9CDE3" stroke-width="2"/>';
  if (!follow){ const oc = XY(-7.55,-79.86); o += '<text x="'+oc[0].toFixed(1)+'" y="'+oc[1].toFixed(1)+'" transform="rotate(-62 '+oc[0].toFixed(1)+' '+oc[1].toFixed(1)+')" text-anchor="middle" font-size="11" font-style="italic" letter-spacing="3" fill="#6E98B3" font-family="Figtree, sans-serif">OCÉANO PACÍFICO</text>'; }
  PORTS.forEach(p => { const c = XY(p.lat,p.lon); o += '<circle cx="'+c[0].toFixed(1)+'" cy="'+c[1].toFixed(1)+'" r="2.4" fill="#fff" stroke="#6E98B3" stroke-width="1.3"/><text x="'+(c[0]-5).toFixed(1)+'" y="'+(c[1]+3).toFixed(1)+'" text-anchor="end" font-size="8.5" font-style="italic" fill="#5D88A3" font-family="Figtree, sans-serif" stroke="#D5E7F2" stroke-width="2.5" paint-order="stroke">'+p.n+'</text>'; });
  // ruta
  const all = PTS.map(p => T(p[0],p[1])).join(' ');
  o += '<polyline points="'+all+'" fill="none" stroke="#2A2E36" stroke-width="'+(follow?9:7)+'" stroke-linecap="round" stroke-linejoin="round"/>';
  o += '<polyline points="'+all+'" fill="none" stroke="#FFFFFF" stroke-width="1.1" stroke-dasharray="5 5" stroke-linejoin="round"/>';
  // tramo recorrido
  let done = [];
  if (t.from === 'tru'){ done = PTS.slice(0, pos.i+1).concat([[pos.x,pos.y]]); }
  else { done = [[pos.x,pos.y]].concat(PTS.slice(pos.i+1)); }
  if (L.p > 0.001) o += '<polyline points="'+done.map(p => T(p[0],p[1])).join(' ')+'" fill="none" stroke="#F2B705" stroke-width="'+(follow?5:4)+'" stroke-linecap="round" stroke-linejoin="round"/>';
  // pueblos
  ROUTE.forEach((r,i) => {
    if (!r.n) return; const p = PTS[i]; const x = p[0]*s+tx, y = p[1]*s+ty;
    if (r.off){
      const label = OFF[r.off].name;
      o += '<g transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+')"><path d="M0 -26a10 10 0 0 1 10 10c0 7-10 16-10 16S-10 -9-10 -16a10 10 0 0 1 10-10z" fill="#23262D"/><circle cx="0" cy="-16" r="4" fill="#F2B705"/></g>';
      const lft = r.off === 'tru'; o += '<text x="'+(lft ? x-14 : x+14).toFixed(1)+'" y="'+(y-12).toFixed(1)+'" text-anchor="'+(lft?'end':'start')+'" font-size="11" font-weight="800" fill="#16181D" font-family="Figtree, sans-serif" stroke="#F3F1EA" stroke-width="3" paint-order="stroke">'+label+'</text>';
    } else {
      o += '<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="3.6" fill="#fff" stroke="#2A2E36" stroke-width="2"/>';
      o += '<text x="'+(x+8).toFixed(1)+'" y="'+(y+3.5).toFixed(1)+'" font-size="10" font-weight="700" fill="#454B57" font-family="Figtree, sans-serif" stroke="#F3F1EA" stroke-width="3" paint-order="stroke">'+r.n+'</text>';
    }
  });
  // pasajero (GPS del celular) si está dentro del mapa
  if (GEO && GEO.lat < MAP.latN && GEO.lat > MAP.latS && GEO.lon > MAP.lonW && GEO.lon < MAP.lonE){
    const g = XY(GEO.lat, GEO.lon); o += '<circle cx="'+g[0].toFixed(1)+'" cy="'+g[1].toFixed(1)+'" r="9" fill="#1F5FD1" opacity=".18"/><circle cx="'+g[0].toFixed(1)+'" cy="'+g[1].toFixed(1)+'" r="5" fill="#1F5FD1" stroke="#fff" stroke-width="2"/>';
  }
  // vehículo
  const vx = pos.x*s+tx, vy = pos.y*s+ty; const d = driverFor(t);
  o += '<g transform="translate('+vx.toFixed(1)+' '+vy.toFixed(1)+')">';
  o += '<circle r="19" fill="#F2B705" opacity="'+(L.run?'.28':'.14')+'"/>';
  o += '<circle r="11" fill="#F2B705" stroke="#16181D" stroke-width="2.5"/><path d="M-5 2.5V-.5l1.6-3.5h6.8L5-.5v3z" fill="#16181D"/><circle cx="-2.6" cy="3.6" r="1.4" fill="#16181D"/><circle cx="2.6" cy="3.6" r="1.4" fill="#16181D"/>';
  const pw = d.plate.length*7.4+16; o += '<g transform="translate('+(vx > MAP.W - pw - 24 ? -15 - pw : 15)+' -26)"><rect width="'+pw+'" height="20" rx="6" fill="#16181D"/><text x="8" y="14" font-size="11" font-family="IBM Plex Mono, monospace" font-weight="600" fill="#F2B705">'+esc(d.plate)+'</text></g></g>';
  // norte y escala
  o += '<g transform="translate('+(MAP.W-30)+' 76)"><circle r="13" fill="#fff" stroke="#E1E4E9"/><path d="M0 -8L4 4 0 1.5-4 4z" fill="#16181D"/><text y="-15" text-anchor="middle" font-size="9" font-weight="800" fill="#16181D" font-family="Figtree, sans-serif"></text></g><text x="'+(MAP.W-30)+'" y="104" text-anchor="middle" font-size="9" font-weight="800" fill="#16181D" font-family="Figtree, sans-serif">N</text>';
  const pxKm = MAP.H/((MAP.latN-MAP.latS)*111)*s; const km = follow ? 5 : 20; const w = pxKm*km;
  o += '<g transform="translate(14 '+(MAP.H-22)+')"><rect x="-4" y="-12" width="'+(w+44)+'" height="22" rx="6" fill="#fff" opacity=".9"/><path d="M0 0H'+w.toFixed(1)+'" stroke="#16181D" stroke-width="3"/><path d="M0 -4V4M'+w.toFixed(1)+' -4V4" stroke="#16181D" stroke-width="1.5"/><text x="'+(w+6).toFixed(1)+'" y="4" font-size="9.5" font-weight="700" font-family="IBM Plex Mono, monospace" fill="#16181D">'+km+' km</text></g>';
  o += '</svg>';
  return o;
}
