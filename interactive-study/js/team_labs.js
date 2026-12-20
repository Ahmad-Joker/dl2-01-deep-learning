/* =====================================================================
   Neural Odyssey · Team labs
   Adham's transfer-learning lab (Role B) and Jasmine's evaluation lab
   (Role C). Measured numbers come from their saved files; the blurred and
   greyscale views, Model A / A-D predictions and Grad-CAM are recomputed in
   the browser and checked against Jasmine's saved per-image predictions.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, clamp, rgba, pct} = NO;
const MCOL = m => ({A: NO.C.conv, 'A-D': NO.C.dil, B0: NO.C.train, B1: NO.C.ok}[m] || NO.C.ink);
const MODELS4 = ['A', 'A-D', 'B0', 'B1'], VIEWS = ['clean', 'blur', 'grayscale'], VNAME = {clean: 'clean', blur: 'blur', grayscale: 'greyscale'};
const T = () => NO.T || {};
const img96 = (cv, src, px = 120) => { cv.width = 96; cv.height = 96; cv.style.width = px + 'px'; cv.style.height = px + 'px'; cv.style.imageRendering = 'pixelated'; cv.getContext('2d').drawImage(src, 0, 0); return cv; };
const outText = (cell, nb, re) => { const c = NO.cell(cell, nb); if (!c) return null; const o = (c.outputs || []).filter(x => x.kind === 'text' && (!re || re.test(x.text))); return o.length ? o[o.length - 1].text.replace(/^.*ptx85.*\n/gm, '').trim() : null; };
const nbOut = (cell, nb, re, label) => { const t = outText(cell, nb, re); return t ? `<figure class="code"><figcaption><span class="tag orig">Saved output · ${NO.NBS[nb].name}'s notebook, cell ${cell}</span>${label ? ` <span class="note">${label}</span>` : ''}<a class="jumpnb" href="#notebook/${nb}:${cell}">Open cell</a></figcaption><pre><code>${esc(t)}</code></pre></figure>` : '<p class="missing">This output was not found in the notebook.</p>'; };
const reveal = (q, a) => `<div class="why"><b>Try it.</b> ${q} <button class="btn sm" data-rv>Show answer</button><p hidden class="ok" style="margin:6px 0 0">${a}</p></div>`;
const wireReveal = root => $$('[data-rv]', root).forEach(b => { b.onclick = () => { b.nextElementSibling.hidden = false; b.remove(); }; });

/* =====================================================================
   ADHAM · TRANSFER LEARNING (Role B)
   ===================================================================== */
