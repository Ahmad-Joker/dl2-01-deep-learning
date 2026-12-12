/* =====================================================================
   Neural Odyssey · "Try it" demos inside every layer panel
   Each demo uses the selected model and passenger image. Real values are
   labelled "Computed from real weights"; anything else says Illustration.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, num, clamp} = NO;

/* Keras RandomRotation: rotate about the centre, bilinear, reflect fill (fill_mode="reflect") */
NO.rotateFlip = (x, n, deg, flip) => {
  const out = new Float32Array(n * n * 3), a = -deg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), c0 = (n - 1) / 2;
  const refl = v => { const p = 2 * n; v = ((v % p) + p) % p; return v >= n ? p - 1 - v : v; };   // reflect (d c b a | a b c d | d c b a)
  for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
    const dx = xx - c0, dy = y - c0;
    let sx = ca * dx - sa * dy + c0, sy = sa * dx + ca * dy + c0;
    if (flip) sx = n - 1 - sx;
    const x0 = Math.floor(sx), y0 = Math.floor(sy), tx = sx - x0, ty = sy - y0;
    const X0 = refl(x0), X1 = refl(x0 + 1), Y0 = refl(y0), Y1 = refl(y0 + 1);
    for (let c = 0; c < 3; c++) {
      const v = (x[(Y0 * n + X0) * 3 + c] * (1 - tx) + x[(Y0 * n + X1) * 3 + c] * tx) * (1 - ty) + (x[(Y1 * n + X0) * 3 + c] * (1 - tx) + x[(Y1 * n + X1) * 3 + c] * tx) * ty;
      out[(y * n + xx) * 3 + c] = v;
    }
  }
  return out;
};

/* small reusable pieces */
NO.probBars = (p, truth) => `<div class="bars">${NO.CLS.map((c, i) => `<div class="bar"><span><span class="cdot" style="background:var(--${c})"></span>${c}${i === truth ? ' ✓' : ''}</span><div class="tr"><i style="width:${(p[i] * 100).toFixed(1)}%;background:var(--${c})"></i></div><b>${(p[i] * 100).toFixed(1)}%</b></div>`).join('')}</div>`;
NO.kernelHTML = (vals, cls = '') => { const lo = Math.min(...vals), hi = Math.max(...vals), m = Math.max(Math.abs(lo), Math.abs(hi)) || 1; return `<div class="numgrid ${cls}" style="grid-template-columns:repeat(3,3.4em)">${vals.map(v => `<span style="background:${v >= 0 ? NO.rgba(NO.C.conv, Math.abs(v) / m * .6) : NO.rgba(NO.C.no, Math.abs(v) / m * .6)}">${v.toFixed(2)}</span>`).join('')}</div>`; };
const sampleNote = () => { const r = NO.M[S.sample]; return `<p class="note">Image <b>${r.id}</b> (${NO.CLS[r.label]}, ${r.split}) · ${NO.MODELS[S.model].label} ${NO.badge('computed')}</p>`; };

