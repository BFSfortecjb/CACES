/* =====================================================================
   CA_admin.js — écrans d'administration :
   Banque de questions, Grilles pratiques (+ opérations éliminatoires),
   Catalogue FISE, Catégories / référentiels, Mots de passe, changement
   de mot de passe (Mon compte). Écriture réservée à l'admin par la base (RLS).
   ===================================================================== */
const AD = { banque: { ref: null, theme: '', q: '' }, grilles: { ref: null, cat: null }, fise: { ref: null } };

const optRefs = sel => S.referentiel.referentiels.map(r =>
  `<option value="${esc(r.code)}" ${r.code === sel ? 'selected' : ''}>${esc(r.code)} — ${esc(r.libelle)}</option>`).join('');
const zoneAdmin = () => $('#contenu');
/** Section repliable, repliée d'office ; l'état ouvert est mémorisé pendant la session (survit aux rechargements d'écran). */
const OUVERTS = new Set();
const repliable = (cle, titreHtml, contenuHtml) => `<details class="repliable" data-k="${esc(cle)}" ${OUVERTS.has(cle) ? 'open' : ''}><summary>${titreHtml}</summary>${contenuHtml}</details>`;
document.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details.repliable')) { if (d.open) OUVERTS.add(d.dataset.k); else OUVERTS.delete(d.dataset.k); } }, true);
const champ = (f, n) => f.elements[n];

/* ============================ Banque de questions ============================ */
async function rendreBanque(zone) {
  const b = AD.banque; if (!b.ref) b.ref = S.referentiel.referentiels[0]?.code;
  const themes = S.referentiel.themes.filter(t => t.referentiel_code === b.ref);
  const ids = themes.map(t => t.id);
  const { data, error } = await sb.from('questions_qcm').select('*').in('theme_id', ids.length ? ids : [0]).order('theme_id').order('code');
  if (error) return erreurSupabase('Lecture des questions', error);
  S._questions = data || [];
  const nbActives = id => S._questions.filter(q => q.theme_id === id && q.actif).length;
  const q = (b.q || '').toLowerCase();
  const liste = S._questions.filter(x => (!b.theme || String(x.theme_id) === String(b.theme)) && (!q || x.enonce.toLowerCase().includes(q)) && (!b.sansImage || !x.illustration));
  const nbImages = S._questions.filter(x => x.illustration).length;
  zone.innerHTML = `
    <div class="barre-actions"><h2>Banque de questions</h2><button class="principal" onclick="modifierQuestion(null)">+ Question</button></div>
    <div class="formulaire"><div class="grille-2">
      <label>Référentiel <select onchange="AD.banque.ref=this.value;AD.banque.theme='';rendreBanque(zoneAdmin())">${optRefs(b.ref)}</select></label>
      <label>Recherche <input value="${esc(b.q)}" onchange="AD.banque.q=this.value;rendreBanque(zoneAdmin())"></label>
      <label class="case"><input type="checkbox" ${b.sansImage ? 'checked' : ''} onchange="AD.banque.sansImage=this.checked;rendreBanque(zoneAdmin())"> Questions sans illustration (${S._questions.length - nbImages} sur ${S._questions.length} ; ${nbImages} illustrée(s))</label></div></div>
    <table class="tableau"><thead><tr><th>Thème</th><th>Questions actives</th><th>Barème officiel</th></tr></thead><tbody>
      ${themes.map(t => `<tr class="${String(b.theme) === String(t.id) ? 'ligne-active' : ''}">
        <td><button class="lien" onclick="AD.banque.theme='${t.id}';rendreBanque(zoneAdmin())">${esc(t.libelle)}</button></td>
        <td>${nbActives(t.id)}</td><td>${t.bareme_officiel_sur_100}${nbActives(t.id) !== t.bareme_officiel_sur_100 ? ' ⚠' : ''}</td></tr>`).join('')}</tbody></table>
    ${b.theme ? `<button class="lien" onclick="AD.banque.theme='';rendreBanque(zoneAdmin())">Tous les thèmes</button>` : ''}
    <p class="aide">${liste.length} question(s). Une question désactivée n'est plus tirée (les copies déjà corrigées sont conservées).</p>
    <table class="tableau"><thead><tr><th>Code</th><th>Énoncé</th><th>Illustration</th><th>Réponse</th><th>Actif</th><th></th></tr></thead><tbody>
      ${liste.map(x => `<tr class="${x.actif ? '' : 'termine'}"><td>${esc(x.code || '')}</td><td>${esc(x.enonce)}</td>
        <td>${x.illustration ? `<img class="mini-illustration" loading="lazy" src="${esc(x.illustration)}" alt="">` : '—'}</td>
        <td>${x.reponse ? 'Vrai' : 'Faux'}</td><td>${x.actif ? 'Oui' : 'Non'}</td>
        <td><button class="lien" onclick="modifierQuestion(${x.id})">Modifier</button></td></tr>`).join('')}</tbody></table>`;
}

