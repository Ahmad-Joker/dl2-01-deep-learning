# DL2-01 — Animal Category Recognition

Team **DL2-01** · Deep Learning Final Project · AAST College of Artificial Intelligence, Alamein · Fall 2026–27

Five-class animal recognition on CIFAR-10 (**bird, cat, deer, dog, frog**), comparing scratch CNNs with MobileNetV2 transfer
learning on one shared, seeded split (seed **2033**).

| Role | Member | Work | Notebook |
|---|---|---|---|
| A — Data & scratch CNNs | Ahmad | class selection, split manifest, quality/leakage checks, preprocessing, augmentation, Model A and Model A-D | `Ahmad_Data_and_Scratch_CNN.ipynb` |
| B — Transfer learning | Adham | MobileNetV2 B0 (frozen) and B1 (fine-tuned), freeze and weight-change verification | `adham_Transfer_Learning_and_Fine_Tuning.ipynb` |
| C — Evaluation & report | Jasmine | four-model test evaluation, robustness, Grad-CAM, CPU latency, error analysis, report | `Jasmine_Evaluation.ipynb` |

Contribution details, the timeline and cited assistance are in [`CONTRIBUTIONS.md`](CONTRIBUTIONS.md).
The **technical report** is [`report/DL2-01_Technical_Report.pdf`](report/DL2-01_Technical_Report.pdf).

## Results (100 held-out test images, best validation-loss checkpoints)

| Model | Params (total / trainable) | Best val epoch / loss | Clean acc. | Clean macro-F1 | Blur acc. / F1 | Gray acc. / F1 | CPU latency (median) |
|---|---|---|---|---|---|---|---|
| A — scratch CNN | 25,829 / 25,829 | 10 / 1.527 | 0.37 | 0.324 | 0.38 / 0.331 | 0.20 / 0.067 | 8.0 ms |
| A-D — conv2 dilation 2 | 25,829 / 25,829 | 12 / 1.526 | 0.36 | 0.293 | 0.36 / 0.295 | 0.20 / 0.067 | 9.1 ms |
| B0 — MobileNetV2 frozen | 2,299,141 / 41,157 | 7 / 0.545 | 0.80 | 0.795 | 0.77 / 0.772 | 0.63 / 0.631 | 119.4 ms |
| B1 — MobileNetV2 fine-tuned | 2,299,141 / 1,236,037 | 1 / 0.501 | **0.83** | **0.827** | 0.77 / 0.771 | 0.65 / 0.653 | 119.4 ms |

Full evidence table (training time, device, drops, mean latency, …): [`results.csv`](results.csv).
Latency: Intel i7-10510U laptop CPU, batch size 1, 20 warm-up + 200 timed calls; only the ratios between models are meaningful.
**Recommendation:** B1 (or the statistically equivalent B0) — about 46 points more accurate than the scratch CNNs at ~14× the latency.
See the report for the interpretation, two explained errors and limitations.

## Repository contents

```text
Ahmad_Data_and_Scratch_CNN.ipynb               Role A: data, split, preprocessing, Models A and A-D
adham_Transfer_Learning_and_Fine_Tuning.ipynb  Role B: MobileNetV2 B0 and B1
Jasmine_Evaluation.ipynb                       Role C: test evaluation, robustness, Grad-CAM, latency, results.csv
requirements.txt
results.csv                                    evidence table, one row per model
report/DL2-01_Technical_Report.pdf             technical report (5 pages)
CONTRIBUTIONS.md                               contribution log, reused code and assistance
data/split_manifest.csv                        the 500 selected images (300 train / 100 val / 100 test) - never resample
data/label_map.json                            CIFAR-10 ids 2,3,4,5,6 -> 0 bird, 1 cat, 2 deer, 3 dog, 4 frog
data/data_validation.json                      data-quality and leakage check results
checkpoints/model_{a,ad,b0,b1}_best.keras      best validation-loss checkpoint of each condition
outputs/                                       training histories and summaries (Roles A and B), B1 freeze/weight-change evidence
outputs/evaluation/                            clean/per-class metrics, confusion matrices, robustness, latency,
                                               Grad-CAM examples, per-image predictions (1,200 rows)
outputs/evaluation/first_version/              first evaluation run (commit 1946e65), kept for the record; superseded
figures/                                       confusion matrices, learning curves, robustness views, Grad-CAM, error examples
```

## How to reproduce

```bash
pip install -r requirements.txt
# run from the repository root, in this order (each notebook: Run All)
jupyter nbconvert --to notebook --execute --inplace Ahmad_Data_and_Scratch_CNN.ipynb
jupyter nbconvert --to notebook --execute --inplace adham_Transfer_Learning_and_Fine_Tuning.ipynb
jupyter nbconvert --to notebook --execute --inplace Jasmine_Evaluation.ipynb
```

- CIFAR-10 is downloaded by TensorFlow Datasets (`cifar10` 3.0.2, ~162 MiB, to `~/tensorflow_datasets`); it is **not** stored here.
  MobileNetV2 ImageNet weights are downloaded by Keras.
- The four checkpoints are included, so the Role A and Role B notebooks reload them and their saved histories instead of
  retraining; set `FORCE_RETRAIN = True` in either notebook to train again.
- The evaluation notebook only loads checkpoints and predicts; the test set was never used for training, tuning or model selection.
- Environments of the saved runs: Roles A and C — Python 3.13, TensorFlow 2.22, Windows, CPU; Role B — Python 3.12, TensorFlow 2.17,
  WSL2 with an NVIDIA GPU. Results on other hardware can differ slightly.
- Google Colab: `!git clone <repo-url>`, `%cd dl2-01-deep-learning`, then run the notebooks (all paths are relative).

## Shared conventions

- `load_dl201_split()` (Role A handover, reused unchanged by Roles B and C) returns 96×96×3 float32 images in **[0, 255]**,
  checked against the manifest's TFDS ids and SHA-256 hashes.
- Scratch models: divide by 255 → [0, 1]. MobileNetV2: `tf.keras.applications.mobilenet_v2.preprocess_input` once → [−1, 1].
- Training-only augmentation: `RandomFlip("horizontal")` + `RandomRotation(10/360)`; Adam, batch size 16, seed 2033.
- Grad-CAM layers: `conv3` (A, A-D) and `out_relu` (MobileNetV2).

## Citations

- Dataset: A. Krizhevsky, *Learning Multiple Layers of Features from Tiny Images*, Technical Report, University of Toronto, 2009.
  https://www.cs.toronto.edu/~kriz/cifar.html — loaded via https://www.tensorflow.org/datasets/catalog/cifar10.
  Neither page states a license; the homepage asks users to cite the report above.
- M. Sandler et al., *MobileNetV2: Inverted Residuals and Linear Bottlenecks*, CVPR 2018 (Keras application, ImageNet weights).
- R. R. Selvaraju et al., *Grad-CAM*, ICCV 2017. F. Yu and V. Koltun, *Dilated Convolutions*, ICLR 2016.
- Assistance: Claude (Anthropic) helped write and check code and documentation; see `CONTRIBUTIONS.md`.
