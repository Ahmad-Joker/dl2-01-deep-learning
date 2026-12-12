/* =====================================================================
   Neural Odyssey · Exploration mode: the zoomable network map
   The whole pipeline drawn to scale, left to right. Tensors are stacks of
   real feature maps; zoom into one and it opens into all its channels.
   Pan (drag), zoom (wheel, pinch, + / −), tap a layer or a single map.
   "Compare" draws Model A and Model A-D one above the other.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, clamp, rgba} = NO;
const TS = 3, DS = 1.6;                  // world units per pixel, per channel of depth
let el, cv, g, W = 300, H = 300, raf = 0, dirty = true, active = false;
let nodes = [], byKey = {}, links = [], world = {x: 0, y: 0, w: 1, h: 1};
const cam = {x: 0, y: 0, s: .2}; let anim = null, sel = null, selCh = null, compare = false, fitS = .2, touched = false;

const PREP = ['dataset', 'remap', 'split', 'resize', 'normalize', 'augment'], TRAIN = ['loss', 'backprop', 'checkpoint'];
const NET = ['input', 'conv1', 'pool1', 'conv2', 'pool2', 'conv3', 'pool3', 'gap', 'dense32', 'dropout', 'predictions'];

/* ---------- build the world for one or two models ---------- */
function build() {
  nodes = []; byKey = {}; links = [];
  const models = compare ? ['A', 'A-D'] : [S.model];
  models.forEach((m, row) => {
    const y = compare ? (row === 0 ? -260 : 260) : 0; let x = 0, prev = null;
    if (row === 0) {
      PREP.forEach((id, k) => { const n = add({key: id, id, m, kind: 'chip', x: x - (PREP.length - k) * 210 - 120, y: y - 60, w: 180, h: 120}); if (prev) links.push([prev, n]); prev = n; });
    } else prev = null;
    NET.forEach(id => {
      const shp = NO.SHAPES[id], key = id + (row ? '@2' : '');
      let n;
      if (shp.length === 3) { const s = shp[0] * TS, d = Math.max(6, shp[2] * DS); n = add({key, id, m, kind: 'tensor', x, y: y - s / 2 - d * .5, w: s + d, h: s + d * .5, s, d, H: shp[0], C: shp[2]}); x += s + d + 120; }
      else if (id === 'predictions') { n = add({key, id, m, kind: 'out', x, y: y - 110, w: 260, h: 220}); x += 260 + 120; }
      else { const cnt = shp[0], cols = cnt > 32 ? 8 : 4, rows = Math.ceil(cnt / cols), P = 16; n = add({key, id, m, kind: 'dense', x, y: y - rows * P / 2, w: cols * P, h: rows * P, cnt, cols, P}); x += cols * P + 120; }
      if (prev) links.push([prev, n]); prev = n;
    });
    if (row === models.length - 1) { let tx = byKey['conv3' + (row ? '@2' : '')].x; TRAIN.forEach((id, k) => { const n = add({key: id, id, m, kind: 'chip', x: tx + k * 240, y: y + (compare ? 330 : 360), w: 200, h: 110}); if (k) links.push([byKey[TRAIN[k - 1]], n]); }); links.push([byKey['predictions' + (row ? '@2' : '')], byKey.loss, 'v']); }
  });
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; nodes.forEach(n => { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + n.w); y1 = Math.max(y1, n.y + n.h); });
  world = {x: x0 - 80, y: y0 - 120, w: x1 - x0 + 160, h: y1 - y0 + 200};
  dirty = true;
}
function add(n) { n.layer = NO.layerById(n.id) || null; nodes.push(n); byKey[n.key] = n; return n; }

