'use strict';
// The logo and the colours on the panel's pages (apariencia.js, apariencia-panel.js), without a browser: the real code with stand-ins and invented shops.
// Run: node --test scripts/apariencia-panel.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const plano = (x) => JSON.parse(JSON.stringify(x));
const R = '/marca/logo/' + 'ab12'.repeat(6) + '.png', DATOS = 'data:image/png;base64,QUJD';
const AZUL = { guardada: true, version: '3', principal: '#102A6B', acento: '#E0A030', panel: { '--brand-primary': '#102A6B', '--brand-accent-on-dark': '#E0A030' }, logo: R };
const TEMA = { logo: 'brand/otro.svg', brand: { '--brand-primary': '#222222', '--brand-accent-on-dark': '#DDDDDD' } };

function montar({ nombre = 'Barbería Alfa', tema, copia = null, diseno = 'v2', falla = false } = {}) {
  const estilo = {}, pedidos = [], guardado = { bp_apariencia: copia && JSON.stringify(copia) }, hdr = { textContent: '' }, oyentes = {};
  const ctx = vm.createContext({
    BP_CONFIG: { nombre, apiUrl: 'http://api.invalid', ...(tema ? { tema } : {}) }, BP_DISENO: { estado: diseno }, encodeURIComponent, setTimeout, Promise,
    document: { documentElement: { style: { setProperty: (k, v) => { estilo[k] = v; } } }, querySelectorAll: () => [hdr], readyState: 'complete', addEventListener() {} },
    localStorage: { getItem: (k) => guardado[k] || null, setItem: (k, v) => { guardado[k] = v; }, removeItem: (k) => { delete guardado[k]; } }, addEventListener: (e, f) => { oyentes[e] = f; },
    FileReader: class { readAsDataURL() { this.result = DATOS; this.onload(); } }, fetch: async (u) => { pedidos.push(u); if (falla) throw new TypeError('x'); return { ok: true, blob: async () => ({}) }; },
  });
  ctx.window = ctx; vm.runInContext(leer('apariencia.js'), ctx);
  return { ctx, estilo, pedidos, guardado, hdr, oyentes, A: ctx.Apariencia };
}
const pausa = () => new Promise((r) => setTimeout(r, 5));

test('nothing saved: config.js stays as it is; without a logo there either, the initials', () => {
  for (const a of [undefined, null, { guardada: false, panel: AZUL.panel, logo: null }, { guardada: 'sí' }]) {
    const m = montar({ tema: TEMA }); m.A.recibir(a); assert.deepEqual(m.estilo, {}); assert.deepEqual(plano(m.ctx.BP_CONFIG.tema), TEMA); assert.equal(m.hdr.textContent, 'BA');
  }
  const m = montar(); assert.match(decodeURIComponent(m.estilo['--ds-logo']), />BA<\/text>/); assert.ok(!('tema' in m.ctx.BP_CONFIG));
});

test('what was saved is applied, kept in the browser and ready before the new design starts', async () => {
  const m = montar({ tema: TEMA }); m.A.recibir(AZUL); await pausa();
  assert.equal(m.estilo['--brand-primary'], '#102A6B'); assert.equal(m.estilo['--ds-logo'], `url("${DATOS}")`); assert.deepEqual(m.pedidos, ['http://api.invalid' + R]);
  m.A.recibir(AZUL); await pausa(); assert.equal(m.pedidos.length, 1);   // the same image is not asked for again
  const n = montar({ tema: TEMA, copia: JSON.parse(m.guardado.bp_apariencia), falla: true }); assert.equal(n.ctx.BP_CONFIG.tema.brand['--brand-primary'], '#102A6B'); assert.equal(n.estilo['--ds-logo'], `url("${DATOS}")`);
  n.A.recibir({ ...AZUL, version: '4', logo: null }); assert.match(decodeURIComponent(n.estilo['--ds-logo']), />BA<.*|fill="#E0A030"/);
  n.A.recibir({ guardada: false, panel: {}, logo: null }); assert.ok(!n.guardado.bp_apariencia);
});

test('an image that does not arrive leaves what was there', async () => {
  const m = montar({ tema: TEMA, falla: true }); m.A.recibir(AZUL); await pausa(); assert.ok(!('--ds-logo' in m.estilo)); assert.equal(m.estilo['--brand-primary'], '#102A6B');
});

test('only colours and the server\'s own images get in', async () => {
  for (const panel of [{ '--brand-primary': 'url(http://x)' }, { '--brand-primary': '#102A6B', '--otra': '#102A6B' }, { '--brand-accent-ui': '#102A6B' }, null]) { const m = montar(); const antes = plano(m.estilo); m.A.recibir({ ...AZUL, panel }); assert.deepEqual(m.estilo, antes); }
  const m = montar(); m.A.recibir({ ...AZUL, logo: 'https://otro.test/x.png', logo_datos: '"),url(http://x' }); await pausa(); assert.equal(m.pedidos.length, 0); assert.match(m.estilo['--ds-logo'], /^url\("data:image\/svg/);
  const x = montar({ nombre: '<img> "&Beta' }); assert.ok(!/<img|"&/.test(decodeURIComponent(x.estilo['--ds-logo']).replace(/<\/?(svg|text)[^>]*>/g, '')));
});

test('the classic design only gets the initials; the agenda in its frame follows the panel', async () => {
  const c = montar({ tema: TEMA, diseno: 'clasico' }); c.A.recibir(AZUL); await pausa(); assert.deepEqual(c.estilo, {}); assert.equal(c.hdr.textContent, 'BA');
  const m = montar(); m.guardado.bp_apariencia = JSON.stringify({ ...AZUL, logo_datos: DATOS }); m.oyentes.storage({ key: 'bp_apariencia' }); assert.equal(m.estilo['--brand-primary'], '#102A6B');
});

test('the pages load it between config.js and the design, and no page writes a shop\'s initials', () => {
  for (const p of ['index.html', 'agenda-admin.html']) assert.match(leer(p), /<script src="config\.js"><\/script>\s*<script src="datos-local\.js"><\/script>\s*<script src="apariencia\.js"><\/script>\s*<script src="diseno-v2\.js"><\/script>/);
  for (const p of ['index.html', 'agenda-admin.html', 'dashboard_kpis_barberia.html']) { assert.match(leer(p), /src="apariencia\.js"/); assert.doesNotMatch(leer(p), /class="hdr-logo"[^>]*>[A-Z]/); }
  for (const f of ['apariencia.js', 'apariencia-panel.js']) assert.doesNotMatch(leer(f), /0E3B2E|C98A4B|salonmen|Sal[oó]n Men/i);
});
