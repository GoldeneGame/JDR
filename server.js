'use strict';
/**
 * La Taverne — serveur de table de jeu de rôle.
 * Un MJ (mot de passe) + des joueurs (nom du personnage).
 * État de la partie sauvegardé dans data/partie.json.
 */
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

// Version .exe (Node « single executable ») : les fichiers de l'interface sont
// embarqués dans l'exécutable, et les données vivent à côté du .exe.
let sea = null;
try { sea = require('node:sea'); if (!sea.isSea()) sea = null; } catch { sea = null; }

const ROOT = sea ? path.dirname(process.execPath) : __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const IMG_DIR = path.join(DATA_DIR, 'images');
const SON_DIR = path.join(DATA_DIR, 'musiques');
const SAVE_FILE = path.join(DATA_DIR, 'partie.json');

// ---------------------------------------------------------------- fenêtre de jeu
// L'interface s'ouvre dans sa propre fenêtre (TaverneFenetre.exe, WebView2) plutôt que dans le
// navigateur. Le programme est embarqué dans LaTaverne.exe et déposé dans %LOCALAPPDATA%\LaTaverne.
const DOSSIER_FENETRE = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'LaTaverne');

/** Chemin de TaverneFenetre.exe (extrait de l'exe si besoin), ou null s'il n'est pas disponible. */
function fenetreDeJeu() {
  if (process.platform !== 'win32') return null;
  if (!sea) {
    const dev = path.join(__dirname, 'fenetre', 'target', 'release', 'TaverneFenetre.exe');
    return fs.existsSync(dev) ? dev : null;
  }
  const dir = path.join(DOSSIER_FENETRE, 'programme');
  for (const f of ['TaverneFenetre.exe', 'WebView2Loader.dll', 'icone.rgba']) {
    let buf;
    try { buf = Buffer.from(sea.getRawAsset('fenetre/' + f)); } catch { if (f === 'TaverneFenetre.exe') return null; continue; }
    const dest = path.join(dir, f);
    try {
      if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(buf)) {
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(dest, buf);
      }
    } catch { /* déjà ouverte par une autre fenêtre : on garde celle qui est là */ }
  }
  return path.join(dir, 'TaverneFenetre.exe');
}

function argsFenetre(url, motDePasseMJ) {
  const a = ['--url', url, '--titre', 'La Taverne', '--donnees', path.join(DOSSIER_FENETRE, 'fenetre'),
    '--exclure', 'taverne-session'];
  const icone = path.join(DOSSIER_FENETRE, 'programme', 'icone.rgba');
  if (sea && fs.existsSync(icone)) a.push('--icone', icone);
  if (motDePasseMJ) a.push('--mj', String(motDePasseMJ));
  if (sea) a.push('--cacher-console'); // la console noire n'est plus utile une fois la fenêtre ouverte
  return a;
}

function ouvrirNavigateur(url) {
  spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}

// Joueur : `LaTaverne.exe --rejoindre <lien>` ouvre la partie du MJ dans la fenêtre de jeu,
// sans lancer de serveur sur ce PC (c'est ce que fait « Rejoindre une partie » dans Winton).
const iRejoindre = process.argv.indexOf('--rejoindre');
if (iRejoindre >= 0) {
  const lien = String(process.argv[iRejoindre + 1] || '').trim();
  if (!/^https?:\/\/[^\s"]+$/i.test(lien)) {
    console.log('\n  Ce lien de partie n\'est pas valide : il doit commencer par https:// ou http://.\n');
    process.exit(1);
  }
  const exe = fenetreDeJeu();
  const r = exe ? spawnSync(exe, argsFenetre(lien, null), { stdio: 'ignore' }) : { status: 2 };
  if (r.status === 2 || r.error) ouvrirNavigateur(lien);
  process.exit(0);
}

fs.mkdirSync(IMG_DIR, { recursive: true });

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

const CONFIG_FILE = path.join(ROOT, 'config.json');
const DEFAULT_CONFIG = { port: 3000, motDePasseMJ: 'dragon', tunnelCloudflare: true, ouvrirNavigateur: true, fenetreDeJeu: true };
if (!fs.existsSync(CONFIG_FILE)) {
  try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2)); } catch { /* dossier en lecture seule */ }
}
const config = Object.assign({}, DEFAULT_CONFIG, readJson(CONFIG_FILE, {}));

// ---------------------------------------------------------------- utilitaires
const uid = () => crypto.randomBytes(6).toString('hex');
const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const str = (v, max = 200) => String(v ?? '').slice(0, max);
const num = (v, min, max, def = 0) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
/** Taille d'un pion, en cases : de 0,25 à 6, au vingtième près (0,5 = petit, 1 = moyen, 2 = grand…). */
const tailleOk = (v, def = 1) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(Math.min(6, Math.max(0.25, n)) * 20) / 20 : def; };
/** Échelle de tous les pions d'une carte (pour coller aux cases dessinées sur l'image) : de 25 % à 400 %. */
const echelleOk = (v, def = 1) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(Math.min(4, Math.max(0.25, n)) * 100) / 100 : def; };
const pct = (v) => { const n = Number(v); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 50; };
const mod = (v) => Math.floor(((Number(v) || 10) - 10) / 2);
const fmtMod = (m) => (m >= 0 ? '+' : '') + m;
const isColor = (c) => /^#[0-9a-f]{6}$/i.test(String(c || ''));
const COLORS = ['#e6194b', '#3cb44b', '#4363d8', '#f58231', '#911eb4', '#42d4f4', '#f032e6',
  '#bfef45', '#469990', '#9a6324', '#e6beff', '#fffac8', '#aaffc3', '#ffd8b1'];

// ---------------------------------------------------------------- dés
/** Formules : 1d20+5, 2d6+1d4-1, 2d20kh1 (avantage), 2d20kl1, 4d6kh3, d% */
function rollFormula(formula) {
  const f = String(formula || '').toLowerCase().replace(/\s+/g, '');
  if (!f || f.length > 60) throw new Error('Formule invalide');
  const re = /([+-])?(?:(\d*)d(\d+|%)(?:(kh|kl)(\d+))?|(\d+))/y;
  const parts = [];
  let pos = 0, total = 0, diceCount = 0;
  while (pos < f.length) {
    re.lastIndex = pos;
    const m = re.exec(f);
    if (!m || !m[0]) throw new Error('Formule invalide : ' + f);
    if (pos > 0 && !m[1]) throw new Error('Formule invalide : ' + f);
    pos = re.lastIndex;
    const sign = m[1] === '-' ? -1 : 1;
    if (m[3]) {
      const n = m[2] ? parseInt(m[2], 10) : 1;
      const faces = m[3] === '%' ? 100 : parseInt(m[3], 10);
      if (n < 1 || n > 100 || faces < 2 || faces > 1000) throw new Error('Trop de dés ou dé invalide');
      diceCount += n;
      if (diceCount > 200) throw new Error('Trop de dés');
      const rolls = Array.from({ length: n }, () => crypto.randomInt(1, faces + 1));
      let kept = rolls.map(() => true);
      if (m[4]) {
        const k = Math.min(n, Math.max(1, parseInt(m[5], 10)));
        const order = rolls.map((v, i) => [v, i]).sort((a, b) => (m[4] === 'kh' ? b[0] - a[0] : a[0] - b[0]));
        const keep = new Set(order.slice(0, k).map(([, i]) => i));
        kept = rolls.map((_, i) => keep.has(i));
      }
      const sum = rolls.reduce((s, v, i) => s + (kept[i] ? v : 0), 0);
      total += sign * sum;
      parts.push({ type: 'dice', sign, n, faces, keep: m[4] ? m[4] + m[5] : null, rolls, kept });
    } else {
      const value = parseInt(m[6], 10);
      total += sign * value;
      parts.push({ type: 'const', sign, value });
    }
  }
  if (!parts.some((p) => p.type === 'dice')) throw new Error('Il faut au moins un dé (ex : 1d20)');
  return { formula: f, total, parts };
}

// ---------------------------------------------------------------- état de la partie
const defaultState = () => ({
  characters: {},
  scenes: [],
  scene: { actif: null, grille: true, cellule: 70, metresCase: 1.5, echellePions: 1 },
  tokens: {},
  initiative: { entries: [], actif: null, round: 1 },
  log: [],
});
const saved = readJson(SAVE_FILE, {});
const state = Object.assign(defaultState(), saved);
state.scene = Object.assign(defaultState().scene, saved.scene || {});
delete state.scene.aimant; // anciens réglages d'aimant aux cases (option retirée)
delete state.scene.aimantCases;
state.initiative = Object.assign(defaultState().initiative, saved.initiative || {});

let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 300);
}
function saveNow() {
  clearTimeout(saveTimer);
  try {
    fs.writeFileSync(SAVE_FILE + '.tmp', JSON.stringify(state, null, 1));
    fs.renameSync(SAVE_FILE + '.tmp', SAVE_FILE);
  } catch (e) { console.error('Sauvegarde impossible :', e.message); }
}

function newCharacter(name) {
  const used = new Set(Object.values(state.characters).map((c) => c.couleur));
  return {
    id: uid(), name, race: '', classe: '', niveau: 1, alignement: '', historique: '',
    pv: 10, pvMax: 10, pvTemp: 0, ca: 10, vitesse: 9, xp: 0, pp: 0, po: 0, pa: 0, pc: 0,
    stats: { for: 10, dex: 10, con: 10, int: 10, sag: 10, cha: 10 },
    competences: '', inventaire: '', sorts: '', notes: '',
    couleur: COLORS.find((c) => !used.has(c)) || COLORS[Math.floor(Math.random() * COLORS.length)],
  };
}

// ---- apparence des pions (« skins »)
const CONTENUS = ['figurine', 'initiales', 'embleme', 'image', 'monstre'];
const VISUELS_MONSTRES = ['rat', 'serpent', 'bandit', 'kobold', 'gobelin', 'squelette', 'zombie', 'loup', 'sanglier', 'chauvesouris', 'orc', 'hobgobelin', 'gnoll', 'araignee', 'goule', 'spectre', 'ours', 'scorpion', 'ogre', 'chevalier', 'mage', 'troll', 'demon', 'golem', 'dragon', 'vampire'];
const FORMES = ['socle', 'rond', 'carre', 'hexa', 'ecu'];
const CADRES = ['simple', 'bronze', 'argent', 'or', 'feu', 'glace', 'nature', 'arcane', 'ombre', 'sacre', 'sang'];

// Petit personnage personnalisable : chaque option est une liste fermée (le client dessine le SVG).
const FIG_ENUMS = {
  cheveux: ['chauve', 'court', 'long', 'herisse', 'queue', 'chignon'],
  barbe: ['aucune', 'courte', 'longue', 'moustache'],
  oreilles: ['humaines', 'elfiques'],
  tenue: ['tunique', 'robe', 'armure', 'cuir'],
  tete: ['rien', 'casque', 'capuche', 'mage', 'couronne', 'cornes', 'bandeau'],
  arme: ['aucune', 'epee', 'hache', 'baton', 'arc', 'dague', 'masse', 'lance'],
};
const FIG_COLORS = ['peau', 'couleurCheveux', 'couleurTenue', 'couleurCape'];
const FIG_BOOLS = ['crocs', 'bouclier', 'cape'];
const PEAUX = ['#f6d3b3', '#e8b48a', '#c68642', '#8d5524', '#5c3a1e'];
const CHEVEUX = ['#2b1a10', '#6b3e1f', '#c98a3a', '#e8d27a', '#b8b8b8', '#a3271b'];
const TENUES = ['#24456b', '#7a1f1f', '#2f6b2f', '#5b2a86', '#8a6a2a'];

function defaultFigurine() {
  const r = (l) => l[Math.floor(Math.random() * l.length)];
  return {
    peau: r(PEAUX), cheveux: r(['court', 'long', 'queue', 'herisse']), couleurCheveux: r(CHEVEUX),
    barbe: 'aucune', oreilles: 'humaines', crocs: false,
    tenue: r(['tunique', 'cuir', 'armure']), couleurTenue: r(TENUES),
    tete: 'rien', arme: r(['epee', 'hache', 'baton', 'arc', 'dague']), bouclier: false,
    cape: true, couleurCape: r(TENUES),
  };
}
function normalizeFigurine(f = {}, base = defaultFigurine()) {
  const out = {};
  for (const [k, list] of Object.entries(FIG_ENUMS)) out[k] = list.includes(f[k]) ? f[k] : (list.includes(base[k]) ? base[k] : list[0]);
  for (const k of FIG_COLORS) out[k] = isColor(f[k]) ? f[k] : (isColor(base[k]) ? base[k] : '#888888');
  for (const k of FIG_BOOLS) out[k] = typeof f[k] === 'boolean' ? f[k] : !!base[k];
  return out;
}

function normalizeSkin(s = {}, base = {}) {
  const pick = (v, list, def) => (list.includes(v) ? v : def);
  const skin = {
    contenu: pick(s.contenu, CONTENUS, pick(base.contenu, CONTENUS, 'initiales')),
    embleme: s.embleme !== undefined ? str(s.embleme, 16) : (base.embleme || '⚔️'),
    image: base.image || null, // l'image ne change que via « token:image »
    forme: pick(s.forme, FORMES, pick(base.forme, FORMES, 'rond')),
    cadre: pick(s.cadre, CADRES, pick(base.cadre, CADRES, 'simple')),
    figurine: normalizeFigurine(s.figurine && typeof s.figurine === 'object' ? s.figurine : {}, base.figurine || defaultFigurine()),
    monstre: pick(s.monstre, VISUELS_MONSTRES, pick(base.monstre, VISUELS_MONSTRES, 'gobelin')),
  };
  if (skin.contenu === 'image' && !skin.image) skin.contenu = 'initiales';
  return skin;
}
for (const t of Object.values(state.tokens)) t.skin = normalizeSkin({}, t.skin || {});

function removeTokenImage(t) {
  const img = t && t.skin && t.skin.image;
  if (img && /^\/images\/pion-[a-f0-9]+\.(png|jpg|webp)$/.test(img)) fs.unlink(path.join(IMG_DIR, path.basename(img)), () => {});
}

