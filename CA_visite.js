/* =====================================================================
   CA_visite.js — tests chez le client (intra) : visite préalable du site.
   Source : recommandations R.485 / R.489 / R.482A / R.486A (3/3/2/1 et annexe 4) et référentiel de
   certification RC 2020 V2 §4.4 : quand les tests ne sont pas réalisés sur un site certifié, l'organisme
   « doit s'assurer que toutes les exigences [...] définies en annexe 4 sont remplies » et archiver les
   pièces dans le dossier de la session ; en entreprise utilisatrice : inspection commune + plan de
   prévention écrit avant l'intervention (PPSPS si chantier SPS), vérification des assurances et de
   l'autorisation de conduite du testeur, conformité des engins prêtés ; convention de mise à disposition.
   L'évaluation pratique reste bloquée tant que la visite n'est pas déclarée conforme.
   ===================================================================== */

const LIEU_TYPE = { centre: 'Centre de formation', client: 'Chez le client (intra)' };

const POINTS_VISITE = [
  { titre: 'Inspection et prévention (avec le chef de l\'entreprise)', points: [
    ['inspection_commune', 'Inspection commune des lieux de travail, des installations et des matériels mis à disposition, réalisée avec le chef de l\'entreprise', 'Objectif : analyser les risques liés à l\'interférence entre les activités de l\'organisme de test et celles de l\'entreprise.'],
    ['plan_prevention', 'Plan de prévention écrit, arrêté d\'un commun accord avant le début de l\'intervention', 'Il comporte les mesures à prendre par chacun. Une copie est archivée dans le dossier de la session.'],
    ['ppsps', 'Chantier soumis à coordination SPS : le PPSPS de l\'entreprise de travaux mentionne l\'intervention de l\'organisme de test', 'À marquer « non concerné » hors chantier.', true],
    ['convention', 'Convention de mise à disposition du lieu signée (lieu exact de réalisation des tests)', 'Elle précise la durée, les périodes de mise à disposition exclusive, l\'accord pour les circuits de test, l\'accueil de tiers (candidats, auditeurs), l\'accès et le stationnement des équipements.'],
    ['assurance', 'Conditions d\'assurance du testeur et des salariés de l\'entreprise vérifiées conjointement pendant les tests', null],
    ['autorisation_testeur', 'Portée et validité de l\'autorisation de conduite du testeur vérifiées par l\'entreprise', null],
    ['materiel_client', 'Engin appartenant à l\'entreprise (prêté ou loué) : certificat de conformité remis à chaque mise à disposition, VGP valide vierge ou observations levées, notice d\'instructions présente', 'À marquer « non concerné » si les engins sont ceux de l\'organisme.', true],
  ] },
  { titre: 'Installations pour les candidats', points: [
    ['salle', 'Salle aérée, éclairée, à température de confort, avec tables et chaises pour au moins 7 personnes', null],
    ['eau', 'Eau potable : au moins 3 litres d\'eau fraîche par personne et par jour', null],
    ['vestiaire', 'Local pour changer de vêtements, préchauffé en hiver', null],
    ['sanitaires', 'Sanitaires hommes et femmes séparés, aérés, éclairés et chauffés, avec arrivée d\'eau chaude', null],
    ['zone_attente', 'Zone d\'attente sécurisée pour les stagiaires', null],
  ] },
  { titre: 'Zone d\'évolution', points: [
    ['circuits', 'Circuits d\'évaluation praticables (parcours, obstacles, panneaux de signalisation) et balisage de la zone possible', null],
    ['sol', 'Sol adapté à la circulation et à la stabilisation des engins', null],
    ['coactivite', 'Pas de co-activité ni de circulation de tiers dans la zone pendant les tests (ou organisation prévue)', null],
    ['reseaux', 'Absence de réseaux aériens ou souterrains dans la zone d\'évolution', null],
  ] },
];

