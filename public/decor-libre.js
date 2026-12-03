'use strict';
/* Objets libres du décor : le MJ attrape un objet posé dans une case (outil ✋ de l'éditeur de carte),
   puis le déplace où il veut, l'agrandit, le tourne ou le retire. Tout le monde les voit. */

// ------------------------------------------------------------------ images des objets (dessin ou emoji), en cache
const imagesObjets = {};
function imageObjet(k) {
  if (!imagesObjets[k]) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 160;
    const ctx = cv.getContext('2d');
    if (OBJETS[k]) dessinerObjet(ctx, k, 0, 0, 160);
    else {
      ctx.font = `${Math.round(160 * 0.8)}px ${EMOJI_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#000';
      ctx.shadowColor = '#000000a0';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
      ctx.fillText(k, 80, 86);
    }
    imagesObjets[k] = cv.toDataURL();
  }
  return imagesObjets[k];
}

// ------------------------------------------------------------------ affichage
const objEls = new Map();
let objSel = null; // objet sélectionné par le MJ (barre d'outils)
const modeDeplacer = () => me.role === 'mj' && edit.on && edit.outil === 'deplacer';

/** Taille d'un objet en % de la carte (il suit le zoom tout seul). */
function placerObjetEl(e, o) {
  const w = (o.taille * S.scene.cellule / imgSize.w) * 100;
  const h = (o.taille * S.scene.cellule / imgSize.h) * 100;
  Object.assign(e.style, { left: o.x + '%', top: o.y + '%', width: w + '%', height: h + '%', transform: `translate(-50%, -50%) rotate(${o.rot || 0}deg)` });
}

function renderObjets() {
  if (!S) return;
  const layer = $('#objets-layer');
  const list = S.scene.objets || [];
  const vus = new Set();
  for (const o of list) {
    vus.add(o.id);
    let e = objEls.get(o.id);
    if (!e) {
      e = el('div', { class: 'objet-libre' }, el('img', { alt: '', draggable: 'false' }));
      e.dataset.id = o.id;
      layer.append(e);
      objEls.set(o.id, e);
    }
    if (e.dataset.k !== o.k) { e.dataset.k = o.k; e.querySelector('img').src = imageObjet(o.k); }
    const nom = (DECOS.find(([k]) => k === o.k) || [])[1] || '';
    e.title = me.role === 'mj' ? `${nom} — glisser pour déplacer, molette pour agrandir, Maj + molette pour tourner, clic droit pour retirer` : nom;
    if (e.dataset.drag !== '1') placerObjetEl(e, o);
  }
  for (const [id, e] of objEls) if (!vus.has(id) && id !== 'tmp') { e.remove(); objEls.delete(id); }
  if (objSel && !vus.has(objSel)) objSel = null;
  $('#objets-layer').classList.toggle('deplacer', modeDeplacer());
  renderBarreObjet();
}

/** Petite barre d'outils sous l'objet sélectionné : réduire, agrandir, tourner, retirer. */
function renderBarreObjet() {
  let bar = $('#objet-barre');
  const o = objSel && (S.scene.objets || []).find((x) => x.id === objSel);
  if (!o || !modeDeplacer()) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = el('div', { id: 'objet-barre', class: 'objet-barre' },
      el('button', { type: 'button', title: 'Réduire', onclick: () => modifierObjet(objSel, { taille: tailleDe(objSel) - 0.25 }) }, '−'),
      el('span', { class: 'objet-taille' }),
      el('button', { type: 'button', title: 'Agrandir', onclick: () => modifierObjet(objSel, { taille: tailleDe(objSel) + 0.25 }) }, '+'),
      el('button', { type: 'button', title: 'Tourner à gauche', onclick: () => modifierObjet(objSel, { rot: rotDe(objSel) - 15 }) }, '⟲'),
      el('button', { type: 'button', title: 'Tourner à droite', onclick: () => modifierObjet(objSel, { rot: rotDe(objSel) + 15 }) }, '⟳'),
      el('button', { type: 'button', class: 'danger', title: 'Retirer cet objet', onclick: () => { socket.emit('objet:supprimer', { id: objSel }); objSel = null; renderBarreObjet(); } }, '🗑'));
    bar.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); ev.preventDefault(); });
    $('#objets-layer').append(bar);
  }
  const h = (o.taille * S.scene.cellule / imgSize.h) * 100;
  bar.style.left = o.x + '%';
  bar.style.top = Math.min(97, o.y + h / 2 + 1) + '%';
  bar.querySelector('.objet-taille').textContent = `${String(o.taille).replace('.', ',')} case${o.taille > 1 ? 's' : ''}`;
}
const objetDeId = (id) => (S.scene.objets || []).find((o) => o.id === id);
const tailleDe = (id) => (objetDeId(id) || {}).taille || 1;
const rotDe = (id) => (objetDeId(id) || {}).rot || 0;

/** Modifie un objet : affichage immédiat, envoi au serveur. */
function modifierObjet(id, p) {
  const o = objetDeId(id);
  if (!o) return;
  if (p.taille !== undefined) p.taille = Math.round(Math.min(10, Math.max(0.25, p.taille)) * 20) / 20;
  Object.assign(o, p);
  const e = objEls.get(id);
  if (e) placerObjetEl(e, o);
  renderBarreObjet();
  socket.emit('objet:modifier', { id, ...p });
}

// ------------------------------------------------------------------ interactions du MJ (outil ✋)
const posMap = (ev) => {
  const r = $('#map').getBoundingClientRect();
  return { x: clamp(((ev.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((ev.clientY - r.top) / r.height) * 100, 0, 100) };
};

/** Glisse l'élément e (objet o) avec la souris ; au lâcher, `fin(x, y)`. */
function glisserObjet(ev, e, o, fin) {
  const mapEl_ = $('#map');
  mapEl_.setPointerCapture(ev.pointerId);
  e.dataset.drag = '1';
  e.classList.add('drag');
  const p0 = posMap(ev);
  const x0 = o.x;
  const y0 = o.y;
  const move = (pe) => {
    const p = posMap(pe);
    o.x = clamp(x0 + p.x - p0.x, 0, 100);
    o.y = clamp(y0 + p.y - p0.y, 0, 100);
    placerObjetEl(e, o);
    renderBarreObjet();
  };
  const up = () => {
    mapEl_.removeEventListener('pointermove', move);
    mapEl_.removeEventListener('pointerup', up);
    mapEl_.removeEventListener('pointercancel', up);
    delete e.dataset.drag;
    e.classList.remove('drag');
    fin(o.x, o.y);
  };
  mapEl_.addEventListener('pointermove', move);
  mapEl_.addEventListener('pointerup', up);
  mapEl_.addEventListener('pointercancel', up);
}

$('#map').addEventListener('pointerdown', (ev) => {
  if (!modeDeplacer() || !S.scene.id || ev.button !== 0) return;
  ev.preventDefault();
  const cible = ev.target.closest('.objet-libre');
  if (cible && cible.dataset.id !== 'tmp') {
    const o = objetDeId(cible.dataset.id);
    if (!o) return;
    objSel = o.id;
    glisserObjet(ev, cible, o, (x, y) => modifierObjet(o.id, { x, y }));
    return;
  }
  // objet posé dans une case : il devient un objet libre qu'on emporte
  const [c, r] = cellFromEvent(ev);
  const k = S.scene.deco[c + ',' + r];
  if (!k || k === PORTE) { objSel = null; renderBarreObjet(); return; }
  const cell = S.scene.cellule;
  const o = { id: 'tmp', k, x: ((c + 0.5) * cell / imgSize.w) * 100, y: ((r + 0.5) * cell / imgSize.h) * 100, taille: 1, rot: 0 };
  const e = el('div', { class: 'objet-libre' }, el('img', { alt: '', draggable: 'false', src: imageObjet(k) }));
  e.dataset.id = 'tmp';
  $('#objets-layer').append(e);
  placerObjetEl(e, o);
  let nouvelId = null;
  let lache = null;
  const enregistrer = () => {
    e.remove();
    objSel = nouvelId;
    modifierObjet(nouvelId, { x: lache.x, y: lache.y });
  };
  socket.emit('objet:detacher', { c, r, x: o.x, y: o.y }, (res) => {
    if (!res || !res.ok) { e.remove(); return toast((res && res.error) || 'Impossible de déplacer cet objet.'); }
    nouvelId = res.id;
    if (lache) enregistrer();
  });
  glisserObjet(ev, e, o, (x, y) => { lache = { x, y }; if (nouvelId) enregistrer(); });
});

// molette : agrandir / réduire ; Maj + molette : tourner
$('#objets-layer').addEventListener('wheel', (ev) => {
  const cible = ev.target.closest('.objet-libre');
  if (!modeDeplacer() || !cible || cible.dataset.id === 'tmp') return;
  ev.preventDefault();
  ev.stopPropagation();
  const id = cible.dataset.id;
  const d = ev.deltaY || ev.deltaX;
  objSel = id;
  if (ev.shiftKey) modifierObjet(id, { rot: rotDe(id) + (d < 0 ? -15 : 15) });
  else modifierObjet(id, { taille: tailleDe(id) + (d < 0 ? 0.25 : -0.25) });
}, { passive: false });

// clic droit : retirer l'objet
$('#objets-layer').addEventListener('contextmenu', (ev) => {
  const cible = ev.target.closest('.objet-libre');
  if (!modeDeplacer() || !cible || cible.dataset.id === 'tmp') return;
  ev.preventDefault();
  ev.stopPropagation();
  socket.emit('objet:supprimer', { id: cible.dataset.id });
});
document.addEventListener('keydown', (ev) => {
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && objSel && modeDeplacer() && !ev.target.closest('input, textarea, select')) {
    socket.emit('objet:supprimer', { id: objSel });
    objSel = null;
    renderBarreObjet();
  }
});

socket.on('state', renderObjets);
// l'outil change sans nouvel état : on remet la couche à jour
$$('#map-editor [data-outil]').forEach((b) => b.addEventListener('click', () => setTimeout(renderObjets)));
$('#map-edit').addEventListener('click', () => setTimeout(renderObjets));
$('#me-close').addEventListener('click', () => setTimeout(renderObjets));
