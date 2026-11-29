/* ==========================================================================
   CACES® — Onglet Organisme (admin) : parc d'engins + état Google Drive.
   (Adresse secrétariat, mentions/signature/cachet du carton : à venir.)
   ========================================================================== */
/** Onglet « Parc » (accessible à tous) : parc d'engins du centre. Écriture limitée par la base (formateur / admin). */
async function rendreParc(zone) {
  zone.innerHTML = `<div class="barre-actions"><h2>🚜 Parc d'engins</h2></div>
    <p class="aide">Engins du centre, sélectionnables directement dans les sessions. Les engins de location y sont aussi mémorisés (même marque + n° de série = même engin : on ne remet à jour que les documents).</p>
    <div id="zone-parc"></div>`;
  await chargerTypesDocEngin();
  rendreParcEngins($('#zone-parc'));
}

async function rendreOrganisme(zone) {
  zone.innerHTML = `
    <div class="barre-actions"><h2>Organisme</h2></div>
    <div class="carte"><h3>Logo de l'organisme</h3><div id="zone-logo"></div></div>
    <div class="carte"><h3>Secrétariat (envois et exports)</h3><div id="zone-secr"></div></div>
    <div class="carte"><h3>Agences (cachet, signataire)</h3><div id="zone-carton"><p class="chargement">Chargement…</p></div></div>
    <div class="carte"><h3>Données personnelles (RGPD)</h3><div id="zone-rgpd"><p class="chargement">Chargement…</p></div></div>
    <div class="carte"><h3>Google Drive</h3><div id="zone-drive"><p class="chargement">Chargement…</p></div></div>`;
  rendreEtatDrive();
  rendreLogoOrganisme();
  rendreSecretariatOrganisme($('#zone-secr'));
  rendreParametresCarton();
  rendreRgpd();
}

async function rendreEtatDrive() {
  const z = $('#zone-drive');
  const { data, error } = await sb.rpc('caces_etat_drive');
  if (error) { z.innerHTML = ''; return erreurSupabase('Lecture de l\'état Drive', error); }
  const e = (data || [])[0] || {};
  z.innerHTML = `
    <p>Connexion Google : ${e.connecte ? '<span class="etat ok">✔ configurée</span>'
      : '<span class="etat erreur">✖ non configurée</span> — exécuter <code>copie_connexion_drive_habelec.sql</code>'}</p>
    <label>ID du dossier « CACES » à la racine du Drive
      <input id="drive-racine" value="${esc(e.dossier_racine_id || '')}" placeholder="ID du dossier Drive"></label>
    <button class="principal" onclick="enregistrerDossierDrive()">Enregistrer</button>`;
}

async function enregistrerDossierDrive() {
  const { error } = await sb.rpc('caces_definir_dossier_drive', { p_dossier_id: $('#drive-racine').value });
  if (error) return erreurSupabase('Enregistrement du dossier Drive', error);
  toast('Dossier Drive enregistré');
  rendreEtatDrive();
}

/* ---- Agences : Bocage Formation Sécurité (Sèvremont), Bretagne Formation Sécurité (Briec)… ----
   Chaque agence a son cachet, son signataire, son e-mail secrétariat ; la session choisit
   son agence via « Centre de déroulement du test ». */
async function rendreParametresCarton() {
  const z = $('#zone-carton'); if (!z) return;
  const { data, error } = await sb.from('centres_examen').select('*').order('nom');
  if (error) { z.innerHTML = ''; return erreurSupabase('Lecture des agences', error); }
  S._agences = data || [];
  const { data: cc } = await sb.from('centre_categories').select('centre_id, referentiel_code, categorie_code'); S._centreCats = cc || [];
  const resume = id => { const l = S._centreCats.filter(x => x.centre_id === id); return l.length ? [...new Set(l.map(x => x.referentiel_code))].join(', ') + ' (' + l.length + ' cat.)' : 'Toutes (non restreint)'; };
  z.innerHTML = `<table class="tableau"><thead><tr><th>Centre</th><th>Agence (raison sociale)</th><th>Signataire</th><th>Secrétariat</th><th>Cachet</th><th>CACES® proposés</th><th></th></tr></thead><tbody>
    ${S._agences.filter(c => c.actif).map(c => `<tr><td>${esc(c.nom)}</td><td>${esc(c.agence || '')}</td>
      <td>${esc(c.signataire || '')}</td><td>${esc(c.email_secretariat || '')}</td>
      <td>${c.signature_cachet_path ? '✔' : '—'}</td><td>${esc(resume(c.id))}</td>
      <td><button class="lien" onclick="modifierAgence(${c.id})">Modifier</button></td></tr>`).join('')}</tbody></table>
    <button onclick="modifierAgence(null)">+ Ajouter une agence</button>
    <p class="aide">Seules les agences actives sont listées (les anciens centres vides ne sont plus affichés).</p>`;
}

