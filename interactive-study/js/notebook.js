/* =====================================================================
   Neural Odyssey · Notebook explorer
   The real Ahmad_Model_A_AD.ipynb, section by section: original code and
   its saved output, a study note per important cell, and a line explainer
   (tap any line). The code shown is never edited.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S} = NO;

/* study notes for the important code cells: what, variables, why, formula, mistakes, question, and links into the site */
const NOTES = {
  3: {what: 'Imports every library once at the top: NumPy and pandas for arrays and tables, Matplotlib for figures, TensorFlow/Keras for the models and TFDS for CIFAR-10.', why: 'One import cell makes the environment explicit and lets the notebook run top to bottom.', mistake: 'Importing inside later cells hides dependencies; forgetting to hide the TF start-up log fills the output with noise.', q: 'Why is TensorFlow Datasets used instead of downloading CIFAR-10 by hand?|It gives a versioned dataset (cifar10 3.0.2) with stable IDs, so the manifest can point to exact images.'},
  5: {what: 'Sets the team seed 2033, turns on deterministic TensorFlow kernels and defines every experiment constant: classes, label map, 60/20/20 per class, 96 × 96, batch 16, 12 epochs, learning rate 0.001, and relative paths.', vars: ['SEED = 2033 (assigned)', 'LABEL_MAP {2:0, 3:1, 4:2, 5:3, 6:4}', 'BATCH_SIZE 16 · EPOCHS 12 · LEARNING_RATE 0.001', 'FORCE_RETRAIN False: load the saved checkpoints'], why: 'All settings in one place: anybody can see and change the experiment, and the seed makes splits, initial weights and shuffling reproducible.', mistake: 'Hard-coding absolute paths (C:/Users/…) breaks the notebook on a teammate\'s computer.', q: 'Does the seed guarantee identical results on another computer?|No. It makes random choices identical; floating-point kernels and hardware can still differ slightly. Determinism is enabled for the same machine.', link: ['dataset', 'Dataset lab']},
  9: {what: 'Loads CIFAR-10 version 3.0.2 through TFDS, both official splits, with dataset info (class names, sizes, citation).', why: 'Pinning the version guarantees the same images in the same order, which the manifest depends on.', q: 'What does as_supervised / with_info give you?|Image–label pairs and the metadata object used for class names and sizes.'},
  10: {what: 'Converts the TFDS datasets to NumPy arrays: 50,000 + 10,000 images of 32 × 32 × 3 uint8, plus labels and TFDS IDs.', why: 'NumPy arrays make it easy to index by original position, hash images and build the split.'},
  15: {what: 'Checks every assigned class ID against TFDS\'s own names and builds the remapping table 2–6 → 0–4.', formula: 'new_label = LABEL_MAP[original_label]', why: 'A 5-unit softmax with sparse categorical cross-entropy needs labels 0 … 4. Label 5 or 6 would be out of range.', mistake: 'Training directly with labels 2–6 crashes or silently learns the wrong mapping.', q: 'Why not keep the original IDs?|The output layer has 5 units indexed 0–4; the loss looks up p[label], so labels must be 0–4.', link: ['dataset', 'Remapping']},
  18: {what: 'Helper functions: SHA-256 of an image\'s bytes (exact duplicates), the 64-bit difference hash (near duplicates) and the Hamming distance between hashes.', formula: 'dHash: grey 9 × 8 thumbnail, bit = left pixel > right pixel (64 bits)', why: 'CIFAR-10 contains some near-duplicates; one copy in train and one in test would leak the answer.', link: ['dataset', 'Leakage checks']},
  19: {what: 'Builds the 500-image manifest with the seed: per class, a random permutation of candidates; the first 20 accepted test images from the official test split; then 80 development images from the official train split (first 60 → train, next 20 → val). Duplicates are skipped.', vars: ['rng = np.random.default_rng(2033)', 'plan: test first, then train', 'selected_hashes / selected_dhashes: everything accepted so far', 'skipped: rejected duplicates (0 in the run)'], formula: 'per class: 20 test + 60 train + 20 val = 100; × 5 classes = 500', why: 'Sampling without replacement, inside each class (stratified), with duplicate rejection across everything already chosen.', mistake: 'Using rng.choice with replacement can pick the same image twice; splitting before de-duplication can leak.', q: 'Why are the test images chosen first?|So that duplicate rejection protects the test set: development images that resemble an accepted test image are skipped.', link: ['dataset', 'Split animation']},
  20: {what: 'If the manifest already exists, it is reused unchanged (locked); otherwise it is created once and saved.', why: 'The whole team trains and evaluates on exactly the same 500 images.'},
  22: {what: 'Loads the exact images of one split by original index and checks each TFDS ID and SHA-256 against the manifest.', why: 'Proof that the images in memory are the ones the manifest names.'},
  23: {what: 'Regenerates the manifest from the seed and compares it with the saved file.', why: 'Shows the split is reproducible from seed 2033, not hand-picked.'},
  26: {what: 'Sixteen data checks: counts per split and class, no shared SHA-256 or TFDS IDs between splits, label range, original-split rules, minimum cross-split dHash distance, and more. Saves data_validation.json.', why: 'Leakage and imbalance silently invalidate every later result; these assertions fail loudly instead.', q: 'What was the closest pair of images across splits?|9 bits apart (out of 64): different photographs, so no near-duplicate leak.', link: ['dataset', 'Leakage checks']},
  35: {what: 'Resizes 32 × 32 to 96 × 96 with bilinear interpolation, keeps a float32 [0, 255] copy (for MobileNetV2) and makes the scratch input x / 255.', formula: 'x_A = x / 255 ∈ [0, 1]', why: 'Bigger feature maps for three pooling stages, and the same image size as the transfer models. Upsampling adds no new detail.', mistake: 'Normalizing twice, or giving MobileNetV2 the /255 version.', q: 'Does resizing to 96 × 96 add information?|No. Bilinear interpolation only creates smooth in-between pixels from the 32 × 32 original.', link: ['prep', 'Preprocessing lab']},
  37: {what: 'Prints MobileNetV2\'s preprocess_input on 0, 127.5, 255 to prove the [−1, 1] scaling.', formula: 'preprocess_input(x) = x / 127.5 − 1', link: ['prep', 'Preprocessing lab']},
  41: {what: 'The augmentation block: RandomFlip("horizontal") and RandomRotation(10/360) inside the training tf.data pipeline only; shuffling with the seed.', vars: ['factor 10/360: a fraction of a full turn, ±10°', 'fill_mode "reflect"'], why: 'Mirrored or slightly rotated animals are still the same class, so the model sees more variety without new labels.', mistake: 'Augmenting validation or test makes their scores random from run to run.', q: 'Why is augmentation not applied to validation data?|Validation must be fixed so val_loss is comparable across epochs and checkpoint selection is deterministic.', link: ['prep', 'Augmentation']},
  45: {what: 'build_cnn: the whole scratch architecture. Three Conv2D(3 × 3, SAME, ReLU) + MaxPool(2) blocks with 16, 32, 64 filters, global average pooling, Dense 32 ReLU, Dropout 0.2 and Dense 5 softmax. Only conv2\'s dilation_rate is a parameter.', vars: ['conv2_dilation = 1 → Model A', 'conv2_dilation = 2 → Model A-D'], formula: 'params = (3·3·C_in + 1)·C_out per conv; total 25,829', why: 'One function for both models guarantees they differ in exactly one setting: a controlled experiment.', mistake: 'Building A-D by copying the code and changing something else by accident (filters, padding…).', q: 'What is the only difference between A and A-D?|conv2 dilation_rate 1 vs 2. Every other layer, shape and parameter is identical.', link: ['map', 'Network map']},
  46: {what: 'Builds Model A after resetting the seed and prints its summary (shapes and 25,829 parameters).', link: ['map', 'Network map']},
  49: {what: 'Builds Model A-D with dilation 2 after the same seed reset.', link: ['dilation', 'A vs A-D']},
  50: {what: 'Checks that A and A-D start from identical initial weights.', why: 'Because dilation does not change any weight shape, the same seed gives exactly the same starting point: only the dilation differs.'},
  54: {what: 'Computes the architecture table with the formulas and compares every row with Keras\'s own counts.', link: ['math', 'Calculators']},
  58: {what: 'Receptive field and jump per layer for both models.', formula: 'r_out = r_in + (K_eff − 1)·j_in, j_out = j_in·S', q: 'What is the receptive field at pool3?|A: 22 × 22 pixels; A-D: 26 × 26 pixels of the 96 × 96 input.', link: ['dilation', 'Receptive-field explorer']},
  61: {what: 'Assertions on parameters, shapes, dilation settings and softmax sums.', why: 'Executable proof of the claims in the report.'},
  64: {what: 'Numerical checks: −ln(0.8), −ln(0.2), ln 5, one gradient-descent step, softmax of [2, 1, 0.5, 0.2, −1] and Keras\'s cross-entropy.', link: ['math', 'Calculators']},
  66: {what: 'train_scratch_cnn: reset the seed, build, compile with Adam(0.001) and sparse categorical cross-entropy, ModelCheckpoint on val_loss (save best only), fit for 12 epochs and record time and history.', vars: ['monitor="val_loss", mode="min"', 'save_best_only=True', 'TRAIN_MODELS: retrain only if a saved file is missing'], why: 'The best checkpoint is chosen with validation data only; the test set is never involved.', mistake: 'Monitoring test loss, or saving the last epoch instead of the best.', q: 'Which data decides the checkpoint?|Validation loss (100 validation images). The test split is used only once, in Jasmine\'s final evaluation.', link: ['train', 'Training simulator']},
  67: {what: 'Trains (or loads) Model A. The saved log shows 12 epochs and when the checkpoint was updated.', link: ['results', 'Results']},
  69: {what: 'Trains (or loads) Model A-D the same way.', link: ['results', 'Results']},
  71: {what: 'Summarizes each run: best epoch (minimum val_loss), metrics at that epoch, final metrics, time, parameters, checkpoint path.', link: ['results', 'Results']},
  72: {what: 'Plots the learning curves of A and A-D.', link: ['results', 'Learning curves']},
  75: {what: 'Reloads both checkpoints and verifies: file exists, loads, 25,829 parameters, correct dilation, output shape, softmax sums to 1, and the validation loss matches the recorded best.', link: ['results', 'Checkpoint verification']},
  79: {what: 'Handover code for Adham and Jasmine: load the exact split from the manifest, verifying IDs and hashes.', why: 'Transfer learning and evaluation use the same 500 images.'}
};

