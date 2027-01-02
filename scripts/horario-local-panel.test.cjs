'use strict';
// Horario del local (horario-local-panel.js) and the hours by date of the agenda, without a browser: the real code with stand-ins and an invented shop.
// Run: node --test scripts/horario-local-panel.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const plano = (x) => JSON.parse(JSON.stringify(x));
const dia = (d, a, c) => ({ dia: d, abierto: !!a, apertura: a || null, cierre: c || null });
const SEMANA = [dia(0), ...[1, 2, 3, 4, 5].map((d) => dia(d, '09:00', '19:00')), dia(6, '10:00', '14:00')];
const ESTADO = { ok: true, hoy: '2027-02-20', minimo: '2027-02-21', vigente: { desde: null, dias: SEMANA }, programados: [] };
const LUNES = { desde: '2027-03-01', dias: [SEMANA[0], dia(1), ...SEMANA.slice(2)] };

function montar({ rol = 'admin', lectura = [200, ESTADO], respuestas = [], confirma = true } = {}) {
  const enviados = [], avisos = [], nodos = {};
  const ids = ['staffHl', 'admSecHl', 'admIrHl', 'hlMsg', 'hlOk', 'hl_desde']; for (let d = 0; d < 7; d++) ids.push('hl_ab_' + d, 'hl_de_' + d, 'hl_a_' + d);
  for (const id of ids) nodos[id] = { style: {}, value: '', textContent: '', checked: false };
  const ctx = vm.createContext({
    document: { getElementById: (id) => nodos[id] }, API_URL: 'http://api.invalid', _panelRole: rol, confirm: () => confirma,
    toast: (t) => avisos.push(t), getAuthHeaders: () => ({}), getJsonAuthHeaders: () => ({}), _staffSeccionError: () => avisos.push('error de sección'),
    fetch: async (url, o = {}) => { if (o.method) enviados.push([o.method, url.replace('http://api.invalid', ''), o.body ? JSON.parse(o.body) : null]); const [status, body] = o.method ? respuestas.shift() : lectura; return { ok: status < 400, status, json: async () => body }; },
  });
  ctx.window = ctx; vm.runInContext(leer('texto-seguro.js') + leer('horario-local-panel.js'), ctx);
  const llenar = (desde, dias) => { nodos.hl_desde.value = desde; for (const d of dias) { nodos['hl_ab_' + d.dia].checked = d.abierto; nodos['hl_de_' + d.dia].value = d.apertura || ''; nodos['hl_a_' + d.dia].value = d.cierre || ''; } };
  return { ctx, enviados, avisos, nodos, llenar };
}
const pausa = () => new Promise((r) => setTimeout(r, 5));
const abrir = async (o) => { const m = montar(o); m.ctx.renderStaffHorarioLocal(); await pausa(); return m; };

test('only for the admin, and hidden while the server does not have it', async () => {
  for (const [o, v] of [[{}, ''], [{ rol: 'encargado' }, 'none'], [{ lectura: [404, {}] }, 'none']]) { const m = await abrir(o); assert.equal(m.nodos.admSecHl.style.display, v); assert.equal(m.nodos.admIrHl.style.display, v); }
  assert.deepEqual((await abrir({ lectura: [500, { ok: false }] })).avisos, ['error de sección']);
});

test('it shows the hours of today and every scheduled change', async () => {
  const h = (await abrir({ lectura: [200, { ...ESTADO, programados: [LUNES] }] })).nodos.staffHl.innerHTML;
  assert.match(h, /Lunes: 09:00 a 19:00/); assert.match(h, /Domingo: cerrado/); assert.match(h, /Desde el lunes 1 de marzo de 2027/); assert.match(h, /Lunes: cerrado/); assert.match(h, /min="2027-02-21"/);
});

