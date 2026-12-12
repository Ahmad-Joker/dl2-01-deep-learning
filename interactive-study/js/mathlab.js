/* =====================================================================
   Neural Odyssey · Maths playground
   Every calculator: editable inputs, formula, variables, step-by-step
   substitution, the answer and what it means. Starts from project values.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, clamp} = NO;
const f4 = v => Number.isInteger(v) ? fmt(v) : (+v.toFixed(4)).toString();

/* one calculator card */
function calc(box, spec) {
  const card = h('div', {class: 'card', id: 'calc-' + spec.id});
  const ins = spec.inputs.map(i => i.type === 'select' ? `<label>${i.label}<select data-k="${i.k}">${i.options.map(o => `<option ${String(o) === String(i.v) ? 'selected' : ''}>${o}</option>`).join('')}</select></label>` : `<label>${i.label}<input data-k="${i.k}" type="number" step="${i.step || 1}" value="${i.v}" inputmode="decimal"></label>`).join('');
  card.innerHTML = `<h3>${spec.title}</h3><div class="formula"><b>Formula</b><p>${spec.formula}</p></div><ul class="vars">${spec.vars.map(v => `<li>${v}</li>`).join('')}</ul><div class="calc-in">${ins}</div><div class="calc" data-o="steps"></div><div class="answer" data-o="ans"></div><p class="meaning" data-o="mean"></p><button class="btn sm" data-reset>Reset to project values</button>`;
  box.appendChild(card);
  const read = () => { const v = {}; $$('[data-k]', card).forEach(e => { v[e.dataset.k] = e.tagName === 'SELECT' ? e.value : parseFloat(e.value); }); return v; };
  const run = () => { try { const r = spec.compute(read()); $('[data-o=steps]', card).innerHTML = r.steps; $('[data-o=ans]', card).innerHTML = r.ans; $('[data-o=mean]', card).innerHTML = r.mean; } catch (e) { $('[data-o=steps]', card).textContent = 'Check the inputs: ' + e.message; } };
  $$('[data-k]', card).forEach(e => { e.oninput = run; e.onchange = run; });
  $('[data-reset]', card).onclick = () => { spec.inputs.forEach(i => { $(`[data-k="${i.k}"]`, card).value = i.v; }); run(); };
  run();
}

