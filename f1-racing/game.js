/* ============================================================
   F1 RACING — game.js
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- teams & constants ---------------- */
  const TEAMS = [
    { id: 'scarlet', name: 'SCARLET', hex: 0xe10600, css: '#e10600' },
    { id: 'navy', name: 'NAVY', hex: 0x1e41ff, css: '#1e41ff' },
    { id: 'papaya', name: 'PAPAYA', hex: 0xff8000, css: '#ff8000' },
    { id: 'silver', name: 'SILVER', hex: 0xc9cdd3, css: '#c9cdd3' },
    { id: 'teal', name: 'TEAL', hex: 0x00d2be, css: '#00d2be' },
    { id: 'carbon', name: 'CARBON', hex: 0x77808f, css: '#77808f' },
    { id: 'lime', name: 'LIME', hex: 0xb6ff2e, css: '#b6ff2e' },
    { id: 'violet', name: 'VIOLET', hex: 0x8a5cff, css: '#8a5cff' }
  ];

  const AI_NAMES = ['VIPER', 'BLAZE', 'NOVA', 'TITAN', 'GHOST', 'FALCON', 'COMET', 'RAPTOR'];
  // 난이도별 AI 성능 — 모든 난이도가 확실히 빠르다.
  //   speed : 최고 속도 배수, accel : 가속 배수, grip : 코너에서 버티는 힘
  //   latAccel : 계획상 코너 가속한계, fill : 부스터 충전 속도(/s), boostAt : 부스터를 켜는 게이지
  //   pace : AI 별 페이스(1호가 가장 빠름) — 같은 난이도 안에서도 실력 차가 뚜렷하다
  const AI_CFG = {
    rookie: {
      latAccel: 62, speed: 1.06, accel: 1.40, grip: 2.00, fill: 7, boostAt: 70,
      pace: [1.00, 0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79], label: '루키'
    },
    pro: {
      latAccel: 100, speed: 1.15, accel: 1.70, grip: 3.00, fill: 15, boostAt: 50,
      pace: [1.00, 0.95, 0.92, 0.88, 0.85, 0.82, 0.79, 0.76], label: '프로'
    },
    legend: {
      latAccel: 152, speed: 1.166, accel: 2.10, grip: 4.14, fill: 30, boostAt: 28,
      pace: [1.00, 0.904, 0.832, 0.766, 0.72, 0.68, 0.645, 0.61], label: '레전드'
    }
  };
  const DIFF_ORDER = ['rookie', 'pro', 'legend'];
  const ITEM_DEFS = {
    turbo: { icon: '🚀', name: '터보' },
    emp: { icon: '⚡', name: 'EMP' },
    oil: { icon: '🛢', name: '오일' },
    shield: { icon: '🛡', name: '실드' }
  };
  const ITEM_TABLE = ['turbo', 'turbo', 'turbo', 'emp', 'emp', 'emp', 'oil', 'oil', 'shield', 'shield'];
  const LAP_MIN = 1, LAP_MAX = 30;
  const TOTAL_CARS = 8;
  const BOOST_FULL = 100;
  const STEER_GAIN = 0.62;        // 저속 조향 감도(1.0 = 예전 값) — 버튼을 눌러도 차가 부드럽게 꺾이도록
  const STEER_GAIN_MAX = 0.72;    // 고속에서도 최대 72%까지만 — 터치 조향이 휙휙 꺾이지 않게
  const PLAYER_SPEED = 1.14;  // 플레이어 머신 최고속 배수(레전드 AI와 겨룰 수 있게)
  const PLAYER_ACCEL = 1.60;  // 플레이어 가속·부스터 가속 배수
  /* 속도가 붙으면 다운포스로 조향 권한이 조금 올라가지만(코너링용) 0.72를 넘지 않고,
     초고속(70m/s 이상)에서는 다시 조금 낮춰(최저 0.66) 직선 안정성을 높인다. */
  function playerSteerGain(v) {
    if (v <= 20) return STEER_GAIN;
    const rise = Math.min(STEER_GAIN_MAX, STEER_GAIN + 0.0025 * (v - 20));
    if (v <= 70) return rise;
    return Math.max(0.66, rise - 0.0020 * (v - 70));
  }
  let steerSmooth = 0;       // 부드러운 조향용 내부 값

  /* ---------------- state ---------------- */
  const S = {
    mode: 'solo',
    kind: 'speed',
    diff: 'pro',
    laps: 3,
    slot: 0,
    team: 0,
    track: 'gp',
    nick: '',
    phase: 'menu',       // menu | lobby | countdown | race | done
    room: null,
    role: null,          // host | guest | solo
    myId: 'me'
  };

  const PB_KEY = 'f1racing.pb.v1';
  const LEGACY_PB = ['bestLap', 'total1', 'total3', 'total5', 'total10'];
  let curPB = {};            // 이번 트랙 기록(읽기 결과 캐시)

  /* ---------------- dom ---------------- */
  const $ = s => document.querySelector(s);
  const dom = {
    menu: $('#menu'), lobby: $('#lobby'), hud: $('#hud'), results: $('#results'),
    modeSeg: $('#modeSeg'), kindSeg: $('#kindSeg'), kindSeg2: $('#kindSeg2'), diffSeg: $('#diffSeg'),
    soloPanel: $('#soloPanel'), onlinePanel: $('#onlinePanel'),
    lapVal: $('#lapVal'), lapChips: $('#lapChips'), gridPick: $('#gridPick'), gridHint: $('#gridHint'),
    teamPick: $('#teamPick'), teamPick2: $('#teamPick2'),
    nick: $('#nickInput'), code: $('#codeInput'),
    btnCreate: $('#btnCreate'), btnJoin: $('#btnJoin'), btnStart: $('#btnStart'),
    btnSound: $('#btnSound'), btnFull: $('#btnFull'), btnHelp: $('#btnHelp'),
    lobbyList: $('#lobbyList'), roomCode: $('#roomCode'), connState: $('#connState'),
    playerCount: $('#playerCount'), lobbyKind: $('#lobbyKind'), lobbyLapVal: $('#lobbyLapVal'),
    btnReady: $('#btnReady'), btnLobbyStart: $('#btnLobbyStart'), btnLeave: $('#btnLeave'), btnCopy: $('#btnCopy'),
    hTotal: $('#hTotal'), hLapTime: $('#hLapTime'), hBest: $('#hBest'), hLast: $('#hLast'),
    hPos: $('#hPos'), hPosTotal: $('#hPosTotal'), board: $('#board'),
    minimap: $('#minimap'), hLap: $('#hLap'), hLaps: $('#hLaps'),
    hSpeed: $('#hSpeed'), hGear: $('#hGear'), hBoostFill: $('#hBoostFill'), boostBar: $('#boostBar'), hDrs: $('#hDrs'),
    btnItem: $('#btnItem'), itemIcon: $('#itemIcon'),
    btnLeft: $('#btnLeft'), btnRight: $('#btnRight'), btnDrift: $('#btnDrift'), btnBrake: $('#btnBrake'), btnBoost: $('#btnBoost'),
    lights: $('#lights'), bigmsg: $('#bigmsg'), badge: $('#badge'), toast: $('#toast'),
    boostfx: $('#boostfx'), canvas: $('#scene'),
    resultList: $('#resultList'), lapList: $('#lapList'), resTime: $('#resTime'), resTitle: $('#resTitle'),
    resSub: $('#resSub'), resRecord: $('#resRecord'), resKicker: $('#resKicker'), pbLine: $('#pbLine'),
    btnAgain: $('#btnAgain'), btnMenu: $('#btnMenu'), help: $('#help'), btnHelpClose: $('#btnHelpClose'),
    trackPick: $('#trackPick'), trackPick2: $('#trackPick2'),
    lobbyTrackPick: $('#lobbyTrackPick'), lobbyTrackHof: $('#lobbyTrackHof'),
    hofList: $('#hofList'), hofSub: $('#hofSub'),
    hTrackName: $('#hTrackName'), resHof: $('#resHof'),
    btnRestart: $('#btnRestart'), restartModal: $('#restartModal'),
    btnRestartYes: $('#btnRestartYes'), btnRestartNo: $('#btnRestartNo'),
    hofModal: $('#hofModal'), hofNick: $('#hofNick'), hofmTime: $('#hofmTime'),
    hofSave: $('#hofSave'), hofCancel: $('#hofCancel'), hofmHint: $('#hofmHint')
  };

  /* ---------------- helpers ---------------- */
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerpAngle = (a, b, t) => {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  };
  function fmt(ms) {
    if (ms == null || !isFinite(ms) || ms < 0) return '--:--.--';
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    const c = Math.floor((ms % 1000) / 10);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s + '.' + (c < 10 ? '0' : '') + c;
  }
  function toast(msg, ms) {
    dom.toast.textContent = msg;
    dom.toast.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => dom.toast.classList.remove('on'), ms || 1800);
  }
  function badge(text, gold) {
    dom.badge.textContent = text;
    dom.badge.classList.toggle('gold', !!gold);
    dom.badge.classList.remove('on');
    void dom.badge.offsetWidth;
    dom.badge.classList.add('on');
  }
  function pbAll() {
    try { return JSON.parse(localStorage.getItem(PB_KEY)) || {}; } catch (e) { return {}; }
  }
  function pbStore(all) {
    try { localStorage.setItem(PB_KEY, JSON.stringify(all)); } catch (e) { }
  }
  // 트랙마다 개인 최고 기록을 따로 보관한다.
  function readPB() {
    const all = pbAll();
    if (!all.tracks) all.tracks = {};
    if (!all.tracks[S.track] && S.track === 'gp') {
      const legacy = {};
      let had = false;
      LEGACY_PB.forEach(k => { if (all[k]) { legacy[k] = all[k]; had = true; } });
      if (had) { all.tracks.gp = legacy; pbStore(all); }
    }
    curPB = all.tracks[S.track] || {};
    return curPB;
  }
  function writePB(v) {
    const all = pbAll();
    if (!all.tracks) all.tracks = {};
    all.tracks[S.track] = v;
    pbStore(all);
    curPB = v;
  }

  /* ---------------- menu ui ---------------- */
  function teamSwatches(container, current) {
    container.innerHTML = '';
    TEAMS.forEach((t, i) => {
      const b = document.createElement('button');
      b.className = 'sw' + (i === current ? ' on' : '');
      b.style.background = t.css;
      b.setAttribute('data-name', t.name);
      b.onclick = () => {
        S.team = i;
        teamSwatches(dom.teamPick, S.team);
        teamSwatches(dom.teamPick2, S.team);
      };
      container.appendChild(b);
    });
  }

  function segBind(el, key, cb) {
    el.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      [...el.children].forEach(c => c.classList.remove('on'));
      b.classList.add('on');
      cb(b.dataset[key]);
    });
  }

  function setLaps(n) {
    S.laps = clamp(n, LAP_MIN, LAP_MAX);
    dom.lapVal.textContent = S.laps;
    [...dom.lapChips.children].forEach(c => c.classList.toggle('on', +c.dataset.lapset === S.laps));
    if (S.role === 'host') {
      lobbyState.laps = S.laps;
      broadcastLobby();
    }
  }

  function setSlot(n) {
    S.slot = clamp(n, 0, TOTAL_CARS - 1);
    [...dom.gridPick.children].forEach(c => c.classList.toggle('on', +c.dataset.slot === S.slot));
    dom.gridHint.textContent = (S.slot + 1) + '번 그리드에서 출발합니다' +
      (S.slot >= TOTAL_CARS - 1 ? ' (가장 뒤에서 추월하는 재미!)' : '');
  }

  /* ---------------- 트랙 선택 · 명예의 전당 ---------------- */
  function hofLine(id) {
    const r = HallOfFame.get(id);
    return r
      ? '<span class="tp-hof">👑 ' + escapeHtml(r.nick) + ' · ' + fmt(r.ms) + '</span>'
      : '<span class="tp-hof dim">👑 아직 1위 기록 없음</span>';
  }

  function renderTrackPick() {
    let html = '';
    Track.defs.forEach(d => {
      html += '<button type="button" data-track="' + d.id + '" class="' + (S.track === d.id ? 'on' : '') + '">' +
        '<span class="tp-map">' + Track.preview(d.id) + '</span>' +
        '<span class="tp-tx">' +
          '<span class="tp-nm">' + d.name + '</span>' +
          '<span class="tp-en">' + d.eng + '</span>' +
          '<span class="tp-ds">' + d.desc + '</span>' +
          hofLine(d.id) +
        '</span>' +
        '<span class="tp-ck"></span></button>';
    });
    if (dom.trackPick) dom.trackPick.innerHTML = html;
    if (dom.trackPick2) dom.trackPick2.innerHTML = html;

    const cur = (S.phase === 'lobby' && lobbyState.track) ? lobbyState.track : S.track;
    if (dom.lobbyTrackPick) {
      dom.lobbyTrackPick.innerHTML = Track.defs.map(d =>
        '<button type="button" data-track="' + d.id + '" class="' + (cur === d.id ? 'on' : '') + '">' + d.short + '</button>'
      ).join('');
    }
    if (dom.lobbyTrackHof) {
      const r = HallOfFame.get(cur);
      dom.lobbyTrackHof.innerHTML = r
        ? '👑 명예의 전당 1위 <b>' + escapeHtml(r.nick) + '</b> · ' + fmt(r.ms)
        : '👑 ' + Track.nameOf(cur) + ' 1위 기록이 아직 비어 있어요';
    }
  }

  function renderHof() {
    if (dom.hofList) {
      let html = '';
      Track.defs.forEach(d => {
        const r = HallOfFame.get(d.id);
        html += '<li class="' + (S.track === d.id ? 'on' : '') + '" data-track="' + d.id + '">' +
          '<span class="hd" style="background:' + d.accent + '"></span>' +
          '<span class="hc">' + (r ? '👑' : '·') + '</span>' +
          '<span class="hn"><b>' + (r ? escapeHtml(r.nick) : '기록 없음') + '</b><span>' + d.name + '</span></span>' +
          '<span class="ht">' + (r ? fmt(r.ms) : '--:--.--') + '</span></li>';
      });
      dom.hofList.innerHTML = html;
    }
    if (dom.hofSub) {
      dom.hofSub.textContent = HallOfFame.connected ? '트랙별 1위 · 모두와 공유 중' : '트랙별 1위 · 내 기기에 저장됨';
    }
  }

  function setTrack(id) {
    const d = Track.defOf(id);
    if (!d) return;
    if (S.track !== d.id) {
      S.track = d.id;
      if (S.role === 'host') { lobbyState.track = d.id; broadcastLobby(); renderLobby(); }
      GameAudio.pickup();
    }
    renderTrackPick();
    renderHof();
  }

  [dom.trackPick, dom.trackPick2, dom.lobbyTrackPick].forEach(el => {
    if (!el) return;
    el.addEventListener('click', e => {
      const b = e.target.closest('button[data-track]');
      if (!b) return;
      if (el === dom.lobbyTrackPick && S.role !== 'host') { toast('방장이 트랙을 정해요'); return; }
      setTrack(b.dataset.track);
    });
  });
  if (dom.hofList) {
    dom.hofList.addEventListener('click', e => {
      const li = e.target.closest('li[data-track]');
      if (li) setTrack(li.dataset.track);
    });
  }

  segBind(dom.modeSeg, 'mode', v => {
    S.mode = v;
    dom.soloPanel.classList.toggle('hidden', v !== 'solo');
    dom.onlinePanel.classList.toggle('hidden', v !== 'online');
    dom.btnStart.classList.toggle('hidden', v !== 'solo');
  });
  segBind(dom.kindSeg, 'kind', v => { S.kind = v; });
  segBind(dom.kindSeg2, 'kind', v => { S.kind = v; });
  segBind(dom.diffSeg, 'diff', v => { S.diff = v; });

  dom.lapChips.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) setLaps(+b.dataset.lapset);
  });
  document.querySelectorAll('.stepper .step').forEach(b => {
    if (b.closest('#lobby')) return;
    b.addEventListener('click', () => setLaps(S.laps + (+b.dataset.laps)));
  });
  dom.gridPick.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) setSlot(+b.dataset.slot);
  });

  dom.btnSound.addEventListener('click', () => {
    const m = !GameAudio.isMuted();
    GameAudio.mute(m);
    dom.btnSound.classList.toggle('on', !m);
    dom.btnSound.textContent = m ? '🔇 사운드' : '🔊 사운드';
    $('#btnMute').textContent = m ? '🔇' : '🔊';
  });
  $('#btnMute').addEventListener('click', () => dom.btnSound.click());

  dom.btnFull.addEventListener('click', () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      goLandscape();
    } else { document.exitFullscreen(); }
  });
  dom.btnHelp.addEventListener('click', () => dom.help.classList.remove('hidden'));
  dom.btnHelpClose.addEventListener('click', () => dom.help.classList.add('hidden'));

  /* ---------------- three.js ---------------- */
  let renderer, scene, camera, camPos, camLook;
  let cars = [], player = null, itemBoxes = [], oils = [], fxRings = [];
  let trackGroup = null, startLights = [];
  let hemiLight = null, sunLight = null, fillLight = null, builtTrackId = null;
  let running = false, lastT = 0, raceTime = 0, raceStart = 0;
  let raceLaps = 3, countdownTimers = [], boostWasFull = false;
  let lastHud = 0, lastNet = 0, lastBoard = 0, lastPos = 6, lastOvertake = 0, lastMap = 0, lastWallHits = 0;
  let shake = 0, driftSmoke = [], smokeT = 0;
  const tmpV = new THREE.Vector3();
  const camTmp = new THREE.Vector3();
  const lookTmp = new THREE.Vector3();

  function isMobile() {
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (window.matchMedia && window.matchMedia('(pointer:coarse)').matches);
  }

  function initThree() {
    renderer = new THREE.WebGLRenderer({
      canvas: dom.canvas, antialias: !isMobile(), powerPreference: 'high-performance', alpha: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile() ? 1.6 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.4, 1400);
    camPos = new THREE.Vector3(0, 6, -20);
    camLook = new THREE.Vector3(0, 1, 0);

    hemiLight = new THREE.HemisphereLight(0xdfeaff, 0x3d4a35, 0.72);
    scene.add(hemiLight);
    sunLight = new THREE.DirectionalLight(0xfff0d8, 0.86);
    sunLight.position.set(-120, 190, -60);
    scene.add(sunLight);
    fillLight = new THREE.DirectionalLight(0x9dc0ff, 0.24);
    fillLight.position.set(140, 80, 120);
    scene.add(fillLight);

    trackGroup = null;
    builtTrackId = null;
    startLights = [];
    window.addEventListener('resize', onResize);
  }

  /* 선택한 트랙을 씬에 반영한다(바뀔 때만 다시 만든다) */
  function applyTrack() {
    Track.select(S.track);
    if (!renderer) return;
    if (builtTrackId === Track.id && trackGroup) {
      if (dom.hTrackName) dom.hTrackName.textContent = Track.nameOf(S.track);
      return;
    }
    if (trackGroup) { scene.remove(trackGroup); Track.disposeGroup(trackGroup); trackGroup = null; }
    startLights = [];
    const built = Track.build(scene);
    trackGroup = built.group;
    startLights = built.lights;
    builtTrackId = Track.id;

    const th = Track.theme;
    scene.background = Track.skyTexture();
    scene.fog = new THREE.Fog(th.fog.color, th.fog.near, th.fog.far);
    if (hemiLight && sunLight && fillLight) {
      hemiLight.color.setHex(th.lights.hemiSky);
      hemiLight.groundColor.setHex(th.lights.hemiGround);
      hemiLight.intensity = th.lights.hemi;
      sunLight.color.setHex(th.lights.sun);
      sunLight.intensity = th.lights.sunI;
      sunLight.position.set(th.lights.sunPos[0], th.lights.sunPos[1], th.lights.sunPos[2]);
      fillLight.color.setHex(th.lights.fill);
      fillLight.intensity = th.lights.fillI;
    }
    mapCache.path = null;
    if (dom.hTrackName) dom.hTrackName.textContent = Track.nameOf(S.track);
  }

  function onResize() {
    if (!renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = w / h < 1 ? 76 : 62;
    camera.updateProjectionMatrix();
  }

  /* ---------------- cars ---------------- */
  function makeCarObj(opts) {
    const team = TEAMS[opts.team % TEAMS.length];
    const model = CarFactory.create(team);
    const c = {
      id: opts.id, name: opts.name, team: team, isPlayer: !!opts.isPlayer, isAI: !!opts.isAI,
      isRemote: !!opts.isRemote, slot: opts.slot,
      group: model.group, wheels: model.wheels, flames: model.flames, shieldMesh: model.shield,
      x: 0, z: 0, yaw: 0, v: 0, steer: 0, time: 0,
      s: 0, idx: 0, off: 0, offTrack: false, prevRel: 0, cross: 0,
      ctrl: { throttle: 0, brake: 0, steer: 0, drift: false, driftHold: false, reverse: false },
      boostGauge: 0, boosting: false, boostOn: false, wantBoost: false, turboT: 0,
      slowT: 0, slipT: 0, shieldT: 0, hitT: 0, drs: false,
      item: null, itemTimer: 0, itemUseAt: 0,
      lapTimes: [], lapStart: 0, bestLap: null, lastLapT: null,
      finished: false, finishTime: null, speedMul: 1, aiCfg: AI_CFG.pro,
      gripMul: 1, accelMul: 1, pace: 1,
      rbuf: [], netLap: 0
    };
    c.group.position.set(0, 0, 0);
    scene.add(c.group);
    return c;
  }

  function gridPose(slot) {
    const row = Math.floor(slot / 2);
    const side = slot % 2 === 0 ? -1 : 1;
    const s = Track.startS - 8 - row * 11 - (slot % 2) * 2.4;
    const p = Track.sampleAt(s);
    const lat = side * 2.7;
    return { x: p.x + p.nx * lat, z: p.z + p.nz * lat, yaw: Math.atan2(p.tx, p.tz) };
  }

  /* ---------------- items ---------------- */
  let itemGeo = null, itemMat = null, itemEdgeGeo = null, itemEdgeMat = null;

  function buildItemBoxes(kind) {
    if (kind !== 'item') return;
    if (!itemGeo) {
      itemGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);
      itemMat = new THREE.MeshBasicMaterial({ color: 0x37e1ff, transparent: true, opacity: 0.42 });
      itemEdgeGeo = new THREE.EdgesGeometry(itemGeo);
      itemEdgeMat = new THREE.LineBasicMaterial({ color: 0xbdf4ff, transparent: true, opacity: 0.95 });
    }
    const spec = (Track.current && Track.current.items) || { spots: [0.10, 0.24, 0.37, 0.50, 0.63, 0.75, 0.88], lanes: [-4.2, 0, 4.2] };
    for (const f of spec.spots) {
      for (const lat of spec.lanes) {
        const p = Track.sampleAt(Track.startS + f * Track.total);
        const g = new THREE.Group();
        const core = new THREE.Mesh(itemGeo, itemMat);
        g.add(core);
        g.add(new THREE.LineSegments(itemEdgeGeo, itemEdgeMat));
        const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4),
          new THREE.MeshBasicMaterial({ map: Track.texGlow(), color: 0x37e1ff, transparent: true, opacity: 0.5, depthWrite: false }));
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = -0.62;
        g.add(halo);
        g.position.set(p.x + p.nx * lat, 1.5, p.z + p.nz * lat);
        scene.add(g);
        itemBoxes.push({ g, active: true, t: 0, x: g.position.x, z: g.position.z });
      }
    }
  }

  function randomItem() { return ITEM_TABLE[(Math.random() * ITEM_TABLE.length) | 0]; }

  function giveItem(c, kind) {
    c.item = kind;
    c.itemTimer = 0;
    c.itemUseAt = 2.5 + Math.random() * 4;
    if (c.isPlayer) {
      GameAudio.pickup();
      updateItemHud();
      badge(ITEM_DEFS[kind].icon + ' ' + ITEM_DEFS[kind].name + ' 획득!', kind === 'shield');
    }
  }

  function useItem(c) {
    if (!c.item) return false;
    const kind = c.item;
    if (kind === 'emp' && !carAheadOf(c, 260)) {
      if (c.isPlayer) toast('앞에 공격할 차량이 없어요');
      return false;
    }
    c.item = null;
    GameAudio.itemUse();
    if (c.isPlayer) updateItemHud();

    if (kind === 'turbo') {
      c.turboT = 2.4;
      if (c.isPlayer) { GameAudio.boost(); shake = Math.max(shake, 0.25); }
      if (c.isPlayer) badge('🚀 터보!', true);
    } else if (kind === 'shield') {
      c.shieldT = 6.5;
      if (c.isPlayer) badge('🛡 실드 활성', false);
    } else if (kind === 'emp') {
      const target = carAheadOf(c, 260);
      if (target) {
        if (target.shieldT > 0) {
          if (target.isPlayer) badge('🛡 실드가 EMP를 막았어요', false);
          spawnRing(target.x, target.z, 0x66ccff);
        } else {
          target.slowT = Math.max(target.slowT, 2.6);
          spawnRing(target.x, target.z, 0x37e1ff);
          if (target.isPlayer) { badge('⚡ EMP 피격!', false); GameAudio.zap(); shake = 0.5; }
          else if (c.isPlayer) badge('⚡ EMP 명중!', true);
        }
        if (Net.connected && c.isPlayer) Net.send({ t: 'fx', kind: 'emp', to: target.id, x: target.x, z: target.z });
      }
    } else if (kind === 'oil') {
      dropOil(c);
    }
    return true;
  }

  function dropOil(c) {
    const ox = c.x - Math.sin(c.yaw) * 3.5;
    const oz = c.z - Math.cos(c.yaw) * 3.5;
    const tex = Track.texGlow();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2),
      new THREE.MeshBasicMaterial({ map: tex, color: 0x1c1a12, transparent: true, opacity: 0.85, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(ox, 0.06, oz);
    scene.add(m);
    oils.push({ x: ox, z: oz, t: 9, mesh: m });
    if (c.isPlayer) badge('🛢 오일 살포', false);
    if (Net.connected && c.isPlayer) Net.send({ t: 'fx', kind: 'oil', x: ox, z: oz });
  }

  function carAheadOf(c, maxD) {
    const myScore = c.cross * Track.total + Track.rel(c.s);
    let best = null, bestD = maxD;
    for (const o of cars) {
      if (o === c) continue;
      const sc = (o.isRemote ? o.netLap : o.cross) * Track.total + Track.rel(o.isRemote ? o.netS || o.s : o.s);
      const d = sc - myScore;
      if (d > 0 && d < bestD) { bestD = d; best = o; }
    }
    return best;
  }

  function spawnRing(x, z, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.4, 20),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.3, z);
    scene.add(m);
    fxRings.push({ m, t: 0 });
  }

  /* ---------------- race setup ---------------- */
  function applyConfig(cfg) {
    raceLaps = cfg.laps;
    S.kind = cfg.kind;
    dom.hLaps.textContent = raceLaps;
  }

  function clearWorld() {
    for (const c of cars) { scene.remove(c.group); }
    cars = []; player = null;
    for (const b of itemBoxes) scene.remove(b.g);
    itemBoxes = [];
    for (const o of oils) scene.remove(o.mesh);
    oils = [];
    for (const r of fxRings) scene.remove(r.m);
    fxRings = [];
    for (const s of driftSmoke) scene.remove(s.m);
    driftSmoke = [];
    startLights.forEach(l => { l.material.color.setHex(0x2a0b0b); });
  }

  function startSolo() {
    const cfg = {
      laps: S.laps, kind: S.kind, diff: S.diff, track: S.track,
      players: [{ id: 'me', name: Social.nick || S.nick || 'YOU', team: S.team, slot: S.slot }]
    };
    beginRace(cfg, 'solo');
  }

  function beginRace(cfg, role) {
    goLandscape();
    steerSmooth = 0;
    if (!renderer) initThree();
    if (Track.defOf(cfg.track)) S.track = cfg.track;
    applyTrack();
    clearWorld();
    applyConfig(cfg);
    S.role = role;
    buildItemBoxes(cfg.kind);

    const humans = cfg.players.slice().sort((a, b) => a.slot - b.slot);
    const usedSlots = new Set(humans.map(p => p.slot));
    const aiSlots = [];
    for (let i = 0; i < TOTAL_CARS; i++) if (!usedSlots.has(i)) aiSlots.push(i);

    const aiCfg = AI_CFG[cfg.diff || S.diff] || AI_CFG.pro;
    let aiName = 0;
    const usedTeams = new Set(humans.map(p => p.team));
    const pickTeam = function () {
      for (let k = 0; k < TEAMS.length; k++) {
        const t = k;
        if (!usedTeams.has(t)) { usedTeams.add(t); return t; }
      }
      return (humans.length + aiName) % TEAMS.length;
    };
    humans.forEach(p => {
      const pose = gridPose(p.slot);
      const isMe = p.id === S.myId || p.id === 'me';
      const c = makeCarObj({
        id: p.id, name: p.name, team: p.team, slot: p.slot,
        isPlayer: isMe, isAI: false, isRemote: !isMe
      });
      c.x = pose.x; c.z = pose.z; c.yaw = pose.yaw;
      c.speedMul = isMe ? PLAYER_SPEED : 1;
      c.accelMul = isMe ? PLAYER_ACCEL : 1;
      cars.push(c);
      if (isMe) player = c;
    });
    aiSlots.forEach(slot => {
      const pose = gridPose(slot);
      const idx = aiName++;
      const c = makeCarObj({
        id: 'ai' + slot, name: AI_NAMES[idx % AI_NAMES.length], team: pickTeam(),
        slot: slot, isAI: true
      });
      c.x = pose.x; c.z = pose.z; c.yaw = pose.yaw;
      c.aiCfg = aiCfg;
      // 같은 난이도 안에서도 AI 별 실력 차를 뚜렷하게 둔다(1호가 가장 빠름)
      const pace = aiCfg.pace
        ? (aiCfg.pace[idx] != null ? aiCfg.pace[idx] : aiCfg.pace[aiCfg.pace.length - 1])
        : 1;
      c.pace = pace;
      c.speedMul = aiCfg.speed * pace;
      c.gripMul = aiCfg.grip * pace;
      c.accelMul = aiCfg.accel * (0.72 + 0.28 * pace);
      cars.push(c);
    });

    // attach positions & first nearest
    cars.forEach(c => {
      const n = Track.nearest(c.x, c.z, 0);
      c.idx = n.idx; c.s = n.s; c.prevRel = Track.rel(n.s);
      c.group.position.set(c.x, 0, c.z);
      c.group.rotation.y = c.yaw;
    });

    if (!player) player = cars[0];

    dom.menu.classList.add('hidden');
    dom.lobby.classList.add('hidden');
    dom.results.classList.add('hidden');
    dom.hud.classList.remove('hidden');
    dom.board.innerHTML = '';
    dom.itemIcon.textContent = '?';
    dom.btnItem.classList.toggle('hidden', cfg.kind !== 'item');
    dom.btnItem.classList.remove('has');
    paused = false;
    if (dom.btnRestart) dom.btnRestart.classList.add('hidden');
    if (dom.resHof) dom.resHof.classList.add('hidden');

    if (!renderer) initThree();
    onResize();

    // camera starts behind the player
    placeCamera(true);

    S.phase = 'countdown';
    raceTime = 0;
    lastPos = player.slot + 1;
    boostWasFull = false;
    if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(frame); }
    startCountdown();
  }

  function startCountdown() {
    countdownTimers.forEach(t => clearTimeout(t));
    countdownTimers = [];
    GameAudio.init();
    dom.lights.classList.add('on');
    startLights.forEach(l => l.material.color.setHex(0x2a0b0b));
    dom.bigmsg.classList.remove('on');

    const step = 700;
    for (let i = 0; i < 5; i++) {
      countdownTimers.push(setTimeout(() => {
        if (i < startLights.length) startLights[i].material.color.setHex(0xff2418);
        const lamp = dom.lights.querySelector('[data-i="' + i + '"]');
        if (lamp) lamp.classList.add('red');
        GameAudio.startBeep();
      }, step * (i + 1)));
    }
    const goDelay = step * 5 + 700 + Math.random() * 900;
    countdownTimers.push(setTimeout(goLive, goDelay));
  }

  function goLive() {
    startLights.forEach(l => l.material.color.setHex(0x0d2a12));
    [...dom.lights.querySelectorAll('.lamp')].forEach(l => { l.classList.remove('red'); l.classList.add('go'); });
    dom.bigmsg.textContent = 'GO!';
    dom.bigmsg.classList.add('on', 'go');
    GameAudio.goBeep();
    setTimeout(() => dom.bigmsg.classList.remove('on'), 900);
    setTimeout(() => dom.lights.classList.remove('on'), 1200);
    for (const c of cars) {
      c.lapStart = performance.now();
      c.prevRel = Track.rel(c.s);
    }
    raceStart = performance.now();
    S.phase = 'race';
    if (S.role === 'solo' && dom.btnRestart) dom.btnRestart.classList.remove('hidden');
    if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(frame); }
  }
  /* ---------------- input ---------------- */
  const input = { left: false, right: false, drift: false, brake: false, boostHeld: false, item: false };
  let boostPressed = false;

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowDown: 'brake', KeyS: 'brake',
    ShiftLeft: 'drift', ShiftRight: 'drift',
    Space: 'boost',
    KeyE: 'item', ControlLeft: 'item', ControlRight: 'item'
  };

  function tryBoost() {
    if (S.phase !== 'race' || !player) return;
    // 스타트 부스터: GO! 직후 1초 안에 누르면 게이지와 상관없이 한 번 발동
    if (!player.startBoostDone && raceStart && performance.now() - raceStart < 1000) {
      player.startBoostDone = true;
      player.startBoostT = 1.35;
      GameAudio.boost();
      shake = Math.max(shake, 0.5);
      badge('START BOOST!', true);
      spawnRing(player.x, player.z, 0xffb03a);
      return;
    }
    if (player.boostGauge >= BOOST_FULL && !player.boosting) {
      player.boosting = true;
      GameAudio.boost();
      shake = Math.max(shake, 0.35);
      badge('BOOST!', true);
    }
  }

  /* ---------------- 히든 터치 부스터 ---------------- */
  const TOUCH_BOOST_MS = 1800;    // 발동 시간
  const TOUCH_BOOST_CD = 10000;   // 쿨타임
  let lastTouchBoostAt = -1e9;
  let holdTimer = null;
  let tapTimes = [];

  function fireTouchBoost(now) {
    if (S.phase !== 'race' || !player) return false;
    if (now - lastTouchBoostAt < TOUCH_BOOST_CD) return false;
    lastTouchBoostAt = now;
    player.touchBoostT = TOUCH_BOOST_MS / 1000;
    GameAudio.boost();
    shake = Math.max(shake, 0.55);
    badge('TOUCH BOOST!', true);
    spawnRing(player.x, player.z, 0x55e0ff);
    return true;
  }

  function bindTouchBoost() {
    const el = dom.canvas;
    if (!el) return;
    el.addEventListener('pointerdown', e => {
      if (S.phase !== 'race' || !player) return;
      const now = performance.now();
      // 출발 직후 1초 안의 터치는 스타트 부스터로
      if (!player.startBoostDone && raceStart && now - raceStart < 1000) { tryBoost(); return; }
      if (holdTimer) clearTimeout(holdTimer);
      holdTimer = setTimeout(() => { holdTimer = null; fireTouchBoost(performance.now()); }, 3000);
      tapTimes = tapTimes.filter(t => now - t <= 1200);
      tapTimes.push(now);
      if (tapTimes.length >= 3) {
        tapTimes = [];
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        fireTouchBoost(now);
      }
    });
    const cancelHold = () => { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } };
    el.addEventListener('pointerup', cancelHold);
    el.addEventListener('pointercancel', cancelHold);
    el.addEventListener('pointerleave', cancelHold);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }

  window.addEventListener('keydown', e => {
    const k = KEYMAP[e.code];
    if (!k) return;
    e.preventDefault();
    if (k === 'left') input.left = true;
    if (k === 'right') input.right = true;
    if (k === 'drift') input.drift = true;
    if (k === 'brake') input.brake = true;
    if (k === 'boost') { if (!input.boostHeld) tryBoost(); input.boostHeld = true; }
    if (k === 'item') useItem(player);
  }, { passive: false });

  window.addEventListener('keyup', e => {
    const k = KEYMAP[e.code];
    if (!k) return;
    if (k === 'left') input.left = false;
    if (k === 'right') input.right = false;
    if (k === 'drift') input.drift = false;
    if (k === 'brake') input.brake = false;
    if (k === 'boost') input.boostHeld = false;
  });

  function bindPad(el, key) {
    if (!el) return;
    const down = e => {
      e.preventDefault();
      el.classList.add('act');
      try { el.setPointerCapture(e.pointerId); } catch (err) { }
      if (key === 'boost') tryBoost();
      else if (key === 'item') useItem(player);
      else input[key] = true;
    };
    const up = e => {
      el.classList.remove('act');
      if (key !== 'boost' && key !== 'item') input[key] = false;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  bindPad(dom.btnLeft, 'left');
  bindPad(dom.btnRight, 'right');
  bindPad(dom.btnDrift, 'drift');
  bindPad(dom.btnBrake, 'brake');
  bindPad(dom.btnBoost, 'boost');
  bindPad(dom.btnItem, 'item');

  /* ---------------- 화면 방향: 시작하면 가로 모드로 ---------------- */
  function lockLandscape() {
    try {
      if (screen.orientation && screen.orientation.lock) {
        const p = screen.orientation.lock('landscape');
        if (p && p.catch) p.catch(() => { });
      }
    } catch (e) { /* 지원하지 않는 환경은 조용히 무시한다 */ }
  }

  // 전체화면 + 가로 잠금을 시도하고, 지원하지 않는 브라우저면 조용히 넘긴다.
  function goLandscape() {
    const el = document.documentElement;
    const fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!document.fullscreenElement && fn) {
      try {
        const p = fn.call(el);
        if (p && p.then) p.then(lockLandscape).catch(() => lockLandscape());
        else lockLandscape();
      } catch (e) { lockLandscape(); }
    } else {
      lockLandscape();
    }
  }

  /* ---------------- boost gauge ---------------- */
  function updateBoost(c, dt, wantBoost, drifting) {
    if (c.isRemote) return;
    // 스타트 부스터 / 터치 부스터: 게이지와 무관하게 잠시 강하게 밀어 준다
    if (c.startBoostT > 0) c.startBoostT = Math.max(0, c.startBoostT - dt);
    if (c.touchBoostT > 0) c.touchBoostT = Math.max(0, c.touchBoostT - dt);
    const forced = (c.startBoostT > 0) || (c.touchBoostT > 0);
    if (forced) {
      c.boosting = true;
      c.boostForced = true;
    } else if (c.boostForced) {
      c.boosting = false;
      c.boostForced = false;
    }
    if (forced) {
      // 게이지를 쓰지 않는다
    } else if (c.boosting) {
      c.boostGauge -= 42 * dt;
      if (c.boostGauge <= 0) { c.boostGauge = 0; c.boosting = false; }
    } else {
      // 게이지는 드리프트해야 빨리 찬다 — 직진/일반 주행은 아주 천천히
      let rate = 1.3;
      if (drifting) rate += 27;
      else if (c.ctrl.driftHold && c.v > 14) rate += 8;   // 드리프트 버튼만 눌러도 조금씩 충전(브레이크는 충전 없음)
      if (c.v < 3) rate = Math.min(rate, 0.6);
      if (c.slowT > 0) rate *= 0.5;
      c.boostGauge = Math.min(BOOST_FULL, c.boostGauge + rate * dt);
      if (c.boostGauge >= BOOST_FULL && !boostWasFull && c.isPlayer) {
        boostWasFull = true;
        GameAudio.boostReady();
        badge('BOOST READY!', true);
        dom.btnBoost.classList.add('ready');
      }
    }
    if (wantBoost && c.boostGauge >= BOOST_FULL && !c.boosting && c.isPlayer) c.boosting = true;
    c.boostOn = c.boosting;    if (c.isPlayer) {
      dom.btnBoost.classList.toggle('ready', c.boostGauge >= BOOST_FULL && !c.boosting);
      if (c.boostGauge < BOOST_FULL) boostWasFull = false;
    }
  }

  /* ---------------- car update ---------------- */
  function updatePlayerControls(dt) {
    const c = player;
    if (window.__autopilot) {
      c.gripMul = AI_CFG.pro.grip;
      c.accelMul = AI_CFG.pro.accel;
      c.speedMul = AI_CFG.pro.speed;
      CarPhysics.aiDrive(c, dt, cars, AI_CFG.pro);
      c.ctrl.drift = false;
      c.ctrl.driftHold = false;
      c.ctrl.reverse = false;
      c.drifting = false;
      const straight = Math.abs(Track.sampleAt(c.s + 80).curv) < 1 / 240;
      if (straight && c.boostGauge >= BOOST_FULL && !c.boosting) tryBoost();
      c.drs = false;
      return;
    }
    // 카메라가 차 뒤에서 +Z(전진 방향)를 바라보므로 화면 오른쪽 = 월드 -X 다.
    // 그래서 오른쪽 입력은 yaw를 줄이는 음수 steer로 넣는다(▶ = 화면 오른쪽).
    const want = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    // 조향 감도: 누른 순간 바로 꺾이지 않고 부드럽게 올리되(ramp-up),
    // 고속일수록 천천히 올리고 작은 입력은 완만하게 반응시킨다(휙휙 꺾임 방지).
    const speedK = Math.min(1, Math.max(0, c.v - 15) / 70);   // 0(저속) ~ 1(고속)
    const pressRamp = 3.8 - 1.6 * speedK;                      // 저속 3.8/s → 고속 2.2/s
    const reversing = want !== 0 && steerSmooth * want < 0;    // 좌↔우 반대로 전환 중
    const ramp = (want === 0 || reversing ? 6.5 : pressRamp) * dt;
    if (want > steerSmooth) steerSmooth = Math.min(want, steerSmooth + ramp);
    else if (want < steerSmooth) steerSmooth = Math.max(want, steerSmooth - ramp);
    const shaped = Math.sign(steerSmooth) * Math.pow(Math.abs(steerSmooth), 1.25);
    let steer = shaped * playerSteerGain(c.v);
    // 드리프트: 핸들을 꺾은 채 DRIFT만 눌렀을 때(브레이크 아님). BRAKE가 눌리면 드리프트 대신 브레이크.
    const brakeHeld = input.brake;
    const driftHeld = input.drift && !brakeHeld;
    const drifting = driftHeld && Math.abs(steerSmooth) > 0.08 && c.v > 14;
    let throttle = 1;
    let brake = 0;
    if (brakeHeld) {
      // BRAKE: 순수 감속 전용. 정지 상태에서 계속 누르면 후진
      throttle = 0;
      brake = 1;
    } else if (driftHeld) {
      // DRIFT: 슬라이드 코너링 + 부스터 게이지 충전 전용 — 속도를 밟아 멈추는 브레이크 역할은 하지 않는다
      throttle = drifting ? 0.86 : 0.72;
      brake = 0;
    }
    if (drifting) steer *= 1.0;
    c.ctrl.throttle = throttle;
    c.ctrl.brake = brake;
    c.ctrl.reverse = brakeHeld;
    c.ctrl.steer = steer;
    c.ctrl.drift = drifting;
    c.ctrl.driftHold = driftHeld;
    c.drifting = drifting;

    // DRS on the main straight
    const relS = Track.rel(c.s);
    c.drs = !c.boosting && relS < 250 && Math.abs(Track.sampleAt(c.s + 20).curv) < 1 / 300;

    if (drifting) {
      c.slipT = Math.max(c.slipT, 0.06);
      c.driftVisual = 0.28;
    } else {
      c.driftVisual = (c.driftVisual || 0) * Math.max(0, 1 - dt * 6);
    }
  }

  function updateCarCommon(c, dt) {
    if (c.slowT > 0) c.slowT -= dt;
    if (c.slipT > 0) c.slipT -= dt;
    if (c.shieldT > 0) c.shieldT -= dt;
    if (c.turboT > 0) c.turboT -= dt;
    if (c.hitT > 0) c.hitT -= dt;
    if (c.item) {
      c.itemTimer += dt;
      if (c.isAI && c.itemTimer > c.itemUseAt) useItem(c);
    }
  }

  function updateCarVisual(c, dt) {
    c.group.position.set(c.x, 0, c.z);
    c.group.rotation.y = c.yaw;
    const boosting = c.boosting || c.turboT > 0;
    for (const f of c.flames) {
      f.visible = boosting;
      if (boosting) {
        const s = 0.8 + Math.random() * 0.7;
        f.scale.set(1, s, 1);
        f.material.opacity = 0.55 + Math.random() * 0.45;
      }
    }
    if (c.shieldMesh) c.shieldMesh.visible = c.shieldT > 0;
    if (c.drifting) c.group.rotation.y += 0.10 * (c.ctrl.steer || 0) * Math.min(1, c.v / 25);
    if (c.slowT > 0) {
      c.group.rotation.y += Math.sin(c.time * 30) * 0.03;
    }
    if (c.hitT > 0) {
      c.group.rotation.y += Math.sin(c.time * 60) * 0.02;
    }
  }

  /* ---------------- AI ---------------- */
  function updateAI(c, dt) {
    CarPhysics.driveAI(c, dt, cars);
    c.prevX = c.x; c.prevZ = c.z;
    updateCarCommon(c, dt);
    // AI picks up and uses items
    checkItemPickup(c);
    if (c.item && c.itemTimer > c.itemUseAt) useItem(c);
    c.group.position.set(c.x, 0, c.z);
    c.group.rotation.y = c.yaw;
    updateCarVisual(c, dt);
  }

  /* ---------------- remote ---------------- */
  function updateRemote(c, dt) {
    const now = performance.now();
    const buf = c.rbuf;
    const tgt = now - 110;
    while (buf.length > 2 && buf[1].t < tgt) buf.shift();
    if (buf.length >= 2) {
      const a = buf[0], b = buf[1];
      const f = clamp((tgt - a.t) / Math.max(1, b.t - a.t), 0, 1.4);
      c.x = a.x + (b.x - a.x) * f;
      c.z = a.z + (b.z - a.z) * f;
      c.yaw = lerpAngle(a.yaw, b.yaw, f);
      c.v = a.v + (b.v - a.v) * f;
      c.boostOn = !!b.boost;
    } else if (buf.length === 1) {
      c.x = buf[0].x; c.z = buf[0].z; c.yaw = buf[0].yaw; c.v = buf[0].v;
    }
    c.time += dt;
    const spin = (c.v * dt) / 0.37;
    for (const w of c.wheels) w.pivot.rotation.x -= spin;
    c.group.position.set(c.x, 0, c.z);
    c.group.rotation.y = c.yaw;
    updateCarVisual(c, dt);
  }

  /* ---------------- collisions ---------------- */
  function carCollisions() {
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i], b = cars[j];
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        const minD = 3.1;
        if (d2 > minD * minD || d2 < 1e-6) continue;
        const d = Math.sqrt(d2);
        const push = (minD - d) * 0.5;
        const nx = dx / d, nz = dz / d;
        if (!a.isRemote) { a.x -= nx * push; a.z -= nz * push; }
        if (!b.isRemote) { b.x += nx * push; b.z += nz * push; }
        const rel = Math.abs(a.v - b.v);
        if (rel > 3 && !a.isRemote && !b.isRemote) {
          a.v *= 0.965; b.v *= 0.965;
        }
      }
    }
  }

  /* ---------------- item boxes / oils ---------------- */
  function checkItemPickup(c) {
    if (c.isRemote) return;
    if (c.item) return;
    const px = c.prevX === undefined ? c.x : c.prevX;
    const pz = c.prevZ === undefined ? c.z : c.prevZ;
    for (const box of itemBoxes) {
      if (!box.active) continue;
      const d = distToSegment(box.x, box.z, px, pz, c.x, c.z);
      if (d < 3.0) {
        box.active = false; box.t = 5.5;
        box.g.visible = false;
        giveItem(c, randomItem());
        break;
      }
    }
  }

  function distToSegment(px, pz, ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    if (len2 < 1e-6) return Math.hypot(px - ax, pz - az);
    let t = ((px - ax) * dx + (pz - az) * dz) / len2;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
  }

  function updateItems(dt) {
    for (const box of itemBoxes) {
      if (box.active) {
        box.g.rotation.y += dt * 1.6;
        box.g.rotation.x += dt * 0.7;
        box.g.position.y = 1.5 + Math.sin(box.g.rotation.y * 2) * 0.18;
      } else {
        box.t -= dt;
        if (box.t <= 0) {
          box.active = true;
          box.g.visible = true;
          box.g.scale.setScalar(0.2);
        }
        if (box.active) box.g.scale.lerp(tmpV.set(1, 1, 1), 0.15);
      }
    }
    for (let i = oils.length - 1; i >= 0; i--) {
      const o = oils[i];
      o.t -= dt;
      o.mesh.material.opacity = Math.min(0.85, o.t / 2);
      if (o.t <= 0) { scene.remove(o.mesh); oils.splice(i, 1); continue; }
      for (const c of cars) {
        if (c.isRemote) continue;
        const d = distToSegment(o.x, o.z,
          c.prevX === undefined ? c.x : c.prevX, c.prevZ === undefined ? c.z : c.prevZ, c.x, c.z);
        if (d < 2.8 && !c.oilHitT) {
          if (c.shieldT > 0) continue;
          c.slipT = Math.max(c.slipT, 1.5);
          c.v *= 0.62;
          c.oilHitT = 1.0;
          if (c.isPlayer) { GameAudio.slip(); shake = Math.max(shake, 0.4); badge('오일 미끄러짐!', false); }
        }
      }
    }
    for (const c of cars) if (c.oilHitT > 0) c.oilHitT -= dt;

    for (let i = fxRings.length - 1; i >= 0; i--) {
      const r = fxRings[i];
      r.t += dt;
      const k = r.t / 0.6;
      r.m.scale.setScalar(1 + k * 6);
      r.m.material.opacity = Math.max(0, 0.9 - k);
      if (k >= 1) { scene.remove(r.m); fxRings.splice(i, 1); }
    }
  }

  function updateSmoke(dt) {
    smokeT -= dt;
    const drifting = player && (player.drifting || player.slipT > 0) && player.v > 8;
    if (drifting && smokeT <= 0 && driftSmoke.length < 24) {
      smokeT = 0.045;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5),
        new THREE.MeshBasicMaterial({ map: Track.texGlow(), color: 0xdfe6ee, transparent: true, opacity: 0.5, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(
        player.x - Math.sin(player.yaw) * 1.7 + (Math.random() - 0.5) * 1.4,
        0.25,
        player.z - Math.cos(player.yaw) * 1.7 + (Math.random() - 0.5) * 1.4
      );
      scene.add(m);
      driftSmoke.push({ m, t: 0.7 });
    }
    for (let i = driftSmoke.length - 1; i >= 0; i--) {
      const s = driftSmoke[i];
      s.t -= dt;
      s.m.material.opacity = Math.max(0, s.t * 0.7);
      s.m.scale.setScalar(1 + (0.7 - s.t) * 2.2);
      if (s.t <= 0) { scene.remove(s.m); driftSmoke.splice(i, 1); }
    }
  }

  /* ---------------- timing / rank ---------------- */
  function onCross(c, now) {
    c.cross++;
    if (c.cross === 1) {
      c.lapStart = now;
      if (c.isPlayer) GameAudio.lap();
    } else {
      const lapT = now - c.lapStart;
      c.lapStart = now;
      c.lapTimes.push(lapT);
      c.lastLapT = lapT;
      const prevBest = c.bestLap;
      if (!prevBest || lapT < prevBest) c.bestLap = lapT;

      if (c.isPlayer) {
        const pb = readPB();
        const bestRef = Math.min(prevBest || Infinity, pb.bestLap || Infinity);
        GameAudio.lap();
        if (lapT < bestRef) {
          badge('★ 신기록! ' + fmt(lapT), true);
          GameAudio.record();
          pb.bestLap = lapT;
          writePB(pb);
        }
      }
      if (c.cross > raceLaps) finishCar(c, now);
    }
  }

  function finishCar(c, now) {
    if (c.finished) return;
    c.finished = true;
    c.finishTime = now - raceStart;
    if (c.isPlayer) {
      S.phase = 'done';
      if (Net.connected) Net.send({ t: 'fin', time: c.finishTime });
      setTimeout(showResults, 900);
    }
  }

  function checkLap(c, now) {
    if (c.finished) return;
    const relNow = Track.rel(c.s);
    const prev = c.prevRel;
    const T = Track.total;
    if (prev > T * 0.80 && relNow < T * 0.20) onCross(c, now);
    else if (prev < T * 0.20 && relNow > T * 0.80) c.cross = Math.max(0, c.cross - 1);
    c.prevRel = relNow;
  }

  function progressOf(c) {
    const cross = c.isRemote ? (c.netLap || 0) : c.cross;
    const s = c.isRemote ? (c.netS || 0) : c.s;
    return cross * Track.total + Track.rel(s);
  }

  function standings() {
    return cars.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return progressOf(b) - progressOf(a);
    });
  }

  /* ---------------- camera ---------------- */
  function placeCamera(snap) {
    const c = player;
    if (!c) return;
    const back = 9.2, height = 3.3;
    const want = new THREE.Vector3(c.x - Math.sin(c.yaw) * back, height, c.z - Math.cos(c.yaw) * back);
    camYaw = c.yaw;
    if (snap) { camPos.copy(want); camLook.set(c.x, 1.2, c.z); }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  let camYaw = 0;
  function updateCamera(dt) {
    const c = player;
    if (!c) return;
    let dy = c.yaw - camYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    camYaw += dy * Math.min(1, dt * 5.5);
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const back = 9.3 + Math.min(2.6, c.v * 0.028) + ((c.boosting || c.turboT > 0) ? 1.5 : 0);
    const h = 3.55 + Math.min(0.9, c.v * 0.009);
    camera.position.set(c.x - fx * back, h, c.z - fz * back);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake * 0.5;
      camera.position.y += (Math.random() - 0.5) * shake * 0.35;
      shake = Math.max(0, shake - dt * 2.2);
    }
    camera.lookAt(c.x + fx * 8, 1.62, c.z + fz * 8);
    const boostFov = (c.boosting || c.turboT > 0) ? 6 : 0;
    const fovT = (window.innerWidth / window.innerHeight < 1 ? 76 : 62) + Math.min(8, c.v * 0.08) + boostFov;
    camera.fov += (fovT - camera.fov) * Math.min(1, dt * 3.5);
    camera.updateProjectionMatrix();
  }

  /* ---------------- HUD ---------------- */
  function updateItemHud() {
    if (!player) return;
    if (player.item) {
      dom.itemIcon.textContent = ITEM_DEFS[player.item].icon;
      dom.btnItem.classList.add('has');
      dom.btnItem.classList.remove('empty');
    } else {
      dom.itemIcon.textContent = '?';
      dom.btnItem.classList.remove('has');
    }
  }

  function updateHud(now) {
    const c = player;
    if (!c) return;
    if (now - lastHud < 48) return;
    lastHud = now;
    const speed = Math.round(Math.abs(c.v) * 3.6);
    dom.hSpeed.textContent = speed;
    let gear = 'N';
    if (c.v > 1) gear = String(clamp(Math.floor(c.v / 11) + 1, 1, 8));
    else if (c.v < -0.5) gear = 'R';
    dom.hGear.textContent = gear;

    const gauge = c.boostGauge;
    dom.hBoostFill.style.width = gauge.toFixed(1) + '%';
    dom.boostBar.classList.toggle('full', gauge >= BOOST_FULL);
    if (dom.hDrs) dom.hDrs.classList.toggle('on', !!c.drs && !c.boosting && c.v > 20);

    const total = c.finished ? c.finishTime : (now - raceStart);
    dom.hTotal.textContent = fmt(S.phase === 'countdown' ? 0 : total);
    dom.hLapTime.textContent = fmt(c.finished ? 0 : (S.phase === 'race' ? now - c.lapStart : 0));
    dom.hBest.textContent = fmt(c.bestLap);
    dom.hLast.textContent = fmt(c.lastLapT);
    dom.hLap.textContent = clamp(c.cross, 1, raceLaps);
    dom.hLaps.textContent = raceLaps;

    const st = standings();
    const p = st.indexOf(c) + 1;
    dom.hPos.textContent = p;
    dom.hPosTotal.textContent = st.length;
    if (p < lastPos && now - lastOvertake > 1200 && S.phase === 'race') {
      badge('추월! P' + p, false);
      lastOvertake = now;
    }
    lastPos = p;

    // standings board
    if (now - lastBoard > 220) {
      lastBoard = now;
      let html = '';
      st.forEach((o, i) => {
        html += '<li class="' + (o === c ? 'me' : '') + (o.finished ? ' fin' : '') + '">' +
          '<span class="p">' + (i + 1) + '</span>' +
          '<span class="c" style="background:' + o.team.css + '"></span>' +
          '<span class="n">' + escapeHtml(o.name) + '</span></li>';
      });
      dom.board.innerHTML = html;
    }
    if (now - lastMap > 90) { lastMap = now; drawMinimap(c, st); }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  }

  /* ---------------- minimap ---------------- */
  const mapCache = { path: null, bounds: null, id: null };
  function mapPath() {
    if (mapCache.path && mapCache.id === Track.id) return mapCache;
    mapCache.id = Track.id;
    const pts = Track.pts;
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const p of pts) {
      if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
    }
    mapCache.bounds = { minX, maxX, minZ, maxZ };
    mapCache.path = pts;
    return mapCache;
  }

  function drawMinimap(me, st) {
    const cv = dom.minimap;
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    const b = mapPath().bounds;
    const pad = 12;
    const sx = (W - pad * 2) / (b.maxX - b.minX);
    const sz = (H - pad * 2) / (b.maxZ - b.minZ);
    const sc = Math.min(sx, sz);
    const ox = (W - (b.maxX - b.minX) * sc) / 2 - b.minX * sc;
    const oz = (H - (b.maxZ - b.minZ) * sc) / 2 - b.minZ * sc;
    const T = p => [p.x * sc + ox, p.z * sc + oz];

    g.clearRect(0, 0, W, H);
    g.lineJoin = 'round';
    g.globalAlpha = 0.32;
    g.strokeStyle = Track.accentOf(S.track);
    g.lineWidth = 10;
    g.beginPath();
    const pts = mapCache.path;
    for (let i = 0; i < pts.length; i += 4) {
      const q = T(pts[i]);
      if (i === 0) g.moveTo(q[0], q[1]); else g.lineTo(q[0], q[1]);
    }
    g.closePath(); g.stroke();
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(180,195,215,.92)';
    g.lineWidth = 3.2; g.stroke();

    // start line
    const sp = T(Track.sampleAt(Track.startS));
    g.fillStyle = '#ff2f21';
    g.fillRect(sp[0] - 2, sp[1] - 2, 4, 4);

    for (let i = st.length - 1; i >= 0; i--) {
      const o = st[i];
      const q = T({ x: o.x, z: o.z });
      const isMe = o === me;
      g.beginPath();
      g.arc(q[0], q[1], isMe ? 5.4 : 3.6, 0, Math.PI * 2);
      g.fillStyle = isMe ? '#ffffff' : o.team.css;
      g.fill();
      if (isMe) {
        g.strokeStyle = '#ff2f21'; g.lineWidth = 2.4; g.stroke();
      }
    }
  }

  /* ---------------- results ---------------- */
  function showResults() {
    dom.results.classList.remove('hidden');
    dom.hud.classList.add('hidden');
    const st = standings();
    const me = player;
    const myPos = st.indexOf(me) + 1;
    dom.resKicker.textContent = myPos === 1 ? 'WINNER' : 'RACE RESULT';
    dom.resTitle.textContent = myPos === 1 ? '🏆 우승!' : myPos + '위 완주';
    dom.resTime.textContent = fmt(me.finishTime);
    dom.resSub.textContent = Track.nameOf(S.track) + ' · ' + raceLaps + '랩 · ' + (S.kind === 'item' ? '아이템전' : '스피드전');

    const pb = readPB();
    const recTotal = !pb['total' + raceLaps] || me.finishTime < pb['total' + raceLaps];
    const recLap = me.bestLap && (!pb.bestLap || me.bestLap < pb.bestLap - 0.5);
    dom.resRecord.classList.toggle('hidden', !(recTotal || recLap));
    if (recTotal || recLap) {
      dom.resRecord.textContent = '★ 신기록!' + (recTotal ? ' 총 기록' : ' 베스트 랩');
      GameAudio.record();
    }
    if (recTotal) { pb['total' + raceLaps] = me.finishTime; }
    if (me.bestLap && (!pb.bestLap || me.bestLap < pb.bestLap)) pb.bestLap = me.bestLap;
    writePB(pb);

    let html = '';
    st.forEach((o, i) => {
      const gap = o.finished ? (i === 0 ? fmt(o.finishTime) : '+' + ((o.finishTime - st[0].finishTime) / 1000).toFixed(3)) : '주행 중';
      html += '<li class="' + (o === me ? 'me' : '') + '">' +
        '<span class="rp">' + (i + 1) + '</span>' +
        '<span class="dot" style="background:' + o.team.css + '"></span>' +
        '<span class="nm">' + escapeHtml(o.name) + '</span>' +
        '<span class="tm ' + (i === 0 ? 'lead' : '') + '">' + gap + '</span></li>';
    });
    dom.resultList.innerHTML = html;

    let lhtml = '';
    me.lapTimes.forEach((t, i) => {
      lhtml += '<li class="' + (t === me.bestLap ? 'best' : '') + '"><span>' + (i + 1) + '랩</span><span>' + fmt(t) + '</span></li>';
    });
    if (!lhtml) lhtml = '<li><span>완주 기록 없음</span><span>—</span></li>';
    dom.lapList.innerHTML = lhtml;

    const pbb = readPB();
    dom.pbLine.innerHTML = '개인 최고 — 베스트 랩 <b>' + fmt(pbb.bestLap) + '</b> · ' +
      raceLaps + '랩 최고 <b>' + fmt(pbb['total' + raceLaps]) + '</b>';

    S.phase = 'results';
    GameAudio.setEngine(0, 0, false);
    GameAudio.setWind(0, false);
    if (dom.btnRestart) dom.btnRestart.classList.add('hidden');
    if (Net.connected && S.role !== 'solo') { /* stay in room */ }
    // 이번 기록이 트랙 전체 1위보다 빠르면 닉네임을 물어 명예의 전당에 올린다
    maybeClaimHof(me);
  }

  /* ---------------- 명예의 전당 1위 등록 ---------------- */
  let hofPendingMs = 0;

  function maybeClaimHof(c) {
    const ms = c && c.bestLap;
    if (!ms || !HallOfFame.isSane(S.track, ms)) return;
    const cur = HallOfFame.get(S.track);
    if (cur && ms >= cur.ms) return;
    hofPendingMs = Math.round(ms);
    if (!dom.hofModal) return;
    if (dom.hofmTime) dom.hofmTime.textContent = fmt(hofPendingMs) + ' · ' + Track.nameOf(S.track);
    if (dom.hofNick) dom.hofNick.value = HallOfFame.nickName || Social.nick || '';
    dom.hofModal.classList.remove('hidden');
    setTimeout(() => { try { dom.hofNick.focus(); dom.hofNick.select(); } catch (e) { } }, 140);
  }

  function closeHofModal() {
    if (dom.hofModal) dom.hofModal.classList.add('hidden');
  }

  function confirmHof() {
    const name = (dom.hofNick && dom.hofNick.value || '').trim().slice(0, 10);
    if (!name) { toast('닉네임을 입력해 주세요'); try { dom.hofNick.focus(); } catch (e) { } return; }
    const res = HallOfFame.claim(S.track, {
      nick: name, ms: hofPendingMs, mode: S.kind, team: TEAMS[S.team].css
    });
    closeHofModal();
    if (res && res.top) {
      badge('👑 명예의 전당 1위 달성!', true);
      GameAudio.record();
      if (dom.resHof) {
        dom.resHof.innerHTML = '👑 명예의 전당 1위 달성! <b>' + escapeHtml(name) + '</b> · ' + fmt(hofPendingMs);
        dom.resHof.classList.remove('hidden');
      }
      toast('👑 ' + Track.nameOf(S.track) + ' 명예의 전당 1위 등록!', 2600);
    } else {
      toast('등록했어요 — 이미 더 빠른 기록이 있어요', 2400);
    }
    renderTrackPick();
    renderHof();
  }

  /* ---------------- 솔로 레이스 재시작 ---------------- */
  let paused = false, pauseAt = 0;

  function pauseRace() {
    if (paused || S.phase !== 'race' || S.role !== 'solo') return;
    paused = true;
    pauseAt = performance.now();
    GameAudio.setEngine(0, 0, false);
    GameAudio.setWind(0, false);
    if (dom.restartModal) dom.restartModal.classList.remove('hidden');
  }

  function resumeRace() {
    if (!paused) return;
    const d = performance.now() - pauseAt;
    raceStart += d;
    for (const c of cars) if (c.lapStart) c.lapStart += d;
    paused = false;
    lastT = performance.now();
    if (dom.restartModal) dom.restartModal.classList.add('hidden');
  }

  function restartRace() {
    paused = false;
    if (dom.restartModal) dom.restartModal.classList.add('hidden');
    if (S.role === 'solo') startSolo();
  }

  /* ---------------- main loop ---------------- */
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000) || 0.016;
    lastT = now;
    const live = S.phase === 'countdown' || S.phase === 'race' || S.phase === 'done';
    if (live && !paused) update(dt, now);
    if (renderer && camera && S.phase !== 'menu' && S.phase !== 'results') renderer.render(scene, camera);
  }

  function update(dt, now) {
    const racing = S.phase === 'race' || S.phase === 'done';

    if (racing && player) {
      updatePlayerControls(dt);
      updateBoost(player, dt, false, player.drifting);
      player.prevX = player.x; player.prevZ = player.z;
      CarPhysics.step(player, dt, player.ctrl);
      CarPhysics.constrain(player, dt);
      const wh = player.wallHits || 0;
      if (wh !== lastWallHits) { lastWallHits = wh; shake = Math.max(shake, 0.45); GameAudio.zap && GameAudio.zap(); }
      updateCarCommon(player, dt);
      checkItemPickup(player);
      updateCarVisual(player, dt);
      checkLap(player, now);
    } else if (player) {
      // countdown: hold on the grid
      updateCarVisual(player, dt);
    }

    if (racing) {
      for (const c of cars) {
        if (c === player) continue;
        if (c.isRemote) updateRemote(c, dt);
        else if (c.isAI) { updateAI(c, dt); checkLap(c, now); }
      }
      carCollisions();
      updateItems(dt);
      updateSmoke(dt);
    }

    if (player) {
      updateCamera(dt);
      updateHud(now);
      if (racing) {
        GameAudio.setEngine(clamp(0.25 + player.v / 95 * 0.75, 0, 1), player.ctrl.throttle * 0.8 + (player.boosting ? 0.4 : 0), true);
        GameAudio.setWind(clamp(player.v / 100, 0, 1), player.drifting || player.slipT > 0);
      }
      dom.boostfx.classList.toggle('on', !!(player.boosting || player.turboT > 0));
    }

    // net broadcast
    if (Net.connected && player && S.role !== 'solo' && now - lastNet > 65) {
      lastNet = now;
      Net.send({
        t: 'st', x: +player.x.toFixed(2), z: +player.z.toFixed(2), yaw: +player.yaw.toFixed(3),
        v: +player.v.toFixed(1), cross: player.cross, s: +player.s.toFixed(1),
        boost: (player.boosting || player.turboT > 0) ? 1 : 0, fin: player.finished ? 1 : 0
      });
    }
  }

  /* ---------------- online lobby ---------------- */
  const lobbyState = { players: [], hostId: null, laps: 3, kind: 'speed', track: 'gp' };

  function myNick() {
    return Social.nick || (dom.nick.value || '').trim().slice(0, 10) || 'RACER' + Math.floor(Math.random() * 90 + 10);
  }

  function renderLobby() {
    dom.roomCode.textContent = S.room || '----';
    dom.playerCount.textContent = lobbyState.players.length + '/' + TOTAL_CARS;
    dom.lobbyLapVal.textContent = lobbyState.laps;
    const isHost = S.role === 'host';
    lobbyState.players.forEach(p => { if (p.id !== S.myId && p.name) Social.notePlayer(p.name); });
    const sorted = lobbyState.players.slice().sort((a, b) => a.slot - b.slot);
    let html = '';
    sorted.forEach(p => {
      html += '<li class="' + (p.id === S.myId ? 'me' : '') + '">' +
        '<span class="slotn">P' + (p.slot + 1) + '</span>' +
        '<span class="dot" style="background:' + (TEAMS[p.team % TEAMS.length] || TEAMS[0]).css + '"></span>' +
        '<span class="nm">' + escapeHtml(p.name) + (p.id === lobbyState.hostId ? ' 👑' : '') + '</span>' +
        '<span class="st ' + (p.ready ? 'ready' : '') + '">' + (p.ready ? 'READY' : '대기') + '</span></li>';
    });
    for (let i = lobbyState.players.length; i < TOTAL_CARS; i++) {
      html += '<li class="ai"><span class="slotn">P' + (i + 1) + '</span>' +
        '<span class="dot" style="background:#4a5260"></span>' +
        '<span class="nm">AI 라이벌</span><span class="st">자동</span></li>';
    }
    dom.lobbyList.innerHTML = html;
    [...dom.lobbyKind.children].forEach(b => b.classList.toggle('on', b.dataset.kind === lobbyState.kind));
    renderTrackPick();
    if (dom.lobbyTrackPick) {
      dom.lobbyTrackPick.style.opacity = isHost ? '1' : '.55';
      dom.lobbyTrackPick.style.pointerEvents = isHost ? 'auto' : 'none';
    }
    const inviteCard = document.getElementById('inviteCard');
    if (inviteCard) inviteCard.classList.toggle('hidden', !isHost);
    Social.renderLobbyFriends();
    dom.btnLobbyStart.classList.toggle('hidden', !isHost);
    dom.btnReady.classList.toggle('hidden', isHost);
    dom.lobbyKind.style.opacity = isHost ? '1' : '.5';
    dom.lobbyKind.style.pointerEvents = isHost ? 'auto' : 'none';
    document.querySelectorAll('#lobby .stepper .step').forEach(b => b.style.display = isHost ? '' : 'none');
    const meP = lobbyState.players.find(p => p.id === S.myId);
    dom.btnReady.textContent = meP && meP.ready ? '준비 취소' : '준비 완료';
    dom.btnReady.classList.toggle('on', !!(meP && meP.ready));
  }

  function broadcastLobby() {
    if (S.role !== 'host' || !Net.connected) return;
    Net.send({
      t: 'lobby', laps: lobbyState.laps, kind: lobbyState.kind, track: lobbyState.track,
      hostId: lobbyState.hostId, players: lobbyState.players
    });
    // 열린 방 목록에도 알린다(3초 안에 다시 알리므로 살아있는 방으로 보인다)
    Social.announceRoom({
      code: S.room, kind: lobbyState.kind, laps: lobbyState.laps, track: lobbyState.track,
      players: lobbyState.players.length, max: TOTAL_CARS
    });
  }

  function enterLobby(role, code) {
    S.role = role;
    S.room = code;
    S.myId = 'p' + Math.random().toString(36).slice(2, 9);
    lobbyState.hostId = role === 'host' ? S.myId : null;
    dom.menu.classList.add('hidden');
    dom.lobby.classList.remove('hidden');
    dom.connState.className = 'conn';
    dom.connState.querySelector('span').textContent = '연결 중…';

    Net.onMessage = handleNet;
    Net.onStatus = (st, msg) => {
      dom.connState.className = 'conn ' + (st === 'ok' ? 'ok' : st === 'bad' ? 'bad' : '');
      dom.connState.querySelector('span').textContent =
        st === 'ok' ? '서버 연결됨 · 실시간 동기화 중' : msg;
    };

    Net.connect(code, S.myId).then(() => {
      const me = { id: S.myId, name: myNick(), team: S.team, ready: role === 'host', slot: 0 };
      if (role === 'host') {
        lobbyState.players = [me];
        lobbyState.laps = S.laps;
        lobbyState.kind = S.kind;
        lobbyState.track = S.track;
        broadcastLobby();
        lobbyState.syncT = setInterval(broadcastLobby, 1600);
        renderLobby();
      } else {
        Net.send({ t: 'join', name: me.name, team: me.team });
        renderLobby();
      }
    }).catch(err => {
      dom.connState.className = 'conn bad';
      dom.connState.querySelector('span').textContent = '연결 실패 — 솔로 레이스는 정상 작동합니다';
      toast('온라인 서버에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.', 3000);
    });
  }

  function handleNet(d) {
    if (d.t === 'reconnected') {
      Net.send({ t: 'join', name: myNick(), team: S.team });
      return;
    }
    if (d.t === 'join' && S.role === 'host') {
      if (!lobbyState.players.find(p => p.id === d.from) && lobbyState.players.length < TOTAL_CARS) {
        const used = new Set(lobbyState.players.map(p => p.slot));
        let slot = 0;
        while (used.has(slot)) slot++;
        lobbyState.players.push({ id: d.from, name: (d.name || 'RACER').slice(0, 10), team: d.team || 0, ready: false, slot });
        toast(d.name + ' 님 입장');
      }
      broadcastLobby();
      renderLobby();
    } else if (d.t === 'lobby') {
      if (S.role === 'guest') {
        lobbyState.players = d.players || [];
        lobbyState.laps = d.laps || 3;
        lobbyState.kind = d.kind || 'speed';
        lobbyState.track = Track.defOf(d.track) ? d.track : lobbyState.track;
        if (Track.defOf(lobbyState.track)) S.track = lobbyState.track;
        lobbyState.hostId = d.hostId;
        if (!lobbyState.players.find(p => p.id === S.myId)) Net.send({ t: 'join', name: myNick(), team: S.team });
        renderLobby();
      }
    } else if (d.t === 'ready') {
      const p = lobbyState.players.find(p => p.id === d.from);
      if (p) p.ready = !!d.ready;
      if (S.role === 'host') broadcastLobby();
      renderLobby();
    } else if (d.t === 'leave') {
      lobbyState.players = lobbyState.players.filter(p => p.id !== d.from);
      if (S.role === 'host') broadcastLobby();
      renderLobby();
    } else if (d.t === 'start') {
      beginRace({ laps: d.laps, kind: d.kind, diff: d.diff || S.diff, track: d.track, players: d.players }, 'guest');
      toast('레이스 시작!');
    } else if (d.t === 'st') {
      const c = cars.find(o => o.id === d.from);
      if (c && c.isRemote) {
        c.rbuf.push({ t: performance.now(), x: d.x, z: d.z, yaw: d.yaw, v: d.v, boost: !!d.boost });
        if (c.rbuf.length > 8) c.rbuf.shift();
        c.netLap = d.cross;
        c.netS = d.s;
      }
    } else if (d.t === 'fin') {
      const c = cars.find(o => o.id === d.from);
      if (c) { c.finished = true; c.finishTime = d.time; }
    } else if (d.t === 'fx') {
      if (d.kind === 'emp') {
        if (d.to === S.myId && player && player.shieldT <= 0) {
          player.slowT = Math.max(player.slowT, 2.6);
          shake = 0.5;
          badge('⚡ EMP 피격!', false);
          GameAudio.zap();
        }
        spawnRing(d.x, d.z, 0x37e1ff);
      } else if (d.kind === 'oil') {
        const tex = Track.texGlow();
        const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2),
          new THREE.MeshBasicMaterial({ map: tex, color: 0x1c1a12, transparent: true, opacity: 0.85, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        m.position.set(d.x, 0.06, d.z);
        scene.add(m);
        oils.push({ x: d.x, z: d.z, t: 9, mesh: m });
      }
    }
  }

  /* ---------------- 방 코드 없이 입장 (초대 배너 · 열린 방 목록) ---------------- */
  function quitRace() {
    countdownTimers.forEach(t => clearTimeout(t));
    countdownTimers = [];
    dom.hud.classList.add('hidden');
    dom.lights.classList.remove('on');
    dom.bigmsg.classList.remove('on');
    paused = false;
    if (dom.btnRestart) dom.btnRestart.classList.add('hidden');
    if (dom.restartModal) dom.restartModal.classList.add('hidden');
    clearWorld();
    S.phase = 'menu';
    GameAudio.setEngine(0, 0, false);
    GameAudio.setWind(0, false);
  }

  function setOnlineUI() {
    S.mode = 'online';
    [...dom.modeSeg.children].forEach(b => b.classList.toggle('on', b.dataset.mode === 'online'));
    dom.soloPanel.classList.add('hidden');
    dom.onlinePanel.classList.remove('hidden');
    dom.btnStart.classList.add('hidden');
  }

  function joinRoom(code, from) {
    code = String(code || '').trim();
    if (!/^\d{4}$/.test(code)) { toast('방 코드가 올바르지 않아요'); return; }
    GameAudio.init();
    if (S.phase === 'race' || S.phase === 'countdown' || S.phase === 'done') quitRace();
    if (S.role === 'host' || S.role === 'guest') {
      try { Net.send({ t: 'leave' }); } catch (e) { }
      if (lobbyState.syncT) clearInterval(lobbyState.syncT);
      Net.close();
    }
    Social.closeRoom();
    S.role = null;
    dom.results.classList.add('hidden');
    dom.menu.classList.add('hidden');
    dom.code.value = code;
    setOnlineUI();
    enterLobby('guest', code);
    if (from) toast(from + '님의 방 ' + code + '에 입장 중…', 2200);
  }

  /* ---------------- buttons ---------------- */
  dom.btnStart.addEventListener('click', () => {
    GameAudio.init();
    if (S.mode === 'solo') startSolo();
  });
  dom.btnCreate.addEventListener('click', () => {
    GameAudio.init();
    shake = 0;
    if (!Social.nick) {
      toast('먼저 닉네임을 정해 주세요 — 친구가 이 이름으로 초대해요', 3000);
      try { dom.nick.focus(); } catch (e) { }
      return;
    }
    const code = String(1000 + Math.floor(Math.random() * 9000));
    dom.code.value = code;
    enterLobby('host', code);
  });
  dom.btnJoin.addEventListener('click', () => {
    GameAudio.init();
    const code = (dom.code.value || '').trim();
    if (!/^\d{4}$/.test(code)) { toast('4자리 방 코드를 입력해 주세요'); return; }
    enterLobby('guest', code);
  });
  dom.btnCopy.addEventListener('click', () => {
    const url = location.origin + location.pathname + '?room=' + S.room;
    const done = () => toast('초대 링크를 복사했어요: ' + url, 2600);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => prompt('링크 복사', url));
    } else { prompt('링크 복사', url); }
  });
  dom.btnRestart.addEventListener('click', pauseRace);
  dom.btnRestartNo.addEventListener('click', resumeRace);
  dom.btnRestartYes.addEventListener('click', restartRace);
  dom.hofSave.addEventListener('click', confirmHof);
  dom.hofCancel.addEventListener('click', () => {
    closeHofModal();
    toast('나중에 메뉴의 명예의 전당에서 다시 도전할 수 있어요', 2400);
  });
  dom.hofNick.addEventListener('keydown', e => { if (e.key === 'Enter') confirmHof(); });

  dom.btnReady.addEventListener('click', () => {
    const me = lobbyState.players.find(p => p.id === S.myId);
    if (!me) return;
    me.ready = !me.ready;
    Net.send({ t: 'ready', ready: me.ready });
    renderLobby();
  });
  dom.btnLobbyStart.addEventListener('click', () => {
    if (S.role !== 'host') return;
    const players = lobbyState.players.slice()
      .sort((a, b) => a.slot - b.slot)
      .map(p => ({ id: p.id, name: p.name, team: p.team, slot: p.slot }));
    Net.send({ t: 'start', laps: lobbyState.laps, kind: lobbyState.kind, track: lobbyState.track, diff: S.diff, players });
    Social.closeRoom();
    beginRace({ laps: lobbyState.laps, kind: lobbyState.kind, diff: S.diff, track: lobbyState.track, players }, 'host');
  });
  dom.btnLeave.addEventListener('click', () => {
    Net.send({ t: 'leave' });
    if (lobbyState.syncT) clearInterval(lobbyState.syncT);
    Net.close();
    Social.closeRoom();
    dom.lobby.classList.add('hidden');
    dom.menu.classList.remove('hidden');
    S.role = null; S.room = null;
  });
  dom.lobbyKind.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || S.role !== 'host') return;
    lobbyState.kind = b.dataset.kind;
    renderLobby(); broadcastLobby();
  });
  document.querySelectorAll('#lobby .stepper .step').forEach(() => { });
  $('#lobby').addEventListener('click', e => {
    const b = e.target.closest('.stepper .step');
    if (!b || S.role !== 'host') return;
    lobbyState.laps = clamp(lobbyState.laps + (+b.dataset.laps), LAP_MIN, LAP_MAX);
    renderLobby(); broadcastLobby();
  });

  dom.btnAgain.addEventListener('click', () => {
    if (S.role === 'host' || S.role === 'guest') {
      dom.results.classList.add('hidden');
      dom.lobby.classList.remove('hidden');
      renderLobby();
      if (S.role === 'host') broadcastLobby();
    } else {
      startSolo();
    }
  });
  dom.btnMenu.addEventListener('click', () => {
    dom.results.classList.add('hidden');
    dom.menu.classList.remove('hidden');
    dom.hud.classList.add('hidden');
    S.phase = 'menu';
    if (S.role === 'guest' || S.role === 'host') {
      Net.send({ t: 'leave' });
      if (lobbyState.syncT) clearInterval(lobbyState.syncT);
      Net.close();
      Social.closeRoom();
      S.role = null;
    }
    GameAudio.setEngine(0, 0, false);
    GameAudio.setWind(0, false);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) GameAudio.suspend();
    else if (S.phase === 'race') GameAudio.resume();
  });

  /* ---------------- boot ---------------- */
  function makeBoostFx() {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    const cx = 512, cy = 512;
    const rg = g.createRadialGradient(cx, cy, 300, cx, cy, 740);
    rg.addColorStop(0, 'rgba(255,150,50,0)');
    rg.addColorStop(0.5, 'rgba(255,130,40,0.10)');
    rg.addColorStop(1, 'rgba(255,90,20,0.38)');
    g.fillStyle = rg; g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = '#ffffff';
    for (let i = 0; i < 170; i++) {
      const a = Math.random() * Math.PI * 2;
      const r0 = 320 + Math.random() * 190;
      const r1 = r0 + 100 + Math.random() * 280;
      g.globalAlpha = 0.05 + Math.random() * 0.16;
      g.lineWidth = 1 + Math.random() * 2.6;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      g.stroke();
    }
    g.globalAlpha = 1;
    dom.boostfx.style.backgroundImage = 'url(' + c.toDataURL() + ')';
  }

  function boot() {
    makeBoostFx();
    teamSwatches(dom.teamPick, S.team);
    teamSwatches(dom.teamPick2, S.team);
    setLaps(S.laps);
    setSlot(S.slot);
    dom.hLaps.textContent = S.laps;
    S.myId = 'me';
    Social.init({ onJoinRoom: joinRoom });
    dom.nick.value = Social.nick || '';
    bindTouchBoost();
    HallOfFame.init({
      onChange: function () { renderTrackPick(); renderHof(); }
    });
    renderTrackPick();
    renderHof();
    if (dom.hTrackName) dom.hTrackName.textContent = Track.nameOf(S.track);

    const q = new URLSearchParams(location.search);
    const room = q.get('room');
    if (room && /^\d{4}$/.test(room)) {
      dom.code.value = room;
      [...dom.modeSeg.children].forEach(b => b.classList.toggle('on', b.dataset.mode === 'online'));
      S.mode = 'online';
      dom.soloPanel.classList.add('hidden');
      dom.onlinePanel.classList.remove('hidden');
      dom.btnStart.classList.add('hidden');
      dom.btnJoin.classList.add('on');
      toast('방 ' + room + ' 초대 링크 — 참가를 눌러 입장하세요', 4000);
    }
    if (location.protocol === 'file:') {
      toast('로컬 파일로 열면 일부 기능이 제한될 수 있어요', 3000);
    }
  }
  boot();

  // expose for automated checks
  window.__f1 = {
    get boxes() { return itemBoxes; },
    get state() { return S; },
    get player() { return player; },
    get cars() { return cars; },
    input: input,
    boost: tryBoost,
    touchBoost: () => fireTouchBoost(performance.now()),
    useItem: () => useItem(player),
    startSolo: startSolo,
    joinRoom: joinRoom,
    social: Social,
    track: Track,
    hall: HallOfFame,
    setTrack: setTrack,
    applyTrack: applyTrack,
    aiCfg: AI_CFG,
    restart: restartRace,
    pause: pauseRace,
    resume: resumeRace,
    get paused() { return paused; },
    fmt: fmt
  };
})();
