"""
Export the real project data used by the Neural Odyssey study site.

Run from the repository root:
    python interactive-study/tools/export_site_data.py

What it does (read-only on every project file):
  * reads data/split_manifest.csv and re-loads the 500 selected CIFAR-10 images
    from TFDS (version 3.0.2), checking every TFDS id and SHA-256 hash;
  * loads checkpoints/model_a_best.keras and model_ad_best.keras and exports
    their trained weights (25,829 float32 values each) so the browser can run
    the real forward pass;
  * stores the Keras softmax output for all 500 images, so the browser can
    prove its forward pass matches Keras;
  * copies the measured CSV/JSON results, the training histories and the cells
    of Ahmad_Data_and_Scratch_CNN.ipynb.

Nothing is trained and no checkpoint, notebook or data file is modified.
Output: interactive-study/data/site_data.js  (window.ODYSSEY_DATA = {...})
"""
import base64
import hashlib
import io
import json
import os
import re
import sys
import time

os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
os.environ["TF_ENABLE_ONEDNN_OPTS"] = "0"

import numpy as np
import pandas as pd
import tensorflow as tf
import tensorflow_datasets as tfds
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "interactive-study", "data", "site_data.js")
CLASS_NAMES = ["bird", "cat", "deer", "dog", "frog"]


def p(*parts):
    return os.path.join(ROOT, *parts)


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def b64_f32(a):
    return base64.b64encode(np.ascontiguousarray(a, dtype="<f4").tobytes()).decode()


def csv_records(path):
    if not os.path.exists(path):
        return None
    df = pd.read_csv(path)
    return json.loads(df.to_json(orient="records"))


def webp_b64(png_bytes, max_w=900, quality=78):
    im = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "WEBP", quality=quality, method=6)
    return base64.b64encode(buf.getvalue()).decode()


ANSI = re.compile(r"\x1b\[[0-9;]*m")


