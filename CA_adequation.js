/* =====================================================================
   CA_adequation.js — Examen d'adéquation (testeur), une fois par session
   et par engin. Les points ci-dessous sont ceux que le testeur vérifie
   avant de démarrer les épreuves ; le bouton TEST de l'évaluation
   pratique reste bloqué tant que l'examen n'est pas conforme.
   ===================================================================== */

const GROUPES_ADEQUATION = [
  { titre: 'Points à vérifier par le testeur', points: [
    ['attestation_formation', 'Attestation de formation', 'Chaque candidat doit présenter une attestation de formation (établie par l\'employeur ou un organisme de formation).'],
    ['aire_evolution', 'Une aire d\'évolution et les moyens permettant la réalisation du test', 'Zone balisée, sol adapté, dégagements suffisants, moyens de manutention nécessaires aux épreuves.'],
    ['rapport_vgp', 'Rapport de vérification en cours de validité (VGP)', 'Dernier rapport de vérification générale périodique, sans observation ni restriction d\'usage. Engin hors VGP : contrôle annuel de conservation.'],
    ['conformite', 'Certificat ou déclaration de conformité — en conserver une copie', 'Déclaration CE ou certificat de conformité de l\'engin. Une copie est conservée dans le dossier de la session.'],
    ['notice', 'Notice d\'utilisation du constructeur écrite en français', null],
    ['controles_essais', 'Contrôles visuels et essais de l\'engin par le testeur', 'Vérification visuelle, fonctionnement des commandes et des dispositifs de sécurité.'],
  ]},
  { titre: 'Conditions de réalisation du test', points: [
    ['climat', 'Éléments climatiques', null], ['environnement', 'Environnement', null], ['coactivite', 'Co-activité', null],
    ['reseaux', 'Non présence de réseaux aériens ou souterrains', null], ['terrain', 'Nature du terrain adapté à l\'équipement', null],
    ['apparaux', 'Apparaux mis à disposition adaptés à l\'opération à réaliser', null],
  ]},
  { titre: 'Le stagiaire doit être protégé par', points: [
    ['epi', 'E.P.I. correspondant à la situation', null], ['zone_attente', 'Zone d\'attente sécurisée', null],
  ]},
];
const TOUS_POINTS_ADEQUATION = GROUPES_ADEQUATION.flatMap(g => g.points.map(p => p[0]));
/** Groupe(s) propres à la session en cours (mesures du plan de prévention du site client) : lu aussi par la fiche de non-conformité. */
let ADEQ_EXTRA = [];
/** Mesures du plan de prévention à contrôler le jour du test (session chez le client dont la visite contient un plan de prévention généré). */
async function groupePlanPrevention() {
  try {
    if (!S.session || S.session.lieu_type !== 'client' || !S.session.visite_id) return [];
    const { data } = await sb.from('visites_prealables').select('points').eq('id', S.session.visite_id).maybeSingle();
    const l = data && data.points && data.points._pdp; if (!l) return [];
    const pts = [];
    (l.phases || []).forEach((r, i) => r.t && !r.nc && pts.push(['pdp_ph' + i, `[${r.q}] ${r.t}`, null]));
    (l.instr || []).forEach((r, i) => r.t && !r.nc && pts.push(['pdp_in' + i, `[${r.q}] ${r.t}`, null]));
    return pts.length ? [{ titre: 'Plan de prévention du site — mesures à vérifier le jour du test (EU = client, EE = BFS)', points: pts }] : [];
  } catch (e) { return []; }   // plan indisponible : l'examen reste utilisable avec les points de base
}

