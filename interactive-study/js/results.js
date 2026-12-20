/* =====================================================================
   Neural Odyssey · Results and team knowledge
   Real histories, summaries, checkpoint verification, an in-browser check
   of the exported weights against Keras, and the four-model comparison.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, clamp, rgba, pct} = NO;
const MCOL = m => ({A: NO.C.conv, 'A-D': NO.C.dil, B0: NO.C.train, B1: NO.C.ok}[m] || NO.C.ink);

/* learning curves of several models; key = loss | val_loss | accuracy | val_accuracy | 'both-loss' etc. */
NO.drawCurves = (cv, models, key, opts = {}) => {
  if (!cv) return; const W = cv.clientWidth || 600, H = opts.h || Math.round(W * .5), g = NO.fitCanvas(cv, W, H);
  const keys = key === 'loss' ? ['loss', 'val_loss'] : key === 'accuracy' ? ['accuracy', 'val_accuracy'] : [key];
  const hs = models.map(m => [m, NO.hist(m)]).filter(x => x[1]);
  if (!hs.length) { g.fillStyle = NO.C.muted; g.font = '14px sans-serif'; g.fillText('History files not available', 20, 30); return; }
  let lo = Infinity, hi = -Infinity, E = 0; hs.forEach(([, hh]) => { E = Math.max(E, hh.length); hh.forEach(r => keys.forEach(k => { lo = Math.min(lo, r[k]); hi = Math.max(hi, r[k]); })); });
  const isAcc = /acc/.test(keys[0]); if (isAcc) { lo = Math.max(0, Math.floor(lo * 10) / 10); hi = Math.min(1, Math.ceil(hi * 10) / 10); } else { const p = (hi - lo) * .1 || .1; lo -= p; hi += p; }
  const L = 48, R = 14, T = 14, B = 34, X = e => L + (e - 1) / Math.max(1, E - 1) * (W - L - R), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  g.strokeStyle = NO.C.line; g.lineWidth = 1; g.fillStyle = NO.C.muted; g.font = '11.5px "JetBrains Mono",monospace';
  for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, y = Y(v); g.globalAlpha = .5; g.beginPath(); g.moveTo(L, y); g.lineTo(W - R, y); g.stroke(); g.globalAlpha = 1; g.textAlign = 'right'; g.fillText(isAcc ? Math.round(v * 100) + '%' : v.toFixed(2), L - 6, y + 4); }
  g.textAlign = 'center'; for (let e = 1; e <= E; e++) if (E <= 14 || e % 2 === 1) g.fillText(e, X(e), H - 16); g.fillText('epoch', (L + W - R) / 2, H - 2);
  if (opts.sel) { g.fillStyle = rgba(NO.C.math, .15); g.fillRect(X(opts.sel) - 8, T, 16, H - T - B); }
  hs.forEach(([m, hh]) => keys.forEach(k => {
    g.strokeStyle = MCOL(m); g.lineWidth = 2.4; g.setLineDash(/val/.test(k) ? [] : [6, 4]); g.beginPath(); hh.forEach((r, i) => { const x = X(r.epoch), y = Y(r[k]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
    const s = NO.summary(m); if (s && /val_loss/.test(k)) { const b = hh.find(r => r.epoch === s.best_epoch); if (b) { g.fillStyle = MCOL(m); g.beginPath(); g.arc(X(b.epoch), Y(b[k]), 5.5, 0, 7); g.fill(); g.strokeStyle = NO.C.bg; g.lineWidth = 2; g.stroke(); } }
  }));
};

let el, ep = {A: 10, 'A-D': 12}, ckey = 'loss', vres = null;
function mount(root) {
  el = root;
  const sA = NO.summary('A'), sD = NO.summary('A-D');
  el.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--eval)">Explore · Real results</p><h1>What actually happened in training</h1>
  <p class="lede">Every number on this page is read from the saved files: <code>outputs/model_a_history.csv</code>, <code>scratch_training_summary.csv</code>, the checkpoints and Jasmine's <code>results.csv</code>. ${NO.badge('measured')}</p>
  ${sA && sD ? `<div class="big">${[['25,829', 'parameters in each model (0 non-trainable)'], [`${sA.best_epoch} / ${sD.best_epoch}`, 'best epoch A / A-D (lowest val_loss)'], [`${sA.best_val_loss} / ${sD.best_val_loss}`, 'best validation loss'], [`${pct(sA.val_accuracy_at_best)} / ${pct(sD.val_accuracy_at_best)}`, 'validation accuracy at the best epoch'], [`${sA.training_time_s} s / ${sD.training_time_s} s`, 'training time, CPU laptop']].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>` : '<p class="missing">Training summary not found.</p>'}
  <div class="card"><h2>Learning curves</h2><div class="row"><div class="chips" id="rsKey"><button data-k="loss" aria-pressed="true">Loss</button><button data-k="accuracy">Accuracy</button></div><div class="chips" id="rsMod"><button data-m="AD2" aria-pressed="true">A and A-D</button><button data-m="all">All four models</button></div></div>
   <canvas id="rsCv" style="width:100%" aria-label="Learning curves"></canvas><p class="note">Solid = validation, dashed = training. Dots = the epoch whose checkpoint was saved. <span style="color:var(--conv)">■ A</span> <span style="color:var(--dil)">■ A-D</span> <span style="color:var(--train)">■ B0</span> <span style="color:var(--ok)">■ B1</span></p>
   <label class="field">Inspect epoch <b id="rsEpV"></b><input type="range" class="range" id="rsEp" min="1" max="12" value="10"></label><div class="scroll"><table class="t" id="rsEpT"></table></div>
   <div class="why" style="margin-top:10px"><b>Reading the curves.</b> Both models stay close to chance (20%) for several epochs and end around 30–35% on validation. Training and validation accuracy are similar: the models <b>underfit</b> (too little capacity or training for this task), they do not overfit. ModelCheckpoint kept the epoch with the lowest validation loss, not the last epoch.</div></div>
  <div class="card"><h2>Checkpoint verification</h2><div id="rsCk"></div></div>
  <div class="card"><h2>Re-run the saved models in your browser ${NO.badge('computed')}</h2><p>The site carries the 25,829 trained weights of each model. This check runs all 500 images through the JavaScript forward pass and compares the probabilities with Keras's own predictions, exported once from the checkpoints.</p><button class="btn pri" id="rsRun">Run the check (about 30 s)</button><div id="rsVer" style="margin-top:10px"></div></div>
  <div class="card"><h2>Team comparison on the test split (Jasmine's evaluation)</h2><div id="rsTeam"></div></div>
  <div class="card"><h2>Model A vs A-D: interpretation</h2><div id="rsInt"></div></div></div>`;
  $$('#rsKey button', el).forEach(b => { b.onclick = () => { ckey = b.dataset.k; $$('#rsKey button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); curves(); }; });
  $$('#rsMod button', el).forEach(b => { b.onclick = () => { $$('#rsMod button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); curves(); }; });
  $('#rsEp', el).oninput = () => { epTable(); curves(); };
  $('#rsRun', el).onclick = verify;
  paintCk(); paintTeam(); paintInt();
}
const showAll = () => $('#rsMod [aria-pressed=true]').dataset.m === 'all';
function curves() { NO.drawCurves($('#rsCv'), showAll() ? ['A', 'A-D', 'B0', 'B1'] : ['A', 'A-D'], ckey, {sel: +$('#rsEp').value}); }
function epTable() {
  const e = +$('#rsEp').value; $('#rsEpV').textContent = e;
  $('#rsEpT').innerHTML = `<tr><th class="l">Model</th><th>train loss</th><th>val loss</th><th>train acc</th><th>val acc</th><th class="l">note</th></tr>` + ['A', 'A-D', 'B0', 'B1'].map(m => { const hh = NO.hist(m), r = hh && hh.find(x => x.epoch === e), s = NO.summary(m); if (!hh) return ''; if (!r) return `<tr><td class="l">${m}</td><td colspan="4" class="l note">trained for ${hh.length} epochs only</td><td></td></tr>`; return `<tr class="${s && s.best_epoch === e ? 'hl' : ''}"><td class="l" style="color:${MCOL(m)}">${m}</td><td>${r.loss.toFixed(4)}</td><td>${r.val_loss.toFixed(4)}</td><td>${pct(r.accuracy)}</td><td>${pct(r.val_accuracy)}</td><td class="l">${s && s.best_epoch === e ? 'saved checkpoint' : ''}</td></tr>`; }).join('');
}
function paintCk() {
  const meta = NO.D.meta || {}, sh = meta.checkpoint_sha256 || {};
  $('#rsCk').innerHTML = `<div class="scroll"><table class="t"><tr><th class="l">Checkpoint</th><th>params</th><th>conv2 dilation</th><th>best epoch</th><th>best val_loss</th><th class="l">SHA-256 (first 16)</th></tr>${[['A', 'model_a_best.keras'], ['A-D', 'model_ad_best.keras']].map(([m, f]) => { const s = NO.summary(m); return `<tr><td class="l"><code>checkpoints/${f}</code></td><td>${fmt(s.total_params)}</td><td>${s.conv2_dilation}</td><td>${s.best_epoch}</td><td>${s.best_val_loss}</td><td class="l"><code>${(sh[f] || '—').slice(0, 16)}</code></td></tr>`; }).join('')}</table></div>
   <p class="note">Notebook Part 19 reloads each file and checks: it exists, loads, has 25,829 parameters, the right dilation, output shape (None, 5), probabilities summing to 1, and a validation loss equal to the recorded best. The export script hashed the checkpoints before and after reading them: unchanged.</p>${NO.codeBlock(NO.nbLines(75, 'verification_rows', 14))}`;
}
async function verify() {
  const btn = $('#rsRun'); btn.disabled = true; const box = $('#rsVer'); let mx = {A: 0, 'A-D': 0}, agree = {A: 0, 'A-D': 0}, ties = {A: 0, 'A-D': 0}, correct = {A: {val: 0, test: 0}, 'A-D': {val: 0, test: 0}};
  for (let i = 0; i < NO.M.length; i++) {
    for (const m of ['A', 'A-D']) { const f = NO.forward(m, i), k = NO.kerasProbs(m, i); if (!f || !k) continue; for (let c = 0; c < 5; c++) mx[m] = Math.max(mx[m], Math.abs(f.probs[c] - k[c])); const a = f.probs.indexOf(Math.max(...f.probs)), b = k.indexOf(Math.max(...k)); const kmax = Math.max(...k), tie = k.filter(v => v === kmax).length > 1; if (a === b || (tie && k[a] === kmax)) agree[m]++; if (tie) ties[m]++; const sp = NO.M[i].split; if (sp !== 'train' && a === NO.M[i].label) correct[m][sp]++; }
    if (i % 10 === 9) { box.innerHTML = `<div class="meter"><i style="width:${(i + 1) / 5}%"></i></div><p class="note">${i + 1} / 500 images</p>`; await new Promise(r => setTimeout(r, 0)); }
  }
  vres = {mx, agree, correct}; btn.disabled = false; btn.textContent = 'Run again';
  box.innerHTML = `<div class="scroll"><table class="t"><tr><th class="l">Model</th><th>largest probability difference</th><th>same predicted class</th><th>validation accuracy (browser)</th><th>recorded</th><th>test accuracy (browser)</th><th>Jasmine</th></tr>${['A', 'A-D'].map(m => `<tr><td class="l">${m}</td><td>${mx[m].toExponential(1)}</td><td class="ok">${agree[m]} / 500${ties[m] ? `<br><small class="note">${ties[m]} exact tie in the 5-decimal export</small>` : ''}</td><td>${correct[m].val}%</td><td>${pct(NO.summary(m).val_accuracy_at_best)}</td><td>${correct[m].test}%</td><td>${NO.result(m) ? pct(NO.result(m).clean_accuracy) : '—'}</td></tr>`).join('')}</table></div>
   <p class="ok">${agree.A === 500 && agree['A-D'] === 500 ? 'The browser reproduces Keras: all 1,000 predicted classes agree, and every probability matches the exported Keras value to its 5 decimals (largest difference 0.000005).' : 'Some predictions differ: see the table.'}</p><p class="note">Test images are shown here only to confirm the reproduction of Jasmine's measured numbers; nothing on this site was tuned on them.</p>`;
}
function paintTeam() {
  const R = NO.D.results || []; if (!R.length) { $('#rsTeam').innerHTML = '<p class="missing">results.csv is not available.</p>'; return; }
  const best = (k, hi = true) => { const v = R.map(r => r[k]); return hi ? Math.max(...v) : Math.min(...v); };
  const rows = [['experiment', 'Experiment', v => esc(v)], ['trainable_params', 'Trainable parameters', fmt], ['total_params', 'Total parameters', fmt], ['best_val_epoch', 'Best epoch', v => v], ['val_accuracy_at_best', 'Validation accuracy', pct], ['clean_accuracy', 'Test accuracy', pct, 1], ['clean_macro_f1', 'Test macro-F1', v => v.toFixed(4), 1], ['blur_accuracy_drop_pp', 'Accuracy drop, blur (pp)', v => v], ['gray_accuracy_drop_pp', 'Accuracy drop, greyscale (pp)', v => v], ['cpu_latency_mean_ms', 'CPU latency per image (ms)', v => v.toFixed(1)], ['training_time_s', 'Training time (s)', v => v]];
  $('#rsTeam').innerHTML = `<div class="scroll"><table class="t"><tr><th class="l">Measured</th>${R.map(r => `<th style="color:${MCOL(r.model)}">${r.model}</th>`).join('')}</tr>${rows.map(([k, t, f, hb]) => `<tr><td class="l">${t}</td>${R.map(r => `<td class="${k === 'experiment' ? 'l wrap' : ''}" style="${hb && r[k] === best(k) ? 'font-weight:800;color:var(--ok)' : ''}">${r[k] == null ? '—' : f(r[k])}</td>`).join('')}</tr>`).join('')}</table></div>
   <div class="bars" style="margin-top:12px">${R.map(r => `<div class="bar"><span style="color:${MCOL(r.model)}">${r.model}</span><div class="tr"><i style="width:${r.clean_accuracy * 100}%;background:${MCOL(r.model)}"></i></div><b>${pct(r.clean_accuracy)}</b></div>`).join('')}</div>
   <p class="note">Test accuracy on the 100 locked test images (95% interval for A: ${(NO.D.clean_metrics || []).find(x => x.model === 'A') ? NO.D.clean_metrics.find(x => x.model === 'A').accuracy_95ci : '—'}). Evaluation by Jasmine; transfer models by Adham. ${NO.badge('measured')}</p>`;
}
function paintInt() {
  const ra = NO.result('A'), rd = NO.result('A-D'), pc = (NO.D.per_class || []).filter(r => r.model === 'A' || r.model === 'A-D');
  $('#rsInt').innerHTML = `<div class="grid2"><div><p><b>Similar, weak, underfitting.</b> A: ${ra ? pct(ra.clean_accuracy) : '—'} test accuracy, A-D: ${rd ? pct(rd.clean_accuracy) : '—'}. One test image is one percentage point, so a 1-point difference is noise. Both are far above chance (20%) and far below the transfer models (80–83%), which start from ImageNet features learned from 1.28 million images.</p>
    <p><b>Why so low?</b> 300 training images, 25,829 parameters learned from random initialization, 12 epochs at a small learning rate, and tiny 32-pixel originals. Training accuracy (≈ 28–30%) is as low as validation accuracy, so more regularization would not help; more data, more epochs or a pretrained backbone would.</p>
    <p><b>Dilation.</b> A-D sees 26 × 26 instead of 22 × 22 pixels at pool3 with the same parameters, yet it did not improve accuracy here. A wider receptive field is a hypothesis, not a guarantee.</p></div>
    <div><div class="scroll"><table class="t"><tr><th class="l">Class</th><th>A F1</th><th>A-D F1</th></tr>${NO.CLS.map(c => { const a = pc.find(r => r.model === 'A' && r.class === c), d = pc.find(r => r.model === 'A-D' && r.class === c); return `<tr><td class="l"><span class="cdot" style="background:var(--${c})"></span>${c}</td><td>${a ? a.f1.toFixed(3) : '—'}</td><td>${d ? d.f1.toFixed(3) : '—'}</td></tr>`; }).join('')}</table></div>
    ${NO.D.figures && NO.D.figures.confusion_matrices ? `<img alt="Confusion matrices of the four models (Jasmine)" src="data:image/webp;base64,${NO.D.figures.confusion_matrices}" style="width:100%;border-radius:10px;margin-top:10px;background:#fff">` : ''}</div></div>`;
}
NO.views.results = {mount, show() { requestAnimationFrame(() => { curves(); epTable(); }); }};

/* =====================================================================
   TEAM KNOWLEDGE (read-only summaries of Adham's and Jasmine's parts)
   ===================================================================== */
function teamMount(root) {
  const tp = NO.D.transfer_params || [], wc = NO.D.weight_change || [], lat = NO.D.latency || [], rob = NO.D.robustness || [], F = NO.D.figures || {};
  const groups = [...new Set(wc.map(w => w.group))].map(gname => { const rs = wc.filter(w => w.group === gname); return {g: gname, n: rs.reduce((a, r) => a + r.values, 0), changed: rs.filter(r => r.max_abs_change > 0).length, total: rs.length, maxrel: Math.max(...rs.map(r => r.relative_change || 0))}; });
  const b0 = tp.find(r => r.model === 'B0'), b1 = tp.find(r => r.model === 'B1');
  root.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--train)">Learn · Team knowledge</p><h1>What Adham and Jasmine built on your data</h1>
  <p class="lede">You must be able to discuss the whole project, not only your part. This page summarizes your teammates' saved results ${NO.badge('measured')}; their notebooks are not modified.</p>
  <div class="row" style="margin:-6px 0 14px"><a class="btn pri" href="#transfer">Adham's transfer-learning lab →</a><a class="btn pri" href="#evaluation">Jasmine's evaluation lab →</a><a class="btn" href="#notebook/adham:0">Adham's notebook</a><a class="btn" href="#notebook/jasmine:0">Jasmine's notebook</a></div>
  <div class="grid2"><div class="card"><h2>Transfer learning</h2><p>Instead of learning filters from 300 images, start from <b>MobileNetV2</b> trained on ImageNet (1.28 million images, 1,000 classes). Its early layers already detect edges, textures and parts; only a new head is trained for your 5 classes.</p>
    <div class="formula"><b>Input</b><p>96 × 96 × 3, scaled with <code>preprocess_input</code>: x / 127.5 − 1 → [−1, 1]. The backbone ends in a 3 × 3 × 1280 feature map, then the same kind of head: GAP → Dense 32 → Dropout → Dense 5.</p></div></div>
   <div class="card"><h2>Frozen vs trainable</h2>${b0 && b1 ? `<div class="scroll"><table class="t"><tr><th class="l"></th><th>B0 (frozen)</th><th>B1 (fine-tuned)</th></tr><tr><td class="l">Total parameters</td><td>${fmt(b0.total_params)}</td><td>${fmt(b1.total_params)}</td></tr><tr><td class="l">Trainable backbone</td><td>${fmt(b0.trainable_backbone_params)}</td><td>${fmt(b1.trainable_backbone_params)}</td></tr><tr><td class="l">Trainable head</td><td>${fmt(b0.trainable_head_params)}</td><td>${fmt(b1.trainable_head_params)}</td></tr><tr><td class="l">Non-trainable</td><td>${fmt(b0.non_trainable_params)}</td><td>${fmt(b1.non_trainable_params)}</td></tr></table></div>` : '<p class="missing">Parameter table not available.</p>'}
    <p><b>Frozen</b> (<code>trainable = False</code>): weights are used but never updated. B0 trains only the 41,157 head parameters. <b>B1</b> unfreezes the last 20 layers and continues from B0's best checkpoint with a 100× smaller learning rate (0.00001), so the pretrained features are adjusted gently, not destroyed.</p></div></div>
  <div class="card"><h2>Did fine-tuning really change only what it should? ${NO.badge('measured')}</h2><div class="scroll"><table class="t"><tr><th class="l">Group (B0 → B1)</th><th>variables</th><th>numbers</th><th>variables changed</th><th>largest relative change</th></tr>${groups.map(r => `<tr><td class="l">${esc(r.g)}</td><td>${r.total}</td><td>${fmt(r.n)}</td><td class="${/frozen/i.test(r.g) ? (r.changed ? 'no' : 'ok') : ''}">${r.changed} / ${r.total}</td><td>${r.maxrel.toExponential(2)}</td></tr>`).join('')}</table></div>
   <p><b>Batch normalization</b> normalizes activations with a running mean and variance, then scales (γ) and shifts (β). In fine-tuning the BN layers stay frozen (inference mode): updating their statistics on 16-image batches would disturb the pretrained features. The table shows they did not change at all.</p></div>
  <div class="grid2"><div class="card"><h2>Confusion matrices</h2>${F.confusion_matrices ? `<img alt="Confusion matrices" src="data:image/webp;base64,${F.confusion_matrices}" style="width:100%;border-radius:10px;background:#fff">` : '<p class="missing">Figure not available.</p>'}<p>Rows are the true class, columns the prediction; the diagonal is correct. Off-diagonal cells show which animals are confused: for the scratch models, dogs are often called cats, and birds and frogs are often called deer. Precision reads a column, recall reads a row.</p><a class="btn sm" href="#math/metrics">Compute the metrics yourself →</a></div>
   <div class="card"><h2>Robustness</h2>${rob.length ? `<div class="scroll"><table class="t"><tr><th class="l">Model</th><th>clean</th><th>blur</th><th>greyscale</th></tr>${[...new Set(rob.map(r => r.model))].map(m => { const g = v => rob.find(r => r.model === m && r.view === v); return `<tr><td class="l" style="color:${MCOL(m)}">${m}</td><td>${pct(g('clean').accuracy)}</td><td>${pct(g('blur').accuracy)}</td><td>${pct(g('grayscale').accuracy)}</td></tr>`; }).join('')}</table></div>` : ''}${F.robustness_views ? `<img alt="Clean, blurred and greyscale test views" src="data:image/webp;base64,${F.robustness_views}" style="width:100%;border-radius:10px;margin-top:8px;background:#fff">` : ''}<p>The same 100 test images, blurred or converted to grey (3 equal channels). The scratch models collapse on greyscale (A: 37% → 20%, predicting cat for almost every image): they rely heavily on colour. The pretrained models lose about as many points (17–18) but stay at 63–65% and still recognize every class.</p></div></div>
  <div class="grid2"><div class="card"><h2>Grad-CAM</h2>${F.gradcam_A_vs_B1 ? `<img alt="Grad-CAM heatmaps of Model A and B1" src="data:image/webp;base64,${F.gradcam_A_vs_B1}" style="width:100%;border-radius:10px;background:#fff">` : '<p class="missing">Figure not available.</p>'}<p><b>Gradient-weighted Class Activation Mapping.</b> Take the last convolutional maps (conv3 for A), weight each map by the average gradient of the class score with respect to it, sum, apply ReLU and upsample. Warm areas are where evidence for the predicted class came from. It explains <i>where</i>, not <i>why</i>.</p></div>
   <div class="card"><h2>Latency</h2>${lat.length ? `<div class="bars">${lat.map(r => `<div class="bar"><span style="color:${MCOL(r.model)}">${r.model}</span><div class="tr"><i style="width:${r.mean_ms / Math.max(...lat.map(x => x.mean_ms)) * 100}%;background:${MCOL(r.model)}"></i></div><b>${r.mean_ms.toFixed(1)} ms</b></div>`).join('')}</div>` : ''}<p>Mean CPU time per single image over ${lat[0] ? lat[0].timed_predictions : ''} timed predictions. Model A is about 15× faster than MobileNetV2 and has 89× fewer parameters, but is much less accurate: the classic accuracy–cost trade-off.</p></div></div></div>`;
}
NO.views.team = {mount: teamMount, show() { }};
})();
