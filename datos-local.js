// Who this business is, for every page of the panel. Nothing of it is written in the code or in config.js: the server sends it in GET /config/negocio/publico → local, and
// the last one received is kept in this browser, so the page opens with it, also without internet. Load it right after config.js.
(function(){
  var COPIA='bp_datos_local', C=window.BP_CONFIG;
  var texto=function(v){ return typeof v==='string'?v:''; };
  if(C){ ['nombre','nombreCorto','local','lugar','direccion','direccionLarga','reservaUrl','ticketCorto'].forEach(function(k){ C[k]=texto(C[k]); }); if(!Array.isArray(C.ticketLineas)) C.ticketLineas=[]; }
  // l = the server's texts. Without an address saved there, the one config.js may have stays. Answers false when there is nothing to use.
  function aplicar(l){
    if(!C||!l||typeof l!=='object'||!texto(l.nombre)) return false;
    C.nombre=l.nombre; C.nombreCorto=texto(l.nombre_corto)||l.nombre; C.ticketNombre=C.nombreCorto;
    if(l.guardado===true){
      C.local=texto(l.local); C.lugar=texto(l.donde)||l.nombre; C.direccion=texto(l.direccion); C.direccionLarga=texto(l.direccion_larga);
      C.ticketLineas=Array.isArray(l.ticket_lineas)?l.ticket_lineas:[]; C.ticketCorto=texto(l.ticket_corto); C.reservaUrl=/^https:\/\//.test(l.sitio_url||'')?l.sitio_url:'';
    }
    return true;
  }
  function guardar(l){ try{ localStorage.setItem(COPIA,JSON.stringify(l)); }catch(e){} }
  var l=null; try{ l=JSON.parse(localStorage.getItem(COPIA)||'null'); }catch(e){} aplicar(l);
  window.DatosLocal={aplicar:aplicar,guardar:guardar,COPIA:COPIA};
})();
