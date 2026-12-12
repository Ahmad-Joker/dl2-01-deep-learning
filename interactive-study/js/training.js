/* =====================================================================
   Neural Odyssey · Training simulator
   Forward / backward pass animation, a 2-D loss landscape with a learning
   rate slider, editable softmax and the cross-entropy curve.
   Everything here is an ILLUSTRATION of the mechanism, labelled as such;
   the real training curves live in Results.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, clamp, rgba} = NO;
let el, raf = 0, active = false;

function mount(root) {
  el = root;
  el.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--train)">Explore · Training simulator</p><h1>How 228 small steps changed 25,829 numbers</h1>
  <p class="lede">The mechanism of training, made visible. Section 1 runs the real trained Model A on your passenger image; sections 2 to 4 are simplified <b>illustrations</b> of the maths. The measured curves are in <a href="#results">Results</a>.</p>
  <div class="card"><h2>1 · One training step on the passenger ${NO.badge('computed')}</h2>
   <div class="trphases" id="trPh"></div>
   <canvas id="trFlow" class="flow" style="aspect-ratio:1000/330" aria-label="Forward and backward pass through Model A"></canvas>
   <div class="row"><button class="btn pri" id="trStep">Run one step</button><button class="btn" id="trSlow" aria-pressed="false">Slow motion</button><span class="note" id="trNote"></span></div>
   <div class="grid2" style="margin-top:8px"><div class="calc" id="trCalc"></div><div class="why"><b>What really happens per step (batch of 16).</b> Forward: 16 images → 16 probability vectors. Loss: mean of −ln(p<sub>true</sub>). Backward: the chain rule gives one gradient per weight (25,829 of them). Adam: every weight moves a tiny bit against its gradient. 300 training images / 16 = 19 steps per epoch (the last batch has 12), × 12 epochs = 228 steps.</div></div>
  </div>
  <div class="card"><h2>2 · Gradient descent on a loss landscape ${NO.badge('illus')}</h2>
   <p class="note">A two-weight toy surface, not the real 25,829-dimensional loss. Tap the surface to place the start; then run plain gradient descent or Adam.</p>
   <div class="grid2"><canvas id="trLand" class="pixc" style="aspect-ratio:1;max-width:520px;width:100%;image-rendering:auto;cursor:crosshair" aria-label="Contour plot of a toy loss surface"></canvas>
    <div><label class="field">Learning rate η = <b id="trLrV">0.05</b><input type="range" class="range" id="trLr" min="-3" max="0.3" step="0.05" value="-1.3"></label>
     <div class="chips" id="trOpt"><button data-o="gd" aria-pressed="true">Gradient descent</button><button data-o="adam">Adam</button></div>
     <div class="row"><button class="btn pri" id="trRun">Run 60 steps</button><button class="btn" id="trOne">1 step</button><button class="btn" id="trClr">Reset</button></div>
     <div class="calc" id="trLandCalc" style="margin-top:8px"></div>
     <div class="why"><b>Try it with gradient descent (60 steps):</b> η = 0.01 barely moves; η = 0.05 is still on its way; η = 0.3 reaches the minimum; η = 1 zig-zags; η ≥ 1.2 diverges (the dot flies off the map). The project used Adam with η = 0.001, which adapts the step per weight.</div></div></div>
  </div>
  <div class="grid2"><div class="card"><h2>3 · Softmax with your own logits ${NO.badge('illus')}</h2><div id="trSm"></div></div>
   <div class="card"><h2>4 · Cross-entropy: the price of a probability ${NO.badge('formula')}</h2><canvas id="trCe" style="width:100%;aspect-ratio:560/300" aria-label="Plot of minus ln p"></canvas><label class="field">p(true class) = <b id="trPV">0.20</b><input type="range" class="range" id="trP" min="0.01" max="0.99" step="0.01" value="0.2"></label><div class="calc" id="trCeCalc"></div></div></div>
  <div class="card"><h2>The original training code</h2>${NO.codeBlock(NO.nbLines(66, "def train_scratch_cnn", 0))}</div></div>`;
  $('#trStep', el).onclick = () => runStep();
  $('#trSlow', el).onclick = e => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); };
  landMount(); smMount(); ceMount();
  NO.on('sample', () => { if (active) { stepInfo(); drawFlow(0, 'idle'); } });
}

/* ---------- 1: forward/backward on the real model ---------- */
const STAGES = ['input', 'conv1', 'pool1', 'conv2', 'pool2', 'conv3', 'pool3', 'gap', 'dense32', 'predictions'];
function stepInfo() {
  const f = NO.forward('A', S.sample), y = NO.M[S.sample].label, p = f.probs[y], L = -Math.log(p), grad = Array.from(f.probs, (q, k) => q - (k === y ? 1 : 0));
  $('#trCalc').innerHTML = `true class y = ${y} (${NO.CLS[y]})\np = [${Array.from(f.probs, v => v.toFixed(3)).join(', ')}]\nL = −ln p_y = −ln ${p.toFixed(4)} = <span class="r">${L.toFixed(4)}</span>\n∂L/∂z = p − onehot(y) = [${grad.map(v => (v >= 0 ? ' ' : '') + v.toFixed(3)).join(', ')}]\n→ the true logit is pushed up, all others down`;
  return {L, grad};
}
function drawFlow(t, mode) {
  const cv = $('#trFlow'), W = cv.clientWidth || 800, H = W * .33, g = NO.fitCanvas(cv, W, H), n = STAGES.length, f = NO.forward('A', S.sample), gx = k => 30 + k * (W - 60) / (n - 1);
  g.clearRect(0, 0, W, H);
  STAGES.forEach((id, k) => { const x = gx(k), y = H * .45, s = Math.min(64, (W - 60) / n * .8);
    let lit = mode === 'fwd' ? t * n > k : mode === 'bwd' ? t * n > n - 1 - k : false; const col = mode === 'bwd' && lit ? NO.C.train : NO.C[k === 0 ? 'prep' : /conv/.test(id) ? 'conv' : 'math'];
    if (id === 'input') NO.drawImg(g, NO.rgbCanvas(NO.x255(S.sample), 96), x - s / 2, y - s / 2, s, s, true);
    else if (NO.SHAPES[id].length === 3) { const c = NO.featureCanvas('A', S.sample, id, NO.topChannels('A', S.sample, id, 1)[0]); NO.drawImg(g, c, x - s / 2, y - s / 2, s, s); }
    else { const a = id === 'predictions' ? f.probs : f[id], m = Math.max(...a, 1e-6), cnt = a.length, cols = cnt > 32 ? 8 : cnt > 5 ? 4 : 1, cs = s / Math.max(cols, Math.ceil(cnt / cols)); for (let i = 0; i < cnt; i++) { g.fillStyle = rgba(id === 'predictions' ? NO.C[NO.CLS[i]] : NO.C.math, .15 + .85 * a[i] / m); g.fillRect(x - s / 2 + (i % cols) * cs, y - s / 2 + Math.floor(i / cols) * cs, cs - 1, cs - 1); } }
    g.strokeStyle = lit ? col : rgba(NO.C.muted, .5); g.lineWidth = lit ? 3 : 1; g.strokeRect(x - s / 2, y - s / 2, s, s);
    g.fillStyle = NO.C.muted; g.font = '600 11px "Exo 2",sans-serif'; g.textAlign = 'center'; g.fillText(id === 'predictions' ? 'softmax' : id, x, y + s / 2 + 16);
    if (k < n - 1) { g.strokeStyle = rgba(NO.C.muted, .5); g.lineWidth = 1; g.beginPath(); g.moveTo(x + s / 2 + 2, y); g.lineTo(gx(k + 1) - s / 2 - 2, y); g.stroke(); } });
  if (mode === 'fwd' || mode === 'bwd') { const k = mode === 'fwd' ? t * (n - 1) : (1 - t) * (n - 1), x = 30 + k * (W - 60) / (n - 1); g.fillStyle = mode === 'fwd' ? NO.C.conv : NO.C.train; g.beginPath(); g.arc(x, mode === 'fwd' ? H * .16 : H * .86, 7, 0, 7); g.fill(); g.font = '700 13px "Exo 2",sans-serif'; g.fillText(mode === 'fwd' ? 'activations →' : '← gradients ∂L/∂w', x, mode === 'fwd' ? H * .16 - 13 : H * .86 + 22); }
}
function runStep() {
  cancelAnimationFrame(raf); const {L} = stepInfo(), slow = $('#trSlow').getAttribute('aria-pressed') === 'true', dur = slow ? 4200 : 1700, t0 = performance.now();
  const ph = ['Forward pass', 'Loss', 'Backward pass', 'Adam update']; const setPh = i => { $('#trPh').innerHTML = ph.map((p, k) => `<span class="${k === i ? 'on' : k < i ? 'done' : ''}">${k + 1}. ${p}</span>`).join(''); };
  if (NO.reduced()) { setPh(3); drawFlow(1, 'fwd'); $('#trNote').textContent = `Loss ${L.toFixed(3)} on this image.`; return; }
  const frame = now => { const t = (now - t0) / dur;
    if (t < .42) { setPh(0); drawFlow(t / .42, 'fwd'); } else if (t < .52) { setPh(1); drawFlow(1, 'fwd'); $('#trNote').textContent = `Loss on this image: ${L.toFixed(3)}`; } else if (t < .94) { setPh(2); drawFlow((t - .52) / .42, 'bwd'); } else { setPh(3); drawFlow(1, 'bwd'); }
    if (t < 1) raf = requestAnimationFrame(frame); else $('#trNote').textContent = `Loss ${L.toFixed(3)} → each of the 25,829 weights takes one Adam step (shown, not executed: the trained weights are never changed).`; };
  raf = requestAnimationFrame(frame);
}