async function modifierAgence(id) {
  const c = id ? S._agences.find(x => x.id === id) : { nom: '', agence: '', adresse: '', telephone: '', signataire: '', email_secretariat: '', actif: true };
  const url = await urlPhotoStagiaire(c.signature_cachet_path);
  const deja = new Set((S._centreCats || []).filter(x => x.centre_id === id).map(x => x.referentiel_code + '|' + x.categorie_code));
  ouvrirModale(id ? 'Agence ' + c.nom : 'Nouvelle agence', `<form class="formulaire" id="form-agence">
    <label>Centre / lieu (ex : Sèvremont) <input name="nom" required value="${esc(c.nom)}"></label>
    <label>Agence — raison sociale (ex : Bocage Formation Sécurité) <input name="agence" required value="${esc(c.agence || '')}"></label>
    <label>Adresse <input name="adresse" value="${esc(c.adresse || '')}"></label>
    <label>Téléphone <input name="telephone" value="${esc(c.telephone || '')}"></label>
    <label>Signataire (en toutes lettres, ex : M.BOUA - Gérant) <input name="signataire" value="${esc(c.signataire || '')}"></label>
    <label>E-mail du secrétariat de l'agence <input type="email" name="email_secretariat" value="${esc(c.email_secretariat || '')}"></label>
    <label><input type="checkbox" name="actif" ${c.actif ? 'checked' : ''}> Agence active</label>
    <div class="cdt-caces"><b>CACES® que ce centre peut faire passer</b>
      <p class="aide">Coche les catégories autorisées pour ce CDT. Si tu ne coches rien, aucune restriction n'est appliquée. À la création d'une session, une alerte prévient si une catégorie n'est pas proposée par le centre.</p>
      ${(S.referentiel.referentiels || []).map(r => { const cats = S.referentiel.categories.filter(x => x.referentiel_code === r.code); if (!cats.length) return '';
        return `<details class="vp-sec" ${cats.some(x => deja.has(r.code + '|' + x.code)) ? 'open' : ''}><summary><b>${esc(r.code)}</b> <span class="aide">${esc(r.libelle || '')}</span> <button type="button" class="lien" data-cdt-tout="${esc(r.code)}">Tout cocher / décocher</button></summary>
          <div>${cats.map(x => `<label class="case"><input type="checkbox" data-cdt="${esc(r.code)}|${esc(x.code)}" ${deja.has(r.code + '|' + x.code) ? 'checked' : ''}> ${esc(x.code)}${x.libelle ? ' <span class="aide">' + esc(x.libelle) + '</span>' : ''}</label>`).join(' ')}</div></details>`; }).join('')}</div>
    <div><b>Signature + cachet de l'agence</b>
      <div class="photo-cadre" style="max-width:260px">${url ? `<img src="${esc(url)}" style="max-width:100%" alt="cachet">` : '<i>Aucun</i>'}</div>
      <label class="bouton-fichier">🖋 Choisir l'image (PNG/JPEG)<input type="file" accept="image/*" hidden name="fichier"></label></div>
    <div class="pied-modale">${id ? '<button type="button" id="btn-suppr-agence" class="danger">🗑 Supprimer l\'agence</button>' : ''}
      <button class="principal" type="submit">Enregistrer</button></div></form>`);
  $('#btn-suppr-agence')?.addEventListener('click', async () => {
    const { count, error: e0 } = await sb.from('sessions_formation').select('id', { count: 'exact', head: true }).eq('centre_examen_id', id);
    if (e0) return erreurSupabase('Vérification de l\'agence', e0);
    if (count) return toast(`Impossible : ${count} session(s) utilisent cette agence. Décochez « Agence active » pour la masquer.`, 'erreur', 7000);
    if (!confirmer(`Supprimer définitivement l'agence « ${c.nom} » (${c.agence || 'sans raison sociale'}) ?`)) return;
    const { error } = await sb.from('centres_examen').delete().eq('id', id);
    if (error) return erreurSupabase('Suppression de l\'agence', error);
    if (c.signature_cachet_path) await sb.storage.from('caces-photos-stagiaires').remove([c.signature_cachet_path]);
    await chargerReferentiel(); toast('Agence supprimée'); fermerModale(); rendreParametresCarton();
  });
  $$('[data-cdt-tout]').forEach(b => b.addEventListener('click', ev => { ev.preventDefault(); const bx = $$('[data-cdt^="' + b.dataset.cdtTout + '|"]'), tout = bx.every(x => x.checked); bx.forEach(x => { x.checked = !tout; }); }));
  $('#form-agence').addEventListener('submit', async ev => {
    ev.preventDefault();
    const f = ev.target;
    try {
      const champs = { nom: f.nom.value.trim(), agence: f.agence.value.trim(), adresse: f.adresse.value.trim() || null,
        telephone: f.telephone.value.trim() || null, signataire: f.signataire.value.trim() || null,
        email_secretariat: f.email_secretariat.value.trim() || null, actif: f.actif.checked };
      let cid = id;
      if (id) { const { error } = await sb.from('centres_examen').update(champs).eq('id', id); if (error) throw error; }
      else { const { data, error } = await sb.from('centres_examen').insert(champs).select().single(); if (error) throw error; cid = data.id; }
      if (S.profil?.role === 'admin') {
        const { error: ed } = await sb.from('centre_categories').delete().eq('centre_id', cid); if (ed) throw ed;
        const lignes = $$('[data-cdt]:checked').map(x => { const [r, k] = x.dataset.cdt.split('|'); return { centre_id: cid, referentiel_code: r, categorie_code: k }; });
        if (lignes.length) { const { error: ei } = await sb.from('centre_categories').insert(lignes); if (ei) throw ei; }
      }
      const fic = f.fichier.files[0];
      if (fic) {
        const blob = await reduireImage(fic, 800), path = `organisme/cachet_${cid}.jpg`;
        const { error: e1 } = await sb.storage.from('caces-photos-stagiaires').upload(path, blob, { contentType: 'image/jpeg', upsert: true });
        if (e1) throw e1;
        const { error: e2 } = await sb.from('centres_examen').update({ signature_cachet_path: path }).eq('id', cid);
        if (e2) throw e2;
      }
      await chargerReferentiel(); toast('Agence enregistrée'); fermerModale(); rendreParametresCarton();
    } catch (e) { erreurSupabase('Enregistrement de l\'agence', e); }
  });
}

