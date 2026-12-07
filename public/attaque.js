'use strict';
/* Attaques animées entre pions (coups définis : hache, épée, arc, sorts…), clans des pions,
   et grandes animations de réussite / d'échec critique. */

// ------------------------------------------------------------------ clans
const CAMPS = [['equipe', '🛡 Équipe'], ['monstre', '👹 Monstre'], ['pnj', '🧑 PNJ']];
const campNom = (k) => (CAMPS.find(([c]) => c === k) || CAMPS[2])[1];

// ------------------------------------------------------------------ coups définis
// type : corps (corps à corps), tir (projectile), magie (sort) ; col : couleur de l'effet
const COUPS = [
  ['hache', '🪓', 'Hache', 'corps', '1d8', '#ffffff'],
  ['epee', '⚔️', 'Épée', 'corps', '1d8', '#dff3ff'],
  ['dague', '🗡️', 'Dague', 'corps', '1d4', '#f0f0f0'],
  ['masse', '🔨', 'Masse', 'corps', '1d6', '#ffd27a'],
  ['lance', '🔱', 'Lance', 'corps', '1d8', '#e8e0c8'],
  ['griffes', '🐾', 'Griffes', 'corps', '1d6', '#ff5a4a'],
  ['morsure', '🦷', 'Morsure', 'corps', '1d6', '#ff7a6a'],
  ['poing', '👊', 'Poing', 'corps', '1', '#ffe060'],
  ['arc', '🏹', 'Arc', 'tir', '1d8', '#c89a5a'],
  ['arbalete', '🎯', 'Arbalète', 'tir', '1d8', '#a0a0a8'],
  ['javeline', '🪃', 'Javeline', 'tir', '1d6', '#c8a06a'],
  ['fronde', '🪨', 'Fronde', 'tir', '1d4', '#9a948a'],
  ['feu', '🔥', 'Trait de feu', 'magie', '1d10', '#ff7a1a'],
  ['givre', '❄️', 'Rayon de givre', 'magie', '1d8', '#8fd8ff'],
  ['eclair', '⚡', 'Éclair', 'magie', '1d8', '#fff27a'],
  ['acide', '🧪', 'Jet d\'acide', 'magie', '1d6', '#8aff4a'],
  ['radiant', '✨', 'Flamme sacrée', 'magie', '1d8', '#fff2b0'],
  ['necrotique', '💀', 'Trait nécrotique', 'magie', '1d8', '#b06aff'],
  ['projectile', '💫', 'Projectile magique', 'magie', '1d4+1', '#c8a0ff'],
].map(([k, emoji, nom, type, degats, col]) => ({ k, emoji, nom, type, degats, col }));
const COUP = Object.fromEntries(COUPS.map((c) => [c.k, c]));

/** Coup le plus probable d'après le nom d'une attaque de monstre (« Morsure +4 », « Cimeterre +3 »…). */
function coupDepuisNom(nom) {
  const n = String(nom || '').toLowerCase();
  const table = [[/morsure|crocs?/, 'morsure'], [/griffe|serre/, 'griffes'], [/hache/, 'hache'], [/dague|poignard/, 'dague'],
    [/masse|massue|marteau|gourdin|fl[ée]au|bâton/, 'masse'], [/lance|pique|trident|coup de corne|corne/, 'lance'], [/arbal[eè]te/, 'arbalete'],
    [/arc/, 'arc'], [/javeline|javelot/, 'javeline'], [/fronde|pierre|rocher/, 'fronde'], [/poing|coup|cogne|tentacule/, 'poing'],
    [/feu|flamme|br[ûu]l/, 'feu'], [/froid|givre|glace/, 'givre'], [/foudre|[ée]clair/, 'eclair'], [/acide|poison|venin/, 'acide'],
    [/n[ée]crot|ombre|vampir|drain/, 'necrotique'], [/radiant|sacr|divin/, 'radiant']];
  for (const [re, k] of table) if (re.test(n)) return k;
  return 'epee';
}

