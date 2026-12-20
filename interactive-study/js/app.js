/* =====================================================================
   Neural Odyssey · app shell
   Router (hash based), header controls, passenger picker, settings,
   the start page and the presentation mode.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, store} = NO;
NO.views = NO.views || {};

/* ---------- the three study modes and their sections ---------- */
const SECTIONS = {
  learn: [['home', 'Start', 'prep'], ['voyage', 'Neural voyage', 'conv'], ['dataset', 'Dataset lab', 'prep'], ['prep', 'Preprocessing lab', 'prep'], ['notebook', 'Notebook explorer', 'math'], ['team', 'Team overview', 'eval'], ['transfer', 'Adham: transfer learning', 'train'], ['evaluation', 'Jasmine: evaluation', 'eval']],
  explore: [['map', 'Network map', 'conv'], ['conv', 'Convolution playground', 'conv'], ['dilation', 'A vs A-D', 'dil'], ['math', 'Maths playground', 'math'], ['train', 'Learning simulator', 'train'], ['results', 'Real results', 'ok']],
  test: [['exam', 'Exam questions', 'ok'], ['modify', 'Live modification', 'train'], ['professor', 'Professor simulation', 'dil']]
};
const MODE_OF = {}; for (const m in SECTIONS) SECTIONS[m].forEach(([v]) => { MODE_OF[v] = m; });
NO.SECTIONS = SECTIONS;

function renderSub(mode, view) {
  $('#sub').innerHTML = SECTIONS[mode].map(([v, t, c]) => `<a href="#${v}" ${v === view ? 'aria-current="true"' : ''}><i class="dot" style="background:var(--${c})"></i>${t}</a>`).join('');
  $$('#modes a').forEach(a => a.setAttribute('aria-current', a.dataset.mode === mode ? 'true' : 'false'));
  const cur = $('#sub a[aria-current=true]'); if (cur && cur.scrollIntoView) cur.scrollIntoView({block: 'nearest', inline: 'nearest'});
}

/* ---------- router: #view or #view/argument ---------- */
const mounted = new Set(); let current = null;
function route() {
  const raw = decodeURIComponent(location.hash.slice(1)) || 'home';
  let [view, ...rest] = raw.split('/'); const arg = rest.join('/');
  if (view === 'present') { openPresent(); return; }
  if (!MODE_OF[view]) view = 'home';
  const el = $('#v-' + view), mod = NO.views[view];
  if (current && current !== view) { $('#v-' + current).classList.remove('on'); const pm = NO.views[current]; if (pm && pm.hide) pm.hide(); }
  el.classList.add('on'); current = view; NO.set('view', view);
  if (mod && !mounted.has(view)) { try { mod.mount(el); } catch (e) { console.error(e); el.innerHTML = `<div class="wrap"><p class="missing">This section failed to load: ${esc(e.message)}</p></div>`; } mounted.add(view); }
  if (mod && mod.show) { try { mod.show(arg); } catch (e) { console.error(e); } }
  renderSub(MODE_OF[view], view);
  document.title = `${SECTIONS[MODE_OF[view]].find(s => s[0] === view)[1]} · Neural Odyssey`;
}
NO.go = (hash) => { if (location.hash === '#' + hash) route(); else location.hash = hash; };
window.addEventListener('hashchange', route);

