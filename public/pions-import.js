'use strict';
/* Pions importés : le MJ pose ses propres images comme PNJ ou monstres.
   - formulaire « Ajouter un pion » : une image en option, recadrée en carré ;
   - glisser-déposer d'images sur la carte : un pion par image, à l'endroit du dépôt, avec les réglages du formulaire ;
   - bestiaire perso : un monstre peut avoir son image (voir bestiaire.js). */

/** Lit une image et la ramène à un carré de 256 px (recadrage centré, transparence gardée) : data URL. */
function imagePourPion(file, cote = 256) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return reject(new Error('Choisis une image (PNG, JPG, WEBP ou GIF).'));
    if (file.size > 25e6) return reject(new Error('Image trop lourde (25 Mo au plus).'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const c = Math.min(img.naturalWidth, img.naturalHeight);
      if (!c) return reject(new Error('Image illisible.'));
      const out = document.createElement('canvas');
      out.width = out.height = cote;
      out.getContext('2d').drawImage(img, (img.naturalWidth - c) / 2, (img.naturalHeight - c) / 2, c, c, 0, 0, cote, cote);
      let data = out.toDataURL('image/webp', 0.88);
      if (!data.startsWith('data:image/webp')) data = out.toDataURL('image/png');
      resolve(data);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible.')); };
    img.src = url;
  });
}

/** Nom de pion tiré d'un nom de fichier : « orc_chef-2.png » → « Orc chef 2 ». */
const nomDeFichier = (f) => {
  const n = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);
  return n ? n[0].toUpperCase() + n.slice(1) : 'Pion';
};

// ---- formulaire « Ajouter un pion »
let tokenImage = null; // data URL de l'image choisie
function majImagePion() {
  const box = $('#token-img-apercu');
  box.hidden = !tokenImage;
  box.style.backgroundImage = tokenImage ? `url("${tokenImage}")` : '';
  $('#token-img-retirer').hidden = !tokenImage;
  $('#token-img-btn').textContent = tokenImage ? '🖼 Changer' : '🖼 Image…';
}
$('#token-img-btn').addEventListener('click', () => $('#token-img').click());
$('#token-img').addEventListener('change', async (ev) => {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  try {
    tokenImage = await imagePourPion(f);
    if (!$('#token-name').value.trim()) $('#token-name').value = nomDeFichier(f);
    majImagePion();
  } catch (e) { toast(e.message); }
});
$('#token-img-retirer').addEventListener('click', () => { tokenImage = null; majImagePion(); });
// le clan choisi règle la couleur par défaut (rouge sang pour un monstre, brun pour un PNJ) tant que le MJ ne l'a pas touchée
$('#token-color').addEventListener('input', (ev) => { ev.target.dataset.touche = '1'; });
$('#token-camp').addEventListener('change', (ev) => {
  if ($('#token-color').dataset.touche) return;
  $('#token-color').value = ({ monstre: '#8b1e1e', pnj: '#7a6a4a', equipe: '#24456b' })[ev.target.value] || '#8b1e1e';
});

/** Réglages communs du formulaire (clan, taille, PV, CA, caché, couleur). */
const reglagesPion = () => ({
  couleur: $('#token-color').value, taille: $('#token-size').value, cache: $('#token-hidden').checked,
  pv: $('#token-pv').value, ca: $('#token-ca').value, camp: $('#token-camp').value,
});

$('#token-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const bouton = $('#token-form button.primary');
  bouton.disabled = true;
  socket.emit('token:add', { label: $('#token-name').value, ...reglagesPion(), image: tokenImage || undefined }, (res) => {
    bouton.disabled = false;
    if (res && !res.ok) return toast(res.error);
    $('#token-name').value = '';
    tokenImage = null;
    majImagePion();
  });
});
majImagePion();

// ---- glisser-déposer d'images sur la carte (MJ)
(function depotSurCarte() {
  const zone = $('#map-wrap') || $('#map').parentElement;
  const avecImages = (ev) => me.role === 'mj' && S && S.scene && [...(ev.dataTransfer?.items || [])].some((i) => i.kind === 'file' && i.type.startsWith('image/'));
  zone.addEventListener('dragover', (ev) => {
    if (!avecImages(ev)) return;
    ev.preventDefault();
    ev.dataTransfer.dropEffect = 'copy';
    $('#map').classList.add('depot-pion');
  });
  zone.addEventListener('dragleave', (ev) => { if (!zone.contains(ev.relatedTarget)) $('#map').classList.remove('depot-pion'); });
  zone.addEventListener('drop', async (ev) => {
    $('#map').classList.remove('depot-pion');
    if (me.role !== 'mj' || !S || !S.scene) return;
    const fichiers = [...ev.dataTransfer.files].filter((f) => f.type.startsWith('image/')).slice(0, 12);
    if (!fichiers.length) return;
    ev.preventDefault();
    const r = $('#map').getBoundingClientRect();
    const x0 = clamp(((ev.clientX - r.left) / r.width) * 100, 0, 100);
    const y0 = clamp(((ev.clientY - r.top) / r.height) * 100, 0, 100);
    const reglages = reglagesPion();
    // plusieurs images : en rang, une case d'écart environ
    const pas = S.scene.cols ? 100 / S.scene.cols : 4;
    let poses = 0;
    for (const [i, f] of fichiers.entries()) {
      try {
        const image = await imagePourPion(f);
        const res = await new Promise((ok) => socket.emit('token:add', {
          label: nomDeFichier(f), ...reglages, image, x: clamp(x0 + i * pas, 0, 100), y: y0,
        }, ok));
        if (res && !res.ok) toast(res.error); else poses++;
      } catch (e) { toast(`${f.name} : ${e.message}`); }
    }
    if (poses) toast(`${poses} pion${poses > 1 ? 's' : ''}${({ monstre: ' monstre', pnj: ' PNJ' })[reglages.camp] || ''} posé${poses > 1 ? 's' : ''} sur la carte.`);
  });
})();
