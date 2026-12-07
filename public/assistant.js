'use strict';
/* Assistant de création de personnage, pas à pas : peuple → classe → historique → caractéristiques → finalisation.
   Chaque choix est expliqué ; à la fin, la fiche est remplie (PV, CA, vitesse, compétences, équipement, sorts, bourse) et le pion habillé. */

const PEUPLES_JDR = [
  { id: 'Humain', emoji: '🧑', bonus: { for: 1, dex: 1, con: 1, int: 1, sag: 1, cha: 1 }, vitesse: 9, vision: 0,
    desc: 'Ambitieux et polyvalents, on les trouve partout.', traits: 'Polyvalence (+1 partout), une langue de plus', fig: { oreilles: 'humaines' } },
  { id: 'Elfe', emoji: '🧝', bonus: { dex: 2, int: 1 }, vitesse: 9, vision: 12,
    desc: 'Gracieux, longévifs, proches de la magie et de la nature.', traits: 'Vision dans le noir (18 m), Sens aiguisés, Ascendance féerique, Transe', fig: { oreilles: 'elfiques', barbe: 'aucune' } },
  { id: 'Nain', emoji: '🧔', bonus: { con: 2, sag: 1 }, vitesse: 7.5, vision: 12,
    desc: 'Robustes, têtus et fiers, forgerons et mineurs hors pair.', traits: 'Vision dans le noir (18 m), Résistance naine (poison), Connaissance de la pierre', fig: { barbe: 'longue', oreilles: 'humaines' } },
  { id: 'Halfelin', emoji: '🧒', bonus: { dex: 2, cha: 1 }, vitesse: 7.5, vision: 0,
    desc: 'Petits, discrets et chanceux, amoureux du confort.', traits: 'Chanceux (relance les 1), Brave, Agilité halfeline', fig: { oreilles: 'humaines' } },
  { id: 'Gnome', emoji: '🧙', bonus: { int: 2, con: 1 }, vitesse: 7.5, vision: 12,
    desc: 'Curieux, inventifs, toujours un projet en tête.', traits: 'Vision dans le noir (18 m), Ruse gnome (avantage contre la magie)', fig: { oreilles: 'elfiques' } },
  { id: 'Demi-elfe', emoji: '🧝', bonus: { cha: 2 }, plus1: 2, vitesse: 9, vision: 12,
    desc: 'Entre deux mondes : charmeurs et diplomates nés.', traits: 'Vision dans le noir (18 m), Ascendance féerique, +1 à deux autres caractéristiques', fig: { oreilles: 'elfiques' } },
  { id: 'Demi-orc', emoji: '👺', bonus: { for: 2, con: 1 }, vitesse: 9, vision: 12,
    desc: 'Puissants et redoutables, souvent rejetés, toujours debout.', traits: 'Vision dans le noir (18 m), Endurance implacable (reste à 1 PV), Attaques sauvages', fig: { peau: '#7fae5a', crocs: true, oreilles: 'humaines' } },
  { id: 'Tieffelin', emoji: '😈', bonus: { cha: 2, int: 1 }, vitesse: 9, vision: 12,
    desc: 'Marqués par un ancêtre infernal : cornes, queue, regard de braise.', traits: 'Vision dans le noir (18 m), Résistance au feu, Héritage infernal (Thaumaturgie)', fig: { peau: '#b5473a', tete: 'cornes', oreilles: 'elfiques' } },
  { id: 'Drakéide', emoji: '🐲', bonus: { for: 2, cha: 1 }, vitesse: 9, vision: 0,
    desc: 'Fiers descendants des dragons, au souffle élémentaire.', traits: 'Souffle (2d6, DD 8 + CON + maîtrise), Résistance à un élément', fig: { peau: '#a3271b', crocs: true, oreilles: 'humaines' } },
];
const HISTORIQUES_JDR = [
  { id: 'Acolyte', emoji: '🙏', comp: 'Perspicacité, Religion', objets: 'Symbole sacré, livre de prières, 5 bâtons d\'encens', po: 15, desc: 'Élevé au service d\'un temple.' },
  { id: 'Artisan', emoji: '🔨', comp: 'Perspicacité, Persuasion', objets: 'Outils d\'artisan, lettre de recommandation de ta guilde', po: 15, desc: 'Membre d\'une guilde de métier.' },
  { id: 'Artiste', emoji: '🎭', comp: 'Acrobaties, Représentation', objets: 'Instrument de musique, costume', po: 15, desc: 'Tu vis de tes talents sur les places et dans les tavernes.' },
  { id: 'Charlatan', emoji: '🃏', comp: 'Escamotage, Tromperie', objets: 'Beaux habits, kit de déguisement, dés pipés', po: 15, desc: 'Escroc au bagout irrésistible.' },
  { id: 'Criminel', emoji: '🗝️', comp: 'Discrétion, Tromperie', objets: 'Pied-de-biche, vêtements sombres à capuche', po: 15, desc: 'Tu as un passé (et des contacts) dans la pègre.' },
  { id: 'Enfant des rues', emoji: '🐀', comp: 'Discrétion, Escamotage', objets: 'Petit couteau, plan de ta ville natale, souris apprivoisée', po: 10, desc: 'Orphelin qui a appris à survivre seul.' },
  { id: 'Ermite', emoji: '🕯️', comp: 'Médecine, Religion', objets: 'Étui à parchemins plein de notes, kit d\'herboriste', po: 5, desc: 'Tu as vécu à l\'écart du monde… et découvert un secret.' },
  { id: 'Héros du peuple', emoji: '🌾', comp: 'Dressage, Survie', objets: 'Outils d\'artisan, pelle, pot en fer', po: 10, desc: 'Simple paysan, tu t\'es dressé contre un tyran.' },
  { id: 'Marin', emoji: '⚓', comp: 'Athlétisme, Perception', objets: 'Cabillot d\'amarrage, 15 m de corde en soie, porte-bonheur', po: 10, desc: 'Des années sur le pont d\'un navire.' },
  { id: 'Noble', emoji: '👑', comp: 'Histoire, Persuasion', objets: 'Beaux habits, chevalière, lettre de noblesse', po: 25, desc: 'Né dans la richesse et les privilèges.' },
  { id: 'Sage', emoji: '📜', comp: 'Arcanes, Histoire', objets: 'Encre, plume, lettre d\'un collègue avec une question sans réponse', po: 10, desc: 'Des années à étudier dans les bibliothèques.' },
  { id: 'Sauvageon', emoji: '🐺', comp: 'Athlétisme, Survie', objets: 'Bâton, piège à mâchoires, trophée d\'un animal', po: 10, desc: 'Élevé loin de la civilisation.' },
  { id: 'Soldat', emoji: '🛡️', comp: 'Athlétisme, Intimidation', objets: 'Insigne de grade, trophée pris à un ennemi, jeu de cartes', po: 10, desc: 'Tu as servi dans une armée.' },
];
const ALIGNEMENTS = ['Loyal bon', 'Neutre bon', 'Chaotique bon', 'Loyal neutre', 'Neutre', 'Chaotique neutre', 'Loyal mauvais', 'Neutre mauvais', 'Chaotique mauvais'];
const VALEURS_STD = [15, 14, 13, 12, 10, 8];
const ETAPES_ASSISTANT = ['Peuple', 'Classe', 'Historique', 'Caractéristiques', 'Finaliser'];