function modifierQuestion(id) {
  const b = AD.banque, themes = S.referentiel.themes.filter(t => t.referentiel_code === b.ref);
  const x = id ? S._questions.find(q => q.id === id) : { theme_id: Number(b.theme) || themes[0]?.id, code: '', enonce: '', reponse: true, actif: true };
  ouvrirModale(id ? 'Modifier la question' : 'Nouvelle question', `<form class="formulaire" id="form-q">
    <label>Thème <select name="theme">${themes.map(t => `<option value="${t.id}" ${t.id === x.theme_id ? 'selected' : ''}>${esc(t.libelle)}</option>`).join('')}</select></label>
    <label>Code <input name="code" value="${esc(x.code || '')}"></label>
    <label>Énoncé <textarea name="enonce" rows="4" required>${esc(x.enonce)}</textarea></label>
    <label>Bonne réponse <select name="reponse"><option value="1" ${x.reponse ? 'selected' : ''}>Vrai</option><option value="0" ${x.reponse ? '' : 'selected'}>Faux</option></select></label>
    <label><input type="checkbox" name="actif" ${x.actif ? 'checked' : ''}> Question active</label>
    <fieldset><legend>Illustration (pictogramme, panneau, photo…)</legend>
      <div id="q-apercu">${x.illustration ? `<img class="illustration-qcm" src="${esc(x.illustration)}" alt="">` : '<i>aucune</i>'}</div>
      <input type="file" name="image" accept="image/*">
      ${x.illustration ? '<label class="case"><input type="checkbox" name="retirer_image"> Retirer l\'illustration</label>' : ''}
      <p class="aide">Affichée sous l'énoncé, aussi pour le stagiaire. L'image est réduite automatiquement.</p></fieldset>
    <button class="principal" type="submit">Enregistrer</button></form>`);
  $('#form-q').elements.image.addEventListener('change', async ev => {
    const fch = ev.target.files[0]; if (!fch) return;
    $('#q-apercu').innerHTML = `<img class="illustration-qcm" src="${URL.createObjectURL(fch)}" alt="">`;
  });
  $('#form-q').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target;
    const ligne = { theme_id: Number(f.theme.value), code: f.code.value.trim() || null, enonce: f.enonce.value.trim(), reponse: f.reponse.value === '1', actif: f.actif.checked };
    const rep = id ? await sb.from('questions_qcm').update(ligne).eq('id', id).select('id').single() : await sb.from('questions_qcm').insert(ligne).select('id').single();
    if (rep.error) return erreurSupabase('Enregistrement de la question', rep.error);
    try {
      const qid = rep.data.id;
      if (f.image.files[0]) {   // nouvelle illustration : réduite puis stockée dans le bucket public caces-illustrations-qcm
        const b64 = await reduirePhoto(f.image.files[0], 800, 0.82);
        const blob = await (await fetch('data:image/jpeg;base64,' + b64)).blob();
        const chemin = `${(ligne.code || 'q' + qid).replace(/[^A-Za-z0-9_-]/g, '_')}-${Date.now()}.jpg`;
        const up = await sb.storage.from('caces-illustrations-qcm').upload(chemin, blob, { contentType: 'image/jpeg', upsert: true });
        if (up.error) throw up.error;
        const url = sb.storage.from('caces-illustrations-qcm').getPublicUrl(chemin).data.publicUrl;
        const e2 = await sb.from('questions_qcm').update({ illustration: url }).eq('id', qid); if (e2.error) throw e2.error;
      } else if (f.retirer_image?.checked) {
        const e3 = await sb.from('questions_qcm').update({ illustration: null }).eq('id', qid); if (e3.error) throw e3.error;
      }
    } catch (e) { return erreurSupabase('Enregistrement de l\'illustration', e); }
    toast('Question enregistrée'); fermerModale(); rendreBanque(zoneAdmin());
  });
}

