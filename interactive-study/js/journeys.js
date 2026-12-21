/* =====================================================================
   Neural Odyssey · guided journeys for Adham (Role B) and Jasmine (Role C)
   Same player as the Neural voyage (Next ▶, auto-travel, keys, swipe).
   Each station = an animated scene on the canvas + a side panel with
   the explanation, the real notebook code and a likely exam question.
   Numbers come from the saved project files (NO.D, NO.T) or are
   recomputed from them; illustrations are labelled as such.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {esc, fmt, clamp, lerp, ease, rgba, pct} = NO;
const VG = () => NO.VG;
const T = (...a) => VG().T(...a), img = (...a) => VG().img(...a), arrow = (...a) => VG().arrow(...a);
const MCOL = m => ({A: NO.C.conv, 'A-D': NO.C.dil, B0: NO.C.train, B1: NO.C.ok}[m] || NO.C.ink);
const M4 = ['A', 'A-D', 'B0', 'B1'];
const R = m => NO.result(m) || {};
const head = (hh, s, c) => T(s, 0, -hh / 2 + 34, {size: 14, c: c || NO.C.muted});
const foot = (hh, s) => T(s, 0, hh / 2 - 8, {size: 12, c: NO.C.muted});
const snip = (nb, cell, start, n) => NO.nbLines(cell, start, n, nb);

/* ---------- shared drawing pieces ---------- */
/* the 154 MobileNetV2 layers as bars (height = weights, log scale), coloured by freeze state */
function strip(g, x0, y0, w, h, n, bn, reveal = 1) {
  const fs = NO.freezeSim(n, bn), L = fs.L; if (!L.length) return fs;
  const mx = Math.log10(Math.max(...L.map(r => r.tot)) + 1), bw = w / L.length, k = Math.ceil(L.length * clamp(reveal, 0, 1));
  for (let j = 0; j < k; j++) {
    const r = L[j], st = fs.st[j], hg = r.tot ? Math.max(3, h * Math.log10(r.tot + 1) / mx) : h * .1;
    g.fillStyle = st === 'train' ? NO.C.train : st === 'bnfrozen' ? NO.C.eval : rgba(NO.C.muted, r.tot ? .55 : .3);
    g.fillRect(x0 + j * bw, y0 + h - hg, r.tot ? Math.max(1, bw - .5) : Math.max(.6, bw * .35), hg);
  }
  return fs;
}
/* line chart: series = [{pts: [[x, y]], col, lw}], drawn up to fraction p */
function chart(g, box, xr, yr, series, p, o = {}) {
  const [x0, y0, x1, y1] = box, X = v => lerp(x0, x1, (v - xr[0]) / (xr[1] - xr[0])), Y = v => lerp(y0, y1, (v - yr[0]) / (yr[1] - yr[0]));
  g.strokeStyle = NO.C.muted; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, y0); g.lineTo(x1, y0); g.stroke();
  for (let e = Math.ceil(xr[0]); e <= xr[1]; e++) T(String(e), X(e), y0 + 14, {size: 11, c: NO.C.muted});
  [yr[0], (yr[0] + yr[1]) / 2, yr[1]].forEach(v => T(v.toFixed(o.dec == null ? 2 : o.dec), x0 - 8, Y(v), {size: 11, c: NO.C.muted, al: 'right'}));
  series.forEach(s => { const n = Math.max(1, Math.ceil(s.pts.length * p)); g.strokeStyle = s.col; g.lineWidth = s.lw || 2.5; g.setLineDash(s.dash || []); g.beginPath(); s.pts.slice(0, n).forEach(([x, y], k) => k ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke(); g.setLineDash([]); });
  return {X, Y};
}
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const box = (g, x, y, w, h, c, a = .16) => { NO.rr(g, x, y, w, h, 12); g.fillStyle = rgba(c, a); g.fill(); g.strokeStyle = rgba(c, .8); g.lineWidth = 1.6; g.stroke(); };
const wilson = (k, n, z = 1.96) => { const q = k / n, c = (q + z * z / (2 * n)) / (1 + z * z / n), hw = z * Math.sqrt(q * (1 - q) / n + z * z / (4 * n * n)) / (1 + z * z / n); return [c - hw, c + hw]; };

/* ---------- Jasmine's saved predictions ---------- */
let PIDX = null;
const pi = (m, v, id) => { if (!PIDX) { PIDX = new Map(); (NO.D.per_image || []).forEach(r => PIDX.set(r.model + '|' + r.view + '|' + r.sample_id, r)); } return PIDX.get(m + '|' + v + '|' + id); };
const TEST = () => NO.M.filter(r => r.split === 'test');
/* the passenger of Jasmine's journey must be a test image: the selected one if it is, otherwise the first test image all four models get right */
const passenger = () => { const r = NO.M[NO.S.sample]; if (r && r.split === 'test') return r; return TEST().find(t => M4.every(m => (pi(m, 'clean', t.id) || {}).correct)) || TEST()[0]; };
function cmFor(m, v) { const cm = NO.CLS.map(() => [0, 0, 0, 0, 0]); TEST().forEach(r => { const q = pi(m, v, r.id); if (q) cm[r.label][NO.CLS.indexOf(q.predicted_class)]++; }); return cm; }
function prf(cm) { return NO.CLS.map((c, k) => { const tp = cm[k][k], fp = cm.reduce((a, r, i) => a + (i !== k ? r[k] : 0), 0), fn = cm[k].reduce((a, v, j) => a + (j !== k ? v : 0), 0), P = tp + fp ? tp / (tp + fp) : 0, Rc = tp + fn ? tp / (tp + fn) : 0; return {c, tp, fp, fn, P, R: Rc, F: P + Rc ? 2 * P * Rc / (P + Rc) : 0}; }); }

/* ---------- side panel (same layout as the layer panel) ---------- */
function panelFor(who, labHref, list) {
  return (l, i) => {
    const code = l.code ? l.code() : null, nums = l.nums ? l.nums() : [];
    return `<div class="lp k-${l.kind}">
    <p class="kick">${who} · step ${i + 1} of ${list().length}</p>
    <h2>${esc(l.title)}</h2>
    <dl class="io">
      <div><dt>1 · What happens</dt><dd>${l.what()}</dd></div>
      <div><dt>2 · Why</dt><dd>${l.why()}</dd></div>
    </dl>
    ${l.formula ? `<div class="formula"><b>3 · ${l.fname || 'Formula'}</b><p>${l.formula()}</p></div>` : ''}
    ${nums.length ? `<div class="nums3">${nums.map(([b, s]) => `<div><b class="${String(b).length > 9 ? 'sm' : ''}">${b}</b><span>${s}</span></div>`).join('')}</div>` : ''}
    ${l.note ? `<p class="note">${l.note()}</p>` : ''}
    ${code ? `<details class="codewrap" open><summary>4 · The code in ${code.nb ? NO.NBS[code.nb].name + "'s" : 'the'} notebook</summary>${NO.codeBlock(code)}</details>` : ''}
    <details class="examq"><summary>5 · Likely exam question: ${esc(l.exam[0])}</summary><p>${esc(l.exam[1])}</p></details>
    <div class="lp-links"><a href="${labHref(l)}">Open this in the lab</a>${code ? `<a href="#notebook/${code.nb}:${code.cell}">Open the notebook cell</a>` : ''}</div>
  </div>`;
  };
}

/* =====================================================================
   ADHAM · transfer learning (Role B)
   ===================================================================== */
