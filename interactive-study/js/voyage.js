/* =====================================================================
   Neural Odyssey · Neural Voyage mode
   One passenger image travels through 19 stations. Each station animates
   the real operation on the real activations of the selected model.
   Warp travel stretches the starfield between stations; reduced motion
   shows every station in its final state with no travel.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, clamp, lerp, ease, rgba} = NO;
let J = 'ahmad', L = NO.LAYERS;          // the journey being travelled: Ahmad's 19 layers, or a teammate's stations (journeys.js)
const team = () => J !== 'ahmad';
const JNAME = {ahmad: ['Ahmad', 'the CNN'], adham: ['Adham', 'transfer'], jasmine: ['Jasmine', 'evaluation']};
function setJourney(j) {
  j = NO.JOURNEYS && NO.JOURNEYS[j] ? j : 'ahmad';
  const fresh = j !== J || !el || $('#vgProg', el).children.length !== (j === 'ahmad' ? NO.LAYERS : NO.JOURNEYS[j].stations).length;
  J = j; L = team() ? NO.JOURNEYS[J].stations : NO.LAYERS;
  if (!el) return;
  $$('#vgJ button', el).forEach(b => b.setAttribute('aria-pressed', b.dataset.j === J));
  if (!fresh) return;
  V.i = -1; V.assetsKey = '';
  $('#vgProg', el).innerHTML = L.map((l, i) => `<button class="k-${team() ? l.kind : NO.layerKind(l)}" data-i="${i}" aria-label="Station ${i + 1}: ${esc(l.short)}" title="${i + 1}. ${esc(l.short)}"><i></i></button>`).join('');
  $$('#vgProg button', el).forEach(b => { b.onclick = () => go(+b.dataset.i); });
}
const DUR = 3800;                     // ms of the animation inside one station
const WARP = 1100;                    // ms of warp travel between stations
const DWELL = 5200;                   // ms to stay on a finished station while auto-playing

let el, cv, g, W = 0, H = 0, raf = 0, active = false;
const V = {i: 0, p: 0, playing: false, paused: false, warp: 0, warpFrom: 0, t0: 0, last: 0, hold: 0, assets: null, assetsKey: ''};
const stars = (() => { const R = NO.rng(77); return Array.from({length: 420}, () => ({x: R() * 2 - 1, y: R() * 2 - 1, z: R() * .98 + .02, b: .35 + R() * .65, h: R()})); })();

/* ---------- mount ---------- */
function mount(root) {
  el = root;
  el.innerHTML = `<div class="stagewrap"><div class="stage" id="vgStage">
    <canvas class="main" id="vgCv" tabindex="0" aria-label="Animated station of the voyage. Use the arrow keys to travel, space to pause."></canvas>
    <div class="hud top-l"><div class="chips vgj" id="vgJ" role="group" aria-label="Whose journey">${Object.entries(JNAME).map(([k, n]) => `<button data-j="${k}" aria-pressed="${k === J}">${n[0]}<span class="jsub"> · ${n[1]}</span></button>`).join('')}</div><div class="pill" id="vgWhere"></div><a class="pill" href="#map" id="vgMapLink">Open on the map</a></div>
    <div class="hud bot">
      <button class="ctlbtn" id="vgPrev" aria-label="Previous station">◀</button>
      <button class="ctlbtn" id="vgPause" aria-label="Pause">❚❚</button>
      <button class="ctlbtn" id="vgReplay" aria-label="Replay this station">⟲</button>
      <button class="ctlbtn pri" id="vgNext" aria-label="Next station">Next ▶</button>
      <button class="ctlbtn" id="vgAuto" aria-pressed="false" title="Travel automatically through every station">Auto-travel</button>
      <div class="progress" id="vgProg" role="group" aria-label="Journey progress"></div>
    </div>
   </div>
   <aside class="side" id="vgSide" aria-live="polite"><button class="grab" id="vgGrab" aria-label="Resize the panel"></button><div id="vgPanel"></div></aside></div>`;
  cv = $('#vgCv', el); g = cv.getContext('2d');
  setJourney(J);
  $$('#vgJ button', el).forEach(b => { b.onclick = () => { setJourney(b.dataset.j); go(0); cv.focus({preventScroll: true}); }; });
  $('#vgPrev', el).onclick = () => go(V.i - 1);
  $('#vgNext', el).onclick = () => go(V.i + 1);
  $('#vgReplay', el).onclick = () => { V.p = 0; V.t0 = performance.now(); V.paused = false; paintCtl(); };
  $('#vgPause', el).onclick = () => { V.paused = !V.paused; paintCtl(); };
  $('#vgAuto', el).onclick = () => { V.playing = !V.playing; V.hold = 0; if (V.playing) V.paused = false; paintCtl(); };
  const side = $('#vgSide', el); $('#vgGrab', el).onclick = () => { side.classList.toggle('big'); side.classList.remove('small'); };
  cv.addEventListener('keydown', key);
  let sx = null, sy = 0;
  cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
  cv.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(V.i + (dx < 0 ? 1 : -1)); });
  NO.on('model', () => { if (active) { V.assetsKey = ''; panel(); } });
  NO.on('sample', () => { if (active) { V.assetsKey = ''; panel(); } });
  NO.on('theme', () => { if (active) panel(); });
}
function key(e) {
  if (e.key === 'ArrowRight') { go(V.i + 1); e.preventDefault(); }
  else if (e.key === 'ArrowLeft') { go(V.i - 1); e.preventDefault(); }
  else if (e.key === ' ') { V.paused = !V.paused; paintCtl(); e.preventDefault(); }
  else if (e.key === 'r' || e.key === 'R') { V.p = 0; V.t0 = performance.now(); }
}
function paintCtl() {
  $('#vgPause', el).textContent = V.paused ? '▶' : '❚❚'; $('#vgPause', el).setAttribute('aria-label', V.paused ? 'Resume' : 'Pause');
  $('#vgAuto', el).setAttribute('aria-pressed', V.playing); $('#vgAuto', el).classList.toggle('pri', V.playing);
  $('#vgPrev', el).disabled = V.i <= 0; $('#vgNext', el).disabled = V.i === L.length - 1;
  $$('#vgProg button', el).forEach((b, k) => { b.classList.toggle('done', k <= V.i); b.classList.toggle('on', k === V.i); });
  const l = L[V.i]; $('#vgWhere', el).innerHTML = `<b>Station ${V.i + 1} / ${L.length}</b>&nbsp;${esc(team() ? l.title : NO.layerTitle(l))}`;
  $('#vgMapLink', el).href = team() ? NO.JOURNEYS[J].lab(l) : '#map/' + l.id; $('#vgMapLink', el).textContent = team() ? 'Open the lab' : 'Open on the map';
}
function go(i) {
  i = clamp(i, 0, L.length - 1); if (i === V.i && V.warp === 0 && V.assets) return;
  V.warpFrom = V.i; V.i = i; V.p = 0; V.hold = 0;
  V.warp = NO.reduced() ? 0 : 1; V.t0 = performance.now() + (NO.reduced() ? 0 : WARP);
  if (!team()) NO.set('layer', L[i].id);
  history.replaceState(null, '', '#voyage/' + (team() ? J + ':' : '') + L[i].id);
  panel(); paintCtl();
}
function panel() {
  const l = L[V.i];
  if (team()) { $('#vgPanel', el).innerHTML = NO.JOURNEYS[J].panel(l, V.i); NO.JOURNEYS[J].wire($('#vgPanel', el)); }
  else { $('#vgPanel', el).innerHTML = NO.layerPanel(l.id); NO.mountDemos($('#vgPanel', el)); }
  V.assetsKey = '';
}

