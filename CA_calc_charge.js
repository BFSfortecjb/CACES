/* © Jérémy Bizeul / Vigie-lance — CACES® : calculateur de masse d'une charge (volume × masse volumique).
   Base de masses volumiques administrable (table masses_volumiques : matériau, état sec / humide, t/m³), triée par ordre alphabétique.
   Utilisé depuis les lignes de charge de la visite préalable (« 🧮 ») ; la masse calculée est une aide : la masse réelle se vérifie à la pesée. */
const CALC = { masses: null };
const ordreEtatMasse = e => (e ? (e === 'sec' ? 1 : 2) : 0);
const cmpMasse = (a, b) => String(a.materiau).localeCompare(String(b.materiau), 'fr', { sensitivity: 'base' }) || ordreEtatMasse(a.etat) - ordreEtatMasse(b.etat);
const libMasse = m => `${m.materiau}${m.etat ? ' ' + m.etat : ''}`;
const fmtDens = m => String(m.densite_max != null ? `${m.densite_min} à ${m.densite_max}` : m.densite_min).replace(/\./g, ',') + ' t/m³';
async function chargerMasses(force = false) {
  if (CALC.masses && !force) return CALC.masses;
  const { data } = await sb.from('masses_volumiques').select('*').eq('actif', true);
  CALC.masses = (data || []).sort(cmpMasse);
  return CALC.masses;
}
const FORMES_CALC = {
  pave: { lib: 'Parallélépipède (caisse, palette, bloc, plaque)', champs: [['a', 'Longueur'], ['b', 'Largeur'], ['c', 'Hauteur / épaisseur']] },
  cyl: { lib: 'Cylindre plein (fût, rouleau, billes)', champs: [['a', 'Diamètre'], ['b', 'Hauteur / longueur']] },
  tube: { lib: 'Tube creux (tuyau, poteau creux)', champs: [['a', 'Diamètre extérieur'], ['b', 'Épaisseur de paroi'], ['c', 'Longueur']] },
  vol: { lib: 'Volume déjà connu (en m³)', champs: [['a', 'Volume (m³)']] },
};
/** Volume (m³), hauteur et longueur (m) d'une forme à partir de dimensions saisies dans une unité (facteur vers le mètre). */
function volumeForme(forme, d, f) {
  const a = (Number(d.a) || 0) * f, b = (Number(d.b) || 0) * f, c = (Number(d.c) || 0) * f;
  if (forme === 'vol') return { v: Number(d.a) || 0, h: null, l: null };
  if (forme === 'pave') return { v: a * b * c, h: c, l: Math.max(a, b) };
  if (forme === 'cyl') return { v: Math.PI * a * a / 4 * b, h: b, l: Math.max(a, b) };
  const di = Math.max(0, a - 2 * b);
  return { v: Math.PI / 4 * (a * a - di * di) * c, h: a, l: c };
}
/** Ouvre le calculateur : une liste de charges (matériau, forme, dimensions, nombre), chacune avec sa masse, son % de la capacité et sa conformité.
    opts.onUse([{ kg, h, l, nb, note }, …]) reçoit les charges calculées ; opts.type / opts.cap (type de charge et capacité de l'engin) activent l'indicateur ✓ / ✗. */
