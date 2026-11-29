/* =====================================================================
   CA_core.js — socle de l'application

   - connexion Supabase
   - authentification formateur
   - état global S
   - routage entre écrans / onglets
   - petites fonctions transverses ($, esc, toast, confirmer...)
   ===================================================================== */

let sb = null;   // client Supabase

/* --------------------------- état global --------------------------- */
const S = {
  utilisateur: null,      // compte Supabase connecté (formateur)
  profil: null,           // ligne de la table formateurs
  organisme: null,        // ligne de la table organismes
  vision: 'formateur',    // 'admin' | 'formateur' | 'stagiaire'
  accesRefuse: false,     // compte authentifié mais non autorisé dans BFS CACES
  ecran: 'sessions',      // onglet actif côté formateur
  session: null,          // session de formation ouverte dans l'écran de suivi
  formateurs: [],         // comptes autorisés (listes déroulantes)
  stagiaire: null,        // stagiaire en cours d'évaluation pratique
  referentiel: {          // référentiel CACES chargé une fois
    referentiels: [], categories: [], themes: [], criteres: [], centres: [],
  },
  qcm: null,              // sujet en cours côté stagiaire
};

/* ------------------- stockage local préfixé ------------------------ */
/**
 * Toutes les applications BFS sont publiées sur bfsfortecjb.github.io :
 * pour le navigateur, c'est un seul site, donc une seule mémoire locale.
 * Toute clé écrite ici doit être préfixée par le nom de l'application.
 * Ne jamais appeler localStorage directement ailleurs dans le code.
 */
const PREFIXE = 'caces_';
const MEM = {
  cle: nom => PREFIXE + nom,
  lire(nom, defaut = null) {
    try {
      const v = localStorage.getItem(MEM.cle(nom));
      return v === null ? defaut : JSON.parse(v);
    } catch { return defaut; }
  },
  ecrire(nom, valeur) {
    try { localStorage.setItem(MEM.cle(nom), JSON.stringify(valeur)); } catch { /* quota */ }
  },
  effacer(nom) { try { localStorage.removeItem(MEM.cle(nom)); } catch { /* ignore */ } },
};

/* ------------------------- utilitaires UI -------------------------- */
const $ = (sel, racine = document) => racine.querySelector(sel);
const $$ = (sel, racine = document) => Array.from(racine.querySelectorAll(sel));

