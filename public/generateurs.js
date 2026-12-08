'use strict';
/* Générateurs du MJ : noms de PNJ, butin, rencontres aléatoires adaptées au groupe. Tout est tiré ici, sur l'écran du MJ. */

const hasard = (l) => l[Math.floor(Math.random() * l.length)];
const de = (n, f) => { let s = 0; for (let i = 0; i < n; i++) s += 1 + Math.floor(Math.random() * f); return s; };
const fmtNb = (n) => n.toLocaleString('fr-FR');

// ------------------------------------------------------------------ onglets
$$('[data-gen-tab]').forEach((b) => b.addEventListener('click', () => {
  $$('[data-gen-tab]').forEach((x) => x.classList.toggle('active', x === b));
  for (const t of ['noms', 'tresor', 'rencontre']) $('#gen-' + t).hidden = b.dataset.genTab !== t;
  if (b.dataset.genTab === 'rencontre') majGroupe();
}));

// ------------------------------------------------------------------ noms de PNJ
const PEUPLES = {
  Humain: {
    f: ['Aelis', 'Béatrice', 'Clémence', 'Isaure', 'Margot', 'Ysolde', 'Héloïse', 'Agnès', 'Mahaut', 'Ermengarde', 'Blanche', 'Oriane', 'Jehanne', 'Aliénor'],
    m: ['Aldric', 'Bertrand', 'Gauvain', 'Thibault', 'Enguerrand', 'Hugues', 'Roland', 'Baudouin', 'Gaspard', 'Lancelin', 'Odon', 'Renaud', 'Guilhem', 'Amaury'],
    nom: ['de Valcourt', 'Ferrand', 'Brisepierre', 'du Moulin', 'Lebrun', 'Corbeval', 'Hautemont', 'Fauconnier', 'Ducastel', 'Merle', 'Vautrin', 'de Roquelaure'],
  },
  Elfe: {
    syl: [['Ae', 'Ela', 'Fae', 'Gal', 'Ith', 'Lae', 'Mir', 'Syl', 'Thal', 'Ny', 'Cael', 'Eri', 'Ilv'], ['ra', 'li', 'the', 'na', 'ri', 'va', 'le', 'do', '', '']],
    fin: { f: ['wen', 'iel', 'eth', 'ara', 'ithil', 'yra', 'lia'], m: ['dor', 'las', 'rion', 'ndil', 'thas', 'vyr', 'ion'] },
    nom: ['Feuillargent', 'Chantelune', 'Brisevent', 'Rosée-d\'Aube', 'Ombreclaire', 'Étoilefil', 'Murmure-des-Saules', 'Ciel-de-Givre'],
  },
  Nain: {
    f: ['Dagna', 'Helga', 'Ragna', 'Thora', 'Brunhild', 'Gunnvor', 'Hilda', 'Sigrun', 'Kelda'],
    m: ['Thordek', 'Durgan', 'Harbek', 'Rurik', 'Orsik', 'Brokk', 'Gundar', 'Torvald', 'Kildrak', 'Morgran'],
    nom: ['Barbe-de-Fer', 'Marteau-d\'Or', 'Brise-Roc', 'Forge-Ardente', 'Pied-de-Pierre', 'Hache-Fière', 'Fond-de-Mine', 'Cœur-d\'Enclume'],
  },
  Halfelin: {
    f: ['Rosie', 'Myrtille', 'Pâquerette', 'Lila', 'Capucine', 'Mélisse', 'Prune'],
    m: ['Pépin', 'Milo', 'Tobias', 'Fernand', 'Basile', 'Colin', 'Anselme'],
    nom: ['Boisdethé', 'Pied-Léger', 'Basse-Colline', 'Tonnelier', 'Bonbarbier', 'Sous-la-Butte', 'Panse-Ronde'],
  },
  Gnome: {
    f: ['Nissa', 'Tilli', 'Pépite', 'Brindille', 'Orla', 'Zinnia'],
    m: ['Bidule', 'Tirlin', 'Gribouille', 'Fenwick', 'Pimbo', 'Zirko'],
    nom: ['Rouages', 'Étincelle', 'Tournevis', 'Boutefeu', 'Cliquetis', 'Mille-Ressorts'],
  },
  'Demi-orc': {
    f: ['Ushna', 'Grizka', 'Morga', 'Shagra', 'Yazra', 'Volka'],
    m: ['Grosh', 'Krag', 'Murzog', 'Thark', 'Urzul', 'Dorgath'],
    nom: ['Brise-Crâne', 'Croc-Rouge', 'Poing-de-Fer', 'Mange-Cendre', 'Œil-Torve', 'Sans-Oreille'],
  },
  Tieffelin: {
    f: ['Nyxara', 'Séraphine', 'Velka', 'Myrrhine', 'Lysandra', 'Azura'],
    m: ['Azrakel', 'Malakar', 'Vorel', 'Zéphyros', 'Kaelith', 'Moloch'],
    nom: ['dit Espoir', 'dit Tourment', 'dit Silence', 'dit Ruine', 'dit Patience', 'dit Chant', 'dit Cendre'],
  },
  Drakéide: {
    f: ['Sorith', 'Kaviya', 'Thessa', 'Irrha', 'Zyra', 'Vashka'],
    m: ['Arjak', 'Vorthas', 'Kesh', 'Drazhar', 'Torrak', 'Balzun'],
    nom: ['du clan Kerrvos', 'du clan Myrthal', 'du clan Durnaxis', 'du clan Yskarr', 'du clan Thorrun'],
  },
};
const METIERS = ['aubergiste', 'forgeron', 'marchand ambulant', 'garde de la ville', 'prêtre', 'chasseur', 'apothicaire', 'barde', 'mendiant', 'noble ruiné',
  'contrebandier', 'scribe', 'fermier', 'marin', 'mercenaire', 'guide', 'voleur à la tire', 'herboriste', 'palefrenier', 'collecteur d\'impôts'];
