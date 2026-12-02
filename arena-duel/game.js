/* =========================================================================
   아레나 듀얼 — 게임 로직 (1인칭 검투 · 병종 · 팀전 · PVP 대기실)
   ========================================================================= */
(function () {
  'use strict';

  /* ============================ 데이터 ============================ */
  var ICONS = {
    dash: '<path d="M4 12h10M9 7l5 5-5 5M19 7v10"/>',
    spin: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4h-4"/>',
    wave: '<path d="M3 12c4-6 14-6 18 0-4 6-14 6-18 0z"/><path d="M9 12h.01M13 10l3 4"/>',
    bash: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>',
    guard: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    nova: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    chain: '<path d="M13 2L5 13h5l-1 9 8-11h-5z"/>',
    heavy: '<path d="M14.5 3.5L20 9l-9.5 9.5L5 20l1.5-5.5z"/><path d="M4 20l3-3"/>',
    rage: '<path d="M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-2 1-3 2-5 1 2 2 2 3 3 0-2-1-5 0-7z"/>',
    thrust: '<path d="M4 20L18 6M14 6h6v6"/>',
    fire: '<path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-4 3-6 0 2 1 3 2 3 0-2-1-4 0-6z"/>',
    ice: '<path d="M12 2v20M4 7l16 10M20 7L4 17"/>',
    slam: '<path d="M12 3v10M8 9l4 4 4-4M4 19h16"/>',
    swoop: '<path d="M5 19L19 5M9 5h10v10M5 15v4h4"/>'
  };

  var CLASSES = {
    soldier: {
      key: 'soldier', name: '일반 병사', tag: '균형', desc: '균형형 · 검 한 자루로 싸우는 기본 병종',
      hp: 1000, speed: 5.2, dmg: 88, atkCd: 0.6, range: 3.0, arc: 1.2, kind: 'melee', icon: 'swoop',
      skills: [
        { key: 'dash', name: '돌진 베기', kind: 'dash', icon: 'dash', cd: 5, dmg: 115, dist: 6.5, radius: 2.2, color: 0xbfe4ff },
        { key: 'spin', name: '회전 베기', kind: 'nova', icon: 'spin', cd: 7, dmg: 125, radius: 3.6, knock: 7, color: 0xcfe8ff },
        { key: 'wave', name: '검기 발사', kind: 'proj', icon: 'wave', cd: 6, dmg: 145, speed: 30, color: 0xbfe4ff }
      ]
    },
    guard: {
      key: 'guard', name: '고급 병사', tag: '방패', desc: '방패병 · 정면에서 오는 피해 30% 경감',
      hp: 1250, speed: 4.6, dmg: 76, atkCd: 0.7, range: 2.9, arc: 1.1, kind: 'melee', armor: 0.08, shield: true, icon: 'bash',
      skills: [
        { key: 'bash', name: '방패 치기', kind: 'bash', icon: 'bash', cd: 7, dmg: 95, dist: 4.6, radius: 2.0, stun: 0.9, color: 0xffe0a0 },
        { key: 'wall', name: '철벽', kind: 'buff', icon: 'guard', cd: 12, dur: 3.2, armor: 0.55, heal: 90, color: 0xffe0a0 },
        { key: 'shock', name: '충격파', kind: 'nova', icon: 'nova', cd: 9, dmg: 110, radius: 4.6, knock: 9, color: 0xffd48a }
      ]
    },
    heavy: {
      key: 'heavy', name: '중갑 기사', tag: '중갑', desc: '중갑 · 느리지만 압도적인 한 방',
      hp: 1650, speed: 3.9, dmg: 128, atkCd: 0.95, range: 3.3, arc: 1.55, kind: 'melee', armor: 0.12, icon: 'heavy',
      skills: [
        { key: 'smash', name: '강타', kind: 'arc', icon: 'heavy', cd: 8, dmg: 210, radius: 4.0, angle: 2.2, knock: 5, color: 0xffb45e },
        { key: 'quake', name: '지진 강타', kind: 'nova', icon: 'slam', cd: 11, dmg: 155, radius: 5.4, knock: 12, color: 0xffa24a },
        { key: 'iron', name: '철벽군', kind: 'buff', icon: 'guard', cd: 14, dur: 4, armor: 0.45, heal: 140, color: 0xffc87a }
      ]
    },
    blade: {
      key: 'blade', name: '매화 검객', tag: '속도', desc: '속도형 · 빠른 연격과 기동력',
      hp: 880, speed: 6.6, dmg: 70, atkCd: 0.37, range: 2.7, arc: 1.0, kind: 'melee', icon: 'spin',
      skills: [
        { key: 'rush', name: '연속 돌진', kind: 'dash', icon: 'dash', cd: 5.5, dmg: 100, dist: 7.5, radius: 2.0, color: 0xffc2d9 },
        { key: 'bloom', name: '매화 검무', kind: 'multi', icon: 'spin', cd: 8, dmg: 40, hits: 5, radius: 3.2, color: 0xffc2d9 },
        { key: 'shadow', name: '그림자 베기', kind: 'proj', icon: 'wave', cd: 5, dmg: 125, speed: 36, color: 0xffc2d9 }
      ]
    },
    berserker: {
      key: 'berserker', name: '단검 광전사', tag: '연격', desc: '광전사 · 초고속 연속 공격',
      hp: 940, speed: 6.0, dmg: 46, atkCd: 0.26, range: 2.3, arc: 0.9, kind: 'melee', icon: 'rage',
      skills: [
        { key: 'frenzy', name: '광란', kind: 'buff', icon: 'rage', cd: 13, dur: 5, atkSpeed: 2.1, lifesteal: 0.3, color: 0xff7a4a },
        { key: 'stab', name: '연속 찌르기', kind: 'multi', icon: 'thrust', cd: 6, dmg: 48, hits: 4, radius: 2.6, color: 0xff9a6a },
        { key: 'charge', name: '광폭 돌진', kind: 'dash', icon: 'dash', cd: 7, dmg: 105, dist: 6, radius: 2.0, color: 0xff7a4a }
      ]
    },
    mage: {
      key: 'mage', name: '대마법사', tag: '원거리', desc: '원거리 · 화염구를 날리는 마법형',
      hp: 800, speed: 4.8, dmg: 62, atkCd: 0.85, range: 17, arc: 0.25, kind: 'ranged', projKind: 'fire', icon: 'fire',
      skills: [
        { key: 'fire', name: '화염구', kind: 'proj', icon: 'fire', cd: 7, dmg: 150, speed: 22, aoe: 3.0, big: true, color: 0xff8a3a },
        { key: 'bolt', name: '번개', kind: 'chain', icon: 'chain', cd: 9, dmg: 115, targets: 3, range: 15, color: 0xa8ccff },
        { key: 'freeze', name: '빙결', kind: 'nova', icon: 'ice', cd: 11, dmg: 70, radius: 4.8, slow: 0.55, slowDur: 2.6, color: 0x7fdcff }
      ]
    }
  };

  var CLASS_LIST = ['soldier', 'guard', 'heavy', 'blade', 'berserker', 'mage'];

  var PRESETS = [
    { key: 'duel', label: '1 : 1', name: '결투', ally: 1, enemy: 1, goal: 3, desc: '단 한 명과의 정면 승부' },
    { key: 'small', label: '5 : 5', name: '소규모', ally: 5, enemy: 5, goal: 12, desc: '분대 단위 난전' },
    { key: 'large', label: '15 : 15', name: '대규모', ally: 15, enemy: 15, goal: 25, desc: '전장이 뒤섞이는 전면전' }
  ];

  /* ============================ 상태 ============================ */
  var state = 'menu';
  var firstPerson = true;
  var units = [], player = null, projectiles = [], nextId = 1;
  var yaw = 0, pitch = 0, camPos = null;
  var shake = 0, hitStop = 0;
  var scores = { ally: 0, enemy: 0 };
  var goal = 3, winCond = 'kills', timeLeft = 180, matchTime = 0;
  var preset = PRESETS[0], selectedClass = 'soldier';
  var mode = 'ai', CFG = null;
  var countdownT = 0, clockNow = 0;
  var popups = [], hudEls = {};
  var vm = null;
  var keys = {};
  var stick = { active: false, id: null, x: 0, y: 0, cx: 0, cy: 0, R: 52 };
  var lookPointer = null, targetUnit = null, deathScreen = null;
  var camera, scene, vmScene, vmCamera;
  var BLOCK_DUR = 1.0, BLOCK_CD = 2.0;

  /* ============================ DOM ============================ */
  function $(id) { return document.getElementById(id); }

  function cacheDom() {
    hudEls = {
      hud: $('hud'), myHp: $('myHp'), myHpFill: $('myHpFill'), myHpNow: $('myHpNow'), myHpMax: $('myHpMax'), myClassName: $('myClassName'),
      enemyBar: $('enemyBar'), enemyName: $('enemyName'), enemyHpNow: $('enemyHpNow'), enemyHpMax: $('enemyHpMax'), enemyHpFill: $('enemyHpFill'),
      scoreAlly: $('scoreAlly'), scoreEnemy: $('scoreEnemy'), teamLeft: $('teamLeft'), teamRight: $('teamRight'), allyCount: $('allyCount'), enemyCount: $('enemyCount'),
      goalKills: $('goalKills'), timerText: $('timerText'), timer: $('timer'),
      popups: $('popups'), reticle: $('reticle'), hitmark: $('hitmark'),
      banner: $('banner'), countdown: $('countdown'), toast: $('toast'),
      skills: [$('skill0'), $('skill1'), $('skill2')], attackBtn: $('attackBtn'), blockBtn: $('blockBtn'),
      menu: $('menu'), lobby: $('lobby'), result: $('result'),
      resultTitle: $('resultTitle'), resultScore: $('resultScore'), resultDesc: $('resultDesc'),
      viewBtn: $('viewBtn'), stickBase: $('stickBase'), stickKnob: $('stickKnob'), err: $('err')
    };
    deathScreen = document.createElement('div');
    deathScreen.style.cssText = 'position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .18s;' +
      'background:radial-gradient(ellipse at 50% 50%,rgba(140,0,0,0) 35%,rgba(150,10,10,.55) 100%)';
    hudEls.hud.appendChild(deathScreen);
  }

  /* ============================ 유틸 ============================ */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function damp(a, b, k, dt) { return lerp(a, b, 1 - Math.exp(-k * dt)); }
  function angDiff(a, b) { var d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function dirOf(y) { return { x: -Math.sin(y), z: -Math.cos(y) }; }
  function randomClass() { return CLASS_LIST[Math.floor(Math.random() * CLASS_LIST.length)]; }

  function showErr(msg) { if (hudEls.err) hudEls.err.textContent = String(msg).slice(0, 320); }
  window.addEventListener('error', function (e) {
    showErr((e.message || 'error') + ' @' + (e.lineno || '?'));
  });

  /* ============================ HUD ============================ */
  function toast(msg, ms) {
    hudEls.toast.textContent = msg;
    hudEls.toast.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { hudEls.toast.classList.remove('on'); }, ms || 1800);
  }

  function banner(text, color) {
    var b = hudEls.banner;
    b.textContent = text;
    b.style.color = color || '#fff';
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
  }

  function countNumber(n) {
    var c = hudEls.countdown;
    c.textContent = n;
    c.classList.remove('tick');
    void c.offsetWidth;
    c.classList.add('tick');
  }

  function project(x, y, z) {
    if (!camera) return null;
    var v = new THREE.Vector3(x, y, z);
    v.project(camera);
    if (v.z > 1 || v.z < -1) return null;
    return { x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight };
  }

  function popup(x, y, z, text, kind) {
    var p = project(x, y, z);
    if (!p) return;
    var el = document.createElement('div');
    el.className = 'dmg' + (kind ? ' ' + kind : '');
    el.textContent = text;
    el.style.left = p.x + 'px';
    el.style.top = p.y + 'px';
    hudEls.popups.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 840);
    popups.push(el);
    if (popups.length > 18) {
      var old = popups.shift();
      if (old && old.parentNode) old.parentNode.removeChild(old);
    }
  }

  function hitMark() {
    hudEls.hitmark.classList.remove('on');
    void hudEls.hitmark.offsetWidth;
    hudEls.hitmark.classList.add('on');
  }

  function updateHud() {
    if (!player) return;
    var hpPct = clamp(player.hp / player.maxHp, 0, 1);
    hudEls.myHpFill.style.transform = 'scaleX(' + hpPct + ')';
    hudEls.myHpNow.textContent = Math.max(0, Math.ceil(player.hp));
    hudEls.myHp.classList.toggle('danger', hpPct < 0.32);
    deathScreen.style.opacity = player.dead ? 0.5 : (hpPct < 0.3 ? 0.26 : 0);

    var mine = player.team === 'enemy' ? 'enemy' : 'ally';
    var theirs = mine === 'ally' ? 'enemy' : 'ally';
    hudEls.scoreAlly.textContent = scores[mine];
    hudEls.scoreEnemy.textContent = scores[theirs];
    if (hudEls.teamLeft) {
      hudEls.teamLeft.className = 'team ' + mine;
      hudEls.teamRight.className = 'team ' + theirs;
    }

    var m = Math.floor(Math.max(0, timeLeft) / 60);
    var s = Math.floor(Math.max(0, timeLeft) % 60);
    hudEls.timerText.textContent = m + ':' + (s < 10 ? '0' + s : s);
    hudEls.timer.classList.toggle('low', timeLeft <= 30);

    for (var i = 0; i < player.skills.length; i++) {
      var sk = player.skills[i], el = hudEls.skills[i];
      if (!el) continue;
      var cdEl = el.querySelector('.cd'), txEl = el.querySelector('.cdtext');
      if (sk.left > 0.02) {
        el.classList.add('cooling');
        cdEl.style.setProperty('--p', (sk.left / sk.def.cd * 100) + '%');
        txEl.textContent = Math.ceil(sk.left);
      } else {
        el.classList.remove('cooling');
      }
    }

    // 검 막기 상태
    var bb = hudEls.blockBtn;
    if (bb) {
      bb.classList.toggle('active', player.blockT > 0);
      if (player.blockCd > 0 && player.blockT <= 0) {
        bb.classList.add('cooling');
        bb.querySelector('.cd').style.setProperty('--p', (player.blockCd / BLOCK_CD * 100) + '%');
        bb.querySelector('.cdtext').textContent = Math.ceil(player.blockCd);
      } else {
        bb.classList.remove('cooling');
      }
    }

    updateTargetBar();
  }

  function updateTargetBar() {
    var t = pickTarget();
    targetUnit = t;
    var bar = hudEls.enemyBar;
    if (!t || t.dead) { bar.classList.remove('on'); return; }
    var h = t.cls.key === 'heavy' ? 3.0 : (t.cls.key === 'guard' ? 2.85 : 2.7);
    var p = project(t.x, h, t.z);
    if (!p) { bar.classList.remove('on'); return; }
    if (p.x < -40 || p.x > window.innerWidth + 40 || p.y < 0 || p.y > window.innerHeight) { bar.classList.remove('on'); return; }
    bar.classList.add('on');
    bar.style.left = clamp(p.x, 70, window.innerWidth - 70) + 'px';
    bar.style.top = Math.max(102, p.y) + 'px';
    hudEls.enemyName.textContent = t.cls.name;
    hudEls.enemyHpNow.textContent = Math.max(0, Math.ceil(t.hp));
    hudEls.enemyHpMax.textContent = t.maxHp;
    hudEls.enemyHpFill.style.transform = 'scaleX(' + clamp(t.hp / t.maxHp, 0, 1) + ')';
  }

  function pickTarget() {
    if (!player || player.dead) return null;
    var best = null, bestScore = 1e9;
    var d = dirOf(yaw);
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      if (u.team === player.team || u.dead) continue;
      var dx = u.x - player.x, dz = u.z - player.z;
      var dd = Math.sqrt(dx * dx + dz * dz);
      if (dd > 30) continue;
      var dot = (dx * d.x + dz * d.z) / (dd || 1);
      var sc = dd * (1.65 - dot);
      if (sc < bestScore) { bestScore = sc; best = u; }
    }
    return best;
  }

  /* ============================ 유닛 ============================ */
  function spawnPoint(team, index, total) {
    var R = Arena.R;
    var baseZ = team === 'ally' ? -R * 0.62 : R * 0.62;
    var cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(total))));
    var row = Math.floor(index / cols);
    var col = index % cols;
    var spreadX = (cols - 1) * 2.0;
    var x = -spreadX / 2 + col * 2.0;
    var z = baseZ + (team === 'ally' ? -row * 1.7 : row * 1.7);
    x += rnd(-0.35, 0.35);
    z += rnd(-0.25, 0.25);
    var lim = R - 1.6;
    return { x: clamp(x, -lim, lim), z: clamp(z, -lim, lim) };
  }

  function createUnit(team, clsKey, x, z, isPlayer) {
    var cls = CLASSES[clsKey] || CLASSES.soldier;
    var mesh = Arena.buildKnight(clsKey, team);
    scene.add(mesh.root);
    var u = {
      id: nextId++, team: team, cls: cls, clsKey: clsKey, isPlayer: !!isPlayer,
      x: x, z: z, yaw: team === 'ally' ? Math.PI : 0,
      hp: cls.hp, maxHp: cls.hp, dead: false, deadT: 0, respawnAt: 3,
      atkTimer: 0, swing: 0, swingKind: 'basic', walkPhase: Math.random() * 6,
      moving: false, target: null, think: 0, stun: 0, slowUntil: 0, slowAmt: 0,
      buffs: [], triggers: [], dash: null, flashT: 0, netRemote: false, netTarget: null,
      blockT: 0, blockCd: 0,
      skills: cls.skills.map(function (s) { return { def: s, left: 0 }; }),
      kills: 0, mesh: mesh, radius: 0.5, speedMul: 1
    };
    mesh.root.position.set(x, 0, z);
    mesh.root.rotation.y = u.yaw + Math.PI;
    units.push(u);
    return u;
  }

  function disposeUnits() {
    for (var i = 0; i < units.length; i++) if (units[i].mesh) scene.remove(units[i].mesh.root);
    units.length = 0;
    for (var j = 0; j < projectiles.length; j++) if (projectiles[j].mesh) scene.remove(projectiles[j].mesh);
    projectiles.length = 0;
    player = null; targetUnit = null;
  }

  function moveUnit(u, dx, dz, dt) {
    if (u.stun > 0) { u.moving = false; return; }
    var len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.001) { u.moving = false; return; }
    dx /= len; dz /= len;
    var sp = u.cls.speed * u.speedMul;
    if (u.slowUntil > 0) sp *= (1 - u.slowAmt);
    u.x += dx * sp * dt;
    u.z += dz * sp * dt;
    u.moving = true;
    var lim = Arena.R - 0.9;
    var r = Math.sqrt(u.x * u.x + u.z * u.z);
    if (r > lim) { u.x = u.x / r * lim; u.z = u.z / r * lim; }
    if (!u.isPlayer && !u.netRemote) u.yaw = Math.atan2(-dx, -dz);
  }

  function separate() {
    var lim = Arena.R - 0.9;
    for (var i = 0; i < units.length; i++) {
      var a = units[i];
      if (a.dead) continue;
      for (var j = i + 1; j < units.length; j++) {
        var b = units[j];
        if (b.dead) continue;
        var dx = b.x - a.x, dz = b.z - a.z;
        var d2 = dx * dx + dz * dz;
        var minD = (a.radius + b.radius) * 1.02;
        if (d2 < minD * minD && d2 > 0.0001) {
          var d = Math.sqrt(d2);
          var push = (minD - d) / d * 0.5;
          var ax = dx * push, az = dz * push;
          a.x -= ax; a.z -= az;
          b.x += ax; b.z += az;
          var ra = Math.sqrt(a.x * a.x + a.z * a.z);
          if (ra > lim) { a.x = a.x / ra * lim; a.z = a.z / ra * lim; }
          var rb = Math.sqrt(b.x * b.x + b.z * b.z);
          if (rb > lim) { b.x = b.x / rb * lim; b.z = b.z / rb * lim; }
        }
      }
    }
  }

  /* ============================ 전투 ============================ */
  function armorOf(u) {
    var a = u.cls.armor || 0;
    for (var i = 0; i < u.buffs.length; i++) if (u.buffs[i].type === 'armor') a = Math.max(a, u.buffs[i].value);
    return Math.min(0.78, a);
  }

  function applyDamage(src, tgt, dmg, opt) {
    if (!tgt || tgt.dead || dmg <= 0) return 0;
    opt = opt || {};

    // 검 막기 — 근접/투사체를 100% 반사
    if (tgt.blockT > 0 && !opt.aoe && !opt.reflected) {
      var back = Math.round(dmg);
      Arena.flash(tgt.x, 1.55, tgt.z, 0xffe0a0, 2.3);
      Arena.hitSparks(tgt.x, 1.5, tgt.z, 0xffe6b0);
      popup(tgt.x, 2.5, tgt.z, '막음', 'crit');
      if (src && src !== tgt) {
        src.hp -= back;
        popup(src.x, 2.2, src.z, back, 'crit');
        Arena.hitSparks(src.x, 1.5, src.z, 0xffc85a);
        if (src.hp <= 0) { src.hp = 0; killUnit(src, tgt); }
      }
      if (tgt.isPlayer) { shake = Math.max(shake, 0.12); hitMark(); }
      if (mode === 'online' && tgt.isPlayer) netSend({ t: 'hit', dmg: back, reflected: true });
      return 0;
    }

    var mult = 1 - armorOf(tgt);
    if (tgt.cls.shield && !opt.aoe) {
      var toSrc = Math.atan2(-(src.x - tgt.x), -(src.z - tgt.z));
      if (Math.abs(angDiff(toSrc, tgt.yaw)) < 1.1) mult *= 0.7;
    }
    var real = Math.max(1, Math.round(dmg * mult));
    tgt.hp -= real;
    tgt.flashT = 0.18;
    if (tgt.hp < 0) tgt.hp = 0;

    Arena.hitSparks(tgt.x, 1.55, tgt.z, src && src.team === 'ally' ? 0xffd9a0 : 0xff9a8a);
    popup(tgt.x + rnd(-0.2, 0.2), 2.2, tgt.z, real, opt.crit ? 'crit' : (tgt.isPlayer ? 'hurt' : ''));

    if (src && src.isPlayer) {
      hitMark();
      shake = Math.max(shake, 0.07);
      hitStop = Math.max(hitStop, 0.03);
    }
    if (tgt.isPlayer) shake = Math.max(shake, 0.16);
    if (mode === 'online' && tgt.netRemote) netSend({ t: 'hit', dmg: real });

    if (src && src.buffs) {
      for (var i = 0; i < src.buffs.length; i++) {
        if (src.buffs[i].type === 'lifesteal') heal(src, real * src.buffs[i].value);
      }
    }
    if (tgt.hp <= 0) killUnit(tgt, src);
    return real;
  }

  function heal(u, amount) {
    if (!u || u.dead) return;
    var a = Math.round(amount);
    u.hp = Math.min(u.maxHp, u.hp + a);
    popup(u.x, 2.3, u.z, '+' + a, 'heal');
  }

  function killUnit(tgt, src) {
    if (!tgt || tgt.dead) return;
    tgt.dead = true;
    tgt.deadT = 0;
    tgt.respawnAt = winCond === 'wipe' ? 999 : (tgt.team === 'ally' ? 2.8 : 3.4);
    if (CFG && CFG.ally === 1 && CFG.enemy === 1) tgt.respawnAt = 2.4;
    tgt.moving = false;
    tgt.buffs.length = 0;
    tgt.triggers.length = 0;
    tgt.dash = null;
    tgt.blockT = 0;
    Arena.hitSparks(tgt.x, 1.2, tgt.z, 0xffc48a);
    Arena.ring(tgt.x, 0.06, tgt.z, 3.2, tgt.team === 'ally' ? 0x6fb6ff : 0xff7a62);

    var scorer = src ? src.team : (tgt.team === 'ally' ? 'enemy' : 'ally');
    if (mode === 'online' && tgt.netRemote) {
      // 점수는 상대가 보내는 ko 메시지로만 반영
      if (src && src.isPlayer) banner('KILL', '#ffe6b0');
    } else if (scorer !== tgt.team) {
      scores[scorer]++;
      if (src) src.kills++;
      if (src && src.isPlayer) banner('KILL', '#ffe6b0');
      if (tgt.isPlayer) banner('쓰러졌다', '#ffb0a6');
      if (mode === 'online' && tgt.isPlayer) netSend({ t: 'ko', victim: tgt.team });
      checkWin();
    }
    if (tgt.isPlayer) setFirstPerson(false);
  }

  function respawn(u) {
    var total = 0;
    for (var i = 0; i < units.length; i++) if (units[i].team === u.team) total++;
    var idx = 0;
    for (var k = 0; k < units.length; k++) { if (units[k] === u) break; if (units[k].team === u.team) idx++; }
    var sp = spawnPoint(u.team, idx, total);
    u.x = sp.x; u.z = sp.z;
    u.hp = u.maxHp; u.dead = false; u.deadT = 0;
    u.stun = 0; u.slowUntil = 0; u.atkTimer = 0; u.blockCd = 0; u.blockT = 0;
    u.mesh.root.rotation.z = 0;
    u.mesh.root.position.set(u.x, 0, u.z);
    u.mesh.root.visible = true;
    u.mesh.body.rotation.x = 0;
    u.mesh.body.position.y = 0;
    u.yaw = u.team === 'ally' ? Math.PI : 0;
    for (var s = 0; s < u.skills.length; s++) u.skills[s].left = 0;
    if (u.isPlayer) {
      yaw = u.yaw;
      setFirstPerson(true);
      Arena.flash(u.x, 1.0, u.z, 0x9ecbff, 3);
    }
  }

  function inArc(src, tgt, dir, range, halfAngle) {
    var dx = tgt.x - src.x, dz = tgt.z - src.z;
    var d = Math.sqrt(dx * dx + dz * dz);
    if (d > range + tgt.radius) return false;
    if (d < 0.001) return true;
    var dot = (dx * dir.x + dz * dir.z) / d;
    return dot > Math.cos(halfAngle);
  }

  function meleeSwing(u, dmgMul, range, arc) {
    var d = dirOf(u.yaw);
    var hits = 0;
    for (var i = 0; i < units.length; i++) {
      var t = units[i];
      if (t.team === u.team || t.dead) continue;
      if (inArc(u, t, d, range || u.cls.range, (arc || u.cls.arc) * 0.62)) {
        applyDamage(u, t, u.cls.dmg * (dmgMul || 1), { crit: hits === 0 && Math.random() < 0.12 });
        hits++;
        if (hits >= 3) break;
      }
    }
    return hits;
  }

  function startAttack(u) {
    if (!u || u.dead || u.stun > 0 || u.atkTimer > 0) return false;
    if (u.blockT > 0) { u.blockT = 0; u.blockCd = BLOCK_CD; }
    var spd = 1;
    for (var i = 0; i < u.buffs.length; i++) if (u.buffs[i].type === 'atkspeed') spd *= u.buffs[i].value;
    u.atkTimer = u.cls.atkCd / spd;
    u.swing = 0.0001;
    u.swingKind = u.cls.kind === 'ranged' ? 'cast' : 'basic';
    if (u.isPlayer) shake = Math.max(shake, 0.02);
    if (u.cls.kind === 'ranged') {
      u.triggers.push({
        t: 0.16, fn: function () { castProjectile(u, { dmg: u.cls.dmg, speed: 38, color: 0xffb066, projKind: 'fire' }); }
      });
    } else {
      u.triggers.push({ t: 0.13, fn: function () { meleeSwing(u, 1); } });
    }
    return true;
  }

  function castProjectile(u, opt) {
    var d = dirOf(u.yaw);
    var mesh = Arena.makeProjectile(opt.projKind || 'wave', opt.color);
    var y = u.isPlayer ? 1.5 : 1.35;
    mesh.position.set(u.x + d.x * 0.8, y, u.z + d.z * 0.8);
    scene.add(mesh);
    projectiles.push({
      mesh: mesh, x: u.x + d.x * 0.8, y: y, z: u.z + d.z * 0.8,
      vx: d.x * opt.speed, vz: d.z * opt.speed, vy: u.isPlayer ? -Math.tan(pitch) * opt.speed : 0,
      team: u.team, src: u, dmg: opt.dmg, aoe: opt.aoe || 0, life: 2.6,
      radius: opt.big ? 0.55 : 0.35, kind: opt.projKind || 'wave'
    });
  }

  function explode(p) {
    if (p.aoe && p.aoe > 0) {
      Arena.ring(p.x, 0.07, p.z, p.aoe * 2.2, p.kind === 'ice' ? 0x7fdcff : 0xffa24a);
      Arena.dustPuff(p.x, p.z, p.kind === 'ice' ? 0xbae9ff : 0xffb066);
      for (var i = 0; i < units.length; i++) {
        var u = units[i];
        if (u.team === p.team || u.dead) continue;
        var d = Math.sqrt((u.x - p.x) * (u.x - p.x) + (u.z - p.z) * (u.z - p.z));
        if (d < p.aoe) applyDamage(p.src, u, p.dmg * (1 - 0.3 * d / p.aoe), { aoe: true });
      }
    }
    Arena.flash(p.x, p.y, p.z, p.kind === 'ice' ? 0x9ce6ff : 0xffc98a, p.aoe ? 2.6 : 1.2);
    if (p.src && p.src.isPlayer) shake = Math.max(shake, 0.06);
  }

  function updateProjectiles(dt) {
    for (var i = projectiles.length - 1; i >= 0; i--) {
      var p = projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.kind === 'wave') p.mesh.rotation.y = Math.atan2(-p.vx, -p.vz);
      else p.mesh.rotation.y += dt * 8;
      Arena.emit(p.x, p.y, p.z, 1, p.kind === 'ice' ? 0x8fe0ff : 0xffa04a, 1.2, 0.26, 1, 0.4);

      var hit = null;
      for (var j = 0; j < units.length; j++) {
        var tu = units[j];
        if (tu.team === p.team || tu.dead) continue;
        var dx = tu.x - p.x, dz = tu.z - p.z;
        var rr = p.radius + tu.radius;
        if (dx * dx + dz * dz < rr * rr && p.y < 2.6) { hit = tu; break; }
      }
      var out = p.life <= 0 || Math.abs(p.x) > Arena.R + 1 || Math.abs(p.z) > Arena.R + 1 || p.y < 0.1;
      if (hit || out) {
        if (hit && !p.aoe) {
          // 검 막기 판정 포함
          applyDamage(p.src, hit, p.dmg, {});
        }
        if (p.aoe) explode(p);
        else if (hit) Arena.flash(p.x, p.y, p.z, p.kind === 'ice' ? 0x9ce6ff : 0xffc98a, 1.2);
        scene.remove(p.mesh);
        projectiles.splice(i, 1);
      }
    }
  }

  function useSkill(u, idx) {
    if (!u || u.dead || u.stun > 0) return false;
    var sk = u.skills[idx];
    if (!sk || sk.left > 0) return false;
    if (u.blockT > 0) { u.blockT = 0; u.blockCd = BLOCK_CD; }
    var def = sk.def;
    sk.left = def.cd;
    u.swing = 0.0001;
    u.swingKind = 'skill';
    var d = dirOf(u.yaw);

    if (def.kind === 'dash' || def.kind === 'bash') {
      var dist = def.dist;
      var ex = u.x + d.x * dist, ez = u.z + d.z * dist;
      var lim = Arena.R - 0.9;
      var r = Math.sqrt(ex * ex + ez * ez);
      if (r > lim) { ex = ex / r * lim; ez = ez / r * lim; }
      var sx = u.x, sz = u.z;
      u.dash = { t: 0, dur: 0.18, sx: sx, sz: sz, ex: ex, ez: ez };
      Arena.dustPuff(sx, sz, u.team === 'ally' ? 0xa9d4ff : 0xffb0a0);
      for (var i = 0; i < units.length; i++) {
        var t = units[i];
        if (t.team === u.team || t.dead) continue;
        var dx = t.x - sx, dz = t.z - sz;
        var along = dx * d.x + dz * d.z;
        var perp = Math.abs(dx * -d.z + dz * d.x);
        if (along > -1 && along < dist + 1.2 && perp < (def.radius || 2)) {
          applyDamage(u, t, def.dmg, { crit: true });
          if (def.stun) t.stun = Math.max(t.stun, def.stun);
          Arena.slash(t.x, 1.2, t.z, u.yaw, 2.4, def.color, 0.3);
        }
      }
      Arena.slash(u.x, 1.1, u.z, u.yaw, 3.2, def.color, 0.32);
      if (def.kind === 'bash') Arena.ring(sx, 0.06, sz, 3.4, def.color);

    } else if (def.kind === 'nova') {
      Arena.ring(u.x, 0.06, u.z, def.radius * 2.1, def.color);
      Arena.slash(u.x, 0.9, u.z, u.yaw, def.radius, def.color, 0.36);
      Arena.emit(u.x, 0.6, u.z, 26, def.color, 8, 0.5, 1, 0.7);
      for (var k = 0; k < units.length; k++) {
        var tu = units[k];
        if (tu.team === u.team || tu.dead) continue;
        var dd = Math.sqrt((tu.x - u.x) * (tu.x - u.x) + (tu.z - u.z) * (tu.z - u.z));
        if (dd < def.radius) {
          applyDamage(u, tu, def.dmg, { aoe: true });
          if (def.knock) {
            var nx = (tu.x - u.x) / (dd || 1), nz = (tu.z - u.z) / (dd || 1);
            tu.x += nx * def.knock * 0.12; tu.z += nz * def.knock * 0.12;
          }
          if (def.slow) { tu.slowUntil = def.slowDur; tu.slowAmt = def.slow; }
        }
      }
      if (def.slow) Arena.emit(u.x, 1.0, u.z, 30, 0x9ce6ff, 6, 0.7, 1, 0.3);
      if (u.isPlayer) shake = Math.max(shake, 0.22);

    } else if (def.kind === 'arc') {
      Arena.slash(u.x, 1.1, u.z, u.yaw, def.radius || 3.6, def.color, 0.4);
      var half = (def.angle || 1.6) * 0.5;
      for (var m = 0; m < units.length; m++) {
        var au = units[m];
        if (au.team === u.team || au.dead) continue;
        if (inArc(u, au, d, def.radius || 3.6, half)) {
          applyDamage(u, au, def.dmg, { crit: true });
          if (def.knock) { au.x += d.x * 0.8; au.z += d.z * 0.8; }
        }
      }
      if (u.isPlayer) shake = Math.max(shake, 0.2);

    } else if (def.kind === 'proj') {
      castProjectile(u, {
        dmg: def.dmg, speed: def.speed, aoe: def.aoe || 0, color: def.color,
        projKind: u.cls.key === 'mage' ? (def.big ? 'fire' : 'ice') : (def.key === 'shadow' ? 'ice' : 'wave'),
        big: def.big
      });

    } else if (def.kind === 'multi') {
      var hitsN = def.hits || 4;
      for (var h = 0; h < hitsN; h++) {
        (function (n) {
          u.triggers.push({
            t: 0.09 + n * 0.11, fn: function () {
              if (u.dead) return;
              Arena.slash(u.x, 1.05, u.z, u.yaw + (n % 2 ? 0.4 : -0.4), def.radius || 2.8, def.color, 0.22);
              for (var q = 0; q < units.length; q++) {
                var mu = units[q];
                if (mu.team === u.team || mu.dead) continue;
                if (inArc(u, mu, d, def.radius || 2.8, 1.1)) applyDamage(u, mu, def.dmg, {});
              }
            }
          });
        })(h);
      }

    } else if (def.kind === 'buff') {
      if (def.armor) u.buffs.push({ type: 'armor', value: def.armor, t: def.dur });
      if (def.atkSpeed) u.buffs.push({ type: 'atkspeed', value: def.atkSpeed, t: def.dur });
      if (def.lifesteal) u.buffs.push({ type: 'lifesteal', value: def.lifesteal, t: def.dur });
      if (def.heal) heal(u, def.heal);
      Arena.ring(u.x, 0.06, u.z, 3.6, def.color);
      Arena.emit(u.x, 1.2, u.z, 24, def.color, 3, 0.8, 1, 0.8);
      if (u.isPlayer) toast(def.name, 900);

    } else if (def.kind === 'chain') {
      var cands = [];
      for (var c = 0; c < units.length; c++) {
        var cu = units[c];
        if (cu.team === u.team || cu.dead) continue;
        var cd2 = Math.sqrt((cu.x - u.x) * (cu.x - u.x) + (cu.z - u.z) * (cu.z - u.z));
        if (cd2 < def.range) cands.push({ u: cu, d: cd2 });
      }
      cands.sort(function (a, b) { return a.d - b.d; });
      cands = cands.slice(0, def.targets || 3);
      var prev = { x: u.x, y: 1.5, z: u.z };
      for (var t2 = 0; t2 < cands.length; t2++) {
        var vic = cands[t2].u;
        Arena.beam(prev.x, prev.y, prev.z, vic.x, 1.4, vic.z, def.color);
        Arena.hitSparks(vic.x, 1.5, vic.z, def.color);
        applyDamage(u, vic, def.dmg, {});
        prev = { x: vic.x, y: 1.4, z: vic.z };
      }
      if (u.isPlayer) shake = Math.max(shake, 0.12);
    }
    if (u.isPlayer && def.kind !== 'buff') shake = Math.max(shake, 0.08);
    return true;
  }

  function startBlock(u) {
    if (!u || u.dead || u.blockCd > 0 || u.blockT > 0) return false;
    u.blockT = BLOCK_DUR;
    Arena.flash(u.x, 1.4, u.z, 0xffe0a0, 1.5);
    return true;
  }

  /* ============================ AI ============================ */
  function aiUpdate(u, dt) {
    u.think -= dt;
    if (!u.target || u.target.dead || u.think <= 0) {
      u.think = 0.6 + Math.random() * 0.6;
      var best = null, bd = 1e9;
      for (var i = 0; i < units.length; i++) {
        var e = units[i];
        if (e.team === u.team || e.dead) continue;
        var d = Math.sqrt((e.x - u.x) * (e.x - u.x) + (e.z - u.z) * (e.z - u.z));
        if (e.isPlayer) d *= 0.85;
        if (d < bd) { bd = d; best = e; }
      }
      u.target = best;
    }
    var t = u.target;
    if (!t) { u.moving = false; return; }

    var dx = t.x - u.x, dz = t.z - u.z;
    var dd = Math.sqrt(dx * dx + dz * dz) || 0.001;
    u.yaw = Math.atan2(-dx, -dz);

    var range = u.cls.range;
    var lowHp = u.hp / u.maxHp < 0.28;
    var mx = 0, mz = 0;

    if (u.cls.key === 'mage') {
      if (dd > range * 0.9) { mx = dx / dd; mz = dz / dd; }
      else if (dd < range * 0.55) { mx = -dx / dd; mz = -dz / dd; }
      else { mx = -dz / dd * 0.7; mz = dx / dd * 0.7; }
    } else if (lowHp && Math.random() < 0.4) {
      mx = -dx / dd; mz = -dz / dd;
    } else if (dd > range * 0.82) {
      mx = dx / dd; mz = dz / dd;
    } else if (dd < range * 0.45) {
      mx = -dx / dd * 0.5; mz = -dz / dd * 0.5;
    } else {
      mx = -dz / dd * 0.8; mz = dx / dd * 0.8;
    }

    moveUnit(u, mx, mz, dt);

    if (dd <= range + 0.5 && u.atkTimer <= 0) startAttack(u);

    if (u.stun <= 0 && Math.random() < dt * 1.6) {
      for (var s = 0; s < u.skills.length; s++) {
        var sk = u.skills[s];
        if (sk.left > 0) continue;
        var def = sk.def;
        var use = false;
        if (def.kind === 'dash' || def.kind === 'bash') use = dd > 3.2 && dd < (def.dist + 3);
        else if (def.kind === 'nova' || def.kind === 'arc') use = dd < (def.radius - 0.3);
        else if (def.kind === 'proj') use = dd > 4 && dd < 20;
        else if (def.kind === 'multi') use = dd < 2.8;
        else if (def.kind === 'buff') use = lowHp || (dd < 4 && Math.random() < 0.4);
        else if (def.kind === 'chain') use = dd < def.range && Math.random() < 0.6;
        if (use) { useSkill(u, s); break; }
      }
    }
  }

  /* ============================ 플레이어 ============================ */
  function playerUpdate(u, dt) {
    if (u.dead) { u.moving = false; return; }
    u.yaw = yaw;
    var jx = stick.x, jy = stick.y;
    var kx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
    var kz = (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0);
    var ix = clamp(jx + kx, -1, 1);
    var iy = clamp(jy - kz, -1, 1);
    var mag = Math.sqrt(ix * ix + iy * iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    var f = dirOf(yaw);
    var rx = -f.z, rz = f.x;
    var mx = f.x * (-iy) + rx * ix;
    var mz = f.z * (-iy) + rz * ix;
    if (u.dash) { u.moving = true; return; }
    moveUnit(u, mx, mz, dt);
  }

  /* ============================ 유닛 갱신 ============================ */
  function updateUnit(u, dt) {
    if (u.atkTimer > 0) u.atkTimer -= dt;
    if (u.stun > 0) u.stun -= dt;
    if (u.slowUntil > 0) u.slowUntil -= dt;
    if (u.flashT > 0) u.flashT -= dt;
    if (u.blockT > 0) {
      u.blockT -= dt;
      if (u.blockT <= 0) { u.blockT = 0; u.blockCd = BLOCK_CD; }
    } else if (u.blockCd > 0) {
      u.blockCd -= dt;
    }

    for (var b = u.buffs.length - 1; b >= 0; b--) {
      u.buffs[b].t -= dt;
      if (u.buffs[b].t <= 0) u.buffs.splice(b, 1);
    }
    for (var s = 0; s < u.skills.length; s++) if (u.skills[s].left > 0) u.skills[s].left -= dt;

    for (var t = u.triggers.length - 1; t >= 0; t--) {
      u.triggers[t].t -= dt;
      if (u.triggers[t].t <= 0) {
        var fn = u.triggers[t].fn;
        u.triggers.splice(t, 1);
        if (!u.dead) fn();
      }
    }

    if (u.dead) {
      u.deadT += dt;
      var fall = Math.min(1, u.deadT * 2.2);
      u.mesh.root.rotation.z = -fall * 1.45;
      u.mesh.root.position.y = -fall * 0.55;
      if (u.deadT > u.respawnAt && winCond !== 'wipe' && !u.netRemote) respawn(u);
      return;
    }

    if (u.dash) {
      u.dash.t += dt;
      var k = Math.min(1, u.dash.t / u.dash.dur);
      var ease = 1 - Math.pow(1 - k, 3);
      u.x = lerp(u.dash.sx, u.dash.ex, ease);
      u.z = lerp(u.dash.sz, u.dash.ez, ease);
      Arena.emit(u.x, 0.4, u.z, 2, u.team === 'ally' ? 0x9ecbff : 0xffa79a, 1.6, 0.3, 1, 0.6);
      if (k >= 1) u.dash = null;
    } else if (u.isPlayer) {
      playerUpdate(u, dt);
    } else if (u.netRemote) {
      if (u.netTarget) {
        u.x = damp(u.x, u.netTarget.x, 16, dt);
        u.z = damp(u.z, u.netTarget.z, 16, dt);
        u.yaw = u.netTarget.yaw;
      }
    } else {
      aiUpdate(u, dt);
    }

    var m = u.mesh;
    m.root.position.x = u.x;
    m.root.position.z = u.z;
    m.root.rotation.y = u.yaw + Math.PI;

    var mv = u.moving && !u.dash ? 1 : 0;
    u.walkPhase += dt * (mv ? 9 : 2.4);
    if (mv) {
      m.legL.rotation.x = Math.sin(u.walkPhase) * 0.62;
      m.legR.rotation.x = -Math.sin(u.walkPhase) * 0.62;
      m.body.position.y = Math.abs(Math.sin(u.walkPhase)) * 0.055;
    } else {
      m.legL.rotation.x = damp(m.legL.rotation.x, 0, 10, dt);
      m.legR.rotation.x = damp(m.legR.rotation.x, 0, 10, dt);
      m.body.position.y = Math.sin(clockNow * 2 + u.id) * 0.012;
    }

    if (u.swing > 0) {
      u.swing += dt * (u.swingKind === 'basic' ? 4.6 : 3.4);
      var p = Math.min(1, u.swing);
      var ang = Math.sin(p * Math.PI);
      if (u.swingKind === 'cast') {
        m.armR.rotation.x = -ang * 1.3;
        m.armR.rotation.z = -ang * 0.3;
      } else if (u.swingKind === 'skill') {
        m.armR.rotation.x = -ang * 2.1;
        m.armR.rotation.z = ang * 0.5;
        m.body.rotation.y = ang * 0.5;
      } else {
        m.armR.rotation.x = -ang * 2.35;
        m.armR.rotation.z = ang * 0.28;
        m.body.rotation.y = -ang * 0.42;
      }
      if (p >= 1) {
        u.swing = 0;
        m.armR.rotation.set(0, 0, 0);
        m.body.rotation.y = 0;
      }
    } else if (u.blockT > 0) {
      m.armR.rotation.x = damp(m.armR.rotation.x, -1.5, 14, dt);
      m.body.rotation.y = damp(m.body.rotation.y, 0.2, 12, dt);
    } else {
      m.armR.rotation.x = damp(m.armR.rotation.x, mv ? Math.sin(u.walkPhase) * 0.22 : -0.08, 8, dt);
      m.armR.rotation.z = damp(m.armR.rotation.z, 0, 8, dt);
      m.body.rotation.y = damp(m.body.rotation.y, 0, 8, dt);
    }

    // 그림자 캐스터를 근거리로 제한 (모바일 성능)
    u.shadowTick = (u.shadowTick || 0) - dt;
    if (u.shadowTick <= 0) {
      u.shadowTick = 0.45;
      var camRef = camera ? camera.position : null;
      var sdx = camRef ? u.x - camRef.x : 0, sdz = camRef ? u.z - camRef.z : 0;
      var near = u.isPlayer || (sdx * sdx + sdz * sdz) < 340;
      if (u.castOn !== near) {
        u.castOn = near;
        u.mesh.root.traverse(function (o) { if (o.isMesh) o.castShadow = near; });
      }
    }

    // 1인칭에서 코앞의 다른 유닛은 잠시 숨김
    if (!u.isPlayer) {
      if (firstPerson && state !== 'menu' && camera && player) {
        var cdx = u.x - camera.position.x, cdz = u.z - camera.position.z;
        var cd2 = cdx * cdx + cdz * cdz;
        u.mesh.root.visible = u.team === player.team ? cd2 > 10.5 : cd2 > 1.1;
      } else {
        u.mesh.root.visible = true;
      }
    }

    if (u.flashT > 0) {
      var fl = u.flashT / 0.18;
      u.mesh.mats.armor.emissive.setRGB(fl * 0.55, fl * 0.1, fl * 0.05);
    } else if (u.mesh.mats.armor.emissive.r > 0.001) {
      u.mesh.mats.armor.emissive.setRGB(0, 0, 0);
    }
  }

  /* ============================ 카메라 ============================ */
  function updateCamera(dt) {
    if (state === 'menu' || !player) {
      var t = clockNow * 0.1;
      camera.position.set(Math.sin(t) * 16, 8 + Math.sin(t * 0.7) * 1.2, Math.cos(t) * 16);
      camera.lookAt(0, 1.5, 0);
      if (vm) vm.root.visible = false;
      return;
    }
    var p = player;
    var f = dirOf(yaw);
    shake = Math.max(0, shake - dt * 1.1);
    var sh = shake * shake * 9;
    var shx = (Math.random() - 0.5) * sh, shy = (Math.random() - 0.5) * sh;

    if (firstPerson && !p.dead) {
      var bob = p.moving ? Math.sin(p.walkPhase) * 0.035 : 0;
      camera.position.set(p.x + shx * 0.2, 1.66 + bob + shy * 0.2, p.z);
      camera.rotation.set(pitch + shy * 0.5, yaw + shx * 0.5, 0);
    } else {
      var el = clamp(0.55 - pitch * 0.8, 0.08, 1.15);
      var dist = 8.2;
      var tx = p.x + Math.sin(yaw) * Math.cos(el) * dist + shx * 0.4;
      var tz = p.z + Math.cos(yaw) * Math.cos(el) * dist + shy * 0.4;
      var ty = 1.2 + Math.sin(el) * dist + (p.dead ? 1.8 : 0);
      if (!camPos) camPos = new THREE.Vector3(tx, ty, tz);
      camPos.x = damp(camPos.x, tx, 16, dt);
      camPos.y = damp(camPos.y, ty, 16, dt);
      camPos.z = damp(camPos.z, tz, 16, dt);
      camera.position.copy(camPos);
      camera.lookAt(p.x + f.x * 3.2, 1.35 + Math.sin(pitch) * 3, p.z + f.z * 3.2);
    }

    if (vm) {
      var show = firstPerson && !p.dead;
      vm.root.visible = show;
      if (show) {
        var sw = p.swing > 0 ? Math.sin(Math.min(1, p.swing) * Math.PI) : 0;
        var blk = p.blockT > 0 ? 1 : 0;
        var sway = p.moving ? Math.sin(p.walkPhase) * 0.02 : Math.sin(clockNow * 1.6) * 0.008;
        var aspK = camera.aspect ? Math.min(1.35, Math.max(0.9, camera.aspect / 1.75)) : 1;
        vm.root.position.set(vm.base.pos.x * aspK + sway - blk * 0.12, vm.base.pos.y + Math.abs(sway) * 0.6 - sw * 0.09 + blk * 0.1, vm.base.pos.z + sw * 0.16);
        vm.root.rotation.set(vm.base.rot.x - sw * 0.75 + blk * 0.55, vm.base.rot.y + sw * 0.35 - blk * 0.25, vm.base.rot.z + sw * 0.4);
        vm.weapon.rotation.x = -0.35 + sw * 1.1 + blk * 0.95;
        if (vm.guard) {
          vm.guard.visible = blk > 0;
          if (blk) {
            vm.guard.material.opacity = 0.35 + Math.sin(clockNow * 22) * 0.12;
            vm.guard.rotation.z = Math.sin(clockNow * 3) * 0.05;
          }
        }
      } else if (vm.guard) {
        vm.guard.visible = false;
      }
    }
  }

  /* ============================ 매치 ============================ */
  function startMatch(cfg) {
    disposeUnits();
    CFG = cfg;
    mode = cfg.mode || 'ai';
    selectedClass = cfg.myClass || selectedClass;
    goal = cfg.goal || 3;
    winCond = cfg.winCond || 'kills';
    timeLeft = cfg.time || 180;
    scores.ally = 0; scores.enemy = 0;
    state = 'countdown';
    firstPerson = true;
    yaw = 0; pitch = 0; camPos = null; shake = 0;
    countdownT = 3.0; loop._lastN = 0;
    matchTime = 0;

    var playerTeam = cfg.playerTeam || 'ally';
    var peerTeam = cfg.peerTeam || (playerTeam === 'ally' ? 'enemy' : 'ally');
    var ai = cfg.ai || 0;
    var lock = !!cfg.lockClass;

    var rosters = { ally: [], enemy: [] };
    rosters[playerTeam].push({ kind: 'player', cls: lock ? 'soldier' : (cfg.myClass || 'soldier') });
    if (mode === 'online' && cfg.hasPeer) {
      rosters[peerTeam].push({ kind: 'peer', cls: lock ? 'soldier' : (cfg.peerClass || 'soldier') });
    }
    var targets = {
      ally: Math.max(cfg.allyTotal || 1, rosters.ally.length + ai),
      enemy: Math.max(cfg.enemyTotal || 1, rosters.enemy.length + ai)
    };
    ['ally', 'enemy'].forEach(function (team) {
      while (rosters[team].length < targets[team]) {
        rosters[team].push({ kind: 'ai', cls: lock ? 'soldier' : randomClass() });
      }
    });

    ['ally', 'enemy'].forEach(function (team) {
      var arr = rosters[team];
      for (var i = 0; i < arr.length; i++) {
        var sp = spawnPoint(team, i, arr.length);
        var u = createUnit(team, arr[i].cls, sp.x, sp.z, arr[i].kind === 'player');
        if (arr[i].kind === 'peer') u.netRemote = true;
        if (arr[i].kind === 'player') player = u;
      }
    });

    player.yaw = playerTeam === 'ally' ? Math.PI : 0;
    yaw = player.yaw;
    player.mesh.root.visible = false;

    var mineTeam = playerTeam;
    hudEls.allyCount.textContent = mineTeam === 'ally' ? rosters.ally.length : rosters.enemy.length;
    hudEls.enemyCount.textContent = mineTeam === 'ally' ? rosters.enemy.length : rosters.ally.length;
    hudEls.goalKills.textContent = winCond === 'wipe' ? '전멸' : goal;

    buildViewmodel(player.clsKey);
    setupSkillButtons();
    hudEls.myClassName.textContent = player.cls.name;
    hudEls.myHpMax.textContent = player.maxHp;

    hudEls.hud.classList.add('on');
    hudEls.reticle.classList.add('on');
    hudEls.menu.classList.remove('on');
    hudEls.lobby.classList.remove('on');
    hudEls.result.classList.remove('on');
    if (hudEls.lobby) hudEls.lobby.classList.remove('on');
    updateViewBtn();

    var title = winCond === 'wipe' ? '전멸전' : (rosters.ally.length + ' : ' + rosters.enemy.length);
    banner(title, '#dbe9ff');
    countNumber('3');
  }

  function beginFight() {
    state = 'fight';
    banner('FIGHT', '#ffe6b0');
    if (mode === 'online') netSend({ t: 'fight' });
  }

  function checkWin() {
    if (state === 'over') return;
    if (winCond === 'wipe') {
      var a = 0, e = 0;
      for (var i = 0; i < units.length; i++) {
        if (units[i].dead) continue;
        if (units[i].team === 'ally') a++; else e++;
      }
      if (a === 0 || e === 0) endMatch(a > 0 ? 'ally' : 'enemy');
      return;
    }
    if (scores.ally >= goal || scores.enemy >= goal) endMatch(scores.ally > scores.enemy ? 'ally' : 'enemy');
  }

  function endMatch(winner) {
    if (state === 'over') return;
    state = 'over';
    hudEls.result.classList.add('on');
    var win = winner === 'ally';
    hudEls.resultTitle.textContent = win ? '승리' : '패배';
    hudEls.resultTitle.classList.toggle('lose', !win);
    hudEls.resultScore.textContent = scores.ally + ' : ' + scores.enemy;
    hudEls.resultDesc.textContent = win ? (winCond === 'wipe' ? '적군을 전멸시켰어요' : '목표 킬을 먼저 채웠어요') : '다시 도전해 보세요';
    hudEls.reticle.classList.remove('on');
    if (mode === 'online') netSend({ t: 'end', w: winner });
  }

  function exitMatch() {
    state = 'menu';
    hudEls.hud.classList.remove('on');
    hudEls.result.classList.remove('on');
    hudEls.menu.classList.add('on');
    hudEls.reticle.classList.remove('on');
    disposeUnits();
    camPos = null;
    if (vm) vm.root.visible = false;
    if (mode === 'online') netClose();
  }

  /* ============================ 뷰모델 ============================ */
  function buildViewmodel(clsKey) {
    if (vm) {
      if (vm.root && vm.root.parent) vmScene.remove(vm.root);
      if (vm.guard && vm.guard.parent) vmScene.remove(vm.guard);
    }
    vm = Arena.buildViewmodel(clsKey, 'ally');
    vmScene.add(vm.root);
    vmScene.add(vm.guard);
    vm.root.visible = true;
    vm.guard.visible = false;
  }

  function setFirstPerson(v) {
    if (v && player && player.dead) v = false;
    firstPerson = v;
    if (player) player.mesh.root.visible = !v;
    updateViewBtn();
  }

  function updateViewBtn() {
    hudEls.viewBtn.classList.toggle('active', firstPerson);
    hudEls.viewBtn.title = firstPerson ? '관전 시점으로' : '1인칭으로';
    hudEls.reticle.classList.toggle('on', firstPerson && state !== 'menu' && state !== 'over');
  }

  function setupSkillButtons() {
    if (!player) return;
    for (var i = 0; i < 3; i++) {
      var def = player.skills[i].def;
      var el = hudEls.skills[i];
      el.querySelector('.ico').innerHTML = '<svg viewBox="0 0 24 24">' + (ICONS[def.icon] || ICONS.wave) + '</svg>';
      el.querySelector('.sname').textContent = def.name;
      el.querySelector('.klabel').textContent = ['K', 'L', 'U'][i];
      el.classList.remove('cooling');
    }
  }

  /* ============================ 입력 ============================ */
  function setupInput() {
    var canvas = $('scene');

    canvas.addEventListener('pointerdown', function (e) {
      if (state !== 'fight' && state !== 'countdown') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var rect = hudEls.stickBase.getBoundingClientRect();
      var cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy;
      if (Math.sqrt(dx * dx + dy * dy) < rect.width * 0.95 && stick.id === null) {
        stick.id = e.pointerId;
        stick.active = true;
        stick.R = rect.width * 0.33;
        stick.cx = cx; stick.cy = cy;
        stick.x = 0; stick.y = 0;
        updateKnob(dx * 0.5, dy * 0.5);
      } else if (lookPointer === null) {
        lookPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }
      e.preventDefault();
    }, { passive: false });

    canvas.addEventListener('pointermove', function (e) {
      if (state !== 'fight' && state !== 'countdown') return;
      if (stick.id === e.pointerId) {
        var dx = e.clientX - stick.cx, dy = e.clientY - stick.cy;
        var len = Math.sqrt(dx * dx + dy * dy);
        var R = stick.R;
        if (len > R) { dx = dx / len * R; dy = dy / len * R; }
        stick.x = dx / R; stick.y = dy / R;
        updateKnob(dx, dy);
      } else if (lookPointer && lookPointer.id === e.pointerId) {
        var mx = e.clientX - lookPointer.x;
        var my = e.clientY - lookPointer.y;
        lookPointer.x = e.clientX;
        lookPointer.y = e.clientY;
        yaw -= mx * 0.0042;
        pitch = clamp(pitch - my * 0.0035, -1.05, 0.85);
      }
    }, { passive: false });

    function endPointer(e) {
      if (stick.id === e.pointerId) {
        stick.id = null; stick.active = false; stick.x = 0; stick.y = 0;
        updateKnob(0, 0);
      }
      if (lookPointer && lookPointer.id === e.pointerId) lookPointer = null;
    }
    function updateKnob(dx, dy) { hudEls.stickKnob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; }
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('pointerleave', function (e) { if (lookPointer && lookPointer.id === e.pointerId) lookPointer = null; });

    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      keys[k] = true;
      if (state !== 'fight' && state !== 'countdown') return;
      if (k === 'j' || k === ' ') { if (player) startAttack(player); e.preventDefault(); }
      if (k === 'k') { if (player) useSkill(player, 0); }
      if (k === 'l') { if (player) useSkill(player, 1); }
      if (k === 'u') { if (player) useSkill(player, 2); }
      if (k === 'b') { if (player) startBlock(player); }
      if (k === 'f') setFirstPerson(!firstPerson);
      if (k === 'w' || k === 'a' || k === 's' || k === 'd') e.preventDefault();
      if (k === ' ') e.preventDefault();
    });
    window.addEventListener('keyup', function (e) { keys[e.key.toLowerCase()] = false; });

    hudEls.attackBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (state === 'fight' && player) startAttack(player);
    });
    hudEls.blockBtn.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (state === 'fight' && player) startBlock(player);
    });
    for (var i = 0; i < 3; i++) {
      (function (idx) {
        hudEls.skills[idx].addEventListener('pointerdown', function (e) {
          e.preventDefault();
          if (state === 'fight' && player) {
            if (!useSkill(player, idx)) {
              var el = hudEls.skills[idx];
              el.style.transform = 'translateX(-3px)';
              setTimeout(function () { el.style.transform = ''; }, 90);
            }
          }
        });
      })(i);
    }
    hudEls.viewBtn.addEventListener('click', function () { setFirstPerson(!firstPerson); });
  }

  /* ============================ 메뉴 ============================ */
  function buildMenu() {
    var wrap = $('classes');
    wrap.innerHTML = '';
    CLASS_LIST.forEach(function (key) {
      var c = CLASSES[key];
      var d = document.createElement('div');
      d.className = 'cc' + (key === selectedClass ? ' on' : '');
      d.dataset.cls = key;
      d.innerHTML = '<svg viewBox="0 0 24 24">' + (ICONS[c.icon] || ICONS.wave) + '</svg>' +
        '<div class="n">' + c.name + '</div><div class="t">' + c.tag + '</div>';
      d.addEventListener('click', function () {
        selectedClass = key;
        var all = wrap.querySelectorAll('.cc');
        for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i].dataset.cls === key);
        $('clsDesc').textContent = c.desc;
      });
      wrap.appendChild(d);
    });

    var pre = $('presets');
    pre.innerHTML = '';
    PRESETS.forEach(function (p) {
      var b = document.createElement('div');
      b.className = 'pre' + (p.key === preset.key ? ' on' : '');
      b.dataset.pre = p.key;
      b.innerHTML = '<b>' + p.label + '</b><span>' + p.name + '</span>';
      b.addEventListener('click', function () {
        preset = p;
        var all = pre.querySelectorAll('.pre');
        for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i].dataset.pre === p.key);
        $('presetDesc').textContent = p.desc;
      });
      pre.appendChild(b);
    });

    $('clsDesc').textContent = CLASSES[selectedClass].desc;
    $('presetDesc').textContent = preset.desc;
    buildLobbyClassPicker();
  }

  /* ============================ 대기실 ============================ */
  var lobby = {
    code: null, role: null, connected: false,
    myTeam: 'auto', myClass: 'soldier',
    win: '10', ai: 1, lock: false,
    host: { team: 'auto', cls: 'soldier' },
    guest: null,
    peerJoined: false
  };

  function buildLobbyClassPicker() {
    var box = $('optClass');
    if (!box) return;
    box.innerHTML = '';
    CLASS_LIST.forEach(function (key) {
      var c = CLASSES[key];
      var b = document.createElement('button');
      b.dataset.v = key;
      b.className = key === lobby.myClass ? 'on' : '';
      var shortName = { soldier: '병사', guard: '고급', heavy: '기사', blade: '검객', berserker: '광전사', mage: '마법사' }[key] || c.name;
      b.innerHTML = '<svg viewBox="0 0 24 24">' + (ICONS[c.icon] || ICONS.wave) + '</svg><span>' + shortName + '</span>';
      b.title = c.name;
      b.addEventListener('click', function () {
        lobby.myClass = key;
        if (lobby.role === 'host') lobby.host.cls = key;
        else if (lobby.role === 'guest') { if (lobby.guest) lobby.guest.cls = key; netSend({ t: 'pick', team: lobby.myTeam, cls: key }); }
        $('lobbyClsName').textContent = c.name;
        var all = box.querySelectorAll('button');
        for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i].dataset.v === key);
        selectedClass = key;
        broadcastLobby();
        renderLobby();
      });
      box.appendChild(b);
    });
    $('lobbyClsName').textContent = CLASSES[lobby.myClass].name;
  }

  function setSeg(id, value) {
    var box = $(id);
    if (!box) return;
    var btns = box.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].dataset.v === String(value));
  }

  function resolveTeams() {
    var hostTeam = lobby.host.team === 'auto' ? 'ally' : lobby.host.team;
    var guestTeam;
    if (!lobby.guest) guestTeam = hostTeam === 'ally' ? 'enemy' : 'ally';
    else guestTeam = lobby.guest.team === 'auto' ? (hostTeam === 'ally' ? 'enemy' : 'ally') : lobby.guest.team;
    return { host: hostTeam, guest: guestTeam };
  }

  function slotEl(name, clsKey, tag, kind, online) {
    var d = document.createElement('div');
    d.className = 'slot ' + kind;
    var icon = ICONS[(CLASSES[clsKey] || CLASSES.soldier).icon] || ICONS.wave;
    d.innerHTML = '<svg viewBox="0 0 24 24">' + icon + '</svg><span class="sl-name">' + name + '</span>' +
      (tag ? '<span class="sl-tag ' + (kind === 'ai' ? 'ai' : (tag === '나' ? 'you' : '')) + '">' + tag + '</span>' : '') +
      (kind === 'empty' ? '' : '<span class="sl-dot ' + (online ? '' : 'off') + '"></span>');
    return d;
  }

  function renderLobby() {
    if (!hudEls.lobby) return;
    $('lobbyCode').textContent = lobby.code || '----';

    var teams = resolveTeams();
    var hostName = lobby.role === 'guest' ? '방장' : '나';
    var guestName = lobby.role === 'guest' ? '나' : '상대';
    var list = { ally: [], enemy: [] };
    if (lobby.host) list[teams.host].push({ name: hostName, cls: lobby.host.cls, tag: '방장', kind: 'human', online: true });
    if (lobby.guest) list[teams.guest].push({ name: guestName, cls: lobby.guest.cls, tag: '게스트', kind: 'human', online: lobby.peerJoined });

    ['ally', 'enemy'].forEach(function (team) {
      var box = $(team === 'ally' ? 'slotsAlly' : 'slotsEnemy');
      box.innerHTML = '';
      var humans = list[team];
      humans.forEach(function (h) { box.appendChild(slotEl(h.name, h.cls, h.tag, 'human', h.online)); });
      for (var i = 0; i < lobby.ai; i++) box.appendChild(slotEl('AI 병사 ' + (i + 1), 'soldier', 'AI', 'ai', false));
      if (humans.length + lobby.ai === 0) box.appendChild(slotEl('빈 슬롯', 'soldier', '', 'empty', false));
      var count = humans.length + lobby.ai;
      $(team === 'ally' ? 'allySlots' : 'enemySlots').textContent = Math.max(1, count);
    });

    var st = $('lobbyStatus');
    var startBtn = $('btnLobbyStart');
    if (lobby.code && !lobby.connected) {
      startBtn.disabled = lobby.role === 'guest';
      startBtn.textContent = lobby.role === 'guest' ? '방장이 시작합니다' : '대전 시작';
      st.textContent = '온라인 서버에 연결하는 중…';
      setSeg('optTeam', lobby.myTeam);
      setSeg('optWin', lobby.win);
      setSeg('optAi', lobby.ai);
      $('optLock').classList.toggle('on', lobby.lock);
      $('lobbyClsName').textContent = CLASSES[lobby.myClass].name;
      return;
    }
    if (!lobby.code) {
      st.textContent = '방을 만들거나 코드로 입장하세요 · 코드 없이 시작하면 AI 연습';
      startBtn.disabled = false;
      startBtn.textContent = 'AI 연습 시작';
    } else if (lobby.role === 'host') {
      st.textContent = lobby.peerJoined ? '친구 연결됨 · 대전 시작을 눌러 주세요' : '친구를 기다리는 중… (코드를 보내세요)';
      startBtn.disabled = false;
      startBtn.textContent = '대전 시작';
    } else {
      st.textContent = '방장이 시작하길 기다리는 중…';
      startBtn.disabled = true;
      startBtn.textContent = '방장이 시작합니다';
    }
    setSeg('optTeam', lobby.myTeam);
    setSeg('optWin', lobby.win);
    setSeg('optAi', lobby.ai);
    $('optLock').classList.toggle('on', lobby.lock);
    $('lobbyClsName').textContent = CLASSES[lobby.myClass].name;
  }

  function broadcastLobby() {
    if (lobby.role !== 'host' || !net.client) return;
    netSend({ t: 'lobby', win: lobby.win, ai: lobby.ai, lock: lobby.lock, host: lobby.host, guest: lobby.guest });
  }

  function setupLobbyInput() {
    $('optTeam').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      lobby.myTeam = b.dataset.v;
      if (lobby.role === 'host') lobby.host.team = lobby.myTeam;
      else if (lobby.role === 'guest') {
        if (!lobby.guest) lobby.guest = { team: lobby.myTeam, cls: lobby.myClass };
        lobby.guest.team = lobby.myTeam;
        netSend({ t: 'pick', team: lobby.myTeam, cls: lobby.myClass });
      }
      setSeg('optTeam', lobby.myTeam);
      broadcastLobby();
      renderLobby();
    });

    $('optWin').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (lobby.role === 'guest') { toast('방장이 정하는 설정이에요', 1400); return; }
      lobby.win = b.dataset.v;
      setSeg('optWin', lobby.win);
      broadcastLobby();
      renderLobby();
    });

    $('optAi').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (lobby.role === 'guest') { toast('방장이 정하는 설정이에요', 1400); return; }
      lobby.ai = parseInt(b.dataset.v, 10) || 0;
      setSeg('optAi', lobby.ai);
      broadcastLobby();
      renderLobby();
    });

    $('optLock').addEventListener('click', function () {
      if (lobby.role === 'guest') { toast('방장이 정하는 설정이에요', 1400); return; }
      lobby.lock = !lobby.lock;
      if (lobby.lock) { lobby.myClass = 'soldier'; lobby.host.cls = 'soldier'; }
      $('optLock').classList.toggle('on', lobby.lock);
      buildLobbyClassPicker();
      broadcastLobby();
      renderLobby();
    });

    $('btnCreateRoom').addEventListener('click', createRoom);
    $('btnJoinRoom').addEventListener('click', joinRoom);
    $('btnCopyCode').addEventListener('click', function () {
      if (!lobby.code) { toast('방을 먼저 만들어 주세요', 1500); return; }
      var url = location.origin + location.pathname + '?room=' + lobby.code;
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () { toast('초대 링크를 복사했어요', 1600); }, function () { toast(url, 2800); });
      } else toast(url, 2800);
    });
    $('btnLobbyExit').addEventListener('click', function () {
      netClose();
      lobby.code = null; lobby.role = null; lobby.peerJoined = false; lobby.guest = null;
      hudEls.lobby.classList.remove('on');
      hudEls.menu.classList.add('on');
      renderLobby();
    });
    $('btnLobbyFs').addEventListener('click', toggleFullscreen);
    $('btnLobbyStart').addEventListener('click', function () {
      if (lobby.code && lobby.role === 'guest') { toast('방장만 시작할 수 있어요', 1600); return; }
      launchLobbyMatch();
    });
  }

  function createRoom() {
    if (lobby.code) { toast('이미 방에 있어요 · 코드 ' + lobby.code, 1600); return; }
    var code = String(Math.floor(1000 + Math.random() * 9000));
    lobby.code = code;
    lobby.role = 'host';
    lobby.host = { team: lobby.myTeam, cls: lobby.myClass };
    netConnect(code, 'host');
    renderLobby();
  }

  function joinRoom() {
    var code = ($('joinCode').value || '').replace(/[^0-9]/g, '');
    if (code.length !== 4) { toast('4자리 코드를 입력해 주세요', 1600); return; }
    lobby.code = code;
    lobby.role = 'guest';
    netConnect(code, 'guest');
    renderLobby();
  }

  function launchLobbyMatch() {
    var teams = resolveTeams();
    var me = lobby.role === 'guest' ? 'guest' : 'host';
    var peer = me === 'host' ? 'guest' : 'host';
    var cfg = {
      mode: lobby.code ? 'online' : 'ai',
      win: lobby.win,
      winCond: lobby.win === 'wipe' ? 'wipe' : 'kills',
      goal: lobby.win === 'wipe' ? 99 : parseInt(lobby.win, 10),
      ai: lobby.ai,
      lockClass: lobby.lock,
      host: { team: teams.host, cls: lobby.host.cls },
      guest: lobby.guest ? { team: teams.guest, cls: lobby.guest.cls } : null,
      hasPeer: !!lobby.guest
    };
    cfg.playerTeam = cfg[me].team;
    cfg.myClass = cfg[me].cls;
    if (lobby.lock) cfg.myClass = 'soldier';
    cfg.peerTeam = cfg[peer] ? cfg[peer].team : (cfg.playerTeam === 'ally' ? 'enemy' : 'ally');
    cfg.peerClass = cfg[peer] ? cfg[peer].cls : 'soldier';
    if (cfg.peerClass === undefined) cfg.peerClass = 'soldier';

    if (lobby.code && lobby.role === 'host') netSend({ t: 'startGame', cfg: cfg });
    if (!cfg.hasPeer) cfg.mode = 'ai';
    startMatch(cfg);
  }

  function toggleFullscreen() {
    var el = document.documentElement;
    if (!document.fullscreenElement) {
      var fn = el.requestFullscreen || el.webkitRequestFullscreen;
      if (fn) {
        try {
          var p = fn.call(el);
          if (p && p.then) p.then(function () {
            if (screen.orientation && screen.orientation.lock) {
              try { screen.orientation.lock('landscape'); } catch (e2) { }
            }
          }).catch(function () { });
        } catch (e) { }
      }
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  }

  /* ============================ 온라인 (MQTT) ============================ */
  var net = { client: null, room: null, role: null, lastSend: 0 };

  function netConnect(room, role) {
    netClose();
    net.room = room;
    net.role = role;
    var clientId = 'arena_' + Math.random().toString(16).substr(2, 8);
    var client = new Paho.MQTT.Client('broker.emqx.io', 8084, clientId);
    net.client = client;
    var topic = 'arenaduel2120/room/' + room;
    client.onMessageArrived = function (msg) {
      var data;
      try { data = JSON.parse(msg.payloadString); } catch (e) { return; }
      handleNet(data);
    };
    client.onConnectionLost = function (resp) {
      if (resp.errorCode !== 0) {
        lobby.connected = false;
        if (state !== 'menu') toast('연결이 끊겼어요', 2400);
        renderLobby();
      }
    };
    client.connect({
      useSSL: true, timeout: 10, keepAliveInterval: 30, cleanSession: true,
      onSuccess: function () {
        client.subscribe(topic, { qos: 1 });
        lobby.connected = true;
        if (role === 'guest') netSend({ t: 'join', team: lobby.myTeam, cls: lobby.myClass });
        else if (lobby.guest) netSend({ t: 'hello' });
        renderLobby();
      },
      onFailure: function () {
        lobby.connected = false;
        toast('온라인 서버에 연결하지 못했어요', 2400);
        renderLobby();
      }
    });
  }

  function netSend(obj) {
    if (!net.client || !net.client.isConnected() || !net.room) return;
    obj.from = net.role;
    try {
      var m = new Paho.MQTT.Message(JSON.stringify(obj));
      m.destinationName = 'arenaduel2120/room/' + net.room;
      m.qos = 0;
      net.client.send(m);
    } catch (e) { }
  }

  function netClose() {
    try { if (net.client && net.client.isConnected()) net.client.disconnect(); } catch (e) { }
    net.client = null;
    net.room = null;
    lobby.connected = false;
  }

  function handleNet(d) {
    if (!d || d.from === net.role) return;
    if (d.t === 'join' && net.role === 'host') {
      lobby.guest = { team: d.team || 'auto', cls: d.cls || 'soldier' };
      lobby.peerJoined = true;
      broadcastLobby();
      renderLobby();
      toast('친구가 입장했어요', 1800);
    } else if (d.t === 'hello' && net.role === 'host' && lobby.guest) {
      broadcastLobby();
    } else if (d.t === 'lobby' && net.role === 'guest') {
      lobby.win = d.win;
      lobby.ai = d.ai;
      lobby.lock = d.lock;
      lobby.host = d.host;
      if (d.guest) { lobby.guest = d.guest; if (lobby.guest.cls) lobby.myClass = lobby.guest.cls; }
      lobby.peerJoined = true;
      buildLobbyClassPicker();
      renderLobby();
    } else if (d.t === 'pick' && net.role === 'host') {
      lobby.guest = { team: d.team || 'auto', cls: d.cls || 'soldier' };
      broadcastLobby();
      renderLobby();
    } else if (d.t === 'startGame' && net.role === 'guest') {
      var cfg = d.cfg;
      cfg.mode = 'online';
      cfg.playerTeam = cfg.guest.team;
      cfg.myClass = cfg.guest.cls;
      cfg.peerTeam = cfg.host.team;
      cfg.peerClass = cfg.host.cls;
      cfg.hasPeer = true;
      if (cfg.lockClass) { cfg.myClass = 'soldier'; cfg.peerClass = 'soldier'; }
      startMatch(cfg);
    } else if (d.t === 's') {
      for (var i = 0; i < units.length; i++) {
        var r = units[i];
        if (!r.netRemote) continue;
        r.netTarget = { x: d.x, z: d.z, yaw: d.yaw };
        if (typeof d.hp === 'number') r.hp = d.hp;
        r.moving = !!d.mv;
        if (d.atk) { r.swing = 0.0001; r.swingKind = 'basic'; }
        if (d.dead && !r.dead) { r.dead = true; r.deadT = 0; r.mesh.root.rotation.z = 0; checkWin(); }
        if (!d.dead && r.dead) { r.dead = false; r.deadT = 0; r.mesh.root.rotation.z = 0; r.mesh.root.position.y = 0; }
      }
    } else if (d.t === 'hit') {
      if (!player || player.dead) return;
      if (player.blockT > 0 && !d.reflected) {
        popup(player.x, 2.5, player.z, '막음', 'crit');
        Arena.flash(player.x, 1.5, player.z, 0xffe0a0, 2.3);
        netSend({ t: 'hit', dmg: d.dmg, reflected: true });
      } else {
        player.hp -= d.dmg;
        player.flashT = 0.18;
        shake = Math.max(shake, 0.2);
        popup(player.x, 2.3, player.z, d.dmg, 'hurt');
        if (player.hp <= 0) { player.hp = 0; killUnit(player, { team: 'enemy', isPlayer: false, x: player.x, z: player.z, cls: CLASSES.soldier }); }
      }
    } else if (d.t === 'ko') {
      var scorer = d.victim === 'ally' ? 'enemy' : 'ally';
      scores[scorer]++;
      checkWin();
      if (scores[scorer] >= goal && winCond === 'kills') endMatch(scorer);
    } else if (d.t === 'clock') {
      timeLeft = d.v;
    } else if (d.t === 'end') {
      endMatch(d.w);
    }
  }

  function netTick(dt) {
    if (mode !== 'online' || !net.client || !player) return;
    net.lastSend += dt;
    if (net.lastSend > 0.07) {
      net.lastSend = 0;
      netSend({
        t: 's', x: Math.round(player.x * 100) / 100, z: Math.round(player.z * 100) / 100,
        yaw: Math.round(player.yaw * 100) / 100, hp: Math.round(player.hp),
        mv: player.moving, dead: player.dead, atk: player.swing > 0
      });
      if (net.role === 'host' && clockNow - (net.lastClock || 0) > 1) {
        net.lastClock = clockNow;
        netSend({ t: 'clock', v: Math.round(timeLeft) });
      }
    }
  }

  /* ============================ 루프 ============================ */
  var last = 0;
  var loop = function (now) {
    requestAnimationFrame(loop);
    var t = now / 1000;
    var dt = last ? Math.min(0.05, t - last) : 0.016;
    last = t;
    clockNow = t;

    if (hitStop > 0) { hitStop -= dt; dt *= 0.35; }

    if (state === 'countdown') {
      countdownT -= dt;
      var n = Math.ceil(countdownT);
      if (n !== loop._lastN && n > 0 && n <= 3) { loop._lastN = n; countNumber(n); }
      if (countdownT <= 0) { beginFight(); loop._lastN = 0; }
    }

    if (state === 'fight' || state === 'countdown' || state === 'over') {
      if (state === 'fight') {
        timeLeft -= dt;
        matchTime += dt;
        if (timeLeft <= 0 && !(mode === 'online' && net.role === 'guest')) {
          timeLeft = 0;
          if (winCond === 'wipe') {
            var a = 0, e = 0;
            for (var q = 0; q < units.length; q++) { if (units[q].dead) continue; if (units[q].team === 'ally') a++; else e++; }
            endMatch(a === e ? (scores.ally >= scores.enemy ? 'ally' : 'enemy') : (a > e ? 'ally' : 'enemy'));
          } else {
            endMatch(scores.ally >= scores.enemy ? 'ally' : 'enemy');
          }
        }
      }
      for (var i = 0; i < units.length; i++) {
        if (units[i].isPlayer && state === 'countdown') { units[i].yaw = yaw; continue; }
        updateUnit(units[i], dt);
      }
      separate();
      updateProjectiles(dt);
      netTick(dt);
      updateHud();
    }
    updateCamera(dt);
    Arena.update(dt, t);
    Arena.render(firstPerson && state !== 'menu' && !!player && !player.dead, vm);
  };

  /* ============================ 초기화 ============================ */
  function boot() {
    var canvas = $('scene');
    if (!window.THREE) { showErr('Three.js 로드 실패'); return; }
    Arena.init(canvas);
    var sc = Arena.getScenes();
    scene = sc.scene; camera = sc.camera; vmScene = sc.vmScene; vmCamera = sc.vmCamera;
    Arena.buildArena();
    cacheDom();
    buildMenu();
    setupInput();
    setupLobbyInput();
    renderLobby();

    $('btnStart').addEventListener('click', function () {
      startMatch({
        mode: 'ai', winCond: 'kills', goal: preset.goal,
        ai: 0, myClass: selectedClass, playerTeam: 'ally', peerTeam: 'enemy',
        allyTotal: preset.ally, enemyTotal: preset.enemy, hasPeer: false
      });
    });
    $('btnAgain').addEventListener('click', function () {
      hudEls.result.classList.remove('on');
      startMatch(CFG);
    });
    $('btnToMenu').addEventListener('click', exitMatch);
    $('exitBtn').addEventListener('click', function () {
      if (state === 'menu') return;
      exitMatch();
    });
    $('fsBtn').addEventListener('click', toggleFullscreen);
    $('btnFs2').addEventListener('click', toggleFullscreen);
    $('btnOnline').addEventListener('click', function () {
      lobby.myClass = selectedClass;
      if (lobby.role !== 'guest') lobby.host.cls = selectedClass;
      buildLobbyClassPicker();
      hudEls.menu.classList.remove('on');
      hudEls.lobby.classList.add('on');
      renderLobby();
    });

    var qs = new URLSearchParams(location.search);
    if (qs.get('room')) {
      hudEls.menu.classList.remove('on');
      hudEls.lobby.classList.add('on');
      $('joinCode').value = (qs.get('room') || '').replace(/[^0-9]/g, '').slice(0, 4);
    }

    hudEls.menu.classList.add('on');
    requestAnimationFrame(loop);
  }

  window.__arenaDbg = function () {
    return {
      state: state, mode: mode, fp: firstPerson, units: units.length,
      alive: units.filter(function (u) { return !u.dead; }).length,
      hp: player ? Math.round(player.hp) : null, score: scores,
      calls: Arena.renderer ? Arena.renderer.info.render.calls : null,
      tris: Arena.renderer ? Arena.renderer.info.render.triangles : null
    };
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
