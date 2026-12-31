// Administración → Feriados y cierres: the days the shop does not open, with their reason (GET/POST /api/v2/dias-no-laborables).
// The server decides everything: a closed day has no hours on the web and nobody is late or missing on it. When a day already passed, or has
// bookings, attendance marks or sales, the server answers first with what it found and nothing is saved until the person accepts.
// Hidden while the server does not have it, or for anyone who is not the administrator.
var _dnlDatos=null;
var DNL_DIAS=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
function dnlFecha(f){ var p=String(f).slice(0,10).split('-'); return DNL_DIAS[new Date(+p[0],+p[1]-1,+p[2]).getDay()]+' '+p[2]+'/'+p[1]+'/'+p[0]; }
// "21/05/2027 Día de las Glorias Navales" or "2027-05-21 …", one per line. A line that cannot be read stops the whole list, with its number.
function dnlLeerLista(texto){
  var dias=[], lineas=String(texto||'').split('\n');
  for(var i=0;i<lineas.length;i++){
    var l=lineas[i].trim(), m; if(!l) continue;
    if((m=l.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})[\s,;:]+(\S.*)$/))) dias.push({fecha:m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2),tipo:'feriado',motivo:m[4]});
    else if((m=l.match(/^(\d{4}-\d{2}-\d{2})[\s,;:]+(\S.*)$/))) dias.push({fecha:m[1],tipo:'feriado',motivo:m[2]});
    else return {error:'No se entiende la línea '+(i+1)+': escribe la fecha y el nombre, por ejemplo 21/05/2027 Glorias Navales'};
  }
  return dias.length?{dias:dias}:{error:'Pega al menos una fecha con su nombre'};
}
// What the server found, in words, for the question before saving.
function dnlAvisoTexto(avisos,abrir){
  return avisos.map(function(a){
    var t=['• '+dnlFecha(a.fecha)];
    if(a.pasado) t.push('Ya pasó: cambian la evaluación de los barberos y el avance de la meta de ese mes.');
    if(a.reservas.length&&!abrir) t.push('Tiene '+a.reservas.length+(a.reservas.length===1?' reserva':' reservas')+' y no se cancela ni se le avisa a nadie: '
      +a.reservas.map(function(r){ var b=typeof BB!=='undefined'?find(BB,r.bid):null; return (r.hora||'')+' '+(r.cliente||'sin nombre')+(b?' con '+b.nombre:''); }).join('; ')+'.');
    if(a.marcas&&!abrir) t.push('Hay '+a.marcas+(a.marcas===1?' barbero con entrada o salida marcada.':' barberos con entrada o salida marcada.'));
    if(a.ventas&&!abrir) t.push('Hay '+a.ventas+(a.ventas===1?' venta registrada.':' ventas registradas.'));
    return t.join('\n  ');
  }).join('\n\n');
}
function renderStaffDiasNoLaborables(){
  var el=document.getElementById('staffDnl'), caja=document.getElementById('admSecDnl'), ir=document.getElementById('admIrDnl');
  if(!el||!caja) return;
  var ver=function(v){ caja.style.display=v?'':'none'; if(ir) ir.style.display=v?'':'none'; };
  if(!API_URL||_panelRole!=='admin'){ ver(false); return; }
  fetch(API_URL+'/api/v2/dias-no-laborables',{headers:getAuthHeaders(),cache:'no-store'}).then(function(r){
    if(r.status===404){ ver(false); return; }   // the server does not have it yet
    return r.json().then(function(j){
      ver(true);
      if(!r.ok||!j.ok) return _staffSeccionError(el,'No se pudieron cargar los feriados y cierres.','renderStaffDiasNoLaborables',r.status);
      _dnlDatos=j; el.innerHTML=dnlHtml(j);
    });
  }).catch(function(e){ ver(true); _staffSeccionError(el,'No se pudieron cargar los feriados y cierres.','renderStaffDiasNoLaborables',e); });
}
function dnlHtml(j){
  var h='<label class="fid-check"><input type="checkbox" '+(j.activo?'checked':'')+' onchange="dnlEncender(this)"> Marcar feriados y cierres desde aquí</label>';
  if(j.activo){
    h+='<div class="cons-form" style="margin-top:10px"><select id="dnlTipo" class="staff-input" aria-label="Tipo de día"><option value="cierre">Cierre del local</option><option value="feriado">Feriado</option></select>'
      +'<input id="dnlFecha" type="date" class="staff-input" aria-label="Fecha" min="'+escHtml(j.desde)+'">'
      +'<input id="dnlMotivo" type="text" maxlength="80" class="staff-input" placeholder="Motivo" aria-label="Motivo"></div>'
      +'<div style="margin:10px 0"><button class="staff-add-btn" data-dnl onclick="dnlGuardarUno()">Marcar como cerrado</button></div>'
      +'<details style="margin-bottom:14px"><summary style="cursor:pointer;font-size:13px;min-height:32px">Pegar una lista de feriados</summary>'
      +'<textarea id="dnlLista" rows="6" class="staff-input" style="width:100%;box-sizing:border-box;margin:6px 0" placeholder="21/05/2027 Glorias Navales" aria-label="Lista de feriados, uno por línea"></textarea>'
      +'<button class="staff-add-btn" data-dnl onclick="dnlGuardarLista()">Revisar y guardar la lista</button></details>';
  } else h+='<div class="staff-note" style="margin:0 0 12px">Apagado, no se pueden marcar ni reabrir días. Los que ya están marcados siguen contando.</div>';
  var fila=function(d){
    var boton=!j.activo?'':!d.cerrado?'<span class="staff-note">Marcado como abierto</span>':d.irrenunciable?'<span class="staff-note">Irrenunciable</span>'
      :'<button class="staff-action-btn deactivate" data-dnl data-f="'+escHtml(d.fecha)+'" onclick="dnlReabrir(this.getAttribute(\'data-f\'))">Reabrir</button>';
    return '<div class="cons-item"><span class="cons-nom">'+escHtml(dnlFecha(d.fecha))+' <span class="staff-note">'+escHtml((d.tipo==='feriado'?'Feriado: ':'Cierre: ')+d.motivo+(d.creado_por?'. Lo marcó '+d.creado_por:''))+'</span></span>'+boton+'</div>';
  };
  var prox=j.dias.filter(function(d){ return d.fecha>=j.hoy; }), pas=j.dias.filter(function(d){ return d.fecha<j.hoy; }).reverse();
  h+='<div class="cons-tit">Próximos</div>'+(prox.map(fila).join('')||'<div class="staff-note">No hay feriados ni cierres marcados.</div>');
  if(pas.length) h+='<div class="cons-tit" style="margin-top:16px">Este mes y el pasado</div>'+pas.map(fila).join('');
  return h+'<div class="staff-note" style="margin-top:12px">Un día cerrado no ofrece horas en la web y no cuenta como atraso ni falta. No cancela reservas ni le avisa a nadie.</div>';
}
function _dnlEnviar(metodo,ruta,cuerpo){
  return fetch(API_URL+'/api/v2/dias-no-laborables'+ruta,{method:metodo,headers:getJsonAuthHeaders(),body:JSON.stringify(cuerpo)}).then(function(r){
    return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok||!j.ok) throw j; return j; });
  });
}
var _dnlOcupado=false;
function _dnlCambiar(ruta,cuerpo,pregunta,listo){   // asks again only when the server found something
  if(_dnlOcupado) return;
  _dnlOcupado=true;
  var fin=function(){ _dnlOcupado=false; };
  _dnlEnviar('POST',ruta,cuerpo).catch(function(e){
    if(!e||e.error!=='requiere_confirmacion'||!Array.isArray(e.avisos)) throw e;
    if(!confirm(pregunta+'\n\n'+dnlAvisoTexto(e.avisos,ruta==='/reabrir'))) return null;
    return _dnlEnviar('POST',ruta,Object.assign({},cuerpo,{confirmar:true}));
  }).then(function(j){ fin(); if(j){ toast(listo(j)); renderStaffDiasNoLaborables(); } })
    .catch(function(e){ fin(); toast((e&&e.detalle)||'No se guardó. Intenta de nuevo.'); });
}
function dnlListo(j){ return j.guardados.length?(j.guardados.length===1?'Cerrado: '+dnlFecha(j.guardados[0]):j.guardados.length+' días marcados como cerrados'):'Ya estaba marcado, no cambió nada'; }
function dnlGuardarUno(){
  var f=document.getElementById('dnlFecha').value, m=document.getElementById('dnlMotivo').value.trim(), t=document.getElementById('dnlTipo').value;
  if(!f){ toast('Elige la fecha'); return; }
  if(!m){ toast('Escribe el motivo'); return; }
  if(!confirm('¿Marcar el '+dnlFecha(f)+' como cerrado?\n'+m)) return;
  _dnlCambiar('',{dias:[{fecha:f,tipo:t,motivo:m}]},'Antes de cerrar, revisa esto. ¿Cerrar igual?',dnlListo);
}
function dnlGuardarLista(){
  var r=dnlLeerLista(document.getElementById('dnlLista').value);
  if(r.error){ toast(r.error); return; }
  if(!confirm('¿Marcar estos '+r.dias.length+' días como cerrados?\n\n'+r.dias.map(function(d){ return dnlFecha(d.fecha)+': '+d.motivo; }).join('\n'))) return;
  _dnlCambiar('',{dias:r.dias},'Antes de guardar, revisa esto. ¿Guardar igual?',dnlListo);
}
function dnlReabrir(f){
  if(!confirm('¿Reabrir el '+dnlFecha(f)+'? Vuelve a ser un día de trabajo y la web ofrece horas.')) return;
  _dnlCambiar('/reabrir',{fecha:f},'Antes de reabrir, revisa esto. ¿Reabrir igual?',function(){ return 'Reabierto: '+dnlFecha(f); });
}
function dnlEncender(chk){
  var v=chk.checked; chk.disabled=true;
  _dnlEnviar('PATCH','/config',{activo:v}).then(function(){ toast(v?'Feriados y cierres encendidos':'Feriados y cierres apagados'); })
    .catch(function(){ toast('No se guardó. Intenta de nuevo.'); }).then(renderStaffDiasNoLaborables);
}
