/* Foyer — simulation.
 * Imite Home Assistant dans le navigateur : mêmes entités, mêmes appels de service,
 * capteurs qui évoluent, litière qui reçoit des visites, caméras dessinées en direct. */
(function () {
  'use strict';
  const E = window.Engine;

  function ent(id, state, attributes) {
    return { entity_id: id, state: String(state), attributes: attributes || {}, last_changed: new Date().toISOString() };
  }

  function initialStates() {
    const list = [
      // Ampoule Tapo
      ent('light.ampoule_salon', 'on', { friendly_name: 'Ampoule salon', brightness: 178, rgb_color: [255, 196, 128], color_temp_kelvin: 2900, supported_color_modes: ['color_temp', 'hs'], _platform: 'tplink' }),
      // Thermomètres / déshumidificateurs Tuya
      ent('humidifier.deshum_chambre', 'on', { friendly_name: 'Déshumidificateur chambre', device_class: 'dehumidifier', humidity: 50, current_humidity: 58, min_humidity: 35, max_humidity: 80, available_modes: ['Auto', 'Continu', 'Nuit'], mode: 'Auto', _platform: 'tuya' }),
      ent('sensor.salon_temperature', 18.6, { friendly_name: 'Température salon', unit_of_measurement: '°C', device_class: 'temperature', _platform: 'tuya' }),
      ent('sensor.chambre_temperature', 20.4, { friendly_name: 'Température chambre', unit_of_measurement: '°C', device_class: 'temperature', _platform: 'tuya' }),
      ent('sensor.chambre_humidite', 58, { friendly_name: 'Humidité chambre', unit_of_measurement: '%', device_class: 'humidity', _platform: 'tuya' }),
      ent('humidifier.deshum_buanderie', 'off', { friendly_name: 'Déshumidificateur buanderie', device_class: 'dehumidifier', humidity: 55, current_humidity: 66, min_humidity: 35, max_humidity: 80, available_modes: ['Auto', 'Continu', 'Nuit'], mode: 'Auto', _platform: 'tuya' }),
      ent('sensor.buanderie_temperature', 18.1, { friendly_name: 'Température buanderie', unit_of_measurement: '°C', device_class: 'temperature', _platform: 'tuya' }),
      ent('sensor.buanderie_humidite', 66, { friendly_name: 'Humidité buanderie', unit_of_measurement: '%', device_class: 'humidity', _platform: 'tuya' }),
      // Litière connectée
      ent('sensor.litiere_etat', 'Prête', { friendly_name: 'Litière', icon_hint: 'litter', _platform: 'tuya' }),
      ent('sensor.litiere_bac', 42, { friendly_name: 'Bac à déchets', unit_of_measurement: '%', _platform: 'tuya' }),
      ent('sensor.litiere_passages', 3, { friendly_name: 'Passages aujourd\'hui', unit_of_measurement: 'fois', _platform: 'tuya' }),
      ent('sensor.litiere_poids_chat', 4.6, { friendly_name: 'Poids du chat', unit_of_measurement: 'kg', device_class: 'weight', _platform: 'tuya' }),
      ent('number.distributeur_chat_nourrir', '1', { friendly_name: 'Distributeur chat', min: 1, max: 12, step: 1, mode: 'box', _platform: 'tuya' }),
      ent('sensor.distributeur_chat_dernier_repas', '2', { friendly_name: 'Dernier repas', _platform: 'tuya' }),
      ent('sensor.distributeur_chat_reserve', 'Pleine', { friendly_name: 'Réserve de croquettes', _platform: 'tuya' }),
      ent('sensor.distributeur_chat_erreur', 'none', { friendly_name: 'Alerte distributeur', _platform: 'tuya' }),
      ent('button.litiere_nettoyer', 'unknown', { friendly_name: 'Nettoyer maintenant', _platform: 'tuya' }),
      ent('button.litiere_bac_vide', 'unknown', { friendly_name: 'Bac vidé', _platform: 'tuya' }),
      ent('switch.litiere_auto', 'on', { friendly_name: 'Nettoyage automatique', _platform: 'tuya' }),
      // Caméras (exemples)
      ent('camera.salon', 'streaming', { friendly_name: 'Caméra salon', _platform: 'tapo' }),
      ent('camera.coin_litiere', 'streaming', { friendly_name: 'Caméra coin litière', _platform: 'tapo' }),
      // Appareils d'exemple, pas encore placés sur le tableau de bord
      ent('switch.prise_bureau', 'off', { friendly_name: 'Prise bureau', _platform: 'tplink' }),
      ent('sensor.prise_bureau_puissance', 0, { friendly_name: 'Consommation bureau', unit_of_measurement: 'W', device_class: 'power', _platform: 'tplink' }),
      ent('light.ampoule_chambre', 'off', { friendly_name: 'Ampoule chambre', brightness: 120, rgb_color: [255, 214, 170], supported_color_modes: ['color_temp'], _platform: 'tplink' }),
      ent('cover.volet_salon', 'open', { friendly_name: 'Volet salon', current_position: 100, _platform: 'tuya' }),
      ent('binary_sensor.porte_entree', 'off', { friendly_name: 'Porte d\'entrée', device_class: 'door', _platform: 'tuya' }),
      ent('fan.ventilateur_bureau', 'off', { friendly_name: 'Ventilateur bureau', _platform: 'tuya' }),
      // Radiateurs à fil pilote : module Wi-Fi Heatzy (thermostat à préréglages) et module Zigbee NodOn (liste de modes)
      ent('climate.radiateur_salon', 'heat', { friendly_name: 'Radiateur salon', hvac_modes: ['heat', 'off'], preset_modes: ['comfort', 'eco', 'away'], preset_mode: 'comfort', supported_features: 16, _platform: 'heatzy' }),
      ent('select.radiateur_chambre_fil_pilote', 'eco', { friendly_name: 'Radiateur chambre', options: ['comfort', 'comfort_-1', 'comfort_-2', 'eco', 'frost_protection', 'off'], _platform: 'mqtt' }),
      ent('sensor.radiateur_chambre_puissance', 0, { friendly_name: 'Consommation radiateur chambre', unit_of_measurement: 'W', device_class: 'power', _platform: 'mqtt' }),
      // Blink (Amazon) : caméra extérieure à image fixe + alarme du Sync Module
      ent('alarm_control_panel.blink_maison', 'disarmed', { friendly_name: 'Alarme Blink', supported_features: 3, _platform: 'blink' }),
      ent('camera.blink_jardin', 'idle', { friendly_name: 'Blink jardin', _platform: 'blink', _shot: Date.now() - 1000 * 60 * 47, _subject: '' }),
      ent('binary_sensor.blink_jardin_mouvement', 'off', { friendly_name: 'Mouvement jardin', device_class: 'motion', _platform: 'blink' }),
      ent('binary_sensor.blink_jardin_batterie', 'off', { friendly_name: 'Batterie jardin', device_class: 'battery', _platform: 'blink' }),
      ent('sensor.blink_jardin_temperature', 14.2, { friendly_name: 'Température jardin', unit_of_measurement: '°C', device_class: 'temperature', _platform: 'blink' }),
      ent('switch.blink_jardin_detection', 'on', { friendly_name: 'Détection de mouvement', _platform: 'blink' })
    ];
    const m = {};
    list.forEach((e) => { m[e.entity_id] = e; });
    return m;
  }

  const DEMO_CONFIG = {
    version: 1,
    rooms: [
      { id: 'salon', name: 'Salon', icon: 'sofa' },
      { id: 'chambre', name: 'Chambre', icon: 'bed' },
      { id: 'buanderie', name: 'Buanderie', icon: 'washer' },
      { id: 'jardin', name: 'Jardin', icon: 'garden' }
    ],
    cards: {
      salon: [
        { id: 'c1', target: 'light.ampoule_salon', size: 'm', extras: [] },
        { id: 'c2', target: 'group:deshums', size: 'm', extras: [] },
        { id: 'c3', target: 'camera.salon', size: 'l', extras: [] },
        { id: 'c18', target: 'thermo:th2', size: 's', extras: [] },
        { id: 'c15', target: 'climate.radiateur_salon', size: 'm', extras: [] }
      ],
      chambre: [
        { id: 'c4', target: 'humidifier.deshum_chambre', size: 'm', extras: ['sensor.chambre_temperature', 'sensor.chambre_humidite'] },
        { id: 'c5', target: 'sensor.chambre_temperature', size: 's', extras: [] },
        { id: 'c6', target: 'sensor.chambre_humidite', size: 's', extras: [] },
        { id: 'c17', target: 'thermo:th1', size: 'm', extras: [] },
        { id: 'c16', target: 'select.radiateur_chambre_fil_pilote', size: 'm', extras: ['sensor.chambre_temperature', 'sensor.radiateur_chambre_puissance'] }
      ],
      buanderie: [
        { id: 'c19', target: 'number.distributeur_chat_nourrir', size: 'm', extras: [] },
        { id: 'c7', target: 'sensor.litiere_etat', size: 'm', extras: ['sensor.litiere_bac', 'sensor.litiere_passages', 'sensor.litiere_poids_chat', 'button.litiere_nettoyer'] },
        { id: 'c8', target: 'humidifier.deshum_buanderie', size: 'm', extras: ['sensor.buanderie_temperature', 'sensor.buanderie_humidite'] },
        { id: 'c9', target: 'camera.coin_litiere', size: 'l', extras: [] },
        { id: 'c10', target: 'switch.litiere_auto', size: 's', extras: [] }
      ],
      jardin: [
        { id: 'c11', target: 'camera.blink_jardin', size: 'l', extras: [] },
        { id: 'c12', target: 'alarm_control_panel.blink_maison', size: 'm', extras: [] },
        { id: 'c13', target: 'binary_sensor.blink_jardin_mouvement', size: 's', extras: ['binary_sensor.blink_jardin_batterie', 'sensor.blink_jardin_temperature'] },
        { id: 'c14', target: 'switch.blink_jardin_detection', size: 's', extras: [] }
      ]
    },
    names: {},
    icons: {},
    groups: [
      { id: 'deshums', name: 'Déshumidificateurs', icon: 'droplets', members: ['humidifier.deshum_chambre', 'humidifier.deshum_buanderie'] },
      { id: 'tout', name: 'Toute la maison', icon: 'home', members: ['light.ampoule_salon', 'humidifier.deshum_chambre', 'humidifier.deshum_buanderie'] }
    ],
    routines: [
      { id: 'r1', name: 'Chambre trop humide', icon: 'droplets', enabled: true,
        triggers: [{ type: 'state', entity: 'sensor.chambre_humidite', op: '>', value: '60' }],
        conditions: [],
        actions: [{ type: 'device', target: 'humidifier.deshum_chambre', action: 'turn_on' },
                  { type: 'notify', message: 'Humidité chambre au-dessus de 60 %, déshumidificateur lancé.' }] },
      { id: 'r2', name: 'Réveil doux', icon: 'sun', enabled: true,
        triggers: [{ type: 'time', at: '07:30', days: [1, 2, 3, 4, 5] }],
        conditions: [],
        actions: [{ type: 'device', target: 'light.ampoule_salon', action: 'brightness', value: 35 },
                  { type: 'delay', seconds: 600 },
                  { type: 'device', target: 'light.ampoule_salon', action: 'brightness', value: 90 }] },
      { id: 'r3', name: 'Bac de litière presque plein', icon: 'cat', enabled: true,
        triggers: [{ type: 'state', entity: 'sensor.litiere_bac', op: '>', value: '80' }],
        conditions: [],
        actions: [{ type: 'notify', message: 'Le bac de la litière est plein à plus de 80 %. Pense à le vider.' }] },
      { id: 'r4', name: 'Je pars', icon: 'door', enabled: true,
        triggers: [],
        conditions: [],
        actions: [{ type: 'device', target: 'group:tout', action: 'turn_off' },
                  { type: 'device', target: 'humidifier.deshum_buanderie', action: 'turn_on' },
                  { type: 'device', target: 'alarm_control_panel.blink_maison', action: 'arm_away' }] },
      { id: 'r5', name: 'Mouvement au jardin', icon: 'shield', enabled: true,
        triggers: [{ type: 'state', entity: 'binary_sensor.blink_jardin_mouvement', op: '=', value: 'on' }],
        conditions: [{ entity: 'alarm_control_panel.blink_maison', op: '=', value: 'armed_away' }],
        actions: [{ type: 'device', target: 'light.ampoule_salon', action: 'brightness', value: 100 },
                  { type: 'notify', message: 'Mouvement détecté au jardin alors que l\'alarme est armée. Photo disponible dans Caméras.' }] },
      { id: 'r6', name: 'Armer Blink la nuit', icon: 'moon', enabled: true,
        triggers: [{ type: 'time', at: '23:00', days: [] }],
        conditions: [],
        actions: [{ type: 'device', target: 'alarm_control_panel.blink_maison', action: 'arm_away' }] }
    ],
    cameras: [],
    hidden: [],
    thermostats: [
      { id: 'th2', name: 'Salon', sensor: 'sensor.salon_temperature', heaters: ['climate.radiateur_salon'], mode: 'auto', offMode: 'eco', hysteresis: 0.3, manualTarget: 19,
        followHouse: true, offset: 0, enabled: true, slots: [] },
      { id: 'th1', name: 'Chambre', sensor: 'sensor.chambre_temperature', heaters: ['select.radiateur_chambre_fil_pilote'], mode: 'auto', offMode: 'eco', hysteresis: 0.3, manualTarget: 19,
        followHouse: true, offset: -0.5, enabled: true,
        slots: [{ at: '06:30', target: 19.5, days: [] }, { at: '09:00', target: 17.5, days: [1, 2, 3, 4, 5] }, { at: '18:00', target: 19.5, days: [] }, { at: '22:30', target: 17, days: [] }] }
    ],
    heating: { on: true, mode: 'auto', manualTarget: 19, program: {
      week: [{ at: '06:30', target: 19.5 }, { at: '09:00', target: 17.5 }, { at: '18:00', target: 19.5 }, { at: '22:30', target: 17 }],
      weekend: [{ at: '08:00', target: 19.5 }, { at: '23:00', target: 17 }] } },
    settings: { theme: 'auto' }
  };

  // Historique 24 h simulé (un point toutes les 10 minutes).
  function seedHistory(states) {
    const h = {};
    const now = Date.now();
    Object.values(states).forEach((s) => {
      const v = parseFloat(s.state);
      if (!isFinite(v) || s.entity_id.indexOf('sensor.') !== 0) return;
      const pts = [];
      for (let i = 144; i >= 0; i--) {
        const t = now - i * 600000;
        const hour = new Date(t).getHours() + new Date(t).getMinutes() / 60;
        let x = v;
        if (/temperature/.test(s.entity_id)) x = v - 1.4 + 1.6 * Math.sin((hour - 9) / 24 * 2 * Math.PI) + (Math.random() - 0.5) * 0.25;
        else if (/humidite/.test(s.entity_id)) x = v + 4 * Math.cos((hour - 4) / 24 * 2 * Math.PI) + (Math.random() - 0.5) * 1.2;
        else if (/bac/.test(s.entity_id)) x = Math.max(0, v - (i / 144) * 22);
        else if (/passages/.test(s.entity_id)) x = Math.round(v * (1 - i / 144));
        else if (/poids/.test(s.entity_id)) x = v + (Math.random() - 0.5) * 0.08;
        else x = v;
        pts.push([t, Math.round(x * 10) / 10]);
      }
      pts[pts.length - 1][1] = v;
      h[s.entity_id] = pts;
    });
    return h;
  }

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } }

  class SimBackend {
    constructor() {
      this.mode = 'sim';
      this.states = initialStates();
      this.hist = seedHistory(this.states);
      this.h = {};
      this.cfg = null;
      this.litter = { phase: 'idle', until: 0, nextVisit: Date.now() + 25000 };
      this.garden = { nextMotion: Date.now() + 18000, motionUntil: 0 };
    }

    async loadConfig() {
      const raw = lsGet('foyer.sim.config.v6');
      try { this.cfg = raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(DEMO_CONFIG)); }
      catch (e) { this.cfg = JSON.parse(JSON.stringify(DEMO_CONFIG)); }
      return this.cfg;
    }

    async saveConfig(cfg) { this.cfg = cfg; lsSet('foyer.sim.config.v6', JSON.stringify(cfg)); }

    resetDemo() { lsSet('foyer.sim.config.v6', ''); }

    async start(handlers) {
      this.h = handlers;
      this.scheduler = E.createScheduler({
        getConfig: () => this.cfg,
        getStates: () => this.states,
        call: (d, s, data) => this.call(d, s, data),
        notify: async (title, msg) => { this.h.onToast && this.h.onToast(msg, title); },
        onLog: (e) => this.h.onLog && this.h.onLog(e)
      });
      handlers.onSnapshot(this.states, {});
      this.scheduler.onStates();
      setInterval(() => this.step(), 2000);
      setInterval(() => this.scheduler.tick(), 15000);
      this.scheduler.tick();
    }

    logs() { return this.scheduler ? this.scheduler.log : []; }

    set(id, state, attrs) {
      const prev = this.states[id];
      if (!prev) return;
      const next = { entity_id: id, state: String(state), attributes: Object.assign({}, prev.attributes, attrs || {}),
        last_changed: String(state) !== prev.state ? new Date().toISOString() : prev.last_changed };
      this.states[id] = next;
      this.h.onState && this.h.onState(id, next);
    }

    num(id) { return parseFloat((this.states[id] || {}).state); }

    // Un pas de simulation (toutes les 2 secondes, temps accéléré).
    step() {
      const now = Date.now();
      // Humidité : monte doucement, baisse quand le déshumidificateur tourne.
      [['chambre', 0.18], ['buanderie', 0.26]].forEach(([room, drift]) => {
        const hum = this.states['humidifier.deshum_' + room];
        let v = this.num('sensor.' + room + '_humidite');
        if (hum.state === 'on' && v > hum.attributes.humidity) v -= 0.35 + Math.random() * 0.2;
        else v += drift * Math.random();
        v = Math.max(30, Math.min(85, v));
        const r = Math.round(v * 10) / 10;
        this.set('sensor.' + room + '_humidite', r);
        this.set('humidifier.deshum_' + room, hum.state, { current_humidity: Math.round(v) });
        let t = this.num('sensor.' + room + '_temperature') + (Math.random() - 0.5) * 0.08;
        if (room === 'chambre') {
          // La chambre se réchauffe quand le radiateur est en confort, se refroidit sinon (temps accéléré).
          const fpm = this.states['select.radiateur_chambre_fil_pilote'].state;
          t += /comfort/.test(fpm) ? 0.06 : fpm === 'eco' ? -0.03 : -0.05;
          t = Math.max(14, Math.min(23, t));
        }
        this.set('sensor.' + room + '_temperature', Math.round(t * 10) / 10);
      });
      // Salon : chauffé par le radiateur Heatzy (confort = chauffe).
      {
        const r = this.states['climate.radiateur_salon'];
        const heat = r.state !== 'off' && /comfort/.test(r.attributes.preset_mode || '');
        let ts = this.num('sensor.salon_temperature') + (heat ? 0.06 : r.state === 'off' ? -0.05 : -0.03) + (Math.random() - 0.5) * 0.06;
        this.set('sensor.salon_temperature', Math.round(Math.max(14, Math.min(23, ts)) * 10) / 10);
      }
      // Radiateur chambre : consommation selon le mode (le fil pilote coupe ou module la chauffe).
      const fp = this.states['select.radiateur_chambre_fil_pilote'].state;
      const w = { comfort: 1000, 'comfort_-1': 850, 'comfort_-2': 700, eco: 450, frost_protection: 120, off: 0 }[fp] || 0;
      this.set('sensor.radiateur_chambre_puissance', w ? Math.round(w * (0.85 + Math.random() * 0.3)) : 0);
      // Prise bureau : consommation.
      const plug = this.states['switch.prise_bureau'];
      this.set('sensor.prise_bureau_puissance', plug.state === 'on' ? Math.round(38 + Math.random() * 14) : 0);
      // Jardin Blink : passages détectés, nouvelle photo à chaque mouvement.
      const G = this.garden;
      if (this.states['switch.blink_jardin_detection'].state === 'on' && now > G.nextMotion) {
        G.nextMotion = now + 50000 + Math.random() * 50000; G.motionUntil = now + 6000;
        this.set('binary_sensor.blink_jardin_mouvement', 'on');
        this.shoot(['chat', 'renard', 'livreur', 'chat'][Math.floor(Math.random() * 4)]);
        if (this.states['alarm_control_panel.blink_maison'].state === 'armed_away' && Math.random() < 0.15) {
          this.set('alarm_control_panel.blink_maison', 'triggered');
          setTimeout(() => { if (this.states['alarm_control_panel.blink_maison'].state === 'triggered') this.set('alarm_control_panel.blink_maison', 'armed_away'); }, 12000);
        }
      } else if (G.motionUntil && now > G.motionUntil) {
        G.motionUntil = 0; this.set('binary_sensor.blink_jardin_mouvement', 'off');
      }
      this.set('sensor.blink_jardin_temperature', Math.round((this.num('sensor.blink_jardin_temperature') + (Math.random() - 0.5) * 0.1) * 10) / 10);
      // Litière : visites du chat et cycles de nettoyage.
      const L = this.litter;
      if (L.phase === 'idle' && now > L.nextVisit) {
        L.phase = 'cat'; L.until = now + 7000;
        this.set('sensor.litiere_etat', 'Chat présent');
      } else if (L.phase === 'cat' && now > L.until) {
        this.set('sensor.litiere_passages', this.num('sensor.litiere_passages') + 1);
        this.set('sensor.litiere_poids_chat', Math.round((4.55 + Math.random() * 0.1) * 100) / 100);
        if (this.states['switch.litiere_auto'].state === 'on') this.startCleaning();
        else { L.phase = 'idle'; this.set('sensor.litiere_etat', 'À nettoyer'); L.nextVisit = now + 45000 + Math.random() * 40000; }
      } else if (L.phase === 'clean' && now > L.until) {
        L.phase = 'idle'; L.nextVisit = now + 45000 + Math.random() * 40000;
        this.set('sensor.litiere_bac', Math.min(100, this.num('sensor.litiere_bac') + 6 + Math.round(Math.random() * 4)));
        this.set('sensor.litiere_etat', 'Prête');
      }
      // Historique : un point toutes les 30 s environ.
      if (!this._lastHist || now - this._lastHist > 30000) {
        this._lastHist = now;
        Object.keys(this.hist).forEach((id) => {
          const v = this.num(id);
          if (isFinite(v)) { this.hist[id].push([now, v]); if (this.hist[id].length > 400) this.hist[id].shift(); }
        });
      }
      this.scheduler.onStates();
    }

    shoot(subject) {
      this.set('camera.blink_jardin', 'idle', { _shot: Date.now(), _subject: subject || '' });
    }

    addEntity(e) {
      this.states[e.entity_id] = e;
      this.h.onState && this.h.onState(e.entity_id, e);
    }

    startCleaning() {
      this.litter.phase = 'clean'; this.litter.until = Date.now() + 9000;
      this.set('sensor.litiere_etat', 'Nettoyage');
    }

    async call(domain, service, data) {
      data = data || {};
      const ids = [].concat(data.entity_id || []);
      if (domain === 'persistent_notification' || domain === 'notify') {
        this.h.onToast && this.h.onToast(data.message, data.title);
        return;
      }
      if (domain === 'blink') {
        for (const id of ids) {
          if (service === 'trigger_camera') setTimeout(() => this.shoot(''), 2500);
          if (service === 'record') setTimeout(() => this.h.onToast && this.h.onToast('Clip de 10 s enregistré.', 'Blink jardin'), 4000);
        }
        return;
      }
      for (const id of ids) {
        const s = this.states[id];
        if (!s) continue;
        const d = E.domainOf(id);
        let svc = service;
        if (domain === 'homeassistant') svc = service;
        const on = s.state === 'on';
        const want = svc === 'toggle' ? !on : svc === 'turn_on' ? true : svc === 'turn_off' ? false : null;
        if (d === 'light') {
          const a = {};
          if (data.brightness_pct != null) a.brightness = Math.round(data.brightness_pct * 2.55);
          if (data.rgb_color) a.rgb_color = data.rgb_color;
          if (data.color_temp_kelvin) { a.color_temp_kelvin = data.color_temp_kelvin; a.rgb_color = kelvinToRgb(data.color_temp_kelvin); }
          this.set(id, want === null ? s.state : want ? 'on' : 'off', a);
        } else if (d === 'humidifier') {
          if (svc === 'set_humidity') this.set(id, s.state, { humidity: data.humidity });
          else if (svc === 'set_mode') this.set(id, s.state, { mode: data.mode });
          else if (want !== null) this.set(id, want ? 'on' : 'off');
        } else if (d === 'switch' || d === 'fan' || d === 'input_boolean') {
          if (want !== null) this.set(id, want ? 'on' : 'off');
        } else if (d === 'cover') {
          const open = svc === 'open_cover' || (svc === 'toggle' && s.state !== 'open') || (svc === 'set_cover_position' && data.position > 0);
          const pos = svc === 'set_cover_position' ? data.position : open ? 100 : 0;
          this.set(id, open ? 'open' : 'closed', { current_position: pos });
        } else if (d === 'climate') {
          if (service === 'set_preset_mode') this.set(id, 'heat', { preset_mode: data.preset_mode });
          else if (service === 'set_hvac_mode') this.set(id, data.hvac_mode);
          else if (want !== null) this.set(id, want ? 'heat' : 'off');
        } else if (d === 'select') {
          if (service === 'select_option') this.set(id, data.option);
        } else if (d === 'alarm_control_panel') {
          if (service === 'alarm_disarm' || svc === 'turn_off') this.set(id, 'disarmed');
          else if (/^alarm_arm_/.test(service) || svc === 'turn_on') {
            const target = service === 'alarm_arm_home' ? 'armed_home' : service === 'alarm_arm_night' ? 'armed_night' : 'armed_away';
            this.set(id, 'arming');
            setTimeout(() => { if (this.states[id].state === 'arming') this.set(id, target); }, 3000);
          }
        } else if ((d === 'number' || d === 'input_number') && service === 'set_value') {
          this.set(id, String(data.value));
          if (id === 'number.distributeur_chat_nourrir') {
            setTimeout(() => {
              this.set('sensor.distributeur_chat_dernier_repas', String(data.value));
              this.h.onToast && this.h.onToast(data.value + ' portion' + (data.value > 1 ? 's' : '') + ' distribuée' + (data.value > 1 ? 's' : '') + '.', 'Distributeur chat');
            }, 1500);
          }
        } else if (d === 'button') {
          this.set(id, new Date().toISOString());
          if (id === 'button.litiere_nettoyer') this.startCleaning();
          if (id === 'button.litiere_bac_vide') this.set('sensor.litiere_bac', 0);
        }
      }
    }

    async history(entityId, hours) {
      const since = Date.now() - (hours || 24) * 3600000;
      return (this.hist[entityId] || []).filter((p) => p[0] >= since);
    }

    runRoutine(id) { return this.scheduler.run(id); }

    cameraHTML(target, cls) { // la simulation dessine toujours en direct
      return '<canvas class="' + (cls || '') + '" data-simcam="' + target + '" width="640" height="360" aria-label="Flux vidéo simulé"></canvas>';
    }
  }

  function kelvinToRgb(k) {
    const t = Math.max(2000, Math.min(6500, k));
    const f = (t - 2000) / 4500;
    return [255, Math.round(170 + 75 * f), Math.round(90 + 160 * f)];
  }

  /* Rendu des caméras simulées : une pièce dessinée, éclairée par l'ampoule réelle
   * de la simulation, avec bruit de capteur et horodatage. */
  const SimCam = {
    draw(canvas, target, states, t) {
      const ctx = canvas.getContext('2d');
      const W = canvas.width, H = canvas.height;
      const hour = new Date().getHours() + new Date().getMinutes() / 60;
      const day = Math.max(0, Math.sin((hour - 6) / 14 * Math.PI));
      ctx.save();
      if (target === 'camera.blink_jardin') { drawGarden(ctx, W, H, states[target], t); ctx.restore(); return; }
      if (target === 'camera.coin_litiere') drawLitter(ctx, W, H, states, t, day);
      else drawLiving(ctx, W, H, states, t, day);
      // Bruit de capteur
      ctx.globalAlpha = 0.06;
      for (let i = 0; i < 260; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? '#fff' : '#000';
        ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
      }
      ctx.globalAlpha = 1;
      // Vignettage
      const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      // Incrustations
      const fs = Math.max(11, Math.round(15 * W / 640));
      ctx.font = '600 ' + fs + 'px "JetBrains Mono", ui-monospace, monospace';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      const d = new Date();
      ctx.fillText(d.toLocaleDateString('fr-FR') + ' ' + d.toLocaleTimeString('fr-FR'), fs, H - fs * 1.2);

      ctx.restore();
    }
  };

  function lightInfo(states, id) {
    const l = states[id];
    if (!l || l.state !== 'on') return { on: false, k: 0, rgb: [255, 200, 140] };
    return { on: true, k: (l.attributes.brightness || 255) / 255, rgb: l.attributes.rgb_color || [255, 200, 140] };
  }

  function drawLiving(ctx, W, H, states, t, day) {
    const L = lightInfo(states, 'light.ampoule_salon');
    const cover = states['cover.volet_salon'];
    const shutter = cover ? (cover.attributes.current_position || 0) / 100 : 1;
    const amb = 0.12 + day * 0.45 * shutter;
    // Mur et sol
    ctx.fillStyle = shade([150, 160, 175], amb + L.k * 0.35); ctx.fillRect(0, 0, W, H * 0.68);
    ctx.fillStyle = shade([120, 92, 70], amb * 0.9 + L.k * 0.3); ctx.fillRect(0, H * 0.68, W, H * 0.32);
    // Fenêtre
    const wx = W * 0.62, wy = H * 0.12, ww = W * 0.26, wh = H * 0.36;
    ctx.fillStyle = shade([140, 185, 230], 0.25 + day * 0.9); ctx.fillRect(wx, wy, ww, wh);
    ctx.fillStyle = shade([60, 60, 66], 0.9); ctx.fillRect(wx, wy, ww, wh * (1 - shutter));
    ctx.strokeStyle = shade([230, 230, 230], amb + 0.3); ctx.lineWidth = 6; ctx.strokeRect(wx, wy, ww, wh);
    ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
    // Canapé
    ctx.fillStyle = shade([70, 95, 120], amb + L.k * 0.4);
    roundRect(ctx, W * 0.08, H * 0.48, W * 0.44, H * 0.26, 14); ctx.fill();
    ctx.fillStyle = shade([60, 82, 106], amb + L.k * 0.4);
    roundRect(ctx, W * 0.08, H * 0.38, W * 0.44, H * 0.16, 14); ctx.fill();
    // Lampe et halo de l'ampoule
    const lx = W * 0.56, ly = H * 0.3;
    ctx.strokeStyle = shade([40, 40, 40], 0.8); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx, ly + 12); ctx.lineTo(lx, H * 0.74); ctx.stroke();
    if (L.on) {
      const flick = 1 + Math.sin(t / 900) * 0.02;
      const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, W * 0.55 * L.k * flick);
      g.addColorStop(0, 'rgba(' + L.rgb.join(',') + ',' + (0.85 * L.k) + ')');
      g.addColorStop(1, 'rgba(' + L.rgb.join(',') + ',0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    ctx.fillStyle = L.on ? 'rgb(' + L.rgb.join(',') + ')' : shade([90, 90, 90], 0.8);
    ctx.beginPath(); ctx.moveTo(lx - 22, ly + 14); ctx.lineTo(lx + 22, ly + 14); ctx.lineTo(lx + 14, ly - 12); ctx.lineTo(lx - 14, ly - 12); ctx.closePath(); ctx.fill();
  }

  function drawLitter(ctx, W, H, states, t, day) {
    const st = (states['sensor.litiere_etat'] || {}).state || '';
    const amb = 0.18 + day * 0.25;
    ctx.fillStyle = shade([175, 178, 170], amb + 0.15); ctx.fillRect(0, 0, W, H * 0.6);
    ctx.fillStyle = shade([150, 148, 140], amb + 0.1); ctx.fillRect(0, H * 0.6, W, H * 0.4);
    // Litière (dôme)
    const cx = W * 0.5, cy = H * 0.62;
    const k = Math.min(W / 640, H / 360);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy);
    ctx.fillStyle = shade([235, 235, 232], amb + 0.35);
    roundRect(ctx, cx - 130, cy - 20, 260, 100, 16); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, cy - 20, 130, 110, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = shade([30, 30, 34], 0.9);
    ctx.beginPath(); ctx.ellipse(cx, cy + 6, 60, 55, 0, Math.PI, 0); ctx.fill();
    // Témoin lumineux
    const led = st === 'Nettoyage' ? [80, 160, 255] : st === 'À nettoyer' ? [255, 170, 40] : [80, 220, 120];
    ctx.fillStyle = 'rgb(' + led.join(',') + ')';
    ctx.beginPath(); ctx.arc(cx, cy + 60, 5, 0, 7); ctx.fill();
    // Rotation pendant le nettoyage
    if (st === 'Nettoyage') {
      ctx.strokeStyle = 'rgba(120,180,255,0.7)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(cx, cy - 20, 90, t / 300, t / 300 + 1.6); ctx.stroke();
    }
    ctx.restore();
    // Le chat
    if (st === 'Chat présent') drawCat(ctx, cx - 10 * k, cy + 2 * k, k, t);
    else drawCat(ctx, W * 0.16, H * 0.8, 0.8 * k, t, true);
  }

  // Image fixe Blink : la scène est figée au moment de la capture (infrarouge la nuit).
  function drawGarden(ctx, W, H, cam, t) {
    const a = (cam && cam.attributes) || {};
    const shot = a._shot || Date.now();
    const d = new Date(shot);
    const hour = d.getHours() + d.getMinutes() / 60;
    const night = hour < 7 || hour > 20;
    let seed = Math.floor(shot / 1000) % 100000;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed % 10000) / 10000; };
    const k = Math.min(W / 640, H / 360);
    const tone = (rgb, v) => night ? shade([150, 155, 150], v * 0.9) : shade(rgb, v);
    ctx.fillStyle = tone([150, 190, 230], night ? 0.35 : 0.95); ctx.fillRect(0, 0, W, H * 0.42);
    ctx.fillStyle = tone([90, 140, 80], night ? 0.45 : 0.85); ctx.fillRect(0, H * 0.42, W, H * 0.58);
    // Haie, clôture et allée
    ctx.fillStyle = tone([50, 95, 55], night ? 0.4 : 0.9);
    for (let x = -20; x < W + 40; x += 46 * k) { ctx.beginPath(); ctx.arc(x, H * 0.42, 34 * k, Math.PI, 0); ctx.fill(); }
    ctx.fillStyle = tone([170, 140, 110], night ? 0.5 : 0.9);
    ctx.beginPath(); ctx.moveTo(W * 0.42, H); ctx.lineTo(W * 0.52, H * 0.44); ctx.lineTo(W * 0.58, H * 0.44); ctx.lineTo(W * 0.78, H); ctx.fill();
    ctx.fillStyle = tone([120, 90, 60], night ? 0.5 : 0.8);
    for (let x = W * 0.05; x < W * 0.4; x += 22 * k) ctx.fillRect(x, H * 0.36, 6 * k, H * 0.14);
    ctx.fillRect(W * 0.04, H * 0.39, W * 0.36, 5 * k);
    // Sujet de la photo
    const sub = a._subject;
    if (sub === 'chat') drawCat(ctx, W * 0.3, H * 0.74, 1.1 * k, 0, true);
    if (sub === 'renard') {
      ctx.save(); ctx.translate(W * 0.68, H * 0.7); ctx.scale(k, k);
      ctx.fillStyle = night ? '#b7b7b0' : '#c8662a';
      ctx.beginPath(); ctx.ellipse(0, 0, 40, 16, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(34, -6); ctx.lineTo(62, -12); ctx.lineTo(40, 8); ctx.fill();
      ctx.beginPath(); ctx.moveTo(44, -10); ctx.lineTo(48, -28); ctx.lineTo(54, -12); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-48, 4, 22, 8, 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = night ? '#eee' : '#f4efe6'; ctx.beginPath(); ctx.ellipse(-64, 9, 7, 5, 0.3, 0, 7); ctx.fill();
      ctx.fillRect(-28, 10, 5, 20); ctx.fillRect(22, 10, 5, 20);
      ctx.restore();
    }
    if (sub === 'livreur') {
      ctx.save(); ctx.translate(W * 0.55, H * 0.66); ctx.scale(k * 1.2, k * 1.2);
      ctx.fillStyle = night ? '#8f938f' : '#2f3e63'; ctx.fillRect(-16, -40, 32, 52);
      ctx.fillStyle = night ? '#aaa' : '#e1b48c'; ctx.beginPath(); ctx.arc(0, -52, 12, 0, 7); ctx.fill();
      ctx.fillStyle = night ? '#777' : '#1f2533'; ctx.fillRect(-14, 12, 11, 36); ctx.fillRect(3, 12, 11, 36);
      ctx.fillStyle = night ? '#bbb' : '#b88a55'; ctx.fillRect(10, -24, 28, 22);
      ctx.restore();
    }
    // Grain figé et vignettage
    ctx.globalAlpha = night ? 0.16 : 0.07;
    for (let i = 0; i < 420; i++) { ctx.fillStyle = rnd() > 0.5 ? '#fff' : '#000'; ctx.fillRect(rnd() * W, rnd() * H, 2, 2); }
    ctx.globalAlpha = 1;
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // Flash de la capture
    const age = Date.now() - shot;
    if (age < 700) { ctx.fillStyle = 'rgba(255,255,255,' + (1 - age / 700) * 0.85 + ')'; ctx.fillRect(0, 0, W, H); }
    const fs = Math.max(11, Math.round(14 * W / 640));
    ctx.font = '600 ' + fs + 'px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const mins = Math.round(age / 60000);
    ctx.fillText('Photo ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + (mins >= 1 ? ' · il y a ' + (mins >= 60 ? Math.round(mins / 60) + ' h' : mins + ' min') : ''), fs, H - fs * 1.2);
  }

  function drawCat(ctx, x, y, s, t, sitting) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = '#2b2622';
    ctx.beginPath(); ctx.ellipse(0, 0, sitting ? 26 : 34, sitting ? 30 : 20, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(sitting ? 0 : 28, sitting ? -34 : -14, 15, 0, 7); ctx.fill();
    const hx = sitting ? 0 : 28, hy = sitting ? -34 : -14;
    ctx.beginPath(); ctx.moveTo(hx - 12, hy - 8); ctx.lineTo(hx - 7, hy - 24); ctx.lineTo(hx - 1, hy - 12); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + 12, hy - 8); ctx.lineTo(hx + 7, hy - 24); ctx.lineTo(hx + 1, hy - 12); ctx.fill();
    ctx.strokeStyle = '#2b2622'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sitting ? 20 : -32, sitting ? 18 : 0);
    ctx.quadraticCurveTo(sitting ? 46 : -54, -10 + Math.sin(t / 400) * 10, sitting ? 40 : -50, -30); ctx.stroke();
    ctx.fillStyle = '#e8c547';
    ctx.beginPath(); ctx.arc(hx - 5, hy - 2, 2.4, 0, 7); ctx.arc(hx + 5, hy - 2, 2.4, 0, 7); ctx.fill();
    ctx.restore();
  }

  function shade(rgb, k) {
    k = Math.max(0, Math.min(1.25, k));
    return 'rgb(' + rgb.map((c) => Math.min(255, Math.round(c * k))).join(',') + ')';
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* Assistant d'installation simulé : mêmes écrans que les formulaires d'intégration de Home Assistant. */
  const T = (d, step, title, desc, data) => {
    const o = {};
    o['component.' + d + '.config.step.' + step + '.title'] = title;
    if (desc) o['component.' + d + '.config.step.' + step + '.description'] = desc;
    Object.keys(data || {}).forEach((k) => { o['component.' + d + '.config.step.' + step + '.data.' + k] = data[k]; });
    return o;
  };
  const SIM_FLOWS = {
    tuya: { steps: [
      { step_id: 'user', data_schema: [{ name: 'user_code', type: 'string', required: true }] },
      { step_id: 'scan', data_schema: [{ name: 'QR', required: false, selector: { qr_code: { data: 'tuyaSmart--qrLogin?token=demo-foyer', scale: 5, error_correction_level: 'quartile' } } }] }
    ], title: 'Smart Life', tr: Object.assign(
      T('tuya', 'user', 'Compte Tuya / Smart Life', 'Entre ton code utilisateur : appli Smart Life > Moi > réglages > Compte et sécurité > Code utilisateur.', { user_code: 'Code utilisateur' }),
      T('tuya', 'scan', 'Scanne le QR code', 'Scanne ce QR code avec l\'appli Smart Life (onglet Moi, icône de scan), confirme dans l\'appli, puis valide ici.', {})),
      device: () => ent('switch.prise_salon', 'off', { friendly_name: 'Prise salon', _platform: 'tuya' }) },
    tplink: { steps: [
      { step_id: 'user', data_schema: [{ name: 'host', type: 'string', required: false }] },
      { step_id: 'user_auth_confirm', data_schema: [{ name: 'username', type: 'string', required: true }, { name: 'password', type: 'string', required: true, selector: { text: { type: 'password' } } }] }
    ], title: 'Ampoule entrée', tr: Object.assign(
      T('tplink', 'user', 'TP-Link Smart Home', 'Laisse vide pour rechercher les appareils du réseau, ou indique l\'adresse IP de l\'appareil.', { host: 'Adresse IP' }),
      T('tplink', 'user_auth_confirm', 'Compte Tapo', 'Les appareils Tapo demandent les identifiants du compte Tapo.', { username: 'E-mail', password: 'Mot de passe' })),
      device: () => ent('light.ampoule_entree', 'off', { friendly_name: 'Ampoule entrée', brightness: 200, supported_color_modes: ['color_temp'], _platform: 'tplink' }) },
    blink: { steps: [
      { step_id: 'user', data_schema: [{ name: 'username', type: 'string', required: true }, { name: 'password', type: 'string', required: true, selector: { text: { type: 'password' } } }] },
      { step_id: '2fa', data_schema: [{ name: 'pin', type: 'string', required: true }] }
    ], title: 'Blink', tr: Object.assign(
      T('blink', 'user', 'Compte Blink', null, { username: 'E-mail', password: 'Mot de passe' }),
      T('blink', '2fa', 'Vérification en deux étapes', 'Entre le code reçu par e-mail ou SMS.', { pin: 'Code' })),
      device: () => ent('camera.blink_entree', 'idle', { friendly_name: 'Blink entrée', _platform: 'blink', _shot: Date.now(), _subject: '' }) },
    hacs: { steps: [
      { step_id: 'user', data_schema: ['acc_logs', 'acc_addons', 'acc_untested', 'acc_disable'].map((n) => ({ name: n, type: 'boolean', required: true, default: false })) },
      { step_id: 'device', type: 'progress', progress_action: 'wait_for_device' }
    ], title: 'HACS', tr: Object.assign(
      T('hacs', 'user', 'HACS', 'Avant de continuer, confirme avoir lu les points suivants.', {
        acc_logs: 'Je sais lire les journaux de Home Assistant', acc_addons: 'Je sais que les modules complémentaires ne sont pas gérés par HACS',
        acc_untested: 'Je sais que les intégrations de la communauté ne sont pas vérifiées', acc_disable: 'Je sais désactiver une intégration qui pose problème' }),
      T('hacs', 'device', 'Autoriser HACS sur GitHub', 'Ouvre {url} et entre le code **{code}**. Cette page se met à jour toute seule.', {})),
      placeholders: { url: 'https://github.com/login/device', code: 'D3MO-F0YR' } }
  };
  const SIM_BRANDS = [['tuya', 'Tuya'], ['tplink', 'TP-Link Smart Home'], ['blink', 'Blink'], ['litterrobot', 'Litter-Robot'], ['hue', 'Philips Hue'],
    ['xiaomi_miio', 'Xiaomi Miio'], ['shelly', 'Shelly'], ['sonos', 'Sonos'], ['netatmo', 'Netatmo'], ['ring', 'Ring'], ['onvif', 'ONVIF'],
    ['zha', 'Zigbee Home Automation'], ['matter', 'Matter'], ['cast', 'Google Cast'], ['broadlink', 'Broadlink'], ['somfy_mylink', 'Somfy MyLink'],
    ['nest', 'Google Nest'], ['ecovacs', 'Ecovacs'], ['roborock', 'Roborock'], ['switchbot', 'SwitchBot'], ['ikea_tradfri', 'IKEA TRÅDFRI'],
    ['meross_lan', 'Meross'], ['wled', 'WLED'], ['samsungtv', 'Samsung TV'], ['webostv', 'LG webOS TV'], ['spotify', 'Spotify']];

  class SimSetup {
    constructor(backend) {
      this.b = backend;
      this.entries = [{ entry_id: 'e1', domain: 'tuya', title: 'Smart Life', state: 'loaded', name: 'Tuya' },
        { entry_id: 'e2', domain: 'tplink', title: 'Ampoule salon', state: 'loaded', name: 'TP-Link Smart Home' },
        { entry_id: 'e3', domain: 'blink', title: 'Blink', state: 'loaded', name: 'Blink' }];
      this.flows = {}; this.hacs = false;
    }
    async status() { return { reachable: true, onboarded: true, configured: true, connected: true, tokenSource: 'assistant', passwordSet: true, hacs: { canInstall: true, installed: this.hacs }, sim: true }; }
    async link() { return { ok: true }; }
    async integrations() {
      const av = SIM_BRANDS.concat(this.hacs ? [['hacs', 'HACS']] : []).map((x) => ({ domain: x[0], name: x[1] }));
      return { available: av.sort((a, b) => a.name.localeCompare(b.name, 'fr')), entries: this.entries.slice() };
    }
    view(f) {
      const def = SIM_FLOWS[f.handler];
      const st = def.steps[f.i];
      return { result: { flow_id: f.id, handler: f.handler, type: st.type || 'form', step_id: st.step_id, data_schema: st.data_schema || [], errors: f.errors || {},
        description_placeholders: def.placeholders || {}, progress_action: st.progress_action }, tr: def.tr };
    }
    async start(handler) {
      const def = SIM_FLOWS[handler];
      if (!def) {
        const name = (SIM_BRANDS.find((x) => x[0] === handler) || [0, handler])[1];
        return { flow: { type: 'abort', reason: 'sim_only', handler, description_placeholders: {} }, tr: { ['component.' + handler + '.config.abort.sim_only']: 'Dans la simulation, seules Tuya, TP-Link, Blink et HACS ont un parcours de démonstration. Sur ton NAS, ' + name + ' affichera son vrai formulaire.' } };
      }
      const id = 'sim' + Math.random().toString(36).slice(2, 8);
      this.flows[id] = { id, handler, i: 0 };
      const v = this.view(this.flows[id]);
      return { flow: v.result, tr: v.tr };
    }
    async get(id) { const f = this.flows[id]; const v = this.view(f); return { flow: v.result, tr: v.tr }; }
    async step(id, data) {
      const f = this.flows[id], def = SIM_FLOWS[f.handler];
      const st = def.steps[f.i];
      f.errors = {};
      (st.data_schema || []).forEach((x) => { if (x.required && (data[x.name] === undefined || data[x.name] === '' || (x.type === 'boolean' && !data[x.name]))) f.errors[x.name] = 'required'; });
      if (Object.keys(f.errors).length) { const v = this.view(f); v.tr = Object.assign({}, v.tr, { ['component.' + f.handler + '.config.error.required']: 'Ce champ est obligatoire.' }); return { flow: v.result, tr: v.tr }; }
      f.i++;
      if (f.i < def.steps.length) {
        const nst = def.steps[f.i];
        if (nst.type === 'progress') setTimeout(() => { f.i++; f.done = true; }, 6000);
        const v = this.view(f); return { flow: v.result, tr: v.tr };
      }
      return this.finish(f);
    }
    finish(f) {
      const def = SIM_FLOWS[f.handler];
      delete this.flows[f.id];
      this.entries.push({ entry_id: 'e' + Date.now(), domain: f.handler, title: def.title, state: 'loaded', name: (SIM_BRANDS.find((x) => x[0] === f.handler) || [0, 'HACS'])[1] });
      if (def.device) setTimeout(() => this.b.addEntity(def.device()), 800);
      return { flow: { type: 'create_entry', handler: f.handler, title: def.title, flow_id: f.id }, tr: def.tr };
    }
    async poll(id) {
      const f = this.flows[id];
      if (f && f.done) return this.finish(f);
      return this.get(id);
    }
    async abort(id) { delete this.flows[id]; }
    async entryDevices(id) {
      if (id !== 'e1') return [{ id: 'd0', name: (this.entries.find((e) => e.entry_id === id) || {}).title || 'Appareil', model: '', manufacturer: '', entities: [] }];
      const st = this.b.states;
      const devs = [
        { id: 'd1', name: 'Déshumidificateur chambre', manufacturer: 'Tuya', model: 'Déshumidificateur', ids: ['humidifier.deshum_chambre', 'sensor.chambre_temperature', 'sensor.chambre_humidite'] },
        { id: 'd2', name: 'Litière', manufacturer: 'Tuya', model: 'Litière autonettoyante', ids: ['sensor.litiere_etat', 'sensor.litiere_bac', 'button.litiere_nettoyer', 'switch.litiere_auto'] },
        { id: 'd3', name: 'Smart Rotatable Camera', manufacturer: 'Tuya', model: 'LSC Smart Connect', ids: [], off: [['camera.smart_rotatable_camera', 'Caméra'], ['switch.smart_rotatable_camera_suivi', 'Suivi des mouvements']] },
        { id: 'd4', name: 'Capteur de porte', manufacturer: 'Tuya', model: 'inconnu', ids: [] }
      ];
      if (this.enabled) devs[2].off = devs[2].off.filter((x) => !this.enabled.includes(x[0]));
      return devs.map((d) => ({ id: d.id, name: d.name, model: d.model, manufacturer: d.manufacturer,
        entities: d.ids.filter((x) => st[x]).map((x) => ({ entity_id: x, disabled_by: null, state: st[x].state }))
          .concat((this.enabled || []).filter((x) => d.id === 'd3' && st[x]).map((x) => ({ entity_id: x, disabled_by: null })))
          .concat((d.off || []).map((x) => ({ entity_id: x[0], name: x[1], disabled_by: 'integration' }))) }));
    }
    async enableEntity(id) {
      this.enabled = (this.enabled || []).concat(id);
      if (id.startsWith('camera.')) setTimeout(() => this.b.addEntity({ entity_id: id, state: 'streaming', attributes: { friendly_name: 'Smart Rotatable Camera', _platform: 'tuya' }, last_changed: new Date().toISOString() }), 1200);
    }
    async reloadEntry() { await new Promise((r) => setTimeout(r, 1200)); }
    async removeEntry(id) { this.entries = this.entries.filter((e) => e.entry_id !== id); }
    async installHacs() { await new Promise((r) => setTimeout(r, 1500)); this.hacs = true; }
  }

  // ONVIF simulé : une caméra trouvée sur le réseau, deux flux.
  window.SimOnvif = {
    async discover() { await new Promise((r) => setTimeout(r, 1500)); return [{ host: '192.168.1.42:8000', info: 'LSC Smart Rotatable Camera' }]; },
    async probe(b) {
      await new Promise((r) => setTimeout(r, 900));
      if (!b.password) throw new Error('La caméra refuse la connexion : mot de passe ONVIF incorrect.');
      return [{ name: 'Smart Rotatable Camera stream0', info: '1920×1080', url: 'onvif://admin:x@' + b.host + '?subtype=profile_0' },
              { name: 'Smart Rotatable Camera stream1', info: '640×360', url: 'onvif://admin:x@' + b.host + '?subtype=profile_1' }];
    },
    async add(b) { return { id: Math.random().toString(36).slice(2, 8), name: b.name, kind: 'mjpeg', stream: 'demo', url: 'http://127.0.0.1:1984/api/stream.mjpeg?src=demo' }; }
  };
  window.SimSetup = SimSetup;
  window.SimBackend = SimBackend;
  window.SimCam = SimCam;
  window.DEMO_CONFIG = DEMO_CONFIG;
})();
