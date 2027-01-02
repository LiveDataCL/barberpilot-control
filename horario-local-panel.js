// Administración → Horario del local: the opening hours of each weekday and the day a change starts (GET/POST/DELETE /api/v2/horario-local).
// The server keeps every change with its start day: the online booking, the barbers' punctuality and the weight of each day in the goal follow it from that day on,
// and the days that already passed never move. Hidden while the server does not have it, or for anyone who is not the administrator.
var HL_DIAS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'], HL_ORDEN=[1,2,3,4,5,6,0];
var HL_MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
var _hlDatos=null, _hlEnviando=false, _hlPendiente=null;   // server data; a request in flight; the change that waits for the yes because of its bookings
function _hlFecha(f){ var p=f.split('-').map(Number); return HL_DIAS[new Date(p[0],p[1]-1,p[2]).getDay()].toLowerCase()+' '+p[2]+' de '+HL_MESES[p[1]-1]+' de '+p[0]; }
function _hlSemana(dias){
  return HL_ORDEN.map(function(d){ var x=dias[d]; return '<div class="staff-note" style="margin-bottom:2px">'+HL_DIAS[d]+': '+(x.abierto?escHtml(x.apertura)+' a '+escHtml(x.cierre):'cerrado')+'</div>'; }).join('');
}
function renderStaffHorarioLocal(){
  var el=document.getElementById('staffHl'), caja=document.getElementById('admSecHl'), ir=document.getElementById('admIrHl');
  if(!el||!caja) return;
  var ver=function(v){ caja.style.display=v?'':'none'; if(ir) ir.style.display=v?'':'none'; };
  if(!API_URL||_panelRole!=='admin'){ ver(false); return; }
  fetch(API_URL+'/api/v2/horario-local',{headers:getAuthHeaders(),cache:'no-store'}).then(function(r){
    if(r.status===404){ ver(false); return; }   // the server does not have it yet
    return r.json().then(function(j){
      ver(true);
      if(!r.ok||!j.ok) return _staffSeccionError(el,'No se pudo cargar el horario del local.','renderStaffHorarioLocal',r.status);
      _hlDatos=j; _hlPendiente=null; hlDibujar();
    });
  }).catch(function(e){ ver(true); _staffSeccionError(el,'No se pudo cargar el horario del local.','renderStaffHorarioLocal',e); });
}
function hlDibujar(){
  var d=_hlDatos, base=(d.programados.length?d.programados[d.programados.length-1]:d.vigente).dias;
  document.getElementById('staffHl').innerHTML='<div class="cons-tit">Horario de hoy</div>'+_hlSemana(d.vigente.dias)
    +d.programados.map(function(p){
      return '<div style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(128,128,128,.25)"><div class="cons-tit">Desde el '+_hlFecha(p.desde)+'</div>'+_hlSemana(p.dias)
        +'<button type="button" class="staff-add-btn" style="margin-top:6px" onclick="hlQuitar(\''+escJsAttr(p.desde)+'\')">Quitar este cambio</button></div>';
    }).join('')
    +'<div class="cons-tit" style="margin-top:14px">Cambiar el horario</div>'
    +'<div class="staff-note" style="margin-bottom:8px">Desde ese día cambian las horas de la reserva web, la puntualidad y cuánto pesa cada día en la meta. Los días anteriores quedan igual.</div>'
    +'<form onsubmit="hlGuardar(false);return false"><label class="staff-note" for="hl_desde">Desde qué día</label> '
    +'<input class="staff-input" type="date" id="hl_desde" min="'+escHtml(d.minimo)+'" style="margin-bottom:8px">'
    +HL_ORDEN.map(function(n){ var x=base[n], off=x.abierto?'':' disabled';
      return '<div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;flex-wrap:wrap"><label style="min-width:110px"><input type="checkbox" id="hl_ab_'+n+'"'+(x.abierto?' checked':'')+' onchange="hlAbre('+n+')"> '+HL_DIAS[n]+'</label>'
        +'<input class="staff-input" type="time" id="hl_de_'+n+'" aria-label="'+HL_DIAS[n]+', abre" value="'+escHtml(x.apertura||'')+'"'+off+'><span class="staff-note">a</span>'
        +'<input class="staff-input" type="time" id="hl_a_'+n+'" aria-label="'+HL_DIAS[n]+', cierra" value="'+escHtml(x.cierre||'')+'"'+off+'></div>'; }).join('')
    +'<button class="staff-add-btn" id="hlOk" type="submit">Guardar</button></form><div id="hlMsg" role="alert" style="font-size:13px;color:#a12622;min-height:18px;margin-top:6px"></div>';
}
function hlAbre(n){ var v=document.getElementById('hl_ab_'+n).checked; ['hl_de_','hl_a_'].forEach(function(p){ document.getElementById(p+n).disabled=!v; }); }
function _hlLeer(){
  return { desde:document.getElementById('hl_desde').value, dias:[0,1,2,3,4,5,6].map(function(n){ var v=document.getElementById('hl_ab_'+n).checked;
    return v?{dia:n,abierto:true,apertura:document.getElementById('hl_de_'+n).value.slice(0,5),cierre:document.getElementById('hl_a_'+n).value.slice(0,5)}:{dia:n,abierto:false}; }) };
}
// confirmado: the second press, with the same change whose bookings were just shown (what is on screen now is not read again).
function hlGuardar(confirmado){
  var msg=document.getElementById('hlMsg'), c;
  if(_hlEnviando) return;
  if(confirmado){ if(!_hlPendiente) return; c=Object.assign({confirmar:true},_hlPendiente); }
  else{
    _hlPendiente=null; msg.textContent=''; c=_hlLeer();
    if(!c.desde){ msg.textContent='Elige desde qué día rige el cambio'; return; }
    var mal=c.dias.filter(function(x){ return x.abierto&&(!x.apertura||!x.cierre||x.apertura>=x.cierre); })[0];
    if(mal){ msg.textContent='Revisa las horas del '+HL_DIAS[mal.dia].toLowerCase(); return; }
  }
  _hlEnviar('POST','/api/v2/horario-local',c,'El cambio quedó programado',function(j){
    if(j.error!=='requiere_confirmacion') return false;
    _hlPendiente={desde:c.desde,dias:c.dias};
    var rs=j.reservas||[];
    msg.innerHTML=(rs.length===1?'Una reserva queda':rs.length+' reservas quedan')+' fuera del nuevo horario. Siguen en la agenda y nadie les avisa: eso queda de tu parte.'
      +'<ul style="margin:6px 0;padding-left:18px">'+rs.slice(0,10).map(function(r){ return '<li>'+_hlFecha(r.fecha)+', '+escHtml(r.hora||'')+', '+escHtml(r.cliente||'sin nombre')+'</li>'; }).join('')+(rs.length>10?'<li>y '+(rs.length-10)+' más</li>':'')+'</ul>'
      +'<button type="button" class="staff-add-btn" onclick="hlGuardar(true)">Guardar igual</button>';
    return true;
  });
}
function hlQuitar(desde){
  if(!confirm('¿Quitar el cambio que empieza el '+_hlFecha(desde)+'? Sigue el horario anterior.')) return;
  _hlEnviar('DELETE','/api/v2/horario-local/'+encodeURIComponent(desde),undefined,'Cambio quitado',function(){ return false; });
}
function _hlEnviar(metodo,ruta,cuerpo,listo,otro){
  var msg=document.getElementById('hlMsg'), ok=document.getElementById('hlOk');
  if(_hlEnviando) return;
  _hlEnviando=true; ok.disabled=true;
  fetch(API_URL+ruta,{method:metodo,headers:getJsonAuthHeaders(),body:cuerpo?JSON.stringify(cuerpo):undefined}).then(function(r){ return r.json(); }).then(function(j){
    _hlEnviando=false; ok.disabled=false;
    if(j.ok){ _hlDatos=j; _hlPendiente=null; hlDibujar(); toast(listo); return; }
    if(!otro(j)) msg.textContent=j.detalle||j.message||'No se guardó. Intenta de nuevo.';
  }).catch(function(){ _hlEnviando=false; ok.disabled=false; msg.textContent='Sin conexión. Recarga la sección para ver si quedó guardado.'; });
}