/* ---------- camera ---------- */
const sx = wx => (wx - cam.x) * cam.s + W / 2, sy = wy => (wy - cam.y) * cam.s + H / 2;
const wx = px => (px - W / 2) / cam.s + cam.x, wy = py => (py - H / 2) / cam.s + cam.y;
function netBox() { const ns = nodes.filter(n => NET.includes(n.id)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ns.forEach(n => { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y); x1 = Math.max(x1, n.x + n.w); y1 = Math.max(y1, n.y + n.h); }); return {x: x0 - 40, y: y0 - 70, w: x1 - x0 + 80, h: y1 - y0 + 110}; }
function fitTo(b, pad = .86) { return {x: b.x + b.w / 2, y: b.y + b.h / 2, s: Math.min(W * pad / b.w, H * pad / b.h)}; }
function fly(t, ms = 600) { if (NO.reduced() || !ms) { Object.assign(cam, t); anim = null; dirty = true; return; } anim = {t0: performance.now(), ms, from: {...cam}, to: t}; dirty = true; }
function zoomAt(px, py, f) { touched = true; const a = wx(px), b = wy(py); cam.s = clamp(cam.s * f, fitS * .5, 40); cam.x = a - (px - W / 2) / cam.s; cam.y = b - (py - H / 2) / cam.s; anim = null; dirty = true; }
function focusNode(n, ms) { if (!n) return; const b = n.kind === 'tensor' ? {x: n.x - 30, y: n.y - 50, w: n.w + 60, h: n.h + 100} : {x: n.x - 60, y: n.y - 60, w: n.w + 120, h: n.h + 120}; fly(fitTo(b, .8), ms); }

