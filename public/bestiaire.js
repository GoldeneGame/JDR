'use strict';
/* Bestiaire personnalisé : le MJ crée ses propres monstres (PV, CA, attaque, dessin), qui rejoignent la liste du menu 👹 Monstres. */

const FP_LISTE = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
let moEditId = null; // monstre en cours de modification (null = création)
let moeImage; // image du monstre : undefined = inchangée, null = retirée, sinon data URL (nouvelle) ou /images/… (actuelle)

(function construireFormulaire() {
  $('#moe-visuel').replaceChildren(...MO.LISTE.map((id) => el('option', { value: id, text: MO.NOMS[id] })));
  $('#moe-cadre').replaceChildren(...CADRES.map(([k, nom]) => el('option', { value: k, text: nom })));
  $('#moe-fp').replaceChildren(...FP_LISTE.map((f) => el('option', { value: f, text: f })));
  $('#moe-fp').value = '1';
  $('#moe-cadre').value = 'sang';
  // bouton pour partir d'un monstre existant
  $('#mo-edit').prepend(el('button', {
    type: 'button', class: 'small', title: 'Remplit le formulaire avec le monstre choisi en haut du panneau, pour en faire une variante',
    onclick: () => {
      const m = ((S && S.bestiaire) || []).find((x) => x.id === $('#monster-model').value);
      if (!m) return;
      remplirMonstre({ ...m, nom: m.perso ? m.nom + ' (variante)' : m.nom + ' d\'élite' });
      moEditId = null;
      majTitreEdition();
    },
  }, '⧉ Partir du monstre sélectionné'));
})();

function apercuMonstre() {
  const v = moeImage || $('#moe-visuel').value;
  const box = $('#mo-edit-apercu');
  if (box.dataset.mo !== v) {
    box.dataset.mo = v;
    if (moeImage) box.replaceChildren(el('img', { class: 'mo-img', src: moeImage, alt: '' })); else box.innerHTML = MO.svg(v, 'pied', 'edition');
  }
  $('#moe-image-retirer').hidden = !moeImage;
  $('#moe-visuel').disabled = !!moeImage;
}
$('#moe-image').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  try { moeImage = await imagePourPion(f); apercuMonstre(); } catch (e) { toast(e.message); }
});
$('#moe-image-retirer').addEventListener('click', () => { moeImage = null; apercuMonstre(); });
$('#moe-visuel').addEventListener('change', apercuMonstre);

function remplirMonstre(m) {
  $('#moe-nom').value = m.nom || '';
  $('#moe-visuel').value = m.visuel || (MO.LISTE.includes(m.id) ? m.id : 'gobelin');
  $('#moe-fp').value = FP_LISTE.includes(String(m.fp)) ? String(m.fp) : '1';
  $('#moe-pv').value = m.pv || '';
  $('#moe-ca').value = m.ca ?? 12;
  $('#moe-dex').value = m.dex ?? 0;
  $('#moe-attaque').value = m.attaque || '';
  $('#moe-degats').value = m.degats || '';
  $('#moe-taille').value = String(m.taille || 1);
  if (!$('#moe-taille').value) $('#moe-taille').value = '1';
  $('#moe-cadre').value = m.cadre || 'sang';
  $('#moe-couleur').value = /^#[0-9a-f]{6}$/i.test(m.couleur || '') ? m.couleur : '#6a3a3a';
  $('#moe-emb').value = m.emb || '👾';
  $('#moe-notes').value = m.notes || '';
  moeImage = m.image || undefined;
  apercuMonstre();
}
function majTitreEdition() {
  $('#mo-edit-titre').textContent = moEditId ? `✏ Modifier « ${$('#moe-nom').value} »` : '➕ Créer un monstre';
  $('#moe-annuler').hidden = !moEditId;
  $('#moe-ok').textContent = moEditId ? 'Enregistrer les modifications' : 'Enregistrer le monstre';
}
function viderFormulaire() {
  moEditId = null;
  $('#mo-edit').reset();
  $('#moe-fp').value = '1';
  $('#moe-cadre').value = 'sang';
  moeImage = undefined;
  apercuMonstre();
  majTitreEdition();
}
$('#moe-annuler').addEventListener('click', viderFormulaire);