/* ---------- per-station assets (real activations of the selected model) ---------- */
function assets() {
  const key = [J, S.model, S.sample, V.i].join('|'); if (V.assetsKey === key) return V.assets;
  if (team()) { V.assets = L[V.i].assets ? L[V.i].assets() : {}; V.assetsKey = key; return V.assets; }
  const id = L[V.i].id, A = {};
  A.f = NO.forward(S.model, S.sample); A.r = NO.M[S.sample];
  A.thumb = NO.thumb(S.sample); A.c96 = NO.rgbCanvas(NO.x255(S.sample), 96);
  const conv = {conv1: ['input', 'conv1'], conv2: ['pool1', 'conv2'], conv3: ['pool2', 'conv3']}[id];
  if (conv) {
    const [src, dst] = conv, [Hs, , Cs] = NO.SHAPES[src] || [96, 96, 3];
    A.src = src === 'input' ? A.c96 : NO.featureCanvas(S.model, S.sample, src, NO.topChannels(S.model, S.sample, src, 1)[0]);
    A.srcN = Hs; A.top = NO.topChannels(S.model, S.sample, dst, 6); A.dst = A.top.map(c => NO.featureCanvas(S.model, S.sample, dst, c)); A.dstN = NO.SHAPES[dst][0]; A.C = NO.SHAPES[dst][2]; A.Cs = Cs;
  }
  const pool = {pool1: 'conv1', pool2: 'conv2', pool3: 'conv3'}[id];
  if (pool) { const c = NO.topChannels(S.model, S.sample, pool, 1)[0]; A.src = NO.featureCanvas(S.model, S.sample, pool, c); A.dst = NO.featureCanvas(S.model, S.sample, id, c); A.srcN = NO.SHAPES[pool][0]; A.ch = c; }
  if (id === 'gap') { A.maps = Array.from({length: 64}, (_, c) => NO.featureCanvas(S.model, S.sample, 'pool3', c)); }
  if (id === 'augment') { const x = NO.x255(S.sample); A.frames = [[0, false], [-10, false], [10, true], [6, false], [-4, true]].map(([d, f]) => NO.rgbCanvas(NO.rotateFlip(x, 96, d, f), 96)); }
  if (id === 'normalize') { const x = NO.x255(S.sample), hist = new Array(32).fill(0); for (const v of x) hist[Math.min(31, Math.floor(v / 8))]++; A.hist = hist; }
  if (id === 'dataset' || id === 'split') { const R = NO.rng(5); A.cloud = Array.from({length: 120}, () => { const k = Math.floor(R() * NO.M.length); return {k, a: R() * Math.PI * 2, r: .25 + R() * .75, s: .6 + R() * .6}; }); }
  V.assets = A; V.assetsKey = key; return A;
}

