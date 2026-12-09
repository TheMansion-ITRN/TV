/* Drum synthesizer: every sound is generated with the Web Audio API,
   so the app needs no sample files and works offline. */
window.Drums = (() => {
  let ctx = null, master, drumBus, clickBus, noiseBuf;

  function init() {
    if (ctx) return ctx;
    // iOS 17+: play through the ringer/silent switch like a music app
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* not supported */ }
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC({ latencyHint: 'interactive' });
    master = ctx.createGain();
    master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 4;
    comp.attack.value = 0.002;
    comp.release.value = 0.1;
    master.connect(comp);
    comp.connect(ctx.destination);
    drumBus = ctx.createGain();
    drumBus.connect(master);
    clickBus = ctx.createGain();
    clickBus.connect(master);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function env(t, peak, decay, attack = 0.001) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    return g;
  }

  function noise(t, dur) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur + 0.05);
    return s;
  }

  function filter(type, freq, q = 0.7) {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  function chain(...nodes) {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
    return nodes[nodes.length - 1];
  }

  function kick(t, v) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.08);
    chain(o, env(t, v * 1.1, 0.32), drumBus);
    o.start(t);
    o.stop(t + 0.4);
    // beater click: the "metal kick" attack
    chain(noise(t, 0.02), filter('highpass', 2500), env(t, v * 0.45, 0.018), drumBus);
  }

  function snare(t, v) {
    chain(noise(t, 0.25), filter('highpass', 1000), env(t, v * 0.75, 0.2), drumBus);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(170, t + 0.08);
    chain(o, env(t, v * 0.7, 0.11), drumBus);
    o.start(t);
    o.stop(t + 0.15);
  }

  const RATIOS = [2, 3, 4.16, 5.43, 6.79, 8.21];
  function metal(t, v, decay, fund, bp, hp) {
    const bpf = filter('bandpass', bp, 0.8);
    const hpf = filter('highpass', hp);
    const g = env(t, v, decay);
    chain(bpf, hpf, g, drumBus);
    RATIOS.forEach(r => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = fund * r;
      o.connect(bpf);
      o.start(t);
      o.stop(t + decay + 0.05);
    });
  }

  function hat(t, v) { metal(t, v * 0.35, 0.05, 40, 10000, 7000); }
  function openHat(t, v) { metal(t, v * 0.3, 0.35, 40, 10000, 7000); }
  function ride(t, v) {
    metal(t, v * 0.22, 0.8, 62, 6500, 3500);
    const o = ctx.createOscillator();
    o.frequency.value = 3150;
    chain(o, env(t, v * 0.06, 0.6), drumBus);
    o.start(t);
    o.stop(t + 0.65);
  }
  function crash(t, v) {
    metal(t, v * 0.22, 1.4, 45, 8000, 4000);
    chain(noise(t, 1.5), filter('highpass', 4500), env(t, v * 0.35, 1.3), drumBus);
  }
  function china(t, v) {
    metal(t, v * 0.2, 0.9, 55, 4200, 2500);
    chain(noise(t, 1.0), filter('bandpass', 3000, 1.5), env(t, v * 0.5, 0.8), drumBus);
  }
  function tom(t, v, f) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 1.6, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.12);
    chain(o, env(t, v * 0.9, 0.45), drumBus);
    o.start(t);
    o.stop(t + 0.5);
    chain(noise(t, 0.03), filter('lowpass', 3000), env(t, v * 0.2, 0.03), drumBus);
  }

  function click(t, accent, vol = 1) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = accent ? 1900 : 1200;
    chain(o, env(t, (accent ? 0.5 : 0.32) * vol, 0.045), clickBus);
    o.start(t);
    o.stop(t + 0.06);
  }

  const voices = {
    kk: kick, sn: snare, hh: hat, ho: openHat, rd: ride, cr: crash, ch: china,
    t1: (t, v) => tom(t, v, 200), t2: (t, v) => tom(t, v, 150), ft: (t, v) => tom(t, v, 95),
  };

  /* iOS only starts audio from inside a touch/click handler, and suspends it
     ("interrupted") after calls, Siri or backgrounding. Call this on every gesture. */
  function unlock() {
    init();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!unlock.done) {
      const b = ctx.createBuffer(1, 1, ctx.sampleRate);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
      unlock.done = true;
    }
    return ctx;
  }

  return {
    init,
    unlock,
    get ctx() { return ctx; },
    play(id, t, v = 0.8) { if (ctx && voices[id]) voices[id](Math.max(t, ctx.currentTime), v); },
    click(t, accent) { if (ctx) click(Math.max(t, ctx.currentTime), accent); },
    setVolumes({ master: m, drums, click: c }) {
      if (!ctx) return;
      if (m != null) master.gain.value = m;
      if (drums != null) drumBus.gain.value = drums;
      if (c != null) clickBus.gain.value = c;
    },
  };
})();
