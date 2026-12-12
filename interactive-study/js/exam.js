/* =====================================================================
   Neural Odyssey · Test myself
   Exam bank (100 questions, 8 categories, 7 question types), live
   modification drills and a timed 5-minute professor simulation.
   Progress is saved in localStorage only.
   ===================================================================== */
'use strict';
(function () {
const NO = window.NO, {$, $$, esc, fmt, h, S, clamp} = NO;
const CATS = {b: 'Beginner', i: 'Intermediate', a: 'Advanced', m: 'Maths', k: 'Code', l: 'Live modification', v: 'Interpretation', t: 'Tricky'};
const TOPICS = {data: 'Dataset & split', prep: 'Preprocessing', conv: 'Convolution', dil: 'Dilation', rf: 'Receptive field', params: 'Shapes & parameters', head: 'Pooling & head', loss: 'Softmax & loss', train: 'Training', eval: 'Evaluation', team: 'Transfer & team', code: 'Code'};
const TYPES = {mcq: 'Multiple choice', num: 'Numeric', short: 'Short answer', predict: 'Predict the output', bug: 'Find the bug', complete: 'Complete the code', viz: 'Explain the visualization'};

/* ---- question bank: c category, t type, p topic, q text, o options, a answer, e explanation ---- */
const Q = [
// Beginner
{c: 'b', t: 'mcq', p: 'data', q: 'How many images does the DL2-01 dataset contain in total?', o: ['300', '500', '1,000', '60,000'], a: 1, e: '5 classes × 100 images = 500: 300 train, 100 validation, 100 test.'},
{c: 'b', t: 'mcq', p: 'data', q: 'Which CIFAR-10 classes were assigned to DL2-01?', o: ['airplane, car, bird, cat, deer', 'bird, cat, deer, dog, frog', 'cat, dog, horse, ship, truck', 'deer, dog, frog, horse, ship'], a: 1, e: 'Original IDs 2–6: bird, cat, deer, dog, frog.'},
{c: 'b', t: 'mcq', p: 'data', q: 'How many images per class are in train / validation / test?', o: ['80 / 10 / 10', '60 / 20 / 20', '50 / 25 / 25', '70 / 15 / 15'], a: 1, e: '60 + 20 + 20 = 100 per class, balanced across the five classes.'},
{c: 'b', t: 'mcq', p: 'prep', q: 'What is the input shape of Model A?', o: ['32 × 32 × 3', '96 × 96 × 1', '96 × 96 × 3', '224 × 224 × 3'], a: 2, e: 'The 32 × 32 CIFAR images are resized to 96 × 96 with 3 colour channels.'},
{c: 'b', t: 'mcq', p: 'conv', q: 'What does ReLU do to a value x?', o: ['Returns max(0, x)', 'Squashes x into (0, 1)', 'Returns |x|', 'Normalizes x to mean 0'], a: 0, e: 'ReLU keeps positive values and sets negative values to 0.'},
{c: 'b', t: 'mcq', p: 'head', q: 'What does MaxPooling2D(pool_size=2, strides=2) do to a 96 × 96 × 16 tensor?', o: ['96 × 96 × 8', '48 × 48 × 16', '48 × 48 × 32', '94 × 94 × 16'], a: 1, e: 'It keeps the maximum of each 2 × 2 window: height and width halve, channels stay.'},
{c: 'b', t: 'mcq', p: 'head', q: 'How many units does the output layer have, and which activation?', o: ['10, softmax', '5, softmax', '5, ReLU', '1, sigmoid'], a: 1, e: 'One probability per class: Dense(5, activation="softmax").'},
{c: 'b', t: 'mcq', p: 'loss', q: 'Which loss function trains both scratch models?', o: ['Mean squared error', 'Binary cross-entropy', 'Sparse categorical cross-entropy', 'Hinge loss'], a: 2, e: 'Integer labels 0–4 with a softmax output: sparse categorical cross-entropy.'},
{c: 'b', t: 'mcq', p: 'train', q: 'Which optimizer and learning rate were used?', o: ['SGD, 0.01', 'Adam, 0.001', 'Adam, 0.00001', 'RMSprop, 0.001'], a: 1, e: 'Adam with learning rate 0.001 (LEARNING_RATE in the configuration cell).'},
{c: 'b', t: 'mcq', p: 'data', q: 'What is the team\'s assigned random seed?', o: ['42', '2023', '2033', '1234'], a: 2, e: 'SEED = 2033, used for the split, the weights, shuffling and augmentation.'},
{c: 'b', t: 'short', p: 'conv', q: 'In one or two sentences: what is a feature map?', a: 'The 2-D output of one convolution filter over the whole input: at each position it says how strongly the pattern that filter detects is present there.', kw: ['filter', 'position', 'pattern|activation|response']},
{c: 'b', t: 'mcq', p: 'dil', q: 'What is the only difference between Model A and Model A-D?', o: ['A-D has more filters', 'A-D uses dilation rate 2 in conv2', 'A-D uses a bigger kernel', 'A-D has no pooling'], a: 1, e: 'build_cnn(conv2_dilation=1) vs build_cnn(conv2_dilation=2). Everything else is identical.'},
{c: 'b', t: 'mcq', p: 'eval', q: 'Which data decides which checkpoint is saved?', o: ['Training loss', 'Validation loss', 'Test accuracy', 'The last epoch'], a: 1, e: 'ModelCheckpoint(monitor="val_loss", mode="min", save_best_only=True).'},
{c: 'b', t: 'mcq', p: 'train', q: 'For how many epochs was each scratch model trained?', o: ['8', '10', '12', '20'], a: 2, e: 'EPOCHS = 12; the best epochs were 10 (A) and 12 (A-D).'},
// Intermediate
{c: 'i', t: 'mcq', p: 'data', q: 'Why are the class IDs 2–6 remapped to 0–4?', o: ['To make the images smaller', 'The 5-unit softmax and sparse cross-entropy need labels 0 … 4', 'TFDS requires it', 'To hide the class names'], a: 1, e: 'The loss reads p[label]; with 5 outputs only indices 0–4 exist.'},
{c: 'i', t: 'mcq', p: 'data', q: 'Why is the validation set taken from the official train split?', o: ['The test split is too small', 'Validation is development data: it guides checkpoint choice, so it must not come from the held-out test split', 'It has better images', 'Keras requires it'], a: 1, e: 'Everything that influences decisions comes from development data; the test split stays untouched until the final evaluation.'},
{c: 'i', t: 'mcq', p: 'prep', q: 'Why is augmentation applied to training images only?', o: ['It is too slow for validation', 'Validation and test must be fixed so their scores are deterministic and comparable', 'Keras forbids it', 'Augmentation increases the number of labels'], a: 1, e: 'Random flips on validation would change val_loss from run to run and could change which checkpoint is saved.'},
{c: 'i', t: 'mcq', p: 'prep', q: 'What does RandomRotation(10/360) mean?', o: ['Rotate by exactly 10°', 'Rotate by a random angle up to ±10°', 'Rotate by up to ±36°', 'Rotate 10 times'], a: 1, e: 'The factor is a fraction of a full turn: 10/360 × 360° = ±10°.'},
{c: 'i', t: 'mcq', p: 'head', q: 'What does GlobalAveragePooling2D output from a 12 × 12 × 64 tensor?', o: ['12 × 12', '144 values', '64 values, one mean per channel', '9,216 values'], a: 2, e: 'It averages each of the 64 feature maps over all 144 positions.'},
{c: 'i', t: 'mcq', p: 'head', q: 'What does Dropout(0.2) do when the model predicts (inference)?', o: ['Drops 20% of the neurons', 'Nothing: it is active only during training', 'Multiplies outputs by 0.8', 'Adds noise'], a: 1, e: 'Keras uses inverted dropout: during training it zeros 20% and scales the rest by 1/0.8; at inference it passes values unchanged.'},
{c: 'i', t: 'mcq', p: 'params', q: 'Why do A and A-D have the same number of parameters?', o: ['Keras ignores dilation', 'The parameter formula (K·K·C_in + 1)·C_out has no dilation term: still 9 weights per input channel', 'A-D removes a bias', 'By coincidence'], a: 1, e: 'Dilation only spaces the same 3 × 3 weights further apart.'},
{c: 'i', t: 'mcq', p: 'dil', q: 'Why does conv2 of A-D still output 48 × 48?', o: ['It uses stride 2', 'SAME padding grows to P = 2, which exactly compensates K_eff = 5', 'Dilation never changes size', 'Pooling fixes it'], a: 1, e: 'O = (48 + 2·2 − 5)/1 + 1 = 48.'},
{c: 'i', t: 'mcq', p: 'train', q: 'How many weight updates happen in one epoch?', o: ['16', '19', '300', '12'], a: 1, e: '300 images / batch 16 = 18.75 → 19 batches (the last one has 12 images).'},
{c: 'i', t: 'mcq', p: 'eval', q: 'Why is macro-F1 lower than accuracy for Model A (0.32 vs 0.37)?', o: ['A bug', 'Macro-F1 averages per-class F1; bird has F1 = 0 because A never predicts it correctly', 'Macro-F1 counts training data', 'Accuracy is rounded'], a: 1, e: 'Each class counts equally in macro-F1, so a failed class pulls it down.'},
{c: 'i', t: 'mcq', p: 'team', q: 'What range does MobileNetV2 expect its inputs in?', o: ['[0, 1]', '[0, 255]', '[−1, 1]', 'Mean 0, std 1 per channel'], a: 2, e: 'preprocess_input computes x / 127.5 − 1.'},
{c: 'i', t: 'short', p: 'data', q: 'What is data leakage, and how did the notebook guard against it?', a: 'Leakage is when information from the evaluation data reaches training or model selection, making scores too optimistic. The notebook draws test from the official test split, uses SHA-256 and dHash to reject exact and near duplicates across splits, checks for shared IDs, and never uses test data for decisions.', kw: ['test', 'hash|duplicate', 'train|selection']},
{c: 'i', t: 'mcq', p: 'data', q: 'What is the difference between SHA-256 and dHash?', o: ['None', 'SHA-256 detects exact copies; dHash detects visually similar images', 'dHash is a password hash', 'SHA-256 is faster'], a: 1, e: 'One different pixel changes the SHA-256 completely, but only a few dHash bits.'},
{c: 'i', t: 'mcq', p: 'conv', q: 'What does padding="same" mean at stride 1?', o: ['No padding', 'Zero padding so the output has the same height and width', 'Reflect the image borders', 'Same kernel for every channel'], a: 1, e: 'P = (K_eff − 1)/2 zeros on each side.'},
{c: 'i', t: 'mcq', p: 'eval', q: 'Model A\'s validation loss was lowest at epoch 10. Which weights are in model_a_best.keras?', o: ['Epoch 12 (last)', 'Epoch 10', 'An average of all epochs', 'Epoch 1'], a: 1, e: 'save_best_only=True keeps the epoch with the lowest val_loss.'},
{c: 'i', t: 'mcq', p: 'prep', q: 'Does resizing 32 × 32 to 96 × 96 add information?', o: ['Yes, 9× more detail', 'No, interpolation only creates smooth in-between pixels', 'Yes, it sharpens edges', 'Only for the colour channels'], a: 1, e: 'It gives the network room for three pooling stages and matches the transfer models, but no new detail.'},
// Advanced
{c: 'a', t: 'mcq', p: 'rf', q: 'What is the receptive field of one pool3 position in Model A?', o: ['7 × 7', '18 × 18', '22 × 22', '26 × 26'], a: 2, e: 'conv1 3 → pool1 4 → conv2 8 → pool2 10 → conv3 18 → pool3 22 input pixels.'},
{c: 'a', t: 'mcq', p: 'rf', q: 'And in Model A-D?', o: ['22 × 22', '24 × 24', '26 × 26', '30 × 30'], a: 2, e: 'conv2 adds (5 − 1) × 2 = 8 instead of 4, so every later value is 4 larger: 26.'},
{c: 'a', t: 'mcq', p: 'rf', q: 'After GlobalAveragePooling, which part of the image can the final decision depend on?', o: ['Only the centre 22 × 22', 'The whole 96 × 96 image', 'Only the top-left corner', 'One pixel'], a: 1, e: 'GAP averages all 12 × 12 positions, whose receptive fields together cover the whole image.'},
{c: 'a', t: 'short', p: 'dil', q: 'Why does a larger receptive field not guarantee better accuracy?', a: 'Dilation spreads the same 9 weights over a wider area, so it skips the pixels in between and can miss fine detail; the receptive field is a theoretical maximum, not what the network actually uses; and with tiny 32-pixel originals and 300 training images other limits (data, capacity) dominate. Only measurements decide: here A-D was not better.', kw: ['skip|gap|detail', 'data|measure|capacity']},
{c: 'a', t: 'mcq', p: 'dil', q: 'What is a known weakness of dilated convolutions ("gridding")?', o: ['They need more memory', 'Neighbouring pixels between the taps are not looked at by that layer', 'They cannot use ReLU', 'They change the number of channels'], a: 1, e: 'With d = 2, 16 of the 25 positions in the 5 × 5 span are skipped.'},
{c: 'a', t: 'mcq', p: 'train', q: 'Why could A and A-D start from exactly the same initial weights?', o: ['They were copied by hand', 'Same seed reset and identical weight shapes (dilation does not change any shape)', 'Keras always uses zeros', 'They could not; they differ'], a: 1, e: 'Cell 50 checks this: initial weights match for every layer.'},
{c: 'a', t: 'mcq', p: 'train', q: 'Which evidence shows that the scratch models underfit rather than overfit?', o: ['Validation accuracy far above training accuracy', 'Training accuracy is about as low as validation accuracy (≈ 0.28–0.35)', 'The loss reached zero', 'The test accuracy is 100%'], a: 1, e: 'Overfitting needs a gap: high training, low validation accuracy. Here both are low.'},
{c: 'a', t: 'mcq', p: 'team', q: 'Why did B1 fine-tune with learning rate 0.00001?', o: ['To train faster', 'Small steps adjust the pretrained features without destroying them', 'Because Adam needs it', 'It is the default'], a: 1, e: 'A large learning rate on unfrozen pretrained layers can wipe out useful ImageNet features.'},
{c: 'a', t: 'mcq', p: 'team', q: 'Why are BatchNormalization layers kept frozen during fine-tuning?', o: ['They have no weights', 'Updating their running statistics on 16-image batches would disturb the pretrained features', 'Keras forbids it', 'They are not used'], a: 1, e: 'The weight-change table shows BN variables unchanged between B0 and B1.'},
{c: 'a', t: 'short', p: 'eval', q: 'A scored 37% and A-D 36% on the test set. Is A better?', a: 'No meaningful difference: 100 test images, so one image is one percentage point; the 95% interval around 37% is roughly 28–47%. Both models are weak and similar.', kw: ['100|one image', 'interval|noise|significant']},
{c: 'a', t: 'mcq', p: 'loss', q: 'What loss do you expect from an untrained 5-class model that predicts uniformly?', o: ['0', '0.2', 'ln 5 ≈ 1.609', '5'], a: 2, e: '−ln(1/5) = 1.609. Model A\'s first epoch had training loss 1.618.'},
{c: 'a', t: 'mcq', p: 'conv', q: 'What is the shape of conv1\'s kernel tensor in Keras?', o: ['(16, 3, 3)', '(3, 3, 3, 16)', '(3, 3, 16)', '(96, 96, 16)'], a: 1, e: 'Height × width × input channels × filters: 432 weights + 16 biases = 448.'},
// Maths
{c: 'm', t: 'num', p: 'params', q: 'Parameters of conv1 (3 × 3, 3 → 16 channels)?', a: 448, e: '(3·3·3 + 1) × 16 = 28 × 16 = 448.'},
{c: 'm', t: 'num', p: 'params', q: 'Parameters of conv2 (3 × 3, 16 → 32 channels)?', a: 4640, e: '(3·3·16 + 1) × 32 = 145 × 32 = 4,640.'},
{c: 'm', t: 'num', p: 'params', q: 'Parameters of conv3 (3 × 3, 32 → 64 channels)?', a: 18496, e: '(3·3·32 + 1) × 64 = 289 × 64 = 18,496.'},
{c: 'm', t: 'num', p: 'params', q: 'Parameters of Dense(32) after GAP of 64 channels?', a: 2080, e: '(64 + 1) × 32 = 2,080.'},
{c: 'm', t: 'num', p: 'params', q: 'Parameters of the output layer Dense(5)?', a: 165, e: '(32 + 1) × 5 = 165.'},
{c: 'm', t: 'num', p: 'params', q: 'Total parameters of Model A?', a: 25829, e: '448 + 4,640 + 18,496 + 2,080 + 165 = 25,829.'},
{c: 'm', t: 'num', p: 'dil', q: 'Effective kernel size for K = 3, d = 2?', a: 5, e: 'K_eff = d(K − 1) + 1 = 2 × 2 + 1 = 5.'},
{c: 'm', t: 'num', p: 'dil', q: 'Effective kernel size for K = 3, d = 3?', a: 7, e: '3 × 2 + 1 = 7.'},
{c: 'm', t: 'num', p: 'dil', q: 'SAME padding per side for K = 3, d = 2 (stride 1)?', a: 2, e: 'P = (K_eff − 1)/2 = (5 − 1)/2 = 2.'},
{c: 'm', t: 'num', p: 'conv', q: 'Output size: input 48, K = 3, d = 2, VALID padding (P = 0), stride 1?', a: 44, e: '(48 + 0 − 5)/1 + 1 = 44.'},
{c: 'm', t: 'num', p: 'head', q: 'Output height of pool3 in Model A?', a: 12, e: '96 → 48 → 24 → 12.'},
{c: 'm', t: 'num', p: 'loss', q: 'Cross-entropy when the true class gets probability 0.2 (3 decimals)?', a: 1.609, tol: .005, e: '−ln(0.2) = 1.609.'},
{c: 'm', t: 'num', p: 'loss', q: 'Cross-entropy when the true class gets probability 0.8 (3 decimals)?', a: .223, tol: .002, e: '−ln(0.8) = 0.223.'},
{c: 'm', t: 'num', p: 'train', q: 'Gradient descent: θ = 0.4, gradient 0.2, η = 0.001. New θ?', a: .3998, tol: .00001, e: '0.4 − 0.001 × 0.2 = 0.3998.'},
{c: 'm', t: 'num', p: 'loss', q: 'Softmax of logits [2, 1, 0.5, 0.2, −1]: probability of the first class (3 decimals)?', a: .554, tol: .002, e: 'e² / (e² + e¹ + e^0.5 + e^0.2 + e^−1) = 7.389 / 13.336 = 0.554.'},
{c: 'm', t: 'num', p: 'eval', q: 'Model A predicted "cat" 31 times on the test set, 13 of them correctly. Precision for cat (3 decimals)?', a: .419, tol: .002, e: 'TP / (TP + FP) = 13 / 31 = 0.419.'},
{c: 'm', t: 'num', p: 'eval', q: 'There are 20 test cats and A found 13. Recall for cat?', a: .65, tol: .002, e: 'TP / (TP + FN) = 13 / 20 = 0.65.'},
{c: 'm', t: 'num', p: 'eval', q: 'F1 for cat with precision 0.419 and recall 0.65 (2 decimals)?', a: .51, tol: .006, e: '2PR / (P + R) = 2 × 0.419 × 0.65 / 1.069 = 0.51.'},
{c: 'm', t: 'num', p: 'train', q: 'Total weight updates for 12 epochs of 19 batches?', a: 228, e: '12 × 19 = 228.'},
{c: 'm', t: 'num', p: 'prep', q: 'A resized pixel value is 204. Model A input value?', a: .8, tol: .001, e: '204 / 255 = 0.8.'},
{c: 'm', t: 'num', p: 'prep', q: 'The same pixel 51 for MobileNetV2 (x / 127.5 − 1)?', a: -.6, tol: .001, e: '51 / 127.5 − 1 = 0.4 − 1 = −0.6.'},
{c: 'm', t: 'num', p: 'rf', q: 'Receptive field of one conv2 output neuron in Model A-D, in input pixels?', a: 12, e: 'conv1 3, pool1 4 (jump 2), conv2: 4 + (5 − 1) × 2 = 12.'},
{c: 'm', t: 'num', p: 'params', q: 'How many weights (without biases) does conv2 have?', a: 4608, e: '3 × 3 × 16 × 32 = 4,608 (+ 32 biases = 4,640).'},
// Code
{c: 'k', t: 'predict', p: 'code', q: 'What does this print?', code: 'x = tf.zeros((1, 48, 48, 16))\ny = tf.keras.layers.Conv2D(32, 3, padding="same", dilation_rate=2)(x)\nprint(y.shape)', o: ['(1, 44, 44, 32)', '(1, 48, 48, 32)', '(1, 48, 48, 16)', '(1, 24, 24, 32)'], a: 1, e: 'SAME padding keeps 48 × 48; 32 filters give 32 channels.'},
{c: 'k', t: 'predict', p: 'code', q: 'What does this print for Model A-D?', code: 'model_ad = build_cnn(conv2_dilation=2, name="model_ad")\nprint(model_ad.count_params())', o: ['25,829 (printed as 25829)', '30,437', '21,221', 'It raises an error'], a: 0, e: 'Dilation adds no parameters.'},
{c: 'k', t: 'bug', p: 'code', q: 'Which line breaks the evaluation protocol?', code: '1  train_ds = make_train_dataset()\n2  val_ds = make_eval_dataset(val_images, val_labels)\n3  val_ds = val_ds.map(lambda x, y: (augment(x, training=True), y))\n4  model.fit(train_ds, validation_data=val_ds, epochs=EPOCHS)', o: ['Line 1', 'Line 2', 'Line 3', 'Line 4'], a: 2, e: 'Augmenting validation makes val_loss random, so checkpoint selection is no longer deterministic.'},
{c: 'k', t: 'bug', p: 'code', q: 'Which line leaks test data into model selection?', code: '1  checkpoint = ModelCheckpoint(path, monitor="val_loss", save_best_only=True)\n2  model.fit(train_ds,\n3            validation_data=(test_images, test_labels),\n4            epochs=EPOCHS, callbacks=[checkpoint])', o: ['Line 1', 'Line 2', 'Line 3', 'Line 4'], a: 2, e: 'The test set is used as validation, so it chooses the checkpoint. The correct data is (val_images, val_labels).'},
{c: 'k', t: 'bug', p: 'code', q: 'Training crashes with "Received a label value of 6 which is outside the valid range of [0, 5)". What is missing?', code: 'labels = all_train_labels[selected]      # values 2..6\nmodel.compile(loss="sparse_categorical_crossentropy", optimizer="adam")\nmodel.fit(images, labels, epochs=12)', o: ['A bigger output layer', 'The label remapping 2–6 → 0–4', 'One-hot encoding', 'A lower learning rate'], a: 1, e: 'Apply LABEL_MAP first; Dense(5) only has indices 0–4.'},
{c: 'k', t: 'complete', p: 'code', q: 'Complete conv2 for Model A-D:', code: 'tf.keras.layers.Conv2D(32, kernel_size=3, strides=1, padding="same", dilation_rate=____, activation="relu", name="conv2")', a: ['2'], e: 'dilation_rate=2 (in the notebook: dilation_rate=conv2_dilation with conv2_dilation=2).'},
{c: 'k', t: 'complete', p: 'code', q: 'Complete the loss argument:', code: 'model.compile(optimizer=tf.keras.optimizers.Adam(learning_rate=LEARNING_RATE),\n              loss="____", metrics=["accuracy"])', a: ['sparse_categorical_crossentropy'], e: 'Integer labels → sparse categorical cross-entropy.'},
{c: 'k', t: 'complete', p: 'code', q: 'Complete the checkpoint so it keeps the best validation epoch:', code: 'tf.keras.callbacks.ModelCheckpoint(filepath=checkpoint_path, monitor="____", mode="min", save_best_only=True)', a: ['val_loss'], e: 'monitor="val_loss" with mode="min".'},
{c: 'k', t: 'complete', p: 'code', q: 'Complete the augmentation for ±10°:', code: 'tf.keras.layers.RandomRotation(____, fill_mode="reflect")', a: ['10/360', '10 / 360', '0.0278', '0.02778', '1/36'], e: '10/360 of a full turn.'},
{c: 'k', t: 'predict', p: 'code', q: 'Which index is the largest?', code: 'z = np.array([2.0, 1.0, 0.5, 0.2, -1.0])\np = np.exp(z) / np.exp(z).sum()\nprint(p.argmax(), round(p.sum(), 6))', o: ['0 1.0', '4 1.0', '0 13.336', '1 1.0'], a: 0, e: 'Softmax keeps the order of the logits; the probabilities sum to 1.'},
{c: 'k', t: 'bug', p: 'code', q: 'What is wrong for MobileNetV2?', code: 'x = images_96 / 255.0\nx = tf.keras.applications.mobilenet_v2.preprocess_input(x)\nfeatures = backbone(x)', o: ['Nothing', 'Double normalization: inputs end up in about [−1, −0.99]', 'Wrong image size', 'preprocess_input must come last'], a: 1, e: 'preprocess_input expects 0–255 values; give it the [0, 255] float32 copy.'},
{c: 'k', t: 'predict', p: 'code', q: 'Two calls of model.predict on the same image, with Dropout(0.2) in the model. The outputs are…', code: 'p1 = model_a.predict(x)\np2 = model_a.predict(x)\nprint(np.allclose(p1, p2))', o: ['True', 'False', 'Random', 'An error'], a: 0, e: 'predict runs in inference mode: dropout is off, so the output is deterministic.'},
// Live modification
{c: 'l', t: 'num', p: 'dil', q: 'The professor asks: set conv2\'s dilation to 3. What is K_eff now?', a: 7, e: '3 × (3 − 1) + 1 = 7; SAME padding becomes 3.'},
{c: 'l', t: 'num', p: 'params', q: 'After setting conv2\'s dilation to 3, how many parameters does the model have?', a: 25829, e: 'Unchanged: dilation does not enter the parameter formula.'},
{c: 'l', t: 'num', p: 'params', q: 'Change conv1 to 32 filters. How many parameters does conv2 have now?', a: 9248, e: 'conv2\'s input now has 32 channels: (3·3·32 + 1) × 32 = 9,248.'},
{c: 'l', t: 'num', p: 'params', q: 'Change Dense(32) to Dense(64). Parameters of that dense layer?', a: 4160, e: '(64 + 1) × 64 = 4,160 (and the output layer becomes (64 + 1) × 5 = 325).'},
{c: 'l', t: 'num', p: 'conv', q: 'Change every conv layer to padding="valid". Output height of conv1?', a: 94, e: '96 − 3 + 1 = 94.'},
{c: 'l', t: 'num', p: 'train', q: 'Change the batch size to 32. Updates per epoch?', a: 10, e: '300 / 32 = 9.375 → 10 batches.'},
{c: 'l', t: 'mcq', p: 'head', q: 'Change Dropout(0.2) to Dropout(0.5). What happens?', o: ['Parameters change; no retraining', 'Parameters unchanged; retraining needed to see the effect', 'Shapes change', 'Nothing at all'], a: 1, e: 'Dropout has no weights, but it only acts during training, so a new run is needed.'},
{c: 'l', t: 'num', p: 'params', q: 'Change conv3 to kernel_size=5. Parameters of conv3?', a: 51264, e: '(5·5·32 + 1) × 64 = 801 × 64 = 51,264.'},
{c: 'l', t: 'num', p: 'conv', q: 'Give conv1 strides=2 (SAME padding). Output height of pool3?', a: 6, e: 'conv1 48 → pool1 24 → pool2 12 → pool3 6.'},
// Interpretation (with real visualizations)
{c: 'v', t: 'viz', viz: 'curves', p: 'train', q: 'These are the real validation (solid) and training (dashed) losses of A and A-D. What do they show?', o: ['Strong overfitting', 'Slow learning and underfitting: losses drop only a little from ≈ 1.61', 'The models reached zero loss', 'Training diverged'], a: 1, e: 'Both stay close to the starting loss ln 5 ≈ 1.61 and end near 1.53; training and validation are close.'},
{c: 'v', t: 'viz', viz: 'taps', p: 'dil', q: 'What does this grid show?', o: ['A 5 × 5 kernel with 25 weights', 'A 3 × 3 kernel with dilation 2: 9 taps spread over a 5 × 5 area', 'Max pooling', 'Stride 2'], a: 1, e: 'The coloured squares are the 9 sampled positions; the others are skipped.'},
{c: 'v', t: 'viz', viz: 'cm', p: 'eval', q: 'This is Model A\'s real test confusion matrix. Which class does A never predict correctly?', o: ['bird', 'cat', 'deer', 'frog'], a: 0, e: 'The bird row has 0 on the diagonal: A never outputs bird for any test image (the whole bird column is 0).'},
{c: 'v', t: 'viz', viz: 'fmap', p: 'conv', q: 'Left: the input. Right: one real conv1 feature map of Model A. What do the bright areas mean?', o: ['The brightest pixels of the photo', 'Positions where this filter\'s pattern is strongly present (high activation after ReLU)', 'Areas the model ignores', 'The receptive field'], a: 1, e: 'Each value is the filter\'s response at that position; ReLU sets negative responses to 0 (dark).'},
{c: 'v', t: 'mcq', p: 'team', q: 'Model A drops from 37% to 20% accuracy on greyscale test images. What does that suggest?', o: ['A is very robust', 'A relies heavily on colour cues', 'The greyscale images were broken', 'A uses shape only'], a: 1, e: 'Without colour it falls to chance level (20%).'},
{c: 'v', t: 'mcq', p: 'team', q: 'A takes ≈ 8 ms per image on CPU, MobileNetV2 ≈ 122 ms, but MobileNetV2 is 80–83% accurate. Best summary?', o: ['A is better overall', 'An accuracy–cost trade-off: the pretrained model is much more accurate but about 15× slower', 'Latency does not matter', 'Both are equal'], a: 1, e: 'Choose by the application\'s needs.'},
// Tricky
{c: 't', t: 'mcq', p: 'dil', q: 'Does dilation increase the number of parameters?', o: ['Yes, from 9 to 25 per channel', 'No', 'Only the biases', 'Only in the first layer'], a: 1, e: 'Same 9 weights per input channel, only spaced.'},
{c: 't', t: 'mcq', p: 'conv', q: 'Does the output height of a conv layer depend on its number of filters?', o: ['Yes', 'No: filters set the number of output channels, not the size', 'Only with SAME padding', 'Only with dilation'], a: 1, e: 'Height depends on I, K, d, P and S.'},
{c: 't', t: 'mcq', p: 'eval', q: 'Did the notebook use early stopping?', o: ['Yes, on the test set', 'Yes, on validation loss', 'No: all 12 epochs ran; ModelCheckpoint only kept the best one', 'No checkpoint was saved'], a: 2, e: 'There is no EarlyStopping callback; training always runs 12 epochs.'},
{c: 't', t: 'mcq', p: 'loss', q: 'Adding 3 to every logit changes the softmax probabilities how?', o: ['All increase', 'Not at all', 'The largest one increases', 'They no longer sum to 1'], a: 1, e: 'e^(z+3) = e³·e^z: the factor cancels in the fraction.'},
{c: 't', t: 'mcq', p: 'head', q: 'How many parameters do the three MaxPooling layers have together?', o: ['0', '3', '12', '448'], a: 0, e: 'Pooling only takes maxima; nothing is learned.'},
{c: 't', t: 'mcq', p: 'dil', q: 'How many input positions per input channel does one conv2 neuron of A-D actually read?', o: ['25', '9', '5', '49'], a: 1, e: 'It covers a 5 × 5 span but reads only the 9 dilated taps.'},
{c: 't', t: 'mcq', p: 'eval', q: 'A\'s final epoch had validation accuracy 0.31, the saved one 0.35. Why is the saved model not the last?', o: ['A bug', 'The checkpoint follows the lowest validation loss (epoch 10), not the last epoch', 'Accuracy was rounded', 'The test set chose it'], a: 1, e: 'val_loss was lowest at epoch 10.'},
{c: 't', t: 'short', p: 'rf', q: 'Why is the receptive field a theoretical number?', a: 'It counts every input pixel that can influence a neuron, but central pixels reach it through many more paths than border pixels, and learned weights may ignore parts; the effective receptive field is usually smaller and centre-weighted.', kw: ['path|centre|center', 'effective|weight']}
];
Q.forEach((q, k) => { q.id = q.c + k; });
NO.examCount = () => Q.length;
NO.EXAM = Q;

/* ---- persistence ---- */
const ST = () => NO.store.get('exam', {}) || {};
const save = s => NO.store.set('exam', s);
function record(id, ok, answer) { const s = ST(); const r = s[id] || {n: 0, ok: 0}; r.n++; if (ok) r.ok++; r.last = ok; r.ans = answer; r.t = Date.now(); s[id] = r; save(s); }

/* ---- exam view ---- */
let el, fCat = 'all', fTop = 'all', fMode = 'all', list = [], pos = 0, answered = false;
function mount(root) {
  el = root;
  el.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--ok)">Test myself · Exam</p><h1>${Q.length} questions on your project</h1>
   <p class="lede">Answers are hidden until you try. Your progress is saved in this browser only.</p>
   <div class="topicbar" id="exCat"></div><details class="codewrap" style="margin:0 0 10px"><summary>Filter by topic</summary><div class="topicbar" id="exTop" style="padding:8px 10px 0"></div></details>
   <div class="topicbar" id="exMode"><button data-m="all" aria-pressed="true">All</button><button data-m="new">Not attempted</button><button data-m="wrong">My wrong answers</button><button data-m="shuffle">Shuffle</button></div>
   <div class="card qcard" id="exQ"></div>
   <div class="grid2" style="margin-top:16px"><div class="card" id="exProg"></div><div class="card" id="exWeak"></div></div></div>`;
  $('#exMode', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; fMode = b.dataset.m; $$('#exMode button').forEach(x => x.setAttribute('aria-pressed', x === b)); build(); };
  el.addEventListener('keydown', e => { if (e.target.matches('input,textarea')) return; if (e.key === 'ArrowRight') { go(1); } else if (e.key === 'ArrowLeft') go(-1); else if (/^[1-4]$/.test(e.key)) { const b = $$('#exQ .opts button')[+e.key - 1]; if (b) b.click(); } });
}
function chips() {
  const s = ST(), cnt = f => Q.filter(f).length;
  $('#exCat').innerHTML = `<button data-c="all" aria-pressed="${fCat === 'all'}">All levels <small>${Q.length}</small></button>` + Object.entries(CATS).map(([k, v]) => `<button data-c="${k}" aria-pressed="${fCat === k}">${v} <small>${cnt(q => q.c === k)}</small></button>`).join('');
  $('#exTop').innerHTML = `<button data-t="all" aria-pressed="${fTop === 'all'}">All topics</button>` + Object.entries(TOPICS).map(([k, v]) => `<button data-t="${k}" aria-pressed="${fTop === k}">${v} <small>${cnt(q => q.p === k)}</small></button>`).join('');
  $$('#exCat button').forEach(b => { b.onclick = () => { fCat = b.dataset.c; build(); }; });
  $$('#exTop button').forEach(b => { b.onclick = () => { fTop = b.dataset.t; build(); }; });
  const done = Q.filter(q => s[q.id]).length, right = Q.filter(q => s[q.id] && s[q.id].last).length;
  $('#exProg').innerHTML = `<h3>Progress</h3><div class="big" style="margin:6px 0"><div><b>${done}</b><span>of ${Q.length} attempted</span></div><div><b class="ok">${right}</b><span>right on last try</span></div></div>${Object.entries(CATS).map(([k, v]) => { const qs = Q.filter(q => q.c === k), r = qs.filter(q => s[q.id] && s[q.id].last).length; return `<div class="row" style="gap:8px;font-size:13.5px"><span style="width:9.5em">${v}</span><div class="meter" style="flex:1"><i style="width:${r / qs.length * 100}%"></i></div><span>${r}/${qs.length}</span></div>`; }).join('')}<button class="btn sm" id="exReset" style="margin-top:8px">Reset exam progress</button>`;
  $('#exReset').onclick = () => { if (confirm('Delete your saved exam answers in this browser?')) { save({}); build(); } };
  const weak = Object.keys(TOPICS).map(t => { const qs = Q.filter(q => q.p === t && s[q.id]); const w = qs.filter(q => !s[q.id].last).length; return {t, w, n: qs.length}; }).filter(x => x.w > 0).sort((a, b) => b.w / b.n - a.w / a.n);
  $('#exWeak').innerHTML = `<h3>Weak topics</h3>${weak.length ? weak.slice(0, 5).map(x => `<div class="row" style="justify-content:space-between"><span>${TOPICS[x.t]} · <span class="no">${x.w} wrong</span> of ${x.n}</span><button class="btn sm" data-rev="${x.t}">Revise</button></div>`).join('') : '<p class="note">Answer some questions: topics you get wrong will appear here with a revise button and a link to the matching lab.</p>'}`;
  $$('[data-rev]').forEach(b => { b.onclick = () => { fTop = b.dataset.rev; fCat = 'all'; fMode = 'wrong'; $$('#exMode button').forEach(x => x.setAttribute('aria-pressed', x.dataset.m === 'wrong')); build(); }; });
}
function build() {
  const s = ST(); list = Q.filter(q => (fCat === 'all' || q.c === fCat) && (fTop === 'all' || q.p === fTop) && (fMode !== 'new' || !s[q.id]) && (fMode !== 'wrong' || (s[q.id] && !s[q.id].last)));
  if (fMode === 'shuffle') { const R = NO.rng(Date.now() % 100000); for (let k = list.length - 1; k > 0; k--) { const j = Math.floor(R() * (k + 1)); [list[k], list[j]] = [list[j], list[k]]; } }
  pos = 0; chips(); paintQ();
}
const LAB = {data: 'dataset', prep: 'prep', conv: 'conv', dil: 'dilation', rf: 'dilation', params: 'math', head: 'map/gap', loss: 'train', train: 'train', eval: 'results', team: 'team', code: 'notebook'};
function paintQ() {
  const box = $('#exQ'); answered = false;
  if (!list.length) { box.innerHTML = `<p class="note">${fMode === 'wrong' ? 'No wrong answers here. Well done.' : 'No questions match these filters.'}</p>`; return; }
  const q = list[pos], s = ST()[q.id];
  let body = '';
  if (q.code) body += `<figure class="code"><pre><code>${NO.hlPy(q.code)}</code></pre></figure>`;
  if (q.viz) body += `<div id="exViz" style="margin:8px 0"></div>`;
  if (q.o) body += `<div class="opts">${q.o.map((o, k) => `<button data-k="${k}"><b>${k + 1}.</b> ${esc(o)}</button>`).join('')}</div>`;
  else if (q.t === 'num') body += `<div class="row"><input class="in" id="exIn" inputmode="decimal" placeholder="Your number" aria-label="Your answer" style="max-width:200px"><button class="btn pri" id="exChk">Check</button></div>`;
  else if (q.t === 'complete') body += `<div class="row"><input class="in" id="exIn" placeholder="Fill the blank" aria-label="Your answer" style="max-width:340px;font-family:'JetBrains Mono',monospace"><button class="btn pri" id="exChk">Check</button></div>`;
  else body += `<textarea class="in" id="exIn" rows="4" placeholder="Write your answer as you would say it to the professor…" aria-label="Your answer" style="width:100%"></textarea><button class="btn pri" id="exChk" style="margin-top:6px">Show the model answer</button>`;
  box.innerHTML = `<div class="qmeta"><span class="tag">${CATS[q.c]}</span><span>${TOPICS[q.p]}</span><span>${TYPES[q.t]}</span><span style="margin-left:auto">${pos + 1} / ${list.length}</span>${s ? `<span class="${s.last ? 'ok' : 'no'}">last: ${s.last ? 'right' : 'wrong'}</span>` : ''}</div>
   <p class="qtext">${esc(q.q)}</p>${body}<div id="exExp"></div>
   <div class="qnav"><button class="btn" id="exPrev" ${pos ? '' : 'disabled'}>◀ Previous</button><button class="btn" id="exNext">${pos < list.length - 1 ? 'Next ▶' : 'Back to the first'}</button><a class="btn" href="#${LAB[q.p]}">Open the matching lab</a></div>`;
  $('#exPrev').onclick = () => go(-1); $('#exNext').onclick = () => go(1);
  $$('.opts button', box).forEach(b => { b.onclick = () => { if (answered) return; const k = +b.dataset.k, ok = k === q.a; $$('.opts button', box).forEach((x, i) => { if (i === q.a) x.classList.add('right'); else if (i === k) x.classList.add('wrong'); }); finish(q, ok, q.o[k]); }; });
  const chk = $('#exChk'); if (chk) { const inp = $('#exIn'); chk.onclick = () => check(q, inp.value); inp.addEventListener('keydown', e => { if (e.key === 'Enter' && q.t !== 'short') check(q, inp.value); }); }
  if (q.viz) paintViz(q.viz);
}
function check(q, v) {
  if (answered) return;
  if (q.t === 'num') { const x = parseFloat(String(v).replace(/,/g, '').replace('−', '-')); if (!isFinite(x)) { NO.toast('Enter a number'); return; } finish(q, Math.abs(x - q.a) <= (q.tol || 0), v); }
  else if (q.t === 'complete') { const n = s => s.replace(/\s|"|'/g, '').toLowerCase(); finish(q, q.a.some(a => n(a) === n(v)), v); }
  else { const kw = q.kw || [], hits = kw.filter(k => new RegExp(k, 'i').test(v)).length; answered = true;
    $('#exExp').innerHTML = `<div class="explain"><b>Model answer.</b> ${esc(q.a)}${v.trim() ? `<p class="note">Your answer mentions ${hits} of ${kw.length} key ideas.</p>` : ''}<div class="row" style="margin-top:8px"><span>How did you do?</span><button class="btn sm" data-self="1">I had it</button><button class="btn sm" data-self="0">Not yet</button></div></div>`;
    $$('[data-self]').forEach(b => { b.onclick = () => { record(q.id, b.dataset.self === '1', v); chips(); NO.toast('Saved'); b.parentElement.innerHTML = b.dataset.self === '1' ? '<span class="ok">Marked as right.</span>' : '<span class="no">Marked for revision.</span>'; }; }); }
}
function finish(q, ok, ans) {
  answered = true; record(q.id, ok, ans); chips();
  const a = q.o ? q.o[q.a] : Array.isArray(q.a) ? q.a[0] : (typeof q.a === 'number' ? fmt(q.a) : q.a);
  $('#exExp').innerHTML = `<div class="explain"><b class="${ok ? 'ok' : 'no'}">${ok ? 'Right.' : 'Not quite.'}</b> ${ok ? '' : `Answer: <b>${esc(String(a))}</b>. `}${esc(q.e)}</div>`;
}
function go(d) { if (!list.length) return; pos = (pos + d + list.length) % list.length; paintQ(); $('#exQ').scrollIntoView({block: 'nearest'}); }
function paintViz(kind) {
  const box = $('#exViz');
  if (kind === 'curves') { box.innerHTML = '<canvas style="width:100%"></canvas>'; NO.drawCurves($('canvas', box), ['A', 'A-D'], 'loss'); }
  else if (kind === 'taps') { const n = 7, on = new Set(); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) on.add((3 + 2 * j) * n + 3 + 2 * i); box.innerHTML = `<div class="taps d" style="grid-template-columns:repeat(7,28px)">${Array.from({length: 49}, (_, k) => `<i class="${on.has(k) ? 'on' : ''}"></i>`).join('')}</div>`; }
  else if (kind === 'cm') { const c = NO.D.confusion && NO.D.confusion.A; box.innerHTML = c ? `<div class="scroll"><table class="t"><tr><th class="l">true \\ predicted</th>${NO.CLS.map(x => `<th>${x}</th>`).join('')}</tr>${c.map((r, i) => `<tr><td class="l">${NO.CLS[i]}</td>${r.map((v, j) => `<td style="${i === j ? 'font-weight:800' : ''}">${v}</td>`).join('')}</tr>`).join('')}</table></div>` : '<p class="missing">Confusion matrix not available.</p>'; }
  else if (kind === 'fmap') { const i = 300, ch = NO.topChannels('A', i, 'conv1', 1)[0]; box.innerHTML = `<div class="figrow"><figure><canvas width="96" height="96"></canvas><figcaption>${NO.M[i].id}</figcaption></figure><figure><canvas width="96" height="96"></canvas><figcaption>conv1 map ${ch}</figcaption></figure></div>`; const cs = $$('canvas', box); cs[0].getContext('2d').drawImage(NO.rgbCanvas(NO.x255(i), 96), 0, 0); cs[1].getContext('2d').drawImage(NO.featureCanvas('A', i, 'conv1', ch), 0, 0); }
}
NO.views.exam = {mount, show() { build(); }};

/* =====================================================================
   LIVE MODIFICATION LAB
   ===================================================================== */
const TASKS = [
  {id: 'dil3', title: 'Change conv2\'s dilation to 3', req: 'The professor says: "Make the dilated model look even wider: use dilation 3 in conv2."', snip: [45, 'tf.keras.layers.Conv2D(32', 2], line: 'model_ad = build_cnn(conv2_dilation=2, name="model_ad")', accept: /conv2_dilation\s*=\s*3/, arch: {dil: [1, 3, 1]}, retrain: 'Yes. The weights are the same shape, but they were learned for d = 2; a new run with d = 3 is needed.', code: 'tf.keras.utils.set_random_seed(SEED)\nmodel_d3 = build_cnn(conv2_dilation=3, name="model_d3")\nmodel_d3.summary()            # still 25,829 parameters, conv2 still 48 x 48 x 32\n# K_eff = 3 * (3 - 1) + 1 = 7, SAME padding = 3, receptive field at pool3 = 30 px'},
  {id: 'f1', title: 'Double conv1\'s filters (16 → 32)', req: '"What if conv1 had 32 filters?"', snip: [45, 'tf.keras.layers.Conv2D(16', 2], line: 'tf.keras.layers.Conv2D(16, kernel_size=3, strides=1, padding="same", dilation_rate=1,', accept: /Conv2D\(\s*32\s*,/, arch: {filters: [32, 32, 64]}, retrain: 'Yes: new weight shapes in conv1 and conv2.', code: 'tf.keras.layers.Conv2D(32, kernel_size=3, strides=1, padding="same", dilation_rate=1,\n                       activation="relu", name="conv1"),\n# conv1: (3*3*3 + 1) * 32 = 896; conv2 input channels become 32: (3*3*32 + 1) * 32 = 9,248'},
  {id: 'k5', title: 'Use a 5 × 5 kernel in conv3', req: '"Give the last conv layer a larger kernel."', snip: [45, 'tf.keras.layers.Conv2D(64', 2], line: 'tf.keras.layers.Conv2D(64, kernel_size=3, strides=1, padding="same", dilation_rate=1,', accept: /kernel_size\s*=\s*5/, arch: {k3: 5}, retrain: 'Yes: conv3\'s weights become 5 × 5 × 32 × 64.', code: 'tf.keras.layers.Conv2D(64, kernel_size=5, strides=1, padding="same", dilation_rate=1,\n                       activation="relu", name="conv3"),\n# params: (5*5*32 + 1) * 64 = 51,264 (was 18,496); output still 24 x 24 x 64 with SAME padding'},
  {id: 's2', title: 'Stride 2 in conv1', req: '"Make conv1 downsample by itself."', snip: [45, 'tf.keras.layers.Conv2D(16', 2], line: 'tf.keras.layers.Conv2D(16, kernel_size=3, strides=1, padding="same", dilation_rate=1,', accept: /strides\s*=\s*2/, arch: {stride: [2, 1, 1]}, retrain: 'Yes, although the parameter count does not change: every later shape halves.', code: 'tf.keras.layers.Conv2D(16, kernel_size=3, strides=2, padding="same", dilation_rate=1,\n                       activation="relu", name="conv1"),\n# 96 -> 48 (conv1) -> 24 -> 12 -> 6 at pool3; parameters unchanged (25,829)'},
  {id: 'valid', title: 'VALID padding everywhere', req: '"Remove the zero padding."', snip: [45, 'tf.keras.layers.Conv2D(16', 2], line: 'tf.keras.layers.Conv2D(16, kernel_size=3, strides=1, padding="same", dilation_rate=1,', accept: /padding\s*=\s*["']valid["']/, arch: {pad: 'valid'}, retrain: 'Yes: same parameters, but every feature map is smaller and the learned weights assumed padding.', code: '# in all three Conv2D layers:\npadding="valid",\n# conv1 96 -> 94, pool1 47, conv2 45, pool2 22, conv3 20, pool3 10   (A, d = 1)'},
  {id: 'dense', title: 'Dense(32) → Dense(64)', req: '"Give the classifier head more neurons."', snip: [45, 'tf.keras.layers.Dense(32', 1], line: 'tf.keras.layers.Dense(32, activation="relu", name="dense32"),', accept: /Dense\(\s*64/, arch: {dense: 64}, retrain: 'Yes: new head weights.', code: 'tf.keras.layers.Dense(64, activation="relu", name="dense64"),\n# (64 + 1) * 64 = 4,160 and the output layer (64 + 1) * 5 = 325'},
  {id: 'drop', title: 'Dropout 0.2 → 0.5', req: '"Regularize more strongly."', snip: [45, 'tf.keras.layers.Dropout', 1], line: 'tf.keras.layers.Dropout(0.2, name="dropout"),', accept: /Dropout\(\s*0?\.5/, arch: {drop: .5}, retrain: 'Yes, to see any effect, because dropout acts only during training. Note: these models underfit, so stronger regularization would probably hurt.', code: 'tf.keras.layers.Dropout(0.5, name="dropout"),\n# no parameters change; during training 50% of the 32 values are zeroed and the rest scaled by 2'},
  {id: 'batch', title: 'Batch size 16 → 32', req: '"Train with bigger batches."', snip: [5, 'BATCH_SIZE', 1], line: 'BATCH_SIZE = 16', accept: /BATCH_SIZE\s*=\s*32/, custom: () => 'Updates per epoch: ⌈300 / 32⌉ = 10 (was 19)\nTotal updates in 12 epochs: 120 (was 228)\nParameters and shapes: unchanged', retrain: 'Yes: half as many updates, each averaging more images.', code: 'BATCH_SIZE = 32\n# ceil(300 / 32) = 10 updates per epoch, 120 in total'},
  {id: 'lr', title: 'Learning rate 0.001 → 0.0001', req: '"Train more carefully."', snip: [5, 'LEARNING_RATE', 1], line: 'LEARNING_RATE = 0.001', accept: /LEARNING_RATE\s*=\s*(0\.0001|1e-4)\b/, custom: () => 'Each Adam step is about 10× smaller.\nParameters and shapes: unchanged.\nWith 228 updates the models, which already underfit, would probably learn even less.', retrain: 'Yes.', code: 'LEARNING_RATE = 0.0001\n# or: tf.keras.optimizers.Adam(learning_rate=1e-4)'},
  {id: 'epochs', title: 'Train for 20 epochs', req: '"Train longer."', snip: [5, 'EPOCHS', 1], line: 'EPOCHS = 12', accept: /EPOCHS\s*=\s*20/, custom: () => 'Updates: 20 × 19 = 380 (was 228).\nParameters unchanged. Because the curves were still slowly improving and the models underfit, more epochs could help; the checkpoint still picks the best validation epoch.', retrain: 'Yes (set FORCE_RETRAIN = True so the saved checkpoints are not just reloaded).', code: 'EPOCHS = 20\nFORCE_RETRAIN = True'},
  {id: 'dil_all', title: 'Dilation 2 in conv3 as well', req: '"Dilate the last layer too."', snip: [45, 'tf.keras.layers.Conv2D(64', 2], line: 'tf.keras.layers.Conv2D(64, kernel_size=3, strides=1, padding="same", dilation_rate=1,', accept: /Conv2D\(64[^\n]*dilation_rate\s*=\s*2/, arch: {dil: [1, 2, 2]}, retrain: 'Yes.', code: 'tf.keras.layers.Conv2D(64, kernel_size=3, strides=1, padding="same", dilation_rate=2,\n                       activation="relu", name="conv3"),\n# conv3 K_eff = 5 adds (5 - 1) * 4 = 16 px instead of 8: receptive field at pool3 = 34 px'}
];
function modMount(root) {
  root.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--train)">Test myself · Live modification practice</p><h1>The professor asks for a change</h1>
   <p class="lede">For each request: edit the line, check it, then see the correct change, the maths, whether retraining is needed and the Python code. These are <b>practice simulations</b>: the notebook and checkpoints are never changed, and no model is retrained here. ${NO.badge('sim')}</p>
   <div class="topicbar" id="mdList">${TASKS.map((t, k) => `<button data-k="${k}">${esc(t.title)}</button>`).join('')}</div><div class="card" id="mdBox"></div></div>`;
  $$('#mdList button', root).forEach(b => { b.onclick = () => modTask(+b.dataset.k); });
}
function modTask(k) {
  const t = TASKS[k]; $$('#mdList button').forEach((b, i) => b.setAttribute('aria-pressed', i === k));
  const base = NO.arch(), mod = t.arch ? NO.arch(archOpts(t.arch)) : null;
  $('#mdBox').innerHTML = `<p class="kick">Request</p><h2>${esc(t.req)}</h2>
   <p class="note">The original code:</p>${NO.codeBlock(NO.nbLines(t.snip[0], t.snip[1], t.snip[2]))}
   <p><b>Your attempt.</b> Edit this line as you would in the notebook:</p><textarea class="in" id="mdIn" rows="2" style="width:100%;font-family:'JetBrains Mono',monospace" aria-label="Edit the line" spellcheck="false">${esc(t.line)}</textarea>
   <div class="row" style="margin-top:6px"><button class="btn pri" id="mdChk">Check my change</button><button class="btn" id="mdShow">Show the solution</button></div><div id="mdRes"></div>`;
  const reveal = ok => {
    const rows = mod ? `<div class="scroll"><table class="t"><tr><th class="l">Layer</th><th>Model A</th><th>Modified</th><th>Params A</th><th>Params modified</th></tr>${mod.rows.map((r, i) => { const q = base.rows[i], ch = r.out.join() !== q.out.join() || r.params !== q.params; return `<tr class="${ch ? 'hl' : ''}"><td class="l">${r.name}</td><td>${q.out.join('×')}</td><td>${r.out.join('×')}</td><td>${fmt(q.params)}</td><td>${fmt(r.params)}</td></tr>`; }).join('')}<tr class="sum"><td class="l">Total</td><td></td><td></td><td>${fmt(base.total)}</td><td>${fmt(mod.total)}</td></tr></table></div><p class="note">Receptive field at pool3: ${base.rf} px → <b>${mod.rf} px</b>. Calculated with the notebook's formulas ${NO.badge('formula')}</p>` : `<div class="calc">${esc(t.custom())}</div>`;
    $('#mdRes').innerHTML = `${ok == null ? '' : `<p class="${ok ? 'ok' : 'no'}"><b>${ok ? 'Correct change.' : 'Not the expected change yet.'}</b></p>`}<h3>The correct modification</h3>${NO.practiceBlock(t.code)}<h3>The maths</h3>${rows}<h3>Retraining needed?</h3><p>${esc(t.retrain)}</p>`;
  };
  $('#mdChk').onclick = () => reveal(t.accept.test($('#mdIn').value));
  $('#mdShow').onclick = () => reveal(null);
}
function archOpts(a) { const o = {...a}; if (a.k3) { delete o.k3; o.kPer = [3, 3, a.k3]; } return o; }
NO.views.modify = {mount: modMount, show() { if (!$('#mdBox').innerHTML) modTask(0); }};

/* =====================================================================
   PROFESSOR SIMULATION: 2 min explain · 2 min modify · 1 min contribution
   ===================================================================== */
const EXPLAIN = [
  ['Explain your dataset split, from CIFAR-10 to the 500 images.', 'CIFAR-10 has 10 classes; we were assigned IDs 2–6 (bird, cat, deer, dog, frog), remapped to 0–4. With seed 2033 I sampled per class 20 test images from the official test split, then 80 from the official train split: 60 train, 20 validation. SHA-256 and dHash checks reject duplicates; 16 checks pass and the manifest locks the split for the team.'],
  ['Walk me through Model A from input to output, with shapes.', '96 × 96 × 3 → conv1 16 filters 96 × 96 × 16 → pool 48 → conv2 32 filters 48 × 48 × 32 → pool 24 → conv3 64 filters 24 × 24 × 64 → pool 12 → GAP 64 → Dense 32 ReLU → Dropout 0.2 → Dense 5 softmax. 25,829 parameters, all trainable.'],
  ['What exactly is dilation and what changes in Model A-D?', 'Dilation spaces the kernel taps: K_eff = d(K − 1) + 1, so 3 × 3 with d = 2 covers 5 × 5 with the same 9 weights. Only conv2 changes. SAME padding becomes 2, so the output is still 48 × 48 × 32 and the parameters stay 4,640. The receptive field at pool3 grows from 22 to 26 pixels.'],
  ['How did you compute the parameter count?', 'Conv: (K·K·C_in + 1)·C_out → 448, 4,640, 18,496. Dense: (N_in + 1)·N_out → 2,080 and 165. Pooling, GAP and dropout have none. Total 25,829, which matches model.count_params().'],
  ['How did you avoid leakage, and how was the checkpoint chosen?', 'Test images come from the official test split and are never used for decisions. Duplicates are rejected with SHA-256 and dHash; the closest cross-split pair is 9 bits apart. ModelCheckpoint monitors val_loss and keeps the best epoch: 10 for A, 12 for A-D.'],
  ['Interpret your results.', 'Both models underfit: train and validation accuracy are both around 30–35%, and the test accuracy is 37% vs 36%. The difference is within noise on 100 images. Dilation increased the receptive field, but not the accuracy here. The transfer models reach 80–83% because of ImageNet features.'],
  ['What does the receptive field mean for your models?', 'It is the input region one neuron depends on: r_out = r_in + (K_eff − 1)·j_in. At pool3 it is 22 × 22 (A) and 26 × 26 (A-D). After GAP the decision uses all positions, so the whole image.'],
  ['Explain preprocessing and augmentation.', 'Resize 32 → 96 with bilinear interpolation, float32, divide by 255 for the scratch models (MobileNetV2 uses x / 127.5 − 1). Training only: random horizontal flip and rotation up to ±10°. Validation and test are not augmented, so they stay fixed.']
];
const CONTRIB = ['Summarize your own contribution to the team project in one minute.', 'What did you hand over to Adham and Jasmine, and why does it matter?', 'Which part of your work are you most confident about, and what would you improve?'];
const CONTRIB_A = 'I was Role A, data and the scratch CNNs: I selected and remapped the five classes, created the reproducible 500-image split with seed 2033 and the locked manifest, the duplicate and leakage checks, preprocessing and augmentation, built and verified Models A and A-D (25,829 parameters each), calculated shapes, parameters and receptive fields, trained both with validation-based checkpoints and handed over the manifest, the loading code and the checkpoints. With more time I would train longer, since the models underfit.';
let pf = null, pfTimer = 0;
function profMount(root) {
  root.innerHTML = `<div class="wrap"><p class="kick" style="color:var(--dil)">Test myself · Professor simulation</p><h1>Five minutes, three parts</h1>
   <p class="lede">2 minutes: explain. 2 minutes: a live modification. 1 minute: your contribution. Speak out loud, as in the real discussion. The tasks are drawn at random.</p>
   <div class="card" id="pfBox"></div></div>`;
  profIdle();
}
function profIdle() { clearInterval(pfTimer); const hist = NO.store.get('prof', []) || []; $('#pfBox').innerHTML = `<button class="btn pri" id="pfGo">Start a 5-minute session</button>${hist.length ? `<p class="note" style="margin-top:10px">Earlier sessions: ${hist.slice(-5).map(x => `${new Date(x.t).toLocaleDateString()} · ${x.score}/${x.max}`).join(' · ')}</p>` : ''}`; $('#pfGo').onclick = profStart; }
function profStart() {
  const R = NO.rng(Date.now() % 1e6), pick = a => a[Math.floor(R() * a.length)];
  pf = {ex: pick(EXPLAIN), mod: pick(TASKS), con: pick(CONTRIB), t0: Date.now(), dur: [120, 120, 60]};
  const paint = () => {
    const el2 = (Date.now() - pf.t0) / 1000, total = 300, left = Math.max(0, total - el2), ph = el2 < 120 ? 0 : el2 < 240 ? 1 : 2;
    const prompts = [`<p class="kick">Part 1 · Explain (2 min)</p><h2>${esc(pf.ex[0])}</h2>`, `<p class="kick">Part 2 · Live modification (2 min)</p><h2>${esc(pf.mod.req)}</h2><p>Say which line you would change, what happens to the shapes, the parameters and the receptive field, and whether retraining is needed.</p>${NO.codeBlock(NO.nbLines(pf.mod.snip[0], pf.mod.snip[1], pf.mod.snip[2]))}`, `<p class="kick">Part 3 · Contribution (1 min)</p><h2>${esc(pf.con)}</h2>`];
    $('#pfBox').innerHTML = `<div class="timer ${left < 20 ? 'low' : ''}" role="timer" aria-live="off">${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}</div>
     <div class="phases">${[[0, 120], [120, 240], [240, 300]].map(([a, b]) => `<div><i style="width:${clamp((el2 - a) / (b - a), 0, 1) * 100}%"></i></div>`).join('')}</div>
     ${prompts[ph]}<div class="row"><button class="btn" id="pfSkip">${ph < 2 ? 'Next part now' : 'Finish now'}</button><button class="btn" id="pfStop">Stop</button></div>`;
    $('#pfSkip').onclick = () => { pf.t0 -= (ph === 0 ? 120 - el2 : ph === 1 ? 240 - el2 : 300 - el2) * 1000; paint(); };
    $('#pfStop').onclick = profIdle;
    if (left <= 0) profEnd();
  };
  clearInterval(pfTimer); pfTimer = setInterval(() => { if (!document.hidden && S.view === 'professor') paint(); }, 500); paint();
}
function profEnd() {
  clearInterval(pfTimer);
  const ru = [['I gave correct numbers (shapes, 25,829, receptive fields 22 / 26)'], ['I explained why, not only what'], ['I named the exact line for the modification'], ['I stated the effect on shapes and parameters'], ['I said whether retraining is needed'], ['I mentioned validation-only model selection or leakage protection'], ['I described my own contribution clearly'], ['I stayed within time']];
  const t = pf.mod, mod = t.arch ? NO.arch(archOpts(t.arch)) : null;
  $('#pfBox').innerHTML = `<h2>Time. How did it go?</h2><div class="rubric">${ru.map((r, k) => `<label><input type="checkbox" data-k="${k}"> ${r[0]}</label>`).join('')}</div><button class="btn pri" id="pfSave">Save my self-assessment</button>
   <h3 style="margin-top:16px">Sample answers</h3><div class="explain"><b>${esc(pf.ex[0])}</b><p>${esc(pf.ex[1])}</p></div>
   <div class="explain"><b>${esc(t.req)}</b>${NO.practiceBlock(t.code)}<p>${mod ? `Total parameters ${fmt(mod.total)}, receptive field at pool3 ${mod.rf} px. ` : esc(t.custom()) + ' '}${esc(t.retrain)}</p></div>
   <div class="explain"><b>${esc(pf.con)}</b><p>${esc(CONTRIB_A)}</p></div><button class="btn" id="pfAgain" style="margin-top:10px">New session</button>`;
  $('#pfSave').onclick = () => { const sc = $$('.rubric input:checked').length, hist = NO.store.get('prof', []) || []; hist.push({t: Date.now(), score: sc, max: ru.length}); NO.store.set('prof', hist.slice(-30)); NO.toast(`Saved: ${sc} / ${ru.length}. ${sc < 6 ? 'Repeat the weak points in the exam.' : 'Strong.'}`); };
  $('#pfAgain').onclick = profStart;
}
NO.views.professor = {mount: profMount, show() { }, hide() { }};
})();
