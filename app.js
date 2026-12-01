'use strict';

// Tarjetas/cuentas del usuario. Antes era un objeto fijo; ahora se construye
// desde los datos del usuario (localStorage 'misgastos_cards', sincronizado),
// para que cada persona configure las suyas. DEFAULT_CARDS es solo la semilla
// inicial (las de este dispositivo) para no perder nada en la migración.
// Ejemplos genéricos (sin datos personales). Solo se usan como semilla histórica
// de migración; los usuarios nuevos parten sin tarjetas y las crean en el
// onboarding, y el usuario original ya tiene las suyas guardadas en la nube.
const DEFAULT_CARDS = [
  {id:'bci',      bank:'BCI',                num:'****',color:'#e63329',limitCLP:1000000,limitUSD:0,emoji:'🔴',tipo:'credito'},
  {id:'bchile',   bank:'Banco Chile',        num:'****',color:'#003087',limitCLP:1000000,limitUSD:0,emoji:'🔵',tipo:'credito'},
  {id:'scotia',   bank:'ScotiabankCencosud', num:'****',color:'#fbbf24',limitCLP:1000000,limitUSD:0,emoji:'🟡',tipo:'credito'},
  {id:'santander',bank:'Santander',          num:'****',color:'#ec0000',limitCLP:1000000,limitUSD:0,emoji:'🟥',tipo:'credito'}
];
function getCards(){
  try{
    const raw=localStorage.getItem('misgastos_cards');
    if(raw){ const a=JSON.parse(raw); if(Array.isArray(a)) return a; }
  }catch(e){}
  // Primera vez: solo sembramos las tarjetas por defecto si ya hay datos previos
  // (usuario original migrando). Un usuario NUEVO parte sin tarjetas y las crea
  // en Ajustes → Mis tarjetas y cuentas.
  const hayDatosPrevios = !!(localStorage.getItem('gastos_credito_v2')||localStorage.getItem('gastos_debito_v2'));
  const seed = hayDatosPrevios ? DEFAULT_CARDS.slice() : [];
  localStorage.setItem('misgastos_cards',JSON.stringify(seed));
  return seed;
}
function buildCardsObject(arr){
  const o={};
  (arr||[]).forEach(c=>{ if(c&&c.id) o[c.id]=c; });
  return o;
}
// CARDS mantiene la MISMA forma de antes (objeto keyed por id) para que todos
// los usos existentes (CARDS[id], Object.values(CARDS)) sigan funcionando.
let CARDS = buildCardsObject(getCards());
function saveCards(arr){
  localStorage.setItem('misgastos_cards',JSON.stringify(arr));
  CARDS = buildCardsObject(arr);
  if(typeof syncSettingsToCloud==='function') syncSettingsToCloud();
}
// Reemplaza CARDS desde datos de la nube (sin re-sincronizar, para evitar bucle).
function applyCardsFromCloud(arr){
  if(!Array.isArray(arr)) return;
  localStorage.setItem('misgastos_cards',JSON.stringify(arr));
  CARDS = buildCardsObject(arr);
}

// Cuentas de DÉBITO (configurables por usuario, modelo propio y separado de
// CARDS para no contaminar las vistas que son solo de crédito: cupos, cuotas,
// ciclos, proyecciones). Los gastos de débito guardan su id en t.bank, así que
// las cuentas por defecto conservan los ids históricos (bci/bchile/scotia) y NO
// hay que migrar transacciones. Las nuevas cuentas usan un id único.
const DEFAULT_DEBITS = [
  {id:'bci',    bank:'BCI',                num:'cta. cte.',color:'#e63329',emoji:'🔴',tipo:'debito'},
  {id:'bchile', bank:'Banco Chile',        num:'cta. cte.',color:'#003087',emoji:'🔵',tipo:'debito'},
  {id:'scotia', bank:'ScotiabankCencosud', num:'cta. cte.',color:'#fbbf24',emoji:'🟡',tipo:'debito'}
];
function getDebits(){
  try{
    const raw=localStorage.getItem('misgastos_debits');
    if(raw){ const a=JSON.parse(raw); if(Array.isArray(a)) return a; }
  }catch(e){}
  const hayDatosPrevios = !!(localStorage.getItem('gastos_credito_v2')||localStorage.getItem('gastos_debito_v2'));
  const seed = hayDatosPrevios ? DEFAULT_DEBITS.slice() : [];
  localStorage.setItem('misgastos_debits',JSON.stringify(seed));
  return seed;
}
let DEBITS = buildCardsObject(getDebits());
function saveDebits(arr){
  localStorage.setItem('misgastos_debits',JSON.stringify(arr));
  DEBITS = buildCardsObject(arr);
  if(typeof syncSettingsToCloud==='function') syncSettingsToCloud();
}
function applyDebitsFromCloud(arr){
  if(!Array.isArray(arr)) return;
  localStorage.setItem('misgastos_debits',JSON.stringify(arr));
  DEBITS = buildCardsObject(arr);
}
// Metadatos de una cuenta de débito (prefiere DEBITS; cae a CARDS por si un id
// histórico coincide con una tarjeta de crédito del mismo banco).
function debitMeta(id){ return DEBITS[id]||CARDS[id]||null; }

const ICONS = {
  TICKETMASTER:'🎟️',TRAVEL:'✈️',UBER:'🚗',RAPPI:'🛵',CABIFY:'🚗',
  SUPERMERCADO:'🛒',LIDER:'🛒',JUMBO:'🛒',UNIMARC:'🛒',
  FARMACIA:'💊',CRUZ:'💊',SALCOBRAND:'💊',
  RESTAURANT:'🍽️',DOMINO:'🍕',MCDONALD:'🍔',
  NETFLIX:'🎬',SPOTIFY:'🎵',AMAZON:'📦',APPLE:'🍎',
  STEAM:'🎮',COPEC:'⛽',SHELL:'⛽',ANULACIÓN:'↩️',DEFAULT:'💳'
};

const LS_C='gastos_credito_v2', LS_D='gastos_debito_v2', LS_S='sueldo_mensual', LS_DEUDAS='gastos_deudas_v1', LS_PERSONAS='deudas_personas_v1', LS_CATS='misgastos_categorias_v1', LS_CAT_RULES='misgastos_cat_rules_v1';

function getC(){try{return JSON.parse(localStorage.getItem(LS_C)||'[]')}catch{return[]}}
function getD(){try{return JSON.parse(localStorage.getItem(LS_D)||'[]')}catch{return[]}}
function saveC(a,opts){localStorage.setItem(LS_C,JSON.stringify(a));syncCollectionToCloud('transactions_credit',a,opts)}
function saveD(a,opts){localStorage.setItem(LS_D,JSON.stringify(a));syncCollectionToCloud('transactions_debit',a,opts)}
function getSueldo(){return parseFloat(localStorage.getItem(LS_S)||'0')}
function setSueldo(v){localStorage.setItem(LS_S,String(v));syncSettingsToCloud()}
// Valor de 1 USD en CLP, configurable en Ajustes. 0 = sin definir: los cobros en
// dolares NO se convierten ni suman a los totales en pesos (comportamiento previo).
function getValorDolar(){return parseFloat(localStorage.getItem('misgastos_valor_dolar')||'0')||0}
function setValorDolar(v){localStorage.setItem('misgastos_valor_dolar',String(v));syncSettingsToCloud()}
// Lleva un monto a CLP: si es USD lo multiplica por el valor del dolar (0 => 0,
// asi los USD no suman hasta que se define el valor). CLP queda igual.
function aCLP(amount,currency){ return currency==='USD' ? amount*getValorDolar() : amount; }

// Factor de interes de una compra en cuotas: si se aprendio el monto financiado
// (total con interes, tomado de la cartola al conciliar) es financiado/precio; si
// no, 1. Las cuotas y las deudas se multiplican por este factor (el interes se
// reparte igual que el precio, opcion B). El match de conciliacion y el cupo
// comprometido se quedan en el precio (el banco bloquea el precio y la cartola
// muestra el precio). Sin montoFinanciado, factor 1 => todo igual que antes.
function factorFinanciado(t){
  if(!t || !t.montoFinanciado) return 1;
  const precio=t.splitTotal||t.amount||0;
  return precio>0 ? t.montoFinanciado/precio : 1;
}
function getDeudas(){try{return JSON.parse(localStorage.getItem(LS_DEUDAS)||'[]')}catch{return[]}}
function saveDeudas(a,opts){localStorage.setItem(LS_DEUDAS,JSON.stringify(a));syncCollectionToCloud('debts',a,opts)}
function getPersonas(){try{return JSON.parse(localStorage.getItem(LS_PERSONAS)||'[]')}catch{return[]}}
function savePersonas(a){localStorage.setItem(LS_PERSONAS,JSON.stringify(a));syncCollectionToCloud('people',a)}
// Persona(s) marcada(s) como "por defecto": vienen pre-seleccionadas al abrir el
// modal de dividir (como antes era Tamarindo). Se guarda por usuario y se sincroniza.
function getDefaultSplitPersons(){try{const a=JSON.parse(localStorage.getItem('misgastos_default_split_persons')||'[]');return Array.isArray(a)?a:[];}catch{return[]}}
function setDefaultSplitPersonsLocal(a){try{localStorage.setItem('misgastos_default_split_persons',JSON.stringify(a||[]));}catch(e){}}
function toggleDefaultSplitPerson(name){
  const cur=getDefaultSplitPersons();
  const i=cur.indexOf(name);
  if(i>=0) cur.splice(i,1); else cur.push(name);
  setDefaultSplitPersonsLocal(cur);
  if(typeof syncSettingsToCloud==='function') syncSettingsToCloud();
  renderPersonasAjustes();
}
const DEFAULT_CATS=[
  {id:'super',name:'Supermercado',emoji:'🛒',color:'#4CAF50'},
  {id:'comida',name:'Comida',emoji:'🍔',color:'#FF9800'},
  {id:'bencina',name:'Bencina',emoji:'⛽',color:'#F44336'},
  {id:'entrete',name:'Entretención',emoji:'🎬',color:'#9C27B0'},
  {id:'salud',name:'Salud',emoji:'💊',color:'#E91E63'},
  {id:'hogar',name:'Hogar',emoji:'🏠',color:'#795548'},
  {id:'ropa',name:'Ropa',emoji:'👕',color:'#00BCD4'},
  {id:'tech',name:'Tecnología',emoji:'📱',color:'#2196F3'},
  {id:'viajes',name:'Viajes',emoji:'✈️',color:'#FF5722'},
  {id:'otros',name:'Otros',emoji:'💰',color:'#607D8B'},
];
function getCategorias(){try{const s=localStorage.getItem(LS_CATS);return s?JSON.parse(s):DEFAULT_CATS.map(c=>({...c}))}catch{return DEFAULT_CATS.map(c=>({...c}))}}
function saveCategorias(a){localStorage.setItem(LS_CATS,JSON.stringify(a));syncCollectionToCloud('categories',a)}
function getCatById(id){return getCategorias().find(c=>c.id===id)||null}
// Categoria "Préstamos": etiqueta para las compras que no son tuyas (prestaste la
// tarjeta). Es solo un dato: como las prestadas se excluyen de los totales y del
// analisis (esPrestada), esta categoria NO influye en informes ni metricas.
// Se crea recien cuando marcas la primera compra como prestamo.
function ensurePrestamosCat(){
  const cats=getCategorias();
  if(!cats.some(c=>c.id==='prestamos')){
    cats.push({id:'prestamos',name:'Préstamos',emoji:'🤝',color:'#8b5cf6'});
    saveCategorias(cats);
  }
}
function getCatRules(){try{return JSON.parse(localStorage.getItem(LS_CAT_RULES)||'[]')}catch{return[]}}
function saveCatRules(a){localStorage.setItem(LS_CAT_RULES,JSON.stringify(a));syncCollectionToCloud('category_rules',a)}

// ── Sync bidireccional con Firestore (cache local <-> nube) ────────────────
// Helpers de escritura/borrado: replican (best-effort, sin bloquear ni romper
// si falla/offline/no hay sesión) hacia Firestore.
function cloudSet(collName,id,data){ if(window._fb&&window._fb.cloudSet) window._fb.cloudSet(collName,id,data); }
function cloudDelete(collName,id){ if(window._fb&&window._fb.cloudDelete) window._fb.cloudDelete(collName,id); }

function slugifyLocal(s){
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')
    .replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'') || 'item';
}

// Mapeo entre el formato local (localStorage) y el formato de documentos en Firestore
// para cada colección, más la función que deriva el ID de documento estable.
const CLOUD_MAP = {
  transactions_credit:{ ls:LS_C, toCloud:a=>a, toLocal:a=>a, id:item=>item.id },
  transactions_debit:{ ls:LS_D, toCloud:a=>a, toLocal:a=>a, id:item=>item.id },
  debts:{ ls:LS_DEUDAS, toCloud:a=>a, toLocal:a=>a, id:item=>item.id },
  people:{ ls:LS_PERSONAS, toCloud:a=>a.map(name=>({id:slugifyLocal(name),name})), toLocal:a=>a.map(i=>i.name), id:item=>item.id },
  categories:{ ls:LS_CATS, toCloud:a=>a, toLocal:a=>a, id:item=>item.id },
  category_rules:{ ls:LS_CAT_RULES, toCloud:a=>a.map(r=>({...r,id:slugifyLocal(r.keyword)+'_'+slugifyLocal(r.catId)})), toLocal:a=>a.map(({id,...r})=>r), id:item=>item.id },
  household_services:{ ls:'misgastos_servicios_hogar_v1', toCloud:a=>a, toLocal:a=>a, id:item=>item.id }
};

// Sincroniza un array local completo hacia Firestore: crea/actualiza los items
// nuevos o cambiados y borra en la nube los que ya no estén en el array.
// No hace nada hasta que el cache de la colección esté hidratado (post-migración),
// para no borrar todo en la nube antes de migrar.
//
// opts.allowBulk=true: permite borrados masivos (usado por operaciones EXPLICITAS
// del usuario: "borrar todos los gastos" y "restaurar respaldo"). Sin ese flag,
// un sync que eliminaria casi toda una coleccion grande se ABORTA por completo:
// casi siempre es un localStorage corrupto (getX() devolvio [] por un parse fallido)
// que, de propagarse, borraria el historial en la nube. Mejor no tocar la nube.
function syncCollectionToCloud(collName,localArray,opts){
  if(!window._fb||!window._fb.syncEnabled) return;
  const cache=window._fb.cache[collName];
  if(!cache) return;
  const map=CLOUD_MAP[collName];
  const cloudArray=map.toCloud(localArray);
  const newIds=new Set(cloudArray.map(item=>String(map.id(item))));
  const toDelete=Array.from(cache.keys()).filter(id=>!newIds.has(id));
  // Guard anti-borrado masivo: solo protege el historial financiero irrecuperable
  // (gastos y deudas). Categorias/personas/reglas/servicios son pocas, se rehacen
  // facil y se borran en cascada legitimamente (ej. borrar una categoria elimina
  // sus reglas), asi que ahi no aplica el guard. Tampoco en operaciones allowBulk.
  const PROTEGIDAS=['transactions_credit','transactions_debit','debts'];
  if(!(opts&&opts.allowBulk) && PROTEGIDAS.includes(collName) && cache.size>=5 && toDelete.length>cache.size*0.5){
    console.error('[sync] Borrado masivo bloqueado en "'+collName+'": '+toDelete.length+' de '+cache.size+' documentos. Posible localStorage corrupto; no se modifica la nube.');
    if(window.showToast) showToast('⚠️ Sincronización pausada: datos locales inconsistentes','var(--red)');
    return; // no se toca la nube en absoluto (ni altas ni bajas)
  }
  cloudArray.forEach(item=>{
    const id=String(map.id(item));
    const prev=cache.get(id);
    if(!prev||JSON.stringify(prev)!==JSON.stringify(item)){
      cloudSet(collName,id,item);
      cache.set(id,item);
    }
  });
  toDelete.forEach(id=>{ cloudDelete(collName,id); cache.delete(id); });
}

function syncSettingsToCloud(){
  if(!window._fb||!window._fb.syncEnabled) return;
  cloudSet('settings','main',{sueldo:getSueldo(),valorDolar:getValorDolar(),displayName:getDisplayName(),accent:getAccent(),defaultSplitPersons:getDefaultSplitPersons(),cards:getCards(),debits:getDebits(),ingestToken:getIngestToken(),billingDates:getBillingDates(),paymentDates:getPaymentDates(),paidFlags:getPaidFlags(),serviciosPaidFlags:getServiciosPaidFlags()});
}

const LOCAL_GETTERS = {
  transactions_credit:getC, transactions_debit:getD, debts:getDeudas,
  people:getPersonas, categories:getCategorias, category_rules:getCatRules,
  household_services:getServiciosHogar
};

// Llamado una sola vez por colección, en el primer snapshot tras activar el sync.
// Empuja a la nube cualquier ítem local que aún no esté en el cache (ej. un gasto
// agregado justo antes de que el listener se hidratara), sin borrar nada en la nube.
// Así se evita que applyCloudCollection sobrescriba localStorage perdiendo ese ítem.
window.reconcileFirstSync=function(collName){
  const map=CLOUD_MAP[collName];
  const cache=window._fb.cache[collName];
  if(!map||!cache) return;
  const cloudArray=map.toCloud(LOCAL_GETTERS[collName]());
  cloudArray.forEach(item=>{
    const id=String(map.id(item));
    if(!cache.has(id)){
      cloudSet(collName,id,item);
      cache.set(id,item);
    }
  });
};

// Llamado desde Firebase (onSnapshot) cuando cambia una colección en la nube:
// refleja el cambio en localStorage y refresca la pantalla activa.
window.applyCloudCollection=function(collName,cloudArray){
  const map=CLOUD_MAP[collName];
  if(!map) return;
  localStorage.setItem(map.ls,JSON.stringify(map.toLocal(cloudArray)));
  refreshCurrentPage();
  // Cobros capturados por NOTIFICACIÓN (source:'push') llegan por aquí (no por
  // syncFromSheets). Ofrecemos dividir 50/50 igual que con el correo.
  if(collName==='transactions_credit'||collName==='transactions_debit'){
    try{ maybePromptCloudSplits(collName,cloudArray); }catch(e){ console.warn('maybePromptCloudSplits',e); }
  }
};

// Un cobro por notificación pide ofrecer dividir mientras no tenga el flag durable
// splitAsked (que se graba al decidir y viaja a la nube, así no se repregunta en
// ningún dispositivo). Es el equivalente a la cola del correo: "pendiente de decidir".
function pushNeedsSplit(t){ return !!(t && t.source==='push' && !t.splitAsked); }
function splitAskMigrated(){ try{ return !!localStorage.getItem('misgastos_splitask_migrated'); }catch(e){ return true; } }

// Marca un cobro (por id) como "ya se ofreció dividir" y lo persiste. Solo toca
// cobros push; saveC/saveD sincronizan el flag a la nube (mapeo identidad).
function markSplitAsked(txId){
  if(txId==null) return;
  const id=String(txId);
  const c=getC(); let ch=false;
  c.forEach(t=>{ if(t&&String(t.id)===id&&t.source==='push'&&!t.splitAsked){ t.splitAsked=true; ch=true; } });
  if(ch) saveC(c);
  const d=getD(); let chd=false;
  d.forEach(t=>{ if(t&&String(t.id)===id&&t.source==='push'&&!t.splitAsked){ t.splitAsked=true; chd=true; } });
  if(chd) saveD(d);
}

// Migración única: al abrir por primera vez esta versión, el historial de cobros
// push existente se marca como "ya ofrecido" para no inundar con el pasado. De ahí
// en más solo se ofrece lo que llegue nuevo (en vivo o con la app cerrada).
function runSplitAskMigration(){
  if(splitAskMigrated()) return;
  const fb=window._fb;
  if(!fb||!fb.user||!fb.syncEnabled) return; // sin nube no hay cobros push
  const c=getC(); let ch=false;
  c.forEach(t=>{ if(pushNeedsSplit(t)){ t.splitAsked=true; ch=true; } });
  if(ch) saveC(c);
  const d=getD(); let chd=false;
  d.forEach(t=>{ if(pushNeedsSplit(t)){ t.splitAsked=true; chd=true; } });
  if(chd) saveD(d);
  try{ localStorage.setItem('misgastos_splitask_migrated','1'); }catch(e){}
}
window.runSplitAskMigration=runSplitAskMigration;

function maybePromptCloudSplits(collName,cloudArray){
  const fb=window._fb;
  if(!fb||!fb.user||!fb.syncEnabled) return;
  if(!splitAskMigrated()) return; // esperar a la migración (onFirstSyncComplete)
  const type=collName==='transactions_debit'?'debito':'credito';
  const pend=(cloudArray||[]).filter(pushNeedsSplit);
  if(!pend.length) return;
  // Evitar duplicar lo que ya está en cola o en el modal abierto.
  const enCola=new Set((_splitQueue||[]).map(s=>String(s.txId)));
  if(_pendingSplit) enCola.add(String(_pendingSplit.txId));
  const items=pend.filter(t=>!enCola.has(String(t.id))).map(t=>({txId:t.id,amount:t.amount,
    desc:t.desc,cuotas:t.cuotas||1,currency:t.currency||'CLP',
    cardId:type==='debito'?t.bank:t.cardId,type}));
  if(!items.length) return;
  _splitQueue=[...(_splitQueue||[]),...items];
  // Solo arrancamos la cola si no hay un modal en curso (si lo hay, al cerrarse
  // confirmSplit/closeSplitModal encadenan con processSplitQueue).
  if(!_pendingSplit){ _splitImportMode=false; setTimeout(()=>processSplitQueue(),300); }
}
window.maybePromptCloudSplits=maybePromptCloudSplits;

// Llamado desde Firebase (onSnapshot) cuando cambia el doc settings/main.
window.applyCloudSettings=function(data){
  if(data.sueldo!==undefined) localStorage.setItem(LS_S,String(data.sueldo));
  if(data.valorDolar!==undefined) localStorage.setItem('misgastos_valor_dolar',String(data.valorDolar));
  if(typeof data.displayName==='string') { try{ localStorage.setItem('misgastos_display_name',data.displayName); }catch(e){} }
  if(typeof data.accent==='string') { setAccentLocal(data.accent); applyAccent(data.accent); }
  if(Array.isArray(data.defaultSplitPersons)) setDefaultSplitPersonsLocal(data.defaultSplitPersons);
  if(Array.isArray(data.cards)) applyCardsFromCloud(data.cards);
  if(Array.isArray(data.debits)) applyDebitsFromCloud(data.debits);
  if(typeof data.ingestToken==='string') setIngestTokenLocal(data.ingestToken);
  if(data.billingDates) localStorage.setItem('misgastos_billing_dates',JSON.stringify(data.billingDates));
  if(data.paymentDates) localStorage.setItem('misgastos_payment_dates',JSON.stringify(data.paymentDates));
  if(data.paidFlags) localStorage.setItem('misgastos_paid_flags',JSON.stringify(data.paidFlags));
  if(data.serviciosPaidFlags) localStorage.setItem('misgastos_servicios_paid_flags',JSON.stringify(data.serviciosPaidFlags));
  refreshCurrentPage();
};

// Limpia TODOS los datos locales ligados a una cuenta. Lo llama firebase.js al
// detectar un cambio de cuenta en el mismo dispositivo, para que los datos de la
// cuenta anterior (sobre todo el TOKEN de ingreso automático, pero también ajustes
// y gastos) no se "peguen" a la nueva sesión. La nube rehidrata lo correcto.
window.clearAccountLocalData=function(){
  const keys=['gastos_credito_v2','gastos_debito_v2','sueldo_mensual','gastos_deudas_v1',
    'deudas_personas_v1','misgastos_categorias_v1','misgastos_cat_rules_v1',
    'misgastos_servicios_hogar_v1','misgastos_valor_dolar','misgastos_display_name',
    'misgastos_accent','misgastos_ingest_token','misgastos_default_split_persons',
    'misgastos_cards','misgastos_debits','misgastos_billing_dates','misgastos_payment_dates',
    'misgastos_paid_flags','misgastos_servicios_paid_flags','misgastos_splitask_migrated'];
  keys.forEach(k=>{ try{ localStorage.removeItem(k); }catch(e){} });
  try{ CARDS=buildCardsObject(getCards()); DEBITS=buildCardsObject(getDebits()); }catch(e){}
  try{ applyAccent(); }catch(e){}
};

// Indicador visual (esquina inferior izquierda) del estado de sincronización con la nube.
window.updateSyncBadge=function(){
  const el=document.getElementById('sync-badge');
  if(!el||!window._fb) return;
  if(!window._fb.user){ el.className='sync-badge'; return; }
  if(!window._fb.syncEnabled){ el.className='sync-badge show off'; el.textContent='☁️'; el.title='Sin sincronizar'; return; }
  if(window._fb.pendingOps>0){ el.className='sync-badge show syncing'; el.textContent='🔄'; el.title='Sincronizando…'; return; }
  el.className='sync-badge show synced'; el.textContent='☁️'; el.title='Sincronizado';
};

// ── dataStore: capa intermedia de persistencia ─────────────────────────────
// Proxy 1:1 sobre localStorage (vía las funciones getX/saveX de arriba), las
// cuales ya replican hacia Firestore mediante syncCollectionToCloud/syncSettingsToCloud.
window.dataStore = {
  // Transacciones de crédito
  async getCreditTransactions(){ return getC(); },
  async saveCreditTransaction(tx){ const a=getC(); a.push(tx); saveC(a); return tx; },
  async updateCreditTransaction(id,patch){ const a=getC(); const i=a.findIndex(t=>t.id===id); if(i>=0){ a[i]=Object.assign({},a[i],patch); saveC(a); return a[i]; } return null; },
  async deleteCreditTransaction(id){ saveC(getC().filter(t=>t.id!==id)); },

  // Transacciones de débito
  async getDebitTransactions(){ return getD(); },
  async saveDebitTransaction(tx){ const a=getD(); a.push(tx); saveD(a); return tx; },
  async updateDebitTransaction(id,patch){ const a=getD(); const i=a.findIndex(t=>t.id===id); if(i>=0){ a[i]=Object.assign({},a[i],patch); saveD(a); return a[i]; } return null; },
  async deleteDebitTransaction(id){ saveD(getD().filter(t=>t.id!==id)); },

  // Deudas / splits
  async getDebts(){ return getDeudas(); },
  async saveDebt(debt){ const a=getDeudas(); a.push(debt); saveDeudas(a); return debt; },
  async updateDebt(id,patch){ const a=getDeudas(); const i=a.findIndex(d=>d.id===id); if(i>=0){ a[i]=Object.assign({},a[i],patch); saveDeudas(a); return a[i]; } return null; },
  async deleteDebt(id){ saveDeudas(getDeudas().filter(d=>d.id!==id)); },

  // Personas, categorías, reglas
  async getPeople(){ return getPersonas(); },
  async getCategories(){ return getCategorias(); },
  async getCategoryRules(){ return getCatRules(); },

  // Settings (sueldo, fechas de facturación/pago, flags de ciclos pagados)
  async getSettings(){
    return {
      sueldo: getSueldo(),
      displayName: getDisplayName(),
      cards: getCards(),
      debits: getDebits(),
      billingDates: getBillingDates(),
      paymentDates: getPaymentDates(),
      paidFlags: getPaidFlags(),
      serviciosPaidFlags: getServiciosPaidFlags()
    };
  },
  async updateSettings(patch){
    if(patch.sueldo!==undefined) setSueldo(patch.sueldo);
    if(typeof patch.displayName==='string') { try{ localStorage.setItem('misgastos_display_name',patch.displayName); }catch(e){} }
    if(Array.isArray(patch.cards)) saveCards(patch.cards);
    if(Array.isArray(patch.debits)) saveDebits(patch.debits);
    if(patch.billingDates) saveBillingDates(Object.assign({},getBillingDates(),patch.billingDates));
    if(patch.paymentDates) savePaymentDates(Object.assign({},getPaymentDates(),patch.paymentDates));
    if(patch.paidFlags) savePaidFlags(Object.assign({},getPaidFlags(),patch.paidFlags));
    if(patch.serviciosPaidFlags) saveServiciosPaidFlags(Object.assign({},getServiciosPaidFlags(),patch.serviciosPaidFlags));
  }
};

function autoCategorize(desc){
  if(!desc) return null;
  const rules=getCatRules();
  const lower=desc.toLowerCase();
  for(const r of rules){if(lower.includes(r.keyword.toLowerCase())) return r.catId;}
  return null;
}

function fmtCLP(n){const neg=n<0;return(neg?'-':'')+'$'+Math.round(Math.abs(n)).toLocaleString('es-CL')}
function fmtUSD(n){return 'USD '+parseFloat(n).toFixed(2)}
function fmtPct(n){return n.toFixed(1)+'%'}
function getIcon(d){const u=(d||'').toUpperCase();for(const[k,v]of Object.entries(ICONS))if(u.includes(k))return v;return ICONS.DEFAULT}

