'use strict';
/* Objets médiévaux du décor des battle maps, dessinés vue de dessus (canvas) plutôt qu'en emoji.
   Chaque dessin travaille dans une case unité centrée : x et y de -0,5 à 0,5. */

const { OBJETS, OBJETS_CATS, dessinerObjet, vignetteObjet } = (() => {
const OBJ_TRAIT = '#24140a';

// ------------------------------------------------------------------ petits outils de dessin
/** Coupe l'ombre portée : seule la silhouette de base en projette une. */
const plat = (ctx) => { ctx.shadowColor = 'transparent'; };
function rect(ctx, x, y, w, h, fill, rad = 0, trait = true) {
  ctx.beginPath();
  if (rad && ctx.roundRect) ctx.roundRect(x, y, w, h, rad); else ctx.rect(x, y, w, h);
  ctx.fillStyle = fill; ctx.fill();
  if (trait) ctx.stroke();
}
function rond(ctx, x, y, r, fill, trait = true) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (trait) ctx.stroke();
}
function ellipse(ctx, x, y, rx, ry, fill, rot = 0, trait = true) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (trait) ctx.stroke();
}
function ligne(ctx, pts, col, lw) {
  ctx.save();
  ctx.strokeStyle = col; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke(); ctx.restore();
}
function degrade(ctx, x0, y0, x1, y1, a, b) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, a); g.addColorStop(1, b);
  return g;
}
function radial(ctx, x, y, r, a, b) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, a); g.addColorStop(1, b);
  return g;
}
/** Panneau de bois à lattes (horizontales par défaut). */
function bois(ctx, x, y, w, h, { vertical = false, n = 4, clair = '#a8703c', fonce = '#6e4220', rad = 0.02 } = {}) {
  rect(ctx, x, y, w, h, vertical ? degrade(ctx, x, y, x + w, y, clair, fonce) : degrade(ctx, x, y, x, y + h, clair, fonce), rad);
  plat(ctx);
  ctx.save();
  ctx.strokeStyle = '#00000050'; ctx.lineWidth = 0.012;
  ctx.beginPath();
  for (let i = 1; i < n; i++) {
    if (vertical) { ctx.moveTo(x + (w * i) / n, y + 0.01); ctx.lineTo(x + (w * i) / n, y + h - 0.01); }
    else { ctx.moveTo(x + 0.01, y + (h * i) / n); ctx.lineTo(x + w - 0.01, y + (h * i) / n); }
  }
  ctx.stroke(); ctx.restore();
}
/** Flamme vue de dessus : cœur jaune dans un halo orangé. */
function flamme(ctx, x, y, r) {
  rond(ctx, x, y, r, radial(ctx, x, y, r, '#fff3b0', '#ff7a1a00'), false);
  rond(ctx, x, y, r * 0.62, radial(ctx, x, y, r * 0.62, '#fffbe0', '#ff9a2a'), false);
  rond(ctx, x, y, r * 0.28, '#fffde8', false);
}
/** Pierre taillée (dégradé gris). */
const pierre = (ctx, x, y, w, h, rad = 0.03, a = '#a29a90', b = '#6c655d') => rect(ctx, x, y, w, h, degrade(ctx, x, y, x + w, y + h, a, b), rad);
function piece(ctx, x, y, r = 0.045) { rond(ctx, x, y, r, radial(ctx, x - r * 0.3, y - r * 0.3, r, '#fff0a0', '#c8901c')); }
function cerclage(ctx, x, y, w, h) { rect(ctx, x, y, w, h, '#3a3a3e'); }

