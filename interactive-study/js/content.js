/* =====================================================================
   Neural Odyssey · content
   One entry per processing stage. The voyage, the network map and the
   layer panel all read from here, so they always say the same thing.
   Code is never typed here: `code` points at the real notebook cell.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {fmt, esc} = NO;
const S = NO.S;
const sh = a => a.join(' × ');
const dil = () => NO.MODELS[S.model].dil;
const A = () => NO.archFor(S.model);
const row = n => A().rows.find(r => r.name === n);

/* kind -> colour family: prep (teal), conv (cyan), dil (magenta), math (amber), train (orange) */
NO.LAYERS = [
  {id: 'dataset', kind: 'prep', short: 'CIFAR-10', title: 'The CIFAR-10 archive',
   enters: () => 'Nothing yet: this is where the voyage begins. TensorFlow Datasets downloads the official CIFAR-10 files (version 3.0.2).',
   inside: () => 'TFDS reads <b>60,000</b> colour photos of <b>32 × 32</b> pixels in a fixed order: 50,000 in the official <code>train</code> split and 10,000 in the official <code>test</code> split, in 10 classes.',
   out: () => 'Two NumPy arrays: <code>(50000, 32, 32, 3) uint8</code> and <code>(10000, 32, 32, 3) uint8</code>, plus each image\'s TFDS id such as <code>train_16399</code>.',
   why: () => 'The workbook assigns CIFAR-10 to DL2-01. Loading it through TFDS gives everyone the same files in the same order, so a row in the manifest points at exactly one image.',
   formula: () => 'Storage of one image: 32 × 32 × 3 × 1 byte = <b>3,072 bytes</b>. The 500 selected images: 500 × 3,072 = <b>1,536,000 bytes</b> (1.46 MiB).',
   params: () => 0, shapes: () => ['—', '(50000, 32, 32, 3) and (10000, 32, 32, 3)'],
   code: () => NO.nbLines(9), exam: {q: 'Why are validation images taken from the official train split and not from the official test split?', a: 'Validation is part of development: it is used to choose the best checkpoint. The official test split is kept only for the final, independent evaluation, so none of its images may influence training or model selection.'},
   demo: 'dataset'},
  {id: 'remap', kind: 'prep', short: 'Labels', title: 'Label remapping 2–6 → 0–4',
   enters: () => 'Labels with the original CIFAR-10 IDs: 2 bird, 3 cat, 4 deer, 5 dog, 6 frog.',
   inside: () => 'A dictionary <code>LABEL_MAP = {2: 0, 3: 1, 4: 2, 5: 3, 6: 4}</code> turns each original ID into a new label. Each name is checked against <code>info.features["label"].int2str()</code>.',
   out: () => 'Labels <b>0–4</b> in the order bird, cat, deer, dog, frog, saved in <code>data/label_map.json</code> for the team.',
   why: () => 'A 5-unit softmax has outputs 0–4. With <code>sparse_categorical_crossentropy</code>, an original label such as 6 would point at a sixth output that does not exist, and training would fail or be wrong.',
   formula: () => 'new label = original ID − 2 (for these five consecutive IDs). The code uses an explicit dictionary instead, which is safer.',
   params: () => 0, shapes: () => ['labels in {2, 3, 4, 5, 6}', 'labels in {0, 1, 2, 3, 4}'],
   code: () => NO.nbLines(5, 'CLASS_IDS', 3), exam: {q: 'What would happen if you trained the 5-output model on the original labels 2–6?', a: 'Labels 5 and 6 would index outputs that do not exist in a 5-unit softmax, so sparse categorical cross-entropy would raise an error (or, on some devices, give garbage). Labels must be 0 to N−1.'},
   demo: 'remap'},
  {id: 'split', kind: 'prep', short: 'Split', title: 'Seeded split: 300 / 100 / 100',
   enters: () => 'All candidates of the five classes: 5,000 per class in official train and 1,000 per class in official test.',
   inside: () => '<code>np.random.default_rng(2033)</code> shuffles each class. Walking down the order, an image is accepted unless it is an exact (SHA-256) or near (dHash ≤ 4 bits) duplicate of one already chosen. Per class: 20 test images from official test, then 80 development images from official train (first 60 → train, next 20 → validation).',
   out: () => '<code>data/split_manifest.csv</code>: 500 rows with sample ID, split, original split and index, TFDS id, both labels, SHA-256 and dHash.',
   why: () => 'Training learns weights, validation chooses the checkpoint, test estimates performance on unseen images. One locked manifest means all four models use the same images.',
   formula: () => '5 classes × (60 + 20 + 20) = 500 images. Train 5 × 60 = <b>300</b>, validation 5 × 20 = <b>100</b>, test 5 × 20 = <b>100</b>.',
   params: () => 0, shapes: () => ['50,000 + 10,000 candidates', 'train 300 · val 100 · test 100'],
   code: () => NO.nbLines(19, 'plan = [', 4), exam: {q: 'The examiner says: "Your test set is only 100 images. Why not move 50 of them into training?" Answer.', a: 'The split sizes are fixed by the workbook, and the test images must stay untouched to give an independent estimate. Moving them into training would leak information and the test score would no longer measure performance on unseen images.'},
   demo: 'split'},
  {id: 'resize', kind: 'prep', short: 'Resize', title: 'Resize 32 × 32 → 96 × 96',
   enters: () => 'A <code>uint8</code> image of 32 × 32 × 3 with values 0–255.',
   inside: () => '<code>tf.image.resize(..., (96, 96), method="bilinear")</code>: every new pixel is a weighted average of its 4 nearest original pixels (half-pixel centres). The result is cast to <code>float32</code>.',
   out: () => 'A <code>float32</code> image of 96 × 96 × 3, still in [0, 255]: the shared representation used by every model in the team.',
   why: () => 'The workbook fixes the input at 96 × 96 × 3 for all four models; MobileNetV2 also works better above 32 pixels. Upsampling adds <b>no new detail</b>: the picture looks smoother but contains the same information.',
   formula: () => '3 × more pixels per side → 9 × more values: 96 × 96 × 3 = <b>27,648</b> numbers instead of 3,072. Storage per image: 27,648 × 4 bytes = 110,592 bytes.',
   params: () => 0, shapes: () => ['32 × 32 × 3 uint8', '96 × 96 × 3 float32'],
   code: () => NO.nbLines(35, 'def resize_images', 3), exam: {q: 'Does resizing 32×32 images to 96×96 give the CNN more information?', a: 'No. Bilinear interpolation only averages existing pixels. The image has more pixels but no new detail, which is one reason small parts like eyes or beaks stay hard to see.'},
   demo: 'resize'},
  {id: 'normalize', kind: 'prep', short: 'Normalize', title: 'Normalization x / 255',
   enters: () => '96 × 96 × 3 float32 in [0, 255].',
   inside: () => 'Every value is divided by 255. MobileNetV2 (Adham) uses <code>preprocess_input</code> instead: x / 127.5 − 1.',
   out: () => 'Scratch input in <b>[0, 1]</b>. MobileNetV2 input in <b>[−1, 1]</b>.',
   why: () => 'Small, consistent values keep the first layer\'s activations and gradients in a reasonable range, so Adam trains stably. A pretrained network must get exactly the scale it was trained with. Never scale twice: x/255 followed by preprocess_input gives [−1, −0.992].',
   formula: () => 'x<sub>A</sub> = x / 255 · x<sub>B</sub> = x / 127.5 − 1. For x = 127.5: x<sub>A</sub> = <b>0.5</b>, x<sub>B</sub> = <b>0</b>.',
   params: () => 0, shapes: () => ['96 × 96 × 3 in [0, 255]', '96 × 96 × 3 in [0, 1]'],
   code: () => NO.nbLines(35, 'def normalize_for_scratch', 3), exam: {q: 'A pixel is 51 after resizing. What does Model A receive, and what would MobileNetV2 receive?', a: 'Model A: 51 / 255 = 0.2. MobileNetV2: 51 / 127.5 − 1 = −0.6.'},
   demo: 'normalize'},
  {id: 'augment', kind: 'prep', short: 'Augment', title: 'Augmentation, training images only',
   enters: () => 'A batch of 16 normalized training images, shape (16, 96, 96, 3).',
   inside: () => '<code>RandomFlip("horizontal")</code> mirrors an image left-right with probability ½. <code>RandomRotation(10/360)</code> turns it by a random angle in [−10°, +10°]; empty corners are filled by reflection. Seeded with 2033.',
   out: () => 'A batch of the same shape, a little different every epoch. Labels do not change.',
   why: () => 'Each epoch the model sees new versions of the same 300 photos, which makes memorizing pixels harder. Only label-preserving changes are allowed. Validation and test are <b>never</b> augmented, so their scores stay comparable and deterministic.',
   formula: () => 'Rotation factor 10/360 of a full turn: 10/360 × 360° = <b>±10°</b>.',
   params: () => 0, shapes: () => ['(16, 96, 96, 3)', '(16, 96, 96, 3)'],
   code: () => NO.nbLines(41, 'def make_augmentation', 6), exam: {q: 'Why is augmentation inside the tf.data training pipeline and not inside the model?', a: 'So the saved checkpoints contain exactly the 11 required layers and validation/test images can never be augmented by accident. The pipeline applies it only to training batches.'},
   demo: 'augment'},
  {id: 'conv1', kind: 'conv', short: 'conv1', title: 'conv1: 16 filters of 3 × 3 × 3',
   enters: () => 'The normalized image, <b>96 × 96 × 3</b>.',
   inside: () => 'Each of the 16 filters has 3 × 3 × 3 = 27 weights and a bias. It slides over every position (stride 1, SAME padding of 1 pixel of zeros), multiplies the 27 numbers under it by its weights, adds them and the bias, then ReLU sets negatives to 0.',
   out: () => '<b>96 × 96 × 16</b>: 16 feature maps, one per filter. Bright = the filter\'s pattern is present there.',
   why: () => 'The first layer learns simple local detectors: colour blobs, edges, gradients. Weight sharing means one filter is reused at all 9,216 positions, so the parameter count does not depend on image size.',
   formula: () => 'O = ⌊(96 + 2·1 − 3)/1⌋ + 1 = <b>96</b> · N = (3 × 3 × 3 + 1) × 16 = 28 × 16 = <b>448</b>',
   params: () => 448, shapes: () => ['96 × 96 × 3', '96 × 96 × 16'],
   code: () => NO.nbLines(45, 'Conv2D(16', 2), exam: {q: 'Why does conv1 have 448 parameters and not 96 × 96 × 448?', a: 'Weight sharing: the same 16 filters of 27 weights (+1 bias) are used at every position. Parameters = (3×3×3+1)×16 = 448, independent of the 96×96 image size.'},
   demo: 'conv'},
  {id: 'pool1', kind: 'conv', short: 'pool1', title: 'pool1: 2 × 2 max pooling',
   enters: () => '<b>96 × 96 × 16</b> feature maps.',
   inside: () => 'Each map is cut into non-overlapping 2 × 2 windows (stride 2). Only the largest of the 4 values is kept. Every channel is pooled separately.',
   out: () => '<b>48 × 48 × 16</b>: same 16 channels, half the height and width.',
   why: () => 'Quarter of the values to process, a little tolerance to small shifts, and every later 3 × 3 filter sees twice as far in the original image.',
   formula: () => 'O = ⌊(96 − 2)/2⌋ + 1 = <b>48</b> · parameters = <b>0</b> (a maximum has nothing to learn)',
   params: () => 0, shapes: () => ['96 × 96 × 16', '48 × 48 × 16'],
   code: () => NO.nbLines(45, 'name="pool1"', 1), exam: {q: 'A 2×2 window contains 0.1, 0.7, 0.0, 0.4. What does max pooling output, and how many weights does it learn?', a: '0.7, the maximum. Max pooling has 0 trainable parameters.'},
   demo: 'pool'},
  {id: 'conv2', kind: 'dyn', short: 'conv2', title: () => `conv2: 32 filters, dilation ${dil()}`,
   enters: () => '<b>48 × 48 × 16</b> pooled maps.',
   inside: () => dil() === 1 ? 'Each filter has 3 × 3 × 16 = 144 weights and a bias. It samples a 3 × 3 block of neighbouring positions in all 16 channels, with SAME padding of 1.' : 'Each filter still has 3 × 3 × 16 = 144 weights, but with <b>dilation 2</b> its 9 taps are 2 positions apart: they cover a <b>5 × 5</b> area and skip the 16 positions in between. SAME padding grows to 2.',
   out: () => '<b>48 × 48 × 32</b>. The output shape is identical in A and A-D.',
   why: () => 'This is the <b>only</b> difference between Model A and Model A-D. Dilation widens what one filter sees (more context) without adding a single weight, but its taps skip local detail.',
   formula: () => `K<sub>eff</sub> = ${dil()} × (3 − 1) + 1 = <b>${NO.keff(3, dil())}</b> · O = (48 + 2·${dil()} − ${NO.keff(3, dil())}) + 1 = <b>48</b> · N = (3 × 3 × 16 + 1) × 32 = <b>4,640</b>`,
   params: () => 4640, shapes: () => ['48 × 48 × 16', '48 × 48 × 32'],
   code: () => NO.nbLines(45, 'Conv2D(32', 2), exam: {q: 'Why does conv2 have 4,640 parameters in both A and A-D?', a: 'The parameter formula (K×K×Cin+1)×Cout = (3×3×16+1)×32 has no dilation term. Dilation changes where the 9 taps look, not how many weights there are.'},
   demo: 'dilation'},
  {id: 'pool2', kind: 'conv', short: 'pool2', title: 'pool2: 2 × 2 max pooling',
   enters: () => '<b>48 × 48 × 32</b>.', inside: () => '2 × 2 windows, stride 2, keep the maximum, per channel.',
   out: () => '<b>24 × 24 × 32</b>.', why: () => 'Halves the size again; after this, one step in the map is 4 pixels in the input (the "jump" is 4).',
   formula: () => 'O = ⌊(48 − 2)/2⌋ + 1 = <b>24</b> · parameters = <b>0</b>',
   params: () => 0, shapes: () => ['48 × 48 × 32', '24 × 24 × 32'],
   code: () => NO.nbLines(45, 'name="pool2"', 1), exam: {q: 'After pool2, neighbouring positions are how many input pixels apart?', a: '4 pixels: each pooling layer doubles the jump (1 → 2 → 4).'},
   demo: 'pool'},
  {id: 'conv3', kind: 'conv', short: 'conv3', title: 'conv3: 64 filters of 3 × 3 × 32',
   enters: () => '<b>24 × 24 × 32</b>.',
   inside: () => 'Each of the 64 filters combines a 3 × 3 block of all 32 channels: 288 weights + 1 bias. ReLU follows. This is the <b>last convolutional layer</b> (Jasmine\'s Grad-CAM uses it).',
   out: () => '<b>24 × 24 × 64</b>.', why: () => 'Deeper filters combine earlier patterns into larger parts. It holds most of the model\'s weights.',
   formula: () => 'O = (24 + 2 − 3) + 1 = <b>24</b> · N = (3 × 3 × 32 + 1) × 64 = 289 × 64 = <b>18,496</b>',
   params: () => 18496, shapes: () => ['24 × 24 × 32', '24 × 24 × 64'],
   code: () => NO.nbLines(45, 'Conv2D(64', 2), exam: {q: 'Which layer has the most parameters in Model A, and how many?', a: 'conv3 with (3×3×32+1)×64 = 18,496 of the 25,829 parameters (about 72%).'},
   demo: 'conv'},
  {id: 'pool3', kind: 'conv', short: 'pool3', title: 'pool3: 2 × 2 max pooling',
   enters: () => '<b>24 × 24 × 64</b>.', inside: () => '2 × 2 windows, stride 2, keep the maximum.',
   out: () => '<b>12 × 12 × 64</b>. One position here sees a <b>' + NO.rfTheory(S.model, 'pool3') + ' × ' + NO.rfTheory(S.model, 'pool3') + '</b> pixel region of the input.',
   why: () => 'The last spatial map. Its receptive field is where A (22 px) and A-D (26 px) differ.',
   formula: () => 'O = ⌊(24 − 2)/2⌋ + 1 = <b>12</b> · receptive field r = ' + NO.rfTheory(S.model, 'pool3') + ' px',
   params: () => 0, shapes: () => ['24 × 24 × 64', '12 × 12 × 64'],
   code: () => NO.nbLines(45, 'name="pool3"', 1), exam: {q: 'What is the receptive field of one pool3 position in Model A and in Model A-D?', a: 'A: 22 × 22 pixels of the 96 × 96 input. A-D: 26 × 26, because the dilated conv2 adds (5−1)×2 = 8 instead of (3−1)×2 = 4 pixels.'},
   demo: 'rf'},
  {id: 'gap', kind: 'math', short: 'GAP', title: 'Global average pooling',
   enters: () => '<b>12 × 12 × 64</b>.', inside: () => 'Each of the 64 maps is averaged into one number: the sum of its 144 values divided by 144.',
   out: () => 'A vector of <b>64</b> numbers.', why: () => 'Turns a spatial map into a fixed-length summary without any weights. With Flatten, the next layer would need (9,216 + 1) × 32 = 294,944 weights instead of 2,080.',
   formula: () => 'g<sub>c</sub> = (1/144) Σ<sub>i,j</sub> a<sub>i,j,c</sub> · parameters = <b>0</b>',
   params: () => 0, shapes: () => ['12 × 12 × 64', '64'],
   code: () => NO.nbLines(45, 'GlobalAveragePooling2D', 1), exam: {q: 'Why does global average pooling have no parameters?', a: 'It only computes the mean of each feature map. There is nothing to learn.'},
   demo: 'gap'},
  {id: 'dense32', kind: 'math', short: 'Dense 32', title: 'Dense 32 with ReLU',
   enters: () => 'The 64 averages.', inside: () => 'Each of the 32 neurons computes a weighted sum of all 64 inputs plus a bias, then ReLU.',
   out: () => '<b>32</b> activations.', why: () => 'Combines the 64 pattern strengths into 32 higher-level features that the classifier can separate.',
   formula: () => 'y<sub>j</sub> = ReLU(Σ<sub>i</sub> w<sub>ij</sub> g<sub>i</sub> + b<sub>j</sub>) · N = (64 + 1) × 32 = <b>2,080</b>',
   params: () => 2080, shapes: () => ['64', '32'],
   code: () => NO.nbLines(45, 'Dense(32', 1), exam: {q: 'Compute the parameters of Dense 32 after a 64-value GAP.', a: '(64 + 1) × 32 = 2,080: 64 weights per neuron plus one bias, for 32 neurons.'},
   demo: 'dense'},
  {id: 'dropout', kind: 'math', short: 'Dropout', title: 'Dropout 0.2',
   enters: () => '32 activations.', inside: () => 'During training only, each activation is set to 0 with probability 0.2 and the survivors are multiplied by 1/0.8 = 1.25 (Keras keeps the expected sum the same). At validation, test and prediction time it does nothing.',
   out: () => '<b>32</b> values (same shape).', why: () => 'The model cannot rely on any single neuron, which discourages memorizing the 300 images.',
   formula: () => 'train: y = x · m / (1 − 0.2), m ~ Bernoulli(0.8) · inference: y = x · parameters = <b>0</b>',
   params: () => 0, shapes: () => ['32', '32'],
   code: () => NO.nbLines(45, 'Dropout(0.2', 1), exam: {q: 'Is dropout active when Jasmine evaluates the test images?', a: 'No. Keras applies dropout only when training=True (in model.fit). In evaluate and predict it passes values through unchanged.'},
   demo: 'dropout'},
  {id: 'predictions', kind: 'math', short: 'Softmax', title: 'Dense 5 + softmax',
   enters: () => '32 values.', inside: () => '5 neurons compute 5 scores (logits) z<sub>k</sub>; softmax turns them into probabilities that are positive and sum to 1.',
   out: () => '<b>5</b> probabilities: bird, cat, deer, dog, frog. The prediction is the largest.',
   why: () => 'One probability per class is what sparse categorical cross-entropy needs.',
   formula: () => 'p<sub>k</sub> = e<sup>z<sub>k</sub></sup> / Σ<sub>j</sub> e<sup>z<sub>j</sub></sup> · N = (32 + 1) × 5 = <b>165</b>',
   params: () => 165, shapes: () => ['32', '5'],
   code: () => NO.nbLines(45, 'Dense(5', 1), exam: {q: 'Logits are [2, 1, 0.5, 0.2, −1]. What is p(bird)?', a: 'e²/(e²+e¹+e^0.5+e^0.2+e^−1) = 7.389/13.33 ≈ 0.554 (the notebook prints 0.554).'},
   demo: 'softmax'},
  {id: 'loss', kind: 'train', short: 'Loss', title: 'Sparse categorical cross-entropy',
   enters: () => 'The 5 probabilities and the integer true label (0–4).',
   inside: () => 'Takes the probability given to the true class and computes −ln p. The batch loss is the mean over the 16 images.',
   out: () => 'One number per batch. Epoch 1 started at ≈ 1.61 = ln 5 (uniform guessing).',
   why: () => 'It punishes low confidence in the correct class: p = 0.8 gives 0.223, p = 0.2 gives 1.609. "Sparse" = labels stored as integers, not one-hot vectors.',
   formula: () => 'L = −(1/N) Σ<sub>i</sub> ln p<sub>i, y<sub>i</sub></sub> · −ln 0.8 = 0.223 · −ln 0.2 = 1.609',
   params: () => 0, shapes: () => ['(16, 5) + (16,)', 'scalar'],
   code: () => NO.nbLines(66, 'model.compile', 5), exam: {q: 'Why was the loss about 1.609 at the start of training?', a: 'A freshly initialized model gives every class about 0.2, and −ln 0.2 = ln 5 ≈ 1.609. Model A\'s epoch-1 training loss was 1.6177.'},
   demo: 'loss'},
  {id: 'backprop', kind: 'train', short: 'Adam', title: 'Backpropagation and Adam',
   enters: () => 'The loss of one batch.',
   inside: () => 'The chain rule computes ∂L/∂θ for all 25,829 weights, from the output back to conv1. Adam then moves every weight against its gradient, with a step scaled per weight using running averages of gradients and squared gradients. Learning rate 0.001.',
   out: () => 'Updated weights. 300 images / 16 = <b>19</b> updates per epoch, <b>228</b> in 12 epochs.',
   why: () => 'This is how the filters learn. Backpropagation gives the direction; Adam decides the step size for each weight.',
   formula: () => 'θ ← θ − η ∇<sub>θ</sub>L · example: 0.4 − 0.001 × 0.2 = <b>0.3998</b> (plain gradient descent; Adam adapts this step)',
   params: () => 25829, shapes: () => ['loss', '25,829 updated weights'],
   code: () => NO.nbLines(66, 'history = model.fit', 1), exam: {q: 'How many weight updates did Model A receive in training?', a: '⌈300/16⌉ = 19 updates per epoch × 12 epochs = 228 updates.'},
   demo: 'backprop'},
  {id: 'checkpoint', kind: 'train', short: 'Checkpoint', title: 'Best validation-loss checkpoint',
   enters: () => 'After every epoch, the validation loss on the 100 validation images (no augmentation, dropout off).',
   inside: () => '<code>ModelCheckpoint(monitor="val_loss", mode="min", save_best_only=True)</code> saves the full model only when validation loss reaches a new minimum.',
   out: () => {
     const s = NO.summary(S.model); return s ? `<code>${esc(s.checkpoint)}</code> from epoch <b>${s.best_epoch}</b> (val_loss ${s.best_val_loss}, val accuracy ${NO.pct(s.val_accuracy_at_best)}) ${NO.badge('measured')}` : 'The checkpoint summary is not available.';
   },
   why: () => 'The saved file is the best model on unseen validation data, not simply the last epoch. The test set is never used for this choice.',
   formula: () => 'best epoch = argmin<sub>e</sub> val_loss(e)',
   params: () => 25829, shapes: () => ['12 epochs', '1 saved .keras file'],
   code: () => NO.nbLines(66, 'checkpoint = tf.keras.callbacks.ModelCheckpoint', 7), exam: {q: 'Model A-D\'s best epoch was 12, the last epoch. Does that mean ModelCheckpoint did nothing?', a: 'No. It saved whenever val_loss improved; for A-D the minimum happened to be at epoch 12 (1.5259). For Model A the best was epoch 10, so its checkpoint is not the last epoch.'},
   demo: 'curve'}
];
NO.layerById = id => NO.LAYERS.find(l => l.id === id);
NO.layerTitle = l => typeof l.title === 'function' ? l.title() : l.title;
NO.layerKind = l => l.kind === 'dyn' ? (dil() > 1 ? 'dil' : 'conv') : l.kind;
NO.KIND_NAME = {prep: 'Preprocessing', conv: 'Convolution', dil: 'Dilated convolution', math: 'Mathematical operation', train: 'Training'};

