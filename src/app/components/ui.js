/* =========================================================
   Componentes
   ========================================================= */
function top(title, opt){
  opt = opt || {};
  const back = opt.back === false ? '<span class="ib-sp"></span>' : '<button class="ib" data-act="back" aria-label="Volver">'+ic('back',22)+'</button>';
  return '<header class="top">'+back+'<h1>'+title+(opt.sub ? '<span class="sub">'+opt.sub+'</span>' : '')+'</h1>'+(opt.right || '<span class="ib-sp"></span>')+'</header>';
}
const chip = (label, on, act, arg) => '<button class="chip" aria-pressed="'+(!!on)+'" data-act="'+act+'" data-arg="'+esc(arg)+'">'+label+'</button>';
function field(id, label, opt){
  opt = opt || {};
  const v = F[id] != null ? F[id] : (opt.value || '');
  const eyeAct = ({pass:'regShowPass',lpass:'loginShowPass',resetPass:'resetShowPass',resetConfirm:'resetShowPass'})[id];
  const isVisible = id === 'pass' ? F.showPass : id === 'lpass' ? F.loginShowPass : F.resetShowPass;
  const input = '<input id="f-'+id+'" data-f="'+id+'" type="'+(opt.type||'text')+'" value="'+esc(v)+'"'+(eyeAct?' style="padding-right:58px"':'')+(opt.ph?' placeholder="'+esc(opt.ph)+'"':'')+(opt.mode?' inputmode="'+opt.mode+'"':'')+(opt.max?' maxlength="'+opt.max+'"':'')+(opt.auto?' autocomplete="'+opt.auto+'"':'')+(opt.ro?' readonly':'')+'>';
  return '<div class="fld"><label for="f-'+id+'">'+label+'</label>'+(eyeAct?'<div class="input-eye-wrap" style="position:relative;width:100%">'+input+'<button class="input-eye" style="position:absolute;right:7px;top:50%;transform:translateY(-50%);width:42px;height:42px;display:grid;place-items:center;padding:0;border:0;border-radius:10px;background:transparent;color:#66758A;cursor:pointer" type="button" data-act="'+eyeAct+'" aria-label="'+(isVisible?'Ocultar':'Mostrar')+' contraseña" aria-pressed="'+!!isVisible+'" title="'+(isVisible?'Ocultar':'Mostrar')+' contraseña"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+I[isVisible?'eyeOff':'eye']+'</svg></button></div>':input)+(opt.hint?'<span class="hint" id="h-'+id+'">'+opt.hint+'</span>':'')+'</div>';
}

function navBar(cur){
  const items = S.role === 'admin'
    ? [['a_home','Resumen','home'],['a_review','Revisión','shield'],['a_users','Usuarios','users'],['a_ops','Operación','route']]
    : S.role === 'conductor'
    ? [['d_home','Panel','home'],['d_manifest','Pasajeros','users'],['d_live','En ruta','live'],['d_profile','Perfil','user']]
    : [['p_home','Inicio','home'],['p_trips','Mis viajes','ticket'],['p_live','En vivo','live'],['p_profile','Perfil','user']];
  return '<nav class="nav" aria-label="Navegación principal">'+items.map(it => '<button data-act="tab" data-arg="'+it[0]+'"'+(it[0]===cur?' aria-current="page"':'')+'><span class="ni">'+ic(it[2],21)+'</span>'+it[1]+'</button>').join('')+'</nav>';
}
const TABS = ['p_home','p_trips','p_live','p_profile','d_home','d_manifest','d_live','d_profile','a_home','a_review','a_users','a_ops'];
function seatMap(t, interactive){
  const v = VT[t.vtype]; const si = seatInfo(t);
  const rows = v.layout.map(row => '<div class="crow">'+row.map(n => {
    if (n === 'D') return '<span class="seat drv" aria-label="Conductor">'+ic('wheel',24)+'<small>Chofer</small></span>';
    if (n > t.seats) return '<span class="seat na" aria-label="Asiento '+n+' no disponible"><b>'+n+'</b><small>No va</small></span>';
    let cls = 'free', lab = 'Libre';
    if (si.holding.indexOf(n) >= 0){ cls = 'sel'; lab = 'Elegido'; }
    else if (si.mine.indexOf(n) >= 0){ cls = 'mine'; lab = 'Tuyo'; }
    else if (si.occupied.indexOf(n) >= 0){ cls = 'taken'; lab = 'Ocupado'; }
    if (!interactive) return '<span class="seat '+cls+'"><b>'+n+'</b><small>'+lab+'</small></span>';
    return '<button class="seat '+cls+'" data-act="seat" data-arg="'+n+'" aria-pressed="'+(cls==='sel')+'" aria-label="Asiento '+n+', '+lab+'"><b>'+n+'</b><small>'+lab+'</small></button>';
  }).join('')+'</div>').join('');
  return '<div class="cabin">'+rows+'</div>';
}

function legend(){ return '<div class="legend"><span><i style="border-color:var(--ok)"></i>Libre</span><span><i style="border-color:var(--ink);background:var(--gold)"></i>Elegido</span><span><i style="border-color:#D3D6DC;background:#EEF0F3"></i>Ocupado</span><span><i style="border-color:var(--info);background:var(--info-soft)"></i>Tuyo</span></div>'; }

function tripCard(t){
  const d = driverFor(t), v = VT[t.vtype]; const free = t.free;
  const gone = depDate(t) < nowSim() || t.status !== 'active'; const full = free === 0; const dis = gone || full;
  const pr = promoFor(t); const unit = t.price, fin = pr ? unit*(1-pr.pct/100) : unit;
  const bars = Array.from({length:t.seats}, (_,i) => '<i class="'+(i < free ? 'f' : '')+'"></i>').join('');
  return '<button class="tc" '+(dis?'disabled':'data-act="open" data-arg="'+esc(t.id)+'"')+' aria-label="Salida '+t.time+', '+v.label+', '+free+' asientos libres, '+soles(fin)+'">'+
    (pr && !dis ? '<span class="ptag">'+ic('tag',13)+pr.name+' −'+pr.pct+'%</span>' : '')+
    '<span><span class="times"><span>'+t.time+'</span><i></i><span class="dur">3 h 20</span><i></i><span>'+addMin(t.time,TRIP_MIN)+'</span></span><span class="price">'+(pr?'<s>'+soles(unit)+'</s>':'')+'<b>'+soles(fin)+'</b></span></span>'+
    '<span><span class="vm">'+vehSVG(t.vtype, d.color)+'</span><span class="vinfo"><b>'+v.label+' · '+esc(d.model)+'</b><span class="plate">'+esc(d.plate)+'</span><small class="muted">'+v.desc+'</small></span></span>'+
    '<span class="bot"><span class="drv">'+avatarOf(d,36)+'<span><b>'+esc(shortName(d.name))+'</b><span style="display:flex;gap:6px;align-items:center">'+verBadge(d)+'<span class="stars">'+starI(12)+ratingTxt(d.id)+'</span></span></span></span>'+
    '<span class="seatsleft '+(free<=2?'low':'')+'">'+(gone?'Ya salió':full?'Lleno':free+' de '+t.seats+' libres')+(dis?'':'<span class="mb">'+bars+'</span>')+'</span></span>'+
  '</button>';
}