function mount(el) {
  el.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--math)">Explore · Mathematical playground</p><h1>Every formula of the project, with your numbers</h1>
   <p class="lede">All calculators start from the values of Model A. Change any input and the substitution and answer update. ${NO.badge('formula')}</p>
   <div class="card" id="archCard"></div>
   <h2 style="margin:26px 0 10px">Shapes and parameters</h2><div class="calcs" id="cShape"></div>
   <h2 style="margin:26px 0 10px">Inputs and outputs</h2><div class="calcs" id="cIO"></div>
   <h2 style="margin:26px 0 10px">Learning</h2><div class="calcs" id="cLearn"></div>
   <h2 style="margin:26px 0 10px">Metrics</h2><div class="card" id="cMetrics"></div></div>`;
  archBuilder();
  const SH = $('#cShape', el), IO = $('#cIO', el), LE = $('#cLearn', el);
  calc(SH, {id: 'out', title: 'Convolution output size', formula: 'O = ⌊(I + 2P − K<sub>eff</sub>) / S⌋ + 1, with K<sub>eff</sub> = d(K − 1) + 1',
    vars: ['I: input size along one axis', 'K: kernel size, d: dilation', 'P: padding per side (SAME at stride 1: P = (K<sub>eff</sub> − 1)/2)', 'S: stride'],
    inputs: [{k: 'I', label: 'I', v: 48}, {k: 'K', label: 'K', v: 3}, {k: 'd', label: 'd', v: 1}, {k: 'pad', label: 'padding', type: 'select', options: ['same', 'valid', 'custom'], v: 'same'}, {k: 'P', label: 'custom P', v: 1}, {k: 'S', label: 'S', v: 1}],
    compute: v => { const ke = v.d * (v.K - 1) + 1, P = v.pad === 'same' ? (ke - 1) / 2 : v.pad === 'valid' ? 0 : v.P, O = Math.floor((v.I + 2 * P - ke) / v.S) + 1;
      return {steps: `K_eff = ${v.d} × (${v.K} − 1) + 1 = <b>${ke}</b>\nP = ${v.pad === 'same' ? `(${ke} − 1)/2 = ${P}` : P}${v.pad === 'same' && v.S > 1 ? '   (Keras SAME with stride > 1 pads so that O = ⌈I/S⌉)' : ''}\nO = ⌊(${v.I} + 2·${P} − ${ke}) / ${v.S}⌋ + 1 = ⌊${v.I + 2 * P - ke} / ${v.S}⌋ + 1 = <span class="r">${O}</span>`,
        ans: O >= 1 ? `${O} × ${O}` : 'no valid output', mean: v.pad === 'same' && v.S === 1 ? 'SAME padding keeps the size: conv2 stays 48 × 48 in A and in A-D.' : `The kernel fits ${O} times along each axis.`}; }});
  calc(SH, {id: 'keff', title: 'Effective kernel size', formula: 'K<sub>eff</sub> = d (K − 1) + 1', vars: ['K − 1 gaps between the taps', 'each gap is d positions long', '+1 counts the last tap'],
    inputs: [{k: 'K', label: 'K', v: 3}, {k: 'd', label: 'd', v: 2}],
    compute: v => { const ke = v.d * (v.K - 1) + 1; return {steps: `K_eff = ${v.d} × (${v.K} − 1) + 1 = ${v.d} × ${v.K - 1} + 1 = <span class="r">${ke}</span>\nsampled positions per channel = K² = ${v.K * v.K}\nskipped positions = ${ke}² − ${v.K * v.K} = ${ke * ke - v.K * v.K}`, ans: `${ke} × ${ke} span, ${v.K * v.K} weights`, mean: 'A-D: the same 9 weights spread over a 5 × 5 area.'}; }});
  calc(SH, {id: 'cp', title: 'Convolution parameters', formula: 'N<sub>conv</sub> = (K<sub>h</sub> × K<sub>w</sub> × C<sub>in</sub> + 1) × C<sub>out</sub>', vars: ['K<sub>h</sub>, K<sub>w</sub>: kernel height and width', 'C<sub>in</sub>: input channels, C<sub>out</sub>: filters', '+1: one bias per filter', 'no image size and no dilation: weights are shared'],
    inputs: [{k: 'Kh', label: 'K_h', v: 3}, {k: 'Kw', label: 'K_w', v: 3}, {k: 'Ci', label: 'C_in', v: 16}, {k: 'Co', label: 'C_out', v: 32}],
    compute: v => { const per = v.Kh * v.Kw * v.Ci + 1, n = per * v.Co; return {steps: `(${v.Kh} × ${v.Kw} × ${v.Ci} + 1) × ${v.Co}\n= (${v.Kh * v.Kw * v.Ci} + 1) × ${v.Co}\n= ${per} × ${v.Co} = <span class="r">${fmt(n)}</span>`, ans: fmt(n), mean: `${fmt(per)} numbers per filter (${fmt(per - 1)} weights + bias), ${v.Co} filters.`}; }});
  calc(SH, {id: 'dp', title: 'Dense parameters', formula: 'N<sub>dense</sub> = (N<sub>in</sub> + 1) × N<sub>out</sub>', vars: ['N<sub>in</sub>: inputs per neuron', 'N<sub>out</sub>: neurons', '+1: bias'],
    inputs: [{k: 'i', label: 'N_in', v: 64}, {k: 'o', label: 'N_out', v: 32}],
    compute: v => ({steps: `(${v.i} + 1) × ${v.o} = ${v.i + 1} × ${v.o} = <span class="r">${fmt((v.i + 1) * v.o)}</span>`, ans: fmt((v.i + 1) * v.o), mean: 'Dense 32: 2,080. Predictions (32 → 5): 165.'})});
  calc(SH, {id: 'pool', title: 'Pooling output size', formula: 'O = ⌊(I − F) / S⌋ + 1 (no padding)', vars: ['I: input size', 'F: pool window (2)', 'S: stride (2)'],
    inputs: [{k: 'I', label: 'I', v: 96}, {k: 'F', label: 'F', v: 2}, {k: 'S', label: 'S', v: 2}],
    compute: v => { const O = Math.floor((v.I - v.F) / v.S) + 1; return {steps: `⌊(${v.I} − ${v.F}) / ${v.S}⌋ + 1 = ⌊${(v.I - v.F) / v.S}⌋ + 1 = <span class="r">${O}</span>\nparameters = 0`, ans: `${O} × ${O}`, mean: '96 → 48 → 24 → 12 in the three blocks.'}; }});
  calc(SH, {id: 'rf', title: 'Receptive field through the stack', formula: 'r<sub>out</sub> = r<sub>in</sub> + (K<sub>eff</sub> − 1) j<sub>in</sub>, j<sub>out</sub> = j<sub>in</sub> S; start r = 1, j = 1', vars: ['r: receptive field in input pixels', 'j: jump, input pixels between neighbouring positions', 'pooling: K = 2, S = 2'],
    inputs: [{k: 'd1', label: 'conv1 d', v: 1}, {k: 'd2', label: 'conv2 d', v: 1}, {k: 'd3', label: 'conv3 d', v: 1}],
    compute: v => { const a = NO.arch({dil: [v.d1, v.d2, v.d3]}); let r = 1; const lines = a.rows.filter(x => /conv|pool/.test(x.name)).map(x => { const ke = x.keff || 2, jin = x.name.startsWith('conv') ? x.jump / (x.stride || 1) : x.jump / 2, prev = r; r = x.rf; return `${x.name.padEnd(5)}: r = ${prev} + (${ke} − 1) × ${jin} = ${x.rf}   j → ${x.jump}`; }); return {steps: lines.join('\n') + `\n<span class="r">pool3 receptive field = ${a.rf} px</span>`, ans: `${a.rf} × ${a.rf} pixels`, mean: 'A: 22 px. A-D (conv2 d = 2): 26 px. About 7 and 9 original CIFAR pixels (÷3).'}; }});
  calc(IO, {id: 'norm', title: 'Normalization', formula: 'x<sub>A</sub> = x / 255 · x<sub>B</sub> = x / 127.5 − 1', vars: ['x: pixel value after resizing, 0–255', 'x<sub>A</sub>: scratch input in [0, 1]', 'x<sub>B</sub>: MobileNetV2 input in [−1, 1]'],
    inputs: [{k: 'x', label: 'x', v: 127.5, step: .5}],
    compute: v => ({steps: `x_A = ${v.x} / 255 = <span class="r">${(v.x / 255).toFixed(4)}</span>\nx_B = ${v.x} / 127.5 − 1 = <span class="r">${(v.x / 127.5 - 1).toFixed(4)}</span>\nwrong (both) = ${(v.x / 255).toFixed(4)} / 127.5 − 1 = ${(v.x / 255 / 127.5 - 1).toFixed(4)}`, ans: `${(v.x / 255).toFixed(4)} and ${(v.x / 127.5 - 1).toFixed(4)}`, mean: 'For x = 255 both give 1; for x = 0 they give 0 and −1.'})});
  calc(IO, {id: 'softmax', title: 'Softmax', formula: 'p<sub>k</sub> = e<sup>z<sub>k</sub></sup> / Σ<sub>j</sub> e<sup>z<sub>j</sub></sup>', vars: ['z<sub>k</sub>: logit (score) of class k', 'p<sub>k</sub>: probability, all positive, sum 1'],
    inputs: NO.CLS.map((c, i) => ({k: 'z' + i, label: `z ${c}`, v: [2, 1, .5, .2, -1][i], step: .1})),
    compute: v => { const z = NO.CLS.map((_, i) => v['z' + i]), e = z.map(Math.exp), s = e.reduce((a, b) => a + b), p = e.map(x => x / s), top = p.indexOf(Math.max(...p)); return {steps: z.map((x, i) => `e^${x} = ${e[i].toFixed(3)}`).join('   ') + `\nsum = ${s.toFixed(3)}\n` + p.map((x, i) => `p(${NO.CLS[i]}) = ${e[i].toFixed(3)} / ${s.toFixed(3)} = <span class="r">${x.toFixed(3)}</span>`).join('\n') + `\ncheck: Σp = ${p.reduce((a, b) => a + b).toFixed(6)}`, ans: `${NO.CLS[top]} (${(p[top] * 100).toFixed(1)}%)`, mean: 'The notebook example [2, 1, 0.5, 0.2, −1] gives [0.554, 0.204, 0.124, 0.092, 0.028]. Adding the same number to every logit changes nothing.'}; }});
  calc(LE, {id: 'ce', title: 'Sparse categorical cross-entropy', formula: 'L = −(1/N) Σ<sub>i</sub> ln p<sub>i, y<sub>i</sub></sub>', vars: ['p<sub>i,y<sub>i</sub></sub>: probability given to the true class of image i', 'N: images in the batch', 'ln: natural logarithm'],
    inputs: [{k: 'p1', label: 'p_true img 1', v: .8, step: .01}, {k: 'p2', label: 'img 2', v: .2, step: .01}, {k: 'p3', label: 'img 3', v: .5, step: .01}],
    compute: v => { const ps = [v.p1, v.p2, v.p3].filter(x => x > 0), ls = ps.map(x => -Math.log(x)), L = ls.reduce((a, b) => a + b) / ls.length; return {steps: ps.map((x, i) => `−ln(${x}) = ${ls[i].toFixed(3)}`).join('\n') + `\nL = (${ls.map(x => x.toFixed(3)).join(' + ')}) / ${ls.length} = <span class="r">${L.toFixed(3)}</span>`, ans: L.toFixed(3), mean: 'Confident and right (0.8) costs 0.223; uniform guessing (0.2) costs ln 5 = 1.609, where training started.'}; }});
  calc(LE, {id: 'gd', title: 'Gradient descent step', formula: 'θ ← θ − η ∇<sub>θ</sub>L', vars: ['θ: one weight', 'η: learning rate (0.001)', '∇<sub>θ</sub>L: gradient of the loss for that weight'],
    inputs: [{k: 't', label: 'θ', v: .4, step: .01}, {k: 'g', label: 'gradient', v: .2, step: .01}, {k: 'lr', label: 'η', v: .001, step: .0001}],
    compute: v => ({steps: `θ_new = ${v.t} − ${v.lr} × ${v.g} = ${v.t} − ${(v.lr * v.g).toPrecision(3)} = <span class="r">${+(v.t - v.lr * v.g).toFixed(8)}</span>`, ans: `${+(v.t - v.lr * v.g).toFixed(8)}`, mean: 'Positive gradient: the loss rises with θ, so θ goes down. Adam adapts this step per weight.'})});
  calc(LE, {id: 'adam', title: 'One Adam step (first update)', formula: 'm = β₁m + (1−β₁)g · v = β₂v + (1−β₂)g² · m̂ = m/(1−β₁ᵗ) · v̂ = v/(1−β₂ᵗ) · θ ← θ − η m̂ / (√v̂ + ε)', vars: ['defaults: β₁ = 0.9, β₂ = 0.999, ε = 10⁻⁷ (Keras)', 't = 1 on the first update', 'm, v start at 0'],
    inputs: [{k: 't', label: 'θ', v: .4, step: .01}, {k: 'g', label: 'gradient', v: .2, step: .01}, {k: 'lr', label: 'η', v: .001, step: .0001}],
    compute: v => { const m = .1 * v.g, vv = .001 * v.g * v.g, mh = m / .1, vh = vv / .001, step = v.lr * mh / (Math.sqrt(vh) + 1e-7); return {steps: `m = 0.1 × ${v.g} = ${m.toFixed(4)},  v = 0.001 × ${v.g}² = ${vv.toExponential(3)}\nm̂ = ${mh.toFixed(4)},  v̂ = ${vh.toFixed(4)}\nstep = ${v.lr} × ${mh.toFixed(4)} / (√${vh.toFixed(4)} + 1e−7) = ${step.toPrecision(4)}\nθ = ${v.t} − ${step.toPrecision(4)} = <span class="r">${+(v.t - step).toFixed(8)}</span>`, ans: `${+(v.t - step).toFixed(8)}`, mean: 'On the first step Adam moves every weight by about η (0.001) in the gradient\'s direction, whatever the gradient\'s size; plain gradient descent moved it by only η × 0.2.'}; }});
  metrics($('#cMetrics', el));
}

/* ---------- architecture builder ---------- */
const PROJECT = {f1: 16, f2: 32, f3: 64, d1: 1, d2: 1, d3: 1, k: 3, s1: 1, s2: 1, s3: 1, pad: 'same', img: 96, dense: 32, drop: .2};
let AB = {...PROJECT};
function archBuilder() {
  const card = $('#archCard');
  const fld = (k, l, step) => `<label>${l}<input data-a="${k}" type="number" value="${AB[k]}" step="${step || 1}" inputmode="decimal"></label>`;
  card.innerHTML = `<h2>Architecture builder</h2><p class="note">Change any setting; every shape, parameter count and receptive field is recomputed with the notebook's formulas. A change that would break the network is flagged.</p>
   <div class="calc-in">${fld('img', 'image size')}${fld('k', 'kernel K')}${fld('f1', 'conv1 filters')}${fld('f2', 'conv2 filters')}${fld('f3', 'conv3 filters')}${fld('d1', 'conv1 d')}${fld('d2', 'conv2 d')}${fld('d3', 'conv3 d')}${fld('s1', 'conv1 stride')}${fld('s2', 'conv2 stride')}${fld('s3', 'conv3 stride')}<label>padding<select data-a="pad"><option ${AB.pad === 'same' ? 'selected' : ''}>same</option><option ${AB.pad === 'valid' ? 'selected' : ''}>valid</option></select></label>${fld('dense', 'dense units')}${fld('drop', 'dropout', .05)}</div>
   <div class="row"><button class="btn" data-p="A">Reset to Model A</button><button class="btn" data-p="AD">Model A-D</button><span id="abSum" class="note"></span></div>
   <div class="scroll" style="margin-top:8px"><table class="t" id="abT"></table></div>`;
  $$('[data-a]', card).forEach(e => { e.oninput = e.onchange = () => { const v = e.tagName === 'SELECT' ? e.value : parseFloat(e.value); AB[e.dataset.a] = e.tagName === 'SELECT' ? v : (isFinite(v) ? v : AB[e.dataset.a]); paintAB(); }; });
  $$('[data-p]', card).forEach(b => { b.onclick = () => { AB = {...PROJECT, d2: b.dataset.p === 'AD' ? 2 : 1}; archBuilder(); }; });
  paintAB();
}
function paintAB() {
  const ref = NO.arch(), a = NO.arch({filters: [AB.f1, AB.f2, AB.f3], dil: [AB.d1, AB.d2, AB.d3], k: AB.k, stride: [AB.s1, AB.s2, AB.s3], pad: AB.pad, img: AB.img, dense: AB.dense, drop: AB.drop});
  $('#abT').innerHTML = `<tr><th class="l">Layer</th><th>Output shape</th><th>Model A shape</th><th class="l">Parameter formula</th><th>Params</th><th>Model A</th><th>RF (px)</th></tr>` + a.rows.map((r, i) => { const q = ref.rows[i], ch = q && (r.out.join() !== q.out.join() || r.params !== q.params); return `<tr class="${ch ? 'hl' : ''}"><td class="l">${r.name}</td><td>${r.out.map(v => v >= 1 ? v : `<span class="no">${v}</span>`).join(' × ')}</td><td>${q ? q.out.join(' × ') : ''}</td><td class="l"><code>${r.formula || '0'}</code></td><td>${fmt(r.params)}</td><td>${q ? fmt(q.params) : ''}</td><td>${r.rf || ''}</td></tr>`; }).join('') + `<tr class="sum"><td class="l">Total</td><td></td><td></td><td></td><td>${fmt(a.total)}</td><td>${fmt(ref.total)}</td><td>${a.rf}</td></tr>`;
  $('#abSum').innerHTML = !a.ok ? '<span class="no">A feature map shrank below 1 × 1: this network cannot be built.</span>' : a.total === 25829 ? `<span class="ok">25,829 parameters, the same as Model A.</span>` : `${fmt(a.total)} parameters (${a.total > 25829 ? '+' : ''}${fmt(a.total - 25829)} vs Model A).`;
}

/* ---------- metrics from an editable confusion matrix ---------- */
let CM = null, cmModel = 'A';
function metrics(card) {
  const avail = NO.D && NO.D.confusion ? Object.keys(NO.D.confusion) : [];
  const load = m => { CM = NO.D.confusion[m].map(r => r.slice()); cmModel = m; };
  if (avail.length) load('A'); else { CM = [[16, 2, 1, 1, 0], [2, 15, 2, 1, 0], [1, 2, 16, 0, 1], [0, 1, 1, 17, 1], [1, 0, 0, 2, 17]]; cmModel = 'handout'; }
  const paint = () => {
    const n = 5, tp = CM.map((r, i) => r[i]), row = CM.map(r => r.reduce((a, b) => a + b)), col = [0, 1, 2, 3, 4].map(j => CM.reduce((a, r) => a + r[j], 0)), N = row.reduce((a, b) => a + b), cor = tp.reduce((a, b) => a + b);
    const P = tp.map((t, i) => col[i] ? t / col[i] : 0), R = tp.map((t, i) => row[i] ? t / row[i] : 0), F = P.map((p, i) => p + R[i] ? 2 * p * R[i] / (p + R[i]) : 0), mF = F.reduce((a, b) => a + b) / n;
    card.innerHTML = `<h3>Accuracy, precision, recall, F1 and macro-F1</h3><p class="note">Rows = true class, columns = predicted. ${cmModel === 'handout' ? 'Teaching example from the support handout ' + NO.badge('illus') : `Starts from the measured test confusion matrix of <b>${cmModel}</b> (Jasmine's evaluation) ${NO.badge('measured')}`}. Edit any cell.</p>
     <div class="chips">${avail.map(m => `<button data-m="${m}" aria-pressed="${m === cmModel}">${m}</button>`).join('')}</div>
     <div class="grid2"><div><div class="numgrid" style="grid-template-columns:4.5em repeat(5,minmax(0,1fr));max-width:420px;font-size:13px"><span style="background:none"></span>${NO.CLS.map(c => `<span style="background:none;color:var(--muted)">${c}</span>`).join('')}${CM.map((r, i) => `<span style="background:none;color:var(--muted);justify-content:start">${NO.CLS[i]}</span>` + r.map((v, j) => `<input aria-label="true ${NO.CLS[i]}, predicted ${NO.CLS[j]}" data-c="${i},${j}" value="${v}" inputmode="numeric" style="width:100%;text-align:center;font:600 14px 'JetBrains Mono',monospace;border:1.5px solid ${i === j ? 'var(--ok)' : 'var(--line)'};border-radius:7px;padding:5px 0;background:var(--bg);color:var(--ink);min-height:38px">`).join('')).join('')}</div>
      <div class="formula" style="margin-top:12px"><b>Formulas</b><p>Accuracy = N<sub>correct</sub> / N · P<sub>k</sub> = TP/(TP+FP) · R<sub>k</sub> = TP/(TP+FN) · F1<sub>k</sub> = 2PR/(P+R) · macro-F1 = mean of the 5 F1</p></div></div>
      <div><div class="scroll"><table class="t"><tr><th class="l">Class</th><th>TP</th><th>FP</th><th>FN</th><th>Precision</th><th>Recall</th><th>F1</th></tr>${NO.CLS.map((c, i) => `<tr><td class="l">${c}</td><td>${tp[i]}</td><td>${col[i] - tp[i]}</td><td>${row[i] - tp[i]}</td><td>${P[i].toFixed(3)}</td><td>${R[i].toFixed(3)}</td><td><b>${F[i].toFixed(3)}</b></td></tr>`).join('')}</table></div>
      <div class="calc" style="margin-top:8px">Accuracy = ${cor} / ${N} = <span class="r">${(cor / N).toFixed(3)}</span>\nmacro-F1 = (${F.map(x => x.toFixed(3)).join(' + ')}) / 5 = <span class="r">${mF.toFixed(4)}</span>\nexample, ${NO.CLS[0]}: P = ${tp[0]}/${col[0]} = ${P[0].toFixed(3)}, R = ${tp[0]}/${row[0]} = ${R[0].toFixed(3)}</div>
      <p class="meaning">Macro-F1 gives each class equal weight. A class that is never predicted (precision undefined, set to 0) pulls macro-F1 below accuracy: in A's real matrix, bird is never predicted correctly.</p></div></div>`;
    $$('input[data-c]', card).forEach(inp => { inp.onchange = () => { const [i, j] = inp.dataset.c.split(',').map(Number), v = parseInt(inp.value, 10); CM[i][j] = isFinite(v) && v >= 0 ? v : 0; cmModel = 'edited'; paint(); }; });
    $$('.chips button', card).forEach(b => { b.onclick = () => { load(b.dataset.m); paint(); }; });
  };
  paint();
}
NO.views.math = {mount, show(arg) { const t = arg === 'metrics' ? $('#cMetrics') : arg ? $('#calc-' + arg) : null; if (t) setTimeout(() => t.scrollIntoView({block: 'start'}), 30); }};
})();