// ------------------------------------------------------------------ catalogue
// [clé, nom, catégorie, dessin, lumière éventuelle (type de lighting.js)]
const OBJETS_LISTE = [
  // ---- Mobilier
  ['coffre', 'Coffre', 'Mobilier', (ctx) => {
    bois(ctx, -0.36, -0.25, 0.72, 0.5, { n: 3 });
    cerclage(ctx, -0.26, -0.25, 0.07, 0.5); cerclage(ctx, 0.19, -0.25, 0.07, 0.5);
    rect(ctx, -0.36, -0.03, 0.72, 0.05, '#3a3a3e');
    rect(ctx, -0.05, -0.06, 0.1, 0.12, '#e0b040', 0.015);
    rect(ctx, -0.012, -0.02, 0.024, 0.05, OBJ_TRAIT, 0, false);
  }],
  ['coffre-ouvert', 'Coffre ouvert (trésor)', 'Mobilier', (ctx) => {
    bois(ctx, -0.36, -0.42, 0.72, 0.2, { n: 2, clair: '#7a4a24', fonce: '#5a3216' }); // couvercle rabattu
    bois(ctx, -0.36, -0.2, 0.72, 0.46, { n: 1 });
    rect(ctx, -0.3, -0.14, 0.6, 0.34, '#2a1a0e', 0.015);
    for (const [px, py] of [[-0.2, -0.05], [-0.08, 0.04], [0.05, -0.06], [0.17, 0.05], [-0.15, 0.1], [0.08, 0.1], [0.2, -0.07], [-0.02, -0.07]]) piece(ctx, px, py);
    rond(ctx, 0.0, 0.03, 0.035, '#5ad0ff');
    cerclage(ctx, -0.26, -0.2, 0.06, 0.46); cerclage(ctx, 0.2, -0.2, 0.06, 0.46);
  }],
  ['table', 'Table', 'Mobilier', (ctx) => {
    bois(ctx, -0.44, -0.3, 0.88, 0.6, { n: 5, clair: '#b07a44', fonce: '#7a4c24' });
    rond(ctx, -0.18, -0.08, 0.07, '#c8c0b0'); rond(ctx, 0.2, 0.08, 0.07, '#c8c0b0');
    rect(ctx, 0.0, -0.16, 0.08, 0.1, '#8a5a2c', 0.02);
  }],
  ['table-ronde', 'Table ronde', 'Mobilier', (ctx) => {
    rond(ctx, 0, 0, 0.4, radial(ctx, -0.1, -0.1, 0.5, '#c08a50', '#74461f'));
    plat(ctx);
    ctx.save(); ctx.strokeStyle = '#00000040'; ctx.lineWidth = 0.012;
    ctx.beginPath(); ctx.arc(0, 0, 0.3, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    rond(ctx, 0.1, -0.05, 0.06, '#c8c0b0'); rond(ctx, -0.12, 0.1, 0.05, '#e0b040');
  }],
  ['banc', 'Banc', 'Mobilier', (ctx) => bois(ctx, -0.45, -0.12, 0.9, 0.24, { n: 2 })],
  ['tabouret', 'Tabouret', 'Mobilier', (ctx) => {
    rond(ctx, 0, 0, 0.2, radial(ctx, -0.05, -0.05, 0.25, '#b47c44', '#6e4220'));
    plat(ctx); rond(ctx, 0, 0, 0.12, '#00000018', false);
  }],
  ['chaise-bois', 'Chaise en bois', 'Mobilier', (ctx) => {
    bois(ctx, -0.2, -0.16, 0.4, 0.36, { n: 3 });
    bois(ctx, -0.22, -0.28, 0.44, 0.1, { n: 1, clair: '#7a4a24', fonce: '#5a3216' });
  }],
  ['bibliotheque', 'Bibliothèque', 'Mobilier', (ctx) => {
    bois(ctx, -0.46, -0.46, 0.92, 0.36, { n: 1, clair: '#6e4220', fonce: '#4a2a12' });
    const cols = ['#8a2a2a', '#2a4a8a', '#2a6a3a', '#a07020', '#5a2a6a', '#7a3a1a', '#2a5a5a'];
    for (let i = 0; i < 12; i++) rect(ctx, -0.42 + i * 0.07, -0.42, 0.055, 0.25 - (i % 3) * 0.03, cols[i % cols.length], 0.008);
  }],
  ['armoire', 'Armoire', 'Mobilier', (ctx) => {
    bois(ctx, -0.42, -0.46, 0.84, 0.44, { vertical: true, n: 2, clair: '#8a5a2c', fonce: '#5a3216' });
    rond(ctx, -0.05, -0.24, 0.025, '#e0b040'); rond(ctx, 0.05, -0.24, 0.025, '#e0b040');
  }],
  ['lit-medieval', 'Lit', 'Mobilier', (ctx) => {
    bois(ctx, -0.32, -0.46, 0.64, 0.92, { vertical: true, n: 1, clair: '#7a4a24', fonce: '#5a3216' });
    rect(ctx, -0.27, -0.4, 0.54, 0.82, '#ece4d0', 0.03);
    rect(ctx, -0.22, -0.37, 0.44, 0.16, '#fffaf0', 0.05);
    rect(ctx, -0.29, -0.12, 0.58, 0.55, degrade(ctx, 0, -0.12, 0, 0.43, '#a8302a', '#6e1a16'), 0.03);
    ligne(ctx, [-0.29, -0.06, 0.29, -0.06], '#e0b040', 0.02);
  }],
  ['paillasse', 'Paillasse', 'Mobilier', (ctx) => {
    rect(ctx, -0.26, -0.42, 0.52, 0.84, degrade(ctx, -0.26, -0.42, 0.26, 0.42, '#d8c088', '#a88a50'), 0.1);
    plat(ctx);
    for (let i = 0; i < 9; i++) ligne(ctx, [-0.18 + (i % 3) * 0.12, -0.32 + i * 0.07, -0.1 + (i % 3) * 0.12, -0.3 + i * 0.07], '#8a6a30', 0.012);
    rect(ctx, -0.18, -0.38, 0.36, 0.14, '#c8b890', 0.05);
  }],
  ['trone', 'Trône', 'Mobilier', (ctx) => {
    rect(ctx, -0.34, -0.44, 0.68, 0.84, degrade(ctx, 0, -0.44, 0, 0.4, '#d8a838', '#8a6418'), 0.06);
    plat(ctx);
    rect(ctx, -0.3, -0.42, 0.6, 0.22, '#7a1a2a', 0.05);
    rect(ctx, -0.22, -0.16, 0.44, 0.46, degrade(ctx, 0, -0.16, 0, 0.3, '#b82a3a', '#7a1a2a'), 0.05);
    for (const px of [-0.24, 0, 0.24]) rond(ctx, px, -0.44, 0.04, '#e84a4a');
  }],
  ['cheminee', 'Cheminée (éclaire)', 'Mobilier', (ctx) => {
    pierre(ctx, -0.48, -0.48, 0.96, 0.5, 0.03);
    rect(ctx, -0.3, -0.42, 0.6, 0.36, '#1a1210', 0.04);
    for (const [px, py] of [[-0.12, -0.18], [0.0, -0.22], [0.12, -0.17]]) ellipse(ctx, px, py, 0.1, 0.035, '#5a3216', 0.4);
    flamme(ctx, 0, -0.22, 0.2);
    for (let i = 0; i < 4; i++) ligne(ctx, [-0.48 + i * 0.24, -0.04, -0.48 + i * 0.24, 0.02], '#00000040', 0.01);
  }, 'feu'],
  ['tapis-oriental', 'Tapis', 'Mobilier', (ctx) => {
    rect(ctx, -0.46, -0.32, 0.92, 0.64, '#8a2a2a', 0.02);
    plat(ctx);
    rect(ctx, -0.4, -0.26, 0.8, 0.52, '#2a3a6a', 0.02, false);
    rect(ctx, -0.32, -0.18, 0.64, 0.36, '#a83a2a', 0.02, false);
    ctx.save(); ctx.translate(0, 0); ctx.rotate(Math.PI / 4);
    rect(ctx, -0.1, -0.1, 0.2, 0.2, '#e0b040', 0, false); ctx.restore();
  }],

  // ---- Taverne & réserve
  ['tonneau-bois', 'Tonneau', 'Taverne & réserve', (ctx) => {
    rond(ctx, 0, 0, 0.36, radial(ctx, -0.08, -0.08, 0.42, '#b47c44', '#6a3e1c'));
    plat(ctx);
    ctx.save(); ctx.lineWidth = 0.04; ctx.strokeStyle = '#3a3a3e';
    ctx.beginPath(); ctx.arc(0, 0, 0.32, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.strokeStyle = '#00000045'; ctx.lineWidth = 0.012;
    ctx.beginPath(); for (const dx of [-0.15, -0.05, 0.05, 0.15]) { ctx.moveTo(dx, -0.28); ctx.lineTo(dx, 0.28); } ctx.stroke(); ctx.restore();
    rond(ctx, 0.12, 0.1, 0.03, '#3a2a1a');
  }],
  ['tonneaux', 'Tonneaux empilés', 'Taverne & réserve', (ctx) => {
    for (const [px, py] of [[-0.2, -0.18], [0.2, -0.18], [0, 0.2]]) {
      rond(ctx, px, py, 0.22, radial(ctx, px - 0.05, py - 0.05, 0.26, '#b47c44', '#6a3e1c'));
      ctx.save(); ctx.shadowColor = 'transparent'; ctx.lineWidth = 0.03; ctx.strokeStyle = '#3a3a3e';
      ctx.beginPath(); ctx.arc(px, py, 0.19, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
  }],
  ['caisses', 'Caisses empilées', 'Taverne & réserve', (ctx) => {
    for (const [px, py, t] of [[-0.42, -0.1, 0.44], [0.04, -0.44, 0.4], [0.06, 0.02, 0.38]]) {
      bois(ctx, px, py, t, t, { n: 3, clair: '#c09060', fonce: '#8a6034' });
      ligne(ctx, [px + 0.03, py + 0.03, px + t - 0.03, py + t - 0.03], '#6a4420', 0.025);
      ligne(ctx, [px + t - 0.03, py + 0.03, px + 0.03, py + t - 0.03], '#6a4420', 0.025);
    }
  }],
  ['sacs', 'Sacs de grain', 'Taverne & réserve', (ctx) => {
    for (const [px, py, rot] of [[-0.16, -0.1, 0.4], [0.18, -0.06, -0.3], [0.0, 0.2, 0.1]]) {
      ellipse(ctx, px, py, 0.2, 0.15, radial(ctx, px - 0.05, py - 0.05, 0.24, '#dcc898', '#9a8050'), rot);
      ctx.save(); ctx.shadowColor = 'transparent';
      ligne(ctx, [px + Math.cos(rot) * 0.16, py + Math.sin(rot) * 0.16, px + Math.cos(rot) * 0.22, py + Math.sin(rot) * 0.22], '#6a5030', 0.03);
      ctx.restore();
    }
  }],
  ['botte-foin', 'Botte de foin', 'Taverne & réserve', (ctx) => {
    rect(ctx, -0.4, -0.26, 0.8, 0.52, degrade(ctx, -0.4, -0.26, 0.4, 0.26, '#f0d070', '#b89030'), 0.05);
    plat(ctx);
    for (let i = 0; i < 14; i++) { const yy = -0.22 + (i % 7) * 0.065; const xx = -0.34 + Math.floor(i / 7) * 0.36; ligne(ctx, [xx, yy, xx + 0.28, yy + 0.02], '#a07a20', 0.01); }
    ligne(ctx, [-0.18, -0.26, -0.18, 0.26], '#7a5a20', 0.02); ligne(ctx, [0.18, -0.26, 0.18, 0.26], '#7a5a20', 0.02);
  }],
  ['chaudron', 'Chaudron', 'Taverne & réserve', (ctx) => {
    rond(ctx, 0, 0, 0.34, '#2a2a2e');
    plat(ctx);
    rond(ctx, 0, 0, 0.27, radial(ctx, -0.05, -0.05, 0.3, '#9ae060', '#3a7a20'));
    for (const [px, py, r] of [[-0.08, -0.06, 0.04], [0.1, 0.04, 0.03], [-0.02, 0.12, 0.025]]) rond(ctx, px, py, r, '#c8ff90', false);
    ctx.save(); ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = 0.03;
    ctx.beginPath(); ctx.arc(0, 0, 0.42, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); ctx.restore();
  }],
  ['tas-bois', 'Tas de bois', 'Taverne & réserve', (ctx) => {
    rect(ctx, -0.4, -0.3, 0.8, 0.6, '#5a3a1e', 0.04);
    plat(ctx);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      const px = -0.3 + c * 0.2 + (r % 2) * 0.05; const py = -0.2 + r * 0.2;
      rond(ctx, px, py, 0.085, radial(ctx, px, py, 0.085, '#e0b880', '#9a6a3a'));
    }
  }],
  ['etal', 'Étal de marché', 'Taverne & réserve', (ctx) => {
    bois(ctx, -0.44, -0.04, 0.88, 0.42, { n: 3 });
    for (const [px, py, col] of [[-0.28, 0.12, '#d83a2a'], [-0.18, 0.2, '#e8a020'], [0.0, 0.12, '#6ab03a'], [0.16, 0.22, '#d83a2a'], [0.28, 0.12, '#e8d040']]) rond(ctx, px, py, 0.055, col);
    // auvent rayé
    for (let i = 0; i < 6; i++) rect(ctx, -0.46 + i * 0.153, -0.46, 0.153, 0.4, i % 2 ? '#f0e8d8' : '#b82a2a', 0, false);
    ctx.save(); ctx.shadowColor = 'transparent'; ctx.strokeRect(-0.46, -0.46, 0.92, 0.4); ctx.restore();
  }],
  ['chopes', 'Chopes et pichet', 'Taverne & réserve', (ctx) => {
    rond(ctx, -0.14, -0.08, 0.13, '#8a8a90');
    plat(ctx);
    rond(ctx, -0.14, -0.08, 0.09, '#f0d890');
    for (const [px, py] of [[0.16, -0.12], [0.1, 0.18], [-0.16, 0.2]]) { rond(ctx, px, py, 0.09, '#9a6a3a'); rond(ctx, px, py, 0.06, '#fff8e8', false); }
  }],

  // ---- Forge & village
  ['enclume', 'Enclume', 'Forge & village', (ctx) => {
    rond(ctx, 0, 0.05, 0.3, radial(ctx, 0, 0.05, 0.32, '#a87a48', '#6a4420'));
    plat(ctx);
    ctx.beginPath();
    ctx.moveTo(-0.38, -0.08); ctx.lineTo(-0.16, -0.12); ctx.lineTo(0.28, -0.12); ctx.lineTo(0.28, 0.12); ctx.lineTo(-0.16, 0.12); ctx.closePath();
    ctx.fillStyle = degrade(ctx, 0, -0.12, 0, 0.12, '#8a8e96', '#4a4e56'); ctx.fill(); ctx.stroke();
    rect(ctx, -0.12, -0.08, 0.36, 0.06, '#b0b4bc', 0, false);
  }],
  ['forge', 'Forge (éclaire)', 'Forge & village', (ctx) => {
    pierre(ctx, -0.44, -0.44, 0.88, 0.88, 0.06);
    rect(ctx, -0.28, -0.28, 0.56, 0.56, '#2a1a14', 0.04);
    for (let i = 0; i < 10; i++) { const a = i * 2.39; const d = 0.06 + (i % 4) * 0.045; rond(ctx, Math.cos(a) * d, Math.sin(a) * d, 0.05, i % 3 ? '#ff6a1a' : '#ffc040', false); }
    flamme(ctx, 0, 0, 0.18);
  }, 'feu'],
  ['brasero', 'Brasero (éclaire)', 'Forge & village', (ctx) => {
    rond(ctx, 0, 0, 0.3, '#3a3a3e');
    plat(ctx);
    rond(ctx, 0, 0, 0.23, '#2a1a14', false);
    flamme(ctx, 0, 0, 0.24);
    for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3 + 0.5; rect(ctx, Math.cos(a) * 0.32 - 0.03, Math.sin(a) * 0.32 - 0.03, 0.06, 0.06, '#3a3a3e'); }
  }, 'feu'],
  ['torchere', 'Torchère (éclaire)', 'Forge & village', (ctx) => {
    rond(ctx, 0, 0, 0.14, '#3a3a3e');
    plat(ctx);
    flamme(ctx, 0, 0, 0.2);
  }, 'torche'],
  ['puits', 'Puits', 'Forge & village', (ctx) => {
    rond(ctx, 0, 0, 0.4, radial(ctx, -0.1, -0.1, 0.5, '#aaa298', '#6a645c'));
    plat(ctx);
    rond(ctx, 0, 0, 0.26, radial(ctx, 0, 0, 0.26, '#1a2a3a', '#0a121a'));
    ctx.save(); ctx.strokeStyle = '#00000050'; ctx.lineWidth = 0.012;
    ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; ctx.moveTo(Math.cos(a) * 0.27, Math.sin(a) * 0.27); ctx.lineTo(Math.cos(a) * 0.39, Math.sin(a) * 0.39); } ctx.stroke(); ctx.restore();
    bois(ctx, -0.46, -0.05, 0.92, 0.1, { n: 1 });
    rect(ctx, -0.06, -0.06, 0.12, 0.12, '#8a7050', 0.02);
  }],
  ['abreuvoir', 'Abreuvoir', 'Forge & village', (ctx) => {
    bois(ctx, -0.44, -0.2, 0.88, 0.4, { vertical: true, n: 5, clair: '#8a5a2c', fonce: '#6a4420' });
    rect(ctx, -0.38, -0.14, 0.76, 0.28, degrade(ctx, 0, -0.14, 0, 0.14, '#4a8ab8', '#2a5a88'), 0.02);
  }],
  ['charrette', 'Charrette', 'Forge & village', (ctx) => {
    for (const py of [-0.36, 0.28]) rect(ctx, -0.18, py, 0.36, 0.08, '#3a2a1a', 0.03);
    bois(ctx, -0.3, -0.3, 0.6, 0.58, { vertical: true, n: 4 });
    ligne(ctx, [-0.08, 0.28, -0.08, 0.48], '#6a4420', 0.035); ligne(ctx, [0.08, 0.28, 0.08, 0.48], '#6a4420', 0.035);
    rect(ctx, -0.2, -0.2, 0.18, 0.16, '#d8c088', 0.04); rect(ctx, 0.02, -0.08, 0.2, 0.18, '#c8b078', 0.04);
  }],
  ['etabli', 'Établi', 'Forge & village', (ctx) => {
    bois(ctx, -0.44, -0.24, 0.88, 0.48, { n: 3, clair: '#b88850', fonce: '#8a5a2c' });
    rect(ctx, -0.3, -0.1, 0.22, 0.05, '#8a8e96', 0.01); rect(ctx, -0.12, -0.12, 0.07, 0.09, '#6a4420', 0.01);
    rect(ctx, 0.1, 0.02, 0.06, 0.14, '#6a4420', 0.01); rect(ctx, 0.06, -0.02, 0.14, 0.06, '#8a8e96', 0.01);
    rect(ctx, -0.32, 0.08, 0.16, 0.08, '#e0c890', 0.01);
  }],
  ['ratelier', 'Râtelier d\'armes', 'Forge & village', (ctx) => {
    bois(ctx, -0.44, -0.12, 0.88, 0.16, { n: 1, clair: '#7a4a24', fonce: '#5a3216' });
    const armes = [['#c8ccd4', 0.42], ['#8a5a2c', 0.5], ['#c8ccd4', 0.38], ['#8a5a2c', 0.48], ['#c8ccd4', 0.42]];
    armes.forEach(([col, l], i) => { const px = -0.34 + i * 0.17; ligne(ctx, [px, -0.42, px, -0.42 + l], col, 0.035); });
    rect(ctx, -0.36, -0.44, 0.06, 0.08, '#c8ccd4', 0.01); rect(ctx, 0.31, -0.44, 0.06, 0.08, '#c8ccd4', 0.01);
  }],
  ['mannequin', 'Mannequin d\'entraînement', 'Forge & village', (ctx) => {
    rond(ctx, 0, 0, 0.2, degrade(ctx, -0.2, -0.2, 0.2, 0.2, '#e8d090', '#b09050'));
    plat(ctx);
    bois(ctx, -0.42, -0.04, 0.84, 0.08, { n: 1 });
    rond(ctx, 0, 0, 0.12, '#d0b070');
    ligne(ctx, [-0.06, -0.06, 0.06, 0.06], '#b82a2a', 0.025); ligne(ctx, [0.06, -0.06, -0.06, 0.06], '#b82a2a', 0.025);
  }],
  ['pilori', 'Pilori', 'Forge & village', (ctx) => {
    bois(ctx, -0.44, -0.1, 0.88, 0.2, { n: 2 });
    for (const [px, r] of [[-0.26, 0.04], [0, 0.07], [0.26, 0.04]]) rond(ctx, px, 0, r, '#1a1008');
    rond(ctx, 0, 0.3, 0.08, '#6a4420');
  }],
  ['cage', 'Cage', 'Forge & village', (ctx) => {
    rect(ctx, -0.38, -0.38, 0.76, 0.76, '#00000030', 0.02);
    plat(ctx);
    ctx.save(); ctx.strokeStyle = '#4a4a50'; ctx.lineWidth = 0.035;
    ctx.strokeRect(-0.38, -0.38, 0.76, 0.76);
    ctx.beginPath();
    for (let i = 1; i < 6; i++) { const p = -0.38 + (0.76 * i) / 6; ctx.moveTo(p, -0.38); ctx.lineTo(p, 0.38); }
    ctx.stroke(); ctx.restore();
  }],
  ['grille', 'Grille d\'égout', 'Forge & village', (ctx) => {
    rect(ctx, -0.32, -0.32, 0.64, 0.64, '#0e0e12', 0.02);
    plat(ctx);
    ctx.save(); ctx.strokeStyle = '#5a5a62'; ctx.lineWidth = 0.04;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { const p = -0.32 + 0.16 * i; ctx.moveTo(p, -0.32); ctx.lineTo(p, 0.32); ctx.moveTo(-0.32, p); ctx.lineTo(0.32, p); }
    ctx.stroke(); ctx.strokeRect(-0.32, -0.32, 0.64, 0.64); ctx.restore();
  }],

  // ---- Temple & souterrain
  ['autel', 'Autel', 'Temple & souterrain', (ctx) => {
    pierre(ctx, -0.42, -0.24, 0.84, 0.48, 0.03, '#d8d0c4', '#9a9286');
    rect(ctx, -0.12, -0.24, 0.24, 0.48, '#7a1a2a', 0, false);
    ligne(ctx, [-0.12, -0.24, -0.12, 0.24], '#e0b040', 0.015); ligne(ctx, [0.12, -0.24, 0.12, 0.24], '#e0b040', 0.015);
    for (const px of [-0.3, 0.3]) { rond(ctx, px, 0, 0.05, '#f4ecd8'); rond(ctx, px, 0, 0.025, '#ffd060', false); }
    rond(ctx, 0, 0, 0.06, '#e0b040');
  }],
  ['sarcophage', 'Sarcophage', 'Temple & souterrain', (ctx) => {
    ctx.beginPath();
    ctx.moveTo(-0.16, -0.46); ctx.lineTo(0.16, -0.46); ctx.lineTo(0.26, -0.2); ctx.lineTo(0.18, 0.46); ctx.lineTo(-0.18, 0.46); ctx.lineTo(-0.26, -0.2); ctx.closePath();
    ctx.fillStyle = degrade(ctx, -0.26, -0.46, 0.26, 0.46, '#b8b0a4', '#7a7266'); ctx.fill(); ctx.stroke();
    plat(ctx);
    ligne(ctx, [0, -0.3, 0, 0.3], '#5a5248', 0.035); ligne(ctx, [-0.12, -0.12, 0.12, -0.12], '#5a5248', 0.035);
  }],
  ['colonne-brisee', 'Colonne brisée', 'Temple & souterrain', (ctx) => {
    rond(ctx, -0.06, -0.06, 0.26, radial(ctx, -0.12, -0.12, 0.3, '#e0d8cc', '#9a9286'));
    plat(ctx);
    ctx.save(); ctx.strokeStyle = '#00000030'; ctx.lineWidth = 0.012;
    ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; ctx.moveTo(-0.06 + Math.cos(a) * 0.14, -0.06 + Math.sin(a) * 0.14); ctx.lineTo(-0.06 + Math.cos(a) * 0.25, -0.06 + Math.sin(a) * 0.25); } ctx.stroke(); ctx.restore();
    for (const [px, py, r] of [[0.26, 0.24, 0.08], [0.12, 0.34, 0.05], [0.34, 0.06, 0.05]]) rond(ctx, px, py, r, '#a8a094');
  }],
  ['menhir', 'Pierre levée', 'Temple & souterrain', (ctx) => {
    ellipse(ctx, 0, 0, 0.18, 0.34, radial(ctx, -0.05, -0.1, 0.4, '#a8a49c', '#5a5650'), 0.25);
    plat(ctx);
    ligne(ctx, [-0.04, -0.14, 0.03, -0.02, -0.02, 0.1], '#6ac0ff', 0.02);
  }],
  ['cercle-rituel', 'Cercle rituel', 'Temple & souterrain', (ctx) => {
    ctx.save(); ctx.shadowColor = '#c02030'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#d02838'; ctx.lineWidth = 0.025;
    ctx.beginPath(); ctx.arc(0, 0, 0.44, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 0.36, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; const px = Math.cos(a) * 0.36; const py = Math.sin(a) * 0.36; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.stroke(); ctx.restore();
  }],
  ['candelabre', 'Candélabre (éclaire)', 'Temple & souterrain', (ctx) => {
    rond(ctx, 0, 0, 0.12, '#c8a040');
    plat(ctx);
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5 - Math.PI / 2; const px = Math.cos(a) * 0.22; const py = Math.sin(a) * 0.22; ligne(ctx, [0, 0, px, py], '#c8a040', 0.03); rond(ctx, px, py, 0.05, '#f4ecd8'); flamme(ctx, px, py, 0.06); }
  }, 'bougie'],
  ['trappe', 'Trappe', 'Temple & souterrain', (ctx) => {
    bois(ctx, -0.34, -0.34, 0.68, 0.68, { vertical: true, n: 4, clair: '#8a5a2c', fonce: '#5a3216' });
    cerclage(ctx, -0.34, -0.22, 0.68, 0.05); cerclage(ctx, -0.34, 0.17, 0.68, 0.05);
    ctx.save(); ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = 0.03;
    ctx.beginPath(); ctx.arc(0.2, 0, 0.07, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }],
  ['escalier', 'Escalier qui descend', 'Temple & souterrain', (ctx) => {
    rect(ctx, -0.4, -0.46, 0.8, 0.92, '#1a1614', 0.02);
    plat(ctx);
    for (let i = 0; i < 6; i++) {
      const l = 0.12 + i * 0.03;
      rect(ctx, -0.36, -0.42 + i * 0.145, 0.72, 0.13, `hsl(30, 6%, ${62 - i * 9}%)`, 0.01);
      ligne(ctx, [-0.36, -0.42 + i * 0.145 + 0.13, 0.36, -0.42 + i * 0.145 + 0.13], `rgba(0,0,0,${l})`, 0.015);
    }
  }],
  ['levier', 'Levier', 'Temple & souterrain', (ctx) => {
    rect(ctx, -0.16, -0.1, 0.32, 0.2, '#5a5a62', 0.03);
    plat(ctx);
    ligne(ctx, [0, 0, 0.18, -0.26], '#3a3a3e', 0.045);
    rond(ctx, 0.2, -0.28, 0.06, '#b82a2a');
  }],
  ['ossuaire', 'Tas d\'ossements', 'Temple & souterrain', (ctx) => {
    plat(ctx);
    const os = (x, y, a) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      rect(ctx, -0.14, -0.022, 0.28, 0.044, '#ece4d0', 0.02);
      for (const ex of [-0.14, 0.14]) for (const ey of [-0.03, 0.03]) rond(ctx, ex, ey, 0.032, '#ece4d0');
      ctx.restore();
    };
    os(-0.12, -0.14, 0.5); os(0.14, -0.06, -0.8); os(-0.06, 0.16, 1.9); os(0.18, 0.22, 0.2);
    rond(ctx, 0.02, 0.0, 0.11, '#f4ecd8');
    rond(ctx, -0.02, -0.01, 0.025, '#2a1a10', false); rond(ctx, 0.06, -0.01, 0.025, '#2a1a10', false);
  }],
];