async function ouvrirCalculCharge(opts = {}) {
  const masses = await chargerMasses();
  document.getElementById('modale-calc')?.remove();
  const o = document.createElement('div'); o.id = 'modale-calc'; o.className = 'modale-fond'; o.style.zIndex = 10000;
  o.innerHTML = `<div class="modale modale-large"><div class="entete-modale"><h3>${esc(opts.titre || 'Calculateur de masse')}</h3><button class="icone" type="button" id="cc-x" title="Fermer">✕</button></div>
    <div class="corps-modale"><div class="formulaire">
      <p class="aide">Une carte par charge : forme, dimensions et matériau donnent le volume et la masse. Ajoute autant de charges que nécessaire, elles sont calculées indépendamment. Aide au calcul : vérifie à la pesée quand c'est possible.
      ${opts.type && opts.cap ? `<br><b>Capacité retenue : ${Number(opts.cap).toLocaleString('fr-FR')} kg</b> — minimum du type : ${opts.type.pct_min != null ? opts.type.pct_min + ' %' : 'masse à indiquer'}${opts.type.hauteur_min != null ? ' · hauteur ≥ ' + String(opts.type.hauteur_min).replace('.', ',') + ' m' : ''}${opts.type.longueur_min != null ? ' · longueur ≥ ' + String(opts.type.longueur_min).replace('.', ',') + ' m' : ''}.` : ''}</p>
      <div id="cc-liste"></div>
      <div><button type="button" id="cc-add">+ Ajouter une charge</button></div>
      <div id="cc-tot" class="carte"></div>
      <div class="pied-modale"><button type="button" id="cc-fermer">Fermer</button>${opts.onUse ? '<button type="button" class="principal" id="cc-use">Utiliser ces charges</button>' : ''}</div>
    </div></div></div>`;
  document.body.appendChild(o);
  const g = id => o.querySelector('#' + id), fermer = () => o.remove();
  g('cc-x').onclick = fermer; g('cc-fermer').onclick = fermer;
  const nouvelle = base => ({ mat: base ? base.mat : String(masses[0] ? masses[0].id : ''), val: base ? base.val : 'moy', forme: base ? base.forme : 'pave', unite: base ? base.unite : '0.01', d: base ? { ...base.d } : {}, rempl: base ? base.rempl : 100, nb: 1 });
  let cs = [nouvelle()];
  const fr3 = x => (Math.round(x * 1000) / 1000).toLocaleString('fr-FR');
  const calculer = c => {
    const m = masses.find(x => String(x.id) === String(c.mat)), f = Number(c.unite);
    const dens = !m ? 0 : m.densite_max == null ? Number(m.densite_min) : c.val === 'max' ? Number(m.densite_max) : c.val === 'min' ? Number(m.densite_min) : (Number(m.densite_min) + Number(m.densite_max)) / 2;
    const vf = volumeForme(c.forme, c.d, f), vol = vf.v * ((Number(c.rempl) || 100) / 100), nb = Math.max(1, Math.round(Number(c.nb) || 1));
    const kg = Math.round(vol * dens * 1000);
    return { m, dens, vol, kg, nb, h: vf.h != null ? Math.floor(vf.h * 100 + 1e-9) / 100 : null, l: vf.l != null ? Math.floor(vf.l * 100 + 1e-9) / 100 : null };   // hauteur / longueur arrondies par défaut (jamais au-dessus du réel)
  };
  const carte = (c, i) => `<div class="carte" data-i="${i}"><div class="barre-actions"><b>Charge n° ${i + 1}</b><span>
      <button type="button" data-dup="${i}" title="Copier cette charge pour en faire une proche">Dupliquer</button>${cs.length > 1 ? ` <button type="button" data-del="${i}">Supprimer</button>` : ''}</span></div>
    <label>Matériau (ordre alphabétique) <select data-f="mat">${masses.map(m => `<option value="${m.id}" ${String(m.id) === String(c.mat) ? 'selected' : ''}>${esc(libMasse(m))} — ${esc(fmtDens(m))}</option>`).join('')}</select></label>
    <div class="grille-2"><label data-lval>Valeur retenue <select data-f="val">${[['moy', 'Moyenne'], ['max', 'Maximum'], ['min', 'Minimum']].map(([k, l]) => `<option value="${k}" ${c.val === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Forme <select data-f="forme">${Object.entries(FORMES_CALC).map(([k, v]) => `<option value="${k}" ${c.forme === k ? 'selected' : ''}>${esc(v.lib)}</option>`).join('')}</select></label>
      <label ${c.forme === 'vol' ? 'hidden' : ''}>Unité <select data-f="unite">${[['0.01', 'cm'], ['0.001', 'mm'], ['1', 'm']].map(([k, l]) => `<option value="${k}" ${String(c.unite) === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="grille-2">${FORMES_CALC[c.forme].champs.map(([k, l]) => `<label>${esc(l)} <input type="number" min="0" step="any" data-d="${k}" value="${esc(c.d[k] ?? '')}"></label>`).join('')}
      <label>Remplissage (%) <input type="number" min="1" max="100" step="any" data-f="rempl" value="${esc(c.rempl)}"></label>
      <label>Pièces identiques <input type="number" min="1" step="1" data-f="nb" value="${esc(c.nb)}"></label></div>
    <div class="aide" data-res></div></div>`;
  const maj = () => {
    let total = 0, ok = 0, valides = 0;
    cs.forEach((c, i) => {
      const r = calculer(c), z = g('cc-liste').querySelector(`[data-i="${i}"]`); if (!z) return;
      z.querySelector('[data-lval]').style.display = r.m && r.m.densite_max != null ? '' : 'none';
      let badge = '';
      if (opts.type && opts.cap && r.kg > 0 && typeof ligneChargeOk === 'function') {
        const conf = ligneChargeOk(opts.type, { kg: r.kg, h: r.h, l: r.l }, Number(opts.cap)), pc = Math.round(1000 * r.kg / Number(opts.cap)) / 10;
        badge = ` <span class="bd ${conf ? 'ok' : 'ko'}">${opts.type.pct_min != null ? pc.toLocaleString('fr-FR') + ' % ' : ''}${conf ? '✓' : '✗'}</span>`; if (conf) ok += r.nb;
      }
      if (r.kg > 0) { total += r.kg * r.nb; valides++; }
      z.querySelector('[data-res]').innerHTML = r.vol > 0 && r.m ? `Volume <b>${fr3(r.vol)} m³</b> × ${String(r.dens).replace('.', ',')} t/m³ = <b>${r.kg.toLocaleString('fr-FR')} kg</b>${r.nb > 1 ? ` × ${r.nb} = <b>${(r.kg * r.nb).toLocaleString('fr-FR')} kg</b>` : ''}${badge}${r.h != null ? ` <span class="aide">· hauteur ${String(r.h).replace('.', ',')} m · longueur ${String(r.l).replace('.', ',')} m</span>` : ''}` : 'Saisis les dimensions pour obtenir la masse.';
    });
    g('cc-tot').innerHTML = `<b>${valides} charge(s) calculée(s)</b> · total ${Math.round(total).toLocaleString('fr-FR')} kg${opts.type && opts.cap ? ` · <b>${ok} / ${opts.type.nb_requis}</b> charge(s) conforme(s) exigée(s)` : ''}`;
  };
  const rendre = () => {
    g('cc-liste').innerHTML = cs.map(carte).join('');
    g('cc-liste').querySelectorAll('[data-i]').forEach(z => {
      const i = Number(z.dataset.i);
      z.querySelectorAll('[data-f]').forEach(e => e.addEventListener(e.tagName === 'SELECT' ? 'change' : 'input', () => {
        const f = e.dataset.f; cs[i][f] = e.value;
        if (f === 'forme') { cs[i].d = {}; rendre(); } else maj();
      }));
      z.querySelectorAll('[data-d]').forEach(e => e.addEventListener('input', () => { cs[i].d[e.dataset.d] = e.value; maj(); }));
      z.querySelectorAll('[data-dup]').forEach(b => b.onclick = () => { cs.splice(i + 1, 0, nouvelle(cs[i])); rendre(); });
      z.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { cs.splice(i, 1); rendre(); });
    });
    maj();
  };
  g('cc-add').onclick = () => { cs.push(nouvelle(cs[cs.length - 1])); rendre(); };
  rendre();
  if (opts.onUse) g('cc-use').onclick = () => {
    const res = cs.map(calculer).filter(r => r.kg > 0).map(r => ({ kg: r.kg, h: r.h, l: r.l, nb: r.nb, note: `Calcul : ${libMasse(r.m)} ${String(r.dens).replace('.', ',')} t/m³ × ${fr3(r.vol)} m³` }));
    if (!res.length) return toast('Saisis d\'abord les dimensions d\'au moins une charge.', 'erreur');
    opts.onUse(res); fermer();
  };
}
