/* ============================================================
   F1 RACING — audio.js
   Web Audio synth: engine, wind, boost, beeps, UI feedback
   ============================================================ */
const GameAudio = (function () {
  'use strict';
  let ctx = null, master = null;
  let engA = null, engB = null, engC = null, engGain = null, engFilter = null;
  let windSrc = null, windGain = null, windFilter = null;
  let muted = false, ready = false;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.85;
    master.connect(ctx.destination);

    // engine: three detuned saws -> lowpass -> gain
    engGain = ctx.createGain(); engGain.gain.value = 0.0;
    engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass'; engFilter.frequency.value = 900; engFilter.Q.value = 3;
    engFilter.connect(engGain);
    engGain.connect(master);

    const mk = (type, detune, vol) => {
      const o = ctx.createOscillator();
      o.type = type; o.detune.value = detune;
      const g = ctx.createGain(); g.gain.value = vol;
      o.connect(g); g.connect(engFilter); o.start();
      return o;
    };
    engA = mk('sawtooth', 0, 0.34);
    engB = mk('sawtooth', 9, 0.22);
    engC = mk('square', -1200, 0.18);

    // wind / tyre noise
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    windSrc = ctx.createBufferSource();
    windSrc.buffer = buf; windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 1100; windFilter.Q.value = 0.7;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(master);
    windSrc.start();

    ready = true;
  }

  function setEngine(rpm, load, active) {
    if (!ready) return;
    const t = ctx.currentTime;
    const f = 48 + rpm * 240;
    engA.frequency.setTargetAtTime(f, t, 0.05);
    engB.frequency.setTargetAtTime(f * 1.005, t, 0.05);
    engC.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    engFilter.frequency.setTargetAtTime(420 + load * 2400 + rpm * 900, t, 0.08);
    engGain.gain.setTargetAtTime(active ? 0.075 + load * 0.075 : 0.0, t, 0.1);
  }

  function setWind(v01, drift) {
    if (!ready) return;
    const t = ctx.currentTime;
    windGain.gain.setTargetAtTime(Math.min(0.16, v01 * 0.13 + (drift ? 0.05 : 0)), t, 0.12);
    windFilter.frequency.setTargetAtTime(700 + v01 * 1500, t, 0.15);
  }

  function tone(freq, dur, type, vol, glideTo) {
    if (!ready) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, f0, f1, vol, q) {
    if (!ready) return;
    const t = ctx.currentTime;
    const len = Math.ceil(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q || 1.4;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur);
  }

  const api = {
    init: init,
    setEngine: setEngine,
    setWind: setWind,
    startBeep: function () { tone(660, 0.09, 'square', 0.14); },
    goBeep: function () { tone(1040, 0.45, 'square', 0.2); tone(1560, 0.45, 'triangle', 0.08); },
    shift: function () { tone(180, 0.05, 'square', 0.05, 120); },
    boostReady: function () { tone(880, 0.12, 'triangle', 0.14); setTimeout(() => tone(1320, 0.18, 'triangle', 0.14), 110); },
    boost: function () { noiseBurst(0.55, 320, 3200, 0.30, 1.1); tone(90, 0.4, 'sawtooth', 0.10, 220); },
    pickup: function () { tone(1050, 0.07, 'square', 0.10); setTimeout(() => tone(1500, 0.09, 'square', 0.09), 60); },
    itemUse: function () { noiseBurst(0.35, 200, 1400, 0.22, 1.6); },
    zap: function () { tone(1400, 0.22, 'sawtooth', 0.16, 180); noiseBurst(0.25, 2000, 300, 0.16, 3); },
    hit: function () { noiseBurst(0.22, 160, 60, 0.28, 1.0); },
    slip: function () { noiseBurst(0.5, 900, 250, 0.18, 2.2); },
    record: function () { [880, 1174, 1568].forEach((f, i) => setTimeout(() => tone(f, 0.18, 'triangle', 0.13), i * 90)); },
    lap: function () { tone(1200, 0.08, 'triangle', 0.09); },
    mute: function (v) {
      muted = v;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.05);
    },
    isMuted: function () { return muted; },
    suspend: function () { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume: function () { if (ctx && ctx.state === 'suspended') ctx.resume(); }
  };
  return api;
})();
