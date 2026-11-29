/* © Jérémy Bizeul / Vigie-lance — CACES® : dossier de prévention d'une session de tests chez le client (A4 portrait).
   Page 1 : fiche d'inspection commune préalable. Pages 2-3 : plan de prévention (9 rubriques).
   EU = entreprise utilisatrice (le client), EE = entreprise extérieure (BFS). Références : Code du travail R4512-2 à R4512-12.
   Aucune donnée inventée : tout champ non connu reste vide. Les conditions d'organisation des tests hors centre relèvent de l'organisme certificateur. */
const PDP_BLEU = [63, 120, 171], PDP_BLEU_F = [43, 95, 147], PDP_M = 12, PDP_L = 186;

const PDP_POINTS_INSPECTION = [
  ['Plateau d\'évaluation pratique', ['Emplacement du plateau', 'Sol : nature, état, pente, revêtement', 'Dimensions et éclairage', 'Balisage et interdiction d\'accès aux tiers pendant les épreuves']],
  ['Circulations', ['Circulation des piétons et des véhicules de l\'EU à proximité ; croisements avec l\'activité normale ; sens, vitesse, consignes d\'arrêt']],
  ['Engins et charges', ['Engin fourni par l\'EU ou l\'EE ; état et vérifications périodiques à jour ; correspondance avec la catégorie testée', 'Charges d\'épreuve et accessoires ; énergie (batterie, gaz, thermique), zone de recharge ou de ravitaillement']],
  ['Obstacles', ['Lignes électriques aériennes, portiques, racks, quais, fosses, trémies, bords de quai ; hauteurs libres']],
  ['Candidats et testeur', ['Zone d\'attente hors du plateau ; EPI exigés ; consignes d\'évacuation et point de rassemblement', 'Présence permanente du testeur et pouvoir d\'arrêt immédiat de l\'épreuve']],
  ['Locaux mis à disposition', ['Salle pour les épreuves théoriques, sanitaires, stationnement, stockage du matériel de test']],
  ['Météo et secours', ['Épreuve en extérieur : vent, pluie, verglas, visibilité', 'Secouristes, trousse, défibrillateur, accès des secours, moyens d\'alerte']],
  ['Coactivité résiduelle', ['Activités que l\'EU continue pendant la session']],
];

/* Lignes proposées : elles dépendent des catégories visées et de l'engin (fourni par l'EU ou l'EE). Qui = EU ou EE, jamais les deux ;
   une mesure partagée se met sur deux lignes. Tout est modifiable dans la fenêtre avant génération : c'est une proposition à valider. */
