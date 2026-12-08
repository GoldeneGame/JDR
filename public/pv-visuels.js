'use strict';
/* Points de vie bien visibles, pour le MJ comme pour les joueurs, sur les personnages comme sur les monstres :
   - barre de vie épaisse sous chaque pion, avec les PV temporaires en bleu et une traînée claire qui fond après un coup ;
   - chiffres dans la barre : tous les pions pour le MJ, les personnages pour les joueurs (les PV des monstres restent secrets) ;
   - mot d'état pour les monstres vus par les joueurs (Indemne, Blessé, Gravement blessé, Agonisant) ;
   - pion en danger (un quart de ses PV ou moins) qui palpite en rouge ;
   - barres du groupe plus lisibles (PV temporaires, danger, éclair quand on est touché). */

/** PV d'un pion tels que ce poste les connaît : { pv, max, temp, chiffres } ou null. */
function infosPv(t) {
  if (!t || !S) return null;
  if (t.ownerId) {
    const c = S.characters[t.ownerId];
    return c && c.pvMax ? { pv: Math.max(0, c.pv), max: c.pvMax, temp: c.pvTemp || 0, chiffres: true } : null;
  }
  if (t.pvMax) return { pv: Math.max(0, t.pv), max: t.pvMax, temp: t.pvTemp || 0, chiffres: me.role === 'mj' };
  if (typeof t.sante === 'number') return { pv: t.sante, max: 1, temp: 0, chiffres: false };
  return null;
}
const etatSante = (h) => (h <= 0 ? 'Hors de combat' : h <= 0.25 ? 'Agonisant' : h <= 0.5 ? 'Gravement blessé' : h < 1 ? 'Blessé' : 'Indemne');

function habillerBarre(e, t) {
  const bar = e.querySelector('.token-hp');
  if (!bar) return;
  const i = infosPv(t);
  if (!i) { e.classList.remove('danger'); e.querySelector('.token-label').style.marginTop = ''; return; }
  // éléments en plus de la barre d'origine (créés une fois)
  if (!bar.querySelector('.token-hp-trail')) {
    // (la barre d'origine reste le premier enfant : app.js la règle par bar.firstChild)
    bar.append(el('div', { class: 'token-hp-trail' }), el('div', { class: 'token-hp-temp' }), el('span', { class: 'token-hp-txt' }));
  }
  const h = clamp(i.pv / i.max, 0, 1);
  const size = parseFloat(e.style.width) || 40;
  const haut = clamp(Math.round(size * 0.22), 9, 16);
  bar.style.height = haut + 'px';
  bar.style.bottom = -(haut + 2) + 'px';
  e.querySelector('.token-label').style.marginTop = (haut + 4) + 'px'; // le nom passe sous la barre
  // traînée : reste sur l'ancienne valeur puis fond (voir CSS) ; remonte d'un coup après un soin
  const trail = bar.querySelector('.token-hp-trail');
  const avant = Number(trail.dataset.h ?? h);
  if (h > avant) { trail.style.transition = 'none'; trail.style.width = h * 100 + '%'; void trail.offsetWidth; trail.style.transition = ''; } else trail.style.width = h * 100 + '%';
  trail.dataset.h = h;
  // PV temporaires : un segment bleu au bout de la barre
  const temp = bar.querySelector('.token-hp-temp');
  const pt = i.temp ? clamp(i.temp / i.max, 0.06, 1) : 0;
  temp.hidden = !pt;
  if (pt) { temp.style.width = pt * 100 + '%'; temp.style.left = Math.min(h, 1 - pt) * 100 + '%'; }
  bar.classList.toggle('avec-temp', !!pt);
  // chiffres (si la barre est assez grande pour les lire)
  const txt = bar.querySelector('.token-hp-txt');
  const lisible = i.chiffres;
  txt.hidden = !lisible;
  if (lisible) {
    txt.textContent = `${i.pv}/${i.max}${i.temp ? ` +${i.temp}` : ''}`;
    txt.style.fontSize = Math.max(8, haut - 2) + 'px';
  }
  e.classList.toggle('danger', h > 0 && h <= 0.25);
  // infobulle : chiffres ou état
  if (!i.chiffres) e.title = `${t.label} — ${etatSante(h)}`;
  else if (t.ownerId) e.title = `${t.label} — ${i.pv}/${i.max} PV${i.temp ? ` (+${i.temp} temporaires)` : ''}`;
}

{
  const base = renderTokens;
  renderTokens = function () {
    base();
    if (!S) return;
    for (const [id, e] of tokenEls) habillerBarre(e, S.tokens[id]);
  };
}

// ---- barres du groupe
{
  const base = renderParty;
  const pvAvant = new Map();
  renderParty = function () {
    base();
    if (!S) return;
    const chars = Object.values(S.characters);
    $$('#party .pc').forEach((box, k) => {
      const c = chars[k];
      if (!c || !c.pvMax) return;
      const hp = box.querySelector('.hp');
      if (!hp) return;
      const h = clamp(c.pv / c.pvMax, 0, 1);
      hp.classList.toggle('danger', h > 0 && h <= 0.25);
      hp.classList.toggle('ko', h <= 0);
      if (c.pvTemp) {
        const pt = clamp(c.pvTemp / c.pvMax, 0.05, 1);
        hp.insertBefore(el('div', { class: 'hp-temp', style: { width: pt * 100 + '%', left: Math.min(h, 1 - pt) * 100 + '%' } }), hp.querySelector('.hp-txt'));
        hp.classList.add('avec-temp');
      }
      // touché ou soigné : un éclair sur sa carte
      const avant = pvAvant.get(c.id);
      if (avant != null && avant !== c.pv) {
        box.classList.remove('pc-touche', 'pc-soigne');
        void box.offsetWidth;
        box.classList.add(c.pv < avant ? 'pc-touche' : 'pc-soigne');
      }
      pvAvant.set(c.id, c.pv);
    });
  };
}