// Escapa texto de usuario antes de interpolarlo en innerHTML. Descripciones y
// nombres pueden venir de la URL (?desc=...), correos, cartolas o PDFs: nunca
// deben interpretarse como HTML (XSS almacenado). Los datos se guardan crudos;
// el escape es SIEMPRE al renderizar.
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
// Para argumentos string dentro de onclick="fn('X')": escapa JS (\ y ') y
// luego HTML — el navegador decodifica las entidades del atributo antes de
// parsear el JS, asi el valor llega intacto y no puede cerrar la comilla.
function escJsAttr(s){return esc(String(s==null?'':s).replace(/\\/g,'\\\\').replace(/'/g,"\\'"));}

function getBillingDay(cardId){
  // Retorna el día de cierre de una tarjeta específica, o el global si no se especifica
  const dates=getBillingDates();
  if(cardId) return dates[cardId]||19;
  // Sin cardId: usar el día de BCI como referencia general del dashboard
  return dates['bci']||19;
}
function getCycle(cardId){
  const cutDay=getBillingDay(cardId);
  const now=new Date(),day=now.getDate();
  return day<=cutDay
    ?{start:new Date(now.getFullYear(),now.getMonth()-1,cutDay+1),end:new Date(now.getFullYear(),now.getMonth(),cutDay,23,59,59)}
    :{start:new Date(now.getFullYear(),now.getMonth(),cutDay+1),end:new Date(now.getFullYear(),now.getMonth()+1,cutDay,23,59,59)};
}
function getPrevCycle(cardId){
  const cutDay=getBillingDay(cardId);
  const cur=getCycle(cardId);
  // El ciclo anterior termina el día antes del inicio del ciclo actual
  const prevEnd=new Date(cur.start.getTime()-1);
  const prevStart=new Date(prevEnd.getFullYear(),prevEnd.getMonth()-1,cutDay+1);
  return{start:prevStart,end:prevEnd};
}
function getPrevCycleTxs(cardId){
  const{start,end}=getPrevCycle(cardId);
  return getC().filter(t=>t.cardId===cardId&&new Date(t.date)>=start&&new Date(t.date)<=end);
}
function getMonth(){
  const now=new Date();
  return{start:new Date(now.getFullYear(),now.getMonth(),1),end:new Date(now.getFullYear(),now.getMonth()+1,0,23,59,59)};
}
// Rango de fechas de los filtros de período que comparten Historial y Análisis.
// 'ciclo' usa el ciclo de facturación de referencia (BCI); 'todo' => null (sin filtro).
// Única fuente: si algún día cambia qué significa "mes anterior", cambia solo aquí.
function rangoPeriodo(id){
  const now=new Date();
  if(id==='ciclo'){const c=getCycle('bci');return{start:c.start,end:c.end};}
  if(id==='mes') return{start:new Date(now.getFullYear(),now.getMonth(),1),end:new Date(now.getFullYear(),now.getMonth()+1,0,23,59,59)};
  if(id==='mes-ant') return{start:new Date(now.getFullYear(),now.getMonth()-1,1),end:new Date(now.getFullYear(),now.getMonth(),0,23,59,59)};
  return null; // 'todo'
}
function getCycleTxs(cardId){
  const{start,end}=getCycle(cardId);
  return getC().filter(t=>t.cardId===cardId&&new Date(t.date)>=start&&new Date(t.date)<=end);
}
// Compra "prestada": pagada con mi tarjeta pero que no es mia (presté la tarjeta).
// No cuenta en NINGUN total mio; aparece marcada en las listas y como deuda por cobrar.
function esPrestada(t){ return t && t.lent===true; }
// Cupo comprometido: monto total (lo que bloquea el banco en tu cupo)
function spentCLP(id){return getCycleTxs(id).filter(t=>t.currency==='CLP'&&!esPrestada(t)).reduce((s,t)=>s+t.amount,0)}
function spentUSD(id){return getCycleTxs(id).filter(t=>t.currency==='USD'&&!esPrestada(t)).reduce((s,t)=>s+t.amount,0)}
// Cuotas que caen en un ciclo CON ARRASTRE: una compra en N cuotas aporta su
// cuota mensual a cada ciclo desde el de la compra hasta agotar las N cuotas.
// offset 0 = ciclo actual, -1 = ciclo anterior. Fuente unica usada por el
// dashboard, Tarjetas, recordatorio de pago, caja "ciclo anterior" y "¿Que debo?".
function cuotasActivasCiclo(cardId, offset){
  const cutDay=getBillingDay(cardId);
  const targetIdx=queDeboCycleIndex(new Date(), cutDay)+(offset||0);
  const out=[];
  getC().forEach(t=>{
    if(t.cardId!==cardId || esPrestada(t)) return; // las prestadas no son gasto mio
    const n=Math.max(1,t.cuotas||1);
    // cycleOffset: "aplazar" corre toda la serie de cuotas hacia adelante (banco aun no factura)
    const base=queDeboCycleIndex(t.date, cutDay)+(t.cycleOffset||0);
    const k=targetIdx - base; // cuota 0-indexada que cae en el ciclo
    if(k>=0 && k<n) out.push({tx:t, cuotaNum:k+1, cuotasTotal:n, cuotaAmt:(t.amount/n)*factorFinanciado(t)});
  });
  return out;
}
function cuotaCicloCLP(id, offset){return cuotasActivasCiclo(id,offset).filter(x=>x.tx.currency==='CLP').reduce((s,x)=>s+x.cuotaAmt,0)}
function cuotaCicloUSD(id, offset){return cuotasActivasCiclo(id,offset).filter(x=>x.tx.currency==='USD').reduce((s,x)=>s+x.cuotaAmt,0)}
// Cargo del ciclo actual (cuota mensual con arrastre)
function cuotaCLP(id){return cuotaCicloCLP(id,0)}
function cuotaUSD(id){return cuotaCicloUSD(id,0)}
function daysToFact(cardId){
  const cutDay=getBillingDay(cardId);
  const now=new Date(),day=now.getDate();
  const t=day<=cutDay?new Date(now.getFullYear(),now.getMonth(),cutDay):new Date(now.getFullYear(),now.getMonth()+1,cutDay);
  return Math.max(0,Math.ceil((t-now)/86400000));
}
function debitoThisMonth(){
  const{start,end}=getMonth();
  return getD().filter(t=>{const d=new Date(t.date);return d>=start&&d<=end});
}

const PAGE_RENDERERS={dashboard:renderDashboard,tarjetas:renderTarjetas,debito:renderDebito,historial:renderHistorial,ajustes:renderAjustes,deudas:renderDeudas};

function showPage(name){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById('page-'+name).classList.add('active');
  document.getElementById('nav-'+name).classList.add('active');
  PAGE_RENDERERS[name]?.();
}

// Re-renderiza la pantalla activa (usado cuando llegan cambios desde Firestore)
function refreshCurrentPage(){
  const active=document.querySelector('.page.active');
  if(!active) return;
  const name=active.id.replace('page-','');
  PAGE_RENDERERS[name]?.();
}

let _cicloAntOpen=false;
function toggleCicloAnt(){
  _cicloAntOpen=!_cicloAntOpen;
  document.getElementById('ciclo-ant-body').classList.toggle('open',_cicloAntOpen);
  document.getElementById('ciclo-ant-chevron').classList.toggle('open',_cicloAntOpen);
}
function renderCicloAnt(){
  const cards=Object.values(CARDS);
  let totalAnt=0;
  const rows=cards.map(c=>{
    const activas=cuotasActivasCiclo(c.id,-1).filter(x=>x.tx.currency==='CLP');
    const cuota=activas.reduce((s,x)=>s+x.cuotaAmt,0);
    const count=activas.length;
    totalAnt+=cuota;
    const{start,end}=getPrevCycle(c.id);
    const label=start.toLocaleDateString('es-CL',{day:'2-digit',month:'short'})+' – '+end.toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
    return{c,cuota,count,label};
  });
  // Título con rango de fechas del ciclo anterior de BCI como referencia
  const{start,end}=getPrevCycle('bci');
  const rangeLabel=start.toLocaleDateString('es-CL',{day:'2-digit',month:'short'})+' – '+end.toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
  document.getElementById('ciclo-ant-title').textContent='Ciclo anterior ('+rangeLabel+')';
  document.getElementById('ciclo-ant-total').innerHTML=fmtCLP(totalAnt)+'<span>total a pagar</span>';
  document.getElementById('ciclo-ant-list').innerHTML=rows.filter(r=>r.cuota>0).map(r=>`
    <div class="proy-card">
      <div class="proy-dot" style="background:${r.c.color}"></div>
      <span class="proy-name">${r.c.bank}</span>
      <div style="text-align:right">
        <div class="proy-amount" style="color:#fde68a">${fmtCLP(r.cuota)}</div>
        <div style="font-size:10px;color:var(--text2)">${r.count} cuota${r.count!==1?'s':''}</div>
      </div>
    </div>`).join('');
  // Ocultar si no hay cuotas que pagar en ninguna tarjeta
  const hayDatos=rows.some(r=>r.cuota>0);
  document.getElementById('ciclo-ant-box').style.display=hayDatos?'':'none';
}

function renderDashboard(){
  const now=new Date();
  updateGreeting();
  document.getElementById('dash-fecha').textContent=now.toLocaleDateString('es-CL',{weekday:'long',day:'numeric',month:'long'});

  // Totales
  let totCuota=0;
  // Suma la cuota CLP + la cuota USD convertida (aCLP; 0 si no hay valor definido)
  Object.values(CARDS).forEach(c=>{totCuota+=cuotaCLP(c.id)+aCLP(cuotaUSD(c.id),'USD');});
  const totDeb=debitoThisMonth().filter(t=>!esPrestada(t)).reduce((s,t)=>s+t.amount,0);
  const sueldo=getSueldo();
  // El widget "Total a pagar" es SOLO credito (deuda al banco). El debito ya esta
  // pagado: vive en su chip y en la Salud Financiera como consumo, no aqui.
  const pct=sueldo>0?Math.min(100,totCuota/sueldo*100):0;
  const barColor=pct>75?'var(--red)':pct>50?'var(--yellow)':'var(--green)';
  const days=daysToFact('bci');
  const billingDay=getBillingDay('bci');

  // Widget principal
  document.getElementById('dash-main-widget').innerHTML=`
    <div style="background:var(--bg2);border-radius:var(--radius);border:1px solid var(--border);padding:20px">
      <div style="font-size:11px;color:var(--text2);text-transform:uppercase;letter-spacing:.8px;margin-bottom:6px">Total a pagar este ciclo</div>
      <div style="font-size:38px;font-weight:700;margin-bottom:${sueldo?'14px':'6px'}">${fmtCLP(totCuota)}</div>
      ${sueldo?`
        <div style="height:6px;background:var(--border);border-radius:3px;overflow:hidden;margin-bottom:8px">
          <div style="width:${pct}%;background:${barColor};height:100%;border-radius:3px;transition:width .6s"></div>
        </div>
        <div style="font-size:12px;color:var(--text2)">Equivale al ${Math.round(pct)}% de tu sueldo</div>
      `:''}
      <div style="margin-top:10px;font-size:12px;color:var(--text2)">
        ${days===0?'⚡ Hoy es día de facturación':'📅 Faltan <strong style="color:var(--text)">'+days+' días</strong> para el cierre (día '+billingDay+')'}
      </div>
    </div>`;

  // 3 chips
  const totalDeudasAnt=deudaInstallments().filter(i=>i.section==='anterior'&&!i.paid).reduce((s,i)=>s+i.amt,0);
  document.getElementById('dash-chips').innerHTML=`
    <div style="flex:1;background:var(--bg2);border-radius:12px;border:1px solid var(--border);padding:12px;text-align:center">
      <div style="font-size:10px;color:var(--text2);margin-bottom:5px">💳 Crédito</div>
      <div style="font-size:16px;font-weight:700;color:var(--red)">${fmtCLP(totCuota)}</div>
    </div>
    <div style="flex:1;background:var(--bg2);border-radius:12px;border:1px solid var(--border);padding:12px;text-align:center">
      <div style="font-size:10px;color:var(--text2);margin-bottom:5px">🏦 Débito</div>
      <div style="font-size:16px;font-weight:700;color:var(--blue)">${fmtCLP(totDeb)}</div>
    </div>
    <div style="flex:1;background:${totalDeudasAnt>0?'rgba(139,92,246,.12)':'var(--bg2)'};border-radius:12px;border:1px solid ${totalDeudasAnt>0?'rgba(139,92,246,.4)':'var(--border)'};padding:12px;text-align:center">
      <div style="font-size:10px;color:var(--text2);margin-bottom:5px">🤝 Por cobrar</div>
      <div style="font-size:16px;font-weight:700;color:var(--accent2)">${totalDeudasAnt>0?fmtCLP(totalDeudasAnt):'—'}</div>
    </div>`;

  // Salud financiera
  renderSalud(totCuota);

  // Recientes
  const recent=[...getC(),...getD().map(t=>({...t,_isDebit:true}))].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,6);
  document.getElementById('recent-list').innerHTML=recent.length?recent.map(txHTML).join('')
    :'<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/></svg><h3>Sin gastos aún</h3><p>Toca + para agregar tu primer gasto</p><button onclick="openModal()" class="btn-accent" style="margin-top:14px;padding:10px 20px;border-radius:20px;font-size:14px;font-weight:600;cursor:pointer">+ Agregar gasto</button></div>';
}

function renderSalud(totCred){
  const sueldo=getSueldo();
  const deb=debitoThisMonth().filter(t=>!esPrestada(t)).reduce((s,t)=>s+t.amount,0);
  const tot=totCred+deb;
  const ahorro=sueldo>0?Math.max(0,sueldo-tot):0;
  const pC=sueldo>0?Math.min(100,totCred/sueldo*100):0;
  const pD=sueldo>0?Math.min(100,deb/sueldo*100):0;
  const pT=sueldo>0?Math.min(100,tot/sueldo*100):0;
  const pA=sueldo>0?Math.max(0,100-pT):0;
  let badge,cls;
  if(!sueldo){badge='Sin sueldo ingresado';cls='badge-yellow';}
  else if(pT<50){badge='Salud Excelente';cls='badge-green';}
  else if(pT<75){badge='Salud Moderada';cls='badge-yellow';}
  else{badge='Alerta de gasto';cls='badge-red';}

  document.getElementById('salud-box').innerHTML=`
    <div class="salud-header"><h3>Salud Financiera</h3><span class="salud-badge ${cls}">${badge}</span></div>
    <div class="salud-sueldo-row">
      <span class="salud-sueldo-label">Ingreso mensual: <strong style="color:var(--text)" id="sueldo-display">${sueldo?(_sueldoOculto?'••••••':fmtCLP(sueldo)):'No ingresado'}</strong></span>
      ${sueldo?`<button class="sueldo-eye-btn" onclick="toggleSueldoVisibility()" title="${_sueldoOculto?'Mostrar ingreso':'Ocultar ingreso'}">${sueldoEyeIcon(_sueldoOculto)}</button>`:''}
      <button class="sueldo-edit-btn" onclick="toggleSueldoInput()">${sueldo?'Editar':'+ Ingresar'}</button>
    </div>
    <div class="sueldo-input-row" id="sueldo-input-row">
      <input type="number" id="sueldo-input" placeholder="Ej: 1500000" inputmode="numeric" value="${sueldo||''}" />
      <button onclick="guardarSueldo()">OK</button>
    </div>
    ${sueldo?`
    <div class="metrics-grid">
      <div class="metric-cell"><div class="metric-label">Total gastado</div>
        <div class="metric-val" style="color:${pT>75?'var(--red)':pT>50?'var(--yellow)':'var(--text)'}">${fmtCLP(tot)}</div>
        <div class="metric-sub">${fmtPct(pT)} del sueldo</div></div>
      <div class="metric-cell"><div class="metric-label">Ahorro potencial</div>
        <div class="metric-val" style="color:var(--green)">${fmtCLP(ahorro)}</div>
        <div class="metric-sub">${fmtPct(pA)} del sueldo</div></div>
      <div class="metric-cell"><div class="metric-label">Gasto credito</div>
        <div class="metric-val" style="color:var(--red)">${fmtCLP(totCred)}</div>
        <div class="metric-sub">${fmtPct(pC)} del sueldo</div></div>
      <div class="metric-cell"><div class="metric-label">Gasto debito</div>
        <div class="metric-val" style="color:var(--blue)">${fmtCLP(deb)}</div>
        <div class="metric-sub">${fmtPct(pD)} del sueldo</div></div>
    </div>
    <div style="margin-bottom:6px;font-size:11px;color:var(--text2)">Distribucion del sueldo</div>
    <div style="height:8px;background:var(--border);border-radius:4px;overflow:hidden;display:flex">
      <div style="width:${pC}%;background:var(--red);transition:width .6s"></div>
      <div style="width:${pD}%;background:var(--blue);transition:width .6s"></div>
      <div style="width:${pA}%;background:var(--green);transition:width .6s"></div>
    </div>
    <div class="bar-sections">
      <div class="bar-section-item"><div class="bs-dot" style="background:var(--red)"></div>Credito ${fmtPct(pC)}</div>
      <div class="bar-section-item"><div class="bs-dot" style="background:var(--blue)"></div>Debito ${fmtPct(pD)}</div>
      <div class="bar-section-item"><div class="bs-dot" style="background:var(--green)"></div>Ahorro ${fmtPct(pA)}</div>
    </div>`:'<p style="font-size:13px;color:var(--text2);text-align:center;padding:10px 0">Ingresa tu sueldo para ver métricas</p>'}`;
}

let _sueldoOculto=true; // el ingreso arranca oculto por defecto
function sueldoEyeIcon(oculto){
  return oculto
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:17px;height:17px;display:block"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:17px;height:17px;display:block"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
}
function toggleSueldoVisibility(){
  _sueldoOculto=!_sueldoOculto;
  const sueldo=getSueldo();
  const display=document.getElementById('sueldo-display');
  const btn=document.querySelector('.salud-sueldo-row .sueldo-eye-btn');
  if(display) display.textContent=_sueldoOculto?'••••••':fmtCLP(sueldo);
  if(btn){ btn.innerHTML=sueldoEyeIcon(_sueldoOculto); btn.title=_sueldoOculto?'Mostrar ingreso':'Ocultar ingreso'; }
}
function toggleSueldoInput(){
  const r=document.getElementById('sueldo-input-row');
  r.classList.toggle('visible');
  if(r.classList.contains('visible'))document.getElementById('sueldo-input').focus();
}
function guardarSueldo(){
  const v=parseFloat(document.getElementById('sueldo-input').value);
  if(!v||v<=0){showToast('Ingresa un sueldo válido','var(--yellow)');return}
  setSueldo(v); renderDashboard(); showToast('Sueldo guardado');
}

function renderTarjetas(){
  const c2=document.getElementById('tarjetas-detail-list');
  c2.innerHTML='';
  Object.values(CARDS).forEach(c=>{
    const sCLP=spentCLP(c.id),sUSD=spentUSD(c.id),qCLP=cuotaCLP(c.id),qUSD=cuotaUSD(c.id);
    const disp=c.limitCLP-sCLP,pct=Math.min(100,sCLP/c.limitCLP*100);
    const bc=pct>85?'var(--red)':pct>60?'var(--yellow)':'var(--green)';
    const txs=getCycleTxs(c.id);
    const d=document.createElement('div');
    d.className='tarjeta-detail';
    d.innerHTML=`<div class="tarjeta-detail-header"><div class="bank-dot" style="background:${c.color}"></div>
      <div><h3>${c.bank}</h3><p>${c.num} - Factura el ${getBillingDay(c.id)}</p></div></div>
      <div class="tarjeta-stats">
        <div class="stat-cell"><div class="stat-label">Cupo comprometido</div>
          <div class="stat-val" style="color:${bc}">${fmtCLP(sCLP)}</div>
          <div class="stat-bar-wrap"><div class="stat-bar" style="width:${pct}%;background:${bc}"></div></div>
          <div style="font-size:10px;color:var(--text2);margin-top:3px">${Math.round(pct)}% del límite</div></div>
        <div class="stat-cell"><div class="stat-label">Cargo próximo al ${getBillingDay(c.id)}</div>
          <div class="stat-val" style="color:#fde68a">${fmtCLP(qCLP)}</div>
          <div style="font-size:10px;color:var(--text2);margin-top:3px">cuotas a pagar (incl. arrastres)</div></div>
        <div class="stat-cell"><div class="stat-label">Disponible CLP</div>
          <div class="stat-val" style="color:var(--green)">${fmtCLP(disp)}</div></div>
        <div class="stat-cell"><div class="stat-label">Transacciones</div><div class="stat-val">${txs.length}</div></div>
        ${c.limitUSD>0?`
        <div class="stat-cell"><div class="stat-label">Gastado USD</div><div class="stat-val">${fmtUSD(sUSD)}</div></div>
        <div class="stat-cell"><div class="stat-label">Cargo USD al ${getBillingDay(c.id)}</div><div class="stat-val" style="color:#fde68a">${fmtUSD(qUSD)}</div></div>
        <div class="stat-cell"><div class="stat-label">Disponible USD</div><div class="stat-val" style="color:var(--green)">${fmtUSD(c.limitUSD-sUSD)}</div></div>`:''}
      </div>`;
    c2.appendChild(d);
    const rec=getCycleTxs(c.id).sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,3);
    if(rec.length){
      const w=document.createElement('div');
      w.style.cssText='padding:0 20px 14px;display:flex;flex-direction:column;gap:7px';
      w.innerHTML='<div style="font-size:11px;color:var(--text2);margin-bottom:3px;text-transform:uppercase;letter-spacing:.5px">Ultimas transacciones</div>'+rec.map(txHTML).join('');
      c2.appendChild(w);
    }
  });
}

function renderDebito(){
  const txs=debitoThisMonth();
  const propios=txs.filter(t=>!esPrestada(t)); // los totales excluyen las prestadas
  const tot=propios.reduce((s,t)=>s+t.amount,0),n=propios.length;
  const avg=n?tot/n:0,mx=n?Math.max(...propios.map(t=>t.amount)):0;
  document.getElementById('debit-summary').innerHTML=`
    <div class="ds-label">Debito este mes</div><div class="ds-amount">${fmtCLP(tot)}</div>
    <div class="ds-sub">${n} transacciones</div>
    <div class="debit-stats">
      <div class="debit-stat"><div class="dl">Promedio por gasto</div><div class="dv">${fmtCLP(avg)}</div></div>
      <div class="debit-stat"><div class="dl">Mayor gasto</div><div class="dv">${fmtCLP(mx)}</div></div>
    </div>`;
  document.getElementById('debit-count').textContent=txs.length+' movimiento'+(txs.length!==1?'s':'');
  const list=document.getElementById('debit-list');
  const sorted=[...txs].sort((a,b)=>new Date(b.date)-new Date(a.date));
  list.innerHTML=sorted.length?sorted.map(t=>txHTML({...t,_isDebit:true})).join('')
    :'<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg><h3>Sin gastos debito</h3><p>Importa una cartola o toca + para agregar</p></div>';
}

let importBank='bci', importType='debito', pendingRows=[];

// xlsx (SheetJS, ~880KB) cargado bajo demanda, solo al importar/conciliar una
// cartola Excel: sacarlo del arranque ahorra esa descarga en cada apertura.
// Mismo patron (y mismo hash SRI) que loadJsPDF/loadPdfJs.
let _xlsxPromise=null;
function loadXLSX(){
  if(window.XLSX) return Promise.resolve();
  if(!_xlsxPromise){
    _xlsxPromise=new Promise((res,rej)=>{
      const s=document.createElement('script');
      s.src='https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js';
      s.integrity='sha512-r22gChDnGvBylk90+2e/ycr3RVrDi8DIOkIGNhJlKfuyQM4tIRAI062MaV8sfjQKYVGjOBaZBOA87z+IhZE9DA==';
      s.crossOrigin='anonymous'; s.referrerPolicy='no-referrer';
      s.onload=res;
      s.onerror=()=>{ _xlsxPromise=null; rej(new Error('No se pudo cargar el lector de Excel (¿sin conexión?)')); };
      document.head.appendChild(s);
    });
  }
  return _xlsxPromise;
}

function selectImportType(type){
  importType=type;
  document.getElementById('chip-type-debito').classList.toggle('active', type==='debito');
  document.getElementById('chip-type-credito').classList.toggle('active', type==='credito');
  const hint=document.getElementById('import-hint');
  if(hint) hint.textContent = type==='credito'
    ? 'Cartola de tarjeta de crédito (.xls / .xlsx / .csv)'
    : 'Cartola de cuenta corriente (.xls / .xlsx / .csv)';
  renderImportBankChips(); // los bancos dependen del tipo (débito = cuentas, crédito = tarjetas)
}

function selectImportBank(bank){
  importBank=bank;
  const list = importType==='debito' ? Object.values(DEBITS) : creditCards();
  list.forEach(c=>{
    const el=document.getElementById('chip-'+c.id);
    if(el) el.classList.toggle('active', c.id===bank);
  });
}
function handleFileUpload(evt){
  const file=evt.target.files[0];
  if(!file)return;
  const isCSV=file.name.toLowerCase().endsWith('.csv');
  const reader=new FileReader();
  reader.onload=async function(e){
    try{
      let rows;
      if(isCSV){
        rows=parseCSV(e.target.result);
      }else{
        await loadXLSX();
        const wb=XLSX.read(e.target.result,{type:'array'});
        const ws=wb.Sheets[wb.SheetNames[0]];
        rows=XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:''});
      }
      pendingRows=parseCartola(rows,importBank);
      showPreview(pendingRows);
    }catch(err){
      console.error('Error cartola:',err);
      showToast('Error al leer el archivo: '+err.message,'var(--red)');
    }
  };
  if(isCSV)reader.readAsText(file,'UTF-8');else reader.readAsArrayBuffer(file);
  evt.target.value='';
}
function parseCSV(text){
  return text.split(/\r?\n/).filter(l=>l.trim()).map(l=>{
    const cols=[];let cur='',inQ=false;
    for(let i=0;i<l.length;i++){
      if(l[i]==='"'){inQ=!inQ;}
      else if((l[i]===','||l[i]===';')&&!inQ){cols.push(cur.trim());cur='';}
      else cur+=l[i];
    }
    cols.push(cur.trim());return cols;
  });
}
function parseMonto(raw){
  // Si ya es número (raw:true de SheetJS), devolver directo
  if(typeof raw==='number') return Math.abs(raw);
  // Si es string, limpiar formato chileno (puntos=miles, coma=decimal)
  const s=String(raw||'').trim().replace(/\$/g,'').replace(/\s/g,'');
  // Quitar puntos de miles y convertir coma decimal a punto
  const limpio=s.replace(/\./g,'').replace(',','.');
  return Math.abs(parseFloat(limpio.replace(/[^0-9.-]/g,''))||0);
}

function parseFecha(raw){
  // Número serial de Excel (raw:true) → convertir a fecha
  if(typeof raw==='number' && raw>10000){
    // Excel epoch: 1 enero 1900 = día 1 (con bug del año bisiesto 1900)
    const excelEpoch=new Date(1899,11,30,12,0,0);
    const fecha=new Date(excelEpoch.getTime()+raw*86400000);
    return isNaN(fecha.getTime())?null:fecha;
  }
  const s=String(raw||'').trim();
  // DD-MM-YYYY o DD/MM/YYYY o DD.MM.YYYY
  const dm=s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
  // YYYY-MM-DD
  const ym=s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  let y,m,d;
  if(dm){
    d=parseInt(dm[1]); m=parseInt(dm[2]);
    y=dm[3].length===2?2000+parseInt(dm[3]):parseInt(dm[3]);
  } else if(ym){
    y=parseInt(ym[1]); m=parseInt(ym[2]); d=parseInt(ym[3]);
  } else return null;
  // Crear fecha local (sin UTC offset)
  const fecha=new Date(y,m-1,d,12,0,0);
  return isNaN(fecha.getTime())?null:fecha;
}

