'use strict';
/* Sorts de zone : gabarit (sphère, cube, cône, ligne) placé à la souris sur la carte,
   pions touchés détectés automatiquement, jets de sauvegarde côté serveur, animation chez tout le monde. */

// [clé, emoji, nom, forme, taille (m), dégâts, sauvegarde, couleur, soins]
const SORTS = [
  ['boule-feu', '🔥', 'Boule de feu', 'sphere', 6, '8d6', 'dex', '#ff6a1a'],
  ['mains-brulantes', '🖐️', 'Mains brûlantes', 'cone', 4.5, '3d6', 'dex', '#ff8a2a'],
  ['cone-froid', '❄️', 'Cône de froid', 'cone', 18, '8d8', 'con', '#8fd8ff'],
  ['eclair', '⚡', 'Éclair', 'ligne', 30, '8d6', 'dex', '#fff27a'],
  ['vague-tonnante', '🌊', 'Vague tonnante', 'cube', 4.5, '2d8', 'con', '#7ab8ff'],
  ['fracassement', '💥', 'Fracassement', 'sphere', 3, '3d8', 'con', '#d0a0ff'],
  ['tempete-grele', '🌨️', 'Tempête de grêle', 'sphere', 6, '2d8+4d6', 'dex', '#c8e8ff'],
  ['colonne-flamme', '☀️', 'Colonne de flamme', 'sphere', 3, '8d6', 'dex', '#ffd24a'],
  ['nuage-toxique', '☠️', 'Nuage toxique', 'sphere', 6, '5d8', 'con', '#8aff4a'],
  ['souffle-dragon', '🐉', 'Souffle de dragon', 'cone', 9, '6d6', 'dex', '#ff4a1a'],
  ['soins-groupe', '💚', 'Soins de groupe', 'sphere', 9, '3d8+3', '', '#6cf06c', true],
  ['perso', '✨', 'Sort personnalisé', 'sphere', 3, '2d6', 'dex', '#c8a0ff'],
].map(([cle, emoji, nom, forme, taille, degats, save, couleur, soin]) => ({ cle, emoji, nom, forme, taille, degats, save, couleur, soin: !!soin }));
const SORT = Object.fromEntries(SORTS.map((s) => [s.cle, s]));

// ------------------------------------------------------------------ géométrie (pixels de l'image de la carte)
const metresPx = (m) => (m / (S.scene.metresCase || 1.5)) * S.scene.cellule;
const ptImg = (p) => ({ x: (p.x / 100) * imgSize.w, y: (p.y / 100) * imgSize.h });
const DEMI_CONE = Math.atan(0.5); // cône D&D : largeur = distance parcourue
/** Rayon d'un pion en pixels de l'image (une créature est touchée si une partie d'elle est dans la zone). */
const rayonPion = (t) => (S.scene.cellule * (t.taille || 1) * (S.scene.echellePions || 1) * 0.92) / 2 * 0.7;

/** Le pion t est-il dans la zone ? zone : { forme, taille (m), x, y (visée, %), ox, oy (lanceur, %) } */
function dansZone(t, z) {
  const p = ptImg(t);
  const r = rayonPion(t);
  const L = metresPx(z.taille);
  const c = ptImg(z);
  if (z.forme === 'sphere') return Math.hypot(p.x - c.x, p.y - c.y) <= L + r;
  if (z.forme === 'cube') return Math.abs(p.x - c.x) <= L / 2 + r && Math.abs(p.y - c.y) <= L / 2 + r;
  const o = ptImg({ x: z.ox, y: z.oy });
  const a = Math.atan2(c.y - o.y, c.x - o.x);
  const dx = p.x - o.x;
  const dy = p.y - o.y;
  const le = dx * Math.cos(a) + dy * Math.sin(a); // le long de l'axe
  const tr = -dx * Math.sin(a) + dy * Math.cos(a); // en travers
  if (z.forme === 'ligne') return le >= -r && le <= L + r && Math.abs(tr) <= metresPx(1.5) / 2 + r;
  // cône
  if (le < 0 || Math.hypot(dx, dy) > L + r) return false;
  return Math.abs(tr) <= le * Math.tan(DEMI_CONE) + r;
}

/** Dessin SVG de la zone (dans le repère de l'image). */
function formeSVG(z, couleur, cls = '') {
  const L = metresPx(z.taille);
  const c = ptImg(z);
  const style = `fill="${couleur}" fill-opacity=".28" stroke="${couleur}" stroke-width="3" vector-effect="non-scaling-stroke" class="${cls}"`;
  if (z.forme === 'sphere') return `<circle cx="${c.x}" cy="${c.y}" r="${L}" ${style}/>`;
  if (z.forme === 'cube') return `<rect x="${c.x - L / 2}" y="${c.y - L / 2}" width="${L}" height="${L}" ${style}/>`;
  const o = ptImg({ x: z.ox, y: z.oy });
  const a = Math.atan2(c.y - o.y, c.x - o.x);
  const deg = (a * 180) / Math.PI;
  if (z.forme === 'ligne') {
    const w = metresPx(1.5);
    return `<rect x="0" y="${-w / 2}" width="${L}" height="${w}" transform="translate(${o.x} ${o.y}) rotate(${deg})" ${style}/>`;
  }
  const h = L * Math.tan(DEMI_CONE);
  return `<path d="M0 0 L ${L} ${-h} A ${L * 1.2} ${L * 1.2} 0 0 1 ${L} ${h} Z" transform="translate(${o.x} ${o.y}) rotate(${deg})" ${style}/>`;
}

