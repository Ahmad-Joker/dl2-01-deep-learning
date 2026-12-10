# dl2-01-deep-learning

DL2-01 team project (AAST College of AI, Deep Learning final project, Fall 2026–27):
five-class animal recognition on CIFAR-10 (bird, cat, deer, dog, frog) comparing scratch CNNs with MobileNetV2.

| Role | Member | Work |
|---|---|---|
| A — Data & CNN | Ahmad | shared split manifest, preprocessing, Model A and Model A-D (this branch) |
| B — Transfer learning | Adham | MobileNetV2 B0 and B1 |
| C — Evaluation | Jasmine | four-model evaluation, robustness, Grad-CAM, latency, report |

## Role A contents

```text
Ahmad_Data_and_Scratch_CNN.ipynb   all Role A code, maths, results and explanations
requirements.txt
data/split_manifest.csv            500 selected images (300 train / 100 val / 100 test) - do not resample
data/label_map.json                2,3,4,5,6 -> 0 bird, 1 cat, 2 deer, 3 dog, 4 frog
data/data_validation.json          data-quality and leakage check results
checkpoints/model_a_best.keras     Model A, best validation-loss checkpoint
checkpoints/model_ad_best.keras    Model A-D (conv2 dilation 2), best validation-loss checkpoint
outputs/architecture_comparison.csv  layer shapes and parameters (formulas vs Keras)
outputs/model_a_history.csv        12-epoch training history
outputs/model_ad_history.csv
outputs/scratch_training_summary.csv best epoch, best val loss, training time, parameter counts
```

## How to run

```bash
pip install -r requirements.txt
jupyter notebook Ahmad_Data_and_Scratch_CNN.ipynb   # run all cells from the repository root
```

- The first run downloads CIFAR-10 through TensorFlow Datasets (`cifar10` 3.0.2, about 162 MiB) to `~/tensorflow_datasets`.
  The dataset itself is not stored in this repository.
- If the checkpoints in `checkpoints/` exist, the notebook loads them and the saved histories instead of retraining.
  For a complete fresh training run set `FORCE_RETRAIN = True` in Part 3 (about 20–35 s of training per model on a laptop CPU, plus the one-time CIFAR-10 download).
- Google Colab: `!git clone <repo-url>`, `%cd dl2-01-deep-learning`, then run the notebook (relative paths are used).

## Shared data for teammates

Load the exact split with `load_dl201_split()` from **Part 21** of the notebook (self-contained: it needs only
`data/split_manifest.csv` and TFDS). It returns 96×96×3 float32 images in **[0, 255]**:

- scratch models: divide by 255 → [0, 1];
- MobileNetV2: `tf.keras.applications.mobilenet_v2.preprocess_input(images)` once → [−1, 1] (do not divide by 255 first).

Augmentation (training only): `RandomFlip("horizontal")` + `RandomRotation(10/360)`, seed 2033. Batch size 16, Adam, seed 2033.
The last convolutional layer of the scratch models (for Grad-CAM) is `conv3`.

## Dataset citation

A. Krizhevsky, *Learning Multiple Layers of Features from Tiny Images*, Technical Report, University of Toronto, 2009.
https://www.cs.toronto.edu/~kriz/cifar.html — loaded via https://www.tensorflow.org/datasets/catalog/cifar10.
Neither the TFDS catalog nor the dataset homepage states a license; the homepage asks users to cite the report above.
