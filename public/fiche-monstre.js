'use strict';
/* Fiche d'un monstre ou d'un PNJ (MJ) : tout se modifie, comme la fiche d'un personnage.
   Nom, clan, taille, couleur, PV / PV max / PV temporaires, CA, vitesse, caractéristiques, attaque et dégâts,
   capacités, notes secrètes. Les joueurs ne reçoivent jamais la fiche (seulement l'état de santé). */

const CARACS = [['for', 'FOR'], ['dex', 'DEX'], ['con', 'CON'], ['int', 'INT'], ['sag', 'SAG'], ['cha', 'CHA']];
const TAILLES_FICHE = [['0.5', 'Minuscule'], ['0.75', 'Petit'], ['1', 'Moyen'], ['2', 'Grand'], ['3', 'Très grand'], ['4', 'Gigantesque']];
let ficheMoId = null;
const modTexte = (v) => { const m = Math.floor((Number(v) - 10) / 2); return (m >= 0 ? '+' : '') + m; };

const ficheMo = el('div', { id: 'fiche-mo', class: 'fiche-mo mj-only', hidden: true });
document.body.append(ficheMo);

/** Caractéristiques connues d'un pion : sa fiche, sinon la DEX de son modèle du bestiaire. */
function caracsDe(t) {
  if (t.stats) return { ...t.stats };
  const m = t.modele && ((S && S.bestiaire) || []).find((x) => x.id === t.modele);
  const out = { for: 10, dex: 10, con: 10, int: 10, sag: 10, cha: 10 };
  if (m && m.dex) out.dex = 10 + 2 * m.dex;
  return out;
}

function openFicheMonstre(id) {
  const t = S && S.tokens[id];
  if (!t || me.role !== 'mj') return;
  if (t.ownerId) { ficheId = t.ownerId; showTab('fiche'); renderSheet(); return; } // un joueur : sa fiche de personnage
  ficheMoId = id;
  const st = caracsDe(t);
  const champ = (lib, input, titre) => el('label', { class: 'fm-champ', title: titre || '' }, el('span', { text: lib }), input);
  const nombre = (name, v, min, max, ph = '') => el('input', { type: 'number', name, value: v ?? '', min, max, placeholder: ph, class: 'w70' });
  const mods = {};
  ficheMo.replaceChildren(
    el('div', { class: 'fm-head' },
      miniToken(t, 34),
      el('input', { name: 'label', value: t.label, maxlength: 30, class: 'fm-nom', title: 'Nom du pion' }),
      el('button', { type: 'button', class: 'tiny-btn', title: 'Fermer (Échap)', onclick: fermerFicheMonstre }, '✕')),
    el('form', { class: 'fm-corps', onsubmit: (ev) => { ev.preventDefault(); enregistrerFicheMonstre(); } },
      el('div', { class: 'fm-ligne' },
        champ('Clan', el('select', { name: 'camp' }, ...[['monstre', '👹 Monstre'], ['pnj', '🧑 PNJ'], ['equipe', '🛡 Équipe']].map(([v, n]) => el('option', { value: v, text: n, selected: (t.camp || 'pnj') === v })))),
        champ('Taille', el('select', { name: 'taille' }, ...TAILLES_FICHE.map(([v, n]) => el('option', { value: v, text: n, selected: Number(v) === Number(t.taille || 1) })))),
        champ('Couleur', el('input', { type: 'color', name: 'couleur', value: /^#[0-9a-f]{6}$/i.test(t.couleur) ? t.couleur : '#8b1e1e' })),
        el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'cache', checked: !!t.cache }), ' Caché')),
      el('div', { class: 'fm-ligne fm-vie' },
        champ('❤ PV', nombre('pv', t.pvMax ? t.pv : '', 0, 9999, '—')),
        champ('/ max', nombre('pvMax', t.pvMax || '', 1, 9999, '—'), 'Laisse vide pour un pion sans PV'),
        champ('🛡 Temp.', nombre('pvTemp', t.pvTemp || 0, 0, 999), 'PV temporaires : absorbent les dégâts en premier'),
        champ('CA', nombre('ca', t.ca ?? 10, 0, 50)),
        champ('Vitesse', nombre('vitesse', t.vitesse ?? 9, 0, 99), 'En mètres par tour')),
      el('div', { class: 'fm-caracs' }, ...CARACS.map(([k, n]) => {
        const m = el('span', { class: 'fm-mod', text: modTexte(st[k]) });
        mods[k] = m;
        const inp = el('input', { type: 'number', name: 'st-' + k, value: st[k], min: 1, max: 30, oninput: (ev) => { m.textContent = modTexte(ev.target.value || 10); } });
        return el('label', { class: 'fm-carac' }, el('span', { class: 'fm-carac-nom', text: n }), inp, m);
      })),
      el('div', { class: 'fm-ligne' },
        champ('⚔ Attaque', el('input', { name: 'attaque', value: t.attaque || '', maxlength: 60, placeholder: 'Griffes +5', class: 'grow' }), 'Nom de l\'attaque suivi du bonus pour toucher'),
        champ('Dégâts', el('input', { name: 'degats', value: t.degats || '', maxlength: 40, placeholder: '2d6+3', class: 'w90' })),
        el('button', { type: 'button', class: 'tiny-btn', title: 'Lancer l\'attaque', onclick: () => { const f = lireFiche(); monsterAttack({ ...t, label: f.label, attaque: f.attaque, degats: f.degats }); } }, '🎲')),
      el('label', { class: 'area' }, 'Capacités (sorts, résistances, actions spéciales)', el('textarea', { name: 'capacites', rows: 3, maxlength: 3000, value: t.capacites || '' })),
      el('label', { class: 'area' }, '📝 Notes du MJ (tactique, secrets)', el('textarea', { name: 'notes', rows: 2, maxlength: 3000, value: t.notes || '' })),
      el('div', { class: 'row wrap fm-actions' },
        el('button', { type: 'button', class: 'small', title: 'Apparence du pion (dessin, image, cadre…)', onclick: () => { openPion(t.id); } }, '🎨 Apparence'),
        el('button', { type: 'button', class: 'small', title: 'Ajoute ce monstre (avec ses modifications) à ton bestiaire, pour en poser d\'autres', onclick: () => {
          enregistrerFicheMonstre(() => socket.emit('bestiaire:depuisPion', { id: t.id }, (res) => toast(res && res.ok ? `⭐ « ${res.nom} » ajouté à ton bestiaire.` : (res && res.error) || 'Erreur.')));
        } }, '⭐ Dans mon bestiaire'),
        el('span', { class: 'spacer' }),
        el('button', { class: 'primary' }, 'Enregistrer'))));
  ficheMo.hidden = false;
  ficheMo.querySelector('.fm-nom').focus();
}