const CHARGES_482 = 'Charges : simple (≥ 50 % de la capacité nominale), complexe (≥ 50 %, centre de gravité déporté), longue (≥ 25 %, longueur ≥ 4 m)';
/** Exigences d'annexe 4 par catégorie : surface minimale (m²) + équipements à voir sur place. */
const EXIGENCES_SITE = {
  R482A: {
    A: { surface: 225, lignes: ['Évolutions des 2 engins : 225 m² mini (15 m × 15 m)', 'Unité de transport (camion, benne sur remorque ou motobasculeur) adaptée à la pelle et à la chargeuse', 'Accessoires de levage adaptés aux charges', 'Camion ou remorque porte-engins adapté aux deux engins', CHARGES_482] },
    B1: { surface: 225, lignes: ['Évolutions : 225 m² mini (longueur ≥ 5 × longueur de la pelle)', 'Chargement des matériaux : 225 m² (15 m × 15 m) ; déchargement : 100 m² (10 m × 10 m)', 'Unité de transport adaptée à la pelle', 'Accessoires de levage adaptés', 'Camion ou remorque porte-engins (si option « porte-engins »)', CHARGES_482] },
    B2: { surface: 225, lignes: ['Évolutions : 225 m² mini (15 m × 15 m) adaptées aux épreuves'] },
    B3: { surface: 225, lignes: ['Évolutions : 225 m² mini (longueur ≥ 5 × longueur de la pelle)', 'Chargement 225 m² ; déchargement 100 m²', 'Voie de chemin de fer de longueur ≥ 5 × longueur de la pelle', 'Unité de transport (camion, benne, motobasculeur ou wagon) adaptée à la pelle', 'Camion ou remorque porte-engins (si option)'] },
    C1: { surface: 400, lignes: ['Évolutions : 400 m² mini (longueur ≥ 5 × longueur de l\'engin)', 'Chargement des matériaux : 225 m² ; déchargement : 100 m²', 'Unité de transport adaptée à la chargeuse ou chargeuse-pelleteuse', 'Accessoires de levage adaptés', 'Camion ou remorque porte-engins (si option)', CHARGES_482] },
    C2: { surface: 625, lignes: ['Évolutions : 625 m² mini (longueur ≥ 5 × longueur de l\'engin)', 'Camion ou remorque porte-engins (si option)'] },
    C3: { surface: 625, lignes: ['Évolutions : 625 m² mini (longueur ≥ 5 × longueur de l\'engin)', 'Camion ou remorque porte-engins (si option)'] },
    D: { surface: 400, lignes: ['Évolutions : 400 m² mini (longueur ≥ 5 × longueur de l\'engin)', 'Camion ou remorque porte-engins (si option)'] },
    E: { surface: 400, lignes: ['Circuit de 500 m minimum permettant de monter en vitesse et de garantir les distances de freinage et d\'arrêt', 'Chargement / déchargement des matériaux : 400 m² (20 m × 20 m)', 'Engin de chargement adapté au tombereau', 'Camion ou remorque porte-engins (si option)'] },
    F: { surface: 400, lignes: ['Évolutions : 400 m² mini (longueur ≥ 5 × longueur du chariot)', 'Camion ou remorque pour le chargement des 3 charges simples', 'Camion ou remorque porte-engins (si option)'] },
    G: { surface: null, lignes: ['Conduite hors production : se référer à l\'annexe 4 de la recommandation R.482A'] },
  },
  R485: {
    '1': { surface: 100, lignes: ['Zone d\'évolution : 100 m² mini, sol stabilisé, béton et/ou enrobé', 'Palettier : 2 travées / 2 niveaux (lisses de 0 à 2,10 m mini)', 'Charges palettisées et empilables avec indication de la masse (≥ 50 % de la capacité nominale ; ≥ 25 % pour palettier)', 'Camion ou remorque permettant le chargement par l\'arrière', 'Dispositif de chargement : quai avec dispositif de nivelage ou pont de liaison amovible, OU camion/remorque à hayon élévateur'] },
    '2': { surface: 100, lignes: ['Zone d\'évolution : 100 m² mini, sol stabilisé, béton et/ou enrobé', 'Palettier : 2 travées / 3 niveaux (lisses de 0 à 3,30 m mini)', 'Charges palettisées et empilables avec indication de la masse (≥ 50 % de la capacité nominale ; ≥ 25 % pour palettier)', 'Camion ou remorque permettant le chargement par l\'arrière', 'Dispositif de chargement : quai avec dispositif de nivelage ou pont de liaison amovible, OU camion/remorque à hayon élévateur'] },
  },
  R489: {},   // rempli ci-dessous
  R486A: {},
};
const SURF_489 = { '1A': 200, '1B': 200, '2A': 200, '2B': 200, '3': 200, '4': 300, '5': 200, '6': 200, '7': 200 };
Object.entries(SURF_489).forEach(([c, m2]) => {
  const l = [`Zone d'évolution : ${m2} m² mini, sol stabilisé, béton et/ou enrobé`];
  if (c === '3') l.push('Rampe ou terrain naturel : pente ≥ 8 % (longueur ≥ 2 × longueur hors-tout du chariot) et/ou dévers ≥ 2 % (largeur ≥ 2 × largeur hors-tout)');
  if (c === '1A') l.push('Quai avec dispositif de nivelage');
  if (c !== '7') l.push('Charges palettisées / empilables avec indication de la masse (≥ 50 % de la capacité nominale ; charge masquant la visibilité ≥ 25 %, hauteur ≥ 1,80 m)');
  l.push('Palettier, camion ou remorque / porte-engins : selon la catégorie (annexe 4 de la R.489)');
  EXIGENCES_SITE.R489[c] = { surface: m2, lignes: l };
});
['A', 'B', 'C'].forEach(c => {
  EXIGENCES_SITE.R486A[c] = { surface: 200, lignes: [
    'Zone d\'évolution : 200 m² mini, sol adapté à la stabilisation et à la circulation des 2 PEMP utilisées',
    'Paroi verticale à longer : longueur ≥ 4 m × hauteur ≥ 5 m (selon la catégorie)',
    'Paroi horizontale (sous-face) : 4 m × 3 m minimum, à une hauteur ≥ 5 m (selon la catégorie)',
    'Aire limitée au sol : largeur et longueur ≤ celles de la PEMP + 1 m, hauteur ≥ 1,10 m sur les 2 faces latérales (selon la catégorie)',
    'Espace limité : 2 parois horizontales superposées ≥ 3 m × 3 m, écart ≤ 3,50 m, base à une hauteur ≥ 3 m (selon la catégorie)',
    'Moyens de balisage de la zone d\'intervention',
    'Camion ou remorque porte-engin adapté (si option « porte-engins »)'] };
});

const exigenceCategorie = (ref, cat) => (EXIGENCES_SITE[ref] || {})[cat] || { surface: null, lignes: ['Voir l\'annexe 4 de la recommandation ' + ref] };

/** La visite préalable de la session est-elle conforme ? (toujours vrai pour une session en centre de formation) */
/** Points qui exigent un document : le document se charge (ou se prend en photo) sur place, ou se marque « transmis ultérieurement ». */
const POINTS_AVEC_DOC = ['plan_prevention', 'ppsps', 'convention', 'assurance', 'autorisation_testeur', 'materiel_client'];
const libPointVisite = k => { for (const g of POINTS_VISITE) { const p = g.points.find(x => x[0] === k); if (p) return p[1]; } return k; };
/** Documents manquants (rien de joint, rien de promis) et documents à recevoir (« transmis ultérieurement », bloquant pour la formation). */
function etatDocsVisite(pts, fichiers, extra = {}) {
  const manquants = [], attente = [];
  POINTS_AVEC_DOC.forEach(k => {
    if (pts[k + '_nc'] || !(pts[k] || pts[k + '_plus_tard'])) return;
    if ((fichiers || []).some(x => x.point === k) || (extra[k] || []).length) return;
    (pts[k + '_plus_tard'] ? attente : manquants).push(k);
  });
  return { manquants, attente };
}

