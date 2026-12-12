/* =====================================================================
   Neural Odyssey · core
   Shared helpers, app state, real-data decoding and the real forward pass
   of Model A / Model A-D (weights exported from the trained checkpoints).
   ===================================================================== */
'use strict';

const NO = window.NO = {views: {}};      // global namespace for all modules; views are registered by each module
const D = window.ODYSSEY_DATA || null;  // real project data (data/site_data.js)
NO.D = D;

/* ---------- tiny DOM / number helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = n => Number(n).toLocaleString('en-US');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const num = (v, d = 3) => (typeof v === 'number' && isFinite(v)) ? v.toFixed(d) : '–';
const pct = (v, d = 0) => (typeof v === 'number' && isFinite(v)) ? (v * 100).toFixed(d) + '%' : '–';
function h(tag, attrs, html) { const e = document.createElement(tag); if (attrs) for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e[k] = attrs[k]; else e.setAttribute(k, attrs[k]); } if (html != null) e.innerHTML = html; return e; }
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function rgba(hex, a) { let s = String(hex).replace('#', ''); if (s.length === 3) s = s.split('').map(c => c + c).join(''); const n = parseInt(s, 16) || 0; return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; }
Object.assign(NO, {$, $$, esc, fmt, clamp, lerp, ease, num, pct, h, rng, rgba});

/* ---------- persistent settings and progress (localStorage, never uploaded) ---------- */
const store = NO.store = {
  get(k, d) { try { const v = localStorage.getItem('odyssey.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('odyssey.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem('odyssey.' + k); } catch (e) { /* storage blocked */ } }
};

/* ---------- constants of the project ---------- */
const CLS = NO.CLS = ['bird', 'cat', 'deer', 'dog', 'frog'];
NO.CLS_ORIG = [2, 3, 4, 5, 6];
NO.CIFAR10 = ['airplane', 'automobile', 'bird', 'cat', 'deer', 'dog', 'frog', 'horse', 'ship', 'truck'];
NO.MODELS = {A: {key: 'A', label: 'Model A', dil: 1, wkey: 'A'}, 'A-D': {key: 'A-D', label: 'Model A-D', dil: 2, wkey: 'AD'}};

/* ---------- app state (shared by every view) ---------- */
const S = NO.S = {
  model: store.get('model', 'A'),       // 'A' or 'A-D'
  sample: store.get('sample', 300),     // index into the manifest (300 = dl201_300, first validation bird)
  layer: store.get('layer', 'conv1'),   // selected layer, shared by the map and the voyage
  theme: store.get('theme', 'space'),   // 'space' or 'study'
  motion: store.get('motion', matchMedia('(prefers-reduced-motion: reduce)').matches ? 'reduced' : 'full'),
  view: 'home'
};
if (!NO.MODELS[S.model]) S.model = 'A';
const listeners = {};
NO.on = (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); };
NO.emit = (ev, v) => { (listeners[ev] || []).forEach(fn => { try { fn(v); } catch (e) { console.error(e); } }); };
NO.set = (k, v) => { if (S[k] === v) return; S[k] = v; if (k !== 'view') store.set(k, v); NO.emit(k, v); NO.emit('state', k); };
NO.reduced = () => S.motion === 'reduced';

/* ---------- colours (read from CSS so both themes stay in sync) ---------- */
const C = NO.C = {};
NO.readColors = () => {
  const cs = getComputedStyle(document.documentElement);
  ['bg', 'ink', 'muted', 'line', 'panel', 'soft', 'conv', 'dil', 'math', 'prep', 'train', 'eval', 'ok', 'no',
   'bird', 'cat', 'deer', 'dog', 'frog', 'space', 'code', 'codefg'].forEach(k => { C[k] = cs.getPropertyValue('--' + k).trim() || '#888'; });
};
NO.clsColor = i => C[CLS[i]];

/* =====================================================================
   Real data: manifest, images, weights
   ===================================================================== */
NO.ready = false;
NO.missing = [];                        // names of datasets that could not be loaded
const M = NO.M = [];                    // manifest rows as objects
if (D) {
  D.manifest.forEach((r, i) => M.push({i, id: r[0], split: r[1], osplit: r[2], oidx: r[3], tfds: r[4], olabel: r[5], label: r[6], sha: r[7], dhash: r[8]}));
} else NO.missing.push('site_data.js');
NO.bySplit = s => M.filter(r => r.split === s);
NO.byId = id => M.find(r => r.id === id);