$('#mo-edit').addEventListener('submit', (ev) => {
  ev.preventDefault();
  socket.emit('bestiaire:enregistrer', {
    id: moEditId, nom: $('#moe-nom').value, visuel: $('#moe-visuel').value, fp: $('#moe-fp').value,
    pv: $('#moe-pv').value, ca: $('#moe-ca').value, dex: $('#moe-dex').value,
    attaque: $('#moe-attaque').value, degats: $('#moe-degats').value, taille: $('#moe-taille').value,
    cadre: $('#moe-cadre').value, couleur: $('#moe-couleur').value, emb: $('#moe-emb').value, notes: $('#moe-notes').value,
    // nouvelle image (data URL) ou retrait (null) ; sinon le serveur garde l'actuelle
    ...(moeImage === null ? { image: null } : moeImage && moeImage.startsWith('data:') ? { image: moeImage } : {}),
  }, (res) => {
    if (res && !res.ok) return toast(res.error);
    toast(moEditId ? 'Monstre modifié.' : 'Monstre ajouté à ton bestiaire !');
    viderFormulaire();
    $('#mo-edit-box').open = false;
    // on le sélectionne pour pouvoir l'ajouter tout de suite
    // (la liste n'est reconstruite qu'à l'arrivée du nouvel état : on attend que l'option existe)
    let essais = 0;
    const choisir = () => {
      renderBestiaire();
      const sel = $('#monster-model');
      if ([...sel.options].some((o) => o.value === res.id)) { sel.value = res.id; renderBestiaire(); } else if (++essais < 30) setTimeout(choisir, 100);
    };
    setTimeout(choisir, 50);
  });
});

function renderMonstresPerso() {
  if (me.role !== 'mj' || !S || !S.bestiaire) return;
  const perso = S.bestiaire.filter((m) => m.perso);
  const key = JSON.stringify(perso);
  if (key === renderMonstresPerso.key) return; // rien de changé : on ne redessine pas
  renderMonstresPerso.key = key;
  $('#mo-perso-empty').hidden = perso.length > 0;
  $('#mo-perso-list').replaceChildren(...perso.map((m) => {
    const vis = el('span', { class: 'mo-mini' });
    if (m.image) vis.append(el('img', { class: 'mo-img rond', src: m.image, alt: '' })); else vis.innerHTML = MO.svg(m.visuel, 'buste', 'liste-' + m.id);
    return el('li', {},
      vis,
      el('span', { class: 'grow col0' }, el('span', { text: `${m.emb} ${m.nom}` }),
        el('span', { class: 'muted tiny', text: `FP ${m.fp} · ${m.pvMoyen} PV · CA ${m.ca} · ${m.attaque} (${m.degats})` })),
      el('button', {
        type: 'button', class: 'tiny-btn', title: 'Poser ce monstre sur la carte (avec les options ci-dessus)',
        onclick: () => { $('#monster-model').value = m.id; renderBestiaire(); $('#monster-form').requestSubmit(); },
      }, '＋'),
      el('button', {
        type: 'button', class: 'tiny-btn', title: 'Modifier',
        onclick: () => { remplirMonstre(m); moEditId = m.id; majTitreEdition(); $('#mo-edit-box').open = true; $('#moe-nom').focus(); },
      }, '✏'),
      el('button', {
        type: 'button', class: 'tiny-btn', title: 'Supprimer du bestiaire (les pions déjà posés restent)',
        onclick: () => { if (confirm(`Supprimer « ${m.nom} » de ton bestiaire ?`)) { if (moEditId === m.id) viderFormulaire(); socket.emit('bestiaire:supprimer', { id: m.id }); } },
      }, '🗑'));
  }));
}
apercuMonstre();
socket.on('state', renderMonstresPerso);
