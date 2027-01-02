'use strict';
// Datos del local (datos-local-panel.js), without a browser: the real code with stand-ins and invented shops.
// Run: node --test scripts/datos-local-panel.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const plano = (x) => JSON.parse(JSON.stringify(x));
const ALFA = { nombre: 'Barbería Alfa', nombre_corto: 'Alfa', local: 'Local 12', lugar: 'Galería Los Pinos', referencia: 'Frente a la plaza', ciudad: 'Linares', sitio_url: 'https://alfa.test', guardado: true, donde: 'Barbería Alfa · Local 12',
  direccion: 'Local 12 · Galería Los Pinos', direccion_larga: 'Galería Los Pinos · Local 12 · Frente a la plaza', ticket_lineas: ['Galería Los Pinos · Local 12', 'Frente a la plaza · Linares'], ticket_corto: 'Local 12 · Gal. Los Pinos' };
const DATOS = { nombre: 'Barbería Alfa', nombre_corto: 'Alfa', local: 'Local 12', lugar: 'Galería Los Pinos', referencia: 'Frente a la plaza', ciudad: 'Linares', sitio_url: 'https://alfa.test' };
const VACIO = { nombre: 'Beta', nombre_corto: 'Beta', local: null, lugar: null, referencia: null, ciudad: null, sitio_url: null, donde: 'Beta', direccion: null, direccion_larga: null, ticket_lineas: [], ticket_corto: null };

function montar({ config = { nombre: 'Del archivo', local: 'L 1', direccion: 'Dirección del archivo', ticketLineas: ['a'] }, copia = null, rol = 'admin', lectura = [200, { ok: true, datos: DATOS, textos: ALFA, version: 'v1' }], respuesta } = {}) {
  const enviados = [], avisos = [], nodos = {}, guardado = { bp_datos_local: copia };
  for (const id of ['staffDl', 'admSecDl', 'admIrDl', 'hdrTitle', 'hdrSub', 'plcTit', 'plcSub', 'dlMsg', 'dlOk', ...Object.keys(DATOS).map((k) => 'dl_' + k)]) nodos[id] = { style: {}, value: DATOS[id.slice(3)] || '', textContent: '' };
  const ctx = vm.createContext({
    document: { getElementById: (id) => nodos[id], addEventListener: (e, f) => f(), title: '' }, API_URL: 'http://api.invalid', _panelRole: rol, BP_CONFIG: config,
    localStorage: { getItem: (k) => guardado[k] || null, setItem: (k, v) => { guardado[k] = v; } },
    toast: (t) => avisos.push(t), getAuthHeaders: () => ({}), getJsonAuthHeaders: () => ({}), _staffSeccionError: () => avisos.push('error de sección'),
    fetch: async (url, o = {}) => { const [status, body] = o.method ? (enviados.push(JSON.parse(o.body)), respuesta || [200, { ok: true, datos: DATOS, textos: ALFA, version: 'v2' }]) : lectura; return { ok: status < 400, status, json: async () => body }; },
  });
  ctx.window = ctx; vm.runInContext(leer('texto-seguro.js') + leer('datos-local-panel.js'), ctx);
  return { ctx, enviados, avisos, nodos, guardado };
}
const pausa = () => new Promise((r) => setTimeout(r, 5));

test('what the server has replaces the copy of config.js, on the screen and in the tickets', () => {
  const m = montar(); m.ctx.recibirDatosLocal(ALFA); const c = plano(m.ctx.BP_CONFIG);
  assert.deepEqual([c.nombre, c.nombreCorto, c.ticketNombre, c.local, c.lugar, c.direccion, c.direccionLarga, c.ticketLineas, c.ticketCorto, c.reservaUrl],
    [ALFA.nombre, 'Alfa', 'Alfa', ALFA.local, ALFA.donde, ALFA.direccion, ALFA.direccion_larga, ALFA.ticket_lineas, ALFA.ticket_corto, ALFA.sitio_url]);
  assert.equal(m.ctx.document.title, 'Barbería Alfa · Panel'); assert.equal(m.nodos.hdrSub.textContent, 'Sistema de Control · Local 12'); assert.equal(m.nodos.plcTit.textContent, 'Barbería Alfa · Panel');
});

