// Administración → Cuentas para transferencias: the bank accounts that the page "Datos para transferencia" (pago.html) shows (GET/PUT /api/v2/cuentas-pago).
// Each account is written as its own lines, "Banco: …", "RUT: …", "Nombre: …": the same text that the page's "Copiar datos" button copies, so an account is pasted as is.
// Saving asks for the admin's own password: whoever changes an account decides where the clients' money goes. The server asks for it too.
// Nothing is kept in the browser. Hidden while the server does not have it, or for anyone who is not the administrator.
var _cpDatos=null;   // what the server has: {visible, cuentas, version, guardado_por}
function cpTexto(c){ return c.datos.map(function(d){ return d.k+': '+d.v; }).concat('Nombre: '+c.nombre).join('\n'); }
// The text of one account -> {cuenta} or {error}. n = its number, for the message.
function cpLeer(texto,n){
  var nombre='', datos=[], lineas=String(texto||'').split('\n');
  for(var i=0;i<lineas.length;i++){
    var l=lineas[i].trim(), p=l.indexOf(':'); if(!l) continue;
    var k=p>0?l.slice(0,p).trim():'', v=p>0?l.slice(p+1).trim():'';
    if(!k||!v) return {error:'Cuenta '+n+': no se entiende «'+l.slice(0,40)+'». Escribe el dato y su valor, por ejemplo Banco: BancoEstado'};
    if(/^(nombre|titular)$/i.test(k)) nombre=v; else datos.push({k:k,v:v});
  }
  if(!nombre) return {error:'Cuenta '+n+': falta la línea Nombre, con el titular'};
  if(!datos.length) return {error:'Cuenta '+n+': faltan el banco y el número'};
  return {cuenta:{nombre:nombre,datos:datos}};
}
function renderStaffCuentasPago(){
  var el=document.getElementById('staffCp'), caja=document.getElementById('admSecCp'), ir=document.getElementById('admIrCp');
  if(!el||!caja) return;
  var ver=function(v){ caja.style.display=v?'':'none'; if(ir) ir.style.display=v?'':'none'; };
  if(!API_URL||_panelRole!=='admin'){ ver(false); return; }
  fetch(API_URL+'/api/v2/cuentas-pago',{headers:getAuthHeaders(),cache:'no-store'}).then(function(r){
    if(r.status===404){ ver(false); return; }   // the server does not have it yet
    return r.json().then(function(j){
      ver(true);
      if(!r.ok||!j.ok) return _staffSeccionError(el,'No se pudieron cargar las cuentas.','renderStaffCuentasPago',r.status);
      _cpDatos=j; cpDibujar(j.visible,j.cuentas.map(cpTexto));
    });
  }).catch(function(e){ ver(true); _staffSeccionError(el,'No se pudieron cargar las cuentas.','renderStaffCuentasPago',e); });
}
function cpDibujar(visible,textos){
  var el=document.getElementById('staffCp'), d=_cpDatos||{};
  var h='<label class="fid-check"><input type="checkbox" id="cpVisible" '+(visible?'checked':'')+'> Mostrar estas cuentas en la página de transferencia</label>'
    +'<div class="staff-note" style="margin:0 0 12px">Cualquiera que abra la página las ve, porque los clientes las necesitan para pagar.</div>';
  h+=textos.map(function(t,i){
    return '<div style="margin-bottom:12px"><div class="cons-tit">Cuenta '+(i+1)+'</div>'
      +'<textarea class="staff-input" data-cp rows="6" maxlength="900" style="width:100%;box-sizing:border-box" aria-label="Datos de la cuenta '+(i+1)+', uno por línea" placeholder="Banco: …&#10;Tipo de cuenta: …&#10;RUT: …&#10;N° de cuenta: …&#10;Nombre: …">'+escHtml(t)+'</textarea>'
      +'<button class="staff-action-btn deactivate" onclick="cpQuitar('+i+')">Quitar</button></div>';
  }).join('')||'<div class="staff-note" style="margin-bottom:12px">No hay cuentas guardadas.</div>';
  h+='<div style="margin-bottom:12px"><button class="staff-add-btn" onclick="cpAgregar()">Agregar una cuenta</button></div>'
    +'<form onsubmit="cpGuardar();return false"><input type="text" name="username" autocomplete="username" value="'+escHtml((sesionDatos(sesionToken())||{}).email||'')+'" readonly tabindex="-1" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">'
    +'<div class="cons-form"><input class="staff-input" id="cpClave" type="password" autocomplete="current-password" placeholder="Tu contraseña del panel" aria-label="Tu contraseña del panel"><button class="staff-add-btn" id="cpOk" type="submit">Guardar las cuentas</button></div></form>'
    +'<div id="cpMsg" role="alert" style="font-size:13px;color:#a12622;min-height:18px"></div>'
    +'<div class="staff-note">'+(d.version?'Último cambio: '+escHtml(new Date(d.version).toLocaleString('es-CL',{dateStyle:'medium',timeStyle:'short'}))+(d.guardado_por?', '+escHtml(d.guardado_por):'')+'. ':'')+'Nada cambia en la página hasta que guardas.</div>';
  el.innerHTML=h;
}
function cpEnPantalla(){ return Array.prototype.map.call(document.querySelectorAll('#staffCp [data-cp]'),function(t){ return t.value; }); }
function cpAgregar(){ cpDibujar(document.getElementById('cpVisible').checked,cpEnPantalla().concat('')); }
function cpQuitar(i){ var t=cpEnPantalla(); t.splice(i,1); cpDibujar(document.getElementById('cpVisible').checked,t); }
function cpGuardar(){
  var msg=document.getElementById('cpMsg'), clave=document.getElementById('cpClave'), ok=document.getElementById('cpOk'), cuentas=[], textos=cpEnPantalla();
  if(ok.disabled) return;
  msg.textContent='';
  for(var i=0;i<textos.length;i++){ var r=cpLeer(textos[i],i+1); if(r.error){ msg.textContent=r.error; return; } cuentas.push(r.cuenta); }
  if(!clave.value){ msg.textContent='Escribe tu contraseña del panel'; return; }
  var cuerpo=JSON.stringify({visible:document.getElementById('cpVisible').checked,cuentas:cuentas,password:clave.value,version:(_cpDatos||{}).version});
  clave.value=''; ok.disabled=true;
  fetch(API_URL+'/api/v2/cuentas-pago',{method:'PUT',headers:getJsonAuthHeaders(),body:cuerpo}).then(function(r){ return r.json(); }).then(function(j){
    ok.disabled=false;
    if(!j.ok){ msg.textContent=j.detalle||j.message||'No se guardó. Intenta de nuevo.'; return; }
    _cpDatos=j; cpDibujar(j.visible,j.cuentas.map(cpTexto)); toast(j.visible&&j.cuentas.length?'Cuentas guardadas, ya se ven en la página':'Cuentas guardadas, la página no las muestra');
  }).catch(function(){ ok.disabled=false; msg.textContent='Sin conexión. Recarga la sección para ver si quedó guardado.'; });
}