const CARACTERES = [['bourru', 'bourrue'], ['jovial', 'joviale'], ['méfiant', 'méfiante'], ['bavard', 'bavarde'], ['nerveux', 'nerveuse'], ['hautain', 'hautaine'],
  ['généreux', 'généreuse'], ['rusé', 'rusée'], ['mélancolique', 'mélancolique'], ['superstitieux', 'superstitieuse'], ['avare', 'avare'], ['naïf', 'naïve'],
  ['colérique', 'colérique'], ['charmeur', 'charmeuse'], ['curieux', 'curieuse'], ['distrait', 'distraite']];
const DETAILS = ['une cicatrice sur la joue', 'une voix rauque', 'un tic nerveux', 'des bagues à chaque doigt', 'un chapeau trop grand', 'un œil de verre',
  'une odeur de pipe', 'un accent du Nord', 'un rire tonitruant', 'des mains tachées d\'encre', 'un corbeau apprivoisé', 'une dent en or', 'un tatouage mystérieux',
  'des vêtements trop fins pour son rang', 'une jambe de bois', 'un chuchotement permanent'];
const METIER_F = { aubergiste: 'aubergiste', forgeron: 'forgeronne', 'garde de la ville': 'garde de la ville', prêtre: 'prêtresse', chasseur: 'chasseuse', mendiant: 'mendiante',
  'noble ruiné': 'noble ruinée', contrebandier: 'contrebandière', fermier: 'fermière', 'voleur à la tire': 'voleuse à la tire', palefrenier: 'palefrenière',
  'collecteur d\'impôts': 'collectrice d\'impôts', herboriste: 'herboriste', 'marchand ambulant': 'marchande ambulante' };

