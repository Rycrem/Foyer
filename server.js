/* Foyer — serveur.
 * - sert l'application (PWA)
 * - protège l'accès par mot de passe (pour l'accès depuis l'extérieur)
 * - relaie les commandes et l'état en direct de Home Assistant
 * - fait passer les flux vidéo par le NAS (les caméras ne sont jamais exposées sur Internet)
 * - exécute les routines 24 h/24, même quand l'application est fermée
 * Aucune dépendance : Node.js 22 suffit. */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { Readable } = require('node:stream');
const { execFile } = require('node:child_process');
const Engine = require('./public/engine.js');

const PORT = +(process.env.PORT || 8088);
const HA_URL = (process.env.HA_URL || 'http://127.0.0.1:8123').replace(/\/$/, '');
const HA_PUBLIC_URL = (process.env.HA_PUBLIC_URL || '').trim();
const APP_PASSWORD = process.env.APP_PASSWORD || '';
// Le mot de passe d'exemple du fichier .env.example est connu de tous : Foyer reste verrouillé tant qu'il n'est pas changé.
const PW_IS_EXAMPLE = APP_PASSWORD === 'change-moi-par-une-phrase-longue';
const NOTIFY_SERVICE = (process.env.NOTIFY_SERVICE || '').trim(); // ex. notify.mobile_app_mon_telephone
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const PUBLIC_DIR = path.join(__dirname, 'public');
const VERSION = '2026.12.15';
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const HA_FILE = path.join(DATA_DIR, 'homeassistant.json');   // jeton créé par l'assistant d'installation
const HA_CONFIG_DIR = process.env.HA_CONFIG_DIR || '';
const GO2RTC_URL = (process.env.GO2RTC_URL || 'http://127.0.0.1:1984').replace(/\/$/, '');          // dossier de configuration HA (pour installer HACS)
const SESSION_DAYS = 90;

fs.mkdirSync(DATA_DIR, { recursive: true });
const ENV_TOKEN = (process.env.HA_TOKEN || '').trim();
const log = (...a) => console.log(new Date().toISOString(), ...a);

if (PW_IS_EXAMPLE) log('ATTENTION : APP_PASSWORD est encore la valeur d\'exemple. Foyer reste verrouillé : choisis ton propre mot de passe dans .env puis redémarre.');
else if (!APP_PASSWORD) log('ATTENTION : APP_PASSWORD est vide, l\'application est accessible sans mot de passe. Ne l\'exposez pas sur Internet ainsi.');

/* ------------------------------------------------------------ configuration */
const DEFAULT_CONFIG = {
  version: 1,
  rooms: [{ id: 'salon', name: 'Salon', icon: 'sofa' }, { id: 'chambre', name: 'Chambre', icon: 'bed' }],
  cards: { salon: [], chambre: [] },
  names: {}, icons: {}, groups: [], routines: [], cameras: [], hidden: [], settings: { theme: 'auto' }
};
let config = readJSON(CONFIG_FILE, DEFAULT_CONFIG);

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return JSON.parse(JSON.stringify(fallback)); }
}
// Écritures sérialisées par fichier, chacune avec son propre fichier temporaire :
// deux enregistrements simultanés (deux téléphones, ou + / − du thermostat) ne peuvent plus se gêner.
const writeQueues = {};
let writeSeq = 0;
function writeJSON(file, data) {
  const body = JSON.stringify(data, null, 2);
  const run = async () => {
    const tmp = file + '.' + process.pid + '.' + (++writeSeq) + '.tmp';
    try {
      await fsp.writeFile(tmp, body);
      await fsp.rename(tmp, file);
    } catch (e) {
      await fsp.rm(tmp, { force: true }).catch(() => {});
      throw e;
    }
  };
  const p = (writeQueues[file] || Promise.resolve()).catch(() => {}).then(run);
  writeQueues[file] = p;
  return p;
}

/* ------------------------------------------------------------ sessions */
const sessions = new Map(Object.entries(readJSON(SESSIONS_FILE, {})));
const hash = (s) => crypto.createHash('sha256').update(String(s)).digest();
const failures = new Map(); // ip -> {n, until}
// L'IP vient d'en-têtes (CF-Connecting-IP, X-Forwarded-For) que le client peut inventer s'il
// n'est pas passé par Cloudflare : en changeant d'en-tête à chaque essai, il contournerait la
// limite par IP. Ce compteur global, toutes IP confondues, borne donc le nombre d'essais.
const GLOBAL_MAX_FAILURES = 50;
let globalFailures = { n: 0, until: 0 };

function saveSessions() {
  const now = Date.now();
  for (const [k, v] of sessions) if (v < now) sessions.delete(k);
  writeJSON(SESSIONS_FILE, Object.fromEntries(sessions)).catch(() => {});
}

