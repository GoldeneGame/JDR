'use strict';
/* Générateur de battle maps : donjon, crypte, caverne, forêt, taverne, ruines.
   Murs, portes, sol, décor, lumières, bruitages et coin des monstres ; même graine = même carte (les séances toutes prêtes en dépendent). */

const TYPES_CARTE = {
  donjon: { nom: '🏰 Donjon', salles: true },
  crypte: { nom: '⚰️ Crypte', salles: true },
  caverne: { nom: '🕳️ Caverne' },
  foret: { nom: '🌲 Forêt et chemin' },
  taverne: { nom: '🍺 Taverne' },
  ruines: { nom: '🏛️ Ruines' },
};

/** Génère une carte ; renvoie { titre, cols, rows, fond, sol, deco, eclairage, sons, meteo, entree, cachette, info }. */
function genererCarte(type, cols, rows, opts = {}) {
  cols = clamp(Math.round(cols) || 24, 10, 60);
  rows = clamp(Math.round(rows) || 18, 10, 60);
  const graine = opts.graine == null ? Math.floor(Math.random() * 1e9) : opts.graine;
  const R = mulberry(graine);
  const ent = (a, b) => a + Math.floor(R() * (b - a + 1));
  const un = (l) => l[Math.floor(R() * l.length)];
  const k = (c, r) => c + ',' + r;
  const dans = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows;
  const g = { fond: 'herbe', sol: {}, deco: {}, lum: [], sons: [], meteo: null, nuit: null, entree: null, cachette: null, info: '' };
  const sol = (c, r) => g.sol[k(c, r)] || g.fond;
  const poserSol = (c, r, v) => { if (dans(c, r)) { if (v === g.fond) delete g.sol[k(c, r)]; else g.sol[k(c, r)] = v; } };
  const poserDeco = (c, r, v) => { if (dans(c, r) && !g.deco[k(c, r)]) { g.deco[k(c, r)] = v; return true; } return false; };
  const pc = (c, r) => ({ x: ((c + 0.5) / cols) * 100, y: ((r + 0.5) / rows) * 100 });
  const lumiere = (c, r, type) => { if (g.lum.length < 50) g.lum.push({ ...pc(c, r), type }); };
  const MUR = new Set(['mur', 'roche', 'palissade', 'arbres']);
  const estMur = (c, r) => !dans(c, r) || MUR.has(sol(c, r));
  const contreMur = (c, r) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => estMur(c + dc, r + dr));
  /** Distances depuis une case, en marchant (murs et portes fermées exclus). */
  const distances = (c0, r0) => {
    const d = new Map([[k(c0, r0), 0]]);
    const file = [[c0, r0]];
    while (file.length) {
      const [c, r] = file.shift();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = k(c + dc, r + dr);
        if (!d.has(n) && dans(c + dc, r + dr) && !estMur(c + dc, r + dr) && !['eau-prof', 'gouffre', 'lave'].includes(sol(c + dc, r + dr))) {
          d.set(n, d.get(k(c, r)) + 1);
          file.push([c + dc, r + dr]);
        }
      }
    }
    return d;
  };
  const loin = (d) => { let best = null; for (const [key, v] of d) if (!best || v > best[1]) best = [key, v]; return best ? best[0].split(',').map(Number) : null; };
  /** Bruit lissé (pour les bois, les clairières…) : valeur entre 0 et 1. */
  const bruit = (pas) => {
    const gw = Math.ceil(cols / pas) + 2;
    const gh = Math.ceil(rows / pas) + 2;
    const v = Array.from({ length: gw * gh }, () => R());
    return (c, r) => {
      const x = c / pas; const y = r / pas;
      const x0 = Math.floor(x); const y0 = Math.floor(y);
      const fx = x - x0; const fy = y - y0;
      const sx = fx * fx * (3 - 2 * fx); const sy = fy * fy * (3 - 2 * fy);
      const at = (i, j) => v[i + j * gw];
      return (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
    };
  };

  // -------------------------------------------------------------- donjon et crypte : salles reliées par des couloirs
  function salles(crypte) {
    g.fond = 'roche';
    const voulu = clamp(Math.round(opts.salles || 5), 2, 14);
    const S_ = [];
    const maxW = clamp(Math.round(cols / 3), 5, 10);
    const maxH = clamp(Math.round(rows / 3), 4, 9);
    for (let essai = 0; essai < 600 && S_.length < voulu; essai++) {
      const w = ent(4, maxW); const h = ent(4, maxH);
      const x = ent(1, cols - w - 1); const y = ent(1, rows - h - 1);
      if (x < 1 || y < 1) continue;
      if (S_.some((s) => x < s.x + s.w + 2 && x + w + 2 > s.x && y < s.y + s.h + 2 && y + h + 2 > s.y)) continue;
      S_.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
    }
    const dansSalle = (c, r) => S_.findIndex((s) => c >= s.x && c < s.x + s.w && r >= s.y && r < s.y + s.h);
    for (const s of S_) for (let r = s.y; r < s.y + s.h; r++) for (let c = s.x; c < s.x + s.w; c++) poserSol(c, r, 'dalles');
    // couloirs : chaque salle rejoint la plus proche des précédentes (+ quelques boucles)
    const ordre = S_.slice().sort((a, b) => a.cx - b.cx);
    const liens = [];
    for (let i = 1; i < ordre.length; i++) {
      let best = 0;
      for (let j = 1; j < i; j++) if (Math.hypot(ordre[j].cx - ordre[i].cx, ordre[j].cy - ordre[i].cy) < Math.hypot(ordre[best].cx - ordre[i].cx, ordre[best].cy - ordre[i].cy)) best = j;
      liens.push([ordre[best], ordre[i]]);
    }
    for (let n = 0; n < Math.floor(S_.length / 3); n++) { const a = un(S_); const b = un(S_); if (a !== b) liens.push([a, b]); }
    const chemins = [];
    for (const [a, b] of liens) {
      const ch = [];
      let c = a.cx; let r = a.cy;
      const horizFirst = R() < 0.5;
      const pas = (dc, dr, n) => { for (let i = 0; i < n; i++) { c += dc; r += dr; ch.push([c, r]); } };
      if (horizFirst) { pas(Math.sign(b.cx - c), 0, Math.abs(b.cx - c)); pas(0, Math.sign(b.cy - r), Math.abs(b.cy - r)); }
      else { pas(0, Math.sign(b.cy - r), Math.abs(b.cy - r)); pas(Math.sign(b.cx - c), 0, Math.abs(b.cx - c)); }
      for (const [x, y] of ch) if (dansSalle(x, y) < 0) poserSol(x, y, crypte ? 'dalles' : 'paves');
      chemins.push(ch);
    }
    // portes : à la sortie des salles, là où le couloir passe entre deux murs
    for (const ch of chemins) {
      for (let i = 1; i < ch.length; i++) {
        const [c, r] = ch[i];
        const [pc0, pr0] = ch[i - 1];
        const sort = dansSalle(pc0, pr0) >= 0 && dansSalle(c, r) < 0;
        const entre = i + 1 < ch.length && dansSalle(c, r) < 0 && dansSalle(ch[i + 1][0], ch[i + 1][1]) >= 0;
        if (!sort && !entre) continue;
        const horiz = pc0 !== c;
        const murs = horiz ? estMur(c, r - 1) && estMur(c, r + 1) : estMur(c - 1, r) && estMur(c + 1, r);
        if (murs && R() < 0.75) poserDeco(c, r, PORTE);
      }
    }
    if (!S_.length) return;
    // entrée : la salle la plus à gauche ; repaire : la plus loin à pied
    const entree = ordre[0];
    g.entree = pc(entree.cx, entree.cy);
    poserDeco(entree.x, entree.y, 'escalier');
    const d = distances(entree.cx, entree.cy);
    let repaire = S_[S_.length - 1];
    let dmax = -1;
    for (const s of S_) { const v = d.get(k(s.cx, s.cy)); if (v != null && v > dmax && s !== entree) { dmax = v; repaire = s; } }
    g.cachette = pc(repaire.cx, repaire.cy);
    const themes = crypte
      ? [['sarcophage', 'sarcophage', '⚰️', '🕸️', 'candelabre'], ['ossuaire', '🦴', '💀', '🕸️', '🪦'], ['🪦', '🪦', '🪦', '⚱️', 'candelabre'], ['autel', 'cercle-rituel', 'candelabre', '🕯️', 'colonne-brisee'], ['cage', '⛓️', '🦴', 'paillasse']]
      : [['ratelier', 'mannequin', 'caisses', '🛡️', 'torchere'], ['tonneaux', 'caisses', 'sacs', 'tonneau-bois', '🕸️'], ['cage', '⛓️', 'paillasse', 'grille', '🦴'], ['table', 'chaise-bois', 'bibliotheque', '📜', 'candelabre'], ['lit-medieval', 'paillasse', 'armoire', 'coffre', 'torchere'], ['autel', 'cercle-rituel', 'colonne-brisee', '🕯️', 'candelabre']];
    for (const s of S_) {
      const cases = [];
      for (let r = s.y; r < s.y + s.h; r++) for (let c = s.x; c < s.x + s.w; c++) if (!g.deco[k(c, r)]) cases.push([c, r]);
      const bord = cases.filter(([c, r]) => contreMur(c, r));
      const milieu = cases.filter(([c, r]) => !contreMur(c, r));
      const prendre = (l) => (l.length ? l.splice(Math.floor(R() * l.length), 1)[0] : null);
      let objets;
      if (s === repaire) objets = crypte ? ['sarcophage', 'autel', 'coffre', 'candelabre', 'candelabre', '💀'] : ['trone', 'coffre', '💰', 'brasero', 'brasero', 'tapis-oriental'];
      else if (s === entree) objets = ['torchere', '🕸️'];
      else objets = un(themes).concat(R() < 0.4 ? ['🕸️'] : [], R() < 0.3 ? ['🦴'] : []);
      for (const o of objets) {
        const big = ['sarcophage', 'autel', 'trone', 'tapis-oriental', 'cercle-rituel', 'table'].includes(o);
        const cell = prendre(big && milieu.length ? milieu : bord.length ? bord : milieu);
        if (!cell) break;
        poserDeco(cell[0], cell[1], o);
        if (o === 'torchere') lumiere(cell[0], cell[1], 'torche');
        else if (o === 'brasero') lumiere(cell[0], cell[1], 'feu');
        else if (o === 'candelabre' || o === '🕯️') lumiere(cell[0], cell[1], crypte ? 'bougie' : 'lanterne');
      }
      if (!g.lum.some((l) => Math.abs(l.x - pc(s.cx, s.cy).x) < (s.w / cols) * 50 && Math.abs(l.y - pc(s.cx, s.cy).y) < (s.h / rows) * 50) && R() < 0.6) {
        const cell = prendre(bord);
        if (cell && poserDeco(cell[0], cell[1], 'torchere')) lumiere(cell[0], cell[1], 'torche');
      }
    }
    if (crypte) lumiere(repaire.cx, repaire.cy, 'infernale');
    g.nuit = crypte ? 0.9 : 0.82;
    g.sons.push({ type: 'gouttes', volume: 0.45, x: null });
    if (!crypte) g.sons.push({ type: 'feu', volume: 0.6, ...g.cachette, rayon: 7 });
    else g.sons.push({ type: 'vent', volume: 0.25, x: null });
    g.info = `${S_.length} salles · repaire au fond (★)`;
  }

  // -------------------------------------------------------------- caverne : automate cellulaire
  function caverne() {
    g.fond = 'roche';
    let ouvert;
    for (let tour = 0; tour < 12; tour++) {
      let m = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => (c === 0 || r === 0 || c === cols - 1 || r === rows - 1 ? 1 : R() < 0.45 ? 1 : 0)));
      for (let it = 0; it < 5; it++) {
        m = m.map((ligne, r) => ligne.map((v, c) => {
          if (c === 0 || r === 0 || c === cols - 1 || r === rows - 1) return 1;
          let n = 0;
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if ((dc || dr) && m[r + dr][c + dc]) n++;
          return n >= 5 || (it < 2 && n === 0) ? 1 : 0;
        }));
      }
      // garder la plus grande grotte
      const vus = new Set();
      let plus = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        if (m[r][c] || vus.has(k(c, r))) continue;
        const zone = [];
        const file = [[c, r]];
        vus.add(k(c, r));
        while (file.length) {
          const [x, y] = file.pop();
          zone.push([x, y]);
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dc; const ny = y + dr;
            if (dans(nx, ny) && !m[ny][nx] && !vus.has(k(nx, ny))) { vus.add(k(nx, ny)); file.push([nx, ny]); }
          }
        }
        if (zone.length > plus.length) plus = zone;
      }
      ouvert = plus;
      if (plus.length > cols * rows * 0.35) break;
    }
    const sols = bruit(4);
    for (const [c, r] of ouvert) poserSol(c, r, sols(c, r) > 0.62 ? 'gravier' : 'terre');
    // un lac souterrain
    const lac = un(ouvert);
    const tailleLac = Math.round(ouvert.length * 0.05);
    const dl = distances(lac[0], lac[1]);
    const proches = [...dl.entries()].sort((a, b) => a[1] - b[1]).slice(0, tailleLac);
    proches.forEach(([key, v], i) => { const [c, r] = key.split(',').map(Number); poserSol(c, r, i < tailleLac * 0.4 ? 'eau-prof' : v === proches[proches.length - 1][1] ? 'boue' : 'eau'); });
    const libres = ouvert.filter(([c, r]) => ['terre', 'gravier'].includes(sol(c, r)));
    const gauche = libres.reduce((a, b) => (b[0] < a[0] ? b : a));
    g.entree = pc(gauche[0], gauche[1]);
    const fond = loin(distances(gauche[0], gauche[1]));
    g.cachette = pc(fond[0], fond[1]);
    poserDeco(fond[0] + 1, fond[1], '🦴');
    poserDeco(fond[0], fond[1] + 1, '💰');
    poserDeco(fond[0] - 1, fond[1], 'ossuaire');
    // cristaux qui luisent, champignons, rochers
    for (let i = 0; i < Math.max(2, Math.round(ouvert.length / 120)); i++) {
      const [c, r] = un(libres);
      if (contreMur(c, r)) { poserSol(c, r, 'cristal'); lumiere(c, r, 'feerique'); }
    }
    for (const [c, r] of libres) {
      const x = R();
      if (g.deco[k(c, r)] || sol(c, r) === 'cristal') continue;
      if (x < 0.035) poserDeco(c, r, '🍄');
      else if (x < 0.06 && contreMur(c, r)) poserDeco(c, r, '🪨');
      else if (x < 0.075 && contreMur(c, r)) poserDeco(c, r, '🕸️');
      else if (x < 0.082) poserDeco(c, r, '🦴');
    }
    poserDeco(fond[0], fond[1] - 1, '🔥');
    lumiere(fond[0], fond[1] - 1, 'feu');
    g.nuit = 0.92;
    g.sons.push({ type: 'gouttes', volume: 0.6, x: null }, { type: 'feu', volume: 0.6, ...pc(fond[0], fond[1] - 1), rayon: 6 });
    g.info = 'Grotte unique, lac souterrain, repaire au fond (★)';
  }

  // -------------------------------------------------------------- forêt : chemin, ruisseau, clairière
  function foret() {
    g.fond = 'herbe';
    const bois = bruit(5);
    const fleurs = bruit(3);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const v = bois(c, r);
      const bordure = Math.min(c, r, cols - 1 - c, rows - 1 - r) < 1 ? 0.12 : 0;
      if (v + bordure > 0.66) poserSol(c, r, 'arbres');
      else if (v + bordure > 0.55) poserSol(c, r, 'foret');
      else if (fleurs(c, r) > 0.78) poserSol(c, r, 'fleurs');
    }
    // le chemin, d'ouest en est
    let r = ent(Math.floor(rows * 0.3), Math.floor(rows * 0.7));
    const chemin = [];
    for (let c = 0; c < cols; c++) {
      if (c % 3 === 0) r = clamp(r + un([-1, 0, 0, 1]), 2, rows - 3);
      for (const dr of [0, 1]) { poserSol(c, r + dr, 'chemin'); chemin.push([c, r + dr]); }
      for (const dr of [-1, 2]) if (MUR.has(sol(c, r + dr)) || sol(c, r + dr) === 'foret') poserSol(c, r + dr, 'herbe');
    }
    const estChemin = new Set(chemin.map(([c, rr]) => k(c, rr)));
    // un ruisseau du nord au sud, avec un pont
    if (R() < 0.6) {
      let c = ent(Math.floor(cols * 0.55), Math.floor(cols * 0.8));
      for (let y = 0; y < rows; y++) {
        if (y % 2 === 0) c = clamp(c + un([-1, 0, 1]), 1, cols - 2);
        poserSol(c, y, estChemin.has(k(c, y)) ? 'pont' : 'eau');
        if (estChemin.has(k(c + 1, y))) poserSol(c + 1, y, 'pont');
        else if (R() < 0.5) poserSol(c + 1, y, 'eau');
      }
      g.sons.push({ type: 'riviere', volume: 0.6, ...pc(c, Math.floor(rows / 2)), rayon: 8 });
    }
    // la clairière du campement
    const cx = ent(4, Math.floor(cols * 0.45));
    const cy = r > rows / 2 ? ent(3, Math.max(3, r - 5)) : ent(Math.min(rows - 4, r + 5), rows - 4);
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      if (!dans(x, y) || estChemin.has(k(x, y)) || ['eau', 'pont'].includes(sol(x, y))) continue;
      if (Math.hypot((x - cx) / 3, (y - cy) / 2) <= 1.05) poserSol(x, y, Math.hypot(x - cx, y - cy) < 1.5 ? 'terre' : 'herbe');
    }
    poserDeco(cx, cy, '🔥');
    lumiere(cx, cy, 'feu');
    poserDeco(cx - 2, cy - 1, '⛺');
    poserDeco(cx + 2, cy - 1, '⛺');
    poserDeco(cx + 1, cy + 1, 'tas-bois');
    poserDeco(cx - 1, cy + 1, '🪵');
    g.sons.push({ type: 'feu', volume: 0.55, ...pc(cx, cy), rayon: 5 }, { type: 'oiseaux', volume: 0.5, x: null }, { type: 'vent', volume: 0.2, x: null });
    g.cachette = pc(cx, cy);
    g.entree = pc(0, chemin[0][1]);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      if (g.deco[k(x, y)] || estChemin.has(k(x, y)) || !['herbe', 'foret', 'fleurs'].includes(sol(x, y))) continue;
      const v = R();
      const dense = sol(x, y) === 'foret';
      if (v < (dense ? 0.16 : 0.045)) poserDeco(x, y, un(['🌲', '🌳', '🌲']));
      else if (v < (dense ? 0.22 : 0.07)) poserDeco(x, y, un(['🌿', '🍄', '🌾', '🪨']));
    }
    g.info = 'Chemin d\'ouest en est, campement dans une clairière (★)';
  }

  // -------------------------------------------------------------- taverne : grande salle, cuisine, comptoir
  function taverne() {
    g.fond = 'paves';
    const x0 = 2; const y0 = 2; const x1 = cols - 3; const y1 = rows - 3;
    for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) poserSol(c, r, r === y0 || r === y1 || c === x0 || c === x1 ? 'mur' : 'plancher');
    const xc = x1 - Math.max(4, Math.round((x1 - x0) * 0.28)); // mur de la cuisine
    for (let r = y0; r <= y1; r++) poserSol(xc, r, 'mur');
    const porteCuisine = ent(y0 + 2, y1 - 2);
    poserSol(xc, porteCuisine, 'plancher');
    poserDeco(xc, porteCuisine, PORTE);
    const porte = Math.floor((x0 + xc) / 2);
    poserSol(porte, y1, 'plancher');
    poserDeco(porte, y1, PORTE);
    poserSol(porte, y1 + 1, 'paves');
    g.entree = pc(porte, y1 + 1);
    // cheminée au nord, comptoir devant la cuisine
    const ch = x0 + Math.max(2, Math.round((xc - x0) * 0.3));
    poserDeco(ch, y0 + 1, 'cheminee');
    lumiere(ch, y0 + 1, 'feu');
    for (let r = y0 + 2; r <= y1 - 3; r++) if (r !== porteCuisine) poserDeco(xc - 2, r, r % 3 === 0 ? 'chopes' : 'table');
    for (let r = y0 + 1; r <= y1 - 1; r++) if (r !== porteCuisine && R() < 0.5) poserDeco(xc - 1, r, un(['tonneau-bois', 'tonneaux', 'tabouret']));
    lumiere(xc - 2, Math.floor((y0 + y1) / 2), 'lanterne');
    // tables rondes et tabourets
    for (let r = y0 + 3; r <= y1 - 3; r += 4) {
      for (let c = x0 + 3; c <= xc - 5; c += 4) {
        if (Math.abs(c - ch) < 2 && r < y0 + 4) continue;
        if (!poserDeco(c, r, 'table-ronde')) continue;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (R() < 0.75) poserDeco(c + dc, r + dr, 'tabouret');
        if (R() < 0.5) lumiere(c, r, 'bougie');
      }
    }
    poserDeco(x0 + 1, y1 - 1, 'escalier');
    poserDeco(x0 + 1, y0 + 1, 'tonneaux');
    // cuisine
    const kc = Math.floor((xc + x1) / 2);
    poserDeco(kc, y0 + 1, 'chaudron');
    lumiere(kc, y0 + 1, 'feu');
    poserDeco(x1 - 1, y0 + 2, 'etabli');
    poserDeco(x1 - 1, y1 - 1, 'sacs');
    poserDeco(xc + 1, y1 - 1, 'caisses');
    poserDeco(x1 - 1, Math.floor((y0 + y1) / 2), 'tonneaux');
    // la rue
    poserDeco(porte + 3, y1 + 1, 'charrette');
    poserDeco(porte - 3, y1 + 1, '🪧');
    poserDeco(x1 + 1, y1, 'abreuvoir');
    g.nuit = 0.55;
    g.cachette = pc(kc, Math.floor((y0 + y1) / 2));
    g.sons.push({ type: 'foule', volume: 0.55, ...pc(Math.floor((x0 + xc) / 2), Math.floor((y0 + y1) / 2)), rayon: Math.round((xc - x0) * 0.9) },
      { type: 'feu', volume: 0.65, ...pc(ch, y0 + 1), rayon: 5 });
    g.info = 'Grande salle, comptoir, cheminée, cuisine à l\'arrière';
  }

  // -------------------------------------------------------------- ruines : temple effondré
  function ruines() {
    g.fond = 'herbe';
    const herbes = bruit(4);
    const x0 = ent(3, 5); const y0 = ent(2, 4); const x1 = cols - ent(4, 6); const y1 = rows - ent(3, 5);
    for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) {
      const bordure = r === y0 || r === y1 || c === x0 || c === x1;
      if (bordure) { if (R() < 0.62) poserSol(c, r, 'mur'); else poserSol(c, r, 'gravier'); } else poserSol(c, r, herbes(c, r) > 0.66 ? 'herbe' : herbes(c, r) > 0.58 ? 'gravier' : 'dalles');
    }
    // colonnes brisées en deux rangées
    for (let c = x0 + 2; c < x1 - 1; c += 3) { poserDeco(c, y0 + 2, 'colonne-brisee'); poserDeco(c, y1 - 2, 'colonne-brisee'); }
    const ac = x1 - 2; const ar = Math.floor((y0 + y1) / 2);
    poserDeco(ac, ar, 'autel');
    poserDeco(ac - 2, ar, 'cercle-rituel');
    for (const dr of [-2, 2]) { poserDeco(ac, ar + dr, 'candelabre'); lumiere(ac, ar + dr, 'arcane'); }
    g.cachette = pc(ac - 2, ar);
    g.entree = pc(x0 - 2, ar);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (g.deco[k(c, r)] || MUR.has(sol(c, r))) continue;
      const dedans = c > x0 && c < x1 && r > y0 && r < y1;
      const v = R();
      if (!dedans && v < 0.06) poserDeco(c, r, un(['🌲', '🌳', '🪨', '🌿']));
      else if (dedans && v < 0.05) poserDeco(c, r, un(['🪨', '🦴', '🌿', '🕸️']));
      else if (!dedans && v < 0.075) poserDeco(c, r, 'menhir');
    }
    g.nuit = 0.6;
    g.meteo = { type: 'brouillard', intensite: 0.5, vent: 0.2, son: true };
    g.sons.push({ type: 'vent', volume: 0.35, x: null }, { type: 'grillons', volume: 0.35, x: null });
    g.info = 'Temple effondré, autel maudit au fond (★)';
  }

  ({ donjon: () => salles(false), crypte: () => salles(true), caverne, foret, taverne, ruines }[type] || (() => salles(false)))();
  return {
    titre: opts.titre || TYPES_CARTE[type].nom.replace(/^\S+\s/, ''), cols, rows, fond: g.fond, sol: g.sol, deco: g.deco,
    eclairage: g.nuit != null ? { actif: true, nuit: g.nuit, lumieres: g.lum } : { actif: false, lumieres: g.lum },
    sons: g.sons.map((s) => ({ rayon: 8, ...s })), meteo: g.meteo, entree: g.entree, cachette: g.cachette, info: g.info, graine,
  };
}