let wiz = null; // { charId, etape, peuple, classe, historique, alignement, methode, valeurs, attrib: {for: valeur…}, nom }

function ouvrirAssistant() {
  const c = S && S.characters[ficheId];
  if (!c) return;
  const k = findClasse(c.classe);
  wiz = {
    charId: c.id, etape: 0, peuple: PEUPLES_JDR.find((p) => norm(p.id) === norm(c.race)) || null, classe: k || null,
    historique: HISTORIQUES_JDR.find((h) => norm(h.id) === norm(c.historique)) || null, alignement: c.alignement || '',
    methode: 'standard', valeurs: VALEURS_STD.slice(), attrib: null, nom: c.name,
  };
  repartir();
  $('#assistant').hidden = false;
  renderAssistant();
}
function fermerAssistant() { $('#assistant').hidden = true; wiz = null; }
/** Répartit les valeurs selon les priorités de la classe (la plus haute dans la caractéristique principale). */
function repartir() {
  const ordre = wiz.classe ? wiz.classe.ordre : ['for', 'dex', 'con', 'int', 'sag', 'cha'];
  const tri = wiz.valeurs.slice().sort((a, b) => b - a);
  wiz.attrib = {};
  ordre.forEach((s, i) => { wiz.attrib[s] = tri[i]; });
}
/** Bonus de peuple, y compris les +1 libres du demi-elfe (dans les caractéristiques les plus utiles à la classe). */
function bonusPeuple() {
  const b = { ...((wiz.peuple && wiz.peuple.bonus) || {}) };
  if (wiz.peuple && wiz.peuple.plus1) {
    const ordre = (wiz.classe ? wiz.classe.ordre : ['dex', 'con', 'for', 'sag', 'int', 'cha']).filter((s) => !b[s]);
    ordre.slice(0, wiz.peuple.plus1).forEach((s) => { b[s] = 1; });
  }
  return b;
}
const statsFinales = () => { const b = bonusPeuple(); return Object.fromEntries(STATS.map(([s]) => [s, Math.min(20, (wiz.attrib[s] || 10) + (b[s] || 0))])); };
const roll4d6 = () => { const d = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => b - a); return d[0] + d[1] + d[2]; };