/* ---------- drawing ---------- */
const kindCol = n => { if (!n.layer) return NO.C.prep; const k = n.id === 'conv2' ? (NO.MODELS[n.m].dil > 1 ? 'dil' : 'conv') : NO.layerKind(n.layer); return NO.C[k] || NO.C.conv; };
const expanded = n => n.kind === 'tensor' && n.s * cam.s > Math.min(W, H) * .55;
function gridOf(n) { const c = Math.ceil(Math.sqrt(n.C)), r = Math.ceil(n.C / c); return {c, r, cell: Math.min(n.w / c, n.h / r)}; }
function draw() {
  const C = NO.C; g.setTransform(Math.min(2, devicePixelRatio || 1), 0, 0, Math.min(2, devicePixelRatio || 1), 0, 0);
  g.fillStyle = S.theme === 'space' ? '#050816' : C.space; g.fillRect(0, 0, W, H);
  // faint world grid
  const step = 120; g.fillStyle = rgba(C.muted, .14); for (let x = Math.floor(wx(0) / step) * step; x < wx(W); x += step) for (let y = Math.floor(wy(0) / step) * step; y < wy(H); y += step) { const px = sx(x), py = sy(y); if (cam.s * step > 14) g.fillRect(px - .8, py - .8, 1.6, 1.6); }
  // links
  links.forEach(([a, b, k]) => { if (!a || !b) return; const p = k === 'v' ? [a.x + a.w / 2, a.y + a.h] : [a.x + a.w, a.y + a.h / 2], q = k === 'v' ? [b.x + b.w / 2, b.y] : [b.x, b.y + b.h / 2]; const x1 = sx(p[0]), y1 = sy(p[1]), x2 = sx(q[0]), y2 = sy(q[1]); g.strokeStyle = rgba(C.muted, .6); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x1, y1); if (k === 'v') g.bezierCurveTo(x1, (y1 + y2) / 2, x2, (y1 + y2) / 2, x2, y2); else g.bezierCurveTo((x1 + x2) / 2, y1, (x1 + x2) / 2, y2, x2, y2); g.stroke(); const an = k === 'v' ? Math.PI / 2 : 0; g.fillStyle = rgba(C.muted, .8); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 7 * Math.cos(an - .45), y2 - 7 * Math.sin(an - .45)); g.lineTo(x2 - 7 * Math.cos(an + .45), y2 - 7 * Math.sin(an + .45)); g.fill(); });
  if (compare) { g.font = '800 15px "Exo 2",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; [['A', -260, C.conv], ['A-D', 260, C.dil]].forEach(([m, y, c]) => { const n = byKey[m === 'A' ? 'input' : 'input@2']; g.fillStyle = c; g.fillText(m === 'A' ? 'Model A · conv2 dilation 1' : 'Model A-D · conv2 dilation 2', sx(n.x), sy(n.y) - Math.max(52, 60 * cam.s)); }); }
  nodes.forEach(n => { if (sx(n.x) > W + 50 || sx(n.x + n.w) < -50 || sy(n.y) > H + 50 || sy(n.y + n.h) < -50) return; if (n.kind === 'chip') drawChip(n); else if (n.kind === 'tensor') drawTensor(n); else if (n.kind === 'dense') drawDense(n); else drawOut(n); });
  const lvl = cam.s / fitS; $('#mpLvl', el).textContent = nodes.some(n => expanded(n) && onScreen(n)) ? 'Channels' : lvl < 1.8 ? 'Overview' : lvl < 5 ? 'Layers' : 'Details';
}
const onScreen = n => sx(n.x) < W && sx(n.x + n.w) > 0 && sy(n.y) < H && sy(n.y + n.h) > 0;
function label(n, txt, sub, col) { const x = sx(n.x + n.w / 2), y = sy(n.y) - 10; if (cam.s * n.w < 34) return; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.font = `800 ${clamp(cam.s * 40, 11, 16)}px "Exo 2",sans-serif`; g.fillStyle = col; const showSub = sub && cam.s * n.w > 84; g.fillText(txt, x, y - (showSub ? 15 : 0)); if (showSub) { g.font = `600 ${clamp(cam.s * 30, 10.5, 13)}px "JetBrains Mono",monospace`; g.fillStyle = NO.C.muted; g.fillText(sub, x, y); } }
function drawChip(n) {
  const x = sx(n.x), y = sy(n.y), w = n.w * cam.s, hh = n.h * cam.s, col = kindCol(n), on = sel === n;
  NO.rr(g, x, y, w, hh, Math.min(14, hh * .2)); g.fillStyle = rgba(col, on ? .22 : .1); g.fill(); g.strokeStyle = col; g.lineWidth = on ? 3 : 1.5; g.stroke();
  if (w < 40) return; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = NO.C.ink; g.font = `800 ${clamp(w * .1, 10, 18)}px "Exo 2",sans-serif`; g.fillText(n.layer.short, x + w / 2, y + hh * .4);
  if (hh > 60) { g.font = `600 ${clamp(w * .065, 9, 13)}px "JetBrains Mono",monospace`; g.fillStyle = NO.C.muted; g.fillText(n.layer.shapes()[1].slice(0, 30), x + w / 2, y + hh * .68); }
  if (n.id === 'dataset' && hh > 60 && NO.PIX[S.sample]) NO.drawImg(g, NO.thumb(S.sample), x + w - hh * .32 - 6, y + 6, hh * .32);
}
function drawTensor(n) {
  const col = kindCol(n), fx = sx(n.x), fy = sy(n.y + n.d * .5), s = n.s * cam.s, d = n.d * cam.s, on = sel === n;
  if (expanded(n)) {                                     // channel grid
    const {c, cell} = gridOf(n), cs = cell * cam.s, x0 = sx(n.x), y0 = sy(n.y);
    for (let k = 0; k < n.C; k++) { const tx = x0 + (k % c) * cs, ty = y0 + Math.floor(k / c) * cs; if (tx > W || ty > H || tx + cs < 0 || ty + cs < 0) continue;
      const cvs = n.id === 'input' ? channelRGB(k) : NO.featureCanvas(n.m, S.sample, n.id, k); NO.drawImg(g, cvs, tx + 1, ty + 1, cs - 2); if (selCh && selCh.n === n && selCh.c === k) { g.strokeStyle = NO.C.ink; g.lineWidth = 3; g.strokeRect(tx + 1, ty + 1, cs - 2, cs - 2); }
      if (cs > 46) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(tx + 2, ty + 2, 24, 15); g.fillStyle = '#fff'; g.font = '600 11px "JetBrains Mono",monospace'; g.textAlign = 'left'; g.textBaseline = 'top'; g.fillText(n.id === 'input' ? 'RGB'[k] : String(k), tx + 4, ty + 3); } }
    label(n, `${n.layer ? n.layer.short : 'input'} · all ${n.C} channels`, `${n.H} × ${n.H} × ${n.C}`, col); return;
  }
  // isometric stack: top and side faces, then the front face with the strongest real map
  g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + d, fy - d * .5); g.lineTo(fx + s + d, fy - d * .5); g.lineTo(fx + s, fy); g.closePath(); g.fillStyle = rgba(col, .28); g.fill();
  g.beginPath(); g.moveTo(fx + s, fy); g.lineTo(fx + s + d, fy - d * .5); g.lineTo(fx + s + d, fy + s - d * .5); g.lineTo(fx + s, fy + s); g.closePath(); g.fillStyle = rgba(col, .45); g.fill();
  if (d > 24) { g.strokeStyle = rgba(NO.C.bg, .35); g.lineWidth = 1; const k = Math.min(n.C, Math.floor(d / 4)); for (let i = 1; i < k; i++) { const t = i / k; g.beginPath(); g.moveTo(fx + s + d * t, fy - d * .5 * t); g.lineTo(fx + s + d * t, fy + s - d * .5 * t); g.stroke(); } }
  if (s > 2 && NO.PIX[S.sample]) { const face = n.id === 'input' ? NO.rgbCanvas(NO.x255(S.sample), 96) : NO.featureCanvas(n.m, S.sample, n.id, NO.topChannels(n.m, S.sample, n.id, 1)[0]); NO.drawImg(g, face, fx, fy, s, s, s < face.width); }
  g.strokeStyle = col; g.lineWidth = on ? 3.5 : 1.5; g.strokeRect(fx, fy, s, s);
  label(n, n.id === 'input' ? 'input' : n.layer.short + (n.id === 'conv2' ? ` · d = ${NO.MODELS[n.m].dil}` : ''), `${n.H} × ${n.H} × ${n.C}`, col);
}
const RGBC = new Map();
function channelRGB(k) { const key = S.sample + '|' + k; if (RGBC.has(key)) return RGBC.get(key); const x = NO.x01(S.sample); const c = NO.mapCanvas(NO.channel(x, 96, 3, k), 96, 0, 1); RGBC.set(key, c); return c; }
function drawDense(n) {
  const f = NO.forward(n.m, S.sample), a = f ? Array.from(f[n.id]) : [], mx = Math.max(...a, 1e-6), col = kindCol(n), P = n.P * cam.s, on = sel === n;
  for (let i = 0; i < n.cnt; i++) { const cx = sx(n.x) + (i % n.cols + .5) * P, cy = sy(n.y) + (Math.floor(i / n.cols) + .5) * P; g.beginPath(); g.arc(cx, cy, Math.max(1, P * .36), 0, 7); g.fillStyle = a[i] > 0 ? rgba(col, .15 + .85 * a[i] / mx) : rgba(NO.C.muted, .14); g.fill(); if (on && P > 8) { g.strokeStyle = col; g.lineWidth = 1; g.stroke(); } }
  if (on) { g.strokeStyle = col; g.lineWidth = 2.5; NO.rr(g, sx(n.x) - 5, sy(n.y) - 5, n.w * cam.s + 10, n.h * cam.s + 10, 6); g.stroke(); }
  label(n, n.layer.short, `${n.cnt}`, col);
}
function drawOut(n) {
  const f = NO.forward(n.m, S.sample), x = sx(n.x), y = sy(n.y), w = n.w * cam.s, hh = n.h * cam.s, rh = hh / 5, truth = NO.M[S.sample] ? NO.M[S.sample].label : -1;
  if (sel === n) { g.strokeStyle = NO.C.math; g.lineWidth = 2.5; NO.rr(g, x - 6, y - 6, w + 12, hh + 12, 8); g.stroke(); }
  if (!f || rh < 4) { g.fillStyle = rgba(NO.C.math, .3); g.fillRect(x, y, w, hh); return; }
  f.probs.forEach((p, i) => { const cy = y + rh * (i + .5), bx = x + w * .3, bw = w * .5; g.fillStyle = rgba(NO.C.muted, .15); g.fillRect(bx, cy - rh * .2, bw, rh * .4); g.fillStyle = NO.C[NO.CLS[i]]; g.fillRect(bx, cy - rh * .2, bw * p, rh * .4); if (rh > 13) { g.font = `${i === truth ? 800 : 600} ${Math.min(14, rh * .45)}px "Exo 2",sans-serif`; g.fillStyle = NO.C.ink; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(NO.CLS[i] + (i === truth ? ' ✓' : ''), bx - 6, cy); g.textAlign = 'left'; g.font = `600 ${Math.min(12, rh * .4)}px "JetBrains Mono",monospace`; g.fillText((p * 100).toFixed(1) + '%', bx + bw + 6, cy); } });
  label(n, 'softmax', '5 probabilities (real)', NO.C.math);
}