function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((p) => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
function isLogged(req) {
  if (!APP_PASSWORD) return true;
  const sid = cookies(req).foyer_sid;
  const exp = sid && sessions.get(hash(sid).toString('hex'));
  return !!exp && exp > Date.now();
}
function clientIp(req) {
  return req.headers['cf-connecting-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;
}
function isHttps(req) { return req.headers['x-forwarded-proto'] === 'https' || !!req.socket.encrypted; }

/* ------------------------------------------------------------ clients en direct (SSE) */
const clients = new Set();
function broadcast(event, data, except) {
  const msg = 'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n';
  for (const c of clients) if (c !== except) c.res.write(msg);
}
setInterval(() => { for (const c of clients) c.res.write(': ping\n\n'); }, 25000);

/* ------------------------------------------------------------ Home Assistant */
let haToken = ENV_TOKEN || (readJSON(HA_FILE, {}).token || '');
const ha = { configured: !!haToken, connected: false, version: null, states: {}, registry: {} };
// problem : 'auth' (jeton refusé), 'unreachable' (Home Assistant ne répond pas) ou null
const haStatus = () => ({ configured: ha.configured, connected: ha.connected, version: ha.version, problem: ha.connected ? null : (ha.problem || null), since: ha.downSince || null });

async function haFetch(p, opts) {
  opts = opts || {};
  return fetch(HA_URL + p, Object.assign({}, opts, {
    headers: Object.assign({ Authorization: 'Bearer ' + (opts.token || haToken), 'Content-Type': 'application/json' }, opts.headers || {})
  }));
}

async function callService(domain, service, data) {
  if (!/^[a-z0-9_]+$/.test(domain) || !/^[a-z0-9_]+$/.test(service)) throw new Error('Service invalide');
  const r = await haFetch('/api/services/' + domain + '/' + service, { method: 'POST', body: JSON.stringify(data || {}) });
  if (!r.ok) throw new Error('Home Assistant a refusé ' + domain + '.' + service + ' (' + r.status + ')');
}

function snapshot() {
  return { states: ha.states, registry: ha.registry, ha: haStatus(), log: scheduler.log.slice(0, 50) };
}

let ws = null, wsId = 0, retry = 2000, wsGen = 0, wsSend = null, reconnectTimer = null, lastAttempt = 0;
function wsCall(msg) {
  if (!wsSend) return Promise.reject(new Error('Home Assistant n\'est pas connecté'));
  return wsSend(msg);
}
function connectHA() {
  clearTimeout(reconnectTimer);
  if (!haToken) { log('Home Assistant pas encore relié : démarrage en simulation. Ouvre Foyer > Réglages > Relier Home Assistant.'); return; }
  if (typeof WebSocket === 'undefined') { log('WebSocket indisponible : interrogation périodique de Home Assistant.'); return pollHA(); }
  const url = HA_URL.replace(/^http/, 'ws') + '/api/websocket';
  const gen = ++wsGen;
  lastAttempt = Date.now();
  let authed = false;
  let sock;
  try { sock = ws = new WebSocket(url); } catch (e) { return scheduleReconnect(e.message); }
  wsId = 0;
  const pending = {};
  const send = (msg, cb) => { msg.id = ++wsId; if (cb) pending[msg.id] = cb; sock.send(JSON.stringify(msg)); };
  let regTimer = null;
  const loadRegistry = () => send({ type: 'config/entity_registry/list' }, (r) => {
    const reg = {};
    (r.result || []).forEach((e) => { reg[e.entity_id] = { platform: e.platform, device_id: e.device_id, area_id: e.area_id }; });
    ha.registry = reg;
    broadcast('snapshot', snapshot());
  });
  sock.onmessage = (ev) => {
    if (gen !== wsGen) return;
    let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.type === 'auth_required') sock.send(JSON.stringify({ type: 'auth', access_token: haToken }));
    else if (m.type === 'auth_invalid') {
      log('Jeton Home Assistant refusé :', m.message, '— relie Home Assistant à nouveau depuis Foyer > Réglages.');
      ha.connected = false; ha.problem = 'auth'; ha.downSince = ha.downSince || Date.now(); broadcast('ha', haStatus()); retry = 60000;
    }
    else if (m.type === 'auth_ok') {
      ha.version = m.ha_version; retry = 2000; authed = true;
      log('Connecté à Home Assistant', m.ha_version);
      wsSend = (msg) => new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Home Assistant ne répond pas')), msg.type === 'ping' ? 10000 : 30000);
        send(msg, (r) => { clearTimeout(t); if (r.success === false) reject(new Error((r.error && r.error.message) || 'Erreur Home Assistant')); else resolve(r.result); });
      });
      send({ type: 'get_states' }, (r) => {
        const s = {};
        (r.result || []).forEach((e) => { s[e.entity_id] = slim(e); });
        ha.states = s; ha.connected = true; ha.problem = null; ha.downSince = null;
        broadcast('snapshot', snapshot());
        scheduler.onStates();
      });
      loadRegistry();
      send({ type: 'subscribe_events', event_type: 'state_changed' });
      // Nouvelle marque ajoutée : on recharge la liste des appareils et leur provenance.
      send({ type: 'subscribe_events', event_type: 'entity_registry_updated' });
    } else if ((m.type === 'result' || m.type === 'pong') && pending[m.id]) { pending[m.id](m); delete pending[m.id]; }
    else if (m.type === 'event' && m.event && m.event.event_type === 'entity_registry_updated') {
      clearTimeout(regTimer); regTimer = setTimeout(loadRegistry, 1500);
    }
    else if (m.type === 'event' && m.event && m.event.data) {
      const d = m.event.data;
      if (d.new_state) ha.states[d.entity_id] = slim(d.new_state); else delete ha.states[d.entity_id];
      broadcast('state', { entity_id: d.entity_id, new_state: d.new_state ? ha.states[d.entity_id] : null });
      scheduler.onStates();
    }
  };
  // Node signale un échec de connexion (Home Assistant éteint ou en redémarrage) par « error » sans « close » :
  // les deux événements mènent donc au même traitement, une seule fois.
  let ended = false;
  const onEnd = () => {
    if (ended) return;
    ended = true;
    try { sock.close(); } catch (e) { /* déjà fermé */ }
    if (gen !== wsGen) return;
    wsSend = null;
    if (ha.connected) log('Connexion à Home Assistant perdue (redémarrage ?) : nouvelle tentative automatique.');
    if (!authed && ha.problem !== 'auth') ha.problem = 'unreachable';
    if (authed) ha.problem = 'unreachable';
    ha.connected = false; ha.downSince = ha.downSince || Date.now(); broadcast('ha', haStatus()); scheduleReconnect();
  };
  sock.onclose = onEnd;
  sock.onerror = onEnd;
}
function reconnectHA() {
  wsGen++; wsSend = null;
  try { if (ws) ws.close(); } catch (e) { /* déjà fermé */ }
  retry = 2000; connectHA();
}
function scheduleReconnect(why) {
  if (why) log('Home Assistant injoignable :', why);
  clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(connectHA, retry);
  retry = Math.min(retry * 2, 60000);
}
// Surveillance : vérifie toutes les 30 s que Home Assistant répond, et relance la connexion si besoin
// (après un redémarrage de Home Assistant, d'un conteneur ou du NAS).
setInterval(() => {
  if (!haToken || typeof WebSocket === 'undefined') return;
  if (ha.connected && wsSend) {
    wsCall({ type: 'ping' }).catch(() => { log('Home Assistant ne répond plus au ping : reconnexion.'); ha.connected = false; ha.problem = 'unreachable'; reconnectHA(); });
  } else if (!ha.connected && Date.now() - lastAttempt > 45000) {
    retry = 2000; reconnectHA();
  }
}, 30000);

