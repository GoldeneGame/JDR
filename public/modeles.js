'use strict';
/* Séances toutes prêtes : un déroulé complet (slides à lire, cartes générées avec décor, lumières, météo, bruitages,
   rencontres prévues, notes du MJ), installé d'un clic et modifiable ensuite. */

/** Une carte du modèle : générée avec une graine fixe (toujours la même), plus ce que le modèle y ajoute. */
function carteModele(cle, type, cols, rows, graine, extra = {}) {
  const c = genererCarte(type, cols, rows, { graine, salles: extra.salles, titre: extra.titre });
  const prevu = extra.monstres && c.cachette ? { groupes: extra.monstres, ...c.cachette, note: extra.notePrevu || '' } : null;
  return { ...c, cle, notes: extra.notes || '', prevu, meteo: extra.meteo !== undefined ? extra.meteo : c.meteo, brouillard: !!extra.brouillard };
}

const MODELES = [
  {
    id: 'sanglier', titre: '🍺 Une nuit au Sanglier Rieur', niveau: 'Niveau 1 · 1 à 2 h', desc: 'Une auberge bondée, des tonneaux qui disparaissent, une cave qui en cache plus qu\'elle ne devrait. Idéal pour une première séance.',
    construire: () => ({
      titre: 'Une nuit au Sanglier Rieur',
      scenes: [
        carteModele('auberge', 'taverne', 26, 18, 1101, {
          titre: 'Le Sanglier Rieur',
          notes: 'PNJ présents :\n• Berthe, la tenancière : bourrue, cœur d\'or. Inquiète pour ses tonneaux.\n• Vieux Tom, au coin du feu : ivrogne, mais il a vu « des petits hommes-lézards » près de la vieille mine.\n• Un encapuchonné au fond (Lysandre, voleur) : il cherche lui aussi l\'origine des vols, pour revendre ce qu\'il trouvera.\nRumeurs (DD 12 Perspicacité ou une tournée payée) : la mine du Roi-sous-la-Colline a été rouverte… par quelqu\'un.',
        }),
        carteModele('cave', 'caverne', 24, 16, 2207, {
          titre: 'La cave et le tunnel',
          monstres: [{ modele: 'rat', nombre: 3 }, { modele: 'kobold', nombre: 3 }],
          notePrevu: 'Krik, le chef kobold, parle commun : il propose de partir si on lui laisse un tonneau (Persuasion DD 12).',
          notes: 'Le tunnel a été creusé depuis la vieille mine. Les kobolds volent la bière pour leur « Roi » (un jeune dragon qu\'ils vénèrent — accroche pour la suite).\nPièges : un fil tendu à l\'entrée du tunnel (Perception DD 12, sinon 1d6 et à terre).\nTrésor : 3 tonneaux volés, 24 pa, une clé de bronze gravée d\'une couronne.',
        }),
      ],
      etapes: [
        { titre: 'Le Sanglier Rieur', texte: 'La pluie bat les volets. Ce soir, l\'auberge du Sanglier Rieur est pleine à craquer : bûcherons, marchands, voyageurs trempés…\nAu coin du feu, une chope à la main, vous vous retrouvez à partager une table.', style: 'parchemin', musique: 'taverne', sigle: '🍺', notes: 'Chaque joueur présente son personnage en deux phrases : qui il est, et pourquoi il est là ce soir.' },
        { type: 'carte', scene: 'auberge', musique: 'taverne', sigle: '💬', notes: 'Laisse les joueurs discuter avec les PNJ (notes de la carte). Quand l\'ambiance est installée : passe à l\'étape suivante.' },
        { titre: 'Un fracas sous vos pieds', texte: 'Un bruit sourd monte du plancher, suivi d\'un couinement aigu.\nBerthe pâlit : « Encore eux ! Ça fait trois nuits que mes tonneaux disparaissent… Vingt pièces d\'or à qui m\'en débarrasse ! »', style: 'sombre', musique: 'mystere', sigle: '❗', notes: 'Récompense : 20 po et une chambre gratuite. Vieux Tom propose sa lanterne.' },
        { type: 'carte', scene: 'cave', musique: 'donjon', sigle: '⚔', notes: 'Pose la rencontre prévue (📝 Notes). Quand le combat commence : 🎵 Combat, et l\'initiative.' },
        { titre: 'Le calme revient', texte: 'Les derniers couinements s\'éteignent. Au fond du tunnel, une clé de bronze gravée d\'une couronne…\nBerthe vous offre sa meilleure chambre, et un tonnelet pour la route.', style: 'epique', musique: 'victoire', sigle: '🏆', notes: 'Distribue le butin (💰 Butin) : 50 XP chacun. La clé ouvre la porte de la vieille mine (prochaine séance).' },
      ],
    }),
  },
  {
    id: 'crypte', titre: '⚰️ La crypte oubliée', niveau: 'Niveau 2-3 · 2 à 3 h', desc: 'Un village hanté, une forêt sous la pluie, une crypte où un prêtre maudit attend. Brouillard de guerre, éclairage et boss.',
    construire: () => ({
      titre: 'La crypte oubliée',
      scenes: [
        carteModele('foret', 'foret', 28, 18, 3301, {
          titre: 'La route du vieux cimetière',
          meteo: { type: 'pluie', intensite: 0.55, vent: 0.4, son: true },
          monstres: [{ modele: 'loup', nombre: 3 }],
          notePrevu: 'Des loups affamés rôdent autour du camp abandonné. Un dressage (Dressage DD 13) ou de la viande les fait fuir.',
          notes: 'Le camp abandonné : celui du fossoyeur disparu. Dans une tente, son journal : « Le père Odon est descendu dans la crypte. Il n\'est jamais remonté. Mais je l\'entends, la nuit… »',
        }),
        carteModele('crypte', 'crypte', 30, 22, 4409, {
          titre: 'La crypte des Brumefosse', salles: 6, brouillard: true,
          monstres: [{ modele: 'squelette', nombre: 3 }, { modele: 'goule', nombre: 1 }],
          notePrevu: 'La goule est le père Odon, maudit. Fais-la entrer avec 👑 Entrée de boss (clic droit sur son pion).',
          notes: 'Brouillard de guerre actif : les joueurs découvrent la crypte en avançant. Éclairage de nuit : il leur faut des torches (onglet Pion).\nSalles : sarcophages piégés (DD 13 DEX, 2d6 nécrotique), ossuaire, autel profané.\nLe repaire (★) : Odon et ses squelettes. Sur l\'autel, la relique du village (amulette de Pélor, 150 po) : la rendre lève la malédiction.',
        }),
      ],
      etapes: [
        { titre: 'Un appel à l\'aide', texte: 'Au village de Brumefosse, les morts ne restent plus dans leurs tombes.\nLe bourgmestre vous supplie : « Le père Odon est parti purifier la crypte il y a trois jours… Retrouvez-le. »', style: 'parchemin', musique: 'tristesse', sigle: '📜', notes: 'Récompense promise : 100 po. Le bourgmestre cache que c\'est lui qui a volé la relique de la crypte (révélation possible à la fin).' },
        { titre: 'Sous la pluie', texte: 'La route du vieux cimetière s\'enfonce dans les bois. La pluie ne s\'arrête pas, et quelque chose hurle au loin.', style: 'nature', musique: 'foret', sigle: '🧭' },
        { type: 'carte', scene: 'foret', musique: 'foret', sigle: '🐺', notes: 'Pose la rencontre prévue (📝 Notes) quand le groupe approche du camp.' },
        { titre: 'Les portes de la crypte', texte: 'Deux battants de pierre, entrouverts. Une odeur de terre froide et d\'encens rance.\nÀ l\'intérieur, l\'obscurité est totale.', style: 'sombre', musique: 'mystere', sigle: '🚪', notes: 'Rappelle-leur d\'allumer torches et lanternes (onglet Pion).' },
        { type: 'carte', scene: 'crypte', musique: 'donjon', sigle: '💀', notes: 'Rencontre prévue au fond (★). 👑 Entrée de boss sur la goule quand ils entrent dans la salle.' },
        { titre: 'Le repos des morts', texte: 'Le père Odon s\'effondre une dernière fois, et la malédiction se dissipe dans un soupir.\nSur l\'autel, l\'amulette du village brille faiblement…', style: 'epique', musique: 'victoire', sigle: '🏆', notes: '200 XP chacun. Le bourgmestre devra s\'expliquer…' },
      ],
    }),
  },
  {
    id: 'embuscade', titre: '🌲 Embuscade sur la route', niveau: 'Niveau 1-2 · 1 h', desc: 'Une escorte de caravane qui tourne mal, des bandits sous la pluie, puis leur repaire dans des ruines noyées de brume.',
    construire: () => ({
      titre: 'Embuscade sur la route',
      scenes: [
        carteModele('route', 'foret', 30, 16, 5501, {
          titre: 'La route de Valcourt',
          meteo: { type: 'pluie', intensite: 0.7, vent: 0.5, son: true },
          monstres: [{ modele: 'bandit', nombre: 4 }],
          notePrevu: 'Gaspard le Balafré exige 50 po de « droit de passage ». Il se rend à la moitié de ses hommes tombés.',
          notes: 'La caravane du marchand Aldric (2 chariots) avance sur le chemin. Un arbre abattu barre la route : c\'est le signal de l\'embuscade.\nLes bandits sont au campement (★) : ils attaquent quand le groupe s\'arrête devant l\'arbre.',
        }),
        carteModele('repaire', 'ruines', 26, 18, 6603, {
          titre: 'Le repaire des bandits',
          monstres: [{ modele: 'bandit', nombre: 2 }, { modele: 'loup', nombre: 1 }],
          notePrevu: 'Leur chef, Margot la Rousse, et son loup apprivoisé. Elle détient le coffre de la caravane.',
          notes: 'Un prisonnier (le fils d\'Aldric) est attaché à une colonne. Dans le coffre : 80 po, une dague +1, une lettre scellée (accroche : quelqu\'un a payé pour cette attaque).',
        }),
      ],
      etapes: [
        { titre: 'L\'escorte', texte: 'Le marchand Aldric vous a engagés pour escorter sa caravane jusqu\'à Valcourt. Deux jours de route, rien de bien méchant…\nDu moins, c\'est ce qu\'il disait.', style: 'parchemin', musique: 'voyage', sigle: '🧭', notes: 'Paie : 10 po par personne à l\'arrivée.' },
        { type: 'carte', scene: 'route', musique: 'voyage', sigle: '⚔', notes: 'Pose la rencontre prévue (📝 Notes). Quand l\'arbre barre la route : 🎵 Combat !' },
        { titre: 'Ils fuient !', texte: 'Les derniers bandits détalent dans les fourrés… emportant le fils d\'Aldric.\nLeurs traces mènent vers les vieilles ruines du temple.', style: 'sang', musique: 'combat', sigle: '🏃' },
        { type: 'carte', scene: 'repaire', musique: 'mystere', sigle: '🏛', notes: 'Brouillard sur les ruines (🌦 Ambiance). Rencontre prévue près de l\'autel (★).' },
        { titre: 'Retour à Valcourt', texte: 'Le fils d\'Aldric est sain et sauf. Le marchand, ému, double votre paie.\nMais cette lettre scellée, trouvée dans le coffre… qui a payé ces bandits ?', style: 'epique', musique: 'victoire', sigle: '🏆', notes: '100 XP chacun. La lettre est signée d\'un sceau en forme de corbeau.' },
      ],
    }),
  },
];

$('#modeles-list').append(...MODELES.map((m) => el('div', { class: 'modele' },
  el('div', { class: 'grow col0' },
    el('strong', { text: m.titre }),
    el('span', { class: 'muted tiny', text: m.niveau }),
    el('span', { class: 'tiny', text: m.desc })),
  el('button', {
    type: 'button', class: 'small primary', title: 'Ajoute ses cartes et son déroulé à ta partie (rien n\'est remplacé)',
    onclick: (ev) => {
      ev.target.disabled = true;
      socket.emit('seance:modele', m.construire(), (res) => {
        ev.target.disabled = false;
        if (res && !res.ok) return toast(res.error);
        deckId = res.deckId;
        slideId = null;
        renderSlides();
        $('#modeles-box').open = false;
        toast(`« ${m.titre.replace(/^\S+\s/, '')} » est prêt : ${res.scenes} cartes et le déroulé. Lance-le avec ▶ Lancer !`);
      });
    },
  }, '📦 Installer'))));