/* ---------- picking ---------- */
function pick(px, py) {
  const a = wx(px), b = wy(py);
  for (let k = nodes.length - 1; k >= 0; k--) { const n = nodes[k]; if (a >= n.x - 8 && a <= n.x + n.w + 8 && b >= n.y - 8 && b <= n.y + n.h + 8) {
    if (expanded(n)) { const {c, cell} = gridOf(n), i = Math.floor((a - n.x) / cell), j = Math.floor((b - n.y) / cell), ch = j * c + i; if (i >= 0 && i < c && ch >= 0 && ch < n.C) return {n, ch}; }
    return {n}; } }
  return null;
}
function select(n, ch, fly2) {
  sel = n; selCh = ch != null ? {n, c: ch} : null; dirty = true;
  const id = n.id === 'input' ? 'normalize' : n.id; if (n.layer) NO.set('layer', n.id);
  if (n.m !== S.model && !compare) NO.set('model', n.m);
  history.replaceState(null, '', '#map/' + n.id);
  $('#mpPanel', el).innerHTML = (ch != null ? chanPanel(n, ch) : '') + NO.layerPanel(id);
  NO.mountDemos($('#mpPanel', el)); $('#mpSide', el).scrollTop = 0;
  if (ch != null) paintChan(n, ch);
  if (fly2) focusNode(n);
  $$('#mpJump button', el).forEach(b => b.classList.toggle('on', b.dataset.k === n.key));
}
function chanPanel(n, ch) { return `<div class="card" style="margin:0 0 14px;padding:12px"><p class="kick" style="color:var(--conv)">${NO.MODELS[n.m].label} · ${n.id === 'input' ? 'input channel' : n.id + ' map ' + ch}</p><div class="row" style="align-items:flex-start;gap:12px"><canvas class="pixc" id="mpCh" width="${n.H}" height="${n.H}" style="width:150px"></canvas><div id="mpChInfo" style="flex:1;min-width:150px"></div></div></div>`; }
function paintChan(n, ch) {
  const f = NO.forward(n.m, S.sample); const t = n.id === 'input' ? NO.x01(S.sample) : f[n.id], arr = NO.channel(t, n.H, n.C, ch), st = NO.stats(arr);
  $('#mpCh', el).getContext('2d').drawImage(n.id === 'input' ? channelRGB(ch) : NO.featureCanvas(n.m, S.sample, n.id, ch), 0, 0);
  let kern = '';
  if (/^conv/.test(n.id)) { const w = NO.weightsFor(n.m)[n.id], cin = w.kshape[2], cout = w.kshape[3]; let best = 0, bv = -1; for (let ci = 0; ci < cin; ci++) { let s = 0; for (let q = 0; q < 9; q++) s += Math.abs(w.k[(q * cin + ci) * cout + ch]); if (s > bv) { bv = s; best = ci; } } kern = `<div class="note">Learned 3 × 3 weights for input channel ${n.id === 'conv1' ? 'RGB'[best] : best} (strongest of ${cin}), bias ${w.b[ch].toFixed(3)}</div>${NO.kernelHTML([0, 1, 2, 3, 4, 5, 6, 7, 8].map(q => w.k[(q * cin + best) * cout + ch]))}`; }
  $('#mpChInfo', el).innerHTML = `<div class="note">min ${st.min.toFixed(3)} · max ${st.max.toFixed(3)}<br>mean ${st.mean.toFixed(3)} · ${(st.zeros * 100).toFixed(0)}% zeros</div>${kern}<p class="note">${NO.badge('computed')}</p>`;
}