function slim(e) { return { entity_id: e.entity_id, state: e.state, attributes: e.attributes, last_changed: e.last_changed }; }

async function pollHA() {
  try {
    const r = await haFetch('/api/states');
    if (!r.ok) throw new Error(r.status);
    const list = await r.json(), s = {};
    list.forEach((e) => { s[e.entity_id] = slim(e); });
    for (const id of Object.keys(s)) if (!ha.states[id] || ha.states[id].state !== s[id].state || JSON.stringify(ha.states[id].attributes) !== JSON.stringify(s[id].attributes)) broadcast('state', { entity_id: id, new_state: s[id] });
    ha.states = s; ha.connected = true;
    scheduler.onStates();
  } catch (e) { ha.connected = false; }
  broadcast('ha', haStatus());
  setTimeout(pollHA, 4000);
}

/* ------------------------------------------------------------ routines */
const scheduler = Engine.createScheduler({
  getConfig: () => config,
  getStates: () => ha.states,
  call: callService,
  notify: async (title, message) => {
    broadcast('toast', { title, message });
    callService('persistent_notification', 'create', { title: 'Foyer · ' + title, message }).catch(() => {});
    if (NOTIFY_SERVICE) {
      const [d, s] = NOTIFY_SERVICE.split('.');
      callService(d, s, { title, message }).catch((e) => log('Notification non envoyée :', e.message));
    }
  },
  onLog: (e) => { log('[routine]', e.routine, '-', e.msg); broadcast('log', e); }
});
setInterval(() => { if (ha.connected) scheduler.tick(); }, 15000);


/* ------------------------------------------------------------ assistant d'installation
 * Tout se fait depuis Foyer, donc à distance par le lien HTTPS :
 * création du compte Home Assistant (ou connexion à un compte existant), jeton d'accès,
 * ajout des marques (formulaires d'intégration de Home Assistant), installation de HACS. */
const CLIENT_ID = HA_URL + '/';
const REDIRECT_URI = HA_URL + '/?auth_callback=1';
const trCache = {};

async function haRaw(p, method, body, opts) {
  opts = opts || {};
  const headers = { 'Content-Type': opts.form ? 'application/x-www-form-urlencoded' : 'application/json' };
  if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
  let r;
  try {
    r = await fetch(HA_URL + p, { method, headers, body: body === undefined ? undefined : opts.form ? new URLSearchParams(body).toString() : JSON.stringify(body) });
  } catch (e) {
    throw Object.assign(new Error('Home Assistant ne répond pas. S\'il vient de démarrer, attends une minute.'), { unreachable: true });
  }
  const txt = await r.text();
  let data; try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = txt; }
  if (!r.ok) throw Object.assign(new Error((data && data.message) || ('Home Assistant a répondu ' + r.status)), { status: r.status, data });
  return data;
}
const haJson = (p, method, body) => haRaw(p, method || 'GET', body, { token: haToken });

async function onboardingState() {
  try {
    const steps = await haRaw('/api/onboarding', 'GET');
    const user = Array.isArray(steps) && steps.find((x) => x.step === 'user');
    return { reachable: true, onboarded: !user || !!user.done };
  } catch (e) {
    return e.unreachable ? { reachable: false, onboarded: false } : { reachable: true, onboarded: true };
  }
}

