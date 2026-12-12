# DL2-01 — Contribution Log

Team **DL2-01** · Animal Category Recognition (CIFAR-10: bird, cat, deer, dog, frog) · seed 2033

| Member | Role | Main contributions | Evidence |
|---|---|---|---|
| Ahmad | A — Data & scratch CNNs | CIFAR-10 class selection (2–6 → 0–4); seed-2033 60/20/20 split with duplicate and leakage checks; split manifest and label map; shared preprocessing and training-only augmentation; Model A and Model A-D (conv2 dilation 2), parameter formulas, 12-epoch training, best-val-loss checkpoints; handover loader used by Roles B and C | `Ahmad_Data_and_Scratch_CNN.ipynb`, `data/`, `checkpoints/model_a*_best.keras`, `outputs/model_a*_history.csv`, `outputs/scratch_training_summary.csv`, `outputs/architecture_comparison.csv` |
| Adham | B — Transfer learning | MobileNetV2 B0 (frozen ImageNet backbone + GAP–Dense32–Dropout–Dense5 head, 8 epochs, lr 1e-3) and B1 (last 20 backbone layers unfrozen except BatchNormalization, `training=False`, recompiled at lr 1e-5, 4 epochs); freeze verification; kernel weight-change evidence; parameter counts | `adham_Transfer_Learning_and_Fine_Tuning.ipynb`, `checkpoints/model_b*_best.keras`, `outputs/model_b*_history.csv`, `outputs/transfer_*.csv`, `outputs/b1_*` |
| Jasmine | C — Evaluation & report | First four-model test evaluation: macro precision/recall/F1, per-class reports, confusion matrices, error lists, first latency measurement (commit `1946e65`); evaluation design and analysis of confusions | `Jasmine_Evaluation.ipynb` (first version in commit `1946e65`) |
| Team (final integration) | all | Completing the evaluation to the workbook specification (blur and grayscale robustness views, Grad-CAM for A vs B1 on matched correct/incorrect images, ≥100-prediction CPU latency, learning curves for all models, `results.csv` evidence table, per-image predictions), technical report, README | `Jasmine_Evaluation.ipynb` (revised), `results.csv`, `figures/`, `outputs/evaluation/`, `report/DL2-01_Technical_Report.pdf`, this file |

## Timeline (from the git history)

| Date | Commit | Author | Change |
|---|---|---|---|
| 2026-12-10 | `1a40025`, `841406e`, `82eb67b` (PR #1) | Ahmad | Role A: README, requirements, manifest, data validation, notebook, checkpoints |
| 2026-12-11 | `e40ff64` | Adham | Role B: B0/B1 notebook, checkpoints, histories, weight-change evidence |
| 2026-12-11 | `1946e65` | Jasmine | Role C: first evaluation notebook and result files |
| 2026-12-12 | this branch | Team | Final evaluation to specification, evidence table, report, README, contribution log |

## Reused code and assistance

- **Reused team code:** `load_dl201_split()` (Role A handover) is reused unchanged in the Role B and Role C notebooks; the
  training-only augmentation functions are shared between Role A and Role B.
- **Libraries:** TensorFlow/Keras (`MobileNetV2`, `preprocess_input`, layers, callbacks), TensorFlow Datasets, NumPy, pandas,
  Matplotlib, scikit-learn (metrics). MobileNetV2 ImageNet weights are downloaded by Keras.
- **Method references:** Grad-CAM follows Selvaraju et al. (2017); the implementation was written for this project.
- **AI assistance:** Claude (Anthropic), an AI coding assistant, was used to help write and check notebook code, explanations,
  the README and the report draft. All numbers come from executed notebooks in this repository; every team member reviewed
  their own part and must be able to explain it in the discussion.