/* ---------- 2: loss landscape ---------- */
const LF = (x, y) => .5 * (x * x * 1.6 + y * y * .35 + .8 * x * y) + .25 * Math.sin(2.2 * x) * Math.cos(1.7 * y) + .3, GF = (x, y) => [1.6 * x + .4 * y + .25 * 2.2 * Math.cos(2.2 * x) * Math.cos(1.7 * y), .35 * y + .4 * x - .25 * 1.7 * Math.sin(2.2 * x) * Math.sin(1.7 * y)];
let LS = {start: [-2.4, 2.6], path: [], opt: 'gd', m: [0, 0], v: [0, 0], t: 0}, landImg = null, landTimer = 0;
const lr = () => Math.pow(10, +$('#trLr').value);
function landMount() {
  const cv = $('#trLand'); cv.width = cv.height = 520;
  cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(); LS.start = [((e.clientX - r.left) / r.width - .5) * 6, -((e.clientY - r.top) / r.height - .5) * 6]; resetLand(); });
  $('#trLr').oninput = () => { $('#trLrV').textContent = (+lr().toPrecision(2)).toString(); };
  $$('#trOpt button').forEach(b => { b.onclick = () => { LS.opt = b.dataset.o; $$('#trOpt button').forEach(x => x.setAttribute('aria-pressed', x === b)); resetLand(); }; });
  $('#trRun').onclick = () => { clearInterval(landTimer); let k = 0; landTimer = setInterval(() => { landStep(); if (++k >= 60) clearInterval(landTimer); }, NO.reduced() ? 0 : 35); };
  $('#trOne').onclick = landStep; $('#trClr').onclick = resetLand;
  $('#trLrV').textContent = (+lr().toPrecision(2)).toString();
}
function resetLand() { clearInterval(landTimer); LS.path = [LS.start.slice()]; LS.m = [0, 0]; LS.v = [0, 0]; LS.t = 0; drawLand(); }
function landStep() {
  const [x, y] = LS.path[LS.path.length - 1]; if (!isFinite(x) || Math.abs(x) > 50) return; const g = GF(x, y), e = lr(); let nx, ny;
  if (LS.opt === 'gd') { nx = x - e * g[0]; ny = y - e * g[1]; }
  else { LS.t++; LS.m = LS.m.map((m, i) => .9 * m + .1 * g[i]); LS.v = LS.v.map((v, i) => .999 * v + .001 * g[i] * g[i]); const mh = LS.m.map(m => m / (1 - .9 ** LS.t)), vh = LS.v.map(v => v / (1 - .999 ** LS.t)); nx = x - e * mh[0] / (Math.sqrt(vh[0]) + 1e-7); ny = y - e * mh[1] / (Math.sqrt(vh[1]) + 1e-7); }
  LS.path.push([nx, ny]); drawLand();
  $('#trLandCalc').innerHTML = `step ${LS.path.length - 1}: θ = (${x.toFixed(3)}, ${y.toFixed(3)})\n∇L = (${g[0].toFixed(3)}, ${g[1].toFixed(3)})\n${LS.opt === 'gd' ? `θ ← θ − ${(+e.toPrecision(2))} × ∇L` : 'Adam: θ ← θ − η m̂ / (√v̂ + ε)'}\n= (${nx.toFixed(3)}, ${ny.toFixed(3)})   L = <span class="r">${LF(nx, ny).toFixed(4)}</span>`;
}
function drawLand() {
  const cv = $('#trLand'), g = cv.getContext('2d'), N = 520, P = v => (v / 6 + .5) * N;
  if (!landImg) { landImg = g.createImageData(N, N); let lo = Infinity, hi = -Infinity; const vals = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = LF((i / N - .5) * 6, -(j / N - .5) * 6); vals[j * N + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let k = 0; k < N * N; k++) { const t = Math.sqrt((vals[k] - lo) / (hi - lo)), band = (Math.floor(t * 18) % 2) ? .9 : 1, [r, gg, b] = NO.cmap(1 - t); landImg.data[4 * k] = r * band * .75; landImg.data[4 * k + 1] = gg * band * .75; landImg.data[4 * k + 2] = b * band * .75; landImg.data[4 * k + 3] = 255; } }
  g.putImageData(landImg, 0, 0);
  if (!LS.path.length) LS.path = [LS.start.slice()];
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); LS.path.forEach(([x, y], k) => { const px = P(x), py = N - P(y); k ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke();
  LS.path.forEach(([x, y], k) => { g.fillStyle = k === LS.path.length - 1 ? '#ffc145' : '#fff'; g.beginPath(); g.arc(P(x), N - P(y), k === LS.path.length - 1 ? 6 : 2.5, 0, 7); g.fill(); });
}

/* ---------- 3 and 4: softmax and cross-entropy ---------- */
let Z = [2, 1, .5, .2, -1];
function smMount() {
  const box = $('#trSm');
  const paint = () => { const e = Z.map(Math.exp), s = e.reduce((a, b) => a + b), p = e.map(v => v / s);
    box.innerHTML = `<div class="taplist">${Z.map((z, i) => `<label class="field" style="display:grid;grid-template-columns:5em 1fr 4em;align-items:center;gap:8px"><span><span class="cdot" style="background:var(--${NO.CLS[i]})"></span>${NO.CLS[i]}</span><input type="range" class="range" min="-4" max="6" step="0.1" value="${z}" data-i="${i}" aria-label="logit of ${NO.CLS[i]}"><code>${z.toFixed(1)}</code></label>`).join('')}</div>
     ${NO.probBars(p)}<div class="calc">Σ e^z = ${s.toFixed(3)} · p(${NO.CLS[0]}) = e^${Z[0].toFixed(1)} / ${s.toFixed(3)} = ${p[0].toFixed(3)}</div>
     <div class="row"><button class="btn sm" id="smShift">Add 3 to every logit</button><button class="btn sm" id="smReal">Use Model A's real logits</button><button class="btn sm" id="smEx">Notebook example</button></div>`;
    $$('input[data-i]', box).forEach(r => { r.oninput = () => { Z[+r.dataset.i] = +r.value; paint(); }; });
    $('#smShift', box).onclick = () => { Z = Z.map(v => Math.min(6, v + 3)); paint(); NO.toast('Probabilities unchanged (unless a slider hit its limit): softmax only cares about differences'); };
    $('#smReal', box).onclick = () => { Z = Array.from(NO.forward('A', S.sample).logits, v => +v.toFixed(1)); paint(); };
    $('#smEx', box).onclick = () => { Z = [2, 1, .5, .2, -1]; paint(); };
  };
  paint();
}
function ceMount() {
  const draw = () => {
    const cv = $('#trCe'), W = cv.clientWidth || 500, H = W * .54, g = NO.fitCanvas(cv, W, H), p = +$('#trP').value, X = v => 40 + v * (W - 60), Y = v => H - 30 - v / 4.7 * (H - 50);
    g.strokeStyle = NO.C.line; g.beginPath(); g.moveTo(40, 10); g.lineTo(40, H - 30); g.lineTo(W - 20, H - 30); g.stroke();
    g.strokeStyle = NO.C.train; g.lineWidth = 2.5; g.beginPath(); for (let k = 1; k <= 200; k++) { const q = k / 200; k === 1 ? g.moveTo(X(q), Y(-Math.log(q))) : g.lineTo(X(q), Y(-Math.log(q))); } g.stroke();
    g.setLineDash([4, 4]); g.strokeStyle = NO.C.muted; g.lineWidth = 1; g.beginPath(); g.moveTo(X(.2), Y(0)); g.lineTo(X(.2), Y(Math.log(5))); g.stroke(); g.setLineDash([]);
    g.fillStyle = NO.C.math; g.beginPath(); g.arc(X(p), Y(-Math.log(p)), 7, 0, 7); g.fill();
    g.fillStyle = NO.C.muted; g.font = '12px "JetBrains Mono",monospace'; g.textAlign = 'center'; [0, .2, .4, .6, .8, 1].forEach(v => g.fillText(v, X(v), H - 12)); g.textAlign = 'right'; [0, 1, 2, 3, 4].forEach(v => g.fillText(v, 34, Y(v) + 4)); g.textAlign = 'left'; g.fillText('guess 1/5 → 1.609', X(.2) + 6, Y(Math.log(5)) - 6);
    $('#trPV').textContent = p.toFixed(2);
    $('#trCeCalc').innerHTML = `L = −ln(${p.toFixed(2)}) = <span class="r">${(-Math.log(p)).toFixed(3)}</span>\n${p < .2 ? 'worse than guessing' : p < .5 ? 'better than guessing, still uncertain' : 'confident and right: small loss'}\nModel A's best validation loss 1.5267 ≈ average p_true of about e^−1.53 = 0.22 (geometric mean)`;
  };
  $('#trP').oninput = draw; NO.on('theme', () => { if (active) draw(); }); ceMount.draw = draw;
}
NO.views.train = {mount, show() { active = true; stepInfo(); drawFlow(0, 'idle'); $('#trPh').innerHTML = ['Forward pass', 'Loss', 'Backward pass', 'Adam update'].map((p, k) => `<span>${k + 1}. ${p}</span>`).join(''); resetLand(); ceMount.draw(); }, hide() { active = false; cancelAnimationFrame(raf); clearInterval(landTimer); }};
})();
