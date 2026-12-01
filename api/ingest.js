// MisGastos — función serverless de ingreso automático.
// El atajo de iOS (al recibir una notificación del banco) hace POST aquí con:
//   token  → identifica al usuario (mapeado en Firestore: ingest_tokens/{token})
//   texto  → el texto de la notificación del banco
// La función parsea monto + comercio y escribe el gasto directo en la cuenta del
// usuario (users/{uid}/transactions_credit), que la PWA muestra en tiempo real.
//
// Variables de entorno requeridas (configúralas en Vercel):
//   FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
// (vienen del archivo de service account de Firebase; ver README).

import admin from 'firebase-admin';

// Inicializa Firebase Admin una sola vez (se reutiliza entre invocaciones).
function getDb() {
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        // En Vercel la private key se guarda con los saltos de línea escapados.
        privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
      }),
    });
  }
  return admin.firestore();
}

// Extrae monto, comercio, banco (con alias) y tipo (crédito/débito) del texto de
// la notificación. Soporta varios bancos; cada uno nombra las cosas distinto:
//   Santander (detallada): "...en COMERCIO, el DD-MM-AAAA..."
//   Falabella: "Compraste $MONTO en COMERCIO Con tu CMR Mastercard ... en 3420"
//     (ojo: el texto NO dice "Falabella", se detecta por "CMR").
//   Cencosud Scotiabank: "Aprobamos tu compra / Realizaste una compra por CLP 6,511
//     en JUMBO NUNOA el 30/11/26 con tu tarjeta terminada en 1214"
//     (el texto NO dice "Cencosud"; monto con coma de miles estilo EE.UU.).

// Monto + moneda. "$12.345" (Santander/Falabella), "CLP 6,511" (Cencosud), "USD 12.50".
// Regla: si el último separador va seguido de 1–2 dígitos es decimal; si va seguido
// de 3 es separador de miles (da igual si es punto o coma). CLP se redondea a entero.
function parseMonto(texto) {
  const m = texto.match(/\b(CLP|USD|US\$)\s*([\d][\d.,]*)/i) || texto.match(/(\$)\s?([\d][\d.,]*)/);
  if (!m) return null;
  const currency = /usd|us\$/i.test(m[1]) ? 'USD' : 'CLP';
  const s = m[2].replace(/[.,]+$/, '');
  const dec = s.match(/[.,](\d{1,2})$/);
  const entero = (dec ? s.slice(0, -dec[0].length) : s).replace(/[.,]/g, '');
  let amount = parseFloat(entero + (dec ? '.' + dec[1] : '')) || 0;
  if (currency === 'CLP') amount = Math.round(amount);
  return { amount, currency };
}

