// The panel carries no services, prices, barbers or products of any business: they come from the server or from its last saved copy, with its date.
// Run: node scripts/sin-datos-de-respaldo.test.cjs
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let mal = 0;
function caso(nombre, ok) { if (!ok) mal++; console.log((ok ? 'ok: ' : 'FAIL: ') + nombre); }

const w = {}; vm.runInNewContext(leer('config.js'), { window: w });
const LISTAS = ['salaServicios', 'salaPrecios', 'barberosRespaldo', 'nombresCanonicos'];
const html = leer('index.html');
caso('config.js has no list of services, prices or barbers', LISTAS.every((k) => !(k in w.BP_CONFIG)));
caso('the panel does not read those lists', LISTAS.every((k) => !new RegExp('BP\\.' + k + '\\b').test(html)));
caso('products start empty', /^var PRODUCTOS=\[\];/m.test(html));
caso('prices of Sala start empty', /^var SALA_PRECIOS = \{\}/m.test(html));
caso('no product written as {id, nombre, precio}', !/\{\s*id:\s*'[^']*',\s*nombre:\s*'[^']+',\s*precio:\s*\d/.test(html));
// The date of a saved copy, in words
const f = html.match(/function fechaDeCopia\(iso\)\{[\s\S]*?\n\}/);
const fecha = f && vm.runInNewContext('(' + f[0] + ')');
caso('a copy says when it was made', !!fecha && fecha(new Date(2026, 0, 5, 9, 7).toISOString()) === '05/01 a las 09:07');
caso('a copy with no date says so', !!fecha && fecha(null) === '(fecha desconocida)' && fecha('x') === '(fecha desconocida)');
if (mal) { console.error(mal + ' failure(s)'); process.exit(1); }