// ------------------------------------------------------------------ fenêtre « Attaque »
let atkCoup = 'epee';
const atkMemo = (id) => { try { return JSON.parse(localStorage.getItem('atk:' + id) || 'null'); } catch { return null; } };

/** Valeurs proposées pour un attaquant : les dernières utilisées, sinon déduites de sa fiche ou de son attaque de monstre. */
function atkDefauts(t) {
  const m = atkMemo(t.id);
  if (m) return m;
  if (t.attaque) {
    const b = /([+-]\s*\d+)/.exec(t.attaque);
    return { coup: coupDepuisNom(t.attaque), bonus: b ? Number(b[1].replace(/\s+/g, '')) : 0, degats: t.degats || '' };
  }
  const c = t.ownerId && S.characters[t.ownerId];
  if (c) {
    const bonus = maitrise(c.niveau) + Math.max(mod(c.stats.for), mod(c.stats.dex));
    return { coup: 'epee', bonus, degats: '1d8' + fmtMod(Math.max(mod(c.stats.for), mod(c.stats.dex))) };
  }
  return { coup: 'epee', bonus: 0, degats: '' };
}
function remplirAttaquant(id) {
  const t = S.tokens[id];
  if (!t) return;
  const d = atkDefauts(t);
  atkCoup = COUP[d.coup] ? d.coup : 'epee';
  $('#atk-bonus').value = d.bonus || 0;
  $('#atk-degats').value = d.degats || COUP[atkCoup].degats;
  renderCoups();
}

/** Pions qu'on peut choisir comme attaquant : tous pour le MJ, le sien pour un joueur. */
const attaquants = () => Object.values(S.tokens).filter((t) => (me.role === 'mj' ? true : t.ownerId && t.ownerId === me.charId));

function optionsPions(list, vide) {
  const groupes = CAMPS.map(([k, nom]) => {
    const items = list.filter((t) => (t.camp || 'pnj') === k).sort((a, b) => a.label.localeCompare(b.label));
    return items.length ? el('optgroup', { label: nom }, ...items.map((t) => el('option', { value: t.id, text: t.label + (t.cache ? ' (caché)' : '') }))) : null;
  });
  return [el('option', { value: '', text: vide }), ...groupes.filter(Boolean)];
}

function openAttaque(deId, cibleId, x, y) {
  if (!S) return;
  const mine = attaquants();
  if (!mine.length) return toast('Tu n\'as pas de pion sur la carte.');
  if (!deId || !mine.some((t) => t.id === deId)) deId = me.role === 'mj' ? (deId || '') : mine[0].id;
  if (deId && deId === cibleId) cibleId = null;
  $('#atk-de').replaceChildren(...optionsPions(mine, '— Choisis l\'attaquant —'));
  $('#atk-de').value = deId || '';
  $('#atk-de').disabled = me.role !== 'mj' && mine.length < 2;
  remplirCibles(cibleId);
  if (deId) remplirAttaquant(deId); else renderCoups();
  const pop = $('#atk-pop');
  pop.hidden = false;
  const w = pop.offsetWidth;
  const h = pop.offsetHeight;
  pop.style.left = clamp(x == null ? (innerWidth - w) / 2 : x + 12, 8, Math.max(8, innerWidth - w - 8)) + 'px';
  pop.style.top = clamp(y == null ? (innerHeight - h) / 2 : y - 20, 8, Math.max(8, innerHeight - h - 8)) + 'px';
}
function remplirCibles(cibleId) {
  const de = $('#atk-de').value;
  const list = Object.values(S.tokens).filter((t) => t.id !== de);
  const sel = $('#atk-cible');
  const cur = cibleId || sel.value;
  sel.replaceChildren(...optionsPions(list, '— Choisis la cible —'));
  sel.value = list.some((t) => t.id === cur) ? cur : '';
}
function renderCoups() {
  $('#atk-coups').replaceChildren(...COUPS.map((c) => el('button', {
    type: 'button', class: 'atk-coup' + (c.k === atkCoup ? ' active' : '') + ' ' + c.type, title: `${c.nom} (${c.degats})`,
    onclick: () => {
      const avant = COUP[atkCoup];
      atkCoup = c.k;
      // dégâts du coup par défaut, sauf si le joueur les a déjà personnalisés
      const v = $('#atk-degats').value.trim();
      if (!v || v === avant.degats) $('#atk-degats').value = c.degats;
      renderCoups();
    },
  }, el('span', { class: 'atk-emoji', text: c.emoji }), el('span', { class: 'atk-nom', text: c.nom }))));
}
function closeAttaque() { $('#atk-pop').hidden = true; }

