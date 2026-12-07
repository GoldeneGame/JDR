'use strict';
/* Météo animée sur la carte : pluie, orage (éclairs et tonnerre), neige, blizzard, brouillard qui dérive, braises, cendres, feuilles.
   Réglée par le MJ carte par carte ; dessinée sur chaque écran par-dessus la carte (aucune image à télécharger). */

const METEOS_UI = [
  ['aucune', '☀️', 'Aucune'], ['pluie', '🌧️', 'Pluie'], ['orage', '⛈️', 'Orage'], ['neige', '🌨️', 'Neige'], ['blizzard', '🌬️', 'Blizzard'],
  ['brouillard', '🌫️', 'Brouillard'], ['braises', '🔥', 'Braises'], ['cendres', '🌋', 'Cendres'], ['feuilles', '🍂', 'Feuilles'],
];
// bruit de fond joué avec chaque météo (bruitage, volume)
const METEO_SON = { pluie: ['pluie', 0.8], orage: ['pluie', 1], neige: ['vent', 0.3], blizzard: ['vent', 1], brouillard: ['vent', 0.25], braises: ['feu', 0.35], cendres: ['vent', 0.35], feuilles: ['vent', 0.45] };

const Meteo = (() => {
  const cv = el('canvas', { id: 'meteo-canvas', class: 'meteo-canvas' });
  const flash = el('div', { class: 'meteo-flash' });
  const vp = $('#map-viewport');
  vp.after(cv, flash);
  const ctx = cv.getContext('2d');
  let reglage = { type: 'aucune', intensite: 0.6, vent: 0.3, son: true };
  let parts = [];
  let raf = null;
  let last = 0;
  let prochainEclair = 0;
  let W = 0;
  let H = 0;
  const moinsDeMouvement = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);

  // brume : une tache floue dessinée une fois, réutilisée
  const brume = el('canvas', { width: 256, height: 256 });
  {
    const g = brume.getContext('2d');
    const d = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    d.addColorStop(0, 'rgba(215,220,228,0.9)');
    d.addColorStop(0.5, 'rgba(205,210,220,0.45)');
    d.addColorStop(1, 'rgba(200,205,215,0)');
    g.fillStyle = d;
    g.fillRect(0, 0, 256, 256);
  }

  function taille() {
    const r = vp.getBoundingClientRect();
    const p = vp.parentElement.getBoundingClientRect();
    const pos = { left: r.left - p.left + 'px', top: r.top - p.top + 'px', width: r.width + 'px', height: r.height + 'px' };
    Object.assign(cv.style, pos);
    Object.assign(flash.style, pos);
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width;
    H = r.height;
    cv.width = Math.max(1, Math.round(W * dpr));
    cv.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  new ResizeObserver(() => { taille(); if (reglage.type !== 'aucune') peupler(); }).observe(vp);

  /** Nombre de particules : selon l'intensité et la surface visible. */
  const combien = (base) => Math.round(base * reglage.intensite * Math.max(0.3, (W * H) / 1.2e6) * (moinsDeMouvement ? 0.4 : 1));
  function nouvelle(type, partout) {
    const v = reglage.vent;
    const y0 = partout ? rnd(0, H) : rnd(-40, -5);
    switch (type) {
      case 'pluie': case 'orage': return { x: rnd(-100, W + 100), y: y0, vy: rnd(900, 1300), l: rnd(12, 22), a: rnd(0.25, 0.55) };
      case 'neige': return { x: rnd(-50, W + 50), y: y0, vy: rnd(35, 85), r: rnd(1, 3.4), ph: rnd(0, 6.3), a: rnd(0.55, 0.95) };
      case 'blizzard': return { x: v >= 0 ? rnd(-W * 0.6, W) : rnd(0, W * 1.6), y: partout ? rnd(0, H) : rnd(-H * 0.2, H), vy: rnd(140, 260), r: rnd(0.8, 2.6), ph: rnd(0, 6.3), a: rnd(0.5, 0.9) };
      case 'brouillard': return { x: rnd(-200, W + 200), y: rnd(-100, H + 100), r: rnd(180, 380), vx: rnd(6, 16), a: rnd(0.25, 0.6), ph: rnd(0, 6.3) };
      case 'braises': return { x: rnd(0, W), y: partout ? rnd(0, H) : H + rnd(5, 40), vy: -rnd(30, 90), r: rnd(1, 2.8), ph: rnd(0, 6.3), vie: rnd(2, 6), age: partout ? rnd(0, 3) : 0 };
      case 'cendres': return { x: rnd(-50, W + 50), y: y0, vy: rnd(18, 45), s: rnd(1.5, 4), rot: rnd(0, 6.3), vr: rnd(-2, 2), ph: rnd(0, 6.3), chaude: Math.random() < 0.15 };
      case 'feuilles': return { x: rnd(-50, W + 50), y: y0, vy: rnd(40, 80), s: rnd(5, 9), rot: rnd(0, 6.3), vr: rnd(-3, 3), ph: rnd(0, 6.3), col: hasardFeuille() };
      default: return null;
    }
  }
  const FEUILLES = ['#c0622a', '#d9932e', '#a8431f', '#e0b445', '#8a5a2a', '#7a8a2a'];
  const hasardFeuille = () => FEUILLES[Math.floor(Math.random() * FEUILLES.length)];
  const BASE = { pluie: 420, orage: 650, neige: 260, blizzard: 520, brouillard: 14, braises: 90, cendres: 160, feuilles: 38 };
  function peupler() {
    const t = reglage.type;
    parts = [];
    if (!BASE[t]) return;
    const n = t === 'brouillard' ? Math.round(BASE[t] * (0.5 + reglage.intensite)) : combien(BASE[t]);
    for (let i = 0; i < n; i++) parts.push(nouvelle(t, true));
  }

  function eclair() {
    flash.classList.remove('on');
    void flash.offsetWidth;
    flash.classList.add('on');
    if (reglage.son && typeof Musique !== 'undefined') setTimeout(() => Musique.sfx('tonnerre', 0.35 + reglage.intensite * 0.35), rnd(300, 1600));
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    if (document.hidden) return;
    const t = reglage.type;
    const v = reglage.vent;
    ctx.clearRect(0, 0, W, H);
    // on ne dessine que sur la carte (pas sur le fond noir autour)
    const m = $('#map').getBoundingClientRect();
    const r = vp.getBoundingClientRect();
    const cx = Math.max(0, m.left - r.left);
    const cy = Math.max(0, m.top - r.top);
    const cw = Math.min(W, m.right - r.left) - cx;
    const ch = Math.min(H, m.bottom - r.top) - cy;
    if (cw <= 0 || ch <= 0) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, cw, ch);
    ctx.clip();
    const voile = { pluie: 'rgba(20,30,50,', orage: 'rgba(10,15,35,', blizzard: 'rgba(235,240,248,', cendres: 'rgba(60,40,30,', brouillard: 'rgba(190,196,206,' }[t];
    if (voile) { ctx.fillStyle = voile + ({ blizzard: 0.22, brouillard: 0.12, cendres: 0.12, orage: 0.22 }[t] || 0.1) * reglage.intensite + ')'; ctx.fillRect(cx, cy, cw, ch); }

    if (t === 'pluie' || t === 'orage') {
      const vx = v * 380;
      const ang = Math.atan2(vx, 1100);
      ctx.strokeStyle = 'rgba(180,200,235,0.5)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (const p of parts) {
        p.y += p.vy * dt;
        p.x += vx * dt;
        if (p.y > H + 20 || p.x < -150 || p.x > W + 150) Object.assign(p, nouvelle(t, false), { x: rnd(-150, W + 150) });
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.sin(ang) * p.l, p.y - Math.cos(ang) * p.l);
      }
      ctx.stroke();
      if (t === 'orage' && now > prochainEclair) {
        if (prochainEclair) eclair();
        prochainEclair = now + rnd(5000, 15000) / (0.5 + reglage.intensite);
      }
    } else if (t === 'neige' || t === 'blizzard') {
      const vx = v * (t === 'blizzard' ? 420 : 60);
      ctx.fillStyle = '#fff';
      for (const p of parts) {
        p.ph += dt * 1.6;
        p.y += p.vy * dt;
        p.x += (vx + Math.sin(p.ph) * (t === 'blizzard' ? 40 : 18)) * dt;
        if (p.y > H + 10 || p.x < -W || p.x > W * 2) Object.assign(p, nouvelle(t, false));
        ctx.globalAlpha = p.a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
      }
    } else if (t === 'brouillard') {
      for (const p of parts) {
        p.ph += dt * 0.15;
        p.x += (p.vx * (v >= 0 ? 1 : -1) * (0.4 + Math.abs(v))) * dt;
        p.y += Math.sin(p.ph) * 4 * dt;
        if (p.x - p.r > W + 50) p.x = -p.r - 40;
        if (p.x + p.r < -50) p.x = W + p.r + 40;
        ctx.globalAlpha = p.a * (0.35 + reglage.intensite * 0.65) * (0.8 + Math.sin(p.ph * 2) * 0.2);
        ctx.drawImage(brume, p.x - p.r, p.y - p.r * 0.6, p.r * 2, p.r * 1.2);
      }
    } else if (t === 'braises') {
      ctx.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        p.age += dt;
        p.ph += dt * 3;
        p.y += p.vy * dt;
        p.x += (v * 50 + Math.sin(p.ph) * 22) * dt;
        if (p.age > p.vie || p.y < -10) Object.assign(p, nouvelle(t, false));
        const vie = 1 - p.age / p.vie;
        ctx.globalAlpha = Math.max(0, vie) * (0.6 + Math.sin(p.ph * 3) * 0.4);
        ctx.fillStyle = vie > 0.5 ? '#ffd27a' : '#ff7a2a';
        ctx.shadowColor = '#ff6a1a';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    } else if (t === 'cendres' || t === 'feuilles') {
      for (const p of parts) {
        p.ph += dt * 1.3;
        p.rot += p.vr * dt;
        p.y += p.vy * dt;
        p.x += (v * (t === 'feuilles' ? 120 : 50) + Math.sin(p.ph) * 30) * dt;
        if (p.y > H + 15 || p.x < -80 || p.x > W + 80) Object.assign(p, nouvelle(t, false));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (t === 'feuilles') {
          ctx.scale(1, Math.abs(Math.cos(p.ph * 1.7)) * 0.8 + 0.2);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = p.col;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, 6.283);
          ctx.fill();
          ctx.strokeStyle = 'rgba(60,30,10,.5)';
          ctx.beginPath(); ctx.moveTo(-p.s, 0); ctx.lineTo(p.s, 0); ctx.stroke();
        } else {
          ctx.globalAlpha = p.chaude ? 0.9 : 0.6;
          ctx.fillStyle = p.chaude ? '#ff8a3a' : '#5a524c';
          ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66);
        }
        ctx.restore();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function sonMeteo() {
    if (typeof Musique === 'undefined') return;
    const s = reglage.son && METEO_SON[reglage.type];
    if (s) Musique.couche('meteo', s[0], s[1] * (0.4 + reglage.intensite * 0.6));
    else Musique.stopCouche('meteo');
  }

  /** Applique un réglage (reçu du serveur, ou aperçu local du MJ). */
  function regler(m) {
    const nouveau = m && m.type ? m : { type: 'aucune', intensite: 0.6, vent: 0.3, son: true };
    const change = nouveau.type !== reglage.type || Math.abs(nouveau.intensite - reglage.intensite) > 0.01;
    const sonChange = change || nouveau.son !== reglage.son;
    reglage = { ...nouveau };
    if (change) peupler();
    if (sonChange) sonMeteo();
    const actif = reglage.type !== 'aucune';
    cv.hidden = !actif;
    flash.hidden = !actif;
    if (actif && !raf) { taille(); peupler(); last = 0; raf = requestAnimationFrame(frame); }
    if (!actif && raf) { cancelAnimationFrame(raf); raf = null; ctx.clearRect(0, 0, W, H); }
  }
  return { regler, eclair, reglage: () => reglage };
})();

