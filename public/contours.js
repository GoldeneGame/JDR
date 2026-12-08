'use strict';
/* Contours (MJ) : sur une image importée, le MJ trace les limites de la carte.
   🟩 Limites : les pions qui sont dedans y restent. ⛔ Zone interdite : ils ne peuvent pas y entrer.
   Le serveur arrête les pions au bord ; les joueurs ne reçoivent jamais les contours. */

const ctSvg = $('#contours-svg');
const ctPts = $('#contours-pts');
const SVGNS = 'http://www.w3.org/2000/svg';
let trace = null; // tracé en cours : { type, pts: [[x, y]…], souris: [x, y] | null }
let ctSel = null; // id du contour sélectionné
let ctDrag = null; // point en cours de déplacement : { id, i, pts }

const ctListe = () => (S && S.scene && S.scene.contours) || [];
function ctPos(ev) {
  const r = $('#map').getBoundingClientRect();
  return [clamp(((ev.clientX - r.left) / r.width) * 100, 0, 100), clamp(((ev.clientY - r.top) / r.height) * 100, 0, 100)];
}
/** Distance en pixels écran entre deux points en %. */
function ctDistPx(a, b) {
  const r = $('#map').getBoundingClientRect();
  return Math.hypot(((a[0] - b[0]) / 100) * r.width, ((a[1] - b[1]) / 100) * r.height);
}
/** Allège un tracé à main levée (Ramer-Douglas-Peucker). */
function simplifier(pts, eps = 0.12) {
  if (pts.length < 4) return pts;
  const garde = new Array(pts.length).fill(false);
  garde[0] = garde[pts.length - 1] = true;
  const pile = [[0, pts.length - 1]];
  while (pile.length) {
    const [a, b] = pile.pop();
    const [x1, y1] = pts[a];
    const [x2, y2] = pts[b];
    const L = Math.hypot(x2 - x1, y2 - y1) || 1e-9;
    let max = 0;
    let k = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((x2 - x1) * (y1 - pts[i][1]) - (x1 - pts[i][0]) * (y2 - y1)) / L;
      if (d > max) { max = d; k = i; }
    }
    if (max > eps && k > 0) { garde[k] = true; pile.push([a, k], [k, b]); }
  }
  return pts.filter((_, i) => garde[i]);
}

// ------------------------------------------------------------------ affichage (MJ, éditeur ouvert)
function renderContours() {
  if (!S || me.role !== 'mj') return;
  const visible = (edit.on || !!trace) && !!S.scene.id;
  ctSvg.toggleAttribute('hidden', !visible);
  ctPts.hidden = !visible;
  $('#map').classList.toggle('ct-trace', !!trace);
  if (!visible) return;
  const liste = ctListe();
  if (ctSel && !liste.some((c) => c.id === ctSel)) ctSel = null;
  const noeuds = [];
  for (const c of liste) {
    const pts = ctDrag && ctDrag.id === c.id ? ctDrag.pts : c.pts;
    const poly = document.createElementNS(SVGNS, 'polygon');
    poly.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
    poly.setAttribute('class', `ct-poly ${c.type}${c.id === ctSel ? ' sel' : ''}`);
    // bord épais et invisible pour attraper le contour au clic (l'intérieur reste libre pour peindre)
    const hit = poly.cloneNode();
    hit.setAttribute('class', 'ct-hit');
    hit.dataset.id = c.id;
    noeuds.push(poly, hit);
  }
  if (trace) {
    const pts = trace.souris ? [...trace.pts, trace.souris] : trace.pts;
    const pl = document.createElementNS(SVGNS, 'polyline');
    pl.setAttribute('points', pts.map((p) => p.join(',')).join(' '));
    pl.setAttribute('class', `ct-trace-ligne ${trace.type}`);
    noeuds.push(pl);
  }
  ctSvg.replaceChildren(...noeuds);
  // poignées : les points du contour sélectionné, ou du tracé en cours
  const poignees = [];
  const sel = liste.find((c) => c.id === ctSel);
  if (trace) {
    trace.pts.forEach((p, i) => poignees.push(el('div', { class: 'ct-pt' + (i === 0 && trace.pts.length >= 3 ? ' premier' : ''), style: { left: p[0] + '%', top: p[1] + '%' } })));
  } else if (sel) {
    const pts = ctDrag && ctDrag.id === sel.id ? ctDrag.pts : sel.pts;
    pts.forEach((p, i) => poignees.push(el('div', { class: 'ct-pt edit', 'data-i': i, style: { left: p[0] + '%', top: p[1] + '%' }, title: 'Glisse pour déplacer · clic droit : enlever' })));
  }
  ctPts.replaceChildren(...poignees);
}