$('#atk-de').addEventListener('change', (ev) => { remplirCibles(); if (ev.target.value) remplirAttaquant(ev.target.value); });
$('#atk-close').addEventListener('click', closeAttaque);
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !$('#atk-pop').hidden) closeAttaque(); });
$('#atk-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const de = $('#atk-de').value;
  const cible = $('#atk-cible').value;
  if (!de) return toast('Choisis qui attaque.');
  if (!cible) return toast('Choisis la cible de l\'attaque.');
  const choix = { coup: atkCoup, bonus: Number($('#atk-bonus').value) || 0, degats: $('#atk-degats').value.trim() || COUP[atkCoup].degats };
  socket.emit('attaque', { de, cible, ...choix }, (res) => {
    if (res && !res.ok) return toast(res.error);
    localStorage.setItem('atk:' + de, JSON.stringify(choix));
    closeAttaque();
  });
});
$('#atk-pop .dmg-head').addEventListener('pointerdown', (ev) => {
  if (ev.target.closest('button')) return;
  const pop = $('#atk-pop');
  const ox = ev.clientX - pop.offsetLeft;
  const oy = ev.clientY - pop.offsetTop;
  const move = (e) => { pop.style.left = (e.clientX - ox) + 'px'; pop.style.top = (e.clientY - oy) + 'px'; };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
});
$('#btn-attaque').addEventListener('click', () => openAttaque(null, null));

// MJ : clan dans l'onglet Pion, ennemis cachés d'un coup
$('#pion-camp').addEventListener('change', (ev) => { if (pionId) socket.emit('token:update', { id: pionId, camp: ev.target.value }); });
// Ennemis montrés ou cachés aux joueurs, un par un
function renderEnnemis() {
  if (!S || $('#ennemis-pop').hidden) return;
  const list = Object.values(S.tokens).filter((t) => (t.camp || 'pnj') === 'monstre')
    .sort((a, b) => a.label.localeCompare(b.label, 'fr', { numeric: true }));
  $('#ennemis-list').replaceChildren(...(list.length ? list.map((t) => el('li', {
    class: 'ennemi' + (t.cache ? ' cache' : '') + (t.pvMax && t.pv <= 0 ? ' vaincu' : ''),
    title: t.cache ? 'Caché aux joueurs : clique pour le montrer' : 'Visible des joueurs : clique pour le cacher',
    onclick: () => socket.emit('token:update', { id: t.id, cache: !t.cache }),
    onmouseenter: () => tokenEls.get(t.id)?.classList.add('repere'),
    onmouseleave: () => tokenEls.get(t.id)?.classList.remove('repere'),
  }, miniToken(t, 26), el('span', { class: 'grow', text: t.label }), el('span', { class: 'ennemi-etat', text: t.cache ? '🙈 caché' : '👁 visible' })))
    : [el('li', { class: 'muted tiny', text: 'Aucun ennemi sur la carte.' })]));
}
$('#ennemis-btn').addEventListener('click', () => { $('#ennemis-pop').hidden = !$('#ennemis-pop').hidden; renderEnnemis(); });
$('#ennemis-close').addEventListener('click', () => { $('#ennemis-pop').hidden = true; });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') $('#ennemis-pop').hidden = true; });
socket.on('state', renderEnnemis);
socket.on('state', () => {
  const t = pionId && S.tokens[pionId];
  if (t && document.activeElement !== $('#pion-camp')) $('#pion-camp').value = t.camp || 'pnj';
  if (!$('#atk-pop').hidden && document.activeElement !== $('#atk-cible')) remplirCibles();
});

