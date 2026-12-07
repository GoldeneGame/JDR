'use strict';
/* Butin : le MJ partage pièces et XP entre les personnages (menu 💰 Butin). */

const butinExclus = new Set(); // personnages décochés (tous cochés par défaut, y compris les nouveaux)

function renderButin() {
  if (me.role !== 'mj' || !S || $('#mjp-butin').hidden) return;
  const chars = Object.values(S.characters);
  $('#butin-qui').replaceChildren(...(chars.length ? chars.map((c) => el('button', {
    type: 'button', class: 'chip' + (butinExclus.has(c.id) ? '' : ' active'), style: { borderColor: c.couleur },
    onclick: () => { if (butinExclus.has(c.id)) butinExclus.delete(c.id); else butinExclus.add(c.id); renderButin(); },
  }, (c.online ? '🟢 ' : '') + c.name)) : [el('span', { class: 'muted tiny', text: 'Aucun personnage.' })]));
  $('#butin-bourses').replaceChildren(...chars.map((c) => el('li', {},
    el('span', { class: 'grow', style: { color: c.couleur }, text: c.name }),
    el('span', { text: ['pp', 'po', 'pa', 'pc'].filter((k) => Number(c[k])).map((k) => `${c[k]} ${k}`).join(' · ') || 'bourse vide' }),
    el('span', { class: 'muted', text: ` · ${c.xp || 0} XP` }))));
}

$('#butin-ok').addEventListener('click', () => {
  const cibles = Object.keys(S.characters).filter((id) => !butinExclus.has(id));
  const pieces = {};
  for (const k of ['pp', 'po', 'pa', 'pc']) pieces[k] = Number($('#butin-' + k).value) || 0;
  socket.emit('butin:distribuer', { cibles, pieces, xp: Number($('#butin-xp').value) || 0 }, (res) => {
    if (res && !res.ok) return toast(res.error);
    for (const k of ['pp', 'po', 'pa', 'pc', 'xp']) $('#butin-' + k).value = '';
    toast(res && res.restes && res.restes.length ? `Butin partagé. Reste : ${res.restes.join(', ')}.` : 'Butin partagé !');
  });
});
$('#mj-menu [data-panel="butin"]').addEventListener('click', renderButin);
socket.on('state', renderButin);

/** Remplit le panneau Butin (depuis le générateur de trésor) et l'ouvre. */
function preparerButin(pieces) {
  for (const k of ['pp', 'po', 'pa', 'pc']) $('#butin-' + k).value = pieces[k] || '';
  if ($('#mjp-butin').hidden) openPanel('butin');
  renderButin();
}
