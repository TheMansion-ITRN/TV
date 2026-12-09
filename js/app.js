(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];

  // ---------------------------------------------------------------- constants
  const LANES = [
    { id: 'cr', name: 'Crash', cat: 'cym' },
    { id: 'ch', name: 'China', cat: 'cym' },
    { id: 'rd', name: 'Ride', cat: 'cym' },
    { id: 'hh', name: 'Hi-hat', cat: 'cym' },
    { id: 'sn', name: 'Snare', cat: 'snare' },
    { id: 't1', name: 'Tom 1', cat: 'tom' },
    { id: 't2', name: 'Tom 2', cat: 'tom' },
    { id: 'ft', name: 'Floor tom', cat: 'tom' },
    { id: 'kk', name: 'Kick', cat: 'kick' },
  ];
  const CATS = { kick: 'Kick', snare: 'Snare', cym: 'Cymbals', tom: 'Toms' };
  const CAT_KEYS = { kick: 'F/J', snare: 'D', cym: 'K', tom: 'L' };
  const KEYMAP = { KeyF: 'kick', KeyJ: 'kick', KeyD: 'snare', KeyK: 'cym', KeyL: 'tom', KeyS: 'tom' };
  const CAT_SOUND = { kick: 'kk', snare: 'sn', cym: 'hh', tom: 't1' };
  const VEL = { x: 0.78, X: 1, g: 0.35, o: 0.8 };
  const JSCORE = { perfect: 1, good: 0.8, ok: 0.5 };

  // ---------------------------------------------------------------- storage
  const KEY = 'metalDrumTrainer.v1';
  const DEFAULTS = {
    progress: {}, log: {}, custom: null, lastLesson: 'rock-beat',
    settings: {
      vol: { master: 0.8, drums: 1, click: 0.9 }, keySound: true,
      click: true, drums: true, countIn: true,
      trainer: { mode: 'ladder', step: 4, every: 4, thr: 90 },
      scoreOn: false, scoreCats: { kick: true, snare: true, cym: true, tom: true },
      offsets: { key: 0, midi: 0, mic: 0, touch: 0 },
      pads: null, // null = auto (on for touch screens)
      mic: { cat: 'snare', thr: 0.15 },
    },
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  function deepMerge(a, b) {
    for (const k in b) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') deepMerge(a[k], b[k]);
      else a[k] = b[k];
    }
    return a;
  }
  function load() {
    try { return deepMerge(clone(DEFAULTS), JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch (e) { return clone(DEFAULTS); }
  }
  const store = load();
  const S = store.settings;
  let saveT = null;
  function save() {
    if (saveT) return;
    saveT = setTimeout(() => {
      saveT = null;
      try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage full / private mode */ }
    }, 500);
  }

  const dayKey = (d = new Date()) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const prog = id => (store.progress[id] ||= { best: 0, secs: 0 });
  const fmtTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // ---------------------------------------------------------------- lessons
  const customLesson = () => Object.assign(clone(CUSTOM_LESSON_DEFAULT), store.custom || {});
  const getLesson = id => (id === 'custom' ? customLesson() : LESSONS.find(l => l.id === id) || LESSONS[0]);
  const isMastered = l => prog(l.id).best >= l.target;
  const nextLesson = () => LESSONS.find(l => !isMastered(l)) || LESSONS[LESSONS.length - 1];

  const cleanStr = s => (s || '').replace(/[\s|]/g, '');
  function expand(s, n) {
    s = cleanStr(s);
    if (!s) return '.'.repeat(n);
    let r = '';
    while (r.length < n) r += s;
    return r.slice(0, n);
  }

  function buildPattern(l) {
    const steps = l.sub * l.beats;
    const lanes = [];
    for (const lane of LANES) {
      let str = l.lanes[lane.id];
      if (str == null) { if (l.id !== 'custom') continue; str = '.'; }
      const s = expand(str, steps);
      lanes.push({ ...lane, notes: [...s].map(c => (VEL[c] ? c : '.')) });
    }
    const stick = l.stick ? expand(l.stick, steps) : null;
    let foot = null;
    const kk = lanes.find(x => x.id === 'kk');
    if (l.foot && kk) {
      const seq = cleanStr(l.foot);
      foot = Array(steps).fill('');
      let i = 0;
      kk.notes.forEach((c, st) => { if (c !== '.') foot[st] = seq[i++ % seq.length]; });
    }
    return { sub: l.sub, beats: l.beats, steps, lanes, stick, foot };
  }

  // ---------------------------------------------------------------- player state
  const P = {
    playing: false, lesson: null, pat: null, bpm: 80, startBpm: 80, target: 140,
    step: 0, loopIdx: -1, nextT: 0, timer: null, countLeft: 0,
    vis: [], expected: [], loops: {}, lastChangeLoop: 0, burstOn: false, burstBase: 80,
    curStep: -1, curLoop: 0, cells: {}, sessionSecs: 0,
    stats: null, offsets: [],
  };
  const newStats = () => ({ perfect: 0, good: 0, ok: 0, miss: 0, extra: 0, streak: 0, score: 0, count: 0 });
  P.stats = newStats();

  const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const scoringActive = () => S.scoreOn;
  const hitWindow = () => Math.min(0.09, (60 / P.bpm / P.pat.sub) * 0.5);

  function perfToCtx(ts) {
    const ctx = Drums.ctx;
    if (ctx.getOutputTimestamp) {
      const o = ctx.getOutputTimestamp();
      if (o.performanceTime > 0 && o.contextTime > 0) return o.contextTime + (ts - o.performanceTime) / 1000;
    }
    return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - (performance.now() - ts) / 1000;
  }
  const outNow = () => perfToCtx(performance.now());

  function applyVolumes() { Drums.setVolumes({ master: S.vol.master, drums: S.vol.drums, click: S.vol.click }); }

  function setBpm(v, manual) {
    P.bpm = clamp(Math.round(+v || 0), 30, 320);
    $('#bpmInput').value = P.bpm;
    $('#bpmSlider').value = P.bpm;
    $('#nps').textContent = (P.bpm * P.pat.sub / 60).toFixed(1);
    if (manual) { P.burstOn = false; P.burstBase = P.bpm; P.lastChangeLoop = Math.max(0, P.loopIdx); }
  }

  // keep the phone screen awake while playing (iOS 16.4+, Android, desktop)
  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && !wakeLock && navigator.wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (e) { /* not allowed / not supported */ }
  }

  function start() {
    const ctx = Drums.unlock();
    keepAwake(true);
    applyVolumes();
    Object.assign(P, {
      playing: true, step: 0, loopIdx: -1, loops: {}, expected: [], vis: [], lastChangeLoop: 0,
      burstOn: false, burstBase: P.bpm, countLeft: S.countIn ? 4 : 0, nextT: ctx.currentTime + 0.12,
    });
    P.stats = newStats();
    P.offsets = [];
    clearJudgements();
    updateScoreUI();
    $('#accLast').textContent = '–';
    P.timer = setInterval(schedule, 25);
    schedule();
    updatePlayBtn();
  }

  function stop() {
    P.playing = false;
    clearInterval(P.timer);
    keepAwake(false);
    setPlayhead(-1);
    updatePlayBtn();
    save();
  }
  const toggle = () => (P.playing ? stop() : start());

  function updatePlayBtn() {
    const b = $('#playBtn');
    b.textContent = P.playing ? '■ Stop' : '▶ Play';
    b.classList.toggle('on', P.playing);
  }

  function schedule() {
    const ctx = Drums.ctx;
    if (P.nextT < ctx.currentTime - 0.05) P.nextT = ctx.currentTime + 0.05; // recover after a stall
    while (P.nextT < ctx.currentTime + 0.12) {
      if (P.countLeft > 0) {
        Drums.click(P.nextT, P.countLeft === 4);
        P.vis.push({ t: P.nextT, count: 5 - P.countLeft });
        P.countLeft--;
        P.nextT += 60 / P.bpm;
        continue;
      }
      if (P.step === 0) loopStart(P.nextT);
      const pat = P.pat, t = P.nextT, st = P.step, loop = P.loopIdx;
      const seen = new Set();
      for (const lane of pat.lanes) {
        const c = lane.notes[st];
        if (c === '.') continue;
        if (S.drums) Drums.play(lane.id === 'hh' && c === 'o' ? 'ho' : lane.id, t, VEL[c]);
        if (scoringActive() && S.scoreCats[lane.cat] && !seen.has(lane.cat)) {
          seen.add(lane.cat);
          P.expected.push({ t, cat: lane.cat, lane: lane.id, step: st, loop, done: false });
          P.loops[loop].n++;
        }
      }
      if (S.click && st % pat.sub === 0) Drums.click(t, st === 0);
      P.vis.push({ t, step: st, loop });
      P.nextT += 60 / P.bpm / pat.sub;
      P.step = (st + 1) % pat.steps;
    }
  }

  function loopStart(t) {
    if (P.loopIdx >= 0) P.loops[P.loopIdx].end = t;
    P.loopIdx++;
    if (P.loopIdx > 0) trainerTick(P.loopIdx);
    P.loops[P.loopIdx] = { bpm: P.bpm, n: 0, score: 0, extra: 0, end: Infinity, done: false };
  }

  function trainerTick(L) {
    const tr = S.trainer;
    if (tr.mode === 'off') return;
    const every = Math.max(1, tr.every | 0);
    if (L - P.lastChangeLoop < every) return;
    const up = () => {
      if (P.bpm < P.target) {
        setBpm(Math.min(P.target, P.bpm + (+tr.step || 1)));
        if (P.bpm >= P.target) toast('🎯 Target tempo reached!');
      }
    };
    if (tr.mode === 'ladder' || (tr.mode === 'adaptive' && !scoringActive())) {
      up();
    } else if (tr.mode === 'adaptive') {
      const accs = Object.keys(P.loops).map(Number)
        .filter(k => k >= P.lastChangeLoop && P.loops[k].done && P.loops[k].acc != null)
        .map(k => P.loops[k].acc);
      if (accs.length < Math.max(1, every - 1)) return; // wait for enough judged loops
      const a = accs.reduce((x, y) => x + y, 0) / accs.length;
      if (a >= tr.thr / 100) {
        if (P.bpm < P.target + 20) { setBpm(P.bpm + (+tr.step || 1)); toast(`⬆ ${Math.round(a * 100)}% accurate → ${P.bpm} BPM`); }
      } else if (a < 0.6) {
        setBpm(Math.max(P.startBpm - 10, P.bpm - (+tr.step || 1)));
        toast(`⬇ ${Math.round(a * 100)}% – easing off to ${P.bpm} BPM`);
      }
    } else if (tr.mode === 'burst') {
      if (!P.burstOn) { P.burstBase = P.bpm; setBpm(Math.min(320, Math.round(P.bpm * 1.15))); P.burstOn = true; }
      else { setBpm(P.burstBase); P.burstOn = false; }
    }
    P.lastChangeLoop = L;
  }

  // ---------------------------------------------------------------- hits & scoring
  function onHit(cat, rawT, source) {
    if (Cal.active) { Cal.hit(rawT, source); return; }
    if (!P.playing || !scoringActive() || !S.scoreCats[cat] || P.countLeft > 0) return;
    const t = rawT - (S.offsets[source] || 0) / 1000;
    const win = hitWindow();
    let best = null, bd = Infinity;
    for (const e of P.expected) {
      if (e.done || e.cat !== cat) continue;
      const d = t - e.t;
      if (Math.abs(d) <= win && Math.abs(d) < Math.abs(bd)) { best = e; bd = d; }
    }
    const st = P.stats;
    if (best) {
      best.done = true;
      const ad = Math.abs(bd);
      const j = ad <= 0.025 ? 'perfect' : ad <= 0.05 ? 'good' : 'ok';
      st[j]++; st.count++; st.score += JSCORE[j]; st.streak++;
      if (P.loops[best.loop]) P.loops[best.loop].score += JSCORE[j];
      markCell(best.lane, best.step, j);
      P.offsets.push({ d: bd, j, win });
      if (P.offsets.length > 24) P.offsets.shift();
    } else {
      st.extra++; st.count++; st.streak = 0;
      if (P.loops[P.curLoop]) P.loops[P.curLoop].extra++;
      P.offsets.push({ d: 0, j: 'extra', win });
      if (P.offsets.length > 24) P.offsets.shift();
    }
    updateScoreUI();
  }

  function finalizeLoops(now, win) {
    for (const k in P.loops) {
      const L = P.loops[k];
      if (L.done || L.end + win + 0.03 > now) continue;
      L.done = true;
      if (!scoringActive() || L.n === 0) { L.acc = null; continue; }
      L.acc = L.score / (L.n + L.extra);
      $('#accLast').textContent = Math.round(L.acc * 100) + '%';
      if (L.acc >= S.trainer.thr / 100) recordBest(L.bpm, false);
    }
  }

  function recordBest(bpm, manual) {
    const l = P.lesson, p = prog(l.id);
    const wasMastered = p.best >= l.target;
    if (bpm > p.best) {
      p.best = bpm;
      save();
      renderMastery();
      renderSidebar();
      if (!wasMastered && p.best >= l.target) toast(`🏆 "${l.title}" mastered! On to the next one.`);
      else if (manual) toast(`✓ New personal best: ${bpm} BPM`);
    } else if (manual) toast(`Your best is already ${p.best} BPM`);
  }

  function updateScoreUI() {
    const st = P.stats;
    for (const k of ['perfect', 'good', 'ok', 'miss', 'extra']) $('#c' + k[0].toUpperCase() + k.slice(1)).textContent = st[k];
    $('#accSession').textContent = st.count ? Math.round((st.score / st.count) * 100) + '%' : '–';
    $('#streakHits').textContent = st.streak;
    const real = P.offsets.filter(o => o.j !== 'extra');
    if (real.length) {
      const avg = real.reduce((a, o) => a + o.d, 0) / real.length * 1000;
      $('#avgOffset').textContent = Math.abs(avg) < 3 ? 'on time' : `${avg > 0 ? '+' : ''}${Math.round(avg)}ms ${avg > 0 ? 'late' : 'early'}`;
    } else $('#avgOffset').textContent = '–';
    const m = $('#offsetMeter');
    m.querySelectorAll('.tick').forEach(n => n.remove());
    P.offsets.forEach((o, i) => {
      if (o.j === 'extra') return;
      const d = document.createElement('div');
      d.className = 'tick';
      d.style.left = clamp(50 + (o.d / o.win) * 50, 1, 99) + '%';
      d.style.background = `var(--${o.j})`;
      d.style.opacity = 0.25 + 0.75 * ((i + 1) / P.offsets.length);
      m.appendChild(d);
    });
  }

  // ---------------------------------------------------------------- animation loop
  let lastFrame = performance.now();
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.25, (ts - lastFrame) / 1000);
    lastFrame = ts;
    if (!P.playing) return;
    const now = outNow();
    while (P.vis.length && P.vis[0].t <= now) {
      const v = P.vis.shift();
      if (v.count) $('#loopCount').textContent = `count ${v.count}`;
      else { P.curLoop = v.loop; setPlayhead(v.step); $('#loopCount').textContent = v.loop + 1; }
    }
    const win = hitWindow();
    while (P.expected.length && (P.expected[0].done || P.expected[0].t < now - win)) {
      const e = P.expected.shift();
      if (!e.done) {
        P.stats.miss++; P.stats.count++; P.stats.streak = 0;
        markCell(e.lane, e.step, 'miss');
        updateScoreUI();
      }
    }
    finalizeLoops(now, win);
    // practice time
    store.log[dayKey()] = (store.log[dayKey()] || 0) + dt;
    prog(P.lesson.id).secs += dt;
    P.sessionSecs += dt;
    if (Math.floor(P.sessionSecs) !== Math.floor(P.sessionSecs - dt)) {
      $('#sessionTime').textContent = fmtTime(P.sessionSecs);
      save();
    }
    Routine.tick(dt);
  }

  // ---------------------------------------------------------------- grid
  function countLabel(sub, s) {
    const p = s % sub, b = (Math.floor(s / sub) % 4) + 1;
    if (p === 0) return String(b);
    return ({ 2: ['', '&'], 3: ['', 't', 'l'], 4: ['', 'e', '&', 'a'], 6: ['', '·', '·', '&', '·', '·'] }[sub] || [])[p] || '';
  }

  function renderGrid() {
    const g = $('#grid'), pat = P.pat, editable = P.lesson.id === 'custom';
    g.innerHTML = '';
    P.cells = {};
    const barSteps = pat.sub * 4;
    g.style.gridTemplateColumns = 'auto ' + Array.from({ length: pat.steps },
      (_, s) => (s > 0 && s % barSteps === 0 ? 'calc(var(--cs) + 10px)' : 'var(--cs)')).join(' ');
    const add = (cls, txt = '') => { const d = document.createElement('div'); d.className = cls; d.textContent = txt; g.appendChild(d); return d; };
    const textRow = (label, arr) => {
      add('lane-name', label);
      for (let s = 0; s < pat.steps; s++) add('stick', arr[s] && arr[s] !== '.' ? arr[s] : '');
    };

    add('lane-name', '');
    for (let s = 0; s < pat.steps; s++) add('countrow' + (s % pat.sub === 0 ? ' beat' : ''), countLabel(pat.sub, s));

    for (const lane of pat.lanes) {
      if (lane.id === 'kk' && pat.stick) textRow('Hands', pat.stick);
      const name = add('lane-name', lane.name);
      const k = document.createElement('kbd');
      k.textContent = CAT_KEYS[lane.cat];
      name.appendChild(k);
      P.cells[lane.id] = [];
      lane.notes.forEach((c, s) => {
        const d = add('cell' + (s % pat.sub === 0 ? ' beat' : '') + (editable ? ' edit' : ''));
        paintCell(d, lane, c);
        if (editable) d.addEventListener('click', () => editCell(lane.id, s));
        P.cells[lane.id].push(d);
      });
    }
    if (pat.foot) textRow('Feet', pat.foot);
    if (pat.stick && !pat.lanes.find(l => l.id === 'kk')) textRow('Hands', pat.stick);
  }

  function paintCell(d, lane, c) {
    d.classList.remove('on', 'acc', 'ghost', 'cym', 'tom', 'kick');
    d.textContent = '';
    if (c === '.') return;
    d.classList.add('on');
    if (lane.cat !== 'snare') d.classList.add(lane.cat);
    if (c === 'X') { d.classList.add('acc'); d.textContent = '>'; }
    if (c === 'g') { d.classList.add('ghost'); d.textContent = '( )'; }
    if (c === 'o') d.textContent = 'o';
  }

  function setPlayhead(step) {
    if (P.curStep >= 0) for (const id in P.cells) P.cells[id][P.curStep]?.classList.remove('play');
    P.curStep = step;
    if (step < 0) return;
    const half = (step + Math.floor(P.pat.steps / 2)) % P.pat.steps;
    for (const id in P.cells) {
      P.cells[id][step]?.classList.add('play');
      P.cells[id][half]?.classList.remove('j-perfect', 'j-good', 'j-ok', 'j-miss');
    }
  }
  function markCell(lane, step, j) {
    const c = P.cells[lane]?.[step];
    if (!c) return;
    c.classList.remove('j-perfect', 'j-good', 'j-ok', 'j-miss');
    c.classList.add('j-' + j);
  }
  function clearJudgements() {
    $$('.cell').forEach(c => c.classList.remove('j-perfect', 'j-good', 'j-ok', 'j-miss'));
  }

  // ---------------------------------------------------------------- sandbox
  function customData() {
    const c = customLesson();
    const steps = c.sub * c.beats;
    const lanes = {};
    for (const l of LANES) lanes[l.id] = expand(c.lanes[l.id] || '.', steps);
    return { sub: c.sub, beats: c.beats, target: c.target, lanes };
  }
  function saveCustom(data) {
    store.custom = data;
    save();
    P.lesson = customLesson();
    P.pat = buildPattern(P.lesson);
    if (P.step >= P.pat.steps) P.step = 0;
    renderGrid();
    renderScoreCats();
    setBpm(P.bpm);
    if (playing) P.playing = true;
  }
  function editCell(laneId, s) {
    const d = customData();
    const order = laneId === 'hh' ? ['.', 'x', 'X', 'o', 'g'] : ['.', 'x', 'X', 'g'];
    const arr = [...d.lanes[laneId]];
    arr[s] = order[(order.indexOf(arr[s]) + 1) % order.length];
    d.lanes[laneId] = arr.join('');
    saveCustom(d);
  }
  function resizeCustom(sub, beats) {
    const d = customData();
    const out = {};
    for (const id in d.lanes) {
      const old = d.lanes[id];
      const arr = Array(sub * beats).fill('.');
      for (let s = 0; s < old.length; s++) {
        if (old[s] === '.') continue;
        const pos = (s % d.sub) * sub / d.sub, b = Math.floor(s / d.sub);
        if (Number.isInteger(pos)) for (let bb = b; bb < beats; bb += d.beats) arr[bb * sub + pos] = old[s];
      }
      out[id] = arr.join('');
    }
    saveCustom({ sub, beats, target: d.target, lanes: out });
  }

  // ---------------------------------------------------------------- lesson UI
  function renderSidebar() {
    const el = $('#lessonList');
    const next = nextLesson();
    let html = '';
    for (const st of STAGES) {
      html += `<h4>${st.name}</h4><p class="stage-blurb">${st.blurb}</p>`;
      for (const l of LESSONS.filter(x => x.stage === st.id)) html += itemHtml(l, next);
    }
    html += `<h4>Your Patterns</h4>` + itemHtml(customLesson(), null);
    el.innerHTML = html;
    el.querySelectorAll('.lesson-item').forEach(b => b.addEventListener('click', () => {
      Routine.stop();
      selectLesson(b.dataset.id);
      setDrawer(false);
    }));
  }
  function itemHtml(l, next) {
    const p = prog(l.id), m = l.id !== 'custom' && isMastered(l);
    const isNext = next && l.id === next.id && !m;
    const pct = clamp(p.best / l.target, 0, 1) * 100;
    const badge = l.id === 'custom' ? 'sandbox' : m ? `✓ ${p.best}` : isNext ? 'NEXT ▸' : p.best ? `${p.best}/${l.target}` : `→ ${l.target}`;
    return `<button class="lesson-item${P.lesson && P.lesson.id === l.id ? ' active' : ''}${m ? ' mastered' : ''}${isNext ? ' next' : ''}" data-id="${l.id}">
      <div class="t"><span>${l.title}</span><span class="badge">${badge}</span></div>
      ${l.id === 'custom' ? '' : `<div class="pbar"><div style="width:${pct}%"></div></div>`}</button>`;
  }

  function renderMastery() {
    const l = P.lesson, p = prog(l.id);
    $('#lessonMastery').innerHTML = l.id === 'custom' ? '' :
      `<div class="hint">personal best</div><b>${p.best || '–'}</b> / ${l.target} BPM` +
      (isMastered(l) ? '<div style="color:var(--perfect)">✓ Mastered</div>' : '');
  }

  function renderScoreCats() {
    const present = new Set(P.pat.lanes.filter(l => l.notes.some(c => c !== '.')).map(l => l.cat));
    $('#scoreCats').innerHTML = 'Score: ' + Object.keys(CATS).map(c =>
      `<label><input type="checkbox" data-cat="${c}" ${S.scoreCats[c] ? 'checked' : ''} ${present.has(c) ? '' : 'disabled'}> ${CATS[c]}</label>`).join('');
    $$('#scoreCats input').forEach(i => i.addEventListener('change', () => { S.scoreCats[i.dataset.cat] = i.checked; save(); }));
  }

  function selectLesson(id, opts = {}) {
    const wasPlaying = P.playing;
    if (wasPlaying) stop();
    const l = getLesson(id);
    P.lesson = l;
    P.pat = buildPattern(l);
    P.target = l.target;
    P.sessionSecs = 0;
    store.lastLesson = id;
    save();
    const best = prog(id).best;
    P.startBpm = best > 0 ? Math.max(l.start, Math.round((best - 15) / 5) * 5) : l.start;
    if (opts.bpm) P.startBpm = opts.bpm;
    setBpm(P.startBpm);

    $('#lessonStage').textContent = l.stage ? STAGES.find(s => s.id === l.stage).name : 'Sandbox';
    $('#lessonTitle').textContent = l.title;
    $('#lessonGoal').textContent = l.goal;
    $('#lessonTips').innerHTML = l.tips.map(t => `<li>${t}</li>`).join('');
    $('#stStart').value = P.startBpm;
    $('#stTarget').value = P.target;
    $('#sessionTime').textContent = '0:00';
    $('#loopCount').textContent = '0';
    const sb = l.id === 'custom';
    $('#sandboxBar').classList.toggle('hidden', !sb);
    if (sb) { $('#sbSub').value = l.sub; $('#sbBeats').value = l.beats; $('#sbTarget').value = l.target; }
    renderMastery();
    renderGrid();
    renderScoreCats();
    renderSidebar();
    P.stats = newStats();
    P.offsets = [];
    updateScoreUI();
    if (wasPlaying || opts.autoplay) start();
  }

  function renderTrainerHint() {
    const m = S.trainer.mode;
    $('#stHint').textContent = {
      off: 'Fixed tempo. Good for review and for playing along with the groove.',
      ladder: `Adds ${S.trainer.step} BPM every ${S.trainer.every} loops until the target. The classic speed ladder.`,
      adaptive: scoringActive()
        ? `Speeds up only when you are ≥${S.trainer.thr}% accurate, slows down below 60%. The fastest safe way to build speed.`
        : 'Adaptive needs Timing Score turned on → behaves like Ladder until then.',
      burst: `Alternates ${S.trainer.every} loops at your tempo with ${S.trainer.every} loops 15% faster (overspeed training to break plateaus).`,
    }[m];
  }

  // ---------------------------------------------------------------- routine
  const Routine = {
    active: false, blocks: [], i: 0, left: 0,
    build() {
      const focus = nextLesson();
      const day = new Date().getDate();
      const hands2 = getLesson(day % 2 ? 'paradiddle' : 'doubles');
      const feet = LESSONS.filter(l => l.stage === 2 && l.id !== focus.id).find(l => !isMastered(l)) || getLesson('db-16ths');
      const mastered = LESSONS.filter(l => isMastered(l) && l.id !== focus.id);
      const idx = LESSONS.indexOf(focus);
      const review = mastered.length ? mastered[day % mastered.length] : LESSONS[Math.max(0, idx - 1)];
      return [
        { lesson: 'singles', mins: 3, mode: 'ladder', title: 'Warm-up: Single Strokes', why: 'Loosen the hands. Focus on rebound and relaxation, not speed.' },
        { lesson: hands2.id, mins: 3, mode: 'ladder', title: 'Hands: ' + hands2.title, why: 'Rudiment control — alternates daily.' },
        { lesson: feet.id, mins: 4, mode: 'adaptive', title: 'Feet: ' + feet.title, why: 'Daily footwork is the key to metal. Small, even strokes.' },
        { lesson: focus.id, mins: 10, mode: 'adaptive', title: 'Main focus: ' + focus.title, why: 'Your current lesson. Speed goes up only when you are accurate.' },
        { lesson: review.id, mins: 3, mode: 'off', title: 'Review: ' + review.title, why: 'Keep earlier skills sharp, near your best tempo.', atBest: true },
        { lesson: focus.id, mins: 2, mode: 'burst', title: 'Overspeed burst: ' + focus.title, why: 'Short bursts 15% faster to stretch your limit.' },
      ];
    },
    render() {
      const blocks = this.active ? this.blocks : this.build();
      $('#routineList').innerHTML = blocks.map((b, i) => `
        <div class="rblock${this.active && i < this.i ? ' done' : ''}${this.active && i === this.i ? ' current' : ''}">
          <div class="num">${i + 1}</div>
          <div class="body"><b>${b.title}</b><small>${b.why}</small></div>
          <div class="mins">${b.mins} min</div>
        </div>`).join('');
      $('#routineStart').textContent = this.active ? '▶ Resume session' : '▶ Start session';
    },
    start() {
      if (!this.active) { this.blocks = this.build(); this.i = 0; this.active = true; }
      this.load();
    },
    load() {
      const b = this.blocks[this.i];
      showView('practice');
      S.trainer.mode = b.mode;
      $('#stMode').value = b.mode;
      renderTrainerHint();
      const best = prog(b.lesson).best;
      selectLesson(b.lesson, { autoplay: true, bpm: b.atBest && best ? Math.max(getLesson(b.lesson).start, best - 5) : undefined });
      this.left = b.mins * 60;
      $('#routineBar').classList.remove('hidden');
      $('#routineLabel').textContent = `Block ${this.i + 1}/${this.blocks.length}: ${b.title}`;
      $('#routineTime').textContent = fmtTime(this.left);
    },
    next() {
      if (!this.active) return;
      this.i++;
      if (this.i >= this.blocks.length) {
        this.stop();
        if (P.playing) stop();
        toast('🤘 Session complete! See you tomorrow.');
        return;
      }
      toast('Next: ' + this.blocks[this.i].title);
      this.load();
    },
    stop() {
      this.active = false;
      $('#routineBar').classList.add('hidden');
    },
    tick(dt) {
      if (!this.active) return;
      const before = Math.ceil(this.left);
      this.left -= dt;
      if (Math.ceil(this.left) !== before) $('#routineTime').textContent = fmtTime(Math.max(0, this.left));
      if (this.left <= 0) this.next();
    },
  };

  // ---------------------------------------------------------------- progress view
  function streak() {
    let n = 0;
    const d = new Date();
    if ((store.log[dayKey(d)] || 0) < 60) d.setDate(d.getDate() - 1);
    while ((store.log[dayKey(d)] || 0) >= 60) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function renderStreak() { $('#streakBadge').textContent = '🔥 ' + streak(); }

  function renderProgress() {
    const total = Object.values(store.log).reduce((a, b) => a + b, 0);
    const mastered = LESSONS.filter(isMastered).length;
    $('#statRow').innerHTML = [
      [Math.round((store.log[dayKey()] || 0) / 60), 'minutes today'],
      [streak(), 'day streak 🔥'],
      [Math.round(total / 60), 'total minutes'],
      [`${mastered}/${LESSONS.length}`, 'lessons mastered'],
    ].map(([v, l]) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`).join('');

    const days = [];
    for (let i = 13; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(d); }
    const mins = days.map(d => (store.log[dayKey(d)] || 0) / 60);
    const max = Math.max(25, ...mins);
    $('#dayBars').innerHTML = days.map((d, i) =>
      `<div class="bar" title="${Math.round(mins[i])} min"><div style="height:${(mins[i] / max) * 100}%"></div><small>${d.getDate()}</small></div>`).join('');

    $('#progTable').innerHTML = '<tr><th>Lesson</th><th>Stage</th><th>Best</th><th>Target</th><th>Progress</th><th>Time</th></tr>' +
      LESSONS.map(l => {
        const p = prog(l.id);
        return `<tr><td>${isMastered(l) ? '✅ ' : ''}${l.title}</td><td>${l.stage}</td><td>${p.best || '–'}</td><td>${l.target}</td>
          <td>${Math.round(clamp(p.best / l.target, 0, 1) * 100)}%</td><td>${fmtTime(p.secs)}</td></tr>`;
      }).join('');
  }

  // ---------------------------------------------------------------- views
  function showView(v) {
    $$('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
    $$('.view').forEach(el => el.classList.toggle('active', el.id === 'view-' + v));
    if (v === 'progress') renderProgress();
    if (v === 'routine') Routine.render();
    renderStreak();
  }

  // ---------------------------------------------------------------- inputs: keyboard
  document.addEventListener('keydown', e => {
    if (e.target.matches && e.target.matches('input[type=number], input[type=text], select, textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Space') { e.preventDefault(); if (!Cal.active && $('#view-practice').classList.contains('active')) toggle(); return; }
    if (e.repeat) return;
    const cat = KEYMAP[e.code];
    if (!cat) return;
    const ctx = Drums.unlock();
    if (ctx.state === 'suspended') ctx.resume();
    if (S.keySound) Drums.play(CAT_SOUND[cat], ctx.currentTime, 0.8);
    onHit(cat, perfToCtx(e.timeStamp || performance.now()), 'key');
  });
  // keep Space from re-triggering the last clicked button
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.blur(); });

  // ---------------------------------------------------------------- inputs: MIDI
  function midiCat(n) {
    if (n === 35 || n === 36) return 'kick';
    if ([37, 38, 39, 40].includes(n)) return 'snare';
    if ([41, 43, 45, 47, 48, 50].includes(n)) return 'tom';
    if ([22, 26, 42, 46, 49, 51, 52, 53, 55, 57, 59].includes(n)) return 'cym';
    return null;
  }
  function onMidi(e) {
    const [st, note, vel] = e.data;
    if ((st & 0xf0) !== 0x90 || !vel) return;
    const cat = midiCat(note);
    if (!cat) return;
    Drums.init();
    onHit(cat, perfToCtx(e.timeStamp || performance.now()), 'midi');
  }
  async function enableMidi() {
    const status = t => ($('#midiStatus').textContent = t);
    if (!navigator.requestMIDIAccess) return status('Web MIDI is not supported in this browser — use Chrome or Edge.');
    try {
      const acc = await navigator.requestMIDIAccess();
      const hook = () => {
        const names = [];
        acc.inputs.forEach(inp => { inp.onmidimessage = onMidi; names.push(inp.name); });
        status(names.length ? '✓ Connected: ' + names.join(', ') : 'No MIDI devices found — plug in your kit.');
      };
      hook();
      acc.onstatechange = hook;
    } catch (err) { status('MIDI access was denied.'); }
  }

  // ---------------------------------------------------------------- inputs: microphone
  const WORKLET = `
  class Onset extends AudioWorkletProcessor {
    constructor() {
      super(); this.thr = 0.15; this.env = 0; this.last = -1e9; this.pk = 0; this.cnt = 0;
      this.decay = Math.exp(-1 / (0.03 * sampleRate));
      this.port.onmessage = e => { if (e.data.thr != null) this.thr = e.data.thr; };
    }
    process(inputs) {
      const ch = inputs[0] && inputs[0][0];
      if (!ch) return true;
      const base = currentFrame;
      for (let i = 0; i < ch.length; i++) {
        const a = Math.abs(ch[i]); const prev = this.env;
        this.env = Math.max(a, this.env * this.decay);
        if (a > this.pk) this.pk = a;
        if (a > this.thr && prev < this.thr * 0.7 && base + i - this.last > 0.05 * sampleRate) {
          this.last = base + i; this.port.postMessage({ hit: (base + i) / sampleRate });
        }
      }
      if (++this.cnt >= 16) { this.port.postMessage({ lvl: this.pk }); this.pk = 0; this.cnt = 0; }
      return true;
    }
  }
  registerProcessor('onset', Onset);`;
  let micNode = null;
  async function enableMic() {
    if (micNode) return;
    const btn = $('#micBtn');
    try {
      const ctx = Drums.init();
      await ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url);
      const src = ctx.createMediaStreamSource(stream);
      micNode = new AudioWorkletNode(ctx, 'onset');
      const sink = ctx.createGain();
      sink.gain.value = 0;
      src.connect(micNode);
      micNode.connect(sink);
      sink.connect(ctx.destination);
      micNode.port.postMessage({ thr: S.mic.thr });
      micNode.port.onmessage = e => {
        if (e.data.hit != null) onHit(S.mic.cat, e.data.hit - (ctx.outputLatency || 0) - (ctx.baseLatency || 0), 'mic');
        if (e.data.lvl != null) $('#micLevel').style.width = Math.min(100, (e.data.lvl / 0.6) * 100) + '%';
      };
      btn.textContent = '✓ Microphone on';
      btn.disabled = true;
    } catch (err) {
      toast('Could not open the microphone: ' + (err.message || err.name));
    }
  }

  // ---------------------------------------------------------------- calibration
  const Cal = {
    active: false, source: 'key', clicks: [], hits: [],
    status(t) { $('#calStatus').textContent = t; },
    start() {
      const ctx = Drums.unlock();
      applyVolumes();
      if (P.playing) stop();
      this.active = true;
      this.source = $('#calSource').value;
      this.hits = [];
      this.clicks = [];
      const t0 = ctx.currentTime + 0.5, iv = 60 / 80;
      for (let i = 0; i < 20; i++) {
        const t = t0 + i * iv;
        Drums.click(t, i % 4 === 0);
        if (i >= 4) this.clicks.push(t);
      }
      this.status('Listen to 4 clicks, then hit along with the next 16…');
      setTimeout(() => this.finish(), (0.5 + 20 * iv + 0.6) * 1000);
    },
    hit(t, source) {
      if (source !== this.source) return;
      this.hits.push(t);
      this.status(`${this.hits.length} hits…`);
    },
    finish() {
      this.active = false;
      const diffs = this.hits.map(h => {
        let best = Infinity;
        for (const c of this.clicks) { const d = h - c; if (Math.abs(d) < Math.abs(best)) best = d; }
        return best;
      }).filter(d => Math.abs(d) < 0.3).sort((a, b) => a - b);
      if (diffs.length < 6) return this.status('Not enough hits detected — try again.');
      const med = diffs[diffs.length >> 1];
      S.offsets[this.source] = Math.round(med * 1000);
      save();
      syncSettingsUI();
      this.status(`✓ Done: ${this.source} offset set to ${S.offsets[this.source]} ms (from ${diffs.length} hits).`);
    },
  };

  // ---------------------------------------------------------------- wiring
  function syncSettingsUI() {
    $('#volMaster').value = S.vol.master;
    $('#volDrums').value = S.vol.drums;
    $('#volClick').value = S.vol.click;
    $('#keySound').checked = S.keySound;
    $('#micCat').value = S.mic.cat;
    $('#micThr').value = S.mic.thr;
    $('#micThrMark').style.left = Math.min(100, (S.mic.thr / 0.6) * 100) + '%';
    $('#offKey').value = S.offsets.key;
    $('#offMidi').value = S.offsets.midi;
    $('#offMic').value = S.offsets.mic;
    $('#offTouch').value = S.offsets.touch;
    $('#optPads').checked = padsOn();
    $('#padsCard').classList.toggle('hidden', !padsOn());
    $('#optClick').checked = S.click;
    $('#optDrums').checked = S.drums;
    $('#optCountIn').checked = S.countIn;
    $('#stMode').value = S.trainer.mode;
    $('#stStep').value = S.trainer.step;
    $('#stEvery').value = S.trainer.every;
    $('#stThr').value = S.trainer.thr;
    $('#scoreOn').checked = S.scoreOn;
  }

  function wire() {
    $$('.tabs button').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));
    $('#playBtn').addEventListener('click', toggle);
    $$('[data-bpm]').forEach(b => b.addEventListener('click', () => setBpm(P.bpm + +b.dataset.bpm, true)));
    $('#bpmInput').addEventListener('change', e => setBpm(e.target.value, true));
    $('#bpmSlider').addEventListener('input', e => setBpm(e.target.value, true));

    const bindCheck = (sel, key) => $(sel).addEventListener('change', e => { S[key] = e.target.checked; save(); });
    bindCheck('#optClick', 'click');
    bindCheck('#optDrums', 'drums');
    bindCheck('#optCountIn', 'countIn');
    $('#optPads').addEventListener('change', e => { S.pads = e.target.checked; save(); $('#padsCard').classList.toggle('hidden', !e.target.checked); });

    // touch pads: pointerdown fires per finger, so two-finger kicks / hands work
    $$('.pad').forEach(pad => {
      pad.addEventListener('pointerdown', e => {
        e.preventDefault();
        const ctx = Drums.unlock();
        if (S.keySound) Drums.play(pad.dataset.snd, ctx.currentTime, 0.85);
        pad.classList.remove('hit');
        void pad.offsetWidth; // restart the flash animation
        pad.classList.add('hit');
        onHit(pad.dataset.cat, perfToCtx(e.timeStamp || performance.now()), 'touch');
      });
      pad.addEventListener('contextmenu', e => e.preventDefault());
    });

    // lesson drawer (phones)
    $('#lessonsBtn').addEventListener('click', () => setDrawer(true));
    $('#drawerBackdrop').addEventListener('click', () => setDrawer(false));

    // iOS: unlock audio on the very first touch anywhere
    const firstTouch = () => { Drums.unlock(); document.removeEventListener('touchend', firstTouch); };
    document.addEventListener('touchend', firstTouch);

    if (!navigator.requestMIDIAccess) {
      $('#midiNote').textContent = 'Web MIDI is not available in this browser (iPhone/iPad Safari does not support it). Use the touch pads or the microphone instead, or Chrome/Edge on a computer.';
      $('#midiBtn').disabled = true;
    }
    bindCheck('#keySound', 'keySound');
    $('#scoreOn').addEventListener('change', e => { S.scoreOn = e.target.checked; save(); renderTrainerHint(); if (P.playing) { stop(); start(); } });

    $('#stMode').addEventListener('change', e => { S.trainer.mode = e.target.value; P.lastChangeLoop = Math.max(0, P.loopIdx); save(); renderTrainerHint(); });
    for (const [sel, key, lo, hi] of [['#stStep', 'step', 1, 20], ['#stEvery', 'every', 1, 32], ['#stThr', 'thr', 50, 100]]) {
      $(sel).addEventListener('change', e => { S.trainer[key] = clamp(+e.target.value || lo, lo, hi); e.target.value = S.trainer[key]; save(); renderTrainerHint(); });
    }
    $('#stStart').addEventListener('change', e => { P.startBpm = clamp(+e.target.value || 60, 30, 320); if (!P.playing) setBpm(P.startBpm, true); });
    $('#stTarget').addEventListener('change', e => { P.target = clamp(+e.target.value || 120, 30, 320); });
    $('#resetTempo').addEventListener('click', () => setBpm(P.startBpm, true));
    $('#markClean').addEventListener('click', () => recordBest(P.bpm, true));

    // sandbox
    $('#sbBeats').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}">${n}</option>`).join('');
    $('#sbSub').addEventListener('change', e => resizeCustom(+e.target.value, customLesson().beats));
    $('#sbBeats').addEventListener('change', e => resizeCustom(customLesson().sub, +e.target.value));
    $('#sbTarget').addEventListener('change', e => {
      const d = customData();
      d.target = clamp(+e.target.value || 160, 40, 320);
      saveCustom(d);
      P.target = d.target;
      $('#stTarget').value = d.target;
    });
    $('#sbClear').addEventListener('click', () => {
      const d = customData();
      for (const id in d.lanes) d.lanes[id] = '.'.repeat(d.sub * d.beats);
      saveCustom(d);
    });

    // routine
    $('#routineStart').addEventListener('click', () => Routine.start());
    $('#routineNext').addEventListener('click', () => Routine.next());
    $('#routineStop').addEventListener('click', () => { Routine.stop(); if (P.playing) stop(); });

    // progress
    $('#resetProgress').addEventListener('click', () => {
      if (!confirm('Erase all lesson progress and practice history? Settings are kept.')) return;
      store.progress = {};
      store.log = {};
      save();
      renderProgress();
      renderSidebar();
      renderMastery();
      renderStreak();
    });

    // settings
    for (const [sel, key] of [['#volMaster', 'master'], ['#volDrums', 'drums'], ['#volClick', 'click']]) {
      $(sel).addEventListener('input', e => { S.vol[key] = +e.target.value; applyVolumes(); save(); });
    }
    $('#midiBtn').addEventListener('click', enableMidi);
    $('#micBtn').addEventListener('click', enableMic);
    $('#micCat').addEventListener('change', e => { S.mic.cat = e.target.value; save(); });
    $('#micThr').addEventListener('input', e => {
      S.mic.thr = +e.target.value;
      $('#micThrMark').style.left = Math.min(100, (S.mic.thr / 0.6) * 100) + '%';
      if (micNode) micNode.port.postMessage({ thr: S.mic.thr });
      save();
    });
    for (const [sel, key] of [['#offKey', 'key'], ['#offMidi', 'midi'], ['#offMic', 'mic'], ['#offTouch', 'touch']]) {
      $(sel).addEventListener('change', e => { S.offsets[key] = clamp(+e.target.value || 0, -500, 500); save(); });
    }
    $('#calBtn').addEventListener('click', () => Cal.start());

    // pause when the tab is hidden (timers are throttled in background tabs)
    document.addEventListener('visibilitychange', () => { if (document.hidden && P.playing) stop(); });
    window.addEventListener('beforeunload', () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } });
  }

  function padsOn() { return S.pads == null ? isTouch : S.pads; }
  function setDrawer(open) { document.body.classList.toggle('drawer-open', open); }

  // ---------------------------------------------------------------- boot
  document.body.classList.toggle('touch', isTouch);
  if (isTouch) $('#calSource').value = 'touch';
  // offline support / installable app (needs http(s), so not when opened as a file)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  P.pat = buildPattern(LESSONS[0]);
  wire();
  syncSettingsUI();
  renderTrainerHint();
  selectLesson(store.lastLesson || 'rock-beat');
  renderStreak();
  requestAnimationFrame(frame);
  window.MDT = { P, store }; // handy for debugging in the console
})();
