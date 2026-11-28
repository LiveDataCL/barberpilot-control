# Deuda técnica — panel (barberpilot-control)

Registro de brechas conocidas, arreglos diferidos y riesgos no resueltos.

| ID | Fecha | Descripción | Motivo del diferimiento | Severidad | Urgencia | Estado |
|---|---|---|---|---|---|---|
| PANEL-TD-001 | 2026-11-28 | **La barra global de pestañas se sale de la pantalla en teléfonos (todas las pestañas).** En 390 px el contenedor `.tabs` mide ~1219 px y empuja el ancho de la página hasta ~466 px, así que aparece desplazamiento lateral en cualquier pestaña. Hallazgo al revisar la pestaña TV; la pestaña TV en sí cabe en 390 px. | Fuera del alcance del cambio de la pestaña TV; requiere decidir cómo se muestran las pestañas en móvil (desplazamiento horizontal interno o menú). | Baja | Eventual | Abierto |

Cómo verificar: abrir el panel con un ancho de 390 px y medir `document.documentElement.scrollWidth`; debe ser igual al ancho de la ventana.
