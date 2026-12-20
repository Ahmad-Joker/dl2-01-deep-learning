# Verification report: Neural Odyssey

Date: 2026-12-12. Tested in the Chromium-based browser built into the Claude desktop app, served from localhost.

## 1. The data is the real project

| Check | Result |
|---|---|
| Manifest images | All 500 reloaded from TFDS `cifar10:3.0.2`. Every TFDS ID and SHA-256 matches `data/split_manifest.csv` (assertions in `tools/export_site_data.py`). |
| Checkpoints untouched | SHA-256 of all four `.keras` files is identical before and after the export (asserted). |
| Forward pass in the browser vs Keras | For all 500 images × 2 models, the predicted class agrees 1,000 / 1,000. One A-D training image (dl201_082) is an exact tie in the 5-decimal export. The largest probability difference is 0.000005, which is the export's rounding. |
| Intermediate activations (image dl201_300) | conv1 and conv2 per-channel means and the 64-value GAP vector agree with Keras to within 8 × 10⁻⁷. |
| Resize | The JavaScript bilinear resize matches `tf.image.resize` to within 0.0001 on 0–255 values (two checked rows). |
| Accuracies recomputed in the browser | Validation: A 35%, A-D 32% (recorded: 0.35, 0.32). Test: A 37%, A-D 36% (Jasmine's results.csv: 0.37, 0.36). |
| Macro-F1 recomputed from Jasmine's confusion matrix | A 0.3235, the same as `clean_metrics`. |
| Duplicate check recomputed from the 500 dHashes | Closest cross-split pair: 9 bits, the same as `data_validation.json`. 70,000 cross-split pairs. |
| Architecture formulas | 448 / 4,640 / 18,496 / 2,080 / 165 = 25,829 for both models. Receptive field at pool3: 22 (A) and 26 (A-D). Every numeric exam answer about the architecture was checked against the formula engine: dilation 3 → 30 px, conv3 5 × 5 → 51,264, conv1 stride 2 → pool3 6 × 6, VALID → 94, 32 conv1 filters → conv2 9,248, Dense 64 → 4,160, d = 2 in conv3 too → 34 px. |
| Notebook code | Every code block on the site is cut from the exported notebook cells at runtime. No code was retyped. |

## 2. Functional tests

| Area | Tested | Result |
|---|---|---|
| All 15 views | Load each view, console errors, horizontal overflow | No errors, no page-level overflow |
| Voyage | All 19 stations × both models, plus keys and controls | No errors |
| Network map | All 19 layers × both models; zoom to channels, compare mode, Fit, jump buttons | No errors. Channel grids show the real maps. |
| Exam | All 100 questions rendered. MCQ, numeric, completion and self-assessed answers saved and reset | Works. Progress is stored in localStorage. |
| Live modification | Edit → check → solution → maths → retraining note | Works (tested with dilation 3) |
| Professor | Start, skip parts, countdown, rubric save | Works |
| Results | Curves, epoch slider, 500-image verification run (~30 s) | Works |
| Offline file | `dist/Neural_Odyssey_offline.html` served alone | The page loads with only that one request; all views work |
| Themes and motion | Light study theme; reduced motion | Works |
| Viewports | Desktop 800 × 600 pane, tablet 768 × 1024, phone 375 × 812 | Usable at all three after the fixes below |

**Not tested:**

- Pinch gestures on a real touch device (the pointer logic is implemented and mouse wheel zoom was tested).
- Safari and Firefox.
- A screen reader.
- Opening the offline file with `file://` (the test browser limits file size). Over HTTP, the same file made no other requests.

## 3. Quality loop

### Scores after the first complete build (honest, out of 10)

| Category | Score | Evidence |
|---|---|---|
| Faithfulness to the real implementation | 9 | Verification above. Some explanatory text is necessarily general. |
| Feature coverage of the brief | 8 | All requested sections exist. There is no upload of new teammate results; the site uses the files in the repository. |
| Exploration (map, voyage) | 7 | The map's overview started mis-fitted with empty tensor faces. Compare-mode titles overlapped the labels. |
| Visual design | 7 | Consistent colour system and evidence badges. Some dense tables. |
| Mobile and tablet | 5 | The bottom mode bar was trapped at the top of the screen. The convolution grids were clipped. The voyage scene was cramped. |
| Accessibility | 6 | Keyboard on the map, voyage and exam. ARIA labels on canvases and controls. Reduced motion. No screen-reader audit. |
| Exam preparation value | 8 | 100 questions, 7 types, weak topics, drills, timed simulation |
| Honesty of labels | 8 | Some preprocessing numbers were labelled "from real weights". The landscape tips did not match the toy surface. |
| Performance | 7 | 2.7 MB data; about 70 ms per forward pass; verification takes about 30 s |

### Round 1: correctness

- The training animation crashed on the softmax stage (wrong key). Fixed.
- The map's tensor faces were drawn with height 1 (argument order). Fixed.
- `NO.views` was undefined before the modules registered. Fixed in core.
- A rounding tie in the export showed as a "mismatch". It is now reported as a tie, with the explanation.
- The confusion-matrix sentence was checked against the data and rewritten (dogs → cats; birds and frogs → deer).
- The learning-rate tips on the loss landscape were simulated and rewritten to match (0.3 converges, 1.2 and above diverges).
- Badges for image and manifest computations changed to "Computed from real data".
- The exact question count (100) replaces "80+".

### Round 2: layout, mobile and tablet

- The header's `backdrop-filter` made it the containing block of the fixed mode bar on phones. It is now removed on small screens, and the bottom bar sits at the bottom.
- The convolution number grids now size to the available width.
- Voyage on phones: a smaller sheet, compact controls, and the two-line caption no longer overlaps.
- Map: opens fitted to the network; re-fits when the layout changes until the user pans; compact controls on phones; shape labels hidden when crowded.
- Form labels with inline values no longer break onto three lines.
- The exam question now comes before the progress panels. Topic filters are collapsible.
- The split animation's labels moved below the bins.
- Notebook lines keep the highlighted code in one grid cell.

### Round 3: data checks

- Ran the full 500-image × 2-model browser verification. The accuracies equal the recorded values.
- Checked every architecture-related exam answer and modification drill against the formula engine.
- Privacy scan: none of the spreadsheet's 100 sensitive tokens (student IDs, Arabic full names) appear in any site file. No Arabic text, no credential-like strings.

### Scores after the three rounds

| Category | Score |
|---|---|
| Faithfulness to the real implementation | 9.5 |
| Feature coverage of the brief | 8 |
| Exploration (map, voyage) | 8 |
| Visual design | 7.5 |
| Mobile and tablet | 7.5 |
| Accessibility | 6.5 |
| Exam preparation value | 8.5 |
| Honesty of labels | 9 |
| Performance | 7 |

### Remaining limitations

- Accessibility relies on canvas descriptions plus the text panels. A screen-reader pass is still needed.
- The voyage scenes for dropout and backpropagation are illustrations (labelled as such). Dropout masks are random by nature, and gradients were not exported.
- Teammates' parts are shown from their saved result files. The site cannot run MobileNetV2 in the browser.

## 4. Team labs update (2026-12-21)

The site now covers Adham's part (Role B) and Jasmine's part (Role C), not only Role A. They were tested in the same browser, served from localhost.

### Data checks

| Check | Result |
|---|---|
| Jasmine's test views rebuilt in the browser | The blur (3 × 3 Gaussian, σ = 0.8, reflect padding) and greyscale (0.2989 R + 0.587 G + 0.114 B) views were re-implemented from her cell 12. Model A and A-D predictions on all 100 test images × 3 views agree with her `per_image_predictions.csv`: **600 / 600**. The largest probability difference is 0.00005, which is her 4-decimal rounding. |
| Confusion matrices and metrics | Recomputed in the browser from her 1,200 per-image predictions for all 4 models × 3 views. Accuracy and macro-F1 are equal to `clean_metrics.csv` and `robustness_results.csv` in **12 / 12** cases. The four clean matrices equal `confusion_matrix_*.csv`. All four Wilson intervals equal hers. |
| Grad-CAM for A and A-D | The browser computes the gradient by hand: softmax → dense layers → GAP → max pooling → conv3. The channel weights α<sub>k</sub> were compared with central finite differences on 220 checks (2 models × 5 images × 22 channels). The largest error is 9.6 × 10⁻⁹, against weights up to 1.9 × 10⁻⁴. The TensorFlow environment had been cleaned from this machine, so the maps were **not** compared numerically with TensorFlow's own Grad-CAM. They use the forward pass that matches Keras, plus a verified gradient. |
| Adham's freeze rule | Re-implemented from `apply_fine_tune_freeze` (his cell 35) over `b1_freeze_status.csv`. Last 20 layers with BatchNormalization frozen gives 1,194,880 trainable backbone weights, equal to `transfer_parameter_counts.csv`. Last 30 gives 1,510,720, equal to the printed output of his practice cell 56. Other settings are labelled "calculated, not trained". |
| Parameter formulas | Head (1280 + 1) × 32 + (32 + 1) × 5 = 41,157. Example backbone layers: 160 × 960 = 153,600, 3 × 3 × 960 = 8,640, 960 × 320 = 307,200, 320 × 1280 = 409,600, BN 4 × 1280 = 5,120. Each equals the freeze table. |
| Exam answers about Roles B and C | Each numeric answer was checked against the files: 41,157, 40,992, 8,640, 1,551,877, bird recall 13 / 20, 99 greyscale "cat" predictions for A, 1,200 rows, A-D dog → cat = 10. |
| Teammates' notebooks | Copied read-only with their saved outputs. Library warning logs (stderr) are left out because they contained local file paths. |
| Privacy | None of the spreadsheet's 100 IDs and Arabic names appear in any site file. There is no Arabic text, no credential-like string and no e-mail address. |
| Checkpoints | `export_team_data.py` never opens them. Their SHA-256 hashes are identical before and after. |

### Functional tests

| Area | Result |
|---|---|
| All 17 views, desktop and 375 px phone | No console errors and no horizontal page overflow. The confusion matrix scrolls inside its card on phones. |
| Adham's lab | Freeze slider, presets, BatchNormalization toggle, layer tap, curves toggle, weight-change dot tap, reveal answers. All work. |
| Jasmine's lab | Model, view and class filters, errors-only, confusion cell → image list, image detail with three views, live predictions and Grad-CAM for any class, 600-prediction recompute (about 30 s), browser timing. All work. |
| Notebook explorer | Switches between the three notebooks. Deep links such as `#notebook/adham:35` and `#notebook/jasmine:19` open and highlight the cell. Line explanations work. Old links like `#notebook/75` return to Ahmad's notebook. |
| Exam | All 127 questions render. There are two new topics (Adham 14 questions, Jasmine 13). |
| Professor simulation | Sessions run end to end for each role (Ahmad, Adham, Jasmine), with role-specific questions, modification drills and sample answers. |
| Offline file | Rebuilt (15 scripts inlined, 3.6 MB). Opened alone over HTTP, it made no other requests and all new views work. |

### Corrections made while checking

- The Team overview page said the pretrained models "lose much less" on greyscale. That was wrong: B0 loses 17 points and B1 loses 18, like A's 17. It now says they lose about as many points but stay at 63–65% and still recognize every class, while A predicts "cat" for 99 of 100 greyscale images.
- Draft lab text was checked against the data before publishing. "Model A after 12 epochs" was changed to its best epoch (10). "Exactly the size measured" was changed to the measured 0.00017 against the expected 0.0002.

### Scores after this update (honest, out of 10)

| Category | Before | Now | Why |
|---|---|---|---|
| Faithfulness to the real implementation | 9.5 | 9.5 | New numbers are checked against the files. Grad-CAM was not compared with TensorFlow directly. |
| Feature coverage of the brief | 8 | 9 | All three roles now have labs, notebooks, exam topics and drills. B0 and B1 still cannot run in the browser. |
| Exam preparation value | 8.5 | 9 | 127 questions and a professor simulation for every role. |
| Mobile and tablet | 7.5 | 7.5 | The new pages fit at 375 px, but tapping single layer bars on a phone is fiddly (the slider is the main control). |
| Accessibility | 6.5 | 6.5 | Same approach as before. Still no screen-reader audit. |

## 5. Guided journeys for Adham and Jasmine (2026-12-21)

The Neural voyage player now has three journeys: Ahmad (19 stations), Adham (10 steps) and Jasmine (11 steps). Pick one with the chips at the top of the voyage, the Start page buttons, or the button at the top of each teammate's lab.

| Check | Result |
|---|---|
| Every step of both new journeys | Opened one by one: no console errors, no missing notebook code, no "undefined" or "NaN" in any panel. |
| Next ▶, arrow keys, step dots, journey switch | All move to the right step and update the address (for example `#voyage/jasmine:inputs`). Switching back to Ahmad's journey restores the 19 stations. |
| Numbers on the scenes | Read from the saved files at runtime (histories, summaries, results, weight-change evidence, freeze table, per-image predictions, latency) or recomputed from them, as in section 4. Two scenes are labelled as illustrations: the "why borrow" picture and the learning-rate step-size picture. |
| Grad-CAM step | Uses the same verified browser computation as the evaluation lab. |
| Phone (375 px) | Scenes scale down to fit; the picker shows first names only; no page overflow. |
| Offline file | Rebuilt; the new script is inlined. |