/* ============================ Grilles pratiques ============================ */
async function rendreGrilles(zone) {
  await assurerCriteres();   // les critères ne sont plus chargés au démarrage
  const g = AD.grilles; if (!g.ref) g.ref = S.referentiel.referentiels[0]?.code;
  const cats = S.referentiel.categories.filter(c => c.referentiel_code === g.ref);
  if (!cats.find(c => c.code === g.cat)) g.cat = cats[0]?.code;
  const crit = S.referentiel.criteres.filter(c => c.referentiel_code === g.ref && c.categorie_code === g.cat);
  // Total par variante (engin / type d'engin) ; les options sont comptées à part
  const sommes = {}; let totalOpt = 0;
  crit.forEach(c => {
    if (/^opt_/.test(c.theme_code || '')) { totalOpt += c.bareme_points || 0; return; }
    const k = c.variante || 'Commun'; sommes[k] = (sommes[k] || 0) + (c.bareme_points || 0);
  });
  const lignesTot = Object.entries(sommes);
  const totalOk = lignesTot.length > 0 && lignesTot.every(([, v]) => v === 100);
  const detailTot = lignesTot.map(([k, v]) => `${esc(k)} : ${v}`).join(' · ') + (totalOpt ? ` · options : ${totalOpt}` : '');
  const { data: elim } = await sb.from('operations_eliminatoires').select('*').eq('referentiel_code', g.ref).order('ordre');
  S._elim = elim || [];
  const themes = [...new Set(crit.map(c => c.theme_code))];
  zone.innerHTML = `
    <div class="barre-actions"><h2>Grilles pratiques</h2><button class="principal" onclick="modifierCritere(null)">+ Critère</button></div>
    <div class="formulaire"><div class="grille-2">
      <label>Référentiel <select onchange="AD.grilles.ref=this.value;AD.grilles.cat=null;rendreGrilles(zoneAdmin())">${optRefs(g.ref)}</select></label>
      <label>Catégorie <select onchange="AD.grilles.cat=this.value;rendreGrilles(zoneAdmin())">${cats.map(c =>
        `<option value="${esc(c.code)}" ${c.code === g.cat ? 'selected' : ''}>${esc(c.code)} — ${esc(c.libelle)}</option>`).join('')}</select></label></div></div>
    <p class="aide">${crit.length} critère(s) — total des points par variante : <b>${detailTot}</b> ${totalOk ? '✔' : '⚠ (attendu : 100 par variante)'}.
      ${crit.some(c => !c.point_numero) ? '⚠ Des critères n\'ont pas de « point d\'évaluation » (n°) : la règle « > 0 par point » ne peut pas être appliquée.' : ''}</p>
    ${themes.map(t => repliable(`grille:${g.ref}:${g.cat}:${t}`, `${esc(crit.find(c => c.theme_code === t).theme_libelle || t)} <span class="aide">(${crit.filter(c => c.theme_code === t).length} critère(s))</span>`,
      `<table class="tableau"><thead><tr><th>Ordre</th><th>Critère</th><th>Pts</th><th>Point n°</th><th>Éliminatoire</th><th>En continu</th><th>Variante</th><th></th></tr></thead><tbody>
      ${crit.filter(c => c.theme_code === t).map(c => `<tr><td>${c.ordre}</td><td>${esc(c.libelle)}</td><td>${c.bareme_points}</td>
        <td>${c.point_numero ?? '—'}</td><td>${c.eliminatoire ? 'Oui' : ''}</td><td>${c.en_continu ? 'Oui' : ''}</td><td>${esc(c.variante || '')}</td>
        <td><button class="lien" onclick="modifierCritere(${c.id})">Modifier</button></td></tr>`).join('')}</tbody></table>`)).join('')
      || '<p class="vide">Aucun critère pour cette catégorie : à saisir d\'après le référentiel (+ Critère).</p>'}
    ${repliable(`pen:${g.ref}:${g.cat}`, `Pénalités — ${esc(g.ref)} ${esc(g.cat)}`, `<div class="carte">
      <p class="aide">Pénalités prédéfinies que le testeur coche pendant l'évaluation : chacune retire des points au critère choisi (la note est plafonnée), ce qui justifie la note de façon objective. Ex. : « Déplacement avec charge haute » −2.</p>
      ${(S.referentiel.penalites || []).filter(p => p.referentiel_code === g.ref && p.categorie_code === g.cat).map(p => {
        const cr = crit.find(c => c.id === p.critere_id);
        return `<div>${esc(p.libelle)} <b>−${esc(p.points_retires)}</b> — critère : <i>${esc(cr ? cr.libelle.slice(0, 70) : '(critère supprimé)')}</i> ${p.actif ? '' : '<i>(inactive)</i>'}
          <button class="lien" onclick="modifierPenalite(${p.id})">Modifier</button></div>`; }).join('') || '<i>Aucune pénalité pour cette catégorie.</i>'}
      <button onclick="modifierPenalite(null)">+ Pénalité</button></div>`)}
    ${repliable(`elim:${g.ref}`, `Opérations éliminatoires — ${esc(g.ref)}`, `<div class="carte">
      ${S._elim.map(e => `<div>${esc(e.libelle)} ${e.actif ? '' : '<i>(inactive)</i>'}
        <button class="lien" onclick="basculerElim(${e.id},${!e.actif})">${e.actif ? 'Désactiver' : 'Réactiver'}</button></div>`).join('') || '<i>Aucune.</i>'}
      <button onclick="ajouterElim()">+ Ajouter</button></div>`)}`;
  // Consultation seule pour les testeurs : on retire les boutons de modification (les listes déroulantes restent actives)
  if (S.vision !== 'admin') $$('button', zone).forEach(b => b.remove());
}

