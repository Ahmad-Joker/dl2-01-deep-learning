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
