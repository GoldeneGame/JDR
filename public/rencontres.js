'use strict';
/* Rencontres « clé en main » : le générateur pose les monstres (cachés) autour de leur cachette, écrit une note tactique
   dans les notes du MJ (déclencheur, tactique, moral, butin) et prépare le butin. Plus : rencontres prévues avec une carte. */

const TACTIQUES = {
  rat: 'Grouillent sur la cible la plus proche, fuient la lumière vive.',
  serpent: 'Mord puis se replie dans un trou ; poison (DD 10 CON).',
  bandit: 'Exigent d\'abord une « taxe de passage » ; visent les lanceurs de sorts.',
  kobold: 'Attaquent en meute (avantage si un allié est au contact), pièges et éboulements.',
  gobelin: 'Harcèlent à distance, se cachent et se replient derrière le décor (Désengagement gratuit).',
  squelette: 'Avancent en rang serré, sans peur ni ruse ; vulnérables aux dégâts contondants.',
  zombie: 'Lents et obstinés ; Ténacité de mort-vivant (peuvent se relever à 1 PV).',
  loup: 'Chassent en meute : encerclent la cible isolée et la font tomber (Tactique de groupe).',
  sanglier: 'Charge de 6 m (+1d6) puis se bat jusqu\'au bout (Implacable).',
  chauvesouris: 'Fondent du plafond, frappent et remontent dans l\'obscurité (Écholocalisation).',
  orc: 'Foncent au contact (action bonus : Agressif), visent le plus menaçant.',
  hobgobelin: 'Formation disciplinée, protègent leur chef ; +2d6 dégâts quand un allié est au contact (Avantage martial).',
  gnoll: 'Déchaînement : attaque gratuite quand une cible tombe ; s\'acharnent sur les blessés.',
  araignee: 'Toile (entravé, DD 12 DEX), attend au plafond ; poison 2d8.',
  goule: 'Griffes paralysantes (DD 10 CON) ; dévorent les cibles paralysées.',
  spectre: 'Traverse les murs ; draine la vie (PV max réduits) ; fuit la lumière du soleil.',
  ours: 'Défend son territoire, s\'arrête de poursuivre si on recule.',
  scorpion: 'Saisit avec ses pinces puis pique (poison 4d10, DD 12 CON).',
  ogre: 'Frappe le plus proche, lance des rochers s\'il est hors de portée ; peut être soudoyé avec de la nourriture.',
  chevalier: 'Défie le guerrier du groupe en duel ; parade et attaques multiples.',
  mage: 'Reste à distance derrière ses alliés ; Boule de feu sur les groupes serrés, Bouclier quand il est visé.',
  troll: 'Régénère 10 PV par tour, sauf après des dégâts d\'acide ou de feu.',
  demon: 'Cruel et rusé ; cherche à séparer le groupe.',
  golem: 'Garde un lieu, ignore tout le reste ; insensible à la plupart des sorts.',
  dragon: 'Souffle d\'ouverture, puis vole hors de portée ; garde jalousement son trésor.',
  vampire: 'Charme une cible (DD 15 SAG), boit son sang, se change en brume quand il est blessé.',
};
const SANS_PEUR = new Set(['squelette', 'zombie', 'golem', 'spectre', 'goule', 'vampire', 'demon']);
const CACHETTES = ['embusqués derrière les rochers et les buissons', 'tapis dans l\'ombre, hors de la lumière', 'derrière une porte entrouverte, l\'arme à la main',
  'autour d\'un feu mourant, une sentinelle somnole', 'au plafond et dans les recoins, invisibles au premier coup d\'œil', 'en train de se partager un butin',
  'occupés à creuser, dos tourné à l\'entrée'];
const DECLENCHEURS = ['dès qu\'un aventurier entre dans la lumière', 'au premier bruit suspect (Discrétion DD 12 pour passer)', 'quand le groupe arrive à mi-chemin',
  'si quelqu\'un touche au coffre ou à l\'autel', 'au signal du chef, un coup de cor', 'quand le dernier aventurier a franchi la porte (pour leur couper la retraite)'];

