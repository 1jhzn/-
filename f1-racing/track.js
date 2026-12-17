/* ============================================================
   F1 RACING — track.js
   Closed-loop circuit generated from filleted polygon vertices.
   All geometry is built procedurally (no external assets).
   ============================================================ */
const Track = (function () {
  'use strict';

  const HW = 7.5;             // half width of the racing surface (m)
  const EDGE = HW;            // asphalt edge
  const KERB_W = 1.35;
  const RUNOFF = 7.2;         // run-off between asphalt edge and barrier
  const BARRIER_OFF = HW + RUNOFF;

  // corner points: [x, z, fillet radius]
  const VERTS = [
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
  ];

  const pts = [];     // sampled centreline
  let total = 0;
  let startS = 72;    // start/finish line distance along the loop

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  function norm(v) {
    const l = Math.hypot(v[0], v[1]) || 1;
    return [v[0] / l, v[1] / l];
  }

  /* ---------- build a filleted closed path ---------- */
  function buildPath() {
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
      // sweep is the exact rotation from the entry to the exit around the centre
      const angEntry = Math.atan2(entry[1] - c[1], entry[0] - c[0]);
      const angExit = Math.atan2(ex[1] - c[1], ex[0] - c[0]);
      let sweep = angExit - angEntry;
      while (sweep > Math.PI) sweep -= Math.PI * 2;
      while (sweep < -Math.PI) sweep += Math.PI * 2;
      const a0 = angEntry;
      arcs.push({ c, r, a0, sweep, entry, ex });
    }

    const segs = [];
    for (let i = 0; i < n; i++) {
      const prevArc = arcs[(i - 1 + n) % n];
      segs.push({ type: 'line', p0: prevArc.ex, p1: arcs[i].entry });
      segs.push({ type: 'arc', ...arcs[i] });
    }

    // sample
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

    // cumulative distance + tangents + normals
    const N = raw.length;
    let acc = 0;
    for (let i = 0; i < N; i++) {
      const p = raw[i];
      if (i > 0) acc += Math.hypot(p.x - raw[i - 1].x, p.z - raw[i - 1].z);
      p.s = acc;
      p.idx = i;
    }
    total = acc + Math.hypot(raw[0].x - raw[N - 1].x, raw[0].z - raw[N - 1].z);

    for (let i = 0; i < N; i++) {
      const p = raw[i], q = raw[(i + 1) % N], o = raw[(i - 1 + N) % N];
      let tx = q.x - o.x, tz = q.z - o.z;
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      p.tx = tx; p.tz = tz;
      p.nx = -tz; p.nz = tx;      // right-hand normal
    }
    for (let i = 0; i < N; i++) pts.push(raw[i]);
  }

  /* ---------- sampling helpers ---------- */
  function sampleAt(s) {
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

  // nearest centreline point; hintIdx keeps the search local for speed
  function nearest(x, z, hintIdx) {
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

  function rel(s) { return ((s - startS) % total + total) % total; }

  /* ---------- textures ---------- */
  function texAsphalt() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#33373d'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2600; i++) {
      const v = 40 + Math.random() * 42;
      g.fillStyle = 'rgba(' + v + ',' + (v + 2) + ',' + (v + 5) + ',' + (0.25 + Math.random() * 0.5) + ')';
      g.fillRect(Math.random() * 128, Math.random() * 128, 1.6, 1.6);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function texKerb() {
    const c = document.createElement('canvas'); c.width = 8; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#e30613'; g.fillRect(0, 0, 8, 16);
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 16, 8, 16);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function texChecker() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 16;
    const g = c.getContext('2d');
    for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) {
      g.fillStyle = ((x + y) % 2) ? '#f2f2f2' : '#14161a';
      g.fillRect(x * 8, y * 8, 8, 8);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function texGlow() {
    if (texGlow._t) return texGlow._t;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    texGlow._t = new THREE.CanvasTexture(c);
    return texGlow._t;
  }

  /* ---------- geometry builders ---------- */
  function makeStrip(activeFn, a, b, y, uvScaleV) {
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

  function texCrowd() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#20242b'; g.fillRect(0, 0, 128, 64);
    const cols = ['#e9edf2', '#ff3a2c', '#2f6bff', '#ffd400', '#37e1ff', '#b7c0cc', '#ff8000'];
    for (let y = 4; y < 64; y += 7) {
      for (let x = 3; x < 128; x += 6) {
        g.fillStyle = cols[(Math.random() * cols.length) | 0];
        g.fillRect(x + Math.random() * 2, y + Math.random() * 2, 3, 3);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function texBoard(text, bg, fg) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 80;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 80);
    g.fillStyle = fg;
    g.fillRect(0, 64, 512, 8);
    g.font = 'bold 44px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 34);
    return new THREE.CanvasTexture(c);
  }

  /* ---------- scene assembly ---------- */
  function build(scene) {
    const group = new THREE.Group();
    scene.add(group);

    // ground / grass
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x2c4a2f });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.08;
    ground.receiveShadow = false;
    group.add(ground);

    // asphalt
    const asphaltTex = texAsphalt();
    asphaltTex.repeat.set(3, 1);
    const roadMat = new THREE.MeshLambertMaterial({ map: asphaltTex, color: 0xffffff });
    const road = new THREE.Mesh(makeStrip(() => true, -EDGE, EDGE, 0, 6), roadMat);
    road.receiveShadow = false;
    group.add(road);

    // run-off (gravel) outside corners
    const gravelMat = new THREE.MeshLambertMaterial({ color: 0xb9a889 });
    const gOuterR = makeStrip(p => p.curv > 1 / 130, -BARRIER_OFF - 4, -EDGE + 0.05, 0.012, 8);
    const gOuterL = makeStrip(p => p.curv < -1 / 130, EDGE - 0.05, BARRIER_OFF + 4, 0.012, 8);
    group.add(new THREE.Mesh(gOuterR, gravelMat));
    group.add(new THREE.Mesh(gOuterL, gravelMat));

    // white edge lines
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 });
    group.add(new THREE.Mesh(makeStrip(() => true, -EDGE + 0.02, -EDGE + 0.5, 0.02, 8), lineMat));
    group.add(new THREE.Mesh(makeStrip(() => true, EDGE - 0.5, EDGE - 0.02, 0.02, 8), lineMat));

    // kerbs: inside + outside of every real corner
    const kerbTex = texKerb();
    const kerbMat = new THREE.MeshLambertMaterial({ map: kerbTex });
    const kInR = makeStrip(p => p.curv > 1 / 125, EDGE - KERB_W, EDGE + 0.02, 0.035, 2);
    const kOutL = makeStrip(p => p.curv < -1 / 125, -EDGE - 0.02, -EDGE + KERB_W, 0.035, 2);
    group.add(new THREE.Mesh(kInR, kerbMat));
    group.add(new THREE.Mesh(kOutL, kerbMat));
    // outer kerbs of corners (outside of the bend) for readability
    const kOutR = makeStrip(p => p.curv > 1 / 125, -EDGE - 0.02, -EDGE + KERB_W, 0.035, 2);
    const kInL = makeStrip(p => p.curv < -1 / 125, EDGE - KERB_W, EDGE + 0.02, 0.035, 2);
    group.add(new THREE.Mesh(kOutR, kerbMat));
    group.add(new THREE.Mesh(kInL, kerbMat));

    // barriers
    const wallMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    group.add(new THREE.Mesh(makeWall(BARRIER_OFF, 1.05, [0xdadde2, 0xd0202a]), wallMat));
    group.add(new THREE.Mesh(makeWall(-BARRIER_OFF, 1.05, [0xdadde2, 0xd0202a]), wallMat));

    // start / finish line
    const checker = texChecker();
    checker.repeat.set(1, 1); checker.rotation = 0;
    const lineM = new THREE.MeshBasicMaterial({ map: checker });
    const sl = quadStrip(startS - 1.6, startS + 1.6, -EDGE, EDGE, 0.03, lineM);
    group.add(sl);

    // start gantry with 5 lights
    const gantry = new THREE.Group();
    const p0 = sampleAt(startS + 14);
    const steel = new THREE.MeshLambertMaterial({ color: 0x3a3f47 });
    const postGeo = new THREE.BoxGeometry(0.55, 8.6, 0.55);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, steel);
      post.position.set(side * (EDGE + 1.8), 4.3, 0);
      gantry.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2 * (EDGE + 2.1), 0.9, 1.1), steel);
    beam.position.set(0, 8.2, 0);
    gantry.add(beam);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.5, 0.35), new THREE.MeshLambertMaterial({ color: 0x14161a }));
    panel.position.set(0, 7.1, 0.55);
    gantry.add(panel);
    const lightMatOff = new THREE.MeshBasicMaterial({ color: 0x2a0b0b });
    const lights = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), lightMatOff.clone());
      m.position.set(-2.1 + i * 1.05, 7.1, 0.78);
      gantry.add(m);
      lights.push(m);
    }
    gantry.position.set(p0.x - p0.nx * 0, 0, p0.z);
    gantry.rotation.y = Math.atan2(p0.tx, p0.tz);
    group.add(gantry);

    // finish banner
    const banC = document.createElement('canvas'); banC.width = 512; banC.height = 96;
    const bg = banC.getContext('2d');
    bg.fillStyle = '#111318'; bg.fillRect(0, 0, 512, 96);
    bg.fillStyle = '#ff2d20'; bg.fillRect(0, 0, 512, 10); bg.fillRect(0, 86, 512, 10);
    bg.fillStyle = '#ffffff'; bg.font = 'bold 54px sans-serif'; bg.textAlign = 'center'; bg.textBaseline = 'middle';
    bg.fillText('START / FINISH', 256, 50);
    const banTex = new THREE.CanvasTexture(banC);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.6), new THREE.MeshBasicMaterial({ map: banTex, side: THREE.DoubleSide }));
    banner.position.set(0, 5.6, -0.15);
    banner.rotation.y = Math.PI;
    gantry.add(banner);

    // grandstands along the main straight
    const standMat = new THREE.MeshLambertMaterial({ color: 0x3c434c });
    const crowdTex = texCrowd();
    const crowdMat = new THREE.MeshLambertMaterial({ map: crowdTex });
    const standSpots = [startS + 45, startS + 150, startS + 250];
    for (let i = 0; i < standSpots.length; i++) {
      const sp = sampleAt(standSpots[i]);
      const stand = new THREE.Group();
      // sloped seating face
      const face = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), crowdMat);
      face.rotation.x = -0.55;
      face.position.set(0, 5.2, 0.4);
      stand.add(face);
      // structure under the seats
      const base = new THREE.Mesh(new THREE.BoxGeometry(45, 4.4, 11), standMat);
      base.position.set(0, 2.2, -1.2);
      stand.add(base);
      // fascia board
      const fascia = new THREE.Mesh(new THREE.PlaneGeometry(45, 1.5),
        new THREE.MeshBasicMaterial({ map: texBoard(i === 1 ? 'GRAND PRIX' : 'F1 RACING', '#c8140b', '#ffffff') }));
      fascia.position.set(0, 3.2, 4.6);
      stand.add(fascia);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(47, 0.5, 13), new THREE.MeshLambertMaterial({ color: 0x1b1f25 }));
      roof.position.set(0, 11.4, -1);
      stand.add(roof);
      for (const px of [-20, 20]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11, 0.5), standMat);
        post.position.set(px, 5.5, -6);
        stand.add(post);
      }
      stand.position.set(sp.x - sp.nx * (BARRIER_OFF + 10), 0, sp.z - sp.nz * (BARRIER_OFF + 10));
      stand.rotation.y = Math.atan2(sp.tx, sp.tz);
      group.add(stand);
    }

    // pit garages opposite the stands
    for (let i = 0; i < 4; i++) {
      const sp = sampleAt(startS + 60 + i * 30);
      const box = new THREE.Mesh(new THREE.BoxGeometry(24, 4.2, 9), standMat);
      box.position.set(sp.x + sp.nx * (BARRIER_OFF + 12), 2.1, sp.z + sp.nz * (BARRIER_OFF + 12));
      box.rotation.y = Math.atan2(sp.tx, sp.tz);
      group.add(box);
      const band = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.1),
        new THREE.MeshBasicMaterial({ map: texBoard('PIT LANE', '#12161c', '#ff3a2c') }));
      band.position.set(sp.x + sp.nx * (BARRIER_OFF + 7.45), 3.0, sp.z + sp.nz * (BARRIER_OFF + 7.45));
      band.rotation.y = Math.atan2(-sp.nx, -sp.nz);
      group.add(band);
    }

    // trackside advertising boards along the main straight
    const boardTexs = [
      texBoard('F1 RACING', '#0f1218', '#ff3a2c'),
      texBoard('APEX', '#12161c', '#ffffff'),
      texBoard('TURBO ERS', '#0f1218', '#37e1ff'),
      texBoard('DRS ZONE', '#12161c', '#ffd400'),
      texBoard('GRAND PRIX', '#c8140b', '#ffffff')
    ];
    for (let i = 0; i < 10; i++) {
      const sp = sampleAt(startS + 30 + i * 33);
      const side = i % 2 === 0 ? -1 : 1;
      const mat = new THREE.MeshBasicMaterial({ map: boardTexs[i % boardTexs.length] });
      const b = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.8), mat);
      const off = side * (BARRIER_OFF + 0.35);
      b.position.set(sp.x + sp.nx * off, 2.0, sp.z + sp.nz * off);
      b.rotation.y = side > 0 ? Math.atan2(-sp.nx, -sp.nz) : Math.atan2(sp.nx, sp.nz);
      group.add(b);
    }

    // trees / bushes scattered outside the barriers
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4b3a26 });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x2f6b35 });
    const treeGeo = new THREE.ConeGeometry(2.6, 9, 6);
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.45, 2.6, 5);
    for (let i = 0; i < 80; i++) {
      const s = (i / 80) * total + 13.7;
      const sp = sampleAt(s);
      const side = (i % 2 === 0) ? 1 : -1;
      const dist = BARRIER_OFF + 22 + (i % 5) * 9;
      const t = new THREE.Group();
      const tr = new THREE.Mesh(trunkGeo, trunkMat); tr.position.y = 1.3; t.add(tr);
      const lf = new THREE.Mesh(treeGeo, leafMat); lf.position.y = 6.2; t.add(lf);
      t.position.set(sp.x + sp.nx * dist * side, 0, sp.z + sp.nz * dist * side);
      const sc = 0.75 + ((i * 37) % 10) * 0.06;
      t.scale.setScalar(sc);
      group.add(t);
    }

    return { group, lights, lightMatOff };
  }

  /* ---------- init ---------- */
  buildPath();
  // start line placed on the long straight
  startS = 150;

  return {
    HW, EDGE, BARRIER_OFF, total, pts, startS,
    build, sampleAt, nearest, rel,
    get length() { return total; },
    texGlow
  };
})();