test('an older server, or a shop that never saved its address, keeps the one of config.js; an address left empty is empty', () => {
  const m = montar(); m.ctx.recibirDatosLocal(undefined); assert.equal(m.ctx.BP_CONFIG.nombre, 'Del archivo'); assert.equal(m.guardado.bp_datos_local, null);
  m.ctx.recibirDatosLocal({ ...VACIO, guardado: false }); assert.deepEqual([m.ctx.BP_CONFIG.nombre, m.ctx.BP_CONFIG.direccion], ['Beta', 'Dirección del archivo']);
  m.ctx.recibirDatosLocal({ ...VACIO, guardado: true }); assert.deepEqual([m.ctx.BP_CONFIG.direccion, m.ctx.BP_CONFIG.local, plano(m.ctx.BP_CONFIG.ticketLineas)], ['', '', []]); assert.equal(m.nodos.hdrSub.textContent, 'Sistema de Control');
});

test('the last data received is there without internet; a broken copy does not stop the panel', () => {
  assert.equal(montar({ copia: JSON.stringify(ALFA) }).ctx.BP_CONFIG.direccion, ALFA.direccion);
  assert.equal(montar({ copia: '{roto' }).ctx.BP_CONFIG.nombre, 'Del archivo');
});

test('a shop\'s own config.js and its server give the same texts', () => {
  const ctx = vm.createContext({}); ctx.window = ctx; vm.runInContext(leer('config.js'), ctx); const antes = plano(ctx.BP_CONFIG), m = montar({ config: plano(antes) });
  const [lugar, local, referencia] = antes.direccionLarga.split(' · ');
  m.ctx.recibirDatosLocal({ ...VACIO, guardado: true, nombre: antes.nombre, nombre_corto: antes.nombreCorto, local, donde: antes.nombre + ' · ' + local, direccion: local + ' · ' + lugar, direccion_larga: [lugar, local, referencia].join(' · '),
    ticket_lineas: [lugar + ' · ' + local, referencia + ' · Santiago'], ticket_corto: local + ' · ' + lugar.replace('Galería', 'Gal.'), sitio_url: antes.reservaUrl });
  assert.deepEqual(plano(m.ctx.BP_CONFIG), antes);
});

test('only an admin sees the section, and only when the server has it', async () => {
  for (const [o, v] of [[{ rol: 'encargado' }, 'none'], [{ lectura: [404, {}] }, 'none'], [{}, '']]) {
    const m = montar(o); m.ctx.renderStaffDatosLocal(); await pausa(); assert.equal(m.nodos.admSecDl.style.display, v); assert.equal(m.nodos.admIrDl.style.display, v);
  }
});

test('saving sends every field with the version on screen; a refusal shows the server\'s own words and changes nothing', async () => {
  const m = montar(); m.ctx.renderStaffDatosLocal(); await pausa(); m.ctx.dlGuardar(); await pausa();
  assert.deepEqual(m.enviados, [{ version: 'v1', ...DATOS }]); assert.match(m.avisos[0], /guardados/); assert.equal(m.ctx.BP_CONFIG.nombre, 'Barbería Alfa');
  const n = montar({ respuesta: [409, { ok: false, detalle: 'Alguien cambió estos datos.' }] }); n.ctx.renderStaffDatosLocal(); await pausa(); n.ctx.dlGuardar(); await pausa();
  assert.equal(n.nodos.dlMsg.textContent, 'Alguien cambió estos datos.'); assert.equal(n.ctx.BP_CONFIG.nombre, 'Del archivo');
  const s = montar(); s.nodos.dl_nombre.value = ' '; s.ctx.dlGuardar(); await pausa(); assert.equal(s.enviados.length, 0);
});

test('what the server sends is shown as text', async () => {
  const m = montar({ lectura: [200, { ok: true, datos: { ...DATOS, lugar: '"><img src=x>' }, textos: { ...ALFA, direccion_larga: '<img src=x>' }, version: 'v' }] }); m.ctx.renderStaffDatosLocal(); await pausa();
  assert.ok(!m.nodos.staffDl.innerHTML.includes('<img'));
});

test('the page names no shop by itself', () => { const html = leer('index.html'); assert.ok(!/<(title|h2)[^>]*>Sal[oó]n/.test(html)); assert.ok(!/timeZone:\s*'America/.test(html + leer('evaluacion-individual.js'))); });
