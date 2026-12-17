/* ============================================================
   F1 RACING — car.js
   Procedural F1 car model + arcade vehicle physics + AI driver
   ============================================================ */
const CarFactory = (function () {
  'use strict';
  const glowTex = Track.texGlow();

  function mat(color, extra) {
    return new THREE.MeshLambertMaterial(Object.assign({ color: color }, extra || {}));
  }

  function create(team) {
    const g = new THREE.Group();
    const body = mat(team.hex);
    const bodyDark = mat(new THREE.Color(team.hex).multiplyScalar(0.72).getHex());
    const carbon = mat(0x181c22);
    const white = mat(0xf0f2f5);
    const rubber = mat(0x121316);

    function box(w, h, d, m, x, y, z) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      g.add(mesh);
      return mesh;
    }

    // floor / chassis
    box(0.86, 0.10, 3.1, carbon, 0, 0.22, -0.1);
    box(0.84, 0.36, 2.9, body, 0, 0.46, -0.2);
    // nose
    box(0.42, 0.24, 1.45, body, 0, 0.40, 1.95);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.2, 0.9, 4), body);
    tip.rotation.x = Math.PI / 2; tip.rotation.z = Math.PI / 4;
    tip.position.set(0, 0.38, 2.62);
    g.add(tip);
    // front wing
    box(1.86, 0.06, 0.52, carbon, 0, 0.17, 2.66);
    box(1.72, 0.05, 0.24, carbon, 0, 0.26, 2.5);
    box(0.06, 0.30, 0.56, body, 0.93, 0.29, 2.66);
    box(0.06, 0.30, 0.56, body, -0.93, 0.29, 2.66);
    // sidepods
    box(0.40, 0.34, 1.55, body, 0.62, 0.50, -0.35);
    box(0.40, 0.34, 1.55, body, -0.62, 0.50, -0.35);
    box(0.30, 0.18, 0.5, carbon, 0.62, 0.67, -1.15);
    box(0.30, 0.18, 0.5, carbon, -0.62, 0.67, -1.15);
    // cockpit + halo + helmet
    box(0.58, 0.10, 0.95, carbon, 0, 0.66, 0.28);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.042, 5, 12, Math.PI), carbon);
    halo.position.set(0, 0.80, 0.42);
    g.add(halo);
    const haloPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), carbon);
    haloPillar.position.set(0, 0.72, 0.80);
    g.add(haloPillar);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), white);
    helmet.position.set(0, 0.80, 0.22);
    g.add(helmet);
    // airbox / engine cover
    box(0.40, 0.34, 0.62, body, 0, 0.86, -0.62);
    box(0.44, 0.10, 2.0, bodyDark, 0, 0.70, -1.3);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.1), carbon);
    intake.position.set(0, 0.98, -0.32);
    g.add(intake);
    // rear wing
    box(1.12, 0.06, 0.44, carbon, 0, 1.02, -2.18);
    box(1.06, 0.05, 0.20, body, 0, 1.14, -2.30);
    box(0.05, 0.42, 0.56, body, 0.57, 0.93, -2.18);
    box(0.05, 0.42, 0.56, body, -0.57, 0.93, -2.18);
    box(0.9, 0.05, 0.22, carbon, 0, 0.62, -2.42);
    // rear light
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.07),
      new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    light.position.set(0, 0.55, -2.46);
    g.add(light);

    // wheels
    const wheels = [];
    function wheel(x, z, r, w, front) {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), rubber);
      tire.rotation.z = Math.PI / 2;
      pivot.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10),
        mat(front ? 0xb9bec7 : 0x9aa0a8));
      rim.rotation.z = Math.PI / 2;
      pivot.add(rim);
      g.add(pivot);
      wheels.push({ pivot: pivot, front: front, r: r });
      return pivot;
    }
    wheel(0.90, 1.72, 0.345, 0.36, true);
    wheel(-0.90, 1.72, 0.345, 0.36, true);
    wheel(0.94, -1.55, 0.395, 0.46, false);
    wheel(-0.94, -1.55, 0.395, 0.46, false);

    // blob shadow
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.7),
      new THREE.MeshBasicMaterial({ map: glowTex, color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.045;
    g.add(shadow);

    // boost flames (hidden until boost)
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa23a, transparent: true, opacity: 0.9, depthWrite: false });
    const flameGeo = new THREE.ConeGeometry(0.16, 1.5, 6);
    const flames = [];
    for (const x of [-0.22, 0.22]) {
      const f = new THREE.Mesh(flameGeo, flameMat.clone());
      f.rotation.x = -Math.PI / 2;
      f.position.set(x, 0.45, -2.9);
      f.visible = false;
      g.add(f);
      flames.push(f);
    }

    // shield bubble
    const shield = new THREE.Mesh(new THREE.SphereGeometry(3.0, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    shield.position.y = 0.6;
    shield.visible = false;
    g.add(shield);

    g.traverse(o => { if (o.isMesh) { o.frustumCulled = true; } });

    return { group: g, wheels, flames, shield, light };
  }

  return { create };
})();

/* ============================================================
   Vehicle physics + AI
   ============================================================ */
