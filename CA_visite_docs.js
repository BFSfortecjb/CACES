/* © Jérémy Bizeul / Vigie-lance — CACES® : documents de la visite préalable à signer par les deux parties (PDF générés depuis la fiche de visite).
   1. Convention de mise à disposition du lieu (clauses exigées : référentiel RC 2020 V2 §4.2.6 et §4.4.2 ; prévention : recommandations R.48x §3.3).
   2. Compte-rendu de visite préalable (points validés, surfaces, charges, documents, conclusion).
   Modèles à faire valider par BFS avant usage (clauses générales : assurance, conditions financières). */
const MARGE_PDF = 15, LARGEUR_PDF = 180;

async function nouveauPdfVisite(titreCourt) {
  if (!window.jspdf) { toast('Bibliothèque PDF non chargée (connexion ?).', 'erreur'); return null; }
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' }), logo = await imageEnDataUrl('assets/logo_bfs.png').catch(() => null);
  let y = 20;
  const place = h => { if (y + h > 278) { doc.addPage(); y = 20; } };
  const P = {
    doc, get y() { return y; },
    entete(titre, sous) {
      if (logo) { try { doc.addImage(logo, 'PNG', MARGE_PDF, 10, 28, 11); } catch (e) { /* logo facultatif */ } }
      doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text(titre, 105, 28, { align: 'center' });
      if (sous) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90); doc.text(sous, 105, 34, { align: 'center' }); doc.setTextColor(0); }
      y = 42;
    },
    h(txt) { place(12); y += 2; doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(txt, MARGE_PDF, y); y += 6; },
    p(txt, o = {}) {
      doc.setFont('helvetica', o.gras ? 'bold' : 'normal'); doc.setFontSize(o.taille || 10);
      const l = doc.splitTextToSize(String(txt), LARGEUR_PDF - (o.retrait || 0)); place(l.length * 4.6 + 1);
      doc.text(l, MARGE_PDF + (o.retrait || 0), y); y += l.length * 4.6 + (o.apres ?? 1.5);
    },
    puces(items) { items.forEach(t => P.p('- ' + t, { retrait: 4, apres: 0.8 })); y += 1; },
    espace(n) { y += n; },
    champ(label, val) { P.p(`${label} : ${val || '................................................'}`); },
    signatures(gauche, droite, date) {
      place(52); y += 4; doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
      doc.text(date ? `Fait à ......................................, le ${dateFr(date)}` : 'Fait à ......................................, le ....... / ....... / ...........', MARGE_PDF, y); y += 8;
      [[gauche, MARGE_PDF], [droite, MARGE_PDF + 92]].forEach(([b, x]) => {
        doc.setFont('helvetica', 'bold'); doc.text(b.titre, x, y); doc.setFont('helvetica', 'normal');
        doc.text(doc.splitTextToSize(b.nom || '', 84), x, y + 5); doc.text('Mention « lu et approuvé », signature et cachet :', x, y + 14);
        doc.setDrawColor(150); doc.rect(x, y + 17, 84, 26);
        if (b.signature) { try { doc.addImage(b.signature, 'PNG', x + 2, y + 18, 80, 24); } catch (e) { /* signature illisible : cadre laissé vide */ } }
      });
      y += 46;
    },
    enregistrer(nom) {
      const n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(110); doc.text(`${titreCourt} — page ${i}/${n}`, 105, 290, { align: 'center' }); }
      doc.save(nom);
    },
  };
  return P;
}
const dateLongue = d => d ? dateFr(d) : '...... / ...... / ..........';
const nomFichier = (pref, client) => `${pref}_${String(client || 'client').replace(/[^\w-]+/g, '_')}.pdf`;
const casesPdf = (v, ok) => (v ? '[x] ' : '[ ] ') + ok;