const ST = () => ({s0: NO.summary('B0') || {}, s1: NO.summary('B1') || {}, tp: NO.D.transfer_params || []});
const ADHAM = [
  {id: 'why', kind: 'prep', kick: 'Starting point', short: 'Why borrow?', title: 'Why borrow a pretrained network?',
   what: () => `Ahmad's Model A learned every filter from only <b>300</b> training images and reached <b>${pct(R('A').val_accuracy_at_best || .35)}</b> validation accuracy. Adham starts instead from <b>MobileNetV2</b>, a network already trained on ImageNet, and reuses what it learned.`,
   why: () => '300 images are too few to learn general shapes from scratch. A network trained on ImageNet (about 1.28 million photos, 1,000 classes) already detects edges, textures and object parts; only the last decision has to be learned for bird, cat, deer, dog and frog.',
   fname: 'Fair comparison', formula: () => 'Same locked split (300 train / 100 validation), seed 2033, batch 16, the same flip + rotation augmentation and the same <code>val_loss</code> checkpointing as Models A and A-D.',
   nums: () => [['300', 'training images'], [fmt(R('B0').total_params || 2299141), 'parameters in B0 / B1'], [fmt(25829), 'parameters in Model A']],
   code: () => snip('adham', 6, '# ---- Experiment settings', 12),
   exam: ['Why can a pretrained network help when you have only 300 training images?', 'Its early and middle layers already learned general visual features (edges, textures, parts) from about 1.28 million ImageNet photos. Those features transfer to our animals, so only a small head has to be learned from the 300 images, which is far less likely to overfit than learning everything from scratch.'],
   assets: () => ({th: NO.thumb(NO.S.sample), cloud: Array.from({length: 140}, (_, k) => { const r = NO.rng(k + 11); return [r() * 2 - 1, r() * 2 - 1, r()]; })}),
   scene(g, A, p, w, hh, col, now) {
     const lx = -w * .3, rx = w * .24;
     box(g, lx - 95, -70, 190, 140, NO.C.conv); T('Model A', lx, -42, {size: 17, c: NO.C.conv, w: 800}); T('learned from 300 images', lx, -14, {size: 13}); T('25,829 weights', lx, 8, {size: 13, mono: true, c: NO.C.muted}); T(`validation ${pct(R('A').val_accuracy_at_best || .35)}`, lx, 32, {size: 14, c: NO.C.no});
     const rr = Math.min(w * .17, hh * .3), rot = NO.reduced() ? 0 : now * .00005;
     A.cloud.forEach(([a, b, c], k) => { const t = clamp(p * 1.4 - k / 300, 0, 1); if (!t) return; const an = a * 3.14 + rot * (1 + c), rad = rr * Math.sqrt(Math.abs(b)); dot(g, rx + Math.cos(an) * rad, Math.sin(an) * rad, 2 + c * 2, rgba(NO.C.train, .25 + .5 * t)); });
     T('ImageNet', rx, -rr - 22, {size: 17, c: NO.C.train, w: 800}); T('≈ 1.28 million photos · 1,000 classes', rx, rr + 22, {size: 13, c: NO.C.muted});
     if (p > .55) { const a = clamp((p - .55) * 2.2, 0, 1), xa = rx - rr - 10, xb = lx + 102; arrow(xa, 0, lerp(xa, xb, a), 0, NO.C.train, a); T('reuse its features', (xa + xb) / 2, -16, {size: 13, c: NO.C.train}); }
     img(A.th, lx - 22, 88, 44); T('your passenger', lx, 146, {size: 12, c: NO.C.muted});
     head(hh, 'start from a network that has already seen millions of images');
   }},
  {id: 'backbone', kind: 'conv', kick: 'Pretrained backbone', short: 'MobileNetV2', title: 'MobileNetV2 without its top',
   what: () => `<code>MobileNetV2(include_top=False, weights="imagenet")</code> loads the pretrained convolutional part only: <b>${NO.freezeSim(0, true).L.length}</b> layers with <b>${fmt(ST().tp[0] ? ST().tp[0].non_trainable_params : 2257984)}</b> weights. Its original 1,000-class classifier is removed.`,
   why: () => 'The ImageNet classifier answers the wrong question (1,000 ImageNet classes). Removing it keeps the general feature extractor and lets us put our own 5-class head on top.',
   formula: () => 'MobileNetV2 shrinks the image 32×: 96 / 32 = <b>3</b>, so a 96 × 96 × 3 image becomes a <b>3 × 3 × 1280</b> block of features (layer <code>out_relu</code>).',
   nums: () => [[String(NO.freezeSim(0, true).L.length), 'backbone layers'], [fmt(2257984), 'backbone weights'], ['3 × 3 × 1280', 'backbone output']],
   code: () => snip('adham', 23, 'def build_model_b0', 12),
   exam: ['What does include_top=False do, and what shape comes out of the backbone?', 'It drops MobileNetV2\'s global pooling and 1,000-class Dense classifier, keeping only the convolutional feature extractor. For a 96 × 96 × 3 input it outputs a 3 × 3 × 1280 feature block, which our own head then pools and classifies.'],
   assets: () => ({c96: NO.rgbCanvas(NO.x255(NO.S.sample), 96)}),
   scene(g, A, p, w, hh) {
     const sw = w * .54, x0 = -sw / 2, y0 = -hh * .22, sh = hh * .36;
     strip(g, x0, y0, sw, sh, 154, true, p);
     T(`${NO.freezeSim(0, true).L.length} layers · height = weights (log scale)`, x0 + sw / 2, y0 + sh + 18, {size: 12, c: NO.C.muted});
     const s = Math.min(70, hh * .2); img(A.c96, x0 - s - 22, y0 + sh / 2 - s / 2, s, true); T('96 × 96 × 3', x0 - s / 2 - 22, y0 + sh / 2 + s / 2 + 14, {size: 12, mono: true, c: NO.C.muted});
     if (p > .9) { const bx = x0 + sw + 26, c = 14; for (let k = 5; k >= 0; k--) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { g.fillStyle = rgba(NO.C.conv, .15 + .12 * (5 - k)); g.fillRect(bx + a * c + k * 4, y0 + sh / 2 - 21 + b * c - k * 4, c - 2, c - 2); } T('3 × 3 × 1280', bx + 28, y0 + sh / 2 + 38, {size: 12, mono: true, c: NO.C.conv}); }
     T('include_top=False: the 1,000-class ImageNet classifier is removed', 0, hh * .3, {size: 14, c: NO.C.no});
     head(hh, 'weights="imagenet": every weight comes from ImageNet training');
   }},
  {id: 'scale', kind: 'prep', kick: 'Preprocessing', short: 'Scale to [−1, 1]', title: 'Same pixels, a different scale',
   what: () => '<code>preprocess_for_mobilenet</code> applies MobileNetV2\'s own <code>preprocess_input</code>: every pixel value x in [0, 255] becomes <b>x / 127.5 − 1</b>, so the input lies in <b>[−1, 1]</b>. Ahmad\'s models use x / 255 → [0, 1].',
   why: () => 'The pretrained weights were learned on inputs in [−1, 1]. Feeding [0, 1] would not raise an error, but every image would look like a washed-out version of what the network was trained on, and its features would be wrong.',
   formula: () => 'x\' = x / 127.5 − 1 · 0 → −1 · 127.5 → 0 · 255 → +1. The notebook checks this formula against <code>preprocess_input</code> (cell 15).',
   nums: () => [['[−1, 1]', 'MobileNetV2 input range'], ['[0, 1]', 'Model A input range'], ['96 × 96 × 3', 'input shape (same)']],
   code: () => snip('adham', 14, null, 0),
   exam: ['What happens if you feed B1 images scaled with x / 255 instead of preprocess_input?', 'Nothing crashes, but the inputs only cover the upper half [0, 1] of the range the network was trained on, like overexposed images. The pretrained features shift and accuracy drops. That is why Jasmine also gives each model its own preprocessing.'],
   assets: () => { const x = NO.x255(NO.S.sample); let k = 0, mx = -1; for (let i = 0; i < x.length; i += 3) { const v = x[i] + x[i + 1] + x[i + 2]; if (v > mx) { mx = v; k = i; } } return {c96: NO.rgbCanvas(x, 96), v: Math.round(x[k + 1])}; },
   scene(g, A, p, w, hh) {
     const s = Math.min(w * .24, hh * .5); img(A.c96, -w * .44, -s / 2, s, true); T('passenger, 0 … 255', -w * .44 + s / 2, s / 2 + 16, {size: 12, c: NO.C.muted});
     const x0 = -w * .1, x1 = w * .44, lines = [['Model A: x / 255', 0, 1, NO.C.conv, -hh * .14], ['MobileNetV2: x / 127.5 − 1', -1, 1, NO.C.train, hh * .14]];
     const vals = [0, 64, 127.5, 191, 255, A.v];
     T('0', x0, -hh * .34, {size: 12, mono: true, c: NO.C.muted}); T('255', x1, -hh * .34, {size: 12, mono: true, c: NO.C.muted}); T('pixel value x', (x0 + x1) / 2, -hh * .34, {size: 12, c: NO.C.muted});
     lines.forEach(([lab, lo, hi, c, y], li) => {
       g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke();
       T(lab, x0, y - 26, {size: 14, c, al: 'left'});
       [lo, (lo + hi) / 2, hi].forEach(v => T(String(v), lerp(x0, x1, (v - lo) / (hi - lo)), y + 18, {size: 12, mono: true, c}));
       const t = clamp(p * 2 - li * .5, 0, 1);
       vals.forEach((v, k) => { const last = k === vals.length - 1, xv = lerp(x0, x1, v / 255); g.strokeStyle = rgba(NO.C.ink, .25); g.beginPath(); g.moveTo(xv, -hh * .3); g.lineTo(xv, lerp(-hh * .3, y, t)); g.stroke(); if (t >= 1) dot(g, xv, y, last ? 6 : 4, last ? NO.C.ink : c); });
     });
     if (p > .95) { const v = A.v; T(`one pixel of the passenger: ${v} → ${(v / 255).toFixed(3)} (A) and ${(v / 127.5 - 1).toFixed(3)} (MobileNetV2)`, 0, hh * .36, {size: 14}); }
     head(hh, 'x\' = x / 127.5 − 1: the scale MobileNetV2 was trained on', NO.C.train);
   }},
  {id: 'head', kind: 'math', kick: 'New classifier', short: 'Head: 41,157', title: 'A new head for five animals',
   what: () => 'On top of the backbone Adham adds: <b>GlobalAveragePooling2D</b> (3 × 3 × 1280 → 1280 numbers) → <b>Dense 32, ReLU</b> → <b>Dropout 0.2</b> → <b>Dense 5, softmax</b>. This head starts from random weights.',
   why: () => 'The head is the only part that knows our five classes. It is the same small head shape as Ahmad\'s models (Dense 32 → Dropout → Dense 5), so the comparison stays about the features, not the classifier.',
   formula: () => 'Dense parameters = (inputs + 1) × units · Dense 32: (1280 + 1) × 32 = <b>40,992</b> · Dense 5: (32 + 1) × 5 = <b>165</b> · pooling and dropout: 0 · head = <b>41,157</b>.',
   nums: () => [['40,992', 'Dense 32'], ['165', 'Dense 5 (softmax)'], ['41,157', 'whole head']],
   code: () => snip('adham', 26, null, 7),
   exam: ['How many parameters would the head have with Dense 64 instead of Dense 32?', '(1280 + 1) × 64 = 81,984 for Dense 64, plus (64 + 1) × 5 = 325 for the output layer: 82,309 in total.'],
   scene(g, A, p, w, hh) {
     const cols = [['MobileNetV2', 'frozen', NO.C.muted], ['GAP', '1280 values', NO.C.math], ['Dense 32', 'ReLU', NO.C.math], ['Dropout 0.2', 'training only', NO.C.no], ['Dense 5', 'softmax', NO.C.eval]].map((c, k) => [c[0], c[1], c[2], lerp(-w * .4, w * .4, k / 4)]);
     const bw = Math.min(118, w * .17), by = -hh * .24, bh2 = hh * .28;
     cols.forEach(([n, s, c, x], k) => { const t = clamp(p * 5 - k, 0, 1); g.globalAlpha = (k ? .25 + .75 * t : .2 + .45 * t); box(g, x - bw / 2, by, bw, bh2, c); T(n, x, by + 26, {size: 14, w: 800, c}); T(s, x, by + 48, {size: 12, c: NO.C.muted}); if (k) arrow(cols[k - 1][3] + bw / 2 + 3, by + bh2 / 2, x - bw / 2 - 3, by + bh2 / 2, NO.C.muted, .8); });
     g.globalAlpha = 1;
     T('B0 =', cols[0][3], by - 16, {size: 13, w: 800, c: NO.C.muted});
     // bracket under the head: GAP .. Dense 5
     const bx1 = cols[1][3] - bw / 2, bx2 = cols[4][3] + bw / 2, ky = by + bh2 + 16, kt = clamp(p * 1.6 - .4, 0, 1);
     g.globalAlpha = kt; g.strokeStyle = NO.C.train; g.lineWidth = 2; g.beginPath(); g.moveTo(bx1, ky - 8); g.lineTo(bx1, ky); g.lineTo(bx2, ky); g.lineTo(bx2, ky - 8); g.stroke();
     T('the head (trains)', (bx1 + bx2) / 2, ky + 18, {size: 14, w: 800, c: NO.C.train});
     T('frozen: not part of the head', cols[0][3], ky + 18, {size: 12, c: NO.C.muted});
     g.globalAlpha = 1;
     const parts = [['(1280 + 1) × 32', 40992], ['(32 + 1) × 5', 165]], t = clamp(p * 1.3 - .2, 0, 1);
     T(`${parts[0][0]} = ${fmt(Math.round(40992 * t))}`, cols[2][3], hh * .26, {size: 16, mono: true, c: NO.C.math});
     T(`${parts[1][0]} = ${fmt(Math.round(165 * t))}`, cols[4][3] - bw * .2, hh * .26, {size: 16, mono: true, c: NO.C.math});
     if (p > .95) T('head = 40,992 + 165 = 41,157 trainable weights', 0, hh * .37, {size: 17, w: 800});
     head(hh, 'B0 = MobileNetV2 (frozen) + a new head that trains: the only part that knows our 5 animals');
   }},
  {id: 'b0', kind: 'train', kick: 'Step 1 · B0', short: 'Train the head', title: 'B0: freeze everything, train the head',
   what: () => `<code>backbone.trainable = False</code> freezes all ${NO.freezeSim(0, true).L.length} backbone layers. Only the head learns: Adam, learning rate <b>0.001</b>, <b>${ST().s0.epochs_completed || 8}</b> epochs. The best validation loss was at epoch <b>${ST().s0.best_epoch}</b> (${ST().s0.best_val_loss}), with ${pct(ST().s0.val_accuracy_at_best)} validation accuracy.<pre style="font:13px/1.5 ui-monospace,Consolas,monospace;white-space:pre;overflow-x:auto;background:rgba(127,127,127,.12);border-radius:10px;padding:10px 12px;margin:10px 0">B0 = [ MobileNetV2 (frozen) ] → GAP → Dense 32 → Dropout 0.2 → Dense 5\n                                └──────── the head (trains) ─────────┘</pre>Only MobileNetV2 is frozen. The head is new, so it trains, and that is why it has <b>Dropout 0.2</b>: it stops the head memorising the 300 training images.`,
   why: () => 'A random head sends large, noisy gradients backwards. If the backbone were trainable at this point, those gradients would damage the pretrained features. So the head is trained first, alone.',
   formula: () => `trainable share = 41,157 / 2,299,141 = <b>${(41157 / 2299141 * 100).toFixed(2)}%</b> of the model.`,
   nums: () => [['41,157', 'trainable (head only)'], [fmt(2257984), 'frozen (backbone)'], [`epoch ${ST().s0.best_epoch}`, `best: val_loss ${ST().s0.best_val_loss}`]],
   code: () => snip('adham', 30, null, 6),
   exam: ['Why is the head trained before any backbone layer is unfrozen?', 'The new head starts random, so its first gradients are large and meaningless. Training it with the backbone frozen lets it learn sensible weights first; only then is fine-tuning safe, otherwise those first gradients would destroy useful pretrained features.'],
   scene(g, A, p, w, hh) {
     const sy = -hh * .26, shh = hh * .12; strip(g, -w * .44, sy, w * .86, shh, 0, true, 1);
     T('backbone: all frozen', -w * .44, sy - 10, {size: 12, c: NO.C.muted, al: 'left'}); T('head: trainable', w * .44, sy - 10, {size: 12, c: NO.C.train, al: 'right'});
     g.fillStyle = NO.C.train; g.fillRect(w * .44 - 10, sy, 10, shh);
     const h0 = NO.hist('B0') || []; if (!h0.length) return;
     const ys = h0.flatMap(r => [r.loss, r.val_loss]), lo = Math.min(...ys) * .9, hi = Math.max(...ys) * 1.05;
     const {X, Y} = chart(g, [-w * .34, hh * .32, w * .34, -hh * .04], [1, h0.length], [lo, hi], [{pts: h0.map(r => [r.epoch, r.loss]), col: rgba(NO.C.train, .45), lw: 2, dash: [5, 4]}, {pts: h0.map(r => [r.epoch, r.val_loss]), col: NO.C.train}], p);
     const s0 = ST().s0; if (p > .95 && s0.best_epoch) { dot(g, X(s0.best_epoch), Y(s0.best_val_loss), 7, NO.C.train); T(`best: epoch ${s0.best_epoch}, val_loss ${s0.best_val_loss}`, X(s0.best_epoch), Y(s0.best_val_loss) - 18, {size: 13}); }
     T('solid: validation loss · dashed: training loss (measured)', 0, hh * .32 + 34, {size: 12, c: NO.C.muted});
     head(hh, 'Adam, η = 0.001, 8 epochs · only 1.79% of the weights learn');
   }},
  {id: 'unfreeze', kind: 'train', kick: 'Step 2 · B1', short: 'Unfreeze last 20', title: 'B1: unfreeze the last 20 layers',
   what: () => '<code>apply_fine_tune_freeze</code> makes the backbone trainable, then freezes again every layer before the last 20, and every <b>BatchNormalization</b> layer even inside the last 20. Of the last 20 layers, 7 convolutions get trainable weights, 7 BatchNormalization layers stay frozen and 6 layers (ReLU, Add) have no weights.',
   why: () => 'The last layers hold the most task-specific features, so adapting them helps most. BatchNormalization stays frozen because updating its ImageNet statistics from 16-image batches of five classes would shift every activation after it.',
   formula: () => `trainable = last-20 convolutions + head = 1,194,880 + 41,157 = <b>1,236,037</b> (${(1236037 / 2299141 * 100).toFixed(1)}% of the model). The browser recomputes 1,194,880 from Adham's freeze table.`,
   nums: () => { const t = NO.freezeSim(20, true).tr; return [[fmt(t), 'trainable backbone weights (recomputed)'], ['7 / 20', 'last layers that really train'], ['1,236,037', 'trainable in B1']]; },
   code: () => snip('adham', 35, 'def apply_fine_tune_freeze', 11),
   exam: ['B1 "unfreezes 20 layers", yet only 7 of them train. Why?', 'The last 20 layers are 7 convolutions with weights, 7 BatchNormalization layers that are deliberately kept frozen, and 6 ReLU / Add layers without weights. Only the 7 convolutions (1,194,880 weights) become trainable.'],
   scene(g, A, p, w, hh) {
     const n = Math.round(20 * clamp(p * 1.25, 0, 1)), fs = strip(g, -w * .44, -hh * .3, w * .88, hh * .34, n, true, 1);
     const first = fs.L.length - 20, bw = w * .88 / Math.max(1, fs.L.length);
     g.strokeStyle = rgba(NO.C.train, .8); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(-w * .44 + first * bw, -hh * .34); g.lineTo(-w * .44 + first * bw, hh * .08); g.stroke(); g.setLineDash([]);
     T('last 20 →', -w * .44 + first * bw - 6, -hh * .34, {size: 12, c: NO.C.train, al: 'right'});
     const cnt = {train: 0, bnfrozen: 0, weightless: 0}; fs.st.slice(first).forEach((st, k) => { const r = fs.L[first + k]; if (st === 'train') cnt.train++; else if (st === 'bnfrozen') cnt.bnfrozen++; else if (!r.tot) cnt.weightless++; });
     T(`trainable backbone weights: ${fmt(fs.tr)}`, 0, hh * .16, {size: 18, w: 800, c: NO.C.train});
     if (p > .9) T(`of the last 20: ${cnt.train} convolutions train · ${cnt.bnfrozen} BatchNormalization frozen · ${cnt.weightless} without weights`, 0, hh * .26, {size: 13});
     T('■ trainable   ■ BatchNormalization kept frozen   ■ frozen', 0, hh * .36, {size: 12, c: NO.C.muted});
     head(hh, 'apply_fine_tune_freeze(backbone, 20, keep_batchnorm_frozen=True)', NO.C.train);
   }},
  {id: 'lr', kind: 'math', kick: 'Step 2 · B1', short: 'Learning rate ÷ 100', title: 'A learning rate 100× smaller',
   what: () => 'B1 is recompiled with Adam at <b>0.00001</b> (B0 used 0.001) and trained for <b>4</b> epochs, starting from the best B0 checkpoint.',
   why: () => 'The pretrained weights are already good. Large steps would push them far away and destroy what ImageNet taught them (catastrophic forgetting). Tiny steps only nudge them toward our five classes.',
   formula: () => `updates per epoch = ⌈300 / 16⌉ = 19 · expected change per weight ≈ updates × η = 19 × 0.00001 = 0.00019 · measured largest change in a fine-tuned convolution after the best B1 epoch: 0.00017 (Adham's cell 44).`,
   nums: () => [['0.001', 'B0 learning rate'], ['0.00001', 'B1 learning rate'], ['19', 'updates per epoch']],
   code: () => snip('adham', 6, 'B0_EPOCHS', 5),
   exam: ['Why lower the learning rate 100× for fine-tuning?', 'The backbone weights are already useful. With 0.001 the first updates could wreck the pretrained features; with 0.00001 each weight moves only about 19 × 0.00001 ≈ 0.0002 per epoch, so the network adapts gently. Adam\'s step per update is roughly the learning rate.'],
   scene(g, A, p, w, hh, col, now) {
     const x0 = -w * .4, x1 = w * .4, base = hh * .2, depth = hh * .4, f = u => base - depth * u * u;
     g.strokeStyle = NO.C.muted; g.lineWidth = 2; g.beginPath(); for (let k = 0; k <= 80; k++) { const u = k / 40 - 1, x = lerp(x0, x1, k / 80); k ? g.lineTo(x, f(u)) : g.moveTo(x, f(u)); } g.stroke();
     const t = NO.reduced() ? 1 : clamp(p * 1.2, 0, 1);
     const big = [-.3, .45, -.6, .75, -.9], k = Math.min(big.length - 1, Math.floor(t * big.length)), ub = big[k];
     for (let j = 0; j < k; j++) arrow(lerp(x0, x1, (big[j] + 1) / 2), f(big[j]) - 8, lerp(x0, x1, (big[j + 1] + 1) / 2), f(big[j + 1]) - 8, NO.C.no, .35);
     dot(g, lerp(x0, x1, (ub + 1) / 2), f(ub) - 8, 8, NO.C.no);
     const us = lerp(-.3, -.12, t); dot(g, lerp(x0, x1, (us + 1) / 2), f(us) - 8, 8, NO.C.ok);
     T('η = 0.001 on pretrained weights: big jumps, the good minimum is lost', 0, hh * .33, {size: 13, c: NO.C.no});
     T('η = 0.00001: small careful steps near the pretrained solution', 0, hh * .33 + 20, {size: 13, c: NO.C.ok});
     T('Illustration of step size, not a measured loss surface', 0, -hh * .3, {size: 12, c: NO.C.muted});
     head(hh, '19 updates × 0.00001 ≈ 0.0002 per weight · measured 0.00017', NO.C.math);
   }},
  {id: 'b1', kind: 'train', kick: 'Step 2 · B1', short: 'Fine-tuning curve', title: 'B1 continues where B0 stopped',
   what: () => `B1 starts from B0's best checkpoint (epoch ${ST().s0.best_epoch}, val_loss ${ST().s0.best_val_loss}). Its best epoch was its <b>first</b>: val_loss <b>${ST().s1.best_val_loss}</b>, validation accuracy <b>${pct(ST().s1.val_accuracy_at_best)}</b>. Later epochs did not improve, so the checkpoint keeps epoch 1.`,
   why: () => 'Fine-tuning gives a quick, small gain. After that the 1.2 million trainable weights start to fit the 300 training images too closely (validation loss rises again), and ModelCheckpoint protects us from that.',
   formula: () => `val_loss: ${ST().s0.best_val_loss} (B0) → ${ST().s1.best_val_loss} (B1) · validation accuracy ${pct(ST().s0.val_accuracy_at_best)} → ${pct(ST().s1.val_accuracy_at_best)} (+${Math.round(((ST().s1.val_accuracy_at_best || 0) - (ST().s0.val_accuracy_at_best || 0)) * 100)} images of 100).`,
   nums: () => [[String(ST().s1.best_val_loss), 'B1 best val_loss'], [pct(ST().s1.val_accuracy_at_best), 'B1 validation accuracy'], ['epoch 1', 'B1 best epoch']],
   code: () => snip('adham', 35, 'def prepare_model_b1', 7),
   exam: ['B1\'s best epoch was its first one. What does that mean?', 'Most of the benefit of fine-tuning came immediately. In epochs 2 to 4 the validation loss went up again while training accuracy kept rising, a sign of overfitting. Because the checkpoint monitors val_loss, the saved B1 model is the epoch-1 version.'],
   scene(g, A, p, w, hh) {
     const h0 = NO.hist('B0') || [], h1 = NO.hist('B1') || [], off = ST().s0.best_epoch || h0.length; if (!h0.length) return;
     const ys = [...h0, ...h1].map(r => r.val_loss), lo = Math.min(...ys) * .92, hi = Math.max(...ys) * 1.04;
     const xr = [1, off + h1.length];
     const {X, Y} = chart(g, [-w * .38, hh * .3, w * .38, -hh * .26], xr, [lo, hi], [{pts: h0.map(r => [r.epoch, r.val_loss]), col: NO.C.train}], 1);
     const n1 = Math.ceil(h1.length * p), pts = [[off, ST().s0.best_val_loss], ...h1.slice(0, n1).map(r => [off + r.epoch, r.val_loss])];
     g.strokeStyle = NO.C.ok; g.lineWidth = 3; g.beginPath(); pts.forEach(([x, y], k) => k ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.stroke();
     dot(g, X(off), Y(ST().s0.best_val_loss), 6, NO.C.train); T('B0 best → B1 starts here', X(off), Y(ST().s0.best_val_loss) - 18, {size: 12, c: NO.C.train});
     if (p > .95) { const b = ST().s1; dot(g, X(off + b.best_epoch), Y(b.best_val_loss), 7, NO.C.ok); T(`B1 best: val_loss ${b.best_val_loss}`, X(off + b.best_epoch) + 12, Y(b.best_val_loss) - 40, {size: 13, c: NO.C.ok, al: 'left'}); }
     T('B0 (8 epochs, η = 0.001)', -w * .2, hh * .3 + 34, {size: 12, c: NO.C.train}); T('B1 (4 epochs, η = 0.00001)', w * .2, hh * .3 + 34, {size: 12, c: NO.C.ok});
     head(hh, 'validation loss per epoch (measured), counted from the start of B0');
   }},
  {id: 'proof', kind: 'eval', kick: 'Evidence', short: 'Frozen = unchanged', title: 'Proof: frozen weights did not move',
   what: () => { const g = groups(); return `Adham compared every weight of the B0 and B1 checkpoints. Frozen convolutions (${g[0].vars} variables) and all BatchNormalization variables (${g[1].vars}) changed by <b>exactly 0</b>. Only the ${g[2].vars} fine-tuned convolution kernels and the head changed.`; },
   why: () => 'Saying "the backbone was frozen" is a claim; comparing the saved weights proves it. It also shows the freeze rule did exactly what the code says.',
   formula: () => 'relative change of a variable = ‖W<sub>B1</sub> − W<sub>B0</sub>‖ / ‖W<sub>B0</sub>‖ (Frobenius norms). Values below are the largest per group.',
   nums: () => { const g = groups(); return [['0', `frozen conv: ${fmt(g[0].values)} values`], ['0', `BatchNormalization: ${fmt(g[1].values)} values`], [g[2].max.toExponential(1), 'fine-tuned conv, largest']]; },
   code: () => snip('adham', 43, null, 10),
   exam: ['How do you prove the frozen layers were not changed by fine-tuning?', 'Load both checkpoints and compare each weight variable. In Adham\'s check every frozen convolution and every BatchNormalization variable has a change of exactly 0, while only the 7 fine-tuned convolutions and the head changed (largest relative changes about 0.0016 and 0.0059).'],
   scene(g, A, p, w, hh) {
     const G = groups(), bw = w * .16, gap = w * .06, x0 = -(G.length * bw + (G.length - 1) * gap) / 2, base = hh * .22, top = -hh * .26;
     const lmx = Math.log10(Math.max(...G.map(x => x.max)) || 1e-3), lmn = -5;
     G.forEach((x, k) => { const bx = x0 + k * (bw + gap), c = [NO.C.muted, NO.C.eval, NO.C.train, NO.C.ok][k];
       const hgt = x.max > 0 ? (base - top) * (Math.log10(x.max) - lmn) / (lmx - lmn) * clamp(p * 1.3 - k * .1, 0, 1) : 0;
       g.fillStyle = rgba(c, .7); g.fillRect(bx, base - hgt, bw, hgt); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, base); g.lineTo(bx + bw, base); g.stroke();
       T(x.max > 0 ? x.max.toExponential(1) : '0', bx + bw / 2, base - hgt - 14, {size: 15, mono: true, w: 800, c: x.max > 0 ? NO.C.ink : NO.C.ok});
       T(x.short, bx + bw / 2, base + 18, {size: 13, c}); T(`${x.vars} variables`, bx + bw / 2, base + 36, {size: 12, c: NO.C.muted}); });
     T('largest relative change per group (log scale) · B1 checkpoint vs B0 checkpoint', 0, base + 62, {size: 12, c: NO.C.muted});
     head(hh, 'frozen means frozen: every frozen value changed by exactly 0', NO.C.ok);
   }},
  {id: 'result', kind: 'eval', kick: 'Result', short: 'Test 80% → 83%', title: 'What transfer learning bought',
   what: () => `On Jasmine's 100 locked test images: B0 <b>${pct(R('B0').clean_accuracy)}</b>, B1 <b>${pct(R('B1').clean_accuracy)}</b>, against ${pct(R('A').clean_accuracy)} for Model A. Macro-F1: B0 ${R('B0').clean_macro_f1}, B1 ${R('B1').clean_macro_f1}.`,
   why: () => 'This is the main finding of the project: with only 300 training images, borrowed ImageNet features beat learning from scratch by more than 40 points. B1 vs B0 is only +3 images, and the 95% intervals overlap, so fine-tuning is a small gain that this test set cannot prove.',
   formula: () => '95% Wilson interval for k correct of n = 100: centre (p̂ + z²/2n) / (1 + z²/n), half-width z·√(p̂(1−p̂)/n + z²/4n²) / (1 + z²/n), z = 1.96.',
   nums: () => [[pct(R('B1').clean_accuracy), 'B1 test accuracy'], [`+${Math.round((R('B1').clean_accuracy - R('A').clean_accuracy) * 100)} pts`, 'B1 vs Model A'], ['+3 images', 'B1 vs B0 (not significant)']],
   code: () => snip('jasmine', 7, 'def wilson_interval', 5),
   exam: ['Is B1 really better than B0 (83% vs 80%)?', 'The difference is 3 of 100 test images. The 95% Wilson intervals ([0.71, 0.87] and [0.74, 0.89]) overlap widely, so this test set cannot show a significant difference. The lower validation loss points the same way, but it is not proof.'],
   scene: accBars('test accuracy (100 images) with 95% Wilson intervals')}
];
function groups() {
  const wc = NO.D.weight_change || [], names = ['frozen conv (earlier layers)', 'BatchNormalization (frozen)', 'fine-tuned conv (last 20)', 'head (dense32, predictions)'], short = ['frozen conv', 'BatchNorm', 'fine-tuned conv', 'head'];
  return names.map((n, k) => { const r = wc.filter(x => x.group === n); return {short: short[k], vars: r.length, values: r.reduce((a, x) => a + x.values, 0), max: r.reduce((a, x) => Math.max(a, x.relative_change), 0)}; });
}
function accBars(caption, key = 'clean_accuracy') {
  return (g, A, p, w, hh) => {
    const x0 = -w * .3, x1 = w * .4, X = v => lerp(x0, x1, v), rows = M4.map(m => [m, R(m)[key] || 0]);
    [0, .25, .5, .75, 1].forEach(v => { g.strokeStyle = rgba(NO.C.muted, .25); g.beginPath(); g.moveTo(X(v), -hh * .3); g.lineTo(X(v), hh * .24); g.stroke(); T(pct(v), X(v), hh * .24 + 14, {size: 11, c: NO.C.muted}); });
    rows.forEach(([m, a], k) => { const y = lerp(-hh * .22, hh * .16, k / 3), t = clamp(p * 1.4 - k * .12, 0, 1), c = MCOL(m), [lo, hi] = wilson(Math.round(a * 100), 100);
      T(m, x0 - 16, y, {size: 16, w: 800, c, al: 'right'}); g.fillStyle = rgba(c, .65); g.fillRect(X(0), y - 11, (X(a) - X(0)) * t, 22);
      if (t >= 1) { g.strokeStyle = NO.C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(X(lo), y); g.lineTo(X(hi), y); g.moveTo(X(lo), y - 7); g.lineTo(X(lo), y + 7); g.moveTo(X(hi), y - 7); g.lineTo(X(hi), y + 7); g.stroke(); }
      T(pct(a * t), X(a) + 30 + (X(hi) - X(a)), y, {size: 14, mono: true, w: 800}); });
    head(hh, caption);
  };
}