/** Objets par clé : { nom, cat, dessin, lum }. */
const OBJETS = Object.fromEntries(OBJETS_LISTE.map(([k, nom, cat, dessin, lum]) => [k, { nom, cat, dessin, lum }]));
/** Catégories de la palette, dans l'ordre d'apparition. */
const OBJETS_CATS = [];
for (const [k, nom, cat] of OBJETS_LISTE) {
  let g = OBJETS_CATS.find(([c]) => c === cat);
  if (!g) OBJETS_CATS.push(g = [cat, []]);
  g[1].push([k, nom]);
}

/** Dessine l'objet `k` dans la case de coin (x, y) et de côté s (en pixels). */
function dessinerObjet(ctx, k, x, y, s) {
  const o = OBJETS[k];
  if (!o) return;
  ctx.save();
  ctx.translate(x + s / 2, y + s / 2);
  ctx.scale(s, s);
  ctx.lineWidth = 0.025;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = OBJ_TRAIT;
  ctx.shadowColor = '#000000a0';
  ctx.shadowBlur = s * 0.08;
  ctx.shadowOffsetY = s * 0.04;
  o.dessin(ctx);
  ctx.restore();
}

/** Vignette de la palette (image data URL), mise en cache. */
const vignettesObjets = {};
function vignetteObjet(k) {
  if (!vignettesObjets[k]) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    dessinerObjet(cv.getContext('2d'), k, 4, 4, 56);
    vignettesObjets[k] = cv.toDataURL();
  }
  return vignettesObjets[k];
}

return { OBJETS, OBJETS_CATS, dessinerObjet, vignetteObjet };
})();
