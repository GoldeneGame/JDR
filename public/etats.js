'use strict';
/* États des pions (à terre, empoisonné…) et jets de sauvegarde contre la mort. */

// clé → [icône, nom, rappel de l'effet (règles D&D 5e résumées)]
const ETATS_UI = {
  a_terre: ['⬇️', 'À terre', 'Ne peut que ramper (se relever coûte la moitié de sa vitesse). Désavantage à ses attaques. Contre lui : avantage au contact, désavantage à distance.'],
  aveugle: ['🕶️', 'Aveuglé', 'Ne voit rien : rate les tests basés sur la vue. Désavantage à ses attaques ; les attaques contre lui ont l\'avantage.'],
  assourdi: ['🔇', 'Assourdi', 'N\'entend rien : rate les tests basés sur l\'ouïe.'],
  charme: ['💘', 'Charmé', 'Ne peut pas attaquer celui qui l\'a charmé ; ce dernier a l\'avantage à ses tests sociaux contre lui.'],
  effraye: ['😱', 'Effrayé', 'Désavantage aux tests et aux attaques tant qu\'il voit la source de sa peur ; ne peut pas s\'en approcher.'],
  agrippe: ['🤼', 'Agrippé', 'Vitesse 0. Prend fin si celui qui l\'agrippe est neutralisé ou éloigné.'],
  entrave: ['🕸️', 'Entravé', 'Vitesse 0. Désavantage à ses attaques et aux sauvegardes de DEX ; les attaques contre lui ont l\'avantage.'],
  etourdi: ['💫', 'Étourdi', 'Neutralisé, ne bouge pas, parle à peine. Rate les sauvegardes de FOR et DEX ; les attaques contre lui ont l\'avantage.'],
  invisible: ['👻', 'Invisible', 'Impossible à voir sans magie. Avantage à ses attaques ; les attaques contre lui ont le désavantage.'],
  neutralise: ['⛔', 'Neutralisé', 'Ne peut faire ni action ni réaction.'],
  paralyse: ['⚡', 'Paralysé', 'Neutralisé, ne bouge ni ne parle. Rate les sauvegardes de FOR et DEX. Attaques contre lui avec avantage ; un coup au contact est un critique.'],
  petrifie: ['🗿', 'Pétrifié', 'Changé en pierre : neutralisé, ne perçoit rien. Résiste à tous les dégâts, immunisé au poison et aux maladies.'],
  empoisonne: ['🤢', 'Empoisonné', 'Désavantage aux jets d\'attaque et aux tests de caractéristique.'],
  inconscient: ['💤', 'Inconscient', 'Neutralisé, lâche ce qu\'il tient, tombe à terre. Rate les sauvegardes de FOR et DEX. Attaques contre lui avec avantage ; un coup au contact est un critique.'],
  epuise: ['😩', 'Épuisé', 'Désavantage aux tests de caractéristique (et pire si l\'épuisement s\'aggrave).'],
  concentration: ['🔮', 'Concentré', 'Maintient un sort. S\'il subit des dégâts : sauvegarde de CON (DD 10, ou la moitié des dégâts si c\'est plus) pour le garder.'],
};
const etatsDe = (t) => (t && Array.isArray(t.etats) ? t.etats.filter((k) => ETATS_UI[k]) : []);
const iconesEtats = (t) => etatsDe(t).map((k) => ETATS_UI[k][0]).join('');
const bulleEtat = (k) => `${ETATS_UI[k][1]} : ${ETATS_UI[k][2]}`;

/** Icônes des états au-dessus d'un pion de la carte (survol : l'effet). */
function remplirEtatsPion(box, t) {
  if (!box) return;
  const list = etatsDe(t);
  const key = list.join();
  if (box.dataset.key === key) return;
  box.dataset.key = key;
  box.replaceChildren(...list.map((k) => el('span', { class: 'etat-ico', title: bulleEtat(k), text: ETATS_UI[k][0] })));
}