/** Image importée par le MJ pour un pion (data URL) : enregistrée sous /images/<prefixe>-xxx ; null si invalide. */
function ecrireImagePion(data, prefixe = 'pion') {
  const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(String(data || ''));
  if (!m || m[2].length > 4e6) return null;
  const file = `${prefixe}-${uid()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
  fs.writeFileSync(path.join(IMG_DIR, file), Buffer.from(m[2], 'base64'));
  return '/images/' + file;
}
/** Image d'un monstre du bestiaire perso : effacée seulement si plus aucun monstre ni pion ne s'en sert. */
function oublierImageBete(img) {
  if (!img || !/^\/images\/bete-[a-f0-9]+\.(png|jpg|webp)$/.test(img)) return;
  if (state.bestiairePerso.some((m) => m.image === img) || Object.values(state.tokens).some((t) => t.skin && t.skin.image === img)) return;
  fs.unlink(path.join(IMG_DIR, path.basename(img)), () => {});
}

/** Première place libre en haut à gauche de la carte, pour que les nouveaux pions ne se chevauchent pas. */
function freeSpot(taille = 1) {
  const taken = Object.values(state.tokens);
  // les grandes créatures prennent plus de place (et les figurines debout dépassent vers le haut)
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 13; col++) {
      const x = 5 + col * 7 + (taille - 1) * 3;
      const y = 12 + row * 11 + (taille - 1) * 6;
      if (x > 95 || y > 92) continue;
      if (!taken.some((t) => Math.abs(t.x - x) < 3.4 * ((t.taille || 1) + taille) && Math.abs(t.y - y) < 5 * ((t.taille || 1) + taille))) return { x, y };
    }
  }
  return { x: 10 + Math.random() * 40, y: 10 + Math.random() * 40 };
}

// ---------------------------------------------------------------- clans : qui est avec qui
const CAMPS = ['equipe', 'monstre', 'pnj'];
/** Clan d'un pion : celui fixé par le MJ, sinon équipe pour un joueur, monstre s'il a des PV, PNJ sinon. */
const campDe = (t) => (CAMPS.includes(t.camp) ? t.camp : t.ownerId ? 'equipe' : t.pvMax ? 'monstre' : 'pnj');
for (const t of Object.values(state.tokens)) t.camp = campDe(t); // anciennes parties : clan déduit

// ---------------------------------------------------------------- états (conditions D&D) portés par les pions
const ETATS = {
  a_terre: 'à terre', aveugle: 'aveuglé', assourdi: 'assourdi', charme: 'charmé', effraye: 'effrayé', agrippe: 'agrippé',
  entrave: 'entravé', etourdi: 'étourdi', invisible: 'invisible', neutralise: 'neutralisé', paralyse: 'paralysé',
  petrifie: 'pétrifié', empoisonne: 'empoisonné', inconscient: 'inconscient', epuise: 'épuisé', concentration: 'concentré',
};
for (const t of Object.values(state.tokens)) t.etats = Array.isArray(t.etats) ? t.etats.filter((k) => ETATS[k]) : [];
const tokenDuPerso = (c) => Object.values(state.tokens).find((t) => t.ownerId === c.id);
/** Pose ou retire un état ; renvoie true si quelque chose a changé. */
function poserEtat(t, k, actif) {
  if (!t || !ETATS[k]) return false;
  t.etats = Array.isArray(t.etats) ? t.etats : [];
  const a = t.etats.includes(k);
  if (actif && !a) t.etats.push(k);
  else if (!actif && a) t.etats = t.etats.filter((x) => x !== k);
  else return false;
  return true;
}

// ---------------------------------------------------------------- jets de sauvegarde contre la mort (joueur à 0 PV)
/** À 0 PV : inconscient, compteur de jets contre la mort ; au-dessus : debout, compteur remis à zéro. */
function majInconscience(c) {
  const t = tokenDuPerso(c);
  if (c.pv > 0) {
    c.mort = null;
    poserEtat(t, 'inconscient', false);
  } else {
    if (!c.mort) c.mort = { ok: 0, ko: 0, stable: false, mort: false };
    poserEtat(t, 'inconscient', true);
  }
}
/** Bilan après un jet ou un coup : 3 succès = stabilisé, 3 échecs = mort. Renvoie le texte à annoncer, ou ''. */
function bilanMort(c) {
  const m = c.mort;
  if (!m) return '';
  m.ok = Math.min(3, Math.max(0, m.ok));
  m.ko = Math.min(3, Math.max(0, m.ko));
  if (m.ko >= 3 && !m.mort) { m.mort = true; m.stable = false; noter('mort', { nom: c.name }); return `☠ ${c.name} succombe à ses blessures…`; }
  if (m.ok >= 3 && !m.stable && !m.mort) { m.stable = true; noter('stable', { nom: c.name }); return `🩹 ${c.name} est stabilisé : inconscient, mais hors de danger.`; }
  return '';
}

function createToken({ label, couleur, taille = 1, ownerId = null, cache = false, skin = null, stats = null, camp = null, image = null, x = null, y = null }) {
  const t = {
    id: uid(), label: str(label, 30), couleur: isColor(couleur) ? couleur : '#8b1e1e',
    taille: tailleOk(taille), ownerId, cache: !!cache,
    camp: CAMPS.includes(camp) ? camp : ownerId ? 'equipe' : stats ? 'monstre' : 'pnj',
    ...freeSpot(tailleOk(taille)),
    skin: normalizeSkin(skin || (ownerId ? { contenu: 'figurine', forme: 'socle', cadre: 'or' } : { cadre: 'simple' })),
  };
  if (image && /^\/images\/(pion|bete)-[a-f0-9]+\.(png|jpg|webp)$/.test(image)) { t.skin.image = image; t.skin.contenu = 'image'; }
  if (Number.isFinite(Number(x)) && Number.isFinite(Number(y)) && x !== null && y !== null) {
    t.x = Math.min(100, Math.max(0, Number(x)));
    t.y = Math.min(100, Math.max(0, Number(y)));
  }
  // Monstres / PNJ : points de vie, CA et attaque (les PV des joueurs sont sur leur fiche)
  if (!ownerId && stats) {
    t.pvMax = num(stats.pv, 1, 9999, 10);
    t.pv = t.pvMax;
    t.ca = num(stats.ca, 0, 50, 10);
    if (stats.attaque) t.attaque = str(stats.attaque, 60);
    if (stats.degats) t.degats = str(stats.degats, 40);
    if (stats.modele) t.modele = str(stats.modele, 30);
  }
  state.tokens[t.id] = t;
  return t;
}

/** Pose n exemplaires d'un monstre du bestiaire (positions précises en option) ; renvoie leurs noms. */
function poserMonstres(m, n, { cache, initiative, pvAuxDes, positions } = {}) {
  const noms = [];
  for (let i = 0; i < n; i++) {
    const pv = pvAuxDes && /d/i.test(m.pv) ? Math.max(1, rollFormula(m.pv).total) : m.pvMoyen;
    const t = createToken({
      label: nextLabel(m.nom), couleur: m.couleur, taille: m.taille || 1, cache,
      skin: m.image ? { contenu: 'image', embleme: m.emb, forme: 'rond', cadre: m.cadre || 'sang' }
        : { contenu: 'monstre', monstre: m.visuel || m.id, embleme: m.emb, forme: 'socle', cadre: m.cadre || 'sang' },
      stats: { pv, ca: m.ca, attaque: m.attaque, degats: m.degats, modele: m.id },
      image: m.image || null,
    });
    if (positions && positions[i]) { t.x = positions[i].x; t.y = positions[i].y; }
    noms.push(t.label);
    if (initiative) {
      const roll = rollFormula('1d20' + fmtMod(m.dex || 0));
      state.initiative.entries.push({ id: uid(), name: t.label, couleur: t.couleur, tokenId: t.id, valeur: roll.total, cache: !!cache });
    }
  }
  if (initiative) sortInitiative();
  return noms;
}

// ---------------------------------------------------------------- bestiaire (monstres prêts à poser)
// pv : formule de dés (la moyenne est utilisée, ou un jet si le MJ le demande) ; dex : bonus d'initiative
const BESTIAIRE = [
  { id: 'rat', nom: 'Rat géant', fp: '1/8', pv: '2d6', ca: 12, dex: 2, emb: '🐀', couleur: '#6b5a4a', attaque: 'Morsure +4', degats: '1d4+2' },
  { id: 'serpent', nom: 'Serpent venimeux', fp: '1/8', pv: '2d4', ca: 13, dex: 3, emb: '🐍', couleur: '#4a7a2a', attaque: 'Morsure +5', degats: '1d4+3d4' },
  { id: 'bandit', nom: 'Bandit', fp: '1/8', pv: '2d8+2', ca: 12, dex: 1, emb: '🗡️', couleur: '#5a3a2a', attaque: 'Cimeterre +3', degats: '1d6+1' },
  { id: 'kobold', nom: 'Kobold', fp: '1/8', pv: '2d6', ca: 12, dex: 2, emb: '🐲', couleur: '#a0522d', attaque: 'Dague +4', degats: '1d4+2' },
  { id: 'gobelin', nom: 'Gobelin', fp: '1/4', pv: '2d6', ca: 15, dex: 2, emb: '👺', couleur: '#4f7a2a', attaque: 'Cimeterre +4', degats: '1d6+2' },
  { id: 'squelette', nom: 'Squelette', fp: '1/4', pv: '2d8+4', ca: 13, dex: 2, emb: '💀', couleur: '#8a8270', cadre: 'ombre', attaque: 'Épée courte +4', degats: '1d6+2' },
  { id: 'zombie', nom: 'Zombie', fp: '1/4', pv: '3d8+9', ca: 8, dex: -2, emb: '🧟', couleur: '#5d7a4a', cadre: 'ombre', attaque: 'Coup +3', degats: '1d6+1' },
  { id: 'loup', nom: 'Loup', fp: '1/4', pv: '2d8+2', ca: 13, dex: 2, emb: '🐺', couleur: '#6a6a6a', cadre: 'nature', attaque: 'Morsure +4', degats: '2d4+2' },
  { id: 'sanglier', nom: 'Sanglier', fp: '1/4', pv: '2d8+2', ca: 11, dex: 0, emb: '🐗', couleur: '#5a3a1a', cadre: 'nature', attaque: 'Défenses +3', degats: '1d6+1' },
  { id: 'chauvesouris', nom: 'Chauve-souris géante', fp: '1/4', pv: '4d10', ca: 13, dex: 3, emb: '🦇', couleur: '#3a2a3a', cadre: 'ombre', attaque: 'Morsure +4', degats: '1d6+2' },
  { id: 'orc', nom: 'Orc', fp: '1/2', pv: '2d8+6', ca: 13, dex: 1, emb: '🪓', couleur: '#4a6a2a', cadre: 'sang', attaque: 'Hache à deux mains +5', degats: '1d12+3' },
  { id: 'hobgobelin', nom: 'Hobgobelin', fp: '1/2', pv: '2d8+2', ca: 18, dex: 1, emb: '🛡️', couleur: '#8a3a1a', cadre: 'bronze', attaque: 'Épée longue +3', degats: '1d8+1' },
  { id: 'gnoll', nom: 'Gnoll', fp: '1/2', pv: '5d8', ca: 15, dex: 1, emb: '🦴', couleur: '#8a6a3a', cadre: 'sang', attaque: 'Lance +4', degats: '1d6+2' },
  { id: 'araignee', nom: 'Araignée géante', fp: '1', pv: '4d10+4', ca: 14, dex: 3, emb: '🕷️', couleur: '#2a2a2a', cadre: 'ombre', taille: 2, attaque: 'Morsure +5 (poison)', degats: '1d8+3+2d8' },
  { id: 'goule', nom: 'Goule', fp: '1', pv: '5d8', ca: 12, dex: 2, emb: '🧟', couleur: '#6a5a7a', cadre: 'ombre', attaque: 'Griffes +4 (paralysie)', degats: '2d4+2' },
  { id: 'spectre', nom: 'Spectre', fp: '1', pv: '5d8', ca: 12, dex: 2, emb: '👻', couleur: '#5a6a8a', cadre: 'arcane', attaque: 'Toucher +4', degats: '3d6' },
  { id: 'ours', nom: 'Ours brun', fp: '1', pv: '4d10+12', ca: 11, dex: 0, emb: '🐻', couleur: '#6a4a2a', cadre: 'nature', taille: 2, attaque: 'Griffes +6', degats: '2d6+4' },
  { id: 'scorpion', nom: 'Scorpion géant', fp: '3', pv: '7d10+14', ca: 15, dex: 1, emb: '🦂', couleur: '#8a5a2a', taille: 2, attaque: 'Pince +4', degats: '1d8+2' },
  { id: 'ogre', nom: 'Ogre', fp: '2', pv: '7d10+21', ca: 11, dex: -1, emb: '👹', couleur: '#7a5a3a', cadre: 'bronze', taille: 2, attaque: 'Massue +6', degats: '2d8+4' },
  { id: 'chevalier', nom: 'Chevalier noir', fp: '3', pv: '8d8+16', ca: 18, dex: 0, emb: '⚔️', couleur: '#2a2a3a', cadre: 'argent', attaque: 'Épée longue +5 (×2)', degats: '1d8+3' },
  { id: 'mage', nom: 'Mage maléfique', fp: '6', pv: '9d8', ca: 12, dex: 2, emb: '🧙', couleur: '#4a2a6a', cadre: 'arcane', attaque: 'Trait de feu +6', degats: '4d10' },
  { id: 'troll', nom: 'Troll', fp: '5', pv: '8d10+40', ca: 15, dex: 1, emb: '🧌', couleur: '#3a6a4a', cadre: 'nature', taille: 2, attaque: 'Griffes +7 (×2)', degats: '2d6+4' },
  { id: 'demon', nom: 'Démon', fp: '6', pv: '11d10+33', ca: 15, dex: 2, emb: '😈', couleur: '#7a1a1a', cadre: 'feu', taille: 2, attaque: 'Griffes +6', degats: '2d6+3' },
  { id: 'golem', nom: 'Golem de pierre', fp: '10', pv: '17d10+85', ca: 17, dex: -1, emb: '🗿', couleur: '#7a7a7a', cadre: 'argent', taille: 2, attaque: 'Coup +10 (×2)', degats: '3d8+6' },
  { id: 'dragon', nom: 'Jeune dragon rouge', fp: '10', pv: '17d10+85', ca: 18, dex: 0, emb: '🐉', couleur: '#a01a1a', cadre: 'feu', taille: 3, attaque: 'Morsure +10', degats: '2d10+6+1d6' },
  { id: 'vampire', nom: 'Vampire', fp: '13', pv: '17d8+68', ca: 16, dex: 4, emb: '🧛', couleur: '#3a0a1a', cadre: 'sang', attaque: 'Morsure +9', degats: '1d6+4+3d6' },
];
/** Moyenne d'une formule de dés (ex. 2d6+2 → 9). */
function avgFormula(f) {
  return Math.max(1, Math.floor(rollFormula(f).parts.reduce((s, p) => s + p.sign * (p.type === 'dice' ? p.n * (p.faces + 1) / 2 : p.value), 0)));
}
for (const m of BESTIAIRE) m.pvMoyen = avgFormula(m.pv);
/** PV moyens : un nombre fixe (« 45 ») ou une formule de dés (« 6d8+12 »). */
const pvMoyenDe = (pv) => (/^\d{1,4}$/.test(String(pv)) ? Math.max(1, parseInt(pv, 10)) : avgFormula(pv));
// Monstres créés par le MJ (bestiaire personnalisé), ajoutés à ceux du bestiaire
state.bestiairePerso = Array.isArray(state.bestiairePerso) ? state.bestiairePerso : [];
for (const m of state.bestiairePerso) { try { m.pvMoyen = pvMoyenDe(m.pv); } catch { m.pvMoyen = 1; } }
const tousMonstres = () => BESTIAIRE.concat(state.bestiairePerso);
const trouverMonstre = (id) => tousMonstres().find((x) => x.id === id);

/** Nom libre suivant : « Gobelin 3 » s'il y a déjà Gobelin 1 et 2. */
function nextLabel(nom) {
  let max = 0;
  const re = new RegExp('^' + nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' (\\d+)$');
  for (const t of Object.values(state.tokens)) { const m = re.exec(t.label); if (m) max = Math.max(max, Number(m[1])); }
  return `${nom} ${max + 1}`;
}

const TEXT_FIELDS = { race: 40, classe: 40, alignement: 40, historique: 60, competences: 5000, inventaire: 5000, sorts: 5000, notes: 5000 };
const NUM_FIELDS = { niveau: [1, 30], pv: [-999, 9999], pvMax: [1, 9999], pvTemp: [0, 999], ca: [0, 50], vitesse: [0, 99], xp: [0, 9999999], pp: [0, 9999999], po: [0, 9999999], pa: [0, 9999999], pc: [0, 9999999] };
const STAT_KEYS = ['for', 'dex', 'con', 'int', 'sag', 'cha'];

function applyPatch(c, patch) {
  for (const [k, max] of Object.entries(TEXT_FIELDS)) if (k in patch) c[k] = str(patch[k], max);
  for (const [k, [min, max]] of Object.entries(NUM_FIELDS)) if (k in patch) c[k] = num(patch[k], min, max, c[k]);
  if (patch.stats && typeof patch.stats === 'object') {
    for (const k of STAT_KEYS) if (k in patch.stats) c.stats[k] = num(patch.stats[k], 1, 30, c.stats[k]);
  }
  if ('couleur' in patch && isColor(patch.couleur)) c.couleur = patch.couleur;
  if ('name' in patch) {
    const name = str(patch.name, 40).trim();
    const taken = Object.values(state.characters).some((o) => o.id !== c.id && norm(o.name) === norm(name));
    if (name.length >= 2 && !taken) c.name = name;
  }
  // Répercute nom / couleur sur le pion et l'initiative
  for (const t of Object.values(state.tokens)) if (t.ownerId === c.id) { t.label = c.name; t.couleur = c.couleur; }
  for (const e of state.initiative.entries) if (e.charId === c.id) { e.name = c.name; e.couleur = c.couleur; }
}

let combatNote = state.initiative.entries.length > 0;
function sortInitiative() {
  state.initiative.entries.sort((a, b) => b.valeur - a.valeur);
  // premier combattant inscrit : un combat commence
  if (!combatNote && state.initiative.entries.length) { combatNote = true; noter('combat', {}); }
  if (!state.initiative.entries.length) combatNote = false;
}

// ---------------------------------------------------------------- diaporamas (slides projetées aux joueurs)
const SLIDE_STYLES = ['parchemin', 'sombre', 'sang', 'mystique', 'nature', 'glace', 'epique'];
state.slides = Object.assign({ decks: [], projection: null }, state.slides || {});

const TRANSITIONS = ['fondu', 'noir', 'aucune'];

/** Étape d'un déroulé : une slide projetée, ou une carte (scène) affichée sur la table. */
function newSlide(p = {}) {
  const commun = {
    id: uid(),
    // musique lancée quand l'étape arrive : null = ne rien changer, 'stop' = couper, sinon une piste
    musique: typeof p.musique === 'string' && /^(stop|f:[\w-]{1,40}|[a-z]{2,20})$/.test(p.musique) ? p.musique : null,
    transition: TRANSITIONS.includes(p.transition) ? p.transition : 'fondu',
    // sigle libre du MJ (emoji ou quelques lettres) pour repérer l'étape dans le déroulé
    sigle: typeof p.sigle === 'string' ? [...p.sigle.trim()].slice(0, 6).join('') : '',
    notes: str(p.notes, 5000), // notes secrètes du MJ (les déroulés ne sont jamais envoyés aux joueurs)
  };
  if (p.type === 'carte') {
    return { ...commun, type: 'carte', sceneId: typeof p.sceneId === 'string' ? p.sceneId.slice(0, 40) : null };
  }
  return {
    ...commun,
    titre: str(p.titre, 120),
    texte: str(p.texte, 3000),
    style: SLIDE_STYLES.includes(p.style) ? p.style : 'parchemin',
    image: typeof p.image === 'string' && /^\/images\/[\w.-]+$/.test(p.image) ? p.image : null,
  };
}
const findDeck = (id) => state.slides.decks.find((d) => d.id === id);

// ---------------------------------------------------------------- documents montrés aux joueurs (lettres, cartes au trésor, portraits…)
state.documents = Array.isArray(state.documents) ? state.documents : [];
/** Destinataires d'un document : null = tout le monde, sinon la liste des personnages (vide = personne : brouillon du MJ). */
const docPour = (p) => (Array.isArray(p) ? [...new Set(p.filter((id) => state.characters[id]))] : null);
const docVisible = (d, so) => so.data.role === 'mj' || !d.pour || d.pour.includes(so.data.charId);

/** Applique l'étape qui vient d'arriver : sa musique, et la carte à afficher s'il s'agit d'une carte. */
function appliquerEtape() {
  const p = state.slides.projection;
  const etape = p && findDeck(p.deckId)?.slides[p.index];
  if (!etape) return;
  const m = etape.musique;
  if (m === 'stop') musique.piste = null;
  else if (m && (PISTES_MUSIQUE.includes(m) || (m.startsWith('f:') && state.musiquesPerso.some((x) => 'f:' + x.id === m)))) musique.piste = m;
  if (etape.type === 'carte') {
    const sc = state.scenes.find((s) => s.id === etape.sceneId);
    if (sc && state.scene.actif !== sc.id) {
      state.scene.actif = sc.id;
      system(`Nouvelle scène : ${sc.titre}`);
      noter('lieu', { titre: sc.titre });
    }
  } else if (etape.titre) noter('recit', { titre: etape.titre, texte: str(etape.texte, 400) });
}

/** Slide projetée en ce moment (ce que voient les joueurs), ou null. */
function currentProjection() {
  const p = state.slides.projection;
  const deck = p && findDeck(p.deckId);
  const slide = deck && deck.slides[p.index];
  if (!slide) return null;
  const extra = slide.type === 'carte' ? { titre: (state.scenes.find((sc) => sc.id === slide.sceneId) || {}).titre || 'Carte' } : {};
  return { deckId: deck.id, deckTitre: deck.titre, index: p.index, total: deck.slides.length, ...slide, ...extra };
}

/** Les notes du MJ ne partent jamais chez les joueurs. */
const sansNotes = (p) => (p ? { ...p, notes: undefined } : p);

// ---------------------------------------------------------------- serveur
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json',
};
const app = express();
if (sea) {
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const rel = req.path === '/' ? 'index.html' : req.path.replace(/^\/+/, '');
    let data;
    try { data = sea.getAsset('public/' + rel); } catch { return next(); }
    res.type(MIME[path.extname(rel)] || 'application/octet-stream').send(Buffer.from(data));
  });
} else {
  app.use(express.static(path.join(ROOT, 'public')));
}
app.use('/images', express.static(IMG_DIR, { maxAge: '1d' }));
app.use('/musiques', express.static(SON_DIR, { maxAge: '7d' }));
// Import d'une musique par le MJ (MP3, OGG, M4A, WAV…) : envoyée en HTTP, trop lourde pour le WebSocket
const SON_EXT = { 'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/ogg': '.ogg', 'audio/wav': '.wav', 'audio/x-wav': '.wav', 'audio/wave': '.wav',
  'audio/mp4': '.m4a', 'audio/x-m4a': '.m4a', 'audio/aac': '.aac', 'audio/webm': '.webm', 'audio/flac': '.flac', 'audio/x-flac': '.flac' };
app.post('/api/musique', express.raw({ type: () => true, limit: '120mb' }), (req, res) => {
  if (String(req.get('x-mj-password') || '') !== String(config.motDePasseMJ)) return res.status(403).json({ ok: false, error: 'Réservé au MJ.' });
  const ext = SON_EXT[String(req.get('content-type') || '').split(';')[0].trim().toLowerCase()];
  if (!ext) return res.status(400).json({ ok: false, error: 'Format non reconnu (MP3, OGG, M4A, WAV, FLAC…).' });
  if (!req.body || !req.body.length) return res.status(400).json({ ok: false, error: 'Fichier vide.' });
  if (state.musiquesPerso.length >= 100) return res.status(400).json({ ok: false, error: 'Bibliothèque pleine (100 musiques).' });
  fs.mkdirSync(SON_DIR, { recursive: true });
  const id = uid();
  const fichier = id + ext;
  fs.writeFile(path.join(SON_DIR, fichier), req.body, (err) => {
    if (err) return res.status(500).json({ ok: false, error: "Impossible d'enregistrer le fichier." });
    let nom = '';
    try { nom = decodeURIComponent(String(req.get('x-nom') || '')); } catch { /* nom illisible */ }
    nom = str(nom.replace(/.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' '), 60).trim() || 'Musique';
    const icone = str(String(req.get('x-icone') || ''), 8) || '🎵';
    state.musiquesPerso.push({ id, nom, fichier, icone });
    save();
    broadcastState();
    res.json({ ok: true, id });
  });
});
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 15e6, serveClient: false });

let tunnelUrl = null;
state.musiquesPerso = Array.isArray(state.musiquesPerso) ? state.musiquesPerso : [];
// Musique d'ambiance choisie par le MJ (jouée chez tout le monde ; non sauvegardée : silence au redémarrage)
const PISTES_MUSIQUE = ['taverne', 'voyage', 'foret', 'feu', 'donjon', 'mystere', 'combat', 'boss', 'victoire', 'tristesse', 'orage'];
const musique = { piste: null, volume: 0.7 };
const lanUrls = () => Object.values(os.networkInterfaces()).flat()
  .filter((i) => i && i.family === 'IPv4' && !i.internal)
  .map((i) => `http://${i.address}:${config.port}`);

function presence() {
  const online = new Set();
  let mj = false;
  for (const so of io.sockets.sockets.values()) {
    if (so.data.role === 'player') online.add(so.data.charId);
    if (so.data.role === 'mj') mj = true;
  }
  return { online, mj };
}

function viewFor(so) {
  const isMj = so.data.role === 'mj';
  const { online, mj } = presence();
  const characters = {};
  for (const c of Object.values(state.characters)) {
    characters[c.id] = isMj || c.id === so.data.charId
      ? { ...c, online: online.has(c.id) }
      : { id: c.id, name: c.name, race: c.race, classe: c.classe, niveau: c.niveau, pv: c.pv, pvMax: c.pvMax,
          pvTemp: c.pvTemp || 0, couleur: c.couleur, online: online.has(c.id), resume: true };
  }
  const tokens = {};
  for (const t of Object.values(state.tokens)) {
    if (!isMj && !visibleJoueurs(t)) continue;
    // Les joueurs ne voient pas les PV exacts des monstres : seulement leur état (par quarts)
    // (ni sa fiche : caractéristiques, capacités, notes du MJ)
    tokens[t.id] = isMj || t.ownerId ? t
      : !t.pvMax ? { ...t, stats: undefined, capacites: undefined, notes: undefined, attaque: undefined, degats: undefined }
        : { ...t, pv: undefined, pvMax: undefined, pvTemp: undefined, attaque: undefined, degats: undefined, stats: undefined, capacites: undefined, notes: undefined,
          sante: t.pv <= 0 ? 0 : Math.ceil((t.pv / t.pvMax) * 4) / 4 };
  }
  const active = state.scenes.find((s) => s.id === state.scene.actif);
  const ini = state.initiative;
  return {
    characters,
    tokens,
    scene: {
      ...state.scene,
      id: active ? active.id : null,
      image: active ? active.image : null,
      titre: active ? active.titre : '',
      notes: isMj && active ? active.notes || '' : undefined,
      battle: !!(active && !active.image),
      cellule: (active && active.cellule) || state.scene.cellule,
      grillePropre: !!(active && active.cellule),
      echellePions: active ? echelleOk(active.echellePions) : echelleOk(state.scene.echellePions),
      cols: active ? active.cols : null,
      rows: active ? active.rows : null,
      fond: active ? active.fond || null : null,
      sol: (active && active.sol) || {},
      deco: (active && active.deco) || {},
      objets: (active && active.objets) || [],
      portes: (active && active.portes) || {},
      eclairage: active ? eclairageDe(active) : defaultEclairage(),
      meteo: meteoDe(active),
      sons: (active && active.sons) || [],
      prevu: isMj && active ? active.prevu || null : undefined,
      contours: isMj && active ? active.contours || [] : undefined,
      contoursTous: isMj && active ? !!active.contoursTous : undefined,
      ombres: active && active.ombres && /[1-4]/.test(active.ombres.niv) ? { cols: active.ombres.cols, rows: active.ombres.rows,
        fx: active.ombres.fx, fy: active.ombres.fy, rle: rleNiv(active.ombres.niv) } : null,
      brouillard: active && active.brouillard ? { actif: active.brouillard.actif, cols: active.brouillard.cols, rows: active.brouillard.rows,
        auto: active.brouillard.auto, vue: active.brouillard.vue, fx: active.brouillard.fx, fy: active.brouillard.fy, rle: rle(active.brouillard.vu) } : null,
    },
    scenes: isMj ? state.scenes.map((s) => ({ id: s.id, titre: s.titre, image: s.image, battle: !s.image, fond: s.fond || null, notes: s.notes || '' })) : [],
    initiative: {
      round: ini.round,
      actif: isMj || !ini.entries.find((e) => e.id === ini.actif)?.cache ? ini.actif : null,
      entries: ini.entries.filter((e) => isMj || !e.cache),
    },
    mjOnline: mj,
    liens: isMj ? { tunnel: tunnelUrl, local: lanUrls() } : null,
    projection: isMj ? currentProjection() : sansNotes(currentProjection()),
    musique,
    musiquesPerso: state.musiquesPerso,
    bestiaire: isMj ? tousMonstres().map(({ id, nom, fp, pv, pvMoyen, ca, dex, emb, couleur, cadre, taille, attaque, degats, visuel, perso, notes, image }) => ({
      id, nom, fp, pv, pvMoyen, ca, dex: dex || 0, emb, couleur, cadre: cadre || 'sang', taille: taille || 1, attaque, degats,
      visuel: visuel || id, perso: !!perso, notes: notes || '', image: image || null })) : null,
    documents: state.documents.filter((d) => docVisible(d, so)),
    slides: isMj ? { decks: state.slides.decks } : null,
    chronique: {
      seances: state.chronique.seances.map(({ id, numero, titre, debut, fin, evts }) => ({ id, numero, titre, debut, fin, nb: evts.length })),
      enCours: isMj ? state.chronique.courante.evts.length : null,
    },
  };
}

function broadcastState() {
  for (const so of io.sockets.sockets.values()) if (so.data.role) so.emit('state', viewFor(so));
}

function canSee(so, e) {
  if (!so.data.role) return false;
  if (so.data.role === 'mj') return true;
  return !e.visibleTo || e.visibleTo.includes(so.data.charId);
}

function addLog(entry) {
  entry.id = uid();
  entry.t = Date.now();
  state.log.push(entry);
  if (state.log.length > 300) state.log.splice(0, state.log.length - 300);
  for (const so of io.sockets.sockets.values()) if (canSee(so, entry)) so.emit('log', entry);
  save();
}

const system = (text) => addLog({ type: 'system', text });

/** PV temporaires (règle de D&D 5e : ils ne se cumulent pas, on garde le plus haut). Renvoie false si le pion n'a pas de PV. */
function donnerPvTemp(t, n) {
  const c = t.ownerId && state.characters[t.ownerId];
  const cible = c || (t.pvMax ? t : null);
  if (!cible) return false;
  const nom = c ? c.name : t.label;
  const avant = cible.pvTemp || 0;
  cible.pvTemp = Math.min(999, Math.max(avant, n));
  // les joueurs ne connaissent pas les PV exacts des monstres : message sans chiffre pour eux
  const text = avant >= n ? (c ? `🛡 ${nom} garde ses ${avant} PV temporaires (ils ne se cumulent pas).` : `🛡 ${nom} est déjà protégé.`)
    : c ? `🛡 ${nom} reçoit ${n} PV temporaires.` : `🛡 ${nom} est protégé par une force nouvelle.`;
  addLog({ type: 'combat', soin: true, text, visibleTo: visibleJoueurs(t) ? null : [] });
  return true;
}

/** Dégâts (ou soins) sur un pion : la fiche du joueur, ou les PV du monstre. */
function applyHit(t, n, soin, fx = {}) {
  const c = t.ownerId && state.characters[t.ownerId];
  const visibleTo = visibleJoueurs(t) ? null : []; // monstre caché (ou dans le brouillard) : seul le MJ est informé
  let text;
  if (c) {
    if (soin) {
      const avant = Math.max(0, c.pv);
      c.pv = Math.min(c.pvMax, avant + n);
      text = `💚 ${c.name} récupère ${c.pv - avant} PV (${c.pv}/${c.pvMax}).` + (avant === 0 && c.pv > 0 ? ' Et se relève !' : '');
      majInconscience(c);
    } else {
      const absorbe = Math.min(c.pvTemp || 0, n);
      c.pvTemp = (c.pvTemp || 0) - absorbe;
      const avant = c.pv;
      c.pv = Math.max(0, c.pv - (n - absorbe));
      text = `💥 ${c.name} subit ${n} dégâts${absorbe ? ` (dont ${absorbe} absorbés)` : ''} : ${c.pv}/${c.pvMax} PV.`
        + (c.pv === 0 && avant > 0 ? ` 🩸 ${c.name} est à terre !` : '');
      if (c.pv === 0 && avant > 0) noter('terre', { nom: c.name });
      majInconscience(c);
      // déjà à terre : chaque coup compte comme un échec au jet contre la mort (deux pour un critique)
      if (avant <= 0 && n - absorbe > 0 && c.mort && !c.mort.mort) {
        c.mort.ko += fx.crit ? 2 : 1;
        c.mort.stable = false;
        text += ` ☠ Échec${fx.crit ? 's' : ''} contre la mort : ${Math.min(3, c.mort.ko)}/3.`;
        const fin = bilanMort(c);
        if (fin) text += ' ' + fin;
      }
    }
  } else if (t.pvMax) {
    if (soin) {
      t.pv = Math.min(t.pvMax, Math.max(0, t.pv) + n);
      if (t.pv > 0) t.mort = false;
      text = `💚 ${t.label} récupère des forces.`;
    } else {
      const avant = t.pv;
      const absorbe = Math.min(t.pvTemp || 0, n);
      t.pvTemp = (t.pvTemp || 0) - absorbe;
      t.pv = Math.max(0, t.pv - (n - absorbe));
      text = `💥 ${t.label} subit ${n} dégâts${absorbe ? ' (en partie absorbés)' : ''}.`;
      if (t.pv === 0 && avant > 0) {
        t.mort = true;
        fx = { ...fx, tue: true };
        text += ` 💀 ${t.label} est hors de combat !`;
        if (visibleJoueurs(t)) noter('vaincu', { nom: nomSansNumero(t.label) });
      }
    }
  } else {
    text = soin ? `💚 ${t.label} récupère ${n} PV.` : `💥 ${t.label} subit ${n} dégâts.`;
  }
  addLog({ type: 'combat', soin: !!soin, text, visibleTo });
  for (const so of io.sockets.sockets.values()) {
    if (so.data.role === 'mj' || (so.data.role && visibleJoueurs(t))) so.emit('degats:effet', { ...fx, id: t.id, n, soin: !!soin });
  }
}

// ---------------------------------------------------------------- attaques : un pion en frappe un autre, avec un coup animé
const COUPS = {
  hache: 'hache', epee: 'épée', dague: 'dague', masse: 'masse', lance: 'lance', griffes: 'griffes', morsure: 'morsure', poing: 'poing',
  arc: 'arc', arbalete: 'arbalète', javeline: 'javeline', fronde: 'fronde',
  feu: 'trait de feu', givre: 'rayon de givre', eclair: 'éclair', acide: 'jet d\'acide', radiant: 'flamme sacrée', necrotique: 'trait nécrotique', projectile: 'projectile magique',
};
const ATTAQUE_FX_MS = 1500; // les dés roulent d'abord…
const ATTAQUE_IMPACT_MS = 900; // …puis le coup part et touche
const doublerDes = (f) => f.replace(/(\d*)d(\d+)/g, (_, n, d) => `${(parseInt(n || '1', 10)) * 2}d${d}`);
/** Jet de dégâts : un nombre fixe, ou une formule (dés doublés en cas de critique). */
function jetDegats(formule, crit) {
  const f = String(formule || '').toLowerCase().replace(/\s+/g, '');
  if (/^\d{1,4}$/.test(f)) return { total: parseInt(f, 10), roll: null };
  const roll = rollFormula(crit ? doublerDes(f) : f);
  return { total: Math.max(0, roll.total), roll };
}
const caDe = (t) => { const c = t.ownerId && state.characters[t.ownerId]; return c ? c.ca : t.pvMax ? t.ca : null; };
const horsCombat = (t) => { const c = t.ownerId && state.characters[t.ownerId]; return c ? c.pv <= 0 : t.pvMax ? t.pv <= 0 : false; };

// ---------------------------------------------------------------- sorts de zone : dégâts (ou soins) sur tous les pions d'une zone
const SAUVEGARDES = { for: 'FOR', dex: 'DEX', con: 'CON', int: 'INT', sag: 'SAG', cha: 'CHA' };
const FORMES_ZONE = ['sphere', 'cube', 'cone', 'ligne'];
/** Modificateur de sauvegarde d'un pion : sa fiche pour un joueur, la Dextérité du bestiaire pour un monstre. */
function modSauvegarde(t, k) {
  const c = t.ownerId && state.characters[t.ownerId];
  if (c) return Math.floor(((Number(c.stats[k]) || 10) - 10) / 2);
  if (t.stats && Number(t.stats[k])) return Math.floor((Number(t.stats[k]) - 10) / 2); // fiche du monstre modifiée par le MJ
  const m = t.modele && trouverMonstre(t.modele);
  return m && k === 'dex' ? m.dex || 0 : 0;
}

function lancerSortZone(a, sort, cibles, zone, from) {
  let d;
  try { d = jetDegats(sort.degats, false); } catch (e) { return e.message; }
  const public_ = visibleJoueurs(a);
  const vis = public_ ? null : [];
  if (d.roll) addLog({ type: 'roll', from, label: `${a.label} ✨ ${sort.nom}${sort.soin ? ' (soins)' : ''}`, roll: d.roll, secret: !public_, visibleTo: vis });

  // jets de sauvegarde de chaque cible (dés lancés par le serveur)
  const res = cibles.map((t) => {
    if (sort.soin || !sort.save) return { t, n: d.total };
    const m = modSauvegarde(t, sort.save);
    const jet = crypto.randomInt(1, 21);
    const ok = jet !== 1 && (jet === 20 || jet + m >= sort.dd);
    return { t, n: ok ? (sort.moitie ? Math.floor(d.total / 2) : 0) : d.total, jet: jet + m, nat: jet, ok };
  });

  setTimeout(() => {
    const fx = { de: a.id, sort: sort.cle, nom: sort.nom, couleur: sort.couleur, soin: !!sort.soin, zone, cibles: res.map((r) => r.t.id) };
    for (const so of io.sockets.sockets.values()) if (so.data.role === 'mj' || (so.data.role && public_)) so.emit('sort:fx', fx);
  }, ATTAQUE_FX_MS);

  setTimeout(() => {
    const ligne = (r) => (r.jet == null ? `${r.t.label} : ${r.n}`
      : `${r.t.label} ${r.ok ? '✓ réussit' : '✗ rate'} (${r.jet}${r.nat === 20 ? ' nat. 20' : r.nat === 1 ? ' nat. 1' : ''}) → ${r.n}`);
    const tete = `✨ ${sort.nom} de ${a.label}${sort.save && !sort.soin ? ` (sauvegarde ${SAUVEGARDES[sort.save]} DD ${sort.dd})` : ''}`;
    const vus = res.filter((r) => visibleJoueurs(r.t));
    if (!res.length) addLog({ type: 'combat', text: `${tete} : personne dans la zone.`, visibleTo: vis });
    else if (public_) {
      if (vus.length) addLog({ type: 'combat', soin: !!sort.soin, text: `${tete} : ${vus.map(ligne).join(' · ')}` });
      if (vus.length < res.length) addLog({ type: 'combat', soin: !!sort.soin, text: `${tete} (cibles cachées) : ${res.filter((r) => !visibleJoueurs(r.t)).map(ligne).join(' · ')}`, visibleTo: [] });
    } else addLog({ type: 'combat', soin: !!sort.soin, text: `${tete} : ${res.map(ligne).join(' · ')}`, visibleTo: [] });
    for (const r of res) {
      const cur = state.tokens[r.t.id];
      if (cur && r.n > 0) applyHit(cur, r.n, !!sort.soin);
    }
    broadcastState();
    save();
  }, ATTAQUE_FX_MS + ATTAQUE_IMPACT_MS);
  return null;
}

/** Résout une attaque : jet pour toucher, critique sur 20, échec critique sur 1 (coup raté), dégâts. */
function resoudreAttaque(a, c, coup, bonus, formule, from) {
  const jet = rollFormula('1d20' + fmtMod(bonus));
  const nat = jet.parts[0].rolls[0];
  const ca = caDe(c);
  let issue;
  if (nat === 20) issue = 'critique';
  else if (nat === 1) issue = 'echec';
  else issue = ca == null || jet.total >= ca ? 'touche' : 'rate';

  const public_ = visibleJoueurs(a) && visibleJoueurs(c);
  const visibleTo = visibleJoueurs(a) ? null : [];
  const nomCoup = COUPS[coup];
  addLog({ type: 'roll', from, label: `${a.label} ⚔ ${c.label} (${nomCoup})`, roll: jet, secret: !!visibleTo, visibleTo });

  setTimeout(() => {
    const fx = { de: a.id, vers: c.id, cible: c.id, coup, issue, total: jet.total, nat };
    for (const so of io.sockets.sockets.values()) if (so.data.role === 'mj' || (so.data.role && public_)) so.emit('attaque:fx', fx);
  }, ATTAQUE_FX_MS);

  setTimeout(() => {
    const cur = state.tokens[c.id];
    const vis = public_ ? null : [];
    if (issue === 'rate') addLog({ type: 'combat', text: `🛡 ${a.label} manque ${c.label} (${jet.total}).`, visibleTo: vis });
    else if (issue === 'echec') { if (public_) noter('gaffe', { texte: `${a.label} rate lamentablement son coup contre ${c.label}` }); }
    if (issue === 'echec') addLog({ type: 'combat', text: `💢 Échec critique ! ${a.label} rate lamentablement son coup.`, visibleTo: vis });
    if (!cur || issue === 'rate' || issue === 'echec') return;
    let d;
    try { d = jetDegats(formule, issue === 'critique'); } catch { return; }
    if (issue === 'critique' && public_) noter('exploit', { texte: `${a.label} porte un coup critique à ${c.label}` });
    if (issue === 'critique') addLog({ type: 'combat', text: `⭐ Réussite critique ! ${a.label} frappe ${c.label} de toute sa force (dés de dégâts doublés).`, visibleTo: vis });
    if (d.roll) addLog({ type: 'roll', from, label: `Dégâts${issue === 'critique' ? ' (critique)' : ''} sur ${cur.label}`, roll: d.roll, secret: !!vis, visibleTo: vis });
    if (d.total > 0) applyHit(cur, d.total, false, { crit: issue === 'critique' });
    broadcastState();
    save();
  }, ATTAQUE_FX_MS + ATTAQUE_IMPACT_MS);
}

// ---------------------------------------------------------------- battle maps (sol + décor peints case par case)
const SOLS = ['herbe', 'foret', 'terre', 'sable', 'neige', 'paves', 'dalles', 'plancher', 'tapis', 'eau', 'eau-prof', 'marais',
  'glace', 'lave', 'gouffre', 'mur', 'roche', 'fleurs', 'chemin', 'gravier', 'boue', 'cendres', 'marbre', 'pont',
  'acide', 'cristal', 'palissade', 'arbres'];
const DECOS = ['🌲', '🌳', '🌴', '🌵', '🌿', '🌾', '🌸', '🍂', '🍄', '🪨', '🪵', '🐚',
  '🕳️', '🔥', '⛺', '🛢️', '📦', '🧺', '🪣', '🪜', '🪧', '🛶', '⚓', '🏮',
  '🔔', '🎯', '🚪', '🪑', '🛏️', '🛁', '📚', '🕯️', '🪔', '🍺', '🍷', '🍖',
  '🍞', '🫖', '🕰️', '🪞', '🧹', '🗝️', '🗿', '🏛️', '⛲', '⚰️', '🪦', '⚱️',
  '🏺', '🕸️', '🦴', '💀', '⛓️', '🧱', '⚠️', '🪤', '🌀', '🔮', '💰', '🪙',
  '💎', '👑', '💍', '🧪', '⚗️', '📜', '📖', '🗺️', '🗡️', '⚔️', '🛡️', '🏹',
  '🪓', '❌', '⭕', '⭐', '❓', '❗', '☠️', '🩸', '👣'];
// objets médiévaux dessinés (public/objets.js)
DECOS.push('coffre', 'coffre-ouvert', 'table', 'table-ronde', 'banc', 'tabouret', 'chaise-bois', 'bibliotheque', 'armoire', 'lit-medieval', 'paillasse', 'trone', 'cheminee', 'tapis-oriental', 'tonneau-bois', 'tonneaux', 'caisses', 'sacs', 'botte-foin', 'chaudron', 'tas-bois', 'etal', 'chopes', 'enclume', 'forge', 'brasero', 'torchere', 'puits', 'abreuvoir', 'charrette', 'etabli', 'ratelier', 'mannequin', 'pilori', 'cage', 'grille', 'autel', 'sarcophage', 'colonne-brisee', 'menhir', 'cercle-rituel', 'candelabre', 'trappe', 'escalier', 'levier', 'ossuaire');
const activeScene = () => state.scenes.find((s) => s.id === state.scene.actif);

// ---------------------------------------------------------------- météo et bruitages d'ambiance (par carte)
const METEOS = ['aucune', 'pluie', 'orage', 'neige', 'blizzard', 'brouillard', 'braises', 'cendres', 'feuilles'];
const SONS_AMBIANCE = ['feu', 'vent', 'pluie', 'foule', 'gouttes', 'riviere', 'oiseaux', 'grillons', 'vagues', 'forge'];
function meteoDe(sc) {
  const m = Object.assign({ type: 'aucune', intensite: 0.6, vent: 0.3, son: true }, (sc && sc.meteo) || {});
  return { type: METEOS.includes(m.type) ? m.type : 'aucune', intensite: Math.min(1, Math.max(0.1, Number(m.intensite) || 0.6)),
    vent: Math.min(1, Math.max(-1, Number(m.vent) || 0)), son: m.son !== false };
}
/** Un bruitage : global (x null) ou placé sur la carte, entendu de plus en plus fort en s'approchant. */
function sonPropre(p = {}, base = {}) {
  const s = { ...base };
  if (!base.id) s.id = uid();
  if (SONS_AMBIANCE.includes(p.type)) s.type = p.type;
  if (!SONS_AMBIANCE.includes(s.type)) s.type = 'feu';
  if ('volume' in p) s.volume = Math.min(1, Math.max(0, Number(p.volume) || 0));
  if (s.volume == null) s.volume = 0.7;
  if ('x' in p) { s.x = p.x === null ? null : pct(p.x); s.y = p.x === null ? null : pct(p.y); }
  if (s.x === undefined) { s.x = null; s.y = null; }
  if ('rayon' in p) s.rayon = num(p.rayon, 2, 60, 8);
  if (!s.rayon) s.rayon = 8;
  return s;
}

// ---------------------------------------------------------------- rencontre prévue sur une carte (modèles de séance, générateur)
function prevuPropre(p) {
  if (!p || typeof p !== 'object') return null;
  const groupes = (Array.isArray(p.groupes) ? p.groupes : []).slice(0, 8)
    .map((g) => ({ modele: str(g && g.modele, 30), nombre: num(g && g.nombre, 1, 20, 1) })).filter((g) => trouverMonstre(g.modele));
  if (!groupes.length) return null;
  return { groupes, x: pct(p.x), y: pct(p.y), note: str(p.note, 600), pose: false };
}

/** Cases libres autour d'un point (en %), pour poser un groupe : ni mur, ni gouffre, ni pion déjà là. */
const solInterdit = (k) => MURS_SOL.has(k) || k === 'eau-prof' || k === 'gouffre' || k === 'lave';
function placesAutour(x, y, n) {
  const sc = activeScene();
  const g = sc && grilleDe(sc);
  if (!g) {
    return Array.from({ length: n }, (_, i) => (i === 0 ? { x, y }
      : { x: pct(x + Math.cos(i * 2.4) * 2.6 * Math.sqrt(i)), y: pct(y + Math.sin(i * 2.4) * 2.6 * Math.sqrt(i)) }));
  }
  const C = Math.round(g.cols * g.fx);
  const R = Math.round(g.rows * g.fy);
  const pris = new Set(Object.values(state.tokens).map((t) => Math.floor((t.x / 100) * C) + ',' + Math.floor((t.y / 100) * R)));
  const libre = (c, r) => c >= 0 && r >= 0 && c < C && r < R && !pris.has(c + ',' + r)
    && !solInterdit((sc.sol && sc.sol[c + ',' + r]) || sc.fond) && !estPorte(sc, c, r);
  const c0 = Math.min(C - 1, Math.floor((x / 100) * C));
  const r0 = Math.min(R - 1, Math.floor((y / 100) * R));
  const out = [];
  const vus = new Set([c0 + ',' + r0]);
  const file = [[c0, r0]];
  while (file.length && out.length < n && vus.size < 4000) {
    const [c, r] = file.shift();
    if (libre(c, r)) { out.push({ x: ((c + 0.5) / C) * 100, y: ((r + 0.5) / R) * 100 }); pris.add(c + ',' + r); }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const k = (c + dc) + ',' + (r + dr);
      if (!vus.has(k) && c + dc >= 0 && r + dr >= 0 && c + dc < C && r + dr < R) { vus.add(k); file.push([c + dc, r + dr]); }
    }
  }
  // plus de place libre : en spirale autour du point
  for (let i = out.length; i < n; i++) out.push({ x: pct(x + Math.cos(i * 2.4) * 2.6 * Math.sqrt(i)), y: pct(y + Math.sin(i * 2.4) * 2.6 * Math.sqrt(i)) });
  return out;
}

