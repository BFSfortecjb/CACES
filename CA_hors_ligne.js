/* © Jérémy Bizeul / Vigie-lance — CACES® : ZONE BLANCHE (hors connexion).
   Couche placée entre l'appli et Supabase (option global.fetch du client) :
   - LECTURES : chaque réponse obtenue en ligne est mémorisée (IndexedDB) ; sans réseau, l'appli relit cette copie.
   - ÉCRITURES (tables listées ci-dessous) : sans réseau, la requête est mise en file d'attente sur l'appareil, l'appli reçoit une réponse
     de succès (identifiants générés sur l'appareil pour les créations), et les lectures hors ligne voient ces saisies (superposition).
     Au retour du réseau, la file est rejouée dans l'ordre ; un conflit se règle par « dernière saisie gagne » (le journal garde la trace).
   - PHOTOS (stockage) et ENVOIS Drive : le fichier est gardé sur l'appareil puis envoyé au retour du réseau.
   Limites : le test théorique sur les téléphones des stagiaires exige un réseau (papier en zone blanche) ; les résultats d'épreuve
   pratique ont leur propre file (CA_pratique.js) ; ce qui n'a pas été ouvert en ligne avant le départ n'est pas disponible hors ligne
   (bouton « Préparer la zone blanche »). */

const HL = { forcer: false, db: null, pret: false, enSync: false, nbFile: 0, erreurs: 0, fetchReel: null };
try { HL.forcer = localStorage.getItem('caces-hl-force') === '1'; } catch (e) { /* stockage indisponible */ }

/* Tables dont les écritures peuvent être mises en file hors connexion. */
const HL_TABLES_FILE = new Set(['stagiaires', 'stagiaire_categories', 'presences_stagiaires', 'session_jours', 'session_engins', 'session_groupes',
  'session_testeurs', 'session_testeur_categories', 'session_categories', 'planning_tests', 'suivi_horometre', 'adequations_session',
  'visites_prealables', 'sessions_formation', 'engins']);
/* Création hors connexion : identifiant généré sur l'appareil (colonne id uuid) pour que l'appli puisse enchaîner. */
const HL_TABLES_UUID = new Set(['stagiaires', 'session_groupes', 'visites_prealables', 'sessions_formation', 'engins', 'adequations_session']);
/* Appels RPC qui ne font que lire : mémorisés comme des lectures. */
const HL_RPC_LECTURE = new Set(['caces_logo_organisme', 'veille_testeurs', 'testeurs_bloques', 'tableau_de_bord', 'documents_a_acquitter',
  'caces_charge_prevue', 'caces_charge_testeur', 'caces_engin_statut', 'caces_etat_drive', 'bilan_annuel']);
const HL_BUCKETS_FILE = new Set(['caces-photos-stagiaires', 'caces-personnel']);
const HL_BUCKETS_LECTURE = new Set(['caces-photos-stagiaires']);
const HL_TAILLE_MAX_CACHE = 12 * 1024 * 1024;   // une réponse plus grosse n'est pas mémorisée
const HL_CHAMPS_DRIVE = [['visites_prealables', 'fichiers']];   // colonnes qui portent des références Drive à corriger après envoi

const hlEnLigne = () => !HL.forcer && (typeof navigator === 'undefined' || navigator.onLine !== false);
const hlErreurReseau = e => !!e && (e instanceof TypeError || /failed to fetch|networkerror|load failed|network request|abort/i.test(String(e.message || e)));
const hlUuid = () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });

/* ---------------- Stockage (IndexedDB, repli mémoire) ---------------- */
const HL_MEM = { cache: new Map(), file: [], meta: new Map(), seq: 1 };
function hlOuvrir() {
  if (HL.db) return HL.db;
  HL.db = new Promise(resolve => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const r = indexedDB.open('caces-hors-ligne', 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('cache', { keyPath: 'k' }); d.createObjectStore('file', { keyPath: 'id', autoIncrement: true }); d.createObjectStore('meta', { keyPath: 'k' }); };
      r.onsuccess = () => resolve(r.result); r.onerror = () => resolve(null); r.onblocked = () => resolve(null);
    } catch (e) { resolve(null); }
  });
  return HL.db;
}
async function hlTx(store, mode, fn) {
  const db = await hlOuvrir(); if (!db) return null;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(store, mode), s = tx.objectStore(store), req = fn(s); let res = null;
      if (req) req.onsuccess = () => { res = req.result; };
      tx.oncomplete = () => resolve(res); tx.onerror = () => resolve(null); tx.onabort = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}
