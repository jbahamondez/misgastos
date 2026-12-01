// Prueba del lector de notificaciones de api/ingest.js (sin Firebase).
// Uso:  node tests/ingest/parse.test.mjs
// Copia ingest.js a un temporal sin el import de firebase-admin y exporta parseNotif.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = readFileSync(join(raiz, 'api', 'ingest.js'), 'utf8')
  .split('\n').filter(l => !/^import admin/.test(l)).join('\n') + '\nexport { parseNotif };\n';
const tmp = join(mkdtempSync(join(tmpdir(), 'ingest-')), 'ingest.mjs');
writeFileSync(tmp, src);
const { parseNotif } = await import(pathToFileURL(tmp).href);
const casos = [
  ['Cencosud título+cuerpo', '✅ Aprobamos tu compra\nRealizaste una compra por CLP 6,511 en JUMBO NUNOA el 30/11/26 con tu tarjeta terminada en 1214',
    {amount:6511,currency:'CLP',desc:'JUMBO NUNOA',banco:'Cencosud',last4:'1214',tipo:'credito'}],
  ['Cencosud solo cuerpo', 'Realizaste una compra por CLP 6,511 en JUMBO NUNOA el 30/11/26 con tu tarjeta terminada en 1214',
    {amount:6511,banco:'Cencosud',desc:'JUMBO NUNOA'}],
  ['Cencosud monto grande', 'Aprobamos tu compra Realizaste una compra por CLP 1,234,567 en PARIS COSTANERA el 01/12/26 con tu tarjeta terminada en 1214',
    {amount:1234567,desc:'PARIS COSTANERA'}],
  ['Cencosud USD', 'Aprobamos tu compra Realizaste una compra por USD 12.50 en AMAZON MKTPL el 01/12/26 con tu tarjeta terminada en 1214',
    {amount:12.5,currency:'USD',desc:'AMAZON MKTPL',banco:'Cencosud'}],
  ['Falabella (no debe cambiar)', 'Compraste $2.890 en JUMBO COSTANERA Con tu CMR Mastercard Elite terminada en 3420',
    {amount:2890,currency:'CLP',banco:'Falabella',desc:'JUMBO COSTANERA',last4:'3420'}],
  ['Santander (no debe cambiar)', 'Banco Santander Chile: Compra por $12.345 en LIDER EXPRESS, el 30-11-2026 a las 14:22',
    {amount:12345,currency:'CLP',banco:'Santander',desc:'LIDER EXPRESS'}],
  ['Santander USD no es Cencosud', 'Santander: compra por USD 10,50 en NETFLIX, el 30-11-2026',
    {amount:10.5,currency:'USD',banco:'Santander'}],
];
let fallos = 0;
for (const [n, t, esp] of casos) {
  const r = parseNotif(t);
  const bad = Object.entries(esp).filter(([k, v]) => r[k] !== v);
  console.log((bad.length ? 'FALLA ' : 'OK    ') + n + (bad.length ? '  -> ' + JSON.stringify(r) : ''));
  fallos += bad.length ? 1 : 0;
}
console.log('FALLOS:', fallos); process.exit(fallos);
