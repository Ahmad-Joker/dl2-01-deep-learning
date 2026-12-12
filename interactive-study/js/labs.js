/* =====================================================================
   Neural Odyssey · laboratories
   Dataset lab · Preprocessing lab · Convolution playground · A vs A-D
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, clamp, rgba, num} = NO;
const splitName = s => s === 'val' ? 'validation' : s;

/* =====================================================================
   DATASET LAB
   ===================================================================== */
let dsClass = 0, dsSplit = 'all', dsSel = null, dsPage = 0, dsQuery = '';
function datasetMount(el) {
  const first = i => NO.M.find(r => r.split === 'val' && r.label === i).i;
  el.innerHTML = `<div class="wrap">
  <p class="kick" style="color:var(--prep)">Learn · Dataset laboratory</p><h1>From 60,000 photos to one locked manifest</h1>
  <p class="lede">Everything here is read from <code>data/split_manifest.csv</code>, <code>label_map.json</code> and <code>data_validation.json</code>, with the real 32 × 32 images. ${NO.badge('measured')}</p>

  <div class="card"><h2>1 · Ten CIFAR-10 classes, five are ours</h2>
   <p>CIFAR-10 has 10 classes of 6,000 images (5,000 in the official train split, 1,000 in the official test split). DL2-01 is assigned IDs 2–6. They are remapped to 0–4 because a 5-unit softmax and <code>sparse_categorical_crossentropy</code> expect labels 0 … N − 1.</p>
   <div class="scroll"><svg id="dsRemap" viewBox="0 0 1000 250" style="width:100%;min-width:640px;height:auto" role="img" aria-label="CIFAR-10 class IDs mapped to new labels"></svg></div>
  </div>

  <div class="card"><h2>2 · Explore the 100 images of a class</h2>
   <div class="chips" id="dsCls">${NO.CLS.map((c, i) => `<button data-c="${i}"><span class="cdot" style="background:var(--${c})"></span>${c}</button>`).join('')}</div>
   <div class="row"><div class="chips" id="dsSp">${['all', 'train', 'val', 'test'].map(s => `<button data-s="${s}">${s === 'all' ? 'all splits' : splitName(s)}</button>`).join('')}</div><div class="legend splitlegend"><span><i class="s-train"></i>train (60)</span><span><i class="s-val"></i>validation (20)</span><span><i class="s-test"></i>test (20)</span></div></div>
   <div class="grid2" style="margin-top:8px"><div class="imggrid" id="dsGrid"></div><div id="dsInfo"><p class="note">Tap an image to see its manifest row.</p></div></div>
  </div>

  <div class="card"><h2>3 · Watch the split happen</h2>
   <p>Per class, seed 2033 orders the candidates; the first 20 accepted <b>test</b> images come from the official test split, then 80 development images from the official train split (60 → train, 20 → validation).</p>
   <div class="row"><button class="btn pri" id="dsPlay">Play the split</button><span class="note">Each dot is one real image, coloured by class.</span></div>
   <canvas class="flow" id="dsFlow" style="margin-top:10px;aspect-ratio:1000/460"></canvas>
   <div class="grid2" style="margin-top:12px"><div class="why"><b>Why validation comes from the official train split.</b> Validation is part of development: its loss chooses the checkpoint. Taking it from the train split keeps every development decision inside the development data.</div><div class="why"><b>Why test comes from the official test split.</b> The test images estimate performance on unseen data. They are never used to train, tune or select, so their score stays an honest estimate. Using them for decisions would make it optimistic.</div></div>
  </div>

  <div class="card"><h2>4 · Duplicates and leakage</h2>
   <p><b>SHA-256</b> is a fingerprint of the exact bytes: one changed pixel gives a different hash, so equal hashes mean identical images. <b>dHash</b> (difference hash) is a 64-bit perceptual fingerprint: grey 8 × 9 thumbnail, compare each pixel with its right neighbour. Nearly identical photos have hashes that differ in few bits (the <b>Hamming distance</b>). The notebook flags pairs at ≤ 4 bits.</p>
   <div class="grid2"><div><label class="field">Threshold: pairs at most <b id="dsThV">4</b> bits apart<input type="range" class="range" id="dsTh" min="0" max="16" value="4"></label><div id="dsDup"></div><canvas id="dsHist" style="width:100%;height:auto;aspect-ratio:560/200"></canvas></div><div><h3 style="font-size:17px">The five closest cross-split pairs</h3><div id="dsPairs"></div></div></div>
   <details class="codewrap"><summary>The 16 data checks saved in data_validation.json</summary><div id="dsChecks" style="padding:0 12px 12px"></div></details>
  </div>

  <div class="card"><h2>5 · What a seed does ${NO.badge('illus')}</h2>
   <p>A separate toy dataset of 24 tokens (3 classes × 8), split 4 / 2 / 2 per class with a seeded shuffle. Change the seed and the chosen tokens change; use the same seed again and you get the same split. This toy uses a simple JavaScript generator, not NumPy, and <b>does not touch the real locked manifest</b>.</p>
   <div class="row"><label class="field" style="max-width:180px">Seed<input class="in" type="number" id="sdSeed" value="2033"></label><button class="btn" id="sdRun">Split</button><button class="btn" id="sdRnd">Random seed</button><button class="btn" id="sdBack">Back to 2033</button></div>
   <div id="sdOut" style="margin-top:10px"></div>
  </div>

  <div class="card"><h2>6 · The manifest itself</h2>
   <div class="row"><input class="in" id="mfQ" type="search" placeholder="Search sample_id, tfds_id, class, split…" style="flex:1;min-width:200px" aria-label="Search the manifest"><span class="note" id="mfN"></span></div>
   <div class="scroll" style="margin-top:8px"><table class="t" id="mfT"></table></div>
   <div class="row" style="margin-top:8px"><button class="btn sm" id="mfPrev">◀ Previous</button><button class="btn sm" id="mfNext">Next ▶</button></div>
  </div></div>`;
  drawRemap(); paintClassGrid(); paintDup(); paintChecks(); seedDemo(); paintManifest();
  $$('#dsCls button', el).forEach(b => { b.onclick = () => { dsClass = +b.dataset.c; dsSel = null; paintClassGrid(); }; });
  $$('#dsSp button', el).forEach(b => { b.onclick = () => { dsSplit = b.dataset.s; paintClassGrid(); }; });
  $('#dsPlay', el).onclick = () => flowPlay();
  $('#dsTh', el).oninput = paintDup;
  $('#mfQ', el).oninput = e => { dsQuery = e.target.value.toLowerCase(); dsPage = 0; paintManifest(); };
  $('#mfPrev', el).onclick = () => { dsPage = Math.max(0, dsPage - 1); paintManifest(); };
  $('#mfNext', el).onclick = () => { dsPage++; paintManifest(); };
  flowPlay(true);
}
function drawRemap() {
  const svg = $('#dsRemap'); let s = '';
  NO.CIFAR10.forEach((c, i) => { const x = 14 + i * 98, mine = i >= 2 && i <= 6; s += `<rect x="${x}" y="20" width="88" height="56" rx="10" fill="${mine ? rgba(NO.C[NO.CLS[i - 2]], .22) : 'none'}" stroke="${mine ? NO.C[NO.CLS[i - 2]] : NO.C.line}" stroke-width="${mine ? 2 : 1}"/><text x="${x + 44}" y="44" text-anchor="middle" fill="${mine ? NO.C.ink : NO.C.muted}" font-size="15" font-weight="700" font-family="Exo 2">${i}</text><text x="${x + 44}" y="64" text-anchor="middle" fill="${mine ? NO.C.ink : NO.C.muted}" font-size="12.5">${c}</text>`;
    if (mine) { const k = i - 2, tx = 205 + k * 130; s += `<path d="M${x + 44} 78 C ${x + 44} 130, ${tx + 50} 120, ${tx + 50} 166" fill="none" stroke="${NO.C[NO.CLS[k]]}" stroke-width="2"/><rect x="${tx}" y="168" width="100" height="60" rx="10" fill="${rgba(NO.C[NO.CLS[k]], .25)}" stroke="${NO.C[NO.CLS[k]]}" stroke-width="2"/><text x="${tx + 50}" y="194" text-anchor="middle" fill="${NO.C.ink}" font-size="17" font-weight="800" font-family="Exo 2">label ${k}</text><text x="${tx + 50}" y="214" text-anchor="middle" fill="${NO.C.ink}" font-size="13">${NO.CLS[k]}</text>`; } });
  svg.innerHTML = s;
}
function paintClassGrid() {
  $$('#dsCls button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.c === dsClass));
  $$('#dsSp button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === dsSplit));
  const rows = NO.M.filter(r => r.label === dsClass && (dsSplit === 'all' || r.split === dsSplit));
  const grid = $('#dsGrid'); grid.innerHTML = '';
  rows.forEach(r => { const b = h('button', {class: 's-' + r.split, 'aria-pressed': dsSel === r.i, title: `${r.id} · ${splitName(r.split)}`, 'aria-label': `${r.id}, ${splitName(r.split)}`}); const c = NO.newCanvas(32); c.getContext('2d').drawImage(NO.thumb(r.i), 0, 0); b.appendChild(c); b.onclick = () => { dsSel = r.i; $$('#dsGrid button').forEach(x => x.setAttribute('aria-pressed', x === b)); paintInfo(r); }; grid.appendChild(b); });
  if (dsSel != null && NO.M[dsSel].label === dsClass) paintInfo(NO.M[dsSel]); else $('#dsInfo').innerHTML = `<p class="note">${rows.length} images. Tap one to see its manifest row.</p>`;
}
function dhashGrid(hex) { const bits = BigInt('0x' + hex).toString(2).padStart(64, '0'); return `<div style="display:grid;grid-template-columns:repeat(8,12px);gap:2px" aria-label="64 dHash bits">${[...bits].map(b => `<i style="width:12px;height:12px;border-radius:2px;background:${b === '1' ? 'var(--prep)' : 'var(--soft)'}"></i>`).join('')}</div>`; }
function paintInfo(r) {
  let pred = '';
  if (r.split !== 'test') { const fa = NO.forward('A', r.i), fd = NO.forward('A-D', r.i), ta = fa.probs.indexOf(Math.max(...fa.probs)), td = fd.probs.indexOf(Math.max(...fd.probs)); pred = `<p class="note">Model A says <b>${NO.CLS[ta]}</b> (${(fa.probs[ta] * 100).toFixed(1)}%), A-D says <b>${NO.CLS[td]}</b> (${(fd.probs[td] * 100).toFixed(1)}%) ${NO.badge('computed')}</p>`; }
  else { const rows = (NO.D.per_image || []).filter(p => p.sample_id === r.id && p.view === 'clean'); pred = rows.length ? `<p class="note">Jasmine's test evaluation: ${rows.map(p => `${p.model} → ${p.predicted_class} ${p.correct ? '✓' : '✗'}`).join(' · ')} ${NO.badge('measured')}</p>` : ''; }
  $('#dsInfo').innerHTML = `<div class="row" style="align-items:flex-start;gap:14px"><canvas class="pixc" id="dsBig" width="32" height="32" style="width:128px"></canvas><div style="flex:1;min-width:180px"><dl class="io" style="font-size:14px">
   <div><dt>sample_id · split</dt><dd><b>${r.id}</b> · ${splitName(r.split)}</dd></div>
   <div><dt>from</dt><dd>official <code>${r.osplit}</code> split, index ${r.oidx}, TFDS id <code>${r.tfds}</code></dd></div>
   <div><dt>labels</dt><dd>original ${r.olabel} → new ${r.label} (${NO.CLS[r.label]})</dd></div>
   <div><dt>SHA-256</dt><dd><code style="font-size:11px;word-break:break-all">${r.sha}</code></dd></div>
   <div><dt>dHash ${r.dhash}</dt><dd>${dhashGrid(r.dhash)}</dd></div></dl></div></div>${pred}
   <button class="btn sm" id="dsPax">Make this the passenger</button>`;
  $('#dsBig').getContext('2d').drawImage(NO.thumb(r.i), 0, 0);
  $('#dsPax').onclick = () => { NO.set('sample', r.i); NO.toast(`${r.id} is now the passenger`); };
}
/* split animation: 500 dots fly from two source pools into three bins */
let flowRaf = 0;
function flowPlay(still) {
  const cv = $('#dsFlow'); const W = cv.clientWidth || 800, H = W * .46, g = NO.fitCanvas(cv, W, H); cancelAnimationFrame(flowRaf);
  const bins = {train: [.18, 'train · 300'], val: [.5, 'validation · 100'], test: [.82, 'test · 100']}, cnt = {train: 0, val: 0, test: 0};
  const dots = NO.M.map(r => { const k = cnt[r.split]++, per = r.split === 'train' ? 20 : 10, col = k % per, row = Math.floor(k / per); const cell = Math.min(W * .26 / per, 12); const bx = bins[r.split][0] * W - per * cell / 2 + col * cell + cell / 2, by = H * .88 - row * cell; const sx = (r.osplit === 'train' ? .25 : .75) * W + (Math.sin(r.i * 12.9898) * .5) * W * .3, sy = H * .14 + (Math.cos(r.i * 78.233) * .5 + .5) * H * .16; return {r, sx, sy, bx, by, d: (r.split === 'test' ? 0 : 1) * .35 + (r.label * .05) + (k / NO.M.length) * .4}; });
  const t0 = performance.now(), dur = 4200;
  const frame = now => {
    const t = still || NO.reduced() ? 2 : (now - t0) / dur; g.clearRect(0, 0, W, H);
    g.font = '700 14px "Exo 2",sans-serif'; g.textAlign = 'center'; g.fillStyle = NO.C.muted;
    g.fillText('official CIFAR-10 train (5,000 per class)', W * .25, H * .07); g.fillText('official CIFAR-10 test (1,000 per class)', W * .75, H * .07);
    for (const k in bins) { g.fillStyle = NO.C[k === 'train' ? 'prep' : k === 'val' ? 'math' : 'eval']; g.fillText(bins[k][1], bins[k][0] * W, H - 6); }
    dots.forEach(d => { const p = NO.ease(clamp((t - d.d) / .5, 0, 1)), x = d.sx + (d.bx - d.sx) * p, y = d.sy + (d.by - d.sy) * p; g.fillStyle = NO.C[NO.CLS[d.r.label]]; g.beginPath(); g.arc(x, y, p > .99 ? 4.2 : 3, 0, 7); g.fill(); if (d.r.i === S.sample && p > .99) { g.strokeStyle = NO.C.ink; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 8, 0, 7); g.stroke(); } });
    if (t < 1.8) flowRaf = requestAnimationFrame(frame);
  };
  flowRaf = requestAnimationFrame(frame);
}
let PAIRS = null;
function pairs() {
  if (PAIRS) return PAIRS;
  const hs = NO.M.map(r => BigInt('0x' + r.dhash)), pop = x => { let c = 0; while (x) { c += Number(x & 1n); x >>= 1n; } return c; };
  const lo32 = hs.map(x => Number(x & 0xffffffffn)), hi32 = hs.map(x => Number(x >> 32n)), pc = v => { v = v - ((v >>> 1) & 0x55555555); v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); return (((v + (v >>> 4)) & 0x0F0F0F0F) * 0x01010101) >>> 24; };
  const cross = [], hist = new Array(65).fill(0);
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) { if (NO.M[i].split === NO.M[j].split) continue; const d = pc((lo32[i] ^ lo32[j]) >>> 0) + pc((hi32[i] ^ hi32[j]) >>> 0); hist[d]++; if (d <= 14) cross.push([d, i, j]); }
  cross.sort((a, b) => a[0] - b[0]); PAIRS = {cross, hist, total: hist.reduce((a, b) => a + b, 0)}; void pop; return PAIRS;
}
function paintDup() {
  const th = +$('#dsTh').value; $('#dsThV').textContent = th; const P = pairs(), n = P.hist.slice(0, th + 1).reduce((a, b) => a + b, 0), min = P.hist.findIndex(v => v > 0);
  $('#dsDup').innerHTML = `<div class="big"><div><b class="${n ? 'no' : 'ok'}">${fmt(n)}</b><span>cross-split pairs ≤ ${th} bits</span></div><div><b>${min}</b><span>closest cross-split distance (bits)</span></div><div><b>${fmt(P.total)}</b><span>cross-split pairs compared</span></div></div><p class="note">Computed in your browser from the 500 dHashes in the manifest ${NO.badge('data')}. The notebook recorded a minimum of ${NO.D.validation.min_cross_split_dhash_distance} bits.</p>`;
  const cv = $('#dsHist'), W = cv.clientWidth || 500, H = W * 200 / 560, g = NO.fitCanvas(cv, W, H), mx = Math.max(...P.hist);
  for (let d = 0; d <= 64; d++) { const x = 10 + d * (W - 20) / 65, bh = P.hist[d] / mx * (H - 40); g.fillStyle = d <= th ? NO.C.no : NO.C.prep; g.fillRect(x, H - 22 - bh, (W - 20) / 65 - 1, bh); }
  g.fillStyle = NO.C.muted; g.font = '12px "JetBrains Mono",monospace'; g.textAlign = 'center'; [0, 16, 32, 48, 64].forEach(d => g.fillText(d, 10 + (d + .5) * (W - 20) / 65, H - 6));
  $('#dsPairs').innerHTML = P.cross.slice(0, 5).map(([d, i, j]) => `<div class="row" style="margin:6px 0;gap:10px"><canvas data-th="${i}" width="32" height="32" style="width:52px;image-rendering:pixelated;border-radius:6px"></canvas><canvas data-th="${j}" width="32" height="32" style="width:52px;image-rendering:pixelated;border-radius:6px"></canvas><span class="note"><b style="color:var(--ink)">${d} bits</b> · ${NO.M[i].id} (${splitName(NO.M[i].split)}, ${NO.CLS[NO.M[i].label]}) vs ${NO.M[j].id} (${splitName(NO.M[j].split)}, ${NO.CLS[NO.M[j].label]})</span></div>`).join('') + '<p class="note">Clearly different photographs: no near-duplicate leaks across splits. A hash check reduces, but cannot completely rule out, leakage.</p>';
  $$('#dsPairs canvas').forEach(c => c.getContext('2d').drawImage(NO.thumb(+c.dataset.th), 0, 0));
}
function paintChecks() { const v = NO.D.validation; $('#dsChecks').innerHTML = `<table class="t"><tr><th class="l">Check</th><th>Result</th><th class="l">Evidence</th></tr>${v.checks.map(c => `<tr><td class="l wrap">${esc(c.check)}</td><td class="${c.passed ? 'ok' : 'no'}">${c.passed ? 'PASS' : 'FAIL'}</td><td class="l wrap">${esc(c.evidence)}</td></tr>`).join('')}</table>`; }
function seedDemo() {
  const shapes = ['▲', '●', '■'], cols = ['var(--bird)', 'var(--cat)', 'var(--frog)'];
  const run = () => {
    const seed = parseInt($('#sdSeed').value, 10) || 0, R = NO.rng(seed); let out = '';
    shapes.forEach((sh, c) => { const ids = Array.from({length: 8}, (_, k) => k); for (let k = 7; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [ids[k], ids[j]] = [ids[j], ids[k]]; } const tag = k => k < 4 ? 'train' : k < 6 ? 'val' : 'test';
      out += `<div class="row" style="margin:4px 0"><b style="width:5em;color:${cols[c]}">class ${c}</b>${ids.map((id, k) => `<span title="${tag(k)}" style="display:inline-grid;place-items:center;width:38px;height:38px;border-radius:8px;border:2.5px solid var(--${tag(k) === 'train' ? 'prep' : tag(k) === 'val' ? 'math' : 'eval'});color:${cols[c]};font-weight:800">${sh}<small style="font-size:10px;color:var(--muted)">${id}</small></span>`).join('')}</div>`; });
    $('#sdOut').innerHTML = out + `<p class="note">Order with seed <b>${seed}</b>: border colour = train (first 4), validation (next 2), test (last 2).</p>`;
  };
  $('#sdRun').onclick = run; $('#sdRnd').onclick = () => { $('#sdSeed').value = Math.floor(Math.random() * 9999); run(); }; $('#sdBack').onclick = () => { $('#sdSeed').value = 2033; run(); }; run();
}
function paintManifest() {
  const rows = NO.M.filter(r => !dsQuery || [r.id, r.tfds, r.split, NO.CLS[r.label], r.osplit].join(' ').toLowerCase().includes(dsQuery));
  const per = 25, pages = Math.max(1, Math.ceil(rows.length / per)); dsPage = Math.min(dsPage, pages - 1);
  $('#mfN').textContent = `${rows.length} rows · page ${dsPage + 1} of ${pages}`;
  $('#mfT').innerHTML = `<tr><th class="l">sample_id</th><th class="l">split</th><th class="l">original_split</th><th>original_index</th><th class="l">tfds_id</th><th>original_label</th><th>label</th><th class="l">class</th><th class="l">dhash</th></tr>` + rows.slice(dsPage * per, dsPage * per + per).map(r => `<tr><td>${r.id}</td><td class="l">${r.split}</td><td class="l">${r.osplit}</td><td>${r.oidx}</td><td class="l">${r.tfds}</td><td>${r.olabel}</td><td>${r.label}</td><td class="l"><span class="cdot" style="background:var(--${NO.CLS[r.label]})"></span>${NO.CLS[r.label]}</td><td class="l"><code>${r.dhash}</code></td></tr>`).join('');
}
NO.views.dataset = {mount: datasetMount, show() { }};