function nomPnj(peuple, genre) {
  const P = PEUPLES[peuple];
  const g = genre || hasard(['f', 'm']);
  const prenom = P.syl ? hasard(P.syl[0]) + hasard(P.syl[1]) + hasard(P.fin[g]) : hasard(P[g]);
  const metier = hasard(METIERS);
  return {
    nom: `${prenom} ${hasard(P.nom)}`,
    desc: `${g === 'f' ? METIER_F[metier] || metier : metier}, ${hasard(CARACTERES)[g === 'f' ? 1 : 0]}, avec ${hasard(DETAILS)}`,
  };
}
/** Traits de figurine selon le peuple (le reste est tiré au hasard par le serveur). */
function figurinePeuple(peuple) {
  const f = { tete: hasard(['rien', 'rien', 'rien', 'capuche', 'bandeau']), arme: hasard(['aucune', 'aucune', 'dague', 'baton']), cape: Math.random() < 0.5 };
  if (peuple === 'Elfe') f.oreilles = 'elfiques';
  if (peuple === 'Nain') f.barbe = hasard(['longue', 'courte']);
  if (peuple === 'Demi-orc') { f.crocs = true; f.peau = '#8d5524'; }
  if (peuple === 'Tieffelin') { f.tete = 'cornes'; f.peau = '#c68642'; }
  if (peuple === 'Humain' && Math.random() < 0.3) f.barbe = hasard(['courte', 'moustache']);
  return f;
}
$('#gen-peuple').replaceChildren(el('option', { value: '', text: 'Au hasard' }), ...Object.keys(PEUPLES).map((p) => el('option', { value: p, text: p })));
$('#gen-noms-ok').addEventListener('click', () => {
  const liste = Array.from({ length: 8 }, () => {
    const peuple = $('#gen-peuple').value || hasard(Object.keys(PEUPLES));
    return { peuple, ...nomPnj(peuple, $('#gen-genre').value) };
  });
  $('#gen-noms-res').replaceChildren(...liste.map((p) => el('li', { class: 'gen-ligne' },
    el('span', { class: 'col0 grow' }, el('strong', { text: p.nom }), el('span', { class: 'muted tiny', text: `${p.peuple} · ${p.desc}` })),
    el('button', { type: 'button', class: 'tiny-btn', title: 'Copier', onclick: () => copyLink(`${p.nom} (${p.peuple}, ${p.desc})`) }, '📋'),
    el('button', {
      type: 'button', class: 'tiny-btn', title: 'Créer un pion PNJ à ce nom sur la carte',
      onclick: () => { socket.emit('token:add', { label: p.nom.slice(0, 30), couleur: '#7a6a4a', taille: p.peuple === 'Halfelin' || p.peuple === 'Gnome' ? 0.75 : 1, camp: 'pnj', figurine: figurinePeuple(p.peuple) }); toast(`${p.nom} est posé sur la carte.`); },
    }, '♟ Pion'))));
});

