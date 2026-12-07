'use strict';
/* Bruitages d'ambiance : plusieurs à la fois (feu, foule, vent, gouttes…), mélangés à la musique.
   Un bruitage placé sur la carte s'entend de plus en plus fort quand on s'en approche (son pion pour un joueur, le centre de sa vue pour le MJ),
   et vient de la gauche ou de la droite selon où il se trouve. */

const SONS_UI = [
  ['feu', '🔥', 'Feu de cheminée'], ['foule', '🍻', 'Foule de taverne'], ['vent', '🌬️', 'Vent'], ['pluie', '🌧️', 'Pluie'],
  ['gouttes', '💧', 'Gouttes (grotte)'], ['riviere', '🏞️', 'Rivière'], ['oiseaux', '🐦', 'Oiseaux'], ['grillons', '🦗', 'Grillons (nuit)'],
  ['vagues', '🌊', 'Vagues'], ['forge', '⚒️', 'Forge'],
];
const SON_UI = Object.fromEntries(SONS_UI.map(([k, ico, nom]) => [k, { ico, nom }]));

/** Point d'écoute, en % de la carte : le pion du joueur, ou le centre de la vue. */
function pointEcoute() {
  if (me.role !== 'mj') {
    const t = tokenOfChar(me.charId);
    if (t) return { x: t.x, y: t.y };
  }
  const vp = $('#map-viewport');
  const m = $('#map');
  return {
    x: clamp(((vp.scrollLeft + vp.clientWidth / 2 - m.offsetLeft) / m.clientWidth) * 100, 0, 100),
    y: clamp(((vp.scrollTop + vp.clientHeight / 2 - m.offsetTop) / m.clientHeight) * 100, 0, 100),
  };
}
/** Volume et panoramique d'un bruitage pour cet écran. */
function mixage(s, ecoute) {
  if (s.x == null) return { gain: s.volume, pan: 0 };
  const cell = S.scene.cellule || 70;
  const dx = (((s.x - ecoute.x) / 100) * imgSize.w) / cell;
  const dy = (((s.y - ecoute.y) / 100) * imgSize.h) / cell;
  const d = Math.hypot(dx, dy);
  const R = s.rayon || 8;
  const proche = R * 0.2;
  const f = d <= proche ? 1 : Math.max(0, 1 - (d - proche) / (R - proche));
  return { gain: s.volume * f * f, pan: clamp(dx / R, -0.85, 0.85) };
}

let sonsActifs = new Map(); // id de couche → type
function majSons() {
  if (!S || typeof Musique === 'undefined') return;
  const liste = S.scene.id ? S.scene.sons || [] : [];
  const ecoute = pointEcoute();
  const vus = new Set();
  for (const s of liste) {
    const id = 'son:' + s.id;
    vus.add(id);
    const { gain, pan } = mixage(s, ecoute);
    // on ne démarre pas un son qu'on n'entend pas (loin de son point d'écoute)
    if (gain < 0.01 && !sonsActifs.has(id)) continue;
    Musique.couche(id, s.type, gain, pan);
    sonsActifs.set(id, s.type);
  }
  for (const id of [...sonsActifs.keys()]) if (!vus.has(id)) { Musique.stopCouche(id); sonsActifs.delete(id); }
}
setInterval(majSons, 300);
socket.on('state', majSons);

// ------------------------------------------------------------------ marqueurs sur la carte (MJ)
const sonsLayer = el('div', { id: 'sons-layer', class: 'sons-layer mj-only' });
$('#map').append(sonsLayer);
let sonPlace = null; // id du son en attente de placement
function renderMarqueursSons() {
  if (me.role !== 'mj' || !S) return;
  const liste = (S.scene.id && S.scene.sons) || [];
  const ouvert = !$('#mjp-ambiance').hidden;
  sonsLayer.classList.toggle('ouvert', ouvert);
  sonsLayer.replaceChildren(...liste.filter((s) => s.x != null).map((s) => {
    const r = (s.rayon || 8) * S.scene.cellule * zoom;
    const mk = el('div', { class: 'son-mk', title: `${SON_UI[s.type].nom} — glisse pour déplacer, clic droit pour retirer`, style: { left: s.x + '%', top: s.y + '%' } },
      el('span', { class: 'son-rayon', style: { width: r * 2 + 'px', height: r * 2 + 'px' } }),
      el('span', { class: 'son-ico', text: SON_UI[s.type].ico }));
    mk.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      mk.setPointerCapture(ev.pointerId);
      const move = (e) => { const p = posSurCarte(e); mk.style.left = p.x + '%'; mk.style.top = p.y + '%'; };
      const up = (e) => {
        mk.removeEventListener('pointermove', move);
        mk.removeEventListener('pointerup', up);
        socket.emit('sons:modifier', { id: s.id, ...posSurCarte(e) });
      };
      mk.addEventListener('pointermove', move);
      mk.addEventListener('pointerup', up);
    });
    mk.addEventListener('contextmenu', (ev) => { ev.preventDefault(); ev.stopPropagation(); socket.emit('sons:supprimer', { id: s.id }); });
    return mk;
  }));
}