// ------------------------------------------------------------------ fenêtre
let sortCle = 'boule-feu';
const lanceurs = () => Object.values(S.tokens).filter((t) => (me.role === 'mj' ? true : t.ownerId && t.ownerId === me.charId));
function ddDefaut(t) {
  const c = t && t.ownerId && S.characters[t.ownerId];
  if (!c) return 13;
  return 8 + maitrise(c.niveau) + Math.max(mod(c.stats.int), mod(c.stats.sag), mod(c.stats.cha));
}
function choisirSort(cle) {
  const s = SORT[cle] || SORT['boule-feu'];
  sortCle = s.cle;
  $('#sort-nom').value = s.nom;
  $('#sort-forme').value = s.forme;
  $('#sort-taille').value = s.taille;
  $('#sort-degats').value = s.degats;
  $('#sort-soin').checked = s.soin;
  $('#sort-save').value = s.save;
  majFormulaire();
  $('#sort-liste').replaceChildren(...SORTS.map((x) => el('button', {
    type: 'button', class: 'atk-coup magie' + (x.cle === sortCle ? ' active' : ''), title: `${x.nom} : ${x.forme}, ${x.taille} m, ${x.degats}`,
    onclick: () => choisirSort(x.cle),
  }, el('span', { class: 'atk-emoji', text: x.emoji }), el('span', { class: 'atk-nom', text: x.nom }))));
}
function majFormulaire() {
  const f = $('#sort-forme').value;
  $('#sort-taille-nom').textContent = f === 'sphere' ? 'Rayon' : f === 'cube' ? 'Côté' : 'Longueur';
  const soin = $('#sort-soin').checked;
  $('#sort-degats-nom').textContent = soin ? 'Soins' : 'Dégâts';
  $('#sort-save-row').hidden = soin;
}
function openSort() {
  if (!S) return;
  const mine = lanceurs();
  if (!mine.length) return toast('Tu n\'as pas de pion sur la carte.');
  const sel = $('#sort-de');
  const cur = sel.value;
  sel.replaceChildren(...(me.role === 'mj' ? [el('option', { value: '', text: '— Choisis le lanceur —' })] : []),
    ...mine.sort((a, b) => a.label.localeCompare(b.label)).map((t) => el('option', { value: t.id, text: t.label })));
  sel.value = mine.some((t) => t.id === cur) ? cur : me.role === 'mj' ? '' : mine[0].id;
  sel.disabled = me.role !== 'mj' && mine.length < 2;
  $('#sort-dd').value = ddDefaut(S.tokens[sel.value]);
  choisirSort(sortCle);
  const pop = $('#sort-pop');
  pop.hidden = false;
  pop.style.left = clamp((innerWidth - pop.offsetWidth) / 2, 8, innerWidth) + 'px';
  pop.style.top = clamp((innerHeight - pop.offsetHeight) / 2, 8, innerHeight) + 'px';
}
$('#btn-sort').addEventListener('click', openSort);
$('#sort-close').addEventListener('click', () => { $('#sort-pop').hidden = true; });
$('#sort-forme').addEventListener('change', majFormulaire);
$('#sort-soin').addEventListener('change', majFormulaire);
$('#sort-de').addEventListener('change', (ev) => { $('#sort-dd').value = ddDefaut(S.tokens[ev.target.value]); });
$('#sort-pop .dmg-head').addEventListener('pointerdown', (ev) => {
  if (ev.target.closest('button')) return;
  const pop = $('#sort-pop');
  const ox = ev.clientX - pop.offsetLeft;
  const oy = ev.clientY - pop.offsetTop;
  const move = (e) => { pop.style.left = (e.clientX - ox) + 'px'; pop.style.top = (e.clientY - oy) + 'px'; };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
});

// ------------------------------------------------------------------ placement de la zone
let placement = null; // { de, sort, zone }
function lireSort() {
  const soin = $('#sort-soin').checked;
  return {
    cle: sortCle, nom: $('#sort-nom').value.trim() || 'Sort de zone', degats: $('#sort-degats').value.trim(),
    soin, save: soin ? '' : $('#sort-save').value, dd: Number($('#sort-dd').value) || 13, moitie: $('#sort-moitie').checked,
    couleur: (SORT[sortCle] || SORT.perso).couleur,
  };
}
$('#sort-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const de = $('#sort-de').value;
  const a = S.tokens[de];
  if (!a) return toast('Choisis qui lance le sort.');
  if (!$('#sort-degats').value.trim()) return toast('Indique les dégâts (ex : 8d6).');
  const forme = $('#sort-forme').value;
  placement = { de, sort: lireSort(), zone: { forme, taille: Number($('#sort-taille').value) || 3, x: a.x, y: a.y, ox: a.x, oy: a.y } };
  $('#sort-pop').hidden = true;
  document.body.classList.add('placing-zone');
  toast('Place la zone sur la carte : clic pour lancer, Échap pour annuler.');
  dessinerGabarit();
});