/* ---- Purge RGPD : anonymise les stagiaires des sessions clôturées (sauf ceux qui ont un titre délivré) ---- */
async function rendreRgpd() {
  const z = $('#zone-rgpd'); if (!z) return;
  const { data: p, error } = await sb.from('parametres_application').select('purge_active, purge_delai_jours').eq('id', 1).single();
  if (error) { z.innerHTML = ''; return erreurSupabase('Lecture des paramètres RGPD', error); }
  z.innerHTML = `<p class="aide">Après clôture d'une session, les données personnelles des stagiaires (nom, prénom, date de naissance, entreprise, civilité, e-mail, photo)
      peuvent être anonymisées automatiquement. Les stagiaires ayant un <b>titre délivré</b> sont conservés (vérification du titre par QR code, traçabilité) ;
      l'archivage réglementaire des dossiers (10 ans) se fait hors application (Galaxy). Les fichiers de photos déjà envoyés sur le Drive ne sont pas supprimés par cette purge.</p>
    <form class="formulaire" id="form-rgpd"><div class="grille-2">
      <label><input type="checkbox" name="actif" ${p.purge_active ? 'checked' : ''}> Purge activée</label>
      <label>Délai après clôture (jours) <input type="number" min="1" name="delai" value="${esc(p.purge_delai_jours)}"></label></div>
      <button class="principal" type="submit">Enregistrer</button>
      <button type="button" id="btn-purge" ${p.purge_active ? '' : 'disabled'}>Lancer la purge maintenant</button></form>`;
  $('#form-rgpd', z).addEventListener('submit', async ev => {
    ev.preventDefault();
    const { error: e } = await sb.from('parametres_application').update({ purge_active: ev.target.actif.checked, purge_delai_jours: Number(ev.target.delai.value) }).eq('id', 1);
    if (e) return erreurSupabase('Enregistrement', e); toast('Paramètres enregistrés'); rendreRgpd();
  });
  $('#btn-purge', z).addEventListener('click', async () => {
    if (!confirmer('Purger maintenant les sessions clôturées depuis plus de ' + p.purge_delai_jours + ' jours : photos, e-mails, dates de naissance et réponses détaillées supprimés ; identité des titulaires d\'un titre conservée ? Irréversible.')) return;
    try {
      // Les photos sont d'abord supprimées via l'API Storage (jamais par SQL), puis la base est purgée.
      const chemins = (await rpc('caces_purge_chemins_photos')) || [];
      const liste = chemins.map(c => (typeof c === 'string' ? c : Object.values(c)[0])).filter(Boolean);
      for (let i = 0; i < liste.length; i += 100) {
        const { error: er } = await sb.storage.from('caces-photos-stagiaires').remove(liste.slice(i, i + 100));
        if (er) throw er;
      }
      const n = await rpc('caces_purger_sessions_cloturees'); toast(n + ' stagiaire(s) traité(s), ' + liste.length + ' photo(s) supprimée(s)'); } catch (e) { erreurSupabase('Purge', e); }
  });
}