/* decode base64 float32 */
function f32(b64) { const bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return new Float32Array(u.buffer); }
const W = NO.W = {};
if (D && D.weights) for (const mk of ['A', 'AD']) {
  const src = D.weights[mk], w = {};
  for (const ln in src) w[ln] = {k: f32(src[ln].k), b: f32(src[ln].b), kshape: src[ln].kshape, dilation: src[ln].dilation || 1};
  W[mk] = w;
}
NO.weightsFor = model => W[NO.MODELS[model].wkey];

/* images: one PNG sprite with 500 images of 32x32 in manifest order */
const PIX = NO.PIX = [];                // Uint8ClampedArray(32*32*4) per sample
NO.loadImages = () => new Promise(res => {
  if (!D || !D.sprite) { res(false); return; }
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(im, 0, 0);
    const cols = D.sprite.cols;
    for (let i = 0; i < M.length; i++) { const x = (i % cols) * 32, y = Math.floor(i / cols) * 32; PIX[i] = g.getImageData(x, y, 32, 32).data; }
    res(true);
  };
  im.onerror = () => res(false);
  im.src = 'data:image/png;base64,' + D.sprite.png;
});

/* 32x32 canvas of one sample (cached) */
const THUMBS = new Map();
NO.thumb = i => {
  if (THUMBS.has(i)) return THUMBS.get(i);
  const c = document.createElement('canvas'); c.width = c.height = 32;
  if (PIX[i]) c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(PIX[i]), 32, 32), 0, 0);
  THUMBS.set(i, c); return c;
};

/* =====================================================================
   Preprocessing, exactly as the notebook
   ===================================================================== */
/* tf.image.resize(method="bilinear"): half-pixel centres, edge clamp (upsampling 32 -> 96) */
NO.resize = (px, s = 32, n = 96) => {
  const out = new Float32Array(n * n * 3), sc = s / n;
  for (let y = 0; y < n; y++) {
    const fy = (y + .5) * sc - .5, y0 = Math.floor(fy), ty = fy - y0, ya = clamp(y0, 0, s - 1), yb = clamp(y0 + 1, 0, s - 1);
    for (let x = 0; x < n; x++) {
      const fx = (x + .5) * sc - .5, x0 = Math.floor(fx), tx = fx - x0, xa = clamp(x0, 0, s - 1), xb = clamp(x0 + 1, 0, s - 1);
      for (let c = 0; c < 3; c++) {
        const a = px[(ya * s + xa) * 4 + c], b = px[(ya * s + xb) * 4 + c], cc = px[(yb * s + xa) * 4 + c], d = px[(yb * s + xb) * 4 + c];
        out[(y * n + x) * 3 + c] = (a * (1 - tx) + b * tx) * (1 - ty) + (cc * (1 - tx) + d * tx) * ty;
      }
    }
  }
  return out;
};
const R255 = new Map();
NO.x255 = i => { if (!R255.has(i)) R255.set(i, NO.resize(PIX[i])); return R255.get(i); };   // 96x96x3 float32 in [0,255]
NO.x01 = i => NO.x255(i).map(v => v / 255);                                                   // scratch input in [0,1]

/* =====================================================================
   The real forward pass of the scratch CNN (Keras layer semantics)
   Tensors are HWC Float32Arrays. Conv: SAME zero padding, stride 1, dilation d, ReLU.
   ===================================================================== */