/* ===== Signature tactile (doigt, stylet ou souris) : un cadre par partie ===== */
function plotSignature(id, titre) {
  return `<div class="sig-pad"><b>${esc(titre)}</b><canvas id="${id}" width="700" height="240" style="width:100%;max-width:560px;height:auto;border:2px dashed #bbb;border-radius:8px;background:#fff;touch-action:none;display:block"></canvas><button type="button" data-sig-eff="${id}">Effacer</button></div>`;
}
function brancherSignature(racine, id) {
  const c = racine.querySelector('#' + id), g = c.getContext('2d'); let dessine = false;
  g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#111'; c.dataset.trace = '';
  const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  c.addEventListener('pointerdown', e => { dessine = true; c.setPointerCapture(e.pointerId); const [x, y] = pos(e); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y + 0.1); g.stroke(); c.dataset.trace = '1'; e.preventDefault(); });
  c.addEventListener('pointermove', e => { if (!dessine) return; const [x, y] = pos(e); g.lineTo(x, y); g.stroke(); e.preventDefault(); });
  const fin = () => { dessine = false; };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => c.addEventListener(n, fin));
  racine.querySelector(`[data-sig-eff="${id}"]`).onclick = () => { g.clearRect(0, 0, c.width, c.height); c.dataset.trace = ''; };
}
const lireSignature = (racine, id) => { const c = racine.querySelector('#' + id); return c && c.dataset.trace ? c.toDataURL('image/png') : null; };

/** Fenêtre de signature des deux parties, puis génération du PDF signé (ou vierge si rien n'est signé). */
function dialogueSignaturesCr(v) {
  const ouv = document.getElementById('modale-doc'); if (ouv) ouv.remove();
  const o = document.createElement('div'); o.id = 'modale-doc'; o.className = 'modale-fond'; o.style.zIndex = 10000;
  o.innerHTML = `<div class="modale"><div class="entete-modale"><h3>Compte-rendu de visite — signatures</h3><button class="icone" type="button" id="cr-x">✕</button></div><div class="corps-modale">
    <p class="aide">Fais signer sur la tablette, ou laisse les cadres vides pour imprimer et signer sur papier.</p>
    ${plotSignature('sig-bfs', 'Pour BFS (testeur)')}${plotSignature('sig-cli', 'Pour l\'entreprise : ' + (v.contact_client || v.client || ''))}
    <div class="pied-modale"><button type="button" id="cr-fermer">Annuler</button><button class="principal" id="cr-ok">Générer le PDF</button></div></div></div>`;
  document.body.appendChild(o);
  brancherSignature(o, 'sig-bfs'); brancherSignature(o, 'sig-cli');
  const fermer = () => o.remove(); o.querySelector('#cr-x').onclick = fermer; o.querySelector('#cr-fermer').onclick = fermer;
  o.querySelector('#cr-ok').onclick = async () => {
    const sb_ = lireSignature(o, 'sig-bfs'), sc = lireSignature(o, 'sig-cli');
    try { await compteRenduVisitePdf(v, { bfs: sb_, client: sc }); fermer(); } catch (err) { toast('Génération impossible : ' + (err.message || err), 'erreur'); }
  };
}

