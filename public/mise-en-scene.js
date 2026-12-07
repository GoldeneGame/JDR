'use strict';
/* Mise en scène : caméra du MJ (« Suivez-moi »), entrée de boss en grand, animations de mort des monstres. */

// ------------------------------------------------------------------ caméra
const vpCam = $('#map-viewport');
let camRaf = null;
/** Centre actuel de la vue, en % de la carte. */
function centreVue() {
  const m = $('#map');
  return {
    x: clamp(((vpCam.scrollLeft + vpCam.clientWidth / 2 - m.offsetLeft) / m.clientWidth) * 100, 0, 100),
    y: clamp(((vpCam.scrollTop + vpCam.clientHeight / 2 - m.offsetTop) / m.clientHeight) * 100, 0, 100),
  };
}
function centrerSur(x, y) {
  const m = $('#map');
  vpCam.scrollLeft = m.offsetLeft + (x / 100) * m.clientWidth - vpCam.clientWidth / 2;
  vpCam.scrollTop = m.offsetTop + (y / 100) * m.clientHeight - vpCam.clientHeight / 2;
}
/** Glisse la vue jusqu'à un point et un zoom, en douceur. */
function allerVers({ x, y, z }, ms = 800) {
  cancelAnimationFrame(camRaf);
  const dep = { z: zoom, ...centreVue() };
  const t0 = performance.now();
  const pas = (now) => {
    const k = ms ? Math.min(1, (now - t0) / ms) : 1;
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    setZoom(dep.z + (z - dep.z) * e);
    centrerSur(dep.x + (x - dep.x) * e, dep.y + (y - dep.y) * e);
    if (k < 1) camRaf = requestAnimationFrame(pas);
  };
  camRaf = requestAnimationFrame(pas);
}

// le MJ : « Suivez-moi » envoie sa vue (centre + part de la carte visible) à chaque déplacement
let suivi = false;
let camTimer = null;
function envoyerVue(doux = true) {
  if (me.role !== 'mj' || !S || !S.scene.id) return;
  const m = $('#map');
  socket.emit('camera:montrer', { ...centreVue(), sx: vpCam.clientWidth / m.clientWidth, sy: vpCam.clientHeight / m.clientHeight, doux });
}
function vueBouge() {
  if (!suivi || camTimer) return;
  camTimer = setTimeout(() => { camTimer = null; envoyerVue(false); }, 160);
}
$('#camera-btn').addEventListener('click', () => {
  suivi = !suivi;
  $('#camera-btn').classList.toggle('active', suivi);
  if (suivi) { envoyerVue(true); toast('🎥 Les joueurs suivent ta vue. Reclique pour les libérer.'); }
});
$('#camera-btn').addEventListener('contextmenu', (ev) => { ev.preventDefault(); envoyerVue(true); toast('🎥 Ta vue a été montrée aux joueurs.'); });
vpCam.addEventListener('scroll', vueBouge, { passive: true });
{
  const setZoomBase = setZoom;
  setZoom = function (z) { setZoomBase(z); vueBouge(); };
}

// les joueurs : leur vue suit celle du MJ
let derniereCam = 0;
socket.on('camera', (v) => {
  if (!S || me.role === 'mj' || (v.sceneId || null) !== (S.scene.id || null)) return;
  const z = clamp(Math.min(vpCam.clientWidth / (v.sx * imgSize.w), vpCam.clientHeight / (v.sy * imgSize.h)), 0.1, 4);
  if (Date.now() - derniereCam > 6000) toast('🎥 Le MJ vous montre quelque chose…');
  derniereCam = Date.now();
  allerVers({ x: v.x, y: v.y, z }, v.doux ? 900 : 250);
});

// ------------------------------------------------------------------ entrée de boss
const TITRES_BOSS = ['Seigneur des Cendres', 'Fléau des Royaumes', 'Dévoreur d\'âmes', 'Gardien de la Crypte', 'Terreur des Profondeurs',
  'Celui qui ne dort jamais', 'Tyran de la Montagne Noire', 'Reine des Ombres', 'Héraut de l\'Apocalypse', 'Maître de la Horde'];