function conv2d(x, H, Cin, layer) {
  const k = layer.k, b = layer.b, Cout = layer.kshape[3], d = layer.dilation, pad = d;   // K=3 -> SAME pad = d*(3-1)/2 = d
  const y = new Float32Array(H * H * Cout);
  for (let oy = 0; oy < H; oy++) for (let ox = 0; ox < H; ox++) {
    const o = (oy * H + ox) * Cout;
    for (let co = 0; co < Cout; co++) y[o + co] = b[co];
    for (let ky = 0; ky < 3; ky++) {
      const iy = oy + ky * d - pad; if (iy < 0 || iy >= H) continue;
      for (let kx = 0; kx < 3; kx++) {
        const ix = ox + kx * d - pad; if (ix < 0 || ix >= H) continue;
        const xi = (iy * H + ix) * Cin, ki = (ky * 3 + kx) * Cin * Cout;
        for (let ci = 0; ci < Cin; ci++) {
          const v = x[xi + ci]; if (v === 0) continue;
          const kr = ki + ci * Cout;
          for (let co = 0; co < Cout; co++) y[o + co] += v * k[kr + co];
        }
      }
    }
  }
  for (let i = 0; i < y.length; i++) if (y[i] < 0) y[i] = 0;              // ReLU
  return y;
}
function maxpool(x, H, C) {
  const h2 = H >> 1, y = new Float32Array(h2 * h2 * C);
  for (let oy = 0; oy < h2; oy++) for (let ox = 0; ox < h2; ox++) for (let c = 0; c < C; c++) {
    const a = ((2 * oy) * H + 2 * ox) * C + c;
    y[(oy * h2 + ox) * C + c] = Math.max(x[a], x[a + C], x[a + H * C], x[a + H * C + C]);
  }
  return y;
}
function gap(x, H, C) { const y = new Float32Array(C); for (let i = 0; i < H * H; i++) for (let c = 0; c < C; c++) y[c] += x[i * C + c]; for (let c = 0; c < C; c++) y[c] /= H * H; return y; }
function dense(x, layer, relu) { const [nin, nout] = layer.kshape, y = new Float32Array(nout); for (let o = 0; o < nout; o++) { let s = layer.b[o]; for (let i = 0; i < nin; i++) s += x[i] * layer.k[i * nout + o]; y[o] = relu ? Math.max(0, s) : s; } return y; }
NO.softmax = z => { const m = Math.max(...z), e = Array.from(z, v => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); };

const FWD = new Map();
NO.forward = (model, i) => {
  const key = model + '|' + i; if (FWD.has(key)) return FWD.get(key);
  const w = NO.weightsFor(model); if (!w || !PIX[i]) return null;
  const x = NO.x01(i);
  const conv1 = conv2d(x, 96, 3, w.conv1), pool1 = maxpool(conv1, 96, 16);
  const conv2 = conv2d(pool1, 48, 16, w.conv2), pool2 = maxpool(conv2, 48, 32);
  const conv3 = conv2d(pool2, 24, 32, w.conv3), pool3 = maxpool(conv3, 24, 64);
  const g = gap(pool3, 12, 64), d32 = dense(g, w.dense32, true), logits = dense(d32, w.predictions, false);
  const r = {input: x, conv1, pool1, conv2, pool2, conv3, pool3, gap: g, dense32: d32, dropout: d32, logits, probs: NO.softmax(logits)};
  FWD.set(key, r); if (FWD.size > 40) FWD.delete(FWD.keys().next().value);
  return r;
};
NO.kerasProbs = (model, i) => D && D.keras_probs ? D.keras_probs[NO.MODELS[model].wkey][i] : null;

/* layer geometry (the real architecture; dil comes from the selected model) */
NO.SHAPES = {input: [96, 96, 3], conv1: [96, 96, 16], pool1: [48, 48, 16], conv2: [48, 48, 32], pool2: [24, 24, 32], conv3: [24, 24, 64], pool3: [12, 12, 64], gap: [64], dense32: [32], dropout: [32], predictions: [5]};

/* one channel of an HWC tensor as a Float32Array */
NO.channel = (t, H, C, c) => { const o = new Float32Array(H * H); for (let i = 0; i < H * H; i++) o[i] = t[i * C + c]; return o; };

/* =====================================================================
   Colour maps and canvases
   ===================================================================== */