// Connexion WebSocket ponctuelle avec un jeton temporaire (avant que Foyer ait son jeton définitif).
function wsOnce(token, msgs) {
  return new Promise((resolve, reject) => {
    const s = new WebSocket(HA_URL.replace(/^http/, 'ws') + '/api/websocket');
    const results = []; let i = 0;
    const t = setTimeout(() => { try { s.close(); } catch (e) { /* */ } reject(new Error('Home Assistant ne répond pas')); }, 20000);
    const next = () => {
      if (i >= msgs.length) { clearTimeout(t); s.close(); return resolve(results); }
      s.send(JSON.stringify(Object.assign({ id: i + 1 }, msgs[i]))); i++;
    };
    s.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === 'auth_required') s.send(JSON.stringify({ type: 'auth', access_token: token }));
      else if (m.type === 'auth_invalid') { clearTimeout(t); s.close(); reject(new Error('Authentification refusée par Home Assistant')); }
      else if (m.type === 'auth_ok') next();
      else if (m.type === 'result') { results.push(m.success ? m.result : { error: m.error }); next(); }
    };
    s.onerror = () => { clearTimeout(t); reject(new Error('Connexion à Home Assistant impossible')); };
  });
}

async function exchangeCode(code) {
  const r = await haRaw('/auth/token', 'POST', { grant_type: 'authorization_code', code, client_id: CLIENT_ID }, { form: true });
  return r.access_token;
}

async function finishLink(accessToken, isNew) {
  const msgs = [];
  if (isNew) msgs.push({ type: 'config/core/update', country: 'FR', language: 'fr', time_zone: process.env.TZ || 'Europe/Paris', unit_system: 'metric', currency: 'EUR' });
  msgs.push({ type: 'auth/long_lived_access_token', client_name: 'Foyer ' + new Date().toISOString().slice(0, 16).replace('T', ' '), lifespan: 3650 });
  const res = await wsOnce(accessToken, msgs);
  const llat = res[res.length - 1];
  if (typeof llat !== 'string') throw new Error('Home Assistant n\'a pas créé le jeton d\'accès : ' + JSON.stringify(llat && llat.error || llat));
  haToken = llat; ha.configured = true;
  await writeJSON(HA_FILE, { token: llat, created: new Date().toISOString() });
  log('Home Assistant relié par l\'assistant d\'installation');
  reconnectHA();
}

const LOGIN_ERRORS = { invalid_auth: 'Identifiant ou mot de passe incorrect.', invalid_code: 'Code de vérification incorrect.', invalid_login: 'Identifiant ou mot de passe incorrect.' };

async function setupLink(b) {
  const st = await onboardingState();
  if (!st.reachable) throw new Error('Home Assistant ne répond pas encore. S\'il vient de démarrer, attends une minute et réessaie.');
  if (!st.onboarded) {
    const username = String(b.username || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,}$/.test(username)) return { error: 'Identifiant : au moins 3 caractères, lettres sans accents, chiffres, . _ -' };
    if (String(b.password || '').length < 8) return { error: 'Mot de passe : au moins 8 caractères.' };
    const r = await haRaw('/api/onboarding/users', 'POST', { client_id: CLIENT_ID, name: b.name || username, username, password: b.password, language: 'fr' });
    const token = await exchangeCode(r.auth_code);
    for (const step of ['core_config', 'analytics']) await haRaw('/api/onboarding/' + step, 'POST', {}, { token }).catch(() => {});
    await haRaw('/api/onboarding/integration', 'POST', { client_id: CLIENT_ID, redirect_uri: REDIRECT_URI }, { token }).catch(() => {});
    await finishLink(token, true);
    return { ok: true, created: true };
  }
  let flowId = b.flow_id, r;
  if (!flowId) {
    const f = await haRaw('/auth/login_flow', 'POST', { client_id: CLIENT_ID, handler: ['homeassistant', null], redirect_uri: REDIRECT_URI });
    flowId = f.flow_id;
    r = await haRaw('/auth/login_flow/' + flowId, 'POST', { client_id: CLIENT_ID, username: String(b.username || '').trim(), password: b.password || '' });
  } else {
    r = await haRaw('/auth/login_flow/' + flowId, 'POST', { client_id: CLIENT_ID, code: String(b.code || '').trim() });
  }
  if (r.type === 'create_entry') { await finishLink(await exchangeCode(r.result), false); return { ok: true }; }
  if (r.type === 'form' && r.errors && r.errors.base) return { error: LOGIN_ERRORS[r.errors.base] || 'Connexion refusée (' + r.errors.base + ').', step: r.step_id, flow_id: r.step_id === 'mfa' ? flowId : undefined };
  if (r.type === 'form' && r.step_id === 'mfa') return { step: 'mfa', flow_id: flowId };
  if (r.type === 'abort') return { error: 'Connexion interrompue (' + r.reason + '). Réessaie.' };
  return { error: 'Réponse inattendue de Home Assistant.' };
}

async function translations(domain) {
  const c = trCache[domain];
  if (c && Date.now() - c.t < 3600000) return c.r;
  const r = {};
  for (const category of ['config', 'selector']) {
    try { Object.assign(r, (await wsCall({ type: 'frontend/get_translations', language: 'fr', category, integration: [domain] })).resources || {}); } catch (e) { /* sans traduction */ }
  }
  trCache[domain] = { t: Date.now(), r };
  return r;
}

async function integrationNames(domains) {
  try {
    const list = await wsCall({ type: 'manifest/list', integrations: domains });
    return Object.fromEntries((list || []).map((m) => [m.domain, m.name]));
  } catch (e) { return {}; }
}