/** Aperçu de la carte générée sur un canvas. */
function dessinerApercu(cv, carte) {
  const ctx = cv.getContext('2d');
  const s = Math.max(4, Math.floor(Math.min(cv.width / carte.cols, cv.height / carte.rows)));
  ctx.clearRect(0, 0, cv.width, cv.height);
  const ox = Math.floor((cv.width - s * carte.cols) / 2);
  const oy = Math.floor((cv.height - s * carte.rows) / 2);
  for (let r = 0; r < carte.rows; r++) {
    for (let c = 0; c < carte.cols; c++) {
      const key = carte.sol[c + ',' + r] || carte.fond;
      ctx.drawImage(terrainTexture(key, s, (c * 7 + r * 13) % 4), ox + c * s, oy + r * s);
      const d = carte.deco[c + ',' + r];
      if (!d) continue;
      if (d === PORTE) { ctx.fillStyle = '#8a5a2a'; ctx.fillRect(ox + c * s + s * 0.15, oy + r * s + s * 0.15, s * 0.7, s * 0.7); }
      else if (OBJETS[d]) dessinerObjet(ctx, d, ox + c * s, oy + r * s, s);
      else {
        ctx.font = `${Math.round(s * 0.8)}px ${EMOJI_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#000';
        ctx.fillText(d, ox + c * s + s / 2, oy + r * s + s / 2);
      }
    }
  }
  for (const l of carte.eclairage.lumieres) {
    const x = ox + (l.x / 100) * s * carte.cols; const y = oy + (l.y / 100) * s * carte.rows;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, s * 2.5);
    gr.addColorStop(0, 'rgba(255,200,100,.45)');
    gr.addColorStop(1, 'rgba(255,200,100,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x - s * 2.5, y - s * 2.5, s * 5, s * 5);
  }
  if (carte.cachette) {
    const x = ox + (carte.cachette.x / 100) * s * carte.cols; const y = oy + (carte.cachette.y / 100) * s * carte.rows;
    ctx.font = `bold ${Math.max(12, s * 1.4)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#000';
    ctx.strokeText('★', x, y);
    ctx.fillStyle = '#ffd24a';
    ctx.fillText('★', x, y);
  }
}

// ------------------------------------------------------------------ panneau du MJ (Séance → Cartes)
let carteGeneree = null;
$('#gc-type').replaceChildren(...Object.entries(TYPES_CARTE).map(([k2, t]) => el('option', { value: k2, text: t.nom })));
function nouvelleCarte() {
  const type = $('#gc-type').value;
  $('#gc-salles-l').hidden = !TYPES_CARTE[type].salles;
  carteGeneree = genererCarte(type, Number($('#gc-cols').value), Number($('#gc-rows').value), { salles: Number($('#gc-salles').value) });
  $('#gc-titre').value = carteGeneree.titre;
  $('#gc-info').textContent = carteGeneree.info;
  dessinerApercu($('#gc-apercu'), carteGeneree);
}
for (const id of ['#gc-type', '#gc-cols', '#gc-rows', '#gc-salles']) $(id).addEventListener('change', nouvelleCarte);
$('#gc-autre').addEventListener('click', nouvelleCarte);
$('#gencarte-box').addEventListener('toggle', (ev) => { if (ev.target.open && !carteGeneree) nouvelleCarte(); });
$('#gc-creer').addEventListener('click', () => {
  if (!carteGeneree) nouvelleCarte();
  const c = carteGeneree;
  const note = c.cachette ? `★ Coin des monstres / repaire : vers ${Math.round(c.cachette.x)} % à droite, ${Math.round(c.cachette.y)} % vers le bas (lumière, trésor).` : '';
  socket.emit('scene:generee', { ...c, titre: $('#gc-titre').value.trim() || c.titre, notes: note }, (res) => {
    if (res && !res.ok) return toast(res.error);
    toast('Battle map créée et affichée. Retouche-la avec 🖌 Éditer la carte.');
    carteGeneree = null;
    if ($('#gencarte-box').open) nouvelleCarte();
  });
});