function renderContoursPanel() {
  if (!S || me.role !== 'mj' || !edit.on) return;
  const liste = ctListe();
  $('#ct-zone').classList.toggle('active', !!trace && trace.type === 'zone');
  $('#ct-obstacle').classList.toggle('active', !!trace && trace.type === 'obstacle');
  $('#ct-aide').hidden = !trace;
  $('#ct-astuce').hidden = !liste.length || !!trace;
  $('#ct-tous').checked = !!S.scene.contoursTous;
  let nz = 0;
  let no = 0;
  $('#ct-list').replaceChildren(...liste.map((c) => {
    const nom = c.type === 'zone' ? `🟩 Limites ${++nz}` : `⛔ Zone interdite ${++no}`;
    return el('li', { class: c.id === ctSel ? 'sel' : '' },
      el('button', { type: 'button', class: 'tiny-btn grow', title: 'Sélectionner (pour ajuster ses points)', onclick: () => { ctSel = ctSel === c.id ? null : c.id; renderContours(); renderContoursPanel(); } }, `${nom} · ${c.pts.length} points`),
      el('button', { type: 'button', class: 'tiny-btn', title: c.type === 'zone' ? 'En faire une zone interdite' : 'En faire des limites de salle',
        onclick: () => socket.emit('contours:modifier', { id: c.id, type: c.type === 'zone' ? 'obstacle' : 'zone' }) }, '⇄'),
      el('button', { type: 'button', class: 'tiny-btn', title: 'Supprimer ce contour', onclick: () => socket.emit('contours:supprimer', { id: c.id }) }, '✕'));
  }));
  if (liste.length > 1) {
    $('#ct-list').append(el('li', {}, el('button', { type: 'button', class: 'tiny-btn', onclick: () => { if (confirm('Effacer tous les contours de cette carte ?')) socket.emit('contours:supprimer', { id: '*' }); } }, '🗑 Tout effacer')));
  }
  const zones = liste.filter((c) => c.type === 'zone').length;
  if (liste.length && !zones) $('#ct-list').append(el('li', { class: 'muted tiny', text: 'Seulement des obstacles : les pions vont partout ailleurs.' }));
}

// ------------------------------------------------------------------ tracé
function commencerTrace(type) {
  if (!S.scene.id) return toast('Affiche d\'abord une carte.');
  if (trace && trace.type === type) return annulerTrace();
  trace = { type, pts: [], souris: null };
  ctSel = null;
  renderContours();
  renderContoursPanel();
}
function annulerTrace() {
  trace = null;
  renderContours();
  renderContoursPanel();
}
function finirTrace() {
  if (!trace) return;
  const pts = simplifier(trace.pts).slice(0, 400);
  if (pts.length < 3) return toast('Il faut au moins 3 points pour fermer un contour.');
  const type = trace.type;
  trace = null;
  socket.emit('contours:ajouter', { type, pts }, (res) => {
    if (res && !res.ok) return toast(res.error);
    ctSel = res.id;
    toast(type === 'zone' ? '🟩 Limites tracées : les pions des joueurs qui sont dedans ne pourront pas en sortir.' : '⛔ Zone interdite tracée : les pions des joueurs ne pourront pas y entrer.');
  });
  renderContours();
  renderContoursPanel();
}
$('#ct-zone').addEventListener('click', () => commencerTrace('zone'));
$('#ct-obstacle').addEventListener('click', () => commencerTrace('obstacle'));
$('#ct-tous').addEventListener('change', (ev) => socket.emit('contours:modifier', { tous: ev.target.checked }));

/** Ajoute un point au tracé (sauf s'il est collé au précédent). */
function ajouterPoint(p, minPx) {
  const last = trace.pts[trace.pts.length - 1];
  if (last && ctDistPx(last, p) < minPx) return false;
  trace.pts.push(p);
  return true;
}