// ---------------------------------------------------------------- chronique de campagne (journal automatique des séances)
state.chronique = Object.assign({ seances: [], courante: { debut: Date.now(), evts: [] } }, state.chronique || {});
/** Note un événement public dans la séance en cours (combats, butin, morts, niveaux, récit…). */
function noter(type, data = {}) {
  const c = state.chronique.courante;
  const dernier = c.evts[c.evts.length - 1];
  if (type === 'lieu' && dernier && dernier.type === 'lieu' && dernier.titre === data.titre) return;
  c.evts.push({ t: Date.now(), type, ...data });
  if (c.evts.length > 1500) c.evts.splice(0, c.evts.length - 1500);
}
/** Nom d'un monstre sans son numéro (« Gobelin 3 » → « Gobelin »). */
const nomSansNumero = (s) => String(s || '').replace(/\s+\d+$/, '');

// ---------------------------------------------------------------- éclairage dynamique (par carte)
const TYPES_LUMIERE = ['aucune', 'bougie', 'torche', 'lanterne', 'feu', 'magique', 'arcane', 'infernale', 'feerique', 'lune'];
const defaultEclairage = () => ({ actif: false, nuit: 0.8, murs: true, decor: true, lumieres: [] });
function eclairageDe(sc) {
  if (!sc) return null;
  sc.eclairage = Object.assign(defaultEclairage(), sc.eclairage || {});
  return sc.eclairage;
}
// ---------------------------------------------------------------- brouillard de guerre (par carte)
// vu : une chaîne de '0' (caché) / '1' (révélé), une lettre par case ; fx/fy : rapport image/grille pour les cartes importées
const MURS_SOL = new Set(['mur', 'roche', 'palissade', 'arbres']);
const PORTEE_LUMIERE = { bougie: 2, torche: 8, lanterne: 12, feu: 8, magique: 8, arcane: 6, infernale: 6, feerique: 4, lune: 16 };
function brouillardDe(sc, cols, rows) {
  if (!sc) return null;
  const b = Object.assign({ actif: false, cols: 0, rows: 0, vu: '', auto: true, vue: 6, fx: 1, fy: 1 }, sc.brouillard || {});
  if (!sc.image) { cols = sc.cols; rows = sc.rows; }
  cols = Math.min(400, Math.max(1, Math.round(cols || b.cols || 1)));
  rows = Math.min(400, Math.max(1, Math.round(rows || b.rows || 1)));
  if (b.cols !== cols || b.rows !== rows || b.vu.length !== cols * rows) {
    // nouvelle taille : on garde ce qui était déjà révélé
    const old = b;
    let vu = '';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) vu += c < old.cols && r < old.rows && old.vu[c + r * old.cols] === '1' ? '1' : '0';
    b.cols = cols; b.rows = rows; b.vu = vu;
  }
  sc.brouillard = b;
  return b;
}
/** Encodage compact pour l'envoi : longueurs des suites de cases, en commençant par les cases cachées. */
function rle(vu) {
  const out = [];
  let cur = '0';
  let n = 0;
  for (const ch of vu) { if (ch === cur) n++; else { out.push(n); cur = ch; n = 1; } }
  out.push(n);
  return out;
}
// ---------------------------------------------------------------- zones d'ombre peintes par le MJ
// niv : une lettre par case, '0' (aucune) à '4' (ténèbres totales : rien n'est visible, pas même les pions)
function ombresDe(sc, cols, rows) {
  if (!sc) return null;
  const o = Object.assign({ cols: 0, rows: 0, niv: '', fx: 1, fy: 1 }, sc.ombres || {});
  if (!sc.image) { cols = sc.cols; rows = sc.rows; }
  cols = Math.min(400, Math.max(1, Math.round(cols || o.cols || 1)));
  rows = Math.min(400, Math.max(1, Math.round(rows || o.rows || 1)));
  if (o.cols !== cols || o.rows !== rows || o.niv.length !== cols * rows) {
    let niv = '';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) niv += c < o.cols && r < o.rows ? (o.niv[c + r * o.cols] || '0') : '0';
    o.cols = cols; o.rows = rows; o.niv = niv;
  }
  sc.ombres = o;
  return o;
}
/** Encodage compact : [lettre, longueur, lettre, longueur…] */
function rleNiv(str) {
  const out = [];
  for (let i = 0; i < str.length;) { let j = i; while (j < str.length && str[j] === str[i]) j++; out.push(str[i], j - i); i = j; }
  return out;
}
const fogCell = (b, t) => [Math.floor((t.x / 100) * b.cols * b.fx), Math.floor((t.y / 100) * b.rows * b.fy)];
/** Un pion est-il visible des joueurs ? (pas caché par le MJ, et pas dans le brouillard — les pions des joueurs le sont toujours) */
function visibleJoueurs(t) {
  if (!t || t.cache) return false;
  if (t.ownerId) return true;
  const sc = activeScene();
  const b = sc && sc.brouillard;
  const o = sc && sc.ombres;
  if (o && o.niv && o.niv.includes('4')) {
    const [oc, orr] = fogCell(o, t);
    if (oc >= 0 && orr >= 0 && oc < o.cols && orr < o.rows && o.niv[oc + orr * o.cols] === '4') return false; // ténèbres totales
  }
  if (!b || !b.actif || !b.vu) return true;
  const [c, r] = fogCell(b, t);
  if (c < 0 || r < 0 || c >= b.cols || r >= b.rows) return true;
  return b.vu[c + r * b.cols] === '1';
}
/** Ce point (en % de la carte) est-il sous le brouillard (case pas encore révélée) ? */
function dansBrouillard(x, y) {
  const sc = activeScene();
  const b = sc && sc.brouillard;
  if (!b || !b.actif || !b.vu) return false;
  const [c, r] = fogCell(b, { x, y });
  if (c < 0 || r < 0 || c >= b.cols || r >= b.rows) return false;
  return b.vu[c + r * b.cols] !== '1';
}
// ---- contours tracés par le MJ (images importées) : zones où les pions peuvent aller, obstacles. Jamais envoyés aux joueurs.
const MAX_CONTOURS = 100;
const MAX_POINTS = 400;
function contourPropre(p) {
  if (!p || !Array.isArray(p.pts)) return null;
  const pts = [];
  for (const q of p.pts.slice(0, MAX_POINTS)) {
    if (!Array.isArray(q)) continue;
    const x = Number(q[0]);
    const y = Number(q[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    pts.push([Math.round(pct(x) * 100) / 100, Math.round(pct(y) * 100) / 100]);
  }
  if (pts.length < 3) return null;
  return { type: p.type === 'obstacle' ? 'obstacle' : 'zone', pts };
}
/** Point dans un polygone (règle pair-impair). */
function dansPolygone(x, y, pts) {
  let dedans = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dedans = !dedans;
  }
  return dedans;
}
/** Un pion peut-il se tenir ici ? Hors de tout obstacle et, si avecZones, dans une zone praticable (s'il y en a). */
function pointLibre(sc, x, y, avecZones = true) {
  const cs = (sc && sc.contours) || [];
  if (!cs.length) return true;
  let zones = 0;
  let dansZone = false;
  for (const c of cs) {
    if (c.type === 'obstacle') { if (dansPolygone(x, y, c.pts)) return false; } else { zones++; if (!dansZone && dansPolygone(x, y, c.pts)) dansZone = true; }
  }
  return !avecZones || !zones || dansZone;
}
/** Jusqu'où le pion peut-il aller sur le trajet a → b sans franchir un contour ? null s'il ne peut pas bouger. */
function trajetLibre(sc, a, b) {
  if (!sc || !sc.contours || !sc.contours.length) return b;
  // pion posé dans un obstacle (contour tracé après coup) : il peut en sortir, pas s'y déplacer
  if (!pointLibre(sc, a.x, a.y, false)) return pointLibre(sc, b.x, b.y, false) ? b : null;
  // les zones praticables ne retiennent que les pions qui sont dedans : un pion posé hors de toute zone
  // circule librement (seuls les obstacles l'arrêtent), au lieu d'être figé sur place
  const avecZones = pointLibre(sc, a.x, a.y, true);
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.2));
  let dernier = null;
  for (let i = 0; i <= n; i++) {
    const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n };
    if (pointLibre(sc, p.x, p.y, avecZones)) dernier = p;
    else if (dernier || i > 0) break;
  }
  return dernier;
}
/** Exploration : un pion de joueur révèle les cases qu'il voit (portée de vue, murs qui bloquent). Renvoie true si du nouveau. */
function explorer(t) {
  const sc = activeScene();
  const b = sc && sc.brouillard;
  if (!b || !b.actif || !b.auto || !t.ownerId) return false;
  const e = sc.eclairage;
  // rayon de vue propre au pion (en mètres, fixé par le MJ), sinon la portée de la carte (en cases)
  const propre = t.vue > 0 ? t.vue / (state.scene.metresCase || 1.5) : 0;
  let R = propre || b.vue;
  if (e && e.actif && e.nuit > 0.3) {
    R = Math.max(1.5, PORTEE_LUMIERE[t.lumiere] || 0, t.vision || 0);
    if (propre) R = Math.min(R, Math.max(1.5, propre)); // de nuit, la lumière ne fait pas voir plus loin que son rayon
  }
  const cx = (t.x / 100) * b.cols * b.fx;
  const cy = (t.y / 100) * b.rows * b.fy;
  const wall = (c, r) => MURS_SOL.has((sc.sol && sc.sol[c + ',' + r]) || sc.fond) || porteFermee(sc, c, r);
  const c0 = Math.floor(cx); const r0 = Math.floor(cy);
  const vu = b.vu.split('');
  let neuf = false;
  for (let r = Math.max(0, Math.floor(cy - R)); r <= Math.min(b.rows - 1, Math.ceil(cy + R)); r++) {
    for (let c = Math.max(0, Math.floor(cx - R)); c <= Math.min(b.cols - 1, Math.ceil(cx + R)); c++) {
      const i = c + r * b.cols;
      if (vu[i] === '1') continue;
      const tx = c + 0.5; const ty = r + 0.5;
      const d = Math.hypot(tx - cx, ty - cy);
      if (d > R + 0.5) continue;
      // ligne de vue : aucun mur entre le pion et la case (la case visée peut être un mur)
      let libre = true;
      const steps = Math.ceil(d * 3);
      for (let k = 1; k < steps; k++) {
        const px = Math.floor(cx + ((tx - cx) * k) / steps); const py = Math.floor(cy + ((ty - cy) * k) / steps);
        if ((px === c && py === r) || (px === c0 && py === r0)) continue;
        if (wall(px, py)) { libre = false; break; }
      }
      if (libre) { vu[i] = '1'; neuf = true; }
    }
  }
  if (neuf) b.vu = vu.join('');
  return neuf;
}
/** Portes : un 🚪 du décor. État dans scene.portes : 'o' ouverte, 'v' verrouillée, absente = fermée. */
const PORTE = '🚪';
const estPorte = (sc, c, r) => !!(sc && sc.deco && sc.deco[c + ',' + r] === PORTE);
const porteFermee = (sc, c, r) => estPorte(sc, c, r) && !(sc.portes && sc.portes[c + ',' + r] === 'o');
/** Géométrie de la grille (en % de la carte) quand on la connaît : battle map, ou carte importée avec brouillard. */
function grilleDe(sc) {
  if (!sc.image) return { cols: sc.cols, rows: sc.rows, fx: 1, fy: 1 };
  const b = sc.brouillard;
  return b && b.cols ? { cols: b.cols, rows: b.rows, fx: b.fx || 1, fy: b.fy || 1 } : null;
}
let fogTimer = null;
/** Diffusion groupée (pendant qu'un pion avance, on ne renvoie pas l'état à chaque pas). */
function broadcastSoon() {
  if (fogTimer) return;
  fogTimer = setTimeout(() => { fogTimer = null; broadcastState(); save(); }, 150);
}
const coord = (v, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : d; };
function cellFromCols(w, cols) {
  const W = Number(w);
  const n = Math.round(Number(cols));
  if (!(W > 0 && W < 30000) || !(n >= 2 && n <= 300)) return null;
  return Math.max(8, W / n);
}
/** Battle map toute faite (générateur, modèle de séance) : tout est vérifié case par case. */
function sceneDepuis(p = {}) {
  const cols = num(p.cols, 4, 100, 20);
  const rows = num(p.rows, 4, 100, 14);
  const sc = { id: uid(), titre: str(p.titre, 60).trim() || 'Battle map', image: null, cols, rows, fond: SOLS.includes(p.fond) ? p.fond : 'herbe', sol: {}, deco: {} };
  const remplir = (src, calque, permis) => {
    if (!src || typeof src !== 'object') return;
    let n = 0;
    for (const [k, v] of Object.entries(src)) {
      if (++n > 12000) break;
      const m = /^(\d{1,3}),(\d{1,3})$/.exec(k);
      if (!m || Number(m[1]) >= cols || Number(m[2]) >= rows || !permis.includes(v)) continue;
      sc[calque][Number(m[1]) + ',' + Number(m[2])] = v;
    }
  };
  remplir(p.sol, 'sol', SOLS);
  remplir(p.deco, 'deco', DECOS);
  const e = p.eclairage && typeof p.eclairage === 'object' ? p.eclairage : null;
  if (e) {
    const ec = eclairageDe(sc);
    ec.actif = !!e.actif;
    const nuit = Number(e.nuit);
    if (nuit >= 0 && nuit <= 1) ec.nuit = Math.round(nuit * 100) / 100;
    ec.lumieres = (Array.isArray(e.lumieres) ? e.lumieres : []).slice(0, 60).map((l) => ({
      id: uid(), x: coord(l && l.x, 50), y: coord(l && l.y, 50),
      type: TYPES_LUMIERE.includes(l && l.type) && l.type !== 'aucune' ? l.type : 'torche', rayon: null,
    }));
  }
  if (p.meteo) sc.meteo = meteoDe({ meteo: p.meteo });
  if (Array.isArray(p.sons)) sc.sons = p.sons.slice(0, 30).map((x) => sonPropre(x || {}));
  if (p.notes) sc.notes = str(p.notes, 8000);
  const pr = prevuPropre(p.prevu);
  if (pr) sc.prevu = pr;
  if (p.brouillard) { const b = brouillardDe(sc); b.actif = true; b.auto = true; }
  return sc;
}
function pruneMap(s) {
  for (const calque of ['sol', 'deco']) {
    for (const k of Object.keys(s[calque] || {})) {
      const [c, r] = k.split(',').map(Number);
      if (c >= s.cols || r >= s.rows) delete s[calque][k];
    }
  }
}

