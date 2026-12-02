/* =========================================================================
   아레나 듀얼 — 3D 월드 / 캐릭터 / 이펙트 (Three.js)
   ========================================================================= */
window.Arena = (function () {
  'use strict';

  var A = {};
  var R = 17.2;            // 경기장 반지름
  A.R = R;

  var renderer, scene, camera, vmScene, vmCamera;
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  var sun, hemi, torches = [], dust, dustPos;
  var clockT = 0;

  /* ------------------------- 기본 세팅 ------------------------- */
  A.init = function (canvas) {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.autoClear = false;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a1018);
    scene.fog = new THREE.Fog(0x0e1725, 40, 96);

    camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 260);
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    vmScene = new THREE.Scene();
    vmCamera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.01, 12);

    var vmHemi = new THREE.HemisphereLight(0xbfd8ff, 0x2a3446, 0.85);
    vmScene.add(vmHemi);
    var vmDir = new THREE.DirectionalLight(0xffe8c8, 1.5);
    vmDir.position.set(-1.4, 2.0, 1.2);
    vmScene.add(vmDir);
    var vmRim = new THREE.DirectionalLight(0x86b8ff, 0.9);
    vmRim.position.set(2.0, 0.6, -1.6);
    vmScene.add(vmRim);

    buildSky();
    buildLights();

    A.renderer = renderer;
    window.addEventListener('resize', A.resize);
    A.resize();
    return renderer;
  };

  A.resize = function () {
    var w = window.innerWidth, h = window.innerHeight;
    if (!renderer) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    vmCamera.aspect = w / h;
    vmCamera.updateProjectionMatrix();
  };

  /* ------------------------- 하늘 ------------------------- */
  function makeSkyTexture() {
    var c = document.createElement('canvas');
    c.width = 8; c.height = 256;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.00, '#04060b');
    grad.addColorStop(0.42, '#0b1422');
    grad.addColorStop(0.68, '#1b2b41');
    grad.addColorStop(0.84, '#3a4b60');
    grad.addColorStop(0.93, '#55505a');
    grad.addColorStop(1.00, '#191f28');
    g.fillStyle = grad;
    g.fillRect(0, 0, 8, 256);
    var t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function buildSky() {
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(150, 24, 18),
      new THREE.MeshBasicMaterial({ map: makeSkyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
    );
    scene.add(sky);

    // 별
    var starGeo = new THREE.BufferGeometry();
    var n = 260, arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var el = 0.18 + Math.random() * 0.9;
      var r = 120;
      arr[i * 3] = Math.cos(a) * Math.cos(el) * r;
      arr[i * 3 + 1] = Math.sin(el) * r;
      arr[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xbcd6ff, size: 0.75, transparent: true, opacity: 0.7, sizeAttenuation: true, depthWrite: false, fog: false
    })));

    // 달
    var moon = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xdfe9f7, transparent: true, opacity: 0.85, fog: false })
    );
    moon.position.set(-58, 52, -88);
    moon.lookAt(0, 6, 0);
    scene.add(moon);
    var halo = new THREE.Mesh(
      new THREE.CircleGeometry(11, 24),
      new THREE.MeshBasicMaterial({ color: 0x6f92c8, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    halo.position.copy(moon.position);
    halo.lookAt(0, 6, 0);
    scene.add(halo);
  }

  /* ------------------------- 조명 ------------------------- */
  function buildLights() {
    hemi = new THREE.HemisphereLight(0x88a8d8, 0x141a25, 0.42);
    scene.add(hemi);

    sun = new THREE.DirectionalLight(0xffeccc, 1.18);
    sun.position.set(16, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 80;
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    scene.add(sun.target);

    var rim = new THREE.DirectionalLight(0x7fb0f0, 0.35);
    rim.position.set(-16, 9, -22);
    scene.add(rim);
  }

  /* ------------------------- 경기장 ------------------------- */
  var matCache = {};
  function mat(key, make) {
    if (!matCache[key]) matCache[key] = make();
    return matCache[key];
  }
  function standard(color, rough, metal) {
    return new THREE.MeshStandardMaterial({ color: color, roughness: rough === undefined ? 0.85 : rough, metalness: metal || 0, flatShading: true });
  }

  var spawnRings = [];

  A.buildArena = function () {
    var stone = mat('stone', function () { return standard(0x2b3444, 0.95); });
    var stoneDark = mat('stoneDark', function () { return standard(0x1a2230, 1); });
    var trim = mat('trim', function () { return new THREE.MeshStandardMaterial({ color: 0xb99a5e, roughness: 0.5, metalness: 0.55, flatShading: true }); });

    // 바닥 받침
    var base = new THREE.Mesh(new THREE.CylinderGeometry(R + 2.8, R + 3.6, 1.6, 64), stoneDark);
    base.position.y = -0.82;
    base.receiveShadow = true;
    scene.add(base);

    // 진영 바닥 (파랑 / 빨강)
    var floorBlue = new THREE.MeshStandardMaterial({ color: 0x0b1f36, roughness: 0.96, metalness: 0.03, flatShading: true });
    var floorRed = new THREE.MeshStandardMaterial({ color: 0x2c100d, roughness: 0.96, metalness: 0.03, flatShading: true });
    var blueHalf = new THREE.Mesh(new THREE.CircleGeometry(R, 64, 0, Math.PI), floorBlue);
    blueHalf.rotation.x = -Math.PI / 2;
    blueHalf.receiveShadow = true;
    scene.add(blueHalf);
    var redHalf = new THREE.Mesh(new THREE.CircleGeometry(R, 64, Math.PI, Math.PI), floorRed);
    redHalf.rotation.x = -Math.PI / 2;
    redHalf.position.y = 0.001;
    redHalf.receiveShadow = true;
    scene.add(redHalf);

    // 중앙선
    var cl = new THREE.Mesh(new THREE.BoxGeometry(R * 2, 0.05, 0.22), trim);
    cl.position.y = 0.02;
    scene.add(cl);

    // 바닥 원형 장식
    var ring1 = new THREE.Mesh(new THREE.RingGeometry(4.7, 5.05, 64), trim);
    ring1.rotation.x = -Math.PI / 2;
    ring1.position.y = 0.012;
    scene.add(ring1);
    var ring2 = new THREE.Mesh(new THREE.RingGeometry(10.5, 10.72, 72), new THREE.MeshStandardMaterial({
      color: 0x3c4a5c, roughness: 0.8, metalness: 0.3, flatShading: true
    }));
    ring2.rotation.x = -Math.PI / 2;
    ring2.position.y = 0.012;
    scene.add(ring2);

    // 외곽 테두리
    var rim = new THREE.Mesh(new THREE.TorusGeometry(R + 0.15, 0.26, 6, 80), stone);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.06;
    rim.receiveShadow = true;
    rim.castShadow = true;
    scene.add(rim);

    // 외벽
    var wall = new THREE.Mesh(
      new THREE.CylinderGeometry(R + 2.4, R + 2.4, 3.4, 64, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x161d29, roughness: 1, metalness: 0, side: THREE.BackSide, flatShading: true })
    );
    wall.position.y = 1.7;
    wall.receiveShadow = true;
    scene.add(wall);

    // 성벽 총안
    var merlonGeo = new THREE.BoxGeometry(1.05, 1.0, 0.9);
    for (var i = 0; i < 36; i++) {
      if (i % 3 === 1) continue;
      var a = (i / 36) * Math.PI * 2;
      var m = new THREE.Mesh(merlonGeo, stoneDark);
      m.position.set(Math.cos(a) * (R + 2.35), 3.9, Math.sin(a) * (R + 2.35));
      m.rotation.y = -a;
      m.castShadow = true;
      scene.add(m);
    }

    // 기둥 + 횃불
    var pillarGeo = new THREE.CylinderGeometry(0.62, 0.78, 6.4, 8);
    var capGeo = new THREE.BoxGeometry(1.7, 0.42, 1.7);
    var flameGeo = new THREE.ConeGeometry(0.24, 0.72, 6);
    for (var p = 0; p < 8; p++) {
      var ang = (p / 8) * Math.PI * 2 + Math.PI / 8;
      var px = Math.cos(ang) * (R + 1.35);
      var pz = Math.sin(ang) * (R + 1.35);
      var col = new THREE.Mesh(pillarGeo, stone);
      col.position.set(px, 3.2, pz);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
      var cap = new THREE.Mesh(capGeo, stone);
      cap.position.set(px, 6.5, pz);
      cap.castShadow = true;
      scene.add(cap);

      var flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({
        color: 0xffa63d, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      flame.position.set(px, 7.15, pz);
      scene.add(flame);
      var glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: dotTexture(), color: 0xff9a3c, transparent: true, opacity: 0.4,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      glow.scale.set(2.0, 2.0, 1);
      glow.position.set(px, 7.15, pz);
      scene.add(glow);

      var item = { flame: flame, glow: glow, light: null, seed: Math.random() * 10 };
      if (p % 2 === 0) {
        var pl = new THREE.PointLight(0xff9a45, 1.0, 18, 2);
        pl.position.set(px, 7.0, pz);
        scene.add(pl);
        item.light = pl;
      }
      torches.push(item);
    }

    // 진영 깃발
    var bannerGeo = new THREE.PlaneGeometry(4.6, 2.5, 1, 1);
    var bannerBlue = new THREE.Mesh(bannerGeo, new THREE.MeshStandardMaterial({
      color: 0x2f6ec4, roughness: 0.9, metalness: 0.05, side: THREE.DoubleSide, flatShading: true
    }));
    bannerBlue.position.set(0, 2.5, -(R + 2.2));
    scene.add(bannerBlue);
    var bannerRed = new THREE.Mesh(bannerGeo, new THREE.MeshStandardMaterial({
      color: 0xb33a2c, roughness: 0.9, metalness: 0.05, side: THREE.DoubleSide, flatShading: true
    }));
    bannerRed.position.set(0, 2.5, R + 2.2);
    bannerRed.rotation.y = Math.PI;
    scene.add(bannerRed);
    var emblemGeo = new THREE.PlaneGeometry(1.1, 1.1);
    var emblemB = new THREE.Mesh(emblemGeo, new THREE.MeshBasicMaterial({ color: 0x9ecbff, transparent: true, opacity: 0.55 }));
    emblemB.position.set(0, 2.6, -(R + 2.15));
    scene.add(emblemB);
    var emblemR = new THREE.Mesh(emblemGeo, new THREE.MeshBasicMaterial({ color: 0xffc0b4, transparent: true, opacity: 0.55 }));
    emblemR.position.set(0, 2.6, R + 2.15);
    emblemR.rotation.y = Math.PI;
    scene.add(emblemR);

    // 진영 표시 링
    spawnRings.push(makeSpawnRing(0x5eb4ff, 0, -(R * 0.68)));
    spawnRings.push(makeSpawnRing(0xff6a52, 0, R * 0.68));

    buildScenery();
    initParticles();
    initFx();
    A.addDust();
  };

  function makeSpawnRing(color, x, z) {
    var m = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.5, 40),
      new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.03, z);
    scene.add(m);
    return m;
  }

  function buildScenery() {
    var rockGeo = new THREE.DodecahedronGeometry(1, 0);
    var rockMat = standard(0x2a3140, 1);
    var rocks = new THREE.InstancedMesh(rockGeo, rockMat, 46);
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (var i = 0; i < 46; i++) {
      var a = Math.random() * Math.PI * 2;
      var r = 23 + Math.random() * 34;
      var sc = 0.7 + Math.random() * 2.4;
      p.set(Math.cos(a) * r, -0.4 + Math.random() * 0.8, Math.sin(a) * r);
      q.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
      s.set(sc, sc * (0.6 + Math.random() * 0.7), sc);
      m4.compose(p, q, s);
      rocks.setMatrixAt(i, m4);
    }
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    rocks.frustumCulled = false;
    scene.add(rocks);

    var pineGeo = new THREE.ConeGeometry(1.5, 5.0, 6);
    var pineMat = standard(0x1d3a33, 1);
    var trunkGeo = new THREE.CylinderGeometry(0.26, 0.34, 1.8, 5);
    var trunkMat = standard(0x2a2119, 1);
    var pines = new THREE.InstancedMesh(pineGeo, pineMat, 34);
    var trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 34);
    for (var k = 0; k < 34; k++) {
      var ang = Math.random() * Math.PI * 2;
      var rad = 26 + Math.random() * 26;
      var y0 = 0.3 + Math.random() * 1.2;
      var ss = 0.8 + Math.random() * 1.1;
      var rot = Math.random() * 3;
      p.set(Math.cos(ang) * rad, y0 + 2.4 * ss, Math.sin(ang) * rad);
      q.setFromEuler(new THREE.Euler(0, rot, 0));
      s.set(ss, ss, ss);
      m4.compose(p, q, s);
      pines.setMatrixAt(k, m4);
      p.set(Math.cos(ang) * rad, y0 + 0.4, Math.sin(ang) * rad);
      m4.compose(p, q, s);
      trunks.setMatrixAt(k, m4);
    }
    pines.castShadow = true; pines.frustumCulled = false; scene.add(pines);
    trunks.castShadow = true; trunks.frustumCulled = false; scene.add(trunks);

    // 분홍 꽃나무 (원경 포인트)
    var bloomGeo = new THREE.IcosahedronGeometry(1.7, 0);
    var bloomMat = new THREE.MeshStandardMaterial({ color: 0xd07f9e, roughness: 0.95, flatShading: true, emissive: 0x35141f, emissiveIntensity: 0.5 });
    var blooms = new THREE.InstancedMesh(bloomGeo, bloomMat, 16);
    for (var b = 0; b < 16; b++) {
      var ba = Math.random() * Math.PI * 2;
      var br = 25 + Math.random() * 18;
      var bs = 1 + Math.random() * 1.3;
      p.set(Math.cos(ba) * br, 1.6 + Math.random() * 2.4, Math.sin(ba) * br);
      q.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
      s.set(bs, bs * 0.8, bs);
      m4.compose(p, q, s);
      blooms.setMatrixAt(b, m4);
    }
    blooms.castShadow = true; blooms.frustumCulled = false; scene.add(blooms);
  }

  /* ------------------------- 파티클 ------------------------- */
  var P_MAX = 700, pGeo, pPos, pCol, pVel, pLife, pLifeMax, pSize, pPoints, pHead = 0;

  function dotTexture() {
    if (matCache['dotsprite']) return matCache['dotsprite'];
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,.85)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    var t = new THREE.CanvasTexture(c);
    matCache['dotsprite'] = t;
    return t;
  }

  function initParticles() {
    pPos = new Float32Array(P_MAX * 3);
    pCol = new Float32Array(P_MAX * 3);
    pVel = new Float32Array(P_MAX * 3);
    pLife = new Float32Array(P_MAX);
    pLifeMax = new Float32Array(P_MAX);
    for (var i = 0; i < P_MAX; i++) pPos[i * 3 + 1] = -999;
    pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    pPoints = new THREE.Points(pGeo, new THREE.PointsMaterial({
      size: 0.3, map: dotTexture(), vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    }));
    pPoints.frustumCulled = false;
    scene.add(pPoints);
  }

  var tmpColor = new THREE.Color();
  function emit(x, y, z, count, color, speed, life, spread, up) {
    tmpColor.set(color);
    for (var i = 0; i < count; i++) {
      var idx = pHead;
      pHead = (pHead + 1) % P_MAX;
      var th = Math.random() * Math.PI * 2;
      var ph = Math.acos(Math.random() * 2 - 1);
      var sp = speed * (0.35 + Math.random());
      pPos[idx * 3] = x;
      pPos[idx * 3 + 1] = y;
      pPos[idx * 3 + 2] = z;
      pVel[idx * 3] = Math.sin(ph) * Math.cos(th) * sp * (spread || 1);
      pVel[idx * 3 + 1] = Math.cos(ph) * sp * (up === undefined ? 1 : up) + (up ? 1.5 : 0);
      pVel[idx * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp * (spread || 1);
      pLife[idx] = pLifeMax[idx] = life * (0.6 + Math.random() * 0.7);
      pCol[idx * 3] = tmpColor.r;
      pCol[idx * 3 + 1] = tmpColor.g;
      pCol[idx * 3 + 2] = tmpColor.b;
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
  }

  function updateParticles(dt) {
    if (!pGeo) return;
    var changed = false;
    for (var i = 0; i < P_MAX; i++) {
      if (pLife[i] <= 0) continue;
      pLife[i] -= dt;
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -999; changed = true; continue; }
      pVel[i * 3 + 1] -= 12 * dt;
      pPos[i * 3] += pVel[i * 3] * dt;
      pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
      pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      if (pPos[i * 3 + 1] < 0.05) { pPos[i * 3 + 1] = 0.05; pVel[i * 3 + 1] *= -0.35; pVel[i * 3] *= 0.7; pVel[i * 3 + 2] *= 0.7; }
      changed = true;
    }
    if (changed) pGeo.attributes.position.needsUpdate = true;
  }

  /* ------------------------- 이펙트 (검기/충격파/빔/플래시) ------------------------- */
  var fxList = [];

  function initFx() {
    for (var i = 0; i < 10; i++) {
      var arc = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 1.0, 22, 1, -0.75, 1.5),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      arc.visible = false;
      arc.rotation.order = 'YXZ';
      scene.add(arc);
      fxList.push({ mesh: arc, kind: 'arc', t: 0, dur: 0.28, from: 1, to: 2.4 });
    }
    for (var j = 0; j < 8; j++) {
      var ring = new THREE.Mesh(
        new THREE.RingGeometry(0.72, 1.0, 40),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
      );
      ring.visible = false;
      ring.rotation.x = -Math.PI / 2;
      scene.add(ring);
      fxList.push({ mesh: ring, kind: 'ring', t: 0, dur: 0.5, from: 0.4, to: 4.4 });
    }
    for (var k = 0; k < 8; k++) {
      var beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, 1, 5, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
      );
      beam.visible = false;
      scene.add(beam);
      fxList.push({ mesh: beam, kind: 'beam', t: 0, dur: 0.22 });
    }
    for (var f = 0; f < 10; f++) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: dotTexture(), color: 0xffffff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      sp.visible = false;
      scene.add(sp);
      fxList.push({ mesh: sp, kind: 'flash', t: 0, dur: 0.26, from: 0.6, to: 2.2 });
    }
  }

  function grab(kind) {
    for (var i = 0; i < fxList.length; i++) {
      if (fxList[i].kind === kind && fxList[i].t <= 0) return fxList[i];
    }
    return null;
  }

  A.slash = function (x, y, z, yaw, radius, color, dur) {
    var it = grab('arc');
    if (!it) return;
    var m = it.mesh;
    m.visible = true;
    m.material.color.set(color || 0xbfe0ff);
    var ak = 1;
    if (camera) {
      var adx = x - camera.position.x, adz = z - camera.position.z;
      ak = clamp((Math.sqrt(adx * adx + adz * adz) - 1.0) / 4, 0.22, 1);
    }
    it.op = 0.6 * ak;
    m.material.opacity = it.op;
    m.position.set(x, y, z);
    m.rotation.set(-Math.PI / 2, yaw + Math.PI / 2, 0);
    m.scale.setScalar(radius);
    it.t = it.dur = dur || 0.26;
    it.from = radius * 0.75;
    it.to = radius * 1.18;
  };

  A.ring = function (x, y, z, radius, color) {
    var it = grab('ring');
    if (!it) return;
    var m = it.mesh;
    m.visible = true;
    m.material.color.set(color || 0xffc78a);
    var rScale = 1;
    if (camera) {
      var rdx = x - camera.position.x, rdz = z - camera.position.z;
      var rd = Math.sqrt(rdx * rdx + rdz * rdz);
      rScale = clamp(rd / 9, 0.3, 1);
    }
    m.material.opacity = 0.42;
    m.position.set(x, y || 0.06, z);
    m.scale.setScalar(radius * 0.3 * rScale);
    it.t = it.dur = 0.45;
    it.to = radius * rScale;
  };

  A.beam = function (ax, ay, az, bx, by, bz, color) {
    var it = grab('beam');
    if (!it) return;
    var m = it.mesh;
    var dx = bx - ax, dy = by - ay, dz = bz - az;
    var len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 0.01) return;
    m.visible = true;
    m.material.color.set(color || 0x9ec8ff);
    m.material.opacity = 0.95;
    m.position.set(ax + dx / 2, ay + dy / 2, az + dz / 2);
    var dir = new THREE.Vector3(dx / len, dy / len, dz / len);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    m.scale.set(1, len, 1);
    it.t = it.dur = 0.2;
  };

  A.flash = function (x, y, z, color, size) {
    var it = grab('flash');
    if (!it) return;
    var m = it.mesh;
    var s0 = size || 1.4;
    if (camera) {
      var dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z;
      var d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      s0 *= clamp(d / 8, 0.18, 1);
      if (d < 1.2) return;
    }
    m.visible = true;
    m.material.color.set(color || 0xffffff);
    m.material.opacity = 0.8;
    m.position.set(x, y, z);
    m.scale.set(s0, s0, 1);
    it.t = it.dur = 0.22;
    it.from = s0 * 0.6;
    it.to = s0 * 1.5;
  };

  A.hitSparks = function (x, y, z, color) {
    emit(x, y, z, 16, color || 0xffd08a, 7, 0.42, 1, 0.4);
    A.flash(x, y, z, color || 0xffd08a, 0.85);
  };

  A.dustPuff = function (x, z, color) {
    emit(x, 0.15, z, 10, color || 0xc9d6e6, 3.2, 0.5, 1, 0.5);
  };

  function updateFx(dt) {
    for (var i = 0; i < fxList.length; i++) {
      var it = fxList[i];
      if (it.t <= 0) continue;
      it.t -= dt;
      var k = Math.max(0, it.t / it.dur);
      var m = it.mesh;
      if (it.kind === 'arc') {
        m.material.opacity = (it.op || 0.6) * k;
        var sc = it.to - (it.to - it.from) * (1 - k);
        m.scale.setScalar(sc);
      } else if (it.kind === 'ring') {
        m.material.opacity = 0.75 * k;
        m.scale.setScalar(it.to * (1 - k) + 0.3);
      } else if (it.kind === 'beam') {
        m.material.opacity = k;
      } else {
        m.material.opacity = 0.95 * k;
        var s2 = it.to - (it.to - it.from) * (1 - k);
        m.scale.set(s2, s2, 1);
      }
      if (it.t <= 0) { m.visible = false; it.t = 0; }
    }
  }

  /* ------------------------- 캐릭터 모델 ------------------------- */
  var PAL = {
    ally: { armor: 0x2c5488, dark: 0x1a2c44, trim: 0x8ec4ff, cloth: 0x24446e },
    enemy: { armor: 0x8b322a, dark: 0x45201c, trim: 0xffa899, cloth: 0x5d221d }
  };
  var CLASS_TINT = {
    soldier: 0xbcd8f2,
    guard: 0xe9c583,
    heavy: 0xd8893f,
    blade: 0xffc2d9,
    berserker: 0xff7a4a,
    mage: 0xa78bff
  };
  var CLASS_SCALE = { soldier: 1.0, guard: 1.06, heavy: 1.17, blade: 0.96, berserker: 0.97, mage: 1.02 };

  var geoCache = {};
  function geo(key, make) {
    if (!geoCache[key]) geoCache[key] = make();
    return geoCache[key];
  }

  function unitMaterials(team, cls) {
    var key = 'um_' + team + '_' + cls;
    if (matCache[key]) return matCache[key];
    var pal = PAL[team];
    var tint = CLASS_TINT[cls] || 0xffffff;
    var set = {
      armor: standard(pal.armor, 0.55, 0.35),
      dark: standard(pal.dark, 0.8, 0.2),
      trim: new THREE.MeshStandardMaterial({ color: pal.trim, emissive: pal.trim, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.6, flatShading: true }),
      accent: new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 0.5, roughness: 0.45, metalness: 0.35, flatShading: true }),
      steel: standard(0xd7dee8, 0.28, 0.85),
      skin: standard(0x8c5a44, 0.9, 0)
    };
    matCache[key] = set;
    return set;
  }

  // 로우폴리 기사 모델
  A.buildKnight = function (cls, team) {
    var baseM = unitMaterials(team, cls);
    var M = {
      armor: baseM.armor.clone(), dark: baseM.dark, trim: baseM.trim,
      accent: baseM.accent, steel: baseM.steel, skin: baseM.skin
    };
    var root = new THREE.Group();
    var body = new THREE.Group();
    root.add(body);

    var isMage = cls === 'mage';
    var isHeavy = cls === 'heavy';
    var hasShield = cls === 'guard' || isHeavy;

    var torsoGeo = geo('torso', function () { return new THREE.CylinderGeometry(0.33, 0.43, 0.86, 6); });
    var torso = new THREE.Mesh(torsoGeo, M.armor);
    torso.position.y = 1.3;
    torso.castShadow = true;
    body.add(torso);

    // 가슴 장갑
    var chest = new THREE.Mesh(geo('chest', function () { return new THREE.BoxGeometry(0.6, 0.4, 0.44); }), M.armor);
    chest.position.set(0, 1.56, 0.02);
    chest.castShadow = true;
    body.add(chest);
    var chestTrim = new THREE.Mesh(geo('chestTrim', function () { return new THREE.BoxGeometry(0.16, 0.34, 0.03); }), M.trim);
    chestTrim.position.set(0, 1.56, 0.245);
    body.add(chestTrim);

    // 허리 / 스커트
    var belt = new THREE.Mesh(geo('belt', function () { return new THREE.CylinderGeometry(0.45, 0.5, 0.2, 6); }), M.dark);
    belt.position.y = 0.9;
    belt.castShadow = true;
    body.add(belt);

    // 다리
    var legGeo = geo('leg', function () { return new THREE.BoxGeometry(0.21, 0.8, 0.23); });
    var legL = new THREE.Group(); legL.position.set(-0.17, 0.86, 0);
    var legLM = new THREE.Mesh(legGeo, M.dark); legLM.position.y = -0.4; legLM.castShadow = true;
    legL.add(legLM); body.add(legL);
    var legR = new THREE.Group(); legR.position.set(0.17, 0.86, 0);
    var legRM = new THREE.Mesh(legGeo, M.dark); legRM.position.y = -0.4; legRM.castShadow = true;
    legR.add(legRM); body.add(legR);
    var bootGeo = geo('boot', function () { return new THREE.BoxGeometry(0.24, 0.16, 0.34); });
    var bootL = new THREE.Mesh(bootGeo, M.armor); bootL.position.set(0, -0.78, 0.05); legL.add(bootL);
    var bootR = new THREE.Mesh(bootGeo, M.armor); bootR.position.set(0, -0.78, 0.05); legR.add(bootR);

    // 어깨
    var shGeo = geo('shoulder', function () { return new THREE.BoxGeometry(0.3, 0.22, 0.36); });
    var shL = new THREE.Mesh(shGeo, M.armor); shL.position.set(-0.44, 1.66, 0); shL.rotation.z = 0.16; shL.castShadow = true;
    var shR = new THREE.Mesh(shGeo, M.armor); shR.position.set(0.44, 1.66, 0); shR.rotation.z = -0.16; shR.castShadow = true;
    body.add(shL); body.add(shR);

    // 머리
    var head = new THREE.Group();
    head.position.set(0, 1.92, 0);
    body.add(head);
    var skull = new THREE.Mesh(geo('skull', function () { return new THREE.BoxGeometry(0.3, 0.3, 0.3); }), M.skin);
    skull.castShadow = true;
    head.add(skull);
    var helm = new THREE.Mesh(geo('helm', function () { return new THREE.BoxGeometry(0.36, 0.24, 0.38); }), M.armor);
    helm.position.y = 0.09;
    helm.castShadow = true;
    head.add(helm);
    var visor = new THREE.Mesh(geo('visor', function () { return new THREE.BoxGeometry(0.3, 0.07, 0.04); }), M.dark);
    visor.position.set(0, 0.02, 0.19);
    head.add(visor);
    var eye = new THREE.Mesh(geo('eye', function () { return new THREE.BoxGeometry(0.24, 0.028, 0.02); }), M.accent);
    eye.position.set(0, 0.02, 0.215);
    head.add(eye);

    if (isMage) {
      var hat = new THREE.Mesh(geo('hat', function () { return new THREE.ConeGeometry(0.3, 0.72, 6); }), M.accent);
      hat.position.y = 0.42;
      hat.castShadow = true;
      head.add(hat);
    } else {
      var plume = new THREE.Mesh(geo('plume', function () { return new THREE.BoxGeometry(0.055, 0.24, 0.3); }), M.trim);
      plume.position.set(0, 0.24, -0.03);
      plume.rotation.x = -0.12;
      plume.castShadow = true;
      head.add(plume);
    }

    // 오른팔 + 무기
    var armR = new THREE.Group();
    armR.position.set(0.46, 1.62, 0);
    body.add(armR);
    var upperGeo = geo('upperArm', function () { return new THREE.BoxGeometry(0.15, 0.46, 0.17); });
    var upperR = new THREE.Mesh(upperGeo, M.armor); upperR.position.y = -0.22; upperR.castShadow = true;
    armR.add(upperR);
    var foreGeo = geo('foreArm', function () { return new THREE.BoxGeometry(0.14, 0.4, 0.16); });
    var foreR = new THREE.Mesh(foreGeo, M.dark); foreR.position.set(0, -0.62, 0.02); foreR.castShadow = true;
    armR.add(foreR);
    var handGeo = geo('hand', function () { return new THREE.BoxGeometry(0.15, 0.15, 0.15); });
    var handR = new THREE.Mesh(handGeo, M.dark); handR.position.set(0, -0.84, 0.04);
    armR.add(handR);

    var weapon = new THREE.Group();
    weapon.position.set(0, -0.86, 0.06);
    armR.add(weapon);

    if (isMage) {
      var staff = new THREE.Mesh(geo('staff', function () { return new THREE.CylinderGeometry(0.035, 0.045, 1.7, 6); }), M.dark);
      staff.position.y = 0.35;
      staff.castShadow = true;
      weapon.add(staff);
      var orb = new THREE.Mesh(geo('orb', function () { return new THREE.IcosahedronGeometry(0.15, 0); }),
        new THREE.MeshStandardMaterial({ color: 0xa78bff, emissive: 0x8b6cff, emissiveIntensity: 1.6, roughness: 0.3, flatShading: true }));
      orb.position.y = 1.22;
      weapon.add(orb);
      var orbLight = new THREE.PointLight(0x9d7bff, 0.7, 5, 2);
      orbLight.position.y = 1.22;
      weapon.add(orbLight);
    } else {
      var bladeW = isHeavy ? 0.12 : (cls === 'blade' ? 0.055 : 0.08);
      var bladeH = isHeavy ? 1.2 : 1.0;
      var blade = new THREE.Mesh(
        geo('blade_' + cls, function () { return new THREE.BoxGeometry(bladeW, bladeH, 0.2); }),
        M.steel
      );
      blade.position.y = 0.62;
      blade.castShadow = true;
      weapon.add(blade);
      var tip = new THREE.Mesh(geo('tip_' + cls, function () { return new THREE.ConeGeometry(0.1, 0.24, 4); }), M.steel);
      tip.position.y = 0.62 + bladeH / 2 + 0.09;
      tip.rotation.y = Math.PI / 4;
      weapon.add(tip);
      var guard = new THREE.Mesh(geo('guard_' + cls, function () { return new THREE.BoxGeometry(isHeavy ? 0.42 : 0.3, 0.07, 0.13); }), M.trim);
      guard.position.y = 0.06;
      weapon.add(guard);
      var grip = new THREE.Mesh(geo('grip', function () { return new THREE.CylinderGeometry(0.045, 0.045, 0.24, 6); }), M.dark);
      grip.position.y = -0.1;
      weapon.add(grip);
      if (cls === 'berserker') {
        var dagger = new THREE.Mesh(geo('dagger', function () { return new THREE.BoxGeometry(0.05, 0.5, 0.12); }), M.steel);
        dagger.position.set(0.12, 0.3, 0.12);
        dagger.rotation.z = 0.15;
        weapon.add(dagger);
      }
    }

    // 왼팔 (+ 방패)
    var armL = new THREE.Group();
    armL.position.set(-0.46, 1.62, 0);
    body.add(armL);
    var upperL = new THREE.Mesh(upperGeo, M.armor); upperL.position.y = -0.22; upperL.castShadow = true;
    armL.add(upperL);
    var foreL = new THREE.Mesh(foreGeo, M.dark); foreL.position.set(0, -0.62, 0.02); foreL.castShadow = true;
    armL.add(foreL);
    var handL = new THREE.Mesh(handGeo, M.dark); handL.position.set(0, -0.84, 0.04);
    armL.add(handL);
    if (hasShield) {
      var shield = new THREE.Mesh(geo('shield', function () { return new THREE.BoxGeometry(0.09, 0.82, 0.6); }), M.armor);
      shield.position.set(-0.12, -0.6, 0.1);
      shield.rotation.z = 0.08;
      shield.castShadow = true;
      armL.add(shield);
      var shieldTrim = new THREE.Mesh(geo('shieldTrim', function () { return new THREE.BoxGeometry(0.04, 0.5, 0.1); }), M.trim);
      shieldTrim.position.set(-0.18, -0.6, 0.3);
      armL.add(shieldTrim);
    }

    root.scale.setScalar(CLASS_SCALE[cls] || 1);
    return {
      root: root, body: body, legL: legL, legR: legR, armR: armR, armL: armL,
      weapon: weapon, head: head, mats: M
    };
  };

  // 1인칭 손 + 무기 (별도 씬)
  A.buildViewmodel = function (cls, team) {
    var M = unitMaterials(team, cls);
    var root = new THREE.Group();
    var pivot = new THREE.Group();
    root.add(pivot);

    var sleeve = new THREE.Mesh(geo('vmSleeve', function () { return new THREE.BoxGeometry(0.115, 0.115, 0.3); }), M.armor);
    sleeve.position.set(0.03, -0.08, 0.2);
    sleeve.rotation.x = 0.14;
    pivot.add(sleeve);
    var cuff = new THREE.Mesh(geo('vmCuff', function () { return new THREE.BoxGeometry(0.16, 0.16, 0.1); }), M.trim);
    cuff.position.set(0.01, -0.02, 0.05);
    pivot.add(cuff);
    var fist = new THREE.Mesh(geo('vmFist', function () { return new THREE.BoxGeometry(0.16, 0.15, 0.17); }), M.armor);
    fist.position.set(0, 0, -0.03);
    pivot.add(fist);

    var weapon = new THREE.Group();
    pivot.add(weapon);

    if (cls === 'mage') {
      var shaft = new THREE.Mesh(geo('vmShaft', function () { return new THREE.CylinderGeometry(0.026, 0.034, 1.5, 6); }), M.dark);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, 0.06, -0.62);
      weapon.add(shaft);
      var orb = new THREE.Mesh(geo('vmOrb', function () { return new THREE.IcosahedronGeometry(0.13, 0); }),
        new THREE.MeshStandardMaterial({ color: 0xb9a2ff, emissive: 0x9d7bff, emissiveIntensity: 2.2, roughness: 0.3, flatShading: true }));
      orb.position.set(0, 0.09, -1.34);
      weapon.add(orb);
      var og = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xa78bff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
      og.scale.set(0.9, 0.9, 1);
      og.position.set(0, 0.09, -1.34);
      weapon.add(og);
    } else {
      var isHeavy = cls === 'heavy';
      var bladeLen = isHeavy ? 1.25 : (cls === 'blade' ? 1.15 : 1.0);
      var blade = new THREE.Mesh(
        geo('vmBlade_' + cls, function () { return new THREE.BoxGeometry(isHeavy ? 0.11 : 0.07, bladeLen, isHeavy ? 0.06 : 0.05); }),
        new THREE.MeshStandardMaterial({ color: 0xcbd6e3, roughness: 0.28, metalness: 0.85, flatShading: true })
      );
      blade.position.set(0, 0.52, -0.02);
      weapon.add(blade);
      var tip = new THREE.Mesh(geo('vmTip_' + cls, function () { return new THREE.ConeGeometry(isHeavy ? 0.08 : 0.05, 0.2, 4); }), M.steel);
      tip.position.set(0, 0.52 + bladeLen / 2 + 0.08, -0.02);
      tip.rotation.y = Math.PI / 4;
      weapon.add(tip);
      var guard = new THREE.Mesh(geo('vmGuard_' + cls, function () { return new THREE.BoxGeometry(isHeavy ? 0.4 : 0.28, 0.06, 0.12); }), M.trim);
      guard.position.set(0, 0.0, -0.02);
      weapon.add(guard);
      var grip = new THREE.Mesh(geo('vmGrip', function () { return new THREE.CylinderGeometry(0.04, 0.04, 0.26, 6); }), M.dark);
      grip.position.set(0, -0.16, -0.02);
      weapon.add(grip);
      if (cls === 'berserker') {
        var d2 = new THREE.Mesh(geo('vmDagger', function () { return new THREE.BoxGeometry(0.05, 0.44, 0.04); }),
          new THREE.MeshStandardMaterial({ color: 0xdfe8f3, roughness: 0.25, metalness: 0.9, flatShading: true }));
        d2.position.set(0.03, 0.24, -0.05);
        weapon.add(d2);
      }
    }

    // 검 막기 보호막
    var guard = new THREE.Mesh(
      new THREE.RingGeometry(0.34, 0.52, 28, 1, -1.15, 2.3),
      new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    guard.position.set(0, -0.02, -0.78);
    guard.rotation.x = -0.08;
    guard.visible = false;
    // 카메라 공간에 두기 위해 root가 아닌 씬에 직접 붙인다 (game.js에서 add)

    // 기본 자세 (화면 우하단에 검끝이 앞으로 향하도록)
    root.position.set(0.42, -0.55, -1.25);
    root.rotation.set(-0.5, -0.75, 0.12);
    root.scale.setScalar(0.55);
    weapon.rotation.x = -0.1;

    return { root: root, pivot: pivot, weapon: weapon, guard: guard, base: { pos: root.position.clone(), rot: root.rotation.clone() } };
  };

  A.getScenes = function () { return { scene: scene, camera: camera, vmScene: vmScene, vmCamera: vmCamera }; };

  /* ------------------------- 투사체 메쉬 ------------------------- */
  A.makeProjectile = function (kind, color) {
    var g = new THREE.Group();
    if (kind === 'fire') {
      var core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0),
        new THREE.MeshBasicMaterial({ color: color || 0xffa14a }));
      g.add(core);
      var glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: dotTexture(), color: color || 0xffa14a, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      glow.scale.set(1.9, 1.9, 1);
      g.add(glow);
      g.userData.core = core;
    } else if (kind === 'wave') {
      var arc = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.62, 16, 1, -1.1, 2.2),
        new THREE.MeshBasicMaterial({ color: color || 0xbfe4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      arc.rotation.x = -Math.PI / 2;
      g.add(arc);
      var glow2 = new THREE.Sprite(new THREE.SpriteMaterial({
        map: dotTexture(), color: color || 0xbfe4ff, transparent: true, opacity: 0.7,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      glow2.scale.set(1.5, 1.5, 1);
      g.add(glow2);
    } else if (kind === 'ice') {
      var shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0),
        new THREE.MeshStandardMaterial({ color: 0xa8e8ff, emissive: 0x4fc9ff, emissiveIntensity: 1.4, roughness: 0.2, flatShading: true }));
      g.add(shard);
      var glow3 = new THREE.Sprite(new THREE.SpriteMaterial({
        map: dotTexture(), color: 0x7fdcff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      glow3.scale.set(1.7, 1.7, 1);
      g.add(glow3);
    } else {
      var ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 0),
        new THREE.MeshBasicMaterial({ color: color || 0xffd38a }));
      g.add(ball);
    }
    return g;
  };

  /* ------------------------- 프레임 갱신 ------------------------- */
  A.update = function (dt, t) {
    clockT = t;
    updateParticles(dt);
    updateFx(dt);

    for (var i = 0; i < torches.length; i++) {
      var tr = torches[i];
      var f = 0.82 + Math.sin(t * 9 + tr.seed) * 0.1 + Math.sin(t * 21 + tr.seed * 2) * 0.06;
      tr.flame.scale.set(1, f, 1);
      tr.glow.material.opacity = 0.3 + f * 0.12;
      if (tr.light) tr.light.intensity = f;
    }

    for (var s = 0; s < spawnRings.length; s++) {
      var ring = spawnRings[s];
      var pulse = 0.22 + Math.sin(t * 2.2 + s * 1.6) * 0.06;
      ring.material.opacity = pulse;
      ring.scale.setScalar(1 + Math.sin(t * 2.2 + s * 1.6) * 0.03);
    }

    if (dust) {
      var dp = dust.geometry.attributes.position;
      for (var d = 0; d < dp.count; d++) {
        dp.array[d * 3 + 1] += (0.18 + (d % 5) * 0.03) * dt;
        if (dp.array[d * 3 + 1] > 12) dp.array[d * 3 + 1] = 0.2;
      }
      dp.needsUpdate = true;
    }
  };

  A.render = function (firstPerson, vm) {
    renderer.clear();
    renderer.render(scene, camera);
    if (firstPerson && vm && vm.root.visible) {
      renderer.clearDepth();
      renderer.render(vmScene, vmCamera);
    }
  };

  A.addDust = function () {
    var n = 170;
    var g = new THREE.BufferGeometry();
    var arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var r = Math.random() * (R + 6);
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = Math.random() * 12;
      arr[i * 3 + 2] = Math.sin(a) * r;
    }
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    dust = new THREE.Points(g, new THREE.PointsMaterial({
      color: 0xd9e6ff, size: 0.09, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, map: dotTexture()
    }));
    dust.frustumCulled = false;
    scene.add(dust);
  };

  A.emit = emit;
  A.renderer = null;
  A.getCamera = function () { return camera; };
  A.getVM = function () { return vmScene; };
  return A;
})();
