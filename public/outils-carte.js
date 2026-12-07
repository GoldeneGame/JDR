'use strict';
/* Outils de la carte : ping (Alt + clic), règle de mesure, notes secrètes du MJ. */

/** Position d'un événement souris sur la carte, en % (0 à 100). */
function posSurCarte(ev) {
  const r = $('#map').getBoundingClientRect();
  return { x: clamp(((ev.clientX - r.left) / r.width) * 100, 0, 100), y: clamp(((ev.clientY - r.top) / r.height) * 100, 0, 100) };
}

// ------------------------------------------------------------------ ping : une onde visible chez tout le monde
$('#map-viewport').addEventListener('pointerdown', (ev) => {
  if (!ev.altKey || ev.button !== 0 || !S) return;
  ev.preventDefault();
  ev.stopPropagation();
  socket.emit('carte:ping', posSurCarte(ev));
}, { capture: true });

let pingAudio = null;
function bipPing() {
  if (typeof opts !== 'undefined' && !opts.sound) return;
  try {
    pingAudio = pingAudio || new (window.AudioContext || window.webkitAudioContext)();
    const ac = pingAudio;
    if (ac.state === 'suspended') ac.resume();
    const t0 = ac.currentTime;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1320, t0);
    o.frequency.exponentialRampToValueAtTime(880, t0 + 0.25);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
    o.connect(g).connect(ac.destination);
    o.start(t0);
    o.stop(t0 + 0.5);
  } catch { /* pas de son */ }
}

socket.on('carte:ping', ({ x, y, couleur, nom, sceneId }) => {
  if (!S || (sceneId || null) !== (S.scene.id || null)) return;
  const p = el('div', { class: 'ping', style: { left: x + '%', top: y + '%', '--ping': couleur || '#f0c96a' } },
    el('span', { class: 'ping-onde' }), el('span', { class: 'ping-onde o2' }), el('span', { class: 'ping-onde o3' }),
    el('span', { class: 'ping-nom', text: nom }));
  $('#ping-layer').append(p);
  setTimeout(() => p.remove(), 2600);
  bipPing();
});

// ------------------------------------------------------------------ règle de mesure (sur son écran seulement)
let mesureOn = false;
function setMesure(on) {
  mesureOn = on;
  $('#btn-mesure').classList.toggle('active', on);
  $('#map-viewport').classList.toggle('mesure-on', on);
  if (!on) { $('#mesure-svg').toggleAttribute('hidden', true); $('#mesure-label').hidden = true; }
}
$('#btn-mesure').addEventListener('click', () => setMesure(!mesureOn));
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && mesureOn && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) setMesure(false);
});

/** Maj enfoncée : le point se cale au centre de la case. */
function caler(p) {
  const cw = (S.scene.cellule / imgSize.w) * 100;
  const ch = (S.scene.cellule / imgSize.h) * 100;
  return { x: (Math.floor(p.x / cw) + 0.5) * cw, y: (Math.floor(p.y / ch) + 0.5) * ch };
}
function dessinerMesure(a, b) {
  const svg = $('#mesure-svg');
  svg.setAttribute('viewBox', `0 0 ${imgSize.w} ${imgSize.h}`);
  const X = (v) => (v / 100) * imgSize.w;
  const Y = (v) => (v / 100) * imgSize.h;
  const line = $('#mesure-line');
  line.setAttribute('x1', X(a.x)); line.setAttribute('y1', Y(a.y));
  line.setAttribute('x2', X(b.x)); line.setAttribute('y2', Y(b.y));
  $('#mesure-a').setAttribute('cx', X(a.x)); $('#mesure-a').setAttribute('cy', Y(a.y));
  $('#mesure-b').setAttribute('cx', X(b.x)); $('#mesure-b').setAttribute('cy', Y(b.y));
  const m = distanceMetres(a, b);
  const cases = m / (S.scene.metresCase || 1.5);
  const lab = $('#mesure-label');
  lab.textContent = `${fmtMetres(m)} · ${(Math.round(cases * 10) / 10).toLocaleString('fr-FR')} case${cases >= 2 ? 's' : ''}`;
  lab.style.left = b.x + '%';
  lab.style.top = b.y + '%';
  lab.hidden = false;
  svg.toggleAttribute('hidden', false);
}
$('#map-viewport').addEventListener('pointerdown', (ev) => {
  if (!mesureOn || ev.button !== 0 || ev.altKey || !S) return;
  ev.preventDefault();
  ev.stopPropagation();
  const p0 = posSurCarte(ev);
  const a = ev.shiftKey ? caler(p0) : p0;
  dessinerMesure(a, a);
  const move = (e) => { const p = posSurCarte(e); dessinerMesure(a, e.shiftKey ? caler(p) : p); };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
}, { capture: true });
// le menu du clic droit ne doit pas gêner pendant la mesure
$('#map-viewport').addEventListener('contextmenu', (ev) => { if (mesureOn) { ev.preventDefault(); ev.stopPropagation(); setMesure(false); } }, { capture: true });