/* ---------- the shared layer panel: the ten things to know about one stage ---------- */
NO.layerPanel = (id, opts = {}) => {
  const l = NO.layerById(id); if (!l) return '';
  const k = NO.layerKind(l), [si, so] = l.shapes(), p = l.params(), code = l.code();
  return `<div class="lp k-${k}">
    <p class="kick">${NO.KIND_NAME[k]} · stage ${NO.LAYERS.indexOf(l) + 1} of ${NO.LAYERS.length}</p>
    <h2>${NO.layerTitle(l)}</h2>
    <dl class="io">
      <div><dt>1 · What enters</dt><dd>${l.enters()}</dd></div>
      <div><dt>2 · What happens inside</dt><dd>${l.inside()}</dd></div>
      <div><dt>3 · What comes out</dt><dd>${l.out()}</dd></div>
      <div><dt>4 · Why it is needed</dt><dd>${l.why()}</dd></div>
    </dl>
    <div class="formula"><b>5 · Formula</b><p>${l.formula()}</p></div>
    <div class="nums3">
      <div><b>${fmt(p)}</b><span>6 · ${id === 'backprop' || id === 'checkpoint' ? 'weights updated / saved' : 'trainable parameters'}</span></div>
      <div><b class="sm">${si}</b><span>7 · input shape</span></div>
      <div><b class="sm">${so}</b><span>7 · output shape</span></div>
    </div>
    ${opts.demo !== false ? `<div class="demo-slot" data-demo="${l.demo}" data-layer="${id}"><b>10 · Try it</b></div>` : ''}
    <details class="codewrap" ${opts.openCode ? 'open' : ''}><summary>8 · The code in my notebook</summary>${NO.codeBlock(code)}</details>
    <details class="examq"><summary>9 · Likely exam question: ${esc(l.exam.q)}</summary><p>${esc(l.exam.a)}</p></details>
    <div class="lp-links"><a href="#voyage/${id}">Fly here in the voyage</a><a href="#map/${id}">Show on the network map</a></div>
  </div>`;
};
})();
