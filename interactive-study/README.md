# Neural Odyssey: inside the mind of a CNN

An interactive study site for **DL2-01, Role A** (data and scratch CNNs). It runs entirely in the browser with no backend, no framework and no external AI service. Every feature map, kernel and probability is computed from the real trained checkpoints. Every measured number is read from the repository files.

## Open it

| Option | How |
|---|---|
| Single offline file | Open `dist/Neural_Odyssey_offline.html` in any modern browser (double-click). It needs no other files and no internet. |
| Folder version | Serve the folder, for example `python -m http.server 8000 --directory interactive-study`, then open http://localhost:8000. Opening `index.html` directly also works. |

Fonts load from Google Fonts when you are online. Offline, the site falls back to system fonts.

## What is inside

| Mode | Sections |
|---|---|
| **Learn** | Start page · **Neural voyage** (19 stations from the dataset to the checkpoint, with warp, pause, replay, auto-travel, keyboard and swipe) · Dataset lab · Preprocessing lab · Notebook explorer · Team knowledge |
| **Explore** | **Network map** (pan, zoom and pinch; zoom into any tensor to see all its real channels; A and A-D side by side) · Convolution playground · A vs A-D with a receptive-field explorer · Maths playground (calculators and an architecture builder) · Training simulator · Real results |
| **Test myself** | Exam (100 questions, 8 levels, 7 question types, saved progress, weak topics) · Live modification practice (11 professor-style changes) · 5-minute professor simulation |

Top bar: switch between Model A and A-D, pick the passenger image, and open settings (light study theme, reduced motion, presentation mode, reset progress). The map and the voyage share the selected layer.

### Evidence labels

Every visual carries one of these badges:

- **Measured**: read from the project's saved files (histories, summaries, `results.csv`, validation JSON).
- **Computed from real weights**: calculated in your browser from the exported trained weights.
- **Computed from real data**: calculated in your browser from the real images or manifest.
- **Calculated**: from the notebook's formulas.
- **Illustration** and **Simulation**: teaching aids. Nothing is trained or saved.

Code blocks are labelled **Original code · notebook cell N** or **Modified practice example, not in the notebook**.

## How the data was made

`tools/export_site_data.py` is read-only. It:

1. Reloads the 500 manifest images from TFDS `cifar10:3.0.2` and checks every TFDS ID and SHA-256 against `data/split_manifest.csv`.
2. Loads `model_a_best.keras` and `model_ad_best.keras` and exports their weights. It also exports Keras's probabilities for all 500 images and a few intermediate activations as checks.
3. Copies the notebook cells, histories, summaries and the teammates' result files.
4. Hashes all four checkpoints before and after the export, and stops if any byte changed.

Nothing is retrained. The notebook and checkpoints are never modified.

```
python interactive-study/tools/export_site_data.py   # rebuild data/site_data.js (needs TensorFlow, TFDS)
python interactive-study/tools/build_offline.py      # rebuild dist/Neural_Odyssey_offline.html
```

## Verification

See [VERIFICATION.md](VERIFICATION.md). In short:

- The in-browser forward pass reproduces Keras for all 1,000 predictions (500 images × 2 models). Probabilities agree to within 0.000005.
- The browser's validation and test accuracies equal the recorded values (A 35% / 37%, A-D 32% / 36%).

## Privacy

The site contains first names only. It contains no student IDs, full names, assignment spreadsheet content or credentials. It is meant to stay inside this private repository.