function modifierPenalite(id) {
  const g = AD.grilles;
  const crit = S.referentiel.criteres.filter(c => c.referentiel_code === g.ref && c.categorie_code === g.cat && !/^opt_/.test(c.theme_code || ''));
  const p = id ? S.referentiel.penalites.find(x => x.id === id) : { libelle: '', points_retires: 1, critere_id: crit[0]?.id, ordre: 0, actif: true };
  ouvrirModale(id ? 'Modifier la pénalité' : 'Nouvelle pénalité', `<form class="formulaire" id="form-pen">
    <label>Pénalité (comportement observé) <input name="lib" required value="${esc(p.libelle)}" placeholder="Ex. : Déplacement avec la charge haute"></label>
    <label>Critère concerné <select name="crit" required>${crit.map(c => `<option value="${c.id}" ${c.id === p.critere_id ? 'selected' : ''}>${esc((c.point_numero != null ? 'Pt ' + c.point_numero + ' · ' : '') + c.libelle.slice(0, 90))} (${c.bareme_points} pts)</option>`).join('')}</select></label>
    <div class="grille-2"><label>Points retirés <input type="number" name="pts" min="0.5" step="0.5" required value="${esc(p.points_retires)}"></label>
      <label>Ordre <input type="number" name="ordre" value="${esc(p.ordre || 0)}"></label></div>
    <label><input type="checkbox" name="actif" ${p.actif === false ? '' : 'checked'}> Active</label>
    <button class="principal" type="submit">Enregistrer</button>
    ${id ? '<button type="button" class="danger" id="suppr-pen">Supprimer</button>' : ''}</form>`);
  $('#form-pen').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target;
    const ligne = { referentiel_code: g.ref, categorie_code: g.cat, critere_id: Number(f.crit.value), libelle: f.lib.value.trim(),
      points_retires: Number(f.pts.value), ordre: Number(f.ordre.value) || 0, actif: f.actif.checked };
    const { error } = id ? await sb.from('penalites_pratique').update(ligne).eq('id', id) : await sb.from('penalites_pratique').insert(ligne);
    if (error) return erreurSupabase('Enregistrement de la pénalité', error);
    await chargerReferentiel(); toast('Pénalité enregistrée'); fermerModale(); rendreGrilles(zoneAdmin());
  });
  const s = $('#suppr-pen'); if (s) s.onclick = async () => {
    if (!confirmer('Supprimer cette pénalité ? (les évaluations déjà enregistrées conservent leur trace)')) return;
    const { error } = await sb.from('penalites_pratique').delete().eq('id', id);
    if (error) return erreurSupabase('Suppression', error);
    await chargerReferentiel(); fermerModale(); rendreGrilles(zoneAdmin());
  };
}