async function installHacs() {
  if (!HA_CONFIG_DIR) throw new Error('Le dossier de Home Assistant n\'est pas relié à Foyer : vérifie la ligne ./homeassistant:/ha-config du docker-compose.yml.');
  const dest = path.join(HA_CONFIG_DIR, 'custom_components', 'hacs');
  const r = await fetch('https://github.com/hacs/integration/releases/latest/download/hacs.zip');
  if (!r.ok) throw new Error('Téléchargement de HACS impossible (' + r.status + ')');
  const tmp = path.join(DATA_DIR, 'hacs.zip');
  await fsp.writeFile(tmp, Buffer.from(await r.arrayBuffer()));
  await fsp.rm(dest, { recursive: true, force: true });
  await fsp.mkdir(dest, { recursive: true });
  await new Promise((resolve, reject) => execFile('unzip', ['-o', '-q', tmp, '-d', dest], (e) => e ? reject(new Error('Décompression impossible : ' + e.message)) : resolve()));
  await fsp.rm(tmp, { force: true });
  log('HACS installé, redémarrage de Home Assistant');
  callService('homeassistant', 'restart', {}).catch(() => {});
}

async function handleSetup(req, res, url) {
  const p = url.pathname.slice('/api/setup'.length);
  let m;
  if (p === '/status') {
    const ob = await onboardingState();
    let hacs = false;
    if (HA_CONFIG_DIR) { try { await fsp.access(path.join(HA_CONFIG_DIR, 'custom_components', 'hacs')); hacs = true; } catch (e) { /* absent */ } }
    return send(res, 200, { reachable: ob.reachable, onboarded: ob.onboarded, configured: ha.configured, connected: ha.connected, version: ha.version,
      tokenSource: ENV_TOKEN ? 'env' : haToken ? 'assistant' : null, passwordSet: !!APP_PASSWORD, hacs: { canInstall: !!HA_CONFIG_DIR, installed: hacs } });
  }
  if (!APP_PASSWORD) return send(res, 403, { error: 'Définis d\'abord APP_PASSWORD dans le fichier .env : l\'assistant d\'installation n\'est disponible que protégé par un mot de passe.' });
  if (p === '/link' && req.method === 'POST') return send(res, 200, await setupLink(await readBody(req, 8192)));
  if (!ha.connected) return send(res, 503, { error: 'Home Assistant n\'est pas encore connecté.' });

  if (p === '/integrations') {
    const [domains, entries] = await Promise.all([haJson('/api/config/config_entries/flow_handlers?type=integration'), haJson('/api/config/config_entries/entry')]);
    const all = Array.from(new Set((domains || []).concat((entries || []).map((e) => e.domain))));
    const names = await integrationNames(all);
    return send(res, 200, {
      available: (domains || []).map((d) => ({ domain: d, name: names[d] || d })).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
      entries: (entries || []).filter((e) => e.source !== 'system' && e.source !== 'ignore').map((e) => ({ entry_id: e.entry_id, domain: e.domain, title: e.title, state: e.state, name: names[e.domain] || e.domain }))
    });
  }
  if (p === '/flows' && req.method === 'POST') {
    const b = await readBody(req, 8192);
    if (!/^[a-z0-9_]+$/.test(b.handler || '')) return send(res, 400, { error: 'Intégration invalide' });
    const flow = await haJson('/api/config/config_entries/flow', 'POST', { handler: b.handler, show_advanced_options: false });
    return send(res, 200, { flow, tr: await translations(b.handler) });
  }
  if ((m = /^\/flows\/([a-zA-Z0-9]+)$/.exec(p))) {
    if (req.method === 'DELETE') { await haJson('/api/config/config_entries/flow/' + m[1], 'DELETE').catch(() => {}); return send(res, 200, { ok: true }); }
    const flow = req.method === 'POST'
      ? await haJson('/api/config/config_entries/flow/' + m[1], 'POST', (await readBody(req, 65536)).data || {})
      : await haJson('/api/config/config_entries/flow/' + m[1], 'GET');
    return send(res, 200, { flow, tr: await translations(flow.handler) });
  }
  // Diagnostic : appareils d'une marque, avec leurs entités (y compris celles désactivées par Home Assistant).
  if ((m = /^\/entries\/([a-zA-Z0-9]+)\/devices$/.exec(p))) {
    const [devices, entities] = await Promise.all([wsCall({ type: 'config/device_registry/list' }), wsCall({ type: 'config/entity_registry/list' })]);
    const list = (devices || []).filter((d) => (d.config_entries || []).includes(m[1])).map((d) => ({
      id: d.id, name: d.name_by_user || d.name || 'Appareil sans nom', model: d.model || '', manufacturer: d.manufacturer || '', disabled: !!d.disabled_by,
      entities: (entities || []).filter((e) => e.device_id === d.id).map((e) => ({
        entity_id: e.entity_id, name: e.name || e.original_name || '', disabled_by: e.disabled_by || null, hidden_by: e.hidden_by || null,
        state: (ha.states[e.entity_id] || {}).state || null
      }))
    })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    return send(res, 200, list);
  }
  if (p === '/entities/enable' && req.method === 'POST') {
    const b = await readBody(req, 4096);
    if (!/^[a-z0-9_]+\.[a-z0-9_]+$/.test(b.entity_id || '')) return send(res, 400, { error: 'Entité invalide' });
    const r = await wsCall({ type: 'config/entity_registry/update', entity_id: b.entity_id, disabled_by: null, hidden_by: null });
    return send(res, 200, { ok: true, reload_delay: (r && r.reload_delay) || null, require_restart: !!(r && r.require_restart) });
  }
  if ((m = /^\/entries\/([a-zA-Z0-9]+)\/reload$/.exec(p)) && req.method === 'POST') {
    await haJson('/api/config/config_entries/entry/' + m[1] + '/reload', 'POST');
    return send(res, 200, { ok: true });
  }
  if ((m = /^\/entries\/([a-zA-Z0-9]+)$/.exec(p)) && req.method === 'DELETE') {
    await haJson('/api/config/config_entries/entry/' + m[1], 'DELETE');
    return send(res, 200, { ok: true });
  }
  if (p === '/hacs' && req.method === 'POST') { await installHacs(); return send(res, 200, { ok: true }); }
  return send(res, 404, { error: 'Route inconnue' });
}

/* ------------------------------------------------------------ caméras ONVIF (via go2rtc)
 * go2rtc trouve les caméras du réseau, lit leurs profils vidéo et convertit le flux.
 * Foyer ne fait que le guider, et enregistre la caméra dans go2rtc.yaml et dans sa configuration. */
async function go2rtc(p, method) {
  let r;
  try { r = await fetch(GO2RTC_URL + p, { method: method || 'GET' }); }
  catch (e) { throw new Error('go2rtc ne répond pas : vérifie que son conteneur est démarré.'); }
  const txt = await r.text();
  if (!r.ok) throw Object.assign(new Error(txt.trim() || ('go2rtc a répondu ' + r.status)), { status: 400 });
  try { const j = JSON.parse(txt); return Array.isArray(j) ? j : (j && j.sources) || j; } catch (e) { return txt; }
}
// Les caméras envoient du H.264/H.265 ; le navigateur affiche ici du MJPEG.
// go2rtc ne convertit que si on lui ajoute une source « ffmpeg:<nom>#video=mjpeg ».
async function go2rtcStream(name, sources) {
  const all = sources.filter((x) => !/^ffmpeg:/.test(x)).concat('ffmpeg:' + name + '#video=mjpeg');
  await go2rtc('/api/streams?name=' + encodeURIComponent(name) + all.map((x) => '&src=' + encodeURIComponent(x)).join(''), 'PUT');
}

// Réparation des caméras ONVIF ajoutées avant cette version (écran noir : pas de conversion MJPEG).
async function repairOnvifStreams() {
  const cams = (config.cameras || []).filter((c) => c.stream && !c.mjpeg);
  if (!cams.length) return;
  let streams;
  try { streams = await go2rtc('/api/streams'); } catch (e) { return setTimeout(repairOnvifStreams, 30000); }
  let changed = false;
  for (const c of cams) {
    const st = streams && streams[c.stream];
    const urls = ((st && st.producers) || []).map((p) => p.url || p.source || '').filter(Boolean);
    // Par prudence, on ne réécrit que des adresses complètes (identifiants visibles, non masqués).
    if (!urls.length || urls.some((u) => /\*{3}|xxxxx/i.test(u)) || !urls.some((u) => /^(onvif|rtsp):\/\/[^@]+@/.test(u) || /^ffmpeg:/.test(u))) continue;
    try {
      if (!urls.some((u) => /^ffmpeg:/.test(u))) await go2rtcStream(c.stream, urls);
      c.mjpeg = true; changed = true;
      log('Caméra « ' + c.name + ' » : conversion vidéo activée');
    } catch (e) { log('Réparation de la caméra « ' + c.name + ' » impossible :', e.message); }
  }
  if (changed) { await writeJSON(CONFIG_FILE, config); broadcast('config', { from: 'server' }); }
}
setTimeout(repairOnvifStreams, 5000);

const slugify = (s) => String(s || 'camera').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'camera';

async function handleOnvif(req, res, p) {
  if (p === '/discover') {
    const list = await go2rtc('/api/onvif');
    return send(res, 200, (Array.isArray(list) ? list : []).map((x) => {
      let host = x.name || '';
      try { host = new URL(x.url).host || host; } catch (e) { /* adresse non standard */ }
      return { host, info: x.info || '' };
    }));
  }
  if (p === '/probe' && req.method === 'POST') {
    const b = await readBody(req, 4096);
    const host = String(b.host || '').trim().replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '');
    if (!/^[\w.-]+(:\d+)?$/.test(host)) return send(res, 400, { error: 'Adresse invalide. Exemple : 192.168.1.50 ou 192.168.1.50:8000' });
    const src = 'onvif://' + encodeURIComponent(b.username || 'admin') + ':' + encodeURIComponent(b.password || '') + '@' + host;
    let list;
    try { list = await go2rtc('/api/onvif?src=' + encodeURIComponent(src)); }
    catch (e) { return send(res, 400, { error: 'La caméra ne répond pas en ONVIF (' + e.message + '). Vérifie l\'adresse, le port, l\'identifiant et le mot de passe ONVIF.' }); }
    const profiles = (Array.isArray(list) ? list : []).filter((x) => !/snapshot/.test(x.url || ''));
    if (!profiles.length) return send(res, 400, { error: 'Connexion acceptée, mais la caméra ne propose aucun flux vidéo.' });
    return send(res, 200, profiles.map((x, i) => ({ name: x.name || ('Flux ' + (i + 1)), info: x.info || '', url: x.url })));
  }
  if (p === '/add' && req.method === 'POST') {
    const b = await readBody(req, 8192);
    if (!/^onvif:\/\//.test(b.src || '')) return send(res, 400, { error: 'Flux invalide' });
    const name = String(b.name || 'Caméra').trim().slice(0, 60) || 'Caméra';
    let slug = slugify(name);
    const used = new Set((config.cameras || []).map((c) => c.stream));
    for (let i = 2; used.has(slug); i++) slug = slugify(name) + '_' + i;
    await go2rtcStream(slug, [b.src]);
    const cam = { id: crypto.randomBytes(4).toString('hex'), name, kind: 'mjpeg', stream: slug, mjpeg: true, url: GO2RTC_URL + '/api/stream.mjpeg?src=' + encodeURIComponent(slug) };
    config.cameras = (config.cameras || []).concat(cam);
    await writeJSON(CONFIG_FILE, config);
    broadcast('config', { from: 'server' });
    log('Caméra ONVIF ajoutée :', name);
    return send(res, 200, cam);
  }
  return send(res, 404, { error: 'Route inconnue' });
}

/* ------------------------------------------------------------ HTTP */
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function send(res, status, body, headers) {
  const isObj = body && typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(status, Object.assign({ 'Content-Type': isObj ? 'application/json' : 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}));
  res.end(isObj ? JSON.stringify(body) : body);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > (limit || 2e6)) { reject(new Error('Requête trop volumineuse')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}); } catch (e) { reject(new Error('JSON invalide')); } });
    req.on('error', reject);
  });
}

