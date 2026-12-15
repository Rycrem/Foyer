/* Foyer — moteur partagé (navigateur + serveur Node).
 * Traduit les actions de l'interface en appels de services Home Assistant
 * et exécute les routines (déclencheurs horaires, déclencheurs d'état, conditions). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const domainOf = (id) => String(id || '').split('.')[0];

  const TOGGLE_DOMAINS = ['light', 'switch', 'fan', 'humidifier', 'input_boolean', 'siren',
    'media_player', 'climate', 'water_heater', 'automation', 'remote'];

  // Distributeur de croquettes : l'entité « nombre » qui déclenche un repas (Tuya manual_feed, etc.).
  const FEED_RE = /feed|nourri|servir|repas|portion|croquette|meal|food|distribu/i;
  const FEED_NOT_RE = /serving_?size|weight|poids|per_?day|par_?jour|calibr|record|report|histor|count|total|slow|volume|light|lumi|son|sound|voice|vocal|camera/i;
  function isFeeder(entityId, name) {
    const d = domainOf(entityId);
    if (d !== 'number' && d !== 'input_number') return false;
    const txt = entityId + ' ' + (name || '');
    return FEED_RE.test(txt) && !FEED_NOT_RE.test(entityId);
  }

  // Actions proposées selon le type d'appareil (utilisé par l'éditeur de routines).
  function actionsFor(entityId, platform, name) {
    const d = domainOf(entityId);
    if (d === 'number' || d === 'input_number') return isFeeder(entityId, name) ? ['feed'] : ['set_value'];
    if (d === 'alarm_control_panel') return platform === 'blink' ? ['arm_away', 'disarm'] : ['arm_away', 'arm_home', 'arm_night', 'disarm'];
    if (d === 'camera') return platform === 'blink' ? ['snapshot', 'record'] : [];
    if (d === 'group') return ['turn_on', 'turn_off', 'toggle', 'brightness'];
    if (d === 'light') return ['turn_on', 'turn_off', 'toggle', 'brightness', 'color'];
    if (d === 'humidifier') return ['turn_on', 'turn_off', 'toggle', 'humidity'];
    if (d === 'climate') return ['preset', 'turn_on', 'turn_off', 'temperature'];
    if (d === 'select' || d === 'input_select') return ['select_option'];
    if (d === 'cover') return ['open', 'close', 'stop'];
    if (d === 'lock') return ['lock', 'unlock'];
    if (d === 'button' || d === 'input_button') return ['press'];
    if (d === 'scene' || d === 'script') return ['turn_on'];
    if (d === 'vacuum') return ['start', 'return_to_base'];
    if (TOGGLE_DOMAINS.includes(d)) return ['turn_on', 'turn_off', 'toggle'];
    return [];
  }

  const ACTION_LABELS = {
    turn_on: 'Allumer', turn_off: 'Éteindre', toggle: 'Basculer', brightness: 'Luminosité (%)',
    color: 'Couleur', humidity: 'Humidité cible (%)', temperature: 'Température (°C)', preset: 'Mode de chauffe', select_option: 'Choisir',
    open: 'Ouvrir', close: 'Fermer', stop: 'Arrêter', lock: 'Verrouiller', unlock: 'Déverrouiller',
    press: 'Appuyer', start: 'Démarrer', return_to_base: 'Retour à la base',
    arm_away: 'Armer (absent)', arm_home: 'Armer (présent)', arm_night: 'Armer (nuit)', disarm: 'Désarmer',
    snapshot: 'Prendre une photo', record: 'Enregistrer un clip', feed: 'Servir (portions)', set_value: 'Régler la valeur'
  };

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return [255, 200, 120];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Renvoie {domain, service, data} pour Home Assistant.
  function serviceCall(entityId, action, value) {
    const d = domainOf(entityId);
    const data = { entity_id: entityId };
    switch (action) {
      case 'brightness':
        return { domain: 'light', service: 'turn_on', data: Object.assign(data, { brightness_pct: clamp(+value, 1, 100) }) };
      case 'color':
        return { domain: 'light', service: 'turn_on', data: Object.assign(data, { rgb_color: hexToRgb(value) }) };
      case 'color_temp':
        return { domain: 'light', service: 'turn_on', data: Object.assign(data, { color_temp_kelvin: +value }) };
      case 'humidity':
        return { domain: 'humidifier', service: 'set_humidity', data: Object.assign(data, { humidity: +value }) };
      case 'preset':
        return { domain: 'climate', service: 'set_preset_mode', data: Object.assign(data, { preset_mode: value }) };
      case 'hvac':
        return { domain: 'climate', service: 'set_hvac_mode', data: Object.assign(data, { hvac_mode: value }) };
      case 'select_option':
        return { domain: d === 'input_select' ? 'input_select' : 'select', service: 'select_option', data: Object.assign(data, { option: value }) };
      case 'mode':
        return { domain: d, service: 'set_mode', data: Object.assign(data, { mode: value }) };
      case 'temperature':
        return { domain: 'climate', service: 'set_temperature', data: Object.assign(data, { temperature: +value }) };
      case 'open': return { domain: 'cover', service: 'open_cover', data };
      case 'close': return { domain: 'cover', service: 'close_cover', data };
      case 'stop': return { domain: 'cover', service: 'stop_cover', data };
      case 'position':
        return { domain: 'cover', service: 'set_cover_position', data: Object.assign(data, { position: +value }) };
      case 'lock': return { domain: 'lock', service: 'lock', data };
      case 'unlock': return { domain: 'lock', service: 'unlock', data };
      case 'set_value': case 'feed':
        return { domain: d === 'input_number' ? 'input_number' : 'number', service: 'set_value', data: Object.assign(data, { value: action === 'feed' ? Math.max(1, Math.round(+value || 1)) : +value }) };
      case 'press': return { domain: d === 'input_button' ? 'input_button' : 'button', service: 'press', data };
      case 'start': return { domain: 'vacuum', service: 'start', data };
      case 'arm_away': return { domain: 'alarm_control_panel', service: 'alarm_arm_away', data };
      case 'arm_home': return { domain: 'alarm_control_panel', service: 'alarm_arm_home', data };
      case 'arm_night': return { domain: 'alarm_control_panel', service: 'alarm_arm_night', data };
      case 'disarm': return { domain: 'alarm_control_panel', service: 'alarm_disarm', data };
      // Caméras Blink : nouvelle photo, nouveau clip (actions de l'intégration Blink de Home Assistant)
      case 'snapshot': return { domain: 'blink', service: 'trigger_camera', data };
      case 'record': return { domain: 'blink', service: 'record', data };
      case 'return_to_base': return { domain: 'vacuum', service: 'return_to_base', data };
      case 'turn_on': case 'turn_off': case 'toggle':
        if (d === 'cover') return { domain: 'cover', service: action === 'turn_off' ? 'close_cover' : (action === 'toggle' ? 'toggle' : 'open_cover'), data };
        if (d === 'lock') return { domain: 'lock', service: action === 'turn_off' ? 'unlock' : 'lock', data };
        if (d === 'alarm_control_panel') return { domain: d, service: action === 'turn_off' ? 'alarm_disarm' : 'alarm_arm_away', data };
        if (d === 'scene' || d === 'script') return { domain: d, service: 'turn_on', data };
        if (TOGGLE_DOMAINS.includes(d)) return { domain: d, service: action, data };
        return { domain: 'homeassistant', service: action, data };
      default:
        return null;
    }
  }

  function clamp(v, a, b) { return Math.min(b, Math.max(a, isFinite(v) ? v : a)); }

  function resolveTargets(target, cfg) {
    if (String(target).startsWith('group:')) {
      const g = ((cfg && cfg.groups) || []).find((x) => 'group:' + x.id === target);
      return g ? g.members.slice() : [];
    }
    return [target];
  }

  // Comparaison tolérante : numérique si possible, sinon texte (insensible à la casse).
  function compare(actual, op, expected) {
    const a = parseFloat(actual), b = parseFloat(expected);
    const numeric = isFinite(a) && isFinite(b) && String(actual).trim() !== '' && String(expected).trim() !== '';
    if (numeric) {
      switch (op) {
        case '>': return a > b; case '<': return a < b; case '>=': return a >= b; case '<=': return a <= b;
        case '!=': return a !== b; default: return a === b;
      }
    }
    const x = String(actual).toLowerCase(), y = String(expected).toLowerCase();
    if (op === '!=') return x !== y;
    if (op === '=' || op === '==') return x === y;
    return false;
  }

  function evalCondition(c, states) {
    const s = states[c.entity];
    if (!s) return false;
    const actual = c.attribute ? (s.attributes || {})[c.attribute] : s.state;
    return compare(actual, c.op || '=', c.value);
  }

  /* ------------------------------------------------------------------ thermostats
   * Un thermostat compare un thermomètre à une température cible, et fait passer un ou plusieurs
   * radiateurs entre « chauffe » (Confort) et « repos » (Éco, Hors-gel ou Arrêt).
   * Cible : plages horaires (programme), valeur fixe, ou dérogation temporaire (boutons + / −). */
  function slotTime(day, at) {
    const p = String(at || '').split(':').map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), p[0] || 0, p[1] || 0).getTime();
  }
  // Calcul d'un programme : plages {at, target, days}, mode, dérogation, consigne fixe.
  function baseSchedule(t, now, ms) {
    const slots = (t.slots || []).filter((x) => /^\d{1,2}:\d{2}$/.test(x.at) && isFinite(+x.target));
    let prev = null, next = null;
    for (let dd = -7; dd <= 7; dd++) {
      const day = new Date(now); day.setDate(day.getDate() + dd);
      for (const x of slots) {
        if (x.days && x.days.length && !x.days.includes(day.getDay())) continue;
        const t0 = slotTime(day, x.at);
        if (t0 <= ms) { if (!prev || t0 > prev.t) prev = { t: t0, target: +x.target }; }
        else if (!next || t0 < next.t) next = { t: t0, target: +x.target };
      }
    }
    if (t.override && +t.override.until > ms && isFinite(+t.override.target)) {
      return { target: +t.override.target, source: 'override', until: +t.override.until, next: t.mode === 'manual' ? null : next };
    }
    if (t.mode === 'manual' || !slots.length) return { target: isFinite(+t.manualTarget) ? +t.manualTarget : 19, source: 'manual' };
    return { target: prev ? prev.target : +slots[0].target, source: 'slot', next };
  }

  const FROST = 7;
  const WEEK = [1, 2, 3, 4, 5], WEEKEND = [0, 6];
  // Programme commun de la maison : { on, mode: auto|manual|frost, manualTarget, override, program: { week: [{at,target}], weekend: [...] } }
  function houseSlots(h) {
    const p = (h && h.program) || {};
    return (p.week || []).map((x) => ({ at: x.at, target: x.target, days: WEEK }))
      .concat((p.weekend || []).map((x) => ({ at: x.at, target: x.target, days: WEEKEND })));
  }
  function houseSchedule(h, now) {
    now = now || new Date();
    if (!h) return { target: null, source: 'none' };
    if (h.on === false) return { target: null, source: 'houseoff' };
    if (h.mode === 'frost') return { target: FROST, source: 'frost' };
    return baseSchedule({ mode: h.mode, manualTarget: h.manualTarget, override: h.override, slots: houseSlots(h) }, now, now.getTime());
  }
  const followsHouse = (t, cfg) => !!(t && t.followHouse && cfg && cfg.heating);

  // Cible d'un thermostat à un instant donné. cfg (facultatif) donne accès au programme de la maison.
  function thermoSchedule(t, now, cfg) {
    now = now || new Date();
    const ms = now.getTime();
    if (!t) return { target: null, source: 'none' };
    if (t.enabled === false) return { target: FROST, source: 'disabled' };
    if (followsHouse(t, cfg)) {
      const off = isFinite(+t.offset) ? +t.offset : 0;
      const h = houseSchedule(cfg.heating, now);
      if (h.source === 'houseoff') return { target: FROST, source: 'houseoff', house: true };
      if (h.source === 'frost') return { target: FROST, source: 'frost', house: true };
      // Un réglage fait sur la carte de la pièce garde la main jusqu'à sa fin.
      if (t.override && +t.override.until > ms && isFinite(+t.override.target)) {
        return { target: +t.override.target, source: 'override', until: +t.override.until, next: h.next ? { t: h.next.t, target: h.next.target + off } : null, house: true };
      }
      const same = h.source === 'override' && cfg.heating.override && cfg.heating.override.same;
      const r = Object.assign({}, h, { house: true, houseSource: h.source });
      r.target = clamp(h.target + (same ? 0 : off), 5, 30);
      if (r.source === 'override') r.source = 'houseoverride';
      if (h.next) r.next = { t: h.next.t, target: h.next.target + off };
      return r;
    }
    if (t.mode === 'off') return { target: null, source: 'off' };
    return baseSchedule(t, now, ms);
  }

  // Commande à envoyer à un radiateur pour chauffer (heat = true) ou se reposer.
  const pickOpt = (list, re) => (list || []).find((o) => re.test(String(o).toLowerCase()));
  const OFF_RE = { eco: /^eco/, frost: /frost|away|hors|gel/, off: /^(off|none|arret|arrêt|stop)$/ };
  const COMFORT_RE = /^(comfort|confort)$/;
  function heaterCommand(id, heat, offMode, states) {
    const d = domainOf(id), s = states[id];
    if (!s || s.state === 'unavailable') return null;
    const a = s.attributes || {};
    offMode = offMode || 'eco';
    if (d === 'switch' || d === 'input_boolean') return { action: heat ? 'turn_on' : 'turn_off', want: heat ? 'on' : 'off', current: s.state };
    if (d === 'climate') {
      const pm = a.preset_modes;
      const cur = s.state === 'off' ? 'off' : a.preset_mode;
      if (Array.isArray(pm) && pm.length) {
        if (heat) { const p = pickOpt(pm, COMFORT_RE) || pickOpt(pm, /comfort|confort/) || pm[0]; return { action: 'preset', value: p, want: p, current: cur, needOn: s.state === 'off' }; }
        if (offMode === 'off') return { action: 'turn_off', want: 'off', current: cur };
        const p = pickOpt(pm, OFF_RE[offMode] || OFF_RE.eco) || pickOpt(pm, OFF_RE.eco) || pickOpt(pm, OFF_RE.frost);
        if (p) return { action: 'preset', value: p, want: p, current: cur, needOn: s.state === 'off' };
        return { action: 'turn_off', want: 'off', current: cur };
      }
      return { action: 'hvac', value: heat ? 'heat' : 'off', want: heat ? 'heat' : 'off', current: s.state };
    }
    if (d === 'select' || d === 'input_select') {
      const o = a.options || [];
      const v = heat ? (pickOpt(o, COMFORT_RE) || pickOpt(o, /comfort|confort/))
        : (pickOpt(o, OFF_RE[offMode] || OFF_RE.eco) || pickOpt(o, OFF_RE.eco) || pickOpt(o, OFF_RE.frost));
      return v ? { action: 'select_option', value: v, want: v, current: s.state } : null;
    }
    return null;
  }
  // Un radiateur est « en chauffe » s'il est dans l'état que le thermostat lui donne pour chauffer.
  function heaterIsHeating(id, states) {
    const c = heaterCommand(id, true, 'eco', states);
    return !!c && String(c.current).toLowerCase() === String(c.want).toLowerCase();
  }

  const pad = (n) => String(n).padStart(2, '0');
  const hhmm = (d) => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* Planificateur de routines.
   * opts: getConfig(), getStates(), call(domain, service, data), notify(title, message), onLog(entry) */
  function createScheduler(opts) {
    const edges = {};       // dernier résultat de chaque déclencheur d'état (détection de front)
    let lastMinute = '';
    const log = [];
    const running = new Set();

    function addLog(entry) {
      entry.t = Date.now();
      log.unshift(entry);
      if (log.length > 80) log.length = 80;
      if (opts.onLog) opts.onLog(entry);
    }

    async function runActions(routine) {
      const cfg = opts.getConfig();
      for (const a of routine.actions || []) {
        if (a.type === 'delay') { await sleep(clamp(+a.seconds, 0, 86400) * 1000); continue; }
        if (a.type === 'notify') { await opts.notify(routine.name, a.message || routine.name); continue; }
        for (const id of resolveTargets(a.target, cfg)) {
          let action = a.action;
          // Une action "luminosité" sur un groupe ne s'applique qu'aux lumières.
          if (action === 'brightness' && domainOf(id) !== 'light') action = 'turn_on';
          const call = serviceCall(id, action, a.value);
          if (call) {
            try { await opts.call(call.domain, call.service, call.data); }
            catch (e) { addLog({ routine: routine.name, level: 'error', msg: 'Échec sur ' + id + ' : ' + (e.message || e) }); }
          }
        }
      }
    }

    async function fire(routine, reason, force) {
      if (!force && running.has(routine.id)) return;
      const states = opts.getStates();
      const failed = (routine.conditions || []).filter((c) => !evalCondition(c, states));
      if (!force && failed.length) {
        addLog({ routine: routine.name, level: 'skip', msg: 'Condition non remplie (' + reason + ')' });
        return;
      }
      running.add(routine.id);
      addLog({ routine: routine.name, level: 'run', msg: 'Déclenchée : ' + reason });
      try { await runActions(routine); }
      finally { running.delete(routine.id); routine.lastRun = Date.now(); }
    }

    // ---- thermostats : évalués à chaque tick et à chaque changement d'état (au plus toutes les 2 s)
    const thermo = {};
    let lastThermo = 0;
    const MIN_CYCLE = 3 * 60000;    // pas plus d'un basculement chauffe / repos toutes les 3 minutes
    const fmt1 = (v) => (Math.round(v * 10) / 10).toString().replace('.', ',');
    function runThermostats(now) {
      now = now || new Date();
      const ms = now.getTime();
      if (ms - lastThermo < 2000) return;
      lastThermo = ms;
      const cfg = opts.getConfig() || {}, states = opts.getStates();
      for (const t of cfg.thermostats || []) {
        const rt = thermo[t.id] || (thermo[t.id] = { heating: null, lastSwitch: 0, sent: {} });
        const name = 'Thermostat ' + (t.name || '');
        const sch = thermoSchedule(t, now, cfg);
        let heat, offMode = t.offMode || 'eco';
        // Éteint (carte ou maison) : radiateurs coupés, mais on relance sous 7 °C pour éviter le gel.
        const shut = sch.source === 'disabled' || sch.source === 'houseoff';
        if (shut) offMode = 'off';
        if (shut !== !!rt.shut) {
          rt.shut = shut; rt.heating = null;
          addLog({ routine: name, level: 'run', msg: shut ? 'Éteint : radiateurs coupés (hors-gel sous 7 °C)' : 'Rallumé : cible ' + fmt1(sch.target) + ' °C' });
        }
        if (sch.source === 'off' || sch.source === 'frost') { heat = false; offMode = 'frost'; rt.heating = null; }
        else {
          const s = states[t.sensor];
          const temp = s ? parseFloat(s.state) : NaN;
          if (!isFinite(temp)) {
            if (!rt.warned) { addLog({ routine: name, level: 'error', msg: 'Thermomètre indisponible : radiateurs laissés tels quels' }); rt.warned = true; }
            if (!shut) continue;
            heat = false;   // éteint : on coupe même sans thermomètre
          } else {
            rt.warned = false;
            const h = isFinite(+t.hysteresis) && +t.hysteresis > 0 ? +t.hysteresis : 0.3;
            let want = rt.heating;
            if (temp <= sch.target - h) want = true;
            else if (temp >= sch.target + h) want = false;
            else if (want == null) want = temp < sch.target;
            if (want !== rt.heating) {
              if (rt.heating != null && ms - rt.lastSwitch < MIN_CYCLE) continue;
              rt.heating = want; rt.lastSwitch = ms;
              if (!shut) addLog({ routine: name, level: 'run', msg: fmt1(temp) + ' °C pour une cible de ' + fmt1(sch.target) + ' °C : ' + (want ? 'chauffe' : 'repos') });
            }
            heat = rt.heating;
          }
        }
        for (const hid of t.heaters || []) {
          const cmd = heaterCommand(hid, heat, offMode, states);
          if (!cmd || String(cmd.current).toLowerCase() === String(cmd.want).toLowerCase()) continue;
          if (ms - (rt.sent[hid] || 0) < 60000) continue;   // on laisse le temps au radiateur de répondre
          rt.sent[hid] = ms;
          (async () => {
            try {
              if (cmd.needOn) await opts.call('climate', 'turn_on', { entity_id: hid });
              const c = serviceCall(hid, cmd.action, cmd.value);
              if (c) await opts.call(c.domain, c.service, c.data);
            } catch (e) { addLog({ routine: name, level: 'error', msg: 'Échec sur ' + hid + ' : ' + (e.message || e) }); }
          })();
        }
      }
    }

    function routines() { return ((opts.getConfig() || {}).routines || []).filter((r) => r.enabled !== false); }

    // À appeler régulièrement (toutes les 15-30 s).
    function tick(now) {
      now = now || new Date();
      lastThermo = 0; runThermostats(now);
      const key = now.toDateString() + ' ' + hhmm(now);
      if (key === lastMinute) return;
      lastMinute = key;
      const t = hhmm(now), day = now.getDay();
      for (const r of routines()) {
        for (const tr of r.triggers || []) {
          if (tr.type === 'time' && tr.at === t && (!tr.days || !tr.days.length || tr.days.includes(day))) {
            fire(r, 'il est ' + t);
          }
        }
      }
    }

    // À appeler après chaque changement d'état.
    function onStates() {
      runThermostats();
      const states = opts.getStates();
      for (const r of routines()) {
        (r.triggers || []).forEach((tr, i) => {
          if (tr.type !== 'state') return;
          const k = r.id + ':' + i + ':' + tr.entity + tr.op + tr.value;
          const v = evalCondition(tr, states);
          if (v && edges[k] === false) fire(r, describeTrigger(tr, null));
          edges[k] = v;
        });
      }
    }

    function run(id) {
      const r = ((opts.getConfig() || {}).routines || []).find((x) => x.id === id);
      if (r) return fire(r, 'lancement manuel', true);
    }

    return { tick, onStates, run, log };
  }

  const DAY_NAMES = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
  const OP_LABELS = { '>': 'dépasse', '<': 'passe sous', '>=': '≥', '<=': '≤', '=': 'vaut', '!=': 'est différent de' };

  function describeDays(days) {
    if (!days || !days.length || days.length === 7) return 'Chaque jour';
    const s = days.slice().sort().join(',');
    if (s === '1,2,3,4,5') return 'En semaine';
    if (s === '0,6') return 'Le week-end';
    return days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAY_NAMES[d]).join(', ');
  }

  function describeTrigger(tr, nameOf) {
    nameOf = nameOf || ((x) => x);
    if (tr.type === 'time') return describeDays(tr.days) + ' à ' + tr.at;
    if (tr.type === 'state') return 'Quand ' + nameOf(tr.entity) + ' ' + (OP_LABELS[tr.op] || tr.op) + ' ' + tr.value;
    return 'Manuel';
  }

  return {
    domainOf, actionsFor, isFeeder, ACTION_LABELS, OP_LABELS, DAY_NAMES, serviceCall, resolveTargets,
    compare, evalCondition, createScheduler, describeTrigger, describeDays, TOGGLE_DOMAINS,
    thermoSchedule, houseSchedule, houseSlots, heaterCommand, heaterIsHeating, FROST
  };
});