/* ---------- input ---------- */
const pts = new Map(); let gest = null;
function bindInput() {
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, {x: e.offsetX, y: e.offsetY}); anim = null; if (pts.size === 1) gest = {t: performance.now(), moved: 0}; else if (pts.size === 2) { const p = [...pts.values()]; gest = {pinch: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), moved: 99}; } });
  cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.offsetX - p.x, dy = e.offsetY - p.y; p.x = e.offsetX; p.y = e.offsetY;
    if (pts.size === 1 && gest && !gest.pinch) { gest.moved += Math.abs(dx) + Math.abs(dy); if (gest.moved > 6) { touched = true; cam.x -= dx / cam.s; cam.y -= dy / cam.s; dirty = true; } }
    else if (pts.size === 2 && gest && gest.pinch) { const q = [...pts.values()], d = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y); if (d > 0) { zoomAt((q[0].x + q[1].x) / 2, (q[0].y + q[1].y) / 2, d / gest.pinch); gest.pinch = d; } } });
  const up = e => { const had = pts.has(e.pointerId); pts.delete(e.pointerId); if (had && gest && !gest.pinch && gest.moved <= 6 && performance.now() - gest.t < 600) { const hit = pick(e.offsetX, e.offsetY); if (hit) select(hit.n, hit.ch, hit.ch == null && !expanded(hit.n)); } if (!pts.size) gest = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); gest = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0015))); }, {passive: false});
  cv.addEventListener('keydown', e => { const k = e.key, d = 80 / cam.s;
    if (k === '+' || k === '=') zoomAt(W / 2, H / 2, 1.3); else if (k === '-') zoomAt(W / 2, H / 2, 1 / 1.3);
    else if (k === 'ArrowRight') cam.x += d; else if (k === 'ArrowLeft') cam.x -= d; else if (k === 'ArrowUp') cam.y -= d; else if (k === 'ArrowDown') cam.y += d;
    else if (k === 'n' || k === 'p') { const order = nodes.filter(n => !n.key.includes('@2')), i = order.indexOf(sel), j = clamp(i + (k === 'n' ? 1 : -1), 0, order.length - 1); select(order[j], null, true); }
    else if (k === '0') fly(fitTo(world, .95)); else return;
    dirty = true; e.preventDefault(); });
}