/* ============ 1. Convention de mise à disposition ============ */
function conventionVisiteDialogue(v) {
  const centres = (S.referentiel && S.referentiel.centres || []).filter(c => c.agence || c.signataire);
  const ouv = document.getElementById('modale-doc'); if (ouv) ouv.remove();
  const o = document.createElement('div'); o.id = 'modale-doc'; o.className = 'modale-fond'; o.style.zIndex = 10000;
  const surfMax = Math.max(0, ...Object.values(v.surfaces || {}).map(Number).filter(n => !isNaN(n)));
  o.innerHTML = `<div class="modale"><div class="entete-modale"><h3>Convention de mise à disposition</h3><button class="icone" type="button" id="cv-x">✕</button></div><div class="corps-modale"><form class="formulaire" id="cv-f">
    <p class="aide">Le PDF reprend les données de la visite. Complète les champs ci-dessous (ou laisse-les vides pour les remplir à la main sur le papier).</p>
    <label>Organisme testeur (agence BFS) <select name="centre">${centres.map((c, i) => `<option value="${i}">${esc(c.agence || c.nom)}</option>`).join('') || '<option value="">— à compléter à la main —</option>'}</select></label>
    <label>Représentant du client (nom et fonction) <input name="rep" value="${esc(v.contact_client || '')}"></label>
    <div class="grille-2"><label>Mise à disposition du <input type="date" name="du"></label><label>au <input type="date" name="au"></label></div>
    <label>Périodes de mise à disposition exclusive (jours, horaires) <input name="excl" placeholder="ex. les jours de test, de 8 h à 17 h"></label>
    <label>Engin ou matériel du client prêté ou loué pour les tests <select name="materiel"><option value="non">Non</option><option value="oui">Oui</option></select></label>
    <label>Conditions financières <input name="fin" placeholder="ex. à titre gracieux"></label>
    <p class="aide">Signatures sur la tablette (facultatif — laisse vide pour signer sur papier) :</p>
    ${plotSignature('sig-bfs', 'Pour BFS')}${plotSignature('sig-cli', 'Pour l\'entreprise')}
    <div class="pied-modale"><button type="button" id="cv-fermer">Annuler</button><button class="principal">Générer le PDF</button></div></form></div></div>`;
  document.body.appendChild(o);
  brancherSignature(o, 'sig-bfs'); brancherSignature(o, 'sig-cli');
  const fermer = () => o.remove(); o.querySelector('#cv-x').onclick = fermer; o.querySelector('#cv-fermer').onclick = fermer;
  o.querySelector('#cv-f').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target;
    try { await conventionVisitePdf(v, { centre: centres[Number(f.centre.value)] || {}, rep: f.rep.value.trim(), du: f.du.value, au: f.au.value, excl: f.excl.value.trim(), materiel: f.materiel.value === 'oui', fin: f.fin.value.trim(), surf: surfMax, sig: { bfs: lireSignature(o, 'sig-bfs'), client: lireSignature(o, 'sig-cli') } }); fermer(); }
    catch (err) { toast('Génération impossible : ' + (err.message || err), 'erreur'); }
  });
}