/* =====================================================================
   PREPROCESSING LAB
   ===================================================================== */
let pp = {x: 48, y: 48, ch: [1, 1, 1], flip: false, rot: 0, aug: false};
function prepMount(el) {
  el.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--prep)">Learn · Preprocessing laboratory</p><h1>From 3,072 bytes to a 96 × 96 × 3 tensor</h1>
  <p class="lede">The passenger image (change it with the button at the top) goes through exactly the notebook's steps. Tap any pixel to see its real values at every stage.</p>
  <div class="card"><div class="row" style="gap:6px;align-items:stretch" id="ppPipe"></div></div>
  <div class="grid2">
   <div class="card"><h2>Inspect a pixel</h2>
    <div class="chips" id="ppCh"><button data-c="0">Red</button><button data-c="1">Green</button><button data-c="2">Blue</button></div>
    <div class="row" style="gap:12px;align-items:flex-start"><div style="flex:1;min-width:200px"><canvas id="ppBig" width="384" height="384" class="pixc" style="cursor:crosshair;touch-action:none" aria-label="The 96 by 96 resized image; tap a pixel"></canvas><p class="note">96 × 96 after resizing. Tap or drag.</p></div>
    <div style="width:140px"><canvas id="pp32" width="256" height="256" class="pixc" aria-label="The original 32 by 32 image with the four source pixels"></canvas><p class="note">32 × 32 original; the 4 outlined pixels are mixed.</p></div></div>
   </div>
   <div class="card"><h2>The numbers of that pixel</h2><div id="ppNums"></div></div>
  </div>
  <div class="grid2">
   <div class="card"><h2>Augmentation (training images only)</h2>
    <div class="row"><button class="btn sm" id="ppFlip" aria-pressed="false">Horizontal flip: off</button><label class="field" style="flex:1;min-width:180px">Rotation <b id="ppRotV">0.0°</b><input type="range" class="range" id="ppRot" min="-10" max="10" step="0.5" value="0"></label><button class="btn sm" id="ppRand">Random like an epoch</button></div>
    <div class="figrow"><figure><canvas id="ppA0" width="96" height="96"></canvas><figcaption>validation / test view</figcaption></figure><figure><canvas id="ppA1" width="96" height="96"></canvas><figcaption>one training view</figcaption></figure></div>
    <p class="note">Re-implementation of <code>RandomFlip("horizontal")</code> and <code>RandomRotation(10/360)</code> with bilinear interpolation and reflect fill ${NO.badge('sim')}. The factor 10/360 is a fraction of a full turn: ±10°.</p>
    <div class="why"><b>Why only training?</b> Augmentation makes each epoch a little different so the model cannot memorize exact pixels. Validation and test must stay fixed: the same images every time, so checkpoint choice and the final score are deterministic and comparable across models.</div>
   </div>
   <div class="card"><h2>Scratch CNN vs MobileNetV2 input</h2><canvas id="ppHist" style="width:100%;height:auto;aspect-ratio:560/250"></canvas>
    <p class="note">Histogram of this image's 27,648 values at three scales ${NO.badge('data')}</p>
    <div class="formula"><b>Formulas</b><p>x<sub>A</sub> = x / 255 → [0, 1] (Model A, A-D) · x<sub>B</sub> = x / 127.5 − 1 → [−1, 1] (MobileNetV2 <code>preprocess_input</code>)</p></div>
    <div class="why"><b>Never both.</b> <code>preprocess_input(x / 255)</code> squeezes everything into [−1, −0.992]: the pretrained network would see an almost black image. The notebook prints this check in cell 37.</div>
   </div>
  </div>
  <div class="card"><h2>The original code</h2>${NO.codeBlock(NO.nbLines(35, 'def resize_images', 8))}${NO.codeBlock(NO.nbLines(41, 'def make_augmentation', 16))}</div></div>`;
  const big = $('#ppBig', el); let dragging = false;
  const pickPx = e => { const r = big.getBoundingClientRect(); pp.x = clamp(Math.floor((e.clientX - r.left) / r.width * 96), 0, 95); pp.y = clamp(Math.floor((e.clientY - r.top) / r.height * 96), 0, 95); paintPrep(); };
  big.addEventListener('pointerdown', e => { dragging = true; big.setPointerCapture(e.pointerId); pickPx(e); }); big.addEventListener('pointermove', e => { if (dragging) pickPx(e); }); big.addEventListener('pointerup', () => { dragging = false; });
  $$('#ppCh button', el).forEach(b => { b.onclick = () => { const c = +b.dataset.c; pp.ch[c] = pp.ch[c] ? 0 : 1; paintPrep(); }; });
  $('#ppFlip', el).onclick = () => { pp.flip = !pp.flip; paintAug(); };
  $('#ppRot', el).oninput = e => { pp.rot = +e.target.value; paintAug(); };
  $('#ppRand', el).onclick = () => { pp.flip = Math.random() < .5; pp.rot = Math.round((Math.random() * 20 - 10) * 2) / 2; $('#ppRot', el).value = pp.rot; paintAug(); };
  NO.on('sample', () => { if (S.view === 'prep') paintAll(); });
}
function paintAll() { paintPipe(); paintPrep(); paintAug(); paintHist(); }
function paintPipe() {
  const x = NO.x255(S.sample), st = [['Original', '32 × 32 × 3', 'uint8, 0–255', NO.thumb(S.sample)], ['Resized', '96 × 96 × 3', 'float32, 0–255', NO.rgbCanvas(x, 96)], ['Normalized', '96 × 96 × 3', 'float32, 0–1', NO.rgbCanvas(x, 96)], ['Augmented', '96 × 96 × 3', 'training only', NO.rgbCanvas(NO.rotateFlip(x, 96, 7, true), 96)]];
  $('#ppPipe').innerHTML = st.map(([t, s, d], k) => `<div style="flex:1;min-width:120px;text-align:center"><canvas data-k="${k}" width="${k ? 96 : 32}" height="${k ? 96 : 32}" class="pixc" style="width:min(100%,130px);margin:0 auto"></canvas><b style="display:block;margin-top:4px;color:var(--prep)">${t}</b><span class="note">${s}<br>${d}</span></div>${k < 3 ? '<div style="align-self:center;color:var(--muted);font-size:22px">→</div>' : ''}`).join('');
  $$('#ppPipe canvas').forEach(c => c.getContext('2d').drawImage(st[+c.dataset.k][3], 0, 0));
}
function paintPrep() {
  $$('#ppCh button').forEach(b => b.setAttribute('aria-pressed', !!pp.ch[+b.dataset.c]));
  const x = NO.x255(S.sample), big = $('#ppBig'), g = big.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(NO.rgbCanvas(x, 96, 1, v => [v[0] * pp.ch[0], v[1] * pp.ch[1], v[2] * pp.ch[2]]), 0, 0, 384, 384);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(pp.x * 4, pp.y * 4, 4, 4); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(pp.x * 4 - 2, pp.y * 4 - 2, 8, 8);
  // which original pixels feed this one (half-pixel centres)
  const fy = (pp.y + .5) / 3 - .5, fx = (pp.x + .5) / 3 - .5, y0 = Math.floor(fy), x0 = Math.floor(fx), ty = fy - y0, tx = fx - x0, cl = v => clamp(v, 0, 31);
  const src = [[cl(y0), cl(x0), (1 - tx) * (1 - ty)], [cl(y0), cl(x0 + 1), tx * (1 - ty)], [cl(y0 + 1), cl(x0), (1 - tx) * ty], [cl(y0 + 1), cl(x0 + 1), tx * ty]];
  const s32 = $('#pp32'), g2 = s32.getContext('2d'); g2.imageSmoothingEnabled = false; g2.drawImage(NO.thumb(S.sample), 0, 0, 256, 256); g2.strokeStyle = '#ffc145'; g2.lineWidth = 2; src.forEach(([yy, xx]) => g2.strokeRect(xx * 8 + 1, yy * 8 + 1, 6, 6));
  const P = NO.PIX[S.sample], i = (pp.y * 96 + pp.x) * 3, v = [x[i], x[i + 1], x[i + 2]];
  const merged = new Map(); src.forEach(([yy, xx, w]) => { const k = yy + ',' + xx; merged.set(k, (merged.get(k) || 0) + w); });
  $('#ppNums').innerHTML = `<p style="margin-top:0">Pixel <b>(row ${pp.y}, column ${pp.x})</b> of the 96 × 96 image ${NO.badge('data')}</p>
   <div class="calc">bilinear mix of ${merged.size} original pixel${merged.size > 1 ? 's' : ''}:\n${[...merged].map(([k, w]) => { const [yy, xx] = k.split(',').map(Number), o = (yy * 32 + xx) * 4; return `  (${yy},${xx}) RGB = [${P[o]}, ${P[o + 1]}, ${P[o + 2]}] × weight ${w.toFixed(3)}`; }).join('\n')}</div>
   <div class="scroll"><table class="t" style="margin-top:8px"><tr><th>Stage</th><th style="color:var(--no)">R</th><th style="color:var(--ok)">G</th><th style="color:var(--bird)">B</th></tr>
    <tr><td>resized, float32 [0,255]</td>${v.map(a => `<td>${a.toFixed(2)}</td>`).join('')}</tr>
    <tr><td>Model A input x/255</td>${v.map(a => `<td><b>${(a / 255).toFixed(4)}</b></td>`).join('')}</tr>
    <tr><td>MobileNetV2 x/127.5 − 1</td>${v.map(a => `<td>${(a / 127.5 - 1).toFixed(4)}</td>`).join('')}</tr>
    <tr><td class="no">wrong: both</td>${v.map(a => `<td class="no">${(a / 255 / 127.5 - 1).toFixed(4)}</td>`).join('')}</tr></table></div>
   <div class="calc" style="margin-top:8px">R: ${v[0].toFixed(2)} / 255 = <span class="r">${(v[0] / 255).toFixed(4)}</span>\nR: ${v[0].toFixed(2)} / 127.5 − 1 = <span class="r">${(v[0] / 127.5 - 1).toFixed(4)}</span></div>
   <p class="note">Weights of the 4 neighbours always sum to 1, so the result stays inside 0–255.</p>`;
}
function paintAug() {
  const x = NO.x255(S.sample); $('#ppA0').getContext('2d').drawImage(NO.rgbCanvas(x, 96), 0, 0); $('#ppA1').getContext('2d').drawImage(NO.rgbCanvas(NO.rotateFlip(x, 96, pp.rot, pp.flip), 96), 0, 0);
  $('#ppFlip').textContent = 'Horizontal flip: ' + (pp.flip ? 'on' : 'off'); $('#ppFlip').setAttribute('aria-pressed', pp.flip); $('#ppRotV').textContent = pp.rot.toFixed(1) + '°';
}
function paintHist() {
  const x = NO.x255(S.sample), cv = $('#ppHist'), W = cv.clientWidth || 500, H = W * 250 / 560, g = NO.fitCanvas(cv, W, H);
  const rows = [['raw / 255 → [0, 1]', v => v / 255, 0, 1, NO.C.conv], ['/127.5 − 1 → [−1, 1]', v => v / 127.5 - 1, -1, 1, NO.C.train], ['both (wrong)', v => v / 255 / 127.5 - 1, -1, 1, NO.C.no]];
  rows.forEach(([t, f, lo, hi, c], k) => { const y0 = 8 + k * (H / 3), hh = H / 3 - 28, bins = new Array(60).fill(0); for (const v of x) { const q = clamp(Math.floor((f(v) - (-1)) / 2 * 60), 0, 59); bins[q]++; } const mx = Math.max(...bins); bins.forEach((b, q) => { const bx = 40 + q * (W - 50) / 60; g.fillStyle = c; g.fillRect(bx, y0 + hh - b / mx * hh, (W - 50) / 60 - 1, b / mx * hh); }); g.fillStyle = NO.C.muted; g.font = '12px "Exo 2",sans-serif'; g.textAlign = 'left'; g.fillText(t, 44, y0 + 10); g.strokeStyle = NO.C.line; g.beginPath(); g.moveTo(40, y0 + hh); g.lineTo(W - 10, y0 + hh); g.stroke(); g.textAlign = 'center'; g.font = '11px "JetBrains Mono",monospace'; [-1, 0, 1].forEach(v => g.fillText(v, 40 + (v + 1) / 2 * (W - 50), y0 + hh + 13)); });
}
NO.views.prep = {mount: prepMount, show() { paintAll(); }};

/* =====================================================================
   CONVOLUTION PLAYGROUND
   ===================================================================== */
const KP = {
  'Vertical edges (Sobel x)': [-1, 0, 1, -2, 0, 2, -1, 0, 1], 'Horizontal edges (Sobel y)': [-1, -2, -1, 0, 0, 0, 1, 2, 1], 'All edges (Laplacian)': [0, -1, 0, -1, 4, -1, 0, -1, 0],
  'Sharpen': [0, -1, 0, -1, 5, -1, 0, -1, 0], 'Blur (Gaussian)': [1, 2, 1, 2, 4, 2, 1, 2, 1].map(v => +(v / 16).toFixed(4)), 'Identity': [0, 0, 0, 0, 1, 0, 0, 0, 0], 'Support handout filter': [1, 0, -1, 1, 0, -1, 1, 0, -1]
};
const CP = {src: 'image', k: KP['Vertical edges (Sobel x)'], kname: 'Vertical edges (Sobel x)', learned: false, stride: 1, pad: 'valid', dil: 1, relu: true, step: 0, n: 8, timer: 0, ox: 4, oy: 4};
function convInput() {
  if (CP.src === 'handout') return {n: 3, a: [1, 2, 1, 0, 3, 2, 1, 1, 0]};
  if (CP.src === 'edge') return {n: 8, a: Array.from({length: 64}, (_, i) => (i % 8) >= 4 ? 1 : 0)};
  if (CP.src === 'diag') return {n: 8, a: Array.from({length: 64}, (_, i) => (i % 8) > Math.floor(i / 8) ? 1 : 0)};
  const P = NO.PIX[S.sample], n = 8, a = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = ((CP.oy + y) * 32 + CP.ox + x) * 4; a.push(+((.2989 * P[o] + .587 * P[o + 1] + .114 * P[o + 2]) / 255).toFixed(2)); }
  return {n, a};
}
function convGeom() { const I = convInput(), ke = NO.keff(3, CP.dil), P = CP.pad === 'same' ? Math.floor((ke - 1) / 2) : 0, O = Math.floor((I.n + 2 * P - ke) / CP.stride) + 1; return {I, ke, P, O}; }
function convAt(G, oy, ox) { const terms = []; let s = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const iy = oy * CP.stride + j * CP.dil - G.P, ix = ox * CP.stride + i * CP.dil - G.P, inside = iy >= 0 && iy < G.I.n && ix >= 0 && ix < G.I.n, v = inside ? G.I.a[iy * G.I.n + ix] : 0, w = CP.k[j * 3 + i]; s += v * w; terms.push({iy, ix, v, w, inside}); } return {terms, sum: s, out: CP.relu ? Math.max(0, s) : s}; }
function convMount(el) {
  el.innerHTML = `<div class="wrap"><p class="kick">Explore · Convolution playground</p><h1>Slide a 3 × 3 kernel by hand</h1>
  <p class="lede">Choose an input and a kernel, set stride, padding and dilation, then step through the convolution. Every multiplication of the selected output is written out. Example filters are <b>hand-made teaching filters</b>; the learned ones come from your trained conv1.</p>
  <div class="grid2"><div class="card"><h3>Input</h3><div class="chips" id="cpSrc"><button data-s="image">Patch of the passenger (grey, 8 × 8)</button><button data-s="edge">Vertical edge</button><button data-s="diag">Diagonal</button><button data-s="handout">Handout 3 × 3 example</button></div>
     <div id="cpPatchCtl" class="row"><label class="field" style="flex:1">Patch row <input type="range" class="range" id="cpOy" min="0" max="24" value="4"></label><label class="field" style="flex:1">Patch column <input type="range" class="range" id="cpOx" min="0" max="24" value="4"></label><canvas id="cpWhere" width="32" height="32" class="pixc" style="width:64px"></canvas></div>
     <h3 style="margin-top:10px">Kernel</h3><div class="chips" id="cpPre">${Object.keys(KP).map(k => `<button data-k="${esc(k)}">${esc(k)}</button>`).join('')}<button data-k="learned">Learned: Model A conv1 filter</button></div>
     <div class="row" id="cpLearnRow" hidden><label class="field">Filter (0–15)<input class="in" type="number" id="cpLF" min="0" max="15" value="0" style="width:90px"></label><label class="field">Input channel<select class="in" id="cpLC"><option value="0">R</option><option value="1" selected>G</option><option value="2">B</option></select></label></div>
     <div class="row" style="align-items:flex-start;gap:16px;margin-top:6px"><div class="kgrid" id="cpK"></div><p class="note" id="cpKnote" style="flex:1;min-width:180px"></p></div>
   </div>
   <div class="card"><h3>Settings</h3><div class="ctl">
     <label class="field">Stride<select class="in" id="cpS"><option>1</option><option>2</option></select></label>
     <label class="field">Padding<select class="in" id="cpP"><option value="valid">valid (P = 0)</option><option value="same">same (keep size at stride 1)</option></select></label>
     <label class="field">Dilation<select class="in" id="cpD"><option>1</option><option>2</option><option>3</option></select></label>
     <label class="field">Activation<select class="in" id="cpR"><option value="1">ReLU</option><option value="0">none</option></select></label></div>
     <div class="formula"><b>Output size</b><p id="cpF"></p></div>
     <div class="row"><button class="btn" id="cpPrev">◀ Step back</button><button class="btn pri" id="cpNext">Step ▶</button><button class="btn" id="cpPlay">Play</button><button class="btn" id="cpReset">Reset</button></div>
   </div></div>
  <div class="grid2"><div class="card"><h3>Input with padding <span class="note" id="cpInN"></span></h3><div id="cpIn"></div><p class="note">Outlined: the 9 sampled positions. Dashed cells are zero padding.</p></div>
   <div class="card"><h3>Feature map <span class="note" id="cpOutN"></span></h3><div id="cpOut"></div><p class="note">Tap any output cell to jump to its calculation.</p></div></div>
  <div class="card"><h3>The calculation of the selected output</h3><div class="calc" id="cpCalc"></div></div>
  <div class="card"><h3>The same kernel on the whole image</h3><div class="figrow" id="cpWhole"></div><p class="note" id="cpWholeNote"></p></div></div>`;
  $$('#cpSrc button', el).forEach(b => { b.onclick = () => { CP.src = b.dataset.s; CP.step = 0; paintConv(); }; });
  $$('#cpPre button', el).forEach(b => { b.onclick = () => { if (b.dataset.k === 'learned') { CP.learned = true; loadLearned(); } else { CP.learned = false; CP.k = KP[b.dataset.k].slice(); CP.kname = b.dataset.k; } paintConv(); }; });
  $('#cpLF', el).oninput = () => { loadLearned(); paintConv(); }; $('#cpLC', el).onchange = () => { loadLearned(); paintConv(); };
  $('#cpS', el).onchange = e => { CP.stride = +e.target.value; CP.step = 0; paintConv(); }; $('#cpP', el).onchange = e => { CP.pad = e.target.value; CP.step = 0; paintConv(); };
  $('#cpD', el).onchange = e => { CP.dil = +e.target.value; CP.step = 0; paintConv(); }; $('#cpR', el).onchange = e => { CP.relu = e.target.value === '1'; paintConv(); };
  $('#cpOy', el).oninput = e => { CP.oy = +e.target.value; paintConv(); }; $('#cpOx', el).oninput = e => { CP.ox = +e.target.value; paintConv(); };
  $('#cpNext', el).onclick = () => { CP.step++; paintConv(); }; $('#cpPrev', el).onclick = () => { CP.step = Math.max(0, CP.step - 1); paintConv(); };
  $('#cpReset', el).onclick = () => { CP.step = 0; stopPlay(); paintConv(); };
  $('#cpPlay', el).onclick = () => { if (CP.timer) { stopPlay(); return; } $('#cpPlay', el).textContent = 'Pause'; CP.timer = setInterval(() => { const G = convGeom(); if (CP.step >= G.O * G.O - 1) { stopPlay(); return; } CP.step++; paintConv(); }, NO.reduced() ? 900 : 450); };
  NO.on('sample', () => { if (S.view === 'conv') paintConv(); });
}
function stopPlay() { clearInterval(CP.timer); CP.timer = 0; const b = $('#cpPlay'); if (b) b.textContent = 'Play'; }
function loadLearned() { const w = NO.W.A.conv1, f = clamp(+$('#cpLF').value || 0, 0, 15), c = +$('#cpLC').value; CP.k = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(t => +w.k[(t * 3 + c) * 16 + f].toFixed(3)); CP.kname = `learned conv1 filter ${f}, channel ${'RGB'[c]}`; }
function paintConv() {
  const G = convGeom(), {I, P, O, ke} = G, total = Math.max(0, O * O); CP.step = clamp(CP.step, 0, Math.max(0, total - 1));
  $$('#cpSrc button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === CP.src)); $('#cpPatchCtl').hidden = CP.src !== 'image';
  $$('#cpPre button').forEach(b => b.setAttribute('aria-pressed', CP.learned ? b.dataset.k === 'learned' : b.dataset.k === CP.kname)); $('#cpLearnRow').hidden = !CP.learned;
  if (CP.src === 'image') { const g = $('#cpWhere').getContext('2d'); g.drawImage(NO.thumb(S.sample), 0, 0); g.strokeStyle = '#ffc145'; g.lineWidth = 1; g.strokeRect(CP.ox + .5, CP.oy + .5, 7, 7); }
  // kernel editor
  $('#cpK').innerHTML = CP.k.map((v, i) => `<input aria-label="kernel weight ${Math.floor(i / 3) + 1},${i % 3 + 1}" data-i="${i}" value="${v}" inputmode="decimal">`).join('');
  $$('#cpK input').forEach(inp => { inp.onchange = () => { const v = parseFloat(inp.value); CP.k[+inp.dataset.i] = isFinite(v) ? v : 0; CP.kname = 'custom'; CP.learned = false; paintConv(); }; });
  $('#cpKnote').innerHTML = CP.learned ? `<b>Learned</b> weights from your trained Model A (rounded to 3 decimals) ${NO.badge('computed')}. A real conv1 filter has 27 weights; this is its 3 × 3 slice for one colour channel.` : `<b>${esc(CP.kname)}</b>: a hand-made teaching filter ${NO.badge('illus')}. Your model's filters are learned, not designed. Edit any weight.`;
  $('#cpF').innerHTML = O >= 1 ? `K<sub>eff</sub> = ${CP.dil}·(3 − 1) + 1 = ${ke} · O = ⌊(I + 2P − K<sub>eff</sub>)/S⌋ + 1 = ⌊(${I.n} + 2·${P} − ${ke})/${CP.stride}⌋ + 1 = <b>${O}</b>` : `<span class="no">K<sub>eff</sub> = ${ke} is larger than the padded input (${I.n + 2 * P}): no valid position.</span>`;
  $('#cpInN').textContent = `${I.n} × ${I.n}, padding ${P}`; $('#cpOutN').textContent = O >= 1 ? `${O} × ${O}` : '';
  if (O < 1) { $('#cpIn').innerHTML = ''; $('#cpOut').innerHTML = ''; $('#cpCalc').innerHTML = ''; return; }
  const oy = Math.floor(CP.step / O), ox = CP.step % O, cur = convAt(G, oy, ox), taps = new Set(cur.terms.map(t => t.iy + ',' + t.ix));
  const N = I.n + 2 * P, avail = ($('#cpIn').clientWidth || 420) - 4, cell = Math.max(14, Math.min(46, Math.floor((avail - 2 * (N - 1)) / N)));
  let s = `<div class="numgrid" style="grid-template-columns:repeat(${N},${cell}px);font-size:${cell > 34 ? 11.5 : cell > 26 ? 9.5 : 7.5}px">`;
  for (let y = -P; y < I.n + P; y++) for (let x = -P; x < I.n + P; x++) { const inside = y >= 0 && y < I.n && x >= 0 && x < I.n, v = inside ? I.a[y * I.n + x] : 0, tap = taps.has(y + ',' + x), win = y >= oy * CP.stride - P && y < oy * CP.stride - P + ke && x >= ox * CP.stride - P && x < ox * CP.stride - P + ke; s += `<span class="${inside ? '' : 'pad'} ${tap ? 'tap' + (CP.dil > 1 ? ' dil' : '') : ''} ${win && !tap ? 'win' : ''}" style="${inside ? `background:${rgba(NO.C.ink, .05 + .3 * clamp(v, 0, 1))}` : ''}">${inside ? (+v.toFixed(2)) : 0}</span>`; }
  $('#cpIn').innerHTML = s + '</div>';
  let o = `<div class="numgrid" style="grid-template-columns:repeat(${O},${Math.max(14, Math.min(50, Math.floor((($('#cpOut').clientWidth || 400) - 4 - 2 * (O - 1)) / O)))}px)">`;
  for (let k = 0; k < O * O; k++) { const yy = Math.floor(k / O), xx = k % O, done = k <= CP.step, v = done ? convAt(G, yy, xx).out : null; o += `<span data-k="${k}" class="${k === CP.step ? 'cur' : ''}" style="cursor:pointer;${done ? `background:${v >= 0 ? rgba(NO.C.conv, clamp(Math.abs(v) / 3, .06, .8)) : rgba(NO.C.no, clamp(Math.abs(v) / 3, .06, .8))}` : ''}">${done ? (+v.toFixed(2)) : ''}</span>`; }
  $('#cpOut').innerHTML = o + '</div>'; $$('#cpOut span').forEach(sp => { sp.onclick = () => { CP.step = +sp.dataset.k; paintConv(); }; });
  $('#cpCalc').innerHTML = `output (${oy}, ${ox}) = Σ input × weight\n` + cur.terms.map((t, k) => `  ${t.inside ? `x[${t.iy},${t.ix}]` : `pad     `} = ${t.v.toFixed(2).padStart(5)}  ×  w${Math.floor(k / 3) + 1}${k % 3 + 1} = ${String(t.w).padStart(6)}  →  ${(t.v * t.w).toFixed(3).padStart(7)}`).join('\n') + `\nsum = <b>${cur.sum.toFixed(3)}</b>  ${CP.learned ? "(one channel slice; the real filter also adds the other 2 channels and its bias)" : "(+ bias 0)"}${CP.relu ? `\nReLU(${cur.sum.toFixed(3)}) = <span class="r">${cur.out.toFixed(3)}</span>` : `\noutput = <span class="r">${cur.out.toFixed(3)}</span>`}`;
  // whole image (educational filter on the grey passenger)
  const x = NO.x01(S.sample), L = new Float32Array(9216); for (let i = 0; i < 9216; i++) L[i] = .2989 * x[3 * i] + .587 * x[3 * i + 1] + .114 * x[3 * i + 2];
  const pd = CP.pad === 'same' ? CP.dil : 0, On = Math.floor((96 + 2 * pd - NO.keff(3, CP.dil)) / CP.stride) + 1, out = new Float32Array(On * On);
  for (let yy = 0; yy < On; yy++) for (let xx = 0; xx < On; xx++) { let sm = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const iy = yy * CP.stride + j * CP.dil - pd, ix = xx * CP.stride + i * CP.dil - pd; if (iy >= 0 && iy < 96 && ix >= 0 && ix < 96) sm += L[iy * 96 + ix] * CP.k[j * 3 + i]; } out[yy * On + xx] = CP.relu ? Math.max(0, sm) : sm; }
  const gC = NO.mapCanvas(L, 96, 0, 1), oC = NO.mapCanvas(out, On);
  $('#cpWhole').innerHTML = `<figure><canvas id="cw0" width="96" height="96"></canvas><figcaption>grey passenger, 96 × 96</figcaption></figure><figure><canvas id="cw1" width="${On}" height="${On}"></canvas><figcaption>after this kernel: ${On} × ${On}</figcaption></figure>`;
  $('#cw0').getContext('2d').drawImage(gC, 0, 0); $('#cw1').getContext('2d').drawImage(oC, 0, 0);
  $('#cpWholeNote').innerHTML = `One kernel on one grey channel ${CP.learned ? '' : NO.badge('illus')}. A real conv1 filter sees all 3 colour channels at once (27 weights) and is followed by 15 more filters.`;
}
NO.views.conv = {mount: convMount, show() { paintConv(); }, hide() { stopPlay(); }};

