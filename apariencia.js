// The logo and the colours of this business on the panel's pages (the panel, the agenda, the KPI page). They are edited in Administración → Logo y colores and come
// from the server in GET /config/negocio/publico → apariencia; the last ones are kept in this browser, so the page opens with them, also without internet.
// Load it between config.js and diseno-v2.js. While the business saved nothing (or the server is an older one) config.js → tema stays; without a logo
// anywhere, the initials of its name are shown.
(function(){
  var COPIA='bp_apariencia', HEX=/^#[0-9a-f]{6}$/i, LOGO=/^\/marca\/logo\/[0-9a-f]{24}\.png$/, DATOS=/^data:image\/png;base64,[A-Za-z0-9+/=]+$/;
  var actual=null, pidiendo='';   // actual = {version, panel, logo, logo_datos}
  var C=function(){ return window.BP_CONFIG||{}; };
  function valida(a){
    if(!a||a.guardada!==true||!a.panel||typeof a.panel!=='object') return null;
    var b={}; for(var k in a.panel){ if(!/^--brand-[a-z0-9-]+$/.test(k)||!HEX.test(a.panel[k])) return null; b[k]=a.panel[k]; }
    if(!b['--brand-primary']) return null;
    return {guardada:true,version:String(a.version),panel:b,logo:LOGO.test(a.logo||'')?a.logo:null,logo_datos:DATOS.test(a.logo_datos||'')?a.logo_datos:null};
  }
  function iniciales(){ return String(C().nombre||'').split(/\s+/).filter(function(p){ return /^[A-Za-zÀ-ÿ]/.test(p); }).slice(0,2).map(function(p){ return p[0].toUpperCase(); }).join(''); }
  function dibujoIniciales(color){
    return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 86"><text x="50" y="46" text-anchor="middle" dominant-baseline="central" font-family="Georgia,serif" font-weight="700" font-size="56" fill="'+color+'">'+iniciales()+'</text></svg>');
  }
  // tema for diseno-v2.js, which reads it once when the page opens. Its logo is set by pintar().
  function alTema(){ if(actual&&window.BP_CONFIG) BP_CONFIG.tema={logo:(C().tema||{}).logo,brand:actual.panel}; if(actual&&!BP_CONFIG.tema.logo) delete BP_CONFIG.tema.logo; }
  function pintar(){
    var r=document.documentElement, ls=document.querySelectorAll('.hdr-logo'), i;
    for(i=0;i<ls.length;i++) if(ls[i].textContent!==iniciales()) ls[i].textContent=iniciales();   // what the classic design shows; the new one covers it with the image
    if(!window.BP_DISENO||BP_DISENO.estado!=='v2') return;
    if(actual) for(var k in actual.panel) r.style.setProperty(k,actual.panel[k]);
    var claro=(actual&&actual.panel['--brand-accent-on-dark'])||((C().tema||{}).brand||{})['--brand-accent-on-dark']||'#FFFFFF';
    var src=actual?(actual.logo_datos||(actual.logo?'':dibujoIniciales(claro))):((C().tema||{}).logo?'':dibujoIniciales(claro));
    if(src) r.style.setProperty('--ds-logo','url("'+src+'")');   // '' = the image is on its way, or config.js has it: what is there stays
  }
  function guardar(){ try{ if(actual) localStorage.setItem(COPIA,JSON.stringify(actual)); else localStorage.removeItem(COPIA); }catch(e){} }
  // a = apariencia from the server. Missing or null: it does not know now, nothing changes.
  function recibir(a){
    if(!a||typeof a!=='object'||typeof a.guardada!=='boolean') return;
    if(a.guardada===false){ if(actual){ actual=null; guardar(); } pintar(); return; }   // the colours of config.js come back when the page opens again
    var n=valida(a); if(!n) return;
    if(!n.logo_datos&&actual&&actual.logo===n.logo) n.logo_datos=actual.logo_datos;
    actual=n; alTema(); guardar(); pintar();
    if(!n.logo||n.logo_datos||pidiendo===n.logo) return;
    pidiendo=n.logo;
    fetch(C().apiUrl+n.logo).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(function(b){
      return new Promise(function(ok,mal){ var l=new FileReader(); l.onload=function(){ ok(l.result); }; l.onerror=mal; l.readAsDataURL(b); });
    }).then(function(d){ pidiendo=''; if(actual&&actual.logo===n.logo&&DATOS.test(d)){ actual.logo_datos=d; guardar(); pintar(); } }).catch(function(){ pidiendo=''; });
  }
  function copia(){ try{ return valida(JSON.parse(localStorage.getItem(COPIA)||'null')); }catch(e){ return null; } }
  window.Apariencia={recibir:recibir,pintar:pintar,iniciales:iniciales,dibujoIniciales:dibujoIniciales};
  actual=copia(); alTema();
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',pintar); else pintar();
  // The agenda lives in a frame of the panel, and there may be other tabs: they follow what one of them receives
  window.addEventListener('storage',function(e){ if(e.key!==COPIA) return; var n=copia(); if(n){ actual=n; alTema(); pintar(); } });
})();