const hlCacheGet = async k => (await hlOuvrir()) ? hlTx('cache', 'readonly', s => s.get(k)) : HL_MEM.cache.get(k) || null;
const hlCachePut = async e => { if (await hlOuvrir()) await hlTx('cache', 'readwrite', s => s.put(e)); else HL_MEM.cache.set(e.k, e); };
const hlFileTout = async () => { if (await hlOuvrir()) return (await hlTx('file', 'readonly', s => s.getAll())) || []; return [...HL_MEM.file]; };
async function hlFileAjout(e) { if (await hlOuvrir()) { const id = await hlTx('file', 'readwrite', s => s.add(e)); e.id = id; } else { e.id = HL_MEM.seq++; HL_MEM.file.push(e); } await hlMajNb(); return e; }
async function hlFileModifie(e) { if (await hlOuvrir()) await hlTx('file', 'readwrite', s => s.put(e)); else { const i = HL_MEM.file.findIndex(x => x.id === e.id); if (i >= 0) HL_MEM.file[i] = e; } }
async function hlFileRetire(id) { if (await hlOuvrir()) await hlTx('file', 'readwrite', s => s.delete(id)); else HL_MEM.file = HL_MEM.file.filter(x => x.id !== id); await hlMajNb(); }
const hlMetaGet = async k => { const r = (await hlOuvrir()) ? await hlTx('meta', 'readonly', s => s.get(k)) : HL_MEM.meta.get(k); return r ? r.v : null; };
const hlMetaPut = async (k, v) => { if (await hlOuvrir()) await hlTx('meta', 'readwrite', s => s.put({ k, v })); else HL_MEM.meta.set(k, { k, v }); };
async function hlMajNb() {
  const tout = await hlFileTout();
  HL.nbFile = tout.length;
  HL.rest = tout.filter(e => e.kind === 'rest');   // copie légère (sans fichiers) utilisée pour superposer les saisies aux lectures
  hlMajPastille();
}