function esc(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* Comme esc(), mais pour une valeur placée entre apostrophes DANS le code
   JavaScript d'un attribut onclick="..." (ex: onclick="maFonction('${escJs(x)}')").
   esc() ne suffit pas ici : le navigateur redécode &#39; en ' avant que le
   JavaScript ne soit lu, donc un nom contenant une apostrophe (ex. noms
   bretons comme "PENNANEAC'H") casse la syntaxe du bouton. On échappe donc
   l'apostrophe et l'antislash pour le JavaScript (\' et \\), puis seulement
   les caractères restants dangereux pour l'attribut HTML (" < > &). */
function escJs(v) {
  if (v === null || v === undefined) return '';
  const pourJs = String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  return pourJs.replace(/[&<>"]/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function toast(message, type = 'ok', duree = 4000) {
  const d = document.createElement('div');
  d.className = 'toast ' + type;
  d.textContent = message;
  $('#toasts').appendChild(d);
  setTimeout(() => d.classList.add('sortie'), duree - 400);
  setTimeout(() => d.remove(), duree);
}

function confirmer(message) { return window.confirm(message); }

function dateFr(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString('fr-FR');
}

// 2026-09-18 (demande de Jeremy) : sécurité anti-erreur de saisie sur la
// date de naissance des stagiaires — plusieurs avaient mis la date du jour
// au lieu de leur date de naissance (sans doute la date par défaut ouverte
// par le sélecteur). dateNaissanceMax() borne le sélecteur, et
// dateNaissanceValide() est la même règle utilisée à la validation du
// formulaire (côté stagiaire ET côté formateur) : 16 ans révolus minimum.
function dateNaissanceMax() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 16);
  return d.toISOString().slice(0, 10);
}

function dateNaissanceValide(valeur) {
  if (!valeur) return false;
  const d = new Date(valeur);
  if (isNaN(d)) return false;
  return d.toISOString().slice(0, 10) <= dateNaissanceMax();
}

/** Affiche un bandeau d'erreur exploitable plutôt qu'un plantage muet. */
function erreurSupabase(contexte, e) {
  const msg = e?.message || String(e);
  DEBUG.erreur(contexte, msg);
  toast(contexte + ' : ' + msg, 'erreur', 8000);
}

/* --------------------------- Supabase ------------------------------ */
function initSupabase() {
  if (!CONFIG.SUPABASE_URL || CONFIG.SUPABASE_URL.includes('VOTRE-PROJET')) {
    document.getElementById('ecran').innerHTML =
      '<div class="ecran-vide"><h1>Configuration requise</h1>'
      + '<p>Ouvre le fichier <code>CA_config.js</code> et renseigne l\'adresse de ton projet '
      + 'Supabase et sa clé « anon public » (Project Settings &rsaquo; API).</p></div>';
    return false;
  }
  sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, {
    // Zone blanche : lectures mémorisées, saisies mises en file sans réseau (CA_hors_ligne.js)
    global: typeof fetchHorsLigne === 'function' ? { fetch: fetchHorsLigne } : undefined,
    // Règle commune Univers BFS : chaque appli vit dans son propre schéma
    // Postgres, jamais 'public'. Sans ce réglage, le client chercherait ses
    // tables dans 'public' et toutes les requêtes échoueraient.
    db: {
      schema: CONFIG.SUPABASE_SCHEMA || 'caces',
    },
    auth: {
      // Obligatoire : sans clé propre, toutes les applications BFS publiées sur
      // le même domaine partageraient la même session Supabase.
      storageKey: 'caces-auth',
      persistSession: true,
      autoRefreshToken: true,
      // Désactivé volontairement : la lecture du fragment d'URL est faite
      // explicitement par recupererSessionDepuisUrl(), pour maîtriser l'ordre
      // des opérations au démarrage (voir plus bas).
      detectSessionInUrl: false,
    },
  });
  DEBUG.info('Client Supabase initialisé');
  return true;
}

/* ------------- session transmise par le portail Univers BFS -------- */
/**
 * Le portail peut ouvrir l'application avec une session déjà établie :
 *   .../caces/#access_token=...&refresh_token=...
 * On installe cette session, on nettoie l'URL, et on laisse le démarrage
 * normal se poursuivre.
 *
 * Ce bloc DOIT s'exécuter avant tout routage : sinon l'agent verrait
 * l'écran de connexion alors qu'il arrive déjà authentifié.
 *
 * Le portail reste un raccourci : si le fragment est absent, invalide ou
 * expiré, l'application retombe sur son écran de connexion habituel.
 *
 * Paramètre facultatif `route` : permet au portail de viser un écran
 * précis (ex. `&route=stagiaire`), sans être écrasé par le nettoyage.
 */
async function recupererSessionDepuisUrl() {
  const brut = location.hash.startsWith('#') ? location.hash.slice(1) : '';
  if (!brut.includes('access_token')) return false;

  const p = new URLSearchParams(brut);
  const access_token = p.get('access_token');
  const refresh_token = p.get('refresh_token');
  const route = p.get('route') || '';
  const lienRecuperation = p.get('type') === 'recovery';
  let installee = false;

  if (!access_token || !refresh_token) {
    DEBUG.erreur('Fragment de session incomplet',
      { access_token: !!access_token, refresh_token: !!refresh_token });
    toast('Session du portail incomplète — connecte-toi normalement', 'erreur', 7000);
  } else {
    try {
      const { error } = await sb.auth.setSession({ access_token, refresh_token });
      if (error) throw new Error(error.message);
      installee = true;
      if (lienRecuperation) S.recuperationMdp = true;   // lien « mot de passe oublié » : on demande un nouveau mot de passe
      DEBUG.info('Session installée depuis le portail Univers BFS');
    } catch (e) {
      DEBUG.erreur('Session du portail refusée', e.message);
      toast('La session transmise par le portail n\'est plus valide — '
        + 'connecte-toi normalement', 'erreur', 8000);
    }
  }

  // Nettoyage de l'URL : on retire les jetons, on conserve la route demandée.
  // replaceState ne déclenche pas hashchange, le routage n'est donc pas perturbé.
  history.replaceState(null, '',
    location.pathname + location.search + (route ? '#' + route : ''));

  return installee;
}

/** Appel d'une fonction SQL (RPC) avec remontée d'erreur lisible. */
async function rpc(nom, params = {}) {
  DEBUG.info('RPC ' + nom, params);
  const { data, error } = await sb.rpc(nom, params);
  if (error) throw new Error(error.message);
  return data;
}

/* ------------------------ authentification ------------------------- */
async function connexion(email, motDePasse) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password: motDePasse });
  if (error) throw new Error(error.message);
  return data.user;
}

