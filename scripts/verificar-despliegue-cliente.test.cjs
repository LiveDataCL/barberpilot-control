// Self-test of the client-deployment check: node scripts/verificar-despliegue-cliente.test.cjs
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { verificar } = require('./verificar-despliegue-cliente.cjs');

const CFG = 'window.BP_CONFIG = { "apiUrl": "https://api-otro.up.railway.app", "agenda": false };\n';
let n = 0, bad = 0;
function caso(nombre, archivos, esperaFalla, nombres) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'vdc-'));
  Object.keys(archivos).forEach(function (k) { fs.writeFileSync(path.join(d, k), archivos[k]); });
  const f = verificar(d, nombres); n++;
  const ok = esperaFalla ? f.length > 0 : f.length === 0;
  if (!ok) { bad++; console.error('FAIL: ' + nombre + ' -> ' + JSON.stringify(f)); } else console.log('ok: ' + nombre);
  fs.rmSync(d, { recursive: true, force: true });
}
const PAG = '<script src="config.js"></script><script>fetch(window.BP_CONFIG.apiUrl+"/x")</script>';
caso('clean deployment passes', { 'config.js': CFG, 'index.html': PAG }, false);
caso('missing config.js fails (closed)', { 'index.html': PAG }, true);
caso('config without apiUrl fails', { 'config.js': 'window.BP_CONFIG = { locale: "es-CL" };', 'index.html': PAG }, true);
caso('any other hard-coded railway host in a page fails', { 'config.js': CFG, 'a.html': PAG + "<script>var u='https://otra-api.up.railway.app'</script>" }, true);
caso('a name given in --nombres fails, with or without accents', { 'config.js': CFG, 'index.html': PAG + '<title>Agenda · Barberia  Alfa</title>' }, true, ['Barbería Alfa']);
caso('other names do not matter', { 'config.js': CFG, 'index.html': PAG + '<title>Agenda · Beta</title>' }, false, ['Barbería Alfa']);
caso('shared Pages origin fails', { 'config.js': CFG, 'index.html': PAG + '<a href="https://ejemplo.github.io/x">x</a>' }, true);
caso('page with fetch but no config.js fails', { 'config.js': CFG, 'dash.html': '<script>fetch("/x")</script>' }, true);
caso('Agenda on without its page fails', { 'config.js': CFG.replace('"agenda": false', 'agenda: true'), 'index.html': PAG }, true);
caso('Agenda on with its page passes', { 'config.js': CFG.replace('"agenda": false', 'agenda: true'), 'index.html': PAG, 'agenda-admin.html': PAG }, false);
if (bad) { console.error(bad + ' of ' + n + ' cases failed'); process.exit(1); }
console.log('all ' + n + ' cases pass');
