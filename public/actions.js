'use strict';
/* Actions en un clic : les armes de l'inventaire et les sorts de la fiche deviennent des boutons.
   Un clic, puis un clic sur la cible : jet pour toucher, dégâts et animation, sans rien recopier.
   Les sorts de zone ouvrent le gabarit (à placer sur la carte) ; les soins lancent leurs dés. */

// [regex du nom, nom affiché, dé, coup animé, type : f (force), d (dextérité), fi (finesse : la meilleure des deux)]
const ARMES = [
  [/hache\s+[àa]\s+deux\s+mains|grande\s+hache/, 'Hache à deux mains', '1d12', 'hache', 'f'],
  [/hache\s+d'armes|hache\s+de\s+bataille/, 'Hache d\'armes', '1d8', 'hache', 'f'],
  [/hachette/, 'Hachette', '1d6', 'hache', 'f'],
  [/[ée]p[ée]e\s+[àa]\s+deux\s+mains|espadon/, 'Épée à deux mains', '2d6', 'epee', 'f'],
  [/[ée]p[ée]e\s+longue|[ée]p[ée]e\s+b[âa]tarde/, 'Épée longue', '1d8', 'epee', 'f'],
  [/[ée]p[ée]e\s+courte/, 'Épée courte', '1d6', 'epee', 'fi'],
  [/rapi[èe]re/, 'Rapière', '1d8', 'epee', 'fi'],
  [/cimeterre/, 'Cimeterre', '1d6', 'epee', 'fi'],
  [/dague|poignard/, 'Dague', '1d4', 'dague', 'fi'],
  [/masse\s+d'armes|masse/, 'Masse d\'armes', '1d6', 'masse', 'f'],
  [/marteau\s+de\s+guerre|marteau/, 'Marteau de guerre', '1d8', 'masse', 'f'],
  [/morgenstern|fl[ée]au/, 'Morgenstern', '1d8', 'masse', 'f'],
  [/gourdin|b[âa]ton/, 'Bâton', '1d6', 'masse', 'f'],
  [/hallebarde|coutille/, 'Hallebarde', '1d10', 'lance', 'f'],
  [/pique/, 'Pique', '1d10', 'lance', 'f'],
  [/trident/, 'Trident', '1d6', 'lance', 'f'],
  [/javeline|javelot/, 'Javeline', '1d6', 'javeline', 'f'],
  [/(^|[^a-zà-ÿ])lances?(?![a-zà-ÿ])/, 'Lance', '1d6', 'lance', 'f'],
  [/arc\s+long/, 'Arc long', '1d8', 'arc', 'd'],
  [/(^|[^a-zà-ÿ])arc(\s+court)?(?![a-zà-ÿ])/, 'Arc court', '1d6', 'arc', 'd'],
  [/arbal[èe]te\s+lourde/, 'Arbalète lourde', '1d10', 'arbalete', 'd'],
  [/arbal[èe]te\s+de\s+poing/, 'Arbalète de poing', '1d6', 'arbalete', 'd'],
  [/arbal[èe]te/, 'Arbalète légère', '1d8', 'arbalete', 'd'],
  [/fronde/, 'Fronde', '1d4', 'fronde', 'd'],
  [/fl[ée]chettes?/, 'Fléchettes', '1d4', 'fronde', 'd'],
];
// sorts d'attaque : [regex, nom, dés (niveau 1), coup, montent en puissance avec le niveau (tours de magie)]
const SORTS_ATTAQUE = [
  [/trait\s+de\s+feu/, 'Trait de feu', '1d10', 'feu', true],
  [/rayon\s+de\s+givre/, 'Rayon de givre', '1d8', 'givre', true],
  [/d[ée]charge\s+occulte/, 'Décharge occulte', '1d10', 'necrotique', true],
  [/flamme\s+sacr[ée]e/, 'Flamme sacrée', '1d8', 'radiant', true],
  [/contact\s+glacial/, 'Contact glacial', '1d8', 'necrotique', true],
  [/poigne\s+[ée]lectrique/, 'Poigne électrique', '1d8', 'eclair', true],
  [/bouff[ée]e\s+de\s+poison/, 'Bouffée de poison', '1d12', 'acide', true],
  [/aspersion\s+acide|jet\s+d'acide/, 'Aspersion acide', '1d6', 'acide', true],
  [/[ée]clair\s+tra[çc]ant/, 'Éclair traçant', '4d6', 'radiant', false],
  [/projectiles?\s+magiques?/, 'Projectile magique', '3d4+3', 'projectile', false],
  [/rayon\s+ardent/, 'Rayon ardent', '2d6', 'feu', false],
];
// sorts de zone du gabarit (sorts.js) reconnus dans le texte
const SORTS_ZONE = [[/boule\s+de\s+feu/, 'boule-feu'], [/mains\s+br[ûu]lantes/, 'mains-brulantes'], [/c[ôo]ne\s+de\s+froid/, 'cone-froid'],
  [/(^|[^a-z])[ée]clair(?!\s+tra)/, 'eclair'], [/vague\s+tonnante/, 'vague-tonnante'], [/fracassement/, 'fracassement'], [/temp[êe]te\s+de\s+gr[êe]le/, 'tempete-grele'],
  [/colonne\s+de\s+flamme/, 'colonne-flamme'], [/nuage\s+(toxique|mortel)/, 'nuage-toxique']];
// soins et capacités qui se lancent simplement aux dés
const SOINS = [[/mot\s+de\s+gu[ée]rison/, 'Mot de guérison', '1d4', 'inc'], [/(^|[^a-z])soins(?!\s+de\s+groupe)/, 'Soins', '1d8', 'inc'],
  [/second\s+souffle/, 'Second souffle', '1d10', 'niv']];
const CARAC_SORTS = { Barde: 'cha', Ensorceleur: 'cha', Occultiste: 'cha', Paladin: 'cha', Clerc: 'sag', Druide: 'sag', Rôdeur: 'sag', Magicien: 'int' };

const normTxt = (s) => String(s || '').toLowerCase().normalize('NFC');
/** Actions d'un personnage, lues dans son inventaire et ses sorts. */
function actionsDe(c) {
  const m = (k) => mod(c.stats[k]);
  const pm = maitrise(c.niveau);
  const out = [];
  const vus = new Set();
  for (const ligne of String(c.inventaire || '').split('\n')) {
    const l = normTxt(ligne);
    const arme = ARMES.find(([re]) => re.test(l));
    if (!arme) continue;
    const [, nom, de, coup, type] = arme;
    const bonusCarac = type === 'd' ? m('dex') : type === 'fi' ? Math.max(m('for'), m('dex')) : m('for');
    // dés écrits sur la ligne (« Arc court (1d6) », « Épée +1 (1d8+4) ») : ils priment
    const ecrit = /(\d*d\d+(?:\s*[+-]\s*\d+)?)/.exec(l);
    const degats = ecrit ? ecrit[1].replace(/\s+/g, '') : de;
    const avecMod = /[+-]\d+$/.test(degats) ? degats : degats + (bonusCarac ? fmtMod(bonusCarac) : '');
    const cle = nom + degats;
    if (vus.has(cle)) continue;
    vus.add(cle);
    out.push({ type: 'attaque', nom, coup, bonus: pm + bonusCarac, degats: avecMod, emoji: COUP[coup].emoji });
  }
  const sorts = normTxt(c.sorts);
  if (sorts) {
    const k = findClasse(c.classe);
    const ci = CARAC_SORTS[k && k.id] || ['int', 'sag', 'cha'].reduce((a, b) => (m(b) > m(a) ? b : a));
    const palier = c.niveau >= 17 ? 4 : c.niveau >= 11 ? 3 : c.niveau >= 5 ? 2 : 1;
    for (const [re, nom, des, coup, monte] of SORTS_ATTAQUE) {
      if (!re.test(sorts)) continue;
      const degats = monte ? des.replace(/^1d/, palier + 'd') : des;
      out.push({ type: 'attaque', nom, coup, bonus: nom === 'Projectile magique' ? 30 : pm + m(ci), degats, emoji: COUP[coup].emoji, sort: true });
    }
    for (const [re, cle] of SORTS_ZONE) if (re.test(sorts)) out.push({ type: 'zone', nom: SORT[cle].nom, cle, emoji: SORT[cle].emoji });
    for (const [re, nom, de, plus] of SOINS) if (re.test(sorts)) out.push({ type: 'soin', nom, formule: de + fmtMod(plus === 'niv' ? c.niveau : m(ci)), emoji: '💚' });
  }
  for (const [re, nom, de] of SOINS.filter(([, n]) => n === 'Second souffle')) {
    if (re.test(normTxt(c.competences)) && !out.some((a) => a.nom === nom)) out.push({ type: 'soin', nom, formule: de + '+' + c.niveau, emoji: '💨' });
  }
  return out;
}

// ------------------------------------------------------------------ ciblage : un clic sur la cible
let ciblage = null; // { de, action }
function viser(action, de) {
  ciblage = { de, action };
  document.body.classList.add('ciblage');
  toast(`🎯 ${action.nom} : clique ta cible sur la carte (Échap pour annuler).`);
}
function finCiblage() { ciblage = null; document.body.classList.remove('ciblage'); }
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && ciblage) finCiblage(); });
$('#map-viewport').addEventListener('pointerdown', (ev) => {
  if (!ciblage || ev.button !== 0) return;
  const tk = ev.target.closest('.token');
  ev.preventDefault();
  ev.stopPropagation();
  if (!tk || tk.dataset.id === ciblage.de) return toast('Clique sur un autre pion (Échap pour annuler).');
  const { de, action } = ciblage;
  finCiblage();
  socket.emit('attaque', { de, cible: tk.dataset.id, coup: action.coup, bonus: action.bonus, degats: action.degats }, (res) => {
    if (res && !res.ok) toast(res.error);
  });
}, { capture: true });

