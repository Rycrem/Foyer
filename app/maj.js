/* Foyer — mise à jour automatique du code au démarrage du conteneur.
 * - demande à GitHub le dernier commit de la branche suivie (CODE_REPO / CODE_BRANCH)
 * - s'il a changé, télécharge l'archive, ne garde que le dossier app/,
 *   vérifie que le code est complet et sans erreur de syntaxe,
 *   puis remplace server.js, maj.js et public/ (jamais de code à moitié copié)
 * - sans Internet ou en cas d'erreur : garde la version déjà installée.
 *   Le démarrage n'est jamais bloqué.
 * Désactivable avec MAJ_AUTO=non dans le .env. Aucune dépendance : Node.js 22 suffit. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');

const REPO = (process.env.CODE_REPO || '').trim() || 'Rycrem/Foyer';
const BRANCH = (process.env.CODE_BRANCH || '').trim() || 'main';
const TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const AUTO = !['non', 'no', 'false', '0', 'off'].includes((process.env.MAJ_AUTO || 'oui').trim().toLowerCase());

const APP = __dirname;                          // dossier app/ monté dans le conteneur
const NEW = path.join(APP, '.maj-new');
const OLD = path.join(APP, '.maj-old');
const VERSION_FILE = path.join(APP, '.version');
const NEEDED = ['server.js', 'maj.js', 'public/index.html', 'public/app.js', 'public/engine.js'];

const log = (msg) => console.log('[maj] ' + msg);

async function get(url, accept) {
  const headers = { Accept: accept, 'User-Agent': 'foyer-maj' };
  if (TOKEN) headers.Authorization = 'Bearer ' + TOKEN;
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error('GitHub a répondu ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}

function currentVersion() {
  try { return JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8')).sha || null; } catch (e) { return null; }
}

// Lit l'archive tar de GitHub (racine « <owner>-<repo>-<sha>/ ») et n'écrit que le dossier app/.
function extract(tgz, target) {
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  const tar = zlib.gunzipSync(tgz);
  const str = (b, s, l) => b.toString('utf8', s, s + l).replace(/\0.*$/s, '');
  let off = 0, count = 0, longName = null;
  while (off + 512 <= tar.length) {
    const h = tar.subarray(off, off + 512);
    if (h.every((x) => x === 0)) break;
    const size = parseInt(str(h, 124, 12).trim() || '0', 8);
    const type = String.fromCharCode(h[156] || 48);
    const body = tar.subarray(off + 512, off + 512 + size);
    off += 512 + Math.ceil(size / 512) * 512;
    if (type === 'x') {                         // en-tête pax : chemin long éventuel
      const m = body.toString('utf8').match(/^\d+ path=(.*)$/m);
      longName = m ? m[1] : null;
      continue;
    }
    if (type === 'g' || type === 'L') { if (type === 'L') longName = str(body, 0, size); continue; }
    const prefix = str(h, 345, 155);
    const name = longName || (prefix ? prefix + '/' : '') + str(h, 0, 100);
    longName = null;
    const parts = name.split('/').filter(Boolean);
    if (parts.length < 3 || parts[1] !== 'app' || parts.includes('..') || parts.includes('.')) continue;
    const dest = path.join(target, ...parts.slice(2));
    if (type === '5') { fs.mkdirSync(dest, { recursive: true }); continue; }
    if (type !== '0' && type !== '7') continue;  // ni lien ni fichier spécial
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, body);
    count++;
  }
  return count;
}

// Refuse une version incomplète ou dont un fichier .js ne se lit pas.
function check(target) {
  for (const f of NEEDED) if (!fs.existsSync(path.join(target, f))) throw new Error(f + ' absent de la nouvelle version');
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.js') ? [path.join(dir, e.name)] : []);
  for (const f of walk(target)) {
    const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(path.relative(target, f) + ' contient une erreur : ' + (r.stderr || '').trim().split('\n').slice(0, 5).join(' '));
  }
}

// Remplace chaque élément du premier niveau (server.js, public/…) par un simple renommage.
// Ce qui n'existe pas dans la nouvelle version (data/, .version…) n'est pas touché.
function install(source) {
  fs.rmSync(OLD, { recursive: true, force: true });
  fs.mkdirSync(OLD);
  const names = fs.readdirSync(source);
  const moved = [];
  try {
    for (const n of names) {
      const live = path.join(APP, n);
      if (fs.existsSync(live)) { fs.renameSync(live, path.join(OLD, n)); moved.push(n); }
      fs.renameSync(path.join(source, n), live);
    }
  } catch (e) {
    // retour à l'ancienne version si un renommage échoue en cours de route
    for (const n of names) {
      if (!moved.includes(n)) continue;
      fs.rmSync(path.join(APP, n), { recursive: true, force: true });
      fs.renameSync(path.join(OLD, n), path.join(APP, n));
    }
    throw e;
  }
  fs.rmSync(OLD, { recursive: true, force: true });
  fs.rmSync(source, { recursive: true, force: true });
}

async function update() {
  const sha = (await get(`https://api.github.com/repos/${REPO}/commits/${BRANCH}`, 'application/vnd.github.sha')).toString().trim();
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('réponse inattendue de GitHub');
  if (sha === currentVersion()) return log(`déjà à jour (${REPO}@${BRANCH}, ${sha.slice(0, 7)})`);
  const archive = await get(`https://api.github.com/repos/${REPO}/tarball/${sha}`, 'application/vnd.github+json');
  const n = extract(archive, NEW);
  check(NEW);
  install(NEW);
  fs.writeFileSync(VERSION_FILE, JSON.stringify({ sha, repo: REPO, branch: BRANCH, date: new Date().toISOString() }));
  log(`code mis à jour vers ${sha.slice(0, 7)} (${n} fichiers, ${REPO}@${BRANCH})`);
}

(async () => {
  if (!AUTO) return log('mise à jour automatique désactivée (MAJ_AUTO=non)');
  try {
    await update();
  } catch (e) {
    fs.rmSync(NEW, { recursive: true, force: true });
    log('mise à jour impossible, version actuelle conservée (' + e.message + ')');
  }
})();