/** Note tactique et butin d'une rencontre générée. */
function preparerNote(r, diff) {
  const niv = Math.round(groupe().niveaux.reduce((s, n) => s + n, 0) / groupe().niveaux.length);
  const tresor = genererTresor(niv, diff === 'mortelle' ? 'tresor' : diff === 'difficile' ? 'coffre' : 'poche');
  const ids = r.groupe.map(({ m }) => m.id);
  const fuient = !ids.every((id) => SANS_PEUR.has(id));
  const lignes = [
    `⚔ RENCONTRE (${diff}) — ${r.groupe.map(({ m, n }) => `${n} × ${m.nom}`).join(' + ')}`,
    `• Cachette : ${hasard(CACHETTES)}.`,
    `• Déclencheur : ${hasard(DECLENCHEURS)}.`,
    ...r.groupe.map(({ m }) => `• ${m.nom} : ${TACTIQUES[m.id] || (m.notes ? m.notes.slice(0, 160) : `${m.attaque} (${m.degats}).`)}`),
    `• Moral : ${fuient ? 'fuient ou se rendent quand la moitié d\'entre eux est tombée (ou leur chef).' : 'ne fuient jamais, se battent jusqu\'au dernier.'}`,
    `• Butin : ${[textePieces(tresor.pieces), ...tresor.objets].filter(Boolean).join(' · ') || 'rien'}.`,
    `• XP : ${fmtNb(r.brut)} à partager.`,
  ];
  return { texte: lignes.join('\n'), tresor };
}

// placement : le MJ clique la cachette sur la carte
let rencontreAPoser = null;
function poserRencontre(r, diff) {
  if (!S.scene.id) return toast('Affiche d\'abord une carte.');
  rencontreAPoser = { r, diff };
  closePanels();
  $('#map-viewport').classList.add('placing-son');
  toast('🎯 Clique sur la carte à l\'endroit de leur cachette (Échap pour annuler).');
}
function finRencontre() { rencontreAPoser = null; $('#map-viewport').classList.remove('placing-son'); }
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && rencontreAPoser) finRencontre(); });
$('#map-viewport').addEventListener('pointerdown', (ev) => {
  if (!rencontreAPoser || ev.button !== 0) return;
  ev.preventDefault();
  ev.stopPropagation();
  const { r, diff } = rencontreAPoser;
  finRencontre();
  const { texte, tresor } = preparerNote(r, diff);
  const p = posSurCarte(ev);
  socket.emit('rencontre:poser', {
    groupes: r.groupe.map(({ m, n }) => ({ modele: m.id, nombre: n })), ...p, cache: true,
    initiative: $('#monster-init').checked, pvAuxDes: $('#monster-roll').checked, note: texte,
  }, (res) => {
    if (res && !res.ok) return toast(res.error);
    // le butin attend dans le panneau 💰 Butin (pièces et XP)
    for (const k of ['pp', 'po', 'pa', 'pc']) $('#butin-' + k).value = tresor.pieces[k] || '';
    $('#butin-xp').value = r.brut;
    toast('👹 Rencontre en place (cachée). Tactique et butin dans 📝 Notes ; le butin attend dans 💰 Butin.');
    renderNotes();
  });
}, { capture: true });

// ------------------------------------------------------------------ rencontre prévue avec la carte (séances toutes prêtes)
{
  const box = el('div', { id: 'notes-prevu', class: 'notes-prevu', hidden: true });
  $('#notes-etape').before(box);
  const base = renderNotes;
  renderNotes = function () {
    base();
    if (me.role !== 'mj' || !S) return;
    const pr = S.scene.prevu;
    if (pr && !pr.pose) $('#notes-btn').classList.add('a-notes');
    box.hidden = !pr;
    if (!pr || $('#notes-pop').hidden) return;
    const noms = pr.groupes.map((g) => { const m = (S.bestiaire || []).find((x) => x.id === g.modele); return `${g.nombre} × ${m ? m.emb + ' ' + m.nom : g.modele}`; }).join(', ');
    box.replaceChildren(
      el('div', { class: 'fig-label', text: '👹 Rencontre prévue sur cette carte' }),
      el('div', { text: noms }),
      pr.note ? el('div', { class: 'muted tiny', text: pr.note }) : '',
      el('div', { class: 'row' },
        el('button', { type: 'button', class: pr.pose ? 'small' : 'small primary',
          title: 'Pose les monstres à leur place, cachés aux joueurs (👁 dans le menu 👹 Ennemis pour les révéler)',
          onclick: () => socket.emit('rencontre:prevue', { initiative: false }, (res) => { if (res && !res.ok) toast(res.error); else toast(`Posés (cachés) : ${res.noms.join(', ')}.`); }),
        }, pr.pose ? '↻ Poser encore' : '👹 Poser la rencontre (cachée)')));
  };
}
socket.on('state', () => renderNotes()); // la version enrichie (l'écouteur d'origine garde l'ancienne)