function lireFiche() {
  const v = (n) => { const e = ficheMo.querySelector(`[name="${n}"]`); return e ? (e.type === 'checkbox' ? e.checked : e.value) : undefined; };
  const stats = {};
  for (const [k] of CARACS) stats[k] = Number(v('st-' + k)) || 10;
  return {
    label: v('label'), camp: v('camp'), taille: v('taille'), couleur: v('couleur'), cache: v('cache'),
    pv: v('pv'), pvMax: v('pvMax'), pvTemp: v('pvTemp'), ca: v('ca'), vitesse: v('vitesse'),
    stats, attaque: v('attaque'), degats: v('degats'), capacites: v('capacites'), notes: v('notes'),
  };
}

function enregistrerFicheMonstre(ensuite) {
  const t = S.tokens[ficheMoId];
  if (!t) return fermerFicheMonstre();
  const f = lireFiche();
  const p = { id: t.id, label: f.label, camp: f.camp, taille: f.taille, couleur: f.couleur, cache: f.cache, ca: f.ca, vitesse: f.vitesse,
    stats: f.stats, attaque: f.attaque, degats: f.degats, capacites: f.capacites, notes: f.notes };
  if (String(f.pvMax).trim() === '') { if (t.pvMax) p.sansPv = true; } else {
    p.pvMax = f.pvMax;
    p.pv = String(f.pv).trim() === '' ? f.pvMax : f.pv;
    p.pvTemp = f.pvTemp || 0;
  }
  socket.emit('token:update', p);
  toast('📋 Fiche enregistrée.');
  if (typeof ensuite === 'function') setTimeout(ensuite, 150); else fermerFicheMonstre();
}
function fermerFicheMonstre() { ficheMo.hidden = true; ficheMoId = null; }
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !ficheMo.hidden) fermerFicheMonstre(); });
// le pion a disparu : on ferme
socket.on('state', () => { if (ficheMoId && S && !S.tokens[ficheMoId]) fermerFicheMonstre(); });
// on peut déplacer la fenêtre par son titre
ficheMo.addEventListener('pointerdown', (ev) => {
  if (!ev.target.closest('.fm-head') || ev.target.closest('input, button')) return;
  const ox = ev.clientX - ficheMo.offsetLeft;
  const oy = ev.clientY - ficheMo.offsetTop;
  const move = (e) => { ficheMo.style.left = (e.clientX - ox) + 'px'; ficheMo.style.top = (e.clientY - oy) + 'px'; ficheMo.style.transform = 'none'; };
  const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up);
});

// ---- accès : fenêtre Dégâts & soins (un seul pion) et liste des pions
{
  const base = renderDegats;
  renderDegats = function () {
    base();
    if ($('#dmg-pop').hidden || dmgTargets.size !== 1) return;
    const t = S.tokens[[...dmgTargets][0]];
    if (!t) return;
    $('#dmg-monster').prepend(el('button', { type: 'button', class: 'small', title: t.ownerId ? 'Ouvrir la fiche du personnage' : 'Modifier toute la fiche : PV, CA, caractéristiques, attaque, capacités…',
      onclick: () => { closeDegats(); openFicheMonstre(t.id); } }, t.ownerId ? '📜 Fiche' : '📋 Fiche'));
  };
}
{
  const base = renderMj;
  renderMj = function () {
    base();
    if (!S) return;
    for (const li of $$('#token-list li')) {
      const t = S.tokens[li.dataset.id];
      if (!t || t.ownerId || li.querySelector('.fm-btn')) continue;
      li.querySelector('.grow').after(el('button', { class: 'tiny-btn fm-btn', title: 'Fiche du monstre (tout modifier)', onclick: () => openFicheMonstre(t.id) }, '📋'));
    }
  };
}