/** Pastilles cliquables : un état est actif s'il est sur tous les pions donnés ; un clic le pose (ou le retire) sur tous. */
function chipsEtats(box, tokens) {
  box.replaceChildren(...Object.entries(ETATS_UI).map(([k, [ico, nom]]) => {
    const tous = tokens.length && tokens.every((t) => etatsDe(t).includes(k));
    const certains = !tous && tokens.some((t) => etatsDe(t).includes(k));
    return el('button', {
      type: 'button', class: 'chip etat-chip' + (tous ? ' active' : certains ? ' partiel' : ''), title: bulleEtat(k),
      onclick: () => { for (const t of tokens) if (etatsDe(t).includes(k) === tous) socket.emit('token:etat', { id: t.id, etat: k, actif: !tous }); },
    }, ico + ' ' + nom);
  }));
}

function renderPionEtats() {
  const t = S && S.tokens[pionId];
  if (t) chipsEtats($('#pion-etats'), [t]);
}
function renderDmgEtats() {
  if ($('#dmg-pop').hidden || !S) return;
  const tokens = [...dmgTargets].map((id) => S.tokens[id]).filter(Boolean);
  chipsEtats($('#dmg-etats'), tokens);
  const ic = tokens.length === 1 ? iconesEtats(tokens[0]) : '';
  $('#dmg-etats-resume').textContent = ic;
}

// ------------------------------------------------------------------ jets de sauvegarde contre la mort (fiche)
function renderMort() {
  const c = S && S.characters[ficheId];
  const box = $('#mort-box');
  const show = !!c && !c.resume && Number(c.pv) <= 0;
  box.hidden = !show;
  if (!show) return;
  const m = c.mort || { ok: 0, ko: 0 };
  const cases = (sel, n, cle) => $(sel).replaceChildren(...[0, 1, 2].map((i) => el('button', {
    type: 'button', class: 'mort-case' + (i < n ? ' coche' : ''), disabled: me.role !== 'mj',
    title: me.role === 'mj' ? 'Cliquer pour corriger' : '',
    onclick: () => socket.emit('mort:regler', { id: c.id, [cle]: i < n && i === n - 1 ? i : i + 1 }),
  }, i < n ? (cle === 'ok' ? '✓' : '✗') : '')));
  cases('#mort-ok', m.ok, 'ok');
  cases('#mort-ko', m.ko, 'ko');
  $('#mort-etat').textContent = m.mort ? '☠ Mort. Seule une magie puissante peut encore le ramener.'
    : m.stable ? '🩹 Stabilisé : inconscient, mais hors de danger. Il se réveillera avec 1 PV dans 1d4 heures, ou dès qu\'il est soigné.'
      : '💤 Inconscient : lance un jet à chacun de tes tours.';
  $('#mort-box').classList.toggle('mort', !!m.mort);
  $('#mort-jet').disabled = !!(m.mort || m.stable);
  $('#mort-stable').hidden = me.role !== 'mj' || !!(m.mort || m.stable);
}
$('#mort-jet').addEventListener('click', () => {
  if (ficheId) socket.emit('mort:jet', { id: ficheId }, (res) => { if (res && !res.ok) toast(res.error); });
});
$('#mort-stable').addEventListener('click', () => { if (ficheId) socket.emit('mort:regler', { id: ficheId, stable: true }); });

// ------------------------------------------------------------------ bourse (fiche) : total converti en pièces d'or
function renderBourse() {
  const c = S && S.characters[ficheId];
  if (!c || c.resume) return;
  const po = (Number(c.pp) || 0) * 10 + (Number(c.po) || 0) + (Number(c.pa) || 0) / 10 + (Number(c.pc) || 0) / 100;
  $('#bourse-total').textContent = `Soit ${po.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} po en tout · 1 pp = 10 po = 100 pa = 1 000 pc`;
}

// On complète le rendu de la fiche et de l'onglet Pion
{
  const renderSheetBase = renderSheet;
  renderSheet = function () { renderSheetBase(); renderMort(); renderBourse(); };
  const renderPionBase = renderPion;
  renderPion = function () { renderPionBase(); if (S && S.tokens[pionId]) renderPionEtats(); };
  const renderDegatsBase = renderDegats;
  renderDegats = function () { renderDegatsBase(); renderDmgEtats(); };
}
socket.on('state', () => { if (me.role) { renderMort(); renderBourse(); } });