// ------------------------------------------------------------------ butin
// [nombre de dés, faces, multiplicateur] par palier (niveaux 1-4, 5-10, 11-16, 17-20)
const PIECES = {
  poche: [{ pc: [5, 6, 1], pa: [4, 6, 1], po: [1, 6, 1] }, { pa: [4, 6, 10], po: [2, 6, 10] }, { po: [4, 6, 10], pp: [2, 6, 1] }, { po: [2, 6, 100], pp: [2, 6, 10] }],
  coffre: [{ pc: [6, 6, 100], pa: [3, 6, 100], po: [2, 6, 10] }, { pa: [2, 6, 100], po: [6, 6, 10], pp: [3, 6, 1] }, { po: [4, 6, 100], pp: [5, 6, 10] }, { po: [12, 6, 100], pp: [8, 6, 100] }],
  tresor: [{ pa: [6, 6, 100], po: [6, 6, 10], pp: [1, 6, 10] }, { po: [12, 6, 100], pp: [6, 6, 10] }, { po: [8, 6, 1000], pp: [6, 6, 100] }, { po: [12, 6, 1000], pp: [8, 6, 1000] }],
};
const GEMMES = [
  ['Agate (10 po)', 'Quartz bleu (10 po)', 'Hématite (10 po)', 'Obsidienne (10 po)', 'Turquoise (10 po)', 'Cornaline (50 po)', 'Jaspe (50 po)', 'Pierre de lune (50 po)', 'Onyx (50 po)'],
  ['Améthyste (100 po)', 'Grenat (100 po)', 'Perle (100 po)', 'Jade (100 po)', 'Topaze (500 po)', 'Péridot (500 po)', 'Perle noire (500 po)'],
  ['Saphir (1 000 po)', 'Émeraude (1 000 po)', 'Opale de feu (1 000 po)', 'Rubis étoilé (1 000 po)'],
  ['Diamant (5 000 po)', 'Rubis (5 000 po)', 'Saphir noir (5 000 po)', 'Jacinthe (5 000 po)'],
];
const OBJETS_ART = [
  ['Statuette d\'os sculptée (25 po)', 'Bracelet en or ciselé (25 po)', 'Miroir au cadre doré (25 po)', 'Gobelet d\'argent gravé (25 po)', 'Tapisserie brodée (25 po)', 'Dés en ivoire (25 po)'],
  ['Calice d\'argent serti de pierres (250 po)', 'Icône sacrée en or (250 po)', 'Masque cérémoniel en jade (250 po)', 'Chevalière en or (250 po)', 'Tableau d\'un maître ancien (250 po)'],
  ['Couronne d\'or ancienne (750 po)', 'Coffret à bijoux en platine (750 po)', 'Épée d\'apparat incrustée (750 po)', 'Idole d\'obsidienne aux yeux de rubis (2 500 po)'],
  ['Collier de perles noires et de platine (2 500 po)', 'Trône miniature en or massif (7 500 po)', 'Statue de cristal de roche (7 500 po)'],
];
const MAGIE = [
  ['Potion de soins (2d4+2)', 'Potion de soins (2d4+2)', 'Parchemin de sort (1er niveau)', 'Munitions +1 (×10)', 'Potion de respiration aquatique', 'Fiole d\'huile glissante',
    'Corde d\'escalade enchantée', 'Sac sans fond', 'Lunettes de vision nocturne', 'Potion d\'agrandissement'],
  ['Potion de soins supérieurs (4d4+4)', 'Arme +1', 'Bouclier +1', 'Anneau de protection', 'Cape elfique', 'Bottes de silence', 'Baguette de projectiles magiques',
    'Amulette de santé', 'Parchemin de sort (3e niveau)', 'Potion d\'invisibilité'],
  ['Arme +2', 'Armure +1', 'Potion de soins excellents (8d4+8)', 'Anneau de résistance', 'Bâton de feu', 'Ceinturon de force de géant', 'Cape de déplacement',
    'Parchemin de sort (5e niveau)', 'Potion de vol'],
  ['Arme +3', 'Armure +2', 'Potion de soins suprêmes (10d4+20)', 'Anneau de régénération', 'Bâton de puissance', 'Manteau d\'invisibilité', 'Parchemin de sort (7e niveau)',
    'Épée tranchante légendaire', 'Anneau des trois souhaits'],
];
const palier = (niv) => (niv <= 4 ? 0 : niv <= 10 ? 1 : niv <= 16 ? 2 : 3);

function genererTresor(niv, type) {
  const p = palier(niv);
  const pieces = {};
  for (const [k, [n, f, x]] of Object.entries(PIECES[type][p])) if (type !== 'poche' || Math.random() < 0.75) pieces[k] = de(n, f) * x;
  if (!Object.keys(pieces).length) pieces.pc = de(3, 6);
  const objets = [];
  const nb = type === 'poche' ? (Math.random() < 0.25 ? 1 : 0) : type === 'coffre' ? de(1, 3) : de(2, 3) + 1;
  for (let i = 0; i < nb; i++) objets.push(Math.random() < 0.5 ? '💎 ' + hasard(GEMMES[p]) : '🏺 ' + hasard(OBJETS_ART[p]));
  const nbMagie = type === 'poche' ? (Math.random() < 0.08 ? 1 : 0) : type === 'coffre' ? (Math.random() < 0.45 ? 1 : 0) : de(1, 3);
  for (let i = 0; i < nbMagie; i++) objets.push('✨ ' + hasard(MAGIE[Math.random() < 0.2 && p < 3 ? p + 1 : p]));
  return { pieces, objets };
}
const textePieces = (pc) => ['pp', 'po', 'pa', 'pc'].filter((k) => pc[k]).map((k) => `${fmtNb(pc[k])} ${k}`).join(', ');