/** Dessine la check-list d'adéquation dans `cible`. onFini() est appelé après enregistrement. */
async function rendreAdequation(cible, sessionId, engin, existante, onFini) {
  const pts = { ...(existante?.points || {}) };
  const nc = { ...(existante?.non_conformite || {}) };
  let enBloc = !!existante?.saisie_en_bloc, observation = existante?.observation || '';
  const libelle = [engin.designation, engin.marque, engin.modele].filter(Boolean).join(' ');
  ADEQ_EXTRA = await groupePlanPrevention();
  const groupes = [...GROUPES_ADEQUATION, ...ADEQ_EXTRA], tous = groupes.flatMap(g => g.points.map(p => p[0]));
  function dessiner() {
    const manque = tous.filter(k => !pts[k]);
    cible.innerHTML = `
      <section class="adeq">
        <h3>Examen d'adéquation — ${esc(libelle)} <span class="aide">(${esc(engin.numero_serie || '')})</span></h3>
        ${groupes.map(g => `<h4 class="titre-theme">${esc(g.titre)}</h4>
          ${g.points.map(([k, lib, aide]) => `<div class="adeq-ligne ${pts[k] ? 'ok' : ''}">
            <label><input type="checkbox" data-k="${k}" ${pts[k] ? 'checked' : ''}> <span>${esc(lib)}</span></label>
            ${aide ? `<button type="button" class="icone" data-aide="${k}" title="Aide">ℹ</button>` : ''}
            <div class="adeq-aide" id="aide-${k}" hidden>${esc(aide || '')}</div></div>`).join('')}`).join('')}
        <div class="adeq-bloc">
          <label class="aide">Observation (facultatif) <input type="text" id="adeq-obs" value="${esc(observation)}" maxlength="300" placeholder="ex. engin vérifié à 8 h 15"></label></div>
        ${manque.length ? `<div class="adeq-nc"><b>En cas de non-conformité :</b> appeler immédiatement votre référent technique et responsable de site.
          <label><input type="checkbox" data-nc="traitee" ${nc.traitee ? 'checked' : ''}> Non-conformité traitée immédiatement</label>
          <label><input type="checkbox" data-nc="fiche" ${nc.fiche ? 'checked' : ''}> Édition d'une fiche de non-conformité (annexe 1, procédure n° 4)</label>
          <button type="button" id="adeq-fiche-nc">📄 Générer la fiche de non-conformité (PDF)</button></div>` : ''}
        <div class="pied-modale">
          <button type="button" id="adeq-annuler">Retour</button>
          <button type="button" id="adeq-tout" title="Coche tous les points et enregistre l'examen">☑ Tout est conforme — valider</button>
          <button type="button" class="principal" id="adeq-valider">${manque.length ? 'Enregistrer (test bloqué)' : 'Valider : examen d\'adéquation OUI'}</button></div>
      </section>`;
    $$('[data-k]', cible).forEach(i => i.addEventListener('change', () => { pts[i.dataset.k] = i.checked; enBloc = false; dessiner(); }));
    $('#adeq-tout', cible).addEventListener('click', () => { tous.forEach(k => { pts[k] = true; }); enBloc = true; dessiner(); $('#adeq-valider', cible).click(); });
    $('#adeq-obs', cible).addEventListener('input', e => { observation = e.target.value; });
    $$('[data-nc]', cible).forEach(i => i.addEventListener('change', () => { nc[i.dataset.nc] = i.checked; }));
    $$('[data-aide]', cible).forEach(b => b.addEventListener('click', () => { const e = $('#aide-' + b.dataset.aide, cible); e.hidden = !e.hidden; }));
    $('#adeq-fiche-nc', cible)?.addEventListener('click', async () => {
      try { await genererFicheNonConformite(engin, pts, nc); toast('Fiche de non-conformité générée (téléchargement).'); }
      catch (e) { toast('Génération impossible : ' + e.message, 'erreur', 7000); }
    });
    $('#adeq-annuler', cible).addEventListener('click', () => onFini(false));
    $('#adeq-valider', cible).addEventListener('click', async () => {
      const conforme = !tous.some(k => !pts[k]);
      if (!conforme && !(nc.traitee && nc.fiche))
        return toast('Point(s) non conforme(s) : coche « traitée immédiatement » et « fiche de non-conformité ».', 'erreur', 6000);
      const { error } = await sb.from('adequations_session').upsert({
        session_id: sessionId, engin_id: engin.id, testeur_id: testeurDeLEpreuve(), date_examen: new Date().toISOString(),
        points: pts, non_conformite: conforme ? null : nc, conforme, saisie_en_bloc: enBloc && conforme, observation: observation.trim() || null }, { onConflict: 'session_id,engin_id' });
      if (error) return erreurSupabase('Enregistrement de l\'examen d\'adéquation', error);
      toast(conforme ? 'Examen d\'adéquation enregistré' : 'Non-conformité enregistrée : le test reste bloqué', conforme ? undefined : 'erreur', 5000);
      onFini(true);
    });
  }
  dessiner();
}
