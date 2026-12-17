/* ============================================================
   달려라카트 — hof.js
   🏆 명예의 전당 (트랙별 1위 기록 · TOP 1)

   · 공용 MQTT 브로커의 retained 메시지(dallyeora-kart/hof/{trackId})로
     트랙마다 가장 빠른 랩 기록 1건을 모두에게 공유한다.
   · 같은 값을 localStorage 에도 백업해 두어, 오프라인일 때도
     저장된 1위 기록을 보여 준다.
   · 비정상 수치를 막기 위해 트랙 길이로 계산한 최소 랩타임보다
     빠른 기록은 받지 않는다.
   ============================================================ */
const HallOfFame = (function () {
  'use strict';

  const HOST = 'broker.emqx.io';
  const PORT = 8084;
  const BASE = 'dallyeora-kart/hof/';
  const KEY = 'f1racing.hof.v1';
  const NICK_KEY = 'f1racing.hofnick.v1';
  const MAX_MS = 30 * 60 * 1000;
  const MINE = 'hof_' + Math.random().toString(36).slice(2, 10);

  let recs = {};                 // trackId -> {nick, team, ms, mode, at}
  let client = null;
  let connected = false;
  let connecting = false;
  let retry = 0;
  let onChange = null;
  let savedNick = '';

  /* ---------------- 저장소 ---------------- */
  function load() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      recs = (v && typeof v === 'object') ? v : {};
    } catch (e) { recs = {}; }
    try { savedNick = localStorage.getItem(NICK_KEY) || ''; } catch (e) { savedNick = ''; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(recs)); } catch (e) { }
  }
  function saveNick(n) {
    savedNick = n;
    try { localStorage.setItem(NICK_KEY, n); } catch (e) { }
  }

  /* ---------------- 검증 ---------------- */
  function validTrack(id) {
    return typeof Track !== 'undefined' && Track.defOf && !!Track.defOf(id);
  }
  function cleanNick(n) {
    return String(n == null ? '' : n).replace(/[\u0000-\u001f\u007f/+#]/g, '').trim().slice(0, 10);
  }
  /* 트랙 길이 ÷ 92 m/s 보다 빠른 랩은 물리적으로 나올 수 없다 */
  function minLapMs(trackId) {
    return (Track.lengthOf(trackId) / 92) * 1000;
  }
  function isSane(trackId, ms) {
    if (!validTrack(trackId)) return false;
    const m = +ms;
    if (!isFinite(m) || m <= 0 || m > MAX_MS) return false;
    return m >= minLapMs(trackId);
  }

  /* ---------------- 조회 / 갱신 ---------------- */
  function get(trackId) {
    const r = recs[trackId];
    if (!r || !isSane(trackId, r.ms)) return null;
    return r;
  }
  function better(trackId, ms) {
    const cur = get(trackId);
    return !cur || ms < cur.ms;
  }
  function store(trackId, rec) {
    recs[trackId] = rec;
    save();
  }

  /* 새 1위면 저장 + retained 발행. {top:true} 를 돌려준다. */
  function claim(trackId, info) {
    if (!validTrack(trackId)) return { top: false };
    const nick = cleanNick(info && info.nick);
    const ms = Math.round(+(info && info.ms));
    if (!nick || !isSane(trackId, ms)) return { top: false };
    const rec = {
      nick: nick,
      team: (info.team && String(info.team).slice(0, 16)) || '#ffffff',
      ms: ms,
      mode: info.mode === 'item' ? 'item' : 'speed',
      at: Date.now(),
      src: MINE
    };
    const top = better(trackId, ms);
    if (top) {
      store(trackId, rec);
      publish(trackId, rec);
    }
    saveNick(nick);
    if (top && onChange) onChange(trackId);
    return { top: top, rec: rec };
  }

  /* ---------------- MQTT ---------------- */
  function publish(trackId, rec) {
    if (!client || !connected) return false;
    try {
      const m = new Paho.MQTT.Message(JSON.stringify(rec));
      m.destinationName = BASE + trackId;
      m.qos = 0;
      m.retained = true;       // 브로커가 마지막 값을 보관한다
      client.send(m);
      return true;
    } catch (e) { return false; }
  }

  function onMessage(m) {
    const topic = m.destinationName || '';
    if (topic.indexOf(BASE) !== 0) return;
    const trackId = topic.slice(BASE.length);
    if (!validTrack(trackId)) return;
    let d = null;
    try { d = JSON.parse(m.payloadString); } catch (e) { return; }
    if (!d || typeof d !== 'object' || d.src === MINE) return;
    const nick = cleanNick(d.nick);
    const ms = Math.round(+d.ms);
    if (!nick || !isSane(trackId, ms)) return;
    if (!better(trackId, ms)) return;
    store(trackId, {
      nick: nick,
      team: (d.team && String(d.team).slice(0, 16)) || '#ffffff',
      ms: ms,
      mode: d.mode === 'item' ? 'item' : 'speed',
      at: +d.at || Date.now()
    });
    if (onChange) onChange(trackId);
  }

  function connect() {
    if (typeof Paho === 'undefined' || connecting || connected) return;
    connecting = true;
    try {
      client = new Paho.MQTT.Client(HOST, PORT, 'kart_hof_' + Math.random().toString(36).slice(2, 9));
    } catch (e) {
      connecting = false;
      return;
    }
    client.onMessageArrived = onMessage;
    client.onConnectionLost = function () {
      connected = false;
      connecting = false;
      if (retry < 6) {
        retry++;
        setTimeout(function () { if (!connected) connect(); }, 1500 * retry);
      }
    };
    try {
      client.connect({
        useSSL: true, timeout: 8, keepAliveInterval: 40, cleanSession: true,
        onSuccess: function () {
          connecting = false; connected = true; retry = 0;
          try { client.subscribe(BASE + '+', { qos: 0 }); } catch (e) { }
          if (onChange) onChange(null);
        },
        onFailure: function () {
          connecting = false; connected = false;
          if (retry < 6) {
            retry++;
            setTimeout(function () { if (!connected) connect(); }, 2000 * retry);
          }
        }
      });
    } catch (e) {
      connecting = false;
    }
  }

  /* ---------------- 초기화 ---------------- */
  function init(opts) {
    onChange = (opts && opts.onChange) || null;
    load();
    connect();
    setInterval(function () {
      if (!connected && !connecting) connect();
    }, 12000);
  }

  return {
    init: init,
    get: get,
    claim: claim,
    isSane: isSane,
    minLapMs: minLapMs,
    get connected() { return connected; },
    get nickName() { return savedNick; }
  };
})();
