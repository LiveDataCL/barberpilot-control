'use strict';
// Cuentas para transferencias (cuentas-pago-panel.js), without a browser: the real code with stand-ins and invented accounts.
// Run: node --test scripts/cuentas-pago-panel.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const plano = (x) => JSON.parse(JSON.stringify(x));
const TEXTO = 'Banco: Banco Prueba\nTipo de cuenta: Corriente\nRUT: 11.111.111-1\nN° de cuenta: 000111222\nNombre: Titular Inventado';
const CUENTA = { nombre: 'Titular Inventado', datos: [{ k: 'Banco', v: 'Banco Prueba' }, { k: 'Tipo de cuenta', v: 'Corriente' }, { k: 'RUT', v: '11.111.111-1' }, { k: 'N° de cuenta', v: '000111222' }] };

function montar({ textos = [], clave = 'x', visible = true, rol = 'admin', lectura = [200, { ok: true, visible: false, cuentas: [], version: 'v1' }], respuesta = [200, { ok: true, visible: true, cuentas: [CUENTA], version: 'v2' }] } = {}) {
  const enviados = [], avisos = [], nodos = { staffCp: { innerHTML: '' }, admSecCp: { style: {} }, admIrCp: { style: {} }, cpMsg: {}, cpOk: {}, cpClave: { value: clave }, cpVisible: { checked: visible } };
  const ctx = vm.createContext({
    document: { getElementById: (id) => nodos[id], querySelectorAll: () => textos.map((value) => ({ value })) }, API_URL: 'http://api.invalid', _panelRole: rol,
    toast: (t) => avisos.push(t), getAuthHeaders: () => ({}), getJsonAuthHeaders: () => ({}), sesionDatos: () => null, sesionToken: () => '', _staffSeccionError: () => avisos.push('error de sección'),
    fetch: async (url, o = {}) => { const [status, body] = o.method ? (enviados.push(JSON.parse(o.body)), respuesta) : lectura; return { ok: status < 400, status, json: async () => body }; },
  });
  vm.runInContext(leer('texto-seguro.js') + leer('cuentas-pago-panel.js'), ctx);
  return { ctx, enviados, avisos, nodos };
}
const pausa = () => new Promise((r) => setTimeout(r, 5));

test('the text that the page copies goes in as an account and comes out the same', () => {
  const { ctx } = montar();
  assert.deepEqual(plano(ctx.cpLeer(TEXTO, 1)), { cuenta: CUENTA });
  assert.equal(ctx.cpTexto(CUENTA), TEXTO);
  for (const [t, m] of [['Banco Prueba', /Cuenta 2: no se entiende/], ['Banco: X', /falta la línea Nombre/], ['Nombre: X', /faltan el banco/], ['', /falta la línea Nombre/]]) assert.match(ctx.cpLeer(t, 2).error, m);
});

test('only an admin sees the section, and only when the server has it', async () => {
  for (const [o, v] of [[{ rol: 'encargado' }, 'none'], [{ lectura: [404, {}] }, 'none'], [{}, '']]) {
    const m = montar(o); m.ctx.renderStaffCuentasPago(); await pausa(); assert.equal(m.nodos.admSecCp.style.display, v); assert.equal(m.nodos.admIrCp.style.display, v);
  }
});

test('saving sends the accounts, the password and the version on screen; the password leaves the form', async () => {
  const m = montar({ textos: [TEXTO] }); m.ctx.renderStaffCuentasPago(); await pausa(); m.ctx.cpGuardar(); await pausa();
  assert.deepEqual(m.enviados, [{ visible: true, cuentas: [CUENTA], password: 'x', version: 'v1' }]);
  assert.equal(m.nodos.cpClave.value, ''); assert.match(m.avisos[0], /ya se ven/); assert.match(m.nodos.staffCp.innerHTML, /000111222/);
});

test('an unreadable account or no password sends nothing; a refusal shows the server\'s own words', async () => {
  for (const o of [{ textos: ['hola'] }, { textos: [TEXTO], clave: '' }]) { const m = montar(o); m.ctx.cpGuardar(); await pausa(); assert.equal(m.enviados.length, 0); assert.ok(m.nodos.cpMsg.textContent); }
  const m = montar({ textos: [TEXTO], respuesta: [401, { ok: false, detalle: 'Contraseña incorrecta. No se guardó nada.' }] }); m.ctx.cpGuardar(); await pausa();
  assert.equal(m.nodos.cpMsg.textContent, 'Contraseña incorrecta. No se guardó nada.'); assert.equal(m.avisos.length, 0);
});

test('what the server sends is shown as text', async () => {
  const m = montar({ lectura: [200, { ok: true, visible: true, cuentas: [{ nombre: '</textarea><img src=x>', datos: [{ k: 'Banco', v: 'x' }] }], version: null }] }); m.ctx.renderStaffCuentasPago(); await pausa();
  assert.ok(!m.nodos.staffCp.innerHTML.includes('<img'));
});