// ------------------------------------------------------------------ réglages du MJ (menu 🌦 Ambiance)
$('#meteo-choix').append(...METEOS_UI.map(([k, ico, nom]) => el('button', {
  type: 'button', class: 'meteo-btn', 'data-meteo': k, title: nom,
  onclick: () => socket.emit('meteo:regler', { type: k }),
}, el('span', { class: 'meteo-ico', text: ico }), el('span', { text: nom }))));
$('#meteo-intensite').addEventListener('input', (ev) => Meteo.regler({ ...Meteo.reglage(), intensite: ev.target.value / 100 }));
$('#meteo-intensite').addEventListener('change', (ev) => socket.emit('meteo:regler', { intensite: ev.target.value / 100 }));
$('#meteo-vent').addEventListener('input', (ev) => Meteo.regler({ ...Meteo.reglage(), vent: ev.target.value / 100 }));
$('#meteo-vent').addEventListener('change', (ev) => socket.emit('meteo:regler', { vent: ev.target.value / 100 }));
$('#meteo-son').addEventListener('change', (ev) => socket.emit('meteo:regler', { son: ev.target.checked }));

function renderMeteo() {
  if (!S) return;
  // pas de météo quand aucune carte n'est affichée
  Meteo.regler(S.scene.id ? S.scene.meteo : null);
  if (me.role !== 'mj') return;
  $('#amb-none').hidden = !!S.scene.id;
  $('#amb-body').hidden = !S.scene.id;
  const m = S.scene.meteo || { type: 'aucune', intensite: 0.6, vent: 0.3, son: true };
  $$('#meteo-choix [data-meteo]').forEach((b) => b.classList.toggle('active', b.dataset.meteo === m.type));
  if (document.activeElement !== $('#meteo-intensite')) $('#meteo-intensite').value = Math.round(m.intensite * 100);
  if (document.activeElement !== $('#meteo-vent')) $('#meteo-vent').value = Math.round(m.vent * 100);
  $('#meteo-son').checked = m.son !== false;
}
socket.on('state', renderMeteo);