function lancerBoss(id) {
  const t = S.tokens[id];
  if (!t) return;
  const titre = prompt(`Entrée de boss : ${t.label}\nTitre affiché sous son nom (facultatif) :`, t.titreBoss || TITRES_BOSS[Math.floor(Math.random() * TITRES_BOSS.length)]);
  if (titre === null) return;
  socket.emit('boss:entree', { id, titre }, (res) => { if (res && !res.ok) toast(res.error); });
}
function sonBoss() {
  if (!opts.sound || typeof Musique === 'undefined') return;
  [0, 380, 760].forEach((ms, i) => setTimeout(() => Musique.sfx('taiko', 0.6 + i * 0.15), ms));
  setTimeout(() => Musique.sfx('tonnerre', 0.6), 1100);
}
socket.on('boss:entree', (fx) => {
  if (!S) return;
  const surCarte = (fx.sceneId || null) === (S.scene.id || null);
  // les joueurs : la caméra se tourne vers lui
  if (surCarte && me.role !== 'mj') {
    const zc = clamp(vpCam.clientWidth / (9 * S.scene.cellule), 0.3, 3);
    allerVers({ x: fx.x, y: fx.y, z: zc }, 1200);
  }
  sonBoss();
  // le portrait : son dessin de monstre, sinon son pion
  const portrait = el('div', { class: 'boss-portrait' });
  if (fx.skin && fx.skin.contenu === 'monstre' && typeof MO !== 'undefined') portrait.innerHTML = MO.svg(fx.skin.monstre, 'pied', 'boss');
  else portrait.append(applySkin(tokenVisual(), { id: fx.id, label: fx.nom, couleur: fx.couleur, skin: fx.skin || {} }, 220, fx.skin && fx.skin.forme === 'socle' && fx.skin.contenu !== 'figurine' ? { forme: 'rond' } : {}));
  const box = el('div', { class: 'boss-fx', style: { '--boss': fx.couleur || '#a01a1a' } },
    el('div', { class: 'boss-voile' }),
    el('div', { class: 'boss-rayons' }),
    portrait,
    el('div', { class: 'boss-texte' },
      el('div', { class: 'boss-nom', text: fx.nom }),
      fx.titre ? el('div', { class: 'boss-titre', text: fx.titre }) : null));
  for (let i = 0; i < 30; i++) {
    const p = el('span', { class: 'boss-braise' });
    p.style.left = Math.random() * 100 + '%';
    p.style.animationDelay = Math.random() * 1.8 + 's';
    p.style.animationDuration = 2 + Math.random() * 2 + 's';
    box.append(p);
  }
  box.addEventListener('click', () => box.remove());
  document.body.append(box);
  const secoue = [{ translate: '0 0' }, { translate: '-10px 4px' }, { translate: '9px -6px' }, { translate: '-7px 5px' }, { translate: '6px -3px' }, { translate: '-3px 2px' }, { translate: '0 0' }];
  [0, 380, 760].forEach((ms) => setTimeout(() => { box.animate(secoue, { duration: 420 }); $('.map-wrap').animate(secoue, { duration: 420 }); }, ms));
  setTimeout(() => box.classList.add('fin'), 4300);
  setTimeout(() => box.remove(), 5200);
});
// un boss garde son aura sur la carte tant qu'il est debout
{
  const base = renderTokens;
  renderTokens = function () {
    base();
    for (const [id, e] of tokenEls) {
      const t = S.tokens[id];
      e.classList.toggle('boss', !!(t && t.titreBoss && !e.classList.contains('mort')));
    }
  };
}
// MJ : bouton « Entrée de boss » dans la fenêtre Dégâts & soins (clic droit sur un pion)
{
  const base = renderDegats;
  renderDegats = function () {
    base();
    if (me.role !== 'mj') return;
    let b = $('#dmg-boss');
    if (!b) {
      b = el('button', { type: 'button', id: 'dmg-boss', class: 'small boss-btn', title: 'Bannière plein écran, tremblement, musique de boss, et la caméra des joueurs se tourne vers lui. Le pion est révélé.' }, '👑 Entrée de boss');
      b.addEventListener('click', () => { const id = [...dmgTargets][0]; if (id) lancerBoss(id); });
      $('#dmg-monster').after(b);
    }
    b.hidden = dmgTargets.size !== 1;
  };
}