/* ---------- view ---------- */
function mount(root) {
  el = root;
  el.innerHTML = `<div class="stagewrap"><div class="stage"><canvas class="main" id="mpCv" tabindex="0" aria-label="Zoomable network map. Drag to pan, scroll or pinch to zoom, tap a layer. Keys: arrows pan, plus and minus zoom, n and p move between layers."></canvas>
   <div class="hud top-l"><div class="row" id="mpJump" style="gap:5px"></div></div>
   <div class="hud bot" style="right:200px"><button class="ctlbtn" id="mpCmp" aria-pressed="false">Compare A and A-D</button><span class="pill">Zoom: <b id="mpLvl">Overview</b></span><span class="pill note" id="mpHint">Zoom into a tensor to open all its channels</span></div>
   <div class="zoomctl"><button class="ctlbtn" id="mpOut" aria-label="Zoom out">−</button><button class="ctlbtn" id="mpIn" aria-label="Zoom in">+</button><button class="ctlbtn" id="mpFit">Fit</button></div></div>
   <aside class="side" id="mpSide" aria-live="polite"><button class="grab" id="mpGrab" aria-label="Resize the panel"></button><div id="mpPanel"><p class="note">Tap any layer. Zoom into a tensor to see every feature map of the passenger image.</p></div></aside></div>`;
  cv = $('#mpCv', el); g = cv.getContext('2d'); bindInput();
  $('#mpIn', el).onclick = () => zoomAt(W / 2, H / 2, 1.5); $('#mpOut', el).onclick = () => zoomAt(W / 2, H / 2, 1 / 1.5); $('#mpFit', el).onclick = () => fly(fitTo(world, .95));
  $('#mpCmp', el).onclick = () => { compare = !compare; $('#mpCmp', el).setAttribute('aria-pressed', compare); $('#mpCmp', el).classList.toggle('pri', compare); build(); jumps(); fly(fitTo(compare ? netBox() : world, .95), 500); };
  $('#mpGrab', el).onclick = () => $('#mpSide', el).classList.toggle('big');
  NO.on('model', () => { if (!compare) { build(); jumps(); if (sel) { const n = byKey[sel.id]; if (n) select(n); } } dirty = true; });
  NO.on('sample', () => { RGBC.clear(); dirty = true; if (sel && active) select(sel, selCh ? selCh.c : null); });
  NO.on('theme', () => { dirty = true; });
}
function jumps() {
  const J = [['dataset', 'Data'], ['input', 'Input'], ['conv1', 'Block 1'], ['conv2', 'Block 2'], ['conv3', 'Block 3'], ['gap', 'Head'], ['loss', 'Training']];
  $('#mpJump', el).innerHTML = J.map(([k, t]) => `<button class="pill" data-k="${k}">${t}</button>`).join('');
  $$('#mpJump button', el).forEach(b => { b.onclick = () => select(byKey[b.dataset.k], null, true); });
}
function loop(now) {
  if (!active) return;
  const r = cv.getBoundingClientRect(); if (r.width !== W || r.height !== H) { W = r.width; H = r.height; NO.fitCanvas(cv, W, H); fitS = Math.min(W / world.w, H / world.h); if (!touched && !anim) Object.assign(cam, sel && sel.kind === 'tensor' && cam.s > fitS * 3 ? cam : fitTo(netBox(), .95)); dirty = true; }
  if (anim) { const t = Math.min(1, (now - anim.t0) / anim.ms), e = NO.ease(t), f = anim.from, to = anim.to; cam.s = Math.exp(Math.log(f.s) + (Math.log(to.s) - Math.log(f.s)) * e); cam.x = f.x + (to.x - f.x) * e; cam.y = f.y + (to.y - f.y) * e; if (t >= 1) anim = null; dirty = true; }
  if (dirty) { dirty = false; draw(); }
  raf = requestAnimationFrame(loop);
}
NO.views.map = {
  mount,
  show(arg) {
    active = true; if (!nodes.length) { build(); jumps(); }
    requestAnimationFrame(() => {
      const r = cv.getBoundingClientRect(); W = r.width; H = r.height; NO.fitCanvas(cv, W, H); fitS = Math.min(W / world.w, H / world.h);
      const n = byKey[arg] || byKey[S.layer];
      if (n && arg) select(n, null, false), focusNode(n, 0); else if (!sel) { Object.assign(cam, fitTo(netBox(), .95)); if (n) select(n, null, false); }
      dirty = true; cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); cv.focus({preventScroll: true});
    });
  },
  hide() { active = false; cancelAnimationFrame(raf); }
};
})();