// Joueur : pion refusé dans le brouillard, il revient à sa dernière place
let bloqueToast = 0;
socket.on('token:bloque', ({ id, x, y, raison }) => {
  if (!S || !S.tokens[id]) return;
  S.tokens[id].x = x; S.tokens[id].y = y;
  if (dragging === id) return;
  const e = tokenEls.get(id);
  if (e) { e.style.left = x + '%'; e.style.top = y + '%'; }
  if (Date.now() - bloqueToast > 2500 && raison === 'contour') { bloqueToast = Date.now(); toast('🚧 Ton pion ne peut pas aller plus loin par là.'); return; }
  if (raison === 'contour') return;
  if (Date.now() - bloqueToast > 2500) { bloqueToast = Date.now(); toast('🌫 Impossible d\'aller dans le brouillard : seul le MJ peut y placer des pions.'); }
});

// ------------------------------------------------------------------ animations sur la carte
function fxLayer() {
  let l = $('#fx-layer');
  if (!l) { l = el('div', { id: 'fx-layer', class: 'fx-layer' }); $('#map').append(l); }
  return l;
}
/** Position d'un pion en pixels dans la carte. */
function pxDe(t) {
  const m = $('#map');
  return { x: (t.x / 100) * m.clientWidth, y: (t.y / 100) * m.clientHeight };
}
const caseFx = () => S.scene.cellule * zoom;
/** Élément centré en (x, y), retiré après `ms`. */
function poser(node, x, y, ms = 1200) {
  node.style.left = x + 'px';
  node.style.top = y + 'px';
  fxLayer().append(node);
  setTimeout(() => node.remove(), ms);
  return node;
}
const NS = 'http://www.w3.org/2000/svg';
function svg(w, h, inner) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', `${-w / 2} ${-h / 2} ${w} ${h}`);
  s.setAttribute('width', w); s.setAttribute('height', h);
  s.classList.add('fx-svg');
  s.innerHTML = inner;
  return s;
}
function texteFx(txt, x, y, cls, ms = 1600) {
  const n = el('div', { class: 'fx-texte ' + cls, text: txt });
  return poser(n, x, y, ms);
}