function pdpLignes(cats, enginPar) {
  const refs = (cats || []).map(c => String(c.referentiel_code || '')), a = pre => refs.some(r => r.startsWith(pre));
  const eg = enginPar === 'EE' ? 'EE' : 'EU';
  const risques = [
    { t: 'Circulation d\'engins et de véhicules de l\'EU à proximité du plateau ; croisements avec les piétons', o: 'EU', m: 'Plateau séparé de la circulation de l\'EU ; sens, vitesse et consignes d\'arrêt communiqués', q: 'EU' },
    { t: 'Présence de tiers (salariés de l\'EU, visiteurs) sur ou près du plateau pendant les épreuves', o: 'Coact.', m: 'Plateau balisé ; accès interdit aux tiers pendant les épreuves', q: 'EE' },
    { t: 'Candidats en attente ou en déplacement hors de la zone balisée', o: 'EE', m: 'Zone d\'attente hors du plateau ; candidats accompagnés', q: 'EE' },
    { t: 'Engin en essai : heurt, renversement, chute de charge', o: 'EE', m: 'Un seul candidat en conduite ; testeur présent, pouvoir d\'arrêt immédiat', q: 'EE' },
    { t: 'Obstacles : lignes électriques aériennes, portiques, racks, quais, fosses, trémies, bords de quai', o: 'EU', m: 'Obstacles signalés ou balisés par l\'EU ; hauteurs libres communiquées', q: 'EU' },
    { t: 'Énergie de l\'engin (batterie, gaz, thermique) : recharge, ravitaillement, incendie, explosion', o: eg, m: 'Zone de recharge ou de ravitaillement dédiée ; interdiction de fumer', q: eg, eng: true },
    { t: 'Épreuve en extérieur : vent, pluie, verglas, visibilité', o: 'EE', m: 'Épreuve arrêtée ou reportée par le testeur selon la météo', q: 'EE' },
    { t: 'Sol du plateau : nature, état, pente, revêtement', o: 'EU', m: 'Sol dégagé et en bon état ; défauts signalés avant les épreuves', q: 'EU' },
    { t: 'Activité normale du client maintenue pendant la session (coactivité résiduelle)', o: 'EU', m: 'Activités maintenues décrites à l\'inspection commune', q: 'EU' },
  ];
  const phases = [
    { t: 'Balisage du plateau d\'évaluation et interdiction d\'accès aux tiers pendant les épreuves', q: 'EE' },
    { t: 'Un seul candidat en conduite à la fois sur le plateau (sauf organisation différente décrite)', q: 'EE' },
    { t: 'Pouvoir d\'arrêt immédiat de l\'épreuve par le testeur, présent en permanence', q: 'EE' },
    { t: 'Consignes de circulation : sens, vitesse, consignes d\'arrêt, croisements piétons / véhicules', q: 'EU' },
    { t: 'Zone d\'attente des candidats hors du plateau', q: 'EE' },
    { t: 'Manutention des charges d\'épreuve et des accessoires', q: eg, eng: true },
    { t: 'Recharge ou ravitaillement de l\'engin : zone dédiée, risques incendie et explosion', q: eg, eng: true },
    { t: 'Épreuve en extérieur : critères d\'arrêt selon la météo', q: 'EE' },
    { t: 'Obstacles aériens ou au sol : signalisation, balisage, mise hors tension si besoin', q: 'EU' },
  ];
  const instr = [
    { t: 'Accueil sécurité de l\'EU aux candidats et au testeur : consignes du site, évacuation, point de rassemblement', q: 'EU' },
    { t: 'EPI exigés des candidats : chaussures, casque, gilet, gants, tenue', q: 'EU' },
    { t: 'Engin : vérifications périodiques à jour, correspondance avec la catégorie testée, notice présente', q: eg, eng: true },
    { t: 'Charges d\'épreuve et accessoires fournis et en bon état', q: eg, eng: true },
    { t: 'Locaux : salle pour les épreuves théoriques, sanitaires, stationnement, stockage du matériel de test', q: 'EU' },
    { t: 'Entretien des locaux et installations mis à disposition (répartition en annexe)', q: 'EU' },
    { t: 'Participation des travailleurs aux travaux de l\'autre entreprise et commandement : interlocuteur désigné par l\'EU', q: 'EU' },
    { t: 'Participation des travailleurs aux travaux de l\'autre entreprise et commandement : interlocuteur désigné par l\'EE (testeur)', q: 'EE' },
  ];
  if (a('R489') || a('R485')) {
    risques.splice(4, 0, { t: 'Stockage et gerbage : charges en hauteur, racks, chute de charge sur le plateau', o: 'Coact.', m: 'Zone sous la charge dégagée ; racks et palettes vérifiés avant l\'épreuve', q: 'EU' });
    phases.splice(6, 0, { t: 'Gerbage et dégerbage des charges d\'épreuve : zone dégagée sous la charge', q: 'EE' });
  }
  if (a('R486')) {
    risques.splice(4, 0, { t: 'Chute de hauteur depuis la plate-forme ; stabilité de la nacelle (sol portant, stabilisateurs)', o: 'EE', m: 'Harnais porté et contrôle de l\'engin avant épreuve ; sol portant vérifié', q: 'EE' });
    phases.splice(3, 0, { t: 'Vérification avant épreuve : stabilisateurs, sol portant, harnais, dispositifs de sécurité de la nacelle', q: 'EE' });
  }
  if (a('R482')) {
    risques.splice(4, 0, { t: 'Terrain : pente, fouilles, talus, réseaux enterrés, sol meuble ; poussières et bruit', o: 'EU', m: 'Zone d\'évolution reconnue avec l\'EU ; réseaux et fouilles signalés', q: 'EU' });
    phases.splice(3, 0, { t: 'Chargement et déchargement de l\'engin (porte-engins, rampes) : zone dégagée, guidage', q: eg, eng: true });
  }
  return { risques, phases, instr };
}