async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) return send(res, 403, 'Interdit');
  try {
    const st = await fsp.stat(file);
    if (!st.isFile()) throw new Error();
    const ext = path.extname(file);
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      // Le navigateur revérifie toujours le code de l'application : une mise à jour du dossier app/
      // est prise en compte au prochain chargement. Seules les icônes restent en cache.
      'Cache-Control': ext === '.png' ? 'public, max-age=86400' : 'no-cache',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin'
    });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    // Application monopage : toute autre adresse renvoie l'interface.
    if (!path.extname(rel)) return serveStatic(req, res, '/index.html');
    send(res, 404, 'Introuvable');
  }
}

async function pipeUpstream(req, res, url, headers) {
  const ac = new AbortController();
  req.on('close', () => ac.abort());
  // Une caméra qui ne répond pas ne doit pas garder la connexion ouverte indéfiniment.
  const connectTimer = setTimeout(() => ac.abort(), 10000);
  try {
    const r = await fetch(url, { headers: headers || {}, signal: ac.signal });
    clearTimeout(connectTimer);
    if (!r.ok || !r.body) return send(res, 502, 'Flux indisponible (' + r.status + ')');
    res.writeHead(200, { 'Content-Type': r.headers.get('content-type') || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
    Readable.fromWeb(r.body).on('error', () => res.end()).pipe(res);
  } catch (e) {
    clearTimeout(connectTimer);
    if (!res.headersSent) send(res, 502, 'Flux indisponible : ' + e.message); else res.end();
  }
}

// Extrait une seule image d'un flux MJPEG (miniatures), puis coupe le flux.
async function grabFrame(res, url) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 8000);
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (!r.ok || !r.body) throw new Error('réponse ' + r.status);
    const ct = r.headers.get('content-type') || '';
    if (ct.startsWith('image/')) {
      const buf = Buffer.from(await r.arrayBuffer());
      clearTimeout(timer);
      res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
      return res.end(buf);
    }
    let buf = Buffer.alloc(0);
    for await (const chunk of r.body) {
      buf = Buffer.concat([buf, Buffer.from(chunk)]);
      const soi = buf.indexOf(Buffer.from([0xff, 0xd8]));
      const eoi = soi >= 0 ? buf.indexOf(Buffer.from([0xff, 0xd9]), soi + 2) : -1;
      if (eoi > 0) {
        clearTimeout(timer); ac.abort();
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'no-store' });
        return res.end(buf.subarray(soi, eoi + 2));
      }
      if (buf.length > 8e6) break;
    }
    throw new Error('aucune image reçue');
  } catch (e) {
    clearTimeout(timer);
    if (!res.headersSent) send(res, 502, 'Image indisponible : ' + e.message);
  }
}