/* study notes for the teammates' notebooks */
const NOTES_TEAM = {
  adham: {
    10: {what: 'Your handover function, copied unchanged: B0 and B1 train on exactly the same 300 / 100 / 100 images as Model A.', link: ['dataset', 'Dataset lab']},
    14: {what: 'MobileNetV2 preprocessing: x / 127.5 − 1 maps [0, 255] to [−1, 1], the scale the ImageNet weights were trained on. The asserts stop double scaling.', link: ['transfer', 'Adham\'s lab']},
    23: {what: 'build_model_b0: the ImageNet MobileNetV2 without its top, frozen (trainable = False), called with training=False, followed by the same kind of head as your models.', formula: 'head: (1280 + 1) × 32 + (32 + 1) × 5 = 41,157 trainable parameters', link: ['transfer', 'Adham\'s lab']},
    29: {what: 'Training loop shared by B0 and B1: same seed, same augmentation, ModelCheckpoint on val_loss (the test set is never used).'},
    32: {what: 'Part 9: proves the freeze. Every backbone value after B0 training is identical to the ImageNet weights; only the 4 head variables changed.', link: ['transfer', 'Weight-change proof']},
    35: {what: 'apply_fine_tune_freeze: unfreeze the last N backbone layers but keep BatchNormalization frozen; recompile with learning rate 0.00001.', mistake: 'Forgetting backbone.trainable = True first: then no layer inside can become trainable.', link: ['transfer', 'Freeze calculator']},
    43: {what: 'Part 12: compares the best B0 and best B1 checkpoints variable by variable. Frozen groups change by exactly 0.', link: ['transfer', 'Weight-change proof']},
    56: {what: 'Live-modification practice: change PRACTICE_LAST_N or PRACTICE_KEEP_BN_FROZEN and compare the parameter counts, without training.', link: ['transfer', 'Freeze calculator']}
  },
  jasmine: {
    4: {what: 'Your handover loader again: the test split is the 100 locked images (20 per class).'},
    5: {what: 'Each model gets the scale it was trained with: x / 255 for A and A-D, preprocess_input for B0 and B1. Mixing them up would be a silent bug.'},
    7: {what: 'Predictions and metrics for all four models, plus the 95% Wilson interval for accuracy.', link: ['evaluation', 'Jasmine\'s lab']},
    12: {what: 'The two robustness views: a 3 × 3 Gaussian blur (σ = 0.8, reflect padding) and greyscale copied to 3 channels. Both are rebuilt exactly in the browser.', link: ['evaluation', 'Robustness']},
    19: {what: 'Grad-CAM: gradient of the predicted class probability with respect to the last convolution maps, averaged per channel (α_k), weighted sum, ReLU, normalize, resize.', formula: 'map = ReLU(Σ_k α_k A^k), α_k = mean over positions of ∂y^c / ∂A^k', link: ['evaluation', 'Grad-CAM']},
    22: {what: 'CPU latency: 20 warm-up calls, then 200 timed single-image predictions per model with time.perf_counter().', link: ['evaluation', 'Latency']},
    32: {what: 'The most frequent confusions per model: the largest off-diagonal cells of each confusion matrix.', link: ['evaluation', 'Confusions']}
  }
};