function parseCartola(rows, bank){
  if(rows.length<2) return [];

  // Limpiar filas vacías al inicio
  while(rows.length>0 && rows[0].every(c=>!String(c||'').trim())) rows.shift();

  // Detectar fila de encabezado buscando columna FECHA
  let hr=-1, dc=-1, descC=-1, ac=-1, cargoC=-1, abonoC=-1, cuotasC=-1;
  for(let i=0;i<Math.min(25,rows.length);i++){
    const r=rows[i].map(c=>String(c||'').toUpperCase().trim());
    const di=r.findIndex(c=>c==='FECHA'||c==='DATE'||c==='F.TRANSACCION'||c==='FECHA TRANSACCIÓN'||c==='FECHA TRANSACCION');
    if(di<0) continue;
    hr=i; dc=di;

    // Buscar columna descripción por nombre
    descC = r.findIndex(c=>c.includes('DESCRI')||c.includes('DETALLE')||c.includes('GLOSA')||c.includes('CONCEPTO')||c.includes('COMERCIO'));

    // Buscar monto — incluir variantes con paréntesis y símbolos
    ac = r.findIndex(c=>c.replace(/[^A-Z]/g,'').includes('MONTO')||c.replace(/[^A-Z]/g,'').includes('IMPORTE')||c.replace(/[^A-Z]/g,'').includes('VALOR'));
    cargoC = r.findIndex(c=>c.includes('CARGO')||c==='DÉBITO'||c==='DEBITO');
    abonoC = r.findIndex(c=>c.includes('ABONO')||c==='CRÉDITO'||c==='CREDITO'||c==='HABER');
    cuotasC= r.findIndex(c=>c.includes('CUOTA'));
    break;
  }
  if(hr<0){ hr=0; dc=0; descC=1; ac=2; }

  // Si no encontramos descripción por nombre, inferir por posición
  // BCI crédito: Fecha(0)|Código(1)|Ciudad(2)|Descripción(3)|Tipo(4)|Monto(5)
  // En ese caso descC sería -1 → usar columna después del posible "código"
  if(descC<0){
    // Intentar detectar columna de descripción buscando la más larga en datos
    const sample=rows.slice(hr+1,hr+5);
    let bestCol=-1, bestLen=0;
    if(sample.length>0){
      for(let col=0;col<(sample[0]||[]).length;col++){
        if(col===dc||col===ac||col===cargoC||col===abonoC) continue;
        const avgLen=sample.reduce((s,r)=>s+String(r[col]||'').trim().length,0)/sample.length;
        if(avgLen>bestLen){bestLen=avgLen;bestCol=col;}
      }
    }
    descC=bestCol>=0?bestCol:dc+1;
  }

  const res=[];
  for(let i=hr+1;i<rows.length;i++){
    const r=rows[i];
    if(!r || r.every(c=>!String(c||'').trim())) continue;

    const rawDate = String(r[dc]||'').trim();
    const rawDesc = String(r[descC]||'').trim();

    // Skip si no hay fecha válida
    const fecha = parseFecha(rawDate);
    if(!fecha) continue;

    // Monto: prioridad monto > cargo > abono > última columna numérica
    let amount=0;
    if(ac>=0)       amount=parseMonto(r[ac]);
    if(!amount && cargoC>=0) amount=parseMonto(r[cargoC]);
    if(!amount && abonoC>=0) amount=parseMonto(r[abonoC]);
    if(!amount){
      // Buscar la ÚLTIMA columna con valor numérico > 100 (evitar códigos)
      for(let col=r.length-1;col>=0;col--){
        if(col===dc||col===descC) continue;
        const v=parseMonto(r[col]);
        if(v>=100){ amount=v; break; }
      }
    }
    if(!amount) continue;

    // Cuotas
    let cuotas=1;
    if(cuotasC>=0){
      const m=String(r[cuotasC]||'').match(/(\d+)/);
      if(m) cuotas=parseInt(m[1]);
    }

    // Limpiar descripción BCI: quitar "COMPRAS", "SAN CC 03-03", "CF 03-03", ciudad pegada
    const desc=(rawDesc||'Importado')
      .replace(/\bCOMPRAS\b/gi,'')
      .replace(/\bSAN\s+CC\s+\d+-\d+\b/gi,'')
      .replace(/\bCC\s+\d+-\d+\b/gi,'')
      .replace(/\bCF\s+\d+-\d+\b/gi,'')
      .replace(/\bDP\s+\*/gi,'')
      .replace(/\s{2,}/g,' ').trim()||'Importado';

    res.push({
      id:'imp_'+Date.now()+'_'+i,
      bank, rawDesc, desc, cuotas,
      date: fecha.toISOString(),
      amount
    });
  }
  return res;
}
function showPreview(rows){
  if(!rows.length){showToast('No se encontraron transacciones','var(--yellow)');return}
  document.getElementById('preview-count').textContent=rows.length+' movimientos';
  document.getElementById('preview-table').innerHTML='<thead><tr><th>Fecha</th><th>Descripcion</th><th>Monto</th></tr></thead><tbody>'
    +rows.slice(0,50).map(r=>'<tr><td>'+new Date(r.date).toLocaleDateString('es-CL')+'</td><td style="max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(r.rawDesc)+'</td><td style="font-weight:600">'+fmtCLP(r.amount)+'</td></tr>').join('')+'</tbody>';
  document.getElementById('preview-box').classList.add('visible');
}
function discardPreview(){pendingRows=[];document.getElementById('preview-box').classList.remove('visible');}
function confirmImport(){
  if(!pendingRows.length)return;
  const n=pendingRows.length;
  if(importType==='credito'){
    // Guardar todos primero
    const newTxs=pendingRows.map(r=>({
      id:r.id, cardId:importBank, amount:r.amount, desc:r.desc,
      cuotas:r.cuotas||1, currency:'CLP',
      date:r.date, source:'cartola',
      catId:autoCategorize(r.desc)||''
    }));
    saveC([...getC(),...newTxs]);
    // Preparar cola de splits con opción "Aplicar a todos / No aplicar a ninguno"
    const splitItems=pendingRows.map(r=>({
      txId:r.id, amount:r.amount, desc:r.desc,
      cuotas:r.cuotas||1, currency:'CLP', cardId:importBank, type:'credito'
    }));
    pendingRows=[];
    document.getElementById('preview-box').classList.remove('visible');
    renderDebito(); renderDashboard();
    showToast(n+' movimientos importados');
    // Abrir modal de split uno por uno con botones extra
    if(splitItems.length>0){
      _splitQueue=[...splitItems];
      _splitImportMode=true; // modo importación: mostrar botones "Todos/Ninguno"
      setTimeout(()=>processSplitQueue(),400);
    }
  } else {
    const newTxs=pendingRows.map(r=>({
      id:r.id, bank:importBank, amount:r.amount, desc:r.desc,
      currency:'CLP', date:r.date, source:'cartola',
      catId:autoCategorize(r.desc)||''
    }));
    saveD([...getD(),...newTxs]);
    pendingRows=[];
    document.getElementById('preview-box').classList.remove('visible');
    renderDebito(); renderDashboard();
    showToast(n+' movimientos importados como débito');
  }
}

let activeFilter='all', activeDateFilter='ciclo';

function renderHistorial(){
  // Date filter chips
  const dateFilters=[
    {id:'ciclo',label:'Este ciclo'},
    {id:'mes',label:'Este mes'},
    {id:'mes-ant',label:'Mes anterior'},
    {id:'todo',label:'Todo'},
  ];
  document.getElementById('hist-date-filters').innerHTML=dateFilters.map(f=>
    `<button class="hdf-chip ${activeDateFilter===f.id?'active':''}" onclick="setDateFilter('${f.id}')">${f.label}</button>`
  ).join('');

  // Type filter chips
  const filters=[{id:'all',label:'Todos'},{id:'credito',label:'Credito'},{id:'debito',label:'Debito'}]
    .concat(Object.values(CARDS).map(c=>({id:c.id,label:c.bank})))
    .concat(Object.values(DEBITS).filter(d=>!CARDS[d.id]).map(d=>({id:d.id,label:d.bank})));
  document.getElementById('filter-row').innerHTML=filters.map(f=>`<button class="filter-chip ${activeFilter===f.id?'active':''}" onclick="setFilter('${f.id}')">${f.label}</button>`).join('');

  // Date range ('todo' => null, sin filtro)
  const rango=rangoPeriodo(activeDateFilter);
  const dateStart=rango?rango.start:null, dateEnd=rango?rango.end:null;

  // Search term
  const searchTerm=(document.getElementById('hist-search-input')?.value||'').trim().toLowerCase();

  let all=[];
  if(activeFilter==='all'||activeFilter==='credito'||CARDS[activeFilter])
    all=[...all,...getC().filter(t=>activeFilter==='all'||activeFilter==='credito'||t.cardId===activeFilter)];
  if(activeFilter==='all'||activeFilter==='debito'||CARDS[activeFilter]||DEBITS[activeFilter])
    all=[...all,...getD().filter(t=>activeFilter==='all'||activeFilter==='debito'||t.bank===activeFilter).map(t=>({...t,_isDebit:true}))];

  // Apply date filter
  if(dateStart&&dateEnd){
    all=all.filter(t=>{const d=new Date(t.date);return d>=dateStart&&d<=dateEnd;});
  }

  // Apply search filter
  if(searchTerm){
    all=all.filter(t=>(t.desc||'').toLowerCase().includes(searchTerm));
  }

  all.sort((a,b)=>new Date(b.date)-new Date(a.date));
  document.getElementById('hist-subtitle').textContent=all.length+' movimiento'+(all.length!==1?'s':'');
  document.getElementById('hist-list').innerHTML=all.length?all.map(txHTML).join('')
    :'<div class="empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><h3>Sin resultados</h3><p>Prueba con otro filtro o búsqueda</p></div>';
}
function setFilter(id){activeFilter=id;renderHistorial();}
function setDateFilter(id){activeDateFilter=id;renderHistorial();}

let activeDeudasStatusFilter='pendiente';

function getDeudaType(d){
  if(d.type) return d.type;
  if(getD().find(t=>t.id===d.txId)) return 'debito';
  return 'credito';
}
// ── Deudas por cuota (arrastre estilo "¿Qué debo?") ────────────────────────
// Estado de pago por cuota. Compatibilidad con deudas viejas (solo tenian d.paid).
function cuotaPagada(d,k){ return Array.isArray(d.paidCuotas)?d.paidCuotas.includes(k):!!d.paid; }
function toggleCuotaPagada(debtId,k,val){
  const ds=getDeudas();
  const d=ds.find(x=>x.id===debtId);
  if(!d) return;
  const n=Math.max(1,d.cuotas||1);
  // inicializa paidCuotas desde el estado legacy (d.paid = todas / ninguna)
  let set=Array.isArray(d.paidCuotas)?d.paidCuotas.slice():(d.paid?Array.from({length:n},(_,i)=>i+1):[]);
  set=set.filter(x=>x!==k);
  if(val) set.push(k);
  set.sort((a,b)=>a-b);
  d.paidCuotas=set;
  d.paid=set.length>=n;                 // "pagada" = todas las cuotas cobradas
  d.paidDate=d.paid?new Date().toISOString():null;
  saveDeudas(ds);
}
// Expande cada deuda en sus cuotas VENCIDAS (hasta el ciclo actual), con nro de
// cuota y a que ciclo pertenece. Misma logica de ciclos que "¿Que debo?".
// El dia de corte es el de la TARJETA de la compra asociada (via txId), no el
// global: si algun dia las tarjetas cierran en dias distintos, cada deuda se
// asigna al ciclo correcto. Fallback al global para deudas de debito o cuya
// compra ya no existe (hoy es equivalente: todas cierran el mismo dia).
function deudaInstallments(){
  const txById={};
  getC().forEach(t=>{txById[t.id]=t;});
  const hoy=new Date();
  const out=[];
  getDeudas().forEach(d=>{
    const tx=txById[d.txId];
    const cutDay=getBillingDay(tx&&tx.cardId);
    const curIdx=queDeboCycleIndex(hoy, cutDay);
    const n=Math.max(1,d.cuotas||1);
    const base=queDeboCycleIndex(d.date, cutDay)+(d.cycleOffset||0); // "aplazar" corre la deuda de ciclo
    // el interes se reparte: la deuda escala con el factor de la compra (opcion B)
    const per=(d.deudaPerCuota!=null?d.deudaPerCuota:(d.deudaTotal||0)/n)*factorFinanciado(tx);
    for(let k=1;k<=n;k++){
      const idx=base+(k-1);
      if(idx>curIdx) break;             // cuota futura, aun no vencida
      const section=idx===curIdx?'actual':(idx===curIdx-1?'anterior':'antiguas');
      out.push({d, k, n, amt:per, idx, section, paid:cuotaPagada(d,k)});
    }
  });
  return out;
}
function marcarCuotaCobrada(debtId,k){ toggleCuotaPagada(debtId,k,true); renderDeudas(); renderDashboard(); showToast('✅ Cuota cobrada'); }
function revertirCuotaCobrada(debtId,k){ toggleCuotaPagada(debtId,k,false); renderDeudas(); renderDashboard(); showToast('↩️ Cuota revertida','var(--yellow)'); }

// ── Aplazar compra a otro ciclo (el banco aun no la factura) ───────────────
// Corre la compra de credito Y sus deudas asociadas un ciclo hacia adelante
// (delta +1) o hacia atras (delta -1). Se pueden aplazar varias veces.
function cycleOffsetDeTx(txId){
  const t=getC().find(x=>x.id===txId);
  if(t) return t.cycleOffset||0;
  const d=getDeudas().find(x=>x.txId===txId);
  return d?(d.cycleOffset||0):0;
}
function aplazarCompra(txId, delta){
  let refreshed=false;
  const c=getC(); let cc=false;
  c.forEach(t=>{ if(t.id===txId){ t.cycleOffset=Math.max(0,(t.cycleOffset||0)+delta); cc=true; } });
  if(cc) saveC(c);
  const ds=getDeudas(); let dc=false;
  ds.forEach(d=>{ if(d.txId===txId){ d.cycleOffset=Math.max(0,(d.cycleOffset||0)+delta); dc=true; } });
  if(dc) saveDeudas(ds);
  if(!cc && !dc){ return; }
  renderDashboard(); renderDebito(); renderHistorial(); renderDeudas();
  const qd=document.getElementById('quedebo-overlay');
  if(qd && qd.classList.contains('open')) renderQueDebo();
  const off=cycleOffsetDeTx(txId);
  showToast(delta>0?('⏳ Aplazada '+(off>1?'('+off+' ciclos)':'al próximo ciclo')):(off>0?'↩️ Traída un ciclo atrás':'↩️ Reactivada en su ciclo'));
}
// Etiqueta "APLAZADA" para las listas
function aplazadaTag(off){ return off>0?` <span style="font-size:9px;font-weight:700;color:#eab308;background:rgba(251,191,36,.15);padding:1px 5px;border-radius:5px;vertical-align:middle">⏳ APLAZADA${off>1?' '+off+'x':''}</span>`:''; }
// Botones de aplazar/reactivar (para ¿Qué debo? y Deudas)
function aplazarControlHTML(txId, off){
  const b='font-size:10px;font-weight:600;padding:3px 8px;border-radius:7px;border:1px solid var(--border);background:var(--bg3);color:var(--text2);cursor:pointer';
  const id=escJsAttr(txId); // el txId puede venir de fuentes externas (sync de correos)
  if(off>0) return `<button onclick="aplazarCompra('${id}',1)" style="${b}">⏳ Aplazar +1</button><button onclick="aplazarCompra('${id}',-1)" style="${b};color:var(--accent2);border-color:var(--accent2)">↩ Reactivar</button>`;
  return `<button onclick="aplazarCompra('${id}',1)" style="${b}">⏳ Aún no facturada · Aplazar</button>`;
}

function markAllCyclePaid(){
  const pend=deudaInstallments().filter(i=>i.section==='anterior'&&!i.paid);
  pend.forEach(i=>toggleCuotaPagada(i.d.id,i.k,true));
  renderDeudas();renderDashboard();
  if(pend.length) showToast(pend.length+' cuota'+(pend.length!==1?'s':'')+' cobrada'+(pend.length!==1?'s':'')+' ✓');
  else showToast('No hay cuotas pendientes en este ciclo','var(--yellow)');
}
// Marca cobradas TODAS las cuotas pendientes de UNA persona dentro de un ciclo
// (section: 'actual' | 'anterior' | 'antiguas'). Es reversible cuota por cuota.
function markPersonSectionPaid(person, section){
  const pend=deudaInstallments().filter(i=>i.d.person===person&&i.section===section&&!i.paid);
  pend.forEach(i=>toggleCuotaPagada(i.d.id,i.k,true));
  renderDeudas();renderDashboard();
  if(pend.length) showToast(pend.length+' cuota'+(pend.length!==1?'s':'')+' de '+person+' cobrada'+(pend.length!==1?'s':'')+' ✓');
  else showToast('No hay cuotas pendientes','var(--yellow)');
}
function renderDeudas(){
  const todasDeudas=getDeudas();
  const allInst=deudaInstallments();
  const pendInst=allInst.filter(i=>!i.paid);
  const totalPend=pendInst.reduce((s,i)=>s+i.amt,0);

  document.getElementById('deudas-summary-box').innerHTML=`
    <div class="ds-label">Total por cobrar</div>
    <div class="ds-amount">${fmtCLP(totalPend)}</div>
    <div style="font-size:12px;color:var(--text2)">${pendInst.length} cuota${pendInst.length!==1?'s':''} por cobrar</div>`;

  document.getElementById('deudas-date-filters').innerHTML='';

  const statusFilters=[{id:'pendiente',label:'Pendientes'},{id:'pagado',label:'Pagadas'},{id:'all',label:'Todas'}];
  document.getElementById('deudas-filter-row').innerHTML=statusFilters.map(f=>
    `<button class="filter-chip ${activeDeudasStatusFilter===f.id?'active':''}" onclick="setDeudasStatusFilter('${f.id}')">${f.label}</button>`
  ).join('');

  const curCycle=getCycle();
  const prevCycle=getPrevCycle();
  const searchTerm=(document.getElementById('deudas-search-input')?.value||'').trim().toLowerCase();

  let inst=allInst;
  if(activeDeudasStatusFilter==='pendiente') inst=inst.filter(i=>!i.paid);
  else if(activeDeudasStatusFilter==='pagado') inst=inst.filter(i=>i.paid);
  if(searchTerm) inst=inst.filter(i=>(i.d.desc||'').toLowerCase().includes(searchTerm));

  document.getElementById('deudas-subtitle').textContent=inst.length+' cuota'+(inst.length!==1?'s':'');

  const content=document.getElementById('deudas-content');
  if(!todasDeudas.length){
    content.innerHTML='<div class="empty" style="margin-top:30px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg><h3>Sin deudas</h3><p>Cuando dividas una compra aparecerá aquí</p></div>';
    return;
  }
  if(!inst.length){
    content.innerHTML='<div class="empty" style="margin-top:20px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg><h3>Sin resultados</h3><p>Prueba con otro filtro o búsqueda</p></div>';
    return;
  }

  const fmtD=d=>d.toLocaleDateString('es-CL',{day:'numeric',month:'short'});

  function renderInstItem(it){
    const d=it.d;
    const tipo=getDeudaType(d);
    const tipoBadge=`<span class="deuda-type-badge ${tipo}">${tipo==='debito'?'Débito':'Crédito'}</span>`;
    const dateStr=new Date(d.date).toLocaleDateString('es-CL',{day:'2-digit',month:'short',year:'numeric'});
    const cuotaStr=it.n>1?` · cuota ${it.k}/${it.n}`:'';
    const off=d.cycleOffset||0;
    // Aplazar solo aplica a credito (el debito ya esta pagado al instante)
    const aplazarLine=(tipo==='credito'&&!it.paid)?`<div style="flex-basis:100%;display:flex;gap:6px;margin-top:8px">${aplazarControlHTML(d.txId, off)}</div>`:'';
    return `<div class="deuda-item ${it.paid?'paid':''}" style="flex-wrap:wrap">
      <div class="deuda-item-info">
        <div class="deuda-item-title">${tipoBadge}<span class="deuda-item-desc">${esc(d.desc)}</span>${aplazadaTag(off)}</div>
        <div class="deuda-item-meta">${dateStr}${cuotaStr}${it.paid?' · ✅ Cobrada':''}</div>
      </div>
      <div class="deuda-item-amount">
        <div class="da ${it.paid?'paid':''}">${fmtCLP(it.amt)}</div>
        ${!it.paid?`<button class="btn-paid" onclick="marcarCuotaCobrada('${d.id}',${it.k})">✓ Cobrado</button>`
                 :`<button class="btn-paid done" onclick="revertirCuotaCobrada('${d.id}',${it.k})">↩ Revertir</button>`}
      </div>
      ${aplazarLine}
    </div>`;
  }

  function renderSection(icon,title,dateRange,items,section){
    if(!items.length) return '';
    const byPerson={};
    items.forEach(it=>{if(!byPerson[it.d.person])byPerson[it.d.person]=[];byPerson[it.d.person].push(it);});
    const totalSec=items.filter(it=>!it.paid).reduce((s,it)=>s+it.amt,0);
    const unpaidCount=items.filter(it=>!it.paid).length;
    const markAllBtn=section==='anterior'&&unpaidCount>0
      ?`<button class="btn-mark-all-cycle" onclick="markAllCyclePaid()">✓ Marcar todo cobrado (${unpaidCount})</button>`:'';
    const cardsHTML=Object.entries(byPerson).map(([person,pItems])=>{
      const pendTotal=pItems.filter(i=>!i.paid).reduce((s,i)=>s+i.amt,0);
      const pendCount=pItems.filter(i=>!i.paid).length;
      // Acciones al pie de la tarjeta (fila propia, botones parejos): cobrar de golpe
      // todas las cuotas pendientes de esta persona en este ciclo, y compartir.
      const actions=pendCount>0?`<div class="deuda-person-actions">
        <button class="dp-btn dp-btn-cobrar" onclick="markPersonSectionPaid('${escJsAttr(person)}','${section}')">✓ Cobrar todo (${pendCount})</button>
        <button class="dp-btn dp-btn-share" onclick="compartirDeuda('${escJsAttr(person)}','${section}')">📤 Compartir</button>
      </div>`:'';
      return `<div class="deuda-person-card">
        <div class="deuda-person-header"><h3>👤 ${esc(person)}</h3><span class="deuda-total">${pendTotal>0?fmtCLP(pendTotal):'Al día ✅'}</span></div>
        ${pItems.sort((a,b)=>(new Date(b.d.date)-new Date(a.d.date))||a.k-b.k).map(renderInstItem).join('')}
        ${actions}
      </div>`;
    }).join('');
    return `<div class="cycle-section">
      <div class="cycle-section-header">
        <div><span class="cycle-label">${icon} ${title}</span><span class="cycle-dates">${dateRange}</span></div>
        ${totalSec>0?`<span class="cycle-total-badge">${fmtCLP(totalSec)}</span>`:'<span class="cycle-total-badge paid">Al día ✅</span>'}
      </div>
      ${markAllBtn}${cardsHTML}
    </div>`;
  }

  const antiguas=inst.filter(i=>i.section==='antiguas');
  const anterior=inst.filter(i=>i.section==='anterior');
  const actual=inst.filter(i=>i.section==='actual');

  content.innerHTML=[
    renderSection('📦','Cuotas anteriores','antes del '+fmtD(prevCycle.start),antiguas,'antiguas'),
    renderSection('📅','Ciclo anterior',fmtD(prevCycle.start)+' – '+fmtD(prevCycle.end),anterior,'anterior'),
    renderSection('🔄','Ciclo actual',fmtD(curCycle.start)+' – '+fmtD(curCycle.end),actual,'actual'),
  ].join('');
}
function setDeudasStatusFilter(id){activeDeudasStatusFilter=id;renderDeudas();}
// ── Compartir como PDF (libreria cargada bajo demanda, no afecta el arranque) ──
let _jspdfPromise=null;
function loadJsPDF(){
  if(window.jspdf&&window.jspdf.jsPDF) return Promise.resolve();
  if(!_jspdfPromise){
    _jspdfPromise=new Promise((res,rej)=>{
      const s=document.createElement('script');
      s.src='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.integrity='sha512-qZvrmS2ekKPF2mSznTQsxqPgnpkI4DNTlrdUmTzrDgektczlKNRRhy5X5AAOnx5S09ydFYWWNSfcEqDTTHgtNA==';
      s.crossOrigin='anonymous'; s.referrerPolicy='no-referrer';
      s.onload=res; s.onerror=rej;
      document.head.appendChild(s);
    });
  }
  return _jspdfPromise;
}
// jsPDF (fuentes estandar) no dibuja emojis; deja acentos latinos y quita el resto.
function pdfSafe(s){ return String(s==null?'':s).replace(/[^\x20-\xFF]/g,'').replace(/\s+/g,' ').trim(); }
// '#4CAF50' -> [76,175,80] (para colorear bloques del PDF con el color de su categoria)
function hexToRgb(hex){
  const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||''));
  if(!m) return null;
  const n=parseInt(m[1],16);
  return [(n>>16)&255,(n>>8)&255,n&255];
}
function bloquesATexto(tituloDoc,bloques){
  const L=[pdfSafe(tituloDoc),''];
  bloques.forEach(b=>{
    L.push(pdfSafe(b.titulo)+(b.subtitulo?' — '+pdfSafe(b.subtitulo):''));
    L.push('─────────────────────');
    b.rows.forEach(r=>L.push('• '+pdfSafe(r.desc)+(r.sub?' ('+pdfSafe(r.sub)+')':'')+' — '+r.monto));
    L.push(pdfSafe(b.total.label)+': '+b.total.value);
    L.push('');
  });
  return L.join('\n').trim();
}
// Estilo "ejecutivo" (informe de gastos): tablas sobrias con columnas alineadas,
// sin puntos de color ni barras. Filas admiten col1 (columna fija de fecha) y
// pct (porcentaje secundario); el total admite color 'green'/'red' (ahorro/deficit).
function _pdfEjecutivo(doc,bloques,opts){
  const W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight(), M=48;
  const INK=[24,28,38], GRY=[122,128,142], LN=[205,209,218], LNSOFT=[234,236,241], AC=[108,99,255], GREEN=[21,128,61], RED=[185,28,28];
  const setF=(st,sz,col)=>{ doc.setFont('helvetica',st); doc.setFontSize(sz); doc.setTextColor.apply(doc,col); };
  // Cabecera (solo primera pagina)
  setF('bold',10,AC); doc.text('MISGASTOS', M, 52, {charSpace:2});
  setF('normal',8.5,GRY); doc.text('Generado el '+new Date().toLocaleDateString('es-CL'), W-M, 52, {align:'right'});
  setF('bold',21,INK); doc.text(pdfSafe(opts.tituloPrincipal||'Informe'), M, 84);
  if(opts.subtitulo){ setF('normal',10,GRY); doc.text(pdfSafe(opts.subtitulo), M, 101); }
  doc.setDrawColor.apply(doc,INK); doc.setLineWidth(1.1); doc.line(M,114,W-M,114);
  let y=144;
  const nl=h=>{ if(y+h>H-58){ doc.addPage(); y=66; } };
  bloques.forEach(b=>{
    nl(72);
    // Titulo de seccion en mayusculas + regla fina
    setF('bold',9,GRY); doc.text(pdfSafe(b.titulo).toUpperCase(), M, y, {charSpace:1.1});
    if(b.subtitulo){ setF('normal',8.5,GRY); doc.text(pdfSafe(b.subtitulo), W-M, y, {align:'right'}); }
    y+=6; doc.setDrawColor.apply(doc,LN); doc.setLineWidth(0.8); doc.line(M,y,W-M,y);
    y+=17;
    b.rows.forEach((r,idx)=>{
      const rh=r.sub?27:19;
      nl(rh+6);
      const dx=r.col1?M+64:M;
      if(r.col1){ setF('normal',8.5,GRY); doc.text(pdfSafe(r.col1), M, y); }
      setF('normal',10,INK); doc.text(pdfSafe(r.desc), dx, y);
      if(r.pct){ setF('normal',8.5,GRY); doc.text(String(r.pct), W-M-80, y, {align:'right'}); }
      setF('bold',10,INK); doc.text(String(r.monto), W-M, y, {align:'right'});
      if(r.sub){ setF('normal',7.5,GRY); doc.text(pdfSafe(r.sub), dx, y+10); }
      if(idx<b.rows.length-1){
        const ly=y+(r.sub?16:7.5);
        doc.setDrawColor.apply(doc,LNSOFT); doc.setLineWidth(0.4); doc.line(M,ly,W-M,ly);
      }
      y+=rh;
    });
    // Total del bloque: regla firme + fila en negrita
    nl(34);
    doc.setDrawColor.apply(doc,INK); doc.setLineWidth(0.9); doc.line(M,y-10,W-M,y-10);
    setF('bold',10.5,INK); doc.text(pdfSafe(b.total.label), M, y+4);
    const tc=b.total.color==='green'?GREEN:(b.total.color==='red'?RED:INK);
    setF('bold',11,tc); doc.text(String(b.total.value), W-M, y+4, {align:'right'});
    y+=38;
  });
  // Pie de pagina + numeracion en todas las paginas
  const nP=doc.getNumberOfPages();
  for(let p=1;p<=nP;p++){
    doc.setPage(p);
    doc.setDrawColor.apply(doc,LNSOFT); doc.setLineWidth(0.5); doc.line(M,H-40,W-M,H-40);
    setF('normal',7.5,GRY);
    doc.text('Generado con MisGastos · '+new Date().toLocaleDateString('es-CL'), M, H-27);
    doc.text('Página '+p+' de '+nP, W-M, H-27, {align:'right'});
  }
}
async function compartirPDF(filename,tituloDoc,bloques,opts){
  let ready=false;
  try{ await loadJsPDF(); ready=!!(window.jspdf&&window.jspdf.jsPDF); }catch(e){ ready=false; }
  if(!ready){ // sin libreria (offline): vuelve a texto como antes
    const text=bloquesATexto(tituloDoc,bloques);
    if(navigator.share) navigator.share({text}).catch(()=>{});
    else navigator.clipboard.writeText(text).then(()=>showToast('✅ Copiado al portapapeles')).catch(()=>showToast('No se pudo copiar','var(--yellow)'));
    return;
  }
  const { jsPDF }=window.jspdf;
  const doc=new jsPDF({unit:'pt',format:'a4'});
  if(opts&&opts.estilo==='ejecutivo'){
    _pdfEjecutivo(doc,bloques,opts);
    return _compartirDocPDF(doc,filename,tituloDoc);
  }
  const W=doc.internal.pageSize.getWidth(), H=doc.internal.pageSize.getHeight(), M=40;
  const AC=[108,99,255], AC2=[167,139,250], INK=[33,37,48], GRY=[130,135,148], ZEB=[244,244,250], TOTBG=[238,235,255], BARBG=[229,229,236];
  const footer=()=>{ doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor.apply(doc,GRY); doc.text('Generado con MisGastos · '+new Date().toLocaleDateString('es-CL'), M, H-24); };
  // Cabecera con color de marca
  doc.setFillColor.apply(doc,AC); doc.rect(0,0,W,92,'F');
  doc.setTextColor(255,255,255);
  doc.setFont('helvetica','bold'); doc.setFontSize(22); doc.text('MisGastos', M, 46);
  doc.setFont('helvetica','normal'); doc.setFontSize(12); doc.text(pdfSafe(tituloDoc), M, 70);
  let y=124;
  const nl=h=>{ if(y+h>H-40){ footer(); doc.addPage(); y=56; } };
  bloques.forEach(b=>{
    const bc=b.color||AC2; // color del bloque (ej. color de la categoria); acento por defecto
    nl(96);
    // Encabezado del bloque: punto de color + titulo + subtitulo a la derecha
    doc.setFillColor.apply(doc,bc); doc.circle(M+4, y-4, 4, 'F');
    doc.setFont('helvetica','bold'); doc.setFontSize(14); doc.setTextColor.apply(doc,INK);
    doc.text(pdfSafe(b.titulo), M+14, y);
    if(b.subtitulo){ doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor.apply(doc,GRY); doc.text(pdfSafe(b.subtitulo), W-M, y, {align:'right'}); }
    y+=8; doc.setDrawColor.apply(doc,bc); doc.setLineWidth(1.5); doc.line(M,y,W-M,y); doc.setLineWidth(0.5); y+=6;
    // Barra de porcentaje (opcional): refleja la barra por categoria de la app
    if(typeof b.barPct==='number'){
      doc.setFillColor.apply(doc,BARBG); doc.roundedRect(M, y, W-2*M, 4, 2, 2, 'F');
      const bw=Math.max(4,(W-2*M)*Math.min(100,b.barPct)/100);
      doc.setFillColor.apply(doc,bc); doc.roundedRect(M, y, bw, 4, 2, 2, 'F');
      y+=12;
    }
    y+=8;
    // Filas con zebra; cada fila puede tener una sublinea gris (fecha, tarjeta...)
    b.rows.forEach((r,idx)=>{
      const hasBar=typeof r.barPct==='number';
      const rh=(r.sub?32:22)+(hasBar?9:0);
      nl(rh+2);
      if(idx%2===0){ doc.setFillColor.apply(doc,ZEB); doc.rect(M-6, y-13, W-2*M+12, rh, 'F'); }
      doc.setFont('helvetica','normal'); doc.setFontSize(11); doc.setTextColor.apply(doc,INK); doc.text(pdfSafe(r.desc), M, y);
      doc.setFont('helvetica','bold'); doc.text(String(r.monto), W-M, y, {align:'right'});
      if(r.sub){ doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor.apply(doc,GRY); doc.text(pdfSafe(r.sub), M, y+11); }
      if(hasBar){
        const by=y+(r.sub?15:6);
        doc.setFillColor.apply(doc,BARBG); doc.roundedRect(M, by, W-2*M-70, 3.5, 1.75, 1.75, 'F');
        const bw2=Math.max(3.5,(W-2*M-70)*Math.min(100,r.barPct)/100);
        doc.setFillColor.apply(doc,bc); doc.roundedRect(M, by, bw2, 3.5, 1.75, 1.75, 'F');
      }
      y+=rh;
    });
    // Total resaltado
    y+=8; nl(30);
    doc.setFillColor.apply(doc,TOTBG); doc.roundedRect(M-6, y-15, W-2*M+12, 26, 5, 5, 'F');
    doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.setTextColor.apply(doc,INK); doc.text(pdfSafe(b.total.label), M, y+2);
    doc.setTextColor.apply(doc,AC); doc.text(String(b.total.value), W-M, y+2, {align:'right'});
    y+=44;
  });
  footer();
  // Numeros de pagina en todas las paginas
  const nPages=doc.getNumberOfPages();
  for(let p=1;p<=nPages;p++){
    doc.setPage(p);
    doc.setFont('helvetica','normal'); doc.setFontSize(8); doc.setTextColor.apply(doc,GRY);
    doc.text('Página '+p+' de '+nPages, W-M, H-24, {align:'right'});
  }
  return _compartirDocPDF(doc,filename,tituloDoc);
}
// Comparte (o descarga) un documento jsPDF ya dibujado
async function _compartirDocPDF(doc,filename,tituloDoc){
  const blob=doc.output('blob');
  const file=new File([blob],filename,{type:'application/pdf'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{ await navigator.share({files:[file],title:pdfSafe(tituloDoc)}); }
    catch(e){ if(!e||e.name!=='AbortError') showToast('No se pudo compartir el PDF','var(--yellow)'); }
    return;
  }
  // Sin soporte para compartir archivos (ej. escritorio): descargar
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  showToast('PDF generado ✓');
}
function _rowsDeInstallments(items){
  return items.sort((a,b)=>(new Date(b.d.date)-new Date(a.d.date))||a.k-b.k).map(i=>({
    desc:i.d.desc,
    sub:new Date(i.d.date).toLocaleDateString('es-CL',{day:'2-digit',month:'short',year:'numeric'})+(i.n>1?' · cuota '+i.k+'/'+i.n:''),
    monto:fmtCLP(i.amt)
  }));
}
function _slugPersona(p){ return p.replace(/[^a-z0-9]+/gi,'_').replace(/^_+|_+$/g,'').toLowerCase()||'persona'; }

function compartirResumenDeudas(){
  const pend=deudaInstallments().filter(i=>!i.paid);
  if(!pend.length){showToast('No hay cuotas por cobrar','var(--yellow)');return;}
  const byPerson={};
  pend.forEach(i=>{if(!byPerson[i.d.person])byPerson[i.d.person]=[];byPerson[i.d.person].push(i);});
  const mes=new Date().toLocaleDateString('es-CL',{month:'long',year:'numeric'});
  const bloques=Object.entries(byPerson).map(([person,items])=>({
    titulo:person,
    rows:_rowsDeInstallments(items),
    total:{label:'Total que me debes',value:fmtCLP(items.reduce((s,i)=>s+i.amt,0))}
  }));
  compartirPDF('deudas_resumen.pdf','Resumen de deudas — '+(mes.charAt(0).toUpperCase()+mes.slice(1)),bloques);
}

// Comparte (PDF) las cuotas PENDIENTES de UNA persona en UN ciclo (section: antiguas|anterior|actual)
function compartirDeuda(person, section){
  const items=deudaInstallments().filter(i=>i.section===section&&!i.paid&&i.d.person===person);
  if(!items.length){showToast('Sin cuotas por cobrar','var(--yellow)');return;}
  const secLabel=section==='anterior'?'Ciclo anterior':section==='actual'?'Ciclo actual':'Cuotas anteriores';
  const bloque={
    titulo:person,
    subtitulo:secLabel+' · '+new Date().toLocaleDateString('es-CL'),
    rows:_rowsDeInstallments(items),
    total:{label:'Total que me debes',value:fmtCLP(items.reduce((s,i)=>s+i.amt,0))}
  };
  compartirPDF('deuda_'+_slugPersona(person)+'_'+section+'.pdf','Resumen de deuda',[bloque]);
}

function markDebtPaid(id){
  const ds=getDeudas();
  const idx=ds.findIndex(d=>d.id===id);
  if(idx<0)return;
  ds[idx].paid=true; ds[idx].paidDate=new Date().toISOString();
  saveDeudas(ds);
  renderDeudas();
  showToast('✅ Deuda marcada como pagada');
}
function unmarkDebtPaid(id){
  const ds=getDeudas();
  const idx=ds.findIndex(d=>d.id===id);
  if(idx<0)return;
  ds[idx].paid=false; ds[idx].paidDate=null;
  saveDeudas(ds);
  renderDeudas();
  showToast('↩️ Deuda revertida a pendiente','var(--yellow)');
}

function getBillingDates(){try{return JSON.parse(localStorage.getItem('misgastos_billing_dates')||'{}')}catch{return{}}}
function saveBillingDates(d){localStorage.setItem('misgastos_billing_dates',JSON.stringify(d));syncSettingsToCloud()}

function renderAjustes(){
  renderCardsManager();
  populateCardSelectors();
  renderIngestSection();
  const dnInput=document.getElementById('display-name-input');
  if(dnInput) dnInput.value=getDisplayName();
  renderAccentPicker();
  renderPersonasAjustes();
  renderCategoriasAjustes();
  renderServiciosAjustes();
  // Fechas de facturación
  const billing=getBillingDates();
  // Derivado de CARDS: toda tarjeta (incluida Santander y futuras) aparece aquí
  // con sus campos de día de cierre y día de vencimiento, sin hardcodear.
  const tarjetas=Object.values(CARDS).map(c=>({id:c.id,label:'💳 '+c.bank}));
  document.getElementById('billing-dates-list').innerHTML=tarjetas.map(t=>`
    <div class="settings-row" style="align-items:center;gap:10px">
      <span class="row-label" style="flex:1">${t.label}</span>
      <span style="font-size:12px;color:var(--text2)">Día de cierre:</span>
      <input type="number" min="1" max="31" inputmode="numeric" pattern="[0-9]*" value="${billing[t.id]||''}" placeholder="19"
        style="width:52px;text-align:center;padding:6px 4px;border-radius:8px;border:1px solid var(--border);background:var(--bg2);color:var(--text);font-size:14px"
        onblur="updateBillingDate('${t.id}',this.value);this.value=getBillingDates()['${t.id}']||''"
        onkeydown="if(event.key==='Enter'){this.blur()}"
      />
    </div>`).join('');
  // Días de vencimiento de pago
  const payment=getPaymentDates();
  document.getElementById('payment-dates-list').innerHTML=tarjetas.map(t=>`
    <div class="settings-row" style="align-items:center;gap:10px">
      <span class="row-label" style="flex:1">${t.label}</span>
      <span style="font-size:12px;color:var(--text2)">Día de pago:</span>
      <input type="number" min="1" max="31" inputmode="numeric" pattern="[0-9]*" value="${payment[t.id]||''}" placeholder="5"
        style="width:52px;text-align:center;padding:6px 4px;border-radius:8px;border:1px solid var(--border);background:var(--bg2);color:var(--text);font-size:14px"
        onblur="updatePaymentDate('${t.id}',this.value);this.value=getPaymentDates()['${t.id}']||''"
        onkeydown="if(event.key==='Enter'){this.blur()}"
      />
    </div>`).join('');
  // Valor del dólar: convierte los cobros en USD a pesos en todos los totales
  const vdRow=document.getElementById('valor-dolar-row');
  if(vdRow){
    const vd=getValorDolar();
    vdRow.innerHTML=`
      <div class="settings-row" style="align-items:center;gap:10px">
        <span class="row-label" style="flex:1">Valor de 1 USD en pesos</span>
        <input type="number" min="0" inputmode="numeric" value="${vd||''}" placeholder="Ej: 950"
          style="width:90px;text-align:right;padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg2);color:var(--text);font-size:14px"
          onblur="updateValorDolar(this.value)" onkeydown="if(event.key==='Enter'){this.blur()}" />
      </div>
      <div style="font-size:11px;color:var(--text2);margin-top:6px;line-height:1.5">Los cobros en dólares (ej. suscripciones internacionales) se convierten a pesos con este valor y se suman a tus totales. Déjalo en blanco para no convertir. Es una <strong style="color:var(--text)">estimación</strong>: el banco factura con su propia tasa.</div>
      <button onclick="syncManual(this)" style="width:100%;margin-top:20px;padding:12px;border-radius:10px;border:1px solid var(--border);background:var(--bg2);color:var(--text);font-size:14px;font-weight:600;cursor:pointer">🔄 Sincronizar correos ahora</button>
      <div style="font-size:11px;color:var(--text2);margin-top:6px;line-height:1.5">Trae las compras que el banco ya envió por correo y aún no aparecen. Si falla, te avisará el motivo.</div>`;
  }
  const ver=document.getElementById('app-version');
  if(ver) ver.textContent='MisGastos · v55';
}
function updateValorDolar(v){
  const n=Math.max(0,parseFloat(v)||0);
  setValorDolar(n);
  renderDashboard();
  showToast(n>0?('Valor del dólar: '+fmtCLP(n)):'Valor del dólar sin definir');
}

// ── Categorías ────────────────────────────────────────────────────────────
const CAT_COLORS=['#4CAF50','#FF9800','#F44336','#9C27B0','#E91E63','#795548','#00BCD4','#2196F3','#FF5722','#607D8B','#FFC107','#009688','#673AB7','#3F51B5','#CDDC39'];
let _editCatId=null;

function renderPersonasAjustes(){
  const personas=getPersonas();
  const el=document.getElementById('personas-list');
  if(!el) return;
  const defs=getDefaultSplitPersons();
  el.innerHTML=(personas.length?personas.map((p,i)=>{
    const esDef=defs.includes(p);
    return `<div class="settings-row" style="gap:8px">
      <button onclick="toggleDefaultSplitPerson('${escJsAttr(p)}')" title="${esDef?'Quitar de favoritos':'Marcar por defecto'}" style="background:none;border:none;font-size:18px;cursor:pointer;padding:2px 4px;filter:${esDef?'none':'grayscale(1) opacity(.4)'}">⭐</button>
      <span class="row-label" style="flex:1">👤 ${esc(p)}</span>
      <button onclick="deletePersona(${i})" style="padding:5px 12px;border-radius:8px;border:1px solid var(--red);background:transparent;color:var(--red);font-size:12px;font-weight:600;cursor:pointer">Eliminar</button>
    </div>`;
  }).join('')
    :'<div style="padding:4px 0;color:var(--text2);font-size:13px;line-height:1.5">Aún no agregas personas. Agrega con quién divides gastos (pareja, roommate…). Marca la ⭐ para que venga <strong style="color:var(--text)">pre-seleccionada</strong> al dividir.</div>')
    + (personas.length?'<div style="padding:8px 0 0;color:var(--text2);font-size:11px;line-height:1.5">⭐ = pre-seleccionada al abrir "Dividir gasto".</div>':'');
}
function deletePersona(idx){
  const ps=getPersonas();
  if(ps.length<=1){showToast('Debe quedar al menos una persona','var(--yellow)');return;}
  ps.splice(idx,1);
  savePersonas(ps);
  renderPersonasAjustes();
  showToast('Persona eliminada');
}

// ── Servicios del hogar ──────────────────────────────────────────────────
let _editServicioId=null;
function renderServiciosAjustes(){
  const el=document.getElementById('servicios-list');
  if(!el) return;
  const servicios=getServiciosHogar();
  el.innerHTML = servicios.length ? servicios.map(s=>`
    <div class="settings-row" style="gap:10px">
      <span style="font-size:18px">${esc(s.emoji)}</span>
      <span class="row-label" style="flex:1">${esc(s.name)}</span>
      <span style="font-size:12px;color:var(--text2)">día ${s.day}</span>
      <button onclick="openEditServicioModal('${escJsAttr(s.id)}')" style="background:none;border:none;color:var(--text2);font-size:13px;cursor:pointer;padding:4px 6px">✏️</button>
      <button onclick="deleteServicio('${escJsAttr(s.id)}')" style="background:none;border:none;color:var(--red);font-size:13px;cursor:pointer;padding:4px 6px">🗑️</button>
    </div>`).join('')
    : '<div style="padding:4px 0 2px;color:var(--text2);font-size:13px;line-height:1.5">Agrega los servicios que pagas cada mes (arriendo, luz, internet…) con su <strong style="color:var(--text)">día de cobro</strong> y te recordaremos pagarlos. ¿No pagas servicios fijos? Puedes <strong style="color:var(--text)">dejarlo vacío</strong> y omitirlo.</div>';
}
function openAddServicioModal(){
  _editServicioId=null;
  document.getElementById('add-servicio-title').textContent='Nuevo servicio';
  document.getElementById('servicio-emoji-input').value='';
  document.getElementById('servicio-name-input').value='';
  document.getElementById('servicio-day-input').value='';
  document.getElementById('add-servicio-overlay').classList.add('open');
}
function openEditServicioModal(id){
  const s=getServiciosHogar().find(x=>x.id===id);
  if(!s) return;
  _editServicioId=id;
  document.getElementById('add-servicio-title').textContent='Editar servicio';
  document.getElementById('servicio-emoji-input').value=s.emoji;
  document.getElementById('servicio-name-input').value=s.name;
  document.getElementById('servicio-day-input').value=s.day;
  document.getElementById('add-servicio-overlay').classList.add('open');
}
function closeAddServicioModal(e){
  if(e&&e.target!==document.getElementById('add-servicio-overlay')) return;
  document.getElementById('add-servicio-overlay').classList.remove('open');
  _editServicioId=null;
}
function confirmSaveServicio(){
  const emoji=document.getElementById('servicio-emoji-input').value.trim()||'🏠';
  const name=document.getElementById('servicio-name-input').value.trim();
  const day=Math.min(31,Math.max(1,parseInt(document.getElementById('servicio-day-input').value)||5));
  if(!name){showToast('Ingresa un nombre','var(--yellow)');return;}
  const servicios=getServiciosHogar();
  if(_editServicioId){
    const idx=servicios.findIndex(s=>s.id===_editServicioId);
    if(idx>=0){servicios[idx]={...servicios[idx],emoji,name,day};}
  } else {
    const id='serv_'+Date.now();
    servicios.push({id,emoji,name,day});
  }
  saveServiciosHogar(servicios);
  document.getElementById('add-servicio-overlay').classList.remove('open');
  _editServicioId=null;
  renderServiciosAjustes();
  showToast('✅ Servicio guardado');
}
function deleteServicio(id){
  saveServiciosHogar(getServiciosHogar().filter(s=>s.id!==id));
  renderServiciosAjustes();
  showToast('Servicio eliminado');
}

function renderCategoriasAjustes(){
  const cats=getCategorias();
  const rules=getCatRules();
  // Render categories list
  const catList=document.getElementById('categorias-list');
  if(catList){
    catList.innerHTML=cats.map(c=>`
      <div class="settings-row" style="gap:10px">
        <span style="font-size:18px">${esc(c.emoji)}</span>
        <span class="row-label" style="flex:1">${esc(c.name)}</span>
        <span style="width:14px;height:14px;border-radius:50%;background:${esc(c.color)};display:inline-block;flex-shrink:0"></span>
        <button onclick="openEditCatModal('${escJsAttr(c.id)}')" style="background:none;border:none;color:var(--text2);font-size:13px;cursor:pointer;padding:4px 6px">✏️</button>
        <button onclick="deleteCat('${escJsAttr(c.id)}')" style="background:none;border:none;color:var(--red);font-size:13px;cursor:pointer;padding:4px 6px">🗑️</button>
      </div>`).join('');
  }
  // Render rules list
  const ruleList=document.getElementById('cat-rules-list');
  if(ruleList){
    ruleList.innerHTML=rules.length?rules.map((r,i)=>{
      const cat=getCatById(r.catId);
      return `<div class="settings-row" style="gap:10px">
        <span style="font-size:16px">${cat?esc(cat.emoji):'❓'}</span>
        <span class="row-label" style="flex:1">"${esc(r.keyword)}" → ${cat?esc(cat.name):'Desconocida'}</span>
        <button onclick="deleteRule(${i})" style="background:none;border:none;color:var(--red);font-size:13px;cursor:pointer;padding:4px 6px">🗑️</button>
      </div>`;
    }).join(''):`<div style="padding:8px 0;color:var(--text2);font-size:13px;line-height:1.6">Aún no tienes reglas. Sirven para <strong style="color:var(--text)">categorizar solo</strong> tus compras.<br>
      <span style="display:inline-block;margin-top:6px;background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:6px 10px;color:var(--text)">Ejemplo: "UBER" → 🚗 Transporte</span><br>
      <span style="display:inline-block;margin-top:4px">Con esa regla, toda compra cuyo texto contenga <strong style="color:var(--text)">"UBER"</strong> se clasifica automáticamente como Transporte.</span></div>`;
  }
}

function openAddCatModal(){
  _editCatId=null;
  document.getElementById('add-cat-title').textContent='Nueva categoría';
  document.getElementById('cat-emoji-input').value='';
  document.getElementById('cat-name-input').value='';
  renderColorPicker(CAT_COLORS[0]);
  document.getElementById('add-cat-overlay').classList.add('open');
}
function openEditCatModal(id){
  const cat=getCatById(id);
  if(!cat) return;
  _editCatId=id;
  document.getElementById('add-cat-title').textContent='Editar categoría';
  document.getElementById('cat-emoji-input').value=cat.emoji;
  document.getElementById('cat-name-input').value=cat.name;
  renderColorPicker(cat.color);
  document.getElementById('add-cat-overlay').classList.add('open');
}
function closeAddCatModal(e){
  if(e&&e.target!==document.getElementById('add-cat-overlay')) return;
  document.getElementById('add-cat-overlay').classList.remove('open');
  _editCatId=null;
}
let _selectedCatColor=CAT_COLORS[0];
function renderColorPicker(selected){
  _selectedCatColor=selected;
  document.getElementById('cat-color-picker').innerHTML=CAT_COLORS.map(c=>`
    <div onclick="selectCatColor('${c}')" style="width:26px;height:26px;border-radius:50%;background:${c};cursor:pointer;border:3px solid ${c===selected?'#fff':'transparent'};box-sizing:border-box"></div>
  `).join('');
}
function selectCatColor(color){
  renderColorPicker(color);
}
function confirmSaveCat(){
  const emoji=document.getElementById('cat-emoji-input').value.trim()||'📦';
  const name=document.getElementById('cat-name-input').value.trim();
  if(!name){showToast('Ingresa un nombre','var(--yellow)');return;}
  const color=_selectedCatColor;
  const cats=getCategorias();
  if(_editCatId){
    const idx=cats.findIndex(c=>c.id===_editCatId);
    if(idx>=0){cats[idx]={...cats[idx],emoji,name,color};}
  } else {
    const id='cat_'+Date.now();
    cats.push({id,name,emoji,color});
  }
  saveCategorias(cats);
  document.getElementById('add-cat-overlay').classList.remove('open');
  _editCatId=null;
  renderCategoriasAjustes();
  showToast('✅ Categoría guardada');
}
function deleteCat(id){
  const cats=getCategorias().filter(c=>c.id!==id);
  saveCategorias(cats);
  // Remove rules referencing this cat
  const rules=getCatRules().filter(r=>r.catId!==id);
  saveCatRules(rules);
  renderCategoriasAjustes();
  showToast('Categoría eliminada');
}

// ── Gestión de tarjetas (configurables por usuario) ────────────────────────
const CARD_COLORS=['#e63329','#003087','#ec0000','#fbbf24','#4CAF50','#9C27B0','#00BCD4','#FF9800','#607D8B','#795548','#009688','#3F51B5'];
let _editCardId=null, _editCardTipo='credito', _selectedCardColor=CARD_COLORS[0];
// Muestra/oculta el cupo según el tipo elegido (débito no tiene cupo).
function onCardTipoChange(){
  const tipo=document.getElementById('card-tipo-input').value;
  const wrap=document.getElementById('card-cupo-wrap');
  if(wrap) wrap.style.display = tipo==='debito' ? 'none' : 'flex';
}
// Tarjetas de crédito (hoy todas son 'credito'; el débito se unifica en 2b).
function creditCards(){ return Object.values(CARDS).filter(c=>(c.tipo||'credito')==='credito'); }

// Lista editable en Ajustes.
function renderCardsManager(){
  const el=document.getElementById('settings-cards-list');
  if(!el) return;
  const cc=creditCards();
  const dd=Object.values(DEBITS);
  // tipo va en el onclick porque un id de débito puede coincidir con uno de
  // crédito del mismo banco (datos históricos del usuario original).
  const row=(c,tipo)=>`
    <div class="settings-row" style="align-items:center;gap:8px">
      <span class="row-label" style="flex:1">${esc(c.emoji||(tipo==='debito'?'🏦':'💳'))} ${esc(c.bank)} <span style="color:var(--text2);font-size:12px">${esc(c.num||'')}</span></span>
      ${tipo==='debito'?'':`<span class="row-val" style="font-size:12px;color:var(--text2)">${fmtCLP(c.limitCLP||0)}</span>`}
      <button onclick="openEditCardModal('${esc(c.id)}','${tipo}')" style="background:none;border:none;cursor:pointer;font-size:16px;padding:4px" title="Editar">✏️</button>
      <button onclick="deleteCard('${esc(c.id)}','${tipo}')" style="background:none;border:none;cursor:pointer;font-size:16px;padding:4px" title="Eliminar">🗑️</button>
    </div>`;
  const parts=[];
  parts.push(cc.length?cc.map(c=>row(c,'credito')).join(''):'<div style="font-size:13px;color:var(--text2);padding:4px 0">Sin tarjetas de crédito.</div>');
  if(dd.length) parts.push('<div style="font-size:11px;font-weight:700;color:var(--text2);text-transform:uppercase;letter-spacing:.5px;margin:12px 0 2px">Cuentas de débito</div>'+dd.map(c=>row(c,'debito')).join(''));
  el.innerHTML=parts.join('');
}

// Llena los selectores que enumeran tarjetas: el <select> de nuevo gasto crédito
// y los chips de importación de cartola. Antes eran HTML fijo.
function populateCardSelectors(){
  const cc=creditCards();
  const mc=document.getElementById('m-card');
  if(mc){
    const prev=mc.value;
    mc.innerHTML=cc.map(c=>`<option value="${esc(c.id)}">${esc(c.bank)} ${esc(c.num||'')}</option>`).join('');
    if(prev && cc.some(c=>c.id===prev)) mc.value=prev;
  }
  const md=document.getElementById('m-debit-bank');
  if(md){
    const dd=Object.values(DEBITS);
    const prevD=md.value;
    md.innerHTML=dd.map(c=>`<option value="${esc(c.id)}">${esc(c.bank)}</option>`).join('');
    if(prevD && dd.some(c=>c.id===prevD)) md.value=prevD;
  }
  renderImportBankChips();
}
// Chips de "banco" al importar: muestran SOLO las cuentas del usuario del tipo
// elegido (débito → cuentas; crédito → tarjetas), en vivo. Las eliminadas no salen.
function renderImportBankChips(){
  const chips=document.getElementById('import-bank-chips');
  if(!chips) return;
  const list = importType==='debito' ? Object.values(DEBITS) : creditCards();
  if(!list.some(c=>c.id===importBank)) importBank = list.length?list[0].id:'';
  chips.innerHTML = list.length
    ? list.map(c=>`<button class="bank-chip${c.id===importBank?' active':''}" id="chip-${esc(c.id)}" onclick="selectImportBank('${esc(c.id)}')">${esc(c.bank)}</button>`).join('')
    : `<span style="font-size:12px;color:var(--text2)">Agrega una ${importType==='debito'?'cuenta de débito':'tarjeta de crédito'} en Ajustes → Mis tarjetas y cuentas para importar.</span>`;
}

function renderCardColorPicker(selected){
  _selectedCardColor=selected;
  const el=document.getElementById('card-color-picker');
  if(el) el.innerHTML=CARD_COLORS.map(c=>`
    <div onclick="selectCardColor('${c}')" style="width:26px;height:26px;border-radius:50%;background:${c};cursor:pointer;border:3px solid ${c===selected?'#fff':'transparent'};box-sizing:border-box"></div>
  `).join('');
}
function selectCardColor(c){ renderCardColorPicker(c); }

function openAddCardModal(){
  _editCardId=null; _editCardTipo='credito';
  document.getElementById('card-edit-title').textContent='Nueva tarjeta/cuenta';
  ['card-emoji-input','card-bank-input','card-num-input','card-limitclp-input','card-limitusd-input'].forEach(id=>document.getElementById(id).value='');
  const tipoSel=document.getElementById('card-tipo-input');
  tipoSel.value='credito'; tipoSel.disabled=false; // el tipo solo se elige al crear
  onCardTipoChange();
  renderCardColorPicker(CARD_COLORS[0]);
  document.getElementById('card-edit-overlay').classList.add('open');
}
function openEditCardModal(id,tipo){
  tipo=tipo||'credito';
  const c=(tipo==='debito'?DEBITS[id]:CARDS[id]); if(!c) return;
  _editCardId=id; _editCardTipo=tipo;
  document.getElementById('card-edit-title').textContent='Editar '+(tipo==='debito'?'cuenta':'tarjeta');
  document.getElementById('card-emoji-input').value=c.emoji||'';
  document.getElementById('card-bank-input').value=c.bank||'';
  document.getElementById('card-num-input').value=c.num||'';
  document.getElementById('card-limitclp-input').value=c.limitCLP||'';
  document.getElementById('card-limitusd-input').value=c.limitUSD||'';
  const tipoSel=document.getElementById('card-tipo-input');
  tipoSel.value=tipo; tipoSel.disabled=true; // no se cambia el tipo al editar
  onCardTipoChange();
  renderCardColorPicker(c.color||CARD_COLORS[0]);
  document.getElementById('card-edit-overlay').classList.add('open');
}
function closeCardModal(e){
  if(e&&e.target!==document.getElementById('card-edit-overlay')) return;
  document.getElementById('card-edit-overlay').classList.remove('open');
  _editCardId=null;
}
function confirmSaveCard(){
  const bank=document.getElementById('card-bank-input').value.trim();
  if(!bank){ showToast('Ingresa el nombre del banco','var(--yellow)'); return; }
  const tipo=_editCardId ? _editCardTipo : document.getElementById('card-tipo-input').value;
  const emoji=document.getElementById('card-emoji-input').value.trim()||(tipo==='debito'?'🏦':'💳');
  const num=document.getElementById('card-num-input').value.trim();
  const color=_selectedCardColor;
  const esDebito=tipo==='debito';
  const limitCLP=esDebito?0:(parseInt(String(document.getElementById('card-limitclp-input').value).replace(/\D/g,''),10)||0);
  const limitUSD=esDebito?0:(parseFloat(document.getElementById('card-limitusd-input').value)||0);
  const store=esDebito?getDebits():getCards();
  if(_editCardId){
    const i=store.findIndex(c=>c.id===_editCardId);
    if(i>=0) store[i]={...store[i],bank,num,emoji,limitCLP,limitUSD,color,tipo};
  } else {
    store.push({id:(esDebito?'acct_':'card_')+Date.now(),bank,num,emoji,limitCLP,limitUSD,color,tipo});
  }
  esDebito?saveDebits(store):saveCards(store);
  closeCardModal();
  renderAjustes();
  showToast('✅ '+(esDebito?'Cuenta':'Tarjeta')+' guardada');
}
function deleteCard(id,tipo){
  tipo=tipo||'credito';
  const esDebito=tipo==='debito';
  const c=esDebito?DEBITS[id]:CARDS[id]; if(!c) return;
  const n=esDebito?getD().filter(t=>t.bank===id).length:getC().filter(t=>t.cardId===id).length;
  const tipoTxt=esDebito?'cuenta':'tarjeta';
  const msg=n>0
    ? `"${c.bank}" tiene ${n} gasto(s) asociados. Si la eliminas, esos gastos quedarán sin ${tipoTxt}. ¿Eliminar igual?`
    : `¿Eliminar la ${tipoTxt} "${c.bank}"?`;
  if(!confirm(msg)) return;
  esDebito?saveDebits(getDebits().filter(x=>x.id!==id)):saveCards(getCards().filter(x=>x.id!==id));
  if(activeFilter===id) activeFilter='all'; // si el filtro de Historial apuntaba a esta cuenta, vuelve a "Todos"
  if(importBank===id) importBank=''; // el banco de importar ya no existe
  renderAjustes();
  renderDashboard(); renderDebito(); renderHistorial();
  showToast((esDebito?'Cuenta':'Tarjeta')+' eliminada');
}

// ── Onboarding de usuario nuevo ─────────────────────────────────────────────
// Llamado tras autenticarse (desde firebase.js). Si la cuenta no tiene datos ni
// tarjetas/cuentas, muestra la bienvenida que guía a configurarlas.
window.maybeShowOnboarding=function(){
  if(!window._fb||!window._fb.user) return;
  const sinDatos = getC().length===0 && getD().length===0
    && creditCards().length===0 && Object.keys(DEBITS).length===0;
  if(sinDatos){
    const o=document.getElementById('welcome-overlay');
    if(o) o.classList.add('open');
  }
};
function startOnboarding(){
  const o=document.getElementById('welcome-overlay');
  if(o) o.classList.remove('open');
  showPage('ajustes');
  setTimeout(()=>{ const el=document.getElementById('settings-cards-list'); if(el) el.scrollIntoView({behavior:'smooth',block:'center'}); }, 150);
}
// Saludo del dashboard según el usuario (reemplaza el nombre fijo).
// Nombre para mostrar en el saludo del dashboard. Lo elige el usuario en Ajustes;
// si no lo define, caemos al displayName/email de la cuenta.
function getDisplayName(){ try{ return (localStorage.getItem('misgastos_display_name')||'').trim(); }catch(e){ return ''; } }
function setDisplayName(v){
  try{ localStorage.setItem('misgastos_display_name',(v||'').trim()); }catch(e){}
  if(typeof syncSettingsToCloud==='function') syncSettingsToCloud();
  updateGreeting();
}
function saveDisplayName(){
  const inp=document.getElementById('display-name-input');
  if(!inp) return;
  setDisplayName(inp.value);
  showToast('Nombre actualizado ✓');
}
function updateGreeting(){
  const el=document.getElementById('dash-greeting');
  if(!el) return;
  const u=window._fb&&window._fb.user;
  let nombre=getDisplayName();
  if(!nombre && u){ nombre=(u.displayName||'').trim() || (u.email||'').split('@')[0]; }
  el.textContent = nombre ? ('👋 Hola, '+nombre) : '👋 Hola';
}

// ── Estilo / color de acento (elegible por el usuario, default morado) ───────
// Aplica un tema cambiando data-accent en <html>; el CSS hace el resto. Se guarda
// por dispositivo y se sincroniza a la nube (sigue al usuario entre equipos).
const ACCENTS=[
  {id:'',        name:'Morado',   sw:'linear-gradient(135deg,#6c63ff,#a78bfa)'},
  {id:'blanco',  name:'Blanco',   sw:'#eef1f6'},
  {id:'azul',    name:'Azul',     sw:'#3b82f6'},
  {id:'teal',    name:'Teal',     sw:'#2dd4bf'},
  {id:'verde',   name:'Verde',    sw:'#34d399'},
  {id:'coral',   name:'Coral',    sw:'#fb7185'},
  {id:'rosa',    name:'Rosado',   sw:'#ec4899'},
  {id:'contorno',name:'Contorno', sw:'#191b24', ring:true}
];
function getAccent(){ try{ return localStorage.getItem('misgastos_accent')||''; }catch(e){ return ''; } }
function applyAccent(v){
  v=(v==null?getAccent():v);
  const r=document.documentElement;
  if(v) r.setAttribute('data-accent',v); else r.removeAttribute('data-accent');
}
function setAccentLocal(v){ try{ localStorage.setItem('misgastos_accent',v||''); }catch(e){} }
function setAccent(v){
  setAccentLocal(v);
  applyAccent(v);
  if(typeof syncSettingsToCloud==='function') syncSettingsToCloud();
  renderAccentPicker();
}
function renderAccentPicker(){
  const el=document.getElementById('accent-picker'); if(!el) return;
  const cur=getAccent();
  el.innerHTML=ACCENTS.map(a=>`
    <button class="accent-sw${a.id===cur?' sel':''}" onclick="setAccent('${a.id}')" aria-label="${a.name}">
      <span class="dot" style="background:${a.sw}${a.ring?';border:1.5px solid rgba(255,255,255,.4)':''}"></span>
      <span class="nm">${a.name}</span>
    </button>`).join('');
}
applyAccent(); // aplica el tema guardado al cargar

// ── Ingreso automático (push del banco → Vercel → tu cuenta) ────────────────
const INGEST_URL='https://misgastos-vercel.vercel.app/api/ingest';
function getIngestToken(){ try{ return localStorage.getItem('misgastos_ingest_token')||''; }catch(e){ return ''; } }
function setIngestTokenLocal(t){ try{ localStorage.setItem('misgastos_ingest_token',t||''); }catch(e){} }

async function activarIngreso(){
  if(!window._fb||!window._fb.user){ showToast('Inicia sesión primero','var(--red)'); return; }
  let t=getIngestToken();
  if(!t){
    t='tok_'+((window.crypto&&crypto.randomUUID)?crypto.randomUUID().replace(/-/g,'')
      :(Date.now().toString(36)+Math.random().toString(36).slice(2,12)));
  }
  const ok=await (window.registerIngestToken?window.registerIngestToken(t):Promise.resolve(false));
  if(!ok){ showToast('No se pudo activar. Revisa tu conexión y que las reglas estén publicadas.','var(--red)'); return; }
  setIngestTokenLocal(t);
  if(typeof syncSettingsToCloud==='function') syncSettingsToCloud();
  renderIngestSection();
  showToast('Ingreso automático activado ✓');
}
async function regenerarIngreso(){
  if(!confirm('Genera un token NUEVO. El atajo con el token viejo dejará de registrar hasta que lo actualices. ¿Continuar?')) return;
  setIngestTokenLocal('');
  await activarIngreso();
}
function copiarIngest(txt,msg){
  if(navigator.clipboard) navigator.clipboard.writeText(txt).then(()=>showToast(msg||'Copiado ✓')).catch(()=>showToast('No se pudo copiar','var(--yellow)'));
}
function renderIngestSection(){
  const el=document.getElementById('ingest-section');
  if(!el) return;
  const t=getIngestToken();
  if(!t){
    el.innerHTML=`
      <p style="font-size:12px;color:var(--text2);line-height:1.5;margin:0 0 10px">Registra tus compras automáticamente desde las notificaciones del banco (vía un atajo en tu iPhone). Actívalo para obtener tu token.</p>
      <button onclick="activarIngreso()" style="width:100%;padding:11px;border-radius:10px;border:none;background:var(--accent);color:var(--accent-ink);font-size:14px;font-weight:600;cursor:pointer">Activar ingreso automático</button>`;
    return;
  }
  const field=(label,val,msg)=>`
    <div style="margin-top:8px">
      <div style="font-size:12px;color:var(--text2);margin-bottom:4px">${label}</div>
      <div style="display:flex;gap:6px">
        <input readonly value="${esc(val)}" onclick="this.select()" style="flex:1;min-width:0;padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--bg2);color:var(--text);font-size:12px"/>
        <button onclick="copiarIngest('${esc(val)}','${msg}')" style="padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer">Copiar</button>
      </div>
    </div>`;
  const cuenta=(window._fb&&window._fb.user&&(window._fb.user.email||window._fb.user.displayName))||'';
  el.innerHTML=`
    <p style="font-size:12px;color:var(--green);margin:0 0 2px">✓ Activado</p>
    ${cuenta?`<p style="font-size:11px;color:var(--text2);margin:0 0 6px">Este token registra los gastos en la cuenta <strong style="color:var(--text)">${esc(cuenta)}</strong>. Úsalo solo en el atajo de este dueño.</p>`:''}
    ${field('URL para el atajo', INGEST_URL, 'URL copiada')}
    ${field('Tu token', t, 'Token copiado')}
    <p style="font-size:11px;color:var(--text2);line-height:1.5;margin:10px 0 0">En tu atajo de iOS → acción <strong>“Obtener contenido de URL”</strong>: pega la URL (Método <strong>POST</strong>, Cuerpo <strong>Formulario</strong>), con un campo <strong>token</strong> = tu token, y un campo <strong>texto</strong> = la variable <strong>🔔 Notificación</strong>. Deja <strong>Esperar 3 s</strong> al final.</p>
    <button onclick="regenerarIngreso()" style="width:100%;margin-top:10px;padding:9px;border-radius:9px;border:1px solid var(--border);background:transparent;color:var(--text2);font-size:12px;cursor:pointer">Regenerar token</button>`;
}

function openAddRuleModal(){
  document.getElementById('rule-keyword-input').value='';
  const cats=getCategorias();
  document.getElementById('rule-cat-select').innerHTML=cats.map(c=>`<option value="${esc(c.id)}">${esc(c.emoji)} ${esc(c.name)}</option>`).join('');
  document.getElementById('add-rule-overlay').classList.add('open');
}
function closeAddRuleModal(e){
  if(e&&e.target!==document.getElementById('add-rule-overlay')) return;
  document.getElementById('add-rule-overlay').classList.remove('open');
}
function confirmSaveRule(){
  const keyword=document.getElementById('rule-keyword-input').value.trim();
  const catId=document.getElementById('rule-cat-select').value;
  if(!keyword){showToast('Ingresa una palabra clave','var(--yellow)');return;}
  const rules=getCatRules();
  rules.push({keyword,catId});
  saveCatRules(rules);
  document.getElementById('add-rule-overlay').classList.remove('open');
  renderCategoriasAjustes();
  // Ofrecer aplicar la regla recien creada a compras existentes SIN categoria que coincidan
  const n=applyRuleToUncategorized(keyword,catId);
  if(!n) showToast('✅ Regla guardada');
}
// Aplica una regla a las transacciones existentes que NO tienen categoria y cuya
// descripcion coincide con la palabra clave. Pregunta antes y nunca sobrescribe
// categorias ya asignadas manualmente. Devuelve cuantas clasifico (0 si ninguna).
function applyRuleToUncategorized(keyword,catId){
  const kw=keyword.toLowerCase();
  const match=t=>!t.catId && (t.desc||'').toLowerCase().includes(kw);
  const n=getC().filter(match).length+getD().filter(match).length;
  if(n===0) return 0;
  const cat=getCatById(catId);
  const catName=cat?`${cat.emoji} ${cat.name}`:'esta categoría';
  if(!confirm(`Encontré ${n} compra${n!==1?'s':''} sin categoría que coincide${n!==1?'n':''} con "${keyword}".\n\n¿Clasificarla${n!==1?'s':''} ahora como ${catName}?`)) return 0;
  const c=getC(); c.forEach(t=>{ if(match(t)) t.catId=catId; }); saveC(c);
  const d=getD(); d.forEach(t=>{ if(match(t)) t.catId=catId; }); saveD(d);
  renderDashboard(); renderDebito(); renderHistorial();
  showToast(`✅ ${n} gasto${n!==1?'s':''} clasificado${n!==1?'s':''} como ${catName}`);
  return n;
}
function deleteRule(idx){
  const rules=getCatRules();
  rules.splice(idx,1);
  saveCatRules(rules);
  renderCategoriasAjustes();
  showToast('Regla eliminada');
}

function updateBillingDate(cardId, val){
  const d=getBillingDates();
  const n=parseInt(val);
  if(!n){ delete d[cardId]; saveBillingDates(d); return; } // en blanco = sin fecha propia (usa el default al calcular)
  d[cardId]=Math.min(31,Math.max(1,n));
  saveBillingDates(d);
  showToast('Fecha de cierre actualizada');
}

function getPaymentDates(){try{return JSON.parse(localStorage.getItem('misgastos_payment_dates')||'{}')}catch{return{}}}
function savePaymentDates(d){localStorage.setItem('misgastos_payment_dates',JSON.stringify(d));syncSettingsToCloud()}
function getPaidFlags(){try{return JSON.parse(localStorage.getItem('misgastos_paid_flags')||'{}')}catch{return{}}}
function savePaidFlags(d){localStorage.setItem('misgastos_paid_flags',JSON.stringify(d));syncSettingsToCloud()}

// ── Servicios del hogar (Arriendo, Agua, Luz, etc.) ────────────────────────
const LS_SERVICIOS='misgastos_servicios_hogar_v1';
const DEFAULT_SERVICIOS=[
  {id:'arriendo',emoji:'🏠',name:'Arriendo',day:5},
  {id:'gastoscomunes',emoji:'🏢',name:'Gastos Comunes',day:5},
  {id:'agua',emoji:'💧',name:'Agua',day:12},
  {id:'luz',emoji:'💡',name:'Luz',day:15},
  {id:'internet',emoji:'📶',name:'Internet',day:10},
  {id:'club',emoji:'🏋️',name:'Club',day:8},
  {id:'tag',emoji:'🚗',name:'Tag',day:20},
];
function getServiciosHogar(){
  try{const s=localStorage.getItem(LS_SERVICIOS); if(s) return JSON.parse(s);}catch(e){}
  // Usuario nuevo: parte SIN servicios (los agrega quien los tenga). Solo el usuario
  // original que migra (ya tiene gastos) recibe la lista por defecto como semilla.
  const hayDatosPrevios=!!(localStorage.getItem('gastos_credito_v2')||localStorage.getItem('gastos_debito_v2'));
  return hayDatosPrevios?DEFAULT_SERVICIOS.map(s=>({...s})):[];
}
function saveServiciosHogar(a){localStorage.setItem(LS_SERVICIOS,JSON.stringify(a));syncCollectionToCloud('household_services',a)}
function getServiciosPaidFlags(){try{return JSON.parse(localStorage.getItem('misgastos_servicios_paid_flags')||'{}')}catch{return{}}}
function saveServiciosPaidFlags(d){localStorage.setItem('misgastos_servicios_paid_flags',JSON.stringify(d));syncSettingsToCloud()}
function updatePaymentDate(cardId,val){
  const d=getPaymentDates();
  const n=parseInt(val);
  if(!n){ delete d[cardId]; savePaymentDates(d); return; } // en blanco = sin fecha propia (usa el default al calcular)
  d[cardId]=Math.min(31,Math.max(1,n));
  savePaymentDates(d);
  showToast('Día de pago actualizado');
}
function checkPaymentReminder(){
  const now=new Date(),day=now.getDate();
  const monthKey=now.getFullYear()+'-'+(now.getMonth()+1);
  const payDates=getPaymentDates(),paidFlags=getPaidFlags();
  const pendientes=Object.values(CARDS).filter(c=>{
    const payDay=payDates[c.id]||5;
    if(day>payDay) return false;
    if(paidFlags[c.id+'_'+monthKey]) return false;
    const saldo=cuotaCicloCLP(c.id,-1); // cuotas a pagar del ciclo cerrado (con arrastre)
    return saldo>0;
  });
  if(!pendientes.length) return;
  const payDates2=getPaymentDates();
  document.getElementById('payment-reminder-list').innerHTML=pendientes.map(c=>{
    const saldo=cuotaCicloCLP(c.id,-1);
    const payDay=payDates2[c.id]||5;
    const rowId='paid-btn-'+c.id;
    return `<div class="payment-card-row"><div class="payment-card-info"><span class="payment-card-name">${c.emoji} ${c.bank}</span><span class="payment-card-amount">${fmtCLP(saldo)} · vence día ${payDay}</span></div><button class="payment-paid-btn" id="${rowId}" onclick="markAsPaid('${c.id}','${monthKey}')">✓ Pagué</button></div>`;
  }).join('');
  document.getElementById('payment-reminder-overlay').classList.add('open');
}
function markAsPaid(cardId,monthKey){
  const flags=getPaidFlags();
  flags[cardId+'_'+monthKey]=true;
  savePaidFlags(flags);
  const btn=document.getElementById('paid-btn-'+cardId);
  if(btn){btn.textContent='✓ Listo';btn.className='payment-paid-btn done';btn.disabled=true;}
  const allDone=[...document.querySelectorAll('.payment-paid-btn')].every(b=>b.disabled);
  if(allDone) setTimeout(closePaymentReminder,800);
}
function closePaymentReminder(){
  document.getElementById('payment-reminder-overlay').classList.remove('open');
  checkCobroReminder();
}
function closePaymentReminderOutside(e){
  if(e.target===document.getElementById('payment-reminder-overlay')) closePaymentReminder();
}
function checkCobroReminder(){
  const day=new Date().getDate();
  if(day>5) return;
  const pend=deudaInstallments().filter(i=>i.section==='anterior'&&!i.paid);
  if(!pend.length) return;
  const byPerson={};
  pend.forEach(i=>{byPerson[i.d.person]=(byPerson[i.d.person]||0)+i.amt;});
  document.getElementById('cobro-reminder-list').innerHTML=Object.entries(byPerson).map(([person,total],i)=>
    `<div class="payment-card-row"><div class="payment-card-info"><span class="payment-card-name">👤 ${esc(person)}</span><span class="payment-card-amount" style="color:var(--accent2)">${fmtCLP(total)}</span></div><button class="payment-paid-btn cobro-paid-btn" id="cobro-btn-${i}" onclick="markPersonCobrado('${escJsAttr(person)}',${i})">✓ Cobrado</button></div>`
  ).join('');
  document.getElementById('cobro-reminder-overlay').classList.add('open');
}
function markPersonCobrado(person,idx){
  const pend=deudaInstallments().filter(i=>i.section==='anterior'&&!i.paid&&i.d.person===person);
  pend.forEach(i=>toggleCuotaPagada(i.d.id,i.k,true));
  const btn=document.getElementById('cobro-btn-'+idx);
  if(btn){btn.textContent='✓ Listo';btn.className='payment-paid-btn done';btn.disabled=true;}
  const allDone=[...document.querySelectorAll('.cobro-paid-btn')].every(b=>b.disabled);
  if(allDone) setTimeout(closeCobroReminder,800);
  renderDeudas();renderDashboard();
}
function closeCobroReminder(){
  document.getElementById('cobro-reminder-overlay').classList.remove('open');
  checkServiciosReminder();
}
function closeCobroReminderOutside(e){
  if(e.target===document.getElementById('cobro-reminder-overlay')) closeCobroReminder();
}

function checkServiciosReminder(){
  const now=new Date(), day=now.getDate();
  const monthKey=now.getFullYear()+'-'+(now.getMonth()+1);
  const paidFlags=getServiciosPaidFlags();
  const servicios=getServiciosHogar();
  const pendientes=servicios.filter(s=>{
    if(day>s.day) return false;
    if(paidFlags[s.id+'_'+monthKey]) return false;
    return true;
  });
  if(!pendientes.length) return;
  document.getElementById('servicios-reminder-list').innerHTML=pendientes.map(s=>
    `<div class="payment-card-row"><div class="payment-card-info"><span class="payment-card-name">${esc(s.emoji)} ${esc(s.name)}</span><span class="payment-card-amount">vence día ${s.day}</span></div><button class="payment-paid-btn servicio-paid-btn" id="serv-btn-${esc(s.id)}" onclick="markServicioPagado('${escJsAttr(s.id)}','${monthKey}')">✓ Pagado</button></div>`
  ).join('');
  document.getElementById('servicios-reminder-overlay').classList.add('open');
}
function markServicioPagado(id,monthKey){
  const flags=getServiciosPaidFlags();
  flags[id+'_'+monthKey]=true;
  saveServiciosPaidFlags(flags);
  const btn=document.getElementById('serv-btn-'+id);
  if(btn){btn.textContent='✓ Listo';btn.className='payment-paid-btn done servicio-paid-btn';btn.disabled=true;}
  const allDone=[...document.querySelectorAll('.servicio-paid-btn')].every(b=>b.disabled);
  if(allDone) setTimeout(closeServiciosReminder,800);
}
function closeServiciosReminder(){
  document.getElementById('servicios-reminder-overlay').classList.remove('open');
  checkSinClasificarReminder();
}
function closeServiciosReminderOutside(e){
  if(e.target===document.getElementById('servicios-reminder-overlay')) closeServiciosReminder();
}

// ── Recordatorio: gastos sin clasificar (credito + debito, cualquier fecha) ──
function checkSinClasificarReminder(){
  // Si hay sesión con sync activo pero la nube aún no termina de bajar, esperamos:
  // los datos locales todavía pueden estar sin categorizar y saldría un falso aviso.
  const fb=window._fb;
  if(fb && fb.user && fb.syncEnabled && !fb.firstSyncDone) return;
  const pend=[...getC().map(t=>({...t,_tipo:'credito'})),...getD().map(t=>({...t,_tipo:'debito'}))]
    .filter(t=>!t.catId && !esPrestada(t)) // las prestadas no son tu gasto: no se piden clasificar
    .sort((a,b)=>new Date(b.date)-new Date(a.date));
  const overlay=document.getElementById('sinclasificar-reminder-overlay');
  if(!pend.length){ if(overlay) overlay.classList.remove('open'); return; } // cierra un aviso viejo si ya se categorizó en la nube
  const cats=getCategorias();
  const opts=cats.map(c=>`<option value="${c.id}">${c.emoji} ${c.name}</option>`).join('');
  document.getElementById('sinclasificar-reminder-list').innerHTML=pend.map((t,i)=>{
    const fecha=new Date(t.date).toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
    const monto=t.currency==='USD'?fmtUSD(t.amount):fmtCLP(t.amount);
    const sugerida=autoCategorize(t.desc)||'';
    return `<div style="padding:10px 0;border-bottom:1px solid var(--border)">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px">
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.desc)||'Sin descripción'}</div>
          <div style="font-size:11px;color:var(--text2)">${t._tipo==='debito'?'Débito':'Crédito'} · ${fecha}</div>
        </div>
        <div style="font-size:13px;font-weight:700;flex-shrink:0">${monto}</div>
      </div>
      <select id="sinclasificar-cat-${i}" data-txid="${esc(t.id)}" data-txtype="${t._tipo}" style="width:100%;padding:8px;border-radius:8px;border:1px solid var(--border);background:var(--bg3);color:var(--text);font-size:13px">
        <option value="" ${sugerida?'':'selected'}>Sin categoría</option>
        ${cats.map(c=>`<option value="${esc(c.id)}" ${sugerida===c.id?'selected':''}>${esc(c.emoji)} ${esc(c.name)}</option>`).join('')}
      </select>
    </div>`;
  }).join('');
  document.getElementById('sinclasificar-count').textContent=pend.length+' gasto'+(pend.length!==1?'s':'');
  document.getElementById('sinclasificar-reminder-overlay').classList.add('open');
}
function confirmClasificarPendientes(){
  const selects=[...document.querySelectorAll('#sinclasificar-reminder-list select')];
  const creditData=getC(), debitData=getD();
  let changed=0, changedC=false, changedD=false;
  selects.forEach(sel=>{
    if(!sel.value) return; // se dejó "Sin categoría": queda pendiente para la próxima
    const txId=sel.getAttribute('data-txid'), txType=sel.getAttribute('data-txtype');
    if(txType==='debito'){
      const idx=debitData.findIndex(t=>t.id===txId);
      if(idx>=0){debitData[idx].catId=sel.value;changedD=true;changed++;}
    } else {
      const idx=creditData.findIndex(t=>t.id===txId);
      if(idx>=0){creditData[idx].catId=sel.value;changedC=true;changed++;}
    }
  });
  if(changedC) saveC(creditData);
  if(changedD) saveD(debitData);
  closeSinClasificarReminder();
  renderDashboard(); renderDebito(); renderHistorial();
  showToast(changed?('✅ '+changed+' gasto'+(changed!==1?'s':'')+' clasificado'+(changed!==1?'s':'')):'Sin cambios');
}
function closeSinClasificarReminder(){
  document.getElementById('sinclasificar-reminder-overlay').classList.remove('open');
}
function closeSinClasificarReminderOutside(e){
  if(e.target===document.getElementById('sinclasificar-reminder-overlay')) closeSinClasificarReminder();
}

// ── Menú contextual (long press / right click) ────────────────────────────
let _txHoldTimer=null;
let _ctxMenu=null;

function startTxHold(e, txId, txType){
  _txHoldTimer=setTimeout(()=>{
    const touch=e.touches[0];
    openTxMenu({clientX:touch.clientX, clientY:touch.clientY, preventDefault:()=>{}}, txId, txType);
  }, 500);
}
function cancelTxHold(){
  if(_txHoldTimer){clearTimeout(_txHoldTimer);_txHoldTimer=null;}
}
function closeCtxMenu(){
  if(_ctxMenu){_ctxMenu.remove();_ctxMenu=null;}
}
function openTxMenu(e, txId, txType){
  e.preventDefault();
  closeCtxMenu();
  const menu=document.createElement('div');
  menu.className='tx-ctx-menu';
  // Aplazar solo para credito (el debito ya esta pagado)
  const off=(txType!=='debito')?((getC().find(t=>t.id===txId)||{}).cycleOffset||0):0;
  const aplazarBtns=(txType!=='debito')
    ? `<button class="tx-ctx-btn" data-act="aplazar">⏳ ${off>0?'Aplazar +1 ciclo':'Aplazar al próximo ciclo'}</button>${off>0?'<button class="tx-ctx-btn" data-act="reactivar">↩️ Reactivar (1 ciclo atrás)</button>':''}`
    : '';
  menu.innerHTML=`
    <button class="tx-ctx-btn" data-act="editar">✏️ Editar</button>
    ${aplazarBtns}
    <button class="tx-ctx-btn danger" data-act="eliminar">🗑️ Eliminar</button>`;
  const x=Math.min(e.clientX, window.innerWidth-200);
  const y=Math.min(e.clientY, window.innerHeight-190);
  menu.style.cssText=`left:${x}px;top:${y}px`;
  document.body.appendChild(menu);
  _ctxMenu=menu;
  const act=a=>{ closeCtxMenu();
    if(a==='editar') openEditModal(txId,txType);
    else if(a==='eliminar') deleteTx(txId,txType);
    else if(a==='aplazar') aplazarCompra(txId,1);
    else if(a==='reactivar') aplazarCompra(txId,-1);
  };
  menu.querySelectorAll('.tx-ctx-btn').forEach(b=>{
    const a=b.getAttribute('data-act');
    b.addEventListener('touchend',(ev)=>{ev.preventDefault();ev.stopPropagation();act(a);});
    b.addEventListener('click',(ev)=>{ev.stopPropagation();act(a);});
  });
  setTimeout(()=>{
    document.addEventListener('touchstart', closeCtxMenu, {once:true});
    document.addEventListener('click', closeCtxMenu, {once:true});
  }, 150);
}

// ── Editar tx ─────────────────────────────────────────────────────────────
let _editTxId=null, _editTxType=null;

function openEditModal(txId, txType){
  closeCtxMenu();
  _editTxId=txId; _editTxType=txType;
  const tx=txType==='debito'
    ? getD().find(t=>t.id===txId)
    : getC().find(t=>t.id===txId);
  if(!tx) return;
  document.getElementById('edit-desc').value=tx.desc||'';
  document.getElementById('edit-amount').value=tx.amount||'';
  // Selector de moneda: solo credito (el debito siempre es CLP). Permite corregir
  // compras que BCI etiqueta mal como USD (ej. comercio .CL "internacional").
  const curRow=document.getElementById('edit-currency-row');
  if(curRow){
    if(txType==='debito'){ curRow.style.display='none'; }
    else { curRow.style.display=''; document.getElementById('edit-currency').value=(tx.currency==='USD'?'USD':'CLP'); }
  }
  populateCatSelect('edit-cat', tx.catId||'');
  const splitSection=document.getElementById('edit-split-section');
  if(tx.splitWith){
    const esPrest=esPrestada(tx);
    splitSection.innerHTML=`
      <div style="background:var(--bg3);border-radius:10px;padding:12px">
        <div style="margin-bottom:10px">
          <div style="font-size:11px;color:var(--text2);margin-bottom:2px">${esPrest?'🤝 Prestada a (te lo deben)':'Dividido con'}</div>
          <div style="font-size:13px;font-weight:600">👤 ${esc(tx.splitWith)}</div>
        </div>
        <div style="display:flex;gap:8px">
          <button onclick="modifySplit()" style="flex:1;padding:7px 10px;border-radius:8px;border:1px solid var(--accent2);background:transparent;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer">✏️ Modificar</button>
          <button onclick="revertSplit()" style="flex:1;padding:7px 10px;border-radius:8px;border:1px solid var(--red);background:transparent;color:var(--red);font-size:12px;font-weight:600;cursor:pointer">Revertir a mío</button>
        </div>
      </div>`;
  } else {
    splitSection.innerHTML=`
      <button onclick="splitExistingTx()" style="width:100%;padding:11px;border-radius:10px;border:1px dashed var(--accent2);background:transparent;color:var(--accent2);font-size:14px;font-weight:600;cursor:pointer">+ Dividir este gasto</button>`;
  }
  // Control de ciclo (aplazar/adelantar): solo credito. Permite alinear compras
  // en cuotas que el banco factura un ciclo despues (desfase), sin depender de
  // que aparezcan en "no aparece" al conciliar. Mueve la compra Y sus deudas.
  const cicloSection=document.getElementById('edit-ciclo-section');
  if(cicloSection){
    if(txType!=='debito'){ cicloSection.style.display=''; renderEditCiclo(); }
    else { cicloSection.style.display='none'; cicloSection.innerHTML=''; }
  }
  document.getElementById('edit-modal-overlay').classList.add('open');
  setTimeout(()=>document.getElementById('edit-desc').focus(), 300);
}
function renderEditCiclo(){
  const sec=document.getElementById('edit-ciclo-section');
  if(!sec || !_editTxId) return;
  const off=cycleOffsetDeTx(_editTxId);
  const estado = off>0 ? ('⏳ Aplazada '+off+' ciclo'+(off>1?'s':'')) : 'En su ciclo normal';
  const b='flex:1;padding:8px;border-radius:9px;border:1px solid var(--border);background:var(--bg2);color:var(--text2);font-size:12px;font-weight:600;cursor:pointer';
  sec.innerHTML=`
    <div style="background:var(--bg3);border-radius:10px;padding:12px">
      <div style="font-size:11px;color:var(--text2);margin-bottom:2px">📅 Ciclo de facturación</div>
      <div style="font-size:13px;font-weight:600;margin-bottom:8px">${estado}</div>
      <div style="display:flex;gap:8px">
        <button onclick="editAplazar(-1)" style="${b}${off<=0?';opacity:.4':''}">↩️ Un ciclo antes</button>
        <button onclick="editAplazar(1)" style="${b}">⏳ Aplazar 1 ciclo</button>
      </div>
      <div style="font-size:10px;color:var(--text2);margin-top:6px;line-height:1.4">Si el banco cobra la primera cuota un ciclo después de la compra, aplázala para que calce con la cartola.</div>
    </div>`;
}
function editAplazar(delta){
  if(!_editTxId) return;
  aplazarCompra(_editTxId, delta); // mueve la compra + sus deudas y re-renderiza las listas
  renderEditCiclo();               // refresca el estado dentro del modal
}
function closeEditModal(){
  document.getElementById('edit-modal-overlay').classList.remove('open');
  _editTxId=null; _editTxType=null;
}
function closeEditModalOutside(e){
  if(e.target===document.getElementById('edit-modal-overlay')) closeEditModal();
}
function confirmEditTx(){
  if(!_editTxId) return;
  const desc=document.getElementById('edit-desc').value.trim();
  const amount=parseFloat(document.getElementById('edit-amount').value);
  if(!desc){showToast('La descripción no puede estar vacía','var(--yellow)');return;}
  if(!amount||amount<=0){showToast('Ingresa un monto válido','var(--yellow)');return;}
  const catId=document.getElementById('edit-cat').value||'';
  // Moneda: solo credito puede cambiarla (el debito siempre es CLP).
  const curSel=document.getElementById('edit-currency');
  const newCur=(_editTxType!=='debito' && curSel)?(curSel.value==='USD'?'USD':'CLP'):'CLP';
  // factor = cuanto cambio el monto; escala el total dividido y la(s) deuda(s)
  // asociada(s) en la misma proporcion, para que la division quede consistente.
  const arr=_editTxType==='debito'?getD():getC();
  const idx=arr.findIndex(t=>t.id===_editTxId);
  let factor=1, curChanged=false, txRef=null;
  if(idx>=0){
    const oldAmount=arr[idx].amount;
    factor=(oldAmount>0)?amount/oldAmount:1;
    curChanged=(_editTxType!=='debito' && (arr[idx].currency||'CLP')!==newCur);
    arr[idx].desc=desc; arr[idx].amount=amount; arr[idx].catId=catId;
    if(_editTxType!=='debito') arr[idx].currency=newCur;
    if(arr[idx].splitTotal) arr[idx].splitTotal*=factor;
    (_editTxType==='debito'?saveD:saveC)(arr);
    txRef=arr[idx];
  }
  // Deuda(s) asociada(s): descripcion siempre. Si cambio la MONEDA, se recalculan
  // desde el total dividido en la moneda nueva (asi la deuda de una compra que BCI
  // marco mal como USD vuelve a pesos sin la conversion x valor dolar). Si solo
  // cambio el monto, se escalan por el factor como antes.
  const deudas=getDeudas();
  let dc=false;
  if(curChanged && txRef && txRef.splitTotal){
    const nPers=txRef.splitWith?String(txRef.splitWith).split(/,\s*/).filter(Boolean).length:1;
    const s=calcularSplit(txRef.splitTotal, txRef.cuotas, _editTxType, nPers, esPrestada(txRef));
    const vd=getValorDolar();
    const aPesos=(newCur==='USD' && vd>0);
    const conv=aPesos?vd:1;
    const deudaCur=aPesos?'CLP':newCur;
    deudas.forEach(d=>{
      if(d.txId!==_editTxId) return;
      d.desc=desc; d.currency=deudaCur;
      d.totalAmount=txRef.splitTotal*conv;
      d.deudaPerCuota=s.personSharePerCuota*conv;
      d.deudaTotal=s.personSharePerCuota*s.cuotasReal*conv;
      dc=true;
    });
  } else {
    deudas.forEach(d=>{
      if(d.txId!==_editTxId) return;
      d.desc=desc;
      if(factor!==1){
        d.deudaPerCuota=(d.deudaPerCuota||0)*factor;
        d.deudaTotal=(d.deudaTotal||0)*factor;
        d.totalAmount=(d.totalAmount||0)*factor;
      }
      dc=true;
    });
  }
  if(dc) saveDeudas(deudas);
  closeEditModal();
  renderDashboard(); renderDebito(); renderHistorial(); renderDeudas();
  showToast('✅ Gasto actualizado');
}

// Guarda en el gasto (y su deuda) la descripcion/monto/categoria que el
// usuario haya escrito en el modal de editar, sin cerrar el modal ni avisar.
// Se llama antes de Dividir/Modificar split/Revertir para no perder lo que
// ya escribio ni operar con datos obsoletos (bug: se perdia la descripcion
// si tocaba "+ Dividir este gasto" sin apretar "Guardar" primero).
function persistEditFormIfValid(){
  if(!_editTxId) return;
  const descEl=document.getElementById('edit-desc'), amtEl=document.getElementById('edit-amount');
  if(!descEl||!amtEl) return;
  const desc=descEl.value.trim();
  const amount=parseFloat(amtEl.value);
  if(!desc||!amount||amount<=0) return; // invalido: no tocar, se usa lo que ya hay guardado
  const catId=document.getElementById('edit-cat')?.value||'';
  if(_editTxType==='debito'){
    const d=getD(); const idx=d.findIndex(t=>t.id===_editTxId);
    if(idx>=0){d[idx].desc=desc;d[idx].amount=amount;d[idx].catId=catId;saveD(d);}
  } else {
    const c=getC(); const idx=c.findIndex(t=>t.id===_editTxId);
    if(idx>=0){c[idx].desc=desc;c[idx].amount=amount;c[idx].catId=catId;saveC(c);}
  }
  const deudas=getDeudas();
  const dIdx=deudas.findIndex(d=>d.txId===_editTxId);
  if(dIdx>=0 && deudas[dIdx].desc!==desc){ deudas[dIdx].desc=desc; saveDeudas(deudas); }
}

function revertSplit(){
  if(!confirm('¿Revertir la división? El gasto quedará a tu nombre completo y se eliminará la deuda asociada.')) return;
  const txId=_editTxId, txType=_editTxType;
  persistEditFormIfValid();
  if(txType==='debito'){
    const d=getD();
    const idx=d.findIndex(t=>t.id===txId);
    if(idx>=0){d[idx].amount=d[idx].splitTotal||d[idx].amount;delete d[idx].splitWith;delete d[idx].splitTotal;delete d[idx].lent;saveD(d);}
  } else {
    const c=getC();
    const idx=c.findIndex(t=>t.id===txId);
    if(idx>=0){c[idx].amount=c[idx].splitTotal||c[idx].amount;delete c[idx].splitWith;delete c[idx].splitTotal;delete c[idx].lent;saveC(c);}
  }
  saveDeudas(getDeudas().filter(d=>d.txId!==txId));
  closeEditModal();
  renderDashboard();renderDebito();renderHistorial();renderDeudas();
  showToast('Gasto revertido a tu nombre ✓');
}
function splitExistingTx(){
  const txId=_editTxId, txType=_editTxType;
  persistEditFormIfValid();
  const tx=txType==='debito'?getD().find(t=>t.id===txId):getC().find(t=>t.id===txId);
  if(!tx) return;
  closeEditModal();
  _pendingSplit={txId,amount:tx.amount,desc:tx.desc,cuotas:tx.cuotas||1,currency:tx.currency||'CLP',cardId:txType==='debito'?tx.bank:tx.cardId,type:txType,txDate:tx.date};
  openSplitModal(_pendingSplit);
}
function modifySplit(){
  const txId=_editTxId, txType=_editTxType;
  persistEditFormIfValid();
  // Restaurar monto original sin pedir confirmación
  let fullAmount;
  if(txType==='debito'){
    const d=getD();const idx=d.findIndex(t=>t.id===txId);
    if(idx<0) return;
    fullAmount=d[idx].splitTotal||d[idx].amount;
    d[idx].amount=fullAmount;delete d[idx].splitWith;delete d[idx].splitTotal;delete d[idx].lent;saveD(d);
  } else {
    const c=getC();const idx=c.findIndex(t=>t.id===txId);
    if(idx<0) return;
    fullAmount=c[idx].splitTotal||c[idx].amount;
    c[idx].amount=fullAmount;delete c[idx].splitWith;delete c[idx].splitTotal;delete c[idx].lent;saveC(c);
  }
  saveDeudas(getDeudas().filter(d=>d.txId!==txId));
  const tx=txType==='debito'?getD().find(t=>t.id===txId):getC().find(t=>t.id===txId);
  closeEditModal();
  _pendingSplit={txId,amount:fullAmount,desc:tx?.desc||'',cuotas:tx?.cuotas||1,currency:tx?.currency||'CLP',cardId:txType==='debito'?tx?.bank:tx?.cardId,type:txType,txDate:tx?.date};
  openSplitModal(_pendingSplit);
}
// ── Eliminar tx ───────────────────────────────────────────────────────────
function deleteTx(txId, txType){
  closeCtxMenu();
  if(!confirm('¿Eliminar este gasto?')) return;
  if(txType==='debito'){
    saveD(getD().filter(t=>t.id!==txId));
  } else {
    saveC(getC().filter(t=>t.id!==txId));
  }
  // También eliminar deuda asociada si existe
  saveDeudas(getDeudas().filter(d=>d.txId!==txId));
  renderDashboard(); renderDebito(); renderHistorial(); renderDeudas();
  showToast('Gasto eliminado');
}

function txHTML(t){
  const isD=t._isDebit||t.bank!==undefined&&t.cardId===undefined;
  const c=isD?null:CARDS[t.cardId];
  const dm=isD?debitMeta(t.bank):null;
  const color=isD?(dm?.color||'var(--blue)'):(c?.color||'#888');
  const bank=isD?(dm?.bank||(t.bank||'Cuenta Corriente')):(c?.bank||'');
  const date=new Date(t.date).toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
  // Filas expandidas por cuotasMensuales (detalle de Analisis): muestran la
  // cuota del mes (monto mensual + "cuota k/n"), no la compra completa.
  const esCuota=!isD&&t._cuotaTotal>1;
  const _vd=getValorDolar();
  // USD: monto en dolares y, si hay valor definido, estimado en pesos al lado
  const amtUSD=fmtUSD(t.amount)+(_vd>0?` <span style="font-size:10px;color:var(--text2);font-weight:400">≈ ${fmtCLP(t.amount*_vd)}</span>`:'');
  const amt=esCuota&&t.currency==='CLP'?fmtCLP(t._monto):(t.currency==='USD'?amtUSD:fmtCLP(t.amount));
  const cuota=esCuota?('cuota '+t._cuotaNum+'/'+t._cuotaTotal):(!isD&&t.cuotas>1?t.cuotas+' cuotas':(isD?'Débito':'Contado'));
  const txType=isD?'debito':'credito';
  return`<div class="tx-item ${isD?'debito':''}" oncontextmenu="openTxMenu(event,'${escJsAttr(t.id)}','${txType}')" ontouchstart="startTxHold(event,'${escJsAttr(t.id)}','${txType}')" ontouchend="cancelTxHold()" ontouchmove="cancelTxHold()">
    <div class="tx-icon" style="background:${color}22">${getIcon(t.desc)}</div>
    <div class="tx-info"><div class="tx-name">${esc(t.desc)||'Sin descripción'}${esPrestada(t)?' <span style="font-size:9px;font-weight:700;color:var(--accent2);background:rgba(167,139,250,.15);padding:1px 6px;border-radius:6px;vertical-align:middle">🤝 PRESTADA</span>':''}${!isD?aplazadaTag(t.cycleOffset||0):''}</div><div class="tx-meta">${esc(bank)} · ${date}</div></div>
    <div class="tx-amount"><div class="amount" style="color:${esPrestada(t)?'var(--text2)':(t.amount<0?'var(--green)':(isD?'var(--blue)':'var(--text)'))}">${amt}</div><div class="cuotas">${esPrestada(t)?'por cobrar':cuota}</div></div>
  </div>`;
}

let modalTab='credito';
function switchModalTab(tab){
  modalTab=tab;
  document.getElementById('tab-credito').className='modal-tab'+(tab==='credito'?' active':'');
  document.getElementById('tab-debito').className='modal-tab'+(tab==='debito'?' active':'');
  document.getElementById('fields-credito').style.display=tab==='credito'?'':'none';
  document.getElementById('fields-debito').style.display=tab==='debito'?'':'none';
}
function populateCatSelect(selectId, selectedId){
  const cats=getCategorias();
  const sel=document.getElementById(selectId);
  if(!sel) return;
  sel.innerHTML='<option value="">Sin categoría</option>'+cats.map(c=>`<option value="${esc(c.id)}" ${c.id===selectedId?'selected':''}>${esc(c.emoji)} ${esc(c.name)}</option>`).join('');
}
function openModal(){
  // Fecha de hoy en formato YYYY-MM-DD que requiere input type=date
  const hoy=new Date();
  const yyyy=hoy.getFullYear();
  const mm=String(hoy.getMonth()+1).padStart(2,'0');
  const dd=String(hoy.getDate()).padStart(2,'0');
  document.getElementById('m-date').value=`${yyyy}-${mm}-${dd}`;
  populateCardSelectors();
  populateCatSelect('m-cat','');
  document.getElementById('modal-overlay').classList.add('open');
  setTimeout(()=>document.getElementById('m-amount').focus(),300);
  // Auto-categorize on desc blur
  const descEl=document.getElementById('m-desc');
  descEl.onblur=function(){
    const auto=autoCategorize(this.value);
    if(auto) document.getElementById('m-cat').value=auto;
  };
}
function closeModal(){
  document.getElementById('modal-overlay').classList.remove('open');
  document.getElementById('m-amount').value='';
  document.getElementById('m-desc').value='';
  document.getElementById('m-date').value='';
}
function closeModalOutside(e){if(e.target===document.getElementById('modal-overlay'))closeModal();}

// Pending split data
let _pendingSplit=null;
let _splitQueue=[];
let _splitImportMode=false; // true cuando viene de importación de cartola

function processSplitQueue(){
  if(_splitQueue.length===0) return;
  const next=_splitQueue.shift();
  _pendingSplit=next;
  openSplitModal(next);
}

function saveExpense(){
  const amount=parseFloat(document.getElementById('m-amount').value);
  const desc=(document.getElementById('m-desc').value.trim())||'Sin descripción';
  if(!amount||amount<=0){showToast('Ingresa un monto válido','var(--yellow)');return}
  // Fecha: usar la del campo, o hoy si está vacío
  const dateVal=document.getElementById('m-date').value;
  const txDate=dateVal?new Date(dateVal+'T12:00:00').toISOString():new Date().toISOString();
  if(modalTab==='credito'){
    const cardId=document.getElementById('m-card').value;
    const cuotas=parseInt(document.getElementById('m-cuotas').value);
    const currency=document.getElementById('m-currency').value;
    const txId=Date.now().toString();
    const catId=document.getElementById('m-cat').value||'';
    const d=getC();
    d.push({id:txId,cardId,amount,desc,cuotas,currency,date:txDate,source:'manual',catId});
    saveC(d);
    closeModal(); renderDashboard();
    _pendingSplit={txId,amount,desc,cuotas,currency,cardId,txDate};
    openSplitModal(_pendingSplit);
  }else{
    const bank=document.getElementById('m-debit-bank').value;
    const txId=Date.now().toString();
    const catId=document.getElementById('m-cat').value||'';
    const d=getD();
    d.push({id:txId,bank,amount,desc,currency:'CLP',date:txDate,source:'manual',catId});
    saveD(d);
    closeModal(); renderDashboard();
    _pendingSplit={txId,amount,desc,cuotas:1,currency:'CLP',cardId:bank,type:'debito',txDate};
    openSplitModal(_pendingSplit);
  }
}

// ── Ingreso por voz (habla o dicta un gasto) ───────────────────────────────
// Plan B para bancos que no se capturan por notificación/correo. Convierte
// "gasté 3 mil pesos en jumbo del costanera con tarjeta santander" en un gasto
// prellenado que SIEMPRE se confirma en el modal (la voz no es perfecta).
const VOICE_NUM = {
  cero:0, un:1, uno:1, una:1, dos:2, tres:3, cuatro:4, cinco:5, seis:6, siete:7,
  ocho:8, nueve:9, diez:10, once:11, doce:12, trece:13, catorce:14, quince:15,
  dieciseis:16, 'dieciséis':16, diecisiete:17, dieciocho:18, diecinueve:19,
  veinte:20, veintiuno:21, veintidos:22, 'veintidós':22, veintitres:23, 'veintitrés':23,
  veinticuatro:24, veinticinco:25, veintiseis:26, 'veintiséis':26, veintisiete:27,
  veintiocho:28, veintinueve:29, treinta:30, cuarenta:40, cincuenta:50, sesenta:60,
  setenta:70, ochenta:80, noventa:90, cien:100, ciento:100, doscientos:200,
  trescientos:300, cuatrocientos:400, quinientos:500, seiscientos:600,
  setecientos:700, ochocientos:800, novecientos:900
};
// Interpreta un monto dicho en palabras y/o dígitos (español + jerga chilena:
// "luca"=1.000, "palo"=1.000.000). Ej: "3 mil quinientos"→3500, "15 lucas"→15000.
function parseSpanishAmount(str){
  str=String(str||'');
  const dig=str.match(/\d[\d.\,]*/);
  const digitVal = dig ? (parseFloat(dig[0].replace(/\./g,'').replace(',','.'))||0) : 0;
  const tokens=str.toLowerCase().replace(/[^0-9a-záéíóúñ ]/g,' ').split(/\s+/).filter(Boolean);
  let total=0, cur=0, sawWord=false;
  for(const w of tokens){
    if(/^\d/.test(w)){ cur += parseFloat(w.replace(/\./g,'').replace(',','.'))||0; continue; }
    if(w==='mil'){ cur=(cur===0?1:cur)*1000; total+=cur; cur=0; sawWord=true; continue; }
    if(w==='millon'||w==='millón'||w==='millones'){ cur=(cur===0?1:cur)*1000000; total+=cur; cur=0; sawWord=true; continue; }
    if(w==='luca'||w==='lucas'){ cur=(cur===0?1:cur)*1000; total+=cur; cur=0; sawWord=true; continue; }
    if(w==='palo'||w==='palos'){ cur=(cur===0?1:cur)*1000000; total+=cur; cur=0; sawWord=true; continue; }
    if(VOICE_NUM[w]!==undefined){ cur += VOICE_NUM[w]; sawWord=true; continue; }
  }
  const wordVal=total+cur;
  if(sawWord && wordVal>0) return Math.round(wordVal);
  return Math.round(digitVal||wordVal||0);
}
// Calza la tarjeta/cuenta nombrada con las del usuario (por id, nombre o alias).
function matchAccountFromText(t, prefTipo){
  const stop=new Set(['banco','tarjeta','cuenta','corriente','credito','crédito','debito','débito','con','mil']);
  const norm=s=>String(s||'').toLowerCase();
  const ALIAS={ bchile:['chile'], scotia:['scotia','cencosud'], falabella:['falabella','cmr'] };
  const mk=(c,tipo)=>({ id:c.id, tipo, keys:[norm(c.id), ...norm(c.bank).split(/\s+/), ...(ALIAS[c.id]||[])].filter(k=>k&&k.length>=3&&!stop.has(k)) });
  const credit=creditCards().map(c=>mk(c,'credito'));
  const debit=Object.values(DEBITS).map(c=>mk(c,'debito'));
  const order = prefTipo==='debito' ? debit.concat(credit) : credit.concat(debit);
  for(const a of order){ if(a.keys.some(k=>t.includes(k))) return a; }
  return null;
}
function parseVoiceExpense(text){
  const t=' '+String(text||'').toLowerCase().replace(/\s+/g,' ').trim()+' ';
  // Monto: lo buscamos en la parte previa al primer " en " (ahí suele ir el comercio).
  const enIdx=t.indexOf(' en ');
  let amount=parseSpanishAmount(enIdx>0?t.slice(0,enIdx):t);
  if(!amount) amount=parseSpanishAmount(t);
  // Cuotas
  let cuotas=1;
  const cuoM=t.match(/(\d+|[a-záéíóúñ]+)\s+cuotas?/);
  if(cuoM){ const c=parseSpanishAmount(cuoM[1]); if(c>0&&c<=48) cuotas=c; }
  // Tipo explícito (si lo dice)
  let tipo = /\bd[eé]bito\b|cuenta corriente/.test(t) ? 'debito'
           : /\bcr[eé]dito\b/.test(t) ? 'credito' : '';
  // Tarjeta/cuenta
  const match=matchAccountFromText(t, tipo);
  let cardId='', bank='';
  if(match){
    if(match.tipo==='debito'){ bank=match.id; if(!tipo) tipo='debito'; }
    else { cardId=match.id; if(!tipo) tipo='credito'; }
  }
  if(!tipo) tipo='credito';
  if(tipo==='credito' && !cardId){ const cc=creditCards(); if(cc[0]) cardId=cc[0].id; }
  if(tipo==='debito' && !bank){ const dv=Object.values(DEBITS); if(dv[0]) bank=dv[0].id; }
  // Comercio: tras " en ", cortado en " con "/" pagando "/cuotas/tipo
  let desc='';
  if(enIdx>0){
    let rest=t.slice(enIdx+4).split(/\bcon\b|\bpagando\b/)[0];
    rest=rest.replace(/\b(en\s+)?\d+\s+cuotas?.*/,'').replace(/\b(cr[eé]dito|d[eé]bito)\b.*/,'');
    desc=rest;
  }
  desc=desc.replace(/[^0-9a-záéíóúñ ]/gi,'').replace(/\s+/g,' ').trim();
  desc=desc.replace(/\s+(en|de|con|por|a|el|la|los|las)$/i,'').trim(); // quita colgajos finales
  if(desc) desc=desc.split(' ').map(w=>w?w.charAt(0).toUpperCase()+w.slice(1):w).join(' ');
  return { amount, desc, tipo, cardId, bank, cuotas };
}

let _voiceRec=null, _voiceListening=false;
function voiceSpeechSupported(){ return !!(window.SpeechRecognition||window.webkitSpeechRecognition); }
function openVoiceModal(){
  const ta=document.getElementById('voice-text'); if(ta) ta.value='';
  setVoiceStatus(voiceSpeechSupported()?'Toca el micrófono y habla':'Toca el campo y usa el micrófono 🎤 del teclado');
  updateVoiceMicUI();
  document.getElementById('voice-modal-overlay').classList.add('open');
  // Enfocar el campo: en iPhone esto abre el teclado con su dictado nativo.
  setTimeout(()=>{ const el=document.getElementById('voice-text'); if(el) el.focus(); },300);
}
function closeVoiceModal(){
  stopVoiceRec();
  document.getElementById('voice-modal-overlay').classList.remove('open');
}
function closeVoiceModalOutside(e){ if(e.target===document.getElementById('voice-modal-overlay')) closeVoiceModal(); }
function setVoiceStatus(msg){ const el=document.getElementById('voice-status'); if(el) el.textContent=msg; }
function updateVoiceMicUI(){
  const b=document.getElementById('voice-mic-btn'); if(!b) return;
  b.classList.toggle('listening',_voiceListening);
  b.textContent=_voiceListening?'⏹️':'🎤';
}
function toggleVoiceRec(){ if(_voiceListening) stopVoiceRec(); else startVoiceRec(); }
function startVoiceRec(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){ setVoiceStatus('Tu dispositivo no tiene micrófono web. Usa el 🎤 del teclado.'); const el=document.getElementById('voice-text'); if(el) el.focus(); return; }
  try{
    _voiceRec=new SR();
    _voiceRec.lang='es-CL'; _voiceRec.interimResults=true; _voiceRec.continuous=false; _voiceRec.maxAlternatives=1;
    _voiceRec.onresult=e=>{ let s=''; for(let i=0;i<e.results.length;i++) s+=e.results[i][0].transcript; const el=document.getElementById('voice-text'); if(el) el.value=s; };
    _voiceRec.onend=()=>{ _voiceListening=false; updateVoiceMicUI(); setVoiceStatus('Listo. Revisa el texto y toca "Analizar".'); };
    _voiceRec.onerror=ev=>{
      _voiceListening=false; updateVoiceMicUI();
      const er=ev&&ev.error;
      if(er==='not-allowed'||er==='service-not-allowed'){ setVoiceStatus('Micrófono bloqueado. Usa el 🎤 del teclado.'); const el=document.getElementById('voice-text'); if(el) el.focus(); }
      else if(er==='no-speech'){ setVoiceStatus('No te escuché. Intenta de nuevo o escribe/dicta.'); }
      else { setVoiceStatus('No se pudo usar el micrófono. Usa el 🎤 del teclado.'); const el=document.getElementById('voice-text'); if(el) el.focus(); }
    };
    _voiceRec.start(); _voiceListening=true; updateVoiceMicUI(); setVoiceStatus('Escuchando… habla ahora');
  }catch(e){ _voiceListening=false; updateVoiceMicUI(); const el=document.getElementById('voice-text'); if(el) el.focus(); }
}
function stopVoiceRec(){ try{ if(_voiceRec) _voiceRec.stop(); }catch(e){} _voiceListening=false; updateVoiceMicUI(); }
function analyzeVoice(){
  stopVoiceRec();
  const text=(document.getElementById('voice-text').value||'').trim();
  if(!text){ showToast('Dime o escribe el gasto','var(--yellow)'); return; }
  const p=parseVoiceExpense(text);
  if(!p.amount||p.amount<=0){ showToast('No entendí el monto. Revisa el texto.','var(--yellow)'); return; }
  closeVoiceModal();
  openModalPrefilled(p);
}
// Abre el modal de gasto manual ya prellenado con lo que entendió la voz.
function openModalPrefilled(p){
  switchModalTab(p.tipo==='debito'?'debito':'credito');
  openModal(); // fija fecha, puebla selectores de tarjetas/categorías y abre el modal
  const setVal=(id,v)=>{ const el=document.getElementById(id); if(el!=null&&v!=null&&v!=='') el.value=v; };
  setVal('m-amount', p.amount);
  setVal('m-desc', p.desc);
  if(p.tipo==='debito'){ setVal('m-debit-bank', p.bank); }
  else { setVal('m-card', p.cardId); setVal('m-cuotas', String(p.cuotas||1)); }
  const auto=autoCategorize(p.desc); if(auto){ const c=document.getElementById('m-cat'); if(c) c.value=auto; }
  const nom = p.tipo==='debito'
    ? ((debitMeta(p.bank)&&debitMeta(p.bank).bank)||'cuenta')
    : ((CARDS[p.cardId]&&CARDS[p.cardId].bank)||'tarjeta');
  showToast('🎤 '+fmtCLP(p.amount)+(p.desc?(' · '+p.desc):'')+' · '+nom+' — revisa y guarda');
}
function openVoiceModalWith(text){
  openVoiceModal();
  const ta=document.getElementById('voice-text'); if(ta) ta.value=text||'';
  if(text) setVoiceStatus('Revisa el texto y toca "Analizar".');
}

