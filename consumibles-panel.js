// Administración → Consumibles: what the shop hands to each barber (wax, texturizing powder, neck strips) and how long it lasts him.
// The server counts (GET /api/v2/consumibles); here it is only shown, and a hand-over is recorded or taken out. The list of products is
// changed in the App (Más → Consumibles). Hidden while the server does not have it, or for anyone who is not the administrator.
var _consDatos=null, _consClave=null;
var CONS_PALABRA={corte:['corte','cortes'],barba:['barba','barbas'],corte_o_barba:['servicio','servicios'],todos:['servicio','servicios']};
function _consCuantos(n,c){ var p=CONS_PALABRA[c.cuenta_en]||CONS_PALABRA.todos; return n+' '+(n===1?p[0]:p[1]); }
function _consDia(f){ var p=String(f).slice(0,10).split('-'); return p[2]+'/'+p[1]+'/'+p[0]; }
function _consNuevaClave(){ return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12); }   // one per form: a repeated click never records twice
// The verdict of a row, in words. nivel comes from the server: below 80 % of the reference is 'menos', above 120 % is 'mas'.
function consVeredicto(f,c){
  if(!f.terminados) return {texto:'Se mide con la próxima entrega',alerta:false};
  if(c.unidades){
    if(f.piezas_por_servicio===null) return {texto:'Sin servicios con el anterior: revisa la fecha',alerta:true};
    return {texto:'Gasta '+String(Math.round(f.piezas_por_servicio*10)/10).replace('.',',')+' por servicio'+(f.nivel==='menos'?', más de lo normal':''),alerta:f.nivel==='menos'};
  }
  if(f.equipo===null) return {texto:'Falta otro barbero para comparar',alerta:false};
  return {texto:'Le dura '+(f.nivel==='menos'?'menos que':f.nivel==='mas'?'más que':'parecido')+' al resto ('+Math.round(f.equipo)+')',alerta:f.nivel==='menos'};
}
function renderStaffConsumibles(){
  var el=document.getElementById('staffCons'), caja=document.getElementById('admSecCons'), ir=document.getElementById('admIrCons');
  if(!el||!caja) return;
  var ver=function(v){ caja.style.display=v?'':'none'; if(ir) ir.style.display=v?'':'none'; };
  if(!API_URL||_panelRole!=='admin'){ ver(false); return; }
  fetch(API_URL+'/api/v2/consumibles',{headers:getAuthHeaders(),cache:'no-store'}).then(function(r){
    if(r.status===404) { ver(false); return; }   // the server does not have it yet
    return r.json().then(function(j){
      if(j&&j.error==='modulo_apagado'){ ver(false); return; }
      ver(true);
      if(!r.ok||!j.ok) return _staffSeccionError(el,'No se pudo cargar el control de consumibles.','renderStaffConsumibles',r.status);
      _consDatos=j; _consClave=_consNuevaClave(); el.innerHTML=consHtml(j);
    });
  }).catch(function(e){ ver(true); _staffSeccionError(el,'No se pudo cargar el control de consumibles.','renderStaffConsumibles',e); });
}
function consHtml(j){
  var prod={}, barb={}; j.consumibles.forEach(function(c){ prod[c.id]=c; }); j.barberos.forEach(function(b){ barb[b.bid]=b; });
  var activos=j.barberos.filter(function(b){ return b.activo; }), h='';
  h+='<div class="cons-form"><select id="consBarbero" class="staff-input" aria-label="Barbero que recibe"><option value="">¿A quién?</option>'
    +activos.map(function(b){ return '<option value="'+escHtml(b.bid)+'">'+escHtml(b.nombre)+'</option>'; }).join('')+'</select>'
    +'<input id="consFecha" type="date" class="staff-input" aria-label="Fecha de la entrega" value="'+escHtml(j.hoy)+'" max="'+escHtml(j.hoy)+'"></div>';
  h+=j.consumibles.filter(function(c){ return c.activo; }).map(function(c){
    return '<div class="cons-item"><span class="cons-nom">'+escHtml(c.nombre)+(c.unidades?' <span class="staff-note">paquete de '+(parseInt(c.unidades,10)||0)+'</span>':'')+'</span>'
      +'<label class="cons-queda"><input type="checkbox" data-queda="'+(parseInt(c.id,10)||0)+'"> Le quedaba del anterior</label>'
      +'<input type="number" min="0" max="50" step="1" value="0" class="staff-input cons-cant" data-cons="'+(parseInt(c.id,10)||0)+'" aria-label="Cantidad de '+escHtml(c.nombre)+'"></div>';
  }).join('');
  h+='<div style="margin:10px 0 18px"><button id="consGuardar" class="staff-add-btn" onclick="consGuardar()">Guardar entrega</button></div>';

  var filas=j.filas.filter(function(f){ return prod[f.consumible_id]&&prod[f.consumible_id].activo&&barb[f.bid]; });
  h+='<div class="cons-tit">Rendimiento</div>';
  h+=filas.length?'<div class="cons-scroll"><table class="cons-tabla"><thead><tr><th>Barbero</th><th>Producto</th><th>Le rinde</th><th>Comparación</th><th>En uso</th></tr></thead><tbody>'
    +filas.sort(function(a,b){ return barb[a.bid].nombre.localeCompare(barb[b.bid].nombre)||a.consumible_id-b.consumible_id; }).map(function(f){
      var c=prod[f.consumible_id], v=consVeredicto(f,c);
      return '<tr><td>'+escHtml(barb[f.bid].nombre)+'</td><td>'+escHtml(c.nombre)+'</td><td>'+(f.terminados?escHtml(_consCuantos(Math.round(f.promedio),c)):'—')+'</td>'
        +'<td'+(v.alerta?' class="cons-alerta"':'')+'>'+escHtml(v.texto)+'</td><td>'+escHtml(_consCuantos(f.en_uso.servicios,c)+' desde el '+_consDia(f.en_uso.inicio))+'</td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="staff-note">Aparece con la primera entrega.</div>';
  h+='<div class="staff-note" style="margin:8px 0 18px">Se cuentan los servicios entre una entrega y la siguiente, por envase o paquete. Entrega el nuevo cuando se acabe el anterior.</div>';

  h+='<div class="cons-tit">Últimas entregas</div>';
  h+=j.entregas.slice(0,10).map(function(e){
    var c=prod[e.consumible_id]||{nombre:'Producto'}, b=barb[e.bid]||{nombre:'Barbero'};
    return '<div class="cons-item"><span class="cons-nom">'+escHtml((e.cantidad>1?e.cantidad+' × ':'')+c.nombre+' a '+b.nombre)
      +' <span class="staff-note">'+escHtml(_consDia(e.fecha)+', anotado por '+e.creado_por+(e.quedaba_anterior?'. Le quedaba del anterior':''))+'</span></span>'
      +'<button class="staff-action-btn deactivate" onclick="consQuitar('+(parseInt(e.id,10)||0)+')">Quitar</button></div>';
  }).join('')||'<div class="staff-note">Todavía no hay entregas.</div>';
  return h;
}
function _consEnviar(ruta,cuerpo){
  return fetch(API_URL+ruta,{method:'POST',headers:getJsonAuthHeaders(),body:JSON.stringify(cuerpo||{})}).then(function(r){
    return r.json().catch(function(){ return {}; }).then(function(j){ if(!r.ok||!j.ok) throw {detalle:j.detalle}; return j; });
  });
}
function consGuardar(){
  var caja=document.getElementById('staffCons'), btn=document.getElementById('consGuardar');
  var bid=document.getElementById('consBarbero').value, fecha=document.getElementById('consFecha').value, items=[];
  [].forEach.call(caja.querySelectorAll('[data-cons]'),function(i){
    var n=parseInt(i.value,10)||0, q=caja.querySelector('[data-queda="'+i.getAttribute('data-cons')+'"]');
    if(n>0) items.push({consumible_id:parseInt(i.getAttribute('data-cons'),10),cantidad:n,quedaba_anterior:!!(q&&q.checked)});
  });
  if(!bid){ toast('Elige a quién se lo entregas'); return; }
  if(!items.length){ toast('Escribe la cantidad de al menos un producto'); return; }
  btn.disabled=true;
  _consEnviar('/api/v2/consumibles/entregas',{bid:bid,fecha:fecha,items:items,clave:_consClave})
    .then(function(){ toast('Entrega guardada'); renderStaffConsumibles(); })
    .catch(function(e){ btn.disabled=false; toast((e&&e.detalle)||'No se guardó. Intenta de nuevo.'); });
}
function consQuitar(id){
  if(!confirm('¿Quitar esta entrega? Deja de contar en el rendimiento.')) return;
  _consEnviar('/api/v2/consumibles/entregas/'+id+'/anular').then(function(){ toast('Entrega quitada'); renderStaffConsumibles(); })
    .catch(function(e){ toast((e&&e.detalle)||'No se quitó. Intenta de nuevo.'); renderStaffConsumibles(); });
}