const CarPhysics = (function () {
  'use strict';
  const HW = Track.EDGE;

  const BASE_MAX = 84;      // m/s ≈ 302 km/h
  const BOOST_MAX = 106;    // m/s ≈ 382 km/h
  const ACCEL = 27;

  function step(c, dt, ctrl) {
    const boosting = !!c.boostOn || c.turboT > 0;

    let maxV = boosting ? BOOST_MAX : BASE_MAX;
    if (c.drs && !boosting) maxV += 5;
    let accel = ACCEL * (boosting ? 2.15 : 1);
    if (c.slowT > 0) { maxV *= 0.60; accel *= 0.5; }
    if (c.slipT > 0) { maxV *= 0.72; accel *= 0.7; }
    if (c.offTrack) { maxV = Math.min(maxV, 33); accel *= 0.42; }

    // throttle / brake
    if (ctrl.throttle > 0) {
      const f = Math.max(0, 1 - Math.pow(c.v / maxV, 2.2));
      c.v += ctrl.throttle * accel * f * dt;
    }
    if (ctrl.brake > 0) {
      c.v -= ctrl.brake * 46 * dt;
    }
    if (ctrl.throttle <= 0 && ctrl.brake <= 0) {
      c.v -= c.v * 0.30 * dt;
    }
    if (c.v > maxV) c.v -= (c.v - maxV) * 4.0 * dt;
    if (c.v < 0) c.v = 0;

    // steering (speed sensitive)
    const sf = 1 - 0.56 * Math.min(1, c.v / 92);
    let yawRate = ctrl.steer * 2.10 * sf;
    if (c.drifting) yawRate *= 1.34;
    if (c.slipT > 0) {
      yawRate *= 1.5;
      c.yaw += Math.sin(c.time * 17) * dt * 0.9;
    }
    c.yaw += yawRate * dt;
    if (c.drifting) c.v -= c.v * 0.12 * dt * Math.abs(ctrl.steer);

    // move
    c.x += Math.sin(c.yaw) * c.v * dt;
    c.z += Math.cos(c.yaw) * c.v * dt;
    c.time += dt;

    // wheels
    const spin = (c.v * dt) / 0.37;
    for (const w of c.wheels) {
      w.pivot.rotation.x -= spin;
      if (w.front) w.pivot.rotation.y = ctrl.steer * 0.38;
    }
  }

  /* ----- track constraint: off-track, walls ----- */
  function constrain(c) {
    const n = Track.nearest(c.x, c.z, c.idx);
    c.idx = n.idx;
    c.s = n.s;
    c.off = n.off;
    const absOff = Math.abs(n.off);
    c.offTrack = absOff > HW + 0.15;

    const wall = Track.BARRIER_OFF - 0.5;
    if (absOff > wall) {
      const p = Track.pts[n.idx];
      const sign = n.off > 0 ? 1 : -1;
      const lim = wall * sign;
      c.x = p.x + p.nx * lim;
      c.z = p.z + p.nz * lim;
      if (c.v > 4) {
        c.hitT = 0.35;
        c.v *= 0.42;
      }
      // nudge the heading back along the track
      const tw = Math.atan2(p.tx, p.tz);
      let d = tw - c.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      c.yaw += d * 0.25;
    }
  }

  /* ----- AI driver ----- */
  function aiDrive(c, dt, cars, aiCfg) {
    const look = 11 + c.v * 0.62;
    const target = Track.sampleAt(c.s + look);

    // racing line: hug the inside of the upcoming bend
    let curvSum = 0;
    for (let d = 6; d < 46; d += 8) curvSum += Track.sampleAt(c.s + d).curv;
    const lane = Math.max(-1, Math.min(1, curvSum * 900)) * (HW - 2.6) * 0.85;
    let tx = target.x + target.nx * lane;
    let tz = target.z + target.nz * lane;

    // avoid the car directly ahead
    let brakeForCar = 0;
    for (const o of cars) {
      if (o === c) continue;
      const dx = o.x - c.x, dz = o.z - c.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 16) continue;
      const fwd = (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw));
      if (fwd < 0.5) continue;
      const lat = (dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw));
      if (Math.abs(lat) < 2.6) {
        brakeForCar = Math.max(brakeForCar, 1 - dist / 16);
        tx += (-lat > 0 ? 1 : -1) * 0.0;
      }
    }

    const desired = Math.atan2(tx - c.x, tz - c.z);
    let diff = desired - c.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    let steer = Math.max(-1, Math.min(1, diff * 2.4));

    // corner speed planning
    let vTarget = BASE_MAX * c.speedMul;
    let dist = 0;
    for (let d = 4; d < 150; d += 6) {
      const p = Track.sampleAt(c.s + d);
      if (Math.abs(p.curv) < 1e-5) { dist = d; continue; }
      const vc = Math.sqrt(aiCfg.latAccel / Math.abs(p.curv)) * c.speedMul;
      const allowed = Math.sqrt(vc * vc + 2 * 34 * d);
      if (allowed < vTarget) vTarget = allowed;
    }
    if (brakeForCar > 0) vTarget *= (1 - 0.35 * brakeForCar);

    c.ctrl.throttle = c.v < vTarget ? 1 : 0;
    c.ctrl.brake = c.v > vTarget + 2.5 ? 0.85 : 0;
    c.ctrl.steer = steer;
    // small racing-line wobble to look human
    c.ctrl.steer += Math.sin(c.time * 0.9 + c.slot * 2.1) * 0.05;

    // boost decision is handled by the race loop (updateBoost)
    c.wantBoost = false;
    return c.ctrl;
  }

  return { step, constrain, aiDrive, BASE_MAX, BOOST_MAX };
})();