/** Entaille / impact du coup au contact de la cible. */
function impact(coup, p, angle, fort) {
  const s = caseFx() * (fort ? 1.7 : 1.25);
  const col = coup.col;
  const deg = (angle * 180) / Math.PI;
  const tracer = (d, w, delai = 0, couleur = col) => `<path d="${d}" fill="none" stroke="${couleur}" stroke-width="${w}" stroke-linecap="round" pathLength="1" style="--d:${delai}ms" class="fx-trait"/>`;
  let inner = '';
  const r = s * 0.42;
  switch (coup.k) {
    case 'hache': inner = tracer(`M${-r} ${-r * 0.7} Q 0 ${r * 0.5} ${r} ${-r * 0.2}`, s * 0.11) + tracer(`M${-r * 0.8} ${-r * 0.55} Q 0 ${r * 0.35} ${r * 0.85} ${-r * 0.1}`, s * 0.04, 40, '#ff4a3a'); break;
    case 'epee': inner = tracer(`M${-r} ${r * 0.8} Q ${-r * 0.1} ${-r * 0.1} ${r} ${-r * 0.9}`, s * 0.06); break;
    case 'dague': inner = tracer(`M${-r * 0.6} ${-r * 0.5} L ${r * 0.6} ${r * 0.4}`, s * 0.045) + tracer(`M${-r * 0.5} ${r * 0.5} L ${r * 0.6} ${-r * 0.4}`, s * 0.045, 120); break;
    case 'lance': inner = tracer(`M${-r * 1.1} 0 L ${r} 0`, s * 0.05) + tracer(`M${r * 0.6} ${-r * 0.25} L ${r} 0 L ${r * 0.6} ${r * 0.25}`, s * 0.05, 60); break;
    case 'griffes': inner = [-1, 0, 1].map((i) => tracer(`M${-r * 0.7 + i * r * 0.3} ${-r * 0.8} L ${r * 0.5 + i * r * 0.3} ${r * 0.8}`, s * 0.045, (i + 1) * 50)).join(''); break;
    case 'morsure': inner = tracer(`M${-r} ${-r * 0.2} Q 0 ${-r * 1.1} ${r} ${-r * 0.2}`, s * 0.06) + tracer(`M${-r} ${r * 0.2} Q 0 ${r * 1.1} ${r} ${r * 0.2}`, s * 0.06, 60); break;
    default: { // masse, poing et projectiles : onde de choc et éclats
      const rayons = Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return tracer(`M${Math.cos(a) * r * 0.35} ${Math.sin(a) * r * 0.35} L ${Math.cos(a) * r} ${Math.sin(a) * r}`, s * 0.04, 30); }).join('');
      inner = `<circle r="${r * 0.7}" fill="none" stroke="${col}" stroke-width="${s * 0.05}" class="fx-onde"/>` + rayons;
    }
  }
  const n = svg(s, s, inner);
  n.style.transform = `translate(-50%, -50%) rotate(${coup.type === 'corps' && coup.k !== 'lance' ? 0 : deg}deg)`;
  if (coup.k === 'lance') n.style.transform = `translate(-50%, -50%) rotate(${deg}deg)`;
  poser(n, p.x, p.y, 900);
  if (coup.type === 'magie') {
    const b = el('div', { class: 'fx-burst', style: { width: s + 'px', height: s + 'px', background: `radial-gradient(circle, #fff 0%, ${col} 35%, ${col}00 70%)` } });
    poser(b, p.x, p.y, 800);
  }
}

/** Le pion attaquant se fend vers sa cible puis revient. */
function fente(t, vers, dist) {
  const e = tokenEls.get(t.id);
  if (!e) return;
  const p = pxDe(t);
  const a = Math.atan2(vers.y - p.y, vers.x - p.x);
  const d = Math.min(dist * 0.45, caseFx() * 0.7);
  e.animate([
    { translate: '0 0' }, { translate: `${-Math.cos(a) * d * 0.25}px ${-Math.sin(a) * d * 0.25}px`, offset: 0.3 },
    { translate: `${Math.cos(a) * d}px ${Math.sin(a) * d}px`, offset: 0.55 }, { translate: '0 0' },
  ], { duration: 650, easing: 'ease-in-out' });
}