function modifierCritere(id) {
  const g = AD.grilles;
  const x = id ? S.referentiel.criteres.find(c => c.id === id) : { theme_code: '', theme_libelle: '', libelle: '', bareme_points: 1, eliminatoire: false, ordre: 0, point_numero: '', en_continu: false, variante: '' };
  const themesExist = [...new Set(S.referentiel.criteres.filter(c => c.referentiel_code === g.ref && c.categorie_code === g.cat).map(c => c.theme_code))];
  ouvrirModale(id ? 'Modifier le critère' : 'Nouveau critère', `<form class="formulaire" id="form-c">
    <div class="grille-2">
    <label>Code du thème <input name="theme_code" list="themes-liste" required value="${esc(x.theme_code)}"></label>
    <datalist id="themes-liste">${themesExist.map(t => `<option value="${esc(t)}">`).join('')}</datalist>
    <label>Libellé du thème <input name="theme_libelle" value="${esc(x.theme_libelle || '')}"></label>
    <label>Ordre <input type="number" name="ordre" value="${x.ordre}"></label>
    <label>Points <input type="number" name="pts" min="0" required value="${x.bareme_points}"></label>
    <label>Point d'évaluation n° <input type="number" name="pn" value="${x.point_numero ?? ''}"></label>
    <label>Variante <input name="variante" value="${esc(x.variante || '')}" placeholder="vide = toutes"></label></div>
    <label>Critère <textarea name="libelle" rows="3" required>${esc(x.libelle)}</textarea></label>
    <label><input type="checkbox" name="elim" ${x.eliminatoire ? 'checked' : ''}> Éliminatoire</label>
    <label><input type="checkbox" name="cont" ${x.en_continu ? 'checked' : ''}> Évalué en continu</label>
    <button class="principal" type="submit">Enregistrer</button>
    ${id ? '<button type="button" class="danger" id="suppr-c">Supprimer</button>' : ''}</form>`);
  $('#form-c').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target;
    const ligne = { referentiel_code: g.ref, categorie_code: g.cat, theme_code: f.theme_code.value.trim(), theme_libelle: f.theme_libelle.value.trim() || null,
      libelle: f.libelle.value.trim(), bareme_points: Number(f.pts.value), eliminatoire: f.elim.checked, en_continu: f.cont.checked,
      ordre: Number(f.ordre.value) || 0, point_numero: f.pn.value ? Number(f.pn.value) : null, variante: f.variante.value.trim() || null };
    const { error } = id ? await sb.from('criteres_pratique').update(ligne).eq('id', id) : await sb.from('criteres_pratique').insert(ligne);
    if (error) return erreurSupabase('Enregistrement du critère', error);
    await chargerReferentiel(); toast('Critère enregistré'); fermerModale(); rendreGrilles(zoneAdmin());
  });
  const s = $('#suppr-c'); if (s) s.onclick = async () => {
    if (!confirmer('Supprimer ce critère ? (impossible s\'il a déjà été utilisé dans une évaluation)')) return;
    const { error } = await sb.from('criteres_pratique').delete().eq('id', id);
    if (error) return erreurSupabase('Suppression', error);
    await chargerReferentiel(); fermerModale(); rendreGrilles(zoneAdmin());
  };
}

async function basculerElim(id, actif) {
  const { error } = await sb.from('operations_eliminatoires').update({ actif }).eq('id', id);
  if (error) return erreurSupabase('Mise à jour', error); rendreGrilles(zoneAdmin());
}
async function ajouterElim() {
  const l = prompt('Libellé de l\'opération éliminatoire :'); if (!l || !l.trim()) return;
  const ordre = (S._elim.reduce((m, e) => Math.max(m, e.ordre || 0), 0)) + 1;
  const { error } = await sb.from('operations_eliminatoires').insert({ referentiel_code: AD.grilles.ref, libelle: l.trim(), ordre });
  if (error) return erreurSupabase('Ajout', error); rendreGrilles(zoneAdmin());
}

/* ============================ Catalogue FISE ============================ */
async function rendreCatalogueFise(zone) {
  const F = AD.fise; if (!F.ref) F.ref = S.referentiel.referentiels[0]?.code;
  const [cap, lien] = await Promise.all([
    sb.from('fise_capacites').select('*').eq('referentiel_code', F.ref).order('theme_code').order('ordre'),
    sb.from('fise_capacite_categories').select('*')]);
  if (cap.error) return erreurSupabase('Lecture du catalogue FISE', cap.error);
  S._fise = cap.data || []; S._fiseLiens = lien.data || [];
  const themes = [...new Set(S._fise.map(c => c.theme_code))];
  zone.innerHTML = `
    <div class="barre-actions"><h2>Catalogue FISE</h2><button class="principal" onclick="modifierCapacite(null)">+ Capacité</button></div>
    <label>Référentiel <select onchange="AD.fise.ref=this.value;rendreCatalogueFise(zoneAdmin())">${optRefs(F.ref)}</select></label>
    ${themes.map(t => repliable('fise:' + F.ref + ':' + t, `${esc(S._fise.find(c => c.theme_code === t).theme_libelle)} <span class="aide">(${S._fise.filter(c => c.theme_code === t).length})</span>`,
      `<table class="tableau"><thead><tr><th>Ordre</th><th>Capacité évaluée</th><th>Catégories</th><th></th></tr></thead><tbody>
      ${S._fise.filter(c => c.theme_code === t).map(c => `<tr><td>${c.ordre}</td><td>${esc(c.libelle)}</td>
        <td>${S._fiseLiens.filter(l => l.capacite_id === c.id).map(l => esc(l.categorie_code)).join(', ') || 'toutes ?'}</td>
        <td><button class="lien" onclick="modifierCapacite(${c.id})">Modifier</button></td></tr>`).join('')}</tbody></table>`)).join('')
      || '<p class="vide">Aucune capacité.</p>'}`;
}