/* ===== Charges à prévoir et capacité minimale d'engin : règles administrables (tables visite_regles_engin / visite_types_charge) ===== */
const REGLES_VISITE = { engins: [], types: [] };
async function chargerReglesVisite() {
  try {
    const [a, b] = await Promise.all([sb.from('visite_regles_engin').select('*'), sb.from('visite_types_charge').select('*').eq('actif', true).order('ordre')]);
    REGLES_VISITE.engins = a.data || []; REGLES_VISITE.types = b.data || [];
  } catch (e) { /* règles indisponibles : la visite reste utilisable sans le bloc charges */ }
}
const regleEngin = (r, c) => REGLES_VISITE.engins.find(x => x.referentiel_code === r && x.categorie_code === c) || null;
const typesCharge = (r, c) => REGLES_VISITE.types.filter(x => x.referentiel_code === r && x.categorie_code === c);
const fmtKg = n => Number(n).toLocaleString('fr-FR');
/** Une ligne de charge est conforme si sa masse (et sa hauteur / longueur) atteint le minimum du type, par rapport à la capacité de l'engin. */
function ligneChargeOk(t, l, cap) {
  const kg = Number(l.kg) || 0;
  if (!kg) return false;
  if (t.pct_min != null && !(cap > 0 && kg * 100 >= Number(t.pct_min) * cap)) return false;
  if (t.hauteur_min != null && !(Number(l.h) >= Number(t.hauteur_min))) return false;
  if (t.longueur_min != null && !(Number(l.l) >= Number(t.longueur_min))) return false;
  return true;
}
/** Catégories de la visite dont la capacité réelle (engin livré) n'est pas encore confirmée : bloquant pour la formation. */
const capaciteAConfirmer = points => Object.entries((points || {})._charges || {}).filter(([, st]) => !Number(st.reel)).map(([k]) => k.replace('|', ' '));

async function visitePrealableOk(session = S.session) {
  if (!session || session.lieu_type !== 'client') return true;
  if (!session.visite_id) return false;
  const { data } = await sb.from('visites_prealables').select('conforme').eq('id', session.visite_id).maybeSingle();
  return !!data?.conforme;
}

async function statutVisiteHtml(session) {
  if (session.lieu_type !== 'client') return '';
  const { data } = session.visite_id ? await sb.from('visites_prealables').select('conforme, date_visite, client, points, fichiers').eq('id', session.visite_id).maybeSingle() : { data: null };
  const etat = data?.conforme ? ['ok', 'Repérage conforme' + (data.date_visite ? ' (' + dateFr(data.date_visite) + ')' : '')]
    : data ? (() => { const d = etatDocsVisite(data.points || {}, data.fichiers); const n = d.attente.length + d.manquants.length + capaciteAConfirmer(data.points).length; return n ? ['avertissement', `Repérage fait — ${n} élément(s) à recevoir ou à confirmer (documents, capacité de l'engin) : pratique bloquée`] : ['avertissement', 'Repérage incomplet / non conforme']; })() : ['ko', 'Aucun repérage rattaché — pratique bloquée'];
  return `<span class="etat ${etat[0]}">${esc(etat[1])}</span>`;
}

/** Bouton de la session : ouvre le repérage rattaché, ou propose d'en rattacher / d'en créer un. */
async function ouvrirVisitePrealable() {
  const s = S.session;
  if (s.visite_id) return ouvrirFicheVisite(s.visite_id, true);
  const { data: liste } = await sb.from('visites_prealables').select('id, client, date_visite, adresse_site, conforme').order('date_visite', { ascending: false });
  ouvrirModale('Visite préalable de la session', `
    <p class="aide">Rattache un repérage client déjà réalisé, ou crée-le maintenant.</p>
    <label>Repérage existant <select id="vp-choix"><option value="">— choisir —</option>
      ${(liste || []).map(x => `<option value="${x.id}">${esc(x.client || 'Client ?')} — ${esc(x.adresse_site || '')} (${x.date_visite ? dateFr(x.date_visite) : 'sans date'})${x.conforme ? ' ✔' : ' ⚠'}</option>`).join('')}</select></label>
    <div class="pied-modale"><button type="button" id="vp-nouveau">Nouveau repérage</button>
      <button type="button" class="principal" id="vp-lier">Rattacher</button></div>`);
  $('#vp-nouveau').addEventListener('click', () => { fermerModale(); ouvrirFicheVisite(null, true); });
  $('#vp-lier').addEventListener('click', async () => {
    const id = $('#vp-choix').value; if (!id) return toast('Choisis un repérage', 'erreur');
    await modifierChampSession('visite_id', id, 'repérage client');
    fermerModale(); rendreDetailSession($('#contenu'));
  });
}

/** Repérages clients : liste affichée sur la page Sessions. */
async function rendreReperages(zone) {
  if (!zone) return;
  const { data, error } = await sb.from('visites_prealables').select('*').order('date_visite', { ascending: false });
  if (error) { zone.innerHTML = ''; return; }
  const peut = ['formateur', 'admin'].includes(S.profil?.role);
  const nbKo = (data || []).filter(v => !v.conforme).length;
  const sum = $('#sum-reperages');
  if (sum) sum.innerHTML = !(data || []).length ? '<span class="etat">aucun</span>' : nbKo ? `<span class="etat avertissement">${data.length} dont ${nbKo} à compléter</span>` : `<span class="etat ok">${data.length} conforme${data.length > 1 ? 's' : ''}</span>`;
  zone.innerHTML = `<div class="carte">${peut ? '<div class="barre-actions"><span></span><button class="principal" onclick="ouvrirFicheVisite(null,false)">+ Nouveau repérage</button></div>' : ''}
    ${(data || []).length ? `<table class="table"><thead><tr><th>Client</th><th>Site</th><th>Date</th><th>Catégories</th><th>État</th><th></th></tr></thead><tbody>
      ${data.map(v => `<tr><td>${esc(v.client) || '—'}</td><td>${esc(v.adresse_site) || '—'}</td><td>${v.date_visite ? dateFr(v.date_visite) : '—'}</td>
        <td>${(v.categories || []).map(c => esc(c.referentiel_code + ' ' + c.categorie_code)).join(', ') || '—'}</td>
        <td><span class="etat ${v.conforme ? 'ok' : 'avertissement'}">${v.conforme ? 'Conforme' : (() => { const d = etatDocsVisite(v.points || {}, v.fichiers); const nc = d.attente.length + capaciteAConfirmer(v.points).length; return nc ? 'À recevoir / confirmer (' + nc + ')' : 'Non conforme / incomplet'; })()}</span></td>
        <td><button class="lien" onclick="ouvrirFicheVisite('${v.id}',false)">Ouvrir</button></td></tr>`).join('')}</tbody></table>`
      : '<p class="aide">Aucun repérage. Fais-en un avant de proposer des tests chez un client : il sera ensuite rattachable à la session.</p>'}</div>`;
}