async function planPreventionPdf(v, o) {
  if (!window.jspdf) { toast('Bibliothèque PDF non chargée (connexion ?).', 'erreur'); return; }
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), logo = await imageEnDataUrl('assets/logo_bfs.png').catch(() => null);
  const dateEtab = new Date().toISOString().slice(0, 10);
  let y = 0;
  const noir = () => { doc.setTextColor(0); doc.setDrawColor(120); doc.setLineWidth(0.2); };
  const txt = (t, x, yy, tail = 7.5, gras = false, couleur, align) => { doc.setFont('helvetica', gras ? 'bold' : 'normal'); doc.setFontSize(tail); if (couleur) doc.setTextColor(...couleur); doc.text(t, x, yy, align ? { align } : undefined); noir(); };
  const lignes = (t, w, tail = 7.5, gras = false) => { doc.setFont('helvetica', gras ? 'bold' : 'normal'); doc.setFontSize(tail); return doc.splitTextToSize(String(t), w); };
  const saut = h => { if (y + h > 280) { doc.addPage(); y = 14; } };
  const entetePage = titre => {
    if (logo) { try { doc.addImage(logo, 'PNG', PDP_M, 8, 24, 9); } catch (e) { /* logo facultatif */ } }
    txt(titre, 105, 13, 13, true, null, 'center'); txt(`Version 1 — établi le ${dateFr(dateEtab)}`, PDP_M + PDP_L, 17, 7, false, null, 'right'); y = 21;
  };
  const bandeau = (n, titre) => {
    saut(10); doc.setFillColor(...PDP_BLEU); doc.rect(PDP_M, y, PDP_L, 6, 'F'); doc.setFillColor(...PDP_BLEU_F); doc.rect(PDP_M, y, 7, 6, 'F');
    txt(String(n), PDP_M + 3.5, y + 4.3, 9, true, [255, 255, 255], 'center');
    txt(titre, PDP_M + 10, y + 4.2, 9, true, [255, 255, 255]); y += 7.2;
  };
  const champs = (liste, cols = 2) => {   // [[label, valeur]] en grille de champs encadrés
    const w = (PDP_L - (cols - 1) * 3) / cols;
    for (let i = 0; i < liste.length; i += cols) {
      saut(10); let h = 7.5;
      liste.slice(i, i + cols).forEach(([l, val], j) => { const x = PDP_M + j * (w + 3), lg = lignes(val || '', w - 3); h = Math.max(h, 3.6 + lg.length * 3.2 + 1.2); });
      liste.slice(i, i + cols).forEach(([l, val], j) => { const x = PDP_M + j * (w + 3); txt(l, x, y + 2.6, 6.5, false, [90, 90, 90]); doc.rect(x, y + 3.2, w, h - 3.2); if (val) doc.text(lignes(val, w - 3), x + 1.5, y + 6.6); });
      y += h + 1;
    }
  };
  const cercle = (x, yy, label, plein) => { if (plein) doc.setFillColor(...PDP_BLEU_F); doc.circle(x, yy, 1.4, plein ? 'FD' : 'S'); doc.setFillColor(255, 255, 255); if (label) txt(label, x + 2.4, yy + 1, 7); };
  const case_ = (x, yy, label) => { doc.rect(x - 1.5, yy - 1.5, 3, 3); if (label) txt(label, x + 2.4, yy + 1, 7); };
  const coches = (items, cols = 2) => { const w = PDP_L / cols; for (let i = 0; i < items.length; i += cols) { saut(5); items.slice(i, i + cols).forEach((t, j) => { case_(PDP_M + 2 + j * w, y + 1.5, ''); doc.text(lignes(t, w - 8)[0], PDP_M + 5.5 + j * w, y + 2.5); }); y += 5; } };
  // Tableau à mesures : colonnes À FAIRE ? / QUI ? / FAIT ?
  const tableauMesures = (titre1, rows) => {
    const wT = PDP_L - 84;
    saut(14); doc.setFillColor(230, 238, 246); doc.rect(PDP_M, y, PDP_L, 5.5, 'F'); doc.rect(PDP_M, y, PDP_L, 5.5);
    txt(titre1, PDP_M + 1.5, y + 3.8, 7, true); txt('À FAIRE ?', PDP_M + wT + 2, y + 3.8, 7, true); txt('QUI ?', PDP_M + wT + 26, y + 3.8, 7, true); txt('FAIT ?', PDP_M + wT + 46, y + 3.8, 7, true); y += 5.5;
    rows.forEach(r => {
      const lg = lignes(r.t, wT - 3), h = Math.max(5.4, lg.length * 3.2 + 2.2); saut(h);
      doc.rect(PDP_M, y, PDP_L, h); [wT, wT + 24, wT + 44].forEach(dx => doc.line(PDP_M + dx, y, PDP_M + dx, y + h));
      if (r.t) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.text(lg, PDP_M + 1.5, y + 3.6); }
      const cy = y + h / 2, plein = !!r.t && !r.nc;
      cercle(PDP_M + wT + 3.5, cy, 'OUI', plein); cercle(PDP_M + wT + 13, cy, 'NON', !!r.nc); cercle(PDP_M + wT + 27.5, cy, 'EU', plein && r.q === 'EU'); cercle(PDP_M + wT + 36, cy, 'EE', plein && r.q === 'EE');
      cercle(PDP_M + wT + 47.5, cy, 'OUI'); cercle(PDP_M + wT + 57, cy, 'NON'); txt('le :', PDP_M + wT + 66, cy + 1, 6.5); doc.line(PDP_M + wT + 70, cy + 1.2, PDP_M + PDP_L - 1, cy + 1.2);
      y += h;
    });
    y += 3;
  };
  const centre = o.centre || {}, L = o.lignes || pdpLignes(v.categories, 'EU');
  const cats = (v.categories || []).map(c => `${c.referentiel_code} ${c.categorie_code}`).join(', ');
  const EU = v.client || '', EE = [centre.agence || 'BFS (Bretagne Formation Sécurité)', centre.adresse].filter(Boolean).join(', ');

  /* ===== Page 1 : fiche d'inspection commune préalable ===== */
  entetePage('FICHE D\'INSPECTION COMMUNE PRÉALABLE');
  txt('Tests CACES® réalisés chez l\'entreprise utilisatrice (hors centre de test) — Code du travail, art. R4512-2 à R4512-12', 105, y + 1, 7.5, false, [90, 90, 90], 'center'); y += 5;
  champs([['Entreprise utilisatrice (EU)', EU], ['Entreprise extérieure (EE)', EE], ['Lieu précis (site, bâtiment, plateau)', v.adresse_site], ['Date de l\'inspection', o.dateInspection ? dateFr(o.dateInspection) : '']]);
  champs([['EU — représentant (nom, fonction)', o.repEu || v.contact_client], ['EE — testeur / représentant', o.testeur], ['Sous-traitants éventuels', '']], 3);
  txt('Participants à l\'inspection commune', PDP_M, y + 2, 8, true); y += 4;
  for (let i = 0; i < 2; i++) champs([['Nom, fonction', ''], ['Entreprise (EU / EE / sous-traitant)', '']]);
  txt('Points inspectés', PDP_M, y + 2, 8, true); y += 4;
  const wI = PDP_L - 100;
  doc.setFillColor(230, 238, 246); doc.rect(PDP_M, y, PDP_L, 5.5, 'F'); doc.rect(PDP_M, y, PDP_L, 5.5);
  txt('Point', PDP_M + 1.5, y + 3.8, 7, true); txt('Constat', PDP_M + wI + 2, y + 3.8, 7, true); txt('Observations', PDP_M + wI + 38, y + 3.8, 7, true); y += 5.5;
  PDP_POINTS_INSPECTION.forEach(([grp, pts]) => {
    saut(6); doc.setFillColor(245, 245, 245); doc.rect(PDP_M, y, PDP_L, 4.5, 'F'); doc.rect(PDP_M, y, PDP_L, 4.5); txt(grp, PDP_M + 1.5, y + 3.2, 7, true); y += 4.5;
    pts.forEach(t => { const lg = lignes(t, wI - 3), h = Math.max(6.2, lg.length * 3.2 + 2.2); saut(h);
      doc.rect(PDP_M, y, PDP_L, h); doc.line(PDP_M + wI, y, PDP_M + wI, y + h); doc.line(PDP_M + wI + 36, y, PDP_M + wI + 36, y + h);
      doc.text(lg, PDP_M + 1.5, y + 3.5); cercle(PDP_M + wI + 3, y + h / 2, 'Conforme'); cercle(PDP_M + wI + 21, y + h / 2, 'NC'); y += h; });
  });
  y += 3; saut(30);
  txt('Conformité du lieu validée par : ..............................................   le : ..... / ..... / ..........', PDP_M, y + 2, 7.5);
  txt('Exigences du plateau et conditions d\'organisation des tests hors centre : à confirmer auprès de l\'organisme certificateur.', PDP_M, y + 6.5, 7, false, [90, 90, 90]); y += 10;
  txt('Constats complémentaires et mesures à prévoir', PDP_M, y + 2, 8, true); y += 3; doc.rect(PDP_M, y, PDP_L, 14); y += 16;
  /* ===== Pages 2-3 : plan de prévention ===== */
  doc.addPage(); entetePage('PLAN DE PRÉVENTION');
  txt('Tests CACES® chez l\'entreprise utilisatrice — Code du travail, art. R4512-2 à R4512-12', 105, y + 1, 7.5, false, [90, 90, 90], 'center'); y += 5;
  bandeau(1, 'ENTREPRISES');
  champs([['Entreprise utilisatrice (EU)', EU], ['Entreprise extérieure (EE)', EE], ['EU — chef d\'établissement', o.repEu || v.contact_client], ['EE — chef d\'établissement / signataire', centre.signataire], ['EU — chargé de sécurité', o.securiteEu], ['EE — chargé de sécurité / testeur', o.testeur], ['Sous-traitants éventuels', '']], 3);
  bandeau(2, 'OPÉRATION');
  champs([['Description', `Tests CACES® (théorie et pratique)${cats ? ' — catégories : ' + cats : ''}`], ['Effectif de candidats', o.candidats], ['Lieu précis (site, bâtiment, plateau d\'évaluation)', v.adresse_site], ['Dates', [o.du && dateFr(o.du), o.au && dateFr(o.au)].filter(Boolean).join(' au ')], ['Horaires', o.horaires], ['Heures prévues pour l\'opération', o.heures]], 3);
  coches(['Opération d\'au moins 400 heures de travail sur 12 mois', 'Travaux dangereux (arrêté du 19/03/1993)', 'Plan de prévention écrit obligatoire', 'Information écrite de l\'inspection du travail (si plan écrit obligatoire)'], 2);
  txt('Documents associés : fiche d\'inspection commune préalable, convention de mise à disposition du lieu, plan du site.', PDP_M, y + 2, 7); y += 5;
  bandeau(3, 'INSPECTION COMMUNE PRÉALABLE');
  champs([['Date', o.dateInspection ? dateFr(o.dateInspection) : ''], ['Participants (EU, EE, sous-traitants)', ''], ['Constats (voir fiche d\'inspection commune jointe)', '']], 3);
  bandeau(4, 'RISQUES LIÉS À LA COACTIVITÉ');
  { const wR = PDP_L - 124; saut(12); doc.setFillColor(230, 238, 246); doc.rect(PDP_M, y, PDP_L, 5.5, 'F'); doc.rect(PDP_M, y, PDP_L, 5.5);
    txt('Risque', PDP_M + 1.5, y + 3.8, 7, true); txt('Origine', PDP_M + wR + 2, y + 3.8, 7, true); txt('Mesures', PDP_M + wR + 40, y + 3.8, 7, true); txt('Qui', PDP_M + wR + 90, y + 3.8, 7, true); txt('Échéance', PDP_M + wR + 110, y + 3.8, 7, true); y += 5.5;
    L.risques.forEach(r => { const lg = lignes(r.t, wR - 3), lm = lignes(r.m || '', 48), h = Math.max(5.8, lg.length * 3.2 + 2.2, lm.length * 3.2 + 2.2); saut(h);
      doc.rect(PDP_M, y, PDP_L, h); [wR, wR + 38, wR + 88, wR + 108].forEach(dx => doc.line(PDP_M + dx, y, PDP_M + dx, y + h));
      if (r.t) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.text(lg, PDP_M + 1.5, y + 3.5); if (r.nc) { doc.setFontSize(7); doc.setTextColor(120); doc.text('Non concerné', PDP_M + wR + 39.5, y + 3.5); noir(); } else if (r.m) { doc.setFontSize(7); doc.text(lm, PDP_M + wR + 39.5, y + 3.5); } }
      const cy = y + h / 2; cercle(PDP_M + wR + 3, cy, 'EU', !r.nc && r.o === 'EU'); cercle(PDP_M + wR + 11, cy, 'EE', !r.nc && r.o === 'EE'); cercle(PDP_M + wR + 19.5, cy, 'Coact.', !r.nc && r.o === 'Coact.');
      cercle(PDP_M + wR + 91, cy, 'EU', !r.nc && r.q === 'EU'); cercle(PDP_M + wR + 99.5, cy, 'EE', !r.nc && r.q === 'EE'); y += h; });
    y += 3; }
  bandeau(5, 'PHASES DANGEREUSES ET MOYENS DE PRÉVENTION'); tableauMesures('Phase dangereuse / moyen de prévention', L.phases);
  bandeau(6, 'INSTRUCTIONS, MATÉRIELS, ENTRETIEN, COORDINATION'); tableauMesures('Instruction / matériel / entretien', L.instr);
  txt('Chaque mesure est portée par l\'EU ou par l\'EE : une mesure partagée figure sur deux lignes.', PDP_M, y, 6.5, false, [90, 90, 90]); y += 4;
  bandeau(7, 'PREMIERS SECOURS, ALERTE, URGENCES');
  txt('Urgences : 18 pompiers — 15 SAMU — 112 numéro européen — 17 police / gendarmerie', PDP_M, y + 2, 8, true); y += 5;
  champs([['Secouristes EU', ''], ['Secouristes EE', ''], ['Trousse de secours — emplacement', ''], ['Défibrillateur — emplacement', ''], ['Accès des secours', ''], ['Moyens d\'alerte', ''], ['Point de rassemblement', '']], 4);
  bandeau(8, 'SUIVI, ANNEXES, BILAN DE FIN');
  coches(['Répartition des charges d\'entretien', 'Postes à suivi individuel renforcé', 'Dossier amiante (le cas échéant)', 'Plan du site', 'Fiche d\'inspection commune', 'Convention de mise à disposition'], 3);
  txt('Bilan de fin de session (date, observations, incidents)', PDP_M, y + 2, 7.5, true); y += 3; saut(14); doc.rect(PDP_M, y, PDP_L, 10); y += 12;
  bandeau(9, 'SIGNATURES');
  txt('La signature est recommandée, non obligatoire.', PDP_M, y + 1, 6.5, false, [90, 90, 90]); y += 5; saut(26);
  [['EU', EU, o.sig && o.sig.eu], ['EE', EE ? (centre.signataire || 'BFS') : 'BFS', o.sig && o.sig.ee], ['Sous-traitant', '', null]].forEach(([t, n, s], i) => {
    const x = PDP_M + i * 62, w = 60; txt(t, x, y + 2, 7.5, true); txt(doc.splitTextToSize(n || '', w - 14)[0] || '', x + 14, y + 2, 6.5); doc.rect(x, y + 4, w, 17); txt('Date :', x + 1, y + 19.5, 6.5);
    if (s) { try { doc.addImage(s, 'PNG', x + 1, y + 5, w - 2, 12); } catch (e) { /* signature illisible */ } } });
  y += 24;
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(6.5); doc.setTextColor(100); doc.text('Établi avant le début des travaux ; conservé par l\'EU et par chaque EE. À relire par le chargé de sécurité avant signature.', PDP_M, 288); doc.text(`Page ${i}/${n}`, PDP_M + PDP_L, 288, { align: 'right' }); }
  doc.save(`Plan_prevention_${String(EU || 'client').replace(/[^\w-]+/g, '_')}.pdf`);
}