const HEAD = 41157, TOTAL = 2299141;
let tel, lastN = 20, bnFrozen = true, tSel = null, wcSel = null;
const FR = () => (T().freeze || []).map(r => ({i: r[0], name: r[1], type: r[2], tp: r[5], ntp: r[6], tot: r[5] + r[6]}));
/* trainable parameters of the backbone for "unfreeze the last n layers", the rule of apply_fine_tune_freeze (cell 35) */
function freezeSim(n, bn) {
  const L = FR(), first = L.length - n; let tr = 0;
  const st = L.map(r => { if (r.i < first) return 'frozen'; if (!r.tot) return 'weightless'; if (r.type === 'BatchNormalization') { if (bn) return 'bnfrozen'; tr += r.tot / 2; return 'train'; } tr += r.tot; return 'train'; });
  return {tr, st, L};
}
NO.freezeSim = freezeSim;
function tMount(root) {
  tel = root;
  const tp = NO.D.transfer_params || [], b0 = tp.find(r => r.model === 'B0'), b1 = tp.find(r => r.model === 'B1'), s0 = NO.summary('B0'), s1 = NO.summary('B1'), r0 = NO.result('B0'), r1 = NO.result('B1');
  if (!T().freeze || !b0) { root.innerHTML = '<div class="wrap"><p class="missing">The team data export is missing. Run tools/export_team_data.py.</p></div>'; return; }
  root.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--train)">Learn · Adham's part · Role B</p><h1>Borrowing a brain: transfer learning with MobileNetV2</h1>
  <p class="lede">Your scratch CNNs learned every filter from 300 images. Adham started instead from <b>MobileNetV2</b>, a network already trained on ImageNet (1.28 million photos, 1,000 classes), and taught only a small new head. Every number here comes from Adham's saved files and notebook ${NO.badge('measured')}; the freeze calculator re-does his arithmetic ${NO.badge('data')}.</p>
  <p><a class="btn pri" href="#voyage/adham">Start the guided journey ▶</a> <span class="note">10 steps, press Next to see what happens next</span></p>
  <div class="big"><div><b>${fmt(b0.total_params)}</b><span>parameters in B0 and in B1 (same network)</span></div><div><b>${fmt(b0.trainable_params)}</b><span>trained in B0: the head only (${(b0.trainable_params / b0.total_params * 100).toFixed(2)}%)</span></div><div><b>${fmt(b1.trainable_params)}</b><span>trained in B1: head + last 20 backbone layers</span></div><div><b>${pct(s0.val_accuracy_at_best)} → ${pct(s1.val_accuracy_at_best)}</b><span>validation accuracy B0 → B1</span></div><div><b>${r0 ? pct(r0.clean_accuracy) : '–'} → ${r1 ? pct(r1.clean_accuracy) : '–'}</b><span>test accuracy B0 → B1 (Jasmine)</span></div></div>

  <div class="card"><h2>1 · The two-step plan</h2><div class="grid2"><div>
   <p><b>B0, feature extraction.</b> Load MobileNetV2 without its 1,000-class top (<code>include_top=False</code>), freeze the whole backbone (<code>backbone.trainable = False</code>) and train only a new head: global average pooling → Dense 32 (ReLU) → Dropout 0.2 → Dense 5 (softmax). Adam, learning rate 0.001, 8 epochs.</p>
   <p><b>B1, fine-tuning.</b> Start from the best B0 checkpoint, unfreeze the <b>last 20</b> backbone layers but keep their <b>BatchNormalization</b> layers frozen, recompile with a learning rate <b>100× smaller</b> (0.00001) and train 4 more epochs.</p>
   <p>Both use your locked split, seed 2033, batch 16, the same augmentation and <code>val_loss</code> checkpointing, so the comparison with A and A-D is fair.</p></div>
   <div>${NO.codeBlock(NO.nbLines(23, 'def build_model_b0', 14, 'adham'))}</div></div></div>

  <div class="card"><h2>2 · Same pixels, a different scale</h2><p>MobileNetV2 was trained on inputs in <b>[−1, 1]</b>, so Adham applies its own <code>preprocess_input</code>: <b>x / 127.5 − 1</b>. Your scratch models use x / 255 → [0, 1]. Feeding the wrong scale would silently ruin the pretrained features.</p>
   <div class="row" style="align-items:center;gap:14px;flex-wrap:wrap"><canvas id="tpImg" aria-label="Passenger image at 96 by 96"></canvas><div style="flex:1;min-width:240px"><label class="field">Pixel value (0–255) <b id="tpV"></b><input type="range" class="range" id="tpR" min="0" max="255" value="200"></label><div class="scroll"><table class="t" id="tpT"></table></div><p class="note" id="tpPix"></p></div></div>
   ${NO.codeBlock(NO.nbLines(14, null, 0, 'adham'))}</div>

  <div class="card"><h2>3 · Inside MobileNetV2: what is frozen? ${NO.badge('data')}</h2>
   <p>Each bar is one of the 154 backbone layers (height = number of weights, log scale). Move the slider to unfreeze the last <i>N</i> layers exactly as <code>apply_fine_tune_freeze</code> does. Tap a bar for the layer.</p>
   <div class="row" style="gap:10px;flex-wrap:wrap"><div class="chips" id="tfPre"><button data-n="0">B0: all frozen</button><button data-n="20" aria-pressed="true">B1: last 20</button><button data-n="30">practice: last 30</button><button data-n="154">everything</button></div>
    <label class="field" style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="tfBn" checked> keep BatchNormalization frozen</label></div>
   <label class="field">Unfreeze the last <b id="tfNv"></b> layers<input type="range" class="range" id="tfN" min="0" max="154" value="20"></label>
   <canvas id="tfStrip" style="width:100%;height:150px" aria-label="The 154 MobileNetV2 layers, coloured by freeze state"></canvas>
   <p class="note"><span style="color:var(--train)">■ trainable</span> · <span style="color:var(--eval)">■ BatchNormalization kept frozen</span> · <span style="color:var(--muted)">■ frozen</span> · thin bars: ReLU / Add / padding (no weights)</p>
   <div class="big" id="tfBig"></div><div id="tfInfo" class="note"></div><div id="tfCheck"></div>
   ${reveal('B1 unfreezes 20 layers, yet only 7 of them get trainable weights. Why?', 'The last 20 layers are 7 convolutions with weights, 7 BatchNormalization layers (kept frozen on purpose) and 6 weightless ReLU / Add layers. Only the 7 convolutions (1,194,880 weights) become trainable.')}
   ${reveal('Why keep BatchNormalization frozen during fine-tuning?', 'BN normalizes with a running mean and variance learned on ImageNet. Updating them from 16-image batches of 5 classes would shift every following activation and damage the pretrained features. Frozen BN (and calling the backbone with training=False) keeps them in inference mode.')}
   ${NO.codeBlock(NO.nbLines(35, 'def apply_fine_tune_freeze', 12, 'adham'))}</div>

  <div class="grid2"><div class="card"><h2>4 · Counting the parameters ${NO.badge('formula')}</h2>
   <p><b>Head</b> (the only part trained in B0). MobileNetV2 at 96 × 96 ends in a <b>3 × 3 × 1280</b> map; global average pooling gives 1,280 numbers.</p>
   <div class="scroll"><table class="t"><tr><th class="l">Layer</th><th class="l">Formula</th><th>Parameters</th></tr><tr><td class="l">dense32</td><td class="l">(1280 + 1) × 32</td><td>40,992</td></tr><tr><td class="l">predictions</td><td class="l">(32 + 1) × 5</td><td>165</td></tr><tr class="sum"><td class="l">head</td><td></td><td>41,157</td></tr></table></div>
   <p><b>Backbone layers</b> (convolutions have no bias, BatchNormalization follows):</p>
   <div class="scroll"><table class="t"><tr><th class="l">Layer</th><th class="l">Formula</th><th>Parameters</th></tr><tr><td class="l">block_15_expand (1 × 1)</td><td class="l">160 × 960</td><td>153,600</td></tr><tr><td class="l">block_16_depthwise (3 × 3)</td><td class="l">3 × 3 × 960</td><td>8,640</td></tr><tr><td class="l">block_16_project (1 × 1)</td><td class="l">960 × 320</td><td>307,200</td></tr><tr><td class="l">Conv_1 (1 × 1)</td><td class="l">320 × 1280</td><td>409,600</td></tr><tr><td class="l">Conv_1_bn</td><td class="l">4 × 1280 (γ, β, mean, variance)</td><td>5,120</td></tr></table></div>
   <p class="note">A <b>depthwise</b> convolution has one 3 × 3 filter per channel (K·K·C), far fewer than a normal convolution (K·K·C_in·C_out). MobileNetV2 repeats <i>inverted residual</i> blocks: expand with 1 × 1 → depthwise 3 × 3 → project with 1 × 1, plus a skip connection (Add).</p></div>
   <div class="card"><h2>5 · Training B0, then B1 ${NO.badge('measured')}</h2><canvas id="tfCurve" style="width:100%" aria-label="Validation loss and accuracy of B0 then B1"></canvas>
    <div class="chips" id="tfCk"><button data-k="val_loss" aria-pressed="true">Validation loss</button><button data-k="val_accuracy">Validation accuracy</button></div>
    <p class="note">B1 continues from B0's best epoch (7), so its epochs are drawn after it. Dots = saved checkpoints.</p>
    <div class="scroll"><table class="t"><tr><th class="l"></th><th>B0</th><th>B1</th></tr>${[['learning rate', 'learning_rate', v => v], ['epochs', 'epochs_completed', v => v], ['best epoch', 'best_epoch', v => v], ['best val_loss', 'best_val_loss', v => v], ['val accuracy (best)', 'val_accuracy_at_best', pct], ['train accuracy (best)', 'train_accuracy_at_best', pct], ['training time (GPU)', 'training_time_s', v => v + ' s']].map(([t, k, f]) => `<tr><td class="l">${t}</td><td>${f(s0[k])}</td><td>${f(s1[k])}</td></tr>`).join('')}</table></div>
    <p><b>Reading it.</b> The head learns fast: validation accuracy reaches ${pct(s0.val_accuracy_at_best)} after ${s0.best_epoch} epochs, against ${pct(NO.summary('A').val_accuracy_at_best)} for Model A at its best epoch (${NO.summary('A').best_epoch} of 12). Fine-tuning lowers the validation loss once more (${s0.best_val_loss} → ${s1.best_val_loss}) at its first epoch; later epochs do not improve it, so the epoch-1 checkpoint is kept. With 100 validation images, 2 points of accuracy is 2 images: a small, noisy gain.</p></div></div>

  <div class="card"><h2>6 · Proof that fine-tuning changed only what it should ${NO.badge('measured')}</h2>
   <p>Adham compared every weight of the best B0 and best B1 checkpoints (264 variables). Each dot is one variable: its relative change ‖B1 − B0‖ / ‖B0‖. Frozen variables sit on the zero line. Tap a dot.</p>
   <canvas id="wcCv" style="width:100%;height:230px" aria-label="Relative weight change of every variable from B0 to B1"></canvas><p class="note" id="wcInfo">Tap a dot for its layer.</p>
   <div class="scroll" id="wcTab"></div>
   <div class="grid2" style="margin-top:8px"><div>${nbOut(44, 'adham', /Updates until/, 'expected size of the change')}</div><div>${nbOut(51, 'adham', /B0 correct/, 'validation images per class')}</div></div>
   <p><b>Why so small?</b> One epoch of B1 is 19 updates at η = 0.00001, so each weight can move by roughly 19 × 0.00001 ≈ 0.0002, and the largest measured change is 0.00017. That is the point of a small learning rate: adjust the pretrained features gently instead of overwriting them.</p></div>

  <div class="card"><h2>7 · B0 vs B1 vs your models</h2><div class="scroll" id="tfCmp"></div>
   <p>The pretrained models are more than twice as accurate as the scratch CNNs, because their filters were learned from 1.28 million images. The price: 89× more parameters and about 15× slower on a CPU (Jasmine's latency). Fine-tuning added 3 points of test accuracy (80% → 83%) at the cost of training 30× more weights.</p>
   <a class="btn sm" href="#evaluation">See Jasmine's evaluation of all four →</a></div>

  <div class="card"><h2>8 · Questions Adham may get</h2>
   ${reveal('What would happen with learning rate 0.001 in B1?', 'Updates 100× larger would move the 1.2 million unfrozen pretrained weights far from ImageNet values after a few batches of 300 images: the useful features are destroyed (catastrophic forgetting) and the model overfits.')}
   ${reveal('Why not fine-tune the whole network from the start?', 'The new head is random at first; its large, random gradients would flow back into the pretrained layers and damage them. Train the head first (B0), then unfreeze a few top layers with a small learning rate (B1).')}
   ${reveal('Why the last layers and not the first ones?', 'Early layers detect generic edges and colours, useful for any image. The last layers encode ImageNet-specific combinations, so they are the ones worth adapting to birds, cats, deer, dogs and frogs.')}
   ${reveal('If you unfroze the last 30 layers, how many weights would train?', 'The calculator above gives 1,510,720 backbone + 41,157 head = 1,551,877, exactly the value printed by Adham\'s practice cell 56.')}</div></div>`;
  $('#tpR', tel).oninput = paintPrep;
  $$('#tfPre button', tel).forEach(b => { b.onclick = () => { lastN = +b.dataset.n; $('#tfN', tel).value = lastN; paintFreeze(); }; });
  $('#tfN', tel).oninput = e => { lastN = +e.target.value; paintFreeze(); };
  $('#tfBn', tel).onchange = e => { bnFrozen = e.target.checked; paintFreeze(); };
  $('#tfStrip', tel).onclick = e => { const r = e.target.getBoundingClientRect(), L = FR(); tSel = clamp(Math.floor((e.clientX - r.left) / r.width * L.length), 0, L.length - 1); paintFreeze(); };
  $$('#tfCk button', tel).forEach(b => { b.onclick = () => { $$('#tfCk button', tel).forEach(x => x.setAttribute('aria-pressed', x === b)); tCurve(); }; });
  $('#wcCv', tel).onclick = wcClick;
  wireReveal(tel); wcTable(); tCompare();
  NO.on('sample', () => { if (tel && S.view === 'transfer') paintPrep(); });
}
function paintPrep() {
  const v = +$('#tpR').value; $('#tpV').textContent = v;
  $('#tpT').innerHTML = `<tr><th class="l">Model</th><th class="l">Rule</th><th>value ${v} becomes</th></tr><tr><td class="l" style="color:${MCOL('A')}">A, A-D</td><td class="l">x / 255</td><td>${(v / 255).toFixed(4)}</td></tr><tr><td class="l" style="color:${MCOL('B0')}">B0, B1</td><td class="l">x / 127.5 − 1</td><td>${(v / 127.5 - 1).toFixed(4)}</td></tr>`;
  const x = NO.x255(S.sample); img96($('#tpImg'), NO.rgbCanvas(x, 96), 110);
  const q = (48 * 96 + 48) * 3; $('#tpPix').innerHTML = `Centre pixel of your passenger image: R ${x[q].toFixed(1)}, G ${x[q + 1].toFixed(1)}, B ${x[q + 2].toFixed(1)} → scratch input ${(x[q] / 255).toFixed(3)}, ${(x[q + 1] / 255).toFixed(3)}, ${(x[q + 2] / 255).toFixed(3)} · MobileNetV2 input ${(x[q] / 127.5 - 1).toFixed(3)}, ${(x[q + 1] / 127.5 - 1).toFixed(3)}, ${(x[q + 2] / 127.5 - 1).toFixed(3)}`;
}
function paintFreeze() {
  $('#tfNv').textContent = lastN;
  $$('#tfPre button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.n === lastN && bnFrozen ? 'true' : 'false'));
  const {tr, st, L} = freezeSim(lastN, bnFrozen), cv = $('#tfStrip'), W = cv.clientWidth || 700, H = 150, g = NO.fitCanvas(cv, W, H), bw = W / L.length, mx = Math.log10(Math.max(...L.map(r => r.tot)) + 1);
  const col = {train: NO.C.train, bnfrozen: NO.C.eval, frozen: NO.C.muted, weightless: NO.C.line};
  L.forEach((r, k) => { const hh = r.tot ? 10 + (H - 26) * Math.log10(r.tot + 1) / mx : 5; g.fillStyle = col[st[k]]; g.globalAlpha = st[k] === 'frozen' ? .45 : 1; g.fillRect(k * bw + .5, H - 16 - hh, Math.max(1, bw - 1), hh); });
  g.globalAlpha = 1; g.fillStyle = NO.C.muted; g.font = '11px "JetBrains Mono",monospace'; g.textAlign = 'left'; g.fillText('layer 0 (input)', 2, H - 3); g.textAlign = 'right'; g.fillText('153 (out_relu)', W - 2, H - 3);
  if (lastN > 0 && lastN < L.length) { const x = (L.length - lastN) * bw; g.strokeStyle = NO.C.ink; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x, 4); g.lineTo(x, H - 16); g.stroke(); g.setLineDash([]); }
  if (tSel != null) { g.strokeStyle = NO.C.math; g.lineWidth = 2; g.strokeRect(tSel * bw, 2, bw, H - 18); const r = L[tSel]; $('#tfInfo').innerHTML = `Layer ${r.i}: <b>${esc(r.name)}</b> · ${esc(r.type)} · ${fmt(r.tot)} weights · <b>${{train: 'trainable', bnfrozen: 'BatchNormalization, kept frozen', frozen: 'frozen', weightless: 'no weights'}[st[tSel]]}</b>${r.type === 'BatchNormalization' ? ` (γ, β trainable when unfrozen: ${fmt(r.tot / 2)}; moving mean and variance never trained: ${fmt(r.tot / 2)})` : ''}`; }
  const model = tr + HEAD, cnt = s => st.filter(x => x === s).length;
  $('#tfBig').innerHTML = `<div><b>${fmt(tr)}</b><span>trainable backbone weights</span></div><div><b>${fmt(model)}</b><span>trainable in the model (+ head 41,157)</span></div><div><b>${fmt(TOTAL - model)}</b><span>non-trainable</span></div><div><b>${(model / TOTAL * 100).toFixed(1)}%</b><span>of all weights trained</span></div><div><b>${cnt('train')} · ${cnt('bnfrozen')} · ${cnt('weightless')}</b><span>layers trainable · BN kept frozen · weightless, in the last ${lastN}</span></div>`;
  const known = {0: [0, 'B0, transfer_parameter_counts.csv'], 20: [1194880, 'B1, transfer_parameter_counts.csv'], 30: [1510720, 'practice cell 56 of Adham\'s notebook']}[lastN];
  $('#tfCheck').innerHTML = known && bnFrozen ? `<p class="${known[0] === tr ? 'ok' : 'no'}">${known[0] === tr ? '✓ Matches' : '✗ Differs from'} the measured value ${fmt(known[0])} (${known[1]}).</p>` : `<p class="note">${bnFrozen ? 'Calculated with the rule of apply_fine_tune_freeze; this setting was not trained.' : 'Unfreezing BatchNormalization makes γ and β trainable (half of each BN layer\'s weights). Calculated, not trained.'}</p>`;
}
const B0B1 = () => { const h0 = NO.hist('B0') || [], h1 = NO.hist('B1') || [], s0 = NO.summary('B0'); return {h0, h1, off: s0 ? s0.best_epoch : h0.length}; };
function tCurve() {
  const cv = $('#tfCurve'); if (!cv) return; const key = $('#tfCk [aria-pressed=true]').dataset.k, {h0, h1, off} = B0B1(), W = cv.clientWidth || 500, H = Math.round(W * .52), g = NO.fitCanvas(cv, W, H);
  const pts0 = h0.map(r => [r.epoch, r[key]]), pts1 = h1.map(r => [off + r.epoch, r[key]]), all = [...pts0, ...pts1], E = Math.max(...all.map(p => p[0]));
  let lo = Math.min(...all.map(p => p[1])), hi = Math.max(...all.map(p => p[1])); const pd = (hi - lo) * .15 || .05; lo -= pd; hi += pd;
  const L = 48, R = 12, Tp = 12, B = 32, X = e => L + (e - 1) / (E - 1) * (W - L - R), Y = v => Tp + (1 - (v - lo) / (hi - lo)) * (H - Tp - B);
  g.font = '11.5px "JetBrains Mono",monospace'; g.fillStyle = NO.C.muted; g.strokeStyle = NO.C.line;
  for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; g.globalAlpha = .5; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(W - R, Y(v)); g.stroke(); g.globalAlpha = 1; g.textAlign = 'right'; g.fillText(/acc/.test(key) ? Math.round(v * 100) + '%' : v.toFixed(2), L - 5, Y(v) + 4); }
  g.textAlign = 'center'; for (let e = 1; e <= E; e++) g.fillText(e, X(e), H - 14); g.fillText('epoch (B1 continues from B0 epoch ' + off + ')', (L + W) / 2, H - 1);
  g.fillStyle = rgba(NO.C.ok, .08); g.fillRect(X(off), Tp, X(E) - X(off), H - Tp - B);
  [[pts0, 'B0'], [[[off, h0[off - 1] ? h0[off - 1][key] : null], ...pts1].filter(p => p[1] != null), 'B1']].forEach(([pts, m]) => { g.strokeStyle = MCOL(m); g.lineWidth = 2.5; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke(); });
  const s0 = NO.summary('B0'), s1 = NO.summary('B1');
  [[off, h0[off - 1], 'B0'], [off + s1.best_epoch, h1[s1.best_epoch - 1], 'B1']].forEach(([e, r, m]) => { if (!r) return; g.fillStyle = MCOL(m); g.beginPath(); g.arc(X(e), Y(r[key]), 6, 0, 7); g.fill(); g.strokeStyle = NO.C.bg; g.lineWidth = 2; g.stroke(); });
  g.textAlign = 'left'; g.font = '700 12px "Exo 2",sans-serif'; g.fillStyle = MCOL('B0'); g.fillText('B0 · lr 0.001', L + 6, Tp + 14); g.fillStyle = MCOL('B1'); g.fillText('B1 · lr 0.00001', X(off) + 6, Tp + 14);
}
const WCG = {'frozen conv (earlier layers)': 'muted', 'BatchNormalization (frozen)': 'eval', 'fine-tuned conv (last 20)': 'train', 'head (dense32, predictions)': 'ok'};
let wcPts = [];
function wcDraw() {
  const cv = $('#wcCv'); if (!cv) return; const wc = NO.D.weight_change || [], W = cv.clientWidth || 700, H = 230, g = NO.fitCanvas(cv, W, H);
  const L = 56, R = 10, Tp = 10, B = 26, lo = -6, hi = -1, X = k => L + k / (wc.length - 1) * (W - L - R), Y = v => v > 0 ? Tp + (1 - (Math.log10(v) - lo) / (hi - lo)) * (H - Tp - B - 18) : H - B;
  g.font = '11px "JetBrains Mono",monospace'; g.fillStyle = NO.C.muted; g.strokeStyle = NO.C.line; g.textAlign = 'right';
  for (let e = lo; e <= hi; e++) { g.globalAlpha = .45; g.beginPath(); g.moveTo(L, Y(10 ** e)); g.lineTo(W - R, Y(10 ** e)); g.stroke(); g.globalAlpha = 1; g.fillText('1e' + e, L - 5, Y(10 ** e) + 4); }
  g.fillText('0', L - 5, H - B + 4); g.textAlign = 'center'; g.fillText('variables in network order: Conv1 … Conv_1, then the head', (L + W) / 2, H - 6);
  wcPts = wc.map((r, k) => { const x = X(k), y = Y(r.relative_change || (r.max_abs_change > 0 ? r.max_abs_change : 0)); g.fillStyle = NO.C[WCG[r.group]] || NO.C.ink; g.globalAlpha = r.max_abs_change > 0 ? 1 : .55; g.beginPath(); g.arc(x, y, r.max_abs_change > 0 ? 3.6 : 2.2, 0, 7); g.fill(); return [x, y, k]; });
  g.globalAlpha = 1;
  if (wcSel != null) { const [x, y] = wcPts[wcSel]; g.strokeStyle = NO.C.math; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke(); }
}
function wcClick(e) {
  const r = e.target.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 400;
  wcPts.forEach(([px, py, k]) => { const d = (px - x) ** 2 + (py - y) ** 2; if (d < bd) { bd = d; best = k; } });
  if (best == null) return; wcSel = best; const w = NO.D.weight_change[best]; wcDraw();
  $('#wcInfo').innerHTML = `<b>${esc(w.layer)}</b> · ${esc(w.variable)} ${esc(w.shape)} · ${fmt(w.values)} values · ${esc(w.group)} · relative change <b>${w.relative_change != null ? w.relative_change.toExponential(2) : '— (bias of a zero-norm start)'}</b> · largest |change| ${w.max_abs_change.toExponential(2)} · ${pct(w.fraction_changed, 1)} of values changed`;
}
function wcTable() {
  const wc = NO.D.weight_change || [], groups = [...new Set(wc.map(w => w.group))];
  $('#wcTab').innerHTML = `<table class="t"><tr><th class="l">Group</th><th>variables</th><th>values</th><th>variables changed</th><th>largest relative change</th></tr>${groups.map(gn => { const rs = wc.filter(w => w.group === gn), ch = rs.filter(r => r.max_abs_change > 0).length, mr = Math.max(...rs.map(r => r.relative_change || 0)); return `<tr><td class="l"><span class="cdot" style="background:var(--${WCG[gn] || 'ink'})"></span>${esc(gn)}</td><td>${rs.length}</td><td>${fmt(rs.reduce((a, r) => a + r.values, 0))}</td><td class="${/frozen/i.test(gn) ? (ch ? 'no' : 'ok') : ''}">${ch} / ${rs.length}</td><td>${mr ? mr.toExponential(2) : '0'}</td></tr>`; }).join('')}</table>`;
}
function tCompare() {
  const R = NO.D.results || [], lat = NO.D.latency || [];
  $('#tfCmp').innerHTML = `<table class="t"><tr><th class="l">Model</th><th>trainable</th><th>total</th><th>val acc</th><th>test acc</th><th>test macro-F1</th><th>CPU ms / image</th></tr>${MODELS4.map(m => { const r = R.find(x => x.model === m), l = lat.find(x => x.model === m); return r ? `<tr><td class="l" style="color:${MCOL(m)}">${m}</td><td>${fmt(r.trainable_params)}</td><td>${fmt(r.total_params)}</td><td>${pct(r.val_accuracy_at_best)}</td><td>${pct(r.clean_accuracy)}</td><td>${r.clean_macro_f1.toFixed(3)}</td><td>${l ? l.mean_ms.toFixed(1) : '—'}</td></tr>` : ''; }).join('')}</table>`;
}
NO.views.transfer = {mount: tMount, show() { requestAnimationFrame(() => { paintPrep(); paintFreeze(); tCurve(); wcDraw(); }); }};

/* =====================================================================
   JASMINE · EVALUATION (Role C)
   ===================================================================== */
let eel, em = 'B1', ev = 'clean', eSel = null, eCls = -1, eErr = false, cmCell = null, camCls = -1;
let PIDX = null;
const pi = (m, v, id) => { if (!PIDX) { PIDX = new Map(); (NO.D.per_image || []).forEach(r => PIDX.set(r.model + '|' + r.view + '|' + r.sample_id, r)); } return PIDX.get(m + '|' + v + '|' + id); };
const TEST = () => NO.M.filter(r => r.split === 'test');
const wilson = (k, n, z = 1.96) => { const p = k / n, c = (p + z * z / (2 * n)) / (1 + z * z / n), hw = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / (1 + z * z / n); return [c - hw, c + hw]; };
function cmFor(m, v) {
  const cm = NO.CLS.map(() => [0, 0, 0, 0, 0]);
  TEST().forEach(r => { const p = pi(m, v, r.id); if (p) cm[r.label][NO.CLS.indexOf(p.predicted_class)]++; });
  return cm;
}
function metricsFor(cm) {
  const n = cm.flat().reduce((a, b) => a + b, 0), cor = cm.reduce((a, r, i) => a + r[i], 0);
  const per = NO.CLS.map((c, k) => { const tp = cm[k][k], fp = cm.reduce((a, r, i) => a + (i !== k ? r[k] : 0), 0), fn = cm[k].reduce((a, v, j) => a + (j !== k ? v : 0), 0), P = tp + fp ? tp / (tp + fp) : 0, Rr = tp + fn ? tp / (tp + fn) : 0, F = P + Rr ? 2 * P * Rr / (P + Rr) : 0; return {c, tp, fp, fn, P, R: Rr, F, sup: tp + fn}; });
  const mac = k => per.reduce((a, r) => a + r[k], 0) / per.length;
  return {n, cor, acc: cor / n, per, mP: mac('P'), mR: mac('R'), mF: mac('F'), ci: wilson(cor, n)};
}
function eMount(root) {
  eel = root;
  if (!NO.D.per_image) { root.innerHTML = '<div class="wrap"><p class="missing">Jasmine\'s per-image predictions are missing.</p></div>'; return; }
  const lat = NO.D.latency || [];
  root.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--eval)">Learn · Jasmine's part · Role C</p><h1>Judging four models fairly</h1>
  <p class="lede">Jasmine evaluated A, A-D, B0 and B1 on the same 100 locked test images, under three views, with the same metrics, then explained them with Grad-CAM and timed them on a CPU. Her saved predictions are ${NO.badge('measured')}; for A and A-D the browser recomputes every view, prediction and Grad-CAM from the real weights ${NO.badge('computed')} and checks them against her files.</p>
  <p><a class="btn pri" href="#voyage/jasmine">Start the guided journey ▶</a> <span class="note">11 steps, press Next to see what happens next</span></p>
  <div class="big"><div><b>100</b><span>test images, 20 per class, never used for any decision</span></div><div><b>4 × 3</b><span>models × views (clean, blur, greyscale)</span></div><div><b>1,200</b><span>saved per-image predictions</span></div><div><b>200</b><span>timed single-image predictions per model</span></div></div>

  <div class="card"><h2>1 · Test image explorer</h2>
   <div class="row" style="gap:10px;flex-wrap:wrap"><div class="chips" id="evM">${MODELS4.map(m => `<button data-m="${m}" aria-pressed="${m === em}" style="${m === em ? '' : `color:${MCOL(m)}`}">${m}</button>`).join('')}</div><div class="chips" id="evV">${VIEWS.map(v => `<button data-v="${v}" aria-pressed="${v === ev}">${VNAME[v]}</button>`).join('')}</div></div>
   <div class="row" style="gap:10px;flex-wrap:wrap"><div class="chips" id="evC"><button data-c="-1" aria-pressed="true">all classes</button>${NO.CLS.map((c, i) => `<button data-c="${i}"><span class="cdot" style="background:var(--${c})"></span>${c}</button>`).join('')}</div><label class="field" style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="evErr"> errors only</label></div>
   <p class="note" id="evGridNote"></p><div class="imggrid" id="evGrid" style="margin-top:6px"></div>
   <div id="evDetail" style="margin-top:14px"></div></div>

  <div class="grid2"><div class="card"><h2>2 · Confusion matrix ${NO.badge('data')}</h2><p class="note">Built from Jasmine's 100 saved predictions for <b id="cmTitle"></b>. Rows = true class, columns = prediction. Tap a cell to list its images in the explorer.</p><div id="cmBox"></div><div id="cmCheck"></div></div>
   <div class="card"><h2>3 · The metrics ${NO.badge('formula')}</h2><div class="scroll" id="mtTab"></div>
    <div class="formula"><b>Definitions (Jasmine, section 3)</b><p>accuracy = correct / N · precision<sub>k</sub> = TP / (TP + FP), read down a column · recall<sub>k</sub> = TP / (TP + FN), read along a row · F1<sub>k</sub> = 2PR / (P + R) · macro-F1 = mean of the five F1 values, every class weighted equally.</p></div>
    <div class="formula"><b>95% Wilson interval</b><p>p̂ = k / n, centre = (p̂ + z²/2n) / (1 + z²/n), half-width = z·√(p̂(1−p̂)/n + z²/4n²) / (1 + z²/n), z = 1.96. With n = 100 the interval is about ±9 points: A (37%) and A-D (36%) cannot be told apart.</p></div></div></div>

  <div class="card"><h2>4 · Robustness: blur and greyscale</h2><div class="grid2"><div>
   <p>Two deterministic views of the same 96 × 96 test images: a <b>3 × 3 Gaussian blur</b> (σ = 0.8, reflect padding, same kernel on R, G and B) and <b>greyscale</b> (0.2989 R + 0.587 G + 0.114 B, copied to all three channels, so the input shape is unchanged).</p>
   <div class="scroll"><table class="t" id="rbK"></table></div><div class="scroll" id="rbTab" style="margin-top:8px"></div></div>
   <div><p><b>Recall per class under each view</b> ${NO.badge('measured')}</p><div class="scroll" id="rbRecall"></div>
   <p>The scratch models lean on colour: on greyscale both predict <i>cat</i> for almost every image (Model A: 99 of 100), so cat recall becomes 100% and every other class 0%. The pretrained models lose 17–18 points too, but still recognize every class (recall 45–95%).</p></div></div>
   <p><button class="btn pri" id="rbRun">Recompute A and A-D on all 600 view images (about 30 s)</button></p><div id="rbVer"></div>
   ${NO.codeBlock(NO.nbLines(12, 'def gaussian_kernel_3x3', 0, 'jasmine'))}</div>

  <div class="card"><h2>5 · Grad-CAM: where did the model look? ${NO.badge('computed')}</h2><div class="grid2"><div>
   <p>Grad-CAM weights each feature map of the last convolution by how much the class score depends on it:</p>
   <div class="formula"><b>Grad-CAM (Selvaraju et al., 2017)</b><p>α<sub>k</sub> = mean over positions of ∂y<sup>c</sup> / ∂A<sup>k</sup> · map = ReLU(Σ<sub>k</sub> α<sub>k</sub> A<sup>k</sup>), divided by its maximum, then resized to 96 × 96. Jasmine uses conv3 (24 × 24 × 64) for A and <code>out_relu</code> (3 × 3 × 1280) for B1; y<sup>c</sup> is the softmax probability of the predicted class.</p></div>
   <p>For Model A the browser computes this exactly from the real weights (the gradient is worked out by hand through the dense layers, global average pooling and max pooling). A numerical check against finite differences agrees to about 10<sup>−8</sup>. Pick an image in the explorer above to see its maps; you can also ask "why <i>cat</i>?" for any class.</p>
   <p class="note"><b>Limits.</b> Grad-CAM shows <i>where</i> the evidence was, not <i>why</i>. A's map is only 24 × 24, B1's only 3 × 3, so B1's heat maps are very coarse after resizing.</p></div>
   <div>${NO.D.figures && NO.D.figures.gradcam_A_vs_B1 ? `<img alt="Jasmine's Grad-CAM figure for A and B1" src="data:image/webp;base64,${NO.D.figures.gradcam_A_vs_B1}" style="width:100%;border-radius:10px;background:#fff"><p class="note">Jasmine's figure (A on conv3, B1 on out_relu) ${NO.badge('measured')}</p>` : ''}</div></div>
   ${NO.codeBlock(NO.nbLines(19, 'def gradcam_scratch', 17, 'jasmine'))}</div>

  <div class="grid2"><div class="card"><h2>6 · CPU latency ${NO.badge('measured')}</h2><div class="bars">${lat.map(r => `<div class="bar"><span style="color:${MCOL(r.model)}">${r.model}</span><div class="tr"><i style="width:${r.mean_ms / Math.max(...lat.map(x => x.mean_ms)) * 100}%;background:${MCOL(r.model)}"></i></div><b>${r.mean_ms.toFixed(1)} ms</b></div>`).join('')}</div>
    <p><b>Protocol.</b> CPU only, batch size 1, preprocessing excluded, 20 warm-up calls, then 200 timed predictions (every test image twice) with <code>time.perf_counter()</code>; mean, median and standard deviation reported. Same machine and session for all four.</p>
    <p><button class="btn" id="ltRun">Time Model A in this browser</button></p><div id="ltOut" class="note"></div></div>
   <div class="card"><h2>7 · Most frequent confusions ${NO.badge('data')}</h2><div id="cfPairs"></div><p class="note">Top 3 off-diagonal cells per model, as in Jasmine's section 9, for the selected view.</p></div></div>

  <div class="card"><h2>8 · Questions Jasmine may get</h2>
   ${reveal('Why report macro-F1 and not only accuracy?', 'Accuracy hides which classes fail. Model A has 0% recall on birds; macro-F1 averages the five F1 scores, so one failed class pulls it down (A: accuracy 0.37 but macro-F1 0.32).')}
   ${reveal('Is B1 (83%) really better than B0 (80%)?', 'The difference is 3 test images. The 95% Wilson intervals overlap widely, so this test set cannot prove it. It is consistent with the lower validation loss, but not significant.')}
   ${reveal('Why do the scratch models collapse on greyscale?', 'They learned colour cues (green for frogs, brown for deer…) because 300 images were not enough to learn shapes. Without colour, Model A predicts cat for almost everything.')}
   ${reveal('Why time with batch size 1 and exclude preprocessing?', 'It measures what a single user would wait for one image, with only the model\'s computation. Warm-up calls remove one-time graph-building costs.')}</div></div>`;
  $$('#evM button', eel).forEach(b => { b.onclick = () => { em = b.dataset.m; cmCell = null; $$('#evM button', eel).forEach(x => { const on = x === b; x.setAttribute('aria-pressed', on); x.style.color = on ? '' : MCOL(x.dataset.m); }); ePaint(); }; });
  $$('#evV button', eel).forEach(b => { b.onclick = () => { ev = b.dataset.v; cmCell = null; $$('#evV button', eel).forEach(x => x.setAttribute('aria-pressed', x === b)); ePaint(); }; });
  $$('#evC button', eel).forEach(b => { b.onclick = () => { eCls = +b.dataset.c; cmCell = null; $$('#evC button', eel).forEach(x => x.setAttribute('aria-pressed', x === b)); eGrid(); }; });
  $('#evErr', eel).onchange = e => { eErr = e.target.checked; cmCell = null; eGrid(); };
  $('#rbRun', eel).onclick = rbVerify; $('#ltRun', eel).onclick = ltRun;
  wireReveal(eel); rbStatic();
}
function ePaint() { eGrid(); cmPaint(); pairs(); if (eSel != null) eDetail(); }
function eGrid() {
  const list = TEST().filter(r => (eCls < 0 || r.label === eCls) && (!eErr || !pi(em, ev, r.id).correct) && (!cmCell || (r.label === cmCell[0] && pi(em, ev, r.id).predicted_class === NO.CLS[cmCell[1]])));
  $('#evGridNote').innerHTML = `${list.length} image${list.length === 1 ? '' : 's'} · border: <span class="ok">green = ${em} correct</span>, <span class="no">red = wrong</span> on the ${VNAME[ev]} view${cmCell ? ` · showing true <b>${NO.CLS[cmCell[0]]}</b> predicted <b>${NO.CLS[cmCell[1]]}</b> <button class="btn sm" id="cmClear">show all</button>` : ''}`;
  if ($('#cmClear')) $('#cmClear').onclick = () => { cmCell = null; eGrid(); cmPaint(); };
  $('#evGrid').innerHTML = list.map(r => { const p = pi(em, ev, r.id); return `<button data-i="${r.i}" aria-pressed="${r.i === eSel}" style="border-color:${p.correct ? NO.C.ok : NO.C.no}" title="${r.id} · true ${NO.CLS[r.label]} · ${em}: ${p.predicted_class}" aria-label="${r.id}, true ${NO.CLS[r.label]}, ${em} predicts ${p.predicted_class}"></button>`; }).join('');
  $$('#evGrid button').forEach(b => { const c = NO.newCanvas(32); c.getContext('2d').drawImage(NO.thumb(+b.dataset.i), 0, 0); b.appendChild(c); b.onclick = () => { eSel = +b.dataset.i; camCls = -1; $$('#evGrid button').forEach(x => x.setAttribute('aria-pressed', x === b)); eDetail(); $('#evDetail').scrollIntoView({block: 'nearest', behavior: NO.reduced() ? 'auto' : 'smooth'}); }; });
}
function eDetail() {
  const r = NO.M[eSel], box = $('#evDetail'); if (!r) return;
  const gex = (NO.D.gradcam_examples || []).filter(x => x.sample_id === r.id);
  box.innerHTML = `<div class="grid2"><div><h3 style="margin:0 0 6px">${r.id} · true class <span class="cdot" style="background:var(--${NO.CLS[r.label]})"></span>${NO.CLS[r.label]}</h3>
    <div class="row" style="gap:8px;flex-wrap:wrap">${VIEWS.map(v => `<figure style="margin:0;text-align:center"><canvas data-v="${v}" aria-label="${VNAME[v]} view"></canvas><figcaption class="note">${VNAME[v]}</figcaption></figure>`).join('')}</div>
    <div class="scroll"><table class="t"><tr><th class="l">Model</th>${VIEWS.map(v => `<th>${VNAME[v]}</th>`).join('')}</tr>${MODELS4.map(m => `<tr><td class="l" style="color:${MCOL(m)}">${m}</td>${VIEWS.map(v => { const p = pi(m, v, r.id); return `<td class="${p.correct ? 'ok' : 'no'}">${p.predicted_class} ${(p.confidence * 100).toFixed(0)}%</td>`; }).join('')}</tr>`).join('')}</table></div>
    <p class="note">Predicted class and its probability from Jasmine's per_image_predictions.csv ${NO.badge('measured')}. <span id="evLive"></span></p></div>
   <div><h3 style="margin:0 0 6px">Grad-CAM on the ${VNAME[ev]} view ${NO.badge('computed')}</h3><div class="chips" id="gcC"><button data-c="-1" aria-pressed="${camCls < 0}">predicted class</button>${NO.CLS.map((c, i) => `<button data-c="${i}" aria-pressed="${camCls === i}">why ${c}?</button>`).join('')}</div>
    <div class="row" style="gap:10px;flex-wrap:wrap" id="gcBox"></div>
    ${gex.length ? `<p class="note">Jasmine chose this image for her Grad-CAM figure (${esc(gex[0].selection)}): ${gex.map(g => `${g.model} → ${g.predicted} ${(g.confidence * 100).toFixed(1)}%`).join(' · ')} ${NO.badge('measured')}</p>` : ''}
    <p class="note">B0 and B1 cannot run in the browser (2.3 million weights), so their Grad-CAM appears only in Jasmine's figure below.</p></div></div>`;
  $$('canvas[data-v]', box).forEach(cv => img96(cv, NO.rgbCanvas(NO.viewX255(eSel, cv.dataset.v), 96), 104));
  $$('#gcC button', box).forEach(b => { b.onclick = () => { camCls = +b.dataset.c; $$('#gcC button', box).forEach(x => x.setAttribute('aria-pressed', x === b)); paintCam(); }; });
  const live = ['A', 'A-D'].map(m => { const f = NO.forwardView(m, eSel, ev), k = f.probs.indexOf(Math.max(...f.probs)), p = pi(m, ev, r.id); return `${m} in the browser: ${NO.CLS[k]} ${(f.probs[k] * 100).toFixed(2)}% <span class="${NO.CLS[k] === p.predicted_class && Math.abs(f.probs[k] - p.confidence) < 6e-5 ? 'ok' : 'no'}">${NO.CLS[k] === p.predicted_class ? '✓' : '✗'}</span>`; });
  $('#evLive').innerHTML = `Recomputed on the ${VNAME[ev]} view: ${live.join(' · ')}`;
  paintCam();
}
function paintCam() {
  const box = $('#gcBox'); if (!box) return; box.innerHTML = '';
  ['A', 'A-D'].forEach(m => {
    const f = NO.forwardView(m, eSel, ev), gc = NO.gradcam(m, f, camCls < 0 ? null : camCls), up = NO.upsample(gc.cam, 24, 96), cv = NO.newCanvas(96);
    img96(cv, NO.overlayCanvas(NO.viewX255(eSel, ev), up), 150); cv.setAttribute('aria-label', `Grad-CAM of ${m} for class ${NO.CLS[gc.cls]}`);
    const fig = h('figure', {style: 'margin:0;text-align:center'}); fig.appendChild(cv);
    const top = gc.alpha.map((a, k) => [a, k]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
    fig.appendChild(h('figcaption', {class: 'note'}, `<b style="color:${MCOL(m)}">${m}</b> · ${NO.CLS[gc.cls]} ${(f.probs[gc.cls] * 100).toFixed(1)}%<br>strongest maps: ${top.map(k => '#' + k).join(', ')}`));
    box.appendChild(fig);
  });
}
function cmPaint() {
  const cm = cmFor(em, ev), mt = metricsFor(cm), mx = 20;
  $('#cmTitle').textContent = `${em}, ${VNAME[ev]} view`;
  $('#cmBox').innerHTML = `<div class="scroll"><table class="t cm" style="width:auto"><tr><th class="l">true ↓ / predicted →</th>${NO.CLS.map(c => `<th>${c}</th>`).join('')}<th>recall</th></tr>${cm.map((row, i) => `<tr><td class="l"><span class="cdot" style="background:var(--${NO.CLS[i]})"></span>${NO.CLS[i]}</td>${row.map((v, j) => `<td><button class="cmc" data-t="${i}" data-p="${j}" ${v ? '' : 'disabled'} aria-label="true ${NO.CLS[i]}, predicted ${NO.CLS[j]}: ${v}" style="background:${rgba(i === j ? NO.C.ok : NO.C.no, .08 + .8 * v / mx)};${cmCell && cmCell[0] === i && cmCell[1] === j ? `outline:3px solid ${NO.C.ink}` : ''}">${v}</button></td>`).join('')}<td>${pct(mt.per[i].R)}</td></tr>`).join('')}<tr><td class="l">precision</td>${mt.per.map(p => `<td>${pct(p.P)}</td>`).join('')}<td></td></tr></table></div>`;
  $$('#cmBox .cmc').forEach(b => { b.onclick = () => { cmCell = [+b.dataset.t, +b.dataset.p]; eCls = -1; eErr = false; $('#evErr').checked = false; $$('#evC button').forEach(x => x.setAttribute('aria-pressed', x.dataset.c === '-1')); cmPaint(); eGrid(); $('#evGrid').scrollIntoView({block: 'nearest', behavior: NO.reduced() ? 'auto' : 'smooth'}); }; });
  const meas = ev === 'clean' ? (NO.D.clean_metrics || []).find(x => x.model === em) : (NO.D.robustness || []).find(x => x.model === em && x.view === ev);
  const fileCm = ev === 'clean' && NO.D.confusion ? NO.D.confusion[em] : null, same = fileCm ? JSON.stringify(fileCm) === JSON.stringify(cm) : null;
  $('#cmCheck').innerHTML = meas ? `<p class="${Math.abs(meas.accuracy - mt.acc) < 1e-9 && Math.abs(meas.macro_f1 - mt.mF) < 6e-5 ? 'ok' : 'no'}">Accuracy ${pct(mt.acc)} and macro-F1 ${mt.mF.toFixed(4)} recomputed here = Jasmine's ${ev === 'clean' ? 'clean_metrics.csv' : 'robustness_results.csv'} (${pct(meas.accuracy)}, ${meas.macro_f1.toFixed(4)})${same != null ? ` · matrix ${same ? '=' : '≠'} confusion_matrix_${em}.csv` : ''}.</p>` : '';
  $('#mtTab').innerHTML = `<table class="t"><tr><th class="l">Class</th><th>TP</th><th>FP</th><th>FN</th><th>precision</th><th>recall</th><th>F1</th></tr>${mt.per.map(p => `<tr><td class="l"><span class="cdot" style="background:var(--${p.c})"></span>${p.c}</td><td>${p.tp}</td><td>${p.fp}</td><td>${p.fn}</td><td>${p.P.toFixed(3)}</td><td>${p.R.toFixed(3)}</td><td>${p.F.toFixed(3)}</td></tr>`).join('')}<tr class="sum"><td class="l">macro</td><td></td><td></td><td></td><td>${mt.mP.toFixed(4)}</td><td>${mt.mR.toFixed(4)}</td><td>${mt.mF.toFixed(4)}</td></tr></table>
   <p>Accuracy <b>${mt.cor} / ${mt.n} = ${pct(mt.acc)}</b>, 95% Wilson interval <b>[${mt.ci[0].toFixed(2)}, ${mt.ci[1].toFixed(2)}]</b>${ev === 'clean' && meas && meas.accuracy_95ci ? ` (Jasmine: ${esc(meas.accuracy_95ci)})` : ''}.</p>`;
}
function pairs() {
  $('#cfPairs').innerHTML = `<div class="scroll"><table class="t"><tr><th class="l">Model</th><th class="l">true → predicted</th><th>images</th></tr>${MODELS4.map(m => { const cm = cmFor(m, ev), L = []; cm.forEach((r, i) => r.forEach((v, j) => { if (i !== j && v) L.push([v, i, j]); })); L.sort((a, b) => b[0] - a[0]); return L.slice(0, 3).map(([v, i, j], k) => `<tr><td class="l" style="color:${MCOL(m)}">${k ? '' : m}</td><td class="l">${NO.CLS[i]} → ${NO.CLS[j]}</td><td>${v}</td></tr>`).join(''); }).join('')}</table></div>`;
}
function rbStatic() {
  const K = NO.BLUR_KERNEL; $('#rbK').innerHTML = `<tr><th class="l" colspan="3">blur kernel (sum = ${K.reduce((a, b) => a + b, 0).toFixed(3)})</th></tr>${[0, 1, 2].map(r => `<tr>${[0, 1, 2].map(c => `<td>${K[r * 3 + c].toFixed(4)}</td>`).join('')}</tr>`).join('')}`;
  const rob = NO.D.robustness || [];
  $('#rbTab').innerHTML = `<table class="t"><tr><th class="l">Model</th><th>clean</th><th>blur</th><th>greyscale</th><th>drop, grey (pp)</th></tr>${MODELS4.map(m => { const g = v => rob.find(r => r.model === m && r.view === v); return g('clean') ? `<tr><td class="l" style="color:${MCOL(m)}">${m}</td><td>${pct(g('clean').accuracy)}</td><td>${pct(g('blur').accuracy)}</td><td>${pct(g('grayscale').accuracy)}</td><td>${g('grayscale').accuracy_drop_pp}</td></tr>` : ''; }).join('')}</table>`;
  const rv = T().recall_by_view || [];
  $('#rbRecall').innerHTML = `<table class="t"><tr><th class="l">Model · view</th>${NO.CLS.map(c => `<th>${c}</th>`).join('')}</tr>${rv.map(r => `<tr><td class="l"><span style="color:${MCOL(r.model)}">${r.model}</span> · ${VNAME[r.view]}</td>${NO.CLS.map(c => `<td style="background:${rgba(NO.C.ok, .05 + .55 * r[c])}">${pct(r[c])}</td>`).join('')}</tr>`).join('')}</table>`;
}
async function rbVerify() {
  const btn = $('#rbRun'), box = $('#rbVer'); btn.disabled = true; const test = TEST(), res = {}; let done = 0;
  for (const m of ['A', 'A-D']) for (const v of VIEWS) {
    const k = m + '|' + v; res[k] = {agree: 0, mx: 0};
    for (const r of test) { const f = NO.forwardView(m, r.i, v), a = f.probs.indexOf(Math.max(...f.probs)), p = pi(m, v, r.id); if (NO.CLS[a] === p.predicted_class) res[k].agree++; res[k].mx = Math.max(res[k].mx, Math.abs(f.probs[a] - p.confidence)); if (++done % 10 === 0) { box.innerHTML = `<div class="meter"><i style="width:${done / 6}%"></i></div><p class="note">${done} / 600</p>`; await new Promise(z => setTimeout(z, 0)); } }
  }
  const all = Object.values(res).reduce((a, r) => a + r.agree, 0);
  box.innerHTML = `<div class="scroll"><table class="t"><tr><th class="l">Model · view</th><th>same prediction as Jasmine</th><th>largest probability difference</th></tr>${Object.entries(res).map(([k, r]) => `<tr><td class="l">${k.replace('|', ' · ').replace('grayscale', 'greyscale')}</td><td class="${r.agree === 100 ? 'ok' : 'no'}">${r.agree} / 100</td><td>${r.mx.toExponential(1)}</td></tr>`).join('')}</table></div>
   <p class="${all === 600 ? 'ok' : 'no'}">${all} / 600 predictions agree. The probabilities differ only by the 4-decimal rounding of her CSV (≤ 0.00005), so the browser rebuilds her blur and greyscale views exactly.</p>`;
  btn.disabled = false; btn.textContent = 'Run again';
}
async function ltRun() {
  const out = $('#ltOut'), test = TEST(); out.textContent = 'Timing…'; await new Promise(z => setTimeout(z, 30));
  const xs = test.map(r => NO.x01(r.i)); for (let k = 0; k < 5; k++) NO.forwardX('A', xs[k]);
  const ts = []; for (const x of xs) { const t0 = performance.now(); NO.forwardX('A', x); ts.push(performance.now() - t0); }
  ts.sort((a, b) => a - b); const mean = ts.reduce((a, b) => a + b, 0) / ts.length;
  out.innerHTML = `This browser: Model A in plain JavaScript, mean <b>${mean.toFixed(1)} ms</b>, median ${ts[50].toFixed(1)} ms over 100 images ${NO.badge('computed')}. Not comparable with Jasmine's numbers: a different machine, and plain JavaScript instead of optimized TensorFlow.`;
}
NO.views.evaluation = {mount: eMount, show(arg) { if (arg) { const r = NO.byId(arg) || NO.M[+arg]; if (r && r.split === 'test') eSel = r.i; } if (eSel == null) eSel = TEST()[0].i; requestAnimationFrame(() => ePaint()); }};
})();