/** Projectile (flèche, pierre, boule de feu…) d'un point à un autre. */
function projectile(coup, de, vers, ms, rate) {
  const s = caseFx();
  const a = Math.atan2(vers.y - de.y, vers.x - de.x);
  let fin = vers;
  if (rate) fin = { x: vers.x + Math.cos(a + 0.5) * s * 1.2, y: vers.y + Math.sin(a + 0.5) * s * 1.2 }; // passe à côté
  let n;
  if (coup.k === 'eclair') {
    // zigzag instantané entre les deux pions
    const L = Math.hypot(fin.x - de.x, fin.y - de.y);
    let d = 'M0 0';
    for (let i = 1; i < 8; i++) d += ` L ${(L * i) / 8} ${(Math.random() - 0.5) * s * 0.5}`;
    d += ` L ${L} 0`;
    n = svg(L * 2 + 4, s, `<path d="${d}" fill="none" stroke="${coup.col}" stroke-width="${s * 0.07}" stroke-linejoin="round" class="fx-eclair"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${s * 0.025}" class="fx-eclair"/>`);
    n.style.transform = `translate(-50%, -50%) rotate(${(a * 180) / Math.PI}deg)`;
    poser(n, de.x, de.y, ms + 250);
    return;
  }
  if (coup.type === 'tir') {
    const long = coup.k === 'javeline' ? 0.9 : coup.k === 'fronde' ? 0 : 0.6;
    n = coup.k === 'fronde'
      ? svg(s * 0.3, s * 0.3, `<circle r="${s * 0.09}" fill="${coup.col}" stroke="#2a2a2a" stroke-width="${s * 0.02}"/>`)
      : svg(s * long, s * 0.2, `<line x1="${-s * long / 2}" y1="0" x2="${s * long / 2}" y2="0" stroke="${coup.col}" stroke-width="${s * 0.04}"/>`
        + `<path d="M${s * long / 2} 0 l ${-s * 0.12} ${-s * 0.06} l 0 ${s * 0.12} z" fill="#d8d8e0"/>`
        + `<path d="M${-s * long / 2} 0 l ${s * 0.1} ${-s * 0.06} M${-s * long / 2} 0 l ${s * 0.1} ${s * 0.06}" stroke="#e8e0c8" stroke-width="${s * 0.025}"/>`);
  } else {
    const r = coup.k === 'projectile' ? 0.14 : 0.24;
    n = el('div', { class: 'fx-orbe', style: { width: s * r * 2 + 'px', height: s * r * 2 + 'px', background: `radial-gradient(circle, #fff 0%, ${coup.col} 45%, ${coup.col}00 72%)`, boxShadow: `0 0 ${s * 0.3}px ${coup.col}` } });
  }
  const deg = (a * 180) / Math.PI;
  const lancer = (node, delai) => {
    poser(node, 0, 0, ms + delai + 50);
    const hauteur = coup.k === 'fronde' || coup.k === 'javeline' ? -s * 0.6 : 0;
    node.animate([
      { transform: `translate(${de.x}px, ${de.y}px) translate(-50%, -50%) rotate(${deg}deg)`, opacity: 1 },
      { transform: `translate(${(de.x + fin.x) / 2}px, ${(de.y + fin.y) / 2 + hauteur}px) translate(-50%, -50%) rotate(${deg}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${fin.x}px, ${fin.y}px) translate(-50%, -50%) rotate(${deg}deg)`, opacity: rate ? 0 : 1 },
    ], { duration: ms, delay: delai, easing: 'cubic-bezier(.4,.1,.8,.6)', fill: 'both' });
    node.style.left = node.style.top = '0';
  };
  lancer(n, 0);
  if (coup.k === 'projectile') for (const dl of [90, 180]) lancer(n.cloneNode(true), dl);
}

/** Secoue la carte (coup critique, échec critique). */
function secousse(force = 6) {
  $('#map').animate(Array.from({ length: 7 }, (_, i) => ({ translate: i === 6 ? '0 0' : `${(Math.random() - 0.5) * force * 2}px ${(Math.random() - 0.5) * force * 2}px` })), { duration: 380 });
}