// ------------------------------------------------------------------ notes secrètes du MJ sur la carte affichée
let notesTimer = null;
let notesScene = null;
function etapeEnCours() {
  const p = S && S.projection;
  return p && p.notes ? p : null;
}
function renderNotes() {
  if (me.role !== 'mj' || !S) return;
  const etape = etapeEnCours();
  $('#notes-btn').classList.toggle('a-notes', !!((S.scene.id && S.scene.notes) || etape));
  if ($('#notes-pop').hidden) return;
  const id = S.scene.id;
  $('#notes-none').hidden = !!id;
  $('#notes-text').hidden = !id;
  $('#notes-scene').textContent = id ? S.scene.titre : 'aucune carte';
  if (id && (notesScene !== id || document.activeElement !== $('#notes-text'))) {
    if (notesScene !== id) { flushNotes(); notesScene = id; }
    if (document.activeElement !== $('#notes-text')) $('#notes-text').value = S.scene.notes || '';
  }
  const box = $('#notes-etape');
  box.hidden = !etape;
  if (etape) {
    box.replaceChildren(el('div', { class: 'fig-label', text: `🎬 Étape en cours (${etape.index + 1}/${etape.total}) : ${etape.titre || ''}` }),
      el('div', { class: 'notes-etape-texte', text: etape.notes }));
  }
}
function flushNotes() {
  clearTimeout(notesTimer);
  if (notesTimer && notesScene) socket.emit('scene:notes', { id: notesScene, notes: $('#notes-text').value });
  notesTimer = null;
}
$('#notes-text').addEventListener('input', () => {
  if (S && S.scene.id === notesScene) S.scene.notes = $('#notes-text').value;
  clearTimeout(notesTimer);
  notesTimer = setTimeout(flushNotes, 500);
});
$('#notes-text').addEventListener('blur', flushNotes);
$('#notes-btn').addEventListener('click', () => {
  const pop = $('#notes-pop');
  pop.hidden = !pop.hidden;
  if (!pop.hidden) { notesScene = null; renderNotes(); $('#notes-text').focus(); } else flushNotes();
});
$('#notes-close').addEventListener('click', () => { flushNotes(); $('#notes-pop').hidden = true; });
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape' && !$('#notes-pop').hidden && document.activeElement !== $('#notes-text')) $('#notes-pop').hidden = true;
});
socket.on('state', renderNotes);

// Notes d'une étape du déroulé (onglet Séance)
$('#step-notes').addEventListener('input', (ev) => { if (typeof patchSlide === 'function') patchSlide({ notes: ev.target.value }); });
{
  const renderSlidesBase = renderSlides;
  renderSlides = function () {
    renderSlidesBase();
    const s = typeof curSlide === 'function' ? curSlide() : null;
    const ta = $('#step-notes');
    if (s && document.activeElement !== ta && !(slidePending && slidePending.slideId === s.id)) ta.value = s.notes || '';
  };
}