function dessinerGabarit() {
  const g = $('#zone-gabarit');
  if (!placement) { g.toggleAttribute('hidden', true); $$('.token.zone-cible').forEach((e) => e.classList.remove('zone-cible')); return; }
  const a = S.tokens[placement.de];
  if (a) { placement.zone.ox = a.x; placement.zone.oy = a.y; }
  g.setAttribute('viewBox', `0 0 ${imgSize.w} ${imgSize.h}`);
  g.innerHTML = formeSVG(placement.zone, placement.sort.couleur);
  g.toggleAttribute('hidden', false); // SVG : la propriété .hidden n'existe pas
  for (const [id, e] of tokenEls) e.classList.toggle('zone-cible', id !== placement.de && !!S.tokens[id] && dansZone(S.tokens[id], placement.zone));
}
function finPlacement() {
  placement = null;
  document.body.classList.remove('placing-zone');
  dessinerGabarit();
}
const posCarte = (ev) => {
  const r = $('#map').getBoundingClientRect();
  return { x: clamp(((ev.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((ev.clientY - r.top) / r.height) * 100, 0, 100) };
};
$('#map-viewport').addEventListener('pointermove', (ev) => {
  if (!placement) return;
  Object.assign(placement.zone, posCarte(ev));
  dessinerGabarit();
});
// capture : passe avant les pions et les autres outils pendant le placement
$('#map-viewport').addEventListener('pointerdown', (ev) => {
  if (!placement) return;
  ev.preventDefault();
  ev.stopPropagation();
  if (ev.button !== 0) return finPlacement();
  Object.assign(placement.zone, posCarte(ev));
  const cibles = Object.values(S.tokens).filter((t) => t.id !== placement.de && dansZone(t, placement.zone)).map((t) => t.id);
  const p = placement;
  finPlacement();
  socket.emit('sort:zone', { de: p.de, sort: p.sort, cibles, zone: p.zone }, (res) => {
    if (res && !res.ok) toast(res.error);
  });
}, true);
$('#map-viewport').addEventListener('contextmenu', (ev) => { if (placement) { ev.preventDefault(); ev.stopPropagation(); finPlacement(); } }, true);
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  if (placement) finPlacement();
  else if (!$('#sort-pop').hidden) $('#sort-pop').hidden = true;
});

// ------------------------------------------------------------------ animation chez tout le monde
socket.on('sort:fx', (fx) => {
  if (!S || !opts.anim || document.hidden) return;
  const z = fx.zone;
  const couleur = fx.couleur || '#ff7a1a';
  const svgZ = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgZ.setAttribute('viewBox', `0 0 ${imgSize.w} ${imgSize.h}`);
  svgZ.setAttribute('preserveAspectRatio', 'none');
  svgZ.classList.add('zone-fx');
  svgZ.innerHTML = formeSVG(z, couleur, 'zone-fx-forme');
  $('#map').append(svgZ);
  setTimeout(() => svgZ.remove(), 1600);
  // éclats dans la zone et sur chaque cible
  const L = metresPx(z.taille);
  const c = ptImg(z);
  const k = zoom;
  const eclat = (x, y, taille, delai) => {
    const n = el('div', { class: 'fx-burst', style: { width: taille + 'px', height: taille + 'px', background: `radial-gradient(circle, #fff 0%, ${couleur} 35%, ${couleur}00 70%)`, animationDelay: delai + 'ms' } });
    poser(n, x * k, y * k, 1200);
  };
  if (z.forme === 'sphere') eclat(c.x, c.y, L * 2.2 * k, 0);
  else if (z.forme === 'cube') eclat(c.x, c.y, L * 1.6 * k, 0);
  else {
    const o = ptImg({ x: z.ox, y: z.oy });
    const a = Math.atan2(c.y - o.y, c.x - o.x);
    for (let i = 1; i <= 5; i++) eclat(o.x + Math.cos(a) * L * i / 5, o.y + Math.sin(a) * L * i / 5, S.scene.cellule * (z.forme === 'cone' ? 0.6 + i * 0.5 : 1.2) * k, i * 60);
  }
  for (const id of fx.cibles || []) {
    const t = S.tokens[id];
    if (!t) continue;
    const p = ptImg(t);
    eclat(p.x, p.y, S.scene.cellule * 1.4 * k, 250);
  }
  if (!fx.soin) secousse(z.taille >= 6 ? 8 : 5);
});