const STOPS = [[4, 7, 24], [20, 40, 98], [24, 112, 170], [70, 217, 255], [255, 236, 170]];
NO.cmap = t => { t = clamp(Number.isFinite(t) ? t : 0, 0, 1) * (STOPS.length - 1); const k = Math.min(STOPS.length - 2, Math.floor(t)), f = t - k, A = STOPS[k], B = STOPS[k + 1]; return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f]; };
NO.newCanvas = (w, hh) => { const c = document.createElement('canvas'); c.width = w; c.height = hh || w; return c; };
/* a feature map as a canvas; lo/hi let several maps share one scale */
NO.mapCanvas = (a, n, lo, hi) => {
  if (lo == null) { lo = Infinity; hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } }
  const c = NO.newCanvas(n), g = c.getContext('2d'), im = g.createImageData(n, n), r = (hi - lo) || 1;
  for (let i = 0; i < n * n; i++) { const [R, G, B] = NO.cmap((a[i] - lo) / r); im.data[4 * i] = R; im.data[4 * i + 1] = G; im.data[4 * i + 2] = B; im.data[4 * i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
};
NO.rgbCanvas = (x, n, scale = 1, tf) => {
  const c = NO.newCanvas(n), g = c.getContext('2d'), im = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { let v = [x[3 * i] * scale, x[3 * i + 1] * scale, x[3 * i + 2] * scale]; if (tf) v = tf(v); im.data[4 * i] = v[0]; im.data[4 * i + 1] = v[1]; im.data[4 * i + 2] = v[2]; im.data[4 * i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
};
const FMC = new Map();
NO.featureCanvas = (model, i, layer, ch) => {
  const key = [model, i, layer, ch].join('|'); if (FMC.has(key)) return FMC.get(key);
  const f = NO.forward(model, i); if (!f) return null; const [H, , C] = NO.SHAPES[layer];
  const c = NO.mapCanvas(NO.channel(f[layer], H, C, ch), H); FMC.set(key, c); if (FMC.size > 600) FMC.delete(FMC.keys().next().value); return c;
};
/* the strongest channels of a layer for one image (used to choose what to show first) */
NO.topChannels = (model, i, layer, n) => {
  const f = NO.forward(model, i); const [H, , C] = NO.SHAPES[layer]; const m = new Float32Array(C);
  for (let p = 0; p < H * H; p++) for (let c = 0; c < C; c++) m[c] += f[layer][p * C + c];
  return Array.from(m, (v, c) => [v, c]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
};
NO.stats = a => { let lo = Infinity, hi = -Infinity, s = 0, z = 0; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; s += v; if (v === 0) z++; } return {min: lo, max: hi, mean: s / a.length, zeros: z / a.length}; };

/* canvas helper: crisp drawing at device pixel ratio */
NO.fitCanvas = (cv, w, hgt) => { const dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr); const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return g; };
NO.rr = (g, x, y, w, hh, r) => { r = Math.max(0, Math.min(r, w / 2, hh / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + hh, r); g.arcTo(x + w, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
NO.drawImg = (g, c, x, y, w, hh, smooth) => { g.save(); g.imageSmoothingEnabled = !!smooth; g.drawImage(c, x, y, w, hh || w); g.restore(); };

/* =====================================================================
   Formulas used everywhere (the same as notebook Part 13)
   ===================================================================== */
NO.keff = (k, d) => d * (k - 1) + 1;
NO.convOut = (I, k, d, s, pad) => { const ke = NO.keff(k, d), P = pad === 'same' ? Math.floor((ke - 1) / 2) : (typeof pad === 'number' ? pad : 0); return pad === 'same' ? Math.ceil(I / s) : Math.floor((I + 2 * P - ke) / s) + 1; };
NO.samePad = (k, d) => (NO.keff(k, d) - 1) / 2;
NO.convParams = (k, cin, cout) => (k * k * cin + 1) * cout;
NO.denseParams = (nin, nout) => (nin + 1) * nout;
/* the whole scratch architecture from its settings; used by calculators and the live-modification lab */
NO.arch = (o = {}) => {
  const F = o.filters || [16, 32, 64], dil = o.dil || [1, NO.MODELS[S.model] ? 1 : 1, 1], k = o.k || 3, s = o.stride || [1, 1, 1], pad = o.pad || 'same', img = o.img || 96, dense = o.dense || 32, drop = o.drop == null ? .2 : o.drop, ncls = o.ncls || 5;
  const rows = []; let H = img, ch = o.cin || 3, r = 1, j = 1, total = 0, ok = true;
  rows.push({name: 'input', type: 'Input', out: [H, H, ch], params: 0, rf: 1, jump: 1});
  for (let b = 0; b < 3; b++) {
    const kk = o.kPer ? o.kPer[b] : k, d = dil[b], ke = NO.keff(kk, d), st = s[b] || 1, Hn = NO.convOut(H, kk, d, st, pad), P = pad === "same" ? NO.samePad(kk, d) : 0, prm = NO.convParams(kk, ch, F[b]);
    r += (ke - 1) * j; j *= st; total += prm;
    if (!(Hn >= 1)) ok = false;
    rows.push({name: 'conv' + (b + 1), type: 'Conv2D', inp: [H, H, ch], out: [Hn, Hn, F[b]], params: prm, k: kk, d, keff: ke, stride: st, pad: P, rf: r, jump: j, formula: `(${kk}×${kk}×${ch} + 1) × ${F[b]}`});
    H = Hn; ch = F[b];
    const Hp = Math.floor((H - 2) / 2) + 1; r += j; j *= 2;
    if (!(Hp >= 1)) ok = false;
    rows.push({name: 'pool' + (b + 1), type: 'MaxPooling2D', inp: [H, H, ch], out: [Hp, Hp, ch], params: 0, rf: r, jump: j});
    H = Hp;
  }
  rows.push({name: 'global_average_pool', type: 'GlobalAveragePooling2D', inp: [H, H, ch], out: [ch], params: 0});
  const pd = NO.denseParams(ch, dense); total += pd;
  rows.push({name: 'dense32', type: 'Dense', inp: [ch], out: [dense], params: pd, formula: `(${ch} + 1) × ${dense}`});
  rows.push({name: 'dropout', type: 'Dropout', inp: [dense], out: [dense], params: 0, rate: drop});
  const pp = NO.denseParams(dense, ncls); total += pp;
  rows.push({name: 'predictions', type: 'Dense', inp: [dense], out: [ncls], params: pp, formula: `(${dense} + 1) × ${ncls}`});
  return {rows, total, ok, rf: rows.find(x => x.name === 'pool3').rf};
};
NO.archFor = model => NO.arch({dil: [1, NO.MODELS[model].dil, 1]});

/* receptive field of one output neuron in a 1-D sense; returns [start, end] in input pixels and per-pixel path counts */
NO.rfCounts = (model, layer, pos) => {
  const d2 = NO.MODELS[model].dil;
  const ops = [['conv1', 3, 1, 1], ['pool1', 2, 2, 1], ['conv2', 3, 1, d2], ['pool2', 2, 2, 1], ['conv3', 3, 1, 1], ['pool3', 2, 2, 1]];
  const upto = ops.slice(0, ops.findIndex(o => o[0] === layer) + 1);
  let cnt = new Map([[pos, 1]]);        // index in the layer's own grid -> number of paths
  for (let li = upto.length - 1; li >= 0; li--) {
    const [, k, s, d] = upto[li], isConv = k === 3, off = isConv ? d : 0, nIn = li === 0 ? 96 : NO.SHAPES[upto[li - 1][0]][0];
    const next = new Map();
    for (const [p, c] of cnt) for (let t = 0; t < k; t++) { const q = p * s + t * d - off; if (q < 0 || q >= nIn) continue; next.set(q, (next.get(q) || 0) + c); }
    cnt = next;
  }
  const arr = new Float32Array(96); let lo = 96, hi = -1;
  for (const [p, c] of cnt) { arr[p] = c; lo = Math.min(lo, p); hi = Math.max(hi, p); }
  return {arr, lo, hi};
};
NO.rfTheory = (model, layer) => { const t = NO.archFor(model).rows.find(r => r.name === layer); return t ? t.rf : null; };

/* =====================================================================
   Notebook code: always taken from the real notebook cells
   ===================================================================== */
NO.cell = i => (D && D.notebook && D.notebook.cells[i]) || null;
/* lines of a notebook cell from the first line that matches `start` (regex or string), `count` lines (0 = to the end) */
NO.nbLines = (i, start, count) => {
  const c = NO.cell(i); if (!c) return null;
  const L = c.src.split('\n'); let a = 0;
  if (start != null) { const re = start instanceof RegExp ? start : null; a = L.findIndex(l => re ? re.test(l) : l.includes(start)); if (a < 0) return null; }
  const b = count ? Math.min(L.length, a + count) : L.length;
  return {cell: i, from: a + 1, to: b, code: L.slice(a, b).join('\n')};
};
/* syntax highlighting for Python (keywords, strings, comments, numbers, calls) */
NO.hlPy = code => {
  const re = /('''[\s\S]*?'''|"""[\s\S]*?"""|f?'(?:[^'\\\n]|\\.)*'|f?"(?:[^"\\\n]|\\.)*")|(#.*$)|\b(def|return|for|in|if|elif|else|import|from|with|as|not|and|or|class|lambda|True|False|None|while|break|raise|try|except|is|continue|pass|del|assert|yield|global)\b|\b(\d+\.?\d*(?:e-?\d+)?)\b|([A-Za-z_][A-Za-z0-9_]*)(?=\()/gm;
  let out = '', last = 0, m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    out += m[1] ? `<span class="s">${esc(m[1])}</span>` : m[2] ? `<span class="c">${esc(m[2])}</span>` : m[3] ? `<span class="k">${esc(m[3])}</span>` : m[4] ? `<span class="n">${esc(m[4])}</span>` : `<span class="f">${esc(m[5])}</span>`;
    last = re.lastIndex;
  }
  return out + esc(code.slice(last));
};
/* a code block with a copy button and its notebook location */
NO.codeBlock = (snip, opts = {}) => {
  if (!snip) return `<p class="missing">This code could not be found in the notebook data.</p>`;
  const label = opts.practice ? '<span class="tag practice">Modified practice example, not in the notebook</span>' : `<span class="tag orig">Original code · notebook cell ${snip.cell}${snip.from ? `, lines ${snip.from}–${snip.to}` : ''}</span>`;
  return `<figure class="code"><figcaption>${label}<button class="copy" type="button" data-copy>Copy</button>${opts.cellLink !== false && !opts.practice ? `<a class="jumpnb" href="#notebook/${snip.cell}">Open cell</a>` : ''}</figcaption><pre><code>${NO.hlPy(snip.code)}</code></pre></figure>`;
};
NO.practiceBlock = code => NO.codeBlock({code}, {practice: true});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  const code = b.closest('figure').querySelector('code').innerText;
  (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(() => { b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1400); }).catch(() => {
    const ta = h('textarea'); ta.value = code; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); b.textContent = 'Copied'; } catch (er) { b.textContent = 'Select and copy'; } ta.remove();
  });
});

