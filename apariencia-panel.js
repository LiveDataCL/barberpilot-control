// Administración → Logo y colores (GET/PUT /api/v2/apariencia). The image chosen here is redrawn in this browser as a PNG of at most 512 px, together with the
// icons the clients see on their phones; the server checks them again and keeps every look, so the one before can be brought back.
// Hidden while the server does not have it, or for anyone who is not the administrator.
var AP_TIPOS=['image/png','image/jpeg','image/webp','image/svg+xml'], AP_ICONOS=[['180',180,.7],['192',192,.7],['512',512,.7],['maskable',512,.56]], AP_PESO=1900000;
var _apDatos=null,   // what the server has
  _apNuevo=null,     // what is on screen: {principal, acento, tonos, logo: <img> or null, cambiaLogo}
  _apEnviando=false, _apPedido=0;

function renderStaffApariencia(){
  var el=document.getElementById('staffAp'), caja=document.getElementById('admSecAp'), ir=document.getElementById('admIrAp');
  if(!el||!caja) return;
  var ver=function(v){ caja.style.display=v?'':'none'; if(ir) ir.style.display=v?'':'none'; };
  if(!API_URL||_panelRole!=='admin'){ ver(false); return; }
  fetch(API_URL+'/api/v2/apariencia',{headers:getAuthHeaders(),cache:'no-store'}).then(function(r){
    if(r.status===404){ ver(false); return; }   // the server does not have it yet
    return r.json().then(function(j){
      ver(true);
      if(!r.ok||!j.ok) return _staffSeccionError(el,'No se pudieron cargar el logo y los colores.','renderStaffApariencia',r.status);
      return apRecibir(j);
    });
  }).catch(function(e){ ver(true); _staffSeccionError(el,'No se pudieron cargar el logo y los colores.','renderStaffApariencia',e); });
}
function _apImagen(src){ return new Promise(function(ok,mal){ var i=new Image(); i.onload=function(){ ok(i); }; i.onerror=function(){ mal(new Error('imagen')); }; i.src=src; }); }
function apRecibir(j){
  _apDatos=j;
  return (j.logo_datos?_apImagen(j.logo_datos):Promise.resolve(null)).then(function(im){
    _apNuevo={principal:j.principal,acento:j.acento,tonos:{panel:j.panel,club:j.club},logo:im,cambiaLogo:false}; apDibujar();
  });
}
// The panel takes the colours only in its new design (diseno-v2.js)
function _apEnPanel(){ return !!window.BP_DISENO&&BP_DISENO.estado==='v2'; }
function apDibujar(){
  var n=_apNuevo, color=function(id,t,v,nota){ return '<div style="margin-bottom:10px"><label class="cons-tit" style="display:block" for="'+id+'">'+t+'</label><input type="color" id="'+id+'" value="'+escHtml(v.toLowerCase())+'" oninput="apColor()" style="width:64px;height:40px;padding:2px;cursor:pointer"> <span class="staff-note" id="'+id+'_t">'+escHtml(v)+'</span><div class="staff-note" style="margin-top:2px">'+nota+'</div></div>'; };
  document.getElementById('staffAp').innerHTML='<div id="apVista" style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px"></div>'
    +'<form onsubmit="apGuardar();return false"><div style="margin-bottom:12px"><label class="cons-tit" style="display:block" for="ap_logo">Logo</label>'
    +'<input type="file" id="ap_logo" accept="'+AP_TIPOS.join(',')+'" onchange="apElegir(this)" style="max-width:100%">'
    +'<div class="staff-note" style="margin-top:2px">Va sobre el color principal: se ve mejor un PNG con fondo transparente.</div>'
    +(n.logo?'<button type="button" class="staff-add-btn" style="margin-top:6px" onclick="apQuitar()">Quitar el logo</button>':'')+'</div>'
    +color('ap_principal','Color principal',n.principal,_apEnPanel()?'Cabecera y botones del panel, y la tarjeta del club.':'La tarjeta del club y su ícono en el teléfono.')
    +color('ap_acento','Color de los detalles',n.acento,'Rayas, sellos y textos destacados.')
    +'<div class="staff-note" id="apAviso" style="margin-bottom:8px"></div>'
    +'<button class="staff-add-btn" id="apOk" type="submit">Guardar</button>'
    +(_apDatos.hay_anterior?' <button class="staff-add-btn" id="apVolver" type="button" onclick="apVolver()">Volver al anterior</button>':'')
    +'</form><div id="apMsg" role="alert" style="font-size:13px;color:#a12622;min-height:18px;margin-top:6px"></div>';
  apVista();
}
// How it will look: the panel's header and the client's card, with the same tones the server will use
function apVista(){
  var n=_apNuevo, p=n.tonos.panel, c=n.tonos.club, nombre=escHtml(BP_CONFIG.nombreCorto||BP_CONFIG.nombre||''), src=function(t){ return escHtml(n.logo?n.logo.src:Apariencia.dibujoIniciales(t)); };
  var caja=function(t,h){ return '<div style="flex:1 1 220px;max-width:320px"><div class="staff-note" style="margin-bottom:4px">'+t+'</div><div style="border:1px solid rgba(128,128,128,.3);border-radius:8px;overflow:hidden;background:#fff">'+h+'</div></div>'; };
  document.getElementById('apVista').innerHTML=(_apEnPanel()?caja('Así se verá el panel','<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:'+p['--brand-primary']+';border-bottom:2px solid '+p['--brand-accent-on-dark']+'"><img alt="" src="'+src(p['--brand-accent-on-dark'])+'" style="width:40px;height:34px;object-fit:contain"><b style="color:'+p['--brand-on-primary']+'">'+nombre+'</b></div>'
      +'<div style="padding:12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="background:'+p['--brand-primary']+';color:'+p['--brand-on-primary']+';border-radius:6px;padding:7px 14px;font-size:13px">Botón</span><span style="color:'+p['--brand-accent-text']+';font-size:13px">Detalle</span></div>'):'')
    +caja('Así se verá el club','<div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:'+c.verde+'"><img alt="" src="'+src(c.dorado)+'" style="width:42px;height:36px;object-fit:contain"><span><b style="color:'+c.crema+'">'+nombre+'</b><br><span style="color:'+c.dorado+';font-size:11px">CLUB DE SELLOS</span></span></div>'
      +'<div style="padding:12px;display:flex;gap:8px;background:'+c.crema+'">'+[1,1,0,0].map(function(x){ return '<span style="width:30px;height:30px;border-radius:50%;box-sizing:border-box;'+(x?'background:'+c.verde+';border:2px solid '+c.cobre:'border:2px dashed '+c.punteado)+'"></span>'; }).join('')+'</div>');
  document.getElementById('apAviso').textContent=p['--brand-primary'].toLowerCase()!==n.principal.toLowerCase()?'Ese color es muy claro para leer letras encima. Se usa un tono más oscuro, como lo ves arriba.':'';
}
// The tones come from the server. Only the answer to the last colour counts.
function apColor(){
  var n=_apNuevo, turno=++_apPedido, ok=document.getElementById('apOk');
  n.principal=document.getElementById('ap_principal').value; n.acento=document.getElementById('ap_acento').value;
  document.getElementById('ap_principal_t').textContent=n.principal.toUpperCase(); document.getElementById('ap_acento_t').textContent=n.acento.toUpperCase();
  ok.disabled=true;
  setTimeout(function(){
    if(turno!==_apPedido) return;
    fetch(API_URL+'/api/v2/apariencia/tonos?principal='+encodeURIComponent(n.principal)+'&acento='+encodeURIComponent(n.acento),{headers:getAuthHeaders(),cache:'no-store'}).then(function(r){ return r.json(); }).then(function(j){
      if(turno!==_apPedido) return;
      if(!j.ok) throw new Error('tonos');
      n.tonos={panel:j.panel,club:j.club}; ok.disabled=_apEnviando; document.getElementById('apMsg').textContent=''; apVista();
    }).catch(function(){ if(turno===_apPedido) document.getElementById('apMsg').textContent='No se pudo mostrar ese color. Revisa la conexión y elígelo de nuevo.'; });
  },250);
}
function _apLienzo(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
// The drawing without the empty border around it, at most lado px on its longest side
function _apRecortar(im,lado){
  var w=im.naturalWidth||512, h=im.naturalHeight||512, k=Math.min(1,1024/Math.max(w,h)), a=_apLienzo(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k))), x=a.getContext('2d');
  x.drawImage(im,0,0,a.width,a.height);
  var d=x.getImageData(0,0,a.width,a.height).data, x0=a.width, y0=a.height, x1=-1, y1=-1;
  for(var i=3,p=0;i<d.length;i+=4,p++) if(d[i]>8){ var px=p%a.width, py=(p-px)/a.width; if(px<x0)x0=px; if(px>x1)x1=px; if(py<y0)y0=py; if(py>y1)y1=py; }
  if(x1<0) throw new Error('vacia');
  var rw=x1-x0+1, rh=y1-y0+1, r=Math.min(1,lado/Math.max(rw,rh)), b=_apLienzo(Math.max(1,Math.round(rw*r)),Math.max(1,Math.round(rh*r)));
  b.getContext('2d').drawImage(a,x0,y0,rw,rh,0,0,b.width,b.height);
  return b.toDataURL('image/png');
}
function apElegir(input){
  var f=input.files&&input.files[0], msg=document.getElementById('apMsg'); msg.textContent='';
  if(!f) return;
  var mal=function(t){ input.value=''; msg.textContent=t; };
  if(AP_TIPOS.indexOf(f.type)<0) return mal('Elige una imagen PNG, JPG, WebP o SVG');
  if(f.size>10*1024*1024) return mal('La imagen pesa más de 10 MB. Elige una más liviana');
  var u=URL.createObjectURL(f);
  return _apImagen(u).then(function(im){ return _apImagen(_apRecortar(im,512)); }).then(function(im){
    if(Math.max(im.naturalWidth,im.naturalHeight)<32) return mal('El logo es muy chico. Elige una imagen más grande');
    _apNuevo.logo=im; _apNuevo.cambiaLogo=true; apDibujar();
  }).catch(function(){ mal('No se pudo leer la imagen. Prueba con otra'); }).then(function(){ URL.revokeObjectURL(u); });
}
function apQuitar(){ _apNuevo.logo=null; _apNuevo.cambiaLogo=true; apDibujar(); }
function _apIconos(im,fondo){
  var o={};
  AP_ICONOS.forEach(function(i){
    var c=_apLienzo(i[1],i[1]), x=c.getContext('2d'), m=i[1]*i[2], k=Math.min(m/im.naturalWidth,m/im.naturalHeight), w=im.naturalWidth*k, h=im.naturalHeight*k;
    x.fillStyle=fondo; x.fillRect(0,0,i[1],i[1]); x.drawImage(im,(i[1]-w)/2,(i[1]-h)/2,w,h); o[i[0]]=c.toDataURL('image/png');
  });
  return o;
}
// What is sent. A heavy picture (a photo) is made smaller until it fits.
function _apCuerpo(){
  var n=_apNuevo, igual=function(a,b){ return a.toLowerCase()===b.toLowerCase(); }, c={version:_apDatos.version,principal:n.principal,acento:n.acento};
  if(n.cambiaLogo&&!n.logo){ c.logo=null; return Promise.resolve(c); }
  if(!n.logo||(!n.cambiaLogo&&igual(n.principal,_apDatos.principal)&&igual(n.acento,_apDatos.acento))) return Promise.resolve(c);
  var fondo=n.tonos.panel['--brand-primary'], probar=function(im,lados){
    if(n.cambiaLogo) c.logo=im.src;
    c.iconos=_apIconos(im,fondo);
    if(JSON.stringify(c).length<=AP_PESO) return c;
    if(!lados.length) throw new Error('pesada');
    return _apImagen(_apRecortar(im,lados[0])).then(function(x){ return probar(x,lados.slice(1)); });
  };
  return Promise.resolve().then(function(){ return probar(n.logo,[320,200]); });
}
function apGuardar(){
  var ok=document.getElementById('apOk'), msg=document.getElementById('apMsg');
  if(_apEnviando||ok.disabled) return;
  msg.textContent=''; ok.disabled=true;
  return _apCuerpo().then(function(c){ return _apEnviar('PUT','/api/v2/apariencia',c,'Logo y colores guardados. En el club y la app se ven en un rato'); },
    function(){ ok.disabled=false; msg.textContent='La imagen es muy pesada. Elige una más simple'; });
}
function apVolver(){
  if(_apEnviando||!confirm('¿Volver al logo y los colores anteriores?')) return;
  return _apEnviar('POST','/api/v2/apariencia/volver',{version:_apDatos.version},'Volvieron el logo y los colores anteriores');
}
function _apEnviar(metodo,ruta,cuerpo,listo){
  var ok=document.getElementById('apOk'), msg=document.getElementById('apMsg'); _apEnviando=true; ok.disabled=true;
  return fetch(API_URL+ruta,{method:metodo,headers:getJsonAuthHeaders(),body:JSON.stringify(cuerpo)}).then(function(r){ return r.json(); }).then(function(j){
    _apEnviando=false; ok.disabled=false;
    if(!j.ok){ msg.textContent=j.detalle||j.message||'No se guardó. Intenta de nuevo.'; return; }
    Apariencia.recibir(j); toast(listo); return apRecibir(j);
  }).catch(function(){ _apEnviando=false; ok.disabled=false; msg.textContent='Sin conexión. Recarga la sección para ver si quedó guardado.'; });
}