function parseNotif(texto) {
  texto = String(texto || '');
  const pm = parseMonto(texto);
  if (!pm) return { error: 'sin monto' };
  const { amount, currency } = pm;
  if (amount <= 0) return { error: 'monto 0' };

  // Últimos 4 dígitos de la tarjeta ("terminada en 1214"): permiten elegir la
  // tarjeta exacta si el usuario los anotó en el número de la tarjeta.
  const l4 = texto.match(/terminada\s+en\s*(\d{4})/i);
  const last4 = l4 ? l4[1] : '';

  // Banco + alias para calzar la tarjeta/cuenta del usuario.
  // "Compraste $X en ..." es el fraseo propio de Falabella (Santander usa "Compra
  // por", BCI "Realizaste una compra"), así que sirve de respaldo cuando el atajo
  // manda solo el título truncado, sin el "CMR" del cuerpo.
  // Cencosud se reconoce por "Aprobamos tu compra" / "compra por CLP|USD".
  const esCencosud = /cencosud/i.test(texto)
    || (!/santander/i.test(texto) && /aprobamos tu compra|compra por\s+(?:clp|usd)/i.test(texto));
  const esFalabella = !esCencosud && /\bcmr\b|falabella|\bcompraste\b/i.test(texto);
  let banco = 'Santander';
  let aliases = ['santander'];
  if (esCencosud) {
    banco = 'Cencosud';
    aliases = ['cencosud', 'scotia'];
  } else if (esFalabella) {
    banco = 'Falabella';
    aliases = ['falabella', 'cmr'];
  } else {
    const mb = texto.match(/santander|bci|banco de chile|banco chile|scotia|ita[uú]|security|bice|estado|ripley|cencosud/i);
    if (mb) { banco = mb[0]; aliases = [mb[0].toLowerCase()]; }
  }

  let desc = '';
  if (esCencosud) {
    // "...compra por CLP 6,511 en COMERCIO el 30/11/26 con tu tarjeta..."
    const c = texto.match(/compra\s+por\s+(?:CLP|USD|US\$|\$)\s*[\d.,]+\s+en\s+(.+?)(?:\s+el\s+\d|\s+con\s+tu\b|[.\n]|$)/i);
    if (c && c[1]) desc = c[1];
  }
  if (!desc && esFalabella) {
    // "Compraste $MONTO en COMERCIO Con tu CMR..." — el comercio va tras el 1er "en"
    // y termina en "Con tu" / "Si no" / punto / fin de línea.
    const f = texto.match(/\ben\s+(.+?)(?:\s+con\s+tu\b|\s+si\s+no\b|[.\n]|$)/i);
    if (f && f[1]) desc = f[1];
  }
  if (!desc) {
    // Santander detallada: "...en COMERCIO, el DD-MM-AAAA..."
    const det = texto.match(/.*\ben\s+(.+?),?\s*el\s+\d/i);
    if (det && det[1]) desc = det[1];
  }
  if (!desc) {
    desc = texto
      .replace(/Banco Santander Chile/ig, ' ')
      .replace(/Santander/ig, ' ')
      .replace(/Notificaci[oó]n de/ig, ' ')
      .replace(/\$\s?[\d][\d.]*/g, ' ');
  }
  desc = String(desc)
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^0-9A-Za-zÁÉÍÓÚÑáéíóúñ]+/, '')
    .replace(/[^0-9A-Za-zÁÉÍÓÚÑáéíóúñ)]+$/, '')
    .trim() || 'Gasto';

  // Tipo: CMR Mastercard = crédito; débito solo si el texto lo dice explícito.
  const tipo = /d[eé]bito|cuenta\s*corriente|cuentafalabella/i.test(texto) ? 'debito' : 'credito';

  return { amount, currency, desc, banco, aliases, tipo, last4 };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  try {
    const body = req.body || {};
    const token = String(body.token || '').trim();
    const texto = body.texto || body.text || '';
    if (!token) return res.status(400).json({ ok: false, error: 'sin token' });

    const db = getDb();

    // token → uid
    const tokSnap = await db.collection('ingest_tokens').doc(token).get();
    if (!tokSnap.exists) return res.status(401).json({ ok: false, error: 'token inválido' });
    const uid = tokSnap.data().uid;
    if (!uid) return res.status(401).json({ ok: false, error: 'token sin uid' });

    const parsed = parseNotif(texto);
    if (parsed.error) return res.status(200).json({ ok: false, error: parsed.error, texto });

    const esDebito = parsed.tipo === 'debito';
    const colName = esDebito ? 'transactions_debit' : 'transactions_credit';
    const idField = esDebito ? 'bank' : 'cardId'; // débito usa "bank", crédito "cardId"
    const aliases = (parsed.aliases && parsed.aliases.length) ? parsed.aliases : [parsed.banco.toLowerCase()];

    // Elegir la tarjeta/cuenta del usuario que calce con el banco detectado.
    let accountId = esDebito ? 'bci' : 'santander';
    try {
      const st = await db.doc(`users/${uid}/settings/main`).get();
      const data = st.exists ? st.data() : {};
      const list = esDebito
        ? (Array.isArray(data.debits) ? data.debits : [])
        : (Array.isArray(data.cards) ? data.cards.filter(c => (c.tipo || 'credito') === 'credito') : []);
      // 1º la tarjeta cuyo número contenga los últimos 4 dígitos; 2º por banco/alias.
      const porDigitos = parsed.last4
        ? list.find(c => String(c.num || '').replace(/\D/g, '').endsWith(parsed.last4))
        : null;
      const match = porDigitos || list.find(c => {
        const b = (c.bank || '').toLowerCase();
        if (!b) return false;
        return aliases.some(a => b.includes(a) || a.includes(b));
      });
      if (match) accountId = match.id;
      else if (list[0]) accountId = list[0].id;
    } catch (e) { /* usa el fallback */ }

    // Anti-duplicado: misma tarjeta/cuenta + mismo monto en los últimos 60 segundos
    // (algunos bancos mandan dos notificaciones por compra).
    const col = db.collection(`users/${uid}/${colName}`);
    const ahora = Date.now();
    const recent = await col.where('amount', '==', parsed.amount).limit(10).get();
    let dup = false;
    recent.forEach(d => {
      const t = d.data();
      if (t[idField] === accountId && t.date) {
        const dt = new Date(t.date).getTime();
        if (!isNaN(dt) && Math.abs(ahora - dt) < 60000) dup = true;
      }
    });
    if (dup) return res.status(200).json({ ok: true, dup: true, amount: parsed.amount });

    const id = 'push_' + ahora + '_' + Math.floor(Math.random() * 1000);
    const doc = {
      id, amount: parsed.amount, desc: parsed.desc,
      currency: parsed.currency || 'CLP', date: new Date().toISOString(), source: 'push', catId: '',
    };
    doc[idField] = accountId;
    if (!esDebito) doc.cuotas = 1; // crédito guarda cuotas (débito no)
    await col.doc(id).set(doc);

    return res.status(200).json({ ok: true, amount: parsed.amount, desc: parsed.desc, tipo: parsed.tipo, banco: parsed.banco, account: accountId });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String((err && err.message) || err) });
  }
}