function modifierCapacite(id) {
  const F = AD.fise, cats = S.referentiel.categories.filter(c => c.referentiel_code === F.ref);
  const x = id ? S._fise.find(c => c.id === id) : { theme_code: '', theme_libelle: '', libelle: '', ordre: 0 };
  const cochees = new Set(S._fiseLiens.filter(l => l.capacite_id === id).map(l => l.categorie_code));
  const themes = [...new Map(S._fise.map(c => [c.theme_code, c.theme_libelle])).entries()];
  ouvrirModale(id ? 'Modifier la capacité' : 'Nouvelle capacité', `<form class="formulaire" id="form-f">
    <label>Thème <select name="theme" onchange="this.form.nt.hidden=this.value!=='__new'">${themes.map(([c, l]) =>
      `<option value="${esc(c)}" ${c === x.theme_code ? 'selected' : ''}>${esc(l)}</option>`).join('')}<option value="__new">+ Nouveau thème…</option></select>
      <input name="nt" hidden placeholder="Code|Libellé du nouveau thème"></label>
    <label>Capacité <textarea name="libelle" rows="3" required>${esc(x.libelle)}</textarea></label>
    <label>Ordre <input type="number" name="ordre" value="${x.ordre}"></label>
    <fieldset><legend>Catégories concernées</legend>${cats.map(c => `<label class="case"><input type="checkbox" name="cat" value="${esc(c.code)}" ${cochees.has(c.code) ? 'checked' : ''}> ${esc(c.code)}</label>`).join('')}</fieldset>
    <button class="principal" type="submit">Enregistrer</button>
    ${id ? '<button type="button" class="danger" id="suppr-f">Supprimer</button>' : ''}</form>`);
  $('#form-f').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target;
    let tc = f.theme.value, tl = (themes.find(t => t[0] === tc) || [])[1];
    if (tc === '__new') { const [c, l] = f.nt.value.split('|'); if (!c || !l) return toast('Format : code|libellé', 'erreur'); tc = c.trim(); tl = l.trim(); }
    const ligne = { referentiel_code: F.ref, theme_code: tc, theme_libelle: tl, libelle: f.libelle.value.trim(), ordre: Number(f.ordre.value) || 0 };
    try {
      let cid = id;
      if (id) { const { error } = await sb.from('fise_capacites').update(ligne).eq('id', id); if (error) throw error; }
      else { const { data, error } = await sb.from('fise_capacites').insert(ligne).select().single(); if (error) throw error; cid = data.id; }
      await sb.from('fise_capacite_categories').delete().eq('capacite_id', cid);
      const liens = $$('input[name=cat]:checked', f).map(i => ({ capacite_id: cid, categorie_code: i.value }));
      if (liens.length) { const { error } = await sb.from('fise_capacite_categories').insert(liens); if (error) throw error; }
      toast('Capacité enregistrée'); fermerModale(); rendreCatalogueFise(zoneAdmin());
    } catch (e) { erreurSupabase('Enregistrement', e); }
  });
  const s = $('#suppr-f'); if (s) s.onclick = async () => {
    if (!confirmer('Supprimer cette capacité du catalogue ?')) return;
    const { error } = await sb.from('fise_capacites').delete().eq('id', id);
    if (error) return erreurSupabase('Suppression', error); fermerModale(); rendreCatalogueFise(zoneAdmin());
  };
}

