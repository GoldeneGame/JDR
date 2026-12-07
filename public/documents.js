'use strict';
/* Documents : le MJ montre une lettre, une carte au trésor, un portrait… à un joueur ou à tous ; chacun les retrouve dans l'onglet Docs. */

let docPour = null; // destinataires choisis dans le formulaire : null = tous, sinon liste d'ids (vide = brouillon)
let docImage = null;

/** Pastilles « Tous » + un personnage chacune. pour : null (tous) ou liste ; onChange reçoit la nouvelle valeur. */
function chipsDestinataires(box, pour, onChange) {
  const chars = Object.values(S.characters);
  box.replaceChildren(
    el('button', { type: 'button', class: 'chip' + (pour === null ? ' active' : ''), onclick: () => onChange(pour === null ? [] : null) }, '👥 Tous'),
    ...chars.map((c) => {
      const actif = pour !== null && pour.includes(c.id);
      return el('button', {
        type: 'button', class: 'chip' + (actif ? ' active' : ''), style: { borderColor: c.couleur },
        onclick: () => {
          const base = pour === null ? [] : pour.slice();
          onChange(actif ? base.filter((x) => x !== c.id) : [...base, c.id]);
        },
      }, c.name);
    }));
}

function quiVoit(d) {
  if (!d.pour) return '👥 Tous';
  if (!d.pour.length) return '🔒 Brouillon (personne)';
  return '👤 ' + d.pour.map((id) => (S.characters[id] ? S.characters[id].name : '?')).join(', ');
}

function renderDocs() {
  if (!S || !me.role) return;
  const docs = (S.documents || []).slice().sort((a, b) => b.t - a.t);
  $('#docs-empty').hidden = docs.length > 0;
  const isMj = me.role === 'mj';
  if (isMj && $('#doc-create').open) chipsDestinataires($('#doc-pour'), docPour, (v) => { docPour = v; renderDocs(); });
  if ($('#docs-list').contains(document.activeElement)) return;
  $('#docs-list').replaceChildren(...docs.map((d) => el('li', { class: 'doc-item' },
    el('button', { type: 'button', class: 'doc-ouvrir', title: 'Lire', onclick: () => ouvrirDoc(d.id) },
      d.image ? el('img', { src: d.image, alt: '', class: 'doc-thumb' }) : el('span', { class: 'doc-thumb doc-thumb-txt', text: '📜' }),
      el('span', { class: 'col0 grow' },
        el('strong', { text: d.titre }),
        el('span', { class: 'muted tiny', text: new Date(d.t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + (isMj ? ' · ' + quiVoit(d) : '') }))),
    isMj ? el('span', { class: 'doc-mj' },
      el('select', {
        class: 'doc-partage', title: 'Montrer à…',
        onchange: (ev) => {
          const v = ev.target.value;
          ev.target.value = '';
          if (!v) return;
          const pour = v === '*' ? null : v === '-' ? [] : [...new Set([...(d.pour || []), v])];
          socket.emit('doc:partager', { id: d.id, pour });
        },
      }, el('option', { value: '', text: '👁 Montrer…' }), el('option', { value: '*', text: '👥 À tous' }),
      ...Object.values(S.characters).map((c) => el('option', { value: c.id, text: '👤 Aussi à ' + c.name })),
      el('option', { value: '-', text: '🔒 Ne plus le montrer' })),
      el('button', { type: 'button', class: 'tiny-btn', title: 'Supprimer', onclick: () => { if (confirm(`Supprimer le document « ${d.titre} » ?`)) socket.emit('doc:supprimer', { id: d.id }); } }, '🗑')) : null)));
}

function ouvrirDoc(id) {
  const d = (S.documents || []).find((x) => x.id === id);
  if (!d) return;
  $('#doc-view-titre').textContent = d.titre;
  const img = $('#doc-view-img');
  img.hidden = !d.image;
  if (d.image) img.src = d.image; else img.removeAttribute('src');
  $('#doc-view-texte').textContent = d.texte || '';
  $('#doc-view-texte').hidden = !d.texte;
  $('#doc-view').hidden = false;
}
const fermerDoc = () => { $('#doc-view').hidden = true; };
$('#doc-view-close').addEventListener('click', fermerDoc);
$('#doc-view').addEventListener('click', (ev) => { if (ev.target.id === 'doc-view') fermerDoc(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !$('#doc-view').hidden) fermerDoc(); });
// l'image en grand : un clic l'ouvre dans un nouvel onglet
$('#doc-view-img').addEventListener('click', (ev) => window.open(ev.target.src, '_blank'));

socket.on('doc:recu', ({ id }) => {
  // l'état (avec le document) arrive juste avant ; on laisse le temps au rendu
  setTimeout(() => {
    const d = S && (S.documents || []).find((x) => x.id === id);
    if (!d) return;
    toast(`📜 Le MJ te montre : ${d.titre}`);
    if ($('#tab-docs').hidden) $('.side-tabs [data-tab="docs"]').classList.add('unread');
    ouvrirDoc(id);
  }, 150);
});
$('.side-tabs [data-tab="docs"]').addEventListener('click', (ev) => { ev.currentTarget.classList.remove('unread'); renderDocs(); });

// ---- création (MJ)
$('#doc-create').addEventListener('toggle', renderDocs);
$('#doc-file').addEventListener('change', (ev) => {
  const file = ev.target.files[0];
  docImage = null;
  $('#doc-file-nom').textContent = '';
  if (!file) return;
  readImage(file).then((im) => { docImage = im.data; $('#doc-file-nom').textContent = '🖼 ' + file.name; },
    (e) => { toast(e.message); ev.target.value = ''; });
});
$('#doc-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (!$('#doc-texte').value.trim() && !docImage) return toast('Ajoute un texte ou une image.');
  toast('Envoi du document…');
  socket.emit('doc:creer', { titre: $('#doc-titre').value, texte: $('#doc-texte').value, data: docImage, pour: docPour }, (res) => {
    if (res && !res.ok) return toast(res.error);
    $('#doc-form').reset();
    docImage = null;
    $('#doc-file-nom').textContent = '';
    toast(docPour && !docPour.length ? 'Document rangé (montré à personne pour l\'instant).' : 'Document montré !');
  });
});

socket.on('state', renderDocs);