/* ---------- header: model, passenger, settings ---------- */
function paintHeader() {
  $$('#modelSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === S.model ? 'true' : 'false'));
  const r = NO.M[S.sample]; if (!r) return;
  const g = $('#paxThumb').getContext('2d'); g.imageSmoothingEnabled = false; g.clearRect(0, 0, 32, 32); g.drawImage(NO.thumb(S.sample), 0, 0);
  $('#paxName').innerHTML = `${NO.CLS[r.label]}<small>${r.id} · ${r.split}</small>`;
}
$$('#modelSeg button').forEach(b => { b.onclick = () => NO.set('model', b.dataset.m); });
NO.on('model', paintHeader); NO.on('sample', paintHeader);

/* passenger picker: validation images by default (Role A never uses test images for decisions) */
let paxSplit = 'val', paxCls = -1;
function paintPax() {
  const list = NO.M.filter(r => r.split === paxSplit && (paxCls < 0 || r.label === paxCls));
  $('#paxBody').innerHTML = `<p class="note" style="margin-top:0">Every view follows this image. The default is a <b>validation</b> image. Test images are shown for exploration only; nothing here is used to tune or select a model.</p>
   <div class="chips" id="pxSplit">${['train', 'val', 'test'].map(s => `<button data-s="${s}" aria-pressed="${s === paxSplit}">${s === 'val' ? 'validation' : s} (${NO.bySplit(s).length})</button>`).join('')}</div>
   <div class="chips" id="pxCls"><button data-c="-1" aria-pressed="${paxCls < 0}">all classes</button>${NO.CLS.map((c, i) => `<button data-c="${i}" aria-pressed="${paxCls === i}"><span class="cdot" style="background:var(--${c})"></span>${c}</button>`).join('')}</div>
   <div class="imggrid" id="pxGrid" style="margin-top:10px">${list.map(r => `<button data-i="${r.i}" class="s-${r.split}" aria-pressed="${r.i === S.sample}" title="${r.id} · ${NO.CLS[r.label]}" aria-label="${r.id}, ${NO.CLS[r.label]}"></button>`).join('')}</div>`;
  $$('#pxGrid button').forEach(b => { const c = NO.newCanvas(32); c.getContext('2d').drawImage(NO.thumb(+b.dataset.i), 0, 0); b.appendChild(c); b.onclick = () => { NO.set('sample', +b.dataset.i); $$('#pxGrid button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); }; });
  $$('#pxSplit button').forEach(b => { b.onclick = () => { paxSplit = b.dataset.s; paintPax(); }; });
  $$('#pxCls button').forEach(b => { b.onclick = () => { paxCls = +b.dataset.c; paintPax(); }; });
}
NO.openPax = () => { paxSplit = NO.M[S.sample] ? NO.M[S.sample].split : 'val'; paintPax(); $('#paxDlg').showModal(); };
$('#paxBtn').onclick = NO.openPax;
$$('dialog [data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));

function applyTheme() { document.documentElement.dataset.theme = S.theme; document.documentElement.dataset.motion = S.motion; NO.readColors(); NO.emit('theme'); drawLogo(); }
function paintSettings() {
  $('#setBody').innerHTML = `
   <div class="setrow"><div><b>Theme</b><div class="note">Space for exploring, Study (light) for reading code.</div></div><div class="seg" id="stTheme"><button data-v="space" aria-pressed="${S.theme === 'space'}">Space</button><button data-v="study" aria-pressed="${S.theme === 'study'}">Study</button></div></div>
   <div class="setrow"><div><b>Motion</b><div class="note">Reduced motion stops the starfield, warp and flying images; every step stays available.</div></div><div class="seg" id="stMotion"><button data-v="full" aria-pressed="${S.motion === 'full'}">Full</button><button data-v="reduced" aria-pressed="${S.motion === 'reduced'}">Reduced</button></div></div>
   <div class="setrow"><div><b>Presentation mode</b><div class="note">Full-screen slides with your real numbers, for showing your lecturer. Arrow keys move.</div></div><a class="btn pri" href="#present">Start presenting</a></div>
   <div class="setrow"><div><b>Study progress</b><div class="note">Saved only in this browser (localStorage). Nothing is uploaded.</div></div><button class="btn warn" id="stReset">Reset all progress</button></div>
   <div class="setrow"><div><b>About the data</b><div class="note">${NO.D ? `Exported from the repository on ${esc(NO.D.meta.generated)} with TensorFlow ${esc(NO.D.meta.tensorflow)}. Checkpoints were read, never changed.` : 'No data file was found.'}</div></div></div>`;
  $$('#stTheme button').forEach(b => { b.onclick = () => { NO.set('theme', b.dataset.v); applyTheme(); paintSettings(); }; });
  $$('#stMotion button').forEach(b => { b.onclick = () => { NO.set('motion', b.dataset.v); applyTheme(); paintSettings(); }; });
  $('#stReset').onclick = () => { if (confirm('Delete your saved exam answers, simulation history and settings in this browser?')) { Object.keys(localStorage).filter(k => k.startsWith('odyssey.')).forEach(k => localStorage.removeItem(k)); NO.toast('Progress reset'); NO.emit('progress'); } };
  $$('#setBody a').forEach(a => a.addEventListener('click', () => $('#setDlg').close()));
}
$('#setBtn').onclick = () => { paintSettings(); $('#setDlg').showModal(); };

function drawLogo() {
  const c = $('#logo'), g = c.getContext('2d'); g.clearRect(0, 0, 32, 32);
  if (NO.PIX[S.sample]) { g.imageSmoothingEnabled = false; g.drawImage(NO.thumb(S.sample), 0, 0); }
}
NO.on('sample', drawLogo);

/* =====================================================================
   Start page
   ===================================================================== */
const home = {
  mount(el) {
    const sm = NO.summary('A'), sd = NO.summary('A-D');
    el.innerHTML = `<div class="home"><canvas class="sky" id="sky" aria-hidden="true"></canvas>
     <div class="hero">
      <div>
        <p class="kick">DL2-01 · Animal category recognition · Role A, Data and scratch CNNs</p>
        <h1>Neural Odyssey: <em>inside the mind</em> of a CNN</h1>
        <p class="lede">Follow one real CIFAR-10 photo from its 3,072 pixels to a prediction, through the exact model you trained. Every feature map, kernel and probability on these pages is computed from your saved checkpoints, and every measured number comes from the repository.</p>
        <div class="journey" id="journey" aria-label="The journey of one image"></div>
        <div class="row"><a class="btn pri" href="#voyage/dataset">Start the voyage</a><a class="btn" href="#voyage/adham">Adham's journey ▶</a><a class="btn" href="#voyage/jasmine">Jasmine's journey ▶</a><a class="btn" href="#map">Open the network map</a><a class="btn" href="#professor">5-minute mock discussion</a></div>
        <div class="facts">
          <div><b>500</b><span>images · 300 / 100 / 100</span></div>
          <div><b>25,829</b><span>parameters in A and in A-D</span></div>
          <div><b>3 → 5</b><span>conv2 span, A → A-D</span></div>
          <div><b>${sm ? sm.best_val_loss : '–'} · ${sd ? sd.best_val_loss : '–'}</b><span>best val_loss, A · A-D ${NO.badge('measured')}</span></div>
        </div>
      </div>
      <div class="modecards">
        <a href="#voyage/dataset"><b>Learn</b><span>A guided voyage, two labs on your data, all three notebooks line by line, and labs for Adham's and Jasmine's parts.</span><small><i>Neural voyage</i><i>Dataset lab</i><i>Preprocessing</i><i>Notebooks</i><i>Adham's lab</i><i>Jasmine's lab</i></small></a>
        <a href="#map"><b>Explore</b><span>A zoomable network map with real feature maps, a convolution playground, the dilation explorer, calculators and your results.</span><small><i>Network map</i><i>Convolution</i><i>A vs A-D</i><i>Maths</i><i>Results</i></small></a>
        <a href="#exam"><b>Test myself</b><span id="homeProgress">${NO.examCount ? NO.examCount() : 100} exam questions, live code-modification drills and a timed professor simulation.</span><small><i>Exam</i><i>Live modification</i><i>Professor</i></small></a>
      </div>
     </div></div>`;
    this.sky = NO.starfield($('#sky', el));
    this.paintJourney();
    NO.on('sample', () => this.paintJourney()); NO.on('model', () => this.paintJourney());
  },
  paintJourney() {
    const box = $('#journey'); if (!box || !NO.PIX[S.sample]) return;
    const f = NO.forward(S.model, S.sample); if (!f) return;
    const items = [[NO.thumb(S.sample), '32²'], [NO.rgbCanvas(NO.x255(S.sample), 96), '96²'], [NO.featureCanvas(S.model, S.sample, 'conv1', NO.topChannels(S.model, S.sample, 'conv1', 1)[0]), 'conv1'], [NO.featureCanvas(S.model, S.sample, 'conv2', NO.topChannels(S.model, S.sample, 'conv2', 1)[0]), 'conv2'], [NO.featureCanvas(S.model, S.sample, 'conv3', NO.topChannels(S.model, S.sample, 'conv3', 1)[0]), 'conv3']];
    const top = f.probs.indexOf(Math.max(...f.probs)), r = NO.M[S.sample];
    box.innerHTML = ''; items.forEach(([c, t], k) => { const cv = NO.newCanvas(48); NO.drawImg(cv.getContext('2d'), c, 0, 0, 48); cv.title = t; cv.setAttribute('aria-label', t); box.appendChild(cv); box.appendChild(h('i', null, k < items.length - 1 ? '→' : '→')); });
    box.appendChild(h('span', {class: 'pill'}, `<span class="cdot" style="background:var(--${NO.CLS[top]})"></span><b>${NO.CLS[top]}</b>&nbsp;${(f.probs[top] * 100).toFixed(1)}% <span class="note">· true: ${NO.CLS[r.label]}</span>`));
  },
  show() { if (this.sky) this.sky.start(); },
  hide() { if (this.sky) this.sky.stop(); }
};
NO.views.home = home;

/* a calm starfield, reused by the start page and the presentation */
NO.starfield = (cv) => {
  const g = cv.getContext('2d'), R = NO.rng(2033), stars = Array.from({length: 260}, () => ({x: R() * 2 - 1, y: R() * 2 - 1, z: R(), b: .4 + R() * .6}));
  let raf = 0, W = 0, H = 0;
  function draw(t) {
    const r = cv.getBoundingClientRect(); if (r.width !== W || r.height !== H) { W = r.width; H = r.height; NO.fitCanvas(cv, W, H); }
    const space = S.theme === 'space'; g.clearRect(0, 0, W, H); if (!space) return;
    for (const s of stars) {
      if (!NO.reduced()) { s.z -= .0009; if (s.z <= .02) { s.z = 1; s.x = R() * 2 - 1; s.y = R() * 2 - 1; } }
      const k = .55 / s.z, x = W / 2 + s.x * W * .5 * k * .3, y = H / 2 + s.y * H * .5 * k * .3; if (x < 0 || x > W || y < 0 || y > H) continue;
      g.fillStyle = `rgba(220,230,255,${s.b * (1 - s.z) * .9})`; g.fillRect(x, y, 1.6 * (1.2 - s.z), 1.6 * (1.2 - s.z));
    }
    if (!NO.reduced()) raf = requestAnimationFrame(draw);
  }
  return {start() { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }, stop() { cancelAnimationFrame(raf); }};
};

/* =====================================================================
   Presentation mode: eight slides with real numbers, arrow keys to move
   ===================================================================== */
let pIdx = 0;
function slides() {
  const sm = NO.summary('A'), sd = NO.summary('A-D'), rA = NO.result('A'), rD = NO.result('A-D'), rB1 = NO.result('B1');
  return [
    () => `<div class="sl"><p class="kick">Deep Learning final project · Team DL2-01 · Role A</p><h1>Animal category recognition: data and two scratch CNNs</h1><p style="color:var(--muted)">Ahmad · data manifest, preprocessing, Model A and Model A-D, shape and parameter table</p><div class="pgrid" style="margin-top:4vh">${NO.CLS.map((c, i) => `<div style="text-align:center"><canvas data-th="${NO.M.findIndex(r => r.split === 'val' && r.label === i)}" width="96" height="96" style="width:96px;height:96px"></canvas><p style="margin:4px 0 0">${i} · ${c}</p></div>`).join('')}</div></div>`,
    () => `<div class="sl"><h2>One locked split for the whole team</h2><div class="pgrid"><div class="bigfact"><b>300 · 100 · 100</b><span>train · validation · test, 60 / 20 / 20 per class</span></div><ul><li>CIFAR-10 via TFDS 3.0.2; original IDs 2–6 → labels 0–4</li><li>Seed 2033, sampled without replacement</li><li>Validation from official <b>train</b>, test from official <b>test</b></li><li>SHA-256 + dHash: 0 duplicates, closest cross-split pair ${NO.D ? NO.D.validation.min_cross_split_dhash_distance : '–'} bits apart</li><li>All 16 data checks pass</li></ul></div></div>`,
    () => `<div class="sl"><h2>Preprocessing</h2><div class="pgrid"><canvas data-th="${S.sample}" width="96" height="96" style="width:min(30vw,260px)"></canvas><ul><li>Resize 32 × 32 → 96 × 96 × 3, bilinear, float32 in [0, 255]</li><li>Scratch models: x / 255 → [0, 1]</li><li>MobileNetV2: x / 127.5 − 1 → [−1, 1], never both</li><li>Training only: horizontal flip and rotation ±10°</li></ul></div></div>`,
    () => `<div class="sl"><h2>Model A: 25,829 trainable parameters</h2><div class="scroll"><table class="t" style="font-size:clamp(14px,1.6vw,20px)"><tr><th>Layer</th><th>Output</th><th>Calculation</th><th>Params</th></tr>${NO.archFor('A').rows.filter(r => r.name !== 'input').map(r => `<tr><td>${r.name}</td><td>${r.out.join(' × ')}</td><td class="l" style="font-family:JetBrains Mono,monospace;font-size:.85em">${r.formula || '—'}</td><td>${fmt(r.params)}</td></tr>`).join('')}<tr class="sum"><td>Total</td><td></td><td></td><td>25,829</td></tr></table></div></div>`,
    () => `<div class="sl"><h2>A vs A-D: same weights, wider view</h2><div class="pgrid"><div class="bigfact"><b style="color:var(--conv)">3 × 3</b><span>conv2 span in A (d = 1) · receptive field 22 px</span></div><div class="bigfact"><b style="color:var(--dil)">5 × 5</b><span>conv2 span in A-D (d = 2) · receptive field 26 px</span></div><ul><li>K<sub>eff</sub> = d(K − 1) + 1 = 2 × 2 + 1 = 5</li><li>Padding 1 → 2 keeps 48 × 48 × 32</li><li>(3 × 3 × 16 + 1) × 32 = 4,640 in both</li></ul></div></div>`,
    () => `<div class="sl"><h2>Training (validation only)</h2><div class="pgrid"><canvas id="pCurve" width="560" height="320" style="width:100%;max-width:560px;background:var(--panel)"></canvas><ul><li>Adam 0.001, batch 16, 12 epochs, 19 updates per epoch</li><li>Best val_loss: A <b>${sm ? sm.best_val_loss : '–'}</b> (epoch ${sm ? sm.best_epoch : '–'}), A-D <b>${sd ? sd.best_val_loss : '–'}</b> (epoch ${sd ? sd.best_epoch : '–'})</li><li>Train ≈ validation: underfitting, not overfitting</li><li>Checkpoints reload with the recorded best val_loss</li></ul></div></div>`,
    () => `<div class="sl"><h2>Team test results (Jasmine's evaluation)</h2><div class="pgrid"><div class="bigfact"><b>${rA ? NO.pct(rA.clean_accuracy) : '–'} · ${rD ? NO.pct(rD.clean_accuracy) : '–'}</b><span>test accuracy A · A-D (100 images)</span></div><div class="bigfact"><b style="color:var(--train)">${rB1 ? NO.pct(rB1.clean_accuracy) : '–'}</b><span>B1, fine-tuned MobileNetV2</span></div><ul><li>Dilation made no measurable difference</li><li>Pretrained features matter with only 300 images</li><li>A predicts "cat" for 199 of 200 grayscale images: it relies on colour</li></ul></div></div>`,
    () => `<div class="sl"><h2>My contribution</h2><ul><li><code>data/split_manifest.csv</code>, <code>label_map.json</code>, <code>data_validation.json</code></li><li>Shared preprocessing and augmentation contract for Adham and Jasmine</li><li>Models A and A-D, trained, best checkpoints verified</li><li>Shape, parameter and receptive-field tables checked against <code>model.summary()</code></li><li>Notebook: <code>Ahmad_Data_and_Scratch_CNN.ipynb</code></li></ul></div>`
  ];
}
function paintSlide() {
  const P = $('#present'), list = slides(); pIdx = NO.clamp(pIdx, 0, list.length - 1);
  P.innerHTML = `<div class="slide">${list[pIdx]()}</div><div class="pbar"><span>Slide ${pIdx + 1} of ${list.length} · ← → to move · Esc to leave</span><button class="btn" id="pPrev">◀</button><button class="btn pri" id="pNext">▶</button><button class="btn" id="pExit">Exit</button></div>`;
  $$('canvas[data-th]', P).forEach(c => { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(NO.thumb(+c.dataset.th), 0, 0, c.width, c.height); });
  const pc = $('#pCurve', P); if (pc && NO.drawCurves) NO.drawCurves(pc, ['A', 'A-D'], 'val_loss');
  $('#pPrev').onclick = () => { pIdx--; paintSlide(); }; $('#pNext').onclick = () => { pIdx++; paintSlide(); }; $('#pExit').onclick = closePresent;
}
function openPresent() { $('#present').hidden = false; pIdx = 0; paintSlide(); if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); }
function closePresent() { $('#present').hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); history.replaceState(null, '', '#home'); route(); }
document.addEventListener('keydown', e => {
  if ($('#present').hidden) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { pIdx++; paintSlide(); e.preventDefault(); } else if (e.key === 'ArrowLeft') { pIdx--; paintSlide(); } else if (e.key === 'Escape') closePresent();
});

/* =====================================================================
   Start-up
   ===================================================================== */
(async function start() {
  applyTheme();
  if (!NO.D) { $('#main').innerHTML = '<div class="wrap"><p class="missing">The data file <code>data/site_data.js</code> was not found. Run <code>python interactive-study/tools/export_site_data.py</code> from the repository root, or open the offline version.</p></div>'; return; }
  await NO.loadImages();
  NO.ready = true;
  paintHeader(); drawLogo();
  route();
})();
})();