// ── Hold-to-talk: grabar audio y transcribir en la nube ─────────────────────
// Se mantiene apretado el botón 🎤 flotante: graba la voz (MediaRecorder, que sí
// funciona en iPhone) y, al soltar, manda el audio a /api/transcribe (Vercel →
// Groq/Whisper) y abre el modal de confirmación con el gasto ya entendido.
const TRANSCRIBE_URL = INGEST_URL.replace('/ingest','/transcribe');
let _rec = { active:false, mr:null, chunks:[], stream:null, start:0, cancelled:false, busy:false };
function recCleanup(){
  try{ if(_rec.stream) _rec.stream.getTracks().forEach(t=>t.stop()); }catch(e){}
  _rec.stream=null; _rec.mr=null; _rec.active=false;
}
async function voiceHoldStart(ev){
  if(ev){ if(ev.preventDefault) ev.preventDefault(); try{ ev.target.setPointerCapture&&ev.target.setPointerCapture(ev.pointerId); }catch(e){} }
  if(_rec.active||_rec.busy) return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ showToast('Tu dispositivo no permite grabar. Usa el teclado 🎤','var(--yellow)'); openVoiceModalWith(''); return; }
  _rec.cancelled=false;
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(_rec.cancelled){ stream.getTracks().forEach(t=>t.stop()); return; } // soltó antes de obtener permiso
    _rec.stream=stream;
    const mr=new MediaRecorder(stream);
    _rec.chunks=[];
    mr.ondataavailable=e=>{ if(e.data&&e.data.size) _rec.chunks.push(e.data); };
    mr.onstop=()=>{ const type=mr.mimeType||'audio/mp4'; const blob=new Blob(_rec.chunks,{type}); const cancel=_rec.cancelled; recCleanup(); if(!cancel) onRecordingDone(blob); };
    _rec.mr=mr; _rec.active=true; _rec.start=Date.now();
    mr.start();
    showRecOverlay('escuchando');
  }catch(e){
    recCleanup();
    showToast('Micrófono bloqueado. Usa el teclado 🎤','var(--yellow)');
    openVoiceModalWith('');
  }
}
function voiceHoldEnd(ev){
  if(ev&&ev.preventDefault) ev.preventDefault();
  if(!_rec.active){ _rec.cancelled=true; hideRecOverlay(); return; } // soltó durante el permiso
  const dur=Date.now()-_rec.start;
  if(dur<450){ _rec.cancelled=true; try{ _rec.mr.stop(); }catch(e){ recCleanup(); } hideRecOverlay(); showToast('Mantén apretado y habla','var(--yellow)'); return; }
  showRecOverlay('transcribiendo');
  try{ _rec.mr.stop(); }catch(e){ recCleanup(); hideRecOverlay(); }
}
async function onRecordingDone(blob){
  _rec.busy=true;
  try{
    const text=await transcribeAudio(blob);
    hideRecOverlay();
    if(!text){ showToast('No se entendió el audio','var(--yellow)'); openVoiceModalWith(''); return; }
    const p=parseVoiceExpense(text);
    if(!p.amount||p.amount<=0){ showToast('No entendí el monto','var(--yellow)'); openVoiceModalWith(text); return; }
    openModalPrefilled(p);
  }catch(e){
    hideRecOverlay();
    const msg=String((e&&e.message)||e);
    if(/GROQ|transcribe|500|falta/i.test(msg)) showToast('Falta configurar la transcripción. Usa el teclado 🎤','var(--yellow)');
    else showToast('No se pudo transcribir. Escribe o dicta.','var(--yellow)');
    openVoiceModalWith('');
  }finally{ _rec.busy=false; }
}
function blobToBase64(blob){
  return new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onloadend=()=>resolve(String(r.result||'').replace(/^data:[^,]*,/,''));
    r.onerror=reject;
    r.readAsDataURL(blob);
  });
}
async function transcribeAudio(blob){
  const u=window._fb&&window._fb.user;
  if(!u||!u.getIdToken) throw new Error('inicia sesión');
  const idToken=await u.getIdToken();
  const audio=await blobToBase64(blob);
  const res=await fetch(TRANSCRIBE_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken, audio, mime:blob.type||'audio/mp4'})});
  let j={}; try{ j=await res.json(); }catch(e){}
  if(!res.ok||!j.ok) throw new Error(j.error||('http '+res.status));
  return String(j.text||'').trim();
}
const MIC_WAVE_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:48px;height:48px"><line x1="3" y1="12" x2="3" y2="12"/><line x1="6" y1="10" x2="6" y2="14"/><line x1="9" y1="7" x2="9" y2="17"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="15" y1="8" x2="15" y2="16"/><line x1="18" y1="10.5" x2="18" y2="13.5"/><line x1="21" y1="11.5" x2="21" y2="12.5"/></svg>';
const SPINNER_SVG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" class="rec-spin" style="width:46px;height:46px"><path d="M12 3a9 9 0 1 0 9 9" opacity=".9"/></svg>';
function showRecOverlay(mode){
  const ov=document.getElementById('rec-overlay'); if(!ov) return;
  const txt=document.getElementById('rec-overlay-text');
  const ic=document.getElementById('rec-overlay-ic');
  if(mode==='transcribiendo'){ if(txt) txt.textContent='Transcribiendo…'; if(ic){ ic.innerHTML=SPINNER_SVG; ic.classList.remove('listening'); } }
  else { if(txt) txt.textContent='Escuchando… suelta para analizar'; if(ic){ ic.innerHTML=MIC_WAVE_SVG; ic.classList.add('listening'); } }
  ov.classList.add('open');
}
function hideRecOverlay(){ const ov=document.getElementById('rec-overlay'); if(ov) ov.classList.remove('open'); }