// ------------------------------------------------------------------ animations de mort des monstres
const MORT_TYPE = {
  squelette: 'os', spectre: 'spectre', vampire: 'spectre', demon: 'feu', mage: 'magie', golem: 'pierre', zombie: 'fonte', goule: 'fonte',
  araignee: 'retourne', scorpion: 'retourne', chauvesouris: 'retourne', dragon: 'chute-lourde', ogre: 'chute-lourde', troll: 'chute-lourde', ours: 'chute-lourde',
};
function sonMort(type) {
  if (!opts.sound || typeof Musique === 'undefined') return;
  if (type === 'os' || type === 'feu') for (let i = 0; i < 6; i++) setTimeout(() => Musique.sfx('craquement', 0.25), 60 + i * 70);
  else if (type === 'pierre' || type === 'chute-lourde') Musique.sfx('taiko', 0.55);
  else if (type === 'spectre' || type === 'magie') Musique.sfx('grelots', 0.12);
  else Musique.sfx('grosseCaisse', 0.35);
}
/** Particules qui partent du centre (x, y) : classe CSS, nombre, distance, durée. */
function eclats(cls, n, x, y, dist, ms, gravite = 0) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = dist * (0.4 + Math.random() * 0.8);
    const p = el('span', { class: 'mort-eclat ' + cls });
    poser(p, x, y, ms + 200);
    const dx = Math.cos(a) * d;
    const dy = Math.sin(a) * d * (gravite ? 0.5 : 1) - (gravite ? dist * 0.3 : 0);
    const rot = (Math.random() - 0.5) * 720;
    p.animate([
      { transform: 'translate(-50%,-50%) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + gravite}px)) rotate(${rot}deg)`, opacity: 0 },
    ], { duration: ms, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards', delay: Math.random() * 120 });
  }
}
function animationMort(id) {
  const t = S.tokens[id];
  const e = tokenEls.get(id);
  if (!t || !e || !opts.anim || document.hidden) return;
  const type = (t.skin && t.skin.contenu === 'monstre' && MORT_TYPE[t.skin.monstre]) || 'chute';
  const p = pxDe(t);
  const taille = e.offsetWidth;
  const corps = el('div', { class: 'mort-corps', style: { width: taille + 'px', height: taille + 'px' } }, e.querySelector('.tk').cloneNode(true));
  poser(corps, p.x, p.y, 1900);
  e.style.visibility = 'hidden';
  setTimeout(() => { e.style.visibility = ''; }, 1700);
  sonMort(type);
  const base = 'translate(-50%,-50%)';
  const anim = (frames, ms, easing = 'ease-in') => corps.animate(frames, { duration: ms, easing, fill: 'forwards' });
  const flaque = (couleur, ms = 1600) => {
    const f = el('span', { class: 'mort-flaque', style: { background: `radial-gradient(ellipse, ${couleur} 0%, ${couleur}cc 45%, transparent 72%)`, width: taille * 1.3 + 'px', height: taille * 0.55 + 'px' } });
    poser(f, p.x, p.y + taille * 0.3, ms + 300);
    f.animate([{ transform: 'translate(-50%,-50%) scale(.1)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 0.85, offset: 0.5 }, { transform: 'translate(-50%,-50%) scale(1.1)', opacity: 0 }],
      { duration: ms, easing: 'ease-out', fill: 'forwards', delay: 250 });
  };
  switch (type) {
    case 'os':
      anim([{ transform: base }, { transform: `${base} rotate(-6deg)`, offset: 0.12 }, { transform: `${base} rotate(5deg)`, offset: 0.24 },
        { transform: `${base} translateY(30%) scaleY(.25)`, opacity: 0.9, offset: 0.55 }, { transform: `${base} translateY(35%) scaleY(.15)`, opacity: 0 }], 1300);
      setTimeout(() => eclats('os', 10, p.x, p.y, taille * 0.9, 1400, taille * 0.5), 380);
      break;
    case 'spectre':
      anim([{ transform: base, filter: 'blur(0)', opacity: 1 }, { transform: `${base} translateY(-45%) scale(1.25)`, filter: 'blur(7px) brightness(1.6)', opacity: 0 }], 1500, 'ease-out');
      eclats('volute', 8, p.x, p.y, taille * 0.7, 1500);
      break;
    case 'feu':
      anim([{ transform: base, filter: 'brightness(1)' }, { transform: `${base} scale(1.05)`, filter: 'brightness(2.5) sepia(1) saturate(4) hue-rotate(-20deg)', offset: 0.3 },
        { transform: `${base} scale(.85) translateY(10%)`, filter: 'brightness(.1)', opacity: 0.8, offset: 0.75 }, { transform: `${base} scale(.7) translateY(20%)`, filter: 'brightness(0)', opacity: 0 }], 1500);
      eclats('braise', 16, p.x, p.y, taille * 0.9, 1600);
      break;
    case 'magie':
      anim([{ transform: base, opacity: 1 }, { transform: `${base} rotate(200deg) scale(.4)`, filter: 'brightness(3) hue-rotate(60deg)', opacity: 0.8, offset: 0.6 },
        { transform: `${base} rotate(360deg) scale(0)`, opacity: 0 }], 1200);
      eclats('etincelle', 18, p.x, p.y, taille * 1.1, 1300);
      break;
    case 'pierre':
      anim([{ transform: base }, { transform: `${base} translateX(-4%)`, offset: 0.1 }, { transform: `${base} translateX(4%)`, offset: 0.2 },
        { transform: `${base} translateX(-3%)`, offset: 0.3 }, { transform: `${base} translateY(25%) scaleY(.4)`, opacity: 0.5, offset: 0.6 }, { transform: `${base} translateY(30%) scaleY(.2)`, opacity: 0 }], 1300);
      setTimeout(() => { eclats('roc', 12, p.x, p.y, taille * 0.8, 1300, taille * 0.6); secousse(7); }, 400);
      break;
    case 'fonte':
      corps.style.transformOrigin = '50% 100%';
      anim([{ transform: base, filter: 'none' }, { transform: `${base} scaleY(.5) scaleX(1.2)`, filter: 'hue-rotate(60deg) brightness(.7)', offset: 0.5 },
        { transform: `${base} translateY(40%) scaleY(.05) scaleX(1.4)`, filter: 'hue-rotate(60deg) brightness(.5)', opacity: 0 }], 1400);
      flaque('#3a5a1a', 1700);
      break;
    case 'retourne':
      anim([{ transform: base }, { transform: `${base} translateY(-30%) rotate(120deg)`, offset: 0.4 }, { transform: `${base} translateY(5%) rotate(180deg) scale(.85)`, offset: 0.75 },
        { transform: `${base} translateY(0) rotate(180deg) scale(.85)`, filter: 'grayscale(1) brightness(.6)' }], 1000, 'ease-out');
      flaque('#4a7a1a', 1200);
      break;
    case 'chute-lourde':
      anim([{ transform: base }, { transform: `${base} rotate(8deg)`, offset: 0.2 }, { transform: `${base} rotate(-85deg) translateY(15%)`, filter: 'brightness(.6)', offset: 0.7 },
        { transform: `${base} rotate(-82deg) translateY(15%)`, filter: 'grayscale(1) brightness(.5)' }], 1300, 'cubic-bezier(.5,0,.8,.4)');
      setTimeout(() => { secousse(10); eclats('poussiere', 12, p.x, p.y + taille * 0.3, taille * 0.9, 900); }, 900);
      flaque('#7a0a0a', 1700);
      break;
    default:
      anim([{ transform: base }, { transform: `${base} rotate(10deg)`, offset: 0.25 }, { transform: `${base} rotate(-80deg) translateY(12%)`, filter: 'brightness(.6)', offset: 0.7 },
        { transform: `${base} rotate(-78deg) translateY(12%)`, filter: 'grayscale(1) brightness(.5)' }], 1000, 'cubic-bezier(.5,0,.8,.4)');
      flaque('#8a0a0a');
  }
}
socket.on('degats:effet', ({ id, tue }) => { if (tue) setTimeout(() => animationMort(id), 250); });
