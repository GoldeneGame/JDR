'use strict';
/* Chronique de campagne : la séance est notée toute seule (lieux, récit, combats, ennemis vaincus, coups d'éclat, butin, niveaux…).
   Le MJ la clôt : elle devient un chapitre que tout le monde peut relire dans l'onglet Chronique. */

const fmtDate = (t) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtDuree = (ms) => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
let chroOuverte = null; // id du chapitre affiché
let chroNb = null;

/** Compte « 3 × Gobelin, 1 × Loup ». */
function compter(noms) {
  const n = new Map();
  for (const x of noms) n.set(x, (n.get(x) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([x, k]) => (k > 1 ? `${k} × ${x}` : x));
}

/** Le chapitre mis en page à partir des événements notés pendant la séance. */
function renderChapitre(s) {
  const ev = s.evts || [];
  const de = (type) => ev.filter((e) => e.type === type);
  const section = (titre, items) => (items.length ? el('section', { class: 'chro-sec' }, el('h4', { text: titre }), el('ul', {}, ...items.map((x) => el('li', {}, x)))) : null);
  const lieux = [...new Set(de('lieu').map((e) => e.titre))];
  const recit = ev.filter((e) => ['recit', 'narration', 'boss'].includes(e.type)).map((e) => (e.type === 'recit'
    ? el('span', {}, el('strong', { text: e.titre }), e.texte ? el('span', { class: 'chro-cite', text: ' — ' + e.texte.replace(/\n+/g, ' ') }) : null)
    : e.type === 'boss' ? el('strong', { class: 'chro-boss', text: `👑 ${e.nom}${e.titre ? `, ${e.titre},` : ''} entre en scène !` })
      : el('span', { class: 'chro-cite', text: e.texte })));
  const combats = de('combat').length;
  const rounds = de('finCombat').reduce((t, e) => t + (e.rounds || 0), 0);
  const vaincus = compter(de('vaincu').map((e) => e.nom));
  const isMj = me.role === 'mj' && s.id !== 'courante';
  const art = $('#chro-vue');
  art.hidden = false;
  art.replaceChildren(...[
    el('div', { class: 'row' }, el('button', { type: 'button', class: 'tiny-btn', onclick: () => { art.hidden = true; chroOuverte = null; renderChronique(); } }, '◀ Tous les chapitres'),
      el('span', { class: 'spacer' }),
      isMj ? el('button', { type: 'button', class: 'tiny-btn', title: 'Supprimer ce chapitre', onclick: () => { if (confirm(`Supprimer le chapitre « ${s.titre} » ?`)) { socket.emit('chronique:supprimer', { id: s.id }); art.hidden = true; chroOuverte = null; } } }, '🗑') : null),
    isMj ? el('input', { class: 'chro-titre-in', value: s.titre, maxlength: 100, onchange: (e) => socket.emit('chronique:modifier', { id: s.id, titre: e.target.value }) })
      : el('h3', { class: 'chro-titre', text: s.numero ? `Chapitre ${s.numero} — ${s.titre}` : s.titre }),
    el('p', { class: 'muted tiny', text: `${fmtDate(s.debut)}${s.fin ? ` · ${fmtDuree(s.fin - s.debut)} de jeu` : ' · en cours'}` }),
    isMj ? el('textarea', { class: 'chro-resume-in', rows: 4, maxlength: 8000, placeholder: 'Ton résumé (facultatif)…', value: s.resume || '', onchange: (e) => socket.emit('chronique:modifier', { id: s.id, resume: e.target.value }) })
      : s.resume ? el('p', { class: 'chro-resume', text: s.resume }) : null,
    section('🗺 Lieux traversés', lieux.map((l) => l)),
    section('📜 Le récit', recit),
    combats || vaincus.length ? el('section', { class: 'chro-sec' }, el('h4', { text: '⚔ Combats' }),
      el('p', { text: `${combats || 'Aucun'} combat${combats > 1 ? 's' : ''}${rounds ? `, ${rounds} round${rounds > 1 ? 's' : ''} en tout` : ''}.` }),
      vaincus.length ? el('p', { text: `Ennemis vaincus : ${vaincus.join(', ')}.` }) : null) : null,
    section('⭐ Coups d\'éclat', de('exploit').map((e) => e.texte)),
    section('💢 Maladresses mémorables', de('gaffe').map((e) => e.texte)),
    section('🩸 Épreuves', ev.filter((e) => ['terre', 'stable', 'mort'].includes(e.type)).map((e) => (e.type === 'terre' ? `${e.nom} tombe au combat.`
      : e.type === 'stable' ? `${e.nom} est sauvé de justesse.` : `☠ ${e.nom} succombe. Repose en paix.`))),
    section('💰 Butin', de('butin').map((e) => e.texte)),
    section('📈 Progression', de('niveau').map((e) => `✨ ${e.nom} atteint le niveau ${e.niveau}.`)),
    section('📜 Documents découverts', de('document').map((e) => `« ${e.titre} »`)),
    ev.length ? null : el('p', { class: 'muted', text: 'Rien de noté pour l\'instant.' })].filter(Boolean));
}
function ouvrirChapitre(id) {
  socket.emit('chronique:lire', { id }, (res) => {
    if (!res || !res.ok) return toast(res ? res.error : 'Chapitre introuvable.');
    chroOuverte = id;
    renderChapitre(res.seance);
    $('#chro-list').hidden = true;
    $('#chro-empty').hidden = true;
  });
}

function renderChronique() {
  if (!S || !S.chronique) return;
  const ch = S.chronique;
  if (me.role === 'mj') $('#chro-nb').textContent = ch.enCours || 0;
  // nouveau chapitre : pastille sur l'onglet
  if (chroNb != null && ch.seances.length > chroNb && $('#tab-chronique').hidden) $('.side-tabs [data-tab="chronique"]').classList.add('unread');
  chroNb = ch.seances.length;
  if (chroOuverte) {
    if (chroOuverte !== 'courante' && !ch.seances.some((s) => s.id === chroOuverte)) { chroOuverte = null; $('#chro-vue').hidden = true; } else return;
  }
  $('#chro-list').hidden = false;
  $('#chro-empty').hidden = ch.seances.length > 0;
  $('#chro-list').replaceChildren(...ch.seances.slice().reverse().map((s) => el('li', {},
    el('button', { type: 'button', class: 'chro-item', onclick: () => ouvrirChapitre(s.id) },
      el('span', { class: 'chro-num', text: s.numero }),
      el('span', { class: 'grow col0' }, el('strong', { text: s.titre }), el('span', { class: 'muted tiny', text: `${fmtDate(s.debut)} · ${s.nb} événement${s.nb > 1 ? 's' : ''}` }))))));
}
socket.on('state', renderChronique);
$('.side-tabs [data-tab="chronique"]').addEventListener('click', (ev) => { ev.currentTarget.classList.remove('unread'); renderChronique(); });

// MJ : aperçu de la séance en cours, et clôture
$('#chro-apercu').addEventListener('click', () => ouvrirChapitre('courante'));
$('#chro-clore').addEventListener('click', () => {
  const n = ((S && S.chronique.seances) || []).reduce((m, s) => Math.max(m, s.numero || 0), 0) + 1;
  $('#chro-titre').value = `Séance ${n}`;
  $('#chro-form').hidden = false;
  $('#chro-resume').focus();
});
$('#chro-annuler').addEventListener('click', () => { $('#chro-form').hidden = true; });
$('#chro-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  socket.emit('chronique:clore', { titre: $('#chro-titre').value, resume: $('#chro-resume').value }, (res) => {
    if (res && !res.ok) return toast(res.error);
    $('#chro-form').hidden = true;
    $('#chro-resume').value = '';
    toast('📖 Chapitre écrit : tout le monde peut le relire dans l\'onglet Chronique.');
    ouvrirChapitre(res.id);
  });
});