/* ---------------- Analyse des requêtes ---------------- */
function hlAnalyse(url) {
  const base = (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE_URL) ? CONFIG.SUPABASE_URL : '';
  if (!base || !url.startsWith(base)) return null;
  const chemin = url.slice(base.length);
  let m;
  if ((m = chemin.match(/^\/rest\/v1\/rpc\/([a-z_0-9]+)/))) return { genre: 'rpc', rpc: m[1] };
  if ((m = chemin.match(/^\/rest\/v1\/([a-z_0-9]+)(\?.*)?$/))) return { genre: 'rest', table: m[1], requete: m[2] || '' };
  if ((m = chemin.match(/^\/storage\/v1\/object\/(?!sign|public|list|info)([a-z0-9_-]+)\/(.+)$/))) return { genre: 'stockage', bucket: m[1], objet: m[2] };
  if ((m = chemin.match(/^\/functions\/v1\/([a-z0-9_-]+)/))) return { genre: 'fonction', fonction: m[1] };
  return null;
}
const HL_RESERVES = new Set(['select', 'order', 'limit', 'offset', 'on_conflict', 'columns']);
function hlFiltres(requete) {
  const p = new URLSearchParams((requete || '').replace(/^\?/, '')), f = [];
  p.forEach((v, k) => { if (!HL_RESERVES.has(k)) f.push([k, v]); });
  return f;
}
const hlValeur = v => v === null || v === undefined ? 'null' : String(v);
function hlCorrespond(ligne, filtres) {
  for (const [col, expr] of filtres) {
    if (col === 'or' || col === 'and') continue;   // filtres composés : non évalués hors connexion
    let neg = false, e = expr;
    if (e.startsWith('not.')) { neg = true; e = e.slice(4); }
    const i = e.indexOf('.'); if (i < 0) continue;
    const op = e.slice(0, i), val = e.slice(i + 1), v = ligne[col];
    let ok;
    if (!(col in ligne) && op !== 'is') ok = false;
    else if (op === 'eq') ok = hlValeur(v) === val;
    else if (op === 'neq') ok = hlValeur(v) !== val;
    else if (op === 'is') ok = (val === 'null' && (v === null || v === undefined)) || (val === 'true' && v === true) || (val === 'false' && v === false);
    else if (op === 'in') ok = val.replace(/^\(|\)$/g, '').split(',').map(x => x.replace(/^"|"$/g, '')).includes(hlValeur(v));
    else if (op === 'gt') ok = v > val; else if (op === 'gte') ok = v >= val; else if (op === 'lt') ok = v < val; else if (op === 'lte') ok = v <= val;
    else if (op === 'like' || op === 'ilike') { const re = new RegExp('^' + val.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*') + '$', op === 'ilike' ? 'i' : ''); ok = re.test(hlValeur(v)); }
    else ok = true;
    if (neg ? ok : !ok) return false;
  }
  return true;
}
function hlEnTetes(h) { const r = {}; try { new Headers(h || {}).forEach((v, k) => { r[k.toLowerCase()] = v; }); } catch (e) { /* ignoré */ } return r; }

/* ---------------- Superposition des saisies en file sur une lecture ---------------- */
function hlSuperposer(table, requete, lignes, file) {
  const filtresLecture = hlFiltres(requete);
  const siennes = file.filter(e => e.kind === 'rest' && e.table === table);
  if (!siennes.length) return lignes;
  let rows = lignes.map(l => ({ ...l }));
  for (const e of siennes) {
    let body = null; try { body = e.body ? JSON.parse(e.body) : null; } catch (x) { body = null; }
    const fe = hlFiltres(e.requete);
    if (e.methode === 'POST') {
      const upsert = /resolution=merge-duplicates/.test(e.headers.prefer || '');
      const cles = upsert ? ((new URLSearchParams((e.requete || '').replace(/^\?/, ''))).get('on_conflict') || 'id').split(',') : [];
      for (const r of (Array.isArray(body) ? body : body ? [body] : [])) {
        const idx = upsert ? rows.findIndex(x => cles.every(c => hlValeur(x[c]) === hlValeur(r[c]))) : -1;
        if (idx >= 0) rows[idx] = { ...rows[idx], ...r };
        else if (hlCorrespond(r, filtresLecture)) rows.push({ ...r });
      }
    } else if (e.methode === 'PATCH' && body) {
      rows = rows.map(x => hlCorrespond(x, fe) ? { ...x, ...body } : x).filter(x => hlCorrespond(x, filtresLecture));
    } else if (e.methode === 'DELETE') {
      rows = rows.filter(x => !hlCorrespond(x, fe));
    }
  }
  return rows;
}

/* ---------------- Lectures ---------------- */
const methodeLecture = cle => cle.split(' ')[0];
async function hlReponseCache(entree, a, init, file) {
  const unique = /application\/vnd\.pgrst\.object\+json/.test(hlEnTetes(init && init.headers).accept || '');
  const entetes = { 'Content-Type': entree.ct || 'application/json' };
  if (entree.cr) entetes['Content-Range'] = entree.cr;
  if (entree.buf) return new Response(entree.buf, { status: entree.status, headers: entetes });
  let texte = entree.text;
  if (a.genre === 'rest' && file.some(e => e.kind === 'rest' && e.table === a.table)) {
    try {
      const j = JSON.parse(texte);
      if (Array.isArray(j)) texte = JSON.stringify(hlSuperposer(a.table, a.requete, j, file));
      else if (j && typeof j === 'object' && unique) {
        const r = hlSuperposer(a.table, a.requete, [j], file);
        if (!r.length) return new Response(JSON.stringify({ code: 'PGRST116', message: 'The result contains 0 rows' }), { status: 406, headers: entetes });
        texte = JSON.stringify(r[0]);
      }
    } catch (e) { /* réponse non JSON : telle quelle */ }
  }
  return new Response(texte, { status: entree.status, headers: entetes });
}
async function hlLire(input, init, a, cle) {
  if (!HL.rest) await hlMajNb();
  const file = HL.rest;
  const mettreEnCache = async rep => {
    try {
      const ct = rep.headers.get('content-type') || '', cr = rep.headers.get('content-range') || '';
      const e = { k: cle, status: rep.status, ct, cr, ts: Date.now() };
      if (/json|text/.test(ct) || rep.status === 204) e.text = await rep.clone().text(); else { const b = await rep.clone().arrayBuffer(); if (b.byteLength > 2 * 1024 * 1024) return; e.buf = b; }
      if ((e.text || '').length > HL_TAILLE_MAX_CACHE) return;
      await hlCachePut(e);
    } catch (x) { /* pas de mémorisation : sans conséquence */ }
  };
  const depuisCache = async () => {
    let e = await hlCacheGet(cle);
    // Jamais lu en ligne, mais créé hors connexion (ex. visite que l'on rouvre) : on part d'une liste vide et on superpose les saisies en file
    if (!e && a.genre === 'rest' && methodeLecture(cle) === 'GET' && file.some(x => x.table === a.table)) e = { status: 200, ct: 'application/json', text: '[]' };
    return e ? hlReponseCache(e, a, init, file) : null;
  };
  if (!hlEnLigne()) { const r = await depuisCache(); if (r) return r; throw new TypeError('Failed to fetch (hors connexion)'); }
  try {
    const existe = await hlCacheGet(cle);
    const reseau = HL.fetchReel(input, init);
    const rep = existe ? await Promise.race([reseau, new Promise((_, no) => setTimeout(() => no(new TypeError('Failed to fetch (délai)')), 9000))]) : await reseau;
    if (rep.ok || rep.status === 206) {
      await mettreEnCache(rep);
      if (a.genre === 'rest' && file.some(e => e.kind === 'rest' && e.table === a.table)) { const e = await hlCacheGet(cle); if (e) return hlReponseCache(e, a, init, file); }
    }
    return rep;
  } catch (e) {
    if (!hlErreurReseau(e)) throw e;
    const r = await depuisCache(); if (r) return r; throw e;
  }
}

/* ---------------- Écritures ---------------- */
function hlReponseSynthetique(entree, lignes) {
  const prefer = entree.headers.prefer || '', unique = /vnd\.pgrst\.object\+json/.test(entree.headers.accept || '');
  const enTetes = { 'Content-Type': 'application/json' };
  const statut = entree.methode === 'POST' ? 201 : (entree.methode === 'DELETE' || !/return=representation/.test(prefer) ? 204 : 200);
  if (!/return=representation/.test(prefer)) return new Response(null, { status: statut });
  return new Response(JSON.stringify(unique ? (lignes[0] || {}) : lignes), { status: entree.methode === 'POST' ? 201 : 200, headers: enTetes });
}
async function hlEcrire(input, init, a, methode) {
  const enAttente = HL.nbFile > 0;
  if (hlEnLigne() && !(a.genre === 'rest' && enAttente && HL_TABLES_FILE.has(a.table))) {
    try { return await HL.fetchReel(input, init); } catch (e) { if (!hlErreurReseau(e)) throw e; }
  }
  const url = String(input instanceof Request ? input.url : input), entetes = hlEnTetes(init && init.headers);
  delete entetes.authorization;
  if (a.genre === 'rest' && HL_TABLES_FILE.has(a.table)) {
    let body = init && init.body; if (body && typeof body !== 'string') body = null;
    let objets = null; try { objets = body ? JSON.parse(body) : null; } catch (e) { objets = null; }
    const upsert = /resolution=merge-duplicates/.test(entetes.prefer || '');
    let lignes;
    if (methode === 'POST') {
      const tab = Array.isArray(objets) ? objets : objets ? [objets] : [];
      if (HL_TABLES_UUID.has(a.table) && !upsert) tab.forEach(r => { if (r && r.id === undefined) r.id = hlUuid(); });
      body = JSON.stringify(Array.isArray(objets) ? tab : (tab[0] || null)); lignes = tab;
    } else {
      const eq = {}; hlFiltres(a.requete).forEach(([c, v]) => { if (v.startsWith('eq.')) eq[c] = v.slice(3); });
      lignes = [{ ...eq, ...(objets || {}) }];
    }
    const e = await hlFileAjout({ kind: 'rest', ts: Date.now(), methode, url, table: a.table, requete: a.requete, headers: entetes, body, libelle: a.table });
    hlDeclencherSync();
    return hlReponseSynthetique(e, lignes);
  }
  if (a.genre === 'stockage' && HL_BUCKETS_FILE.has(a.bucket) && (methode === 'POST' || methode === 'PUT')) {
    const champs = [], b = init && init.body, estFD = typeof FormData !== 'undefined' && b instanceof FormData;
    if (estFD) b.forEach((v, k) => champs.push([k, v, v && v.name])); else if (b) champs.push(['', b, null]);
    await hlFileAjout({ kind: 'stockage', ts: Date.now(), methode, url, headers: entetes, champs, formData: estFD, libelle: 'photo / fichier' });
    hlDeclencherSync();
    return new Response(JSON.stringify({ Key: a.bucket + '/' + a.objet, Id: hlUuid() }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  if (a.genre === 'fonction' && a.fonction === 'caces-sauvegarder-drive' && methode === 'POST') {
    const fauxId = 'hors-ligne-' + hlUuid();
    await hlFileAjout({ kind: 'drive', ts: Date.now(), methode, url, headers: entetes, body: init && init.body, fauxId, libelle: 'document Drive' });
    hlDeclencherSync();
    return new Response(JSON.stringify({ ok: true, fichier_id: fauxId, lien: '', hors_ligne: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  throw new TypeError('Failed to fetch (hors connexion)');
}

/* ---------------- Point d'entrée : fetch du client Supabase ---------------- */
async function fetchHorsLigne(input, init = {}) {
  if (!HL.fetchReel) HL.fetchReel = window.fetch.bind(window);
  const url = String(input instanceof Request ? input.url : input), methode = ((init && init.method) || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const a = hlAnalyse(url);
  if (!a || !(await hlOuvrir())) return HL.fetchReel(input, init);
  if (a.genre === 'rest' && (methode === 'GET' || methode === 'HEAD')) return hlLire(input, init, a, methode + ' ' + url);
  if (a.genre === 'rpc' && HL_RPC_LECTURE.has(a.rpc) && methode === 'POST') return hlLire(input, init, a, 'RPC ' + url + ' ' + (typeof init.body === 'string' ? init.body : ''));
  if (a.genre === 'stockage' && methode === 'GET' && HL_BUCKETS_LECTURE.has(a.bucket)) return hlLire(input, init, a, 'GET ' + url);
  if (['POST', 'PATCH', 'DELETE', 'PUT'].includes(methode) && a.genre !== 'rpc') return hlEcrire(input, init, a, methode);
  return HL.fetchReel(input, init);
}

/* ---------------- Rejeu de la file ---------------- */
let hlTempo = null;
function hlDeclencherSync() { clearTimeout(hlTempo); if (hlEnLigne()) hlTempo = setTimeout(() => hlSynchroniser(false), 800); }
async function hlJeton() { try { const { data } = await sb.auth.getSession(); return data && data.session ? data.session.access_token : null; } catch (e) { return null; } }
async function hlRejouer(e, jeton) {
  const h = { ...e.headers }; if (jeton) h.authorization = 'Bearer ' + jeton;
  if (typeof CONFIG !== 'undefined' && CONFIG.SUPABASE_ANON_KEY && !h.apikey) h.apikey = CONFIG.SUPABASE_ANON_KEY;
  if (e.kind === 'stockage') {
    let body;
    if (e.formData) { body = new FormData(); e.champs.forEach(([k, v, nom]) => (nom || (typeof Blob !== 'undefined' && v instanceof Blob)) ? body.append(k, v, nom || 'fichier') : body.append(k, v)); delete h['content-type']; }
    else body = e.champs[0][1];
    return HL.fetchReel(e.url, { method: e.methode, headers: h, body });
  }
  return HL.fetchReel(e.url, { method: e.methode, headers: h, body: e.body });
}
async function hlSynchroniser(manuel) {
  if (HL.enSync || !hlEnLigne()) return { reste: HL.nbFile };
  const file = (await hlFileTout()).sort((x, y) => x.id - y.id);
  if (!file.length) return { reste: 0 };
  HL.enSync = true; hlMajPastille();
  let ok = 0, bloque = false;
  try {
    const jeton = await hlJeton();
    for (const e of file) {
      if (e.erreur && !manuel) continue;   // une erreur précédente attend une relance manuelle
      let rep;
      try { rep = await hlRejouer(e, jeton); } catch (x) { if (hlErreurReseau(x)) { bloque = true; break; } e.erreur = String(x.message || x); await hlFileModifie(e); HL.erreurs++; continue; }
      let texte = ''; try { texte = await rep.clone().text(); } catch (x) { /* ignoré */ }
      if (rep.ok || (e.kind === 'rest' && e.methode === 'POST' && (rep.status === 409 || /23505/.test(texte)))) {
        if (e.kind === 'drive') { try { const j = JSON.parse(texte); if (j && j.ok) { const m = (await hlMetaGet('drive-map')) || {}; m[e.fauxId] = { id: j.fichier_id, lien: j.lien }; await hlMetaPut('drive-map', m); } } catch (x) { /* ignoré */ } }
        await hlFileRetire(e.id); ok++;
      } else if (rep.status >= 500 || rep.status === 401 || rep.status === 429) { bloque = true; break; }
      else { e.erreur = `HTTP ${rep.status} ${texte.slice(0, 200)}`; await hlFileModifie(e); HL.erreurs++; }
    }
  } finally { HL.enSync = false; await hlMajNb(); }
  if (ok) { await hlCorrigerLiensDrive(); try { if (typeof toast === 'function') toast(`Zone blanche : ${ok} saisie(s) synchronisée(s).`); } catch (x) { /* ignoré */ } }
  return { ok, reste: HL.nbFile, bloque };
}
async function hlCorrigerLiensDrive() {
  const m = (await hlMetaGet('drive-map')) || {}; if (!Object.keys(m).length) return;
  try {
    for (const [table, col] of HL_CHAMPS_DRIVE) {
      const { data } = await sb.from(table).select('id, ' + col);
      for (const r of data || []) {
        const liste = r[col] || []; if (!liste.some(f => f && m[f.id])) continue;
        await sb.from(table).update({ [col]: liste.map(f => m[f.id] ? { ...f, id: m[f.id].id, lien: m[f.id].lien } : f) }).eq('id', r.id);
      }
    }
  } catch (e) { /* tentative suivante à la prochaine synchronisation */ }
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => { hlMajPastille(); hlDeclencherSync(); });
  window.addEventListener('offline', hlMajPastille);
  setInterval(() => { if (hlEnLigne() && HL.nbFile > 0) hlSynchroniser(false); }, 30000);
}

/* ---------------- Interface : pastille d'état + fenêtre ---------------- */
function hlMajPastille() {
  if (typeof document === 'undefined' || !document.body) return;
  let p = document.getElementById('pastille-hl');
  const hors = !hlEnLigne(), n = HL.nbFile;
  if (!hors && !n && !HL.forcer) { if (p) p.remove(); return; }
  if (!p) { p = document.createElement('button'); p.id = 'pastille-hl'; p.type = 'button'; p.onclick = hlOuvrirFenetre; document.body.appendChild(p); }
  p.className = hors ? 'hors' : 'sync';
  p.textContent = (hors ? '📴 Zone blanche' : (HL.enSync ? '🔄 Synchronisation…' : '⏳ En attente')) + (n ? ` · ${n} saisie(s) à envoyer` : '');
}
async function hlOuvrirFenetre() {
  const file = await hlFileTout(), e_ = typeof esc === 'function' ? esc : s => String(s);
  const lignes = file.map(e => `<li>${e_(e.libelle || e.kind)} <span class="aide">${new Date(e.ts).toLocaleString('fr-FR')}${e.erreur ? ' — <b style="color:#b2181a">erreur : ' + e_(e.erreur) + '</b>' : ''}</span></li>`).join('');
  const prep = await hlMetaGet('prepare-le');
  ouvrirModale('Zone blanche (hors connexion)', `<p>${hlEnLigne() ? 'Appareil <b>en ligne</b>.' : 'Appareil <b>hors connexion</b> : tu peux continuer à travailler, les saisies partiront au retour du réseau.'}</p>
    <label class="case"><input type="checkbox" id="hl-forcer" ${HL.forcer ? 'checked' : ''}> Forcer le mode hors connexion (utile si le Wi-Fi capte sans Internet)</label>
    <p><button type="button" class="principal" id="hl-prep">📥 Préparer la zone blanche (en ligne)</button><br><span class="aide">Mémorise sur cet appareil les écrans utiles : à faire avant de partir, avec le réseau${prep ? '. Dernière préparation : ' + new Date(prep).toLocaleString('fr-FR') : ''}.</span></p>
    <div id="hl-etat" class="aide"></div>
    <h4 class="titre-theme">Saisies en attente d'envoi (${file.length})</h4>
    ${file.length ? `<ul>${lignes}</ul><button type="button" id="hl-sync">Synchroniser maintenant</button>` : '<p class="aide">Aucune.</p>'}`);
  document.getElementById('hl-forcer').addEventListener('change', e => { HL.forcer = e.target.checked; try { localStorage.setItem('caces-hl-force', HL.forcer ? '1' : '0'); } catch (x) { /* ignoré */ } hlMajPastille(); if (!HL.forcer) hlDeclencherSync(); });
  const bs = document.getElementById('hl-sync');
  if (bs) bs.addEventListener('click', async () => { const r = await hlSynchroniser(true); if (typeof toast === 'function') toast(r.reste ? `${r.reste} saisie(s) restent à envoyer.` : 'Tout est synchronisé.'); hlOuvrirFenetre(); });
  document.getElementById('hl-prep').addEventListener('click', () => hlPreparer(document.getElementById('hl-etat')));
}

/* ---------------- Préparation : fait charger par l'appli les écrans utiles pour qu'ils soient mémorisés ---------------- */
async function hlPreparer(zoneEtat) {
  const dit = t => { if (zoneEtat) zoneEtat.textContent = t; };
  if (!hlEnLigne()) return dit('Il faut du réseau pour préparer la zone blanche.');
  const etapes = [];
  const tente = async (lib, fn) => { dit('Préparation : ' + lib + '…'); try { await fn(); etapes.push('✔ ' + lib); } catch (e) { etapes.push('✖ ' + lib + ' (' + (e.message || e) + ')'); } };
  const z = () => document.createElement('div');
  await tente('référentiel et grilles', async () => { await chargerReferentiel(); if (typeof assurerCriteres === 'function') await assurerCriteres(); });
  await tente('règles de visite et masses', async () => { if (typeof chargerReglesVisite === 'function') await chargerReglesVisite(); if (typeof chargerMasses === 'function') await chargerMasses(); });
  await tente('formateurs et testeurs', async () => { if (typeof chargerFormateurs === 'function') await chargerFormateurs(); });
  await tente('liste des sessions', async () => { if (typeof rendreSessions === 'function') await rendreSessions(z()); });
  await tente('parc d\'engins', async () => { if (typeof rendreParcEngins === 'function') await rendreParcEngins(z()); });
  await tente('repérages clients', async () => { if (typeof rendreReperages === 'function') await rendreReperages(z()); });
  if (S.session) {
    const s = S.session;
    await tente('détail de la session', async () => { await rendreDetailSession(z()); });
    await tente('données de l\'épreuve pratique', async () => {
      const [{ data: sts }, { data: cats }] = await Promise.all([sb.from('stagiaires').select('id, photo_path').eq('session_id', s.id), sb.from('session_categories').select('referentiel_code, categorie_code').eq('session_id', s.id)]);
      await sb.from('session_engins').select('engin_id, engins(*)').eq('session_id', s.id);
      await sb.from('adequations_session').select('*').eq('session_id', s.id);
      for (const c of cats || []) {
        await sb.from('criteres_pratique').select('*').eq('referentiel_code', c.referentiel_code).eq('categorie_code', c.categorie_code).order('ordre');
        await sb.from('operations_eliminatoires').select('*').eq('referentiel_code', c.referentiel_code).eq('actif', true).order('ordre');
        for (const st of sts || []) await sb.from('epreuves_pratique').select('id, date_passage, score_global, reussi').eq('stagiaire_id', st.id).eq('referentiel_code', c.referentiel_code).eq('categorie_code', c.categorie_code).order('date_passage', { ascending: false });
      }
    });
    await tente('photos des stagiaires', async () => { const { data } = await sb.from('stagiaires').select('photo_path').eq('session_id', s.id); for (const x of data || []) if (x.photo_path) await sb.storage.from('caces-photos-stagiaires').download(x.photo_path); });
    if (s.visite_id) await tente('visite préalable', async () => { await sb.from('visites_prealables').select('*').eq('id', s.visite_id).maybeSingle(); await sb.from('visites_prealables').select('conforme, date_visite, client, points, fichiers').eq('id', s.visite_id).maybeSingle(); });
  } else etapes.push('ℹ Ouvre d\'abord la session concernée pour mémoriser aussi ses candidats et son épreuve.');
  await hlMetaPut('prepare-le', new Date().toISOString());
  if (zoneEtat) zoneEtat.innerHTML = '<b>Préparation terminée</b> (' + new Date().toLocaleTimeString('fr-FR') + ')<br>' + etapes.map(x => (typeof esc === 'function' ? esc(x) : x)).join('<br>');
}

/** Le serveur répond-il ? (Wi-Fi sans Internet : navigator.onLine reste vrai.) */
async function hlServeurJoignable() {
  try {
    if (!HL.fetchReel) HL.fetchReel = window.fetch.bind(window);
    const c = new AbortController(), t = setTimeout(() => c.abort(), 4000);
    await HL.fetchReel(CONFIG.SUPABASE_URL + '/auth/v1/health', { method: 'GET', headers: { apikey: CONFIG.SUPABASE_ANON_KEY }, signal: c.signal });
    clearTimeout(t); return true;
  } catch (e) { return false; }
}
/** À appeler avant une déconnexion volontaire : envoie la file si possible, sinon prévient. Retourne false pour annuler. */
async function hlAvantDeconnexion() {
  await hlMajNb();
  if (!HL.nbFile) { await hlTx('cache', 'readwrite', s => s.clear()); return true; }
  if (hlEnLigne()) await hlSynchroniser(true);
  if (HL.nbFile && typeof confirm === 'function') return confirm(`${HL.nbFile} saisie(s) n'ont pas encore été envoyées. Elles seront perdues si tu te déconnectes. Te déconnecter quand même ?`);
  await hlTx('cache', 'readwrite', s => s.clear()); return true;
}

/* ---------------- Démarrage hors ligne : identité locale quand le serveur est injoignable ---------------- */
function hlUtilisateurLocal() {
  try { const j = JSON.parse(localStorage.getItem('caces-auth') || 'null'); return j && j.user ? j.user : null; } catch (e) { return null; }
}
if (typeof window !== 'undefined') window.addEventListener('load', () => { hlOuvrir().then(hlMajNb); setTimeout(hlMajPastille, 1500); });
