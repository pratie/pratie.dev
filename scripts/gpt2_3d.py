#!/usr/bin/env python3
"""Real GPT-2 numbers for the 3D scenes, without downloading the whole model.

A .safetensors file starts with a table of where each matrix sits, so this asks Hugging Face
for only the bytes it needs: a few dozen rows of the embedding table and one small patch of weights.

Run:
    uv run --with numpy --with scikit-learn scripts/gpt2_3d.py     # writes src/data/gpt2/space3d.json and weights.json
"""
import json
import pathlib
import struct
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from sklearn.manifold import TSNE

OUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "gpt2"
REPO = "https://huggingface.co/openai-community/gpt2/resolve/main/"


def fetch(name, start=None, length=None):
    headers = {} if start is None else {"Range": f"bytes={start}-{start + length - 1}"}
    with urllib.request.urlopen(urllib.request.Request(REPO + name, headers=headers), timeout=60) as reply:
        return reply.read()


size = struct.unpack("<Q", fetch("model.safetensors", 0, 8))[0]
table = json.loads(fetch("model.safetensors", 8, size))
BASE = 8 + size


def rows(name, first, count=1):
    """Rows first..first+count of a matrix, as float32."""
    info = table[name]
    assert info["dtype"] == "F32"
    width = info["shape"][1]
    raw = fetch("model.safetensors", BASE + info["data_offsets"][0] + first * width * 4, count * width * 4)
    return np.frombuffer(raw, "<f4").reshape(count, width)


def save(name, obj):
    path = OUT / f"{name}.json"
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"wrote {path.name} ({path.stat().st_size} bytes)")


# --- space3d: the same words as the 2-D map, squeezed from 768 numbers to 3 -----------
def space():
    vocab = json.loads(fetch("vocab.json"))
    words = [(p["t"], p["cat"]) for p in json.loads((OUT / "embed.json").read_text())["points"]]
    ids = [vocab[t.replace(" ", "\u0120")] for t, _ in words]
    with ThreadPoolExecutor(8) as pool:
        x = np.concatenate(list(pool.map(lambda i: rows("wte.weight", i), ids))).astype(np.float64)
    unit = x / np.linalg.norm(x, axis=1, keepdims=True)
    # t-SNE keeps neighbours next to each other. The distance between two far-apart groups means little.
    flat = TSNE(3, metric="cosine", perplexity=4, init="random", random_state=1, max_iter=1500).fit_transform(unit)
    flat = flat - (flat.max(0) + flat.min(0)) / 2
    flat = flat / np.abs(flat).max(0)
    alike = unit @ unit.T
    points = []
    for i, (t, cat) in enumerate(words):
        near = [int(j) for j in np.argsort(-alike[i]) if j != i][:3]
        points.append(
            {
                "t": t,
                "cat": cat,
                "p": [round(float(v), 3) for v in flat[i]],
                "near": [[j, round(float(alike[i, j]), 2)] for j in near],
            }
        )
    save("space3d", {"dims": int(x.shape[1]), "vocab": table["wte.weight"]["shape"][0], "points": points})


# --- weights: an 8 x 12 patch of one real matrix, for the rounding scene ---------------------------
def weights():
    name = "h.5.mlp.c_fc.weight"
    patch = rows(name, 0, 8)[:, :12]
    save("weights", {"matrix": name, "shape": table[name]["shape"], "patch": [[round(float(v), 4) for v in row] for row in patch]})


space()
weights()