/* ---------- Logo de l'organisme : affiché sur les écrans (connexion, en-tête, test théorique, stagiaires) et sur les PDF ---------- */
function rendreLogoOrganisme() {
  const z = $('#zone-logo'); if (!z) return;
  const perso = !!LOGO.data;
  z.innerHTML = `<p class="aide">Image PNG, JPG ou SVG (fond transparent de préférence). Elle est redimensionnée automatiquement (largeur max. 600 px).
      ${perso ? 'Logo personnalisé en place.' : 'Logo BFS par défaut.'}</p>
    <div class="apercu-logo">${logoImg()}</div>
    <div class="barre-actions">
      <label class="bouton-fichier">📁 Choisir un logo <input type="file" id="fichier-logo" accept="image/png,image/jpeg,image/svg+xml,image/webp" hidden></label>
      ${perso ? '<button class="danger" id="retirer-logo">Revenir au logo BFS par défaut</button>' : ''}</div>`;
  $('#fichier-logo', z).addEventListener('change', async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try { await enregistrerLogoOrganisme(await fichierEnLogoPng(f)); } catch (e) { toast('Logo refusé : ' + e.message, 'erreur', 7000); }
  });
  $('#retirer-logo', z)?.addEventListener('click', async () => {
    if (!confirmer('Revenir au logo BFS par défaut ?')) return;
    await enregistrerLogoOrganisme(null);
  });
}

/** Lit l'image choisie, la ramène à 600 px de large maximum et la convertit en PNG (data URL). */
function fichierEnLogoPng(fichier) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onerror = () => reject(new Error('lecture impossible'));
    lecteur.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ce fichier n\'est pas une image lisible'));
      img.onload = () => {
        const l = Math.min(600, img.naturalWidth || 600), h = Math.round(l * (img.naturalHeight || l) / (img.naturalWidth || l));
        const c = document.createElement('canvas'); c.width = l; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, l, h);
        const png = c.toDataURL('image/png');
        if (png.length > 650000) return reject(new Error('image trop lourde même après réduction'));
        resolve(png);
      };
      img.src = lecteur.result;
    };
    lecteur.readAsDataURL(fichier);
  });
}

async function enregistrerLogoOrganisme(dataUrl) {
  const { error } = await sb.from('parametres_application').update({ logo_data: dataUrl }).eq('id', 1);
  if (error) return erreurSupabase('Enregistrement du logo', error);
  await chargerLogo();
  toast(dataUrl ? 'Logo enregistré.' : 'Logo BFS par défaut rétabli.');
  rendreLogoOrganisme();
  $$('.logo-entete').forEach(i => { i.src = logoSrc(); });
}

/** CACES® autorisés par centre : Set de « REF|CAT », ou null si le centre n'est pas restreint (aucune ligne). */
async function categoriesDuCentre(centreId) {
  if (!centreId) return null;
  const { data } = await sb.from('centre_categories').select('referentiel_code, categorie_code').eq('centre_id', centreId);
  return data && data.length ? new Set(data.map(x => x.referentiel_code + '|' + x.categorie_code)) : null;
}