test('incomplete or upside-down hours are not sent', async () => {
  const m = await abrir(); m.llenar('', SEMANA); m.ctx.hlGuardar(false); assert.match(m.nodos.hlMsg.textContent, /desde qué día/);
  m.llenar('2027-03-01', SEMANA.map((d) => (d.dia === 3 ? dia(3, '19:00', '09:00') : d))); m.ctx.hlGuardar(false); assert.match(m.nodos.hlMsg.textContent, /horas del miércoles/);
  assert.equal(m.enviados.length, 0);
});

test('with bookings outside the new hours it asks, and the second press sends the same change', async () => {
  const m = await abrir({ respuestas: [[409, { ok: false, error: 'requiere_confirmacion', reservas: [{ fecha: '2027-03-01', hora: '12:00', cliente: '<img src=x>' }] }], [200, { ...ESTADO, programados: [LUNES] }]] });
  m.llenar('2027-03-01', LUNES.dias); m.ctx.hlGuardar(false); await pausa();
  assert.match(m.nodos.hlMsg.innerHTML, /Una reserva queda/); assert.ok(!m.nodos.hlMsg.innerHTML.includes('<img')); assert.equal(m.avisos.length, 0);
  m.nodos.hl_desde.value = '2027-05-05';   // changed on screen after the question: what was asked about is what is sent
  m.ctx.hlGuardar(true); await pausa();
  assert.equal(m.enviados[0][2].confirmar, undefined); assert.deepEqual(m.enviados[1][2], { ...m.enviados[0][2], confirmar: true }); assert.deepEqual(m.enviados[1][2].dias[1], { dia: 1, abierto: false });
  assert.deepEqual(m.avisos, ['El cambio quedó programado']);
});

test('a refusal is shown as the server words it; taking a change away asks first', async () => {
  const m = await abrir({ respuestas: [[422, { ok: false, error: 'sin_cambios', detalle: 'Ese horario es igual al que ya rige.' }]] });
  m.llenar('2027-03-01', SEMANA); m.ctx.hlGuardar(false); await pausa(); assert.equal(m.nodos.hlMsg.textContent, 'Ese horario es igual al que ya rige.');
  const n = await abrir({ confirma: false }); n.ctx.hlQuitar('2027-03-01'); await pausa(); assert.equal(n.enviados.length, 0);
  const s = await abrir({ respuestas: [[200, ESTADO]] }); s.ctx.hlQuitar('2027-03-01'); await pausa(); assert.deepEqual(s.enviados[0], ['DELETE', '/api/v2/horario-local/2027-03-01', null]);
});

test('the agenda uses the hours of each date', () => {
  const a = leer('agenda-admin.html'), i = a.indexOf('let SCHED = {};'), j = a.indexOf('const DAYS'), ctx = vm.createContext({});
  const linea = (n) => a.slice(a.indexOf(n), a.indexOf('\n', a.indexOf(n)));
  vm.runInContext(a.slice(i, j) + linea('const fmtD') + '\n' + linea('const sched') + '\n' + linea('const addD') + '\n' + linea('function weekDays') + '\nvar semana=(y,m,d)=>weekDays(new Date(y,m-1,d)).length, usar=aplicarHorarioLocal, de=(y,m,d)=>sched(new Date(y,m-1,d));', ctx);
  const H = { 0: null, 1: { open: '09:00', close: '19:00' } };
  ctx.usar(H); assert.deepEqual(plano(ctx.de(2027, 3, 1)), { o: '09:00', c: '19:00' }, 'an older server sends no changes'); assert.equal(ctx.de(2027, 3, 7), null);
  ctx.usar(H, [{ desde: '2027-03-01', dias: { 0: { open: '11:00', close: '15:00' }, 1: null } }]);
  assert.deepEqual(plano(ctx.de(2027, 2, 22)), { o: '09:00', c: '19:00' }); assert.equal(ctx.de(2027, 3, 1), null); assert.deepEqual(plano(ctx.de(2027, 3, 7)), { o: '11:00', c: '15:00' });
  assert.deepEqual([ctx.semana(2027, 2, 22), ctx.semana(2027, 3, 1)], [6, 7], 'Sunday shows in the week in which it opens');
});