$('#gen-tr-ok').addEventListener('click', () => {
  const niv = clamp(Number($('#gen-tr-niv').value) || 1, 1, 20);
  const t = genererTresor(niv, $('#gen-tr-type').value);
  $('#gen-tr-res').replaceChildren(
    el('div', { class: 'gen-tresor' },
      el('div', { class: 'gen-pieces', text: '💰 ' + (textePieces(t.pieces) || 'aucune pièce') }),
      t.objets.length ? el('ul', { class: 'gen-objets' }, ...t.objets.map((o) => el('li', { text: o }))) : el('p', { class: 'muted tiny', text: 'Aucun objet de valeur.' })),
    el('div', { class: 'row wrap' },
      el('button', { type: 'button', class: 'small primary', title: 'Ouvre le panneau Butin avec ces pièces, pour les partager entre les personnages', onclick: () => preparerButin(t.pieces) }, '💰 Partager les pièces'),
      el('button', {
        type: 'button', class: 'small', title: 'Annonce le butin dans le journal (message de narration)',
        onclick: () => socket.emit('chat', { text: `💎 Vous trouvez : ${[textePieces(t.pieces), ...t.objets].filter(Boolean).join(' · ')}`, narration: true }),
      }, '📣 Annoncer aux joueurs'),
      el('button', { type: 'button', class: 'small', title: 'Copier', onclick: () => copyLink([textePieces(t.pieces), ...t.objets].filter(Boolean).join('\n')) }, '📋 Copier')));
});

// ------------------------------------------------------------------ rencontres aléatoires (budget d'XP selon le groupe)
// seuils d'XP par personnage et par niveau : facile, moyenne, difficile, mortelle
const SEUILS = [null, [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400],
  [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800], [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500],
  [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500],
  [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]];
const XP_FP = { 0: 10, '1/8': 25, '1/4': 50, '1/2': 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400,
  13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000,
  27: 105000, 28: 120000, 29: 135000, 30: 155000 };
const multiplicateur = (n) => (n <= 1 ? 1 : n === 2 ? 1.5 : n <= 6 ? 2 : n <= 10 ? 2.5 : n <= 14 ? 3 : 4);
const DIFFS = ['facile', 'moyenne', 'difficile', 'mortelle'];
const LIEUX = {
  '🌲 Forêt': ['loup', 'sanglier', 'araignee', 'ours', 'gobelin', 'bandit', 'gnoll', 'troll'],
  '🏰 Donjon': ['gobelin', 'hobgobelin', 'orc', 'squelette', 'kobold', 'ogre', 'chevalier', 'mage', 'golem'],
  '⚰️ Crypte': ['squelette', 'zombie', 'goule', 'spectre', 'chauvesouris', 'rat', 'vampire', 'mage'],
  '🛤️ Route': ['bandit', 'loup', 'gnoll', 'orc', 'hobgobelin', 'chevalier', 'ogre'],
  '🕳️ Grotte': ['kobold', 'chauvesouris', 'araignee', 'rat', 'ours', 'troll', 'dragon', 'serpent'],
  '🐸 Marais': ['serpent', 'zombie', 'rat', 'goule', 'troll', 'araignee'],
  '🏜️ Désert': ['scorpion', 'serpent', 'gnoll', 'bandit', 'demon'],
  '🔥 Ruines maudites': ['demon', 'spectre', 'mage', 'vampire', 'golem', 'squelette'],
  '⭐ Mon bestiaire': [],
};
$('#gen-re-lieu').replaceChildren(el('option', { value: '', text: 'N\'importe où' }), ...Object.keys(LIEUX).map((l) => el('option', { value: l, text: l })));