function carte(choisi, emoji, titre, sous, desc, onclick) {
  return el('button', { type: 'button', class: 'wiz-carte' + (choisi ? ' active' : ''), onclick },
    el('span', { class: 'wiz-emoji', text: emoji }),
    el('strong', { text: titre }),
    sous ? el('span', { class: 'wiz-sous', text: sous }) : null,
    el('span', { class: 'wiz-desc', text: desc }));
}
const fmtBonus = (b) => Object.entries(b).map(([s, v]) => `${STAT_NOMS[s]} +${v}`).join(', ');

function renderAssistant() {
  if (!wiz) return;
  const e = wiz.etape;
  $('#assistant-etapes').replaceChildren(...ETAPES_ASSISTANT.map((nom, i) => el('li', { class: i === e ? 'active' : i < e ? 'fait' : '', text: `${i + 1}. ${nom}` })));
  const corps = $('#assistant-corps');
  $('#assistant-prec').disabled = e === 0;
  $('#assistant-suiv').textContent = e === ETAPES_ASSISTANT.length - 1 ? '✨ Créer mon personnage' : 'Suivant ▶';
  const aide = ['Ton peuple donne des bonus de caractéristiques et des talents.', 'Ta classe, c\'est ton métier d\'aventurier : comment tu te bats, ta magie.',
    'Ton historique raconte ta vie avant l\'aventure : deux compétences et un peu d\'équipement.', 'Tes six caractéristiques : la plus haute va dans ce qui compte le plus pour ta classe.',
    'Vérifie et donne un nom : tout sera écrit sur ta fiche.'][e];
  $('#assistant-aide').textContent = aide;
  if (e === 0) {
    corps.replaceChildren(el('div', { class: 'wiz-grille' }, ...PEUPLES_JDR.map((p) => carte(wiz.peuple === p, p.emoji, p.id,
      `${fmtBonus(p.bonus)}${p.plus1 ? ` + 1 à ${p.plus1} autres` : ''} · ${p.vitesse.toLocaleString('fr-FR')} m`, `${p.desc} ${p.traits}.`,
      () => { wiz.peuple = p; renderAssistant(); }))));
  } else if (e === 1) {
    corps.replaceChildren(el('div', { class: 'wiz-grille' }, ...CLASSES.map((k) => carte(wiz.classe === k, k.emoji, k.id,
      `d${k.de} · ${k.ordre.slice(0, 2).map((s) => STAT_NOMS[s]).join(', ')}`, k.desc,
      () => { wiz.classe = k; repartir(); renderAssistant(); }))));
  } else if (e === 2) {
    corps.replaceChildren(
      el('div', { class: 'wiz-grille petite' }, ...HISTORIQUES_JDR.map((h) => carte(wiz.historique === h, h.emoji, h.id, h.comp, h.desc,
        () => { wiz.historique = h; renderAssistant(); }))),
      el('div', { class: 'fig-label', text: 'Alignement (ta boussole morale)' }),
      el('div', { class: 'chips' }, ...ALIGNEMENTS.map((a) => el('button', { type: 'button', class: 'chip' + (wiz.alignement === a ? ' active' : ''), onclick: () => { wiz.alignement = a; renderAssistant(); } }, a))));
  } else if (e === 3) {
    const b = bonusPeuple();
    const fin = statsFinales();
    corps.replaceChildren(
      el('div', { class: 'row wrap' },
        el('button', { type: 'button', class: 'chip' + (wiz.methode === 'standard' ? ' active' : ''), title: '15, 14, 13, 12, 10, 8 : équilibré et équitable',
          onclick: () => { wiz.methode = 'standard'; wiz.valeurs = VALEURS_STD.slice(); repartir(); renderAssistant(); } }, '📋 Valeurs standard'),
        el('button', { type: 'button', class: 'chip' + (wiz.methode === 'des' ? ' active' : ''), title: '4d6 par caractéristique, on garde les 3 meilleurs : plus de hasard',
          onclick: () => {
            wiz.methode = 'des';
            wiz.valeurs = Array.from({ length: 6 }, roll4d6);
            repartir();
            socket.emit('chat', { text: `🎲 ${wiz.nom} tire ses caractéristiques (4d6, 3 meilleurs) : ${wiz.valeurs.join(', ')}` });
            renderAssistant();
          } }, wiz.methode === 'des' ? '🎲 Relancer les dés' : '🎲 Lancer les dés')),
      el('p', { class: 'muted tiny', text: wiz.methode === 'des' ? 'Tes jets sont annoncés dans le journal, pour que tout le monde les voie.' : 'Échange deux valeurs en choisissant une autre valeur dans la liste.' }),
      el('div', { class: 'wiz-stats' }, ...STATS.map(([s, nom]) => {
        const sel = el('select', { onchange: (ev) => {
          const v = Number(ev.target.value);
          const autre = STATS.map(([x]) => x).find((x) => x !== s && wiz.attrib[x] === v);
          if (autre) wiz.attrib[autre] = wiz.attrib[s];
          wiz.attrib[s] = v;
          renderAssistant();
        } }, ...wiz.valeurs.slice().sort((x, y) => y - x).map((v) => el('option', { value: v, text: v, selected: v === wiz.attrib[s] })));
        sel.value = wiz.attrib[s];
        const prio = wiz.classe ? wiz.classe.ordre.indexOf(s) : -1;
        return el('div', { class: 'wiz-stat' + (prio === 0 || prio === 1 ? ' clef' : '') },
          el('span', { class: 'wiz-stat-nom', text: nom }),
          sel,
          el('span', { class: 'muted', text: b[s] ? `+${b[s]}` : '' }),
          el('span', { class: 'wiz-total', text: fin[s] }),
          el('span', { class: 'wiz-mod', text: fmtMod(mod(fin[s])) }));
      })),
      wiz.classe ? el('p', { class: 'muted tiny', text: `⭐ Pour un ${wiz.classe.id} : ${wiz.classe.ordre.slice(0, 2).map((x) => STATS.find(([y]) => y === x)[1]).join(' puis ')} d'abord.` }) : '');
  } else {
    const st = statsFinales();
    const k = wiz.classe;
    const pv = Math.max(1, k.de + mod(st.con));
    corps.replaceChildren(
      el('label', { class: 'area' }, 'Nom du personnage', el('input', { value: wiz.nom, maxlength: 40, oninput: (ev) => { wiz.nom = ev.target.value; } })),
      el('div', { class: 'wiz-resume' },
        el('div', { class: 'wiz-ligne' }, el('strong', { text: `${wiz.peuple.emoji} ${wiz.peuple.id} · ${k.emoji} ${k.id} · ${wiz.historique.emoji} ${wiz.historique.id}` }), el('span', { class: 'muted', text: wiz.alignement })),
        el('div', { class: 'wiz-chiffres' },
          el('span', { text: `❤️ ${pv} PV` }), el('span', { text: `🛡 CA ${k.ca(st)}` }), el('span', { text: `👣 ${wiz.peuple.vitesse.toLocaleString('fr-FR')} m` }),
          el('span', { text: `🎲 Initiative ${fmtMod(mod(st.dex))}` }), el('span', { text: `💰 ${wiz.historique.po} po` })),
        el('div', { class: 'wiz-chiffres' }, ...STATS.map(([s]) => el('span', { text: `${STAT_NOMS[s]} ${st[s]} (${fmtMod(mod(st[s]))})` }))),
        el('p', { class: 'tiny', text: `Talents : ${wiz.peuple.traits}. ${k.capacites}.` }),
        el('p', { class: 'tiny', text: `Compétences : ${wiz.historique.comp}. Équipement : ${k.equipement.split('\n').join(', ')}, ${wiz.historique.objets}.` })),
      el('p', { class: 'muted tiny', text: 'Ta fiche, ton pion (tenue de classe, traits de ton peuple) et ta vision dans le noir seront réglés. Tu pourras tout modifier ensuite.' }));
  }
}