async function deconnexion() {
  if (typeof hlAvantDeconnexion === 'function' && !(await hlAvantDeconnexion())) return;   // zone blanche : ne pas perdre des saisies non envoyées
  await sb.auth.signOut();
  S.utilisateur = null; S.profil = null; S.organisme = null; S._diffusionsOk = false; S._ecranRestaure = false;
  try { sessionStorage.removeItem('caces_nav'); } catch (_e) { /* ignoré */ }
  location.hash = '';
  router();
}

/**
 * Charge la fiche formateur de l'utilisateur connecté.
 *
 * Règle BFS : chaque application gère ses propres comptes et refuse tout
 * compte authentifié qui n'y est pas explicitement autorisé. Aucune création
 * de profil à la volée, aucune promotion automatique en administrateur, même
 * pour le premier compte. L'amorçage se fait en SQL (voir MEMOIRE_PROJET.md).
 *
 * Retourne 'ok', 'anonyme' (pas de session) ou 'non_autorise'.
 */
async function chargerProfil() {
  let user = null;
  try { user = (await sb.auth.getUser()).data.user; } catch (e) { user = null; }
  // Hors connexion : le serveur est injoignable, on reprend l'identité mémorisée sur l'appareil (les lectures viennent de la copie locale)
  if (!user && typeof hlUtilisateurLocal === 'function' && (!navigator.onLine || (typeof HL !== 'undefined' && HL.forcer) || !(await hlServeurJoignable()))) user = hlUtilisateurLocal();
  if (!user) return 'anonyme';
  S.utilisateur = user;

  const pListe = chargerFormateurs().then(() => true, () => false);   // lancée en parallèle du profil (gain d'un aller-retour au démarrage)
  const { data: profil, error } = await sb.from('formateurs')
    .select('*').eq('id', user.id).maybeSingle();
  if (error) throw new Error(error.message);

  if (!profil) {
    await pListe;
    DEBUG.erreur('Compte authentifié sans autorisation dans CACES®', user.email);
    S.utilisateur = null; S.profil = null; S.organisme = null;
    await sb.auth.signOut();
    return 'non_autorise';
  }

  S.profil = profil;
  S.vision = profil.role === 'admin' ? 'admin' : 'formateur';

  // BFS CACES n'a pas de table « organismes » : une seule structure (BFS).
  S.organisme = null;
  if (!(await pListe)) await chargerFormateurs();   // la lecture en parallèle a échoué : on la refait
  return 'ok';
}