function groupe() {
  let niveaux = Object.values((S && S.characters) || {}).map((c) => clamp(Number(c.niveau) || 1, 1, 20));
  const defaut = !niveaux.length;
  if (defaut) niveaux = [1, 1, 1, 1];
  const nb = Number($('#gen-re-joueurs').value);
  const niv = Number($('#gen-re-niveau').value);
  const moy = Math.round(niveaux.reduce((s, n) => s + n, 0) / niveaux.length);
  if (nb >= 1) niveaux = Array.from({ length: clamp(Math.round(nb), 1, 10) }, (_, i) => niveaux[i] || moy);
  if (niv >= 1) niveaux = niveaux.map(() => clamp(Math.round(niv), 1, 20));
  return { niveaux, defaut: defaut && !(nb >= 1) && !(niv >= 1), manuel: nb >= 1 || niv >= 1 };
}
function majGroupe() {
  const g = groupe();
  const moy = g.niveaux.reduce((s, n) => s + n, 0) / g.niveaux.length;
  $('#gen-re-groupe').textContent = g.defaut ? 'Aucun personnage : groupe supposé de 4 aventuriers de niveau 1.'
    : `${g.manuel ? 'Groupe choisi' : 'Groupe de la partie'} : ${g.niveaux.length} personnage${g.niveaux.length > 1 ? 's' : ''}, niveau moyen ${(Math.round(moy * 10) / 10).toLocaleString('fr-FR')}.`;
}

function genererRencontre(lieu, diff, nb = '') {
  const [nMin, nMax] = /^\d+-\d+$/.test(nb) ? nb.split('-').map(Number) : [1, 12];
  const g = groupe();
  const d = DIFFS.indexOf(diff);
  const budget = g.niveaux.reduce((s, n) => s + SEUILS[n][d], 0);
  const plancher = d > 0 ? g.niveaux.reduce((s, n) => s + SEUILS[n][d - 1], 0) : budget * 0.5;
  const tous = (S && S.bestiaire) || [];
  const perso = tous.filter((m) => m.perso);
  let pool = lieu ? tous.filter((m) => LIEUX[lieu].includes(m.id)).concat(lieu.startsWith('⭐') ? perso : []) : tous;
  // un monstre seul peut dépasser un peu le budget ; en groupe, chacun doit être nettement plus faible
  const parMonstre = nMin > 1 ? budget / (nMin * multiplicateur(nMin)) : budget * 1.2;
  pool = pool.filter((m) => XP_FP[m.fp]);
  if (!pool.length) return null;
  // les plus faibles du lieu restent possibles, même si le groupe est petit
  const plusFaible = Math.min(...pool.map((m) => XP_FP[m.fp]));
  pool = pool.filter((m) => XP_FP[m.fp] <= Math.max(parMonstre, plusFaible));
  let meilleur = null;
  let secours = null; // le plus proche si rien ne tient dans la difficulté (petit groupe face à une horde)
  for (let essai = 0; essai < 600; essai++) {
    const types = [hasard(pool)];
    if (nMax > 1 && Math.random() < 0.45) { const b = hasard(pool); if (b !== types[0]) types.push(b); }
    const cible = nMin + Math.floor(Math.random() * (nMax - nMin + 1));
    const groupeMo = types.length === 1 ? [{ m: types[0], n: cible }]
      : cible < 2 ? null : (() => { const a = 1 + Math.floor(Math.random() * (cible - 1)); return [{ m: types[0], n: a }, { m: types[1], n: cible - a }]; })();
    if (!groupeMo) continue;
    const total = groupeMo.reduce((s, x) => s + x.n, 0);
    if (total > 12 || total < nMin || total > nMax) continue;
    const brut = groupeMo.reduce((s, x) => s + x.n * XP_FP[x.m.fp], 0);
    const ajuste = brut * multiplicateur(total);
    // le plus proche du budget, sans dépasser la difficulté suivante
    const plafond = d < 3 ? g.niveaux.reduce((s, n) => s + SEUILS[n][d + 1], 0) : budget * 1.5;
    const ecart = ajuste >= plancher ? Math.abs(budget - ajuste) : (plancher - ajuste) * 3 + budget;
    if (ajuste >= plafond) { if (!secours || ajuste < secours.ajuste) secours = { groupe: groupeMo, brut, ajuste, budget, ecart, trop: true }; continue; }
    if (!meilleur || ecart < meilleur.ecart) meilleur = { groupe: groupeMo, brut, ajuste, budget, ecart };
  }
  return meilleur || secours;
}