/* evidence labels: every number on the site says what kind of number it is */
NO.badge = kind => ({
  measured: '<span class="ev measured" title="Measured in the real project run (from the repository files)">Measured</span>',
  computed: '<span class="ev computed" title="Calculated in your browser with the real trained weights or the exact formulas">Computed from real weights</span>',
  data: '<span class="ev computed" title="Calculated in your browser from the real image or manifest">Computed from real data</span>',
  formula: '<span class="ev formula" title="Calculated with the formulas of the notebook">Calculated</span>',
  illus: '<span class="ev illus" title="A teaching illustration, not a measurement">Illustration</span>',
  sim: '<span class="ev sim" title="Runs in the browser only; nothing is trained or saved">Simulation</span>'
}[kind] || '');

/* a small toast for feedback */
NO.toast = (msg, ms = 2200) => { let t = $('#toast'); if (!t) { t = h('div', {id: 'toast', role: 'status'}); document.body.appendChild(t); } t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), ms); };

/* history CSV helpers */
NO.hist = m => (D && D.histories && D.histories[m]) || null;
NO.summary = m => { if (!D) return null; const s = (m === 'A' || m === 'A-D') ? D.scratch_summary : D.transfer_summary; return s ? s.find(r => r.model === m) : null; };
NO.result = m => D && D.results ? D.results.find(r => r.model === m) : null;