// ── Botón 🎤 flotante y arrastrable ─────────────────────────────────────────
// Mismo botón, dos gestos: si se arrastra (el dedo se mueve > umbral) se mueve
// el botón y NO graba; si se mantiene quieto, graba (hold-to-talk). La posición
// se guarda por dispositivo y se mantiene dentro de la pantalla.
const MIC_DRAG_THRESHOLD = 12;  // px: a partir de aquí es "arrastrar"
const MIC_HOLD_MS = 300;        // ms quieto presionado antes de empezar a grabar
let _mic = { candidate:false, dragging:false, holding:false, downX:0, downY:0, offX:0, offY:0, timer:null };
function cancelMicRecording(){
  _rec.cancelled=true;
  if(_rec.active){ try{ _rec.mr.stop(); }catch(e){ recCleanup(); } }
  hideRecOverlay();
}
function micPointerDown(ev){
  const b=document.getElementById('fab-mic'); if(!b) return;
  _mic.candidate=true; _mic.dragging=false; _mic.holding=false;
  _mic.downX=ev.clientX; _mic.downY=ev.clientY;
  const r=b.getBoundingClientRect();
  _mic.offX=ev.clientX-r.left; _mic.offY=ev.clientY-r.top;
  try{ b.setPointerCapture(ev.pointerId); }catch(e){}
  if(ev.preventDefault) ev.preventDefault();
  // La grabación NO arranca al tocar: solo si lo mantienes QUIETO 300 ms. Si antes
  // de eso mueves el dedo, es un arrastre y nunca se activa el micrófono.
  clearTimeout(_mic.timer);
  _mic.timer=setTimeout(()=>{
    if(!_mic.candidate || _mic.dragging) return;
    _mic.holding=true;
    voiceHoldStart();
  }, MIC_HOLD_MS);
}
function micPointerMove(ev){
  if(!_mic.candidate) return;
  const dx=ev.clientX-_mic.downX, dy=ev.clientY-_mic.downY;
  if(!_mic.dragging && Math.hypot(dx,dy)>MIC_DRAG_THRESHOLD){
    _mic.dragging=true;
    clearTimeout(_mic.timer);
    const b=document.getElementById('fab-mic'); if(b) b.classList.add('dragging');
    if(_mic.holding) cancelMicRecording(); // por si alcanzó a grabar
  }
  if(_mic.dragging){ if(ev.preventDefault) ev.preventDefault(); positionMicButton(ev.clientX-_mic.offX, ev.clientY-_mic.offY); }
}
function micPointerUp(ev){
  clearTimeout(_mic.timer);
  const b=document.getElementById('fab-mic');
  if(_mic.dragging){
    _mic.candidate=false; _mic.dragging=false;
    if(b) b.classList.remove('dragging');
    flushMicPos(); saveMicPos();
    return; // se movió: no transcribe
  }
  const wasHolding=_mic.holding;
  _mic.candidate=false; _mic.holding=false;
  if(wasHolding) voiceHoldEnd(ev);           // quieto el tiempo suficiente: dictado
  else showToast('Mantén apretado para dictar','var(--yellow)'); // tap corto
}
// Posicionamiento suave: coalesce a un update por frame (requestAnimationFrame).
let _micRaf=null, _micPend=null, _micXY=null;
function positionMicButton(left, top){
  _micPend=[left,top];
  if(_micRaf==null) _micRaf=requestAnimationFrame(flushMicPos);
}
function flushMicPos(){
  if(_micRaf!=null){ cancelAnimationFrame(_micRaf); _micRaf=null; }
  if(!_micPend) return;
  const b=document.getElementById('fab-mic'); if(!b){ _micPend=null; return; }
  const sz=b.offsetWidth||54, m=6;
  const left=Math.max(m, Math.min(_micPend[0], window.innerWidth - sz - m));
  const top =Math.max(m, Math.min(_micPend[1], window.innerHeight - sz - m));
  b.style.left=left+'px'; b.style.top=top+'px'; b.style.right='auto'; b.style.bottom='auto';
  _micXY=[left,top]; _micPend=null;
}
function saveMicPos(){
  if(!_micXY){ const b=document.getElementById('fab-mic'); if(!b) return; const r=b.getBoundingClientRect(); _micXY=[r.left,r.top]; }
  try{ localStorage.setItem('misgastos_mic_pos', JSON.stringify({left:_micXY[0], top:_micXY[1]})); }catch(e){}
}
function applyMicPos(){
  const b=document.getElementById('fab-mic'); if(!b) return;
  let p=null; try{ p=JSON.parse(localStorage.getItem('misgastos_mic_pos')||'null'); }catch(e){}
  if(p && typeof p.left==='number' && typeof p.top==='number'){ positionMicButton(p.left, p.top); flushMicPos(); }
}
window.addEventListener('load', applyMicPos);
window.addEventListener('resize', ()=>{ if(_micXY){ positionMicButton(_micXY[0], _micXY[1]); flushMicPos(); } });