io.on('connection', (socket) => {
  const isMj = () => socket.data.role === 'mj';
  const mjOnly = (fn) => (...args) => { if (isMj()) fn(...args); };
  const who = () => {
    if (isMj()) return { name: 'MJ', couleur: '#d4a64a', role: 'mj' };
    const c = state.characters[socket.data.charId];
    return c ? { name: c.name, couleur: c.couleur, role: 'player', id: c.id } : null;
  };
  const ok = (ack, data = {}) => typeof ack === 'function' && ack({ ok: true, ...data });
  const fail = (ack, error) => typeof ack === 'function' && ack({ ok: false, error });

  // ---- connexion
  socket.on('join', (p = {}, ack) => {
    if (typeof ack !== 'function') return;
    if (p.role === 'mj') {
      if (String(p.password || '') !== String(config.motDePasseMJ)) return fail(ack, 'Mot de passe MJ incorrect.');
      if (!presence().mj) system('Le Maître du jeu prend place derrière son écran.');
      socket.data.role = 'mj';
    } else {
      const name = str(p.name, 40).trim();
      if (name.length < 2) return fail(ack, 'Le nom doit faire au moins 2 caractères.');
      let c = Object.values(state.characters).find((x) => norm(x.name) === norm(name));
      if (!c) {
        c = newCharacter(name);
        state.characters[c.id] = c;
        createToken({ label: c.name, couleur: c.couleur, ownerId: c.id });
        system(`${c.name} rejoint l'aventure pour la première fois !`);
      } else if (!presence().online.has(c.id)) {
        system(`${c.name} est de retour à la table.`);
      }
      socket.data.role = 'player';
      socket.data.charId = c.id;
    }
    ok(ack, { role: socket.data.role, charId: socket.data.charId || null, log: state.log.filter((e) => canSee(socket, e)) });
    broadcastState();
    save();
  });

  socket.on('disconnect', () => {
    if (socket.data.role) broadcastState();
  });

  // ---- fiches
  socket.on('sheet:update', ({ id, patch } = {}) => {
    const c = state.characters[id];
    if (!c || !patch || typeof patch !== 'object') return;
    if (!isMj() && socket.data.charId !== id) return;
    // l'expérience et le niveau ne se changent que par le MJ
    if (!isMj()) { patch = { ...patch }; delete patch.niveau; delete patch.xp; }
    const avant = { niveau: c.niveau, pvMax: c.pvMax };
    applyPatch(c, patch);
    if ('pv' in patch) majInconscience(c);
    if (c.niveau > avant.niveau) {
      // Montée de niveau : effet de lumière et fanfare chez tout le monde
      const t = Object.values(state.tokens).find((x) => x.ownerId === c.id);
      const fx = { charId: c.id, tokenId: t ? t.id : null, nom: c.name, classe: c.classe, couleur: c.couleur,
        niveau: c.niveau, ancien: avant.niveau, pvGain: Math.max(0, c.pvMax - avant.pvMax) };
      for (const so of io.sockets.sockets.values()) if (so.data.role) so.emit('niveau:up', fx);
      addLog({ type: 'niveau', text: `✨ ${c.name} atteint le niveau ${c.niveau} !` });
      noter('niveau', { nom: c.name, niveau: c.niveau });
    }
    broadcastState();
    save();
  });

  socket.on('character:delete', mjOnly(({ id } = {}) => {
    const c = state.characters[id];
    if (!c) return;
    delete state.characters[id];
    for (const t of Object.values(state.tokens)) if (t.ownerId === id) { removeTokenImage(t); delete state.tokens[t.id]; }
    state.initiative.entries = state.initiative.entries.filter((e) => e.charId !== id);
    for (const d of state.documents) if (d.pour) d.pour = d.pour.filter((x) => x !== id);
    for (const so of io.sockets.sockets.values()) {
      if (so.data.charId === id) { so.emit('kicked', `Le MJ a supprimé le personnage ${c.name}.`); so.disconnect(true); }
    }
    system(`${c.name} a quitté l'aventure.`);
    broadcastState();
  }));

  // ---- dés & discussion
  socket.on('roll', ({ formula, label, secret } = {}, ack) => {
    const from = who();
    if (!from) return;
    let roll;
    try { roll = rollFormula(formula); } catch (e) { return fail(ack, e.message); }
    const visibleTo = secret ? (isMj() ? [] : [socket.data.charId]) : null;
    addLog({ type: 'roll', from, label: str(label, 60), roll, secret: !!secret, visibleTo });
    ok(ack);
  });

  socket.on('chat', ({ text, to, narration } = {}) => {
    const from = who();
    text = str(text, 2000).trim();
    if (!from || !text) return;
    if (narration && isMj()) { noter('narration', { texte: str(text, 500) }); return addLog({ type: 'narration', from, text }); }
    if (to) {
      let visibleTo, toName;
      if (to === 'mj') {
        if (isMj()) return;
        visibleTo = [socket.data.charId];
        toName = 'MJ';
      } else {
        const c = state.characters[to];
        if (!c) return;
        visibleTo = [c.id, socket.data.charId].filter(Boolean);
        toName = c.name;
      }
      return addLog({ type: 'chat', from, text, whisper: true, toName, visibleTo });
    }
    addLog({ type: 'chat', from, text });
  });

  socket.on('log:clear', mjOnly(() => {
    state.log = [];
    io.emit('log:reset');
    save();
  }));

  // ---- pions
  socket.on('token:move', ({ id, x, y } = {}) => {
    const t = state.tokens[id];
    if (!t) return;
    if (!isMj() && t.ownerId !== socket.data.charId) return;
    // un joueur ne peut pas poser son pion dans le brouillard : il reste à sa dernière place visible
    if (!isMj() && dansBrouillard(pct(x), pct(y))) return socket.emit('token:bloque', { id, x: t.x, y: t.y });
    let cible = { x: pct(x), y: pct(y) };
    // contours du MJ : le pion s'arrête au bord
    const sc = activeScene();
    if (sc && sc.contours && sc.contours.length && (!isMj() || sc.contoursTous)) {
      const ok = trajetLibre(sc, { x: t.x, y: t.y }, cible);
      if (!ok) return socket.emit('token:bloque', { id, x: t.x, y: t.y, raison: 'contour' });
      if (ok.x !== cible.x || ok.y !== cible.y) {
        cible = { x: Math.round(ok.x * 1000) / 1000, y: Math.round(ok.y * 1000) / 1000 };
        socket.emit('token:bloque', { id, ...cible, raison: 'contour' });
      }
    }
    const avant = visibleJoueurs(t);
    t.x = cible.x;
    t.y = cible.y;
    const apres = visibleJoueurs(t);
    const decouvert = explorer(t);
    for (const so of io.sockets.sockets.values()) {
      if (so.data.role && (so.data.role === 'mj' || apres)) so.emit('token:moved', { id, x: t.x, y: t.y });
    }
    // entrée ou sortie du brouillard, ou nouvelles cases explorées : on renvoie l'état
    if (avant !== apres || decouvert) broadcastSoon();
    save();
  });

  socket.on('token:add', mjOnly((p = {}, ack) => {
    if (!str(p.label, 30).trim()) return fail(ack, 'Donne un nom au pion.');
    const pv = Number(p.pv);
    let image = null;
    if (p.image) {
      image = ecrireImagePion(p.image, 'pion');
      if (!image) return fail(ack, 'Image invalide ou trop lourde (PNG, JPG ou WEBP).');
    }
    const t = createToken({ label: p.label.trim(), couleur: p.couleur, taille: p.taille, cache: p.cache, camp: p.camp,
      stats: pv >= 1 ? { pv, ca: p.ca, attaque: p.attaque, degats: p.degats } : null,
      skin: image ? { contenu: 'image', forme: 'rond', cadre: p.camp === 'monstre' ? 'sang' : 'simple' }
        : p.figurine ? { contenu: 'figurine', forme: 'socle', cadre: 'bronze', figurine: typeof p.figurine === 'object' ? p.figurine : undefined } : null,
      image, x: p.x ?? null, y: p.y ?? null });
    broadcastState();
    save();
    ok(ack, { id: t.id });
  }));

  socket.on('token:update', mjOnly(({ id, ...p } = {}) => {
    const t = state.tokens[id];
    if (!t) return;
    if ('label' in p && !t.ownerId && str(p.label, 30).trim()) t.label = str(p.label, 30).trim();
    if ('couleur' in p && isColor(p.couleur)) t.couleur = p.couleur;
    if ('taille' in p) t.taille = tailleOk(p.taille, t.taille);
    if ('cache' in p) t.cache = !!p.cache;
    if ('camp' in p && CAMPS.includes(p.camp)) t.camp = p.camp;
    if (!t.ownerId) {
      if ('pvMax' in p) { t.pvMax = num(p.pvMax, 1, 9999, t.pvMax || 10); if (t.pv == null) t.pv = t.pvMax; t.pv = Math.min(t.pv, t.pvMax); }
      if ('pv' in p && t.pvMax) { t.pv = num(p.pv, 0, t.pvMax, t.pv); t.mort = t.pv === 0; }
      if ('ca' in p) t.ca = num(p.ca, 0, 50, t.ca || 10);
      if ('pvTemp' in p && t.pvMax) t.pvTemp = num(p.pvTemp, 0, 999, 0);
      // fiche complète du monstre / PNJ
      if ('vitesse' in p) t.vitesse = num(p.vitesse, 0, 99, 9);
      if ('stats' in p && p.stats && typeof p.stats === 'object') {
        t.stats = {};
        for (const k of ['for', 'dex', 'con', 'int', 'sag', 'cha']) t.stats[k] = num(p.stats[k], 1, 30, 10);
      }
      if ('attaque' in p) t.attaque = str(p.attaque, 60).trim();
      if ('degats' in p) {
        const d = str(p.degats, 40).trim();
        if (!d) t.degats = '';
        else { try { jetDegats(d); t.degats = d; } catch { /* formule invalide : on garde l'ancienne */ } }
      }
      if ('capacites' in p) t.capacites = str(p.capacites, 3000);
      if ('notes' in p) t.notes = str(p.notes, 3000);
      if ('sansPv' in p && p.sansPv) { delete t.pv; delete t.pvMax; delete t.pvTemp; t.mort = false; }
    }
    broadcastState();
    save();
  }));

  // ---- monstres du bestiaire : le MJ en ajoute quand il veut, en un ou plusieurs exemplaires
  socket.on('monstre:ajouter', mjOnly(({ modele, nombre, cache, initiative, pvAuxDes } = {}, ack) => {
    const m = trouverMonstre(modele);
    if (!m) return fail(ack, 'Monstre inconnu.');
    const n = num(nombre, 1, 20, 1);
    const noms = poserMonstres(m, n, { cache, initiative, pvAuxDes });
    addLog({ type: 'system', text: `👹 Ajout${n > 1 ? 's' : ''} : ${noms.join(', ')}${cache ? ' (cachés)' : ''}.`, visibleTo: [] });
    broadcastState();
    save();
    ok(ack);
  }));

  // Retire d'un coup tous les monstres vaincus
  socket.on('monstres:nettoyer', mjOnly(() => {
    const morts = Object.values(state.tokens).filter((t) => !t.ownerId && t.pvMax && t.pv <= 0);
    for (const t of morts) { removeTokenImage(t); delete state.tokens[t.id]; }
    const ids = new Set(morts.map((t) => t.id));
    state.initiative.entries = state.initiative.entries.filter((e) => !ids.has(e.tokenId));
    broadcastState();
    save();
  }));

  // ---- dégâts et soins infligés par le MJ (un nombre, ou une formule de dés lancée une fois pour toutes les cibles)
  socket.on('degats', mjOnly(({ cibles, montant, soin, temp, moitie, secret } = {}, ack) => {
    const list = (Array.isArray(cibles) ? cibles : []).slice(0, 50).map((id) => state.tokens[id]).filter(Boolean);
    if (!list.length) return fail(ack, 'Choisis au moins une cible.');
    const m = String(montant ?? '').trim().replace(/\s+/g, '');
    let total;
    if (/^\d{1,4}$/.test(m)) total = parseInt(m, 10);
    else {
      let roll;
      try { roll = rollFormula(m); } catch (e) { return fail(ack, e.message); }
      total = roll.total;
      addLog({ type: 'roll', from: who(), label: temp ? 'PV temporaires' : soin ? 'Soins' : 'Dégâts', roll, secret: !!secret, visibleTo: secret ? [] : null });
    }
    total = Math.max(0, total);
    if (moitie) total = Math.floor(total / 2);
    if (!total) return fail(ack, 'Le montant est nul.');
    if (temp) {
      if (!list.filter((t) => donnerPvTemp(t, total)).length) return fail(ack, 'Ces pions n\'ont pas de PV : donne-leur des PV d\'abord.');
    } else for (const t of list) applyHit(t, total, !!soin);
    broadcastState();
    save();
    ok(ack, { total });
  }));

  // ---- attaque d'un pion sur un autre : le MJ avec n'importe quel pion, un joueur avec le sien
  socket.on('attaque', ({ de, cible, coup, bonus, degats } = {}, ack) => {
    const a = state.tokens[de];
    const c = state.tokens[cible];
    if (!a || !c) return fail(ack, 'Choisis l\'attaquant et sa cible.');
    if (a.id === c.id) return fail(ack, 'Un pion ne peut pas s\'attaquer lui-même.');
    if (!isMj() && (!a.ownerId || a.ownerId !== socket.data.charId)) return fail(ack, 'Tu ne peux attaquer qu\'avec ton propre pion.');
    if (!isMj() && !visibleJoueurs(c)) return fail(ack, 'Cible introuvable.');
    if (horsCombat(a)) return fail(ack, `${a.label} est hors de combat.`);
    const formule = str(degats, 40).trim() || '1d6';
    try { jetDegats(formule); } catch (e) { return fail(ack, 'Dégâts : ' + e.message); }
    resoudreAttaque(a, c, COUPS[coup] ? coup : 'epee', num(bonus, -20, 30, 0), formule, who());
    ok(ack);
  });

  // ---- sort de zone : le MJ depuis n'importe quel pion, un joueur depuis le sien ; les cibles sont les pions dans la zone
  socket.on('sort:zone', ({ de, sort, cibles, zone } = {}, ack) => {
    const a = state.tokens[de];
    if (!a) return fail(ack, 'Choisis qui lance le sort.');
    if (!isMj() && (!a.ownerId || a.ownerId !== socket.data.charId)) return fail(ack, 'Tu ne peux lancer un sort qu\'avec ton propre pion.');
    if (horsCombat(a)) return fail(ack, `${a.label} est hors de combat.`);
    const s = sort && typeof sort === 'object' ? sort : {};
    const propre = {
      cle: str(s.cle, 30), nom: str(s.nom, 40).trim() || 'Sort de zone', degats: str(s.degats, 40).trim() || '1d6',
      soin: !!s.soin, save: SAUVEGARDES[s.save] ? s.save : null, dd: num(s.dd, 1, 40, 13), moitie: s.moitie !== false,
      couleur: isColor(s.couleur) ? s.couleur : '#ff7a1a',
    };
    const list = [...new Set(Array.isArray(cibles) ? cibles : [])].slice(0, 60).map((id) => state.tokens[id])
      .filter((t) => t && (isMj() || visibleJoueurs(t)));
    const z = zone && typeof zone === 'object' ? zone : {};
    const geo = {
      forme: FORMES_ZONE.includes(z.forme) ? z.forme : 'sphere', taille: Math.min(200, Math.max(0.5, Number(z.taille) || 6)),
      x: pct(z.x), y: pct(z.y), ox: pct(z.ox), oy: pct(z.oy),
    };
    const err = lancerSortZone(a, propre, list, geo, who());
    if (err) return fail(ack, 'Dégâts : ' + err);
    ok(ack, { n: list.length });
  });

  // ---- états d'un pion (à terre, empoisonné…) : le MJ pour tous, un joueur pour le sien
  socket.on('token:etat', ({ id, etat, actif } = {}) => {
    const t = state.tokens[id];
    if (!t || !(isMj() || (t.ownerId && t.ownerId === socket.data.charId))) return;
    if (!poserEtat(t, etat, !!actif)) return;
    addLog({ type: 'system', text: `${actif ? '⚠' : '✓'} ${t.label} ${actif ? 'est' : 'n\'est plus'} ${ETATS[etat]}.`, visibleTo: visibleJoueurs(t) ? null : [] });
    broadcastState();
    save();
  });

  // ---- jets de sauvegarde contre la mort : le joueur à 0 PV (ou le MJ pour lui)
  socket.on('mort:jet', ({ id } = {}, ack) => {
    const c = state.characters[id];
    if (!c || (!isMj() && socket.data.charId !== id)) return fail(ack, 'Personnage introuvable.');
    if (c.pv > 0) return fail(ack, `${c.name} n'est pas à terre.`);
    majInconscience(c);
    const m = c.mort;
    if (m.mort) return fail(ack, `${c.name} est mort.`);
    if (m.stable) return fail(ack, `${c.name} est déjà stabilisé.`);
    const roll = rollFormula('1d20');
    const nat = roll.total;
    addLog({ type: 'roll', from: who(), label: `Jet contre la mort${isMj() ? ` (${c.name})` : ''}`, roll });
    let text;
    if (nat === 20) {
      c.pv = 1;
      majInconscience(c);
      text = `🌟 20 naturel ! ${c.name} reprend connaissance avec 1 PV.`;
      noter('exploit', { texte: `${c.name} revient d'entre les morts sur un 20 naturel` });
    } else {
      if (nat === 1) m.ko += 2; else if (nat >= 10) m.ok += 1; else m.ko += 1;
      text = bilanMort(c) || `${nat >= 10 ? '✓ Succès' : nat === 1 ? '✗✗ 1 naturel : deux échecs' : '✗ Échec'} contre la mort pour ${c.name} (${m.ok} ✓ · ${m.ko} ✗).`;
    }
    broadcastState();
    save();
    setTimeout(() => addLog({ type: 'combat', soin: nat >= 10, text }), ATTAQUE_FX_MS);
    ok(ack);
  });
  // le MJ corrige les cases (stabilisé par un allié, Épargner les mourants…)
  socket.on('mort:regler', mjOnly(({ id, ok: succes, ko, stable } = {}) => {
    const c = state.characters[id];
    if (!c || c.pv > 0) return;
    majInconscience(c);
    if (succes !== undefined) c.mort.ok = num(succes, 0, 3, c.mort.ok);
    if (ko !== undefined) c.mort.ko = num(ko, 0, 3, c.mort.ko);
    if (c.mort.ko < 3) c.mort.mort = false;
    if (c.mort.ok < 3) c.mort.stable = false;
    if (stable) c.mort.ok = 3;
    const fin = bilanMort(c);
    if (fin) addLog({ type: 'combat', soin: c.mort.stable, text: fin });
    broadcastState();
    save();
  }));

  // ---- butin : le MJ partage pièces et XP entre les personnages choisis
  socket.on('butin:distribuer', mjOnly(({ cibles, pieces, xp } = {}, ack) => {
    const list = [...new Set(Array.isArray(cibles) ? cibles : [])].map((id) => state.characters[id]).filter(Boolean);
    if (!list.length) return fail(ack, 'Choisis au moins un personnage.');
    const k = list.length;
    const parts = [];
    const restes = [];
    const p = pieces && typeof pieces === 'object' ? pieces : {};
    for (const cle of ['pp', 'po', 'pa', 'pc']) {
      const total = num(p[cle], 0, 9999999, 0);
      if (!total) continue;
      const part = Math.floor(total / k);
      const reste = total - part * k;
      for (const c of list) c[cle] = Math.min(9999999, (Number(c[cle]) || 0) + part);
      if (part) parts.push(`${part} ${cle}`);
      if (reste) restes.push(`${reste} ${cle}`);
    }
    const partXp = Math.floor(num(xp, 0, 9999999, 0) / k);
    if (partXp) { for (const c of list) c.xp = Math.min(9999999, (Number(c.xp) || 0) + partXp); parts.push(`${partXp} XP`); }
    if (!parts.length) return fail(ack, 'Rien à partager (montants trop petits pour le nombre de personnages ?).');
    noter('butin', { texte: `${parts.join(', ')}${k > 1 ? ' chacun' : ''} pour ${list.map((c) => c.name).join(', ')}` });
    addLog({ type: 'system', text: `💰 Butin partagé ${k > 1 ? `entre ${list.map((c) => c.name).join(', ')}` : `avec ${list[0].name}`} : ${parts.join(', ')}${k > 1 ? ' chacun' : ''}.`
      + (restes.length ? ` Reste à répartir : ${restes.join(', ')}.` : '') });
    broadcastState();
    save();
    ok(ack, { restes });
  }));

  // ---- ping sur la carte : une onde visible chez tout le monde
  let dernierPing = 0;
  socket.on('carte:ping', ({ x, y } = {}) => {
    const from = who();
    if (!from || Date.now() - dernierPing < 350) return;
    dernierPing = Date.now();
    x = pct(x); y = pct(y);
    if (!isMj() && dansBrouillard(x, y)) return;
    for (const so of io.sockets.sockets.values()) {
      if (so.data.role) so.emit('carte:ping', { x, y, couleur: from.couleur, nom: from.name, sceneId: state.scene.actif });
    }
  });

  // ---- documents : le MJ crée une lettre, une carte au trésor, un portrait… et la montre à un joueur ou à tous
  const montrerDoc = (d) => {
    for (const so of io.sockets.sockets.values()) if (so.data.role === 'player' && docVisible(d, so)) so.emit('doc:recu', { id: d.id });
    const qui = d.pour ? d.pour.map((id) => state.characters[id] && state.characters[id].name).filter(Boolean) : null;
    if (!qui) noter('document', { titre: d.titre });
    if (!qui || qui.length) addLog({ type: 'system', text: `📜 Document partagé${qui ? ` avec ${qui.join(', ')}` : ''} : « ${d.titre} »`, visibleTo: d.pour });
  };
  socket.on('doc:creer', mjOnly(({ titre, texte, data, pour } = {}, ack) => {
    if (state.documents.length >= 300) return fail(ack, 'Trop de documents (300) : supprime ceux qui ne servent plus.');
    let image = null;
    if (data) {
      const m = /^data:image\/(png|jpeg|webp|gif);base64,(.+)$/.exec(String(data));
      if (!m) return fail(ack, 'Image invalide (PNG, JPG, WEBP ou GIF).');
      const file = `doc-${uid()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
      fs.writeFileSync(path.join(IMG_DIR, file), Buffer.from(m[2], 'base64'));
      image = '/images/' + file;
    }
    const d = { id: uid(), titre: str(titre, 80).trim() || 'Document', texte: str(texte, 8000), image, pour: docPour(pour), t: Date.now() };
    if (!d.texte.trim() && !image) return fail(ack, 'Ajoute un texte ou une image.');
    state.documents.push(d);
    broadcastState();
    montrerDoc(d);
    save();
    ok(ack, { id: d.id });
  }));
  socket.on('doc:partager', mjOnly(({ id, pour } = {}) => {
    const d = state.documents.find((x) => x.id === id);
    if (!d) return;
    d.pour = docPour(pour);
    broadcastState();
    montrerDoc(d);
    save();
  }));
  socket.on('doc:supprimer', mjOnly(({ id } = {}) => {
    const d = state.documents.find((x) => x.id === id);
    if (!d) return;
    state.documents = state.documents.filter((x) => x !== d);
    if (d.image && /^\/images\/doc-[a-f0-9]+\.\w+$/.test(d.image)) fs.unlink(path.join(IMG_DIR, path.basename(d.image)), () => {});
    broadcastState();
    save();
  }));

  // ---- notes secrètes du MJ sur une carte (jamais envoyées aux joueurs)
  socket.on('scene:notes', mjOnly(({ id, notes } = {}) => {
    const s = state.scenes.find((x) => x.id === id);
    if (!s) return;
    s.notes = str(notes, 8000);
    for (const so of io.sockets.sockets.values()) if (so.data.role === 'mj' && so !== socket) so.emit('state', viewFor(so));
    save();
  }));

  // ---- bestiaire personnalisé : le MJ crée ou modifie ses propres monstres
  socket.on('bestiaire:enregistrer', mjOnly((p = {}, ack) => {
    const nom = str(p.nom, 40).trim();
    if (!nom) return fail(ack, 'Donne un nom au monstre.');
    const pv = str(p.pv, 30).replace(/\s+/g, '').toLowerCase() || '2d8';
    let pvMoyen;
    try { pvMoyen = pvMoyenDe(pv); } catch (e) { return fail(ack, 'PV : ' + e.message); }
    const degats = str(p.degats, 40).trim() || '1d6';
    try { jetDegats(degats); } catch (e) { return fail(ack, 'Dégâts : ' + e.message); }
    const ancien = state.bestiairePerso.find((x) => x.id === p.id);
    if (!ancien && state.bestiairePerso.length >= 200) return fail(ack, 'Bestiaire plein (200 monstres).');
    const m = {
      id: ancien ? ancien.id : 'p-' + uid(), perso: true, nom,
      fp: /^(0|1\/8|1\/4|1\/2|[1-9]\d?)$/.test(String(p.fp)) ? String(p.fp) : '1',
      pv, pvMoyen, ca: num(p.ca, 0, 50, 12), dex: num(p.dex, -5, 10, 0),
      emb: str(p.emb, 8).trim() || '👾', couleur: isColor(p.couleur) ? p.couleur : '#6a3a3a',
      taille: tailleOk(p.taille, 1), cadre: CADRES.includes(p.cadre) ? p.cadre : 'sang',
      visuel: VISUELS_MONSTRES.includes(p.visuel) ? p.visuel : 'gobelin',
      attaque: str(p.attaque, 60).trim() || 'Attaque +3', degats,
      notes: str(p.notes, 2000),
      image: ancien ? ancien.image || null : null,
    };
    // image : data URL = nouvelle image, null = la retirer, absent = garder l'actuelle
    const vieille = m.image;
    if (typeof p.image === 'string' && p.image.startsWith('data:')) {
      m.image = ecrireImagePion(p.image, 'bete');
      if (!m.image) return fail(ack, 'Image invalide ou trop lourde (PNG, JPG ou WEBP).');
    } else if (p.image === null) m.image = null;
    if (ancien) Object.assign(ancien, m); else state.bestiairePerso.push(m);
    if (vieille !== m.image) oublierImageBete(vieille);
    broadcastState();
    save();
    ok(ack, { id: m.id });
  }));
  // la fiche d'un pion devient un monstre du bestiaire perso (pour en reposer d'autres)
  socket.on('bestiaire:depuisPion', mjOnly(({ id } = {}, ack) => {
    const t = state.tokens[id];
    if (!t || t.ownerId) return fail(ack, 'Pion introuvable.');
    if (state.bestiairePerso.length >= 200) return fail(ack, 'Bestiaire plein (200 monstres).');
    const m = t.modele && trouverMonstre(t.modele);
    let image = null;
    if (t.skin.contenu === 'image' && t.skin.image) {
      if (/^\/images\/bete-/.test(t.skin.image)) image = t.skin.image;
      else if (/^\/images\/pion-[a-f0-9]+\.(png|jpg|webp)$/.test(t.skin.image)) {
        const file = 'bete-' + uid() + path.extname(t.skin.image);
        try { fs.copyFileSync(path.join(IMG_DIR, path.basename(t.skin.image)), path.join(IMG_DIR, file)); image = '/images/' + file; } catch { /* image perdue : on garde le dessin */ }
      }
    }
    const pvMax = t.pvMax || 10;
    const b = {
      id: 'p-' + uid(), perso: true, nom: nomSansNumero(t.label).slice(0, 40) || 'Monstre',
      fp: m ? m.fp : '1', pv: String(pvMax), pvMoyen: pvMax, ca: t.ca || 10, dex: modSauvegarde(t, 'dex'),
      emb: (m && m.emb) || t.skin.embleme || '👾', couleur: t.couleur, taille: t.taille || 1, cadre: t.skin.cadre || 'sang',
      visuel: VISUELS_MONSTRES.includes(t.skin.monstre) ? t.skin.monstre : 'gobelin',
      attaque: t.attaque || 'Attaque +3', degats: t.degats || '1d6',
      notes: [t.capacites, t.notes].filter(Boolean).join('\n\n').slice(0, 2000), image,
    };
    state.bestiairePerso.push(b);
    broadcastState();
    save();
    ok(ack, { id: b.id, nom: b.nom });
  }));
  socket.on('bestiaire:supprimer', mjOnly(({ id } = {}) => {
    const m = state.bestiairePerso.find((x) => x.id === id);
    state.bestiairePerso = state.bestiairePerso.filter((x) => x.id !== id);
    if (m) oublierImageBete(m.image);
    broadcastState();
    save();
  }));

  // ---- rencontre « clé en main » : monstres posés (cachés) autour de leur cachette, note tactique dans les notes de la carte
  const poserGroupes = (groupes, x, y, opts) => {
    const liste = (Array.isArray(groupes) ? groupes : []).slice(0, 8)
      .map((g) => ({ m: trouverMonstre(g && g.modele), n: num(g && g.nombre, 1, 20, 1) })).filter((g) => g.m);
    if (!liste.length) return null;
    const places = placesAutour(pct(x), pct(y), liste.reduce((s, g) => s + g.n, 0));
    let k = 0;
    const noms = [];
    for (const g of liste) { noms.push(...poserMonstres(g.m, g.n, { ...opts, positions: places.slice(k, k + g.n) })); k += g.n; }
    return noms;
  };
  socket.on('rencontre:poser', mjOnly(({ groupes, x, y, cache = true, initiative = false, pvAuxDes, note } = {}, ack) => {
    const sc = activeScene();
    if (!sc) return fail(ack, 'Affiche d\'abord une carte.');
    const noms = poserGroupes(groupes, x, y, { cache: !!cache, initiative: !!initiative, pvAuxDes: !!pvAuxDes });
    if (!noms) return fail(ack, 'Aucun monstre à poser.');
    if (note) sc.notes = str((sc.notes ? sc.notes.trimEnd() + '\n\n' : '') + str(note, 3000), 8000);
    addLog({ type: 'system', text: `👹 Rencontre préparée : ${noms.join(', ')}${cache ? ' (cachés)' : ''}.`, visibleTo: [] });
    broadcastState();
    save();
    ok(ack, { noms });
  }));
  // rencontre prévue avec la carte (modèles de séance) : posée d'un clic, cachée
  socket.on('rencontre:prevue', mjOnly((p = {}, ack) => {
    const sc = activeScene();
    const pr = sc && sc.prevu;
    if (!pr) return fail(ack, 'Aucune rencontre prévue sur cette carte.');
    const noms = poserGroupes(pr.groupes, pr.x, pr.y, { cache: true, initiative: !!p.initiative });
    if (!noms) return fail(ack, 'Monstres introuvables dans le bestiaire.');
    pr.pose = true;
    addLog({ type: 'system', text: `👹 Rencontre prévue posée : ${noms.join(', ')} (cachés).`, visibleTo: [] });
    broadcastState();
    save();
    ok(ack, { noms });
  }));

  // ---- entrée de boss : bannière plein écran, tremblement, musique de boss
  socket.on('boss:entree', mjOnly(({ id, titre, musique: avecMusique = true } = {}, ack) => {
    const t = state.tokens[id];
    if (!t) return fail(ack, 'Pion introuvable.');
    t.cache = false;
    t.titreBoss = str(titre, 60).trim();
    // le brouillard se lève autour de lui : tout le monde doit le voir arriver
    const b = activeScene() && activeScene().brouillard;
    if (b && b.actif && b.vu) {
      const [c0, r0] = fogCell(b, t);
      const R = 2 + Math.ceil(t.taille || 1);
      const vu = b.vu.split('');
      for (let r = Math.max(0, r0 - R); r <= Math.min(b.rows - 1, r0 + R); r++) {
        for (let c = Math.max(0, c0 - R); c <= Math.min(b.cols - 1, c0 + R); c++) if (Math.hypot(c - c0, r - r0) <= R + 0.3) vu[c + r * b.cols] = '1';
      }
      b.vu = vu.join('');
    }
    if (avecMusique) musique.piste = 'boss';
    const nom = t.ownerId ? t.label : nomSansNumero(t.label);
    const fx = { id: t.id, nom, titre: t.titreBoss, couleur: t.couleur, skin: t.skin, x: t.x, y: t.y, sceneId: state.scene.actif };
    for (const so of io.sockets.sockets.values()) if (so.data.role) so.emit('boss:entree', fx);
    addLog({ type: 'narration', from: who(), text: `👑 ${nom}${t.titreBoss ? `, ${t.titreBoss},` : ''} entre en scène !` });
    noter('boss', { nom, titre: t.titreBoss });
    broadcastState();
    save();
    ok(ack);
  }));

  // ---- caméra du MJ : centre et cadre la vue de tous les joueurs (x, y : centre en % ; sx, sy : part de la carte visible)
  let derniereCamera = 0;
  socket.on('camera:montrer', mjOnly(({ x, y, sx, sy, doux } = {}) => {
    if (Date.now() - derniereCamera < 120) return;
    derniereCamera = Date.now();
    const v = { x: pct(x), y: pct(y), sx: Math.min(4, Math.max(0.02, Number(sx) || 1)), sy: Math.min(4, Math.max(0.02, Number(sy) || 1)),
      doux: doux !== false, sceneId: state.scene.actif };
    for (const so of io.sockets.sockets.values()) if (so.data.role === 'player') so.emit('camera', v);
  }));

  // ---- météo animée et bruitages d'ambiance de la carte affichée
  socket.on('meteo:regler', mjOnly((p = {}) => {
    const sc = activeScene();
    if (!sc) return;
    sc.meteo = meteoDe({ meteo: { ...meteoDe(sc), ...p } });
    broadcastState();
    save();
  }));
  socket.on('sons:ajouter', mjOnly((p = {}, ack) => {
    const sc = activeScene();
    if (!sc) return fail(ack, 'Affiche d\'abord une carte.');
    sc.sons = sc.sons || [];
    if (sc.sons.length >= 30) return fail(ack, 'Trop de bruitages sur cette carte (30).');
    const s = sonPropre(p);
    sc.sons.push(s);
    broadcastState();
    save();
    ok(ack, { id: s.id });
  }));
  socket.on('sons:modifier', mjOnly(({ id, ...p } = {}) => {
    const sc = activeScene();
    const i = sc && sc.sons ? sc.sons.findIndex((x) => x.id === id) : -1;
    if (i < 0) return;
    sc.sons[i] = sonPropre(p, sc.sons[i]);
    broadcastState();
    save();
  }));
  socket.on('contours:ajouter', mjOnly((p = {}, ack) => {
    const sc = activeScene();
    if (!sc) return fail(ack, "Affiche d'abord une carte.");
    const c = contourPropre(p);
    if (!c) return fail(ack, 'Il faut au moins 3 points.');
    sc.contours = sc.contours || [];
    if (sc.contours.length >= MAX_CONTOURS) return fail(ack, `Pas plus de ${MAX_CONTOURS} contours par carte.`);
    c.id = uid();
    sc.contours.push(c);
    broadcastState();
    save();
    ok(ack, { id: c.id });
  }));
  socket.on('contours:modifier', mjOnly((p = {}, ack) => {
    const sc = activeScene();
    if (!sc) return fail(ack, "Affiche d'abord une carte.");
    if ('tous' in p) sc.contoursTous = !!p.tous;
    const c = p.id && (sc.contours || []).find((x) => x.id === p.id);
    if (c) {
      if ('type' in p) c.type = p.type === 'obstacle' ? 'obstacle' : 'zone';
      if ('pts' in p) { const n = contourPropre({ pts: p.pts }); if (n) c.pts = n.pts; }
    }
    broadcastState();
    save();
    ok(ack);
  }));
  socket.on('contours:supprimer', mjOnly(({ id } = {}) => {
    const sc = activeScene();
    if (!sc || !sc.contours) return;
    sc.contours = id === '*' ? [] : sc.contours.filter((x) => x.id !== id);
    broadcastState();
    save();
  }));
  socket.on('sons:supprimer', mjOnly(({ id } = {}) => {
    const sc = activeScene();
    if (!sc || !sc.sons) return;
    sc.sons = id === '*' ? [] : sc.sons.filter((x) => x.id !== id);
    broadcastState();
    save();
  }));

  // ---- battle map générée (sol, décor, lumières…) ou séance toute prête (cartes + déroulé)
  socket.on('scene:generee', mjOnly((p = {}, ack) => {
    const sc = sceneDepuis(p);
    state.scenes.push(sc);
    if (p.afficher !== false) {
      state.scene.actif = sc.id;
      system(`Nouvelle scène : ${sc.titre}`);
      noter('lieu', { titre: sc.titre });
    }
    broadcastState();
    save();
    ok(ack, { id: sc.id });
  }));
  socket.on('seance:modele', mjOnly(({ titre, scenes, etapes } = {}, ack) => {
    const cles = {};
    const nouvelles = (Array.isArray(scenes) ? scenes : []).slice(0, 8).map((p) => { const sc = sceneDepuis(p); cles[str(p.cle, 30)] = sc.id; return sc; });
    const slides = (Array.isArray(etapes) ? etapes : []).slice(0, 60).map((e) => {
      if (e && e.type === 'carte') return cles[e.scene] ? newSlide({ ...e, type: 'carte', sceneId: cles[e.scene] }) : null;
      return newSlide(e || {});
    }).filter(Boolean);
    if (!slides.length) return fail(ack, 'Modèle vide.');
    state.scenes.push(...nouvelles);
    const deck = { id: uid(), titre: str(titre, 80).trim() || 'Séance', slides };
    state.slides.decks.push(deck);
    broadcastState();
    save();
    ok(ack, { deckId: deck.id, scenes: nouvelles.length });
  }));

  // ---- chronique de la campagne
  socket.on('chronique:lire', ({ id } = {}, ack) => {
    if (!socket.data.role) return fail(ack, 'Non connecté.');
    if (id === 'courante') {
      if (!isMj()) return fail(ack, 'Réservé au MJ.');
      return ok(ack, { seance: { id: 'courante', titre: 'Séance en cours', debut: state.chronique.courante.debut, evts: state.chronique.courante.evts } });
    }
    const s = state.chronique.seances.find((x) => x.id === id);
    if (!s) return fail(ack, 'Séance introuvable.');
    ok(ack, { seance: s });
  });
  socket.on('chronique:clore', mjOnly(({ titre, resume } = {}, ack) => {
    const c = state.chronique.courante;
    if (!c.evts.length && !str(resume, 10).trim()) return fail(ack, 'Rien à raconter pour l\'instant : la séance n\'a pas commencé.');
    const numero = state.chronique.seances.reduce((m, s) => Math.max(m, s.numero || 0), 0) + 1;
    const s = { id: uid(), numero, titre: str(titre, 100).trim() || `Séance ${numero}`, debut: c.debut, fin: Date.now(), resume: str(resume, 8000), evts: c.evts };
    state.chronique.seances.push(s);
    state.chronique.courante = { debut: Date.now(), evts: [] };
    addLog({ type: 'narration', from: who(), text: `📖 La chronique s'enrichit d'un nouveau chapitre : « ${s.titre} ». (onglet Chronique)` });
    broadcastState();
    save();
    ok(ack, { id: s.id });
  }));
  socket.on('chronique:modifier', mjOnly(({ id, titre, resume } = {}) => {
    const s = state.chronique.seances.find((x) => x.id === id);
    if (!s) return;
    if (titre !== undefined) s.titre = str(titre, 100).trim() || s.titre;
    if (resume !== undefined) s.resume = str(resume, 8000);
    broadcastState();
    save();
  }));
  socket.on('chronique:supprimer', mjOnly(({ id } = {}) => {
    state.chronique.seances = state.chronique.seances.filter((x) => x.id !== id);
    broadcastState();
    save();
  }));

  // ---- objets libres du décor : le MJ détache un objet de sa case, puis le déplace, l'agrandit, le tourne ou le retire
  const objetDe = (id) => { const s = activeScene(); return s && (s.objets || []).find((o) => o.id === id); };
  const tailleObjet = (v, def = 1) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.round(Math.min(10, Math.max(0.25, n)) * 20) / 20 : def; };
  socket.on('objet:detacher', mjOnly(({ c, r, x, y } = {}, ack) => {
    const s = activeScene();
    const key = `${Number(c)},${Number(r)}`;
    const k = s && s.deco && s.deco[key];
    if (!k || k === PORTE) return fail(ack, 'Rien à déplacer ici.');
    s.objets = s.objets || [];
    if (s.objets.length >= 500) return fail(ack, 'Trop d\'objets sur cette carte.');
    delete s.deco[key];
    const o = { id: uid(), k, x: pct(x), y: pct(y), taille: 1, rot: 0 };
    s.objets.push(o);
    broadcastState();
    save();
    ok(ack, { id: o.id });
  }));
  socket.on('objet:modifier', mjOnly(({ id, x, y, taille, rot } = {}) => {
    const o = objetDe(id);
    if (!o) return;
    if (x !== undefined) o.x = pct(x);
    if (y !== undefined) o.y = pct(y);
    if (taille !== undefined) o.taille = tailleObjet(taille, o.taille);
    if (rot !== undefined) o.rot = ((Math.round(Number(rot) || 0) % 360) + 360) % 360;
    broadcastState();
    save();
  }));
  socket.on('objet:supprimer', mjOnly(({ id } = {}) => {
    const s = activeScene();
    if (!s || !s.objets) return;
    s.objets = s.objets.filter((o) => o.id !== id);
    broadcastState();
    save();
  }));

  // Apparence d'un pion : son propriétaire ou le MJ
  const canEditToken = (t) => t && (isMj() || (t.ownerId && t.ownerId === socket.data.charId));

  socket.on('token:skin', ({ id, skin, couleur, label, taille } = {}) => {
    const t = state.tokens[id];
    if (!canEditToken(t)) return;
    if (skin && typeof skin === 'object') t.skin = normalizeSkin(skin, t.skin);
    if (isColor(couleur)) {
      t.couleur = couleur;
      const c = t.ownerId && state.characters[t.ownerId];
      if (c) applyPatch(c, { couleur }); // couleur du personnage = couleur du pion
    }
    if (isMj()) {
      if (label !== undefined && !t.ownerId && str(label, 30).trim()) t.label = str(label, 30).trim();
      if (taille !== undefined) t.taille = tailleOk(taille, t.taille);
    }
    broadcastState();
    save();
  });

  // Lumière portée par un pion (torche, lanterne…) et vision dans le noir : le MJ, ou le joueur pour son pion
  socket.on('token:lumiere', ({ id, lumiere, vision } = {}) => {
    const t = state.tokens[id];
    if (!canEditToken(t)) return;
    if (lumiere !== undefined && TYPES_LUMIERE.includes(lumiere)) t.lumiere = lumiere;
    if (vision !== undefined) t.vision = num(vision, 0, 24, 0);
    broadcastState();
    save();
  });

  // Rayon de vue d'un pion, en mètres (le MJ seul) ; vide = portée de vue de la carte
  socket.on('token:vue', mjOnly(({ id, vue } = {}) => {
    const t = state.tokens[id];
    if (!t) return;
    const m = Number(String(vue ?? '').replace(',', '.'));
    if (vue === '' || vue === null || !(m > 0)) delete t.vue;
    else t.vue = Math.round(Math.min(300, m) * 10) / 10;
    if (explorer(t)) broadcastSoon();
    broadcastState();
    save();
  }));

  // ---- portes : le MJ ouvre, ferme et verrouille ; un joueur ouvre une porte proche de son pion
  socket.on('porte:basculer', ({ c, r } = {}, ack) => {
    const sc = activeScene();
    c = Number(c); r = Number(r);
    if (!sc || !socket.data.role || !estPorte(sc, c, r)) return fail(ack, "Il n'y a pas de porte ici.");
    const k = c + ',' + r;
    sc.portes = sc.portes || {};
    const etat = sc.portes[k];
    if (!isMj()) {
      const t = Object.values(state.tokens).find((x) => x.ownerId === socket.data.charId);
      const g = grilleDe(sc);
      if (!t) return fail(ack, "Tu n'as pas de pion sur la carte.");
      const b = sc.brouillard;
      if (b && b.actif && b.vu && b.vu[c + r * b.cols] !== '1') return fail(ack, "Tu ne vois pas cette porte.");
      if (g) {
        const tc = (t.x / 100) * g.cols * g.fx; const tr = (t.y / 100) * g.rows * g.fy;
        if (Math.hypot(tc - (c + 0.5), tr - (r + 0.5)) > 1.75) return fail(ack, 'Approche ton pion de la porte pour l\'ouvrir.');
      }
      if (etat === 'v') {
        addLog({ type: 'system', text: `🔒 ${t.label} essaie d'ouvrir une porte… elle est verrouillée.` });
        for (const so of io.sockets.sockets.values()) if (so.data.role) so.emit('porte:son', { c, r, son: 'verrou' });
        return fail(ack, 'La porte est verrouillée.');
      }
    }
    if (etat === 'o') delete sc.portes[k]; else sc.portes[k] = 'o';
    const ouverte = sc.portes[k] === 'o';
    for (const so of io.sockets.sockets.values()) if (so.data.role) so.emit('porte:son', { c, r, son: ouverte ? 'ouvre' : 'ferme' });
    if (ouverte) for (const t of Object.values(state.tokens)) if (t.ownerId) explorer(t);
    broadcastState();
    save();
    ok(ack, { ouverte });
  });
  socket.on('porte:verrou', mjOnly(({ c, r } = {}) => {
    const sc = activeScene();
    if (!sc || !estPorte(sc, Number(c), Number(r))) return;
    const k = c + ',' + r;
    sc.portes = sc.portes || {};
    if (sc.portes[k] === 'v') delete sc.portes[k]; else sc.portes[k] = 'v'; // verrouiller ferme la porte
    for (const so of io.sockets.sockets.values()) if (so.data.role === 'mj') so.emit('porte:son', { c: Number(c), r: Number(r), son: 'verrou' });
    broadcastState();
    save();
  }));

  socket.on('ombres:peindre', mjOnly(({ cols, rows, fx, fy, cells, niveau } = {}) => {
    const o = ombresDe(activeScene(), cols, rows);
    if (!o || !Array.isArray(cells)) return;
    if (fx !== undefined) o.fx = Math.min(1.5, Math.max(0.5, Number(fx) || 1));
    if (fy !== undefined) o.fy = Math.min(1.5, Math.max(0.5, Number(fy) || 1));
    const v = String(num(niveau, 0, 4, 0));
    const a = o.niv.split('');
    for (const i of cells.slice(0, 200000)) if (Number.isInteger(i) && i >= 0 && i < a.length) a[i] = v;
    o.niv = a.join('');
    broadcastSoon();
  }));
  socket.on('ombres:effacer', mjOnly(() => {
    const sc = activeScene();
    if (!sc || !sc.ombres) return;
    sc.ombres.niv = '0'.repeat(sc.ombres.cols * sc.ombres.rows);
    broadcastState();
    save();
  }));

  socket.on('brouillard:regler', mjOnly(({ actif, auto, vue, cols, rows, fx, fy } = {}) => {
    const b = brouillardDe(activeScene(), cols, rows);
    if (!b) return;
    if (fx !== undefined) b.fx = Math.min(1.5, Math.max(0.5, Number(fx) || 1));
    if (fy !== undefined) b.fy = Math.min(1.5, Math.max(0.5, Number(fy) || 1));
    if (actif !== undefined) b.actif = !!actif;
    if (auto !== undefined) b.auto = !!auto;
    if (vue !== undefined) b.vue = num(vue, 1, 40, 6);
    if (b.actif) for (const t of Object.values(state.tokens)) if (t.ownerId) explorer(t);
    broadcastState();
    save();
  }));
  socket.on('brouillard:peindre', mjOnly(({ cells, vu } = {}) => {
    const sc = activeScene();
    const b = sc && sc.brouillard;
    if (!b || !Array.isArray(cells)) return;
    const v = vu ? '1' : '0';
    const a = b.vu.split('');
    for (const i of cells.slice(0, 200000)) if (Number.isInteger(i) && i >= 0 && i < a.length) a[i] = v;
    b.vu = a.join('');
    broadcastSoon();
  }));
  socket.on('brouillard:tout', mjOnly(({ vu } = {}) => {
    const b = brouillardDe(activeScene());
    if (!b) return;
    b.vu = (vu ? '1' : '0').repeat(b.cols * b.rows);
    if (!vu) for (const t of Object.values(state.tokens)) if (t.ownerId) explorer(t);
    broadcastState();
    save();
  }));

  socket.on('eclairage:regler', mjOnly(({ actif, nuit, murs, decor } = {}) => {
    const e = eclairageDe(activeScene());
    if (!e) return;
    if (actif !== undefined) e.actif = !!actif;
    if (nuit !== undefined) { const n = Number(nuit); if (n >= 0 && n <= 1) e.nuit = Math.round(n * 100) / 100; }
    if (murs !== undefined) e.murs = !!murs;
    if (decor !== undefined) e.decor = !!decor;
    broadcastState();
    save();
  }));
  socket.on('lumiere:ajouter', mjOnly(({ x, y, type } = {}) => {
    const e = eclairageDe(activeScene());
    if (!e || e.lumieres.length >= 60) return;
    const tp = TYPES_LUMIERE.includes(type) && type !== 'aucune' ? type : 'torche';
    e.lumieres.push({ id: uid(), x: coord(x, 50), y: coord(y, 50), type: tp, rayon: null });
    if (!e.actif) e.actif = true;
    broadcastState();
    save();
  }));
  socket.on('lumiere:modifier', mjOnly(({ id, x, y, type, rayon } = {}) => {
    const e = eclairageDe(activeScene());
    const l = e && e.lumieres.find((v) => v.id === id);
    if (!l) return;
    if (x !== undefined) l.x = coord(x, l.x);
    if (y !== undefined) l.y = coord(y, l.y);
    if (TYPES_LUMIERE.includes(type) && type !== 'aucune') l.type = type;
    if (rayon !== undefined) l.rayon = rayon === null || rayon === '' ? null : num(rayon, 1, 40, 4);
    broadcastState();
    save();
  }));
  socket.on('lumiere:supprimer', mjOnly(({ id } = {}) => {
    const e = eclairageDe(activeScene());
    if (!e) return;
    e.lumieres = id === '*' ? [] : e.lumieres.filter((v) => v.id !== id);
    broadcastState();
    save();
  }));

  socket.on('token:image', ({ id, data } = {}, ack) => {
    const t = state.tokens[id];
    if (!canEditToken(t)) return fail(ack, 'Ce pion ne t\'appartient pas.');
    const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(String(data || ''));
    if (!m || m[2].length > 4e6) return fail(ack, 'Image invalide ou trop lourde.');
    const file = `pion-${uid()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fs.writeFileSync(path.join(IMG_DIR, file), Buffer.from(m[2], 'base64'));
    removeTokenImage(t);
    t.skin.image = '/images/' + file;
    t.skin.contenu = 'image';
    broadcastState();
    save();
    ok(ack);
  });

  socket.on('token:remove', mjOnly(({ id } = {}) => {
    if (!state.tokens[id]) return;
    removeTokenImage(state.tokens[id]);
    delete state.tokens[id];
    state.initiative.entries = state.initiative.entries.filter((e) => e.tokenId !== id);
    broadcastState();
    save();
  }));

  // ---- scènes / cartes
  socket.on('scene:upload', mjOnly(({ titre, data, w, cols } = {}, ack) => {
    const m = /^data:image\/(png|jpeg|webp|gif);base64,(.+)$/.exec(String(data || ''));
    if (!m) return fail(ack, 'Image invalide (PNG, JPG, WEBP ou GIF).');
    const id = uid();
    const file = `${id}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fs.writeFileSync(path.join(IMG_DIR, file), Buffer.from(m[2], 'base64'));
    const scene = { id, titre: str(titre, 60).trim() || 'Scène sans titre', image: '/images/' + file };
    // battle map importée : la grille suit celle dessinée sur l'image (nombre de cases en largeur)
    const cell = cellFromCols(w, cols);
    if (cell) { scene.cellule = cell; scene.sol = {}; scene.deco = {}; }
    state.scenes.push(scene);
    state.scene.actif = id;
    system(`Nouvelle scène : ${scene.titre}`);
    broadcastState();
    save();
    ok(ack);
  }));

  socket.on('scene:activer', mjOnly(({ id } = {}) => {
    const s = state.scenes.find((x) => x.id === id);
    state.scene.actif = s ? s.id : null;
    if (s) { system(`Nouvelle scène : ${s.titre}`); noter('lieu', { titre: s.titre }); }
    broadcastState();
    save();
  }));

  socket.on('scene:supprimer', mjOnly(({ id } = {}) => {
    const s = state.scenes.find((x) => x.id === id);
    if (!s) return;
    state.scenes = state.scenes.filter((x) => x.id !== id);
    if (state.scene.actif === id) state.scene.actif = null;
    if (s.image) fs.unlink(path.join(IMG_DIR, path.basename(s.image)), () => {});
    broadcastState();
    save();
  }));

  // ---- battle maps
  socket.on('scene:battlemap', mjOnly(({ titre, cols, rows, fond } = {}, ack) => {
    const scene = {
      id: uid(), titre: str(titre, 60).trim() || 'Battle map', image: null,
      cols: num(cols, 4, 100, 20), rows: num(rows, 4, 100, 14),
      fond: SOLS.includes(fond) ? fond : 'herbe', sol: {}, deco: {},
    };
    state.scenes.push(scene);
    state.scene.actif = scene.id;
    system(`Nouvelle scène : ${scene.titre}`);
    broadcastState();
    save();
    ok(ack, { id: scene.id });
  }));

  // aligne la grille sur une image : N cases sur la largeur
  socket.on('map:cases', mjOnly(({ w, cols } = {}) => {
    const s = activeScene();
    const cell = cellFromCols(w, cols);
    if (!s || !s.image || !cell) return;
    s.cellule = cell;
    broadcastState();
    save();
  }));

  socket.on('map:taille', mjOnly(({ cols, rows } = {}) => {
    const s = activeScene();
    if (!s || s.image) return;
    s.cols = num(cols, 4, 100, s.cols);
    s.rows = num(rows, 4, 100, s.rows);
    pruneMap(s);
    if (s.brouillard) brouillardDe(s);
    if (s.ombres) ombresDe(s);
    broadcastState();
    save();
  }));

  socket.on('map:fond', mjOnly(({ fond } = {}) => {
    const s = activeScene();
    if (!s) return;
    if (SOLS.includes(fond)) s.fond = fond;
    else if (s.image) s.fond = null; // une carte importée peut rester sans fond peint
    broadcastState();
    save();
  }));

  socket.on('map:effacer', mjOnly(({ calque } = {}) => {
    const s = activeScene();
    if (!s || !['sol', 'deco'].includes(calque)) return;
    s[calque] = {};
    if (calque === 'deco') { s.portes = {}; s.objets = []; }
    broadcastState();
    save();
  }));

  // Coups de pinceau : on ne renvoie aux autres que les cases modifiées (léger même en peignant vite).
  socket.on('map:paint', mjOnly(({ calque, cells } = {}) => {
    const s = activeScene();
    if (!s || !['sol', 'deco'].includes(calque) || !Array.isArray(cells)) return;
    const allowed = calque === 'sol' ? SOLS : DECOS;
    const layer = s[calque] || (s[calque] = {});
    const maxC = s.image ? 400 : s.cols;
    const maxR = s.image ? 400 : s.rows;
    const applied = [];
    for (const it of cells.slice(0, 12000)) {
      if (!Array.isArray(it)) continue;
      const c = Number(it[0]);
      const r = Number(it[1]);
      if (!Number.isInteger(c) || !Number.isInteger(r) || c < 0 || r < 0 || c >= maxC || r >= maxR) continue;
      const v = it[2] == null ? null : String(it[2]);
      if (v !== null && !allowed.includes(v)) continue;
      if (v === null) delete layer[c + ',' + r]; else layer[c + ',' + r] = v;
      applied.push([c, r, v]);
    }
    if (!applied.length) return;
    for (const so of io.sockets.sockets.values()) {
      if (so.data.role && so !== socket) so.emit('map:patch', { sceneId: s.id, calque, cells: applied });
    }
    save();
  }));

  socket.on('scene:grille', mjOnly(({ grille, cellule, echelle, metres } = {}) => {
    if (grille !== undefined) state.scene.grille = !!grille;
    if (metres !== undefined) { const m = Number(metres); if (Number.isFinite(m) && m > 0) state.scene.metresCase = Math.min(100, m); }
    if (echelle !== undefined) {
      const s = activeScene();
      if (s) s.echellePions = echelleOk(echelle, echelleOk(s.echellePions));
      else state.scene.echellePions = echelleOk(echelle, echelleOk(state.scene.echellePions));
    }
    if (cellule !== undefined) {
      const s = activeScene();
      if (s && s.cellule) s.cellule = Math.min(2000, Math.max(8, Number(cellule) || s.cellule));
      else state.scene.cellule = num(cellule, 10, 400, 70);
    }
    broadcastState();
    save();
  }));

  // ---- initiative
  const ini = state.initiative;
  const announceTurn = () => {
    const e = ini.entries.find((x) => x.id === ini.actif);
    if (e && !e.cache) system(`⚔ Au tour de ${e.name} !`);
  };

  socket.on('init:roll', () => {
    const c = state.characters[socket.data.charId];
    if (!c) return;
    const roll = rollFormula('1d20' + fmtMod(mod(c.stats.dex)));
    addLog({ type: 'roll', from: who(), label: 'Initiative', roll, visibleTo: null });
    const id = 'pc-' + c.id;
    const e = ini.entries.find((x) => x.id === id);
    if (e) e.valeur = roll.total;
    else ini.entries.push({ id, name: c.name, couleur: c.couleur, charId: c.id, valeur: roll.total, cache: false });
    sortInitiative();
    broadcastState();
    save();
  });

  socket.on('init:add', mjOnly(({ name, valeur, cache, couleur, tokenId } = {}) => {
    name = str(name, 30).trim();
    if (!name) return;
    let v = Number(valeur);
    if (valeur === '' || valeur == null || !Number.isFinite(v)) {
      const tk = tokenId && state.tokens[tokenId];
      const roll = rollFormula('1d20' + (tk && !tk.ownerId ? fmtMod(modSauvegarde(tk, 'dex')) : ''));
      addLog({ type: 'roll', from: who(), label: `Initiative de ${name}`, roll, secret: true, visibleTo: [] });
      v = roll.total;
    }
    ini.entries.push({ id: uid(), name, couleur: isColor(couleur) ? couleur : '#b33', tokenId: tokenId || null, valeur: num(v, -99, 999), cache: !!cache });
    sortInitiative();
    broadcastState();
    save();
  }));

  socket.on('init:set', mjOnly(({ id, valeur, cache } = {}) => {
    const e = ini.entries.find((x) => x.id === id);
    if (!e) return;
    if (valeur !== undefined) e.valeur = num(valeur, -99, 999, e.valeur);
    if (cache !== undefined) e.cache = !!cache;
    sortInitiative();
    broadcastState();
    save();
  }));

  socket.on('init:remove', mjOnly(({ id } = {}) => {
    ini.entries = ini.entries.filter((x) => x.id !== id);
    if (ini.actif === id) ini.actif = null;
    broadcastState();
    save();
  }));

  socket.on('init:step', mjOnly(({ dir } = {}) => {
    const list = ini.entries;
    if (!list.length) return;
    let i = list.findIndex((x) => x.id === ini.actif);
    if (i < 0) i = dir < 0 ? list.length - 1 : 0;
    else if (dir < 0) {
      i -= 1;
      if (i < 0) { i = list.length - 1; ini.round = Math.max(1, ini.round - 1); }
    } else {
      i += 1;
      if (i >= list.length) { i = 0; ini.round += 1; system(`— Round ${ini.round} —`); }
    }
    ini.actif = list[i].id;
    announceTurn();
    broadcastState();
    save();
  }));

  // ---- musique d'ambiance (MJ uniquement)
  socket.on('musique:jouer', mjOnly(({ piste } = {}) => {
    const perso = typeof piste === 'string' && piste.startsWith('f:') && state.musiquesPerso.some((m) => 'f:' + m.id === piste);
    if ((!PISTES_MUSIQUE.includes(piste) && !perso) || musique.piste === piste) return;
    musique.piste = piste;
    broadcastState();
  }));
  socket.on('musique:stop', mjOnly(() => {
    if (!musique.piste) return;
    musique.piste = null;
    broadcastState();
  }));
  socket.on('musique:renommer', mjOnly(({ id, nom, icone } = {}) => {
    const m = state.musiquesPerso.find((x) => x.id === id);
    if (!m) return;
    if (nom !== undefined) m.nom = str(nom, 60).trim() || m.nom;
    if (icone !== undefined) m.icone = str(icone, 8) || '🎵';
    broadcastState();
    save();
  }));
  socket.on('musique:supprimer', mjOnly(({ id } = {}) => {
    const i = state.musiquesPerso.findIndex((x) => x.id === id);
    if (i < 0) return;
    const [m] = state.musiquesPerso.splice(i, 1);
    if (musique.piste === 'f:' + m.id) musique.piste = null;
    fs.unlink(path.join(SON_DIR, path.basename(m.fichier)), () => {});
    broadcastState();
    save();
  }));
  socket.on('musique:volume', mjOnly(({ volume } = {}) => {
    const v = Number(volume);
    if (!(v >= 0 && v <= 1)) return;
    musique.volume = Math.round(v * 100) / 100;
    broadcastState();
  }));

  // ---- diaporamas (MJ uniquement)
  const changed = () => { broadcastState(); save(); };

  socket.on('slides:deck:create', mjOnly(({ titre } = {}, ack) => {
    const deck = { id: uid(), titre: str(titre, 80).trim() || 'Nouveau déroulé', slides: [] };
    state.slides.decks.push(deck);
    changed();
    ok(ack, { id: deck.id });
  }));
  socket.on('slides:deck:update', mjOnly(({ id, titre } = {}) => {
    const deck = findDeck(id);
    if (!deck) return;
    if (titre !== undefined) deck.titre = str(titre, 80).trim() || deck.titre;
    changed();
  }));
  socket.on('slides:deck:delete', mjOnly(({ id } = {}) => {
    state.slides.decks = state.slides.decks.filter((d) => d.id !== id);
    if (state.slides.projection && state.slides.projection.deckId === id) state.slides.projection = null;
    changed();
  }));

  socket.on('slides:slide:add', mjOnly(({ deckId, after, type, sceneId } = {}, ack) => {
    const deck = findDeck(deckId);
    if (!deck) return fail(ack, 'Déroulé introuvable');
    if (deck.slides.length >= 200) return fail(ack, 'Ce déroulé est plein (200 étapes).');
    if (type === 'carte' && !state.scenes.some((sc) => sc.id === sceneId)) return fail(ack, 'Carte introuvable.');
    const slide = type === 'carte' ? newSlide({ type: 'carte', sceneId }) : newSlide({ titre: 'Nouvelle slide' });
    const i = deck.slides.findIndex((s) => s.id === after);
    deck.slides.splice(i >= 0 ? i + 1 : deck.slides.length, 0, slide);
    changed();
    ok(ack, { id: slide.id });
  }));
  socket.on('slides:slide:update', mjOnly(({ deckId, slideId, patch } = {}) => {
    const slide = findDeck(deckId)?.slides.find((s) => s.id === slideId);
    if (!slide || !patch) return;
    if (patch.sceneId !== undefined && !state.scenes.some((sc) => sc.id === patch.sceneId)) delete patch.sceneId;
    const clean = newSlide({ ...slide, ...patch, type: slide.type }); // le type d'une étape ne change pas
    const commun = {
      musique: 'musique' in patch ? clean.musique : (slide.musique || null),
      transition: clean.transition,
      sigle: 'sigle' in patch ? clean.sigle : (slide.sigle || ''),
      notes: clean.notes,
    };
    if (slide.type === 'carte') Object.assign(slide, commun, { sceneId: clean.sceneId });
    else {
      Object.assign(slide, commun, {
        titre: clean.titre, texte: clean.texte, style: clean.style,
        image: 'image' in patch ? clean.image : slide.image,
      });
    }
    changed();
  }));
  socket.on('slides:slide:delete', mjOnly(({ deckId, slideId } = {}) => {
    const deck = findDeck(deckId);
    if (!deck) return;
    deck.slides = deck.slides.filter((s) => s.id !== slideId);
    const p = state.slides.projection;
    if (p && p.deckId === deckId && p.index >= deck.slides.length) p.index = Math.max(0, deck.slides.length - 1);
    changed();
  }));
  // déplacement d'une étape : d'un cran (dir) ou à une position précise (index, glisser-déposer)
  socket.on('slides:slide:move', mjOnly(({ deckId, slideId, dir, index } = {}) => {
    const deck = findDeck(deckId);
    if (!deck) return;
    const i = deck.slides.findIndex((s) => s.id === slideId);
    if (i < 0) return;
    const j = index !== undefined ? num(index, 0, deck.slides.length - 1, i) : i + (dir < 0 ? -1 : 1);
    if (j === i || j < 0 || j >= deck.slides.length) return;
    const p = state.slides.projection;
    const enDirect = p && p.deckId === deckId ? deck.slides[p.index] : null;
    const [etape] = deck.slides.splice(i, 1);
    deck.slides.splice(j, 0, etape);
    // la projection reste sur la même étape, pas sur la même position
    if (enDirect) p.index = deck.slides.indexOf(enDirect);
    changed();
  }));
  socket.on('slides:slide:image', mjOnly(({ deckId, slideId, data } = {}, ack) => {
    const slide = findDeck(deckId)?.slides.find((s) => s.id === slideId);
    if (!slide) return fail(ack, 'Slide introuvable');
    const m = /^data:image\/(png|jpeg|webp|gif);base64,(.+)$/.exec(String(data || ''));
    if (!m) return fail(ack, 'Image invalide (PNG, JPG, WEBP ou GIF).');
    const file = `slide-${uid()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`;
    fs.writeFileSync(path.join(IMG_DIR, file), Buffer.from(m[2], 'base64'));
    slide.image = '/images/' + file;
    changed();
    ok(ack);
  }));

  socket.on('slides:present', mjOnly(({ deckId, index } = {}) => {
    const deck = findDeck(deckId);
    if (!deck || !deck.slides.length) return;
    state.slides.projection = { deckId, index: num(index, 0, deck.slides.length - 1, 0) };
    appliquerEtape();
    changed();
  }));
  socket.on('slides:step', mjOnly(({ dir } = {}) => {
    const p = state.slides.projection;
    const deck = p && findDeck(p.deckId);
    if (!deck) return;
    const avant = p.index;
    p.index = Math.min(deck.slides.length - 1, Math.max(0, p.index + (dir < 0 ? -1 : 1)));
    if (p.index !== avant) appliquerEtape();
    changed();
  }));
  socket.on('slides:stop', mjOnly(() => {
    state.slides.projection = null;
    changed();
  }));

  socket.on('init:clear', mjOnly(() => {
    if (ini.entries.length) noter('finCombat', { rounds: ini.round });
    combatNote = false;
    ini.entries = [];
    ini.actif = null;
    ini.round = 1;
    system('Fin du combat.');
    broadcastState();
    save();
  }));
});