/** Liste des comptes autorisés (formateurs/testeurs/admin), pour les listes déroulantes. */
async function chargerFormateurs() {
  let { data, error } = await sb.from('formateurs')
    .select('id, nom, prenom, email, role, actif, cumul_formateur_testeur, est_testeur, date_echeance_testeur').order('nom');
  if (error) ({ data } = await sb.from('formateurs').select('id, nom, prenom, email, role, actif').order('nom'));
  S.formateurs = (data || []).filter(f => f.actif !== false);
  const { data: hab } = await sb.from('formateur_habilitations').select('formateur_id, fonction, referentiel_code, categorie_code');
  S.habilitations = hab || [];   // vide (ou table absente) = toutes catégories
  if (typeof chargerVeille === 'function') await chargerVeille();   // échéances des documents des testeurs + blocages
}
/** Habilité pour toutes les catégories données ? Aucune ligne pour (personne, fonction) = toutes les catégories. */
function habilite(personneId, fonction, categories) {
  if (fonction === 'testeur' && typeof blocageTesteur === 'function' && (categories || []).some(c => blocageTesteur(personneId, c.referentiel_code, c.categorie_code))) return false;
  const lignes = (S.habilitations || []).filter(h => h.formateur_id === personneId && h.fonction === fonction);
  if (!lignes.length) return true;
  return (categories || []).every(c => lignes.some(h => h.referentiel_code === c.referentiel_code && h.categorie_code === c.categorie_code));
}
const nomFormateur = id => {
  const f = (S.formateurs || []).find(x => x.id === id);
  return f ? ((f.nom || '') + ' ' + (f.prenom || '')).trim() || f.email : '';
};

/* -------------------------- référentiel ---------------------------- */
/** Lit toute une table par pages de 1000 lignes (limite de l'API : sans cela les grilles au-delà de 1000 critères sont tronquées). */
async function lireToutesLesLignes(fabrique) {
  const lignes = [];
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await fabrique().range(debut, debut + 999);
    if (error) return { data: lignes, error };
    lignes.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return { data: lignes, error: null };
}

async function chargerReferentiel() {
  const [refs, cats, themes, centres, opts, pens] = await Promise.all([
    sb.from('referentiels').select('*').order('code'),
    sb.from('categories_referentiel').select('*').order('referentiel_code').order('code'),
    sb.from('themes_referentiel').select('*').order('referentiel_code').order('id'),
    sb.from('centres_examen').select('*').eq('actif', true).order('nom'),
    sb.from('options_pratique').select('*').order('ordre').order('code'),
    sb.from('penalites_pratique').select('*').order('ordre').order('id'),
  ]);
  S.referentiel = {
    referentiels: refs.data || [], categories: cats.data || [],
    themes: themes.data || [], criteres: null, centres: centres.data || [],   // criteres : chargés à la demande (assurerCriteres)
    options: opts.data || [], penalites: pens.data || [],
  };
  if (typeof rafraichirOptionsPratique === 'function') rafraichirOptionsPratique();
  DEBUG.info('Référentiel chargé', {
    referentiels: S.referentiel.referentiels.length,
    categories: S.referentiel.categories.length,
    themes: S.referentiel.themes.length,
  });
}

/** Grilles de critères (plusieurs milliers de lignes, 2 requêtes) : utiles seulement à l'édition des grilles par l'administrateur, donc chargées à la demande. */
async function assurerCriteres() {
  if (S.referentiel && !S.referentiel.criteres) {
    const { data } = await lireToutesLesLignes(() => sb.from('criteres_pratique').select('*').order('referentiel_code').order('categorie_code').order('ordre').order('id'));
    S.referentiel.criteres = data || [];
  }
  return S.referentiel ? S.referentiel.criteres : [];
}

const libelleReferentiel = code =>
  (S.referentiel.referentiels.find(r => r.code === code) || {}).libelle || code;
const libelleCategorie = (ref, code) =>
  (S.referentiel.categories.find(c => c.referentiel_code === ref && c.code === code) || {}).libelle || code;
const libelleTheme = (ref, code) =>
  (S.referentiel.themes.find(t => t.referentiel_code === ref && t.code === code) || {}).libelle || code;

/* ---------------------------- routage ------------------------------ */
/**
 * Deux mondes distincts :
 *  - #stagiaire  -> passation du QCM, sans compte, avec le code de session
 *  - le reste    -> espace formateur, authentifié
 */