// ── Split modal logic ──────────────────────────────────────────────────────
let _splitSelectedPersons=[];
let _splitLent=false; // true = "presté mi tarjeta": el 100% es deuda de la persona, no gasto mio
let _splitCiclo='actual'; // solo debito: en que ciclo cae la deuda ('actual' | 'anterior')
function toggleSplitLent(){ _splitLent=document.getElementById('split-lent').checked; updateSplitPreview(); }
function setSplitCiclo(c){
  _splitCiclo=c;
  const a=document.getElementById('split-ciclo-actual'), an=document.getElementById('split-ciclo-anterior');
  const on='flex:1;padding:8px;border-radius:10px;border:1px solid var(--accent2);background:var(--accent2);color:var(--accent-ink);font-size:12px;font-weight:600;cursor:pointer';
  const off='flex:1;padding:8px;border-radius:10px;border:1px solid var(--border);background:transparent;color:var(--text2);font-size:12px;font-weight:600;cursor:pointer';
  if(a) a.style.cssText=(c==='actual'?on:off);
  if(an) an.style.cssText=(c==='anterior'?on:off);
}
// Offset de ciclo para meter una deuda de DEBITO en el ciclo elegido relativo a
// HOY: 'actual' = ciclo vigente, 'anterior' = el que recien cerro. El debito usa
// el dia de cierre global (mismo criterio que deudaInstallments para debito).
function offsetCicloDeuda(fecha, ciclo){
  const cut=getBillingDay();
  const curIdx=queDeboCycleIndex(new Date(), cut);
  const base=queDeboCycleIndex(fecha, cut);
  return (curIdx - (ciclo==='anterior'?1:0)) - base;
}

// Matematica UNICA de una division (usada por el preview, confirmSplit y
// splitApplyAll: si cambia el reparto/redondeo, cambia solo aqui y los tres
// siempre cuadran). lent=true = "preste la tarjeta": tu parte es $0, el reparto
// va solo entre las personas y la tx conserva su monto completo.
function calcularSplit(amount, cuotas, type, nPersonas, lent){
  const esDebito=(type||'credito')==='debito';
  const cuotasReal=esDebito?1:Math.max(1,cuotas||1); // debito no tiene cuotas
  const cuotaAmt=amount/cuotasReal;
  const totalParticipants=lent?nPersonas:nPersonas+1;
  const userSharePerCuota=lent?0:cuotaAmt/(nPersonas+1);
  const personSharePerCuota=lent?(nPersonas>0?cuotaAmt/nPersonas:0):cuotaAmt/(nPersonas+1);
  const userTotal=lent?amount:userSharePerCuota*cuotasReal;
  return {esDebito,cuotasReal,cuotaAmt,totalParticipants,userSharePerCuota,personSharePerCuota,userTotal};
}

// Aplica una division ya decidida: actualiza la tx (monto = tu parte, splitWith,
// splitTotal, lent) y crea una deuda por persona. No renderiza ni notifica;
// devuelve el calculo para que el llamador arme su toast.
// debtCycleOffset (opcional): corre la deuda de ciclo al crearla (para debito, el
// usuario elige ciclo actual/anterior). 0/undefined = ciclo natural por su fecha.
function aplicarSplit(item, personas, lent, debtCycleOffset){
  const s=calcularSplit(item.amount, item.cuotas, item.type, personas.length, lent);
  const txData=s.esDebito?getD():getC();
  const idx=txData.findIndex(t=>t.id===item.txId);
  if(idx>=0){
    txData[idx].amount=s.userTotal;
    txData[idx].splitWith=personas.join(', ');
    txData[idx].splitTotal=item.amount;
    if(lent){ txData[idx].lent=true; ensurePrestamosCat(); txData[idx].catId='prestamos'; }
    else { delete txData[idx].lent; if(txData[idx].catId==='prestamos') txData[idx].catId=''; }
    (s.esDebito?saveD:saveC)(txData);
  }
  // La deuda de un cobro en USD se genera en CLP (convertida al valor del dolar):
  // a la persona se le cobra en pesos, con la tasa congelada al momento de dividir.
  // Sin valor de dolar definido, la deuda queda en su moneda original (USD).
  const vd=getValorDolar();
  const aPesos=(item.currency==='USD'&&vd>0);
  const conv=aPesos?vd:1;
  const deudaCur=aPesos?'CLP':(item.currency||'CLP');
  const ds=getDeudas();
  personas.forEach(person=>{
    const deuda={id:'deu_'+Date.now()+'_'+Math.random().toString(36).slice(2),
      person,txId:item.txId,desc:item.desc,
      type:s.esDebito?'debito':'credito',
      totalAmount:item.amount*conv,cuotas:s.cuotasReal,
      deudaPerCuota:s.personSharePerCuota*conv,deudaTotal:s.personSharePerCuota*s.cuotasReal*conv,
      currency:deudaCur,date:item.txDate||new Date().toISOString(),
      paid:false,paidDate:null};
    if(debtCycleOffset) deuda.cycleOffset=debtCycleOffset;
    ds.push(deuda);
  });
  saveDeudas(ds);
  return s;
}

function updateSplitPreview(){
  if(!_pendingSplit) return;
  const split=_pendingSplit;
  const n=_splitSelectedPersons.length;
  const s=calcularSplit(split.amount, split.cuotas, split.type, n, _splitLent);
  const esDebito=s.esDebito, cuotas=s.cuotasReal, cuotaAmt=s.cuotaAmt;
  const total=s.totalParticipants;       // prestada: tu parte es $0, no cuentas en el reparto
  const userShare=s.userSharePerCuota;
  const personShare=s.personSharePerCuota;
  const tipoLabel=esDebito?'💳 Débito':'💳 Crédito';
  const splitLabel=_splitLent?'0%':(n+1===2?'50%':'1/'+(n+1));
  // Cobros en USD: el monto total/cuota se muestra en dolares y su equivalente en
  // pesos; las partes a cobrar van en pesos (asi se genera la deuda). fmtTot muestra
  // ambas monedas, fmtParte muestra la parte ya en pesos.
  const esUSD=(split.currency==='USD'); const vd=getValorDolar();
  const fmtTot=v=>esUSD?(vd>0?fmtUSD(v)+' ≈ '+fmtCLP(v*vd):fmtUSD(v)):fmtCLP(v);
  const fmtParte=v=>esUSD?(vd>0?fmtCLP(v*vd):fmtUSD(v)):fmtCLP(v);
  document.getElementById('split-preview-box').innerHTML=`
    <div class="sp-row"><span class="sp-label">${tipoLabel}</span><span class="sp-val" style="font-size:0.8em;opacity:0.7">${esc(split.desc)}</span></div>
    <div class="sp-row"><span class="sp-label">Monto total</span><span class="sp-val">${fmtTot(split.amount)}${!esDebito&&cuotas>1?' ('+cuotas+' cuotas)':''}</span></div>
    ${!esDebito&&cuotas>1?`<div class="sp-row"><span class="sp-label">Cuota mensual</span><span class="sp-val yellow">${fmtTot(cuotaAmt)}</span></div>`:''}
    <div class="sp-row"><span class="sp-label">Tu parte (${splitLabel})</span><span class="sp-val green">${fmtParte(userShare)}</span></div>
    ${n>0?`<div class="sp-row"><span class="sp-label">Cada persona debe${n>1?' (c/u)':''}</span><span class="sp-val" style="color:var(--accent2)">${fmtParte(personShare)}</span></div>`:''}
    ${n>1?`<div class="sp-row"><span class="sp-label">Total a cobrar (${n} personas)</span><span class="sp-val" style="color:var(--accent2)">${fmtParte(personShare*n)}</span></div>`:''}
    ${esUSD&&vd>0?`<div class="sp-row"><span class="sp-label" style="font-size:0.82em;color:var(--text2)">La deuda se cobra en pesos (USD × ${fmtCLP(vd)})</span></div>`:''}
    ${esUSD&&vd===0?`<div class="sp-row"><span class="sp-label" style="font-size:0.82em;color:var(--yellow)">Define el "Valor del dólar" en Ajustes para cobrar en pesos</span></div>`:''}
    ${_splitLent&&n===0?`<div class="sp-row"><span class="sp-label" style="color:var(--yellow)">Selecciona la persona a la que prestaste</span></div>`:''}`;
  const btn=document.getElementById('btn-confirm-split');
  if(btn) btn.textContent=_splitLent?(n===1?'Asignar 100% a '+_splitSelectedPersons[0]:'Asignar 100% ('+n+' personas)'):(n===0?'Dividir':total===2?'Dividir 50/50':'Dividir en '+total);
}

function openSplitModal(split){
  // Preseleccionamos la(s) persona(s) marcada(s) por defecto (⭐ en Ajustes). Si no
  // hay ninguna marcada, el modal abre sin nadie seleccionado.
  const personas=getPersonas();
  _splitSelectedPersons = getDefaultSplitPersons().filter(n=>personas.includes(n));
  // Resetear el modo "presté mi tarjeta" cada vez que se abre
  _splitLent=false;
  const lentChk=document.getElementById('split-lent'); if(lentChk) lentChk.checked=false;
  // Ocultar el toggle en modo importación (no aplica a una cartola completa)
  const lentRow=document.getElementById('split-lent-row'); if(lentRow) lentRow.style.display=_splitImportMode?'none':'flex';
  // Selector de ciclo: solo para débito (crédito sigue el ciclo de la compra) y no en importación
  _splitCiclo='actual';
  const cicloRow=document.getElementById('split-ciclo-row');
  if(cicloRow){ cicloRow.style.display=((split&&split.type==='debito')&&!_splitImportMode)?'block':'none'; setSplitCiclo('actual'); }
  renderPersonChips();
  updateSplitPreview();
  document.getElementById('split-new-person').value='';
  // Mostrar botones "Aplicar a todos/ninguno" solo en modo importación y si hay más de 1 en cola
  const importActions=document.getElementById('split-import-actions');
  if(_splitImportMode && _splitQueue.length>0){
    importActions.style.display='block';
  } else {
    importActions.style.display='none';
  }
  document.getElementById('split-modal-overlay').classList.add('open');
}

function splitApplyAll(){
  // Requiere al menos una persona seleccionada (si no, confirmSplit avisa y aborta).
  if(!_splitSelectedPersons.length){ showToast('Selecciona al menos una persona','var(--yellow)'); return; }
  confirmSplit();
  const personas=_splitSelectedPersons.slice();
  // Misma matematica y aplicacion que confirmSplit (en importacion no hay "prestada")
  while(_splitQueue.length>0){
    aplicarSplit(_splitQueue.shift(), personas, false);
  }
  _splitImportMode=false;_splitQueue=[];
  renderDashboard();
  showToast('✅ Todos los gastos divididos en '+(personas.length+1)+' con '+personas.join(' y '));
}

function splitApplyNone(){
  // Cerrar sin dividir este ni los restantes
  document.getElementById('split-modal-overlay').classList.remove('open');
  _pendingSplit=null;
  _splitQueue=[];
  _splitImportMode=false;
  showToast('Gastos guardados sin dividir');
}

function renderPersonChips(){
  // Orden tal como el usuario las tiene cargadas (sin preferencias personales).
  const personas=getPersonas().slice();
  document.getElementById('person-chips').innerHTML=personas.map(p=>
    `<button class="person-chip ${_splitSelectedPersons.includes(p)?'active':''}" onclick="selectPerson('${escJsAttr(p)}')">👤 ${esc(p)}</button>`
  ).join('');
}

function selectPerson(name){
  const idx=_splitSelectedPersons.indexOf(name);
  if(idx>=0) _splitSelectedPersons.splice(idx,1);
  else _splitSelectedPersons.push(name);
  renderPersonChips();
  updateSplitPreview();
}
function addPersonToSplit(){
  const input=document.getElementById('split-new-person');
  const name=input.value.trim();
  if(!name) return;
  const ps=getPersonas();
  if(!ps.includes(name)){ps.push(name);savePersonas(ps);}
  if(!_splitSelectedPersons.includes(name)) _splitSelectedPersons.push(name);
  input.value='';
  renderPersonChips();
  updateSplitPreview();
}

function closeSplitModal(){
  document.getElementById('split-modal-overlay').classList.remove('open');
  if(_pendingSplit) markSplitAsked(_pendingSplit.txId); // decidido: no dividir -> no repreguntar
  _pendingSplit=null;
  showToast('Gasto guardado (sin dividir)');
  // Procesar siguiente en cola si hay más
  if(_splitQueue.length>0){
    setTimeout(processSplitQueue, 800);
  } else {
    _splitImportMode=false;
  }
}
function closeSplitOutside(e){if(e.target===document.getElementById('split-modal-overlay'))closeSplitModal();}

function confirmSplit(){
  if(!_pendingSplit)return;
  const newP=document.getElementById('split-new-person').value.trim();
  if(newP){
    const ps=getPersonas();
    if(!ps.includes(newP)){ps.push(newP);savePersonas(ps);}
    if(!_splitSelectedPersons.includes(newP)) _splitSelectedPersons.push(newP);
  }
  if(!_splitSelectedPersons.length){showToast('Selecciona al menos una persona','var(--yellow)');return}

  const amount=_pendingSplit.amount;
  const esUSD=(_pendingSplit.currency==='USD');
  const esPrestado=_splitLent;
  // Débito: la deuda va en el ciclo elegido (actual/anterior); crédito sigue su ciclo.
  const esDebito=(_pendingSplit.type||'credito')==='debito';
  const debtOffset=esDebito?offsetCicloDeuda(_pendingSplit.txDate||new Date().toISOString(), _splitCiclo):0;
  // Actualiza el gasto y crea las deudas con la matematica unica del split.
  const s=aplicarSplit(_pendingSplit, _splitSelectedPersons, esPrestado, debtOffset);

  document.getElementById('split-modal-overlay').classList.remove('open');
  markSplitAsked(_pendingSplit.txId); // decidido: dividido -> no repreguntar
  _pendingSplit=null;
  renderDashboard();
  const n=_splitSelectedPersons.length;
  const names=_splitSelectedPersons.join(' y ');
  // El aviso muestra el monto en pesos si el cobro USD se convirtio (deuda en CLP)
  const _vd=getValorDolar();
  const fmtAviso=v=>esUSD?(_vd>0?fmtCLP(v*_vd):fmtUSD(v)):fmtCLP(v);
  showToast(esPrestado?'🤝 Prestada a '+names+' — te deben '+fmtAviso(amount):'💜 Dividido en '+(n+1)+' con '+names+' — '+fmtAviso(s.personSharePerCuota)+'/cuota c/u');
  // Procesar siguiente en cola si hay más
  if(_splitQueue.length>0){
    setTimeout(processSplitQueue, 800);
  } else {
    _splitImportMode=false;
  }
}

window.addExpenseFromShortcut=function(cardId,amount,desc,cuotas,currency){
  const d=getC();
  d.push({id:Date.now().toString(),cardId:cardId||'bci',amount:parseFloat(amount)||0,
    desc:desc||'Gasto automático',cuotas:parseInt(cuotas)||1,currency:currency||'CLP',
    date:new Date().toISOString(),source:'shortcut'});
  saveC(d); renderDashboard(); return'OK';
};
window.parseEmailBCI=function(body){
  // Monto: nacional "Monto $75.462" o internacional "Monto USD 23,80" (compra en
  // comercio internacional). Mismo formato de numero chileno (punto=miles, coma=
  // decimal); solo cambia el prefijo y la moneda. Antes solo se leia el formato con
  // "$" en pesos, por eso los cobros en dolares (ej. Anthropic, OpenAI) no entraban.
  const um=body.match(/Monto\s*USD\s*([\d.,]+)/i)||body.match(/\bUSD\s*([\d.,]+)/i);
  const cm2=body.match(/Monto\s*\$?\s*([\d.,]+)/i)||body.match(/\$\s*([\d.,]+)/);
  const m=um||cm2;
  if(!m)return null;
  const currency=um?'USD':'CLP';
  const amount=parseFloat(m[1].replace(/\./g,'').replace(',','.'));
  // Comercio: todo lo que viene después de "Comercio" hasta salto de línea o "Cuotas"
  const cm=body.match(/Comercio\s+([^\n\r]+?)(?:\s*(?:Cuotas|$))/is)||body.match(/Comercio\s+([^\n\r]+)/i);
  const desc=cm?cm[1].trim().replace(/\s+/g,' '):'BCI';
  // Cuotas: 0 o vacío = 1 cuota
  const qm=body.match(/Cuotas\s+(\d+)/i);
  const cuotas=qm?Math.max(1,parseInt(qm[1])):1;
  return window.addExpenseFromShortcut('bci',amount,desc,cuotas,currency);
};
window.parseEmailBancoChile=function(body){
  const m=body.match(/compra por \$([\d.,]+) con Tarjeta de Credito \*+(\d+) en (.+?) el/i);
  if(!m)return null;
  return window.addExpenseFromShortcut('bchile',parseFloat(m[1].replace(/\./g,'').replace(',','.')),m[3].trim(),1,'CLP');
};
window.parseEmailBCIDebito=function(body){
  // Formato: "Monto $4.000", "Fecha 26/04/2026", "Comercio BELFORTPERON"
  const mm=body.match(/Monto\s+\$?([\d.,]+)/i)||body.match(/\$([\d.,]+)/);
  const cm=body.match(/Comercio\s+([^\n\r]+)/i);
  const fm=body.match(/Fecha\s+(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i);
  if(!mm) return null;
  const amount=parseFloat(mm[1].replace(/\./g,'').replace(',','.'));
  const desc=(cm?cm[1].trim():'Débito BCI');
  const date=fm?parseFecha(fm[1]):new Date();
  const tx={
    id:Date.now().toString(), bank:'bci', amount, desc,
    currency:'CLP', date:(date||new Date()).toISOString(), source:'shortcut'
  };
  const d=getD(); d.push(tx); saveD(d); renderDashboard(); return'OK';
};

function copyApiInfo(){
  navigator.clipboard.writeText(
    '// BCI Crédito\nwindow.parseEmailBCI(emailBody);\n\n'+
    '// BCI Débito\nwindow.parseEmailBCIDebito(emailBody);\n\n'+
    '// Banco Chile Crédito\nwindow.parseEmailBancoChile(emailBody);\n\n'+
    '// Manual crédito\nwindow.addExpenseFromShortcut(\'bci\', 52900, \'COMERCIO\', 1, \'CLP\');'
  )
    .then(()=>showToast('Código copiado'));
}
function exportData(){
  const backup={};
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);backup[k]=localStorage.getItem(k);}
  const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='misgastos_backup_'+new Date().toISOString().slice(0,10)+'.json';
  a.click();
  showToast('Respaldo completo exportado ✓');
}
function importData(){
  const input=document.createElement('input');
  input.type='file';input.accept='.json';
  input.onchange=function(e){
    const file=e.target.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=function(ev){
      try{
        const backup=JSON.parse(ev.target.result);
        if(!confirm('Esto reemplazará todos tus datos actuales con el respaldo. ¿Continuar?'))return;
        Object.keys(backup).forEach(k=>localStorage.setItem(k,backup[k]));
        // Si hay sesión activa, sincroniza el respaldo restaurado hacia la nube
        // (incluye borrados: lo que no esté en el respaldo se borra también en Firestore).
        if(window._fb&&window._fb.syncEnabled){
          // allowBulk: restaurar un respaldo es explicito y puede reducir colecciones
          Object.keys(CLOUD_MAP).forEach(collName=>syncCollectionToCloud(collName,LOCAL_GETTERS[collName](),{allowBulk:true}));
          syncSettingsToCloud();
        }
        showToast('Respaldo restaurado ✓');
        setTimeout(()=>location.reload(),1500);
      }catch(err){showToast('Error al leer el archivo','var(--red)');}
    };
    reader.readAsText(file);
  };
  input.click();
}
function clearData(){
  if(confirm('¿Borrar TODOS tus gastos de crédito y débito?\n\nTambién se eliminarán las deudas/divisiones asociadas (dependen de esos gastos).\n\nTus categorías, reglas, personas y configuración NO se borran.\n\nEsta acción no se puede deshacer.')){
    // allowBulk: es un vaciado EXPLICITO del usuario, salta el guard anti-borrado
    saveC([],{allowBulk:true});saveD([],{allowBulk:true});saveDeudas([],{allowBulk:true});
    renderDashboard();renderDebito();renderHistorial();renderDeudas();
    showToast('Gastos eliminados','var(--red)');
  }
}
let _toastTimer=null;
function hideToast(){ const t=document.getElementById('toast'); if(t) t.classList.remove('show'); if(_toastTimer){clearTimeout(_toastTimer);_toastTimer=null;} }
function showToast(msg,color){
  color=color||'var(--green)';
  const t=document.getElementById('toast');
  t.textContent=msg;t.style.background=color;
  t.style.color=color==='var(--green)'?'#0f1117':'white';
  t.classList.add('show');
  // UN solo timer: toasts seguidos no se cortan entre si (antes el timeout del
  // primero ocultaba el del ultimo antes de tiempo).
  if(_toastTimer) clearTimeout(_toastTimer);
  _toastTimer=setTimeout(function(){t.classList.remove('show');_toastTimer=null;},2800);
}
// ── Sincronización desde Google Apps Script API ───────────────────────────────
const APPS_SCRIPT_URL='https://script.google.com/macros/s/AKfycbwxWhRJehKodrfiPFu5iG6gwaMq2JtX6sRwm5ngKTjduB2v6W2d14p-WD9mF4swUoFj/exec';
// La cola de correo (Apps Script) lee UN Gmail (el de la cuenta principal) y es
// COMPARTIDA. Solo esta cuenta debe consumirla; si no, el primer usuario que abra
// la app se lleva los cobros por correo de otro. El resto usa el ingreso por
// notificación (token por usuario). uid de la cuenta dueña del Gmail/Apps Script:
const EMAIL_SYNC_UID='ecqPwATPC4hniJcA816FfLitzGX2';
const LS_SYNC='misgastos_sync_last';

// Parsea el monto que llega en una fila de la cola. Normalmente es un numero, pero
// si llega como TEXTO en formato chileno con coma decimal (ej. "23,8", que traen los
// montos USD), parseFloat lo cortaria en la coma y daria 23; por eso convertimos la
// coma a punto (y quitamos los puntos de miles) antes. Sin coma se parsea directo,
// asi los enteros nacionales (23800 / "23800") no se tocan.
function parseMontoCola(v){
  if(typeof v==='number') return v;
  const s=String(v).trim();
  return parseFloat(s.indexOf(',')>=0 ? s.replace(/\./g,'').replace(',','.') : s)||0;
}

// Clave de CONTENIDO de una compra de la Cola. El id del Apps Script es
// "sheet_<fila>_<monto>_<fecha>"; al quitar el nro de fila, dos filas del MISMO
// correo (que el Apps Script haya apendado dos veces) colapsan a la misma clave,
// evitando importar el gasto duplicado. Se antepone el tipo para no confundir un
// cargo de credito con uno de debito del mismo monto y minuto.
function emailContentKey(tipo, id){ return (tipo==='debito'?'debito':'credito')+'_'+String(id).replace(/^sheet_\d+_/,''); }
// Tipo de una tx guardada: las de credito tienen cardId; las de debito, bank.
function txTipo(t){ return t && t.cardId!==undefined ? 'credito' : 'debito'; }

// opts.manual=true: lo dispara el boton "Sincronizar ahora". En ese caso salta el
// anti-rebote de 15s y AVISA con un toast si algo falla (para que un fallo del
// endpoint no vuelva a ser silencioso, como el 403 de "Necesitas acceso").
async function syncFromSheets(opts){
  const manual=!!(opts&&opts.manual);
  // Solo la cuenta principal (dueña del Gmail) consume la cola compartida.
  const u=window._fb&&window._fb.user;
  if(!u || u.uid!==EMAIL_SYNC_UID){
    if(manual) showToast('La sincronización de correo es solo para la cuenta principal','var(--yellow)');
    return {skipped:true};
  }
  const last=parseInt(localStorage.getItem(LS_SYNC)||'0');
  if(!manual && Date.now()-last < 15000) return {skipped:true};
  localStorage.setItem(LS_SYNC, Date.now().toString());
  try{
    const r=await fetch(APPS_SCRIPT_URL+'?action=getPending',{cache:'no-store'});
    if(!r.ok){
      console.warn('syncFromSheets HTTP error:',r.status);
      if(manual) showToast((r.status===403||r.status===401)
        ? 'Sin acceso al sincronizador (HTTP '+r.status+'). Publica el Apps Script para "Cualquier persona".'
        : 'No se pudo conectar con el sincronizador (HTTP '+r.status+')','var(--red)');
      return {error:'http',status:r.status};
    }
    const text=await r.text();
    let data;
    try{data=JSON.parse(text);}catch(pe){
      console.warn('syncFromSheets JSON parse error:',pe,text.substring(0,200));
      if(manual) showToast(/Necesitas acceso|Acceso denegado|accounts\.google|Sign in/i.test(text)
        ? 'El sincronizador pide iniciar sesión: publica el Apps Script para "Cualquier persona".'
        : 'El sincronizador respondió algo inesperado. Intenta otra vez.','var(--red)');
      return {error:'parse'};
    }
    if(!data.rows||!data.rows.length){
      console.log('syncFromSheets: no pending rows');
      if(manual) showToast('No hay compras nuevas por sincronizar','var(--yellow)');
      return {imported:0};
    }
    const pendingSplits=[];
    let imported=0;
    const toasts=[];
    // Dedup por CONTENIDO (no solo por id exacto): si el Apps Script apendo el mismo
    // correo en dos filas de la Cola, cada fila trae un id distinto (sheet_<fila>_...)
    // pero el mismo monto+fecha; emailContentKey los colapsa y evita el duplicado.
    const vistos=new Set([...getC(),...getD()].filter(t=>t&&t.id!=null).map(t=>emailContentKey(txTipo(t),t.id)));
    for(const row of data.rows){
      const[txId,bank,type,amount,desc,cuotas,currency,date]=row;
      if(!txId||!amount) continue;
      const clave=emailContentKey(type,txId);
      if(vistos.has(clave)) continue;
      vistos.add(clave);
      // Respeta la moneda que envia la cola (compras internacionales = USD). Antes
      // se forzaba 'CLP', por lo que los cobros en dolares (ej. Anthropic, OpenAI)
      // quedaban con moneda y magnitud equivocadas. Default CLP para filas sin
      // moneda (compatibilidad con la cola actual).
      const cur=String(currency||'').toUpperCase()==='USD'?'USD':'CLP';
      const amt=parseMontoCola(amount);
      if(type==='debito'){
        const d=getD();
        d.push({id:txId,bank,amount:amt,desc,currency:cur,
          date:(date?new Date(date):new Date()).toISOString(),source:'email_auto',catId:autoCategorize(desc)||''});
        saveD(d);
        pendingSplits.push({txId,amount:amt,desc,cuotas:1,currency:cur,cardId:bank,type:'debito'});
      } else {
        const d=getC();
        d.push({id:txId,cardId:bank,amount:amt,desc,cuotas:parseInt(cuotas)||1,currency:cur,
          date:(date?new Date(date):new Date()).toISOString(),source:'email_auto',catId:autoCategorize(desc)||''});
        saveC(d);
        pendingSplits.push({txId,amount:amt,desc,cuotas:parseInt(cuotas)||1,currency:cur,cardId:bank,type:'credito'});
      }
      imported++;
      toasts.push({msg:desc+' — '+(cur==='USD'?fmtUSD(amt):fmtCLP(amt)),type});
    }
    // Confirmar al Apps Script lo recibido (ack). Va SIEMPRE que hubo filas (aunque
    // todas fueran duplicadas) y como text/plain: con application/json el navegador
    // hace un preflight CORS que Apps Script no responde y el aviso nunca llegaba.
    // Con el script v2, getPending ya no borra al leer: una fila solo pasa a DONE
    // cuando llega este ack, así no se pierde si iOS corta la app a mitad de camino.
    fetch(APPS_SCRIPT_URL+'?action=markDone',{method:'POST',
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({ids:data.rows.map(r=>r[0])})
    }).catch(()=>{});
    if(imported>0){
      renderDashboard(); renderDebito();
      toasts.forEach((t,i)=>{
        setTimeout(()=>showToast('📩 '+t.msg),i*1200);
      });
      // Abrir split modals después de todos los toasts
      if(pendingSplits.length>0){
        const delay=toasts.length*1200+600;
        setTimeout(()=>{
          _splitQueue=[...pendingSplits];
          _splitImportMode=false;
          processSplitQueue();
        }, delay);
      }
    }
    return {imported};
  }catch(e){
    console.warn('syncFromSheets error:',e);
    if(manual) showToast('Error al sincronizar: '+(e&&e.message||e),'var(--red)');
    return {error:'exception'};
  }
}