/* ---------- render loop ---------- */
function frame(now) {
  if (!active) return;
  const r = cv.getBoundingClientRect(); if (r.width !== W || r.height !== H) { W = r.width; H = r.height; NO.fitCanvas(cv, W, H); }
  const dt = Math.min(64, now - (V.last || now)); V.last = now;
  // warp progress
  if (V.warp > 0) { V.warp = clamp(1 - (now - (V.t0 - WARP)) / WARP, 0, 1); }
  // station animation progress
  if (!V.paused && V.warp === 0) {
    if (NO.reduced()) V.p = 1; else V.p = clamp((now - V.t0) / DUR, 0, 1);
    if (V.p >= 1 && V.playing) { V.hold += dt; if (V.hold > DWELL) { if (V.i < L.length - 1) go(V.i + 1); else { V.playing = false; paintCtl(); } } }
  } else if (V.paused) V.t0 += dt;
  draw(now);
  raf = requestAnimationFrame(frame);
}
function draw(now) {
  const space = S.theme === 'space', C = NO.C;
  g.clearRect(0, 0, W, H);
  // background
  if (space) { const gr = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * .7); gr.addColorStop(0, '#0a1236'); gr.addColorStop(1, '#03050f'); g.fillStyle = gr; } else g.fillStyle = C.space;
  g.fillRect(0, 0, W, H);
  // stars: streaks while warping
  const warp = V.warp, speed = NO.reduced() ? 0 : (.0006 + warp * .03);
  for (const s of stars) {
    const z0 = s.z; s.z -= speed; if (s.z <= .02) { s.z = 1; }
    const k = 1 / s.z, x = W / 2 + s.x * W * .5 * k * .35, y = H / 2 + s.y * H * .5 * k * .35;
    if (x < -20 || x > W + 20 || y < -20 || y > H + 20) { if (s.z < .5) s.z = 1; continue; }
    const a = s.b * (1 - s.z) * (space ? 1 : .55);
    if (warp > .05) {
      const k0 = 1 / Math.min(1, z0 + warp * .08), x0 = W / 2 + s.x * W * .5 * k0 * .35, y0 = H / 2 + s.y * H * .5 * k0 * .35;
      g.strokeStyle = space ? `rgba(${170 + 80 * s.h},${215},255,${a})` : rgba(C.muted, a); g.lineWidth = 1.4 * (1.2 - s.z); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x, y); g.stroke();
    } else { g.fillStyle = space ? `rgba(225,232,255,${a})` : rgba(C.muted, a * .8); const sz = 1.8 * (1.15 - s.z); g.fillRect(x, y, sz, sz); }
  }
  // the station
  const l = L[V.i], kind = team() ? l.kind : NO.layerKind(l), col = C[kind] || C.conv;
  const arrive = 1 - warp, sc = NO.reduced() ? 1 : lerp(.25, 1, ease(arrive));
  const box = Math.min(W * .92, H * .8, 760), bw = Math.min(W * .94, box * 1.35), bh = box * .78;
  g.save(); g.globalAlpha = clamp(arrive * 1.3 - .2, 0, 1); g.translate(W / 2, H / 2 + 8); g.scale(sc, sc);
  // station ring
  const glow = g.createRadialGradient(0, 0, bh * .2, 0, 0, bw * .62); glow.addColorStop(0, rgba(col, space ? .1 : .06)); glow.addColorStop(1, rgba(col, 0)); g.fillStyle = glow; g.fillRect(-bw, -bh, bw * 2, bh * 2);
  NO.rr(g, -bw / 2, -bh / 2, bw, bh, 26); g.strokeStyle = rgba(col, .55); g.lineWidth = 1.6; g.stroke();
  g.fillStyle = col; g.font = '800 13px "Exo 2",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'top';
  g.fillText(((team() ? l.kick : NO.KIND_NAME[kind]) + ' · ' + l.short).toUpperCase(), -bw / 2 + 18, -bh / 2 + 14);
  try {
    let sw = bw - 36, sh = bh - 64;
    if (team() && sw < 560) { const k = sw / 560; g.translate(0, 10); g.scale(k, k); sw = 560; sh = Math.max(sh / k, 300); }   // teammates' scenes are laid out for >= 560 px; shrink them on phones
    (team() ? l.scene : SCENE[l.id] || SCENE._)(g, assets(), ease(V.p), sw, sh, col, now);
  } catch (e) { console.error(e); }
  g.restore();
}

