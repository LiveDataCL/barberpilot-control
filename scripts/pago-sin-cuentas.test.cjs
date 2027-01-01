'use strict';
// The transfer page carries no bank account: they come from the business's own server. Run: node --test scripts/pago-sin-cuentas.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const raiz = path.join(__dirname, '..');

test('pago.html has no account number, RUT or mail, and reads them from the server', () => {
  const t = fs.readFileSync(path.join(raiz, 'pago.html'), 'utf8').replace(/<svg.*?<\/svg>/gs, '');   // drawings are numbers too
  assert.match(t, /\/config\/cuentas-pago\/publico/);
  assert.ok(!/\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]\b/.test(t), 'a RUT'); assert.ok(!(t.match(/["'`]\s*\d[\d .-]{6,}\s*["'`]/g) || []).some((x) => x.replace(/\D/g, '').length > 6), 'a long number'); assert.ok(!/[\w.]+@[\w.]+\.\w+/.test(t), 'a mail');
});