const DEMOS = {
  dataset(el) {
    el.innerHTML += `<div class="bars">${NO.CIFAR10.map((c, i) => { const mine = i >= 2 && i <= 6; return `<div class="bar"><span style="${mine ? 'font-weight:700' : 'color:var(--muted)'}">${i} ${c}</span><div class="tr"><i style="width:100%;background:${mine ? 'var(--prep)' : 'var(--line)'}"></i></div><b>6,000</b></div>`; }).join('')}</div><p class="note">Every CIFAR-10 class has 6,000 images (5,000 train + 1,000 test). DL2-01 uses classes 2–6 and selects 100 of each. <a href="#dataset">Open the dataset lab</a></p>`;
  },
  remap(el) {
    el.innerHTML += `<div class="scroll"><table class="t"><tr><th>Class</th><th>Original ID</th><th>→ New label</th><th>Softmax output</th></tr>${NO.CLS.map((c, i) => `<tr><td><span class="cdot" style="background:var(--${c})"></span>${c}</td><td>${i + 2}</td><td><b>${i}</b></td><td>p[${i}]</td></tr>`).join('')}</table></div><p class="note">Loaded from <code>data/label_map.json</code>: ${esc(JSON.stringify(NO.D.label_map.original_to_new))} ${NO.badge('measured')}</p>`;
  },
  split(el) {
    const cnt = s => NO.CLS.map((c, i) => NO.M.filter(r => r.split === s && r.label === i).length);
    el.innerHTML += `<div class="scroll"><table class="t"><tr><th>Split</th>${NO.CLS.map(c => `<th>${c}</th>`).join('')}<th>Total</th><th class="l">From</th></tr>${['train', 'val', 'test'].map(s => `<tr><td>${s}</td>${cnt(s).map(v => `<td>${v}</td>`).join('')}<td><b>${cnt(s).reduce((a, b) => a + b)}</b></td><td class="l">official ${s === 'test' ? 'test' : 'train'}</td></tr>`).join('')}</table></div><p class="note">Counted from the real manifest ${NO.badge('measured')} · <a href="#dataset">watch the split animation</a></p>`;
  },
  resize(el) {
    const c32 = NO.thumb(S.sample), c96 = NO.rgbCanvas(NO.x255(S.sample), 96);
    el.innerHTML += `<div class="figrow"><figure><canvas id="dz32"></canvas><figcaption>original 32 × 32</figcaption></figure><figure><canvas id="dz96"></canvas><figcaption>bilinear 96 × 96 (each pixel a mix of 4)</figcaption></figure></div>${sampleNote()}`;
    const a = $('#dz32', el); a.width = a.height = 32; a.getContext('2d').drawImage(c32, 0, 0);
    const b = $('#dz96', el); b.width = b.height = 96; b.getContext('2d').drawImage(c96, 0, 0);
  },
  normalize(el) {
    el.innerHTML += `<label class="field">Pixel value x after resizing <input type="range" class="range" min="0" max="255" step="0.5" value="127.5" id="dnx"></label><div class="calc" id="dnout"></div>`;
    const upd = () => { const x = +$('#dnx', el).value; $('#dnout', el).innerHTML = `x            = <b>${x.toFixed(1)}</b>\nModel A/A-D  = x / 255       = <span class="r">${(x / 255).toFixed(4)}</span>\nMobileNetV2  = x / 127.5 − 1 = <span class="r">${(x / 127.5 - 1).toFixed(4)}</span>\nWRONG (both) = (x/255)/127.5 − 1 = <span style="color:var(--no)">${(x / 255 / 127.5 - 1).toFixed(4)}</span>`; };
    $('#dnx', el).oninput = upd; upd();
  },
  augment(el) {
    el.innerHTML += `<div class="row"><label class="field" style="flex:1">Rotation <span id="darv">0°</span><input type="range" class="range" min="-10" max="10" step="0.5" value="0" id="dar"></label><button class="btn sm" id="daf" aria-pressed="false">Flip: off</button><button class="btn sm" id="darnd">Random, like training</button></div><div class="figrow"><figure><canvas id="da0" width="96" height="96"></canvas><figcaption>validation view (never augmented)</figcaption></figure><figure><canvas id="da1" width="96" height="96"></canvas><figcaption>one training view</figcaption></figure></div><p class="note">Browser re-implementation of Keras' flip and rotation (bilinear, reflect fill) ${NO.badge('sim')}</p>`;
    const x = NO.x255(S.sample); $('#da0', el).getContext('2d').drawImage(NO.rgbCanvas(x, 96), 0, 0);
    let flip = false; const upd = () => { const d = +$('#dar', el).value; $('#darv', el).textContent = d.toFixed(1) + '°'; $('#da1', el).getContext('2d').drawImage(NO.rgbCanvas(NO.rotateFlip(x, 96, d, flip), 96), 0, 0); $('#daf', el).textContent = 'Flip: ' + (flip ? 'on' : 'off'); $('#daf', el).setAttribute('aria-pressed', flip); };
    $('#dar', el).oninput = upd; $('#daf', el).onclick = () => { flip = !flip; upd(); };
    $('#darnd', el).onclick = () => { flip = Math.random() < .5; $('#dar', el).value = (Math.random() * 20 - 10).toFixed(1); upd(); };
    upd();
  },
  conv(el, layer) {
    const [H, , C] = NO.SHAPES[layer], show = Math.min(C, 16), order = NO.topChannels(S.model, S.sample, layer, C).slice(0, show);
    el.innerHTML += `${sampleNote()}<p class="note" style="margin:0">${show < C ? `The ${show} most active of ${C} maps` : `All ${C} maps`}, brightest first. Tap one to see it large with its learned kernel.</p><div class="tiles" id="dct"></div><div id="dcsel"></div>`;
    const box = $('#dct', el);
    order.forEach((c, k) => { const b = h('button', {type: 'button', 'aria-pressed': k === 0 ? 'true' : 'false', 'aria-label': `${layer} map ${c}`}); const cv = NO.newCanvas(H); cv.getContext('2d').drawImage(NO.featureCanvas(S.model, S.sample, layer, c), 0, 0); b.appendChild(cv); b.appendChild(h('span', null, c)); b.onclick = () => { $$('button', box).forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); sel(c); }; box.appendChild(b); });
    const sel = c => {
      const f = NO.forward(S.model, S.sample), st = NO.stats(NO.channel(f[layer], H, C, c)), w = NO.weightsFor(S.model)[layer], cin = w.kshape[2], cout = w.kshape[3];
      let kern = '';
      if (layer === 'conv1') {
        kern = `<div class="row" style="align-items:flex-start;gap:14px">${['R', 'G', 'B'].map((ch, ci) => `<div><div class="note">${ch} weights</div>${NO.kernelHTML([0, 1, 2, 3, 4, 5, 6, 7, 8].map(t => w.k[(t * cin + ci) * cout + c]))}</div>`).join('')}</div><p class="note">bias = ${w.b[c].toFixed(4)} · 27 weights + 1 bias = 28 per filter</p>`;
      } else {
        let best = 0, bv = -1; for (let ci = 0; ci < cin; ci++) { let s = 0; for (let t = 0; t < 9; t++) s += Math.abs(w.k[(t * cin + ci) * cout + c]); if (s > bv) { bv = s; best = ci; } }
        kern = `<div class="note">The 3 × 3 slice for input channel ${best} (its strongest of ${cin}); the filter has ${9 * cin} weights + 1 bias.</div>${NO.kernelHTML([0, 1, 2, 3, 4, 5, 6, 7, 8].map(t => w.k[(t * cin + best) * cout + c]))}`;
      }
      $('#dcsel', el).innerHTML = `<div class="row" style="align-items:flex-start;gap:14px;margin-top:8px"><canvas class="pixc" id="dcbig" width="${H}" height="${H}" style="width:150px"></canvas><div style="flex:1;min-width:160px"><b>${layer} · map ${c}</b><div class="note">min ${st.min.toFixed(3)} · max ${st.max.toFixed(3)} · mean ${st.mean.toFixed(3)} · ${(st.zeros * 100).toFixed(0)}% zero after ReLU</div>${kern}</div></div>`;
      $('#dcbig', el).getContext('2d').drawImage(NO.featureCanvas(S.model, S.sample, layer, c), 0, 0);
    };
    sel(order[0]);
  },
  pool(el, layer) {
    const src = layer === 'pool1' ? 'conv1' : layer === 'pool2' ? 'conv2' : 'conv3', [H, , C] = NO.SHAPES[src], f = NO.forward(S.model, S.sample), c = NO.topChannels(S.model, S.sample, src, 1)[0], m = NO.channel(f[src], H, C, c);
    let by = 0, bx = 0, bv = -1; for (let y = 0; y + 4 <= H; y += 2) for (let x = 0; x + 4 <= H; x += 2) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += m[(y + j) * H + x + i]; if (s > bv) { bv = s; by = y; bx = x; } }
    const cell = (y, x) => m[(by + y) * H + bx + x];
    const inG = [], outG = [];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const wy = y >> 1, wx = x >> 1, mx = Math.max(cell(2 * wy, 2 * wx), cell(2 * wy, 2 * wx + 1), cell(2 * wy + 1, 2 * wx), cell(2 * wy + 1, 2 * wx + 1)); inG.push(`<span style="${cell(y, x) === mx ? 'outline:2.5px solid var(--math);outline-offset:-2.5px;' : ''}background:${NO.rgba(['#2a6', '#46d9ff', '#ff5fc8', '#ffc145'][wy * 2 + wx], .15)}">${cell(y, x).toFixed(2)}</span>`); }
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) outG.push(`<span style="background:${NO.rgba(['#2a6', '#46d9ff', '#ff5fc8', '#ffc145'][y * 2 + x], .25)}"><b>${Math.max(cell(2 * y, 2 * x), cell(2 * y, 2 * x + 1), cell(2 * y + 1, 2 * x), cell(2 * y + 1, 2 * x + 1)).toFixed(2)}</b></span>`);
    el.innerHTML += `${sampleNote()}<p class="note" style="margin-top:0">A real 4 × 4 corner of ${src} map ${c} (rows ${by}–${by + 3}, columns ${bx}–${bx + 3}). The outlined value in each coloured window survives.</p><div class="row" style="gap:16px"><div class="numgrid" style="grid-template-columns:repeat(4,3.6em)">${inG.join('')}</div><span style="font-size:24px;color:var(--muted)">→</span><div class="numgrid" style="grid-template-columns:repeat(2,3.6em)">${outG.join('')}</div></div>`;
  },
  dilation(el) {
    const taps = d => { const n = 7, c = 3, on = new Set(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) on.add((c + j * d) * n + c + i * d); return `<div class="taps ${d > 1 ? 'd' : ''}" style="grid-template-columns:repeat(7,16px)">${Array.from({length: 49}, (_, k) => { const y = Math.floor(k / 7), x = k % 7, inSpan = Math.abs(y - c) <= d && Math.abs(x - c) <= d; return `<i class="${on.has(k) ? 'on' : inSpan ? 'span' : ''}"></i>`; }).join('')}</div>`; };
    const c2 = m => NO.featureCanvas(m, S.sample, 'conv2', NO.topChannels(m, S.sample, 'conv2', 1)[0]);
    el.innerHTML += `<div class="vs"><div class="a"><h3>A · d = 1</h3>${taps(1)}<p class="note">9 taps, span 3 × 3</p><canvas class="pixc" id="ddA" width="48" height="48" style="width:110px"></canvas></div><div class="d"><h3>A-D · d = 2</h3>${taps(2)}<p class="note">9 taps, span 5 × 5</p><canvas class="pixc" id="ddD" width="48" height="48" style="width:110px"></canvas></div></div><p class="note">Bottom: the most active conv2 map of each trained model for the same image ${NO.badge('computed')} · <a href="#dilation">open the full comparison</a></p>`;
    $('#ddA', el).getContext('2d').drawImage(c2('A'), 0, 0); $('#ddD', el).getContext('2d').drawImage(c2('A-D'), 0, 0);
  },
  rf(el) {
    el.innerHTML += `<div class="vs"><div class="a"><h3>${NO.rfTheory('A', 'pool3')} px</h3><p class="note">Model A, one pool3 position</p></div><div class="d"><h3>${NO.rfTheory('A-D', 'pool3')} px</h3><p class="note">Model A-D, one pool3 position</p></div></div><p class="note">r<sub>out</sub> = r<sub>in</sub> + (K<sub>eff</sub> − 1) · j<sub>in</sub>, j<sub>out</sub> = j<sub>in</sub> · S ${NO.badge('formula')} · <a href="#dilation">explore the receptive field on the real image</a></p>`;
  },
  gap(el) {
    const f = NO.forward(S.model, S.sample), g = Array.from(f.gap), mx = Math.max(...g) || 1;
    el.innerHTML += `${sampleNote()}<svg viewBox="0 0 640 120" style="width:100%;height:auto" role="img" aria-label="64 averages">${g.map((v, i) => `<rect x="${i * 10}" y="${110 - v / mx * 100}" width="8" height="${v / mx * 100}" fill="var(--math)"><title>channel ${i}: ${v.toFixed(4)}</title></rect>`).join('')}<line x1="0" x2="640" y1="110" y2="110" stroke="var(--line)"/></svg><p class="note">The 64 averages of the 12 × 12 pool3 maps. ${g.filter(v => v === 0).length} channels are exactly 0 (dead for this image). Largest: channel ${g.indexOf(Math.max(...g))} = ${Math.max(...g).toFixed(3)}.</p>`;
  },
  dense(el) {
    const f = NO.forward(S.model, S.sample), a = Array.from(f.dense32), mx = Math.max(...a) || 1;
    el.innerHTML += `${sampleNote()}<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:6px;max-width:320px">${a.map((v, i) => `<i title="neuron ${i}: ${v.toFixed(3)}" style="aspect-ratio:1;border-radius:50%;display:block;background:${v > 0 ? NO.rgba(NO.C.math, .2 + .8 * v / mx) : 'transparent'};border:1.5px solid ${v > 0 ? 'var(--math)' : 'var(--line)'}"></i>`).join('')}</div><p class="note">${a.filter(v => v > 0).length} of 32 neurons are active (ReLU &gt; 0) for this image; the strongest is ${mx.toFixed(3)}.</p>`;
  },
  dropout(el) {
    const f = NO.forward(S.model, S.sample), a = Array.from(f.dense32), mx = Math.max(...a) || 1; let seed = 1;
    el.innerHTML += `<div class="row"><button class="btn sm" id="ddm">Draw a training mask</button><button class="btn sm" id="ddi">Inference (no mask)</button></div><div id="ddv"></div><p class="note">The activations are real; the masks are random draws for illustration ${NO.badge('illus')}</p>`;
    const paint = mask => { $('#ddv', el).innerHTML = `<div style="display:grid;grid-template-columns:repeat(8,1fr);gap:6px;max-width:320px;margin-top:8px">${a.map((v, i) => { const off = mask && mask[i]; const val = off ? 0 : (mask ? v * 1.25 : v); return `<i title="${val.toFixed(3)}" style="aspect-ratio:1;border-radius:50%;display:block;${off ? 'border:2px dashed var(--no);opacity:.6' : `background:${val > 0 ? NO.rgba(NO.C.math, .2 + .8 * Math.min(1, val / mx)) : 'transparent'};border:1.5px solid var(--math)`}"></i>`; }).join('')}</div><p class="note">${mask ? `${mask.filter(Boolean).length} of 32 set to 0; survivors × 1.25` : 'At inference every value passes unchanged.'}</p>`; };
    $('#ddm', el).onclick = () => { const R = NO.rng(seed++ * 7919); paint(a.map(() => R() < .2)); }; $('#ddi', el).onclick = () => paint(null); paint(null);
  },
  softmax(el) {
    const f = NO.forward(S.model, S.sample), kp = NO.kerasProbs(S.model, S.sample), r = NO.M[S.sample];
    const diff = kp ? Math.max(...f.probs.map((p, i) => Math.abs(p - kp[i]))) : null;
    el.innerHTML += `${sampleNote()}<div class="calc">logits z = [${Array.from(f.logits).map(v => v.toFixed(3)).join(', ')}]</div>${NO.probBars(f.probs, r.label)}<p class="note">${kp ? `Keras gave [${kp.map(v => v.toFixed(4)).join(', ')}] for this image: largest difference ${diff.toExponential(1)} ${diff < 1e-3 ? '<span class="ok">match</span>' : '<span class="no">mismatch</span>'}` : ''}</p>`;
  },
  loss(el) {
    const f = NO.forward(S.model, S.sample), r = NO.M[S.sample], p = f.probs[r.label];
    el.innerHTML += `${sampleNote()}<div class="calc">true class = ${NO.CLS[r.label]} (label ${r.label})\np(true) = <b>${p.toFixed(4)}</b>\nL = −ln(${p.toFixed(4)}) = <span class="r">${(-Math.log(p)).toFixed(4)}</span></div><label class="field" style="margin-top:8px">Try another probability for the true class <input type="range" class="range" min="0.01" max="0.99" step="0.01" value="${p.toFixed(2)}" id="dlp"></label><div class="calc" id="dlo"></div>`;
    const upd = () => { const q = +$('#dlp', el).value; $('#dlo', el).innerHTML = `−ln(${q.toFixed(2)}) = <span class="r">${(-Math.log(q)).toFixed(3)}</span>   ${q < .2 ? '(worse than guessing: ln 5 = 1.609)' : q > .8 ? '(confident and correct: small loss)' : ''}`; };
    $('#dlp', el).oninput = upd; upd();
  },
  backprop(el) {
    el.innerHTML += `<div class="big"><div><b>19</b><span>updates per epoch (⌈300/16⌉)</span></div><div><b>228</b><span>updates in 12 epochs</span></div><div><b>25,829</b><span>gradients per update</span></div></div><p class="note"><a href="#train">Watch forward and backward passes in the learning simulator</a></p>`;
  },
  curve(el) {
    el.innerHTML += `<canvas id="dcv" style="width:100%;height:auto;aspect-ratio:560/300"></canvas><p class="note">Validation loss of A and A-D; dots mark the saved best epoch ${NO.badge('measured')}</p>`;
    requestAnimationFrame(() => NO.drawCurves && NO.drawCurves($('#dcv', el), ['A', 'A-D'], 'val_loss'));
  }
};

/* fill every .demo-slot inside root */
NO.mountDemos = root => {
  $$('.demo-slot', root).forEach(el => {
    const fn = DEMOS[el.dataset.demo]; if (!fn || !NO.PIX[S.sample]) return;
    try { fn(el, el.dataset.layer); } catch (e) { console.error(e); el.innerHTML += `<p class="missing">Demo unavailable: ${esc(e.message)}</p>`; }
  });
};
})();