async function conventionVisitePdf(v, o) {
  const P = await nouveauPdfVisite('Convention de mise à disposition — BFS CACES'); if (!P) return;
  const cats = (v.categories || []).map(c => `${c.referentiel_code} ${c.categorie_code}`).join(', ') || '................';
  P.entete('CONVENTION DE MISE À DISPOSITION D\'UN LIEU DE TESTS CACES®', 'Tests réalisés en dehors d\'un centre de déroulement de tests certifié');
  P.h('Entre les soussignés');
  P.p(`L'organisme testeur : ${o.centre.agence || '................................'}${o.centre.adresse ? ', ' + o.centre.adresse : ''}, représenté par ${o.centre.signataire || '................................'}, ci-après « l'organisme testeur »,`);
  P.p(`Et l'entreprise d'accueil : ${v.client || '................................'}, représentée par ${o.rep || '................................'}, ci-après « l'entreprise »,`);
  P.p('Il est convenu ce qui suit, conformément au référentiel de certification CACES® RC 2020 V2 (§4.2.6 et §4.4.2) et aux recommandations CACES® (annexe 4).');
  P.h('Article 1 — Objet et lieu exact de réalisation des tests');
  P.p(`L'entreprise met à la disposition de l'organisme testeur le lieu suivant : ${v.adresse_site || '................................................'}, pour la réalisation des tests CACES® des catégories : ${cats}.`);
  P.h('Article 2 — Durée et périodes de mise à disposition exclusive');
  P.p(`Durée de mise à disposition : du ${dateLongue(o.du)} au ${dateLongue(o.au)}.`);
  P.p(`Périodes de mise à disposition exclusive : ${o.excl || '................................................'}. Pendant ces périodes, la zone d'évolution est réservée aux tests, sans co-activité ni circulation de tiers.`);
  P.h('Article 3 — Circuits de déroulement des tests');
  P.p(`L'entreprise donne son accord pour la mise en place et le balisage des circuits de déroulement des tests dans la zone d'évolution${o.surf ? ' (surface relevée à la visite : ' + o.surf + ' m²)' : ''}.`);
  P.h('Article 4 — Accueil de tiers');
  P.p("L'entreprise autorise, de façon non restrictive, l'accueil de tiers sur le lieu : candidats, personnels, auditeurs de l'organisme certificateur, etc.");
  P.h('Article 5 — Accès et stationnement');
  P.p("L'entreprise précise et autorise les conditions d'accès et de stationnement des équipements utilisés pour les tests (camions, remorques, porte-engins, etc.) : ................................................");
  P.h('Article 6 — Installations mises à disposition des candidats');
  P.puces(['une salle aérée, éclairée et à température de confort, avec tables et chaises pour au moins 7 personnes ;', 'une source d\'eau potable permettant de délivrer au moins 3 litres d\'eau fraîche par personne et par jour ;', 'un local pour changer de vêtements, préchauffé en hiver ;', 'des sanitaires hommes et femmes séparés, aérés, éclairés et chauffés, avec arrivée d\'eau chaude ;', 'une zone d\'attente sécurisée pour les candidats.']);
  P.h('Article 7 — Communication et publicité');
  P.p("L'entreprise autorise l'organisme testeur à communiquer sur ses activités de tests CACES® réalisées sur le lieu (hors données confidentielles de l'entreprise).");
  P.h('Article 8 — Engins et matériels mis à disposition par l\'entreprise');
  P.p(casesPdf(!o.materiel, 'Aucun engin ni matériel de l\'entreprise n\'est utilisé pour les tests.')); P.p(casesPdf(o.materiel, 'Engin(s) / matériel(s) de l\'entreprise prêtés ou loués pour les tests : désignation, marque, modèle, n° de série, capacité nominale : ................................................'));
  P.p("Pour tout engin ou accessoire mis à disposition, l'entreprise s'engage à remettre à l'organisme testeur, à chaque mise à disposition : un certificat de conformité établi par le chef d'entreprise ; un rapport de vérification générale périodique valide, vierge ou accompagné du document attestant la levée des observations (vérification non réalisée le jour du test) ; la notice d'instructions. Les documents de location éventuels sont conservés dans le dossier de session.");
  P.h('Article 9 — Prévention des risques');
  P.p("Avant le début de l'intervention, les parties procèdent à l'inspection commune des lieux de travail, des installations et des matériels mis à disposition, et arrêtent d'un commun accord un plan de prévention écrit comportant les mesures à prendre par chacun. Si les tests ont lieu sur un chantier soumis à coordination SPS, le PPSPS de l'entreprise de travaux mentionne l'intervention de l'organisme testeur. Les parties vérifient conjointement les conditions d'assurance du testeur et des salariés de l'entreprise pendant les tests, et l'entreprise vérifie la portée et la validité de l'autorisation de conduite du testeur.");
  P.h('Article 10 — Assurances');
  P.p("Chaque partie atteste être couverte par une assurance de responsabilité civile en cours de validité pour l'activité exercée sur le lieu.");
  P.h('Article 11 — Conditions financières');
  P.p(`Conditions financières : ${o.fin || '................................................'}.`);
  P.p('Document établi en deux exemplaires originaux, un pour chaque partie.', { taille: 9 });
  P.signatures({ titre: "Pour l'organisme testeur", nom: [o.centre.agence, o.centre.signataire].filter(Boolean).join(' — '), signature: o.sig && o.sig.bfs }, { titre: "Pour l'entreprise", nom: [v.client, o.rep].filter(Boolean).join(' — '), signature: o.sig && o.sig.client }, o.sig && (o.sig.bfs || o.sig.client) ? new Date().toISOString().slice(0, 10) : null);
  P.enregistrer(nomFichier('Convention_mise_a_disposition', v.client));
}