function lancerAction(c, a) {
  const t = tokenOfChar(c.id);
  if (a.type === 'soin') return roll(a.formule, me.role === 'mj' ? `${c.name} — ${a.nom}` : a.nom);
  if (!t) return toast(`${c.name} n'a pas de pion sur la carte.`);
  if (a.type === 'zone') {
    openSort();
    if (me.role === 'mj') { $('#sort-de').value = t.id; $('#sort-dd').value = ddDefaut(t); }
    choisirSort(a.cle);
    return;
  }
  viser(a, t.id);
}

function renderActions() {
  const c = S && S.characters[ficheId];
  if (!c) return;
  const liste = actionsDe(c);
  $('#actions-empty').hidden = liste.length > 0;
  $('#actions-list').replaceChildren(...liste.map((a) => el('button', {
    type: 'button', class: 'action-btn ' + a.type,
    title: a.type === 'attaque' ? `${a.nom} : 1d20 ${fmtMod(a.bonus)} pour toucher, ${a.degats} dégâts. Clique, puis clique la cible.`
      : a.type === 'zone' ? `${a.nom} : ouvre le gabarit à placer sur la carte` : `${a.nom} : lance ${a.formule}`,
    onclick: () => lancerAction(c, a),
  }, el('span', { class: 'action-emoji', text: a.emoji }), el('span', { class: 'action-nom', text: a.nom }),
  el('span', { class: 'action-chiffres', text: a.type === 'attaque' ? `${a.bonus >= 30 ? 'auto' : fmtMod(a.bonus)} · ${a.degats}` : a.type === 'zone' ? 'zone' : a.formule }))));
}
{
  const base = renderSheet;
  renderSheet = function () { base(); renderActions(); };
}