/* ---------- drawing helpers for scenes (origin = station centre) ---------- */
const T = (s, x, y, o = {}) => { g.font = `${o.w || 700} ${o.size || 13}px ${o.mono ? '"JetBrains Mono",monospace' : '"Exo 2",sans-serif'}`; g.fillStyle = o.c || NO.C.ink; g.textAlign = o.al || 'center'; g.textBaseline = o.bl || 'middle'; g.fillText(s, x, y); };
const img = (c, x, y, s, smooth) => { g.save(); g.imageSmoothingEnabled = !!smooth; g.drawImage(c, x, y, s, s); g.restore(); g.strokeStyle = rgba(NO.C.ink, .5); g.lineWidth = 1; g.strokeRect(x, y, s, s); };
const arrow = (x1, y1, x2, y2, col, a = 1) => { g.strokeStyle = rgba(col, a); g.fillStyle = rgba(col, a); g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); const an = Math.atan2(y2 - y1, x2 - x1); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 9 * Math.cos(an - .4), y2 - 9 * Math.sin(an - .4)); g.lineTo(x2 - 9 * Math.cos(an + .4), y2 - 9 * Math.sin(an + .4)); g.closePath(); g.fill(); };
const stack = (cvs, x, y, s, col, n) => { const k = Math.min(n || cvs.length, 6), dx = s * .07; for (let i = k - 1; i >= 0; i--) { const c = cvs[i % cvs.length]; g.globalAlpha *= 1; img(c, x + i * dx, y - i * dx, s); if (i) { g.fillStyle = rgba(NO.C.bg, .25); g.fillRect(x + i * dx, y - i * dx, s, s); } } g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(x, y, s, s); };
const shapeLbl = (s, x, y, col) => T(s, x, y, {mono: true, size: 13, c: col || NO.C.muted, w: 600});
const clsCol = i => NO.C[NO.CLS[i]];
NO.VG = {T, img, arrow, shapeLbl, clsCol};   // drawing helpers shared with the teammates' journeys (journeys.js)

