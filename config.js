// Configuración de ESTE despliegue: a qué servidor se conecta el panel y qué partes usa. El nombre, la dirección, el logo y los colores del negocio no van aquí:
// llegan de su servidor (Administración → Datos del local, Logo y colores). Para un cliente nuevo este archivo se genera con scripts/generar-config-control.js.
window.BP_CONFIG = {
  diseno: "v2",   // "clasico" = el diseño de hoy; "v2" = el diseño nuevo (diseno-v2.js). Para volver atrás: "clasico" o borrar esta línea
  permitirOverrideDiseno: true,   // vista previa: con ?diseno=v2 en la dirección se ve el diseño nuevo en esa visita; sin el parámetro, nadie lo ve. Para quitarlo: false o borrar esta línea
  pantallasV2: ["shell", "registrar", "sillas", "config", "historico", "administracion", "registros", "resumen", "sala", "clientes", "agenda", "horarios", "kpis", "tv", "login", "ingresar-historico", "cierre", "aprobar"],   // pantallas que ya tienen el diseño nuevo (solo cuenta cuando diseno es "v2")
  apiUrl: "https://barberpilot-api-production.up.railway.app",   // servidor de este negocio
  locale: "es-CL",
  timeZone: "America/Santiago",
  currency: "CLP",
  codigoPais: "56",   // prefijo de país para los enlaces de WhatsApp
  telLocalMax: 9,   // un número de hasta N dígitos se considera local y recibe el prefijo
  telefonoEjemplo: "+56 9 1234 5678",
  nombreEjemplo: "Rodrigo Villalobos",
  mostrarCreditoLiveData: true,   // "Desarrollado por LiveData" en el ingreso y en "Acerca de" (false: no aparece en ninguna parte)
  creditoLiveDataUrl: "https://www.livedata.cl",   // vacío = el crédito se ve sin enlace
  tv: true,   // pestaña TV (destinos del lanzador de la sala). Para clientes sin TV: false o borrar esta línea
  agenda: true,   // este negocio tiene la página de Agenda (agenda-admin.html); sin esta clave la pestaña Agenda no aparece
  mensajeResena: "¡Hola {nombre}! Esperamos que hayas disfrutado tu corte y servicio hoy en la barbería.\nNos ayuda enormemente que nos dejes una breve opinión en Google para seguir mejorando.\nPara que no pierdas tiempo pensando qué poner, aquí tienes un par de ideas sobre lo que nos sirve mucho que menciones:\n\n✂️ ¿Qué tal quedó tu corte de cabello / arreglo de barba?\n☕ ¿Cómo sentiste la atención, la puntualidad y el ambiente?\n📍 ¿Nos recomendarías como tu barbería preferida en Santiago Centro?\n\n👉 Deja tu reseña en 30 segundos aquí: https://g.page/r/Cee_fupz7sMXEBM/review"   // texto del pedido de reseña ({nombre}); vacío = sin botón de reseña
};