/* tiny markdown renderer for the notebook (headings, tables, lists, bold, italics, code, LaTeX-lite) */
NO.tex = s => s
  .replace(/\\dfrac\{([^{}]*)\}\{([^{}]*)\}|\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (m, a, b, c, d) => `<span class="frac"><span>${a || c}</span><span>${b || d}</span></span>`)
  .replace(/\\left|\\right|\\,|\\;|\\!/g, ' ').replace(/\\lfloor/g, '⌊').replace(/\\rfloor/g, '⌋').replace(/\\lceil/g, '⌈').replace(/\\rceil/g, '⌉')
  .replace(/\\times/g, '×').replace(/\\theta/g, 'θ').replace(/\\eta/g, 'η').replace(/\\nabla/g, '∇').replace(/\\sum/g, 'Σ').replace(/\\log/g, 'log').replace(/\\ln/g, 'ln')
  .replace(/\\leftarrow/g, '←').replace(/\\Rightarrow/g, '⇒').replace(/\\approx/g, '≈').replace(/\\le/g, '≤').replace(/\\ge/g, '≥').replace(/\\pm/g, '±').replace(/\\infty/g, '∞')
  .replace(/\\text\{([^{}]*)\}/g, '$1').replace(/\\mathrm\{([^{}]*)\}/g, '$1').replace(/_\{([^{}]*)\}/g, '<sub>$1</sub>').replace(/\^\{([^{}]*)\}/g, '<sup>$1</sup>')
  .replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>').replace(/\^([A-Za-z0-9])/g, '<sup>$1</sup>').replace(/\{,\}/g, ',').replace(/[{}]/g, '').replace(/\\cdot/g, '·').replace(/\\/g, '');
