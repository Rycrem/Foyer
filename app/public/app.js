/* Foyer — interface. Fonctionne avec le serveur Foyer (relié à Home Assistant) ou en simulation. */
(function () {
  'use strict';
  const E = window.Engine;

  /* ------------------------------------------------------------------ utilitaires */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const uid = () => Math.random().toString(36).slice(2, 9);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const nf1 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* indisponible */ } };

  const CLIENT_ID = uid();
  const S = {
    states: {}, registry: {}, cfg: null, backend: null, health: null,
    view: lsGet('foyer.view') || 'home', room: lsGet('foyer.room') || 'all',
    edit: false, sheet: null, banner: null, logs: [], toasts: [], hist: {},
    charts: {}, filter: 'all', search: '', installEvt: null, drag: null, connected: true,
    fed: {}, feedArm: null
  };

  /* ------------------------------------------------------------------ icônes (traits 24 px) */
  const P = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
    sofa: '<path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 18v2M19 18v2"/>',
    bed: '<path d="M3 18V6"/><path d="M3 13h18v5"/><path d="M21 18v-3a3 3 0 0 0-3-3h-7v1"/><circle cx="7" cy="10" r="2"/>',
    washer: '<rect x="4" y="2.5" width="16" height="19" rx="2"/><circle cx="12" cy="13" r="5"/><path d="M8 6h.01M11 6h.01"/>',
    kitchen: '<path d="M7 2v9a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V2"/><path d="M9 13v9"/><path d="M17 2c-2 2-2 6 0 8v12"/>',
    bath: '<path d="M4 12h17v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M6 12V5a2 2 0 0 1 4 0"/><path d="M7 20l-1 2M17 20l1 2"/>',
    office: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    garden: '<path d="M12 22V12"/><path d="M12 12c0-4 3-7 7-7 0 4-3 7-7 7z"/><path d="M12 15c0-3-2-5-5-5 0 3 2 5 5 5z"/>',
    door: '<path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17"/><path d="M3 21h18"/><circle cx="15" cy="12" r="1"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
    thermo: '<path d="M14 14.8V4.5a2 2 0 0 0-4 0v10.3a4 4 0 1 0 4 0z"/><path d="M12 9v8"/>',
    droplet: '<path d="M12 2.7 6.3 9a7 7 0 1 0 11.4 0z"/>',
    droplets: '<path d="M7 16.3c2.2 0 4-1.8 4-4 0-1.2-.6-2.3-1.8-3.3L7 6.5 4.8 9C3.6 10 3 11.1 3 12.3c0 2.2 1.8 4 4 4z"/><path d="M12.6 6.6 15.5 3l2.9 3.6a7 7 0 0 1 2.1 5A5.5 5.5 0 0 1 11 15.5"/>',
    cat: '<path d="M12 5c.7 0 1.3.1 2 .2C15.6 3.3 18.8 2 20.2 2.5c1 .4 0 4.2-.4 5.8.5 1 .8 2.1.8 3.3 0 4.3-3.8 7.4-8.6 7.4S3.4 15.9 3.4 11.6c0-1.2.3-2.3.8-3.3C3.8 6.7 2.8 2.9 3.8 2.5 5.2 2 8.4 3.3 10 5.2c.7-.1 1.3-.2 2-.2z"/><path d="M8 13h.01M16 13h.01"/><path d="M11.2 16.2c.4.4 1.2.4 1.6 0"/>',
    plug: '<path d="M9 2v6M15 2v6"/><path d="M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v4"/>',
    video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3.5v11L16 14"/>',
    fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 1-7 4-7 2 0 3 2 2 4-1 1.6-3 3-6 3z"/><path d="M14 12c4 0 7 1 7 4 0 2-2 3-4 2-1.6-1-3-3-3-6z"/><path d="M12 14c0 4-1 7-4 7-2 0-3-2-2-4 1-1.6 3-3 6-3z"/><path d="M10 12c-4 0-7-1-7-4 0-2 2-3 4-2 1.6 1 3 3 3 6z"/>',
    blinds: '<path d="M3 3h18"/><path d="M5 3v14h14V3"/><path d="M5 7h14M5 11h14M5 15h14"/><path d="M12 17v4"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    tv: '<rect x="2" y="5" width="20" height="13" rx="2"/><path d="m8 2 4 3 4-3M7 21h10"/>',
    speaker: '<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="14" r="4"/><path d="M12 6h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    gauge: '<path d="M12 14 15.5 9"/><path d="M3.3 17a9 9 0 1 1 17.4 0"/><path d="M3.3 17h17.4"/>',
    power: '<path d="M12 2v9"/><path d="M6.4 6.4a8 8 0 1 0 11.2 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    pencil: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    left: '<path d="m15 18-6-6 6-6"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    up: '<path d="m18 15-6-6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/>',
    zap: '<path d="M4 4h6v6H4zM14 14h6v6h-6z"/><path d="M10 7h4a3 3 0 0 1 3 3v4"/><path d="m15 12 2 2 2-2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    bowl: '<path d="M3 12h18a9 7 0 0 1-18 0z"/><path d="M8 9c.5-.8 1.5-1 2-.5M13 8.5c.5-.8 1.5-1 2-.5M10.5 5.5c.5-.8 1.5-1 2-.5"/>',
    sparkles: '<path d="M12 3 13.9 8.1 19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    bin: '<path d="M3 7h18l-2 13H5z"/><path d="M8 7V4h8v3"/>',
    scale: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 9a5 5 0 0 1 8 0l-2.5 2.5"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    battery: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2"/><path d="M5 10v4M8 10v4"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    upload: '<path d="M12 21V9M7 14l5-5 5 5"/><path d="M5 3h14"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    move: '<path d="M5 9 2 12l3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
    resize: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>',
    wifi: '<path d="M5 12.6a10 10 0 0 1 14 0M8.5 16.1a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 20 0"/><path d="M12 20h.01"/>',
    warn: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
    expand: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
    flame: '<path d="M12 22c4 0 7-2.8 7-6.8 0-3.2-2-5.7-3.6-7.4-.4 1.9-1.4 3.2-2.6 3.8.3-3.4-1.2-6.6-4.3-9.1-.3 3.5-2.2 5.6-3.7 7.6C3.6 11.8 5 13.5 5 15.2 5 19.2 8 22 12 22z"/><path d="M12 22c-1.7 0-3-1.3-3-3 0-1.8 1.4-2.8 2.2-4 .9 1 1 2 .8 2.9.9-.3 1.6-1 2-2 .6.9 1 1.9 1 3.1 0 1.7-1.3 3-3 3z"/>',
    shield: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10z"/>',
    shieldoff: '<path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10z"/><path d="m9 12 6 0"/>',
    aperture: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
    rec: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4" fill="currentColor"/>'
  };
  const ICON_CHOICES = ['flame', 'shield', 'bulb', 'plug', 'droplets', 'droplet', 'thermo', 'cat', 'fan', 'video', 'blinds', 'lock', 'tv', 'speaker', 'door', 'bolt', 'gauge', 'sun', 'moon', 'bell', 'sparkles', 'home', 'sofa', 'bed', 'washer', 'kitchen', 'bath', 'office', 'garden', 'layers', 'activity', 'scale', 'bin', 'battery', 'clock', 'wifi'];
  const ROOM_ICONS = ['sofa', 'bed', 'kitchen', 'bath', 'washer', 'office', 'garden', 'door', 'home', 'cat', 'tv'];
  const ic = (name, cls) => '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[name] || P.gauge) + '</svg>';

  /* ------------------------------------------------------------------ connexion au serveur */
  async function api(method, url, body) {
    const r = await fetch(url, {
      method, credentials: 'same-origin',
      headers: Object.assign({ 'X-Foyer-Client': CLIENT_ID }, body ? { 'Content-Type': 'application/json' } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    if (r.status === 401) { renderLogin(); throw new Error('Session expirée'); }
    if (!r.ok) { let m = r.statusText; try { m = (await r.json()).error || m; } catch (e) { /* */ } throw new Error(m); }
    const ct = r.headers.get('content-type') || '';
    return ct.includes('json') ? r.json() : r.text();
  }

  class HABackend {
    constructor(health) { this.mode = 'ha'; this.health = health; }
    loadConfig() { return api('GET', '/api/config'); }
    saveConfig(cfg) { return api('PUT', '/api/config', cfg); }
    start(h) {
      const open = () => {
        const es = new EventSource('/api/events');
        es.addEventListener('snapshot', (e) => { const d = JSON.parse(e.data); S.logs = d.log || []; h.onSnapshot(d.states, d.registry || {}, d.ha); });
        es.addEventListener('state', (e) => { const d = JSON.parse(e.data); h.onState(d.entity_id, d.new_state); });
        es.addEventListener('log', (e) => h.onLog(JSON.parse(e.data)));
        es.addEventListener('toast', (e) => { const d = JSON.parse(e.data); h.onToast(d.message, d.title); });
        es.addEventListener('ha', (e) => h.onHA(JSON.parse(e.data)));
        es.addEventListener('config', (e) => { const d = JSON.parse(e.data || '{}'); if (d.from !== CLIENT_ID && h.onRemoteConfig) h.onRemoteConfig(); });
        es.onopen = () => h.onConn(true);
        es.onerror = () => { h.onConn(false); if (es.readyState === 2) setTimeout(open, 4000); };
      };
      open();
    }
    call(domain, service, data) { return api('POST', '/api/call', { domain, service, data }); }
    history(id, hours) { return api('GET', '/api/history?entity=' + encodeURIComponent(id) + '&hours=' + (hours || 24)); }
    runRoutine(id) { return api('POST', '/api/routines/' + encodeURIComponent(id) + '/run'); }
    logs() { return S.logs; }
    // Les miniatures sont des images rafraîchies : un flux vidéo continu par caméra saturerait
    // les connexions du navigateur (6 par serveur) et bloquerait le reste de l'application.
    // Le direct (flux continu) n'est ouvert que dans la vue plein écran.
    cameraHTML(target, cls, live) {
      const still = (base, every) => '<img class="' + cls + '" alt="" data-refresh="' + every + '" data-base="' + base + '" src="' + base + '&t=' + Date.now() + '">';
      if (target.startsWith('cam:')) {
        const cam = camById(target.slice(4));
        if (!cam) return '';
        const base = '/api/cam/' + cam.id + '?snap=1';
        if (cam.kind === 'snapshot') return still(base, cam.refresh || 5);
        return live ? '<img class="' + cls + '" alt="" data-keep="live-' + target + '" src="/api/cam/' + cam.id + '?live=1">' : still(base, 3);
      }
      const base = '/api/camera/' + encodeURIComponent(target) + '?snap=1';
      if (isBlinkCam(target)) return still(base, 10);
      return live ? '<img class="' + cls + '" alt="" data-keep="live-' + target + '" src="/api/camera/' + encodeURIComponent(target) + '?live=1">' : still(base, 3);
    }
  }

  /* ------------------------------------------------------------------ modèle */
  function normalize(cfg) {
    cfg = cfg && typeof cfg === 'object' ? cfg : {};
    cfg.version = 1;
    cfg.rooms = Array.isArray(cfg.rooms) && cfg.rooms.length ? cfg.rooms : [{ id: 'salon', name: 'Salon', icon: 'sofa' }];
    cfg.cards = cfg.cards || {};
    cfg.rooms.forEach((r) => { cfg.cards[r.id] = cfg.cards[r.id] || []; });
    ['names', 'icons', 'settings'].forEach((k) => { cfg[k] = cfg[k] || {}; });
    ['groups', 'routines', 'cameras', 'hidden', 'thermostats'].forEach((k) => { cfg[k] = Array.isArray(cfg[k]) ? cfg[k] : []; });
    cfg.settings.theme = cfg.settings.theme || 'auto';
    // Chauffage commun : créé au premier lancement à partir du premier thermostat programmé.
    if (!cfg.heating || typeof cfg.heating !== 'object') {
      cfg._migrated = true;
      const first = cfg.thermostats.find((t) => (t.slots || []).length);
      let program = null;
      if (first) {
        const pick = (days) => first.slots.filter((x) => !x.days || !x.days.length || days.some((d) => x.days.includes(d)))
          .map((x) => ({ at: x.at, target: +x.target })).sort((a, b) => a.at.localeCompare(b.at));
        program = { week: pick([1, 2, 3, 4, 5]), weekend: pick([0, 6]) };
      }
      if (!program || !program.week.length || !program.weekend.length) program = DEFAULT_PROGRAM();
      cfg.heating = { on: true, mode: 'auto', manualTarget: 19, program };
      const same = (t) => first && t === first;
      cfg.thermostats.forEach((t) => { if (t.followHouse == null) { t.followHouse = !!same(t) || !(t.slots || []).length; t.offset = 0; } });
    }
    const hp = cfg.heating.program = cfg.heating.program || DEFAULT_PROGRAM();
    ['week', 'weekend'].forEach((k) => { if (!Array.isArray(hp[k]) || !hp[k].length) hp[k] = DEFAULT_PROGRAM()[k]; });
    return cfg;
  }

  let saveTimer = null;
  function saveCfg() {
    if (S.cfg) delete S.cfg._migrated;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      Promise.resolve(S.backend.saveConfig(S.cfg)).catch((e) => toast('Enregistrement impossible : ' + e.message, 'Erreur'));
    }, 350);
  }

  const groupById = (id) => S.cfg.groups.find((g) => g.id === id);
  const camById = (id) => S.cfg.cameras.find((c) => c.id === id);
  const st = (id) => S.states[id];
  const domain = (id) => id.startsWith('group:') ? 'group' : id.startsWith('cam:') ? 'camera' : id.startsWith('thermo:') ? 'thermo' : E.domainOf(id);
  const thermoById = (id) => (S.cfg.thermostats || []).find((t) => t.id === id);
  const attrs = (id) => (st(id) || {}).attributes || {};

  function nameOf(id) {
    if (!id) return '';
    if (id.startsWith('group:')) { const g = groupById(id.slice(6)); return g ? g.name : 'Groupe supprimé'; }
    if (id.startsWith('cam:')) { const c = camById(id.slice(4)); return c ? c.name : 'Caméra supprimée'; }
    if (id.startsWith('thermo:')) { const t = thermoById(id.slice(7)); return t ? 'Thermostat ' + t.name : 'Thermostat supprimé'; }
    return S.cfg.names[id] || attrs(id).friendly_name || id;
  }

  function iconOf(id) {
    if (S.cfg.icons[id]) return S.cfg.icons[id];
    if (id.startsWith('group:')) { const g = groupById(id.slice(6)); return (g && g.icon) || 'layers'; }
    if (id.startsWith('cam:')) return 'video';
    if (id.startsWith('thermo:')) return 'flame';
    const d = domain(id), a = attrs(id), dc = a.device_class;
    if (isFeeder(id)) return 'bowl';
    if (a.icon_hint === 'litter' || /liti[eè]re|litter/.test(id) && d === 'sensor' && !a.unit_of_measurement) return 'cat';
    if (/bac|bin/.test(id) && d === 'sensor') return 'bin';
    if (/nettoy|clean/.test(id) && d === 'button') return 'sparkles';
    if (/passage|visit/.test(id)) return 'cat';
    if (d === 'switch' && /detect|motion|mouvement/.test(id)) return 'activity';
    if (d === 'switch' && /auto|clean|nettoy/.test(id)) return 'sparkles';
    const byDomain = { light: 'bulb', switch: 'plug', humidifier: 'droplets', camera: 'video', cover: 'blinds', lock: 'lock', fan: 'fan',
      media_player: 'speaker', climate: 'thermo', alarm_control_panel: 'shield', button: 'sparkles', scene: 'sparkles', script: 'play', vacuum: 'sparkles', input_boolean: 'power' };
    if (isHeating(id)) return 'flame';
    if (d === 'sensor' || d === 'binary_sensor') {
      const byClass = { temperature: 'thermo', humidity: 'droplet', power: 'bolt', energy: 'bolt', weight: 'scale', battery: 'battery',
        door: 'door', window: 'blinds', motion: 'activity', occupancy: 'activity', moisture: 'droplet', illuminance: 'sun', connectivity: 'wifi' };
      return byClass[dc] || 'gauge';
    }
    return byDomain[d] || 'gauge';
  }

  const ON_STATES = ['on', 'open', 'opening', 'unlocked', 'playing', 'heat', 'cool', 'heat_cool', 'auto', 'dry', 'cleaning', 'streaming', 'home',
    'armed_away', 'armed_home', 'armed_night', 'armed_vacation', 'armed_custom_bypass', 'arming', 'triggered'];
  function isOn(id) {
    if (id.startsWith('thermo:')) return thermoInfo(id.slice(7)).heating;
    if (id.startsWith('group:')) { const g = groupById(id.slice(6)); return !!g && g.members.some((m) => isOn(m)); }
    const s = st(id);
    if (!s) return false;
    const d = domain(id);
    if (d === 'sensor' || d === 'camera' || d === 'button') return false;
    // Radiateur piloté par une liste de modes : il chauffe sauf en arrêt ou hors-gel.
    if (/select$/.test(d) && isHeating(id)) return !['off', 'frost_protection', 'away', 'hors_gel', 'frost'].includes(String(s.state).toLowerCase());
    return ON_STATES.includes(s.state);
  }

  const canToggle = (id) => {
    const d = domain(id);
    if (d === 'group') return true;
    return E.TOGGLE_DOMAINS.includes(d) || d === 'cover' || d === 'lock' || d === 'alarm_control_panel';
  };

  function numberOf(id) { const v = parseFloat((st(id) || {}).state); return isFinite(v) ? v : null; }

  function fmtNum(id) {
    const v = numberOf(id);
    if (v === null) return null;
    const unit = attrs(id).unit_of_measurement || '';
    return { v: nf1.format(v), unit };
  }

  function ago(iso) {
    const t = Date.parse(iso);
    if (!isFinite(t)) return 'jamais';
    const s = Math.max(0, (Date.now() - t) / 1000);
    if (s < 60) return 'à l\'instant';
    if (s < 3600) return 'il y a ' + Math.round(s / 60) + ' min';
    if (s < 86400) return 'il y a ' + Math.round(s / 3600) + ' h';
    return 'il y a ' + Math.round(s / 86400) + ' j';
  }

  function fmtState(id) {
    if (id.startsWith('group:')) {
      const g = groupById(id.slice(6));
      if (!g) return '';
      const n = g.members.filter(isOn).length;
      return n === 0 ? 'Tout est éteint' : n === g.members.length ? 'Tout est allumé' : n + ' sur ' + g.members.length + ' allumés';
    }
    if (id.startsWith('cam:')) return 'Flux externe';
    if (id.startsWith('thermo:')) return thermoInfo(id.slice(7)).label;
    const s = st(id);
    if (!s) return 'Introuvable';
    const d = domain(id), a = s.attributes || {};
    if (s.state === 'unavailable') return 'Indisponible';
    if (d === 'light') return s.state === 'on' ? 'Allumée · ' + Math.round((a.brightness || 255) / 2.55) + ' %' : 'Éteinte';
    if (d === 'humidifier') return s.state === 'on' ? 'En marche · cible ' + a.humidity + ' %' : 'À l\'arrêt';
    if (d === 'switch' || d === 'fan' || d === 'input_boolean') return s.state === 'on' ? 'Allumé' : 'Éteint';
    if (d === 'cover') return s.state === 'open' ? 'Ouvert' + (a.current_position != null && a.current_position < 100 ? ' · ' + a.current_position + ' %' : '') : s.state === 'closed' ? 'Fermé' : s.state;
    if (d === 'lock') return s.state === 'locked' ? 'Verrouillé' : 'Déverrouillé';
    if (d === 'alarm_control_panel') return ALARM_LABELS[s.state] || s.state;
    if (d === 'climate') {
      const parts = [s.state === 'off' ? 'Arrêt' : a.preset_mode && a.preset_mode !== 'none' ? modeLabel(a.preset_mode) : modeLabel(s.state)];
      if (a.current_temperature != null) parts.push(nf1.format(a.current_temperature) + ' °C');
      else if (a.temperature != null && s.state !== 'off') parts.push('cible ' + nf1.format(a.temperature) + ' °C');
      return parts.join(' · ');
    }
    if (d === 'select' || d === 'input_select') return modeLabel(s.state);
    if (d === 'camera') return isBlinkCam(id) ? 'Image à la demande' : 'En direct';
    if (d === 'button' || d === 'input_button') return isFinite(Date.parse(s.state)) ? 'Utilisé ' + ago(s.state) : 'Jamais utilisé';
    if (d === 'number' || d === 'input_number') {
      if (isFeeder(id)) return feederStatus(id);
      const n = fmtNum(id); return n ? n.v + (n.unit ? ' ' + n.unit : '') : s.state;
    }
    if (d === 'binary_sensor') {
      const on = s.state === 'on';
      const map = { door: ['Ouverte', 'Fermée'], window: ['Ouverte', 'Fermée'], motion: ['Mouvement', 'Calme'], occupancy: ['Occupé', 'Libre'], moisture: ['Fuite !', 'Sec'], battery: ['Batterie faible', 'Batterie OK'] };
      const m = map[a.device_class] || ['Actif', 'Inactif'];
      return on ? m[0] : m[1];
    }
    const n = fmtNum(id);
    if (n) return n.v + (n.unit ? ' ' + n.unit : '');
    return s.state;
  }

  function lightColor(id) {
    const a = attrs(id);
    if (domain(id) !== 'light' || !isOn(id)) return null;
    const rgb = a.rgb_color || [255, 196, 128];
    return 'rgb(' + rgb.join(',') + ')';
  }

  function allEntities() {
    return Object.keys(S.states).filter((id) => !id.startsWith('sun.') && !id.startsWith('zone.') && !id.startsWith('person.') && !id.startsWith('update.') && !id.startsWith('persistent_notification.'))
      .sort((a, b) => nameOf(a).localeCompare(nameOf(b), 'fr'));
  }

  const platformOf = (id) => (S.registry[id] || {}).platform || attrs(id)._platform || '';
  const actionsFor = (id) => E.actionsFor(id, platformOf(id), attrs(id).friendly_name);
  const isFeeder = (id) => !!id && !id.includes(':') && E.isFeeder(id, attrs(id).friendly_name);

  /* Distributeur de croquettes : portions à servir et entités voisines (niveau, alerte, batterie). */
  function siblingsOf(id) {
    const reg = S.registry[id] || {};
    if (reg.device_id) return Object.keys(S.states).filter((x) => x !== id && (S.registry[x] || {}).device_id === reg.device_id);
    // Sans registre (simulation) : même préfixe d'identifiant.
    const base = id.split('.')[1].split('_').slice(0, 2).join('_');
    return Object.keys(S.states).filter((x) => x !== id && x.split('.')[1].startsWith(base));
  }
  const FAULT_OK = ['0', 'none', 'ok', 'off', 'normal', 'false', 'no_fault', 'unknown', ''];
  function feederInfo(id) {
    const a = attrs(id), sib = siblingsOf(id);
    const min = Math.max(1, Math.ceil(+a.min || 1)), max = Math.max(min, Math.floor(+a.max || 12));
    const fault = sib.find((x) => /fault|error|erreur|defaut|défaut|alarm|bourr|jam|stuck/i.test(x) && /^(sensor|binary_sensor)$/.test(domain(x)) &&
      !FAULT_OK.includes(String((st(x) || {}).state).toLowerCase()));
    const level = sib.find((x) => /food|level|niveau|stock|grain|croquette|reserve|réserve|remain/i.test(x) && /^(sensor|binary_sensor)$/.test(domain(x)) && !/report|record|histor/i.test(x));
    const battery = sib.find((x) => /^sensor\./.test(x) && (attrs(x).device_class === 'battery' || /batter/i.test(x)));
    const report = sib.find((x) => /report|last|dernier|record/i.test(x) && /^sensor\./.test(x));
    return { min, max, fault, level, battery, report, sib };
  }
  function feederStatus(id) {
    const s = st(id);
    if (!s || s.state === 'unavailable') return 'Indisponible';
    const f = feederInfo(id);
    if (f.fault) return 'Alerte : ' + fmtState(f.fault);
    const parts = [];
    if (f.level) parts.push('Réserve : ' + fmtState(f.level));
    const served = S.fed[id];
    if (served && Date.now() - served.t < 36 * 3600000) parts.push(served.n + ' portion' + (served.n > 1 ? 's' : '') + ' servie' + (served.n > 1 ? 's' : '') + ' ' + ago(new Date(served.t).toISOString()));
    else if (f.report && numberOf(f.report) !== null) parts.push('Dernier repas : ' + fmtState(f.report) + ' portion' + (numberOf(f.report) > 1 ? 's' : ''));
    return parts.join(' · ') || 'Prêt à servir';
  }
  const feedPortions = (id, card) => {
    const f = feederInfo(id);
    const v = (card && +card.portions) || +(S.cfg.feeders || {})[id] || 1;
    return Math.min(f.max, Math.max(f.min, v));
  };
  function feederControlsHTML(id, card, big) {
    const f = feederInfo(id), n = feedPortions(id, card), off = !st(id) || st(id).state === 'unavailable';
    const armed = S.feedArm && S.feedArm.id === id && Date.now() - S.feedArm.t < 4000;
    const cid = card ? card.id : '';
    return '<div class="feed' + (big ? ' feed-big' : '') + '" data-act="noop">' +
      '<div class="feed-step"><button class="thermo-step" data-act="feed-step" data-id="' + esc(id) + '" data-cid="' + cid + '" data-dir="-1" aria-label="Moins de portions"' + (n <= f.min ? ' disabled' : '') + '>−</button>' +
      '<span class="feed-n"><b>' + n + '</b><small>portion' + (n > 1 ? 's' : '') + '</small></span>' +
      '<button class="thermo-step" data-act="feed-step" data-id="' + esc(id) + '" data-cid="' + cid + '" data-dir="1" aria-label="Plus de portions"' + (n >= f.max ? ' disabled' : '') + '>+</button></div>' +
      '<button class="btn ' + (armed ? 'btn-danger' : 'btn-accent') + ' feed-go" data-act="feed-go" data-id="' + esc(id) + '" data-cid="' + cid + '"' + (off ? ' disabled' : '') + '>' +
      ic('bowl') + (armed ? 'Confirmer : servir ' + n : 'Servir') + '</button></div>';
  }
  const isBlinkCam = (id) => domain(id) === 'camera' && platformOf(id) === 'blink';
  const ALARM_LABELS = { disarmed: 'Désarmée', armed_away: 'Armée · absent', armed_home: 'Armée · présent', armed_night: 'Armée · nuit',
    armed_vacation: 'Armée · vacances', arming: 'Armement…', disarming: 'Désarmement…', pending: 'En attente', triggered: 'Déclenchée !' };

  /* Modes : préréglages d'un thermostat (fil pilote, Heatzy…) ou options d'une liste (select). */
  const MODE_LABELS = { comfort: 'Confort', confort: 'Confort', eco: 'Éco', away: 'Hors-gel', frost_protection: 'Hors-gel', frost: 'Hors-gel', hors_gel: 'Hors-gel',
    off: 'Arrêt', none: 'Aucun', 'comfort-1': 'Confort -1', 'comfort_-1': 'Confort -1', comfort_1: 'Confort -1', 'comfort-2': 'Confort -2', 'comfort_-2': 'Confort -2', comfort_2: 'Confort -2',
    boost: 'Boost', home: 'Présent', sleep: 'Nuit', activity: 'Activité', heat: 'Chauffe', auto: 'Auto', cool: 'Froid', dry: 'Déshumidification', fan_only: 'Ventilation', heat_cool: 'Auto' };
  const modeLabel = (m) => MODE_LABELS[String(m).toLowerCase()] || (String(m).charAt(0).toUpperCase() + String(m).slice(1)).replace(/_/g, ' ');
  function modeInfo(id) {
    const d = domain(id), a = attrs(id), s = st(id);
    if (!s) return null;
    if (d === 'climate' && Array.isArray(a.preset_modes) && a.preset_modes.length) return { action: 'preset', options: a.preset_modes, current: s.state === 'off' ? null : a.preset_mode };
    if (d === 'climate' && Array.isArray(a.hvac_modes) && a.hvac_modes.length > 1) return { action: 'hvac', options: a.hvac_modes, current: s.state };
    if ((d === 'select' || d === 'input_select') && Array.isArray(a.options)) return { action: 'select_option', options: a.options, current: s.state };
    return null;
  }
  const isHeating = (id) => domain(id) === 'climate' || (/(select)$/.test(domain(id)) && /pilot|pilote|chauff|heat|radiat/.test(id));
  function modeButtons(id, cls) {
    const m = modeInfo(id);
    if (!m) return '';
    const chip = cls === 'chip';
    return '<div class="' + (chip ? 'chips' : 'seg wrap') + ' mode-btns">' + m.options.map((o) =>
      '<button class="' + (chip ? 'chip chip-act' : 'seg-btn') + (String(o) === String(m.current) ? (chip ? ' is-on' : ' is-active') : '') + '" data-act="mode-set" data-id="' + esc(id) + '" data-mode="' + m.action + '" data-val="' + esc(o) + '">' + esc(modeLabel(o)) + '</button>').join('') + '</div>';
  }

  function roomOf(target) {
    for (const r of S.cfg.rooms) if ((S.cfg.cards[r.id] || []).some((c) => c.target === target)) return r.id;
    return '';
  }

  const platformLabel = (id) => {
    const p = platformOf(id);
    const map = { blink: 'Blink', heatzy: 'Heatzy', mqtt: 'Zigbee2MQTT', zha: 'Zigbee', netatmo: 'Netatmo', tuya: 'Tuya', tuya_local: 'Tuya local', localtuya: 'Tuya local', tplink: 'Tapo / Kasa', tapo: 'Tapo', petkit: 'Petkit', litterrobot: 'Litter-Robot', hue: 'Hue', xiaomi_miot: 'Xiaomi', shelly: 'Shelly', generic: 'Caméra', onvif: 'ONVIF' };
    return p ? (map[p] || p) : '';
  };

  /* ------------------------------------------------------------------ actions sur les appareils */
  async function doAction(target, action, value) {
    const ids = E.resolveTargets(target, S.cfg);
    try {
      await Promise.all(ids.map((id) => {
        let act = action;
        if (act === 'brightness' && domain(id) !== 'light') act = Number(value) > 0 ? 'turn_on' : 'turn_off';
        const c = E.serviceCall(id, act, value);
        return c ? S.backend.call(c.domain, c.service, c.data) : null;
      }));
      return true;
    } catch (e) { toast('Commande refusée : ' + e.message, 'Erreur'); return false; }
  }

  function toggle(target) {
    if (target.startsWith('group:')) return doAction(target, isOn(target) ? 'turn_off' : 'turn_on');
    const d = domain(target);
    if (d === 'cover') return doAction(target, st(target) && st(target).state === 'open' ? 'close' : 'open');
    if (d === 'lock') return doAction(target, st(target) && st(target).state === 'locked' ? 'unlock' : 'lock');
    if (d === 'alarm_control_panel') return doAction(target, isOn(target) ? 'disarm' : 'arm_away');
    return doAction(target, 'toggle');
  }

  /* ------------------------------------------------------------------ graphiques */
  function getHist(id, hours) {
    const key = id + ':' + (hours || 24);
    const c = S.hist[key];
    if (c && Date.now() - c.t < (S.backend.mode === 'sim' ? 5000 : 120000)) return c.pts;
    if (!c || !c.loading) {
      S.hist[key] = { t: c ? c.t : 0, pts: c ? c.pts : null, loading: true };
      Promise.resolve(S.backend.history(id, hours || 24)).then((pts) => {
        S.hist[key] = { t: Date.now(), pts: Array.isArray(pts) ? pts : [] };
        scheduleRender();
      }).catch(() => { S.hist[key] = { t: Date.now(), pts: [] }; });
    }
    return c ? c.pts : null;
  }

  function chartSVG(pts, opt) {
    opt = opt || {};
    const W = opt.w || 300, H = opt.h || 60, pad = opt.full ? 26 : 2;
    if (!pts || pts.length < 2) return '<div class="chart-empty">' + (pts ? 'Pas encore d\'historique' : 'Chargement…') + '</div>';
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    let min = Math.min.apply(null, ys), max = Math.max.apply(null, ys);
    if (max - min < 0.5) { min -= 0.5; max += 0.5; }
    const x0 = xs[0], x1 = xs[xs.length - 1];
    const L = opt.full ? 40 : pad, R = W - pad, T = pad, B = H - (opt.full ? 22 : pad);
    const X = (x) => L + (x - x0) / (x1 - x0 || 1) * (R - L);
    const Y = (y) => B - (y - min) / (max - min) * (B - T);
    const line = pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
    const area = line + ' L' + X(x1).toFixed(1) + ' ' + B + ' L' + X(x0).toFixed(1) + ' ' + B + ' Z';
    const last = pts[pts.length - 1];
    let grid = '';
    if (opt.full) {
      [min, (min + max) / 2, max].forEach((v) => {
        grid += '<line x1="' + L + '" x2="' + R + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" class="grid"/>' +
          '<text x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end" class="axis">' + nf1.format(v) + '</text>';
      });
      const hrs = Math.round((x1 - x0) / 3600000);
      grid += '<text x="' + L + '" y="' + (H - 4) + '" class="axis">il y a ' + hrs + ' h</text>' +
        '<text x="' + R + '" y="' + (H - 4) + '" text-anchor="end" class="axis">maintenant</text>';
    }
    // Position de chaque mesure (en fraction du dessin), pour la lecture au doigt.
    S.charts[opt.key] = { pts, unit: opt.unit, at: pts.map((p) => [X(p[0]) / W, Y(p[1]) / H]) };
    return '<div class="chart-wrap" data-chart="' + esc(opt.key) + '"><svg class="chart ' + (opt.cls || '') + '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Historique">' +
      grid + '<path d="' + area + '" class="area"/><path d="' + line + '" class="line" vector-effect="non-scaling-stroke"/>' +
      (opt.full ? '<circle cx="' + X(last[0]).toFixed(1) + '" cy="' + Y(last[1]).toFixed(1) + '" r="4" class="dot"/>' : '') + '</svg></div>';
  }

  /* ------------------------------------------------------------------ rendu : tuiles */
  function extrasHTML(card) {
    if (!card.extras || !card.extras.length) return '';
    return '<div class="chips">' + card.extras.filter((x) => st(x)).map((x) => {
      const d = domain(x);
      if (d === 'button' || d === 'input_button') {
        return '<button class="chip chip-act" data-act="press" data-id="' + esc(x) + '">' + ic(iconOf(x)) + esc(nameOf(x)) + '</button>';
      }
      if (canToggle(x)) {
        return '<button class="chip chip-act ' + (isOn(x) ? 'is-on' : '') + '" data-act="toggle" data-id="' + esc(x) + '">' + ic(iconOf(x)) + esc(nameOf(x)) + '</button>';
      }
      return '<span class="chip" title="' + esc(nameOf(x)) + '">' + ic(iconOf(x)) + '<b>' + esc(fmtState(x)) + '</b></span>';
    }).join('') + '</div>';
  }

  function alarmButtons(id, cls) {
    const s = (st(id) || {}).state, f = attrs(id).supported_features || 0;
    const opts = [['arm_away', 'Armer', 'shield']];
    if ((f & 1) && platformOf(id) !== 'blink') opts.push(['arm_home', 'Présent', 'home']);
    if ((f & 4) && platformOf(id) !== 'blink') opts.push(['arm_night', 'Nuit', 'moon']);
    opts.push(['disarm', 'Désarmer', 'shieldoff']);
    const active = { arm_away: 'armed_away', arm_home: 'armed_home', arm_night: 'armed_night', disarm: 'disarmed' };
    return '<div class="' + (cls === 'chip' ? 'chips' : 'row-btns') + ' alarm-btns">' + opts.map((o) =>
      '<button class="' + (cls === 'chip' ? 'chip chip-act' : 'btn') + (active[o[0]] === s ? ' is-on' + (cls === 'chip' ? '' : ' btn-accent') : '') + '" data-act="alarm" data-id="' + esc(id) + '" data-val="' + o[0] + '">' + ic(o[2]) + o[1] + '</button>').join('') + '</div>';
  }

  // Luminosité d'une lumière, ou moyenne des lumières allumées d'un groupe.
  function dimmable(id) {
    const lights = E.resolveTargets(id, S.cfg).filter((x) => domain(x) === 'light' && st(x));
    if (!lights.length) return null;
    const lit = lights.filter((x) => st(x).state === 'on');
    const pct = lit.length ? Math.round(lit.reduce((a, x) => a + (attrs(x).brightness || 255) / 2.55, 0) / lit.length) : 0;
    return { pct, on: lit.length > 0 };
  }
  function brightnessSlider(id, cid) {
    const dim = dimmable(id), key = 't' + cid;
    return '<div class="tile-slider" data-act="noop">' + ic('sun', 'dim-ico') +
      '<input type="range" min="0" max="100" step="1" value="' + dim.pct + '" style="--pct:' + dim.pct + '%" aria-label="Luminosité de ' + esc(nameOf(id)) + '"' +
      ' data-act="noop" data-range="' + key + '" data-unit="%" data-id="' + esc(id) + '" data-action="brightness">' +
      '<output id="out-' + key + '">' + (dim.on ? dim.pct + ' %' : 'Éteinte') + '</output></div>';
  }

  /* ------------------------------------------------------------------ thermostats */
  const fmtDeg = (v) => (v == null || !isFinite(v)) ? '–' : nf1.format(Math.round(v * 10) / 10);
  const hhmmOf = (ms) => new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const dayLabel = (ms) => {
    const d = new Date(ms), now = new Date();
    const tomorrow = new Date(now); tomorrow.setDate(now.getDate() + 1);
    if (d.toDateString() === now.toDateString()) return '';
    if (d.toDateString() === tomorrow.toDateString()) return 'demain ';
    if (ms - Date.now() > 30 * 86400000) return '';
    return d.toLocaleDateString('fr-FR', { weekday: 'long' }) + ' ';
  };
  const untilLabel = (ms) => ms - Date.now() > 30 * 86400000 ? 'jusqu\'à nouvel ordre' : 'jusqu\'à ' + dayLabel(ms) + hhmmOf(ms);
  const clampT = (v) => Math.min(28, Math.max(7, Math.round(v * 2) / 2));
  const tsched = (t) => E.thermoSchedule(t, new Date(), S.cfg);
  const followers = () => S.cfg.thermostats.filter((t) => t.followHouse);
  const OFF_SOURCES = ['off', 'frost', 'disabled', 'houseoff'];

  function thermoInfo(tid) {
    const t = thermoById(tid);
    if (!t) return { label: 'Supprimé', heating: false };
    const sch = tsched(t);
    const s = st(t.sensor);
    const temp = s ? parseFloat(s.state) : NaN;
    const heaters = (t.heaters || []).filter((h) => st(h));
    const active = !OFF_SOURCES.includes(sch.source);
    const heating = heaters.some((h) => E.heaterIsHeating(h, S.states)) && (active || (isFinite(temp) && temp < E.FROST + 1));
    let label;
    if (sch.source === 'disabled') label = 'Éteint';
    else if (sch.source === 'houseoff') label = 'Chauffage de la maison coupé';
    else if (sch.source === 'off' || sch.source === 'frost') label = 'Hors-gel';
    else if (!isFinite(temp)) label = 'Thermomètre indisponible';
    else {
      const h = +t.hysteresis || 0.3;
      label = (heating ? 'Chauffe' : temp >= sch.target - h ? 'Température atteinte' : 'Démarrage de la chauffe…') + ' · cible ' + fmtDeg(sch.target) + ' °C';
    }
    let sub = '';
    if (sch.source === 'override') sub = 'Réglage de la pièce ' + untilLabel(sch.until);
    else if (sch.source === 'houseoverride') sub = 'Réglage de la maison ' + untilLabel(sch.until);
    else if (sch.source === 'slot' && sch.next) sub = (sch.house ? 'Programme maison · ' : '') + fmtDeg(sch.next.target) + ' °C à ' + dayLabel(sch.next.t) + hhmmOf(sch.next.t);
    else if (sch.source === 'manual') sub = sch.house ? 'Consigne fixe de la maison' : 'Température fixe';
    else if (sch.source === 'off' || sch.source === 'frost') sub = 'Radiateurs en hors-gel';
    else if (sch.source === 'disabled' || sch.source === 'houseoff') sub = 'Radiateurs coupés, relancés sous ' + E.FROST + ' °C';
    return { t, sch, temp, heating, active, label, sub, heaters };
  }
  const THERMO_MODES = [['auto', 'Programme'], ['manual', 'Fixe'], ['off', 'Hors-gel']];
  const HOUSE_MODES = [['auto', 'Programme'], ['manual', 'Fixe'], ['frost', 'Hors-gel']];

  /* Jauge arrondie : arc de 270° de 7 à 28 °C. */
  const G_ARC = 'M 43.43 156.57 A 80 80 0 1 1 156.57 156.57';
  const G_LEN = 377;
  function gaugePt(v) {
    const f = Math.max(0, Math.min(1, (v - 7) / 21)), a = (135 + 270 * f) * Math.PI / 180;
    return { f, x: (100 + 80 * Math.cos(a)).toFixed(1), y: (100 + 80 * Math.sin(a)).toFixed(1), dash: (f * G_LEN).toFixed(1) };
  }
  function gaugeHTML(o) {
    // o: key, value, cur, on, heating, state, name, foot
    const p = gaugePt(o.value);
    let svg = '<svg viewBox="0 0 200 200" aria-hidden="true"><path class="g-track" d="' + G_ARC + '"/>';
    if (o.on) {
      svg += '<path class="g-val" d="' + G_ARC + '" style="stroke-dasharray:' + p.dash + ' 400"/>';
      if (o.cur != null && isFinite(o.cur)) { const c = gaugePt(o.cur); svg += '<circle class="g-cur" cx="' + c.x + '" cy="' + c.y + '" r="3.6"/>'; }
      svg += '<circle class="g-halo" cx="' + p.x + '" cy="' + p.y + '" r="22"/><circle class="g-thumb" cx="' + p.x + '" cy="' + p.y + '" r="12"/>';
    }
    svg += '</svg>';
    const attrs2 = o.on
      ? ' role="slider" tabindex="0" data-gauge="' + esc(o.key) + '" data-val="' + o.value + '" aria-valuemin="7" aria-valuemax="28" aria-valuenow="' + o.value + '" aria-valuetext="' + fmtDeg(o.value) + ' °C" aria-label="Consigne ' + esc(o.name || '') + '"'
      : '';
    return '<div class="gauge' + (o.heating ? ' is-heating' : '') + (o.on ? '' : ' is-off') + (o.big ? ' gauge-big' : '') + '" data-act="noop"' + attrs2 + '>' + svg +
      '<div class="g-center"><b class="g-num">' + (o.on ? fmtDeg(o.value) + '°' : esc(o.offLabel || 'Éteint')) + '</b><span class="g-state">' + esc(o.state || '') + '</span></div>' +
      (o.foot ? '<span class="g-foot">' + esc(o.foot) + '</span>' : '') + '</div>';
  }
  function paintGauge(el, v) {
    const p = gaugePt(v);
    const val = el.querySelector('.g-val'), th = el.querySelector('.g-thumb'), halo = el.querySelector('.g-halo'), num = el.querySelector('.g-num');
    if (val) val.style.strokeDasharray = p.dash + ' 400';
    [th, halo].forEach((c) => { if (c) { c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); } });
    if (num) num.textContent = fmtDeg(v) + '°';
    el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', fmtDeg(v) + ' °C');
  }
  function gaugeCommit(key, v) {
    if (key.startsWith('thermo:')) return thermoSetTarget(key.slice(7), v);
    if (key === 'house-sheet' && S.sheet && S.sheet.type === 'house') { S.sheet.target = v; return render('sheet'); }
    if (key === 'house') return houseSetTarget(v);
  }

  function thermoTileHTML(tid, size) {
    const info = thermoInfo(tid), t = info.t;
    if (!t) return '<div class="tile-main"><div class="tile-name">Thermostat supprimé</div></div>';
    const enabled = t.enabled !== false;
    const power = '<button class="' + (size === 's' ? 'thermo-pw' : 'switch') + (enabled ? ' is-on' : '') + '" data-act="thermo-power" data-id="' + tid + '" aria-pressed="' + enabled + '" aria-label="' + (enabled ? 'Éteindre' : 'Allumer') + ' le thermostat ' + esc(t.name) + '">' +
      (size === 's' ? ic('power') : '<i></i>') + '</button>';
    if (size === 's') {
      // Carte compacte : jauge arrondie.
      const st2 = !enabled ? 'Radiateurs coupés' : !info.active ? info.label : info.heating ? 'Chauffe' : !isFinite(info.temp) ? 'Sans thermomètre' : 'Au repos';
      return '<div class="tile-top"><span class="tile-name thermo-name">' + esc(t.name) + '</span>' + (S.edit ? '' : power) + '</div>' +
        gaugeHTML({ key: 'thermo:' + tid, value: info.sch.target, cur: info.temp, on: info.active && !S.edit, heating: info.heating, name: t.name,
          state: S.edit ? '' : st2, offLabel: info.active ? fmtDeg(info.sch.target) + '°' : !enabled ? 'Éteint' : 'Hors-gel', foot: 'Pièce ' + fmtDeg(info.temp) + ' °C' });
    }
    const top = '<div class="tile-top"><span class="tile-ico">' + ic('flame') + '</span><span class="tile-brand">' + (t.followHouse ? 'Programme maison' : 'Thermostat') + '</span>' +
      '<span class="grow"></span>' + (S.edit ? '' : power) +
      '<button class="icon-btn tile-more" data-act="thermo-edit" data-id="' + tid + '" aria-label="Réglages du thermostat">' + ic('more') + '</button></div>';
    const main = '<div class="tile-main"><div class="tile-value">' + fmtDeg(info.temp) + '<small>°C</small></div><div class="tile-name">' + esc(t.name) + '</div>' +
      '<div class="tile-state">' + esc(info.label) + '</div></div>';
    if (S.edit) return top + main;
    if (!enabled) {
      return top + main + '<div class="thermo-off"><b>Thermostat éteint</b><span>Radiateurs coupés et programme en pause. Le hors-gel se relance sous ' + E.FROST + ' °C.</span></div>' +
        '<button class="btn btn-accent thermo-relight" data-act="thermo-power" data-id="' + tid + '">' + ic('power') + 'Rallumer</button>';
    }
    let ctl = '';
    if (info.active) {
      ctl = '<div class="thermo-ctl" data-act="noop"><button class="thermo-step" data-act="thermo-step" data-id="' + tid + '" data-dir="-1" aria-label="Baisser la cible">−</button>' +
        '<div class="thermo-target"><b>' + fmtDeg(info.sch.target) + '</b><small>cible °C</small></div>' +
        '<button class="thermo-step" data-act="thermo-step" data-id="' + tid + '" data-dir="1" aria-label="Monter la cible">+</button></div>';
    }
    let subExtra = '';
    if (info.sch.source === 'override') subExtra = ' · <button class="link" data-act="thermo-resume" data-id="' + tid + '">reprendre le programme</button>';
    else if (info.sch.source === 'houseoff') subExtra = ' · <button class="link" data-act="house-power">rallumer la maison</button>';
    const sub = info.sub ? '<div class="thermo-sub">' + esc(info.sub) + subExtra + '</div>' : '';
    const modes = t.followHouse
      ? '<div class="chips"><button class="chip chip-act" data-act="house-prog">' + ic('clock') + 'Programme de la maison</button>' +
        (+t.offset ? '<span class="chip">écart <b>' + (t.offset > 0 ? '+' : '') + fmtDeg(+t.offset) + ' °C</b></span>' : '') + '</div>'
      : '<div class="chips">' + THERMO_MODES.map((m) =>
        '<button class="chip chip-act' + ((t.mode || 'auto') === m[0] ? ' is-on' : '') + '" data-act="thermo-mode" data-id="' + tid + '" data-val="' + m[0] + '">' + m[1] + '</button>').join('') + '</div>';
    return top + main + ctl + sub + modes;
  }
  function thermoSetTarget(tid, v) {
    const t = thermoById(tid); if (!t) return;
    const nt = clampT(v);
    const sch = tsched(t);
    if (!t.followHouse && t.mode === 'manual') { t.manualTarget = nt; delete t.override; }
    else {
      // Dérogation jusqu'au prochain changement du programme (ou 3 heures sans programme).
      const until = sch.next ? sch.next.t : Date.now() + 3 * 3600000;
      t.override = { target: nt, until };
    }
    saveCfg(); render(true);
  }
  function thermoStep(tid, dir) {
    const t = thermoById(tid); if (!t) return;
    const sch = tsched(t);
    thermoSetTarget(tid, (sch.target != null ? sch.target : 19) + dir * 0.5);
  }

  /* ------------------------------------------------------------------ chauffage de toute la maison */
  const DEFAULT_PROGRAM = () => ({
    week: [{ at: '06:30', target: 19.5 }, { at: '09:00', target: 17 }, { at: '18:00', target: 19.5 }, { at: '22:30', target: 17 }],
    weekend: [{ at: '08:00', target: 19.5 }, { at: '23:00', target: 17 }]
  });
  function houseInfo() {
    const h = S.cfg.heating;
    const sch = E.houseSchedule(h);
    const infos = S.cfg.thermostats.map((t) => thermoInfo(t.id));
    const temps = infos.map((i) => i.temp).filter((x) => isFinite(x));
    const avg = temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null;
    const heating = infos.filter((i) => i.heating).length;
    const fl = followers();
    let sub = '', subLink = '';
    if (h.on === false) sub = 'Radiateurs coupés, relancés sous ' + E.FROST + ' °C pour éviter le gel';
    else if (sch.source === 'frost') sub = 'Hors-gel dans les pièces qui suivent la maison';
    else if (sch.source === 'override') { sub = 'Réglage ' + untilLabel(sch.until); subLink = '<button class="link" data-act="house-resume">reprendre le programme</button>'; }
    else if (sch.source === 'slot' && sch.next) sub = 'Programme · ' + fmtDeg(sch.next.target) + ' °C à ' + dayLabel(sch.next.t) + hhmmOf(sch.next.t);
    else if (sch.source === 'manual') sub = 'Consigne fixe, sans programme';
    return { h, sch, avg, heating, followers: fl, infos, sub, subLink };
  }
  function houseCardHTML() {
    const i = houseInfo(), h = i.h, on = h.on !== false;
    const status = !on ? 'Tout le chauffage est coupé' : !i.followers.length ? 'Aucune pièce ne suit encore la maison'
      : i.heating ? i.heating + ' pièce' + (i.heating > 1 ? 's' : '') + ' en chauffe' : 'Toutes les pièces sont à température';
    const target = !on ? 'Éteint' : i.sch.source === 'frost' ? 'Hors-gel' : fmtDeg(i.sch.target) + '°';
    let b = '<section class="house' + (i.heating && on ? ' is-heating' : '') + (on ? '' : ' is-off') + '" aria-label="Chauffage de la maison">' +
      '<div class="house-head"><span class="house-ico">' + ic('flame') + '</span><div class="grow"><b>Chauffage de la maison</b><span class="muted">' + esc(status) + '</span></div>' +
      '<button class="switch big' + (on ? ' is-on' : '') + '" data-act="house-power" aria-pressed="' + on + '" aria-label="' + (on ? 'Couper' : 'Rallumer') + ' tout le chauffage"><i></i></button></div>';
    const canStep = on && i.sch.source !== 'frost';
    b += '<div class="house-ctl"><button class="house-step" data-act="house-step" data-dir="-1" aria-label="Baisser la consigne de la maison"' + (canStep ? '' : ' disabled') + '>−</button>' +
      '<div class="house-target"><b>' + esc(target) + '</b><span class="muted">' + (i.avg != null ? 'Moyenne ' + fmtDeg(i.avg) + ' °C · ' : '') + i.followers.length + ' pièce' + (i.followers.length > 1 ? 's' : '') + '</span></div>' +
      '<button class="house-step" data-act="house-step" data-dir="1" aria-label="Monter la consigne de la maison"' + (canStep ? '' : ' disabled') + '>+</button></div>';
    b += '<div class="seg house-seg">' + HOUSE_MODES.map((m) => '<button class="seg-btn' + ((h.mode || 'auto') === m[0] && on ? ' is-active' : '') + '" data-act="house-mode" data-val="' + m[0] + '">' + m[1] + '</button>').join('') + '</div>';
    if (i.sub) b += '<p class="house-sub">' + esc(i.sub) + (i.subLink ? ' · ' + i.subLink : '') + '</p>';
    if (!i.followers.length) b += '<p class="house-sub">Choisis les pièces qui suivent ce réglage dans le programme.</p>';
    b += '<div class="house-btns"><button class="btn" data-act="house-prog">' + ic('clock') + 'Programme</button><button class="btn" data-act="house-open">' + ic('sliders') + 'Régler par pièce</button></div></section>';
    return b;
  }
  function clearFollowerOverrides() { followers().forEach((t) => { delete t.override; }); }
  function houseSetTarget(v, opts) {
    opts = opts || {};
    const h = S.cfg.heating;
    h.on = true;
    if (h.mode === 'frost') h.mode = 'auto';
    const nt = clampT(v);
    const sch = E.houseSchedule(h);
    const keepSame = h.override && +h.override.until > Date.now() && h.override.same;
    let until = opts.until;
    if (!until) {
      if (h.mode === 'manual' && !opts.override) { h.manualTarget = nt; delete h.override; clearFollowerOverrides(); saveCfg(); return render(true); }
      until = sch.next ? sch.next.t : Date.now() + 3 * 3600000;
    }
    h.override = { target: nt, until, same: opts.same != null ? !!opts.same : !!keepSame };
    clearFollowerOverrides();
    saveCfg(); render(true);
  }

  function sheetHouse(sh) {
    const i = houseInfo(), h = i.h;
    const p = (v) => '<button class="pill' + (sh.dur === v[0] ? ' is-active' : '') + '" data-act="hs-dur" data-val="' + v[0] + '">' + v[1] + '</button>';
    const durs = (h.mode === 'manual' ? [] : [['slot', 'Prochain créneau']]).concat([['3h', '3 h'], ['always', 'Jusqu\'à nouvel ordre']]);
    let b = '<div class="house-gauge">' + gaugeHTML({ key: 'house-sheet', value: sh.target, cur: i.avg, on: true, heating: !!i.heating, name: 'de la maison', big: true,
      state: 'Consigne', foot: i.avg != null ? 'moyenne ' + fmtDeg(i.avg) + ' °C' : '' }) +
      '<div class="house-gauge-btns"><button class="house-step" data-act="hs-step" data-dir="-1" aria-label="Baisser">−</button><button class="house-step" data-act="hs-step" data-dir="1" aria-label="Monter">+</button></div></div>';
    b += '<div class="field"><span class="lbl">Appliquer</span><div class="seg">' +
      [['offsets', 'Garder les écarts'], ['same', 'Même partout']].map((m) => '<button class="seg-btn' + ((sh.same ? 'same' : 'offsets') === m[0] ? ' is-active' : '') + '" data-act="hs-same" data-val="' + m[0] + '">' + m[1] + '</button>').join('') + '</div>' +
      '<small class="muted">' + (sh.same ? 'Toutes les pièces reçoivent exactement cette température.' : 'Chaque pièce garde son écart (par exemple la chambre 0,5 °C plus fraîche).') + '</small></div>';
    b += '<div class="field"><span class="lbl">Pendant</span><div class="row-btns">' + durs.map(p).join('') + '</div></div>';
    b += '<div class="field"><span class="lbl">Pièces</span><div class="house-rooms">' + (S.cfg.thermostats.length ? S.cfg.thermostats.map((t) => {
      const ti = thermoInfo(t.id), en = t.enabled !== false;
      const off = +t.offset || 0;
      const tgt = !en ? '—' : t.followHouse ? fmtDeg(clampT(sh.target + (sh.same ? 0 : off))) + '°' : fmtDeg(ti.sch.target) + '°';
      const line = !en ? 'Éteint' : (t.followHouse ? 'Suit la maison' + (off && !sh.same ? ' · écart ' + (off > 0 ? '+' : '') + fmtDeg(off) : '') : 'Programme propre, non concerné') + ' · pièce ' + fmtDeg(ti.temp) + ' °C';
      return '<div class="house-room' + (ti.heating ? ' is-heating' : '') + '"><span class="hr-dot' + (en ? '' : ' off') + '"></span><div class="grow"><b>' + esc(t.name) + '</b><span class="muted">' + esc(line) + '</span></div>' +
        '<span class="hr-tgt">' + tgt + '</span><button class="switch' + (en ? ' is-on' : '') + '" data-act="thermo-power" data-id="' + t.id + '" aria-pressed="' + en + '" aria-label="' + (en ? 'Éteindre' : 'Allumer') + ' ' + esc(t.name) + '"><i></i></button></div>';
    }).join('') : '<p class="muted small">Aucun thermostat. Crée-en un dans Routines.</p>') + '</div></div>';
    const n = followers().filter((t) => t.enabled !== false).length;
    const foot = '<button class="btn" data-act="hs-alloff">' + ic('power') + (h.on === false ? 'Rallumer tout' : 'Tout éteindre') + '</button>' +
      '<button class="btn btn-accent" data-act="hs-apply"' + (n ? '' : ' disabled') + '>' + ic('check') + 'Appliquer à ' + n + ' pièce' + (n > 1 ? 's' : '') + '</button>';
    return { title: 'Toute la maison', body: b, foot };
  }

  function progColor(v) {
    // Frais (bleu) → doux (jaune) → chaud (orange).
    const stops = [[15, [127, 176, 230]], [18, [245, 198, 106]], [21, [255, 122, 47]]];
    if (v <= stops[0][0]) v = stops[0][0];
    if (v >= 21) v = 21;
    const k = v < 18 ? 0 : 1, a = stops[k], b = stops[k + 1], f = (v - a[0]) / (b[0] - a[0]);
    return 'rgb(' + a[1].map((x, i) => Math.round(x + (b[1][i] - x) * f)).join(',') + ')';
  }
  const toMin = (at) => { const m = /^(\d{1,2}):(\d{2})$/.exec(at || ''); return m ? +m[1] * 60 + +m[2] : -1; };
  function sheetHouseProg(sh) {
    const d = sh.draft, g = sh.group || 'week';
    const list = d.program[g];
    const sorted = list.map((x, k) => ({ x, k })).filter((o) => toMin(o.x.at) >= 0).sort((a, b) => toMin(a.x.at) - toMin(b.x.at));
    const segs = [];
    if (sorted.length) {
      const last = sorted[sorted.length - 1].x;
      if (toMin(sorted[0].x.at) > 0) segs.push([0, toMin(sorted[0].x.at), +last.target]);
      sorted.forEach((o, k) => segs.push([toMin(o.x.at), k + 1 < sorted.length ? toMin(sorted[k + 1].x.at) : 1440, +o.x.target]));
    }
    const bar = '<div class="hp-bar" aria-hidden="true">' + segs.filter((s) => s[1] > s[0]).map((s) => {
      const w = (s[1] - s[0]) / 14.4;
      return '<span style="width:' + w.toFixed(2) + '%;background:' + progColor(s[2]) + '">' + (w > 11 ? fmtDeg(s[2]) + '°' : '') + '</span>';
    }).join('') + '</div><div class="hp-scale"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>';
    let b = '<div class="hp-days" role="group" aria-label="Jours">' + DAYS.map((x) => {
      const grp = (x[0] === 0 || x[0] === 6) ? 'weekend' : 'week';
      return '<button class="day' + (grp === g ? ' is-active' : '') + '" data-act="hp-group" data-val="' + grp + '" aria-pressed="' + (grp === g) + '">' + x[1] + '</button>';
    }).join('') + '</div>';
    b += '<div class="seg">' + [['week', 'Semaine · L à V'], ['weekend', 'Week-end · S, D']].map((m) => '<button class="seg-btn' + (g === m[0] ? ' is-active' : '') + '" data-act="hp-group" data-val="' + m[0] + '">' + m[1] + '</button>').join('') + '</div>';
    b += '<div class="field">' + bar + '</div>';
    b += '<div class="hp-slots">' + sorted.map((o) => '<div class="hp-slot"><span class="hp-sw" style="background:' + progColor(+o.x.target) + '"></span>' +
      '<input type="time" class="input" data-rf="program.' + g + '.' + o.k + '.at" data-rerender="1" value="' + esc(o.x.at) + '" aria-label="Heure du créneau">' +
      '<div class="hp-temp"><button class="thermo-step" data-act="hp-temp" data-i="' + o.k + '" data-dir="-1" aria-label="Moins chaud">−</button><b>' + fmtDeg(+o.x.target) + '°</b>' +
      '<button class="thermo-step" data-act="hp-temp" data-i="' + o.k + '" data-dir="1" aria-label="Plus chaud">+</button></div>' +
      '<button class="icon-btn" data-act="hp-del" data-i="' + o.k + '" aria-label="Supprimer le créneau"' + (list.length > 1 ? '' : ' disabled') + '>' + ic('trash') + '</button></div>').join('') + '</div>';
    b += '<div class="row-btns"><button class="btn small" data-act="hp-add"' + (list.length >= 8 ? ' disabled' : '') + '>' + ic('plus') + 'Créneau</button>' +
      '<button class="btn small" data-act="hp-copy">' + (g === 'week' ? 'Copier vers le week-end' : 'Copier vers la semaine') + '</button></div>';
    b += '<div class="field"><span class="lbl">Pièces qui suivent ce programme</span><small class="muted">L\'écart s\'ajoute à chaque créneau. Une pièce décochée garde son propre programme.</small></div>';
    const temps = list.map((x) => +x.target).filter((x) => isFinite(x));
    const lo = temps.length ? Math.min.apply(null, temps) : 17, hi = temps.length ? Math.max.apply(null, temps) : 19;
    b += '<div class="house-rooms">' + (S.cfg.thermostats.length ? S.cfg.thermostats.map((t) => {
      const r = d.rooms[t.id], o = +r.offset || 0;
      return '<div class="house-room"><div class="grow"><b>' + esc(t.name) + '</b><span class="muted">' + (r.follow ? fmtDeg(lo + o) + ' → ' + fmtDeg(hi + o) + ' °C' : 'Programme propre') + '</span></div>' +
        (r.follow ? '<div class="hp-off"><button class="thermo-step" data-act="hp-off" data-id="' + t.id + '" data-dir="-1" aria-label="Écart plus froid">−</button><span>' + (o ? (o > 0 ? '+' : '−') + fmtDeg(Math.abs(o)) : '±0') + '</span>' +
          '<button class="thermo-step" data-act="hp-off" data-id="' + t.id + '" data-dir="1" aria-label="Écart plus chaud">+</button></div>' : '') +
        '<button class="switch' + (r.follow ? ' is-on' : '') + '" data-act="hp-room" data-id="' + t.id + '" aria-pressed="' + r.follow + '" aria-label="' + esc(t.name) + ' suit le programme de la maison"><i></i></button></div>';
    }).join('') : '<p class="muted small">Aucun thermostat. Crée-en un dans Routines.</p>') + '</div>';
    const n = Object.keys(d.rooms).filter((k) => d.rooms[k].follow).length;
    const foot = '<button class="btn" data-act="sheet-close">Annuler</button><button class="btn btn-accent" data-act="hp-save">' + ic('check') + 'Enregistrer pour ' + n + ' pièce' + (n > 1 ? 's' : '') + '</button>';
    return { title: 'Programme de la maison', body: b, foot };
  }

  function sheetThermo(sh) {
    const t = sh.draft;
    const sensors = allEntities().filter((x) => x.startsWith('sensor.') && (attrs(x).device_class === 'temperature' || /°C/.test(attrs(x).unit_of_measurement || '')));
    let heaters = allEntities().filter((x) => domain(x) === 'climate' || isHeating(x) || (/^(switch|input_boolean)\./.test(x) && /radiat|chauff|heat|convect|seche|sèche/.test(x + ' ' + nameOf(x).toLowerCase())));
    if (sh.allSwitches) heaters = heaters.concat(allEntities().filter((x) => /^switch\./.test(x) && !heaters.includes(x)));
    const sel = (path, opts, cur, attrs2) => '<select class="input" data-rf="' + path + '" ' + (attrs2 || '') + '>' + opts.map((o) => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    let b = '<div class="field"><label class="lbl" for="th-name">Nom</label><input id="th-name" class="input" data-rf="name" value="' + esc(t.name) + '" placeholder="Ex. Salon"></div>';
    b += '<div class="field"><label class="lbl" for="th-sensor">Thermomètre</label>' + (sensors.length
      ? sel('sensor', [['', 'Choisir…']].concat(sensors.map((x) => [x, nameOf(x) + ' · ' + fmtState(x)])), t.sensor, 'id="th-sensor"')
      : '<p class="muted small">Aucun thermomètre trouvé. Ajoute d\'abord un capteur de température (par exemple un thermomètre Tuya).</p>') +
      '<small class="muted">Place-le dans la pièce, loin du radiateur et des fenêtres.</small></div>';
    b += '<div class="field"><span class="lbl">Radiateurs (' + t.heaters.length + ')</span><div class="check-list">' + (heaters.length ? heaters.map((x) =>
      '<label class="check"><input type="checkbox" data-act-change="th-heater" data-id="' + esc(x) + '"' + (t.heaters.includes(x) ? ' checked' : '') + '>' + ic(iconOf(x)) + '<span>' + esc(nameOf(x)) + '</span><small class="muted">' + esc(fmtState(x)) + '</small></label>').join('')
      : '<p class="muted small">Aucun radiateur connecté trouvé.</p>') + '</div>' +
      (sh.allSwitches ? '' : '<button class="link small" data-act="th-all-switches">Afficher aussi toutes les prises</button>') + '</div>';
    b += '<div class="field"><span class="lbl">Programme</span><div class="seg">' + [['house', 'Celui de la maison'], ['own', 'Programme propre']].map((m) =>
      '<button class="seg-btn' + ((t.followHouse ? 'house' : 'own') === m[0] ? ' is-active' : '') + '" data-act="th-follow" data-val="' + m[0] + '">' + m[1] + '</button>').join('') + '</div>' +
      '<small class="muted">' + (t.followHouse ? 'Les créneaux, le mode et le réglage « toute la maison » s\'appliquent à cette pièce.' : 'Cette pièce a ses propres créneaux et ignore le réglage de la maison.') + '</small></div>';
    if (t.followHouse) {
      b += '<div class="field"><label class="lbl" for="th-offset">Écart avec la maison (°C)</label><input id="th-offset" class="input num" type="number" step="0.5" min="-5" max="5" data-rf="offset" value="' + esc(t.offset || 0) + '">' +
        '<small class="muted">Ex. −0,5 pour une chambre un peu plus fraîche. <button class="link small" data-act="house-prog">Modifier le programme de la maison</button></small></div>';
    } else {
    b += '<div class="field"><span class="lbl">Fonctionnement</span><div class="seg">' + THERMO_MODES.map((m) =>
      '<button class="seg-btn' + ((t.mode || 'auto') === m[0] ? ' is-active' : '') + '" data-act="th-draft-mode" data-val="' + m[0] + '">' + m[1] + '</button>').join('') + '</div>' +
      '<small class="muted">' + ({ auto: 'La cible suit les plages horaires ci-dessous.', manual: 'Une seule température, à toute heure.', off: 'Les radiateurs restent en hors-gel (absence, vacances).' })[t.mode || 'auto'] + '</small></div>';
    if (t.mode === 'manual') {
      b += '<div class="field"><label class="lbl" for="th-fixed">Température fixe (°C)</label><input id="th-fixed" class="input num" type="number" step="0.5" min="7" max="28" data-rf="manualTarget" value="' + esc(t.manualTarget) + '"></div>';
    }
    if ((t.mode || 'auto') === 'auto') {
      b += '<h3 class="step-title"><span>Programme</span><small class="muted">la température de chaque plage s\'applique jusqu\'à la suivante</small></h3>';
      b += t.slots.map((x, i) => '<div class="rule"><div class="rule-line"><span class="muted small">À partir de</span><input type="time" class="input" data-rf="slots.' + i + '.at" value="' + esc(x.at) + '" aria-label="Heure">' +
        '<input class="input num" type="number" step="0.5" min="7" max="28" data-rf="slots.' + i + '.target" value="' + esc(x.target) + '" aria-label="Température"><span class="muted">°C</span>' +
        '<button class="icon-btn" data-act="th-slot-del" data-i="' + i + '" aria-label="Supprimer la plage">' + ic('trash') + '</button></div>' +
        '<div class="days">' + DAYS.map((d) => '<button class="day ' + ((!x.days || !x.days.length || x.days.includes(d[0])) ? 'is-active' : '') + '" data-act="th-slot-day" data-i="' + i + '" data-val="' + d[0] + '">' + d[1] + '</button>').join('') + '</div></div>').join('');
      b += '<div class="row-btns"><button class="btn small" data-act="th-slot-add">' + ic('plus') + 'Plage horaire</button></div>';
    }
    }
    b += '<div class="field"><label class="lbl" for="th-off">Quand la cible est atteinte</label>' + sel('offMode', [['eco', 'Éco (recommandé)'], ['frost', 'Hors-gel'], ['off', 'Arrêt']], t.offMode || 'eco', 'id="th-off"') +
      '<small class="muted">Règle aussi la molette du radiateur au-dessus de ta cible (par ex. 22 °C), sinon il coupera avant.</small></div>';
    b += '<div class="field"><label class="lbl" for="th-hyst">Précision</label>' + sel('hysteresis', [['0.2', '± 0,2 °C (plus précis)'], ['0.3', '± 0,3 °C'], ['0.5', '± 0,5 °C (moins de bascules)'], ['1', '± 1 °C']], String(t.hysteresis || 0.3), 'id="th-hyst"') + '</div>';
    if (sh.error) b += '<p class="warn-box">' + ic('warn') + '<span>' + esc(sh.error) + '</span></p>';
    const foot = (sh.isNew ? '' : '<button class="btn danger" data-act="thermo-del">' + ic('trash') + (sh.confirmDel ? 'Confirmer' : 'Supprimer') + '</button>') +
      '<button class="btn btn-accent" data-act="thermo-save">' + ic('check') + 'Enregistrer</button>';
    return { title: sh.isNew ? 'Nouveau thermostat' : 'Thermostat ' + esc(t.name), body: b, foot };
  }

  function tileHTML(card, roomId) {
    const id = card.target;
    const d = domain(id);
    const on = isOn(id);
    const missing = !id.startsWith('group:') && !id.startsWith('cam:') && !id.startsWith('thermo:') && !st(id);
    const glow = lightColor(id);
    const size = card.size || 's';
    let cls = 'tile size-' + size + ' d-' + d + (on ? ' is-on' : '') + (missing ? ' is-missing' : '') + (st(id) && st(id).state === 'triggered' ? ' is-alert' : '');
    let body = '';

    if (d === 'thermo') {
      body = thermoTileHTML(id.slice(7), size);
    } else if (d === 'camera') {
      cls += ' tile-cam';
      body = '<div class="cam-wrap">' + camHTML(id, 'cam-feed') + camOverlay(id) + '</div>';
    } else {
      const n = (d === 'sensor') ? fmtNum(id) : null;
      const top = '<div class="tile-top"><span class="tile-ico">' + ic(iconOf(id)) + '</span>' +
        (platformLabel(id) && size !== 's' ? '<span class="tile-brand">' + esc(platformLabel(id)) + '</span>' : '') +
        '<button class="icon-btn tile-more" data-act="open" data-id="' + esc(id) + '" aria-label="Réglages de ' + esc(nameOf(id)) + '">' + ic('more') + '</button></div>';
      let main;
      if (n) {
        main = '<div class="tile-value">' + esc(n.v) + '<small>' + esc(n.unit) + '</small></div><div class="tile-name">' + esc(nameOf(id)) + '</div>';
        if (size !== 's' || true) {
          const pts = getHist(id, 24);
          main += '<div class="tile-spark">' + chartSVG(pts, { w: 200, h: 34, cls: 'spark', key: 'tuile:' + id, unit: n.unit }) + '</div>';
        }
      } else if (isFeeder(id)) {
        main = '<div class="tile-name">' + esc(nameOf(id)) + '</div><div class="tile-state">' + esc(fmtState(id)) + '</div>' +
          (S.edit ? '' : feederControlsHTML(id, card, false));
      } else if (d === 'number' || d === 'input_number') {
        const nn = fmtNum(id);
        main = '<div class="tile-value">' + (nn ? esc(nn.v) + '<small>' + esc(nn.unit) + '</small>' : '–') + '</div><div class="tile-name">' + esc(nameOf(id)) + '</div>';
      } else if (d === 'humidifier') {
        const a = attrs(id);
        main = '<div class="tile-value">' + (a.current_humidity != null ? esc(a.current_humidity) + '<small>%</small>' : '') + '</div>' +
          '<div class="tile-name">' + esc(nameOf(id)) + '</div><div class="tile-state">' + esc(fmtState(id)) + '</div>';
      } else {
        main = '<div class="tile-name">' + esc(nameOf(id)) + '</div><div class="tile-state">' + esc(fmtState(id)) + '</div>';
      }
      const dim = dimmable(id);
      if (dim && !S.edit) main += brightnessSlider(id, card.id);
      else if (dim && on) main += '<div class="bar"><i style="width:' + dim.pct + '%"></i></div>';
      if (isFeeder(id) && (!card.extras || !card.extras.length)) {
        const fi = feederInfo(id);
        card = Object.assign({}, card, { extras: [fi.level, fi.battery].filter(Boolean) });
      }
      body = top + '<div class="tile-main">' + main + '</div>' + (d === 'alarm_control_panel' ? alarmButtons(id, 'chip') : '') + (modeInfo(id) && !S.edit ? modeButtons(id, 'chip') : '') + extrasHTML(card);
    }

    // Une alarme ne se désarme jamais d'un simple toucher sur la tuile.
    const tapAct = d === 'camera' ? 'camera' : (d === 'alarm_control_panel' || modeInfo(id)) ? 'open' : canToggle(id) ? 'toggle' : 'open';
    const editBar = S.edit ? '<div class="tile-edit" role="toolbar" aria-label="Modifier la tuile">' +
      '<button class="icon-btn" data-act="card-move" data-room="' + roomId + '" data-cid="' + card.id + '" data-dir="-1" aria-label="Avancer">' + ic('left') + '</button>' +
      '<button class="icon-btn" data-act="card-move" data-room="' + roomId + '" data-cid="' + card.id + '" data-dir="1" aria-label="Reculer">' + ic('right') + '</button>' +
      '<button class="icon-btn" data-act="card-size" data-room="' + roomId + '" data-cid="' + card.id + '" aria-label="Changer la taille">' + ic('resize') + '</button>' +
      '<button class="icon-btn" data-act="card-edit" data-room="' + roomId + '" data-cid="' + card.id + '" aria-label="Personnaliser">' + ic('pencil') + '</button>' +
      '<button class="icon-btn danger" data-act="card-del" data-room="' + roomId + '" data-cid="' + card.id + '" aria-label="Retirer">' + ic('x') + '</button></div>' : '';

    return '<article class="' + cls + '" data-act="' + (S.edit ? 'noop' : tapAct) + '" data-id="' + esc(id) + '" data-room="' + roomId + '" data-cid="' + card.id + '"' +
      (S.edit ? ' draggable="true"' : '') + (glow ? ' style="--glow:' + glow + '"' : '') + '>' + body + editBar + '</article>';
  }

  function camOverlay(id, opts) {
    opts = opts || {};
    const still = isBlinkCam(id);
    let h = '<div class="cam-label"><span class="' + (still ? 'still-dot' : 'live-dot') + '"></span>' + esc(opts.label || nameOf(id)) + '</div>';
    if (opts.full !== false) h += '<button class="icon-btn cam-full" data-act="camera" data-id="' + esc(id) + '" aria-label="Plein écran">' + ic('expand') + '</button>';
    if (still && opts.snap !== false) h += '<button class="cam-snap" data-act="cam-snap" data-id="' + esc(id) + '" aria-label="Prendre une photo">' + ic('aperture') + '<span>Photo</span></button>';
    return h;
  }

  function camHTML(target, cls, live) {
    if (S.backend.mode === 'sim' && target.startsWith('cam:')) {
      return '<div class="' + cls + ' cam-nosignal">Flux externe : visible une fois installé sur ton NAS</div>';
    }
    return S.backend.cameraHTML(target, cls, live);
  }

  function gridHTML(roomId) {
    const cards = S.cfg.cards[roomId] || [];
    let h = cards.map((c) => tileHTML(c, roomId)).join('');
    if (S.edit) h += '<button class="tile tile-add size-s" data-act="add-card" data-room="' + roomId + '">' + ic('plus') + '<span>Ajouter</span></button>';
    if (!cards.length && !S.edit) h = '<div class="empty">Aucun appareil dans cette pièce. <button class="link" data-act="edit-on">Personnaliser</button> pour en ajouter.</div>';
    return '<div class="grid" data-room="' + roomId + '">' + h + '</div>';
  }

  /* ------------------------------------------------------------------ rendu : vues */
  function summaryHTML() {
    const ids = Object.keys(S.states);
    const avg = (cls) => {
      const v = ids.filter((i) => i.startsWith('sensor.') && attrs(i).device_class === cls).map(numberOf).filter((x) => x !== null);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    };
    const t = avg('temperature'), h = avg('humidity');
    const lights = ids.filter((i) => i.startsWith('light.') && isOn(i)).length;
    const hasLights = ids.some((i) => i.startsWith('light.'));
    const litter = ids.find((i) => attrs(i).icon_hint === 'litter' || (/liti[eè]re|litter/.test(i) && i.startsWith('sensor.') && !attrs(i).unit_of_measurement));
    const bin = ids.find((i) => /liti[eè]re|litter/.test(i) && /bac|bin|waste/.test(i) && i.startsWith('sensor.'));
    const items = [];
    if (t !== null) items.push(['thermo', nf1.format(t) + ' °C', 'Température moyenne', '']);
    if (h !== null) items.push(['droplet', Math.round(h) + ' %', 'Humidité moyenne', h > 65 ? 'warn' : h < 35 ? 'warn' : 'good']);
    items.push(['bulb', lights ? lights + ' allumée' + (lights > 1 ? 's' : '') : 'Aucune allumée', !hasLights ? 'Lumières' : lights ? 'Tout éteindre' : 'Tout allumer', lights ? 'lit' : '', hasLights ? 'lights-all' : '']);
    const alarm = ids.find((i) => i.startsWith('alarm_control_panel.'));
    if (alarm) {
      const a = st(alarm).state;
      items.push([a === 'disarmed' ? 'shieldoff' : 'shield', ALARM_LABELS[a] || a, 'Alarme' + (platformLabel(alarm) ? ' ' + platformLabel(alarm) : ''), a === 'triggered' ? 'warn' : a.startsWith('armed') ? 'good' : '']);
    }
    if (litter) {
      const b = bin ? numberOf(bin) : null;
      items.push(['cat', st(litter).state, b !== null ? 'Litière · bac ' + Math.round(b) + ' %' : 'Litière', b !== null && b > 80 ? 'warn' : '']);
    }
    return '<div class="summary">' + items.map((x) => {
      const tag = x[4] ? 'button' : 'div';
      return '<' + tag + ' class="sum ' + x[3] + '"' + (x[4] ? ' data-act="' + x[4] + '"' : '') + '>' + ic(x[0]) + '<div><b>' + esc(x[1]) + '</b><span>' + esc(x[2]) + '</span></div></' + tag + '>';
    }).join('') + '</div>';
  }

  function quickRoutinesHTML() {
    const manual = S.cfg.routines.filter((r) => r.enabled !== false && (!r.triggers || !r.triggers.length));
    if (!manual.length) return '';
    return '<div class="quick" aria-label="Routines manuelles">' + manual.map((r) =>
      '<button class="quick-btn" data-act="routine-run" data-id="' + r.id + '">' + ic(r.icon || 'play') + '<span>' + esc(r.name) + '</span></button>').join('') + '</div>';
  }

  function viewHome() {
    const hr = new Date().getHours();
    const hello = hr < 5 ? 'Bonne nuit' : hr < 18 ? 'Bonjour' : 'Bonsoir';
    const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const rooms = S.cfg.rooms;
    if (S.room !== 'all' && !rooms.some((r) => r.id === S.room)) S.room = 'all';
    let h = '<header class="view-head"><div><p class="eyebrow">' + esc(date) + '</p><h1>' + hello + '</h1></div>' +
      '<button class="btn ' + (S.edit ? 'btn-accent' : '') + '" data-act="' + (S.edit ? 'edit-off' : 'edit-on') + '">' + ic(S.edit ? 'check' : 'pencil') + (S.edit ? 'Terminer' : 'Personnaliser') + '</button></header>';
    h += summaryHTML() + (S.cfg.thermostats.length && !S.edit ? houseCardHTML() : '') + quickRoutinesHTML();
    h += '<nav class="rooms" aria-label="Pièces"><button class="room-tab ' + (S.room === 'all' ? 'is-active' : '') + '" data-act="room" data-id="all">Toute la maison</button>' +
      rooms.map((r) => '<button class="room-tab ' + (S.room === r.id ? 'is-active' : '') + '" data-act="room" data-id="' + r.id + '">' + ic(r.icon || 'home') + esc(r.name) + '</button>').join('') +
      (S.edit ? '<button class="room-tab room-new" data-act="room-new">' + ic('plus') + 'Pièce</button>' : '') + '</nav>';
    if (S.edit) h += '<p class="hint">Mode personnalisation : glisse les tuiles pour les déplacer (ou utilise les flèches), change leur taille, ajoute des infos secondaires avec le crayon.</p>';
    const shown = S.room === 'all' ? rooms : rooms.filter((r) => r.id === S.room);
    h += shown.map((r) => '<section class="room-sec"><div class="room-head"><h2>' + ic(r.icon || 'home') + esc(r.name) + '</h2>' +
      (S.edit ? '<div class="row-btns"><button class="icon-btn" data-act="room-move" data-id="' + r.id + '" data-dir="-1" aria-label="Monter">' + ic('up') + '</button>' +
        '<button class="icon-btn" data-act="room-move" data-id="' + r.id + '" data-dir="1" aria-label="Descendre">' + ic('down') + '</button>' +
        '<button class="icon-btn" data-act="room-edit" data-id="' + r.id + '" aria-label="Renommer la pièce">' + ic('pencil') + '</button></div>' : '') +
      '</div>' + gridHTML(r.id) + '</section>').join('');
    return h;
  }

  const FILTERS = [
    ['all', 'Tous'], ['light', 'Lumières'], ['switch', 'Prises'], ['climate', 'Climat'], ['sensor', 'Capteurs'], ['camera', 'Caméras'], ['other', 'Autres'], ['unplaced', 'Non placés']
  ];
  function matchFilter(id) {
    const d = domain(id), f = S.filter;
    if (f === 'all') return true;
    if (f === 'unplaced') return !roomOf(id) && !Object.values(S.cfg.cards).some((l) => l.some((c) => (c.extras || []).includes(id)));
    if (f === 'climate') return ['humidifier', 'climate', 'fan'].includes(d) || isHeating(id);
    if (f === 'sensor') return d === 'sensor' || d === 'binary_sensor';
    if (f === 'other') return !['light', 'switch', 'humidifier', 'climate', 'fan', 'sensor', 'binary_sensor', 'camera'].includes(d);
    return d === f;
  }

  function viewDevices() {
    const q = S.search.trim().toLowerCase();
    const ents = allEntities().filter(matchFilter).filter((id) => !q || nameOf(id).toLowerCase().includes(q) || id.includes(q));
    let h = '<header class="view-head"><div><p class="eyebrow">' + Object.keys(S.states).length + ' entités connues</p><h1>Appareils</h1></div>' +
      '<button class="btn" data-act="group-new">' + ic('layers') + 'Nouveau groupe</button></header>';

    h += '<section class="panel"><div class="panel-head"><h2>Groupes</h2><span class="muted">Une action, plusieurs appareils</span></div>';
    h += S.cfg.groups.length ? '<div class="group-list">' + S.cfg.groups.map((g) => {
      const t = 'group:' + g.id;
      return '<div class="group-row ' + (isOn(t) ? 'is-on' : '') + '"><span class="tile-ico">' + ic(g.icon || 'layers') + '</span>' +
        '<div class="grow"><b>' + esc(g.name) + '</b><span class="muted">' + g.members.length + ' appareils · ' + esc(fmtState(t)) + '</span></div>' +
        '<button class="switch ' + (isOn(t) ? 'is-on' : '') + '" data-act="toggle" data-id="' + t + '" role="switch" aria-checked="' + isOn(t) + '" aria-label="Basculer ' + esc(g.name) + '"><i></i></button>' +
        '<button class="icon-btn" data-act="group-edit" data-id="' + g.id + '" aria-label="Modifier le groupe">' + ic('pencil') + '</button></div>';
    }).join('') + '</div>' : '<p class="muted">Aucun groupe. Crée « Toutes les lumières » ou « Déshumidificateurs » pour tout piloter d\'un geste.</p>';
    h += '</section>';

    h += '<section class="panel"><div class="panel-head"><h2>Tous les appareils</h2></div>' +
      '<label class="search">' + ic('search') + '<input id="dev-search" type="search" placeholder="Rechercher un appareil" value="' + esc(S.search) + '" data-bind="search"></label>' +
      '<div class="filters">' + FILTERS.map((f) => '<button class="pill ' + (S.filter === f[0] ? 'is-active' : '') + '" data-act="filter" data-id="' + f[0] + '">' + f[1] + '</button>').join('') + '</div>';
    h += '<div class="dev-list">' + (ents.length ? ents.map((id) => {
      const room = roomOf(id);
      return '<div class="dev-row ' + (isOn(id) ? 'is-on' : '') + '">' +
        '<span class="tile-ico" ' + (lightColor(id) ? 'style="--glow:' + lightColor(id) + '"' : '') + '>' + ic(iconOf(id)) + '</span>' +
        '<button class="grow dev-name" data-act="open" data-id="' + esc(id) + '"><b>' + esc(nameOf(id)) + '</b><span class="muted">' + esc(fmtState(id)) +
        (platformLabel(id) ? ' · ' + esc(platformLabel(id)) : '') + '</span></button>' +
        '<select class="mini-select" data-act-change="place" data-id="' + esc(id) + '" aria-label="Pièce de ' + esc(nameOf(id)) + '">' +
        '<option value="">Non placé</option>' + S.cfg.rooms.map((r) => '<option value="' + r.id + '"' + (r.id === room ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select>' +
        (canToggle(id) ? '<button class="switch ' + (isOn(id) ? 'is-on' : '') + '" data-act="toggle" data-id="' + esc(id) + '" role="switch" aria-checked="' + isOn(id) + '" aria-label="Basculer"><i></i></button>' : '<span class="switch-spacer"></span>') +
        '</div>';
    }).join('') : '<p class="muted">Aucun appareil ne correspond.</p>') + '</div></section>';

    h += addBrandsHTML();
    return h;
  }

  const SUGGESTED = ['tuya', 'tplink', 'blink', 'litterrobot', 'hue', 'shelly', 'xiaomi_miio', 'switchbot', 'netatmo', 'sonos', 'onvif', 'matter', 'zha', 'roborock'];
  const SUGGESTED_NAMES = { tuya: 'Tuya / Smart Life', tplink: 'TP-Link Tapo & Kasa', blink: 'Blink', litterrobot: 'Litter-Robot', hue: 'Philips Hue', shelly: 'Shelly',
    xiaomi_miio: 'Xiaomi', switchbot: 'SwitchBot', netatmo: 'Netatmo', sonos: 'Sonos', onvif: 'Caméra ONVIF', matter: 'Matter', zha: 'Zigbee', roborock: 'Roborock' };
  function setupReady() { return !!S.setup && (!!(S.health && S.health.ha && S.health.ha.connected) || !S.health || window.FOYER_DEMO); }
  function addBrandsHTML() {
    let h = '<section class="panel"><div class="panel-head"><h2>Ajouter une marque</h2><span class="muted">Plus de 3 000 marques, directement depuis Foyer</span></div>' +
      '<p class="muted">Ajoute la marque une fois : tous ses appareils arrivent ici, dans « Non placés ».</p>';
    if (!setupReady()) {
      h += '<p class="muted">Relie d\'abord Home Assistant pour ajouter des marques.</p><div class="row-btns"><button class="btn btn-accent" data-act="ha-link">' + ic('wifi') + 'Relier Home Assistant</button></div>';
    } else {
      h += '<div class="brands">' + SUGGESTED.slice(0, 10).map((d) => '<button class="pill brand" data-act="flow-start" data-id="' + d + '" data-name="' + esc(SUGGESTED_NAMES[d]) + '">' + ic('plus') + esc(SUGGESTED_NAMES[d]) + '</button>').join('') +
        '<button class="pill brand" data-act="integrations">' + ic('search') + 'Toutes les marques…</button></div>';
    }
    return h + '</section>';
  }

  function viewRoutines() {
    const nameF = (x) => nameOf(x);
    let h = '<header class="view-head"><div><p class="eyebrow">Automatisations</p><h1>Routines</h1></div>' +
      '<div class="row-btns"><button class="btn" data-act="thermo-new">' + ic('flame') + 'Nouveau thermostat</button><button class="btn btn-accent" data-act="routine-new">' + ic('plus') + 'Nouvelle routine</button></div></header>';
    if (S.cfg.thermostats.length) {
      h += '<section class="panel"><div class="panel-head"><h2>Thermostats</h2><span class="muted">Chauffent jusqu\'à la température voulue</span></div><div class="group-list">' +
        S.cfg.thermostats.map((t) => { const i = thermoInfo(t.id); return '<div class="group-row ' + (i.heating ? 'is-on' : '') + '"><span class="tile-ico">' + ic('flame') + '</span>' +
          '<button class="grow dev-name" data-act="thermo-edit" data-id="' + t.id + '"><b>' + esc(t.name) + ' · ' + fmtDeg(i.temp) + ' °C</b><span class="muted">' + esc(i.label) + (i.sub ? ' · ' + esc(i.sub) : '') + '</span></button>' +
          '<button class="icon-btn" data-act="thermo-edit" data-id="' + t.id + '" aria-label="Modifier">' + ic('pencil') + '</button></div>'; }).join('') + '</div></section>';
    }
    h += S.cfg.routines.length ? '<div class="routine-list">' + S.cfg.routines.map((r) => {
      const trig = (r.triggers && r.triggers.length) ? r.triggers.map((t) => E.describeTrigger(t, nameF)).join(' · ') : 'Lancement manuel';
      const acts = (r.actions || []).map(describeAction).join(', puis ');
      return '<article class="routine ' + (r.enabled === false ? 'is-off' : '') + '"><span class="tile-ico">' + ic(r.icon || 'zap') + '</span>' +
        '<button class="grow routine-body" data-act="routine-edit" data-id="' + r.id + '"><b>' + esc(r.name) + '</b><span class="trig">' + ic(r.triggers && r.triggers.length ? 'clock' : 'play') + esc(trig) + '</span>' +
        '<span class="muted">' + esc(acts || 'Aucune action') + '</span></button>' +
        '<div class="routine-ctl"><button class="icon-btn" data-act="routine-run" data-id="' + r.id + '" aria-label="Lancer maintenant">' + ic('play') + '</button>' +
        '<button class="switch ' + (r.enabled !== false ? 'is-on' : '') + '" data-act="routine-toggle" data-id="' + r.id + '" role="switch" aria-checked="' + (r.enabled !== false) + '" aria-label="Activer"><i></i></button></div></article>';
    }).join('') + '</div>' : '<div class="empty">Aucune routine pour l\'instant.</div>';

    const logs = (S.backend.logs() || []).slice(0, 25);
    h += '<section class="panel"><div class="panel-head"><h2>Journal</h2><span class="muted">' + (S.backend.mode === 'ha' ? 'Les routines tournent sur ton NAS, même appli fermée' : 'Simulation : les routines tournent dans cet onglet') + '</span></div>';
    h += logs.length ? '<ol class="log">' + logs.map((l) => '<li class="lv-' + l.level + '"><time>' + new Date(l.t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + '</time><b>' + esc(l.routine) + '</b><span>' + esc(l.msg) + '</span></li>').join('') + '</ol>'
      : '<p class="muted">Rien pour l\'instant. Lance « Je pars » ou monte l\'humidité de la chambre pour voir une routine se déclencher.</p>';
    return h + '</section>';
  }

  function describeAction(a) {
    if (a.type === 'device' && (a.action === 'preset' || a.action === 'select_option')) return 'mettre ' + nameOf(a.target) + ' en ' + modeLabel(a.value || '').toLowerCase();
    if (a.type === 'delay') return 'attendre ' + fmtDuration(a.seconds);
    if (a.type === 'notify') return 'notifier « ' + (a.message || '').slice(0, 40) + ((a.message || '').length > 40 ? '…' : '') + ' »';
    const lbl = (E.ACTION_LABELS[a.action] || a.action || '').toLowerCase();
    return lbl + ' ' + nameOf(a.target) + (a.value != null && a.value !== '' && a.action !== 'color' ? ' (' + a.value + ')' : '');
  }
  function fmtDuration(s) { s = +s || 0; return s >= 3600 ? Math.round(s / 360) / 10 + ' h' : s >= 60 ? Math.round(s / 6) / 10 + ' min' : s + ' s'; }

  function allCameras(withHidden) {
    return Object.keys(S.states).filter((i) => i.startsWith('camera.') && (withHidden || !S.cfg.hidden.includes(i))).concat(S.cfg.cameras.map((c) => 'cam:' + c.id));
  }
  function camFootHTML(id) {
    if (id.startsWith('cam:')) {
      const cid = id.slice(4), c = camById(cid) || {};
      const confirm = S.camDel === cid;
      return '<div class="cam-foot"><span class="muted">' + esc(c.kind === 'snapshot' ? 'Image rafraîchie' : 'Flux ajouté') + '</span><span class="row-btns">' +
        (confirm ? '<button class="btn small danger" data-act="cam-del-now" data-id="' + cid + '">' + ic('trash') + 'Confirmer</button><button class="btn small" data-act="cam-del-cancel">Annuler</button>'
          : '<button class="btn small" data-act="cam-edit" data-id="' + cid + '">' + ic('pencil') + 'Modifier</button><button class="btn small danger" data-act="cam-del-ask" data-id="' + cid + '">' + ic('trash') + 'Supprimer</button>') + '</span></div>';
    }
    const hidden = S.cfg.hidden.includes(id);
    return '<div class="cam-foot"><span class="muted">' + (isBlinkCam(id) ? 'Blink · image à chaque mouvement ou à la demande' : esc(platformLabel(id) || 'Home Assistant')) + '</span>' +
      '<button class="btn small" data-act="cam-hide" data-id="' + esc(id) + '">' + ic(hidden ? 'eye' : 'eyeoff') + (hidden ? 'Réafficher' : 'Masquer') + '</button></div>';
  }

  function viewCameras() {
    const cams = allCameras(S.showHiddenCams);
    const nHidden = Object.keys(S.states).filter((i) => i.startsWith('camera.') && S.cfg.hidden.includes(i)).length;
    let h = '<header class="view-head"><div><p class="eyebrow">' + cams.length + ' flux</p><h1>Caméras</h1></div>' +
      '<div class="row-btns"><button class="btn btn-accent" data-act="onvif-new">' + ic('video') + 'Caméra ONVIF</button><button class="btn" data-act="cam-new">' + ic('plus') + 'Flux manuel</button></div></header>';
    h += cams.length ? '<div class="cam-grid">' + cams.map((id) => '<article class="cam-card"><div class="cam-wrap">' + camHTML(id, 'cam-feed') + camOverlay(id) + '</div>' +
      camFootHTML(id) + '</article>').join('') + '</div>'
      : '<div class="empty">Aucune caméra. Ajoute une caméra dans Home Assistant, ou un flux RTSP via go2rtc.</div>';
    if (nHidden) h += '<p class="muted small">' + nHidden + ' caméra' + (nHidden > 1 ? 's masquées' : ' masquée') + '. <button class="link" data-act="cam-show-hidden">' + (S.showHiddenCams ? 'Ne plus les afficher' : 'Les afficher') + '</button></p>';
    h += '<section class="panel"><div class="panel-head"><h2>Caméras RTSP (Tapo C200, Reolink, Imou…)</h2></div><p class="muted">Déclare la caméra dans <code>go2rtc/go2rtc.yaml</code>, puis ajoute le flux ici avec l\'adresse <code>http://127.0.0.1:1984/api/stream.mjpeg?src=nom</code>. Le flux passe par ton NAS : il reste visible depuis l\'extérieur sans ouvrir la caméra sur Internet.</p></section>';
    return h;
  }

  function viewSettings() {
    const mode = S.backend.mode;
    const ha = S.health && S.health.ha;
    let h = '<header class="view-head"><div><p class="eyebrow">Foyer</p><h1>Réglages</h1></div></header>';
    h += '<section class="panel"><div class="panel-head"><h2>Connexion</h2></div><div class="kv">' +
      kv('Source', mode === 'sim' ? 'Simulation dans le navigateur' : 'Home Assistant') +
      kv('État', mode === 'sim' ? 'Aucun appareil réel n\'est piloté' : (ha && ha.connected ? '<span class="ok">Connecté</span>' : '<span class="bad">' + (ha && ha.problem === 'auth' ? 'Jeton refusé' : 'Déconnecté') + '</span>') + (ha && ha.version ? ' · HA ' + esc(ha.version) : '')) +
      kv('Appareils', Object.keys(S.states).length + ' entités') +
      kv('Version de Foyer', esc((S.health && S.health.version) || 'antérieure au 12/10/2026')) + '</div>';
    if (S.health && S.health.ha && S.health.ha.configured) {
      h += '<label class="check"><input id="force-sim" type="checkbox" data-act-change="force-sim" ' + (lsGet('foyer.forceSim') === '1' ? 'checked' : '') + '> Utiliser la simulation sur cet appareil</label>';
    }
    h += '</section>';
    h += setupPanelHTML();
    h += '<section class="panel"><div class="panel-head"><h2>Apparence</h2></div><div class="seg">' +
      [['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map((t) => '<button class="seg-btn ' + (S.cfg.settings.theme === t[0] ? 'is-active' : '') + '" data-act="theme" data-id="' + t[0] + '">' + t[1] + '</button>').join('') + '</div></section>';
    h += '<section class="panel"><div class="panel-head"><h2>Installer l\'application</h2></div>' +
      (S.installEvt ? '<button class="btn btn-accent" data-act="install">' + ic('phone') + 'Installer Foyer</button>'
        : '<p class="muted">Sur Android et ordinateur : menu du navigateur, puis « Installer l\'application ». Sur iPhone : bouton Partager de Safari, puis « Sur l\'écran d\'accueil ». L\'installation demande l\'adresse en HTTPS (voir le README, étape 4).</p>') + '</section>';
    h += '<section class="panel"><div class="panel-head"><h2>Sauvegarde</h2><span class="muted">Pièces, noms, groupes, routines</span></div><div class="row-btns">' +
      '<button class="btn" data-act="export">' + ic('download') + 'Exporter / importer</button>' +
      (mode === 'sim' ? '<button class="btn" data-act="reset-demo">' + ic('trash') + 'Réinitialiser la démo</button>' : '') + '</div></section>';
    if (S.health && S.health.auth) h += '<section class="panel"><button class="btn" data-act="logout">' + ic('logout') + 'Se déconnecter</button></section>';
    return h;
  }
  function setupPanelHTML() {
    if (!S.setup) return '';
    const st = S.setupStatus;
    if (!st) { loadSetupStatus(); return '<section class="panel"><div class="panel-head"><h2>Home Assistant</h2></div><p class="muted">Vérification…</p></section>'; }
    let h = '<section class="panel"><div class="panel-head"><h2>Home Assistant</h2><span class="muted">' +
      (st.sim ? 'Simulation' : !st.reachable ? 'Démarrage en cours' : st.connected ? 'Relié' + (st.version ? ' · version ' + esc(st.version) : '') : st.configured ? 'Relié, connexion en cours' : 'Pas encore relié') + '</span></div>';
    if (!st.configured) {
      h += '<p class="muted">' + (st.onboarded ? 'Connecte Foyer à ton compte Home Assistant.' : 'Home Assistant vient d\'être installé : Foyer va créer ton compte et se relier tout seul.') + '</p>' +
        '<div class="row-btns"><button class="btn btn-accent" data-act="ha-link">' + ic('wifi') + 'Relier Home Assistant</button></div>';
    } else {
      h += '<div class="row-btns"><button class="btn btn-accent" data-act="integrations">' + ic('plus') + 'Marques et intégrations</button>' +
        (st.hacs && st.hacs.canInstall && !st.hacs.installed ? '<button class="btn" data-act="hacs-install">' + ic('download') + 'Installer HACS</button>' : '') +
        (st.hacs && st.hacs.installed ? '<button class="btn" data-act="flow-start" data-id="hacs" data-name="HACS">' + ic('layers') + 'Configurer HACS</button>' : '') + '</div>' +
        '<p class="muted small">HACS donne accès aux intégrations de la communauté (Petkit, Tuya local…). Son installation redémarre Home Assistant (environ une minute).</p>';
      if (st.tokenSource === 'assistant') h += '<button class="link small" data-act="ha-link">Relier un autre compte Home Assistant</button>';
    }
    return h + '</section>';
  }
  function loadSetupStatus() {
    if (S.setupLoading) return;
    S.setupLoading = true;
    Promise.resolve(S.setup.status()).then((st) => { S.setupStatus = st; }).catch(() => { S.setupStatus = { reachable: false }; })
      .finally(() => { S.setupLoading = false; scheduleRender(); });
  }

  const kv = (k, v) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>';

  /* ------------------------------------------------------------------ rendu : panneaux (sheets) */
  function sheetHTML() {
    const sh = S.sheet;
    if (!sh) return '';
    const f = { device: sheetDevice, group: sheetGroup, routine: sheetRoutine, card: sheetCard, addcard: sheetAddCard, room: sheetRoom, camera: sheetCamera, camform: sheetCamForm, export: sheetExport,
      halink: sheetHALink, integrations: sheetIntegrations, flow: sheetFlow, entrydevices: sheetEntryDevices, onvif: sheetOnvif, thermo: sheetThermo, house: sheetHouse, houseprog: sheetHouseProg }[sh.type];
    if (!f) return '';
    const inner = f(sh);
    return '<div class="scrim" data-act="sheet-close"></div><div class="sheet ' + (sh.type === 'camera' ? 'sheet-wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(inner.title) + '">' +
      '<header class="sheet-head"><h2>' + inner.title + '</h2><button class="icon-btn" data-act="sheet-close" aria-label="Fermer">' + ic('x') + '</button></header>' +
      '<div class="sheet-body">' + inner.body + '</div>' + (inner.foot ? '<footer class="sheet-foot">' + inner.foot + '</footer>' : '') + '</div>';
  }

  function sheetDevice(sh) {
    const id = sh.id, s = st(id), a = attrs(id), d = domain(id);
    let b = '';
    if (!s) return { title: 'Appareil introuvable', body: '<p class="muted">' + esc(id) + ' n\'existe plus dans Home Assistant.</p>' };
    b += '<div class="dev-hero ' + (isOn(id) ? 'is-on' : '') + '" ' + (lightColor(id) ? 'style="--glow:' + lightColor(id) + '"' : '') + '><span class="tile-ico big">' + ic(iconOf(id)) + '</span>' +
      '<div class="grow"><b class="big-state">' + esc(fmtState(id)) + '</b><span class="muted">' + esc(platformLabel(id) || d) + ' · modifié ' + esc(ago(s.last_changed)) + '</span></div>' +
      (canToggle(id) ? '<button class="switch big ' + (isOn(id) ? 'is-on' : '') + '" data-act="toggle" data-id="' + esc(id) + '" role="switch" aria-checked="' + isOn(id) + '" aria-label="Basculer"><i></i></button>' : '') + '</div>';

    if (d === 'light') {
      const pct = Math.round((a.brightness || 255) / 2.55);
      b += rangeRow('Luminosité', 'bri', 1, 100, isOn(id) ? pct : 0, '%', 'data-id="' + esc(id) + '" data-action="brightness"');
      const modes = a.supported_color_modes || [];
      if (modes.some((m) => ['hs', 'rgb', 'xy', 'rgbw', 'rgbww'].includes(m))) {
        b += '<div class="field"><span class="lbl">Couleur</span><div class="swatches">' +
          ['#ffc480', '#ffe2b8', '#f4f7ff', '#ff6b4a', '#ffb02e', '#4ade80', '#38bdf8', '#a78bfa', '#f472b6'].map((c) =>
            '<button class="swatch" style="background:' + c + '" data-act="color" data-id="' + esc(id) + '" data-val="' + c + '" aria-label="Couleur ' + c + '"></button>').join('') +
          '<input id="color-pick" type="color" class="swatch" data-act-change="color" data-id="' + esc(id) + '" value="#ffc480" aria-label="Couleur personnalisée"></div></div>';
      }
      if (modes.includes('color_temp')) {
        b += '<div class="field"><span class="lbl">Blanc</span><div class="seg">' + [[2700, 'Chaud'], [4000, 'Neutre'], [6000, 'Froid']].map((k) =>
          '<button class="seg-btn" data-act="ctemp" data-id="' + esc(id) + '" data-val="' + k[0] + '">' + k[1] + '</button>').join('') + '</div></div>';
      }
    }
    if (modeInfo(id)) b += '<div class="field"><span class="lbl">' + (d === 'climate' ? 'Mode de chauffe' : 'Mode') + '</span>' + modeButtons(id, 'seg') + '</div>';
    if (d === 'climate' && a.temperature != null && s.state !== 'off') {
      b += rangeRow('Température de consigne', 'ctemp', a.min_temp || 7, a.max_temp || 30, a.temperature, '°C', 'step="' + (a.target_temp_step || 0.5) + '" data-id="' + esc(id) + '" data-action="temperature"');
    }
    if (d === 'humidifier') {
      b += '<div class="stat-row"><div><span class="lbl">Humidité actuelle</span><b>' + (a.current_humidity != null ? a.current_humidity + ' %' : '–') + '</b></div><div><span class="lbl">Objectif</span><b>' + a.humidity + ' %</b></div></div>';
      b += rangeRow('Humidité cible', 'hum', a.min_humidity || 30, a.max_humidity || 80, a.humidity, '%', 'data-id="' + esc(id) + '" data-action="humidity"');
      if (a.available_modes && a.available_modes.length) {
        b += '<div class="field"><span class="lbl">Mode</span><div class="seg">' + a.available_modes.map((m) =>
          '<button class="seg-btn ' + (a.mode === m ? 'is-active' : '') + '" data-act="mode" data-id="' + esc(id) + '" data-val="' + esc(m) + '">' + esc(m) + '</button>').join('') + '</div></div>';
      }
    }
    if (d === 'cover') {
      b += '<div class="row-btns"><button class="btn" data-act="cover" data-id="' + esc(id) + '" data-val="open">' + ic('up') + 'Ouvrir</button><button class="btn" data-act="cover" data-id="' + esc(id) + '" data-val="stop">Stop</button><button class="btn" data-act="cover" data-id="' + esc(id) + '" data-val="close">' + ic('down') + 'Fermer</button></div>';
      if (a.current_position != null) b += rangeRow('Position', 'pos', 0, 100, a.current_position, '%', 'data-id="' + esc(id) + '" data-action="position"');
    }
    if (d === 'button' || d === 'input_button') b += '<button class="btn btn-accent wide" data-act="press" data-id="' + esc(id) + '">' + ic('sparkles') + 'Appuyer</button>';
    if (isFeeder(id)) {
      const fi = feederInfo(id);
      b += '<div class="field"><span class="lbl">Servir maintenant</span>' + feederControlsHTML(id, null, true) +
        '<small class="muted">Les repas programmés restent réglés dans l\'application du distributeur : ainsi ton chat mange même si le NAS ou Internet est coupé. Pour un repas depuis Foyer à heure fixe, crée une routine « Servir (portions) ».</small></div>';
      if (fi.sib.length) b += '<div class="field"><span class="lbl">Infos du distributeur</span><div class="chips">' + fi.sib.filter((x) => /^(sensor|binary_sensor|switch|number|select)$/.test(domain(x)) && st(x)).map((x) =>
        '<button class="chip chip-act" data-act="open" data-id="' + esc(x) + '">' + ic(iconOf(x)) + esc(nameOf(x)) + ' <b>' + esc(fmtState(x)) + '</b></button>').join('') + '</div></div>';
    } else if ((d === 'number' || d === 'input_number') && numberOf(id) !== null) {
      const step = +a.step || 1;
      b += rangeRow('Valeur', 'num', a.min != null ? a.min : 0, a.max != null ? a.max : 100, numberOf(id), a.unit_of_measurement || '', 'step="' + step + '" data-id="' + esc(id) + '" data-action="set_value"');
    }
    if (d === 'camera') b += '<div class="cam-wrap sheet-cam">' + camHTML(id, 'cam-feed', true) + camOverlay(id, { full: false, snap: false }) + '</div>' + (isBlinkCam(id) ? '<div class="row-btns">' + blinkButtons(id) + '</div>' : '');
    if (d === 'alarm_control_panel') b += alarmButtons(id, 'btn');
    if (d === 'sensor' && numberOf(id) !== null) {
      const hours = sh.hours || 24;
      b += '<div class="field"><div class="lbl-row"><span class="lbl">Historique</span><div class="seg small">' + [6, 24, 72].map((x) =>
        '<button class="seg-btn ' + (hours === x ? 'is-active' : '') + '" data-act="hist-range" data-val="' + x + '">' + (x < 24 ? x + ' h' : x / 24 + ' j') + '</button>').join('') + '</div></div>' +
        chartSVG(getHist(id, hours), { w: 520, h: 180, full: true, cls: 'big-chart', key: 'fiche:' + id, unit: a.unit_of_measurement || '' }) + '</div>';
    }

    b += '<div class="divider"></div><div class="field"><label class="lbl" for="dev-name">Nom affiché</label><input id="dev-name" class="input" value="' + esc(nameOf(id)) + '" data-act-change="rename" data-id="' + esc(id) + '" placeholder="' + esc(a.friendly_name || id) + '"></div>';
    b += '<div class="field"><label class="lbl" for="dev-room">Pièce</label><select id="dev-room" class="input" data-act-change="place" data-id="' + esc(id) + '"><option value="">Non placé</option>' +
      S.cfg.rooms.map((r) => '<option value="' + r.id + '"' + (r.id === roomOf(id) ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') + '</select></div>';
    b += iconPicker('dev-icon', iconOf(id), 'data-id="' + esc(id) + '"');
    b += '<p class="muted small mono">' + esc(id) + '</p>';
    return { title: esc(nameOf(id)), body: b };
  }

  function rangeRow(label, key, min, max, val, unit, data) {
    return '<div class="field"><div class="lbl-row"><label class="lbl" for="rg-' + key + '">' + label + '</label><output id="out-' + key + '">' + val + ' ' + unit + '</output></div>' +
      '<input id="rg-' + key + '" type="range" min="' + min + '" max="' + max + '" value="' + val + '" data-range="' + key + '" data-unit="' + unit + '" ' + data + '></div>';
  }

  function iconPicker(fieldId, current, data) {
    return '<div class="field"><span class="lbl">Icône</span><div class="icon-pick" id="' + fieldId + '">' + ICON_CHOICES.map((n) =>
      '<button class="icon-opt ' + (n === current ? 'is-active' : '') + '" data-act="pick-icon" data-val="' + n + '" ' + data + ' aria-label="Icône ' + n + '">' + ic(n) + '</button>').join('') + '</div></div>';
  }

  function sheetGroup(sh) {
    const g = sh.draft;
    const q = (sh.q || '').toLowerCase();
    const ents = allEntities().filter((id) => canToggle(id) && !id.startsWith('group:') && (!q || nameOf(id).toLowerCase().includes(q)));
    let b = '<div class="field"><label class="lbl" for="g-name">Nom du groupe</label><input id="g-name" class="input" value="' + esc(g.name) + '" data-draft="name" placeholder="Ex. Toutes les lumières"></div>';
    b += '<div class="field"><span class="lbl">Icône</span><div class="icon-pick">' + ICON_CHOICES.map((n) =>
      '<button class="icon-opt ' + (n === g.icon ? 'is-active' : '') + '" data-act="draft-icon" data-val="' + n + '" aria-label="Icône ' + n + '">' + ic(n) + '</button>').join('') + '</div></div>';
    b += '<div class="field"><span class="lbl">Appareils (' + g.members.length + ')</span><label class="search">' + ic('search') + '<input id="g-search" type="search" placeholder="Filtrer" value="' + esc(sh.q || '') + '" data-sheetq="1"></label>' +
      '<div class="check-list">' + ents.map((id) => '<label class="check"><input type="checkbox" data-act-change="g-member" data-id="' + esc(id) + '" ' + (g.members.includes(id) ? 'checked' : '') + '>' +
        ic(iconOf(id)) + '<span>' + esc(nameOf(id)) + '</span><small class="muted">' + esc((S.cfg.rooms.find((r) => r.id === roomOf(id)) || {}).name || '') + '</small></label>').join('') + '</div></div>';
    const foot = (sh.isNew ? '' : '<button class="btn danger" data-act="group-del">' + ic('trash') + 'Supprimer</button>') +
      '<button class="btn btn-accent" data-act="group-save">' + ic('check') + 'Enregistrer</button>';
    return { title: sh.isNew ? 'Nouveau groupe' : 'Modifier le groupe', body: b, foot };
  }

  function targetOptions(selected, filter) {
    const groups = S.cfg.groups.map((g) => ['group:' + g.id, '◆ ' + g.name]);
    const ents = allEntities().filter(filter || (() => true)).map((id) => [id, nameOf(id)]);
    return (groups.length ? '<optgroup label="Groupes">' + groups.map((o) => '<option value="' + esc(o[0]) + '"' + (o[0] === selected ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</optgroup>' : '') +
      '<optgroup label="Appareils">' + ents.map((o) => '<option value="' + esc(o[0]) + '"' + (o[0] === selected ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</optgroup>';
  }
  function entityOptions(selected) {
    return allEntities().map((id) => '<option value="' + esc(id) + '"' + (id === selected ? ' selected' : '') + '>' + esc(nameOf(id)) + '</option>').join('');
  }
  const OPS = ['>', '<', '=', '!=', '>=', '<='];
  const DAYS = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];

  function condRow(c, path, i) {
    const cur = st(c.entity);
    return '<div class="rule"><select class="input" data-rf="' + path + '.' + i + '.entity" data-rerender="1" aria-label="Appareil">' + entityOptions(c.entity) + '</select>' +
      '<div class="rule-line"><select class="input op" data-rf="' + path + '.' + i + '.op" aria-label="Comparaison">' + OPS.map((o) => '<option' + (o === c.op ? ' selected' : '') + '>' + o + '</option>').join('') + '</select>' +
      '<input class="input" data-rf="' + path + '.' + i + '.value" value="' + esc(c.value) + '" placeholder="valeur" aria-label="Valeur">' +
      '<button class="icon-btn" data-act="r-del" data-path="' + path + '" data-i="' + i + '" aria-label="Supprimer">' + ic('trash') + '</button></div>' +
      (cur ? '<small class="muted">Actuellement : ' + esc(cur.state) + (cur.attributes.unit_of_measurement ? ' ' + esc(cur.attributes.unit_of_measurement) : '') + '</small>' : '') + '</div>';
  }

  function routineModeSelect(a, i) {
    const ids = E.resolveTargets(a.target, S.cfg);
    const opts = [];
    ids.forEach((x) => { const m = modeInfo(x); if (m) m.options.forEach((o) => { if (!opts.includes(o)) opts.push(o); }); });
    if (!opts.length) return '<input class="input" data-rf="actions.' + i + '.value" value="' + esc(a.value) + '" placeholder="mode" aria-label="Mode">';
    if (a.value == null || !opts.includes(a.value)) a.value = opts[0];
    return '<select class="input" data-rf="actions.' + i + '.value" aria-label="Mode">' + opts.map((o) => '<option value="' + esc(o) + '"' + (o === a.value ? ' selected' : '') + '>' + esc(modeLabel(o)) + '</option>').join('') + '</select>';
  }

  function sheetRoutine(sh) {
    const r = sh.draft;
    let b = '<div class="field"><label class="lbl" for="r-name">Nom</label><input id="r-name" class="input" data-rf="name" value="' + esc(r.name) + '" placeholder="Ex. Bonne nuit"></div>';
    b += '<div class="field"><span class="lbl">Icône</span><div class="icon-pick">' + ['zap', 'sun', 'moon', 'flame', 'droplets', 'cat', 'door', 'bulb', 'bell', 'home', 'clock', 'sparkles', 'thermo'].map((n) =>
      '<button class="icon-opt ' + (n === r.icon ? 'is-active' : '') + '" data-act="draft-icon" data-val="' + n + '" aria-label="Icône ' + n + '">' + ic(n) + '</button>').join('') + '</div></div>';

    b += '<h3 class="step-title"><span>Quand</span></h3>';
    b += (r.triggers || []).map((t, i) => {
      if (t.type === 'time') {
        return '<div class="rule"><div class="rule-line"><select class="input" data-rf="triggers.' + i + '.type" data-rerender="1" aria-label="Type"><option value="time" selected>À une heure</option><option value="state">Selon un appareil</option></select>' +
          '<input type="time" class="input" data-rf="triggers.' + i + '.at" value="' + esc(t.at) + '" aria-label="Heure">' +
          '<button class="icon-btn" data-act="r-del" data-path="triggers" data-i="' + i + '" aria-label="Supprimer">' + ic('trash') + '</button></div>' +
          '<div class="days">' + DAYS.map((d) => '<button class="day ' + ((!t.days || !t.days.length || t.days.includes(d[0])) ? 'is-active' : '') + '" data-act="r-day" data-i="' + i + '" data-val="' + d[0] + '">' + d[1] + '</button>').join('') + '</div></div>';
      }
      return '<div class="rule"><div class="rule-line"><select class="input" data-rf="triggers.' + i + '.type" data-rerender="1" aria-label="Type"><option value="time">À une heure</option><option value="state" selected>Selon un appareil</option></select></div>' +
        condRow(t, 'triggers', i).replace('<div class="rule">', '<div class="rule nested">') + '</div>';
    }).join('');
    b += '<div class="row-btns"><button class="btn small" data-act="r-add" data-path="triggers" data-val="time">' + ic('clock') + 'Heure</button><button class="btn small" data-act="r-add" data-path="triggers" data-val="state">' + ic('activity') + 'État d\'un appareil</button></div>';
    if (!r.triggers || !r.triggers.length) b += '<p class="muted small">Sans déclencheur, la routine se lance à la main, depuis l\'accueil.</p>';

    b += '<h3 class="step-title"><span>Seulement si</span><small class="muted">facultatif</small></h3>';
    b += (r.conditions || []).map((c, i) => condRow(c, 'conditions', i)).join('');
    b += '<div class="row-btns"><button class="btn small" data-act="r-add" data-path="conditions">' + ic('plus') + 'Condition</button></div>';

    b += '<h3 class="step-title"><span>Alors</span></h3>';
    b += (r.actions || []).map((a, i) => {
      let inner = '';
      const typeSel = '<select class="input" data-rf="actions.' + i + '.type" data-rerender="1" aria-label="Type d\'action"><option value="device"' + (a.type === 'device' ? ' selected' : '') + '>Piloter</option><option value="delay"' + (a.type === 'delay' ? ' selected' : '') + '>Attendre</option><option value="notify"' + (a.type === 'notify' ? ' selected' : '') + '>Me notifier</option></select>';
      if (a.type === 'device') {
        const key = a.target && a.target.startsWith('group:') ? 'group.x' : a.target;
        const acts = actionsFor(key);
        inner = '<select class="input" data-rf="actions.' + i + '.target" data-rerender="1" aria-label="Appareil">' + targetOptions(a.target, (id) => actionsFor(id).length) + '</select>' +
          '<div class="rule-line"><select class="input" data-rf="actions.' + i + '.action" data-rerender="1" aria-label="Action">' + acts.map((x) => '<option value="' + x + '"' + (x === a.action ? ' selected' : '') + '>' + E.ACTION_LABELS[x] + '</option>').join('') + '</select>' +
          (['brightness', 'humidity', 'temperature', 'set_value', 'feed'].includes(a.action) ? '<input class="input num" type="number"' + (a.action === 'feed' ? ' min="1" step="1"' : '') + ' data-rf="actions.' + i + '.value" value="' + esc(a.value != null && a.value !== '' ? a.value : (a.action === 'feed' ? 1 : '')) + '" aria-label="' + (a.action === 'feed' ? 'Portions' : 'Valeur') + '">' + (a.action === 'feed' ? '<span class="muted">portions</span>' : '') : '') +
          (['preset', 'select_option'].includes(a.action) ? routineModeSelect(a, i) : '') +
          (a.action === 'color' ? '<input class="input num" type="color" data-rf="actions.' + i + '.value" value="' + esc(a.value || '#ffc480') + '" aria-label="Couleur">' : '') + '</div>';
      } else if (a.type === 'delay') {
        inner = '<div class="rule-line"><input class="input num" type="number" min="1" data-rf="actions.' + i + '.seconds" value="' + esc(a.seconds) + '" aria-label="Durée"><span class="muted">secondes</span></div>';
      } else {
        inner = '<input class="input" data-rf="actions.' + i + '.message" value="' + esc(a.message) + '" placeholder="Message" aria-label="Message">';
      }
      return '<div class="rule"><div class="rule-line"><span class="step-n">' + (i + 1) + '</span>' + typeSel +
        '<button class="icon-btn" data-act="r-move" data-i="' + i + '" data-dir="-1" aria-label="Monter">' + ic('up') + '</button>' +
        '<button class="icon-btn" data-act="r-del" data-path="actions" data-i="' + i + '" aria-label="Supprimer">' + ic('trash') + '</button></div>' + inner + '</div>';
    }).join('');
    b += '<div class="row-btns"><button class="btn small" data-act="r-add" data-path="actions" data-val="device">' + ic('power') + 'Piloter</button><button class="btn small" data-act="r-add" data-path="actions" data-val="delay">' + ic('clock') + 'Attendre</button><button class="btn small" data-act="r-add" data-path="actions" data-val="notify">' + ic('bell') + 'Notification</button></div>';

    const foot = (sh.isNew ? '' : '<button class="btn danger" data-act="routine-del">' + ic('trash') + 'Supprimer</button>') +
      '<button class="btn" data-act="routine-test">' + ic('play') + 'Tester</button><button class="btn btn-accent" data-act="routine-save">' + ic('check') + 'Enregistrer</button>';
    return { title: sh.isNew ? 'Nouvelle routine' : 'Modifier la routine', body: b, foot };
  }

  function cardById(cid) { for (const k of Object.keys(S.cfg.cards)) { const c = (S.cfg.cards[k] || []).find((x) => x.id === cid); if (c) return c; } return null; }
  function findCard(roomId, cid) { return (S.cfg.cards[roomId] || []).find((c) => c.id === cid); }

  function sheetCard(sh) {
    const card = findCard(sh.room, sh.cid);
    if (!card) return { title: 'Tuile', body: '' };
    const prefix = card.target.split('.')[1] ? card.target.split('.')[1].split('_')[0] : '';
    const q = (sh.q || '').toLowerCase();
    const ents = allEntities().filter((id) => id !== card.target && (!q || nameOf(id).toLowerCase().includes(q)))
      .sort((a, b) => (b.includes(prefix) - a.includes(prefix)) || (card.extras.includes(b) - card.extras.includes(a)));
    let b = '<div class="field"><span class="lbl">Taille</span><div class="seg">' + [['s', 'Petite'], ['m', 'Large'], ['l', 'Grande']].map((x) =>
      '<button class="seg-btn ' + ((card.size || 's') === x[0] ? 'is-active' : '') + '" data-act="card-setsize" data-val="' + x[0] + '">' + x[1] + '</button>').join('') + '</div></div>';
    b += '<div class="field"><span class="lbl">Infos et boutons secondaires (' + card.extras.length + ')</span><p class="muted small">Affiche par exemple le niveau du bac et un bouton « Nettoyer » sur la tuile de la litière.</p>' +
      '<label class="search">' + ic('search') + '<input id="card-search" type="search" placeholder="Filtrer" value="' + esc(sh.q || '') + '" data-sheetq="1"></label><div class="check-list">' +
      ents.slice(0, 60).map((id) => '<label class="check"><input type="checkbox" data-act-change="card-extra" data-id="' + esc(id) + '" ' + (card.extras.includes(id) ? 'checked' : '') + '>' + ic(iconOf(id)) + '<span>' + esc(nameOf(id)) + '</span><small class="muted">' + esc(fmtState(id)) + '</small></label>').join('') + '</div></div>';
    return { title: 'Tuile : ' + esc(nameOf(card.target)), body: b, foot: '<button class="btn danger" data-act="card-del" data-room="' + sh.room + '" data-cid="' + sh.cid + '">' + ic('trash') + 'Retirer du tableau</button><button class="btn btn-accent" data-act="sheet-close">' + ic('check') + 'Terminé</button>' };
  }

  function sheetAddCard(sh) {
    const inRoom = new Set((S.cfg.cards[sh.room] || []).map((c) => c.target));
    const q = (sh.q || '').toLowerCase();
    const targets = S.cfg.thermostats.map((t) => 'thermo:' + t.id).concat(S.cfg.groups.map((g) => 'group:' + g.id), S.cfg.cameras.map((c) => 'cam:' + c.id), allEntities())
      .filter((t) => !inRoom.has(t) && (!q || nameOf(t).toLowerCase().includes(q) || t.includes(q)));
    const unplaced = targets.filter((t) => !roomOf(t));
    const rest = targets.filter((t) => roomOf(t));
    const row = (t) => '<button class="pick-row" data-act="add-target" data-id="' + esc(t) + '"><span class="tile-ico">' + ic(iconOf(t)) + '</span><span class="grow"><b>' + esc(nameOf(t)) + '</b><small class="muted">' + esc(fmtState(t)) + (platformLabel(t) ? ' · ' + esc(platformLabel(t)) : '') + '</small></span>' + ic('plus') + '</button>';
    let b = '<label class="search">' + ic('search') + '<input id="add-search" type="search" placeholder="Rechercher" value="' + esc(sh.q || '') + '" data-sheetq="1"></label>';
    if (unplaced.length) b += '<h3 class="step-title"><span>Pas encore placés</span></h3>' + unplaced.map(row).join('');
    if (rest.length) b += '<h3 class="step-title"><span>Déjà dans une autre pièce</span></h3>' + rest.map(row).join('');
    if (!targets.length) b += '<p class="muted">Tout est déjà là. Ajoute de nouvelles marques dans Home Assistant pour voir plus d\'appareils.</p>';
    const room = S.cfg.rooms.find((r) => r.id === sh.room);
    return { title: 'Ajouter à ' + esc(room ? room.name : ''), body: b };
  }

  function sheetRoom(sh) {
    const r = sh.draft;
    let b = '<div class="field"><label class="lbl" for="room-name">Nom de la pièce</label><input id="room-name" class="input" data-draft="name" value="' + esc(r.name) + '" placeholder="Ex. Cuisine"></div>';
    b += '<div class="field"><span class="lbl">Icône</span><div class="icon-pick">' + ROOM_ICONS.map((n) =>
      '<button class="icon-opt ' + (n === r.icon ? 'is-active' : '') + '" data-act="draft-icon" data-val="' + n + '" aria-label="Icône ' + n + '">' + ic(n) + '</button>').join('') + '</div></div>';
    if (!sh.isNew && sh.confirmDel) b += '<p class="warn-box">' + ic('warn') + 'Supprimer « ' + esc(r.name) + ' » retire ses tuiles du tableau de bord. Les appareils restent dans Home Assistant.</p>';
    const foot = (sh.isNew ? '' : '<button class="btn danger" data-act="room-del">' + ic('trash') + (sh.confirmDel ? 'Confirmer la suppression' : 'Supprimer') + '</button>') +
      '<button class="btn btn-accent" data-act="room-save">' + ic('check') + 'Enregistrer</button>';
    return { title: sh.isNew ? 'Nouvelle pièce' : 'Modifier la pièce', body: b, foot };
  }

  function sheetCamera(sh) {
    const blink = isBlinkCam(sh.id);
    return { title: esc(nameOf(sh.id)), body: '<div class="cam-wrap sheet-cam">' + camHTML(sh.id, 'cam-feed', true) + camOverlay(sh.id, { full: false, snap: false, label: blink ? 'Dernière image' : 'En direct' }) + '</div>' +
      '<div class="row-btns"><button class="btn" data-act="fullscreen">' + ic('expand') + 'Plein écran</button>' + (blink ? blinkButtons(sh.id) : '') + '</div>' +
      (blink ? '<p class="muted small">Blink ne permet pas le direct en dehors de son application. L\'image se met à jour à chaque mouvement détecté, ou quand tu prends une photo. Chaque photo consomme un peu de batterie.</p>' : '') };
  }
  function blinkButtons(id) {
    return '<button class="btn" data-act="cam-snap" data-id="' + esc(id) + '">' + ic('aperture') + 'Prendre une photo</button>' +
      '<button class="btn" data-act="cam-rec" data-id="' + esc(id) + '">' + ic('rec') + 'Enregistrer un clip</button>';
  }

  function sheetCamForm(sh) {
    const c = sh.draft;
    let b = '<div class="field"><label class="lbl" for="cam-name">Nom</label><input id="cam-name" class="input" data-draft="name" value="' + esc(c.name) + '" placeholder="Ex. Entrée"></div>' +
      '<div class="field"><span class="lbl">Type de flux</span><div class="seg">' + [['mjpeg', 'Vidéo MJPEG'], ['snapshot', 'Image rafraîchie']].map((k) =>
        '<button class="seg-btn ' + (c.kind === k[0] ? 'is-active' : '') + '" data-act="cam-kind" data-val="' + k[0] + '">' + k[1] + '</button>').join('') + '</div></div>' +
      '<div class="field"><label class="lbl" for="cam-url">Adresse du flux (vue depuis le NAS)</label><input id="cam-url" class="input mono" data-draft="url" value="' + esc(c.url) + '" placeholder="http://127.0.0.1:1984/api/stream.mjpeg?src=entree"></div>' +
      (c.kind === 'snapshot' ? '<div class="field"><label class="lbl" for="cam-ref">Rafraîchir toutes les (secondes)</label><input id="cam-ref" class="input num" type="number" min="1" data-draft="refresh" value="' + esc(c.refresh || 5) + '"></div>' : '') +
      '<p class="muted small">Le serveur Foyer va chercher le flux lui-même : l\'adresse peut rester privée à ton réseau.</p>';
    const foot = (sh.isNew ? '' : '<button class="btn danger" data-act="cam-del">' + ic('trash') + 'Supprimer</button>') + '<button class="btn btn-accent" data-act="cam-save">' + ic('check') + 'Enregistrer</button>';
    return { title: sh.isNew ? 'Ajouter un flux vidéo' : 'Modifier le flux', body: b, foot };
  }

  function sheetExport() {
    const json = JSON.stringify(S.cfg, null, 2);
    const b = '<div class="field"><label class="lbl" for="exp-json">Configuration actuelle</label><textarea id="exp-json" class="input mono" rows="8" readonly>' + esc(json) + '</textarea></div>' +
      '<div class="row-btns"><button class="btn" data-act="copy-cfg">' + ic('copy') + 'Copier</button>' + (S.backend.mode === 'ha' ? '<button class="btn" data-act="dl-cfg">' + ic('download') + 'Télécharger</button>' : '') + '</div>' +
      '<div class="field"><label class="lbl" for="imp-json">Importer une configuration</label><textarea id="imp-json" class="input mono" rows="5" placeholder="Colle ici un fichier exporté"></textarea></div>';
    return { title: 'Sauvegarde', body: b, foot: '<button class="btn btn-accent" data-act="import-cfg">' + ic('upload') + 'Importer et remplacer</button>' };
  }

  /* ------------------------------------------------------------------ assistant d'installation */
  const RealSetup = {
    status: () => api('GET', '/api/setup/status'),
    link: (b) => api('POST', '/api/setup/link', b),
    integrations: () => api('GET', '/api/setup/integrations'),
    start: (h) => api('POST', '/api/setup/flows', { handler: h }),
    get: (id) => api('GET', '/api/setup/flows/' + id),
    poll: (id) => api('GET', '/api/setup/flows/' + id),
    step: (id, data) => api('POST', '/api/setup/flows/' + id, { data }),
    abort: (id) => api('DELETE', '/api/setup/flows/' + id),
    removeEntry: (id) => api('DELETE', '/api/setup/entries/' + id),
    reloadEntry: (id) => api('POST', '/api/setup/entries/' + id + '/reload'),
    entryDevices: (id) => api('GET', '/api/setup/entries/' + id + '/devices'),
    enableEntity: (id) => api('POST', '/api/setup/entities/enable', { entity_id: id }),
    installHacs: () => api('POST', '/api/setup/hacs')
  };

  function sheetHALink(sh) {
    const st = sh.status;
    const v = sh.values || {};
    const err = sh.error ? '<p class="warn-box">' + ic('warn') + esc(sh.error) + '</p>' : '';
    if (!st) return { title: 'Relier Home Assistant', body: '<p class="muted">Vérification de Home Assistant…</p>' };
    if (st.tokenSource === 'env') return { title: 'Relier Home Assistant', body: '<p>Foyer utilise le jeton indiqué dans le fichier <code>.env</code> (HA_TOKEN). Pour passer par l\'assistant, vide cette ligne et redémarre le conteneur <code>foyer</code>.</p>' };
    if (!st.reachable) return { title: 'Relier Home Assistant', body: '<p>Home Assistant ne répond pas encore. Au premier démarrage, il lui faut une à deux minutes.</p>' + err,
      foot: '<button class="btn btn-accent" data-act="ha-link">' + ic('wifi') + 'Réessayer</button>' };
    const field = (id, label, type, val, hint, auto) => '<div class="field"><label class="lbl" for="hl-' + id + '">' + label + '</label><input id="hl-' + id + '" class="input" type="' + type + '" data-hl="' + id + '" value="' + esc(val || '') + '" autocomplete="' + (auto || 'off') + '"' + (type === 'text' ? ' autocapitalize="none"' : '') + '>' + (hint ? '<small class="muted">' + hint + '</small>' : '') + '</div>';
    let b = '', title;
    if (sh.step === 'mfa') {
      title = 'Code de vérification';
      b = '<p class="muted">Ton compte Home Assistant demande un code à usage unique (application d\'authentification).</p>' + field('code', 'Code à 6 chiffres', 'text', '', '', 'one-time-code');
    } else if (!st.onboarded) {
      title = 'Créer ton compte Home Assistant';
      b = '<p class="muted">Home Assistant vient d\'être installé. Foyer crée ton compte administrateur, règle la langue et le fuseau horaire, puis se relie tout seul. Garde ces identifiants : ils servent aussi pour l\'appli Home Assistant (notifications).</p>' +
        field('name', 'Ton prénom', 'text', v.name, '', 'given-name') +
        field('username', 'Identifiant', 'text', v.username, 'Minuscules sans accents, chiffres, point ou tiret.', 'username') +
        field('password', 'Mot de passe', 'password', '', 'Au moins 8 caractères. Différent de celui de Foyer.', 'new-password');
    } else {
      title = 'Relier Home Assistant';
      b = '<p class="muted">Connecte-toi avec ton compte Home Assistant. Foyer crée un jeton d\'accès pour lui-même ; ton mot de passe n\'est pas enregistré.</p>' +
        field('username', 'Identifiant Home Assistant', 'text', v.username, '', 'username') + field('password', 'Mot de passe', 'password', '', '', 'current-password');
    }
    return { title, body: b + err, foot: '<button class="btn btn-accent" data-act="ha-link-submit"' + (sh.busy ? ' disabled' : '') + '>' + ic('check') + (sh.busy ? 'Connexion…' : st.onboarded || sh.step === 'mfa' ? 'Relier' : 'Créer et relier') + '</button>' };
  }

  function sheetIntegrations(sh) {
    const d = sh.data;
    if (!d) return { title: 'Marques et intégrations', body: sh.error ? '<p class="warn-box">' + ic('warn') + esc(sh.error) + '</p>' : '<p class="muted">Chargement de la liste…</p>' };
    const q = (sh.q || '').trim().toLowerCase();
    const STATE = { loaded: ['ok', 'Active'], setup_error: ['bad', 'Erreur'], setup_retry: ['bad', 'Nouvel essai'], not_loaded: ['', 'Arrêtée'], failed_unload: ['bad', 'Erreur'], migration_error: ['bad', 'Erreur'] };
    let b = '<label class="search">' + ic('search') + '<input id="int-search" type="search" placeholder="Rechercher une marque (ex. Xiaomi, Shelly…)" value="' + esc(sh.q || '') + '" data-sheetq="1"></label>';
    const entries = d.entries.filter((e) => !q || (e.name + ' ' + e.title).toLowerCase().includes(q));
    if (entries.length) {
      b += '<h3 class="step-title"><span>Installées</span></h3><div class="int-list">' + entries.map((e) => {
        const s2 = STATE[e.state] || ['', e.state];
        return '<div class="int-row"><div class="grow"><b>' + esc(e.title || e.name) + '</b><small class="muted">' + esc(e.name) + ' · <span class="' + s2[0] + '">' + s2[1] + '</span></small></div>' +
          (sh.confirmDel === e.entry_id
            ? '<button class="btn small danger" data-act="entry-del" data-id="' + e.entry_id + '">Confirmer</button><button class="btn small" data-act="entry-del-cancel">Annuler</button>'
            : '<button class="btn small" data-act="entry-devices" data-id="' + e.entry_id + '" data-name="' + esc(e.title || e.name) + '">' + ic('list') + 'Appareils</button>' +
              '<button class="btn small" data-act="entry-reload" data-id="' + e.entry_id + '" title="Récupère les appareils ajoutés depuis dans l\'appli de la marque">' + ic('download') + 'Synchroniser</button>' +
              '<button class="icon-btn danger" data-act="entry-del" data-id="' + e.entry_id + '" aria-label="Retirer ' + esc(e.title) + '">' + ic('trash') + '</button>') + '</div>';
      }).join('') + '</div>';
      if (sh.confirmDel) b += '<p class="muted small">Retirer une intégration supprime ses appareils de Home Assistant et de Foyer.</p>';
    }
    const avail = d.available.filter((a) => !q || a.name.toLowerCase().includes(q) || a.domain.includes(q));
    const sugg = q ? [] : SUGGESTED.map((x) => d.available.find((a) => a.domain === x)).filter(Boolean);
    const row = (a) => '<button class="pick-row" data-act="flow-start" data-id="' + a.domain + '" data-name="' + esc(a.name) + '"><span class="tile-ico">' + ic('plus') + '</span><span class="grow"><b>' + esc(SUGGESTED_NAMES[a.domain] || a.name) + '</b><small class="muted">' + esc(a.domain) + '</small></span>' + ic('right') + '</button>';
    if (sugg.length) b += '<h3 class="step-title"><span>Suggestions</span></h3>' + sugg.map(row).join('');
    b += '<h3 class="step-title"><span>' + (q ? avail.length + ' résultat' + (avail.length > 1 ? 's' : '') : 'Toutes les marques (' + d.available.length + ')') + '</span></h3>' +
      avail.slice(0, q ? 200 : 60).map(row).join('') +
      (!q && avail.length > 60 ? '<p class="muted small">Tape le nom d\'une marque pour voir les ' + (avail.length - 60) + ' autres.</p>' : '') +
      (q && !avail.length ? '<p class="muted">Aucune intégration ne porte ce nom. Certaines marques passent par HACS (Petkit, Tuya local…).</p>' : '');
    return { title: 'Marques et intégrations', body: b };
  }

  const FIELD_NAMES = { username: 'Identifiant', password: 'Mot de passe', host: 'Adresse IP ou nom', port: 'Port', email: 'E-mail', pin: 'Code', code: 'Code',
    api_key: 'Clé API', name: 'Nom', user_code: 'Code utilisateur', token: 'Jeton', region: 'Région', country: 'Pays', device: 'Appareil' };
  const COMMON_ERRORS = { cannot_connect: 'Connexion impossible à l\'appareil ou au service.', invalid_auth: 'Identifiants incorrects.', unknown: 'Erreur inattendue. Réessaie.',
    required: 'Ce champ est obligatoire.', timeout_connect: 'L\'appareil ne répond pas.', invalid_host: 'Adresse invalide.' };
  const COMMON_ABORTS = { already_configured: 'Cet appareil ou ce compte est déjà ajouté.', already_in_progress: 'Un ajout de cette marque est déjà en cours.',
    no_devices_found: 'Aucun appareil trouvé sur le réseau.', single_instance_allowed: 'Cette intégration est déjà installée.', reauth_successful: 'Connexion renouvelée.',
    cannot_connect: 'Connexion impossible.', not_implemented: 'Cette marque ne s\'ajoute pas par formulaire.' };

  function md(text) {
    let h = esc(text);
    h = h.replace(/!\[([^\]]*)\]\((data:image\/[^)\s]+|https:\/\/[^)\s]+)\)/g, '<img class="md-img" alt="$1" src="$2">');
    h = h.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    h = h.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    h = h.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
    return h.replace(/\n/g, '<br>');
  }
  const humanize = (n) => FIELD_NAMES[n] || (n.charAt(0).toUpperCase() + n.slice(1)).replace(/_/g, ' ');

  function flowField(f, sh, t, step, sec) {
    const sel = f.selector || {};
    const key = (sec ? sec + '.' : '') + f.name;
    const label = t('step.' + step + '.' + (sec ? 'sections.' + sec + '.' : '') + 'data.' + f.name) || humanize(f.name);
    const help = t('step.' + step + '.' + (sec ? 'sections.' + sec + '.' : '') + 'data_description.' + f.name);
    const id = 'ff-' + key.replace(/\W/g, '_');
    const attrs2 = ' data-ff="' + esc(f.name) + '"' + (sec ? ' data-sec="' + esc(sec) + '"' : '') + (f.required ? ' data-req="1"' : '');
    const prev = sh.values && sh.values[key];
    const dflt = prev !== undefined ? prev : (f.default !== undefined ? f.default : (f.description && f.description.suggested_value !== undefined ? f.description.suggested_value : ''));
    const err = sh.flow.errors && sh.flow.errors[f.name] ? '<small class="error">' + esc(t('error.' + sh.flow.errors[f.name]) || COMMON_ERRORS[sh.flow.errors[f.name]] || sh.flow.errors[f.name]) + '</small>' : '';
    const helpH = help ? '<small class="muted">' + md(help) + '</small>' : '';
    if (f.type === 'expandable' && Array.isArray(f.schema)) {
      const stitle = t('step.' + step + '.sections.' + f.name + '.name') || humanize(f.name);
      return '<fieldset class="ff-section"><legend>' + esc(stitle) + '</legend>' + f.schema.map((x) => flowField(x, sh, t, step, f.name)).join('') + '</fieldset>';
    }
    if (sel.qr_code) {
      return '<div class="field"><span class="lbl">' + esc(label === 'QR' ? 'QR code' : label) + '</span><div class="qr" data-qr="' + esc(sel.qr_code.data) + '" data-ecl="' + esc((sel.qr_code.error_correction_level || 'medium').charAt(0).toUpperCase()) + '"></div>' +
        '<small class="muted">Scanne-le avec l\'appli de la marque. Sur téléphone, ouvre cette page sur un autre écran (ordinateur, tablette) pour pouvoir le scanner.</small></div>';
    }
    if (f.type === 'constant') return '<p class="muted">' + esc(label) + ' : <b>' + esc(f.value) + '</b></p>';
    if (sel.boolean || f.type === 'boolean') {
      return '<label class="check ff-check"><input type="checkbox" id="' + id + '" data-kind="bool"' + attrs2 + (dflt === true ? ' checked' : '') + '><span>' + esc(label) + helpH + '</span></label>' + err;
    }
    let options = null, multiple = false;
    if (sel.select) {
      multiple = !!sel.select.multiple;
      options = (sel.select.options || []).map((o) => typeof o === 'object' ? [o.value, o.label] : [o, (sel.select.translation_key && sh.tr['component.' + sh.flow.handler + '.selector.' + sel.select.translation_key + '.options.' + o]) || o]);
    } else if (f.type === 'select' || f.type === 'multi_select') {
      multiple = f.type === 'multi_select';
      options = Array.isArray(f.options) ? f.options.map((o) => Array.isArray(o) ? o : [o, o]) : Object.entries(f.options || {});
    }
    if (options) {
      if (multiple) {
        const cur = Array.isArray(dflt) ? dflt : [];
        return '<div class="field"><span class="lbl">' + esc(label) + '</span><div class="check-list">' + options.map((o) => '<label class="check"><input type="checkbox" data-kind="multi"' + attrs2 + ' value="' + esc(o[0]) + '"' + (cur.includes(o[0]) ? ' checked' : '') + '><span>' + esc(o[1]) + '</span></label>').join('') + '</div>' + helpH + err + '</div>';
      }
      return '<div class="field"><label class="lbl" for="' + id + '">' + esc(label) + '</label><select id="' + id + '" class="input" data-kind="text"' + attrs2 + '>' +
        (f.required ? '' : '<option value="">—</option>') + options.map((o) => '<option value="' + esc(o[0]) + '"' + (String(dflt) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>' + helpH + err + '</div>';
    }
    const num = sel.number || f.type === 'integer' || f.type === 'float';
    const ttype = num ? 'number' : (sel.text && sel.text.type) || (/password|secret/.test(f.name) ? 'password' : 'text');
    if (sel.text && sel.text.multiline) return '<div class="field"><label class="lbl" for="' + id + '">' + esc(label) + '</label><textarea id="' + id + '" class="input" rows="4" data-kind="text"' + attrs2 + '>' + esc(dflt) + '</textarea>' + helpH + err + '</div>';
    return '<div class="field"><label class="lbl" for="' + id + '">' + esc(label) + (f.required ? '' : ' <span class="opt">facultatif</span>') + '</label><input id="' + id + '" class="input" type="' + ttype + '" data-kind="' + (num ? 'number' : 'text') + '"' + attrs2 +
      ' value="' + esc(ttype === 'password' ? '' : dflt) + '" autocomplete="' + (ttype === 'password' ? 'new-password' : 'off') + '" autocapitalize="none"' + (num && sel.number && sel.number.step ? ' step="' + sel.number.step + '"' : '') + '>' + helpH + err + '</div>';
  }

  /* Assistant « Caméra ONVIF » : recherche sur le réseau, identifiants, choix du flux. */
  const OnvifApi = {
    discover: () => api('GET', '/api/onvif/discover'),
    probe: (b) => api('POST', '/api/onvif/probe', b),
    add: (b) => api('POST', '/api/onvif/add', b)
  };
  function onvifApi() { return S.backend.mode === 'sim' ? window.SimOnvif : OnvifApi; }

  function sheetOnvif(sh) {
    const err = sh.error ? '<p class="warn-box">' + ic('warn') + '<span>' + esc(sh.error) + '</span></p>' : '';
    const v = sh.v;
    if (sh.step === 'profiles') {
      let b = '<p class="muted">Connexion réussie. Choisis le flux à afficher dans Foyer.</p><div class="check-list">' + sh.profiles.map((p, i) =>
        '<label class="check"><input type="radio" name="onvif-prof" value="' + i + '"' + (i === (sh.pick || 0) ? ' checked' : '') + ' data-onvif-pick="' + i + '"><span><b>' + esc(i === 0 ? 'Haute qualité' : i === 1 ? 'Économe' : p.name) + '</b><small class="muted"> ' + esc(p.info || p.name) + '</small></span></label>').join('') + '</div>' +
        '<p class="muted small">« Économe » ménage le processeur du NAS et passe mieux en 4G. Tu pourras en ajouter un second plus tard.</p>' +
        '<div class="field"><label class="lbl" for="onvif-name">Nom</label><input id="onvif-name" class="input" data-onvif="name" value="' + esc(v.name) + '" placeholder="Ex. Salon"></div>';
      return { title: 'Choisir le flux', body: b + err, foot: '<button class="btn" data-act="onvif-back">Retour</button><button class="btn btn-accent" data-act="onvif-add"' + (sh.busy ? ' disabled' : '') + '>' + ic('check') + (sh.busy ? 'Ajout…' : 'Ajouter la caméra') + '</button>' };
    }
    let b = '<div class="flow-desc">Active d\'abord l\'ONVIF dans l\'appli de la caméra, avec un mot de passe simple (lettres et chiffres). Rien n\'est ouvert vers Internet : le NAS lit la caméra sur ton réseau.</div>';
    b += '<div class="field"><div class="lbl-row"><span class="lbl">Caméras trouvées sur le réseau</span><button class="link small" data-act="onvif-scan">Relancer</button></div>';
    if (sh.scanning) b += '<div class="flow-wait"><span class="spinner"></span><div>Recherche des caméras ONVIF…</div></div>';
    else if (sh.found && sh.found.length) b += sh.found.map((f) => '<button class="pick-row' + (v.host === f.host ? ' is-picked' : '') + '" data-act="onvif-use" data-val="' + esc(f.host) + '"><span class="tile-ico">' + ic('video') + '</span><span class="grow"><b>' + esc(f.info || 'Caméra') + '</b><small class="muted mono">' + esc(f.host) + '</small></span>' + (v.host === f.host ? ic('check') : '') + '</button>').join('');
    else b += '<p class="muted small">Aucune caméra trouvée automatiquement. Indique son adresse IP (appli de la caméra > réglages > infos de l\'appareil).</p>';
    b += '</div>';
    b += '<div class="field"><label class="lbl" for="onvif-host">Adresse de la caméra</label><input id="onvif-host" class="input mono" data-onvif="host" value="' + esc(v.host) + '" placeholder="192.168.1.50 ou 192.168.1.50:8000" autocapitalize="none"><small class="muted">Ajoute « :port » seulement si l\'appli indique un port ONVIF.</small></div>' +
      '<div class="field"><label class="lbl" for="onvif-user">Identifiant ONVIF</label><input id="onvif-user" class="input" data-onvif="username" value="' + esc(v.username) + '" autocapitalize="none" autocomplete="off"></div>' +
      '<div class="field"><label class="lbl" for="onvif-pass">Mot de passe ONVIF</label><input id="onvif-pass" class="input" type="password" data-onvif="password" value="' + esc(v.password) + '" autocomplete="new-password"></div>';
    return { title: 'Ajouter une caméra ONVIF', body: b + err, foot: '<button class="btn btn-accent" data-act="onvif-probe"' + (sh.busy ? ' disabled' : '') + '>' + ic('right') + (sh.busy ? 'Connexion…' : 'Se connecter') + '</button>' };
  }
  function onvifScan() {
    const sh = S.sheet; sh.scanning = true; render('sheet');
    Promise.resolve(onvifApi().discover()).then((f) => { sh.found = f; if (!sh.v.host && f.length === 1) sh.v.host = f[0].host; })
      .catch((e) => { sh.found = []; sh.error = e.message; })
      .finally(() => { sh.scanning = false; if (S.sheet === sh) render('sheet'); });
  }

  function sheetEntryDevices(sh) {
    const title = 'Appareils · ' + esc(sh.name);
    if (!sh.data) return { title, body: sh.error ? '<p class="warn-box">' + ic('warn') + esc(sh.error) + '</p>' : '<p class="muted">Chargement…</p>' };
    if (!sh.data.length) return { title, body: '<p class="muted">Home Assistant ne voit aucun appareil pour ce compte. Vérifie que l\'appareil est dans la bonne appli, avec le même compte, puis touche « Synchroniser ».</p>' };
    const why = { integration: 'désactivée par défaut', user: 'désactivée', device: 'appareil désactivé', config_entry: 'marque désactivée' };
    let b = '<p class="muted small">Tous les appareils que Home Assistant connaît pour ce compte. Une entité « désactivée » existe mais n\'apparaît pas dans Foyer tant qu\'elle n\'est pas activée.</p>';
    b += sh.data.map((d) => {
      const on = d.entities.filter((e) => !e.disabled_by), off = d.entities.filter((e) => e.disabled_by);
      let h = '<div class="dev-diag"><div class="dev-diag-head"><b>' + esc(d.name) + '</b><small class="muted">' + esc([d.manufacturer, d.model].filter(Boolean).join(' · ')) + '</small></div>';
      if (!d.entities.length) h += '<p class="warn-box">' + ic('warn') + '<span>Home Assistant voit cet appareil mais ne sait pas le piloter : son type n\'est pas pris en charge par cette intégration.</span></p>';
      h += on.map((e) => '<div class="diag-row"><span class="dot ok"></span><span class="grow">' + esc(nameOf(e.entity_id)) + '</span><small class="muted mono">' + esc(e.entity_id) + '</small></div>').join('');
      h += off.map((e) => '<div class="diag-row"><span class="dot"></span><span class="grow">' + esc(e.name || e.entity_id) + ' <small class="muted">(' + esc(why[e.disabled_by] || 'désactivée') + ')</small></span>' +
        '<button class="btn small" data-act="entity-enable" data-id="' + esc(e.entity_id) + '">Activer</button></div>').join('');
      return h + '</div>';
    }).join('');
    return { title, body: b };
  }

  function sheetFlow(sh) {
    const f = sh.flow;
    if (!f) return { title: esc(sh.name), body: sh.error ? '<p class="warn-box">' + ic('warn') + esc(sh.error) + '</p>' : '<p class="muted">Ouverture du formulaire…</p>' };
    const d = f.handler || sh.handler;
    const t = (k) => (sh.tr || {})['component.' + d + '.config.' + k];
    const ph = f.description_placeholders || {};
    const fill = (txt) => String(txt || '').replace(/\{(\w+)\}/g, (m, k) => (ph[k] != null ? ph[k] : m));
    const err = sh.error ? '<p class="warn-box">' + ic('warn') + esc(sh.error) + '</p>' : '';
    const stepT = (k) => t('step.' + f.step_id + '.' + k);
    let title = esc(sh.name), b = '', foot = '';
    if (f.type === 'form') {
      title = esc(fill(stepT('title')) || sh.name);
      const desc = stepT('description');
      if (desc) b += '<div class="flow-desc">' + md(fill(desc)) + '</div>';
      if (f.errors && f.errors.base) b += '<p class="warn-box">' + ic('warn') + esc(fill(t('error.' + f.errors.base)) || COMMON_ERRORS[f.errors.base] || f.errors.base) + '</p>';
      b += (f.data_schema || []).map((x) => flowField(x, sh, t, f.step_id)).join('');
      foot = '<button class="btn" data-act="sheet-close">Annuler</button><button class="btn btn-accent" data-act="flow-next"' + (sh.busy ? ' disabled' : '') + '>' + ic('check') + (sh.busy ? 'Envoi…' : 'Continuer') + '</button>';
    } else if (f.type === 'menu') {
      title = esc(fill(stepT('title')) || sh.name);
      const desc = stepT('description');
      if (desc) b += '<div class="flow-desc">' + md(fill(desc)) + '</div>';
      const opts = Array.isArray(f.menu_options) ? f.menu_options.map((o) => [o, stepT('menu_options.' + o) || humanize(o)]) : Object.entries(f.menu_options || {});
      b += opts.map((o) => '<button class="pick-row" data-act="flow-menu" data-val="' + esc(o[0]) + '"><span class="grow"><b>' + esc(o[1]) + '</b></span>' + ic('right') + '</button>').join('');
    } else if (f.type === 'progress' || f.type === 'external' || f.type === 'external_step') {
      title = esc(fill(stepT('title')) || sh.name);
      const desc = t('progress.' + f.progress_action) || stepT('description');
      b += '<div class="flow-wait"><span class="spinner" aria-hidden="true"></span><div>' + (desc ? md(fill(desc)) : 'Opération en cours…') + '</div></div>';
      if (f.url) b += '<a class="btn btn-accent" href="' + esc(f.url) + '" target="_blank" rel="noopener">' + ic('right') + 'Ouvrir la page d\'autorisation</a>';
      b += '<p class="muted small">Cette fenêtre se met à jour toute seule.</p>';
      foot = '<button class="btn" data-act="sheet-close">Annuler</button>';
    } else if (f.type === 'create_entry') {
      title = 'C\'est ajouté';
      b = '<div class="flow-done">' + ic('check') + '<div><b>' + esc(f.title || sh.name) + '</b><span class="muted">' + esc(sh.name) + ' est relié. Ses appareils arrivent dans Appareils, filtre « Non placés ». Range-les dans tes pièces.</span></div></div>';
      foot = '<button class="btn" data-act="sheet-close">Fermer</button><button class="btn btn-accent" data-act="goto-unplaced">' + ic('list') + 'Voir les nouveaux appareils</button>';
    } else if (f.type === 'abort') {
      title = esc(sh.name);
      const reason = fill(t('abort.' + f.reason)) || COMMON_ABORTS[f.reason] || f.reason;
      b = '<p class="warn-box">' + ic('warn') + '<span>' + md(reason) + '</span></p>';
      foot = '<button class="btn btn-accent" data-act="sheet-close">Fermer</button>';
    } else {
      b = '<p class="muted">Étape « ' + esc(f.type) + ' » non prise en charge ici.</p>';
    }
    return { title, body: b + err, foot };
  }

  let qrLib = null;
  function renderQRs() {
    const nodes = $$('#sheet .qr[data-qr]');
    if (!nodes.length) return;
    if (!qrLib) qrLib = window.qrcode ? Promise.resolve() : new Promise((res, rej) => {
      const s2 = document.createElement('script');
      s2.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
      s2.onload = res; s2.onerror = rej; document.head.appendChild(s2);
    });
    qrLib.then(() => {
      $$('#sheet .qr[data-qr]').forEach((n) => {
        if (n.dataset.done) return;
        try { const q = window.qrcode(0, ['L', 'M', 'Q', 'H'].includes(n.dataset.ecl) ? n.dataset.ecl : 'M'); q.addData(n.dataset.qr); q.make(); n.innerHTML = q.createSvgTag(5, 4); n.dataset.done = '1'; }
        catch (e) { n.textContent = n.dataset.qr; }
      });
    }).catch(() => { $$('#sheet .qr[data-qr]').forEach((n) => { n.textContent = 'QR code indisponible hors connexion : ' + n.dataset.qr; }); });
  }

  function collectFlow() {
    const data = {}, values = {};
    $$('#sheet [data-ff]').forEach((el) => {
      const name = el.dataset.ff, kind = el.dataset.kind, sec = el.dataset.sec;
      const target = sec ? (data[sec] = data[sec] || {}) : data;
      const vkey = (sec ? sec + '.' : '') + name;
      if (kind === 'multi') { target[name] = target[name] || []; if (el.checked) target[name].push(el.value); values[vkey] = target[name]; return; }
      let v;
      if (kind === 'bool') v = el.checked;
      else if (kind === 'number') { if (el.value === '') return; v = +el.value; }
      else { v = el.value; if (el.type !== 'password') values[vkey] = v; if (v === '' && el.dataset.req !== '1') return; }
      if (kind !== 'text') values[vkey] = v;
      target[name] = v;
    });
    return { data, values };
  }

  let flowTimer = null;
  function applyFlow(r) {
    if (!S.sheet || S.sheet.type !== 'flow') return;
    const sh = S.sheet;
    if (r.tr) sh.tr = Object.assign({}, sh.tr || {}, r.tr);
    const prevStep = sh.flow && sh.flow.step_id;
    sh.flow = r.flow; sh.busy = false; sh.error = null;
    if (r.flow && prevStep !== r.flow.step_id) sh.values = {};
    clearTimeout(flowTimer);
    if (r.flow && ['progress', 'external', 'external_step'].includes(r.flow.type)) {
      flowTimer = setTimeout(() => Promise.resolve(S.setup.poll(r.flow.flow_id)).then(applyFlow).catch(() => applyFlow(r)), 2500);
    }
    if (r.flow && r.flow.type === 'create_entry') S.setupStatus = null;
    render('sheet');
  }

  /* ------------------------------------------------------------------ rendu principal */
  const NAV = [['home', 'Accueil', 'home'], ['devices', 'Appareils', 'list'], ['routines', 'Routines', 'zap'], ['cameras', 'Caméras', 'video'], ['settings', 'Réglages', 'gear']];

  function shellHTML() {
    return '<aside class="rail"><div class="brand-mark"><span class="logo">' + logoSVG() + '</span><b>Foyer</b></div><nav class="nav" aria-label="Navigation">' +
      NAV.map((n) => '<button class="nav-btn" data-act="nav" data-id="' + n[0] + '" id="nav-' + n[0] + '">' + ic(n[2]) + '<span>' + n[1] + '</span></button>').join('') +
      '</nav><div class="conn" id="conn"></div></aside><main class="main"><div id="banner"></div><div id="view" class="view"></div></main>' +
      '<div id="sheet"></div><div id="toasts" class="toasts" aria-live="polite"></div>';
  }
  function logoSVG() {
    return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 15 16 6l11 9v12H5z" fill="var(--accent)"/><circle cx="16" cy="19" r="4.2" fill="var(--bg)"/><circle cx="16" cy="19" r="2" fill="var(--accent)"/></svg>';
  }

  let rq = 0;
  function scheduleRender() { if (!rq) rq = requestAnimationFrame(() => { rq = 0; render(); }); }

  function focusIn(el) { const a = document.activeElement; return a && el && el.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'range' || S.dragging; }

  function patch(root, html) {
    const keep = {};
    root.querySelectorAll('[data-keep]').forEach((n) => { keep[n.dataset.keep] = n; });
    root.innerHTML = html;
    root.querySelectorAll('[data-keep]').forEach((n) => {
      const old = keep[n.dataset.keep];
      if (old && old.getAttribute('src') === n.getAttribute('src')) n.replaceWith(old);
    });
  }

  function render(force) {
    if (!S.cfg) return;
    const view = $('#view'), sheet = $('#sheet');
    NAV.forEach((n) => { const b = $('#nav-' + n[0]); if (b) b.classList.toggle('is-active', S.view === n[0]); });
    const conn = $('#conn');
    if (conn) conn.innerHTML = S.backend.mode === 'sim' ? '<span class="dot sim"></span>Simulation' : (S.connected && S.health && S.health.ha && S.health.ha.connected ? '<span class="dot ok"></span>Connecté' : '<span class="dot bad"></span>Hors ligne');
    // En mode réel, un bandeau explique toute coupure avec Home Assistant.
    const ha = S.health && S.health.ha;
    if (S.backend.mode === 'ha' && ha && !ha.connected) {
      const auth = ha.problem === 'auth';
      const mins = ha.since ? Math.round((Date.now() - ha.since) / 60000) : 0;
      S.banner = auth
        ? 'Home Assistant refuse l\'accès de Foyer (compte supprimé ou Home Assistant réinitialisé). Relie-le à nouveau.'
        : 'Home Assistant ne répond pas' + (mins >= 1 ? ' depuis ' + mins + ' min' : '') + '. S\'il redémarre (par exemple après l\'installation de HACS), Foyer se reconnecte tout seul dans une minute ou deux.';
      S.bannerLink = auth;
      S.bannerAuto = true;
    } else if (S.bannerAuto) { S.banner = null; S.bannerLink = false; S.bannerAuto = false; }
    $('#banner').innerHTML = S.banner ? '<div class="banner">' + ic('sparkles') + '<span>' + S.banner + '</span>' + (S.bannerLink ? '<button class="btn small btn-accent" data-act="ha-link">' + ic('wifi') + 'Relier Home Assistant</button>' : '') + '</div>' : '';
    if (force || !focusIn(view)) {
      const scroll = view.scrollTop;
      patch(view, { home: viewHome, devices: viewDevices, routines: viewRoutines, cameras: viewCameras, settings: viewSettings }[S.view]());
      view.scrollTop = scroll;
    }
    if (force === 'sheet' || force === true || !focusIn(sheet)) {
      const body = $('.sheet-body', sheet);
      const scroll = body ? body.scrollTop : 0;
      const had = !!S.sheet && !!sheet.innerHTML;
      patch(sheet, sheetHTML());
      const nb = $('.sheet-body', sheet);
      if (nb && had) nb.scrollTop = scroll;
      renderQRs();
      document.body.classList.toggle('has-sheet', !!S.sheet);
    }
  }

  function openSheet(sh) {
    S.sheet = sh;
    render('sheet');
    const first = $('#sheet .sheet');
    if (first) { const b = $('.sheet-head .icon-btn', first); if (b) b.focus({ preventScroll: true }); }
  }
  function closeSheet() {
    const sh = S.sheet;
    if (sh && sh.type === 'entrydevices') { S.sheet = { type: 'integrations', data: null }; render(true); return loadIntegrations(); }
    if (sh && sh.type === 'flow') {
      clearTimeout(flowTimer);
      if (sh.flow && sh.flow.flow_id && !['create_entry', 'abort'].includes(sh.flow.type)) Promise.resolve(S.setup.abort(sh.flow.flow_id)).catch(() => {});
      if (sh.from === 'integrations') { S.sheet = { type: 'integrations', data: null }; render(true); return loadIntegrations(); }
    }
    S.sheet = null; render(true);
  }
  function loadIntegrations() {
    Promise.resolve(S.setup.integrations()).then((d) => { if (S.sheet && S.sheet.type === 'integrations') { S.sheet.data = d; render('sheet'); } })
      .catch((e) => { if (S.sheet && S.sheet.type === 'integrations') { S.sheet.error = e.message; render('sheet'); } });
  }

  function toast(message, title) {
    const id = uid();
    S.toasts.push({ id, message, title });
    renderToasts();
    setTimeout(() => { S.toasts = S.toasts.filter((t) => t.id !== id); renderToasts(); }, 6000);
  }
  function renderToasts() {
    const el = $('#toasts');
    if (el) el.innerHTML = S.toasts.map((t) => '<div class="toast">' + ic('bell') + '<div>' + (t.title ? '<b>' + esc(t.title) + '</b>' : '') + '<span>' + esc(t.message) + '</span></div></div>').join('');
  }

  /* ------------------------------------------------------------------ opérations sur la configuration */
  function moveCard(fromRoom, cid, toRoom, beforeCid) {
    const from = S.cfg.cards[fromRoom], idx = from.findIndex((c) => c.id === cid);
    if (idx < 0) return;
    const [card] = from.splice(idx, 1);
    const to = S.cfg.cards[toRoom] = S.cfg.cards[toRoom] || [];
    const at = beforeCid ? to.findIndex((c) => c.id === beforeCid) : -1;
    if (at < 0) to.push(card); else to.splice(at, 0, card);
    saveCfg();
  }

  function placeTarget(target, roomId) {
    let card = null;
    S.cfg.rooms.forEach((r) => {
      const list = S.cfg.cards[r.id] || [];
      const i = list.findIndex((c) => c.target === target);
      if (i >= 0) { if (r.id === roomId) card = list[i]; else if (!card) card = list.splice(i, 1)[0]; else list.splice(i, 1); }
    });
    if (roomId && !(S.cfg.cards[roomId] || []).some((c) => c.target === target)) {
      const d = domain(target);
      card = card || { id: uid(), target, size: d === 'camera' ? 'l' : (['humidifier', 'light', 'group', 'climate', 'select', 'thermo'].includes(d) || isFeeder(target)) ? 'm' : 's', extras: [] };
      S.cfg.cards[roomId].push(card);
    }
    saveCfg();
  }

  function setPath(obj, path, value) {
    const parts = path.split('.');
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) o = o[parts[i]];
    o[parts[parts.length - 1]] = value;
  }

  function newRule(path, kind) {
    if (path === 'triggers') return kind === 'state' ? { type: 'state', entity: allEntities().find((i) => i.startsWith('sensor.')) || allEntities()[0], op: '>', value: '' } : { type: 'time', at: '08:00', days: [] };
    if (path === 'conditions') return { entity: allEntities()[0], op: '=', value: 'on' };
    if (kind === 'delay') return { type: 'delay', seconds: 60 };
    if (kind === 'notify') return { type: 'notify', message: '' };
    const t = allEntities().find((i) => actionsFor(i).length) || '';
    return { type: 'device', target: t, action: actionsFor(t)[0] || 'turn_on' };
  }

  /* ------------------------------------------------------------------ gestion des événements */
  const ACTS = {
    noop() {},
    nav(el) { S.view = el.dataset.id; lsSet('foyer.view', S.view); S.edit = false; render(true); $('#view').scrollTop = 0; window.scrollTo(0, 0); },
    room(el) { S.room = el.dataset.id; lsSet('foyer.room', S.room); render(true); },
    'edit-on'() { S.view = 'home'; S.edit = true; render(true); },
    'edit-off'() { S.edit = false; render(true); },
    toggle(el) { toggle(el.dataset.id); },
    // Une seule lumière allumée suffit pour que le bouton éteigne tout.
    async 'lights-all'() {
      const all = Object.keys(S.states).filter((i) => i.startsWith('light.') && st(i).state !== 'unavailable');
      const lit = all.filter(isOn);
      const n = (await Promise.all((lit.length ? lit : all).map((i) => doAction(i, lit.length ? 'turn_off' : 'turn_on')))).filter(Boolean).length;
      const s = n > 1 ? 's' : '';
      if (n) toast(n + ' lumière' + s + (lit.length ? ' éteinte' : ' allumée') + s);
    },
    open(el) { const id = el.dataset.id; if (id.startsWith('thermo:')) return ACTS['thermo-edit']({ dataset: { id: id.slice(7) } }); if (id.startsWith('group:')) return ACTS['group-edit']({ dataset: { id: id.slice(6) } }); if (id.startsWith('cam:')) return ACTS.camera(el); openSheet({ type: 'device', id }); },
    press(el) { doAction(el.dataset.id, 'press'); toast(nameOf(el.dataset.id) + ' : commande envoyée'); },
    'feed-step'(el) {
      const id = el.dataset.id, f = feederInfo(id);
      const card = el.dataset.cid ? cardById(el.dataset.cid) : null;
      const n = Math.min(f.max, Math.max(f.min, feedPortions(id, card) + +el.dataset.dir));
      if (card) card.portions = n;
      S.cfg.feeders = S.cfg.feeders || {}; S.cfg.feeders[id] = n;
      S.feedArm = null; saveCfg(); render(true);
    },
    'feed-go'(el) {
      const id = el.dataset.id;
      const card = el.dataset.cid ? cardById(el.dataset.cid) : null;
      const n = feedPortions(id, card);
      // Deux appuis : on ne distribue pas de croquettes sur un effleurement.
      if (!S.feedArm || S.feedArm.id !== id || Date.now() - S.feedArm.t > 4000) {
        S.feedArm = { id, t: Date.now() }; render(true);
        setTimeout(() => { if (S.feedArm && S.feedArm.id === id) { S.feedArm = null; render(true); } }, 4100);
        return;
      }
      S.feedArm = null;
      doAction(id, 'feed', n).then((ok) => {
        if (!ok) return;
        S.fed[id] = { t: Date.now(), n }; render(true);
        toast(nameOf(id) + ' : ' + n + ' portion' + (n > 1 ? 's' : '') + ' servie' + (n > 1 ? 's' : ''));
      });
    },
    'mode-set'(el) { doAction(el.dataset.id, el.dataset.mode, el.dataset.val); toast(nameOf(el.dataset.id) + ' : ' + modeLabel(el.dataset.val)); },
    alarm(el) { doAction(el.dataset.id, el.dataset.val); toast(nameOf(el.dataset.id) + ' : ' + (E.ACTION_LABELS[el.dataset.val] || '').toLowerCase()); },
    'cam-snap'(el) { doAction(el.dataset.id, 'snapshot'); toast('Photo demandée, elle arrive dans quelques secondes.', nameOf(el.dataset.id)); },
    'cam-rec'(el) { doAction(el.dataset.id, 'record'); toast('Enregistrement d\'un clip demandé.', nameOf(el.dataset.id)); },
    camera(el) { openSheet({ type: 'camera', id: el.dataset.id }); },
    color(el) { doAction(el.dataset.id, 'color', el.dataset.val); },
    ctemp(el) { doAction(el.dataset.id, 'color_temp', el.dataset.val); },
    mode(el) { doAction(el.dataset.id, 'mode', el.dataset.val); },
    cover(el) { doAction(el.dataset.id, el.dataset.val); },
    'hist-range'(el) { S.sheet.hours = +el.dataset.val; render('sheet'); },
    'pick-icon'(el) { S.cfg.icons[el.dataset.id] = el.dataset.val; saveCfg(); render(true); },
    filter(el) { S.filter = el.dataset.id; render(true); },
    'sheet-close'() { closeSheet(); },
    fullscreen() { const w = $('#sheet .sheet-cam'); if (w && w.requestFullscreen) w.requestFullscreen().catch(() => toast('Le plein écran n\'est pas disponible ici.')); },

    // tuiles
    'card-move'(el) {
      const list = S.cfg.cards[el.dataset.room], i = list.findIndex((c) => c.id === el.dataset.cid), j = i + +el.dataset.dir;
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]]; saveCfg(); render(true);
    },
    'card-size'(el) { const c = findCard(el.dataset.room, el.dataset.cid); c.size = { s: 'm', m: 'l', l: 's' }[c.size || 's']; saveCfg(); render(true); },
    'card-setsize'(el) { const c = findCard(S.sheet.room, S.sheet.cid); c.size = el.dataset.val; saveCfg(); render(true); },
    'card-edit'(el) { openSheet({ type: 'card', room: el.dataset.room, cid: el.dataset.cid }); },
    'card-del'(el) { S.cfg.cards[el.dataset.room] = S.cfg.cards[el.dataset.room].filter((c) => c.id !== el.dataset.cid); saveCfg(); if (S.sheet) S.sheet = null; render(true); },
    'add-card'(el) { openSheet({ type: 'addcard', room: el.dataset.room }); },
    'add-target'(el) { placeTarget(el.dataset.id, S.sheet.room); toast(nameOf(el.dataset.id) + ' ajouté'); render(true); },

    // pièces
    'room-new'() { openSheet({ type: 'room', isNew: true, draft: { id: uid(), name: '', icon: 'sofa' } }); },
    'room-edit'(el) { const r = S.cfg.rooms.find((x) => x.id === el.dataset.id); openSheet({ type: 'room', draft: clone(r) }); },
    'room-move'(el) { const l = S.cfg.rooms, i = l.findIndex((r) => r.id === el.dataset.id), j = i + +el.dataset.dir; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; saveCfg(); render(true); },
    'room-save'() {
      const d = S.sheet.draft; d.name = d.name.trim() || 'Nouvelle pièce';
      const i = S.cfg.rooms.findIndex((r) => r.id === d.id);
      if (i >= 0) S.cfg.rooms[i] = d; else { S.cfg.rooms.push(d); S.cfg.cards[d.id] = []; S.room = d.id; }
      saveCfg(); closeSheet();
    },
    'room-del'() {
      if (!S.sheet.confirmDel) { S.sheet.confirmDel = true; return render('sheet'); }
      const id = S.sheet.draft.id;
      S.cfg.rooms = S.cfg.rooms.filter((r) => r.id !== id); delete S.cfg.cards[id];
      if (!S.cfg.rooms.length) { S.cfg.rooms.push({ id: uid(), name: 'Salon', icon: 'sofa' }); normalize(S.cfg); }
      S.room = 'all'; saveCfg(); closeSheet();
    },
    'draft-icon'(el) { S.sheet.draft.icon = el.dataset.val; render('sheet'); },

    // groupes
    // thermostats
    'thermo-new'() {
      openSheet({ type: 'thermo', isNew: true, draft: { id: uid(), name: '', sensor: '', heaters: [], mode: 'auto', offMode: 'eco', hysteresis: 0.3, manualTarget: 19, followHouse: true, offset: 0, enabled: true,
        slots: [{ at: '06:30', target: 19, days: [] }, { at: '22:30', target: 17, days: [] }] } });
    },
    'thermo-edit'(el) { const t = thermoById(el.dataset.id); if (t) openSheet({ type: 'thermo', draft: clone(t) }); },
    'th-all-switches'() { S.sheet.allSwitches = true; render('sheet'); },
    'th-draft-mode'(el) { S.sheet.draft.mode = el.dataset.val; render('sheet'); },
    'th-slot-add'() { const sl = S.sheet.draft.slots; const last = sl[sl.length - 1]; sl.push({ at: '12:00', target: last ? last.target : 19, days: [] }); render('sheet'); },
    'th-slot-del'(el) { S.sheet.draft.slots.splice(+el.dataset.i, 1); render('sheet'); },
    'th-slot-day'(el) {
      const x = S.sheet.draft.slots[+el.dataset.i], d = +el.dataset.val;
      let days = x.days && x.days.length ? x.days.slice() : [0, 1, 2, 3, 4, 5, 6];
      days = days.includes(d) ? days.filter((v) => v !== d) : days.concat(d);
      x.days = days.length === 7 ? [] : days;
      render('sheet');
    },
    'thermo-save'() {
      const sh = S.sheet, d = sh.draft;
      d.name = (d.name || '').trim() || (d.sensor ? nameOf(d.sensor).replace(/^Température\s*/i, '') : '') || 'Maison';
      if (!d.sensor) { sh.error = 'Choisis le thermomètre de la pièce.'; return render('sheet'); }
      if (!d.heaters.length) { sh.error = 'Coche au moins un radiateur.'; return render('sheet'); }
      d.hysteresis = +d.hysteresis || 0.3; d.manualTarget = +d.manualTarget || 19;
      d.offset = Math.max(-5, Math.min(5, Math.round((+d.offset || 0) * 2) / 2)); d.followHouse = !!d.followHouse;
      d.slots = (d.slots || []).filter((x) => x.at).map((x) => ({ at: x.at, target: +x.target || 19, days: x.days || [] })).sort((a, b) => a.at.localeCompare(b.at));
      delete d.override;
      const i = S.cfg.thermostats.findIndex((t) => t.id === d.id);
      if (i >= 0) S.cfg.thermostats[i] = d;
      else {
        S.cfg.thermostats.push(d);
        const room = roomOf(d.sensor) || roomOf(d.heaters[0]) || (S.room !== 'all' ? S.room : S.cfg.rooms[0].id);
        placeTarget('thermo:' + d.id, room);
      }
      saveCfg(); closeSheet(); toast('Thermostat « ' + d.name + ' » enregistré. Il pilote maintenant ' + d.heaters.length + ' radiateur' + (d.heaters.length > 1 ? 's' : '') + '.');
    },
    'thermo-del'() {
      const sh = S.sheet;
      if (!sh.confirmDel) { sh.confirmDel = true; return render('sheet'); }
      const id = sh.draft.id;
      S.cfg.thermostats = S.cfg.thermostats.filter((t) => t.id !== id);
      Object.keys(S.cfg.cards).forEach((k) => { S.cfg.cards[k] = S.cfg.cards[k].filter((c) => c.target !== 'thermo:' + id); });
      saveCfg(); closeSheet(); toast('Thermostat supprimé. Les radiateurs gardent leur dernier mode.');
    },
    'thermo-step'(el) { thermoStep(el.dataset.id, +el.dataset.dir); },
    'thermo-mode'(el) { const t = thermoById(el.dataset.id); if (!t) return; t.mode = el.dataset.val; delete t.override; saveCfg(); render(true); toast('Thermostat ' + t.name + ' : ' + THERMO_MODES.find((m) => m[0] === t.mode)[1]); },
    'thermo-resume'(el) { const t = thermoById(el.dataset.id); if (!t) return; delete t.override; saveCfg(); render(true); },
    'thermo-power'(el) {
      const t = thermoById(el.dataset.id); if (!t) return;
      t.enabled = t.enabled === false; delete t.override;
      saveCfg(); render(true);
      toast(t.enabled ? 'Thermostat ' + t.name + ' rallumé' : 'Thermostat ' + t.name + ' éteint : radiateurs coupés (hors-gel sous ' + E.FROST + ' °C)');
    },
    'th-follow'(el) { S.sheet.draft.followHouse = el.dataset.val === 'house'; render('sheet'); },

    // chauffage de toute la maison
    'house-power'() {
      const h = S.cfg.heating; h.on = h.on === false; delete h.override;
      saveCfg(); render(true);
      toast(h.on ? 'Chauffage de la maison rallumé' : 'Chauffage de la maison coupé (hors-gel sous ' + E.FROST + ' °C)');
    },
    'house-step'(el) { const sch = E.houseSchedule(S.cfg.heating); houseSetTarget((sch.target != null ? sch.target : 19) + +el.dataset.dir * 0.5); },
    'house-mode'(el) {
      const h = S.cfg.heating; h.mode = el.dataset.val; h.on = true; delete h.override; clearFollowerOverrides();
      saveCfg(); render(true); toast('Maison : ' + HOUSE_MODES.find((m) => m[0] === h.mode)[1]);
    },
    'house-resume'() { delete S.cfg.heating.override; clearFollowerOverrides(); saveCfg(); render(true); },
    'house-open'() {
      const sch = E.houseSchedule(S.cfg.heating);
      openSheet({ type: 'house', target: clampT(sch.target != null && sch.source !== 'frost' ? sch.target : (S.cfg.heating.manualTarget || 19)), same: !!(S.cfg.heating.override && S.cfg.heating.override.same), dur: S.cfg.heating.mode === 'manual' ? '3h' : 'slot' });
    },
    'hs-step'(el) { S.sheet.target = clampT(S.sheet.target + +el.dataset.dir * 0.5); render('sheet'); },
    'hs-same'(el) { S.sheet.same = el.dataset.val === 'same'; render('sheet'); },
    'hs-dur'(el) { S.sheet.dur = el.dataset.val; render('sheet'); },
    'hs-alloff'() { ACTS['house-power'](); },
    'hs-apply'() {
      const sh = S.sheet;
      const until = sh.dur === '3h' ? Date.now() + 3 * 3600000 : sh.dur === 'always' ? Date.now() + 3650 * 86400000 : null;
      houseSetTarget(sh.target, { until, same: sh.same, override: true });
      closeSheet(); toast('Consigne de ' + fmtDeg(sh.target) + ' °C appliquée à la maison');
    },
    'house-prog'() {
      const h = S.cfg.heating, rooms = {};
      S.cfg.thermostats.forEach((t) => { rooms[t.id] = { follow: !!t.followHouse, offset: +t.offset || 0 }; });
      const today = new Date().getDay();
      openSheet({ type: 'houseprog', group: today === 0 || today === 6 ? 'weekend' : 'week', draft: { program: clone(h.program), rooms } });
    },
    'hp-group'(el) { S.sheet.group = el.dataset.val; render('sheet'); },
    'hp-temp'(el) { const x = S.sheet.draft.program[S.sheet.group][+el.dataset.i]; x.target = clampT(+x.target + +el.dataset.dir * 0.5); render('sheet'); },
    'hp-del'(el) { const l = S.sheet.draft.program[S.sheet.group]; if (l.length > 1) l.splice(+el.dataset.i, 1); render('sheet'); },
    'hp-add'() {
      const l = S.sheet.draft.program[S.sheet.group]; if (l.length >= 8) return;
      const last = l.map((x) => toMin(x.at)).reduce((a, b) => Math.max(a, b), 360);
      const m = Math.min(23 * 60 + 30, last + 120);
      l.push({ at: String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), target: 19 });
      render('sheet');
    },
    'hp-copy'() {
      const p = S.sheet.draft.program, g = S.sheet.group, o = g === 'week' ? 'weekend' : 'week';
      p[o] = clone(p[g]); toast(o === 'week' ? 'Copié vers la semaine' : 'Copié vers le week-end');
    },
    'hp-room'(el) { const r = S.sheet.draft.rooms[el.dataset.id]; r.follow = !r.follow; render('sheet'); },
    'hp-off'(el) { const r = S.sheet.draft.rooms[el.dataset.id]; r.offset = Math.max(-5, Math.min(5, (+r.offset || 0) + +el.dataset.dir * 0.5)); render('sheet'); },
    'hp-save'() {
      const d = S.sheet.draft, h = S.cfg.heating;
      const clean = (l) => l.filter((x) => toMin(x.at) >= 0).map((x) => ({ at: x.at.padStart(5, '0'), target: clampT(+x.target) })).sort((a, b) => a.at.localeCompare(b.at));
      const week = clean(d.program.week), weekend = clean(d.program.weekend);
      if (!week.length || !weekend.length) return toast('Garde au moins un créneau en semaine et le week-end.');
      h.program = { week, weekend };
      S.cfg.thermostats.forEach((t) => {
        const r = d.rooms[t.id]; if (!r) return;
        if (r.follow && !t.followHouse) delete t.override;
        t.followHouse = !!r.follow; t.offset = +r.offset || 0;
      });
      saveCfg(); closeSheet();
      const n = followers().length;
      toast('Programme de la maison enregistré pour ' + n + ' pièce' + (n > 1 ? 's' : ''));
    },

    'group-new'() { openSheet({ type: 'group', isNew: true, draft: { id: uid(), name: '', icon: 'layers', members: [] } }); },
    'group-edit'(el) { const g = groupById(el.dataset.id); if (g) openSheet({ type: 'group', draft: clone(g) }); },
    'group-save'() {
      const d = S.sheet.draft; d.name = d.name.trim() || 'Nouveau groupe';
      if (!d.members.length) return toast('Choisis au moins un appareil pour ce groupe.');
      const i = S.cfg.groups.findIndex((g) => g.id === d.id);
      if (i >= 0) S.cfg.groups[i] = d; else S.cfg.groups.push(d);
      saveCfg(); closeSheet(); toast('Groupe « ' + d.name + ' » enregistré');
    },
    'group-del'() {
      const id = S.sheet.draft.id;
      S.cfg.groups = S.cfg.groups.filter((g) => g.id !== id);
      Object.keys(S.cfg.cards).forEach((k) => { S.cfg.cards[k] = S.cfg.cards[k].filter((c) => c.target !== 'group:' + id); });
      saveCfg(); closeSheet();
    },

    // routines
    'routine-new'() { openSheet({ type: 'routine', isNew: true, draft: { id: uid(), name: '', icon: 'zap', enabled: true, triggers: [{ type: 'time', at: '08:00', days: [] }], conditions: [], actions: [newRule('actions', 'device')] } }); },
    'routine-edit'(el) { const r = S.cfg.routines.find((x) => x.id === el.dataset.id); if (r) openSheet({ type: 'routine', draft: clone(r) }); },
    'routine-toggle'(el) { const r = S.cfg.routines.find((x) => x.id === el.dataset.id); r.enabled = r.enabled === false; saveCfg(); render(true); },
    'routine-run'(el) {
      const r = S.cfg.routines.find((x) => x.id === el.dataset.id);
      Promise.resolve(S.backend.runRoutine(el.dataset.id)).then(() => scheduleRender()).catch((e) => toast(e.message, 'Erreur'));
      toast('« ' + (r ? r.name : '') + ' » lancée');
    },
    'routine-save'() {
      const d = S.sheet.draft; d.name = (d.name || '').trim() || 'Nouvelle routine';
      const i = S.cfg.routines.findIndex((r) => r.id === d.id);
      if (i >= 0) S.cfg.routines[i] = d; else S.cfg.routines.push(d);
      saveCfg(); closeSheet(); toast('Routine « ' + d.name + ' » enregistrée');
    },
    'routine-test'() {
      const d = clone(S.sheet.draft); d.name = (d.name || 'Test') + ' (test)';
      const tmp = Object.assign({}, d, { id: '__test' });
      S.cfg.routines.push(tmp);
      Promise.resolve(S.backend.mode === 'ha' ? S.backend.saveConfig(S.cfg) : null)
        .then(() => S.backend.runRoutine('__test'))
        .finally(() => { S.cfg.routines = S.cfg.routines.filter((r) => r.id !== '__test'); saveCfg(); scheduleRender(); });
      toast('Test lancé : ' + d.name);
    },
    'routine-del'() { S.cfg.routines = S.cfg.routines.filter((r) => r.id !== S.sheet.draft.id); saveCfg(); closeSheet(); },
    'r-add'(el) { const p = el.dataset.path; S.sheet.draft[p] = S.sheet.draft[p] || []; S.sheet.draft[p].push(newRule(p, el.dataset.val)); render('sheet'); },
    'r-del'(el) { S.sheet.draft[el.dataset.path].splice(+el.dataset.i, 1); render('sheet'); },
    'r-move'(el) { const l = S.sheet.draft.actions, i = +el.dataset.i, j = i + +el.dataset.dir; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; render('sheet'); },
    'r-day'(el) {
      const t = S.sheet.draft.triggers[+el.dataset.i], d = +el.dataset.val;
      let days = t.days && t.days.length ? t.days.slice() : [0, 1, 2, 3, 4, 5, 6];
      days = days.includes(d) ? days.filter((x) => x !== d) : days.concat(d);
      t.days = days.length === 7 ? [] : days;
      render('sheet');
    },

    // caméras
    'cam-new'() { openSheet({ type: 'camform', isNew: true, draft: { id: uid(), name: '', kind: 'mjpeg', url: '', refresh: 5 } }); },
    'onvif-new'() { openSheet({ type: 'onvif', step: 'connect', v: { host: '', username: 'admin', password: '', name: '' } }); onvifScan(); },
    'onvif-scan'() { S.sheet.error = null; onvifScan(); },
    'onvif-use'(el) { S.sheet.v.host = el.dataset.val; render('sheet'); },
    'onvif-back'() { S.sheet.step = 'connect'; S.sheet.error = null; render('sheet'); },
    'onvif-probe'() {
      const sh = S.sheet;
      if (!sh.v.host) { sh.error = 'Choisis une caméra trouvée ou indique son adresse.'; return render('sheet'); }
      sh.busy = true; sh.error = null; render('sheet');
      Promise.resolve(onvifApi().probe({ host: sh.v.host, username: sh.v.username, password: sh.v.password }))
        .then((p) => { sh.profiles = p; sh.pick = p.length > 1 ? 1 : 0; sh.step = 'profiles'; if (!sh.v.name) sh.v.name = 'Caméra'; })
        .catch((e) => { sh.error = e.message; })
        .finally(() => { sh.busy = false; if (S.sheet === sh) render('sheet'); });
    },
    'onvif-add'() {
      const sh = S.sheet, prof = sh.profiles[sh.pick || 0];
      sh.busy = true; render('sheet');
      Promise.resolve(onvifApi().add({ name: sh.v.name || 'Caméra', src: prof.url }))
        .then(async (cam) => {
          if (S.backend.mode === 'sim') { S.cfg.cameras.push(cam); saveCfg(); } else { S.cfg = normalize(await S.backend.loadConfig()); }
          toast('« ' + cam.name + ' » ajoutée. Place-la dans une pièce depuis Personnaliser.');
          S.sheet = null; render(true);
        })
        .catch((e) => { sh.busy = false; sh.error = e.message; render('sheet'); });
    },
    'cam-del-ask'(el) { S.camDel = el.dataset.id; render(true); },
    'cam-del-cancel'() { S.camDel = null; render(true); },
    'cam-del-now'(el) {
      const id = el.dataset.id, c = camById(id);
      S.cfg.cameras = S.cfg.cameras.filter((x) => x.id !== id);
      Object.keys(S.cfg.cards).forEach((k) => { S.cfg.cards[k] = S.cfg.cards[k].filter((x) => x.target !== 'cam:' + id); });
      S.camDel = null; saveCfg(); render(true); toast('Flux « ' + ((c && c.name) || '') + ' » supprimé');
    },
    'cam-hide'(el) {
      const id = el.dataset.id, h = S.cfg.hidden;
      if (h.includes(id)) S.cfg.hidden = h.filter((x) => x !== id);
      else { h.push(id); Object.keys(S.cfg.cards).forEach((k) => { S.cfg.cards[k] = S.cfg.cards[k].filter((x) => x.target !== id); }); toast(nameOf(id) + ' masquée. Elle reste dans Home Assistant.'); }
      saveCfg(); render(true);
    },
    'cam-show-hidden'() { S.showHiddenCams = !S.showHiddenCams; render(true); },
    'cam-edit'(el) { const c = camById(el.dataset.id); if (c) openSheet({ type: 'camform', draft: clone(c) }); },
    'cam-kind'(el) { S.sheet.draft.kind = el.dataset.val; render('sheet'); },
    'cam-save'() {
      const d = S.sheet.draft; d.name = d.name.trim() || 'Caméra';
      if (!/^https?:\/\//.test(d.url || '')) return toast(/^rtsp/.test(d.url || '') ? 'Pour un flux RTSP, déclare la caméra dans go2rtc puis utilise son adresse http://…/api/stream.mjpeg?src=nom' : 'L\'adresse doit commencer par http:// ou https://');
      const i = S.cfg.cameras.findIndex((c) => c.id === d.id);
      if (i >= 0) S.cfg.cameras[i] = d; else S.cfg.cameras.push(d);
      saveCfg(); closeSheet();
    },
    'cam-del'() {
      const id = S.sheet.draft.id;
      S.cfg.cameras = S.cfg.cameras.filter((c) => c.id !== id);
      Object.keys(S.cfg.cards).forEach((k) => { S.cfg.cards[k] = S.cfg.cards[k].filter((c) => c.target !== 'cam:' + id); });
      saveCfg(); closeSheet();
    },

    // assistant d'installation
    'ha-link'() {
      openSheet({ type: 'halink', status: null });
      Promise.resolve(S.setup.status()).then((st) => { S.setupStatus = st; if (S.sheet && S.sheet.type === 'halink') { S.sheet.status = st; render('sheet'); } })
        .catch((e) => { if (S.sheet) { S.sheet.status = { reachable: false }; S.sheet.error = e.message; render('sheet'); } });
    },
    'ha-link-submit'() {
      const sh = S.sheet, get = (k) => { const n = $('#hl-' + k); return n ? n.value : ''; };
      const body = sh.step === 'mfa' ? { flow_id: sh.flow_id, code: get('code') } : { name: get('name'), username: get('username'), password: get('password') };
      sh.values = { name: body.name, username: body.username };
      if (sh.step !== 'mfa' && (!body.username || !body.password)) { sh.error = 'Renseigne l\'identifiant et le mot de passe.'; return render('sheet'); }
      sh.busy = true; sh.error = null; render('sheet');
      Promise.resolve(S.setup.link(body)).then((r) => {
        sh.busy = false;
        if (r.ok) { toast(r.created ? 'Compte Home Assistant créé et relié. Rechargement…' : 'Home Assistant relié. Rechargement…'); if (!S.setupStatus || !S.setupStatus.sim) setTimeout(() => location.reload(), 1500); else closeSheet(); return; }
        if (r.step === 'mfa') { sh.step = 'mfa'; sh.flow_id = r.flow_id; }
        sh.error = r.error || null; render('sheet');
      }).catch((e) => { sh.busy = false; sh.error = e.message; render('sheet'); });
    },
    integrations() { openSheet({ type: 'integrations', data: null }); loadIntegrations(); },
    'entry-del'(el) {
      const sh = S.sheet;
      if (sh.confirmDel !== el.dataset.id) { sh.confirmDel = el.dataset.id; return render('sheet'); }
      sh.confirmDel = null;
      Promise.resolve(S.setup.removeEntry(el.dataset.id)).then(() => { toast('Intégration retirée'); loadIntegrations(); }).catch((e) => toast(e.message, 'Erreur'));
    },
    'entry-reload'(el) {
      el.disabled = true; el.lastChild.textContent = 'Synchronisation…';
      Promise.resolve(S.setup.reloadEntry(el.dataset.id))
        .then(() => { toast('Synchronisé. Les nouveaux appareils arrivent dans Appareils, filtre « Non placés ».'); loadIntegrations(); })
        .catch((e) => { toast(e.message, 'Synchronisation impossible'); loadIntegrations(); });
    },
    'entry-devices'(el) {
      const id = el.dataset.id;
      openSheet({ type: 'entrydevices', entry: id, name: el.dataset.name, data: null, from: 'integrations' });
      Promise.resolve(S.setup.entryDevices(id)).then((d) => { if (S.sheet && S.sheet.entry === id) { S.sheet.data = d; render('sheet'); } })
        .catch((e) => { if (S.sheet) { S.sheet.error = e.message; render('sheet'); } });
    },
    'entity-enable'(el) {
      el.disabled = true; el.textContent = 'Activation…';
      Promise.resolve(S.setup.enableEntity(el.dataset.id)).then(() => {
        toast('Activée. Home Assistant la recharge (environ 30 secondes), puis elle apparaît dans Appareils, filtre « Non placés ».');
        const sh = S.sheet;
        if (sh && sh.type === 'entrydevices') setTimeout(() => Promise.resolve(S.setup.entryDevices(sh.entry)).then((d) => { if (S.sheet === sh) { sh.data = d; render('sheet'); } }), 1500);
      }).catch((e) => { toast(e.message, 'Activation impossible'); el.disabled = false; el.textContent = 'Activer'; });
    },
    'entry-del-cancel'() { S.sheet.confirmDel = null; render('sheet'); },
    'flow-start'(el) {
      const from = S.sheet && S.sheet.type === 'integrations' ? 'integrations' : null;
      openSheet({ type: 'flow', handler: el.dataset.id, name: el.dataset.name || el.dataset.id, flow: null, tr: {}, from });
      Promise.resolve(S.setup.start(el.dataset.id)).then(applyFlow).catch((e) => { if (S.sheet) { S.sheet.error = e.message; render('sheet'); } });
    },
    'flow-next'() {
      const sh = S.sheet, c = collectFlow();
      sh.values = c.values; sh.busy = true; render('sheet');
      Promise.resolve(S.setup.step(sh.flow.flow_id, c.data)).then(applyFlow).catch((e) => { sh.busy = false; sh.error = e.message; render('sheet'); });
    },
    'flow-menu'(el) {
      const sh = S.sheet; sh.busy = true;
      Promise.resolve(S.setup.step(sh.flow.flow_id, { next_step_id: el.dataset.val })).then(applyFlow).catch((e) => { sh.busy = false; sh.error = e.message; render('sheet'); });
    },
    'goto-unplaced'() { S.sheet = null; S.view = 'devices'; S.filter = 'unplaced'; render(true); },
    'hacs-install'(el) {
      el.disabled = true; el.textContent = 'Installation…';
      Promise.resolve(S.setup.installHacs()).then(() => { toast('HACS installé. Home Assistant redémarre (environ une minute), puis touche « Configurer HACS ».'); S.setupStatus = null; setTimeout(() => render(true), 300); })
        .catch((e) => { toast(e.message, 'Installation impossible'); S.setupStatus = null; render(true); });
    },

    // réglages
    theme(el) { S.cfg.settings.theme = el.dataset.id; applyTheme(); saveCfg(); render(true); },
    install() { if (S.installEvt) { S.installEvt.prompt(); S.installEvt.userChoice.finally(() => { S.installEvt = null; render(true); }); } },
    export() { openSheet({ type: 'export' }); },
    'copy-cfg'() {
      const ta = $('#exp-json');
      try { navigator.clipboard.writeText(ta.value).then(() => toast('Configuration copiée'), () => { ta.select(); toast('Sélectionnée : copie-la avec Ctrl+C'); }); }
      catch (e) { ta.select(); }
    },
    'dl-cfg'() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(S.cfg, null, 2)], { type: 'application/json' }));
      a.download = 'foyer-config.json'; a.click();
    },
    'import-cfg'() {
      try { S.cfg = normalize(JSON.parse($('#imp-json').value)); saveCfg(); closeSheet(); toast('Configuration importée'); }
      catch (e) { toast('Ce texte n\'est pas une configuration Foyer valide (JSON attendu).', 'Import impossible'); }
    },
    'reset-demo'() { S.backend.resetDemo(); location.reload(); },
    logout() { api('POST', '/api/logout').finally(() => location.reload()); }
  };

  const CHANGES = {
    place(el) { placeTarget(el.dataset.id, el.value); render(true); },
    rename(el) {
      const v = el.value.trim();
      if (v && v !== attrs(el.dataset.id).friendly_name) S.cfg.names[el.dataset.id] = v; else delete S.cfg.names[el.dataset.id];
      saveCfg(); el.blur(); render(true);
    },
    color(el) { doAction(el.dataset.id, 'color', el.value); },
    'th-heater'(el) { const h = S.sheet.draft.heaters; const id = el.dataset.id; S.sheet.draft.heaters = el.checked ? h.concat(id) : h.filter((x) => x !== id); render('sheet'); },
    'g-member'(el) { const m = S.sheet.draft.members; const id = el.dataset.id; S.sheet.draft.members = el.checked ? m.concat(id) : m.filter((x) => x !== id); render('sheet'); },
    'card-extra'(el) { const c = findCard(S.sheet.room, S.sheet.cid); c.extras = el.checked ? c.extras.concat(el.dataset.id) : c.extras.filter((x) => x !== el.dataset.id); saveCfg(); render(true); },
    'force-sim'(el) { lsSet('foyer.forceSim', el.checked ? '1' : '0'); location.reload(); }
  };

  function bindEvents() {
    document.addEventListener('click', (ev) => {
      const el = ev.target.closest('[data-act]');
      if (!el || !ACTS[el.dataset.act]) return;
      if (el.tagName === 'A') return;
      ev.preventDefault();
      ACTS[el.dataset.act](el, ev);
    });
    document.addEventListener('change', (ev) => {
      const el = ev.target;
      if (el.dataset.actChange && CHANGES[el.dataset.actChange]) return CHANGES[el.dataset.actChange](el);
      if (el.dataset.range) {
        // Luminosité à 0 : on éteint plutôt que de régler à 1 %.
        if (el.dataset.action === 'brightness' && +el.value === 0) doAction(el.dataset.id, 'turn_off');
        else doAction(el.dataset.id, el.dataset.action, el.value);
        el.blur(); S.dragging = false; return;
      }
      if (el.dataset.onvifPick !== undefined && S.sheet) { S.sheet.pick = +el.dataset.onvifPick; return; }
      if (el.dataset.rf && S.sheet) {
        setPath(S.sheet.draft, el.dataset.rf, el.type === 'number' ? (el.value === '' ? '' : +el.value) : el.value);
        // Une nouvelle cible change la liste d'actions possibles.
        const m = /^actions\.(\d+)\.(target|type)$/.exec(el.dataset.rf);
        if (m) {
          const a = S.sheet.draft.actions[+m[1]];
          if (m[2] === 'type') Object.assign(a, newRule('actions', a.type), { type: a.type });
          const key = a.target && a.target.startsWith('group:') ? 'group.x' : a.target;
          if (a.type === 'device' && !actionsFor(key).includes(a.action)) a.action = actionsFor(key)[0];
        }
        const t = /^triggers\.(\d+)\.type$/.exec(el.dataset.rf);
        if (t) S.sheet.draft.triggers[+t[1]] = newRule('triggers', el.value);
        if (el.dataset.rerender) { el.blur(); render('sheet'); }
      }
    });
    document.addEventListener('input', (ev) => {
      const el = ev.target;
      if (el.dataset.range) {
        S.dragging = true;
        const o = $('#out-' + el.dataset.range);
        if (o) o.textContent = el.dataset.action === 'brightness' && +el.value === 0 ? 'Éteinte' : el.value + ' ' + el.dataset.unit;
        el.style.setProperty('--pct', el.value + '%');
        return;
      }
      if (el.dataset.bind === 'search') { S.search = el.value; const pos = el.selectionStart; render(true); const n = $('#dev-search'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
      if (el.dataset.sheetq) { S.sheet.q = el.value; const id = el.id, pos = el.selectionStart; render('sheet'); const n = document.getElementById(id); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
      if (el.dataset.onvif && S.sheet && S.sheet.v) { S.sheet.v[el.dataset.onvif] = el.value; return; }
      if (el.dataset.draft && S.sheet) { S.sheet.draft[el.dataset.draft] = el.type === 'number' ? +el.value : el.value; return; }
      if (el.dataset.rf && S.sheet && el.tagName === 'INPUT') setPath(S.sheet.draft, el.dataset.rf, el.type === 'number' ? (el.value === '' ? '' : +el.value) : el.value);
    });
    document.addEventListener('pointerdown', (ev) => { if (ev.target.matches && ev.target.matches('input[type="range"]')) S.dragging = true; });
    document.addEventListener('pointerup', () => { if (S.dragging && !gDrag) setTimeout(() => { S.dragging = false; }, 50); });
    // Jauges arrondies : on glisse le curseur le long de l'arc, la consigne part au relâchement.
    let gDrag = null;
    const gaugeMove = (ev) => {
      const r = $('svg', gDrag.el).getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width * 200 - 100, y = (ev.clientY - r.top) / r.height * 200 - 100;
      if (x * x + y * y < 35 * 35) return;   // centre : pas de saut
      let rel = ((Math.atan2(y, x) * 180 / Math.PI - 135) % 360 + 360) % 360;
      if (rel > 270) rel = rel > 315 ? 0 : 270;
      const v = clampT(7 + 21 * rel / 270);
      if (v !== gDrag.val) { gDrag.val = v; paintGauge(gDrag.el, v); gDrag.moved = true; }
    };
    document.addEventListener('pointerdown', (ev) => {
      const g = ev.target.closest && ev.target.closest('[data-gauge]');
      if (!g || ev.button > 0) return;
      gDrag = { el: g, id: ev.pointerId, val: +g.dataset.val, start: +g.dataset.val };
      S.dragging = true; g.classList.add('is-drag');
      try { g.setPointerCapture(ev.pointerId); } catch (e) { /* */ }
      gaugeMove(ev);
    });
    document.addEventListener('pointermove', (ev) => { if (gDrag && ev.pointerId === gDrag.id) { ev.preventDefault(); gaugeMove(ev); } });
    const gaugeEnd = (ev) => {
      if (!gDrag || ev.pointerId !== gDrag.id) return;
      const d = gDrag; gDrag = null; d.el.classList.remove('is-drag');
      S.dragging = false;
      if (ev.type === 'pointercancel') { paintGauge(d.el, d.start); return; }
      if (d.val !== d.start) gaugeCommit(d.el.dataset.gauge, d.val);
    };
    document.addEventListener('pointerup', gaugeEnd);
    document.addEventListener('pointercancel', gaugeEnd);
    // Graphiques : le doigt suit la courbe et affiche la mesure la plus proche.
    let scrub = null, scrubbed = false;
    const scrubMove = (ev) => {
      const { el, c } = scrub, r = el.getBoundingClientRect();
      if (!scrub.tip) {
        scrubbed = true;
        el.insertAdjacentHTML('beforeend', '<i class="scrub-line"></i><i class="scrub-dot"></i><div class="scrub-tip"></div>');
        scrub.tip = $('.scrub-tip', el);
      }
      const fx = (ev.clientX - r.left) / r.width;
      let i = 0;
      c.at.forEach((p, k) => { if (Math.abs(p[0] - fx) < Math.abs(c.at[i][0] - fx)) i = k; });
      const [t, v] = c.pts[i], x = c.at[i][0] * r.width, d = new Date(t);
      const day = d.toDateString() === new Date().toDateString() ? '' : d.toLocaleDateString('fr-FR', { weekday: 'short' }) + ' ';
      scrub.tip.innerHTML = '<b>' + esc(nf2.format(v) + ' ' + c.unit) + '</b> ' + esc(day + hhmmOf(t));
      const w = scrub.tip.offsetWidth;
      scrub.tip.style.left = Math.max(0, Math.min(r.width - w, x - w / 2)) + 'px';
      $('.scrub-line', el).style.left = x + 'px';
      Object.assign($('.scrub-dot', el).style, { left: x + 'px', top: c.at[i][1] * r.height + 'px' });
    };
    document.addEventListener('pointerdown', (ev) => {
      if (scrub) return;
      scrubbed = false;
      const el = ev.target.closest && ev.target.closest('[data-chart]');
      if (!el || ev.button > 0 || S.edit) return;
      scrub = { el, id: ev.pointerId, x: ev.clientX, c: S.charts[el.dataset.chart] };
      S.dragging = true;
      try { el.setPointerCapture(ev.pointerId); } catch (e) { /* */ }
      if (!el.closest('.tile')) scrubMove(ev);
    });
    document.addEventListener('pointermove', (ev) => {
      if (scrub && ev.pointerId === scrub.id && (scrub.tip || Math.abs(ev.clientX - scrub.x) > 6)) scrubMove(ev);
    });
    const scrubEnd = (ev) => {
      if (!scrub || ev.pointerId !== scrub.id) return;
      $$('.scrub-line, .scrub-dot, .scrub-tip', scrub.el).forEach((n) => n.remove());
      const moved = scrub.tip;
      scrub = null; S.dragging = false;
      if (moved) scheduleRender();
    };
    document.addEventListener('pointerup', scrubEnd);
    document.addEventListener('pointercancel', scrubEnd);
    // Un glissement sur le graphique d'une tuile ne doit pas ouvrir sa fiche.
    document.addEventListener('click', (ev) => { if (scrubbed) { scrubbed = false; ev.preventDefault(); ev.stopPropagation(); } }, true);
    document.addEventListener('keydown', (ev) => {
      const g = ev.target.closest && ev.target.closest('[data-gauge]');
      if (!g) return;
      const step = { ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5, PageUp: 2, PageDown: -2 }[ev.key];
      if (!step) return;
      ev.preventDefault();
      const key = g.dataset.gauge;
      gaugeCommit(key, clampT(+g.dataset.val + step));
      const n = document.querySelector('[data-gauge="' + key + '"]'); if (n) n.focus();
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && S.sheet) closeSheet();
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('article[data-act]')) { ev.preventDefault(); ev.target.click(); }
    });
    // Glisser-déposer des tuiles (mode personnalisation)
    document.addEventListener('dragstart', (ev) => {
      const t = ev.target.closest && ev.target.closest('.tile[draggable="true"]');
      if (!t) return;
      S.drag = { room: t.dataset.room, cid: t.dataset.cid };
      t.classList.add('is-dragging');
      try { ev.dataTransfer.setData('text/plain', t.dataset.cid); ev.dataTransfer.effectAllowed = 'move'; } catch (e) { /* */ }
    });
    document.addEventListener('dragover', (ev) => {
      if (!S.drag) return;
      const over = ev.target.closest('.tile, .grid');
      if (!over) return;
      ev.preventDefault();
      $$('.drop-before').forEach((n) => n.classList.remove('drop-before'));
      if (over.classList.contains('tile') && over.dataset.cid) over.classList.add('drop-before');
    });
    document.addEventListener('drop', (ev) => {
      if (!S.drag) return;
      ev.preventDefault();
      const tile = ev.target.closest('.tile[data-cid]'), grid = ev.target.closest('.grid');
      const toRoom = tile ? tile.dataset.room : grid ? grid.dataset.room : null;
      if (toRoom && !(tile && tile.dataset.cid === S.drag.cid)) moveCard(S.drag.room, S.drag.cid, toRoom, tile ? tile.dataset.cid : null);
      S.drag = null; render(true);
    });
    document.addEventListener('dragend', () => { S.drag = null; $$('.is-dragging, .drop-before').forEach((n) => n.classList.remove('is-dragging', 'drop-before')); });
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; if (S.view === 'settings') render(true); });
  }

  /* ------------------------------------------------------------------ caméras simulées & images rafraîchies */
  function camLoop() {
    const t = performance.now();
    if (window.SimCam && S.backend && S.backend.mode === 'sim') {
      $$('canvas[data-simcam]').forEach((c) => {
        // Le canevas épouse la taille réelle de la tuile : rien n'est rogné.
        const w = Math.round(Math.min(1280, c.clientWidth * Math.min(1.5, devicePixelRatio || 1)));
        const h = Math.round(w * (c.clientHeight / Math.max(1, c.clientWidth)));
        if (w > 0 && h > 0 && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; }
        window.SimCam.draw(c, c.dataset.simcam, S.states, t);
      });
    }
    requestAnimationFrame(camLoop);
  }
  setInterval(() => {
    if (document.hidden) return;
    $$('img[data-refresh]').forEach((img) => {
      const every = (+img.dataset.refresh || 5) * 1000;
      if (!img._init) { img._init = true; img._last = Date.now(); img.addEventListener('load', () => { img._busy = false; img.classList.remove('cam-err'); }); img.addEventListener('error', () => { img._busy = false; img.classList.add('cam-err'); }); }
      if (img._busy && Date.now() - img._last < 15000) return;
      if (Date.now() - img._last >= every) { img._busy = true; img._last = Date.now(); img.src = img.dataset.base + '&t=' + Date.now(); }
    });
  }, 1000);

  function applyTheme() {
    const t = S.cfg ? S.cfg.settings.theme : 'auto';
    if (t === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', t);
  }

  /* ------------------------------------------------------------------ connexion (mot de passe) */
  function renderLogin(msg) {
    document.getElementById('app').innerHTML = '<div class="login"><form class="login-card" id="login-form"><span class="logo big">' + logoSVG() + '</span><h1>Foyer</h1>' +
      '<p class="muted">Entre le mot de passe défini dans le fichier .env de ton NAS.</p>' +
      '<label class="lbl" for="pw">Mot de passe</label><input id="pw" class="input" type="password" autocomplete="current-password" required autofocus>' +
      (msg ? '<p class="error">' + esc(msg) + '</p>' : '') + '<button class="btn btn-accent wide" type="submit">Entrer</button></form></div>';
    $('#login-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const r = await fetch('/api/login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) });
        if (r.ok) location.reload();
        else if (r.status === 403) renderLogin((await r.json().catch(() => ({}))).error || 'Connexion impossible.');
        else renderLogin(r.status === 429 ? 'Trop d\'essais. Réessaie dans quelques minutes.' : 'Mot de passe incorrect.');
      } catch (e) { renderLogin('Le serveur ne répond pas.'); }
    });
  }

  /* ------------------------------------------------------------------ démarrage */
  async function boot() {
    const hash = (location.hash || '').slice(1);
    if (NAV.some((n) => n[0] === hash)) S.view = hash;
    let backend = null;
    if (window.FOYER_DEMO) {
      backend = new window.SimBackend();
      S.banner = 'Simulation : appareils, routines et caméras sont simulés dans ton navigateur. Une fois installé sur ton NAS, Foyer pilote tes vrais appareils.';
    } else {
      let health = null;
      try { const r = await fetch('/api/health', { credentials: 'same-origin' }); if (r.ok) health = await r.json(); } catch (e) { /* serveur absent */ }
      S.health = health;
      if (!health) {
        backend = new window.SimBackend();
        S.banner = 'Serveur Foyer injoignable : affichage en simulation.';
      } else if (health.auth && !health.logged) {
        return renderLogin();
      } else if (!health.ha.configured || lsGet('foyer.forceSim') === '1') {
        backend = new window.SimBackend();
        S.banner = health.ha.configured ? 'Simulation activée sur cet appareil (Réglages).' : 'Home Assistant n\'est pas encore relié. En attendant, voici une simulation.';
        S.bannerLink = !health.ha.configured;
      } else {
        backend = new HABackend(health);
      }
    }
    S.backend = backend;
    S.setup = (window.FOYER_DEMO || !S.health) ? new window.SimSetup(backend) : RealSetup;
    S.cfg = normalize(await backend.loadConfig());
    if (S.cfg._migrated) { delete S.cfg._migrated; saveCfg(); }
    applyTheme();
    document.getElementById('app').innerHTML = shellHTML();
    bindEvents();
    await backend.start({
      onSnapshot(states, registry, ha) { S.states = Object.assign({}, states); S.registry = registry || {}; if (ha && S.health) S.health.ha = ha; scheduleRender(); },
      onState(id, s) { if (s) S.states[id] = s; else delete S.states[id]; scheduleRender(); },
      onLog(e) { if (backend.mode === 'ha') { S.logs.unshift(e); S.logs.length = Math.min(S.logs.length, 80); } if (S.view === 'routines') scheduleRender(); },
      onToast(m, t) { toast(m, t); },
      onHA(ha) { if (S.health) S.health.ha = ha; scheduleRender(); },
      onConn(ok) { S.connected = ok; scheduleRender(); },
      async onRemoteConfig() { if (!S.sheet && !S.dragging) { S.cfg = normalize(await backend.loadConfig()); delete S.cfg._migrated; scheduleRender(); } }
    });
    render(true);
    requestAnimationFrame(camLoop);
    setInterval(() => { if (!S.sheet && S.view === 'home') scheduleRender(); }, 30000);
    if ('serviceWorker' in navigator && !window.FOYER_DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