// Boton "Sincronizar ahora" (Ajustes): fuerza la lectura de la Cola de correos.
async function syncManual(btn){
  const orig=btn?btn.textContent:'';
  if(btn){ btn.disabled=true; btn.textContent='🔄 Sincronizando…'; }
  try{
    const res=await syncFromSheets({manual:true});
    // Los toasts de éxito (📩 por compra) y de error los emite syncFromSheets.
    return res;
  }finally{
    if(btn){ btn.disabled=false; btn.textContent=orig||'🔄 Sincronizar correos ahora'; }
  }
}

function handleURLParams(){
  const p=new URLSearchParams(window.location.search);
  if(!p.has('amount')) return;
  const amount=parseFloat(p.get('amount')||0);
  // p.get() YA decodifica (el decodeURIComponent extra corrompia descs con '%').
  // La URL es una entrada REMOTA (cualquiera puede armar un link a la app):
  // se sanea aqui (largo acotado, sin caracteres de control) y ademas todo
  // desc se escapa al renderizar (esc en txHTML), asi nunca se interpreta HTML.
  const desc=String(p.get('desc')||'Gasto automático').replace(/[\u0000-\u001f]/g,' ').trim().slice(0,120)||'Gasto automático';
  const type=p.get('type')==='debito'?'debito':'credito';
  const bank=(CARDS[p.get('bank')]||DEBITS[p.get('bank')])?p.get('bank'):'bci';
  const cuotas=Math.min(48,Math.max(1,parseInt(p.get('cuotas')||1)||1));
  const currency=p.get('currency')==='USD'?'USD':'CLP';
  const rawDate=p.get('date');
  const date=rawDate?parseFecha(rawDate):new Date();
  if(!amount||amount<=0) return;
  if(type==='debito'){
    const tx={id:Date.now().toString(),bank,amount,desc,currency,
      date:(date||new Date()).toISOString(),source:'shortcut'};
    const d=getD(); d.push(tx); saveD(d);
  } else {
    const tx={id:Date.now().toString(),cardId:bank,amount,desc,cuotas,currency,
      date:(date||new Date()).toISOString(),source:'shortcut'};
    const d=getC(); d.push(tx); saveC(d);
  }
  window.history.replaceState({},'',window.location.pathname);
  setTimeout(()=>showToast('✅ '+desc+' registrado'),600);
}

// ── Análisis de Gastos ────────────────────────────────────────────────────
let _analisisPeriod='ciclo';
let _analisisTxType='ambos';
let _analisisCatDetalle=null; // catId cuyo detalle se esta viendo, o null = resumen
let _analisisInformeSetup=false; // true = mostrando el selector de rango de meses del informe
let _analisisComparativo=false; // true = mostrando el comparativo mensual (barras mes a mes)
let _informeDesde=null, _informeHasta=null; // claves 'YYYY-MM'

function openAnalisisModal(){
  _analisisCatDetalle=null;
  _analisisInformeSetup=false;
  _analisisComparativo=false;
  renderAnalisis();
  document.getElementById('analisis-overlay').classList.add('open');
}
function closeAnalisisModal(){
  document.getElementById('analisis-overlay').classList.remove('open');
}
function closeAnalisisOutside(e){
  if(e.target===document.getElementById('analisis-overlay')) closeAnalisisModal();
}
function setAnalisisPeriod(p){_analisisPeriod=p;renderAnalisis();}
function setAnalisisTxType(t){_analisisTxType=t;renderAnalisis();}

// Modo del analisis (aplica a resumen, detalle, comparativo e informe PDF):
// 'cuotas'  -> lo que se PAGA en el periodo: cuotas mensuales con arrastre
// 'compras' -> lo que se COMPRO en el periodo: por fecha de compra y monto total
let _analisisModo='cuotas';
function setAnalisisModo(m){ _analisisModo=m; renderAnalisis(); }
// Fuente de credito segun el modo elegido (debito siempre va por su fecha)
function analisisCreditoTxs(){
  if(_analisisModo==='compras')
    return getC().filter(t=>!esPrestada(t)).map(t=>({...t,_tipo:'credito',_monto:aCLP(t.amount,t.currency)}));
  return cuotasMensuales();
}

// Expande las compras de credito en sus cuotas mensuales (arrastre a nivel de mes):
// una compra en N cuotas aporta amount/N a su mes de compra (corrido por cycleOffset
// si fue aplazada) y a los N-1 meses siguientes, conservando el dia de la compra.
// Es la version por mes calendario de cuotasActivasCiclo (que trabaja por ciclo de
// facturacion); Analisis, Comparativo e Informe agrupan por mes, por eso esta variante.
// Cada cuota sale con date = fecha nominal de esa cuota y _monto = cuota mensual.
function cuotasMensuales(){
  const out=[];
  getC().filter(t=>!esPrestada(t)).forEach(t=>{
    const n=Math.max(1,t.cuotas||1);
    const d=new Date(t.date);
    const cuotaAmt=(aCLP(t.amount,t.currency)/n)*factorFinanciado(t);
    for(let k=0;k<n;k++){
      const m=d.getMonth()+(t.cycleOffset||0)+k;
      const ultDia=new Date(d.getFullYear(),m+1,0).getDate();
      const f=new Date(d.getFullYear(),m,Math.min(d.getDate(),ultDia),12,0,0);
      out.push({...t,date:f.toISOString(),_tipo:'credito',_monto:cuotaAmt,_cuotaNum:k+1,_cuotaTotal:n});
    }
  });
  return out;
}
// Fin del mes actual: las cuotas de meses futuros no se muestran en los analisis
function _finMesActual(){ const h=new Date(); return new Date(h.getFullYear(),h.getMonth()+1,0,23,59,59); }

// Transacciones del analisis en un rango (credito segun _analisisModo + debito
// por su fecha, sin prestadas), cada una con _tipo y _monto ya calculados.
// dateStart null = "Todo": el credito se capea a fin del mes actual (sin cuotas
// futuras). Fuente unica de renderAnalisis y generarInformePDF: el bug de julio
// (informe sin cuotas) nacio de tener esta logica duplicada y divergente.
function analisisTxsPeriodo(dateStart,dateEnd){
  let txs=[];
  if(_analisisTxType!=='debito'){
    let c=analisisCreditoTxs();
    if(dateStart) c=c.filter(t=>{const d=new Date(t.date);return d>=dateStart&&d<=dateEnd;});
    else c=c.filter(t=>new Date(t.date)<=_finMesActual());
    txs=txs.concat(c);
  }
  if(_analisisTxType!=='credito'){
    let d=getD().filter(t=>!esPrestada(t));
    if(dateStart) d=d.filter(t=>{const dt=new Date(t.date);return dt>=dateStart&&dt<=dateEnd;});
    txs=txs.concat(d.map(t=>({...t,_tipo:'debito',_monto:t.amount||0})));
  }
  return txs;
}

// Agrupa transacciones (con _monto) por categoria. Devuelve {catMap, catData,
// grandTotal}: catData son las categorias con total>0 ordenadas de mayor a menor,
// cada una con items[] para el detalle y el informe. Fuente unica del resumen
// de Analisis y del PDF, para que ambos siempre cuadren.
function agruparPorCategoria(txs){
  const catMap={};
  getCategorias().forEach(c=>{catMap[c.id]={...c,total:0,count:0,items:[]};});
  catMap['']={id:'',name:'Sin categoría',emoji:'❓',color:'#555',total:0,count:0,items:[]};
  txs.forEach(t=>{
    const cid=t.catId||'';
    if(!catMap[cid]) catMap[cid]={id:cid,name:'Sin categoría',emoji:'❓',color:'#555',total:0,count:0,items:[]};
    catMap[cid].total+=t._monto; catMap[cid].count++; catMap[cid].items.push(t);
  });
  const catData=Object.values(catMap).filter(c=>c.total>0).sort((a,b)=>b.total-a.total);
  return {catMap, catData, grandTotal:catData.reduce((s,c)=>s+c.total,0)};
}

function renderAnalisis(){
  // Selector de modo: cuotas pagadas en el periodo vs compras realizadas en el
  const modos=[
    {id:'cuotas',label:'💳 Cuotas del período'},
    {id:'compras',label:'🛒 Compras realizadas'},
  ];
  document.getElementById('analisis-modo-switch').innerHTML=
    `<div style="display:flex;background:var(--bg3);border:1px solid var(--border);border-radius:12px;padding:3px">`
    +modos.map(m=>`<button onclick="setAnalisisModo('${m.id}')" class="seg flat${_analisisModo===m.id?' on':''}" style="flex:1;padding:8px 4px;border-radius:9px;font-size:12.5px">${m.label}</button>`).join('')
    +`</div>
    <div style="font-size:11px;color:var(--text2);margin-top:6px">${_analisisModo==='cuotas'
      ?'Lo que pagas en el período: incluye las cuotas de compras de meses anteriores.'
      :'Lo que compraste en el período, por su monto total (aunque sea en cuotas).'}</div>`;

  // Period filters
  const periods=[
    {id:'ciclo',label:'Este ciclo'},
    {id:'mes',label:'Este mes'},
    {id:'mes-ant',label:'Mes anterior'},
    {id:'todo',label:'Todo'},
  ];
  document.getElementById('analisis-period-filters').innerHTML=periods.map(p=>
    `<button onclick="setAnalisisPeriod('${p.id}')" class="seg${_analisisPeriod===p.id?' on':''}" style="flex-shrink:0;padding:6px 14px;border-radius:20px;font-size:13px">${p.label}</button>`
  ).join('');

  // Type filters
  const types=[
    {id:'ambos',label:'Todos'},
    {id:'credito',label:'Crédito'},
    {id:'debito',label:'Débito'},
  ];
  document.getElementById('analisis-type-filters').innerHTML=`<div style="display:flex;gap:8px">`+types.map(t=>
    `<button onclick="setAnalisisTxType('${t.id}')" class="seg${_analisisTxType===t.id?' on':''}" style="flex:1;padding:7px;border-radius:10px;font-size:13px">${t.label}</button>`
  ).join('')+'</div>'
  +`<div style="display:flex;justify-content:space-between;margin-top:10px">
      <button onclick="openComparativoMensual()" style="background:none;border:none;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer;padding:0">📊 Comparativo mensual →</button>
      <button onclick="openInformeSetup()" style="background:none;border:none;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer;padding:0">📄 Generar informe (PDF) →</button>
    </div>`;

  // Si se esta eligiendo el rango del informe, mostrar ese selector (independiente del período de arriba)
  if(_analisisInformeSetup){ renderInformeSetup(); return; }
  if(_analisisComparativo){ renderComparativoMensual(); return; }

  // Get date range ('todo' => null) y transacciones del período según modo y tipo
  const rango=rangoPeriodo(_analisisPeriod);
  const txs=analisisTxsPeriodo(rango?rango.start:null, rango?rango.end:null);

  if(!txs.length){
    document.getElementById('analisis-content').innerHTML='<div style="text-align:center;padding:40px 0;color:var(--text2)"><div style="font-size:40px">📭</div><p style="margin-top:8px">Sin gastos en este período</p></div>';
    return;
  }

  // Group by category (fuente unica compartida con el informe PDF)
  const {catMap,catData,grandTotal}=agruparPorCategoria(txs);

  // Si se seleccionó una categoría, mostrar su detalle (lista de gastos) en vez del resumen
  if(_analisisCatDetalle!==null){
    const cat=catMap[_analisisCatDetalle]||{id:_analisisCatDetalle,name:'Sin categoría',emoji:'❓',color:'#555'};
    const itemsInCat=txs.filter(t=>(t.catId||'')===_analisisCatDetalle);
    renderAnalisisCatDetalle(cat,itemsInCat);
    return;
  }

  // Draw pie chart SVG
  const size=220,cx=110,cy=110,r=85,ri=45;
  let startAngle=-Math.PI/2;
  let slices='';
  catData.forEach(c=>{
    const angle=(c.total/grandTotal)*2*Math.PI;
    const endAngle=startAngle+angle;
    const x1=cx+r*Math.cos(startAngle),y1=cy+r*Math.sin(startAngle);
    const x2=cx+r*Math.cos(endAngle),y2=cy+r*Math.sin(endAngle);
    const xi1=cx+ri*Math.cos(startAngle),yi1=cy+ri*Math.sin(startAngle);
    const xi2=cx+ri*Math.cos(endAngle),yi2=cy+ri*Math.sin(endAngle);
    const large=angle>Math.PI?1:0;
    slices+=`<path d="M${xi1},${yi1} L${x1},${y1} A${r},${r} 0 ${large} 1 ${x2},${y2} L${xi2},${yi2} A${ri},${ri} 0 ${large} 0 ${xi1},${yi1}" fill="${esc(c.color)}" opacity="0.9"/>`;
    startAngle=endAngle;
  });
  const pieChart=`<svg viewBox="0 0 ${size} ${size}" style="width:180px;height:180px;display:block;margin:0 auto 16px">
    ${slices}
    <circle cx="${cx}" cy="${cy}" r="${ri-2}" fill="var(--bg)"/>
    <text x="${cx}" y="${cy-6}" text-anchor="middle" fill="var(--text)" font-size="11" font-weight="600">Total</text>
    <text x="${cx}" y="${cy+10}" text-anchor="middle" fill="var(--accent2)" font-size="12" font-weight="700">${fmtCLP(grandTotal)}</text>
  </svg>`;

  // Category breakdown
  const breakdown=catData.map(c=>{
    const pct=((c.total/grandTotal)*100).toFixed(1);
    const barW=Math.round((c.total/grandTotal)*100);
    return `<div onclick="openAnalisisCatDetalle('${escJsAttr(c.id)}')" style="margin-bottom:14px;cursor:pointer">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
        <span style="font-size:13px;font-weight:600">${esc(c.emoji)} ${esc(c.name)}</span>
        <span style="font-size:13px;font-weight:700;color:var(--accent2)">${fmtCLP(c.total)}</span>
      </div>
      <div style="background:var(--border);border-radius:4px;height:6px;overflow:hidden">
        <div style="background:${esc(c.color)};height:100%;width:${barW}%;border-radius:4px;transition:width .4s"></div>
      </div>
      <div style="font-size:11px;color:var(--text2);margin-top:2px;display:flex;justify-content:space-between">
        <span>${pct}% · ${c.count} cargo${c.count!==1?'s':''}</span>
        <span style="color:var(--accent2)">Ver detalle →</span>
      </div>
    </div>`;
  }).join('');

  document.getElementById('analisis-content').innerHTML=pieChart+breakdown;
}

// Muestra la lista de gastos que componen una categoria (dentro del mismo modal).
// Reutiliza txHTML (la misma fila que Historial/Debito) para consistencia visual.
function openAnalisisCatDetalle(catId){
  _analisisCatDetalle=catId;
  renderAnalisis();
}
function closeAnalisisCatDetalle(){
  _analisisCatDetalle=null;
  renderAnalisis();
}
function renderAnalisisCatDetalle(cat,itemsInCat){
  const sorted=[...itemsInCat].sort((a,b)=>new Date(b.date)-new Date(a.date));
  const total=itemsInCat.reduce((s,t)=>s+t._monto,0);
  const rowsHTML=sorted.length?sorted.map(txHTML).join('')
    :'<div class="empty" style="padding:30px 0"><p style="color:var(--text2);font-size:13px">Sin gastos en esta categoría</p></div>';
  document.getElementById('analisis-content').innerHTML=`
    <button onclick="closeAnalisisCatDetalle()" style="background:none;border:none;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer;padding:0;margin-bottom:14px">← Volver al resumen</button>
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px">
      <span style="font-size:22px">${esc(cat.emoji)}</span>
      <div style="flex:1">
        <div style="font-size:16px;font-weight:700">${esc(cat.name)}</div>
        <div style="font-size:12px;color:var(--text2)">${itemsInCat.length} cargo${itemsInCat.length!==1?'s':''}</div>
      </div>
      <div style="font-size:18px;font-weight:700;color:var(--accent2)">${fmtCLP(total)}</div>
    </div>
    <div class="tx-list" style="padding:0">${rowsHTML}</div>`;
}

// ── Comparativo mensual (barras mes a mes, dentro de "Ver análisis") ───────
// Agrupa con el mismo criterio (y modo) del modal de Analisis: credito por
// cuota mensual con arrastre o por compra total segun _analisisModo, debito
// por su fecha. Los meses futuros no se incluyen.
function comparativoMensualData(){
  const map={};
  const hoy=new Date();
  const capKey=hoy.getFullYear()+'-'+String(hoy.getMonth()+1).padStart(2,'0');
  const key=t=>{ const d=new Date(t.date); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); };
  if(_analisisTxType!=='debito'){
    analisisCreditoTxs().forEach(t=>{
      const k=key(t); if(k>capKey) return; // sin meses futuros
      if(!map[k]) map[k]={key:k,cred:0,deb:0};
      map[k].cred+=t._monto;
    });
  }
  if(_analisisTxType!=='credito'){
    getD().filter(t=>!esPrestada(t)).forEach(t=>{
      const k=key(t); if(!map[k]) map[k]={key:k,cred:0,deb:0};
      map[k].deb+=t.amount||0;
    });
  }
  return Object.values(map).map(m=>({...m,total:m.cred+m.deb}))
    .filter(m=>m.total>0)
    .sort((a,b)=>a.key<b.key?-1:1)
    .slice(-12); // maximo los ultimos 12 meses con datos
}
// $1.234.567 -> "$1,2M" / $45.600 -> "$46k" (para etiquetas compactas del grafico)
function fmtCorto(n){
  if(n>=1000000) return '$'+(n/1000000).toFixed(1).replace('.',',').replace(',0','')+'M';
  if(n>=1000) return '$'+Math.round(n/1000)+'k';
  return '$'+Math.round(n);
}
function openComparativoMensual(){
  _analisisCatDetalle=null;
  _analisisInformeSetup=false;
  _analisisComparativo=true;
  renderAnalisis();
}
function closeComparativoMensual(){
  _analisisComparativo=false;
  renderAnalisis();
}
function renderComparativoMensual(){
  const data=comparativoMensualData();
  const cont=document.getElementById('analisis-content');
  const volver=`<button onclick="closeComparativoMensual()" style="background:none;border:none;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer;padding:0;margin-bottom:14px">← Volver al resumen</button>`;
  if(!data.length){
    cont.innerHTML=volver+'<div style="text-align:center;padding:30px 0;color:var(--text2)"><div style="font-size:40px">📊</div><p style="margin-top:8px;font-size:13px">Sin datos para comparar</p></div>';
    return;
  }
  const maxTot=Math.max(...data.map(m=>m.total));
  // Grafico SVG de barras apiladas (credito rojo + debito azul), etiqueta de total arriba
  const bw=34, gap=14, chH=150, padT=24, padB=30;
  const chW=data.length*(bw+gap)+gap;
  const mesCorto=k=>{ const [y,m]=k.split('-').map(Number); return ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][m-1]; };
  let bars='';
  data.forEach((m,i)=>{
    const x=gap+i*(bw+gap);
    const hTot=maxTot>0?(m.total/maxTot)*chH:0;
    const hCred=maxTot>0?(m.cred/maxTot)*chH:0;
    const yTop=padT+(chH-hTot);
    // debito abajo (azul), credito arriba (rojo)
    const hDeb=hTot-hCred;
    if(hDeb>0) bars+=`<rect x="${x}" y="${padT+chH-hDeb}" width="${bw}" height="${hDeb}" rx="3" fill="#38bdf8" opacity="0.9"/>`;
    if(hCred>0) bars+=`<rect x="${x}" y="${yTop}" width="${bw}" height="${hCred}" rx="3" fill="#f87171" opacity="0.9"/>`;
    bars+=`<text x="${x+bw/2}" y="${yTop-6}" text-anchor="middle" fill="var(--text)" font-size="9" font-weight="700">${fmtCorto(m.total)}</text>`;
    bars+=`<text x="${x+bw/2}" y="${padT+chH+16}" text-anchor="middle" fill="var(--text2)" font-size="9">${mesCorto(m.key)}</text>`;
  });
  const chart=`<div style="overflow-x:auto;margin-bottom:6px"><svg viewBox="0 0 ${chW} ${padT+chH+padB}" style="min-width:${Math.min(chW,440)}px;width:${chW}px;height:${padT+chH+padB}px;display:block;margin:0 auto">${bars}</svg></div>`;
  const legend=`<div style="display:flex;gap:16px;justify-content:center;margin-bottom:14px">
    <span style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:5px"><span style="width:9px;height:9px;border-radius:3px;background:#f87171;display:inline-block"></span>Crédito</span>
    <span style="font-size:11px;color:var(--text2);display:flex;align-items:center;gap:5px"><span style="width:9px;height:9px;border-radius:3px;background:#38bdf8;display:inline-block"></span>Débito</span>
  </div>`;
  const prom=data.reduce((s,m)=>s+m.total,0)/data.length;
  const filas=data.slice().reverse().map(m=>`
    <div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid var(--border)">
      <div>
        <div style="font-size:13px;font-weight:600">${mesLabel(m.key)}</div>
        <div style="font-size:11px;color:var(--text2)">Crédito ${fmtCLP(m.cred)} · Débito ${fmtCLP(m.deb)}</div>
      </div>
      <span style="font-size:14px;font-weight:700;color:${m.total>prom?'var(--red)':'var(--green)'}">${fmtCLP(m.total)}</span>
    </div>`).join('');
  cont.innerHTML=volver+
    `<div style="font-size:12px;color:var(--text2);margin-bottom:14px">${_analisisModo==='cuotas'?'Pago mensual':'Compras por mes'} (últimos ${data.length} mes${data.length!==1?'es':''} con datos). Promedio: <strong style="color:var(--text)">${fmtCLP(prom)}</strong> — en la lista, <span style="color:var(--red)">rojo</span> = sobre el promedio, <span style="color:var(--green)">verde</span> = bajo.</div>`
    +chart+legend+filas;
}

// ── Informe de gastos en PDF (rango de meses elegido por el usuario) ───────
const _MESES_NOMBRE=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
function mesLabel(key){ const [y,m]=key.split('-').map(Number); return _MESES_NOMBRE[m-1]+' '+y; }
// Meses (claves 'YYYY-MM') que tienen al menos un cargo, segun el filtro de tipo
// y el modo actual (cuotas con arrastre o compras por fecha). Sin meses futuros.
function mesesDisponibles(){
  const set=new Set();
  const hoy=new Date();
  const capKey=hoy.getFullYear()+'-'+String(hoy.getMonth()+1).padStart(2,'0');
  const add=t=>{ const d=new Date(t.date); const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); if(k<=capKey) set.add(k); };
  if(_analisisTxType!=='debito') analisisCreditoTxs().forEach(add);
  if(_analisisTxType!=='credito') getD().filter(t=>!esPrestada(t)).forEach(add);
  return [...set].sort();
}
function openInformeSetup(){
  _analisisCatDetalle=null;
  _analisisComparativo=false;
  _analisisInformeSetup=true;
  const meses=mesesDisponibles();
  if(meses.length){
    if(!_informeDesde||!meses.includes(_informeDesde)) _informeDesde=meses[0];
    if(!_informeHasta||!meses.includes(_informeHasta)) _informeHasta=meses[meses.length-1];
  }
  renderAnalisis();
}
function closeInformeSetup(){
  _analisisInformeSetup=false;
  renderAnalisis();
}
function setInformeDesde(v){ _informeDesde=v; }
function setInformeHasta(v){ _informeHasta=v; }
function renderInformeSetup(){
  const meses=mesesDisponibles();
  if(!meses.length){
    document.getElementById('analisis-content').innerHTML=`
      <button onclick="closeInformeSetup()" style="background:none;border:none;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer;padding:0;margin-bottom:14px">← Volver</button>
      <div style="text-align:center;padding:30px 0;color:var(--text2)"><p style="font-size:13px">No hay gastos registrados para generar un informe.</p></div>`;
    return;
  }
  const optsDesde=meses.map(k=>`<option value="${k}" ${k===_informeDesde?'selected':''}>${mesLabel(k)}</option>`).join('');
  const optsHasta=meses.map(k=>`<option value="${k}" ${k===_informeHasta?'selected':''}>${mesLabel(k)}</option>`).join('');
  const tipoLabel=_analisisTxType==='ambos'?'Todos':_analisisTxType==='credito'?'Crédito':'Débito';
  const modoLbl=_analisisModo==='cuotas'?'Cuotas del período':'Compras realizadas';
  document.getElementById('analisis-content').innerHTML=`
    <button onclick="closeInformeSetup()" style="background:none;border:none;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer;padding:0;margin-bottom:14px">← Volver</button>
    <h3 style="font-size:15px;font-weight:700;margin-bottom:4px">📄 Generar informe</h3>
    <p style="font-size:12px;color:var(--text2);margin-bottom:16px">Elige el rango de meses a incluir (filtro: ${tipoLabel} · modo: ${modoLbl}).</p>
    <div style="margin-bottom:12px">
      <label style="font-size:12px;color:var(--text2);display:block;margin-bottom:5px">Desde</label>
      <select onchange="setInformeDesde(this.value)" style="width:100%;padding:9px;border-radius:8px;border:1px solid var(--border);background:var(--bg3);color:var(--text);font-size:14px">${optsDesde}</select>
    </div>
    <div style="margin-bottom:20px">
      <label style="font-size:12px;color:var(--text2);display:block;margin-bottom:5px">Hasta</label>
      <select onchange="setInformeHasta(this.value)" style="width:100%;padding:9px;border-radius:8px;border:1px solid var(--border);background:var(--bg3);color:var(--text);font-size:14px">${optsHasta}</select>
    </div>
    <button onclick="generarInformePDF()" class="btn-save" style="width:100%">Generar PDF</button>`;
}
async function generarInformePDF(){
  if(!_informeDesde||!_informeHasta) return;
  const [d1,d2]=[_informeDesde,_informeHasta].sort(); // 'YYYY-MM' ordena bien como string
  const [y1,m1]=d1.split('-').map(Number), [y2,m2]=d2.split('-').map(Number);
  const dateStart=new Date(y1,m1-1,1,0,0,0);
  const dateEnd=new Date(y2,m2,0,23,59,59); // ultimo dia del mes "hasta"
  const nMesesRango=(y2*12+m2)-(y1*12+m1)+1;

  // Misma fuente que el modal de Analisis (analisisTxsPeriodo + agruparPorCategoria):
  // el informe SIEMPRE cuadra con lo que se ve en pantalla.
  const txs=analisisTxsPeriodo(dateStart,dateEnd);
  if(!txs.length){ showToast('No hay gastos en ese rango de meses','var(--yellow)'); return; }
  const {catData,grandTotal}=agruparPorCategoria(txs);
  const totCred=txs.filter(t=>t._tipo==='credito').reduce((s,t)=>s+t._monto,0);
  const totDeb=txs.filter(t=>t._tipo==='debito').reduce((s,t)=>s+t._monto,0);
  const rangoLabel=d1===d2?mesLabel(d1):(mesLabel(d1)+' - '+mesLabel(d2));
  const tipoLabel=_analisisTxType==='ambos'?'Crédito y débito':_analisisTxType==='credito'?'Solo crédito':'Solo débito';
  const modoLabel=_analisisModo==='cuotas'?'Cuotas del período':'Compras realizadas';
  const pctTxt=v=>v.toFixed(1).replace('.',',')+'%';

  const fmtFechaPdf=d=>new Date(d).toLocaleDateString('es-CL',{day:'2-digit',month:'short',year:'numeric'});
  const origenPdf=t=>t._tipo==='debito'?('Débito '+(debitMeta(t.bank)?debitMeta(t.bank).bank:'')).trim():(CARDS[t.cardId]?CARDS[t.cardId].bank:'Crédito');

  const resumenBloque={
    titulo:'Resumen del período',
    subtitulo:txs.length+' cargo'+(txs.length!==1?'s':''),
    rows:[
      {desc:_analisisModo==='cuotas'?'Gasto en crédito (cuotas del período)':'Compras en crédito (monto total)',monto:fmtCLP(totCred),pct:grandTotal>0?pctTxt(totCred/grandTotal*100):''},
      {desc:'Gasto en débito',monto:fmtCLP(totDeb),pct:grandTotal>0?pctTxt(totDeb/grandTotal*100):''}
    ].concat(nMesesRango>1?[{desc:'Promedio mensual ('+nMesesRango+' meses)',monto:fmtCLP(grandTotal/nMesesRango)}]:[]),
    total:{label:'Total gastado',value:fmtCLP(grandTotal)}
  };

  // Balance vs ingreso: cuanto entro (sueldo x meses) vs cuanto se gasto = ahorro
  const sueldo=getSueldo();
  const ingresoTotal=sueldo*nMesesRango;
  const ahorro=ingresoTotal-grandTotal;
  const balanceBloque=sueldo>0?{
    titulo:'Balance del período',
    subtitulo:'ingreso mensual: '+fmtCLP(sueldo),
    rows:[
      {desc:'Ingresos ('+nMesesRango+' mes'+(nMesesRango!==1?'es':'')+')',monto:fmtCLP(ingresoTotal)},
      {desc:'Total gastado',monto:fmtCLP(grandTotal),pct:ingresoTotal>0?pctTxt(grandTotal/ingresoTotal*100):''}
    ],
    total:{label:ahorro>=0?'Ahorro estimado':'Déficit del período',value:fmtCLP(ahorro),color:ahorro>=0?'green':'red'}
  }:null;

  // Comparativo mensual dentro del PDF (solo si el rango cubre 2+ meses)
  let compBloque=null;
  const porMes={};
  txs.forEach(t=>{
    const d=new Date(t.date);
    const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
    if(!porMes[k]) porMes[k]={key:k,cred:0,deb:0};
    if(t._tipo==='credito') porMes[k].cred+=t._monto; else porMes[k].deb+=t._monto;
  });
  const mesesData=Object.values(porMes).map(m=>({...m,total:m.cred+m.deb})).sort((a,b)=>a.key<b.key?-1:1);
  if(mesesData.length>=2){
    compBloque={
      titulo:'Comparativo mensual',
      subtitulo:'% = participación en el total del período',
      rows:mesesData.map(m=>({
        desc:mesLabel(m.key),
        sub:'Crédito '+fmtCLP(m.cred)+' · Débito '+fmtCLP(m.deb),
        monto:fmtCLP(m.total),
        pct:grandTotal>0?pctTxt(m.total/grandTotal*100):''
      })),
      total:{label:'Promedio mensual',value:fmtCLP(grandTotal/mesesData.length)}
    };
  }

  // Con valor del dolar, los USD ya vienen convertidos en _monto y suman al total,
  // asi que el informe muestra el peso convertido; sin valor, el USD va aparte.
  const vdPdf=getValorDolar();
  const catBloques=catData.map(c=>({
    titulo:c.name,
    subtitulo:pctTxt((c.total/grandTotal)*100)+' del total · '+c.count+' cargo'+(c.count!==1?'s':''),
    rows:[...c.items].sort((a,b)=>new Date(a.date)-new Date(b.date)).map(t=>({
      col1:fmtFechaPdf(t.date),
      desc:t.desc||'Sin descripción',
      sub:origenPdf(t)
        +(t._cuotaTotal>1?' · cuota '+t._cuotaNum+'/'+t._cuotaTotal:'')
        +(!t._cuotaTotal&&t._tipo==='credito'&&t.cuotas>1?' · '+t.cuotas+' cuotas'+(t.currency==='CLP'?' de '+fmtCLP(t.amount/t.cuotas):''):'')
        +(t.currency==='USD'?(vdPdf>0?' · '+fmtUSD(t.amount/Math.max(1,t._cuotaTotal||1))+' convertido a CLP':' · en dólares (no suma al total CLP)'):''),
      monto:t.currency==='USD'?(vdPdf>0?fmtCLP(t._monto):fmtUSD(t.amount/Math.max(1,t._cuotaTotal||1))):fmtCLP(t._monto)
    })),
    total:{label:'Subtotal',value:fmtCLP(c.total)}
  }));

  closeInformeSetup(); // vuelve al resumen mientras se genera/comparte el PDF
  const bloques=[resumenBloque].concat(balanceBloque?[balanceBloque]:[]).concat(compBloque?[compBloque]:[]).concat(catBloques);
  await compartirPDF('informe_gastos_'+d1+'_a_'+d2+'.pdf', 'Informe de gastos - '+rangoLabel, bloques,
    {estilo:'ejecutivo',tituloPrincipal:'Informe de gastos',subtitulo:rangoLabel+' · '+tipoLabel+' · '+modoLabel});
}

// ── ¿Qué debo? — desglose de compras por pagar ────────────────────────────
// Vista de SOLO LECTURA. Las compras en cuotas se "arrastran": cada cuota
// mensual aparece en el ciclo que corresponde (cuota 1, 2, 3...). Usa la misma
// fuente (cuotasActivasCiclo) que el dashboard, Tarjetas y el recordatorio, asi
// que el total de credito cuadra con esas vistas.
let _queDeboPeriod='cerrado'; // 'cerrado' = ciclo que ya cerro (a pagar) | 'actual' = ciclo en curso

// Indice monotonico del ciclo de facturacion al que pertenece una fecha, segun el
// dia de cierre. Coincide con como getCycle asigna las fechas a ciclos.
function queDeboCycleIndex(date, cutDay){
  const d=new Date(date);
  let m=d.getMonth();
  if(d.getDate()>cutDay) m+=1; // si es despues del cierre, cae en el ciclo del mes siguiente
  return d.getFullYear()*12 + m;
}

function openQueDeboModal(){
  renderQueDebo();
  document.getElementById('quedebo-overlay').classList.add('open');
}
function closeQueDeboModal(){
  document.getElementById('quedebo-overlay').classList.remove('open');
}
function closeQueDeboOutside(e){
  if(e.target===document.getElementById('quedebo-overlay')) closeQueDeboModal();
}
function setQueDeboPeriod(p){ _queDeboPeriod=p; renderQueDebo(); }