// Les clics sur la carte passent d'abord ici (avant l'éditeur de sol et les pions)
$('#map').addEventListener('pointerdown', (ev) => {
  if (me.role !== 'mj') return;
  // tracé en cours
  if (trace) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    if (ev.button === 2) { trace.pts.pop(); renderContours(); return; }
    if (ev.button !== 0) return;
    const p = ctPos(ev);
    if (trace.pts.length >= 3 && ctDistPx(trace.pts[0], p) < 12) return finirTrace();
    ajouterPoint(p, 4);
    renderContours();
    // main levée : glisser ajoute des points
    const mapEl2 = $('#map');
    try { mapEl2.setPointerCapture(ev.pointerId); } catch { /* pointeur déjà relâché */ }
    const move = (pe) => { if (trace && ajouterPoint(ctPos(pe), 8)) renderContours(); };
    const up = () => {
      mapEl2.removeEventListener('pointermove', move);
      mapEl2.removeEventListener('pointerup', up);
      mapEl2.removeEventListener('pointercancel', up);
    };
    mapEl2.addEventListener('pointermove', move);
    mapEl2.addEventListener('pointerup', up);
    mapEl2.addEventListener('pointercancel', up);
    return;
  }
  if (!edit.on) return;
  // poignée d'un contour sélectionné
  const pt = ev.target.closest('.ct-pt.edit');
  if (pt) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    const c = ctListe().find((x) => x.id === ctSel);
    if (!c) return;
    const i = Number(pt.dataset.i);
    if (ev.button === 2) {
      if (c.pts.length <= 3) return toast('Un contour garde au moins 3 points (✕ dans la liste pour le supprimer).');
      socket.emit('contours:modifier', { id: c.id, pts: c.pts.filter((_, k) => k !== i) });
      return;
    }
    ctDrag = { id: c.id, i, pts: c.pts.map((p) => [...p]) };
    try { pt.setPointerCapture(ev.pointerId); } catch { /* pointeur déjà relâché */ }
    const move = (pe) => { ctDrag.pts[i] = ctPos(pe); renderContours(); };
    const up = () => {
      pt.removeEventListener('pointermove', move);
      pt.removeEventListener('pointerup', up);
      pt.removeEventListener('pointercancel', up);
      const pts = ctDrag.pts;
      ctDrag = null;
      socket.emit('contours:modifier', { id: c.id, pts });
    };
    pt.addEventListener('pointermove', move);
    pt.addEventListener('pointerup', up);
    pt.addEventListener('pointercancel', up);
    return;
  }
  // clic sur le bord d'un contour : sélection (Maj pour peindre quand même dessous)
  const poly = ev.target.closest && ev.target.closest('.ct-hit');
  if (poly && ev.button === 0 && !ev.shiftKey) {
    ev.preventDefault();
    ev.stopImmediatePropagation();
    ctSel = poly.dataset.id;
    renderContours();
    renderContoursPanel();
  }
}, { capture: true });

$('#map').addEventListener('pointermove', (ev) => {
  if (!trace) return;
  trace.souris = ctPos(ev);
  renderContours();
});
$('#map').addEventListener('dblclick', (ev) => {
  if (me.role !== 'mj') return;
  if (trace) { ev.preventDefault(); return finirTrace(); }
  // double-clic sur un bord du contour sélectionné : nouveau point
  const c = edit.on && ctListe().find((x) => x.id === ctSel);
  if (!c) return;
  const p = ctPos(ev);
  let best = -1;
  let dBest = Infinity;
  c.pts.forEach((a, i) => {
    const b = c.pts[(i + 1) % c.pts.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = ctDistPx([a[0] + t * dx, a[1] + t * dy], p);
    if (d < dBest) { dBest = d; best = i; }
  });
  if (best < 0 || dBest > 14) return;
  const pts = c.pts.map((q) => [...q]);
  pts.splice(best + 1, 0, p);
  socket.emit('contours:modifier', { id: c.id, pts });
});
$('#map').addEventListener('contextmenu', (ev) => { if (trace) ev.preventDefault(); });
document.addEventListener('keydown', (ev) => {
  if (!trace || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
  if (ev.key === 'Escape') { ev.preventDefault(); annulerTrace(); } else if (ev.key === 'Enter') { ev.preventDefault(); finirTrace(); } else if (ev.key === 'Backspace') { ev.preventDefault(); trace.pts.pop(); renderContours(); }
});

// mises à jour
socket.on('state', () => { if (trace && !S.scene.id) trace = null; renderContours(); renderContoursPanel(); });
{
  const base = setEditing;
  setEditing = function (on) { if (!on) trace = null; base(on); renderContours(); renderContoursPanel(); };
}
{
  const base = renderMapEditor;
  renderMapEditor = function () { base(); renderContoursPanel(); };
}
