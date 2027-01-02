// Administración → Datos del local: the name, the address and the web page that every text of this shop uses (GET/PUT /api/v2/datos-local).
// The server joins the address in the order each screen needs and sends it in GET /config/negocio/publico → local; here it replaces the copy of config.js,
// so tickets, PDFs and WhatsApp texts follow what was saved. The last one received is kept in this browser for a day without internet.
// Hidden while the server does not have it, or for anyone who is not the administrator.
var DL_COPIA='bp_datos_local';
var DL_CAMPOS=[
  ['nombre','Nombre del local',60,'En los tickets, los PDF, WhatsApp, el club y los permisos que aceptan los clientes'],
  ['nombre_corto','Nombre corto',30,'En el ticket y en la tarjeta del club. Vacío: se usa el nombre'],
  ['local','Número de local',30,'Por ejemplo: Local 12'],
  ['lugar','Edificio, galería o calle',60,'Por ejemplo: Av. Principal 340'],
  ['referencia','Cómo llegar',60,'Por ejemplo: Frente a la plaza'],
  ['ciudad','Ciudad',40,''],
  ['sitio_url','Página web',120,'La de reservas, con https://. Va en los mensajes de agradecimiento']
];
var _dlDatos=null;   // what the server has: {datos, textos, version}
// local = the server's texts. Without an address saved there, config.js keeps the one it has.
function aplicarDatosLocal(l){
  if(!window.BP_CONFIG||!l||!l.nombre) return false;
  BP_CONFIG.nombre=l.nombre; BP_CONFIG.nombreCorto=l.nombre_corto||l.nombre; BP_CONFIG.ticketNombre=BP_CONFIG.nombreCorto;
  if(l.guardado===true){
    BP_CONFIG.local=l.local||''; BP_CONFIG.lugar=l.donde||l.nombre; BP_CONFIG.direccion=l.direccion||''; BP_CONFIG.direccionLarga=l.direccion_larga||'';
    BP_CONFIG.ticketLineas=Array.isArray(l.ticket_lineas)?l.ticket_lineas:[]; BP_CONFIG.ticketCorto=l.ticket_corto||''; BP_CONFIG.reservaUrl=/^https:\/\//.test(l.sitio_url||'')?l.sitio_url:'';
  }
  pintarDatosLocal();
  return true;
}
function pintarDatosLocal(){
  if(!window.BP_CONFIG||!BP_CONFIG.nombre) return;   // without config.js the page says so by itself
  document.title=BP_CONFIG.nombre+' · Panel';
  var t={hdrTitle:BP_CONFIG.nombre, hdrSub:'Sistema de Control'+(BP_CONFIG.local?' · '+BP_CONFIG.local:''), plcTit:BP_CONFIG.nombre+' · Panel', plcSub:BP_CONFIG.nombre+' · Acceso de panel'};
  for(var id in t){ var e=document.getElementById(id); if(e&&e.textContent!==t[id]) e.textContent=t[id]; }
}
function recibirDatosLocal(l){ if(aplicarDatosLocal(l)){ try{ localStorage.setItem(DL_COPIA,JSON.stringify(l)); }catch(e){} } }
(function(){ var l=null; try{ l=JSON.parse(localStorage.getItem(DL_COPIA)||'null'); }catch(e){} aplicarDatosLocal(l); })();
document.addEventListener('DOMContentLoaded',pintarDatosLocal);

function renderStaffDatosLocal(){
  var el=document.getElementById('staffDl'), caja=document.getElementById('admSecDl'), ir=document.getElementById('admIrDl');
  if(!el||!caja) return;
  var ver=function(v){ caja.style.display=v?'':'none'; if(ir) ir.style.display=v?'':'none'; };
  if(!API_URL||_panelRole!=='admin'){ ver(false); return; }
  fetch(API_URL+'/api/v2/datos-local',{headers:getAuthHeaders(),cache:'no-store'}).then(function(r){
    if(r.status===404){ ver(false); return; }   // the server does not have it yet
    return r.json().then(function(j){
      ver(true);
      if(!r.ok||!j.ok) return _staffSeccionError(el,'No se pudieron cargar los datos del local.','renderStaffDatosLocal',r.status);
      _dlDatos=j; dlDibujar();
    });
  }).catch(function(e){ ver(true); _staffSeccionError(el,'No se pudieron cargar los datos del local.','renderStaffDatosLocal',e); });
}
function dlDibujar(){
  var d=_dlDatos.datos, t=_dlDatos.textos, filas=[['Ticket',[t.nombre_corto].concat(t.ticket_lineas||[]).filter(Boolean).join(' / ')],['PDF del cierre',t.direccion_larga],['Aviso de turno',t.donde?'Acércate a '+t.donde+'.':''],['Página web',t.sitio_url]];
  document.getElementById('staffDl').innerHTML='<form onsubmit="dlGuardar();return false">'+DL_CAMPOS.map(function(c){
    return '<div style="margin-bottom:10px"><label class="cons-tit" style="display:block" for="dl_'+c[0]+'">'+c[1]+'</label>'
      +'<input class="staff-input" id="dl_'+c[0]+'" maxlength="'+c[2]+'" value="'+escHtml(d[c[0]]||'')+'" style="width:100%;box-sizing:border-box"'+(c[0]==='sitio_url'?' inputmode="url" autocapitalize="off"':'')+'>'
      +(c[3]?'<div class="staff-note" style="margin-top:2px">'+c[3]+'</div>':'')+'</div>';
  }).join('')+'<button class="staff-add-btn" id="dlOk" type="submit">Guardar</button></form>'
    +'<div id="dlMsg" role="alert" style="font-size:13px;color:#a12622;min-height:18px"></div>'
    +'<div class="cons-tit" style="margin-top:8px">Así se lee hoy</div>'
    +filas.map(function(f){ return '<div class="staff-note" style="margin-bottom:2px">'+f[0]+': '+(f[1]?escHtml(f[1]):'sin datos')+'</div>'; }).join('');
}
function dlGuardar(){
  var msg=document.getElementById('dlMsg'), ok=document.getElementById('dlOk'), cuerpo={version:(_dlDatos||{}).version};
  if(ok.disabled) return;
  msg.textContent='';
  DL_CAMPOS.forEach(function(c){ cuerpo[c[0]]=document.getElementById('dl_'+c[0]).value.trim(); });
  if(!cuerpo.nombre){ msg.textContent='Escribe el nombre del local'; return; }
  ok.disabled=true;
  fetch(API_URL+'/api/v2/datos-local',{method:'PUT',headers:getJsonAuthHeaders(),body:JSON.stringify(cuerpo)}).then(function(r){ return r.json(); }).then(function(j){
    ok.disabled=false;
    if(!j.ok){ msg.textContent=j.detalle||j.message||'No se guardó. Intenta de nuevo.'; return; }
    _dlDatos=j; recibirDatosLocal(j.textos); if(window.Apariencia) Apariencia.pintar(); dlDibujar(); toast('Datos guardados. En la web y el club se ven en un minuto');
  }).catch(function(){ ok.disabled=false; msg.textContent='Sin conexión. Recarga la sección para ver si quedó guardado.'; });
}