function renderQueDebo(){
  const period=_queDeboPeriod;
  const tabs=[
    {id:'cerrado',label:'Por pagar (ciclo cerrado)'},
    {id:'actual',label:'Ciclo actual (en curso)'}
  ];
  document.getElementById('quedebo-tabs').innerHTML=tabs.map(t=>
    `<button onclick="setQueDeboPeriod('${t.id}')" class="seg${period===t.id?' on':''}" style="flex:1;padding:9px;border-radius:10px;font-size:12px">${t.label}</button>`
  ).join('');

  // Recolecta las cuotas que caen en el ciclo elegido, usando la misma fuente
  // (cuotasActivasCiclo) que el dashboard, Tarjetas y el recordatorio de pago,
  // para que los totales siempre cuadren entre todas las vistas.
  const offset = period==='cerrado' ? -1 : 0;
  let items=[];
  Object.values(CARDS).forEach(c=>{
    cuotasActivasCiclo(c.id, offset).forEach(x=>items.push({tx:x.tx, card:c, cuotaNum:x.cuotaNum, cuotasTotal:x.cuotasTotal}));
  });
  items.sort((a,b)=>new Date(b.tx.date)-new Date(a.tx.date));

  let totalCLP=0, totalUSD=0;
  items.forEach(({tx,cuotasTotal})=>{
    const cuota=(tx.amount/cuotasTotal)*factorFinanciado(tx);
    if(tx.currency==='USD') totalUSD+=cuota; else totalCLP+=cuota;
  });

  const ref = period==='cerrado' ? getPrevCycle('bci') : getCycle('bci');
  const rango = ref.start.toLocaleDateString('es-CL',{day:'2-digit',month:'short'})+' – '+ref.end.toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
  const explica = period==='cerrado'
    ? 'Cuotas que te toca pagar del ciclo que ya cerró (incluye arrastres de compras en cuotas).'
    : 'Cuotas que pagarás en el ciclo en curso (incluye arrastres de compras en cuotas).';

  const cont=document.getElementById('quedebo-content');
  if(!items.length){
    cont.innerHTML=`<div style="text-align:center;padding:40px 0;color:var(--text2)"><div style="font-size:40px">${period==='cerrado'?'🎉':'🧾'}</div><p style="margin-top:8px">${period==='cerrado'?'No tienes nada por pagar de este ciclo':'Sin cuotas por pagar en el ciclo actual'}</p></div>`;
    return;
  }

  const vd=getValorDolar();
  const rows=items.map(({tx,card,cuotaNum,cuotasTotal})=>{
    const f=factorFinanciado(tx);                 // interes aprendido de la cartola (1 si no hay)
    const cuota=(tx.amount/cuotasTotal)*f;
    const esUSD=tx.currency==='USD';
    // USD: muestra el monto en dolares y, si hay valor definido, el estimado en pesos
    const montoCuota=esUSD?(fmtUSD(cuota)+(vd>0?` <span style="font-size:10px;color:var(--text2);font-weight:400">≈ ${fmtCLP(cuota*vd)}</span>`:'')):fmtCLP(cuota);
    const nCuotas=cuotasTotal>1?`cuota ${cuotaNum} de ${cuotasTotal}`:'Contado';
    const montoFull=cuotasTotal>1?` · total ${esUSD?fmtUSD(tx.amount*f):fmtCLP(tx.amount*f)}`:'';
    const fecha=new Date(tx.date).toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
    const off=tx.cycleOffset||0;
    return `<div style="padding:11px 0;border-bottom:1px solid var(--border)">
      <div style="display:flex;align-items:center;gap:10px">
        <div style="width:10px;height:10px;border-radius:50%;background:${card.color};flex-shrink:0" title="${card.bank}"></div>
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(tx.desc)||'Sin descripción'}${aplazadaTag(off)}</div>
          <div style="font-size:11px;color:var(--text2);margin-top:2px">${card.bank} · ${fecha} · ${nCuotas}${montoFull}</div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          <div style="font-size:14px;font-weight:700">${montoCuota}</div>
          ${cuotasTotal>1?'<div style="font-size:10px;color:var(--text2)">por cuota</div>':''}
        </div>
      </div>
      <div style="display:flex;gap:6px;margin-top:6px;margin-left:20px">${aplazarControlHTML(tx.id, off)}</div>
    </div>`;
  }).join('');

  // Con valor del dolar: total en pesos con el USD ya convertido. Sin valor: como
  // antes (peso + el USD aparte, para no ocultarlo).
  const totalStr = vd>0
    ? fmtCLP(totalCLP+totalUSD*vd)
    : `${fmtCLP(totalCLP)}${totalUSD>0?' + '+fmtUSD(totalUSD):''}`;
  // En listas largas, mostrar el total tambien arriba para no tener que bajar hasta el final
  const topTotal = items.length>8
    ? `<div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg2);border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-bottom:14px">
        <span style="font-size:13px;font-weight:600">Total a pagar</span>
        <span style="font-size:18px;font-weight:700;color:var(--accent2)">${totalStr}</span>
      </div>`
    : '';
  const bottomTotal=`<div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:2px solid var(--border)">
      <span style="font-size:14px;font-weight:600">Total a pagar</span>
      <span style="font-size:18px;font-weight:700;color:var(--accent2)">${totalStr}</span>
    </div>`;
  const nota=`<div style="font-size:11px;color:var(--text2);line-height:1.5;background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-top:14px">ℹ️ Es lo que pagas de <strong style="color:var(--text)">crédito</strong> este ciclo, incluyendo las <strong style="color:var(--text)">cuotas que arrastras</strong> de compras de meses anteriores. Coincide con el chip "Crédito" del inicio (el <strong style="color:var(--text)">débito</strong> no se incluye porque ya se pagó desde tu cuenta corriente).</div>`;

  cont.innerHTML=`
    <div style="font-size:12px;color:var(--text2);margin-bottom:4px">${explica}</div>
    <div style="font-size:12px;color:var(--accent2);margin-bottom:14px">📅 ${rango} · ${items.length} compra${items.length!==1?'s':''}</div>
    ${topTotal}
    ${rows}
    ${bottomTotal}
    ${nota}`;
}

// ── Conciliar cartola: match app vs estado de cuenta del banco ─────────────
// Flujo: elegir tarjeta + ciclo -> subir cartola (CSV/Excel) -> match por
// MONTO (tolerancia minima) con FECHA como desempate -> pantalla de revision
// -> confirmar (aplaza las no facturadas y registra las que faltan, si quieres).
let _conciliaCard='bci', _conciliaPeriod='cerrado', _conciliaData=null;

function openConciliaModal(){
  _conciliaData=null;
  renderConciliaSetup();
  document.getElementById('concilia-overlay').classList.add('open');
}
function closeConciliaModal(){ document.getElementById('concilia-overlay').classList.remove('open'); _conciliaData=null; }
function closeConciliaOutside(e){ if(e.target===document.getElementById('concilia-overlay')) closeConciliaModal(); }
function setConciliaCard(id){ _conciliaCard=id; renderConciliaSetup(); }
function setConciliaPeriod(p){ _conciliaPeriod=p; renderConciliaSetup(); }

function renderConciliaSetup(){
  const cards=Object.values(CARDS);
  const offset=_conciliaPeriod==='cerrado'?-1:0;
  const ref=offset===-1?getPrevCycle(_conciliaCard):getCycle(_conciliaCard);
  const rango=ref.start.toLocaleDateString('es-CL',{day:'2-digit',month:'short'})+' – '+ref.end.toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
  const nEsperadas=conciliaEsperadas(_conciliaCard,offset).length;
  document.getElementById('concilia-content').innerHTML=`
    <div style="font-size:12px;color:var(--text2);margin-bottom:12px">Compara lo que la app cree que te facturaron con la cartola real del banco. Las compras que no aparezcan podrás aplazarlas; las que falten, registrarlas.</div>
    <div style="font-size:11px;color:var(--text2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">Tarjeta</div>
    <div style="display:flex;gap:8px;margin-bottom:14px">
      ${cards.map(c=>`<button onclick="setConciliaCard('${c.id}')" class="seg${_conciliaCard===c.id?' on':''}" style="flex:1;padding:8px;border-radius:10px;font-size:12px">${c.bank}</button>`).join('')}
    </div>
    <div style="font-size:11px;color:var(--text2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">Ciclo a conciliar</div>
    <div style="display:flex;gap:8px;margin-bottom:6px">
      <button onclick="setConciliaPeriod('cerrado')" class="seg${_conciliaPeriod==='cerrado'?' on':''}" style="flex:1;padding:8px;border-radius:10px;font-size:12px">Ciclo cerrado</button>
      <button onclick="setConciliaPeriod('actual')" class="seg${_conciliaPeriod==='actual'?' on':''}" style="flex:1;padding:8px;border-radius:10px;font-size:12px">Ciclo actual</button>
    </div>
    <div style="font-size:11px;color:var(--accent2);margin-bottom:14px">📅 ${rango} · la app espera ${nEsperadas} cargo${nEsperadas!==1?'s':''}</div>
    <div class="import-box" style="margin:0" onclick="document.getElementById('concilia-file').click()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
      <h4>Subir cartola o estado de cuenta</h4>
      <p>CSV, Excel (.xls / .xlsx) o PDF digital (ej. Scotia)</p>
      <input type="file" id="concilia-file" accept=".csv,.xlsx,.xls,.pdf" style="display:none" onchange="conciliaFile(event)" />
    </div>`;
}

// Valor COMPLETO del producto (precio de la operacion) que la app debe comparar
// contra la cartola, sin importar la division: la cartola muestra el precio
// (monto operacion), no tu parte tras dividir. Prefiere splitTotal (el total
// exacto guardado al dividir); si falta, lo reconstruye como tu parte × nº de
// personas (deudas de esa compra); si no esta dividida, el monto normal.
function montoRealCartola(t){
  if(t.splitTotal && t.splitTotal > t.amount) return t.splitTotal;
  if(!t.lent){
    const nDeudas=getDeudas().filter(d=>d.txId===t.id).length;
    if(nDeudas>0) return t.amount*(nDeudas+1);
  }
  return t.amount;
}

// Cargos que la app ESPERA en la cartola de ese ciclo. A diferencia de
// cuotasActivasCiclo, incluye prestadas (el banco igual las cobra). Se compara
// contra el PRECIO completo del producto (monto operacion), no la cuota con
// interes: la app no conoce el interes financiero, pero si el precio de compra.
// periodo (opcional, leido de la cartola): si viene, las compras al CONTADO se
// esperan por su FECHA real dentro de [desde,hasta] (robusto a que el banco corra
// el cierre). Las compras en CUOTAS siempre por ciclo/arrastre (dia de cierre).
function conciliaEsperadas(cardId, offset, periodo){
  const cutDay=getBillingDay(cardId);
  const targetIdx=queDeboCycleIndex(new Date(),cutDay)+(offset||0);
  const out=[];
  getC().forEach(t=>{
    if(t.cardId!==cardId || t.currency==='USD') return;
    const n=Math.max(1,t.cuotas||1);
    if(n<=1 && periodo){
      const d=new Date(t.date);
      if(d>=periodo.desde && d<=periodo.hasta) out.push({tx:t, cuotaNum:1, cuotasTotal:1, bankAmt:montoRealCartola(t)});
      return;
    }
    const base=queDeboCycleIndex(t.date,cutDay)+(t.cycleOffset||0);
    const k=targetIdx-base;
    if(k>=0&&k<n) out.push({tx:t, cuotaNum:k+1, cuotasTotal:n, bankAmt:montoRealCartola(t)});
  });
  return out;
}

// pdf.js (Mozilla) cargado bajo demanda, solo si el usuario sube un PDF.
let _pdfjsPromise=null;
function loadPdfJs(){
  if(window.pdfjsLib) return Promise.resolve();
  if(!_pdfjsPromise){
    _pdfjsPromise=new Promise((res,rej)=>{
      const s=document.createElement('script');
      s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      s.integrity='sha512-q+4liFwdPC/bNdhUpZx6aXDx/h77yEQtn4I1slHydcbZK34nLaR3cAeYSJshoxIOq3mjEf7xJE8YWIUHMn+oCQ==';
      s.crossOrigin='anonymous'; s.referrerPolicy='no-referrer';
      s.onload=()=>{ window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; res(); };
      s.onerror=rej;
      document.head.appendChild(s);
    });
  }
  return _pdfjsPromise;
}
// Elige el monto de una linea de cartola (ya sin fecha ni cuota). Por defecto el
// ULTIMO monto (el cargo facturado). Excepcion formato Cencosud en cuotas, que
// trae [precio, total a pagar, cuota mensual] donde la cuota (ultimo) = total/nº
// cuotas: ahi toma el PRECIO (monto operacion, el primero), no la cuota con
// interes, para que calce con el precio que la app guardo de la compra.
function montoLineaCartola(resto, cuotas){
  const tokens=resto.match(/\$?\s*\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\$\s*\d+/g)||[];
  const vals=tokens.map(parseMonto);
  const esCencoCuotas = cuotas>1 && vals.length>=3 &&
    Math.abs(Math.round(vals[vals.length-2]/cuotas) - vals[vals.length-1]) <= 2;
  if(esCencoCuotas) return vals.find(v=>v>=100) || 0;
  for(let k=vals.length-1;k>=0;k--){ if(vals[k]>=100) return vals[k]; }
  return 0;
}
// "Monto total a pagar" (financiado con interes) de una linea en cuotas formato
// Cencosud [precio, total, cuota]: es el 2do monto, SOLO si supera al precio (hay
// interes real). 0 si no hay interes (ej. BCI 0%: total=precio) o no es ese formato.
function montoFinanciadoLinea(resto, cuotas){
  if(cuotas<=1) return 0;
  const vals=(resto.match(/\$?\s*\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\$\s*\d+/g)||[]).map(parseMonto);
  if(vals.length<3) return 0;
  const cuota=vals[vals.length-1], total=vals[vals.length-2], precio=vals.find(v=>v>=100)||0;
  return (Math.abs(Math.round(total/cuotas)-cuota)<=2 && total>precio) ? total : 0;
}

// Periodo real facturado que imprime la cartola (ej. BCI "PERIODO FACTURADO
// 20-06-2026 22-07-2026"; Cencosud "PERIODO FACTURADO 21/06/2026 20/07/2026").
// Se usa para conciliar las compras al CONTADO por su fecha real, robusto a que
// el banco corra el dia de cierre. Ignora el periodo ANTERIOR y el PROXIMO
// ("DE FACTURACION"/"A FACTURAR" no matchean "FACTURADO"). null si no se
// encuentra o el rango no parece un ciclo (~1 mes) => cae al dia de cierre fijo.
function parsePeriodoCartola(lineas){
  const texto=(lineas||[]).join(' \n ');
  const rx=/PER[IÍ]ODO\s+FACTURADO(?!\s+ANTERIOR)[\s\S]{0,40}?(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})[\s\S]{0,15}?(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4})/i;
  const m=texto.match(rx);
  if(!m) return null;
  const a=parseFecha(m[1]), b=parseFecha(m[2]);
  if(!a||!b) return null;
  const d1=a<b?a:b, d2=a<b?b:a, dias=(d2-d1)/86400000;
  if(dias<20||dias>45) return null;
  return {
    desde:new Date(d1.getFullYear(),d1.getMonth(),d1.getDate(),0,0,0),
    hasta:new Date(d2.getFullYear(),d2.getMonth(),d2.getDate(),23,59,59)
  };
}

// Extrae movimientos de un estado de cuenta PDF (texto digital, no escaneado).
// Heuristica: reconstruye lineas por posicion vertical y toma las que tengan
// FECHA + MONTO (ver montoLineaCartola para cual monto de la linea).
async function parsePdfCartola(buf, bank){
  const pdf=await pdfjsLib.getDocument({data:buf}).promise;
  const lineas=[];
  for(let p=1;p<=pdf.numPages;p++){
    const page=await pdf.getPage(p);
    const tc=await page.getTextContent();
    // Reconstruye filas agrupando items por CERCANIA vertical (no por cubetas
    // fijas): en iOS/Safari algunos items de una misma fila caian en cubetas
    // distintas y la fila se partia (perdiendo fecha o monto, ej. compras en
    // cuotas). Con tolerancia por proximidad la fila queda entera.
    const its=tc.items.map(it=>({x:it.transform[4], y:it.transform[5], str:it.str}))
      .filter(it=>it.str && it.str.trim())
      .sort((a,b)=> (b.y-a.y) || (a.x-b.x));
    const grupos=[];
    its.forEach(it=>{
      const g=grupos[grupos.length-1];
      if(g && Math.abs(g.y-it.y)<=3) g.items.push(it);
      else grupos.push({y:it.y, items:[it]});
    });
    grupos.forEach(g=>{
      const linea=g.items.sort((a,b)=>a.x-b.x).map(o=>o.str).join(' ').replace(/\s+/g,' ').trim();
      if(linea) lineas.push(linea);
    });
  }
  const res=[];
  lineas.forEach((linea,i)=>{
    // Saltar lineas de resumen/cupon de pago (no son transacciones), que si no
    // se colaban como un "extra" espurio (ej. el "monto total facturado a pagar").
    if(/FACTURADO A PAGAR|MONTO M[ÍI]NIMO|COSTO MONETARIO|PR[OÓ]XIMO PER[IÍ]ODO|TOTAL OPERACIONES|MOVIMIENTOS TARJETA/i.test(linea)) return;
    const fm=linea.match(/(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})/);
    if(!fm) return;
    const fecha=parseFecha(fm[0]);
    if(!fecha) return;
    let resto=linea.replace(fm[0],' ');
    // cuotas tipo "03/06" (despues de quitar la fecha)
    let cuotas=1;
    const qm=resto.match(/\b(\d{1,2})\/(\d{1,2})\b/);
    if(qm && parseInt(qm[2])>1 && parseInt(qm[2])<=48){ cuotas=parseInt(qm[2]); resto=resto.replace(qm[0],' '); }
    // monto de la linea (ultimo por defecto; precio si es cuota formato Cencosud)
    const tokens=resto.match(/\$?\s*\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\$\s*\d+/g)||[];
    const amount=montoLineaCartola(resto, cuotas);
    if(!amount) return;
    let desc=resto;
    tokens.forEach(t=>{ desc=desc.replace(t,' '); });
    desc=desc.replace(/[^\wÁÉÍÓÚÑáéíóúñ.*\- ]/g,' ').replace(/\s+/g,' ').trim()||'Movimiento PDF';
    res.push({id:'pdf_'+Date.now()+'_'+i, bank, rawDesc:linea.slice(0,60), desc:desc.slice(0,40), cuotas, date:fecha.toISOString(), amount, montoFinanciado:montoFinanciadoLinea(resto, cuotas)});
  });
  res.periodo=parsePeriodoCartola(lineas); // periodo real de la cartola (o null)
  return res;
}

function conciliaFile(evt){
  const file=evt.target.files[0];
  if(!file) return;
  const name=file.name.toLowerCase();
  const isCSV=name.endsWith('.csv');
  const isPDF=name.endsWith('.pdf') || file.type==='application/pdf'; // iOS a veces no da la extension en el nombre
  const reader=new FileReader();
  reader.onload=async function(e){
    try{
      let parsed;
      if(isPDF){
        showToast('Leyendo PDF…');
        await loadPdfJs();
        parsed=await parsePdfCartola(new Uint8Array(e.target.result),_conciliaCard);
      } else {
        let rows;
        if(isCSV){ rows=parseCSV(e.target.result); }
        else{
          await loadXLSX();
          const wb=XLSX.read(e.target.result,{type:'array'});
          rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:true,defval:''});
        }
        parsed=parseCartola(rows,_conciliaCard);
      }
      if(!parsed.length){ showToast(isPDF?'No se pudieron extraer movimientos del PDF (¿escaneado?)':'No se encontraron movimientos en el archivo','var(--yellow)'); return; }
      conciliaMatch(parsed);
    }catch(err){
      console.error('concilia:',err);
      const msg=String(err&&err.name==='PasswordException'?'El PDF tiene contraseña; guárdalo sin clave e intenta de nuevo':('Error al leer el archivo: '+(err.message||err)));
      showToast(msg,'var(--red)');
    }
  };
  if(isCSV) reader.readAsText(file,'UTF-8'); else reader.readAsArrayBuffer(file);
  evt.target.value='';
}

// Match: el monto debe calzar (tolerancia +-5 CLP, por redondeos de cuotas del
// banco) y entre candidatos con el mismo monto gana la fecha mas cercana.
// Dos pasadas: (1) por el PRECIO completo del producto — asi vienen las compras
// en el estado de cuenta PDF; (2) las compras en CUOTAS que quedaron sin calzar
// se buscan por el VALOR DE LA CUOTA del periodo (precio/nº cuotas), porque los
// export de "movimientos"/CSV/Excel de BCI traen la cuota del mes, no el total.
function conciliaMatch(rows){
  const offset=_conciliaPeriod==='cerrado'?-1:0;
  const esperadas=conciliaEsperadas(_conciliaCard,offset,rows.periodo);
  const used=new Array(rows.length).fill(false);
  const TOL=5;
  const buscar=(e,objetivo)=>{
    let best=-1,bestDias=Infinity;
    rows.forEach((r,i)=>{
      if(used[i]) return;
      if(Math.abs(r.amount-objetivo)>TOL) return;
      const dias=Math.abs(new Date(r.date)-new Date(e.tx.date))/86400000;
      if(dias<bestDias){ bestDias=dias; best=i; }
    });
    return best;
  };
  esperadas.forEach(e=>{ const b=buscar(e,e.bankAmt); if(b>=0){ used[b]=true; e.match=rows[b]; } });
  esperadas.forEach(e=>{
    if(e.match || !(e.cuotasTotal>1)) return;
    const b=buscar(e, e.bankAmt/e.cuotasTotal);
    if(b>=0){ used[b]=true; e.match=rows[b]; }
  });
  _conciliaData={esperadas, extras:rows.filter((r,i)=>!used[i])};
  renderConciliaReview();
}

function renderConciliaReview(){
  const {esperadas,extras}=_conciliaData;
  const ok=esperadas.filter(e=>e.match);
  const sinFacturar=esperadas.filter(e=>!e.match);
  const fila=(inner)=>`<div style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--border)">${inner}</div>`;
  const fmtF=d=>new Date(d).toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
  const sec=(titulo,color,cuerpo)=>`<div style="margin-bottom:18px"><div style="font-size:12px;font-weight:700;color:${color};text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px">${titulo}</div>${cuerpo}</div>`;

  const okHTML=ok.length?ok.map(e=>{
    // interes aprendido: financiado (cartola) menos el precio (lo que espera la app)
    const interes=(e.match.montoFinanciado||0)-e.bankAmt;
    const notaInt=interes>5?`<div style="font-size:11px;color:var(--accent2);margin-top:2px">💡 interés detectado: +${fmtCLP(interes)} — se aplicará al confirmar</div>`:'';
    return fila(`
    <span style="color:var(--green);flex-shrink:0">✅</span>
    <div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.tx.desc)}</div>
    <div style="font-size:11px;color:var(--text2)">${fmtF(e.tx.date)}${e.cuotasTotal>1?' · cuota '+e.cuotaNum+'/'+e.cuotasTotal:''} · en cartola: "${esc((e.match.rawDesc||e.match.desc||'').slice(0,28))}"</div>${notaInt}</div>
    <span style="font-size:13px;font-weight:700;flex-shrink:0">${fmtCLP(e.bankAmt)}</span>`);
  }).join('')
    :'<div style="font-size:12px;color:var(--text2);padding:6px 0">Ninguna coincidencia</div>';

  const sfHTML=sinFacturar.length?sinFacturar.map((e,i)=>fila(`
    <input type="checkbox" class="concilia-aplazar" data-txid="${esc(e.tx.id)}" checked style="width:17px;height:17px;flex-shrink:0;accent-color:var(--yellow)">
    <div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.tx.desc)}</div>
    <div style="font-size:11px;color:var(--text2)">${fmtF(e.tx.date)}${e.cuotasTotal>1?' · cuota '+e.cuotaNum+'/'+e.cuotasTotal:''} · no aparece en la cartola</div></div>
    <span style="font-size:13px;font-weight:700;flex-shrink:0">${fmtCLP(e.bankAmt)}</span>`)).join('')
    :'<div style="font-size:12px;color:var(--text2);padding:6px 0">Todo lo esperado aparece en la cartola 🎉</div>';

  const exHTML=extras.length?extras.map((r,i)=>fila(`
    <input type="checkbox" class="concilia-registrar" data-idx="${i}" style="width:17px;height:17px;flex-shrink:0;accent-color:var(--accent)">
    <div style="flex:1;min-width:0">
      <input type="text" id="concilia-desc-${i}" value="${esc(r.desc)}" placeholder="Descripción" style="width:100%;background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:6px 8px;color:var(--text);font-size:13px;font-weight:600;margin-bottom:3px;box-sizing:border-box" />
      <div style="font-size:11px;color:var(--text2)">${fmtF(r.date)}${r.cuotas>1?' · '+r.cuotas+' cuotas':''} · está en la cartola, no en la app</div>
    </div>
    <span style="font-size:13px;font-weight:700;flex-shrink:0">${fmtCLP(r.amount)}</span>`)).join('')
    :'<div style="font-size:12px;color:var(--text2);padding:6px 0">Nada sin registrar</div>';

  document.getElementById('concilia-content').innerHTML=`
    <button onclick="renderConciliaSetup()" style="background:none;border:none;color:var(--accent2);font-size:12px;font-weight:600;cursor:pointer;padding:0;margin-bottom:12px">← Volver</button>
    ${sec('✅ Facturadas ('+ok.length+')','var(--green)',okHTML)}
    ${sec('⏳ No aparecen en la cartola — aplazar al próximo ciclo ('+sinFacturar.length+')','var(--yellow)',sfHTML)}
    ${sec('➕ En la cartola sin registrar — ¿registrar como gasto? ('+extras.length+')','var(--accent2)',exHTML)}
    <button onclick="conciliaConfirm()" class="btn-save" style="width:100%;margin-top:6px">Aplicar conciliación</button>
    <div style="font-size:11px;color:var(--text2);margin-top:10px;line-height:1.5">ℹ️ Marca/desmarca lo que corresponda. Las aplazadas se mueven (compra + deuda) al ciclo siguiente. Las registradas se agregan como gasto de ${CARDS[_conciliaCard].bank} (puedes corregir la descripción) y luego se te preguntará si quieres dividirlas.</div>`;
}

function conciliaConfirm(){
  if(!_conciliaData) return;
  const aplazarIds=[...document.querySelectorAll('.concilia-aplazar:checked')].map(ch=>ch.getAttribute('data-txid'));
  const regIdx=[...document.querySelectorAll('.concilia-registrar:checked')].map(ch=>parseInt(ch.getAttribute('data-idx')));
  // 1) Aplazar en lote: compra + deudas juntas, un ciclo adelante
  if(aplazarIds.length){
    const c=getC();
    c.forEach(t=>{ if(aplazarIds.includes(t.id)) t.cycleOffset=(t.cycleOffset||0)+1; });
    saveC(c);
    const ds=getDeudas();
    let dc=false;
    ds.forEach(d=>{ if(aplazarIds.includes(d.txId)){ d.cycleOffset=(d.cycleOffset||0)+1; dc=true; } });
    if(dc) saveDeudas(ds);
  }
  // 2) Registrar los cargos de la cartola que faltaban en la app, usando la
  // descripcion editada en el input (si el usuario la corrigio)
  const splitItems=[];
  if(regIdx.length){
    const c2=getC();
    regIdx.forEach(i=>{
      const r=_conciliaData.extras[i];
      if(!r) return;
      const descInput=document.getElementById('concilia-desc-'+i);
      const desc=(descInput?descInput.value.trim():'')||r.desc||'Importado';
      const txId='imp_'+Date.now()+'_'+Math.random().toString(36).slice(2);
      c2.push({id:txId, cardId:_conciliaCard,
        amount:r.amount, desc, cuotas:r.cuotas||1, currency:'CLP', date:r.date,
        source:'cartola_concilia', catId:autoCategorize(desc)||''});
      splitItems.push({txId, amount:r.amount, desc, cuotas:r.cuotas||1, currency:'CLP', cardId:_conciliaCard, type:'credito', txDate:r.date});
    });
    saveC(c2);
  }
  // 3) Aprender el interes: en las compras que calzaron, si la cartola trae un
  // financiado mayor al precio, guardarlo (escala cuota + deuda con factorFinanciado)
  let intAprendidos=0;
  const conInteres=_conciliaData.esperadas.filter(e=>e.match && (e.match.montoFinanciado||0)>e.bankAmt+5);
  if(conInteres.length){
    const c3=getC();
    conInteres.forEach(e=>{
      const idx=c3.findIndex(t=>t.id===e.tx.id);
      if(idx>=0){ c3[idx].montoFinanciado=e.match.montoFinanciado; intAprendidos++; }
    });
    if(intAprendidos) saveC(c3);
  }
  closeConciliaModal();
  renderDashboard(); renderDebito(); renderHistorial(); renderDeudas();
  const partes=[];
  if(aplazarIds.length) partes.push(aplazarIds.length+' aplazada'+(aplazarIds.length!==1?'s':''));
  if(regIdx.length) partes.push(regIdx.length+' registrada'+(regIdx.length!==1?'s':''));
  if(intAprendidos) partes.push(intAprendidos+' con interés aprendido');
  showToast(partes.length?('✅ Conciliación aplicada: '+partes.join(' · ')):'Conciliación revisada: sin cambios');
  // Preguntar si dividir cada compra recien registrada (igual que al importar cartola)
  if(splitItems.length>0){
    _splitQueue=[...splitItems];
    _splitImportMode=true;
    setTimeout(()=>processSplitQueue(),400);
  }
}

document.addEventListener('DOMContentLoaded',function(){
  renderDashboard();renderAjustes();
  handleURLParams();
  syncFromSheets();
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState==='visible') syncFromSheets();
    // Al pasar a segundo plano el navegador congela el setTimeout del toast y
    // quedaba pegado (franja verde arriba) al volver: lo ocultamos de una.
    else hideToast();
  });
  setTimeout(function(){
    // Con sesión + sync activo pero sin hidratar aún, esperamos: los datos locales
    // todavía no reflejan la nube y el recordatorio saldría con datos viejos.
    // onFirstSyncComplete los correrá cuando la nube termine de bajar.
    const fb=window._fb;
    if(fb && fb.user && fb.syncEnabled && !fb.firstSyncDone) return;
    maybeRunReminders();
    maybeStartTour();
  },1200);
});
// Cadena de recordatorios (pago → cobro → servicios → sin clasificar), en orden
// y sin encimarse: cada uno solo corre si el anterior no abrió su modal.
function maybeRunReminders(){
  checkPaymentReminder();
  if(document.getElementById('payment-reminder-overlay').classList.contains('open')) return;
  checkCobroReminder();
  if(document.getElementById('cobro-reminder-overlay').classList.contains('open')) return;
  checkServiciosReminder();
  if(document.getElementById('servicios-reminder-overlay').classList.contains('open')) return;
  checkSinClasificarReminder();
}
// Lo dispara firebase.js al terminar la PRIMERA descarga de la nube.
// Aquí también va la sincronización de correo: la llamada de DOMContentLoaded corre
// antes de que Firebase resuelva la sesión (window._fb.user aún null), así que el
// candado de cuenta principal la descartaba y había que apretar el botón a mano.
// En este punto la sesión está lista y los datos locales ya reflejan la nube (el
// dedup compara contra todo).
window.onFirstSyncComplete=function(){ runSplitAskMigration(); syncFromSheets(); maybeRunReminders(); maybeStartTour(); };
// Mientras la app está abierta y visible, revisa la cola de correo cada 2 minutos
// (syncFromSheets ya filtra cuenta principal y tiene anti-rebote).
setInterval(function(){ if(document.visibilityState==='visible') syncFromSheets(); },120000);

/* ===== Tour / paseo guiado para usuarios nuevos ===== */
const TOUR_STEPS=[
  {sel:null, title:'👋 ¡Bienvenido a MisGastos!', body:'Te muestro en unos segundos lo esencial para empezar a controlar tus gastos. Puedes saltarlo cuando quieras.'},
  {sel:'#dash-greeting', title:'Tu inicio', body:'Esta es tu pantalla principal: ves tus gastos del mes de un vistazo. El nombre del saludo lo puedes cambiar en Ajustes.'},
  {sel:'.fab:not(.fab-mic)', title:'Agregar un gasto', body:'Toca el botón + para registrar un gasto a mano: monto, tarjeta y categoría.'},
  {sel:'#fab-mic', title:'Registrar por voz', body:'¿Apurado? Mantén apretado y dicta, por ej.: «gasté 3 mil en el jumbo con la santander». Puedes arrastrar el botón a donde te acomode.'},
  {sel:'#nav-tarjetas', title:'Tarjetas de crédito', body:'Agrega tus tarjetas y lleva el control de cuotas, cupos y la fecha de facturación.'},
  {sel:'#nav-debito', title:'Débito', body:'Tus cuentas de débito y los movimientos que haces con ellas.'},
  {sel:'#nav-historial', title:'Historial', body:'Busca y filtra todos tus gastos por tarjeta, fecha o categoría.'},
  {sel:'#nav-deudas', title:'Dividir gastos', body:'Divide un gasto con otras personas y lleva la cuenta de quién te debe y cuánto.'},
  {sel:'#nav-ajustes', title:'Ajustes', body:'Personaliza el color y tu nombre, administra tus tarjetas y activa la captura automática de compras por notificación.'},
  {sel:null, title:'¡Todo listo! 🎉', body:'Empieza agregando tu primera tarjeta o gasto. Si quieres repetir este tour, lo encuentras en Ajustes › Mi perfil.'}
];
let _tourIdx=0;
function startTour(){ _tourIdx=0; const t=document.getElementById('tour'); if(!t) return; t.classList.add('open'); renderTourStep(); }
function endTour(){ const t=document.getElementById('tour'); if(t) t.classList.remove('open'); try{localStorage.setItem('misgastos_tour_seen','1');}catch(e){} }
function nextTourStep(){ if(_tourIdx>=TOUR_STEPS.length-1){ endTour(); return; } _tourIdx++; renderTourStep(); }
function prevTourStep(){ if(_tourIdx>0){ _tourIdx--; renderTourStep(); } }
function renderTourStep(){
  const step=TOUR_STEPS[_tourIdx]; if(!step) return;
  const spot=document.getElementById('tour-spot');
  const card=document.getElementById('tour-card');
  document.getElementById('tour-title').textContent=step.title;
  document.getElementById('tour-body').textContent=step.body;
  document.getElementById('tour-count').textContent=(_tourIdx+1)+' / '+TOUR_STEPS.length;
  document.getElementById('tour-next').textContent=(_tourIdx===TOUR_STEPS.length-1)?'Finalizar':'Siguiente';
  document.getElementById('tour-prev').style.display=_tourIdx===0?'none':'inline-block';
  const el=step.sel?document.querySelector(step.sel):null;
  const rect=el?el.getBoundingClientRect():null;
  const vw=window.innerWidth, vh=window.innerHeight;
  // Sin foco (pasos centrados) oscurecemos el fondo con el propio #tour;
  // con foco el oscurecido lo hace el box-shadow del #tour-spot.
  document.getElementById('tour').style.background=(rect&&rect.width)?'transparent':'rgba(0,0,0,.74)';
  if(rect && rect.width){
    const pad=8;
    spot.style.display='block';
    spot.style.left=(rect.left-pad)+'px';
    spot.style.top=(rect.top-pad)+'px';
    spot.style.width=(rect.width+pad*2)+'px';
    spot.style.height=(rect.height+pad*2)+'px';
    requestAnimationFrame(function(){
      const cw=card.offsetWidth, ch=card.offsetHeight;
      let top = (rect.top > vh/2) ? (rect.top-pad-ch-12) : (rect.bottom+pad+12);
      top=Math.max(16, Math.min(top, vh-ch-16));
      let left=rect.left+rect.width/2-cw/2;
      left=Math.max(16, Math.min(left, vw-cw-16));
      card.style.left=left+'px'; card.style.top=top+'px';
    });
  } else {
    spot.style.display='none';
    requestAnimationFrame(function(){
      const cw=card.offsetWidth, ch=card.offsetHeight;
      card.style.left=Math.max(16,(vw-cw)/2)+'px';
      card.style.top=Math.max(16,(vh-ch)/2)+'px';
    });
  }
}
// Se muestra una sola vez, solo a usuarios realmente nuevos (sin datos). Si hay
// sesión con sync activo esperamos a que baje la nube (onFirstSyncComplete), para
// no mostrarlo a un usuario existente que aún no se hidrata.
function maybeStartTour(){
  try{ if(localStorage.getItem('misgastos_tour_seen')) return; }catch(e){ return; }
  const fb=window._fb;
  if(fb && fb.user && fb.syncEnabled && !fb.firstSyncDone) return;
  const hayDatos=!!(localStorage.getItem('gastos_credito_v2')||localStorage.getItem('gastos_debito_v2'));
  if(hayDatos){ try{localStorage.setItem('misgastos_tour_seen','1');}catch(e){} return; }
  showPage('dashboard');
  setTimeout(startTour,500);
}
window.startTour=startTour; window.endTour=endTour; window.nextTourStep=nextTourStep; window.prevTourStep=prevTourStep; window.maybeStartTour=maybeStartTour;
if('serviceWorker' in navigator){
  window.addEventListener('load',function(){
    navigator.serviceWorker.register('./sw.js');
  });
}
