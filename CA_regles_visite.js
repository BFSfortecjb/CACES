/* © Jérémy Bizeul / Vigie-lance — CACES® : administration des règles de visite préalable (admin).
   Capacités minimales d'engin par catégorie et types de charge à prévoir (annexes 4 et A1/4 des recommandations).
   Ces règles alimentent le bloc « Charges à prévoir » de la fiche de visite : modifier ici suffit quand une recommandation évolue. */
const RV = { ref: null };
const COLS_REGLES = [['libelle_capacite', 'Libellé de la capacité', 'text'], ['capacite_min_kg', 'Minimum (kg)', 'number'], ['capacite_max_kg', 'Maximum (kg)', 'number'], ['note', 'Engin attendu (aide)', 'text']];
const COLS_TYPES = [['libelle', 'Type de charge', 'text'], ['pct_min', '% min. de la capacité', 'number'], ['hauteur_min', 'Hauteur min. (m)', 'number'], ['longueur_min', 'Longueur min. (m)', 'number'], ['nb_requis', 'Nombre exigé', 'number'], ['ordre', 'Ordre', 'number']];

async function rendreReglesVisite(zone) {
  if (S.profil?.role !== 'admin') { zone.innerHTML = '<p class="aide">Réservé à l\'administrateur.</p>'; return; }
  const refs = (S.referentiel?.referentiels || []).map(r => r.code);
  if (!RV.ref || !refs.includes(RV.ref)) RV.ref = refs[0];
  zone.innerHTML = '<p class="chargement">Chargement…</p>';
  const [a, b] = await Promise.all([sb.from('visite_regles_engin').select('*').eq('referentiel_code', RV.ref).order('categorie_code'),
    sb.from('visite_types_charge').select('*').eq('referentiel_code', RV.ref).order('categorie_code').order('ordre')]);
  if (a.error || b.error) return erreurSupabase('Lecture des règles de visite', a.error || b.error);
  const cats = (S.referentiel?.categories || []).filter(c => c.referentiel_code === RV.ref).map(c => c.code);
  const inp = (t, id, k, typ, v) => `<input data-t="${t}" data-id="${id}" data-k="${k}" type="${typ}" ${typ === 'number' ? 'step="any"' : ''} value="${esc(v ?? '')}" style="width:100%">`;
  zone.innerHTML = `<div class="barre-actions"><h2>📐 Règles de visite préalable</h2></div>
    <p class="aide">Ces règles pilotent la fiche de visite : capacité minimale de l'engin selon la catégorie, et charges à prévoir (type, pourcentage de la capacité, hauteur, longueur, nombre). Elles viennent de l'annexe 4 de chaque recommandation : change-les ici quand elle évolue.</p>
    <label>Référentiel <select id="rv-ref">${refs.map(r => `<option ${r === RV.ref ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select></label>
    <div class="carte"><h3>Capacités minimales d'engin (${esc(RV.ref)})</h3>
      <table class="tableau"><thead><tr><th>Catégorie</th>${COLS_REGLES.map(c => `<th>${c[1]}</th>`).join('')}<th></th></tr></thead><tbody>
      ${(a.data || []).map(r => `<tr><td><b>${esc(r.categorie_code)}</b></td>${COLS_REGLES.map(([k, , typ]) => `<td>${inp('visite_regles_engin', r.id, k, typ, r[k])}</td>`).join('')}<td><button data-del="visite_regles_engin" data-id="${r.id}">🗑</button></td></tr>`).join('') || '<tr><td colspan="6" class="aide">Aucune règle.</td></tr>'}
      </tbody></table><button id="rv-add-r">+ Règle d'engin</button></div>
    <div class="carte"><h3>Charges à prévoir par catégorie (${esc(RV.ref)})</h3>
      <table class="tableau"><thead><tr><th>Cat.</th>${COLS_TYPES.map(c => `<th>${c[1]}</th>`).join('')}<th>Actif</th><th></th></tr></thead><tbody>
      ${(b.data || []).map(r => `<tr><td><b>${esc(r.categorie_code)}</b></td>${COLS_TYPES.map(([k, , typ]) => `<td>${inp('visite_types_charge', r.id, k, typ, r[k])}</td>`).join('')}
        <td><input type="checkbox" data-t="visite_types_charge" data-id="${r.id}" data-k="actif" ${r.actif ? 'checked' : ''}></td><td><button data-del="visite_types_charge" data-id="${r.id}">🗑</button></td></tr>`).join('') || '<tr><td colspan="9" class="aide">Aucun type de charge.</td></tr>'}
      </tbody></table><button id="rv-add-t">+ Type de charge</button></div>
    <div class="carte"><h3>Masses volumiques (calculateur de masse)</h3><p class="aide">En tonnes par m³, classées par ordre alphabétique. Indique « sec » ou « humide » quand la masse volumique change avec l'humidité ; un maximum permet une fourchette.</p>
      <div id="rv-masses"></div><button id="rv-add-m">+ Matériau</button></div>`;
  await rendreMassesAdmin(zone);
  $('#rv-ref', zone).addEventListener('change', e => { RV.ref = e.target.value; rendreReglesVisite(zone); });
  $$('[data-k]', zone).forEach(i => i.addEventListener('change', async () => {
    const v = i.type === 'checkbox' ? i.checked : (i.type === 'number' ? (i.value === '' ? null : Number(i.value)) : i.value.trim() || null);
    if (i.dataset.k === 'libelle' && !v) return toast('Le libellé est obligatoire.', 'erreur');
    const { error } = await sb.from(i.dataset.t).update({ [i.dataset.k]: v }).eq('id', i.dataset.id);
    if (error) erreurSupabase('Enregistrement', error); else toast('Enregistré.');
  }));
  $$('[data-del]', zone).forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Supprimer cette ligne ? (Pour ne plus l\'utiliser sans la perdre, décoche « Actif ».)')) return;
    const { error } = await sb.from(b.dataset.del).delete().eq('id', b.dataset.id);
    if (error) return erreurSupabase('Suppression', error); rendreReglesVisite(zone);
  }));
  const optCat = `<option value="">—</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}`;
  $('#rv-add-r', zone).addEventListener('click', () => {
    ouvrirModale('Nouvelle règle d\'engin', `<form id="rv-f" class="formulaire"><label>Catégorie <select name="cat" required>${optCat}</select></label>
      <label>Libellé de la capacité <input name="lib" value="Capacité nominale"></label><label>Minimum (kg) <input name="min" type="number" step="any"></label><label>Maximum (kg) <input name="max" type="number" step="any"></label>
      <label>Engin attendu (aide) <input name="note"></label><div class="pied-modale"><button type="button" onclick="fermerModale()">Annuler</button><button class="principal">Ajouter</button></div></form>`);
    $('#rv-f').addEventListener('submit', async e => { e.preventDefault(); const f = e.target;
      const { error } = await sb.from('visite_regles_engin').insert({ referentiel_code: RV.ref, categorie_code: f.cat.value, libelle_capacite: f.lib.value.trim() || 'Capacité nominale', capacite_min_kg: f.min.value === '' ? null : Number(f.min.value), capacite_max_kg: f.max.value === '' ? null : Number(f.max.value), note: f.note.value.trim() || null });
      if (error) return erreurSupabase('Ajout (une règle existe peut-être déjà pour cette catégorie)', error); fermerModale(); rendreReglesVisite(zone); });
  });
  $('#rv-add-t', zone).addEventListener('click', () => {
    ouvrirModale('Nouveau type de charge', `<form id="rv-f" class="formulaire"><label>Catégorie <select name="cat" required>${optCat}</select></label>
      <label>Libellé <input name="lib" required></label><label>Code interne (court, sans espace) <input name="code" required placeholder="ex. standard"></label>
      <label>% minimum de la capacité <input name="pct" type="number" step="any"></label><label>Hauteur minimale (m) <input name="h" type="number" step="any"></label><label>Longueur minimale (m) <input name="l" type="number" step="any"></label>
      <label>Nombre de charges exigé <input name="nb" type="number" min="1" value="1"></label>
      <div class="pied-modale"><button type="button" onclick="fermerModale()">Annuler</button><button class="principal">Ajouter</button></div></form>`);
    $('#rv-f').addEventListener('submit', async e => { e.preventDefault(); const f = e.target, n = x => x.value === '' ? null : Number(x.value);
      const ordre = ((b.data || []).filter(x => x.categorie_code === f.cat.value).reduce((m, x) => Math.max(m, x.ordre || 0), 0)) + 1;
      const { error } = await sb.from('visite_types_charge').insert({ referentiel_code: RV.ref, categorie_code: f.cat.value, code: f.code.value.trim().toLowerCase().replace(/\s+/g, '_'), libelle: f.lib.value.trim(), pct_min: n(f.pct), hauteur_min: n(f.h), longueur_min: n(f.l), nb_requis: Number(f.nb.value) || 1, ordre });
      if (error) return erreurSupabase('Ajout (ce code existe peut-être déjà pour cette catégorie)', error); fermerModale(); rendreReglesVisite(zone); });
  });
}

async function rendreMassesAdmin(zone) {
  const { data, error } = await sb.from('masses_volumiques').select('*');
  if (error) return erreurSupabase('Lecture des masses volumiques', error);
  const l = (data || []).sort(cmpMasse), z = $('#rv-masses', zone);
  const inp = (id, k, typ, v, w) => `<input data-m="${id}" data-mk="${k}" type="${typ}" ${typ === 'number' ? 'step="any"' : ''} value="${esc(v ?? '')}" style="width:${w || '100%'}">`;
  z.innerHTML = `<table class="tableau"><thead><tr><th>Matériau</th><th>État</th><th>Min. (t/m³)</th><th>Max. (t/m³)</th><th>Famille</th><th>Note</th><th>Actif</th><th></th></tr></thead><tbody>
    ${l.map(m => `<tr><td>${inp(m.id, 'materiau', 'text', m.materiau)}</td>
      <td><select data-m="${m.id}" data-mk="etat"><option value="" ${!m.etat ? 'selected' : ''}>—</option><option value="sec" ${m.etat === 'sec' ? 'selected' : ''}>sec</option><option value="humide" ${m.etat === 'humide' ? 'selected' : ''}>humide</option></select></td>
      <td>${inp(m.id, 'densite_min', 'number', m.densite_min, '80px')}</td><td>${inp(m.id, 'densite_max', 'number', m.densite_max, '80px')}</td><td>${inp(m.id, 'famille', 'text', m.famille)}</td><td>${inp(m.id, 'note', 'text', m.note)}</td>
      <td><input type="checkbox" data-m="${m.id}" data-mk="actif" ${m.actif ? 'checked' : ''}></td><td><button data-mdel="${m.id}">🗑</button></td></tr>`).join('')}</tbody></table>`;
  $$('[data-mk]', z).forEach(i => i.addEventListener('change', async () => {
    const k = i.dataset.mk, v = i.type === 'checkbox' ? i.checked : i.type === 'number' ? (i.value === '' ? null : Number(i.value)) : (i.value.trim() || null);
    if (k === 'materiau' && !v) return toast('Le nom du matériau est obligatoire.', 'erreur');
    if (k === 'densite_min' && v == null) return toast('La masse volumique minimale est obligatoire.', 'erreur');
    const { error: e } = await sb.from('masses_volumiques').update({ [k]: v }).eq('id', i.dataset.m);
    if (e) erreurSupabase('Enregistrement', e); else { toast('Enregistré.'); CALC.masses = null; }
  }));
  $$('[data-mdel]', z).forEach(b => b.addEventListener('click', async () => {
    if (!confirm('Supprimer ce matériau ? (Pour le masquer sans le perdre, décoche « Actif ».)')) return;
    const { error: e } = await sb.from('masses_volumiques').delete().eq('id', b.dataset.mdel);
    if (e) return erreurSupabase('Suppression', e); CALC.masses = null; rendreMassesAdmin(zone);
  }));
  $('#rv-add-m', zone).onclick = () => {
    ouvrirModale('Nouveau matériau', `<form id="rv-fm" class="formulaire"><label>Matériau <input name="mat" required></label>
      <label>État <select name="etat"><option value="">— (non concerné)</option><option value="sec">sec</option><option value="humide">humide</option></select></label>
      <label>Masse volumique minimale (t/m³) <input name="min" type="number" step="any" required></label><label>Maximale (t/m³), si fourchette <input name="max" type="number" step="any"></label>
      <label>Famille <input name="fam" placeholder="ex. Métaux"></label><label>Note <input name="note"></label>
      <div class="pied-modale"><button type="button" onclick="fermerModale()">Annuler</button><button class="principal">Ajouter</button></div></form>`);
    $('#rv-fm').addEventListener('submit', async ev => { ev.preventDefault(); const f = ev.target;
      const { error: e } = await sb.from('masses_volumiques').insert({ materiau: f.mat.value.trim(), etat: f.etat.value || null, densite_min: Number(f.min.value), densite_max: f.max.value === '' ? null : Number(f.max.value), famille: f.fam.value.trim() || null, note: f.note.value.trim() || null });
      if (e) return erreurSupabase('Ajout (ce matériau existe peut-être déjà dans le même état)', e); CALC.masses = null; fermerModale(); rendreReglesVisite(zone); });
  };
}