/* =====================================================================
   JASMINE · evaluation (Role C)
   ===================================================================== */
const RB = (m, v) => (NO.D.robustness || []).find(r => r.model === m && r.view === v) || {};
const LAT = m => (NO.D.latency || []).find(r => r.model === m) || {};
const JAS = [
  {id: 'testset', kind: 'prep', kick: 'Locked test set', short: '100 test images', title: 'One locked test set for all four models',
   what: () => 'Jasmine loads the <b>100</b> test images of the shared manifest (20 per class, all from the official CIFAR-10 test split), checks every SHA-256, and evaluates the four saved best-validation checkpoints <b>once</b> on them.',
   why: () => 'The test images were never used for training, choosing epochs or any setting. Evaluating all four models on exactly the same images, once, is what makes the comparison fair and the numbers honest.',
   fname: 'Rule', formula: () => 'No model is trained or tuned in this notebook, and no decision is taken from test results.',
   nums: () => [['100', 'test images'], ['20', 'per class'], ['4', 'models, evaluated once']],
   code: () => snip('jasmine', 4, null, 12),
   exam: ['Why must the test set never be used to choose the best epoch or a hyperparameter?', 'Then the test images would influence the model and the test accuracy would be optimistically biased; it would no longer estimate performance on new images. Choices are made on validation data; the test set is used once at the end.'],
   assets: () => ({t: TEST()}),
   scene(g, A, p, w, hh) {
     const cs = Math.min(w * .84 / 20, hh * .66 / 5), x0 = -cs * 10 + 20, y0 = -cs * 2.5 + 10;
     A.t.forEach((r, k) => { const col = r.label, row = A.t.filter(q => q.label === col).indexOf(r), t = clamp(p * 1.6 - k / 160, 0, 1); if (!t) return;
       g.globalAlpha = t; img(NO.thumb(r.i), x0 + row * cs, lerp(-hh * .6, y0 + col * cs, ease(t)), cs - 2); });
     g.globalAlpha = 1; NO.CLS.forEach((c, k) => T(c, x0 - 10, y0 + k * cs + cs / 2, {size: 13, al: 'right', c: NO.C[c]}));
     head(hh, '100 images · 20 per class · official CIFAR-10 test split · used once');
   }},
  {id: 'inputs', kind: 'prep', kick: 'Fair inputs', short: 'Two scales', title: 'Each model gets its own preprocessing',
   what: () => 'All images are kept once as 96 × 96 × 3 values in [0, 255]. Just before predicting, <code>scratch_input</code> divides by 255 for A and A-D, and <code>mobilenet_input</code> applies <code>preprocess_input</code> (→ [−1, 1]) for B0 and B1.',
   why: () => 'Each model must see exactly the scale it was trained with. Sharing one [0, 255] copy and converting at the last moment guarantees the same pixels go into all four models.',
   formula: () => 'A, A-D: x / 255 → [0, 1] · B0, B1: x / 127.5 − 1 → [−1, 1].',
   nums: () => [['[0, 255]', 'shared copy'], ['[0, 1]', 'A and A-D'], ['[−1, 1]', 'B0 and B1']],
   code: () => snip('jasmine', 5, null, 6),
   exam: ['Why does Jasmine keep one [0, 255] copy of the test images?', 'So all four models receive exactly the same pixels and the blur and greyscale views are built only once. Each model\'s own scaling is applied just before predict, which prevents a preprocessing mismatch.'],
   assets: () => { const r = passenger(); return {r, c: NO.rgbCanvas(NO.x255(r.i), 96)}; },
   scene(g, A, p, w, hh) {
     const s = Math.min(90, hh * .26); img(A.c, -w * .4, -s / 2, s, true); T(`${A.r.id} · [0, 255]`, -w * .4 + s / 2, s / 2 + 16, {size: 12, c: NO.C.muted});
     [['x / 255 → [0, 1]', ['A', 'A-D'], -hh * .18], ['x / 127.5 − 1 → [−1, 1]', ['B0', 'B1'], hh * .18]].forEach(([f, ms, y], k) => {
       const t = clamp(p * 2 - k * .6, 0, 1); arrow(-w * .4 + s + 10, 0, lerp(-w * .4 + s + 10, -w * .02, t), y * t, NO.C.prep, .9);
       if (t > .9) { box(g, -w * .04, y - 22, w * .3, 44, NO.C.prep); T(f, -w * .04 + w * .15, y, {size: 12, mono: true}); arrow(w * .265, y, w * .3, y, NO.C.muted); ms.forEach((m, j) => { box(g, w * .305 + j * w * .075, y - 20, w * .068, 40, MCOL(m), .2); T(m, w * .305 + j * w * .075 + w * .034, y, {size: 14, w: 800, c: MCOL(m)}); }); }
     });
     head(hh, 'same pixels for everyone, the right scale for each model');
   }},
  {id: 'predict', kind: 'conv', kick: 'Clean predictions', short: 'Four answers', title: 'Four models, one image',
   what: () => { const r = passenger(); return `Each model returns five probabilities; the largest one is its prediction. For the passenger <b>${r.id}</b> (true class ${NO.CLS[r.label]}) the canvas shows each model's answer from Jasmine's <code>per_image_predictions.csv</code>.`; },
   why: () => 'Accuracy and every other metric are built from these 100 × 4 answers. Looking at single images also shows how confident each model was, not only whether it was right.',
   fname: 'Prediction', formula: () => 'ŷ = argmax<sub>k</sub> p<sub>k</sub> · confidence = max<sub>k</sub> p<sub>k</sub> · correct if ŷ = true class.',
   nums: () => [[pct(R('A').clean_accuracy), 'A correct (of 100)'], [pct(R('B0').clean_accuracy), 'B0 correct'], [pct(R('B1').clean_accuracy), 'B1 correct']],
   note: () => NO.M[NO.S.sample] && NO.M[NO.S.sample].split !== 'test' ? 'Your passenger is a training or validation image, so this journey uses a test image. Pick a test image in the top bar to follow your own.' : '',
   code: () => snip('jasmine', 7, null, 3),
   exam: ['Why can a model be "confident and wrong"?', 'Softmax probabilities are not calibrated certainty. A model can put 70% on the wrong class when the image looks like its training examples of that class; Jasmine\'s dl201_403 (a bird) was predicted cat by B1 with 0.70.'],
   assets: () => { const r = passenger(); return {r, c: NO.rgbCanvas(NO.x255(r.i), 96)}; },
   scene(g, A, p, w, hh) {
     const s = Math.min(100, hh * .28); img(A.c, -s / 2, -hh * .3, s, true); T(`${A.r.id} · true: ${NO.CLS[A.r.label]}`, 0, -hh * .3 + s + 16, {size: 14});
     M4.forEach((m, k) => { const q = pi(m, 'clean', A.r.id); if (!q) return; const x = lerp(-w * .36, w * .36, k / 3), y = hh * .28, t = clamp(p * 1.5 - k * .15, 0, 1);
       arrow(0, -hh * .3 + s + 28, lerp(0, x, t), lerp(-hh * .3 + s + 28, y - 40, t), MCOL(m), .5);
       if (t > .95) { box(g, x - w * .1, y - 34, w * .2, 68, q.correct ? NO.C.ok : NO.C.no, .14); T(m, x, y - 16, {size: 15, w: 800, c: MCOL(m)}); T(`${q.predicted_class} ${(q.confidence * 100).toFixed(0)}% ${q.correct ? '✓' : '✗'}`, x, y + 10, {size: 15, c: q.correct ? NO.C.ok : NO.C.no}); } });
     head(hh, 'saved predictions on the clean image (measured)');
   }},
  {id: 'confusion', kind: 'math', kick: 'Confusion matrix', short: 'Who is confused?', title: 'The confusion matrix',
   what: () => 'For each model Jasmine counts, for every true class (row), how often each class was predicted (column). The diagonal holds the correct answers. The browser rebuilds the matrices from her 100 saved predictions per model and they equal her CSV files.',
   why: () => 'Accuracy is one number; the matrix shows which animals are mixed up. Model A never gets a bird right; A-D most often calls dogs cats (10 of 20).',
   formula: () => 'cell (i, j) = number of test images of true class i predicted as j · each row sums to 20 · trace / 100 = accuracy.',
   nums: () => { const a = cmFor('A', 'clean'), b = cmFor('B1', 'clean'); return [[`${a.reduce((s, r, i) => s + r[i], 0)} / 100`, 'A diagonal'], [`${b.reduce((s, r, i) => s + r[i], 0)} / 100`, 'B1 diagonal'], [`${a[0][0]} / 20`, 'birds A gets right']]; },
   code: () => snip('jasmine', 9, null, 6),
   exam: ['How do you read precision and recall from a confusion matrix?', 'Recall of class k = diagonal cell / its row sum (how many true k were found). Precision of class k = diagonal cell / its column sum (how many predicted k were really k).'],
   assets: () => ({a: cmFor('A', 'clean'), b: cmFor('B1', 'clean')}),
   scene(g, A, p, w, hh) {
     const cs = Math.min(w * .07, hh * .1), draw = (cm, x0, m) => {
       T(m, x0 + cs * 2.5, -hh * .28, {size: 17, w: 800, c: MCOL(m)});
       cm.forEach((row, i) => row.forEach((v, j) => { const t = clamp(p * 1.4 - (i * 5 + j) / 40, 0, 1), val = Math.round(v * t), x = x0 + j * cs, y = -hh * .22 + i * cs;
         g.fillStyle = i === j ? rgba(NO.C.ok, .12 + .7 * val / 20) : rgba(NO.C.no, val ? .1 + .6 * val / 20 : .04); g.fillRect(x + 1, y + 1, cs - 2, cs - 2); T(String(val), x + cs / 2, y + cs / 2, {size: 14, mono: true, c: val ? NO.C.ink : NO.C.muted}); }));
       NO.CLS.forEach((c, k) => { T(c, x0 - 6, -hh * .22 + k * cs + cs / 2, {size: 12, al: 'right', c: NO.C[c]}); T(c.slice(0, 4), x0 + k * cs + cs / 2, -hh * .22 + 5 * cs + 12, {size: 11, c: NO.C[c]}); });
     };
     draw(A.a, -w * .42, 'A'); draw(A.b, w * .08, 'B1');
     T('rows: true class · columns: predicted (from her saved predictions)', 0, hh * .38, {size: 12, c: NO.C.muted});
     head(hh, 'the diagonal = correct answers');
   }},
  {id: 'metrics', kind: 'math', kick: 'Metrics', short: 'Precision · recall · F1', title: 'Precision, recall, F1 and macro-F1',
   what: () => `Per class: precision, recall and F1. Macro-F1 is their plain average over the five classes. Model A: accuracy ${R('A').clean_accuracy}, but macro-F1 only <b>${R('A').clean_macro_f1}</b>, because its bird F1 is 0.`,
   why: () => 'With a balanced test set accuracy is fine as a headline, but it hides a class that completely fails. Macro-F1 weights every class equally, so one failed class pulls it down.',
   formula: () => 'precision = TP / (TP + FP) · recall = TP / (TP + FN) · F1 = 2PR / (P + R) · macro-F1 = (F1<sub>bird</sub> + … + F1<sub>frog</sub>) / 5.',
   nums: () => [[String(R('A').clean_macro_f1), 'A macro-F1'], [String(R('A-D').clean_macro_f1), 'A-D macro-F1'], [String(R('B1').clean_macro_f1), 'B1 macro-F1']],
   code: () => snip('jasmine', 7, 'def metrics', 5),
   exam: ['Model A has accuracy 0.37 but macro-F1 0.32. Why are they different?', 'Accuracy counts all correct answers together. Macro-F1 averages the per-class F1 scores; Model A\'s bird F1 is 0 (it never predicts a bird correctly), which pulls the average down even though other classes are recognized.'],
   assets: () => ({a: prf(cmFor('A', 'clean')), b: prf(cmFor('B1', 'clean'))}),
   scene(g, A, p, w, hh) {
     const draw = (rows, x0, m) => { T(m, x0 + w * .17, -hh * .3, {size: 17, w: 800, c: MCOL(m)});
       rows.forEach((r, k) => { const y = -hh * .2 + k * hh * .1, t = clamp(p * 1.4 - k * .1, 0, 1), bw = w * .26;
         T(r.c, x0 + 46, y, {size: 13, c: NO.C[r.c], al: 'right'}); g.fillStyle = rgba(NO.C.soft, 1); g.fillRect(x0 + 54, y - 8, bw, 16); g.fillStyle = rgba(r.F ? MCOL(m) : NO.C.no, .75); g.fillRect(x0 + 54, y - 8, bw * r.F * t, 16);
         T(`F1 ${r.F.toFixed(2)}`, x0 + 60 + bw, y, {size: 12, mono: true, al: 'left', c: r.F ? NO.C.ink : NO.C.no}); }); };
     draw(A.a, -w * .45, 'A'); draw(A.b, w * .05, 'B1');
     if (p > .95) T(`macro-F1 = mean of the five: A ${R('A').clean_macro_f1} · B1 ${R('B1').clean_macro_f1}`, 0, hh * .32, {size: 15, w: 800});
     head(hh, 'F1 per class, computed from the confusion matrices', NO.C.math);
   }},
  {id: 'wilson', kind: 'math', kick: 'Uncertainty', short: 'Wilson 95%', title: 'How sure are we? The Wilson interval',
   what: () => 'With only 100 test images, every accuracy has an error bar. Jasmine reports a 95% Wilson interval for each model.',
   why: () => 'It shows which differences are real. A (37%) and A-D (36%) cannot be told apart; neither can B0 (80%) and B1 (83%). Scratch vs transfer (37% vs 83%) is far outside the noise.',
   formula: () => 'p̂ = k / n · centre = (p̂ + z²/2n) / (1 + z²/n) · half-width = z·√(p̂(1−p̂)/n + z²/4n²) / (1 + z²/n) · z = 1.96 · with n = 100 the interval is about ±9 points.',
   nums: () => (NO.D.clean_metrics || []).filter(r => r.model === 'A' || r.model === 'B0' || r.model === 'B1').map(r => [r.accuracy_95ci, `${r.model} (${pct(r.accuracy)})`]),
   code: () => snip('jasmine', 7, 'def wilson_interval', 5),
   exam: ['Why use a Wilson interval rather than p ± 1.96·√(p(1−p)/n)?', 'The simple (Wald) interval behaves badly for small n or p near 0 or 1 and can even go outside [0, 1]. The Wilson interval stays inside [0, 1] and has better coverage for n = 100.'],
   scene: accBars('overlapping intervals cannot be told apart')},
  {id: 'blur', kind: 'prep', kick: 'Robustness 1', short: 'Blur', title: 'Robustness: a 3 × 3 Gaussian blur',
   what: () => 'Jasmine builds a blurred copy of every test image: a 3 × 3 Gaussian kernel (σ = 0.8), reflect padding, the same kernel on R, G and B (depthwise convolution). The browser rebuilds the same view and reproduces her A and A-D predictions.',
   why: () => 'Real photos are often slightly out of focus. A model that only works on perfectly sharp images is fragile.',
   formula: () => `kernel = outer(g, g) / sum, g = exp(−d² / 2σ²) for d ∈ {−1, 0, 1} · centre weight ${NO.BLUR_KERNEL[4].toFixed(4)} · accuracy A ${pct(RB('A', 'clean').accuracy)} → ${pct(RB('A', 'blur').accuracy)} · B1 ${pct(RB('B1', 'clean').accuracy)} → ${pct(RB('B1', 'blur').accuracy)}.`,
   nums: () => [[pct(RB('A', 'blur').accuracy), 'A on blur'], [pct(RB('B0', 'blur').accuracy), 'B0 on blur'], [pct(RB('B1', 'blur').accuracy), 'B1 on blur']],
   code: () => snip('jasmine', 12, null, 14),
   exam: ['Why does the blur barely hurt the scratch models?', 'They were trained on CIFAR-10 images upsampled from 32 × 32 to 96 × 96, which are already smooth, and they rely mostly on colour, which a 3 × 3 blur keeps. The pretrained models lose a few points (B1: 83% → 77%) because they use finer texture.'],
   assets: () => { const r = passenger(); return {r, c: NO.rgbCanvas(NO.viewX255(r.i, 'clean'), 96), b: NO.rgbCanvas(NO.viewX255(r.i, 'blur'), 96)}; },
   scene: viewScene('blur')},
  {id: 'grey', kind: 'prep', kick: 'Robustness 2', short: 'Greyscale', title: 'Robustness: greyscale',
   what: () => { const n = TEST().filter(r => (pi('A', 'grayscale', r.id) || {}).predicted_class === 'cat').length; return `The greyscale view keeps brightness only: 0.2989 R + 0.587 G + 0.114 B, copied to all three channels (shape unchanged). Model A then predicts <b>cat</b> for <b>${n} of 100</b> images; the pretrained models still recognize every class.`; },
   why: () => 'It tests whether a model relies on colour. The scratch models learned colour shortcuts (green → frog, brown → deer) from 300 images; without colour they collapse.',
   formula: () => `Y = 0.2989 R + 0.587 G + 0.114 B · accuracy drop: A ${RB('A', 'grayscale').accuracy_drop_pp}, A-D ${RB('A-D', 'grayscale').accuracy_drop_pp}, B0 ${RB('B0', 'grayscale').accuracy_drop_pp}, B1 ${RB('B1', 'grayscale').accuracy_drop_pp} points.`,
   nums: () => [[pct(RB('A', 'grayscale').accuracy), 'A on greyscale'], [pct(RB('B0', 'grayscale').accuracy), 'B0 on greyscale'], [pct(RB('B1', 'grayscale').accuracy), 'B1 on greyscale']],
   code: () => snip('jasmine', 12, 'def grayscale_view', 3),
   exam: ['All four models lose 16–18 points on greyscale. Are they equally robust?', 'No. The points lost are similar, but A falls to 20% (it predicts cat for 99 of 100 images, which is chance level), while B0 and B1 stay at 63% and 65% and still recognize every class. The pretrained models use shape, the scratch models mostly colour.'],
   assets: () => { const r = passenger(); return {r, c: NO.rgbCanvas(NO.viewX255(r.i, 'clean'), 96), b: NO.rgbCanvas(NO.viewX255(r.i, 'grayscale'), 96)}; },
   scene: viewScene('grayscale')},
  {id: 'gradcam', kind: 'conv', kick: 'Explanation', short: 'Grad-CAM', title: 'Grad-CAM: where did the model look?',
   what: () => 'Grad-CAM weights each feature map of the last convolution by how much the predicted class probability depends on it, adds the weighted maps and keeps the positive part. Jasmine uses conv3 (24 × 24 × 64) for A and <code>out_relu</code> (3 × 3 × 1280) for B1. The browser computes A\'s and A-D\'s maps from the real weights.',
   why: () => 'Accuracy says how often a model is right, not why. Grad-CAM shows where its evidence came from: on the animal, or on the background.',
   formula: () => 'α<sub>k</sub> = mean over positions of ∂y<sup>c</sup> / ∂A<sup>k</sup> · map = ReLU(Σ<sub>k</sub> α<sub>k</sub> A<sup>k</sup>) / max · then resized to 96 × 96.',
   nums: () => [['24 × 24', 'A: conv3 map'], ['3 × 3', 'B1: out_relu map'], ['10⁻⁸', 'browser gradient check']],
   note: () => 'B0 and B1 have 2.3 million weights and cannot run in the browser; their maps are in Jasmine\'s figure in the evaluation lab.',
   code: () => snip('jasmine', 19, 'def gradcam_scratch', 17),
   exam: ['What are the limits of Grad-CAM?', 'It shows where the evidence is, not what the model "understood". Its resolution is the last convolution\'s grid: 24 × 24 for A, only 3 × 3 for B1, so B1\'s maps are very coarse. A bright region can also be background the model learned to associate with a class.'],
   assets: () => { const r = passenger(), x = NO.viewX255(r.i, 'clean'), o = {r, c: NO.rgbCanvas(x, 96)};
     ['A', 'A-D'].forEach(m => { const f = NO.forwardView(m, r.i, 'clean'), gc = NO.gradcam(m, f, null); o[m] = {cv: NO.overlayCanvas(x, NO.upsample(gc.cam, 24, 96)), cls: gc.cls, pr: f.probs[gc.cls]}; }); return o; },
   scene(g, A, p, w, hh) {
     const s = Math.min(w * .26, hh * .5), xs = [-w * .33, 0, w * .33], y = -s / 2 - 4;
     img(A.c, xs[0] - s / 2, y, s, true); T(`${A.r.id} · true ${NO.CLS[A.r.label]}`, xs[0], y + s + 16, {size: 13});
     ['A', 'A-D'].forEach((m, k) => { const x = xs[k + 1]; img(A.c, x - s / 2, y, s, true); g.globalAlpha = clamp(p * 1.5 - k * .3, 0, 1); img(A[m].cv, x - s / 2, y, s, true); g.globalAlpha = 1;
       T(`${m} → ${NO.CLS[A[m].cls]} ${(A[m].pr * 100).toFixed(0)}%`, x, y + s + 16, {size: 14, w: 800, c: MCOL(m)}); });
     head(hh, 'Grad-CAM on conv3, computed in the browser · red = strongest evidence');
   }},
  {id: 'latency', kind: 'train', kick: 'Speed', short: 'CPU latency', title: 'How fast on a CPU?',
   what: () => `Each model predicts single images on the CPU: 20 warm-up calls, then 200 timed predictions with <code>time.perf_counter()</code>. Mean: A ${LAT('A').mean_ms} ms, A-D ${LAT('A-D').mean_ms} ms, B0 ${LAT('B0').mean_ms} ms, B1 ${LAT('B1').mean_ms} ms.`,
   why: () => 'Accuracy is not the only cost. On a phone or a cheap CPU, a model that is 15 times slower may be too slow. Batch size 1 measures what one user would wait.',
   formula: () => `B1 / A = ${LAT('B1').mean_ms} / ${LAT('A').mean_ms} ≈ <b>${(LAT('B1').mean_ms / LAT('A').mean_ms).toFixed(1)}×</b> slower (mean) · parameters 2,299,141 / 25,829 ≈ 89×.`,
   nums: () => [[`${(LAT('A').mean_ms || 0).toFixed(1)} ms`, 'Model A per image'], [`${(LAT('B1').mean_ms || 0).toFixed(0)} ms`, 'B1 per image'], [`${(LAT('B1').mean_ms / LAT('A').mean_ms).toFixed(0)}×`, 'B1 slower than A']],
   code: () => snip('jasmine', 22, null, 16),
   exam: ['Why the warm-up calls, and why batch size 1?', 'The first calls include one-time costs (building the graph, allocating memory), so they are not timed. Batch size 1 measures the delay for a single image, which is what an app user experiences.'],
   scene(g, A, p, w, hh, col, now) {
     const mx = Math.max(...M4.map(m => LAT(m).mean_ms || 0)) || 1, x0 = -w * .32, x1 = w * .36, t = NO.reduced() ? 1 : clamp(p * 1.15, 0, 1);
     M4.forEach((m, k) => { const ms = LAT(m).mean_ms || 0, y = lerp(-hh * .2, hh * .2, k / 3), c = MCOL(m), f = clamp(t * mx / ms, 0, 1) * ms / mx;
       T(m, x0 - 14, y, {size: 16, w: 800, c, al: 'right'}); g.fillStyle = rgba(NO.C.soft, 1); g.fillRect(x0, y - 11, x1 - x0, 22); g.fillStyle = rgba(c, .75); g.fillRect(x0, y - 11, (x1 - x0) * f, 22);
       T(t * mx >= ms ? `${ms.toFixed(1)} ms ✓` : `${(t * mx).toFixed(0)} ms…`, x1 + 10, y, {size: 13, mono: true, al: 'left'}); });
     head(hh, 'one image on the CPU, mean of 200 timed runs (measured)');
   }},
  {id: 'verdict', kind: 'eval', kick: 'Recommendation', short: 'B1, with a caveat', title: 'The recommendation: B1',
   what: () => `Jasmine recommends <b>B1</b>: the best clean accuracy (${pct(R('B1').clean_accuracy)}) and macro-F1 (${R('B1').clean_macro_f1}), the best greyscale accuracy (${pct(R('B1').gray_accuracy)}) and the same speed as B0. The scratch models are about 15× faster but get only about a third of the test images right.`,
   why: () => 'A recommendation weighs accuracy, robustness and cost together. When speed matters more than accuracy (a tiny device, thousands of images per second) Model A would be the alternative, but 37% is close to unusable for five classes.',
   fname: 'Honest caveats', formula: () => 'B1 vs B0 is +3 images (intervals overlap) · 100 test images give about ±9 points of uncertainty · latency was measured on one machine.',
   nums: () => [[pct(R('B1').clean_accuracy), 'B1 clean accuracy'], [pct(R('B1').gray_accuracy), 'B1 greyscale'], [`${(LAT('B1').mean_ms || 0).toFixed(0)} ms`, 'B1 per image (CPU)']],
   exam: ['When would you choose Model A instead of B1?', 'Only if speed or memory dominates: A is about 15× faster on a CPU and 89× smaller. For this task its 37% accuracy (and collapse on greyscale) makes B1 the better choice in almost every real use.'],
   scene(g, A, p, w, hh) {
     const x0 = -w * .34, x1 = w * .38, y0 = hh * .26, y1 = -hh * .26, lx = v => Math.log10(v), X = v => lerp(x0, x1, (lx(v) - lx(5)) / (lx(200) - lx(5))), Y = v => lerp(y0, y1, v);
     g.strokeStyle = NO.C.muted; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x0, y0); g.lineTo(x1, y0); g.stroke();
     [5, 10, 20, 50, 100, 200].forEach(v => T(`${v} ms`, X(v), y0 + 14, {size: 11, c: NO.C.muted})); [0, .5, 1].forEach(v => T(pct(v), x0 - 8, Y(v), {size: 11, c: NO.C.muted, al: 'right'}));
     M4.forEach((m, k) => { const t = clamp(p * 1.5 - k * .15, 0, 1); if (!t) return; const x = X(LAT(m).mean_ms || 10), y = Y(R(m).clean_accuracy || 0), c = MCOL(m);
       dot(g, x, y, (m === 'B1' ? 11 : 8) * t, c); T(m, x + (m === 'A-D' ? 16 : m === 'A' ? -16 : 0), y - 20 + (m === 'B0' ? 40 : 0), {size: 14, w: 800, c});
       if (m === 'B1' && t >= 1) { g.strokeStyle = NO.C.ink; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 17, 0, 7); g.stroke(); } });
     T('CPU time per image (log scale) →', (x0 + x1) / 2, y0 + 32, {size: 12, c: NO.C.muted}); T('↑ clean test accuracy', x0 + 8, y1 - 6, {size: 12, c: NO.C.muted, al: 'left'});
     head(hh, 'accuracy vs speed: B1 is the best trade-off here', NO.C.ok);
   }}
];
function viewScene(view) {
  return (g, A, p, w, hh) => {
    const s = Math.min(w * .18, hh * .36), xa = -w * .47, xb = xa + s + 14, y = -s / 2 - hh * .08;
    img(A.c, xa, y, s, true); T('clean', xa + s / 2, y + s + 14, {size: 12});
    img(A.c, xb, y, s, true); g.save(); g.beginPath(); g.rect(xb, y, s * clamp(p * 1.3, 0, 1), s); g.clip(); img(A.b, xb, y, s, true); g.restore();
    T(view === 'blur' ? 'blurred' : 'greyscale', xb + s / 2, y + s + 14, {size: 12, c: NO.C.prep});
    T('both rebuilt in the browser', (xa + xb + s) / 2, y + s + 32, {size: 11, c: NO.C.muted});
    if (view === 'blur') { const K = NO.BLUR_KERNEL, cs = 24, kx = (xa + xb + s) / 2 - cs * 1.5, ky = y + s + 46; K.forEach((v, k) => { g.fillStyle = rgba(NO.C.prep, .15 + v * 2); g.fillRect(kx + (k % 3) * cs, ky + Math.floor(k / 3) * cs, cs - 2, cs - 2); T(v.toFixed(2), kx + (k % 3) * cs + cs / 2 - 1, ky + Math.floor(k / 3) * cs + cs / 2 - 1, {size: 9, mono: true}); }); }
    const bx = w * .1, bw = w * .2;
    M4.forEach((m, k) => { const yy = lerp(-hh * .2, hh * .16, k / 3), c = MCOL(m), a0 = RB(m, 'clean').accuracy || 0, a1 = RB(m, view).accuracy || 0, t = clamp(p * 1.3 - .3, 0, 1), a = lerp(a0, a1, t);
      T(m, bx - 10, yy, {size: 15, w: 800, c, al: 'right'}); g.fillStyle = rgba(NO.C.soft, 1); g.fillRect(bx, yy - 10, bw, 20); g.fillStyle = rgba(c, .75); g.fillRect(bx, yy - 10, bw * a, 20);
      g.strokeStyle = NO.C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(bx + bw * a0, yy - 13); g.lineTo(bx + bw * a0, yy + 13); g.stroke();
      T(`${pct(a0)} → ${pct(a)}`, bx + bw + 10, yy, {size: 13, mono: true, al: 'left'}); });
    T('bar: this view · white line: clean (measured)', bx + bw / 2 + 20, hh * .28, {size: 11, c: NO.C.muted});
    head(hh, view === 'blur' ? '3 × 3 Gaussian, σ = 0.8, reflect padding' : 'Y = 0.2989 R + 0.587 G + 0.114 B, on all 3 channels', NO.C.prep);
  };
}

/* ---------- register ---------- */
NO.JOURNEYS = {
  adham: {stations: ADHAM, lab: () => '#transfer', panel: panelFor('Adham\'s part · transfer learning', () => '#transfer', () => ADHAM), wire: () => {}},
  jasmine: {stations: JAS, lab: () => '#evaluation', panel: panelFor('Jasmine\'s part · evaluation', () => '#evaluation', () => JAS), wire: () => {}}
};
})();