// ---------------------------------------------------------------- tunnel Cloudflare (accès Internet)
const CLOUDFLARED_URL = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';

/** Trouve cloudflared ; sous Windows, le télécharge à côté du programme s'il manque (une seule fois). */
async function findCloudflared() {
  const local = path.join(ROOT, 'cloudflared.exe');
  if (fs.existsSync(local)) return local;
  if (!spawnSync('cloudflared', ['--version'], { windowsHide: true }).error) return 'cloudflared';
  if (process.platform !== 'win32' || process.arch !== 'x64') return null;
  console.log('  Téléchargement de cloudflared pour le lien Internet (une seule fois, ~60 Mo)…');
  try {
    const res = await fetch(CLOUDFLARED_URL);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    fs.writeFileSync(local + '.part', Buffer.from(await res.arrayBuffer()));
    fs.renameSync(local + '.part', local);
    console.log('  cloudflared installé.\n');
    return local;
  } catch (e) {
    console.log('  Échec du téléchargement de cloudflared : ' + e.message);
    return null;
  }
}

async function startTunnel() {
  const bin = await findCloudflared();
  if (!bin) return tunnelMissing();
  console.log('  Ouverture du lien Internet…');
  let child;
  try {
    child = spawn(bin, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${config.port}`], { windowsHide: true });
  } catch { return tunnelMissing(); }
  child.on('error', tunnelMissing);
  const onData = (buf) => {
    const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(buf.toString());
    if (m && m[0] !== tunnelUrl) {
      tunnelUrl = m[0];
      console.log('\n  🌍 Lien Internet à envoyer aux joueurs :  ' + tunnelUrl + '\n');
      broadcastState();
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  child.on('exit', () => { tunnelUrl = null; broadcastState(); });
  const stop = () => { try { child.kill(); } catch { /* déjà arrêté */ } };
  process.on('exit', stop);
}
function tunnelMissing() {
  console.log('  (cloudflared introuvable : pas de lien Internet automatique.');
  console.log('   Installe-le avec :  winget install --id Cloudflare.cloudflared  puis relance.)\n');
}

const quit = () => { saveNow(); process.exit(0); };
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
process.on('SIGHUP', quit); // fermeture de la fenêtre sous Windows

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.log(`\n  Le port ${config.port} est déjà utilisé : La Taverne est peut-être déjà ouverte.`);
    console.log('  Ferme l\'autre fenêtre, ou change "port" dans config.json.\n');
  } else console.error(e);
  if (sea) setTimeout(() => process.exit(1), 15000); else process.exit(1);
});

server.listen(config.port, '0.0.0.0', () => {
  const url = `http://localhost:${config.port}`;
  console.log('\n  ⚔  La Taverne est ouverte !\n');
  console.log(`  Sur ce PC          :  ${url}`);
  for (const u of lanUrls()) console.log(`  Réseau local       :  ${u}`);
  console.log(`  Mot de passe MJ    :  ${config.motDePasseMJ}   (modifiable dans config.json)`);
  console.log(`  Données            :  ${DATA_DIR}`);
  console.log('\n  Laisse cette fenêtre ouverte pendant la partie (la fermer arrête le serveur).\n');
  if (config.ouvrirNavigateur && process.platform === 'win32') {
    const exe = config.fenetreDeJeu !== false ? fenetreDeJeu() : null;
    if (exe) {
      // fermer la fenêtre de jeu arrête la partie (sauvegarde, lien Internet) ;
      // si elle n'a pas pu s'ouvrir (code 2 : WebView2 absent), on passe par le navigateur
      const f = spawn(exe, argsFenetre(url, config.motDePasseMJ), { stdio: 'ignore' });
      f.on('error', () => ouvrirNavigateur(url));
      f.on('exit', (code) => { if (code === 2) ouvrirNavigateur(url); else quit(); });
    } else ouvrirNavigateur(url);
  }
  if (config.tunnelCloudflare) startTunnel();
});