/* ============================ Catégories et référentiels ============================ */
function rendreCategories(zone) {
  const refs = S.referentiel.referentiels, cats = S.referentiel.categories;
  zone.innerHTML = `<div class="barre-actions"><h2>Catégories et référentiels</h2></div>
    ${refs.map(r => repliable('ref:' + r.code, `${esc(r.code)} — ${esc(r.libelle)} ${r.actif === false ? '<i>(inactif)</i>' : ''}`, `<div class="carte">
        <button class="lien" onclick="modifierReferentiel('${esc(r.code)}')">Modifier le référentiel</button>
      <p class="aide">Validité ${r.duree_validite_mois} mois · seuil théorie ${r.seuil_reussite_global_pct} % · UT théorie ${r.ut_theorique}</p>
      <table class="tableau"><thead><tr><th>Code</th><th>Libellé</th>
        <th title="Unité de test : mesure de la charge de travail du testeur pour la pratique d'un candidat dans cette catégorie. Le total de la journée est plafonné (Testeurs & UT).">UT pratique ⓘ</th>
        <th title="Durée totale prévue de l'épreuve pratique en minutes (T1 prise de poste + T2 production + T3 fin de poste). Au-delà de 130 % de ce temps, la note 0 est appliquée au(x) point(s) concerné(s). Vide = pas de contrôle du temps.">Temps de référence ⓘ</th><th></th></tr></thead><tbody>
      ${cats.filter(c => c.referentiel_code === r.code).map(c => `<tr><td>${esc(c.code)}</td><td>${esc(c.libelle)}</td><td>${c.ut_pratique}</td><td>${c.temps_reference_min ? c.temps_reference_min + ' min' : '<i>non défini</i>'}</td>
        <td><button class="lien" onclick="modifierCategorie('${esc(r.code)}','${esc(c.code)}')">Modifier</button></td></tr>`).join('')}</tbody></table>
      <button onclick="modifierCategorie('${esc(r.code)}',null)">+ Catégorie</button></div>`)).join('')}
    ${repliable('options', 'Options (porte-engins, télécommande…)', `<div class="carte">
      <p class="aide">Une option est évaluée à part (+ UT dans la charge du testeur) et s'imprime sur le carton selon l'annexe de la recommandation.
        Pour qu'une catégorie la propose, ajoute dans <b>Grilles pratiques</b> des critères dont le code de thème est <code>opt_</code> + le code de l'option (ex. <code>opt_porte_engins</code>).</p>
      <table class="tableau"><thead><tr><th>Code</th><th>Libellé</th><th title="Unité de test ajoutée à la charge du testeur quand cette option est évaluée.">UT ⓘ</th><th></th></tr></thead><tbody>
      ${(S.referentiel.options || []).map(o => `<tr><td>${esc(o.code)}</td><td>${esc(o.libelle)} ${o.actif === false ? '<i>(inactive)</i>' : ''}</td><td>${esc(o.ut)}</td>
        <td><button class="lien" onclick="modifierOption('${esc(o.code)}')">Modifier</button></td></tr>`).join('')}</tbody></table>
      <button onclick="modifierOption(null)">+ Option</button></div>`)}`;
}

function modifierOption(code) {
  const o = code ? S.referentiel.options.find(x => x.code === code) : { code: '', libelle: '', ut: 0.5, ordre: (S.referentiel.options || []).length + 1, actif: true };
  ouvrirModale(code ? 'Option ' + code : 'Nouvelle option', `<form class="formulaire" id="form-opt">
    <label>Code (minuscules, chiffres, _) <input name="code" required pattern="[a-z0-9_]+" value="${esc(o.code)}" ${code ? 'readonly' : ''} placeholder="ex. grue_auxiliaire"></label>
    <label>Libellé <input name="lib" required value="${esc(o.libelle)}"></label>
    <div class="grille-2"><label>UT (charge du testeur) <input type="number" name="ut" step="0.1" min="0" value="${esc(o.ut)}"></label>
      <label>Ordre <input type="number" name="ordre" value="${esc(o.ordre || 0)}"></label></div>
    <label><input type="checkbox" name="actif" ${o.actif === false ? '' : 'checked'}> Option active</label>
    <button class="principal" type="submit">Enregistrer</button></form>`);
  $('#form-opt').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target;
    const ligne = { libelle: f.lib.value.trim(), ut: Number(f.ut.value), ordre: Number(f.ordre.value) || 0, actif: f.actif.checked };
    const { error } = code ? await sb.from('options_pratique').update(ligne).eq('code', code)
      : await sb.from('options_pratique').insert({ code: f.code.value.trim(), ...ligne });
    if (error) return erreurSupabase('Enregistrement de l\'option', error);
    await chargerReferentiel(); fermerModale(); rendreCategories(zoneAdmin());
  });
}

function modifierReferentiel(code) {
  const r = S.referentiel.referentiels.find(x => x.code === code);
  ouvrirModale('Référentiel ' + code, `<form class="formulaire" id="form-r">
    <label>Libellé <input name="lib" required value="${esc(r.libelle)}"></label>
    <label>Durée de validité (mois) <input type="number" name="mois" value="${r.duree_validite_mois}"></label>
    <label>Seuil de réussite théorie (%) <input type="number" name="seuil" value="${r.seuil_reussite_global_pct}"></label>
    <label>UT théorie <input type="number" step="0.1" name="ut" value="${r.ut_theorique}"></label>
    <label><input type="checkbox" name="actif" ${r.actif === false ? '' : 'checked'}> Référentiel actif</label>
    <button class="principal" type="submit">Enregistrer</button></form>`);
  $('#form-r').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target;
    const { error } = await sb.from('referentiels').update({ libelle: f.lib.value.trim(), duree_validite_mois: Number(f.mois.value),
      seuil_reussite_global_pct: Number(f.seuil.value), ut_theorique: Number(f.ut.value), actif: f.actif.checked }).eq('code', code);
    if (error) return erreurSupabase('Enregistrement', error);
    await chargerReferentiel(); fermerModale(); rendreCategories(zoneAdmin());
  });
}