NO.md = src => {
  const inline = s => esc(s).replace(/\$\$([^$]+)\$\$|\$([^$]+)\$/g, (m, a, b) => `<span class="mth">${NO.tex((a || b).replace(/&amp;/g, '&'))}</span>`)
    .replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>')
    .replace(/(https?:\/\/[^\s)<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  const L = src.split('\n'); let out = '', i = 0;
  while (i < L.length) {
    const l = L[i];
    if (/^\s*\$\$/.test(l)) {
      let t = l.replace(/\$\$/g, '');
      if ((l.match(/\$\$/g) || []).length < 2) { i++; while (i < L.length && !/\$\$/.test(L[i])) { t += ' ' + L[i]; i++; } if (i < L.length) t += ' ' + L[i].replace(/\$\$/g, ''); }
      out += `<div class="mth block">${NO.tex(t.trim())}</div>`; i++; continue;
    }
    if (/^#{1,4} /.test(l)) { const n = l.match(/^#+/)[0].length; out += `<h${n + 1}>${inline(l.replace(/^#+ /, ''))}</h${n + 1}>`; i++; continue; }
    if (/^\|/.test(l)) { const rows = []; while (i < L.length && /^\|/.test(L[i])) { rows.push(L[i]); i++; } const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()); let t = '<div class="scroll"><table class="t">'; rows.forEach((r, k) => { if (k === 1 && /^[\s|:-]+$/.test(r)) return; const tag = k === 0 ? 'th' : 'td'; t += '<tr>' + cells(r).map(c => `<${tag}>${inline(c)}</${tag}>`).join('') + '</tr>'; }); out += t + '</table></div>'; continue; }
    if (/^\s*[-*] /.test(l)) { out += '<ul>'; while (i < L.length && /^\s*[-*] /.test(L[i])) { let t = L[i].replace(/^\s*[-*] /, ''); i++; while (i < L.length && /^\s{2,}\S/.test(L[i]) && !/^\s*[-*] /.test(L[i])) { t += ' ' + L[i].trim(); i++; } out += `<li>${inline(t)}</li>`; } out += '</ul>'; continue; }
    if (/^\s*\d+\. /.test(l)) { out += '<ol>'; while (i < L.length && /^\s*\d+\. /.test(L[i])) { let t = L[i].replace(/^\s*\d+\. /, ''); i++; while (i < L.length && /^\s{2,}\S/.test(L[i]) && !/^\s*\d+\. /.test(L[i])) { t += ' ' + L[i].trim(); i++; } out += `<li>${inline(t)}</li>`; } out += '</ol>'; continue; }
    if (!l.trim()) { i++; continue; }
    let t = l; i++; while (i < L.length && L[i].trim() && !/^(#|\||\s*[-*] |\s*\d+\. |\s*\$\$)/.test(L[i])) { t += ' ' + L[i]; i++; }
    out += `<p>${inline(t)}</p>`;
  }
  return out;
};
