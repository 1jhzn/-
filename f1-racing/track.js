/* ============================================================
   F1 RACING — track.js
   Three selectable circuits, each built procedurally from
   filleted polygon vertices plus its own theme / scenery.
     1. gp     — 그랑프리 서킷      (저녁 하늘 · 잔디 · 빨강/흰 연석)
     2. desert — 사막 스피드웨이    (노을 · 모래 · 주황/흰 연석)
     3. neon   — 네온 시티 나이트   (밤 · 도심 · 시안/마젠타 연석)
   No external assets: every texture is drawn on a canvas.
   ============================================================ */
const Track = (function () {
  'use strict';

  const HW = 7.5;             // half width of the racing surface (m)
  const EDGE = HW;            // asphalt edge
  const KERB_W = 1.35;
  const RUNOFF = 7.2;         // run-off between asphalt edge and barrier
  const BARRIER_OFF = HW + RUNOFF;
  const TAU = Math.PI * 2;

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ============================================================
     1) circuit definitions
     ============================================================ */
  const DEFS = [
    {
      id: 'gp',
      name: '그랑프리 서킷',
      short: '그랑프리',
      eng: 'GRAND PRIX',
      desc: '균형 잡힌 1.4km · 처음 달리기 좋아요',
      accent: '#ff3a2c',
      verts: [
        [-230, 0, 45],
        [150, 0, 42],
        [250, 140, 34],
        [235, 250, 40],
        [100, 300, 30],
        [-30, 300, 22],
        [-140, 240, 15],
        [-108, 168, 20],
        [-235, 145, 32],
        [-330, 62, 38]
      ],
      items: { spots: [0.10, 0.24, 0.37, 0.50, 0.63, 0.75, 0.88], lanes: [-4.2, 0, 4.2] },
      theme: {
        kind: 'gp',
        asphalt: '#33373d',
        ground: { style: 'grass', color: 0x2c4a2f },
        runoff: 0xb9a889,
        edgeLine: 0xf2f2f2, edgeBasic: false,
        kerb: ['#e30613', '#f4f4f4'], kerbBasic: false,
        wall: [0xdadde2, 0xd0202a], rail: null,
        sky: ['#123a63', '#4d86b5', '#a9c3d6', '#c9d3d8'],
        stars: 0,
        fog: { color: 0xc2cfda, near: 340, far: 1150 },
        lights: {
          hemiSky: 0xdfeaff, hemiGround: 0x3d4a35, hemi: 0.72,
          sun: 0xfff0d8, sunI: 0.86, sunPos: [-120, 190, -60],
          fill: 0x9dc0ff, fillI: 0.24
        },
        banner: { text: 'START / FINISH', bg: '#111318', accent: '#ff2d20' }
      }
    },
    {
      id: 'desert',
      name: '사막 스피드웨이',
      short: '사막',
      eng: 'DESERT SPEEDWAY',
      desc: '긴 직선 · 고속 코너 · 최고 속도를 즐겨요',
      accent: '#ff8a1e',
      verts: [
        [-380, 0, 65],
        [180, 0, 60],
        [370, 150, 90],
        [340, 330, 90],
        [130, 420, 110],
        [-70, 340, 60],
        [-170, 200, 50],
        [-370, 230, 75],
        [-490, 120, 60]
      ],
      items: { spots: [0.12, 0.26, 0.40, 0.55, 0.70, 0.84], lanes: [-4.4, 0, 4.4] },
      theme: {
        kind: 'desert',
        asphalt: '#3b3833',
        ground: { style: 'sand', color: 0xc9a06a },
        runoff: 0xb0865a,
        edgeLine: 0xfff2dc, edgeBasic: false,
        kerb: ['#ff7a1a', '#f2f2f2'], kerbBasic: false,
        wall: [0xf0e6d8, 0xd85a1e], rail: null,
        sky: ['#1b2a52', '#5b4a7a', '#d97b3f', '#f6c98a'],
        stars: 0,
        fog: { color: 0xe3ad7c, near: 250, far: 950 },
        lights: {
          hemiSky: 0xffd7a8, hemiGround: 0x6b4a22, hemi: 0.82,
          sun: 0xffb271, sunI: 1.02, sunPos: [-260, 120, -150],
          fill: 0x8fb3ff, fillI: 0.18
        },
        banner: { text: 'DESERT SPEEDWAY', bg: '#241407', accent: '#ff8a1e' }
      }
    },
    {
      id: 'neon',
      name: '네온 시티 나이트',
      short: '네온 시티',
      eng: 'NEON CITY',
      desc: '90도 코너가 많은 테크니컬 도심 서킷',
      accent: '#37e1ff',
      verts: [
        [-240, -150, 26],
        [-20, -150, 24],
        [-20, -30, 22],
        [90, -30, 20],
        [90, -110, 22],
        [200, -110, 24],
        [200, 90, 26],
        [60, 90, 22],
        [60, 170, 24],
        [-240, 170, 26]
      ],
      items: { spots: [0.08, 0.20, 0.32, 0.44, 0.57, 0.69, 0.82, 0.94], lanes: [-4.0, 0, 4.0] },
      theme: {
        kind: 'neon',
        asphalt: '#1b1e26',
        ground: { style: 'city', color: 0x0c1018 },
        runoff: 0x1a2030,
        edgeLine: 0x9ff4ff, edgeBasic: true,
        kerb: ['#00e5ff', '#ff2bd6'], kerbBasic: true,
        wall: [0x1a2233, 0x2b3d63], rail: 0x37e1ff,
        sky: ['#04060f', '#0b1430', '#221a48', '#3a2a5e'],
        stars: 220,
        fog: { color: 0x10162c, near: 240, far: 900 },
        lights: {
          hemiSky: 0x3d4f8f, hemiGround: 0x05070c, hemi: 0.62,
          sun: 0xa9c4ff, sunI: 0.44, sunPos: [-120, 200, -80],
          fill: 0xff5ad0, fillI: 0.20
        },
        banner: { text: 'NEON CITY NIGHT', bg: '#05070f', accent: '#37e1ff' }
      }
    }
  ];

  const DEF_BY_ID = {};
  DEFS.forEach(d => { DEF_BY_ID[d.id] = d; });

  /* ============================================================
     2) path building (filleted closed polygon)
     ============================================================ */
  function norm(v) {
    const l = Math.hypot(v[0], v[1]) || 1;
    return [v[0] / l, v[1] / l];
  }

  function autoStart(P) {
    // place the start/finish line in the middle of the longest straight
    let best = { len: 0, s: P[0].s };
    let runStart = -1;
    for (let i = 0; i < P.length; i++) {
      if (P[i].curv === 0) {
        if (runStart < 0) runStart = i;
      } else if (runStart >= 0) {
        const len = P[i - 1].s - P[runStart].s;
        if (len > best.len) best = { len: len, s: P[runStart].s };
        runStart = -1;
      }
    }
    if (runStart >= 0) {
      const len = P[P.length - 1].s - P[runStart].s;
      if (len > best.len) best = { len: len, s: P[runStart].s };
    }
    // a straight that wraps around s = 0 is split in two pieces: merge them
    if (P[0].curv === 0 && P[P.length - 1].curv === 0) {
      let end = 0;
      while (end < P.length && P[end].curv === 0) end++;
      let start = P.length - 1;
      while (start > 0 && P[start].curv === 0) start--;
      const len = (P[end - 1].s - P[0].s) + (P[P.length - 1].s - P[start + 1].s) + 1.5;
      if (len > best.len) best = { len: len, s: P[P.length - 1].s };
    }
    const s = best.s + clamp(best.len * 0.42, 50, Math.max(50, best.len - 55));
    return s % (P[P.length - 1].s + 1e-6);
  }

  function buildPath(def) {
    const VERTS = def.verts;
    const n = VERTS.length;
    const arcs = [];
    for (let i = 0; i < n; i++) {
      const px = VERTS[i][0], pz = VERTS[i][1], r = VERTS[i][2];
      const prev = VERTS[(i - 1 + n) % n], nxt = VERTS[(i + 1) % n];
      const vin = norm([px - prev[0], pz - prev[1]]);
      const vout = norm([nxt[0] - px, nxt[1] - pz]);
      const a = [-vin[0], -vin[1]], b = vout;
      const phi = Math.acos(clamp(a[0] * b[0] + a[1] * b[1], -1, 1));
      const turn = Math.PI - phi;
      const t = r * Math.tan(turn / 2);
      const bis = norm([a[0] + b[0], a[1] + b[1]]);
      const dist = r / Math.sin(phi / 2);
      const c = [px + bis[0] * dist, pz + bis[1] * dist];
      const entry = [px + a[0] * t, pz + a[1] * t];
      const ex = [px + b[0] * t, pz + b[1] * t];
      const angEntry = Math.atan2(entry[1] - c[1], entry[0] - c[0]);
      const angExit = Math.atan2(ex[1] - c[1], ex[0] - c[0]);
      let sweep = angExit - angEntry;
      while (sweep > Math.PI) sweep -= TAU;
      while (sweep < -Math.PI) sweep += TAU;
      arcs.push({ c, r, a0: angEntry, sweep, entry, ex, t, hairpin: Math.abs(sweep) > 2.7 });
    }

    const segs = [];
    for (let i = 0; i < n; i++) {
      const prevArc = arcs[(i - 1 + n) % n];
      segs.push({ type: 'line', p0: prevArc.ex, p1: arcs[i].entry });
      segs.push({ type: 'arc', ...arcs[i] });
    }

    const raw = [];
    for (const s of segs) {
      if (s.type === 'line') {
        const L = Math.hypot(s.p1[0] - s.p0[0], s.p1[1] - s.p0[1]);
        const cnt = Math.max(1, Math.ceil(L / 2.0));
        for (let k = 0; k < cnt; k++) {
          const f = k / cnt;
          raw.push({ x: s.p0[0] + (s.p1[0] - s.p0[0]) * f, z: s.p0[1] + (s.p1[1] - s.p0[1]) * f, curv: 0 });
        }
      } else {
        const L = Math.abs(s.sweep) * s.r;
        const cnt = Math.max(3, Math.ceil(L / 1.5));
        for (let k = 0; k < cnt; k++) {
          const ang = s.a0 + s.sweep * (k / cnt);
          raw.push({
            x: s.c[0] + s.r * Math.cos(ang),
            z: s.c[1] + s.r * Math.sin(ang),
            curv: (1 / s.r) * (s.sweep > 0 ? 1 : -1)
          });
        }
      }
    }

    const N = raw.length;
    let acc = 0;
    for (let i = 0; i < N; i++) {
      const p = raw[i];
      if (i > 0) acc += Math.hypot(p.x - raw[i - 1].x, p.z - raw[i - 1].z);
      p.s = acc;
      p.idx = i;
    }
    const total = acc + Math.hypot(raw[0].x - raw[N - 1].x, raw[0].z - raw[N - 1].z);
    for (let i = 0; i < N; i++) {
      const p = raw[i], q = raw[(i + 1) % N], o = raw[(i - 1 + N) % N];
      let tx = q.x - o.x, tz = q.z - o.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      p.tx = tx; p.tz = tz;
      p.nx = -tz; p.nz = tx;      // right-hand normal
    }
    return { pts: raw, total: total, startS: autoStart(raw) };
  }

  const PATHS = {};
  DEFS.forEach(d => { PATHS[d.id] = buildPath(d); });

  let curId = DEFS[0].id;
  let curDef = DEFS[0];
  let cur = PATHS[curId];
  let revision = 1;

  function select(id) {
    if (!PATHS[id] || id === curId) { if (PATHS[id]) { curDef = DEF_BY_ID[id]; } return curId; }
    curId = id;
    curDef = DEF_BY_ID[id];
    cur = PATHS[id];
    revision++;
    return curId;
  }

  /* ============================================================
     3) sampling helpers
     ============================================================ */
  function sampleAt(s) {
    const pts = cur.pts, total = cur.total;
    s = ((s % total) + total) % total;
    let lo = 0, hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s <= s) lo = mid; else hi = mid;
    }
    const a = pts[lo], b = pts[(lo + 1) % pts.length];
    let seg = b.s - a.s;
    if (seg <= 0) seg = 1;
    const f = clamp((s - a.s) / seg, 0, 1);
    return {
      x: a.x + (b.x - a.x) * f,
      z: a.z + (b.z - a.z) * f,
      tx: a.tx, tz: a.tz, nx: a.nx, nz: a.nz,
      curv: a.curv, s: s
    };
  }

  function nearest(x, z, hintIdx) {
    const pts = cur.pts;
    const N = pts.length;
    let best = -1, bestD = 1e18;
    if (hintIdx >= 0) {
      for (let k = -70; k <= 70; k++) {
        const i = ((hintIdx + k) % N + N) % N;
        const dx = x - pts[i].x, dz = z - pts[i].z;
        const d = dx * dx + dz * dz;
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    if (best < 0) {
      for (let i = 0; i < N; i += 2) {
        const dx = x - pts[i].x, dz = z - pts[i].z;
        const d = dx * dx + dz * dz;
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    const p = pts[best];
    const dx = x - p.x, dz = z - p.z;
    const off = dx * p.nx + dz * p.nz;
    const along = dx * p.tx + dz * p.tz;
    return { idx: best, s: p.s + along, off: off, dist: Math.sqrt(bestD), curv: p.curv };
  }

  function rel(s) { return ((s - cur.startS) % cur.total + cur.total) % cur.total; }

  function clearOfTrack(x, z, minD) {
    const pts = cur.pts;
    const d2 = minD * minD;
    for (let i = 0; i < pts.length; i += 3) {
      const dx = x - pts[i].x, dz = z - pts[i].z;
      if (dx * dx + dz * dz < d2) return false;
    }
    return true;
  }

  /* ============================================================
     4) textures (all canvas-drawn, cached per theme)
     ============================================================ */
  const TEX = {};

  function canvasTex(w, h, draw, key) {
    if (key && TEX[key]) return TEX[key];
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.__cached = true;
    if (key) TEX[key] = t;
    return t;
  }

  function texGlow() {
    return canvasTex(64, 64, function (g) {
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.45, 'rgba(255,255,255,0.55)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    }, 'glow');
  }

  function texAsphalt(base) {
    return canvasTex(128, 128, function (g) {
      g.fillStyle = base; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2600; i++) {
        const v = 40 + Math.random() * 42;
        g.fillStyle = 'rgba(' + (v | 0) + ',' + ((v + 2) | 0) + ',' + ((v + 5) | 0) + ',' + (0.25 + Math.random() * 0.5) + ')';
        g.fillRect(Math.random() * 128, Math.random() * 128, 1.6, 1.6);
      }
    }, 'asphalt:' + base);
  }

  function texKerb(a, b) {
    return canvasTex(8, 32, function (g) {
      g.fillStyle = a; g.fillRect(0, 0, 8, 16);
      g.fillStyle = b; g.fillRect(0, 16, 8, 16);
    }, 'kerb:' + a + b);
  }

  function texChecker() {
    return canvasTex(64, 16, function (g) {
      for (let y = 0; y < 2; y++) {
        for (let x = 0; x < 8; x++) {
          g.fillStyle = ((x + y) % 2) ? '#f2f2f2' : '#14161a';
          g.fillRect(x * 8, y * 8, 8, 8);
        }
      }
    }, 'checker');
  }

  function texGround(style, baseColor) {
    return canvasTex(256, 256, function (g) {
      const c = '#' + ('000000' + baseColor.toString(16)).slice(-6);
      g.fillStyle = c; g.fillRect(0, 0, 256, 256);
      if (style === 'grass') {
        for (let i = 0; i < 5200; i++) {
          const v = Math.random();
          g.fillStyle = v > 0.5
            ? 'rgba(70,110,60,' + (0.16 + Math.random() * 0.3) + ')'
            : 'rgba(20,50,28,' + (0.16 + Math.random() * 0.3) + ')';
          g.fillRect(Math.random() * 256, Math.random() * 256, 2.2, 2.6);
        }
      } else if (style === 'sand') {
        for (let y = 0; y < 256; y += 9) {
          g.strokeStyle = 'rgba(150,110,60,' + (0.10 + Math.random() * 0.12) + ')';
          g.lineWidth = 1 + Math.random();
          g.beginPath();
          g.moveTo(0, y + Math.random() * 4);
          for (let x = 0; x < 256; x += 16) {
            g.lineTo(x, y + Math.sin(x * 0.07 + y) * 2.2 + Math.random() * 1.6);
          }
          g.stroke();
        }
        for (let i = 0; i < 1400; i++) {
          g.fillStyle = Math.random() > 0.5
            ? 'rgba(255,226,175,' + (0.10 + Math.random() * 0.22) + ')'
            : 'rgba(120,85,45,' + (0.08 + Math.random() * 0.2) + ')';
          g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
        }
      } else {
        // damp city asphalt slabs
        for (let i = 0; i < 1800; i++) {
          const v = 18 + Math.random() * 26;
          g.fillStyle = 'rgba(' + (v | 0) + ',' + ((v + 3) | 0) + ',' + ((v + 9) | 0) + ',' + (0.2 + Math.random() * 0.5) + ')';
          g.fillRect(Math.random() * 256, Math.random() * 256, 2.6, 2.6);
        }
        g.strokeStyle = 'rgba(60,110,150,.22)';
        g.lineWidth = 1;
        for (let i = 0; i <= 256; i += 64) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
          g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
        }
      }
    }, 'ground:' + style + baseColor);
  }

  function texCrowd() {
    return canvasTex(128, 64, function (g) {
      g.fillStyle = '#20242b'; g.fillRect(0, 0, 128, 64);
      const cols = ['#e9edf2', '#ff3a2c', '#2f6bff', '#ffd400', '#37e1ff', '#b7c0cc', '#ff8000'];
      for (let y = 4; y < 64; y += 7) {
        for (let x = 3; x < 128; x += 6) {
          g.fillStyle = cols[(Math.random() * cols.length) | 0];
          g.fillRect(x + Math.random() * 2, y + Math.random() * 2, 3, 3);
        }
      }
    }, 'crowd');
  }

  function texBoard(text, bg, fg, key) {
    return canvasTex(512, 80, function (g) {
      g.fillStyle = bg; g.fillRect(0, 0, 512, 80);
      g.fillStyle = fg;
      g.fillRect(0, 64, 512, 8);
      g.font = 'bold 44px sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 256, 34);
    }, 'board:' + (key || text + bg + fg));
  }

  function texWindows(tint) {
    return canvasTex(128, 128, function (g) {
      g.fillStyle = '#0a0e18'; g.fillRect(0, 0, 128, 128);
      const cols = ['#ffd98a', '#8fe9ff', '#ff8ae0', '#a9f0c0', '#cbd6ff'];
      for (let y = 6; y < 128; y += 11) {
        for (let x = 5; x < 128; x += 9) {
          if (Math.random() < 0.42) continue;
          g.globalAlpha = 0.35 + Math.random() * 0.65;
          g.fillStyle = cols[(Math.random() * cols.length) | 0];
          g.fillRect(x, y, 5, 6);
        }
      }
      g.globalAlpha = 1;
      g.fillStyle = tint; g.fillRect(0, 0, 128, 4);
    }, 'windows:' + tint);
  }

  /* --- sky as a scene background texture --- */
  const SKY = {};
  function skyTexture(def) {
    def = def || curDef;
    const id = def.id;
    if (SKY[id]) return SKY[id];
    const st = def.theme.sky;
    const stars = def.theme.stars || 0;
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, st[0]);
    gr.addColorStop(0.42, st[1]);
    gr.addColorStop(0.72, st[2]);
    gr.addColorStop(1, st[3]);
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    if (stars) {
      for (let i = 0; i < stars; i++) {
        const y = Math.random() * 330;
        const a = 0.25 + Math.random() * 0.75 * (1 - y / 380);
        g.fillStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
        const r = Math.random() < 0.12 ? 1.9 : 1.1;
        g.fillRect(Math.random() * 512, y, r, r);
      }
      // city glow on the horizon
      const gl = g.createLinearGradient(0, 340, 0, 512);
      gl.addColorStop(0, 'rgba(80,180,255,0)');
      gl.addColorStop(0.55, 'rgba(90,150,255,.16)');
      gl.addColorStop(1, 'rgba(255,90,200,.22)');
      g.fillStyle = gl; g.fillRect(0, 340, 512, 172);
    }
    const t = new THREE.CanvasTexture(c);
    t.__cached = true;
    SKY[id] = t;
    return t;
  }

  /* ============================================================
     5) geometry builders
     ============================================================ */
  function makeStrip(activeFn, a, b, y, uvScaleV) {
    const pts = cur.pts;
    const N = pts.length;
    const pos = [], uv = [], idx = [];
    let vi = 0;
    for (let i = 0; i < N; i++) {
      const p = pts[i], q = pts[(i + 1) % N];
      if (!activeFn(p)) continue;
      pos.push(p.x + p.nx * a, y, p.z + p.nz * a, p.x + p.nx * b, y, p.z + p.nz * b);
      pos.push(q.x + q.nx * a, y, q.z + q.nz * a, q.x + q.nx * b, y, q.z + q.nz * b);
      uv.push(0, p.s / uvScaleV, 1, p.s / uvScaleV, 0, q.s / uvScaleV, 1, q.s / uvScaleV);
      idx.push(vi, vi + 1, vi + 3, vi, vi + 3, vi + 2);
      vi += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function makeWall(offset, height, cols) {
    const pts = cur.pts;
    const N = pts.length;
    const pos = [], col = [], idx = [];
    let vi = 0;
    const cA = new THREE.Color(cols[0]), cB = new THREE.Color(cols[1]);
    for (let i = 0; i < N; i++) {
      const p = pts[i], q = pts[(i + 1) % N];
      const band = Math.floor(p.s / 4) % 2;
      const c = band ? cB : cA;
      const ax = p.x + p.nx * offset, az = p.z + p.nz * offset;
      const bx = q.x + q.nx * offset, bz = q.z + q.nz * offset;
      pos.push(ax, 0, az, ax, height, az, bx, 0, bz, bx, height, bz);
      for (let k = 0; k < 4; k++) col.push(c.r, c.g, c.b);
      idx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
      vi += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  function quadStrip(s0, s1, lat0, lat1, y, mat) {
    const a = sampleAt(s0), b = sampleAt(s1);
    const pos = [
      a.x + a.nx * lat0, y, a.z + a.nz * lat0,
      a.x + a.nx * lat1, y, a.z + a.nz * lat1,
      b.x + b.nx * lat0, y, b.z + b.nz * lat0,
      b.x + b.nx * lat1, y, b.z + b.nz * lat1
    ];
    const uv = [0, 0, 1, 0, 0, 1, 1, 1];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex([0, 1, 3, 0, 3, 2]);
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }

  /* ============================================================
     6) scenery — shared pieces
     ============================================================ */
  function addStartGantry(group, lightsOut) {
    const th = curDef.theme;
    const gantry = new THREE.Group();
    const p0 = sampleAt(cur.startS + 14);
    const steel = new THREE.MeshLambertMaterial({ color: th.kind === 'neon' ? 0x222a3a : 0x3a3f47 });
    const postGeo = new THREE.BoxGeometry(0.55, 8.6, 0.55);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, steel);
      post.position.set(side * (EDGE + 1.8), 4.3, 0);
      gantry.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * (EDGE + 2.1), 0.9, 1.1), steel);
    beam.position.set(0, 8.2, 0);
    gantry.add(beam);
    if (th.kind === 'neon') {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(2 * (EDGE + 2.2), 0.16, 1.2),
        new THREE.MeshBasicMaterial({ color: 0x37e1ff }));
      tube.position.set(0, 8.7, 0);
      gantry.add(tube);
    }
    const panel = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.5, 0.35),
      new THREE.MeshLambertMaterial({ color: 0x14161a }));
    panel.position.set(0, 7.1, -0.55);
    gantry.add(panel);
    const lightMatOff = new THREE.MeshBasicMaterial({ color: 0x2a0b0b });
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), lightMatOff.clone());
      m.position.set(-2.1 + i * 1.05, 7.1, -0.80);
      gantry.add(m);
      lightsOut.push(m);
    }
    gantry.position.set(p0.x, 0, p0.z);
    gantry.rotation.y = Math.atan2(p0.tx, p0.tz);
    group.add(gantry);

    // finish banner under the gantry beam
    const banC = document.createElement('canvas');
    banC.width = 512; banC.height = 96;
    const bg = banC.getContext('2d');
    bg.fillStyle = th.banner.bg; bg.fillRect(0, 0, 512, 96);
    bg.fillStyle = th.banner.accent; bg.fillRect(0, 0, 512, 10); bg.fillRect(0, 86, 512, 10);
    bg.fillStyle = '#ffffff'; bg.font = 'bold 44px sans-serif';
    bg.textAlign = 'center'; bg.textBaseline = 'middle';
    bg.fillText(th.banner.text, 256, 50);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(banC), side: THREE.DoubleSide }));
    banner.position.set(0, 5.9, -0.15);
    banner.rotation.y = Math.PI;
    gantry.add(banner);
  }

  function addBoards(group, texts, count, span, side) {
    const th = curDef.theme;
    const mats = texts.map(t => new THREE.MeshBasicMaterial({ map: texBoard(t[0], t[1] || '#0f1218', t[2] || '#ffffff') }));
    for (let i = 0; i < count; i++) {
      const s = cur.startS + 26 + (i / count) * span;
      const sp = sampleAt(s);
      const sd = side || (i % 2 === 0 ? -1 : 1);
      const mat = mats[i % mats.length];
      const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.8), mat);
      const off = sd * (BARRIER_OFF + 0.4);
      b.position.set(sp.x + sp.nx * off, 2.0, sp.z + sp.nz * off);
      b.rotation.y = sd > 0 ? Math.atan2(-sp.nx, -sp.nz) : Math.atan2(sp.nx, sp.nz);
      group.add(b);
    }
  }

  /* ============================================================
     7) scenery — grand prix
     ============================================================ */
  function addGP(group) {
    const standMat = new THREE.MeshLambertMaterial({ color: 0x3c434c });
    const crowdMat = new THREE.MeshLambertMaterial({ map: texCrowd() });
    const standSpots = [cur.startS + 45, cur.startS + 150, cur.startS + 250];
    for (let i = 0; i < standSpots.length; i++) {
      const sp = sampleAt(standSpots[i]);
      const stand = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), crowdMat);
      face.rotation.x = -0.55;
      face.position.set(0, 5.2, 0.4);
      stand.add(face);
      const base = new THREE.Mesh(new THREE.BoxGeometry(45, 4.4, 11), standMat);
      base.position.set(0, 2.2, -1.2);
      stand.add(base);
      const fascia = new THREE.Mesh(new THREE.PlaneGeometry(45, 1.5),
        new THREE.MeshBasicMaterial({ map: texBoard(i === 1 ? 'GRAND PRIX' : '달려라카트', '#c8140b', '#ffffff', 'gpstand' + i) }));
      fascia.position.set(0, 3.2, 4.6);
      stand.add(fascia);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(47, 0.45, 11), new THREE.MeshLambertMaterial({ color: 0x1b1f25 }));
      roof.position.set(0, 10.2, -1);
      stand.add(roof);
      for (const px of [-20, 20]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11, 0.5), standMat);
        post.position.set(px, 5.5, -6);
        stand.add(post);
      }
      stand.position.set(sp.x - sp.nx * (BARRIER_OFF + 15), 0, sp.z - sp.nz * (BARRIER_OFF + 15));
      stand.rotation.y = Math.atan2(sp.nx, sp.nz);
      group.add(stand);
    }

    for (let i = 0; i < 4; i++) {
      const sp = sampleAt(cur.startS + 60 + i * 30);
      const box = new THREE.Mesh(new THREE.BoxGeometry(24, 4.2, 9), standMat);
      box.position.set(sp.x + sp.nx * (BARRIER_OFF + 12), 2.1, sp.z + sp.nz * (BARRIER_OFF + 12));
      box.rotation.y = Math.atan2(sp.nx, sp.nz);
      group.add(box);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.1),
        new THREE.MeshBasicMaterial({ map: texBoard('PIT LANE', '#12161c', '#ff3a2c', 'pitlane') }));
      band.position.set(sp.x + sp.nx * (BARRIER_OFF + 7.45), 3.0, sp.z + sp.nz * (BARRIER_OFF + 7.45));
      band.rotation.y = Math.atan2(-sp.nx, -sp.nz);
      group.add(band);
    }

    addBoards(group, [
      ['달려라카트', '#0f1218', '#ff3a2c'],
      ['APEX', '#12161c', '#ffffff'],
      ['TURBO ERS', '#0f1218', '#37e1ff'],
      ['DRS ZONE', '#12161c', '#ffd400'],
      ['GRAND PRIX', '#c8140b', '#ffffff']
    ], 10, 330);

    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4b3a26 });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x2f6b35 });
    const treeGeo = new THREE.ConeGeometry(2.6, 9, 6);
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.45, 2.6, 5);
    for (let i = 0; i < 80; i++) {
      const s = (i / 80) * cur.total + 13.7;
      const sp = sampleAt(s);
      const side = (i % 2 === 0) ? 1 : -1;
      const dist = BARRIER_OFF + 24 + (i % 5) * 9;
      const x = sp.x + sp.nx * dist * side, z = sp.z + sp.nz * dist * side;
      if (!clearOfTrack(x, z, BARRIER_OFF + 13)) continue;
      const t = new THREE.Group();
      const tr = new THREE.Mesh(trunkGeo, trunkMat); tr.position.y = 1.3; t.add(tr);
      const lf = new THREE.Mesh(treeGeo, leafMat); lf.position.y = 6.2; t.add(lf);
      t.position.set(x, 0, z);
      t.scale.setScalar(0.75 + ((i * 37) % 10) * 0.06);
      group.add(t);
    }
  }

  /* ============================================================
     8) scenery — desert speedway
     ============================================================ */
  function addDesert(group) {
    const rockMat = new THREE.MeshLambertMaterial({ color: 0xa9764a });
    const rockMat2 = new THREE.MeshLambertMaterial({ color: 0x8c5f3a });
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    for (let i = 0; i < 110; i++) {
      const s = (i / 110) * cur.total + 9.3;
      const sp = sampleAt(s);
      const side = (i % 2 === 0) ? 1 : -1;
      const dist = BARRIER_OFF + 20 + ((i * 7) % 9) * 11;
      const x = sp.x + sp.nx * dist * side, z = sp.z + sp.nz * dist * side;
      if (!clearOfTrack(x, z, BARRIER_OFF + 12)) continue;
      const r = new THREE.Mesh(rockGeo, i % 3 === 0 ? rockMat2 : rockMat);
      const sc = 2.4 + ((i * 13) % 10) * 0.7;
      r.scale.set(sc, sc * (0.6 + ((i * 5) % 7) * 0.08), sc);
      r.position.set(x, sc * 0.32, z);
      r.rotation.set(i * 0.7, i * 1.3, i * 0.4);
      group.add(r);
    }

    // cacti
    const cactusMat = new THREE.MeshLambertMaterial({ color: 0x4a7a3c });
    const trunkG = new THREE.CylinderGeometry(0.55, 0.7, 6.4, 7);
    const armG = new THREE.CylinderGeometry(0.38, 0.42, 2.6, 6);
    for (let i = 0; i < 46; i++) {
      const s = (i / 46) * cur.total + 31.1;
      const sp = sampleAt(s);
      const side = (i % 2 === 0) ? -1 : 1;
      const dist = BARRIER_OFF + 26 + ((i * 5) % 8) * 13;
      const x = sp.x + sp.nx * dist * side, z = sp.z + sp.nz * dist * side;
      if (!clearOfTrack(x, z, BARRIER_OFF + 13)) continue;
      const c = new THREE.Group();
      const body = new THREE.Mesh(trunkG, cactusMat);
      body.position.y = 3.2;
      c.add(body);
      for (const sgn of [-1, 1]) {
        if ((i + (sgn > 0 ? 1 : 0)) % 3 === 0) continue;
        const arm = new THREE.Mesh(armG, cactusMat);
        arm.position.set(sgn * 0.75, 3.6 + (sgn > 0 ? 0.5 : -0.3), 0);
        arm.rotation.z = sgn * -0.85;
        c.add(arm);
      }
      c.position.set(x, 0, z);
      c.scale.setScalar(0.85 + ((i * 11) % 6) * 0.1);
      group.add(c);
    }

    // distant dunes
    const duneMat = new THREE.MeshLambertMaterial({ color: 0xd9b079 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const R = 620 + ((i * 37) % 5) * 70;
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      if (!clearOfTrack(x, z, 120)) continue;
      const d = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), duneMat);
      d.scale.set(200 + (i % 3) * 60, 26 + (i % 4) * 12, 130 + (i % 5) * 40);
      d.position.set(x, 0, z);
      group.add(d);
    }

    // pit block + tents along the main straight
    const wallMat = new THREE.MeshLambertMaterial({ color: 0xd8c7a8 });
    for (let i = 0; i < 3; i++) {
      const sp = sampleAt(cur.startS + 55 + i * 42);
      const off = BARRIER_OFF + 13;
      const box = new THREE.Mesh(new THREE.BoxGeometry(30, 4.6, 10), wallMat);
      box.position.set(sp.x + sp.nx * off, 2.3, sp.z + sp.nz * off);
      box.rotation.y = Math.atan2(sp.nx, sp.nz);
      group.add(box);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(30, 1.2),
        new THREE.MeshBasicMaterial({ map: texBoard(i === 1 ? 'DESERT SPEEDWAY' : 'PIT LANE', '#3a1d08', '#ffab4a', 'desertpit' + i) }));
      band.position.set(sp.x + sp.nx * (off - 5.1), 3.4, sp.z + sp.nz * (off - 5.1));
      band.rotation.y = Math.atan2(-sp.nx, -sp.nz);
      group.add(band);
    }
    // shade canopy tents
    for (let i = 0; i < 3; i++) {
      const sp = sampleAt(cur.startS + 120 + i * 70);
      const off = -(BARRIER_OFF + 16);
      const pole = new THREE.MeshLambertMaterial({ color: 0x7a6a52 });
      const tent = new THREE.Group();
      for (const px of [-5, 5]) {
        for (const pz of [-5, 5]) {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5, 5), pole);
          p.position.set(px, 2.5, pz);
          tent.add(p);
        }
      }
      const top = new THREE.Mesh(new THREE.ConeGeometry(8.4, 3.2, 4),
        new THREE.MeshLambertMaterial({ color: 0xe8dcc4 }));
      top.position.y = 6.1; top.rotation.y = Math.PI / 4;
      tent.add(top);
      tent.position.set(sp.x + sp.nx * off, 0, sp.z + sp.nz * off);
      tent.rotation.y = Math.atan2(sp.nx, sp.nz);
      group.add(tent);
    }

    addBoards(group, [
      ['DESERT SPEEDWAY', '#2b1406', '#ffab4a'],
      ['SAND STORM', '#241407', '#ffe0a8'],
      ['V6 TURBO', '#2b1406', '#ff7a1a'],
      ['TOP SPEED', '#241407', '#ffffff']
    ], 9, 520);
  }

  /* ============================================================
     9) scenery — neon city night
     ============================================================ */
  function addCity(group) {
    const tints = ['#37e1ff', '#ff2bd6', '#ffd34a', '#7affc2'];
    const winMats = tints.map(t => new THREE.MeshLambertMaterial({
      map: texWindows(t), color: 0xffffff, emissive: 0x222a3c, emissiveIntensity: 0.55
    }));
    const roofMat = new THREE.MeshLambertMaterial({ color: 0x161c28 });
    let k = 0;
    for (let i = 0; i < 64; i++) {
      const s = (i / 64) * cur.total + 5.5;
      const sp = sampleAt(s);
      const side = (i % 2 === 0) ? 1 : -1;
      const dist = BARRIER_OFF + 22 + ((i * 7) % 6) * 16;
      const x = sp.x + sp.nx * dist * side;
      const z = sp.z + sp.nz * dist * side;
      if (!clearOfTrack(x, z, BARRIER_OFF + 17)) continue;
      const w = 14 + ((i * 17) % 5) * 7;
      const d = 13 + ((i * 11) % 4) * 8;
      const h = 26 + ((i * 23) % 9) * 12;
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), winMats[k++ % winMats.length]);
      box.position.set(x, h / 2, z);
      box.rotation.y = Math.atan2(sp.nx, sp.nz) + ((i % 3) - 1) * 0.12;
      group.add(box);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, 1.2, d * 1.02), roofMat);
      roof.position.set(x, h + 0.6, z);
      roof.rotation.y = box.rotation.y;
      group.add(roof);
      // neon crown on tall towers
      if (h > 80) {
        const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.5, d * 1.04),
          new THREE.MeshBasicMaterial({ color: tints[(i + 1) % tints.length] === '#37e1ff' ? 0x37e1ff : 0xff2bd6 }));
        crown.position.set(x, h + 1.4, z);
        crown.rotation.y = box.rotation.y;
        group.add(crown);
      }
    }

    // street lamps along both sides
    const postMat = new THREE.MeshLambertMaterial({ color: 0x232a38 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xbfefff });
    const postGeo = new THREE.CylinderGeometry(0.13, 0.16, 7.2, 6);
    const bulbGeo = new THREE.SphereGeometry(0.42, 8, 6);
    for (let i = 0; i < 34; i++) {
      const s = (i / 34) * cur.total + 11.2;
      const sp = sampleAt(s);
      const side = (i % 2 === 0) ? 1 : -1;
      const dist = BARRIER_OFF + 3.4;
      const x = sp.x + sp.nx * dist * side, z = sp.z + sp.nz * dist * side;
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(x, 3.6, z);
      group.add(post);
      const bulb = new THREE.Mesh(bulbGeo, lampMat);
      bulb.position.set(x, 7.3, z);
      group.add(bulb);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6),
        new THREE.MeshBasicMaterial({ map: texGlow(), color: 0x9fe9ff, transparent: true, opacity: 0.35, depthWrite: false }));
      halo.position.set(x, 7.3, z);
      halo.userData.billboard = true;
      group.add(halo);
    }

    // neon arches over the track
    const archMat = new THREE.MeshLambertMaterial({ color: 0x222a3a });
    for (let i = 0; i < 4; i++) {
      const sp = sampleAt(cur.startS + 90 + i * (cur.total / 4.6));
      const arch = new THREE.Group();
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9.2, 0.6), archMat);
        post.position.set(side * (EDGE + 2.0), 4.6, 0);
        arch.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * (EDGE + 2.3), 0.7, 0.8), archMat);
      beam.position.set(0, 9.0, 0);
      arch.add(beam);
      const neonColor = i % 2 === 0 ? 0x37e1ff : 0xff2bd6;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(2 * (EDGE + 2.4), 0.2, 0.9),
        new THREE.MeshBasicMaterial({ color: neonColor }));
      strip.position.set(0, 9.4, 0);
      arch.add(strip);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.1),
        new THREE.MeshBasicMaterial({
          map: texBoard(['NEON CITY', 'NIGHT RACE', 'CYBER GP', 'TOP SPEED'][i], '#05070f',
            i % 2 === 0 ? '#37e1ff' : '#ff6ae0', 'neonarch' + i),
          side: THREE.DoubleSide,
          transparent: false
        }));
      sign.position.set(0, 7.4, -0.5);
      sign.rotation.y = Math.PI;
      arch.add(sign);
      arch.position.set(sp.x, 0, sp.z);
      arch.rotation.y = Math.atan2(sp.tx, sp.tz);
      group.add(arch);
    }

    addBoards(group, [
      ['NEON CITY', '#05070f', '#37e1ff'],
      ['HYPERDRIVE', '#0a0714', '#ff6ae0'],
      ['NIGHT GP', '#05070f', '#ffd34a'],
      ['CYBER', '#0a0714', '#7affc2']
    ], 11, 700);
  }

  /* ============================================================
     10) scene assembly
     ============================================================ */
  function build(scene) {
    const th = curDef.theme;
    const group = new THREE.Group();
    scene.add(group);
    const lights = [];

    /* ground */
    const gTex = texGround(th.ground.style, th.ground.color);
    gTex.repeat.set(26, 26);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600),
      new THREE.MeshLambertMaterial({ map: gTex, color: 0xffffff }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.08;
    group.add(ground);

    /* asphalt */
    const asphaltTex = texAsphalt(th.asphalt);
    asphaltTex.repeat.set(3, 1);
    const roadMat = new THREE.MeshLambertMaterial({
      map: asphaltTex, color: 0xffffff,
      emissive: th.kind === 'neon' ? 0x0b1220 : 0x000000,
      emissiveIntensity: th.kind === 'neon' ? 0.6 : 0
    });
    const road = new THREE.Mesh(makeStrip(() => true, -EDGE, EDGE, 0, 6), roadMat);
    group.add(road);

    /* run-off */
    const runoffMat = new THREE.MeshLambertMaterial({ color: th.runoff });
    group.add(new THREE.Mesh(makeStrip(p => p.curv > 1 / 130, -BARRIER_OFF - 4, -EDGE + 0.05, 0.012, 8), runoffMat));
    group.add(new THREE.Mesh(makeStrip(p => p.curv < -1 / 130, EDGE - 0.05, BARRIER_OFF + 4, 0.012, 8), runoffMat));

    /* white / neon edge lines */
    const LineMatCtor = th.edgeBasic ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
    const lineMat = new LineMatCtor({ color: th.edgeLine });
    group.add(new THREE.Mesh(makeStrip(() => true, -EDGE + 0.02, -EDGE + 0.5, 0.02, 8), lineMat));
    group.add(new THREE.Mesh(makeStrip(() => true, EDGE - 0.5, EDGE - 0.02, 0.02, 8), lineMat));

    /* kerbs on both sides of every real corner */
    const kerbMat = new (th.kerbBasic ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial)({ map: texKerb(th.kerb[0], th.kerb[1]) });
    group.add(new THREE.Mesh(makeStrip(p => p.curv > 1 / 125, EDGE - KERB_W, EDGE + 0.02, 0.035, 2), kerbMat));
    group.add(new THREE.Mesh(makeStrip(p => p.curv < -1 / 125, -EDGE - 0.02, -EDGE + KERB_W, 0.035, 2), kerbMat));
    group.add(new THREE.Mesh(makeStrip(p => p.curv > 1 / 125, -EDGE - 0.02, -EDGE + KERB_W, 0.035, 2), kerbMat));
    group.add(new THREE.Mesh(makeStrip(p => p.curv < -1 / 125, EDGE - KERB_W, EDGE + 0.02, 0.035, 2), kerbMat));

    /* barriers */
    const wallMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    group.add(new THREE.Mesh(makeWall(BARRIER_OFF, 1.05, th.wall), wallMat));
    group.add(new THREE.Mesh(makeWall(-BARRIER_OFF, 1.05, th.wall), wallMat));

    /* neon rail on top of the barriers (city only) */
    if (th.rail) {
      const railMat = new THREE.MeshBasicMaterial({ color: th.rail });
      group.add(new THREE.Mesh(makeStrip(() => true, BARRIER_OFF - 0.16, BARRIER_OFF + 0.16, 1.06, 8), railMat));
      group.add(new THREE.Mesh(makeStrip(() => true, -BARRIER_OFF - 0.16, -BARRIER_OFF + 0.16, 1.06, 8), railMat));
    }

    /* start / finish line */
    const checker = texChecker();
    const lineM = new THREE.MeshBasicMaterial({ map: checker });
    group.add(quadStrip(cur.startS - 1.6, cur.startS + 1.6, -EDGE, EDGE, 0.03, lineM));

    addStartGantry(group, lights);

    if (th.kind === 'desert') addDesert(group);
    else if (th.kind === 'neon') addCity(group);
    else addGP(group);

    return { group: group, lights: lights };
  }

  /* ============================================================
     11) minimap / picker previews
     ============================================================ */
  const PREVIEW = {};
  function preview(id) {
    if (PREVIEW[id]) return PREVIEW[id];
    const p = PATHS[id] || PATHS[DEFS[0].id];
    const d = DEF_BY_ID[id] || DEFS[0];
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const q of p.pts) {
      if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x;
      if (q.z < minZ) minZ = q.z; if (q.z > maxZ) maxZ = q.z;
    }
    const W = 100, H = 68, pad = 7;
    const sc = Math.min((W - pad * 2) / (maxX - minX), (H - pad * 2) / (maxZ - minZ));
    const ox = (W - (maxX - minX) * sc) / 2 - minX * sc;
    const oz = (H - (maxZ - minZ) * sc) / 2 - minZ * sc;
    let path = '';
    for (let i = 0; i < p.pts.length; i += 6) {
      const q = p.pts[i];
      path += (i ? 'L' : 'M') + (q.x * sc + ox).toFixed(1) + ' ' + (q.z * sc + oz).toFixed(1);
    }
    path += 'Z';
    const svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">' +
      '<path d="' + path + '" fill="none" stroke="' + d.accent + '" stroke-width="3.6" stroke-linejoin="round" opacity=".95"/>' +
      '<path d="' + path + '" fill="none" stroke="#ffffff" stroke-width="0.9" stroke-linejoin="round" opacity=".30"/></svg>';
    PREVIEW[id] = svg;
    return svg;
  }

  function disposeGroup(g) {
    if (!g) return;
    g.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach(m => {
          if (m.map && !m.map.__cached) m.map.dispose();
          m.dispose();
        });
      }
    });
  }

  return {
    HW, EDGE, BARRIER_OFF, KERB_W,
    defs: DEFS,
    defOf: function (id) { return DEF_BY_ID[id] || null; },
    names: DEFS.map(d => d.id + ':' + d.name),
    select: select,
    get id() { return curId; },
    get current() { return curDef; },
    get theme() { return curDef.theme; },
    get revision() { return revision; },
    get pts() { return cur.pts; },
    get total() { return cur.total; },
    get startS() { return cur.startS; },
    pathOf: function (id) { return PATHS[id] || PATHS[DEFS[0].id]; },
    lengthOf: function (id) { return (PATHS[id] || PATHS[DEFS[0].id]).total; },
    nameOf: function (id) { return (DEF_BY_ID[id] || DEFS[0]).name; },
    shortOf: function (id) { return (DEF_BY_ID[id] || DEFS[0]).short; },
    engOf: function (id) { return (DEF_BY_ID[id] || DEFS[0]).eng; },
    accentOf: function (id) { return (DEF_BY_ID[id] || DEFS[0]).accent; },
    build: build, disposeGroup: disposeGroup, skyTexture: skyTexture, preview: preview,
    sampleAt, nearest, rel, texGlow
  };
})();