async function router() {
  const cible = document.getElementById('ecran');
  if (location.hash.startsWith('#verification')) {
    S.vision = 'verification';
    return ecranVerificationPublique(cible);
  }
  if (location.hash.startsWith('#tablette')) return ecranTablette(cible);
  if (location.hash.startsWith('#stagiaire')) {
    S.vision = 'stagiaire';
    return ecranStagiaire(cible);
  }
  // 2026-09-03 : QCM de positionnement (entraînement libre) — même principe
  // que #stagiaire (sans compte), mais sujet différent (réponses visibles,
  // rien n'est enregistré). Voir HE_entrainement.js.
  if (location.hash.startsWith('#entrainement')) {
    S.vision = 'entrainement';
    return ecranEntrainement(cible);
  }
  if (S.recuperationMdp) return ecranNouveauMotDePasse(cible);
  if (!S.utilisateur) return ecranConnexion(cible);
  if (typeof tabletteActive === 'function' && tabletteActive()) return ecranTabletteSession(cible);
  if (typeof verifierDiffusions === 'function' && !S._diffusionsOk) {            // diffusion tracée : accusé de réception avant d'entrer
    const aLire = await verifierDiffusions();
    if (aLire.length) return afficherDiffusions(cible, aLire);
    S._diffusionsOk = true;
  }
  if (typeof restaurerEcran === 'function') await restaurerEcran();              // F5 : on reste sur l'écran où l'on était
  return ecranFormateur(cible);
}

/* ------------------------ écran toujours allumé (Screen Wake Lock) ------------------------ */
const VEILLE = { verrou: null, actif: false };
async function veilleBloquer() {
  VEILLE.actif = true;
  if (!('wakeLock' in navigator) || VEILLE.verrou) return;
  try {
    VEILLE.verrou = await navigator.wakeLock.request('screen');
    VEILLE.verrou.addEventListener('release', () => { VEILLE.verrou = null; });
  } catch (_e) { /* refusé (économie d'énergie, navigateur ancien) : sans conséquence */ }
}
function veilleLiberer() {
  VEILLE.actif = false;
  try { VEILLE.verrou?.release(); } catch (_e) { /* déjà libéré */ }
  VEILLE.verrou = null;
}
// Le navigateur libère le verrou quand l'onglet est masqué : on le reprend au retour.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && VEILLE.actif) veilleBloquer(); });

/* ------------------------ logo de l'organisme ------------------------ */
const LOGO = { data: null };
function logoSrc() { return LOGO.data || 'assets/logo_bfs.png'; }
function logoImg(classe = '') { return `<img class="logo-bfs ${classe}" src="${logoSrc()}" alt="Logo">`; }
async function chargerLogo() {
  try { LOGO.data = localStorage.getItem('caces_logo') || null; } catch (_e) { /* stockage indisponible */ }
  try {
    const { data, error } = await sb.rpc('caces_logo_organisme');
    if (!error) {
      LOGO.data = data || null;
      try { data ? localStorage.setItem('caces_logo', data) : localStorage.removeItem('caces_logo'); } catch (_e) { /* ignoré */ }
    }
  } catch (_e) { /* logo par défaut */ }
}

async function demarrer() {
  if (CONFIG.DEBUG || MEM.lire('debug', false)) DEBUG.basculer();
  if (!initSupabase()) return;

  // AVANT tout routage : session éventuellement transmise par le portail.
  await recupererSessionDepuisUrl();

  window.addEventListener('hashchange', router);
  await chargerLogo();
  try {
    if (!location.hash.startsWith('#stagiaire') && !location.hash.startsWith('#entrainement') && !location.hash.startsWith('#tablette')) {
      const etat = await chargerProfil();
      if (etat === 'ok') await chargerReferentiel();
      else if (etat === 'non_autorise') {
        // Session valide mais compte inconnu de BFS CACES : on l'annonce clairement
        // plutôt que de laisser l'utilisateur devant un écran vide.
        S.accesRefuse = true;
      }
    } else {
      await chargerReferentiel();
    }
  } catch (e) {
    erreurSupabase('Chargement initial', e);
  }
  router();
  if (typeof surveillerFinTablette === 'function') surveillerFinTablette();
}