/* ============ 2. Compte-rendu de visite préalable ============ */
async function compteRenduVisitePdf(v, sig) {
  const P = await nouveauPdfVisite('Compte-rendu de visite préalable — BFS CACES'); if (!P) return;
  const pts = v.points || {}, charges = pts._charges || {}, dd = etatDocsVisite(pts, v.fichiers, v.attente || {});
  P.entete('COMPTE-RENDU DE VISITE PRÉALABLE', 'Tests CACES® chez le client — site non certifié');
  P.champ('Client / entreprise', v.client); P.champ('Adresse exacte du site des tests', v.adresse_site);
  P.champ('Date de la visite', v.date_visite ? dateFr(v.date_visite) : ''); P.champ('Personne rencontrée (nom, fonction)', v.contact_client);
  P.champ('Catégories envisagées', (v.categories || []).map(c => `${c.referentiel_code} ${c.categorie_code}`).join(', '));
  POINTS_VISITE.forEach(g => {
    P.h(g.titre);
    g.points.forEach(([k, l]) => {
      const etat = pts[k + '_nc'] ? 'Non concerné' : pts[k + '_plus_tard'] && !pts[k] ? 'Document à recevoir' : pts[k] ? 'Validé' : 'NON VALIDÉ';
      const doc = POINTS_AVEC_DOC.includes(k) && !pts[k + '_nc'] ? (dd.attente.includes(k) ? ' — document à transmettre' : dd.manquants.includes(k) ? ' — document manquant' : (pts[k] || pts[k + '_plus_tard'] ? ' — document joint' : '')) : '';
      P.p(`[${etat === 'Validé' || etat === 'Non concerné' ? 'x' : ' '}] ${l} — ${etat}${doc}`, { retrait: 2, taille: 9, apres: 0.8 });
    });
  });
  (v.categories || []).forEach(c => {
    const cle = `${c.referentiel_code}|${c.categorie_code}`, ex = exigenceCategorie(c.referentiel_code, c.categorie_code), reg = regleEngin(c.referentiel_code, c.categorie_code), st = charges[cle];
    P.h(`Exigences de l'annexe 4 — ${c.referentiel_code} ${c.categorie_code}`);
    if (ex.surface) P.p(`Surface de la zone d'évolution : relevée ${v.surfaces && v.surfaces[cle] ? v.surfaces[cle] + ' m²' : '........ m²'} (minimum ${ex.surface} m²)`, { taille: 9 });
    ex.lignes.forEach((l, i) => P.p(`[${pts['cat:' + cle + ':' + i] ? 'x' : ' '}] ${l}`, { retrait: 2, taille: 9, apres: 0.8 }));
    if (st) {
      const cap = Number(st.reel) || Number(st.prev) || 0, lib = (reg && reg.libelle_capacite) || 'Capacité nominale';
      P.p(`${lib} : prévisible ${st.prev || '.....'} kg — réelle ${st.reel ? st.reel + ' kg' : 'à confirmer à la livraison de l\'engin'}`, { gras: true, taille: 9 });
      typesCharge(c.referentiel_code, c.categorie_code).forEach(t => {
        const ls = (st.lignes || []).filter(l => l.code === t.code), n = ls.filter(l => ligneChargeOk(t, l, cap)).reduce((a, l) => a + (Number(l.nb) || 0), 0);
        P.p(`${t.libelle} (${t.pct_min != null ? 'au moins ' + t.pct_min + ' % de la capacité' : 'masse à indiquer'}${t.hauteur_min != null ? ', hauteur d\'au moins ' + t.hauteur_min + ' m' : ''}${t.longueur_min != null ? ', longueur d\'au moins ' + t.longueur_min + ' m' : ''}) : ${n} / ${t.nb_requis} charge(s) conforme(s)`, { retrait: 2, taille: 9, apres: 0.6 });
        ls.forEach(l => P.p(`${l.nb || 1} x ${l.kg || '...'} kg${l.h ? ', hauteur ' + l.h + ' m' : ''}${l.l ? ', longueur ' + l.l + ' m' : ''}${cap && l.kg ? ' (' + (Math.round(1000 * Number(l.kg) / cap) / 10) + ' %)' : ''}${l.note ? ' — ' + l.note : ''}`, { retrait: 8, taille: 8, apres: 0.4 }));
      });
    }
  });
  P.h('Observations, non-conformités et actions correctives'); P.p(v.observations || '................................................................................................................');
  const attCap = Object.entries(charges).filter(([, s]) => !Number(s.reel)).map(([k]) => k.replace('|', ' '));
  const manq = [];
  POINTS_VISITE.forEach(g => g.points.forEach(([k, l]) => { if (!pts[k] && !pts[k + '_nc'] && !pts[k + '_plus_tard']) manq.push(l); }));
  if (!(v.categories || []).length) manq.push('Aucune catégorie visée');
  (v.categories || []).forEach(c => { const cle = `${c.referentiel_code}|${c.categorie_code}`, ex = exigenceCategorie(c.referentiel_code, c.categorie_code);
    if (ex.surface && !(Number(v.surfaces && v.surfaces[cle]) >= ex.surface)) manq.push(`${cle} : surface insuffisante ou non relevée`);
    ex.lignes.forEach((l, i) => { if (!pts['cat:' + cle + ':' + i]) manq.push(`${cle} : ${l}`); });
    const st = charges[cle], cap = st ? (Number(st.reel) || Number(st.prev) || 0) : 0;
    typesCharge(c.referentiel_code, c.categorie_code).forEach(t => { const n = ((st && st.lignes) || []).filter(l => l.code === t.code && ligneChargeOk(t, l, cap)).reduce((a, l) => a + (Number(l.nb) || 0), 0); if (n < t.nb_requis) manq.push(`${cle} : ${t.libelle} (${n}/${t.nb_requis})`); }); });
  const conf = !manq.length && !dd.attente.length && !dd.manquants.length && !attCap.length;
  P.h('Conclusion');
  if (manq.length) P.puces(['Points restant à valider : ' + manq.slice(0, 12).join(' ; ') + (manq.length > 12 ? ' ; …' : '')]);
  P.p(conf ? 'Le site réunit les exigences : visite CONFORME.' : 'Le site ne peut pas encore être déclaré conforme : la formation reste bloquée tant que les éléments ci-dessous ne sont pas apportés.', { gras: true });
  if (dd.attente.length) P.p('Documents à transmettre : ' + dd.attente.map(libPointVisite).join(' ; '), { retrait: 2, taille: 9 });
  if (dd.manquants.length) P.p('Documents manquants : ' + dd.manquants.map(libPointVisite).join(' ; '), { retrait: 2, taille: 9 });
  if (attCap.length) P.p("Capacité réelle de l'engin à confirmer à la livraison : " + attCap.join(' ; '), { retrait: 2, taille: 9 });
  P.signatures({ titre: "Pour l'organisme testeur (BFS)", nom: S.profil ? `${S.profil.prenom || ''} ${S.profil.nom || ''}`.trim() : '', signature: sig && sig.bfs }, { titre: "Pour l'entreprise", nom: [v.client, v.contact_client].filter(Boolean).join(' — '), signature: sig && sig.client }, sig && (sig.bfs || sig.client) ? new Date().toISOString().slice(0, 10) : null);
  P.enregistrer(nomFichier('Compte_rendu_visite', v.client));
}