// placement d'un bruitage : le prochain clic sur la carte
function placerSon(id) {
  sonPlace = id;
  $('#map-viewport').classList.add('placing-son');
  toast('Clique sur la carte pour placer le bruitage (Échap pour annuler).');
}
function finPlacementSon() { sonPlace = null; $('#map-viewport').classList.remove('placing-son'); }
$('#map-viewport').addEventListener('pointerdown', (ev) => {
  if (!sonPlace || ev.button !== 0) return;
  ev.preventDefault();
  ev.stopPropagation();
  socket.emit('sons:modifier', { id: sonPlace, ...posSurCarte(ev) });
  finPlacementSon();
}, { capture: true });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && sonPlace) finPlacementSon(); });

// ------------------------------------------------------------------ panneau du MJ
$('#sons-choix').append(...SONS_UI.map(([k, ico, nom]) => el('button', {
  type: 'button', class: 'son-btn', title: `Ajouter : ${nom}`,
  onclick: () => socket.emit('sons:ajouter', { type: k, volume: 0.7 }, (res) => { if (res && !res.ok) toast(res.error); }),
}, el('span', { class: 'meteo-ico', text: ico }), el('span', { text: nom }))));
$('#sons-clear').addEventListener('click', () => socket.emit('sons:supprimer', { id: '*' }));

const volTimers = {};
function renderSonsPanel() {
  if (me.role !== 'mj' || !S || $('#mjp-ambiance').hidden) return;
  const liste = (S.scene.id && S.scene.sons) || [];
  $('#sons-empty').hidden = liste.length > 0;
  $('#sons-clear').hidden = !liste.length;
  const list = $('#sons-list');
  if (list.contains(document.activeElement)) return;
  list.replaceChildren(...liste.map((s) => el('li', {},
    el('span', { class: 'son-nom', text: `${SON_UI[s.type].ico} ${SON_UI[s.type].nom}` }),
    el('input', { type: 'range', min: 0, max: 100, value: Math.round(s.volume * 100), class: 'grow', title: 'Volume',
      oninput: (ev) => {
        s.volume = ev.target.value / 100;
        clearTimeout(volTimers[s.id]);
        volTimers[s.id] = setTimeout(() => socket.emit('sons:modifier', { id: s.id, volume: s.volume }), 200);
      } }),
    s.x == null
      ? el('button', { type: 'button', class: 'tiny-btn', title: 'Placer ce bruitage sur la carte (il vient de là)', onclick: () => placerSon(s.id) }, '📍')
      : el('span', { class: 'row0' },
        el('input', { type: 'number', min: 2, max: 60, value: s.rayon, class: 'w50', title: 'Portée, en cases',
          onchange: (ev) => socket.emit('sons:modifier', { id: s.id, rayon: ev.target.value }) }),
        el('button', { type: 'button', class: 'tiny-btn', title: 'Entendu partout (plus placé sur la carte)', onclick: () => socket.emit('sons:modifier', { id: s.id, x: null }) }, '🌐')),
    el('button', { type: 'button', class: 'tiny-btn', title: 'Retirer', onclick: () => socket.emit('sons:supprimer', { id: s.id }) }, '✕'))));
}
function renderSons() { renderSonsPanel(); renderMarqueursSons(); }
socket.on('state', renderSons);
$('#mj-menu [data-panel="ambiance"]').addEventListener('click', () => { if (typeof renderMeteo === 'function') renderMeteo(); renderSons(); });
// les cercles de portée suivent le zoom
{
  const layoutBase = layoutMap;
  layoutMap = function () { layoutBase(); renderMarqueursSons(); };
}