/* line glossary: matched against the selected line */
const GLOSS = [
  [/MobileNetV2\(/, 'Builds MobileNetV2 with ImageNet weights; include_top=False drops its 1,000-class classifier.'],
  [/\.trainable\s*=/, 'trainable = False freezes the weights (used but never updated); True lets the optimizer change them.'],
  [/BatchNormalization/, 'Normalizes activations with a running mean and variance, then scales (γ) and shifts (β).'],
  [/training=False/, 'Runs the layer in inference mode: BatchNormalization uses its stored statistics, Dropout does nothing.'],
  [/GradientTape/, 'Records the operations so TensorFlow can compute gradients (used here for Grad-CAM).'],
  [/tape\.gradient/, 'The gradient of the class score with respect to the feature maps.'],
  [/reduce_mean\(gradients/, 'α_k: the average gradient of each feature map, its importance for the class.'],
  [/depthwise_conv2d/, 'Applies the same 3 × 3 kernel to each channel separately (used for the blur).'],
  [/rgb_to_grayscale/, 'Grey = 0.2989 R + 0.587 G + 0.114 B.'],
  [/REFLECT/, 'Pads by mirroring the border pixels instead of adding zeros.'],
  [/confusion_matrix/, 'Counts true class (rows) against predicted class (columns).'],
  [/f1_score|precision_score|recall_score/, 'scikit-learn metric; average="macro" gives every class the same weight.'],
  [/wilson/, '95% Wilson interval: a confidence range for an accuracy measured on few images.'],
  [/tf\.device\("\/CPU/, 'Forces the computation onto the CPU, for a fair latency measurement.'],
  [/set_random_seed/, 'Seeds Python, NumPy and TensorFlow at once, so random initialization, shuffling and augmentation repeat exactly.'],
  [/enable_op_determinism/, 'Forces deterministic GPU/CPU kernels (slightly slower, same results each run on the same machine).'],
  [/default_rng\(/, 'NumPy\'s modern random generator, seeded: every permutation it returns is reproducible.'],
  [/\.permutation\(/, 'A random order of all candidates without repetition (sampling without replacement).'],
  [/tfds\.load/, 'Downloads (once) and loads CIFAR-10 from TensorFlow Datasets.'],
  [/hashlib\.sha256|sha256/, 'SHA-256 fingerprint of the raw bytes: identical only for identical images.'],
  [/difference_hash|dhash/, 'Perceptual 64-bit hash: similar-looking images give hashes with few different bits.'],
  [/hamming|count_nonzero|\^/, 'Hamming distance: the number of differing bits between two hashes.'],
  [/tf\.image\.resize/, 'Bilinear resize to 96 × 96 (half-pixel centres): smooth interpolation, no new detail.'],
  [/\/ ?255/, 'Scales 0–255 to 0–1 for the scratch CNN.'],
  [/preprocess_input/, 'MobileNetV2 scaling x / 127.5 − 1 → [−1, 1].'],
  [/RandomFlip/, 'Mirrors the image left–right with probability 0.5 (training only).'],
  [/RandomRotation/, 'Rotates by a random angle; factor 10/360 of a full turn = up to ±10°.'],
  [/\.shuffle\(/, 'Shuffles the training set each epoch (seeded).'],
  [/\.batch\(/, 'Groups images into mini-batches of 16.'],
  [/prefetch/, 'Prepares the next batch while the current one trains (speed only).'],
  [/Sequential/, 'A model made of layers applied one after another.'],
  [/Input\(shape/, 'Declares the input tensor: 96 × 96 × 3 (batch size left open).'],
  [/Conv2D\(16/, 'conv1: 16 learned 3 × 3 × 3 filters, SAME padding, ReLU → 96 × 96 × 16, 448 parameters.'],
  [/Conv2D\(32/, 'conv2: 32 filters of 3 × 3 × 16; dilation_rate is 1 (A) or 2 (A-D) → 48 × 48 × 32, 4,640 parameters.'],
  [/Conv2D\(64/, 'conv3: 64 filters of 3 × 3 × 32 → 24 × 24 × 64, 18,496 parameters.'],
  [/dilation_rate/, 'Spacing between kernel taps. K_eff = d(K − 1) + 1: 3 for d = 1, 5 for d = 2.'],
  [/padding="same"/, 'Zero padding so that, at stride 1, the output has the same height and width as the input.'],
  [/MaxPooling2D/, 'Keeps the maximum of every 2 × 2 window, stride 2: halves height and width, 0 parameters.'],
  [/GlobalAveragePooling2D/, 'Averages each of the 64 maps over all 12 × 12 positions → 64 numbers.'],
  [/Dense\(32/, 'Fully connected: 32 neurons, each with 64 weights + 1 bias = 2,080 parameters.'],
  [/Dropout/, 'Training only: randomly zeros 20% of the 32 values and scales the rest by 1/0.8.'],
  [/Dense\(5/, 'Output: 5 logits turned into probabilities by softmax; (32 + 1) × 5 = 165 parameters.'],
  [/Adam/, 'Adam optimizer: gradient descent with per-weight adaptive step sizes; learning rate 0.001.'],
  [/sparse_categorical_crossentropy/, 'Loss −ln p(true class), with integer labels 0–4 (no one-hot needed).'],
  [/ModelCheckpoint/, 'Saves the model whenever the monitored value improves.'],
  [/monitor="val_loss"/, 'Checkpoint selection by validation loss: the test set is never used.'],
  [/save_best_only/, 'Keep only the best epoch, not the last.'],
  [/\.fit\(/, 'Runs training: 12 epochs × 19 batches = 228 updates, validating after each epoch.'],
  [/perf_counter/, 'High-resolution timer for the training time.'],
  [/\.compile\(/, 'Connects the model, optimizer, loss and metrics before training.'],
  [/load_model/, 'Reloads a saved .keras checkpoint (architecture + weights).'],
  [/count_params/, 'Number of parameters Keras counts; compared with the hand formulas.'],
  [/assert /, 'Stops the notebook with an error if the condition is false: executable proof.'],
  [/idxmin/, 'Row with the minimum validation loss: the best epoch.'],
  [/to_csv|json\.dump/, 'Saves a result file next to the notebook (relative path).'],
  [/os\.path\.join/, 'Builds a relative path that works on Windows, macOS and Linux.'],
  [/np\.concatenate/, 'Joins arrays along the first axis.'],
  [/argsort|unravel_index/, 'Finds the smallest values (closest pairs) in the distance matrix.'],
  [/plt\.|subplots|imshow/, 'Matplotlib plotting only; does not change any data.'],
  [/print\(/, 'Prints a value into the cell output.'],
  [/def /, 'Defines a reusable function.'],
  [/for .* in /, 'A loop over each item.'],
  [/^\s*#/, 'A comment: ignored by Python, written for the reader.']
];
const explainLine = l => { const hits = GLOSS.filter(([re]) => re.test(l)).map(x => x[1]); return hits.length ? hits.slice(0, 3) : ['A plain Python statement: read it with the surrounding comment.']; };

let el, secs = [], cur = 0, selLine = null, filter = '', nbKey = 'ahmad';
const NBTITLE = {ahmad: 'Ahmad_Data_and_Scratch_CNN.ipynb', adham: 'adham_Transfer_Learning_and_Fine_Tuning.ipynb', jasmine: 'Jasmine_Evaluation.ipynb'};
const noteFor = i => nbKey === 'ahmad' ? NOTES[i] : (NOTES_TEAM[nbKey] || {})[i];
function sections() {
  const cells = NO.nb(nbKey).cells; const out = []; let s = null;
  cells.forEach(c => { if (c.type === 'markdown' && /^##\s/.test(c.src)) { s = {title: c.src.split('\n')[0].replace(/^#+\s*/, ''), first: c.i, cells: []}; out.push(s); } if (!s) { s = {title: 'Title', first: c.i, cells: []}; out.push(s); } s.cells.push(c); });
  return out;
}
function mount(root) {
  el = root;
  if (!NO.D || !NO.D.notebook) { el.innerHTML = '<div class="wrap"><p class="missing">The notebook export is missing. Run tools/export_site_data.py.</p></div>'; return; }
  secs = sections();
  el.innerHTML = `<div class="wrap wide"><p class="kick">Learn · Notebook explorer</p><h1 id="nbTitle"></h1>
   <p class="lede">The team's original notebooks with their saved outputs. Tap any line of code for an explanation. Study notes explain the important cells. ${NO.badge('measured')} Nothing here can change a notebook.</p>
   <div class="chips" id="nbPick" role="group" aria-label="Choose a notebook">${Object.entries(NO.NBS).map(([k, v]) => `<button data-k="${k}" ${NO.nb(k) ? '' : 'disabled'}>${v.name} <small>${v.role}</small></button>`).join('')}</div>
   <div class="nb"><nav class="nbtoc" id="nbToc" aria-label="Notebook sections"><input class="in" id="nbQ" type="search" placeholder="Search code and text…" aria-label="Search the notebook"><ol id="nbList"></ol></nav><div id="nbBody"></div></div></div>`;
  $('#nbQ', el).oninput = e => { filter = e.target.value.toLowerCase(); paintToc(); };
  $$('#nbPick button', el).forEach(b => { b.onclick = () => { setNb(b.dataset.k); cur = 0; selLine = null; paint(); history.replaceState(null, '', '#notebook/' + (nbKey === 'ahmad' ? '' : nbKey + ':') + secs[0].first); }; });
  setNb(nbKey);
}
function setNb(k) {
  if (!NO.nb(k)) k = 'ahmad'; nbKey = k; secs = sections();
  $$('#nbPick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k ? 'true' : 'false'));
  $('#nbTitle').textContent = `${NBTITLE[k]}, cell by cell`; paintToc();
}
function paintToc() {
  $('#nbList').innerHTML = secs.map((s, k) => { const hit = !filter || s.cells.some(c => c.src.toLowerCase().includes(filter)); return hit ? `<li><button class="${k === cur ? 'on' : ''}" data-k="${k}">${esc(s.title)}</button></li>` : ''; }).join('');
  $$('#nbList button').forEach(b => { b.onclick = () => { cur = +b.dataset.k; selLine = null; paint(); history.replaceState(null, '', '#notebook/' + (nbKey === 'ahmad' ? '' : nbKey + ':') + secs[cur].first); window.scrollTo({top: 0}); }; });
}
function paint(focusCell) {
  const s = secs[cur], body = $('#nbBody');
  body.innerHTML = s.cells.map(c => c.type === 'markdown' ? `<div class="nbmd" id="nbc-${c.i}">${NO.md(c.src)}</div>` : codeCell(c)).join('') + `<div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn" id="nbPrev" ${cur ? '' : 'disabled'}>◀ ${cur ? esc(secs[cur - 1].title.slice(0, 40)) : ''}</button><button class="btn pri" id="nbNext" ${cur < secs.length - 1 ? '' : 'disabled'}>${cur < secs.length - 1 ? esc(secs[cur + 1].title.slice(0, 40)) : ''} ▶</button></div>`;
  $$('.lines .ln', body).forEach(l => { l.onclick = () => selectLine(l); l.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectLine(l); } }; });
  $('#nbPrev').onclick = () => { cur--; paint(); paintToc(); window.scrollTo({top: 0}); }; $('#nbNext').onclick = () => { cur++; paint(); paintToc(); window.scrollTo({top: 0}); };
  $$('[data-reveal]', body).forEach(b => { b.onclick = () => { b.nextElementSibling.hidden = false; b.remove(); }; });
  paintToc();
  if (filter) $$('.ln', body).forEach(l => { if (l.textContent.toLowerCase().includes(filter)) l.classList.add('hit'); });
  if (focusCell != null) { const t = $('#nbc-' + focusCell); if (t) { t.classList.add('flash'); setTimeout(() => t.scrollIntoView({block: 'start', behavior: NO.reduced() ? 'auto' : 'smooth'}), 30); } }
}
function codeCell(c) {
  const n = noteFor(c.i), lines = c.src.split('\n');
  const outs = (c.outputs || []).map(o => o.kind === 'img' ? `<img alt="Saved figure output of cell ${c.i}" src="data:image/webp;base64,${o.webp}" loading="lazy">` : `<pre>${esc(o.text.length > 6000 ? o.text.slice(0, 6000) + '\n… (output shortened)' : o.text)}</pre>`).join('');
  return `<section class="nbcell" id="nbc-${c.i}"><header><span class="tag orig">Original code · ${NO.NBS[nbKey].name}'s notebook, cell ${c.i}</span><button class="copy" type="button" data-copy>Copy</button></header>
   <figure class="code" style="margin:0"><pre class="lines"><code>${lines.map((l, k) => `<span class="ln" tabindex="0" role="button" data-c="${c.i}" data-l="${k}" aria-label="Line ${k + 1}: explain"><i>${k + 1}</i><span>${NO.hlPy(l) || " "}</span></span>`).join('')}</code></pre></figure>
   <div class="lineexp" id="le-${c.i}" hidden></div>
   ${outs ? `<details class="nbout" ${c.outputs.length < 4 ? 'open' : ''}><summary>Saved output${c.outputs.length > 1 ? ` (${c.outputs.length} parts)` : ''}</summary>${outs}</details>` : ''}
   ${n ? `<div class="annot"><p><b>What it does.</b> ${n.what}</p>${n.vars ? `<p><b>Key variables.</b></p><ul>${n.vars.map(v => `<li><code>${esc(v)}</code></li>`).join('')}</ul>` : ''}${n.why ? `<p><b>Why.</b> ${n.why}</p>` : ''}${n.formula ? `<div class="formula"><b>Formula</b><p>${esc(n.formula)}</p></div>` : ''}${n.mistake ? `<p><b>Common mistake.</b> ${n.mistake}</p>` : ''}${n.q ? `<p><b>Question.</b> ${n.q.split('|')[0]}</p><button class="btn sm" data-reveal>Show answer</button><p hidden class="ok">${n.q.split('|')[1]}</p>` : ''}${n.link ? `<p><a class="btn sm" href="#${n.link[0]}">See it in ${n.link[1]} →</a></p>` : ''}</div>` : ''}</section>`;
}
function selectLine(l) {
  const c = +l.dataset.c, k = +l.dataset.l, txt = NO.cell(c, nbKey).src.split('\n')[k];
  $$('.ln.sel').forEach(x => x.classList.remove('sel')); l.classList.add('sel');
  const box = $('#le-' + c); box.hidden = false;
  box.innerHTML = `<b>Line ${k + 1}</b> <code>${esc(txt.trim()).slice(0, 140)}</code><ul>${explainLine(txt).map(e => `<li>${e}</li>`).join('')}</ul><p class="note">General explanation matched to the code on this line.</p>`;
}
NO.views.notebook = {
  mount,
  show(arg) {
    if (!secs.length) return;
    let focus = null;
    if (arg != null && arg !== '') { const m = String(arg).match(/^(ahmad|adham|jasmine):?(\d*)$/); if (m) { if (m[1] !== nbKey) { setNb(m[1]); cur = 0; } arg = m[2]; } else if (nbKey !== 'ahmad' && /^\d+$/.test(arg)) { setNb('ahmad'); cur = 0; } }
    if (arg != null && arg !== '') { const i = +arg; const k = secs.findIndex(s => s.cells.some(c => c.i === i)); if (k >= 0) { cur = k; focus = i; } }
    paint(focus);
  }
};
NO.NB_NOTES = NOTES;
})();