function modifierCategorie(ref, code) {
  const c = code ? S.referentiel.categories.find(x => x.referentiel_code === ref && x.code === code) : { code: '', libelle: '', ut_pratique: 1, temps_reference_min: null };
  ouvrirModale(code ? `Catégorie ${ref} ${code}` : 'Nouvelle catégorie ' + ref, `<form class="formulaire" id="form-cat">
    <label>Code <input name="code" required value="${esc(c.code)}" ${code ? 'readonly' : ''}></label>
    <label>Libellé <input name="lib" required value="${esc(c.libelle)}"></label>
    <label>UT pratique <input type="number" step="0.1" name="ut" value="${c.ut_pratique}"></label>
    <label>Temps de référence de l'épreuve (minutes, durée totale T1+T2+T3) <input type="number" name="tref" min="0" value="${c.temps_reference_min ?? ''}" placeholder="vide = pas de contrôle"></label>
    <p class="aide">Au-delà de 130 % de ce temps, la règle officielle impose la note 0 au(x) point(s) concerné(s) (échec à l'évaluation pratique).</p>
    <button class="principal" type="submit">Enregistrer</button></form>`);
  $('#form-cat').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = ev.target;
    const ligne = { libelle: f.lib.value.trim(), ut_pratique: Number(f.ut.value), temps_reference_min: f.tref.value ? Number(f.tref.value) : null };
    const { error } = code ? await sb.from('categories_referentiel').update(ligne).eq('referentiel_code', ref).eq('code', code)
      : await sb.from('categories_referentiel').insert({ referentiel_code: ref, code: f.code.value.trim(), ...ligne });
    if (error) return erreurSupabase('Enregistrement', error);
    await chargerReferentiel(); fermerModale(); rendreCategories(zoneAdmin());
  });
}

/* ============================ Mots de passe ============================ */
async function rendreMotsDePasse(zone) {
  zone.innerHTML = '<p class="aide">Chargement…</p>';
  const { data, error } = await sb.from('formateurs').select('id, nom, prenom, email, role').order('nom');
  if (error) return erreurSupabase('Chargement des comptes', error);
  zone.innerHTML = `<div class="barre-actions"><h2>Mots de passe</h2></div>
    <p class="aide">Envoie à la personne un e-mail contenant un lien pour choisir elle-même un nouveau mot de passe.
      Le mot de passe actuel n'est jamais affiché ni connu de personne.</p>
    <table class="tableau"><thead><tr><th>Nom</th><th>Prénom</th><th>E-mail</th><th>Rôle</th><th></th></tr></thead><tbody>
      ${(data || []).map(f => `<tr><td>${esc(f.nom)}</td><td>${esc(f.prenom)}</td><td>${esc(f.email || '—')}</td><td>${esc(LIBELLE_ROLE?.[f.role] || f.role)}</td>
        <td>${f.email ? `<button data-mail="${esc(f.email)}" class="reinit">🔑 Envoyer un lien de réinitialisation</button>` : '—'}</td></tr>`).join('')}</tbody></table>`;
  $$('.reinit', zone).forEach(b => b.addEventListener('click', async () => {
    const email = b.dataset.mail;
    if (!confirmer(`Envoyer un e-mail de réinitialisation à ${email} ?`)) return;
    b.disabled = true;
    try {
      const { error: e } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (e) throw e; toast('E-mail envoyé à ' + email);
    } catch (e) { erreurSupabase('Réinitialisation', e); } finally { b.disabled = false; }
  }));
}

/* ============================ Mon compte : changer son mot de passe ============================ */
(function () {
  const base = typeof rendreMonCompte === 'function' ? rendreMonCompte : null;
  window.rendreMonCompte = function (zone) {
    if (base) base(zone);
    zone.insertAdjacentHTML('beforeend', `<div class="carte"><h3>Changer mon mot de passe</h3>
      <form class="formulaire" id="form-mdp">
        <label>Nouveau mot de passe (8 caractères minimum) <input type="password" name="m1" minlength="8" required autocomplete="new-password"></label>
        <label>Confirmer <input type="password" name="m2" minlength="8" required autocomplete="new-password"></label>
        <button class="principal" type="submit">Changer</button></form></div>`);
    $('#form-mdp', zone).addEventListener('submit', async ev => {
      ev.preventDefault(); const f = ev.target;
      if (f.m1.value !== f.m2.value) return toast('Les deux mots de passe sont différents.', 'erreur');
      const { error } = await sb.auth.updateUser({ password: f.m1.value });
      if (error) return erreurSupabase('Changement du mot de passe', error);
      f.reset(); toast('Mot de passe modifié');
    });
  };
})();