/* =====================================================================
   A vs A-D and the receptive-field explorer
   ===================================================================== */
const RF = {layer: 'pool3', y: 6, x: 6, d: 2, both: true};
const RF_LAYERS = ['conv1', 'pool1', 'conv2', 'pool2', 'conv3', 'pool3'];
function dilMount(el) {
  el.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--dil)">Explore · Model A versus Model A-D</p><h1>Same 25,829 weights, a wider view</h1>
  <p class="lede">The only difference between your two models is <code>dilation_rate</code> of conv2: 1 in A, 2 in A-D. Move the slider to see what dilation does to the nine sampled positions, the padding, the output shape and the parameter count.</p>
  <div class="card"><div class="row"><label class="field" style="flex:1;min-width:220px">conv2 dilation rate d = <b id="dlV">2</b><input type="range" class="range" id="dlD" min="1" max="4" value="2" style="accent-color:var(--dil)"></label><span class="note">A is fixed at d = 1 for comparison.</span></div>
   <div class="vs" style="margin-top:8px"><div class="a"><h3>Model A · d = 1</h3><div id="dlTA"></div></div><div class="d"><h3 id="dlDT">d = 2</h3><div id="dlTD"></div></div></div>
   <div class="scroll" style="margin-top:12px"><table class="t" id="dlTab"></table></div>
   <div class="grid3" style="margin-top:12px">
    <div class="why"><b>Kernel size K</b> = 3: the number of weights along one axis. It is what is learned, and dilation does not change it.</div>
    <div class="why"><b>Dilation d</b>: the spacing between the taps. K<sub>eff</sub> = d(K − 1) + 1: K − 1 = 2 gaps of length d, plus the last tap.</div>
    <div class="why"><b>Receptive field</b>: the region of the original 96 × 96 image that one deep neuron depends on. It grows through every conv and pooling layer.</div>
   </div></div>
  <div class="card"><h2>Why the output shape and the parameters do not change</h2>
   <div class="grid2"><div><div class="formula"><b>Parameters</b><p>N = (K<sub>h</sub> × K<sub>w</sub> × C<sub>in</sub> + 1) × C<sub>out</sub> = (3 × 3 × 16 + 1) × 32 = <b>4,640</b>. There is no d in this formula: the same 9 weights per input channel, only placed further apart.</p></div></div>
   <div><div class="formula"><b>Output size</b><p id="dlOut"></p></div></div></div></div>
  <div class="card"><h2>Receptive-field explorer ${NO.badge('formula')}</h2>
   <p class="note">Pick a layer, then tap the image to choose one of its neurons (one position of its feature map). The outline marks every input pixel that can influence it; the shading shows through how many paths (darker = more paths). Calculated directly from the architecture.</p>
   <div class="grid2"><div><div class="chips" id="rfL">${RF_LAYERS.map(l => `<button data-l="${l}">${l}</button>`).join('')}</div><label class="note"><input type="checkbox" id="rfBoth" checked> show A (cyan) and A-D (magenta) together</label><div class="rfbox" style="margin-top:8px"><canvas id="rfCv" width="576" height="576" aria-label="The passenger image with the receptive field of the chosen neuron"></canvas></div></div>
    <div id="rfInfo"></div></div></div>
  <div class="card"><h2>Real feature maps of conv2 for the same image ${NO.badge('computed')}</h2><div class="vs"><div class="a"><h3>A</h3><div class="tiles" id="dlMA"></div></div><div class="d"><h3>A-D</h3><div class="tiles" id="dlMD"></div></div></div><p class="note">The 8 most active of 32 maps of each trained model. The two models learned different filters, so map 5 of A has nothing to do with map 5 of A-D.</p></div>
  <div class="card"><h2>Does a larger receptive field mean better accuracy?</h2><div id="dlRes"></div></div></div>`;
  $('#dlD', el).oninput = e => { RF.d = +e.target.value; paintDil(); };
  $$('#rfL button', el).forEach(b => { b.onclick = () => { RF.layer = b.dataset.l; const n = NO.SHAPES[RF.layer][0]; RF.y = Math.floor(n / 2); RF.x = Math.floor(n / 2); paintRF(); }; });
  $('#rfBoth', el).onchange = e => { RF.both = e.target.checked; paintRF(); };
  const cv = $('#rfCv', el); cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), n = NO.SHAPES[RF.layer][0]; RF.x = clamp(Math.floor((e.clientX - r.left) / r.width * n), 0, n - 1); RF.y = clamp(Math.floor((e.clientY - r.top) / r.height * n), 0, n - 1); paintRF(); });
  NO.on('sample', () => { if (S.view === 'dilation') { paintRF(); paintMaps(); } }); NO.on('model', () => { if (S.view === 'dilation') paintRF(); });
}
function tapsGrid(d, col) { const span = NO.keff(3, d), n = Math.max(9, span + 2), c = Math.floor(n / 2), on = new Set(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) on.add((c + j * d) * n + c + i * d); return `<div class="taps ${d > 1 ? 'd' : ''}" style="grid-template-columns:repeat(${n},minmax(0,22px));max-width:${n * 25}px">${Array.from({length: n * n}, (_, k) => { const y = Math.floor(k / n), x = k % n, inS = Math.abs(y - c) <= d && Math.abs(x - c) <= d; return `<i class="${on.has(k) ? 'on' : inS ? 'span' : ''}"></i>`; }).join('')}</div><p class="note">9 taps · span ${span} × ${span} · ${span * span - 9} positions skipped · SAME padding ${(span - 1) / 2}</p>`; }
function paintDil() {
  $('#dlV').textContent = RF.d; $('#dlDT').textContent = RF.d === 2 ? 'Model A-D · d = 2' : `conv2 with d = ${RF.d}${RF.d === 1 ? ' (= Model A)' : ''}`;
  $('#dlTA').innerHTML = tapsGrid(1); $('#dlTD').innerHTML = tapsGrid(RF.d);
  const a = NO.arch({dil: [1, 1, 1]}), b = NO.arch({dil: [1, RF.d, 1]});
  $('#dlTab').innerHTML = `<tr><th class="l">Layer</th><th>Output A</th><th>Output d=${RF.d}</th><th>K<sub>eff</sub> A</th><th>K<sub>eff</sub> d=${RF.d}</th><th>Params A</th><th>Params d=${RF.d}</th><th>RF A (px)</th><th>RF d=${RF.d} (px)</th></tr>` + a.rows.filter(r => r.name !== 'input').map((r, k) => { const q = b.rows.filter(x => x.name !== 'input')[k]; return `<tr class="${r.name === 'conv2' ? 'hl' : ''}"><td class="l">${r.name}</td><td>${r.out.join('×')}</td><td>${q.out.join('×')}</td><td>${r.keff || '—'}</td><td>${q.keff || '—'}</td><td>${fmt(r.params)}</td><td>${fmt(q.params)}</td><td>${r.rf || '—'}</td><td>${q.rf || '—'}</td></tr>`; }).join('') + `<tr class="sum"><td class="l">Total</td><td></td><td></td><td></td><td></td><td>${fmt(a.total)}</td><td>${fmt(b.total)}</td><td></td><td></td></tr>`;
  const ke = NO.keff(3, RF.d), P = (ke - 1) / 2; $('#dlOut').innerHTML = `SAME padding grows with the span: P = (K<sub>eff</sub> − 1)/2 = ${P}. O = (48 + 2·${P} − ${ke})/1 + 1 = <b>48</b>. The extra padding exactly compensates the wider span, so conv2 still outputs 48 × 48 × 32.`;
}
function paintRF() {
  $$('#rfL button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === RF.layer));
  const cv = $('#rfCv'), g = cv.getContext('2d'), n = NO.SHAPES[RF.layer][0], sc = 576 / 96; g.imageSmoothingEnabled = false; g.drawImage(NO.rgbCanvas(NO.x255(S.sample), 96), 0, 0, 576, 576); g.fillStyle = 'rgba(3,5,15,.55)'; g.fillRect(0, 0, 576, 576);
  const models = RF.both ? ['A-D', 'A'] : [S.model], info = {};
  models.forEach(m => { const ry = NO.rfCounts(m, RF.layer, RF.y), rx = NO.rfCounts(m, RF.layer, RF.x), col = m === 'A' ? NO.C.conv : NO.C.dil; let mx = 0; for (let y = ry.lo; y <= ry.hi; y++) for (let x = rx.lo; x <= rx.hi; x++) mx = Math.max(mx, ry.arr[y] * rx.arr[x]);
    if (!RF.both || m === S.model) for (let y = ry.lo; y <= ry.hi; y++) for (let x = rx.lo; x <= rx.hi; x++) { const v = ry.arr[y] * rx.arr[x]; if (v) { g.fillStyle = rgba(col, .12 + .5 * v / mx); g.fillRect(x * sc, y * sc, sc, sc); } }
    g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(rx.lo * sc, ry.lo * sc, (rx.hi - rx.lo + 1) * sc, (ry.hi - ry.lo + 1) * sc); info[m] = {w: rx.hi - rx.lo + 1, h: ry.hi - ry.lo + 1, theory: NO.rfTheory(m, RF.layer), y0: ry.lo, x0: rx.lo}; });
  const cell = 576 / n; g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(RF.x * cell, RF.y * cell, Math.max(cell, 3), Math.max(cell, 3));
  const A = NO.archFor('A').rows.find(r => r.name === RF.layer), j = A.jump;
  $('#rfInfo').innerHTML = `<p class="kick">${RF.layer} · neuron (${RF.y}, ${RF.x}) of ${n} × ${n}</p><div class="vs">${['A', 'A-D'].map(m => `<div class="${m === 'A' ? 'a' : 'd'}"><h3>${info[m] ? `${info[m].w} × ${info[m].h}` : `${NO.rfTheory(m, RF.layer)} px`}</h3><span class="note">${m}: theory ${NO.rfTheory(m, RF.layer)} px${info[m] && (info[m].w < info[m].theory || info[m].h < info[m].theory) ? ', clipped by the image border' : ''}</span></div>`).join('')}</div>
   <div class="scroll"><table class="t" style="margin-top:10px"><tr><th class="l">Layer</th><th>K<sub>eff</sub> A</th><th>K<sub>eff</sub> A-D</th><th>jump after</th><th>RF A</th><th>RF A-D</th></tr>${RF_LAYERS.map(l => { const a = NO.archFor('A').rows.find(r => r.name === l), d = NO.archFor('A-D').rows.find(r => r.name === l); return `<tr class="${l === RF.layer ? 'hl' : ''}"><td class="l">${l}</td><td>${a.keff || 2}</td><td>${d.keff || 2}</td><td>${a.jump}</td><td>${a.rf}</td><td>${d.rf}</td></tr>`; }).join('')}</table></div>
   <div class="calc" style="margin-top:10px">r_out = r_in + (K_eff − 1) × j_in,   j_out = j_in × S\nconv2 adds (3−1)×2 = 4 px in A, (5−1)×2 = <b>8</b> px in A-D\npool3: A <b>22</b> px, A-D <b>26</b> px  (÷3 ≈ 7 and 9 original CIFAR pixels)</div>
   <p class="note">Jump after ${RF.layer}: ${j} input pixel${j > 1 ? 's' : ''} between neighbouring neurons. Global average pooling then mixes all 12 × 12 positions, so both models can use the whole image for the final decision.</p>`;
}
function paintMaps() { [['A', '#dlMA'], ['A-D', '#dlMD']].forEach(([m, sel]) => { const box = $(sel); box.innerHTML = ''; NO.topChannels(m, S.sample, 'conv2', 8).forEach(c => { const b = h('button', {type: 'button', title: `${m} conv2 map ${c}`}), cv = NO.newCanvas(48); cv.getContext('2d').drawImage(NO.featureCanvas(m, S.sample, 'conv2', c), 0, 0); b.appendChild(cv); b.appendChild(h('span', null, c)); box.appendChild(b); }); }); }
function paintDilRes() {
  const sa = NO.summary('A'), sd = NO.summary('A-D'), ra = NO.result('A'), rd = NO.result('A-D');
  $('#dlRes').innerHTML = sa && sd ? `<div class="scroll"><table class="t"><tr><th class="l">Measured</th><th>A (d = 1)</th><th>A-D (d = 2)</th><th>Difference</th></tr>
   <tr><td class="l">Best validation loss</td><td>${sa.best_val_loss}</td><td>${sd.best_val_loss}</td><td>${(sd.best_val_loss - sa.best_val_loss).toFixed(4)}</td></tr>
   <tr><td class="l">Validation accuracy at best epoch</td><td>${NO.pct(sa.val_accuracy_at_best)}</td><td>${NO.pct(sd.val_accuracy_at_best)}</td><td>${((sd.val_accuracy_at_best - sa.val_accuracy_at_best) * 100).toFixed(0)} pp</td></tr>
   ${ra && rd ? `<tr><td class="l">Test accuracy (Jasmine, 100 images)</td><td>${NO.pct(ra.clean_accuracy)}</td><td>${NO.pct(rd.clean_accuracy)}</td><td>${((rd.clean_accuracy - ra.clean_accuracy) * 100).toFixed(0)} pp</td></tr><tr><td class="l">Test macro-F1</td><td>${ra.clean_macro_f1}</td><td>${rd.clean_macro_f1}</td><td>${(rd.clean_macro_f1 - ra.clean_macro_f1).toFixed(4)}</td></tr>` : ''}</table></div>
   <p>${NO.badge('measured')} The differences are within noise: with 100 images, one image is one percentage point, and the 95% interval around 37% is about [28%, 47%]. A wider view gives more context, but the dilated taps skip the pixels in between and can miss fine detail (fur, eyes, beaks) in images that were only 32 pixels wide. <b>Wider coverage may help or hurt; only measurements decide</b>, and here they show no clear winner.</p>` : '<p class="missing">The training summaries are not available.</p>';
}
NO.views.dilation = {mount: dilMount, show() { paintDil(); paintRF(); paintMaps(); paintDilRes(); }};
})();