socket.on('attaque:fx', (fx) => {
  if (!S || !opts.anim || document.hidden) return;
  const a = S.tokens[fx.de];
  const v = S.tokens[fx.vers];
  const coup = COUP[fx.coup] || COUP.epee;
  if (!a || !v) return;
  const pa = pxDe(a);
  const pv = pxDe(v);
  const dist = Math.hypot(pv.x - pa.x, pv.y - pa.y);
  const angle = Math.atan2(pv.y - pa.y, pv.x - pa.x);
  const s = caseFx();
  const rate = fx.issue === 'rate';
  const echec = fx.issue === 'echec';
  const fort = fx.issue === 'critique';
  // un échec critique sans victime : le coup part de travers et retombe à mi-chemin
  const vise = echec ? { x: pa.x + Math.cos(angle + 0.9) * Math.min(dist, s * 2) * 0.6, y: pa.y + Math.sin(angle + 0.9) * Math.min(dist, s * 2) * 0.6 } : pv;
  let tImpact = 300;
  if (coup.type === 'corps') fente(a, vise, dist);
  else {
    tImpact = coup.k === 'eclair' ? 120 : Math.min(650, 220 + dist * 0.6);
    projectile(coup, pa, vise, tImpact, rate);
  }
  if (echec) {
    texteFx('Échec critique !', pa.x, pa.y - s * 0.7, 'echec', 1800);
    const e = tokenEls.get(a.id);
    if (e) e.animate([{ rotate: '0deg' }, { rotate: '-14deg' }, { rotate: '10deg' }, { rotate: '-6deg' }, { rotate: '0deg' }], { duration: 700, delay: tImpact });
  }
  setTimeout(() => {
    if (rate) {
      texteFx('Raté !', pv.x, pv.y - s * 0.55, 'rate');
      const e = tokenEls.get(v.id);
      const side = angle + Math.PI / 2;
      if (e) e.animate([{ translate: '0 0' }, { translate: `${Math.cos(side) * s * 0.3}px ${Math.sin(side) * s * 0.3}px` }, { translate: '0 0' }], { duration: 420, easing: 'ease-out' });
      return;
    }
    if (echec) { texteFx('💢', vise.x, vise.y, 'rate'); secousse(4); return; }
    impact(coup, pv, angle, fort);
    if (fort) {
      secousse(9);
      texteFx('CRITIQUE !', pv.x, pv.y - s * 0.75, 'critique', 1800);
      poser(el('div', { class: 'fx-etoile', style: { width: s * 2.4 + 'px', height: s * 2.4 + 'px' } }), pv.x, pv.y, 1100);
    }
  }, tImpact);
});

// ------------------------------------------------------------------ grandes animations de critique (tout jet de d20)
let critAudio = null;
function critSon(reussi) {
  try {
    critAudio = critAudio || new (window.AudioContext || window.webkitAudioContext)();
    const ac = critAudio;
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime + 0.02;
    const out = ac.createGain();
    out.gain.value = 0.22;
    out.connect(ac.destination);
    const notes = reussi ? [72, 76, 79, 84] : [62, 61, 60, 55];
    notes.forEach((m, i) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = reussi ? 'triangle' : 'sawtooth';
      o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
      if (!reussi && i === notes.length - 1) o.frequency.exponentialRampToValueAtTime(110, t0 + i * 0.22 + 0.6);
      const d = reussi ? 0.11 : 0.22;
      g.gain.setValueAtTime(0.0001, t0 + i * d);
      g.gain.exponentialRampToValueAtTime(reussi ? 0.9 : 0.5, t0 + i * d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * d + (i === notes.length - 1 ? 0.8 : d * 1.6));
      if (!reussi) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; o.connect(f).connect(g); } else o.connect(g);
      g.connect(out);
      o.start(t0 + i * d); o.stop(t0 + i * d + 1);
    });
  } catch { /* pas de son disponible */ }
}

/** Bannière plein écran : « RÉUSSITE CRITIQUE ! » (20 naturel) ou « ÉCHEC CRITIQUE » (1 naturel). */
function animationCritique(type, son = true) {
  const reussi = type === 'crit';
  const box = el('div', { class: 'crit-fx ' + (reussi ? 'reussi' : 'echoue') },
    el('div', { class: 'crit-rayons' }),
    reussi ? null : el('div', { class: 'crit-fissure' }),
    el('div', { class: 'crit-titre', text: reussi ? 'Réussite critique !' : 'Échec critique…' }),
    el('div', { class: 'crit-de', text: reussi ? '20' : '1' }));
  if (reussi) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 120 + Math.random() * 260;
      const e = el('span', { class: 'crit-eclat', style: { animationDelay: Math.random() * 150 + 'ms' } });
      e.style.setProperty('--dx', Math.cos(a) * d + 'px');
      e.style.setProperty('--dy', Math.sin(a) * d + 'px');
      box.append(e);
    }
  }
  document.body.append(box);
  if (son) critSon(reussi);
  if (!reussi) document.querySelector('.map-wrap')?.animate(
    [{ translate: '0 0' }, { translate: '-8px 3px' }, { translate: '7px -4px' }, { translate: '-5px 2px' }, { translate: '0 0' }], { duration: 450 });
  setTimeout(() => box.remove(), 2300);
}