$('#gen-re-ok').addEventListener('click', () => {
  majGroupe();
  const diff = $('#gen-re-diff').value;
  const r = genererRencontre($('#gen-re-lieu').value, diff, $('#gen-re-nb').value);
  if (!r) {
    $('#gen-re-res').replaceChildren(el('p', { class: 'muted', text: 'Aucun monstre ne convient ici (crée-en dans 👹 Monstres → Mon bestiaire, ou choisis un autre lieu).' }));
    return;
  }
  const txt = r.groupe.map(({ m, n }) => `${n} × ${m.nom}`).join(' + ');
  $('#gen-re-res').replaceChildren(
    el('div', { class: 'gen-tresor' },
      el('div', { class: 'gen-mo-list' }, ...r.groupe.map(({ m, n }) => {
        const vis = el('div', { class: 'gen-mo-vis' });
        if (m.image) vis.append(el('img', { src: m.image, alt: '' })); else vis.innerHTML = MO.svg(m.visuel || m.id, 'pied', 'gen-' + m.id);
        return el('div', { class: 'gen-mo', title: m.notes || '' },
          vis,
          el('span', { class: 'gen-mo-n', text: `× ${n}` }),
          el('div', { class: 'col0' },
            el('strong', { text: `${m.emb} ${m.nom}` }),
            el('span', { class: 'muted tiny', text: `FP ${m.fp} · ${m.pvMoyen} PV · CA ${m.ca}` }),
            el('span', { class: 'muted tiny', text: `${m.attaque} (${m.degats})` })));
      })),
      el('p', { class: 'muted tiny', text: `Difficulté ${diff}${r.trop ? ' (dépassée : trop d\'ennemis pour ce groupe)' : ''} · XP ajusté ${fmtNb(Math.round(r.ajuste))} pour un budget de ${fmtNb(r.budget)} · XP à gagner : ${fmtNb(r.brut)}` })),
    el('div', { class: 'row wrap' },
      el('button', {
        type: 'button', class: 'small primary', title: 'Clique ensuite leur cachette sur la carte : monstres posés cachés autour, note tactique (déclencheur, tactique, moral, butin) dans 📝 Notes, butin prêt dans 💰 Butin',
        onclick: () => poserRencontre(r, diff),
      }, '🎯 Clé en main'),
      el('button', {
        type: 'button', class: 'small', title: 'Pose ces monstres (options du menu 👹 Monstres : initiative, cachés, PV aux dés)',
        onclick: () => {
          for (const { m, n } of r.groupe) {
            socket.emit('monstre:ajouter', { modele: m.id, nombre: n, initiative: $('#monster-init').checked, pvAuxDes: $('#monster-roll').checked, cache: $('#monster-hidden').checked },
              (res) => { if (res && !res.ok) toast(res.error); });
          }
          toast(`Rencontre posée : ${txt}.`);
        },
      }, '＋ Poser sur la carte'),
      el('button', { type: 'button', class: 'small', title: 'Ouvre le panneau Butin avec l\'XP de la rencontre', onclick: () => { preparerButin({}); $('#butin-xp').value = r.brut; } }, '⭐ Préparer l\'XP'),
      el('button', { type: 'button', class: 'small', onclick: () => $('#gen-re-ok').click() }, '🎲 Une autre')));
});