/** Fiche de repérage (id = null : nouveau). pourSession : rattache le repérage à la session courante à l'enregistrement. */
async function ouvrirFicheVisite(id, pourSession) {
  const s = pourSession ? S.session : null;
  await chargerReglesVisite();
  const { data: v } = id ? await sb.from('visites_prealables').select('*').eq('id', id).maybeSingle() : { data: null };
  let sessCats = [];
  if (s && !v) sessCats = ((await sb.from('session_categories').select('referentiel_code, categorie_code').eq('session_id', s.id)).data) || [];
  const visite = v || { client: s?.entreprise || '', points: {}, surfaces: {}, fichiers: [], categories: sessCats, date_visite: new Date().toISOString().slice(0, 10), adresse_site: '', contact_client: '', observations: '' };
  const pts = { ...(visite.points || {}) }, surf = { ...(visite.surfaces || {}) };
  const fermees = new Set(), manuel = new Set();   // sections repliées / sections dont l'utilisateur a lui-même ouvert ou fermé (on n'y touche plus)
  const chg = JSON.parse(JSON.stringify(pts._charges || {}));   // état des charges : { 'R489|1A': { prev, reel, lignes: [{ code, nb, kg, h, l }] } }
  let cats = [...(visite.categories || [])];
  const peutEcrire = ['formateur', 'admin'].includes(S.profil?.role) && !(s && s.statut === 'cloturee');
  const dis = peutEcrire ? '' : 'disabled';
  const libCat = (r, c) => (S.referentiel.categories.find(x => x.referentiel_code === r && x.code === c) || {}).libelle || '';
  const estCoche = (r, c) => cats.some(x => x.referentiel_code === r && x.categorie_code === c);

  const ligne = (cle, libelle, aide, nc) => `<div class="adeq-ligne ${pts[cle] || pts[cle + '_nc'] ? 'ok' : pts[cle + '_plus_tard'] ? 'attente' : ''}">
      <label><input type="checkbox" data-p="${esc(cle)}" ${pts[cle] ? 'checked' : ''} ${dis}> <span>${esc(libelle)}</span></label>
      ${nc ? `<label class="case"><input type="checkbox" data-p="${esc(cle)}_nc" ${pts[cle + '_nc'] ? 'checked' : ''} ${dis}> non concerné</label>` : ''}
      ${aide ? `<div class="aide">${esc(aide)}</div>` : ''}
      ${POINTS_AVEC_DOC.includes(cle) ? `<div class="vp-doc">
        ${(visite.fichiers || []).filter(x => x.point === cle).map(x => `<a href="${esc(x.lien)}" target="_blank" rel="noopener">📎 ${esc(x.nom || 'document')}</a>`).join(' ')}
        ${peutEcrire ? `<button type="button" data-doc-add="${esc(cle)}" data-mode="file">📎 Charger un document</button> <button type="button" data-doc-add="${esc(cle)}" data-mode="photo">📷 Prendre en photo</button>
        <label class="case"><input type="checkbox" data-pt="${esc(cle)}" ${pts[cle + '_plus_tard'] ? 'checked' : ''}> Document transmis ultérieurement</label>` : ''}
        <span class="aide" data-doc-liste="${esc(cle)}"></span></div>` : ''}</div>`;
  const stCharge = (cle, r, c) => {
    if (!chg[cle]) { const reg = regleEngin(r, c); chg[cle] = { prev: reg && reg.capacite_min_kg ? Math.ceil(Number(reg.capacite_min_kg)) : '', reel: '', lignes: typesCharge(r, c).map(t => ({ code: t.code, nb: t.nb_requis, kg: '', h: '', l: '' })) }; }
    return chg[cle];
  };
  const typesChargeHtml = (cle, r, c) => {
    const s = stCharge(cle, r, c);
    return typesCharge(r, c).map(t => {
      const exig = [t.pct_min != null ? `≥ ${t.pct_min} % de la capacité` : 'masse à indiquer', t.hauteur_min != null ? `hauteur ≥ ${String(t.hauteur_min).replace('.', ',')} m` : '', t.longueur_min != null ? `longueur ≥ ${String(t.longueur_min).replace('.', ',')} m` : '', `${t.nb_requis} charge(s) exigée(s)`].filter(Boolean).join(' · ');
      const lignes = s.lignes.map((l, i) => l.code !== t.code ? '' : `<div class="vp-ch" data-i="${i}">
          <span class="st"><button type="button" data-cn="-" data-cle="${esc(cle)}" data-i="${i}" ${dis} aria-label="Moins">−</button><b>${Number(l.nb) || 1}</b><button type="button" data-cn="+" data-cle="${esc(cle)}" data-i="${i}" ${dis} aria-label="Plus">+</button></span>
          <label>× masse (kg) <input type="number" min="0" step="any" data-cl="kg" data-cle="${esc(cle)}" data-i="${i}" value="${esc(l.kg)}" ${dis}></label>
          ${t.hauteur_min != null ? `<label>hauteur (m) <input type="number" min="0" step="any" data-cl="h" data-cle="${esc(cle)}" data-i="${i}" value="${esc(l.h)}" ${dis}></label>` : ''}
          ${t.longueur_min != null ? `<label>longueur (m) <input type="number" min="0" step="any" data-cl="l" data-cle="${esc(cle)}" data-i="${i}" value="${esc(l.l)}" ${dis}></label>` : ''}
          ${peutEcrire ? `<button type="button" data-ccalc="${i}" data-cle="${esc(cle)}" title="Calculer la masse à partir des dimensions">🧮 Calculer</button>` : ''}
          <span class="bd" data-res="${esc(cle)}|${i}"></span>
          ${l.note ? `<span class="aide" style="flex-basis:100%">${esc(l.note)}</span>` : ''}
          ${peutEcrire && s.lignes.filter(x => x.code === t.code).length > 1 ? `<button type="button" data-cx="${i}" data-cle="${esc(cle)}" aria-label="Supprimer la ligne">✕</button>` : ''}</div>`).join('');
      return `<div class="vp-type"><div class="vp-type-t"><b>${esc(t.libelle)}</b> <span class="aide">${esc(exig)}</span> <span class="bd" data-cpt="${esc(cle)}|${esc(t.code)}"></span></div>
        <div class="aide" data-cmin="${esc(cle)}|${esc(t.code)}"></div>${lignes}
        ${peutEcrire ? `<div class="vp-doc"><button type="button" data-ca="${esc(t.code)}" data-cle="${esc(cle)}">+ Ajouter une ligne</button>
          <button type="button" data-cph="${esc(cle)}|${esc(t.code)}" data-mode="photo">📷 Photo des charges</button><span class="aide" data-cph-etat="${esc(cle)}|${esc(t.code)}"></span></div>` : ''}</div>`;
    }).join('');
  };
  const chargesHtml = (cle, r, c) => {
    const types = typesCharge(r, c); if (!types.length) return '';
    const reg = regleEngin(r, c), s = stCharge(cle, r, c), lib = (reg && reg.libelle_capacite) || 'Capacité nominale';
    return `<div class="vp-charges"><h5 class="titre-theme">Charges à prévoir (annexe 4) ${peutEcrire ? '<button type="button" data-ccalc="libre" data-cle="' + esc(cle) + '">🧮 Calculateur de masse</button>' : ''}</h5>
      ${reg && reg.note ? `<p class="aide">Engin attendu : ${esc(reg.note)}.</p>` : ''}
      <div class="vp-cap">
        <label>${esc(lib)} prévisible (kg) <input type="number" min="0" step="any" data-cc="prev" data-cle="${esc(cle)}" value="${esc(s.prev)}" ${dis}></label>
        <label>${esc(lib)} réelle, à la livraison de l'engin (kg) <input type="number" min="0" step="any" data-cc="reel" data-cle="${esc(cle)}" value="${esc(s.reel)}" placeholder="vide tant que l'engin n'est pas connu" ${dis}></label>
        <div class="full"><span class="bd" data-cap-etat="${esc(cle)}"></span> <span class="aide" data-cap-aide="${esc(cle)}"></span></div></div>
      <div data-chg-types="${esc(cle)}">${typesChargeHtml(cle, r, c)}</div></div>`;
  };
  const blocCategories = () => cats.map(c => {
    const ex = exigenceCategorie(c.referentiel_code, c.categorie_code), cle = c.referentiel_code + '|' + c.categorie_code;
    return `<details class="vp-sec" data-sec="cat:${esc(cle)}" ${fermees.has('cat:' + cle) ? '' : 'open'}><summary><b>${esc(c.referentiel_code)} ${esc(c.categorie_code)}</b> <span class="aide">${esc(libCat(c.referentiel_code, c.categorie_code))}</span> <span class="bd" data-sec-etat></span></summary>
      ${ex.surface ? `<label>Surface de la zone d'évolution relevée (m²) — minimum ${ex.surface} m² <input type="number" step="1" min="0" data-surf="${esc(cle)}" value="${esc(surf[cle] ?? '')}" ${dis} style="width:120px">
        <span class="aide" data-surf-etat="${esc(cle)}"></span></label>` : ''}
      ${ex.lignes.map((l, i) => ligne('cat:' + cle + ':' + i, l, null, false)).join('')}
      ${chargesHtml(cle, c.referentiel_code, c.categorie_code)}</details>`; }).join('') || '<p class="aide">Coche au moins une catégorie visée.</p>';

  ouvrirModale(s ? `Visite préalable — ${s.nom}` : 'Repérage client', `
    <form id="form-visite" class="formulaire">
      <p class="aide">Tests chez le client : le repérage vérifie que le site réunit les exigences de l'annexe 4 de la recommandation (installations, zone d'évolution, matériels) et que la prévention est organisée. Il peut être fait avant toute session ; l'évaluation pratique d'une session intra reste bloquée tant que le repérage rattaché n'est pas conforme. Les pièces sont archivées sur le Drive.</p>
      <div class="grille-2">
        <label>Client / entreprise <input name="client" value="${esc(visite.client || '')}" ${dis} required></label>
        <label>Date de la visite <input type="date" name="date_visite" value="${esc(visite.date_visite || '')}" ${dis}></label>
        <label>Personne rencontrée (nom, fonction) <input name="contact_client" value="${esc(visite.contact_client || '')}" ${dis}></label>
        <label>Adresse exacte du site des tests <input name="adresse_site" value="${esc(visite.adresse_site || '')}" ${dis}></label></div>
      <h4 class="titre-theme">Catégories envisagées</h4>
      <div id="vp-cats">${(S.referentiel.referentiels || []).map(r => `<div><b>${esc(r.code)}</b> ${S.referentiel.categories.filter(c => c.referentiel_code === r.code).map(c =>
        `<label class="case"><input type="checkbox" data-cat="${esc(r.code)}|${esc(c.code)}" ${estCoche(r.code, c.code) ? 'checked' : ''} ${dis}> ${esc(c.code)}</label>`).join(' ')}</div>`).join('')}</div>
      ${POINTS_VISITE.map((g, gi) => `<details class="vp-sec" data-sec="g${gi}" open><summary><b>${esc(g.titre)}</b> <span class="bd" data-sec-etat></span></summary>${g.points.map(([k, l, a, nc]) => ligne(k, l, a, nc)).join('')}</details>`).join('')}
      <h4 class="titre-theme">Exigences par catégorie visée (annexe 4)</h4>
      <div id="vp-exig">${blocCategories()}</div>
      <h4 class="titre-theme">Pièces justificatives (Drive)</h4>
      <p class="aide">Plan de prévention signé, convention de mise à disposition, plan de situation, photos de la zone et des moyens. ${(visite.fichiers || []).length ? `<b>${visite.fichiers.length} fichier(s) déjà enregistré(s).</b>` : ''}</p>
      ${(visite.fichiers || []).map((f, i) => `<a href="${esc(f.lien)}" target="_blank" rel="noopener">📎 ${esc(f.nom || 'pièce ' + (i + 1))}</a>`).join(' ')}
      ${peutEcrire ? '<label>Ajouter des pièces (photos ou PDF) <input type="file" name="pieces" accept="image/*,application/pdf" multiple></label>' : ''}
      <label>Observations, non-conformités et actions correctives <input name="observations" value="${esc(visite.observations || '')}" ${dis}></label>
      <h4 class="titre-theme">Documents à signer avec le client</h4>
      <p class="aide">Générés à partir de ce qui est saisi ci-dessus (même sans enregistrer). À imprimer, signer par les deux parties puis scanner dans « Pièces justificatives » ou « Charger un document ». Le plan de prévention est préchargé selon les catégories (EU/EE modifiables) ; si le client a son propre modèle, scanne-le.</p>
      <div class="vp-doc"><button type="button" id="vp-conv">📄 Convention de mise à disposition</button> <button type="button" id="vp-cr">📋 Compte-rendu de visite</button> <button type="button" id="vp-pdp">🦺 Plan de prévention + inspection commune</button></div>
      <p id="bilan-visite" class="aide"></p>
      ${peutEcrire ? `<div class="pied-modale"><button type="button" onclick="fermerModale()">Fermer</button>
        <button type="submit" class="principal">Enregistrer</button></div>` : ''}
    </form>`);

  const f = $('#form-visite');
  const visiteCourante = () => ({ ...visite, client: f.client.value.trim(), date_visite: f.date_visite.value, contact_client: f.contact_client.value.trim(), adresse_site: f.adresse_site.value.trim(), categories: cats, points: { ...pts, _charges: chg }, surfaces: surf, observations: f.observations.value.trim(), conforme: false });
  $('#vp-conv').addEventListener('click', () => conventionVisiteDialogue(visiteCourante()));
  $('#vp-pdp').addEventListener('click', () => planPreventionDialogue(visiteCourante(), l => { pts._pdp = l; toast('Plan de prévention généré. Enregistre la visite : le testeur retrouvera ses mesures dans l\'examen d\'adéquation.'); }));
  $('#vp-cr').addEventListener('click', () => dialogueSignaturesCr(visiteCourante()));
  const attente = {};   // fichiers choisis ou photographiés, envoyés à l'enregistrement : point -> File[]
  const evaluer = () => {
    const manques = []; let tot = 0;
    POINTS_VISITE.forEach(g => g.points.forEach(([k, l]) => { tot++; if (!pts[k] && !pts[k + '_nc'] && !pts[k + '_plus_tard']) manques.push(l); }));
    tot++; if (!cats.length) manques.push('Au moins une catégorie visée');
    cats.forEach(c => {
      const ex = exigenceCategorie(c.referentiel_code, c.categorie_code), cle = c.referentiel_code + '|' + c.categorie_code;
      if (ex.surface) {
        tot++; const m = Number(surf[cle]);
        const etat = $(`[data-surf-etat="${cle}"]`, f);
        if (etat) etat.textContent = surf[cle] === undefined || surf[cle] === '' ? '' : (m >= ex.surface ? ' ✔ suffisante' : ' ⚠ insuffisante');
        if (!(m >= ex.surface)) manques.push(`Surface ${cle} (≥ ${ex.surface} m²)`);
      }
      ex.lignes.forEach((l, i) => { tot++; if (!pts['cat:' + cle + ':' + i]) manques.push(`${cle} : ${l}`); });
    });
    const ch = evalCharges(); tot += ch.tot; manques.push(...ch.manques);
    tot++; if (!f.contact_client.value.trim()) manques.push('Personne rencontrée chez le client');
    const dd = etatDocsVisite(pts, visite.fichiers, attente), ch2 = evalCharges(), lib = l => l.map(libPointVisite).map(x => x.split(' : ')[0].slice(0, 60)).join(' ; ');
    $('#bilan-visite').className = 'bilan-visite ' + (manques.length || dd.manquants.length || dd.attente.length || ch2.attenteCap.length ? 'ko' : 'ok');
    $('#bilan-visite').innerHTML = `<b>${tot - manques.length} / ${tot} validés</b>${manques.length ? ` — ⚠ ${manques.length} point(s) restent à valider.` : ' — ✔ tous les points sont validés.'}`
      + (dd.manquants.length ? `<br>📎 Document à joindre, ou à cocher « transmis ultérieurement » : ${esc(lib(dd.manquants))}` : '')
      + (dd.attente.length ? `<br>⏳ ${dd.attente.length} document(s) à recevoir (${esc(lib(dd.attente))}) : l'inspection peut se terminer, mais <b>la formation reste bloquée</b> tant qu'ils ne sont pas joints.` : '')
      + (ch2.attenteCap.length ? `<br>⚖ Capacité réelle de l'engin à confirmer à la livraison (${esc(ch2.attenteCap.join(' ; '))}) : <b>la formation reste bloquée</b> jusque-là.` : '')
      + (!manques.length && !dd.manquants.length && !dd.attente.length && !ch2.attenteCap.length ? '<br>✔ le site pourra être déclaré conforme à l’enregistrement.' : '');
    majSections(false);
    return manques.length === 0 && !dd.manquants.length && !dd.attente.length && !ch2.attenteCap.length;
  };
  function evalCharges() {
    const manques = [], attenteCap = []; let tot = 0;
    cats.forEach(c => {
      const types = typesCharge(c.referentiel_code, c.categorie_code); if (!types.length) return;
      const cle = c.referentiel_code + '|' + c.categorie_code, st = chg[cle]; if (!st) return;
      const reg = regleEngin(c.referentiel_code, c.categorie_code), cap = Number(st.reel) || Number(st.prev) || 0;
      tot++;
      if (!cap) manques.push(`${cle} : capacité nominale prévisible à renseigner`);
      else if (reg && reg.capacite_min_kg != null && cap < Number(reg.capacite_min_kg)) manques.push(`${cle} : capacité ${fmtKg(cap)} kg inférieure au minimum (${fmtKg(reg.capacite_min_kg)} kg) : engin non représentatif`);
      else if (reg && reg.capacite_max_kg != null && cap > Number(reg.capacite_max_kg)) manques.push(`${cle} : capacité ${fmtKg(cap)} kg supérieure au maximum de la catégorie (${fmtKg(reg.capacite_max_kg)} kg)`);
      if (!Number(st.reel)) attenteCap.push(c.referentiel_code + ' ' + c.categorie_code);
      types.forEach(t => {
        tot++;
        const n = st.lignes.filter(l => l.code === t.code && ligneChargeOk(t, l, cap)).reduce((a, l) => a + (Number(l.nb) || 0), 0);
        if (n < t.nb_requis) manques.push(`${cle} : ${t.libelle} (${n}/${t.nb_requis})`);
      });
    });
    return { manques, attenteCap, tot };
  }
  /** Met à jour badges, compteurs et masses minimales d'une catégorie sans reconstruire les champs en cours de saisie. */
  const majCharges = cle => {
    const [r, c] = cle.split('|'), st = chg[cle], types = typesCharge(r, c); if (!st || !types.length) return;
    const reg = regleEngin(r, c), cap = Number(st.reel) || Number(st.prev) || 0, set = (sel, txt, cls) => { const e = f.querySelector(sel); if (e) { e.textContent = txt; if (cls !== undefined) e.className = 'bd ' + cls; } };
    let capOk = cap > 0, aide = '';
    if (!cap) aide = 'Renseigne la capacité prévisible pour calculer les minimums.';
    else if (reg && reg.capacite_min_kg != null && cap < Number(reg.capacite_min_kg)) { capOk = false; aide = `Inférieure au minimum de la catégorie (${fmtKg(reg.capacite_min_kg)} kg) : engin non représentatif.`; }
    else if (reg && reg.capacite_max_kg != null && cap > Number(reg.capacite_max_kg)) { capOk = false; aide = `Supérieure au maximum de la catégorie (${fmtKg(reg.capacite_max_kg)} kg).`; }
    else if (Number(st.reel)) aide = Number(st.reel) === Number(st.prev) ? 'Conforme à la prévision.' : 'Le calcul est refait sur la capacité réelle.';
    else aide = 'À confirmer à la livraison de l\'engin : ça relance le calcul.';
    set(`[data-cap-etat="${cle}"]`, !capOk ? '✗ Capacité à corriger' : Number(st.reel) ? `Capacité réelle confirmée : ${fmtKg(st.reel)} kg` : 'Calcul sur la capacité prévisible', !capOk ? 'ko' : Number(st.reel) ? 'ok' : 'wa');
    set(`[data-cap-aide="${cle}"]`, aide);
    types.forEach(t => {
      const lignes = st.lignes.map((l, i) => [l, i]).filter(([l]) => l.code === t.code);
      let n = 0;
      lignes.forEach(([l, i]) => { const ok = ligneChargeOk(t, l, cap), pc = cap && Number(l.kg) ? Math.round(1000 * Number(l.kg) / cap) / 10 : 0; if (ok) n += Number(l.nb) || 0;
        set(`[data-res="${cle}|${i}"]`, t.pct_min != null ? `${fmtKg(pc)} % ${ok ? '✓' : '✗'}` : (ok ? '✓' : '✗'), ok ? 'ok' : 'ko'); });
      set(`[data-cpt="${cle}|${t.code}"]`, `${n} / ${t.nb_requis}`, n >= t.nb_requis ? 'ok' : 'ko');
      set(`[data-cmin="${cle}|${t.code}"]`, t.pct_min != null && cap ? `Masse minimale à prévoir par charge : ${fmtKg(Math.ceil(cap * Number(t.pct_min) / 100))} kg (${t.pct_min} % de ${fmtKg(cap)} kg)` : '');
      const nbPh = (visite.fichiers || []).filter(x => x.point === `ch|${cle}|${t.code}`).length + (attente[`ch|${cle}|${t.code}`] || []).length;
      set(`[data-cph-etat="${cle}|${t.code}"]`, nbPh ? `${nbPh} photo(s)` : '');
    });
  };
  const majToutCharges = () => cats.forEach(c => majCharges(c.referentiel_code + '|' + c.categorie_code));
  const rendreTypes = cle => { const [r, c] = cle.split('|'), z = f.querySelector(`[data-chg-types="${cle}"]`); if (z) z.innerHTML = typesChargeHtml(cle, r, c); majCharges(cle); evaluer(); };
  f.addEventListener('input', e => {
    const t = e.target, cle = t.dataset.cle; if (!cle || !chg[cle]) return;
    if (t.dataset.cc) chg[cle][t.dataset.cc] = t.value;
    else if (t.dataset.cl) chg[cle].lignes[Number(t.dataset.i)][t.dataset.cl] = t.value;
    else return;
    majCharges(cle); evaluer();
  });
  f.addEventListener('click', e => {
    const b = e.target.closest('[data-cn],[data-cx],[data-ca],[data-cph],[data-ccalc]'); if (!b) return;
    const cle = b.dataset.cle || (b.dataset.cph || '').split('|').slice(0, 2).join('|');
    if (b.dataset.ccalc) {
      if (b.dataset.ccalc === 'libre') return ouvrirCalculCharge({ titre: 'Calculateur de masse' });
      const i = Number(b.dataset.ccalc), l = chg[cle].lignes[i], t = typesCharge(...cle.split('|')).find(x => x.code === l.code) || {};
      return ouvrirCalculCharge({ titre: `Calculer les masses — ${t.libelle || ''}`, type: t, cap: Number(chg[cle].reel) || Number(chg[cle].prev) || 0, onUse: res => {
        // 1re charge : remplace la ligne courante ; les suivantes créent de nouvelles lignes du même type.
        const lignes = res.map(r => ({ code: l.code, nb: r.nb, kg: r.kg, h: t.hauteur_min != null && r.h != null ? r.h : '', l: t.longueur_min != null && r.l != null ? r.l : '', note: r.note }));
        chg[cle].lignes.splice(i, 1, ...lignes); rendreTypes(cle); } });
    }
    if (b.dataset.cn) { const l = chg[cle].lignes[Number(b.dataset.i)]; l.nb = Math.max(1, (Number(l.nb) || 1) + (b.dataset.cn === '+' ? 1 : -1)); rendreTypes(cle); }
    else if (b.dataset.cx) { chg[cle].lignes.splice(Number(b.dataset.cx), 1); rendreTypes(cle); }
    else if (b.dataset.ca) { chg[cle].lignes.push({ code: b.dataset.ca, nb: 1, kg: '', h: '', l: '' }); rendreTypes(cle); }
    else if (b.dataset.cph) {
      const k = 'ch|' + b.dataset.cph, inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.multiple = true; inp.setAttribute('capture', 'environment');
      inp.addEventListener('change', () => { (attente[k] = attente[k] || []).push(...inp.files); majCharges(cle); });
      inp.click();
    }
  });
  const sectionManques = key => {
    if (key[0] === 'g') {
      const g = POINTS_VISITE[Number(key.slice(1))], dd = etatDocsVisite(pts, visite.fichiers, attente);
      return g.points.filter(([k]) => (!pts[k] && !pts[k + '_nc'] && !pts[k + '_plus_tard']) || dd.manquants.includes(k)).length;
    }
    const cle = key.slice(4), [r, c] = cle.split('|'), ex = exigenceCategorie(r, c); let n = 0;
    if (ex.surface && !(Number(surf[cle]) >= ex.surface)) n++;
    ex.lignes.forEach((l, i) => { if (!pts['cat:' + cle + ':' + i]) n++; });
    return n + evalCharges().manques.filter(m => m.startsWith(cle + ' :')).length;
  };
  /** Badge « n à renseigner » / « ✔ renseigné » sur chaque section ; une section complète se replie (sauf si l'utilisateur y a touché ou y saisit). */
  const majSections = immediat => $$('details.vp-sec', f).forEach(d => {
    const key = d.dataset.sec, n = sectionManques(key), b = d.querySelector('[data-sec-etat]');
    if (b) { b.className = 'bd ' + (n ? 'wa' : 'ok'); b.textContent = n ? `${n} à renseigner` : '✔ renseigné'; }
    clearTimeout(d._t);
    if (!n && d.open && !manuel.has(key)) {
      const replier = () => { if (d.open && !d.contains(document.activeElement) && !sectionManques(key)) d.open = false; };
      if (immediat) replier(); else d._t = setTimeout(replier, 1200);
    }
  });
  f.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.sec) { if (d.open) fermees.delete(d.dataset.sec); else fermees.add(d.dataset.sec); } }, true);
  f.addEventListener('click', e => { const sm = e.target.closest('summary'); if (sm && sm.parentElement.dataset.sec) manuel.add(sm.parentElement.dataset.sec); });
  const brancher = zone => {
    $$('[data-p]', zone).forEach(i => i.addEventListener('change', () => { pts[i.dataset.p] = i.checked; i.closest('.adeq-ligne')?.classList.toggle('ok', i.checked); evaluer(); }));
    $$('[data-surf]', zone).forEach(i => i.addEventListener('input', () => { surf[i.dataset.surf] = i.value; evaluer(); }));
  };
  brancher(f);
  $$('[data-cat]', f).forEach(i => i.addEventListener('change', () => {
    const [r, c] = i.dataset.cat.split('|');
    cats = cats.filter(x => !(x.referentiel_code === r && x.categorie_code === c));
    if (i.checked) cats.push({ referentiel_code: r, categorie_code: c });
    $('#vp-exig').innerHTML = blocCategories(); brancher($('#vp-exig')); majToutCharges(); evaluer();
  }));
  const majDoc = k => { const z = $(`[data-doc-liste="${k}"]`, f), n = (attente[k] || []).length; if (z) z.textContent = n ? `${n} fichier(s) prêt(s) à l'envoi : ${attente[k].map(x => x.name).join(', ')}` : ''; };
  $$('[data-doc-add]', f).forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.docAdd, inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.multiple = true; if (b.dataset.mode === 'photo') inp.setAttribute('capture', 'environment');
    inp.addEventListener('change', () => { (attente[k] = attente[k] || []).push(...inp.files); majDoc(k); evaluer(); });
    inp.click(); }));
  $$('[data-pt]', f).forEach(i => i.addEventListener('change', () => {
    pts[i.dataset.pt + '_plus_tard'] = i.checked; const l = i.closest('.adeq-ligne'); if (l && !pts[i.dataset.pt]) l.classList.toggle('attente', i.checked); evaluer(); }));
  majToutCharges();
  f.pieces?.addEventListener('change', evaluer); f.contact_client.addEventListener('input', evaluer);
  evaluer(); majSections(true);

  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    const conforme = evaluer();
    try {
      let fichiers = visite.fichiers || [];
      if (f.pieces?.files?.length) {
        $('#bilan-visite').textContent = 'Envoi des pièces sur le Drive…';
        fichiers = fichiers.concat(await envoyerPhotosSurDrive(f.pieces, ['Repérages clients', f.client.value.trim() || 'Client'], 'visite'));
      }
      for (const [k, fs] of Object.entries(attente)) {
        if (!fs.length) continue;
        $('#bilan-visite').textContent = 'Envoi des documents sur le Drive…';
        const refs = await envoyerPhotosSurDrive({ files: fs }, ['Repérages clients', f.client.value.trim() || 'Client'], 'visite_' + k);
        fichiers = fichiers.concat(refs.map(r => ({ ...r, point: k })));
      }
      Object.keys(chg).forEach(k => { if (!cats.some(c => c.referentiel_code + '|' + c.categorie_code === k)) delete chg[k]; });
      pts._charges = chg;
      const ligneBase = {
        client: f.client.value.trim() || null, date_visite: f.date_visite.value || null, visiteur_id: S.profil.id,
        contact_client: f.contact_client.value.trim() || null, adresse_site: f.adresse_site.value.trim() || null, categories: cats,
        points: pts, surfaces: surf, observations: f.observations.value.trim() || null, conforme, fichiers, updated_at: new Date().toISOString() };
      const rep = id ? await sb.from('visites_prealables').update(ligneBase).eq('id', id).select('id').single()
                     : await sb.from('visites_prealables').insert(ligneBase).select('id').single();
      if (rep.error) throw rep.error;
      if (s && s.visite_id !== rep.data.id) await modifierChampSession('visite_id', rep.data.id, 'repérage client');
      toast(conforme ? 'Repérage enregistré : site conforme' : etatDocsVisite(pts, fichiers).attente.length ? 'Repérage enregistré : documents à recevoir — formation bloquée jusque-là' : 'Repérage enregistré : site NON conforme pour l’instant', conforme ? undefined : 'erreur', 6000);
      fermerModale();
      if (s) rendreDetailSession($('#contenu')); else rendreReperages($('#reperages'));
    } catch (e) { erreurSupabase('Enregistrement du repérage', e); }
  });
}

async function changerLieuSession(valeur) {
  const centre = valeur === 'client' ? null : (S.referentiel.centres || []).find(c => c.id === Number(valeur));
  const maj = valeur === 'client' ? { lieu_type: 'client', lieu: 'Chez le client (intra)', en_cdt: false }
    : { lieu_type: 'centre', lieu: centre ? centre.nom : null, centre_examen_id: Number(valeur), en_cdt: true };
  const { error } = await sb.from('sessions_formation').update(maj).eq('id', S.session.id);
  if (error) return erreurSupabase('Modification du lieu', error);
  Object.assign(S.session, maj);
  toast(valeur === 'client' ? 'Intra : un repérage client conforme est obligatoire avant la pratique' : 'Session en centre de formation');
  rendreDetailSession($('#contenu'));
}