def main():
    t0 = time.time()
    checkpoint_hashes_before = {f: sha256_file(p("checkpoints", f)) for f in sorted(os.listdir(p("checkpoints")))}

    # ---------- manifest and images ----------
    manifest = pd.read_csv(p("data", "split_manifest.csv"), dtype={"dhash": str})
    official = {s: tfds.as_numpy(tfds.load("cifar10:3.0.2", split=s, batch_size=-1)) for s in ["train", "test"]}
    images = []
    for _, r in manifest.iterrows():
        src = official[r["original_split"]]
        img = src["image"][r["original_index"]]
        assert src["id"][r["original_index"]].decode() == r["tfds_id"], r["sample_id"]
        assert hashlib.sha256(img.tobytes()).hexdigest() == r["sha256"], r["sample_id"]
        images.append(img)
    images = np.stack(images)  # (500, 32, 32, 3) uint8, manifest order
    del official

    cols = 25
    rows = int(np.ceil(len(images) / cols))
    sprite = np.zeros((rows * 32, cols * 32, 3), np.uint8)
    for i, img in enumerate(images):
        y, x = divmod(i, cols)
        sprite[y * 32:(y + 1) * 32, x * 32:(x + 1) * 32] = img
    buf = io.BytesIO()
    Image.fromarray(sprite).save(buf, "PNG", optimize=True)
    sprite_b64 = base64.b64encode(buf.getvalue()).decode()

    # ---------- shared preprocessing, exactly as the notebook ----------
    x255 = tf.image.resize(tf.cast(images, tf.float32), (96, 96), method="bilinear").numpy()
    x01 = x255 / 255.0

    # ---------- trained scratch models ----------
    weights, probs, checks = {}, {}, {}
    for key, fname in [("A", "model_a_best.keras"), ("AD", "model_ad_best.keras")]:
        model = tf.keras.models.load_model(p("checkpoints", fname))
        assert model.count_params() == 25829
        w = {}
        for name in ["conv1", "conv2", "conv3", "dense32", "predictions"]:
            layer = model.get_layer(name)
            k, b = layer.get_weights()
            w[name] = {"k": b64_f32(k), "kshape": list(k.shape), "b": b64_f32(b)}
            if name.startswith("conv"):
                w[name]["dilation"] = int(layer.dilation_rate[0])
        weights[key] = w
        pr = model.predict(x01, batch_size=50, verbose=0)
        probs[key] = np.round(pr, 5).tolist()
        # intermediate values for one validation image, to check the browser's forward pass layer by layer
        idx = int(manifest.index[manifest["sample_id"] == "dl201_300"][0])
        inp = tf.keras.Input((96, 96, 3))
        h, outs = inp, {}
        for layer in model.layers:
            h = layer(h)
            outs[layer.name] = h
        probe = tf.keras.Model(inp, [outs[n] for n in ["conv1", "pool1", "conv2", "pool3", "global_average_pool"]])
        c1, p1, c2, p3, gap = [t.numpy()[0] for t in probe(x01[idx:idx + 1], training=False)]
        checks[key] = {"sample_id": "dl201_300",
                       "conv1_mean_per_channel": np.round(c1.mean(axis=(0, 1)), 6).tolist(),
                       "conv2_mean_per_channel": np.round(c2.mean(axis=(0, 1)), 6).tolist(),
                       "pool3_max": round(float(p3.max()), 6),
                       "gap": np.round(gap, 6).tolist()}
        del model, probe

    # one resized image, to check the browser's bilinear resize
    resize_check = {"sample_id": manifest.loc[0, "sample_id"],
                    "x255_rows_0_and_47": np.round(x255[0, [0, 47]], 4).tolist()}

    # ---------- notebook ----------
    nb = json.load(open(p("Ahmad_Data_and_Scratch_CNN.ipynb"), encoding="utf-8"))
    cells = []
    for i, c in enumerate(nb["cells"]):
        outs = []
        for o in c.get("outputs", []):
            if "text" in o:
                outs.append({"kind": "text", "text": ANSI.sub("", "".join(o["text"]))[:6000]})
            elif "data" in o:
                d = o["data"]
                if "image/png" in d:
                    outs.append({"kind": "img", "webp": webp_b64(base64.b64decode(d["image/png"]))})
                elif "text/plain" in d:
                    outs.append({"kind": "text", "text": ANSI.sub("", "".join(d["text/plain"]))[:6000]})
        cells.append({"i": i, "type": c["cell_type"], "src": "".join(c["source"]), "outputs": outs})

    # ---------- figures made by the team ----------
    figs = {}
    for name in ["gradcam_A_vs_B1", "confusion_matrices", "robustness_views", "error_examples"]:
        fp = p("figures", name + ".png")
        if os.path.exists(fp):
            figs[name] = webp_b64(open(fp, "rb").read(), max_w=1100)

    ev = lambda f: p("outputs", "evaluation", f)
    cms = {}
    for m in ["A", "A-D", "B0", "B1"]:
        fp = ev(f"confusion_matrix_{m}.csv")
        if os.path.exists(fp):
            cms[m] = pd.read_csv(fp, index_col=0).values.tolist()

    data = {
        "meta": {
            "generated": time.strftime("%Y-%m-%d %H:%M"),
            "tensorflow": tf.__version__, "keras": tf.keras.__version__,
            "tfds_version": "3.0.2",
            "checkpoint_sha256": checkpoint_hashes_before,
            "note": "Exported read-only from the repository by tools/export_site_data.py. Nothing was retrained.",
        },
        "classes": CLASS_NAMES,
        "label_map": json.load(open(p("data", "label_map.json"))),
        "validation": json.load(open(p("data", "data_validation.json"))),
        "manifest": manifest[["sample_id", "split", "original_split", "original_index", "tfds_id",
                              "original_label", "label", "sha256", "dhash"]].values.tolist(),
        "sprite": {"png": sprite_b64, "cols": cols, "size": 32},
        "weights": weights,
        "keras_probs": probs,
        "forward_checks": checks,
        "resize_check": resize_check,
        "histories": {m: csv_records(p("outputs", f"model_{f}_history.csv")) for m, f in
                      [("A", "a"), ("A-D", "ad"), ("B0", "b0"), ("B1", "b1")]},
        "scratch_summary": csv_records(p("outputs", "scratch_training_summary.csv")),
        "transfer_summary": csv_records(p("outputs", "transfer_training_summary.csv")),
        "transfer_params": csv_records(p("outputs", "transfer_parameter_counts.csv")),
        "architecture": csv_records(p("outputs", "architecture_comparison.csv")),
        "weight_change": csv_records(p("outputs", "b1_weight_change_evidence.csv")),
        "results": csv_records(p("results.csv")),
        "clean_metrics": csv_records(ev("clean_metrics.csv")),
        "per_class": csv_records(ev("per_class_metrics.csv")),
        "robustness": csv_records(ev("robustness_results.csv")),
        "latency": csv_records(ev("cpu_latency.csv")),
        "gradcam_examples": csv_records(ev("gradcam_examples.csv")),
        "per_image": csv_records(ev("per_image_predictions.csv")),
        "confusion": cms,
        "figures": figs,
        "notebook": {"file": "Ahmad_Data_and_Scratch_CNN.ipynb", "cells": cells},
    }

    checkpoint_hashes_after = {f: sha256_file(p("checkpoints", f)) for f in sorted(os.listdir(p("checkpoints")))}
    assert checkpoint_hashes_before == checkpoint_hashes_after, "a checkpoint changed - this must never happen"

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("/* Generated by tools/export_site_data.py - do not edit by hand. Real data from the DL2-01 repository. */\n")
        f.write("window.ODYSSEY_DATA = ")
        json.dump(data, f, separators=(",", ":"))
        f.write(";\n")
    print(f"Wrote {OUT} ({os.path.getsize(OUT) / 1024:.0f} KB) in {time.time() - t0:.1f} s")
    print("Checkpoints unchanged (SHA-256 identical before and after).")


if __name__ == "__main__":
    sys.exit(main())