/* ---------- the 19 scenes ---------- */
const SCENE = {
  _(gx, A, p, w, hh) { T('…', 0, 0); },
  dataset(gx, A, p, w, hh, col, now) {
    const R = Math.min(w, hh) * .42, rot = NO.reduced() ? 0 : now * .00006;
    A.cloud.forEach((o, k) => { const rr = o.r * R * lerp(1.6, 1, p), a = o.a + rot * (1 + o.r), x = Math.cos(a) * rr * 1.35, y = Math.sin(a) * rr * .8, s = 22 * o.s; g.globalAlpha = .35 + .5 * p; img(NO.thumb(NO.M[o.k].i), x - s / 2, y - s / 2, s); });
    g.globalAlpha = 1; const s = 84 * (0.6 + .4 * p); img(A.thumb, -s / 2, -s / 2, s);
    T('CIFAR-10 · 60,000 images · 10 classes · 32 × 32 × 3', 0, hh / 2 - 6, {size: 14, c: NO.C.muted});
    T(`Passenger: ${A.r.id} (${NO.CLS[A.r.label]}), ${A.r.tfds}`, 0, -hh / 2 + 34, {size: 14});
  },
  remap(gx, A, p, w, hh) {
    const rows = 5, gap = Math.min(54, hh / 6.2), y0 = -gap * 2, xl = -w * .28, xr = w * .22;
    for (let i = 0; i < rows; i++) {
      const y = y0 + i * gap, on = i === A.r.label, t = clamp(p * 1.6 - i * .12, 0, 1);
      NO.rr(g, xl - 70, y - 18, 140, 36, 10); g.fillStyle = rgba(clsCol(i), on ? .3 : .12); g.fill();
      T(`${i + 2} · ${NO.CLS[i]}`, xl, y, {size: 16});
      if (t > 0) arrow(xl + 76, y, lerp(xl + 76, xr - 64, t), y, NO.C.prep, .9);
      NO.rr(g, xr - 58, y - 18, 116, 36, 10); g.fillStyle = rgba(clsCol(i), on ? .35 : .12 * t); g.fill();
      T(`label ${i}`, xr, y, {size: 16, c: t > .9 ? NO.C.ink : NO.C.muted});
      if (on) img(A.thumb, xr + 72, y - 16, 32);
    }
    T('original CIFAR-10 ID', xl, y0 - gap * .85, {c: NO.C.muted}); T('new label for softmax', xr, y0 - gap * .85, {c: NO.C.muted});
  },
  split(gx, A, p, w, hh) {
    const bins = [['train', 300, NO.C.prep, 'official train'], ['val', 100, NO.C.math, 'official train'], ['test', 100, NO.C.eval, 'official test']];
    const bw = w / 3.6, by = hh * .1, bh = hh * .34;
    bins.forEach(([s, n, c, src], k) => {
      const x = (k - 1) * (bw + 26) - bw / 2; NO.rr(g, x, by - bh / 2, bw, bh, 14); g.strokeStyle = c; g.lineWidth = 2; g.stroke();
      const filled = Math.round(n * clamp(p * 1.25, 0, 1)); g.fillStyle = rgba(c, .18); g.fillRect(x + 2, by + bh / 2 - (bh - 4) * filled / n, bw - 4, (bh - 4) * filled / n);
      T(`${s} · ${filled}`, x + bw / 2, by - bh / 2 - 16, {size: 16, c}); T(`from ${src}`, x + bw / 2, by + bh / 2 + 16, {size: 12, c: NO.C.muted});
      if (s === A.r.split && p > .7) img(A.thumb, x + bw / 2 - 20, by - 20, 40);
    });
    A.cloud.slice(0, 40).forEach((o, k) => { const r = NO.M[o.k], bi = ['train', 'val', 'test'].indexOf(r.split), t = clamp(p * 1.4 - k / 60, 0, 1), sx = Math.cos(o.a) * w * .4, sy = -hh * .38, tx = (bi - 1) * (bw + 26), ty = by; const x = lerp(sx, tx, ease(t)), y = lerp(sy, ty, ease(t)); g.globalAlpha = 1 - t * .9; img(NO.thumb(r.i), x - 9, y - 9, 18); });
    g.globalAlpha = 1; T('seed 2033 · 60 / 20 / 20 per class · duplicates checked with SHA-256 and dHash', 0, -hh / 2 + 34, {size: 14, c: NO.C.muted});
  },
  resize(gx, A, p, w, hh) {
    const s = Math.min(w * .34, hh * .62), x1 = -w * .23 - s / 2, x2 = w * .23 - s / 2, y = -s / 2 + 6;
    img(A.thumb, x1, y, s); g.strokeStyle = rgba(NO.C.ink, .14); g.lineWidth = 1; for (let i = 1; i < 32; i++) { g.beginPath(); g.moveTo(x1 + i * s / 32, y); g.lineTo(x1 + i * s / 32, y + s); g.moveTo(x1, y + i * s / 32); g.lineTo(x1 + s, y + i * s / 32); g.stroke(); }
    g.save(); g.beginPath(); g.rect(x2, y, s * p, s); g.clip(); img(A.c96, x2, y, s); g.restore(); g.strokeStyle = rgba(NO.C.prep, .9); g.strokeRect(x2, y, s, s);
    arrow(x1 + s + 12, 0, x2 - 12, 0, NO.C.prep);
    shapeLbl('32 × 32 × 3 · uint8', x1 + s / 2, y + s + 18); shapeLbl('96 × 96 × 3 · float32', x2 + s / 2, y + s + 18, NO.C.prep);
    T('bilinear: each new pixel mixes its 4 nearest originals · no new detail', 0, -hh / 2 + 34, {size: 14, c: NO.C.muted});
  },
  normalize(gx, A, p, w, hh) {
    const x0 = -w * .42, x1 = w * .42, base = hh * .2, top = -hh * .25, mx = Math.max(...A.hist);
    A.hist.forEach((v, k) => { const bx = lerp(x0, x1, k / 32), bwid = (x1 - x0) / 32 - 2, bh = (base - top) * v / mx; g.fillStyle = rgba(NO.C.prep, .65); g.fillRect(bx, base - bh, bwid, bh); });
    g.strokeStyle = NO.C.muted; g.beginPath(); g.moveTo(x0, base); g.lineTo(x1, base); g.stroke();
    const ticks = [0, .25, .5, .75, 1]; ticks.forEach(t => { const x = lerp(x0, x1, t), v255 = t * 255; T(lerp(v255, t, p).toFixed(p > .5 ? 2 : 0), x, base + 18, {mono: true, size: 13, c: p > .5 ? NO.C.prep : NO.C.muted}); });
    T(p < .5 ? 'pixel values of this image, 0 … 255' : 'after x / 255: the same shape, now 0 … 1', 0, base + 44, {size: 15});
    T('x_A = x / 255', 0, -hh / 2 + 34, {size: 18, c: NO.C.math, mono: true});
  },
  augment(gx, A, p, w, hh, col, now) {
    const s = Math.min(w * .3, hh * .56), y = -s / 2;
    img(A.c96, -w * .25 - s / 2, y, s); shapeLbl('validation / test: unchanged', -w * .25, y + s + 18);
    const k = NO.reduced() ? 2 : Math.floor(now / 900) % A.frames.length; img(A.frames[k], w * .25 - s / 2, y, s, true);
    g.strokeStyle = NO.C.prep; g.lineWidth = 2; g.strokeRect(w * .25 - s / 2, y, s, s); shapeLbl('training: a new flip / rotation each epoch', w * .25, y + s + 18, NO.C.prep);
    T('RandomFlip("horizontal") + RandomRotation(10/360) → ±10°', 0, -hh / 2 + 34, {size: 14, c: NO.C.muted});
  },
  conv1: (...a) => convScene('conv1', ...a), conv2: (...a) => convScene('conv2', ...a), conv3: (...a) => convScene('conv3', ...a),
  pool1: (...a) => poolScene(...a), pool2: (...a) => poolScene(...a), pool3: (...a) => poolScene(...a),
  gap(gx, A, p, w, hh) {
    const n = 8, cell = Math.min(hh * .6, w * .4) / n, x0 = -w * .42, y0 = -cell * n / 2 + 10, f = A.f, mx = Math.max(...f.gap) || 1;
    A.maps.forEach((c, k) => { const t = clamp(p * 1.5 - k / 90, 0, 1), sx = x0 + (k % n) * cell, sy = y0 + Math.floor(k / n) * cell, tx = w * .02 + k * (w * .4 / 64), ty = y0 + cell * n; const x = lerp(sx, tx, ease(t)), y = lerp(sy, ty, ease(t)), s = lerp(cell - 2, w * .4 / 64 - 1, ease(t)); g.globalAlpha = 1 - t; img(c, x, y, s); g.globalAlpha = t; const bh = f.gap[k] / mx * cell * n * .9; g.fillStyle = NO.C.math; g.fillRect(tx, y0 + cell * n - bh * t, w * .4 / 64 - 1, bh * t); });
    g.globalAlpha = 1; shapeLbl('12 × 12 × 64', x0 + cell * n / 2, y0 + cell * n + 18); shapeLbl('64 averages', w * .22, y0 + cell * n + 18, NO.C.math);
    T('g_c = mean of the 144 values of map c', 0, -hh / 2 + 34, {size: 15, c: NO.C.math, mono: true});
  },
  dense32(gx, A, p, w, hh, col, now) { denseScene(A, p, w, hh, now, false); },
  dropout(gx, A, p, w, hh, col, now) { denseScene(A, p, w, hh, now, true); },
  predictions(gx, A, p, w, hh) {
    const pr = A.f.probs, top = pr.indexOf(Math.max(...pr));
    NO.CLS.forEach((c, i) => { const x = (i - 2) * w * .19, R = 14 + 70 * Math.sqrt(pr[i]) * ease(p), y = -8; const gr = g.createRadialGradient(x - R * .3, y - R * .3, 1, x, y, R); gr.addColorStop(0, rgba(clsCol(i), .95)); gr.addColorStop(1, rgba(clsCol(i), .35)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); if (i === A.r.label) { g.strokeStyle = NO.C.ink; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.arc(x, y, R + 6, 0, 7); g.stroke(); g.setLineDash([]); } T(c, x, y + 98, {size: 15, w: i === top ? 800 : 600}); T((pr[i] * 100 * ease(p)).toFixed(1) + '%', x, y + 118, {mono: true, size: 13, c: NO.C.muted}); });
    if (p > .95) { const x = (top - 2) * w * .19; img(A.thumb, x - 18, -hh / 2 + 52, 36); }
    T(`prediction: ${NO.CLS[top]} · true: ${NO.CLS[A.r.label]} ${top === A.r.label ? '✓' : '✗'}`, 0, -hh / 2 + 34, {size: 15, c: top === A.r.label ? NO.C.ok : NO.C.no});
  },
  loss(gx, A, p, w, hh) {
    const x0 = -w * .38, x1 = w * .38, y0 = hh * .28, y1 = -hh * .28, L5 = 4.6;
    const X = q => lerp(x0, x1, q), Y = v => lerp(y0, y1, v / L5);
    g.strokeStyle = NO.C.muted; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.moveTo(x0, y0); g.lineTo(x0, y1); g.stroke();
    g.strokeStyle = NO.C.train; g.lineWidth = 2.5; g.beginPath(); for (let k = 1; k <= 100 * p; k++) { const q = k / 100; const y = Y(Math.min(L5, -Math.log(q))); k === 1 ? g.moveTo(X(q), y) : g.lineTo(X(q), y); } g.stroke();
    const q = A.f.probs[A.r.label], lv = -Math.log(q);
    if (p > .8) { g.fillStyle = NO.C.ink; g.beginPath(); g.arc(X(q), Y(Math.min(L5, lv)), 6, 0, 7); g.fill(); T(`p(true) = ${q.toFixed(3)} → L = ${lv.toFixed(3)}`, X(q) + 12, Y(Math.min(L5, lv)) - 14, {al: 'left', size: 14}); }
    [[.2, 'ln 5 = 1.609'], [.8, '0.223']].forEach(([qq, s]) => { g.fillStyle = NO.C.muted; g.beginPath(); g.arc(X(qq), Y(-Math.log(qq)), 3, 0, 7); g.fill(); T(s, X(qq), Y(-Math.log(qq)) + 16, {size: 12, c: NO.C.muted}); });
    T('probability given to the true class →', 0, y0 + 20, {size: 13, c: NO.C.muted}); T('L = −ln p(true)', 0, -hh / 2 + 34, {size: 17, c: NO.C.train, mono: true});
  },
  backprop(gx, A, p, w, hh, col, now) {
    const layers = ['input', 'conv1', 'conv2', 'conv3', 'dense', 'out'], xs = layers.map((_, k) => lerp(-w * .4, w * .4, k / 5));
    xs.forEach((x, k) => { NO.rr(g, x - 30, -60, 60, 120, 12); g.strokeStyle = rgba(NO.C.ink, .35); g.lineWidth = 1.5; g.stroke(); T(layers[k], x, 80, {size: 13, c: NO.C.muted}); if (k) { arrow(xs[k - 1] + 34, -20, x - 34, -20, NO.C.conv, .6); arrow(x - 34, 20, xs[k - 1] + 34, 20, NO.C.train, .8); } });
    const t = NO.reduced() ? .5 : (now / 1600) % 1; const fx = lerp(xs[0], xs[5], t), bx = lerp(xs[5], xs[0], t);
    g.fillStyle = NO.C.conv; g.beginPath(); g.arc(fx, -20, 6, 0, 7); g.fill(); g.fillStyle = NO.C.train; g.beginPath(); g.arc(bx, 20, 6, 0, 7); g.fill();
    T('forward: activations', 0, -88, {c: NO.C.conv}); T('backward: ∂L/∂θ by the chain rule', 0, 110, {c: NO.C.train});
    T(`update ${Math.round(228 * p)} / 228 · θ ← θ − η·(Adam step) · η = 0.001`, 0, -hh / 2 + 34, {size: 14, mono: true, c: NO.C.math});
    T('Illustration of the flow; the update count is the real schedule', 0, hh / 2 - 10, {size: 12, c: NO.C.muted});
  },
  checkpoint(gx, A, p, w, hh) {
    const hs = [['A', NO.C.conv], ['A-D', NO.C.dil]], x0 = -w * .4, x1 = w * .4, y0 = hh * .28, y1 = -hh * .26;
    let lo = Infinity, hi = -Infinity; hs.forEach(([m]) => (NO.hist(m) || []).forEach(r => { lo = Math.min(lo, r.val_loss); hi = Math.max(hi, r.val_loss); }));
    const X = e => lerp(x0, x1, (e - 1) / 11), Y = v => lerp(y0, y1, (v - lo) / ((hi - lo) || 1));
    g.strokeStyle = NO.C.muted; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y0); g.stroke();
    for (let e = 1; e <= 12; e++) T(String(e), X(e), y0 + 14, {size: 11, c: NO.C.muted});
    hs.forEach(([m, c]) => { const hh2 = NO.hist(m); if (!hh2) return; const n = Math.max(1, Math.ceil(12 * p)); g.strokeStyle = c; g.lineWidth = m === S.model ? 3 : 1.5; g.globalAlpha = m === S.model ? 1 : .5; g.beginPath(); hh2.slice(0, n).forEach((r, k) => k ? g.lineTo(X(r.epoch), Y(r.val_loss)) : g.moveTo(X(r.epoch), Y(r.val_loss))); g.stroke(); g.globalAlpha = 1;
      const s = NO.summary(m); if (s && p > .95) { const x = X(s.best_epoch), y = Y(s.best_val_loss); g.fillStyle = c; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); T(`${m} best: epoch ${s.best_epoch}, ${s.best_val_loss}`, x - 8, y + (m === 'A' ? -18 : 22), {al: 'right', size: 13, c}); } });
    T('validation loss per epoch (measured) · ★ = saved checkpoint', 0, -hh / 2 + 34, {size: 14, c: NO.C.muted});
  }
};
function convScene(id, gx, A, p, w, hh, col, now) {
  const d = id === 'conv2' ? NO.MODELS[S.model].dil : 1, ccol = d > 1 ? NO.C.dil : NO.C.conv;
  const s = Math.min(w * .32, hh * .6), x1 = -w * .26 - s / 2, x2 = w * .2 - s / 2, y = -s / 2 + 4, N = A.dstN;
  img(A.src, x1, y, s, false);
  // scanning window over the input (same raster order as the output reveal)
  const total = N * N, k = Math.floor(clamp(p, 0, .999) * total), oy = Math.floor(k / N), ox = k % N, cs = s / N;
  if (p < 1) {
    g.strokeStyle = ccol; g.lineWidth = 2;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const tx = x1 + (ox + i * d) * cs, ty = y + (oy + j * d) * cs; g.strokeRect(tx, ty, Math.max(cs, 3), Math.max(cs, 3)); }
    g.strokeStyle = rgba(ccol, .5); g.setLineDash([4, 4]); g.strokeRect(x1 + (ox - d) * cs, y + (oy - d) * cs, (2 * d + 1) * cs, (2 * d + 1) * cs); g.setLineDash([]);
  }
  // other output maps stacked behind
  for (let q = Math.min(5, A.dst.length - 1); q >= 1; q--) { const off = q * s * .06; g.globalAlpha = .5 * p; img(A.dst[q], x2 + off, y - off, s); g.globalAlpha = 1; }
  g.fillStyle = NO.C.bg; g.fillRect(x2, y, s, s);
  g.save(); g.beginPath(); g.rect(x2, y, s, (oy) * cs); g.rect(x2, y + oy * cs, (ox + 1) * cs, cs); if (p >= 1) g.rect(x2, y, s, s); g.clip(); img(A.dst[0], x2, y, s); g.restore();
  g.strokeStyle = ccol; g.lineWidth = 2; g.strokeRect(x2, y, s, s);
  if (p < 1) { g.fillStyle = ccol; g.fillRect(x2 + ox * cs, y + oy * cs, Math.max(cs, 2), Math.max(cs, 2)); arrow(x1 + (ox + .5) * cs, y + (oy + .5) * cs, x2 + (ox + .5) * cs, y + (oy + .5) * cs, ccol, .35); }
  shapeLbl(`${N} × ${N} × ${A.Cs}${id === 'conv1' ? ' (image)' : ''}`, x1 + s / 2, y + s + 18); shapeLbl(`${N} × ${N} × ${A.C}`, x2 + s / 2, y + s + 18, ccol); shapeLbl(`map ${A.top[0]} of ${A.C}`, x2 + s / 2, y + s + 36, ccol);
  T(`3 × 3 kernel${d > 1 ? `, dilation ${d}: taps 2 apart, span 5 × 5` : ', stride 1, SAME padding'} · ReLU`, 0, -hh / 2 + 34, {size: 14, c: ccol});
}
function poolScene(gx, A, p, w, hh) {
  const s = Math.min(w * .34, hh * .6), x1 = -w * .25 - s / 2, x2 = w * .22 - s * .25, y = -s / 2 + 4, N = A.srcN;
  img(A.src, x1, y, s); const so = s / 2;
  const k = Math.floor(clamp(p, 0, .999) * (N / 2) * (N / 2)), oy = Math.floor(k / (N / 2)), ox = k % (N / 2), cs = s / N;
  if (p < 1) { g.strokeStyle = NO.C.math; g.lineWidth = 2; g.strokeRect(x1 + ox * 2 * cs, y + oy * 2 * cs, 2 * cs, 2 * cs); }
  g.fillStyle = NO.C.bg; g.fillRect(x2, y + so / 2, so, so);
  g.save(); g.beginPath(); g.rect(x2, y + so / 2, so, oy * cs); g.rect(x2, y + so / 2 + oy * cs, (ox + 1) * cs, cs); if (p >= 1) g.rect(x2, y + so / 2, so, so); g.clip(); img(A.dst, x2, y + so / 2, so); g.restore();
  g.strokeStyle = NO.C.conv; g.strokeRect(x2, y + so / 2, so, so);
  arrow(x1 + s + 12, 0, x2 - 12, 0, NO.C.muted);
  shapeLbl(`${N} × ${N}`, x1 + s / 2, y + s + 18); shapeLbl(`${N / 2} × ${N / 2} (map ${A.ch})`, x2 + so / 2, y + so * 1.5 + 18, NO.C.conv);
  T('2 × 2 windows, stride 2: keep the largest of 4 · 0 parameters', 0, -hh / 2 + 34, {size: 14, c: NO.C.muted});
}
function denseScene(A, p, w, hh, now, drop) {
  const f = A.f, gv = Array.from(f.gap), dv = Array.from(f.dense32), wd = NO.weightsFor(S.model).dense32, mg = Math.max(...gv) || 1, md = Math.max(...dv) || 1;
  const xL = -w * .32, xR = w * .3, yIn = k => lerp(-hh * .38, hh * .32, k / 63), yOut = k => lerp(-hh * .34, hh * .28, k / 31);
  if (!drop) { // strongest real connections
    const lines = []; for (let o = 0; o < 32; o++) for (let i = 0; i < 64; i++) { const v = gv[i] * wd.k[i * 32 + o]; if (Math.abs(v) > 0) lines.push([Math.abs(v), i, o, v]); }
    lines.sort((a, b) => b[0] - a[0]); const mx = lines.length ? lines[0][0] : 1;
    lines.slice(0, Math.round(160 * p)).forEach(([a, i, o, v]) => { g.strokeStyle = rgba(v > 0 ? NO.C.math : NO.C.no, .15 + .6 * a / mx); g.lineWidth = .6 + 1.6 * a / mx; g.beginPath(); g.moveTo(xL, yIn(i)); g.lineTo(xR, yOut(o)); g.stroke(); });
  }
  gv.forEach((v, i) => { g.fillStyle = rgba(NO.C.math, .15 + .85 * v / mg); g.beginPath(); g.arc(xL, yIn(i), 3.2, 0, 7); g.fill(); });
  const R = NO.rng(drop ? Math.floor((NO.reduced() ? 0 : now) / 1100) + 3 : 1);
  dv.forEach((v, o) => { const off = drop && p > .3 && R() < .2; const r = 7; if (off) { g.strokeStyle = NO.C.no; g.setLineDash([3, 3]); g.lineWidth = 1.5; g.beginPath(); g.arc(xR, yOut(o), r, 0, 7); g.stroke(); g.setLineDash([]); } else { g.fillStyle = v > 0 ? rgba(NO.C.math, .2 + .8 * v / md * Math.min(1, p * 2)) : rgba(NO.C.muted, .15); g.beginPath(); g.arc(xR, yOut(o), r, 0, 7); g.fill(); g.strokeStyle = rgba(NO.C.math, .7); g.lineWidth = 1; g.stroke(); } });
  T('64 GAP values', xL, hh * .32 + 22, {size: 13, c: NO.C.muted}); T(drop ? '32 values, 20% dropped (training only)' : '32 neurons · ReLU', xR, hh * .28 + 26, {size: 13, c: NO.C.muted});
  T(drop ? 'Dropout(0.2): masks change every step · survivors × 1.25 · off at inference' : 'y = ReLU(W·g + b) · lines: the 160 strongest real weight × input products', 0, -hh / 2 + 34, {size: 14, c: drop ? NO.C.no : NO.C.math});
  if (drop) T('Activations are real; the masks are random draws (illustration)', 0, hh / 2 - 8, {size: 12, c: NO.C.muted});
}

/* ---------- view interface ---------- */
NO.views.voyage = {
  mount,
  show(arg) {
    active = true; let a = arg || '';
    const m = /^(adham|jasmine)(?::(.*))?$/.exec(a); setJourney(m ? m[1] : 'ahmad'); a = m ? m[2] || '' : a;
    const i = team() ? Math.max(0, L.findIndex(l => l.id === a)) : a ? L.findIndex(l => l.id === a) : L.findIndex(l => l.id === S.layer);
    V.i = -1; go(i >= 0 ? i : 0); cancelAnimationFrame(raf); V.last = 0; raf = requestAnimationFrame(frame); setTimeout(() => cv.focus({preventScroll: true}), 50);
  },
  hide() { active = false; cancelAnimationFrame(raf); V.playing = false; }
};
})();