function valider() {
  const c = S.characters[wiz.charId];
  if (!c) return fermerAssistant();
  const st = statsFinales();
  const k = wiz.classe;
  const p = wiz.peuple;
  const h = wiz.historique;
  const niveau = c.niveau || 1;
  const pvMax = Math.max(1, k.de + mod(st.con) + (niveau - 1) * pvParNiveau(k, st.con));
  const patch = {
    race: p.id, classe: k.id, historique: h.id, alignement: wiz.alignement, stats: st, pvMax, pv: pvMax, pvTemp: 0, ca: k.ca(st), vitesse: p.vitesse,
    competences: `Sauvegardes : ${k.sauv}\nCompétences (historique) : ${h.comp}\nArmures : ${k.armures}\nCapacités : ${k.capacites}\nPeuple (${p.id}) : ${p.traits}`,
    inventaire: `${k.equipement}\n${h.objets}`, sorts: k.sorts, po: (Number(c.po) || 0) + h.po,
  };
  const nom = wiz.nom.trim();
  if (nom.length >= 2 && nom !== c.name) patch.name = nom;
  sendPatch(c.id, patch);
  const t = tokenOfChar(c.id);
  if (t) {
    const fig = { ...((t.skin && t.skin.figurine) || {}), ...k.figurine, ...p.fig };
    socket.emit('token:skin', { id: t.id, skin: { contenu: 'figurine', forme: 'socle', figurine: fig } });
    if (p.vision) socket.emit('token:lumiere', { id: t.id, vision: p.vision });
  }
  toast(`✨ ${nom || c.name} est prêt pour l'aventure !`);
  fermerAssistant();
}

$('#assistant-suiv').addEventListener('click', () => {
  const manque = [!wiz.peuple && 'Choisis un peuple.', !wiz.classe && 'Choisis une classe.', !wiz.historique && 'Choisis un historique.'][wiz.etape];
  if (manque) return toast(manque);
  if (wiz.etape === ETAPES_ASSISTANT.length - 1) return valider();
  wiz.etape++;
  renderAssistant();
});
$('#assistant-prec').addEventListener('click', () => { if (wiz.etape > 0) { wiz.etape--; renderAssistant(); } });
$('#assistant-close').addEventListener('click', fermerAssistant);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && wiz && document.activeElement.tagName !== 'INPUT') fermerAssistant(); });
$('#assistant-go').addEventListener('click', ouvrirAssistant);
$('#assistant-ouvrir').addEventListener('click', ouvrirAssistant);

// Fiche encore vierge : on propose l'assistant
{
  const base = renderSheet;
  renderSheet = function () {
    base();
    const c = S && S.characters[ficheId];
    const vierge = c && !c.race && !c.classe && Object.values(c.stats).every((x) => x === 10);
    $('#assistant-appel').hidden = !vierge;
  };
}
