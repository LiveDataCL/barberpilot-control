'use strict';
// Feriados y cierres (dias-no-laborables-panel.js) and the block removal of the Agenda (agenda-admin.html), without a browser: the real code with stand-ins.
// Run: node --test scripts/dias-no-laborables-panel.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const leer = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pausa = () => new Promise((r) => setTimeout(r, 5));

function montar({ respuestas = [], acepta = () => true, campos = {} } = {}) {
  const enviados = [], preguntas = [], avisos = [];
  const nodos = { staffDnl: { innerHTML: '' }, admSecDnl: { style: {} }, admIrDnl: { style: {} } };
  for (const k in campos) nodos[k] = { value: campos[k] };
  const ctx = vm.createContext({
    document: { getElementById: (id) => nodos[id] || null }, API_URL: 'http://api.invalid', _panelRole: 'admin', escHtml: esc, toast: (t) => avisos.push(t),
    confirm: (t) => { preguntas.push(t); return acepta(t); }, getAuthHeaders: () => ({}), getJsonAuthHeaders: () => ({}), _staffSeccionError: () => { avisos.push('error de sección'); },
    BB: [{ id: 'b1', nombre: 'Barbero Uno' }], find: (a, id) => a.find((x) => x.id === id) || null,
    fetch: async (url, o = {}) => {
      if (!o.method) return { ok: true, status: 200, json: async () => ({ ok: true, activo: true, hoy: '2027-01-04', desde: '2026-12-01', dias: [] }) };
      enviados.push({ url: url.replace('http://api.invalid/api/v2/dias-no-laborables', ''), ...JSON.parse(o.body) });
      const [status, body] = respuestas.shift(); return { ok: status < 400, status, json: async () => body };
    },
  });
  vm.runInContext(leer('dias-no-laborables-panel.js'), ctx);
  return { ctx, enviados, preguntas, avisos, nodos };
}
const plano = (x) => JSON.parse(JSON.stringify(x));

test('a pasted list: both date formats, blank lines, and the number of the line that cannot be read', () => {
  const { ctx } = montar();
  assert.deepEqual(plano(ctx.dnlLeerLista('21/05/2027 Glorias Navales\n\n2027-06-21: Pueblos Indígenas\n1-11-2027, Todos los Santos')).dias, [
    { fecha: '2027-05-21', tipo: 'feriado', motivo: 'Glorias Navales' }, { fecha: '2027-06-21', tipo: 'feriado', motivo: 'Pueblos Indígenas' }, { fecha: '2027-11-01', tipo: 'feriado', motivo: 'Todos los Santos' }]);
  assert.match(ctx.dnlLeerLista('21/05/2027 Uno\nviernes santo').error, /línea 2/);
  assert.ok(ctx.dnlLeerLista(' \n').error);
});
test('the list of days: text is escaped, an irrenunciable day has no button, an open holiday says so, off shows no form', () => {
  const { ctx } = montar(), dias = [{ fecha: '2026-12-25', motivo: 'Navidad', tipo: 'feriado', irrenunciable: true, cerrado: true }, { fecha: '2027-01-09', motivo: '<img src=x>', tipo: 'cierre', creado_por: '<b>', cerrado: true }, { fecha: '2027-03-26', motivo: 'Viernes Santo', tipo: 'feriado', cerrado: false }];
  const h = ctx.dnlHtml({ activo: true, hoy: '2027-01-04', desde: '2026-12-01', dias });
  assert.ok(!h.includes('<img') && !h.includes('<b>'));
  assert.equal((h.match(/>Reabrir</g) || []).length, 1);
  assert.ok(h.includes('Irrenunciable') && h.includes('Marcado como abierto') && h.includes('sábado 09/01/2027'));
  const off = ctx.dnlHtml({ activo: false, hoy: '2027-01-04', desde: '2026-12-01', dias });
  assert.ok(!off.includes('dnlFecha') && !off.includes('>Reabrir<') && off.includes('siguen contando'));
});
const AVISO = { ok: false, error: 'requiere_confirmacion', avisos: [{ fecha: '2027-01-02', pasado: true, reservas: [{ hora: '11:00', bid: 'b1', cliente: 'Cliente QA' }], marcas: 0, ventas: 0 }] };
const CAMPOS = { dnlFecha: '2027-01-02', dnlMotivo: 'No abrimos', dnlTipo: 'cierre' };
test('a past day: shows what the server found and saves only after the second yes', async () => {
  const m = montar({ campos: CAMPOS, respuestas: [[409, AVISO], [200, { ok: true, guardados: ['2027-01-02'], ya_estaban: [] }]] });
  m.ctx.dnlGuardarUno(); await pausa();
  assert.equal(m.preguntas.length, 2);
  assert.match(m.preguntas[1], /Ya pasó/); assert.match(m.preguntas[1], /11:00 Cliente QA con Barbero Uno/);
  assert.deepEqual(m.enviados.map((e) => e.confirmar), [undefined, true]);
  assert.deepEqual(m.avisos, ['Cerrado: sábado 02/01/2027']);
});
test('saying no at the second question sends nothing more, and another try works', async () => {
  let n = 0; const m = montar({ campos: CAMPOS, respuestas: [[409, AVISO], [422, { ok: false, error: 'x', detalle: 'Detalle del servidor' }]], acepta: () => ++n !== 2 });
  m.ctx.dnlGuardarUno(); await pausa(); assert.equal(m.enviados.length, 1); assert.deepEqual(m.avisos, []);
  m.ctx.dnlGuardarUno(); await pausa(); assert.equal(m.enviados.length, 2); assert.deepEqual(m.avisos, ['Detalle del servidor']);
});

// The Agenda page: its real functions, cut from the file.
function agenda({ acepta = true, status = 200 } = {}) {
  const s = leer('agenda-admin.html'), i = s.indexOf('// Who and when, for the questions'), f = s.indexOf('async function deleteBlkEntry');
  const llamadas = [], preguntas = [], avisos = [];
  const ctx = vm.createContext({ B_MAP: { b5: 'Barbero Cinco' }, DAYS: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'], MONS: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    API: 'http://api.invalid', agendaHeaders: () => ({}), _svcBlkMap: { 11: { id: 11, bid: 'b5', fecha: '2026-12-31T00:00:00.000Z', hora_inicio: '10:00:00', hora_fin: '20:00:00' } },
    confirm: (t) => { preguntas.push(t); return acepta; }, showToast: (t) => avisos.push(t), refresh: () => avisos.push('refresca'), fetch: async (u, o) => { llamadas.push(o.method + ' ' + u); return { ok: status < 400, status }; } });
  vm.runInContext(s.slice(i, f), ctx);
  return { ctx, llamadas, preguntas, avisos };
}
test('removing a block names the barber, the date and the hours, and removes only that one', async () => {
  const a = agenda(); await a.ctx.quitarBloqueo(11);
  assert.match(a.preguntas[0], /Barbero Cinco\nJueves 31 de diciembre de 2026\n10:00 a 20:00/);
  assert.deepEqual(a.llamadas, ['DELETE http://api.invalid/blocked-slots/11']); assert.deepEqual(a.avisos, ['Bloqueo quitado', 'refresca']);
  const no = agenda({ acepta: false }); await no.ctx.quitarBloqueo(11); assert.deepEqual(no.llamadas, []);
  const mal = agenda({ status: 500 }); await mal.ctx.quitarBloqueo(11); assert.match(mal.avisos[0], /No se quitó/);
});