function planPreventionDialogue(v, onLignes) {
  const centres = (S.referentiel && S.referentiel.centres || []).filter(c => c.agence || c.signataire);
  const ouv = document.getElementById('modale-doc'); if (ouv) ouv.remove();
  const o = document.createElement('div'); o.id = 'modale-doc'; o.className = 'modale-fond'; o.style.zIndex = 10000;
  const nomTesteur = S.profil ? `${S.profil.prenom || ''} ${S.profil.nom || ''}`.trim() : '';
  let L = pdpLignes(v.categories, 'EU');
  const cats = (v.categories || []).map(c => `${c.referentiel_code} ${c.categorie_code}`).join(', ');
  const seg = (cle, i, c, val, choix) => `<span class="pp-seg">${choix.map(x => `<button type="button" data-seg="${c}" data-k="${cle}" data-i="${i}" data-v="${x}" class="${x === val ? 'on' : ''}">${x}</button>`).join('')}</span>`;
  const ligneHtml = (cle, r, i) => `<div class="pp-l${r.nc ? ' nc' : ''}">
      <textarea data-k="${cle}" data-i="${i}" data-c="t" rows="1" placeholder="Intitulé de la ligne">${esc(r.t)}</textarea>
      ${cle === 'risques' ? `<div class="pp-r"><span class="pp-lb">Origine</span>${seg(cle, i, 'o', r.o, ['EU', 'EE', 'Coact.'])}</div>
        <textarea class="pp-m" data-k="${cle}" data-i="${i}" data-c="m" rows="1" placeholder="Mesures à prendre">${esc(r.m || '')}</textarea>` : ''}
      <div class="pp-r"><span class="pp-lb">Qui fait</span>${seg(cle, i, 'q', r.q, ['EU', 'EE'])}<label class="pp-nc"><input type="checkbox" data-k="${cle}" data-i="${i}" data-c="nc" ${r.nc ? 'checked' : ''}> Non concerné</label><button type="button" class="pp-sup" data-sup="${cle}|${i}" title="Supprimer la ligne">Supprimer</button></div></div>`;
  const section = (cle, n, titre) => `<div class="pp-band"><b>${n}</b> ${titre}</div>${L[cle].map((r, i) => ligneHtml(cle, r, i)).join('')}<button type="button" class="pp-add" data-add="${cle}">+ Ajouter une ligne</button>`;
  const ajuster = z => z.querySelectorAll('.pp-l textarea').forEach(x => { x.style.height = 'auto'; x.style.height = (x.scrollHeight + 2) + 'px'; });
  const rendreLignes = () => { const z = o.querySelector('#pp-lignes'); z.innerHTML = section('risques', 4, 'Risques liés à la coactivité') + section('phases', 5, 'Phases dangereuses et moyens de prévention') + section('instr', 6, 'Instructions, matériels, entretien, coordination'); ajuster(z); };
  o.innerHTML = `<div class="modale"><div class="entete-modale"><h3>Plan de prévention et inspection commune</h3><button class="icone" type="button" id="pp-x">✕</button></div><div class="corps-modale"><form class="formulaire" id="pp-f">
    <p class="aide">Les lignes ci-dessous sont proposées selon les catégories visées (${esc(cats || 'aucune')}). Chaque ligne se lit comme dans le PDF : clique EU ou EE pour choisir qui fait, coche « Non concerné » si la ligne ne s'applique pas (elle sera barrée dans le PDF et ignorée par le testeur), modifie le texte, supprime ou ajoute des lignes. Ce que tu laisses vide reste vide dans le PDF : à relire par le chargé de sécurité avant signature.</p>
    <label>Agence BFS <select name="centre">${centres.map((c, i) => `<option value="${i}">${esc(c.agence || c.nom)}</option>`).join('') || '<option value="">— à compléter à la main —</option>'}</select></label>
    <label>Représentant de l'entreprise utilisatrice <input name="repEu" value="${esc(v.contact_client || '')}"></label>
    <label>Chargé de sécurité de l'entreprise utilisatrice <input name="securiteEu"></label>
    <label>Testeur BFS <input name="testeur" value="${esc(nomTesteur)}"></label>
    <label>Engin utilisé pour les tests fourni par <select name="engin"><option value="EU">L'entreprise utilisatrice (EU)</option><option value="EE">BFS (EE)</option></select></label>
    <div class="grille-2"><label>Tests du <input type="date" name="du"></label><label>au <input type="date" name="au"></label></div>
    <div class="grille-2"><label>Horaires <input name="horaires" placeholder="ex. 8 h – 17 h"></label><label>Effectif de candidats <input name="candidats" type="number" min="0"></label></div>
    <label>Heures de travail prévues pour l'opération <input name="heures"></label>
    <label>Date de l'inspection commune <input type="date" name="dateInspection" value="${esc(v.date_visite || '')}"></label>
    <div id="pp-lignes"></div>
    <p class="aide">Signatures sur la tablette (facultatif) :</p>
    ${plotSignature('sig-bfs', 'Pour l\'EE (BFS)')}${plotSignature('sig-cli', 'Pour l\'EU (entreprise utilisatrice)')}
    <div class="pied-modale"><button type="button" id="pp-fermer">Annuler</button><button class="principal">Générer le PDF</button></div></form></div></div>`;
  document.body.appendChild(o); rendreLignes();
  brancherSignature(o, 'sig-bfs'); brancherSignature(o, 'sig-cli');
  const fermer = () => o.remove(); o.querySelector('#pp-x').onclick = fermer; o.querySelector('#pp-fermer').onclick = fermer;
  const maj = e => { const x = e.target; if (!x.dataset.k) return; L[x.dataset.k][Number(x.dataset.i)][x.dataset.c] = x.type === 'checkbox' ? x.checked : x.value; if (x.type === 'checkbox') x.closest('.pp-l').classList.toggle('nc', x.checked); };
  o.addEventListener('input', e => { maj(e); if (e.target.tagName === 'TEXTAREA') { e.target.style.height = 'auto'; e.target.style.height = (e.target.scrollHeight + 2) + 'px'; } }); o.addEventListener('change', maj);
  o.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.seg) { L[b.dataset.k][Number(b.dataset.i)][b.dataset.seg] = b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); return; }
    if (b.dataset.sup) { const [k, i] = b.dataset.sup.split('|'); L[k].splice(Number(i), 1); rendreLignes(); }
    if (b.dataset.add) { L[b.dataset.add].push(b.dataset.add === 'risques' ? { t: '', o: 'EU', m: '', q: 'EU' } : { t: '', q: 'EU' }); rendreLignes(); }
  });
  o.querySelector('[name="engin"]').addEventListener('change', e => { ['risques', 'phases', 'instr'].forEach(k => L[k].forEach(r => { if (r.eng) { r.q = e.target.value; if (k === 'risques') r.o = e.target.value; } })); rendreLignes(); });
  const lignesFin = () => ({ risques: L.risques.filter(r => r.t.trim()), phases: L.phases.filter(r => r.t.trim()), instr: L.instr.filter(r => r.t.trim()) });
  o.querySelector('#pp-f').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, val = n => f[n].value.trim();
    try { await planPreventionPdf(v, { centre: centres[Number(f.centre.value)] || {}, repEu: val('repEu'), securiteEu: val('securiteEu'), testeur: val('testeur'), du: f.du.value, au: f.au.value, horaires: val('horaires'), candidats: val('candidats'), heures: val('heures'), dateInspection: f.dateInspection.value,
      lignes: lignesFin(), sig: { ee: lireSignature(o, 'sig-bfs'), eu: lireSignature(o, 'sig-cli') } }); if (onLignes) onLignes(lignesFin()); fermer(); }
    catch (err) { toast('Génération impossible : ' + (err.message || err), 'erreur'); }
  });
}