async function handleApi(req, res, url) {
  const p = url.pathname;

  if (p === '/api/health') {
    return send(res, 200, { ok: true, version: VERSION, auth: !!APP_PASSWORD, logged: isLogged(req), ha: haStatus(), haPublicUrl: HA_PUBLIC_URL || null });
  }

  if (p === '/api/login' && req.method === 'POST') {
    const ip = clientIp(req), f = failures.get(ip);
    if (f && f.n >= 8 && f.until > Date.now()) return send(res, 429, { error: 'Trop d\'essais' });
    if (globalFailures.n >= GLOBAL_MAX_FAILURES && globalFailures.until > Date.now()) return send(res, 429, { error: 'Trop d\'essais' });
    if (PW_IS_EXAMPLE) return send(res, 403, { error: 'Le mot de passe est encore celui d\'exemple. Choisis le tien dans le fichier .env (APP_PASSWORD), puis redémarre le conteneur foyer.' });
    const body = await readBody(req, 4096).catch(() => ({}));
    const ok = APP_PASSWORD && crypto.timingSafeEqual(hash(body.password || ''), hash(APP_PASSWORD));
    if (!ok) {
      const n = (f && f.until > Date.now() ? f.n : 0) + 1;
      failures.set(ip, { n, until: Date.now() + 15 * 60000 });
      globalFailures = { n: (globalFailures.until > Date.now() ? globalFailures.n : 0) + 1, until: Date.now() + 15 * 60000 };
      log('Échec de connexion depuis', ip);
      await new Promise((r) => setTimeout(r, 600));
      return send(res, 401, { error: 'Mot de passe incorrect' });
    }
    failures.delete(ip);
    const sid = crypto.randomBytes(32).toString('base64url');
    sessions.set(hash(sid).toString('hex'), Date.now() + SESSION_DAYS * 86400000);
    saveSessions();
    return send(res, 200, { ok: true }, {
      'Set-Cookie': 'foyer_sid=' + sid + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + SESSION_DAYS * 86400 + (isHttps(req) ? '; Secure' : '')
    });
  }

  if (!isLogged(req)) return send(res, 401, { error: 'Connexion requise' });

  if (p === '/api/logout' && req.method === 'POST') {
    const sid = cookies(req).foyer_sid;
    if (sid) { sessions.delete(hash(sid).toString('hex')); saveSessions(); }
    return send(res, 200, { ok: true }, { 'Set-Cookie': 'foyer_sid=; Path=/; Max-Age=0' });
  }

  if (p.startsWith('/api/onvif/')) {
    try { return await handleOnvif(req, res, p.slice('/api/onvif'.length)); }
    catch (e) { return send(res, e.status || 502, { error: e.message }); }
  }

  if (p.startsWith('/api/setup/')) {
    try { return await handleSetup(req, res, url); }
    catch (e) { return send(res, e.status && e.status < 500 ? 400 : 502, { error: e.message }); }
  }

  if (p === '/api/config') {
    if (req.method === 'GET') return send(res, 200, config);
    if (req.method === 'PUT') {
      const body = await readBody(req);
      if (!body || typeof body !== 'object' || !Array.isArray(body.rooms)) return send(res, 400, { error: 'Configuration invalide' });
      config = body;
      await writeJSON(CONFIG_FILE, config);
      broadcast('config', { from: req.headers['x-foyer-client'] || '' });
      scheduler.onStates();
      return send(res, 200, { ok: true });
    }
  }

  if (p === '/api/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 3000\n\n');
    const c = { res };
    clients.add(c);
    res.write('event: snapshot\ndata: ' + JSON.stringify(snapshot()) + '\n\n');
    req.on('close', () => clients.delete(c));
    return;
  }

  if (p === '/api/call' && req.method === 'POST') {
    if (!ha.configured) return send(res, 503, { error: 'Home Assistant n\'est pas configuré' });
    const b = await readBody(req, 65536);
    await callService(b.domain, b.service, b.data);
    return send(res, 200, { ok: true });
  }

  if (p === '/api/history') {
    const id = url.searchParams.get('entity') || '';
    const hours = Math.min(168, Math.max(1, +url.searchParams.get('hours') || 24));
    if (!/^[a-z0-9_]+\.[a-z0-9_]+$/.test(id)) return send(res, 400, { error: 'Entité invalide' });
    const start = new Date(Date.now() - hours * 3600000).toISOString();
    const r = await haFetch('/api/history/period/' + start + '?filter_entity_id=' + id + '&minimal_response&no_attributes');
    if (!r.ok) return send(res, 502, { error: 'Historique indisponible' });
    const data = await r.json();
    let pts = ((data && data[0]) || []).map((s) => [Date.parse(s.last_changed || s.last_updated), parseFloat(s.state)]).filter((x) => isFinite(x[0]) && isFinite(x[1]));
    if (pts.length > 300) { const step = pts.length / 300; pts = Array.from({ length: 300 }, (_, i) => pts[Math.floor(i * step)]).concat([pts[pts.length - 1]]); }
    return send(res, 200, pts);
  }

  let m;
  if ((m = /^\/api\/routines\/([\w-]+)\/run$/.exec(p)) && req.method === 'POST') {
    scheduler.run(m[1]);
    return send(res, 200, { ok: true });
  }

  if ((m = /^\/api\/camera\/(camera\.[a-z0-9_]+)$/.exec(p))) {
    const snap = url.searchParams.has('snap');
    return pipeUpstream(req, res, HA_URL + (snap ? '/api/camera_proxy/' : '/api/camera_proxy_stream/') + m[1], { Authorization: 'Bearer ' + haToken });
  }

  if ((m = /^\/api\/cam\/([\w-]+)$/.exec(p))) {
    const cam = (config.cameras || []).find((c) => c.id === m[1]);
    if (!cam || !/^https?:\/\//.test(cam.url || '')) return send(res, 404, 'Caméra inconnue');
    if (url.searchParams.has('snap') && cam.kind !== 'snapshot') return grabFrame(res, cam.url);
    return pipeUpstream(req, res, cam.url);
  }

  return send(res, 404, { error: 'Route inconnue' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else await serveStatic(req, res, url.pathname);
  } catch (e) {
    log('Erreur', req.method, url.pathname, e.message);
    if (!res.headersSent) send(res, 500, { error: e.message }); else res.end();
  }
});
server.requestTimeout = 0; // les flux vidéo et les événements restent ouverts

server.listen(PORT, () => {
  log('Foyer ' + VERSION + ' écoute sur le port ' + PORT + (haToken ? ' · Home Assistant : ' + HA_URL : ' · simulation'));
  connectHA();
});

process.on('SIGTERM', () => { server.close(); process.exit(0); });
