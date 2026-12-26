#!/usr/bin/env python3
"""What each part of GPT-2 does with "The sky is", for the 3D scenes that open up a layer.

Runs the whole model in plain NumPy and looks at it from the inside: the best guess after every
layer, where the last word looked, which feed-forward neurons pushed "blue", and what is left of
the model when attention or feed-forward is taken out.

Run (downloads GPT-2 once, 548 MB, into the usual Hugging Face cache):
    uv run --with numpy --with huggingface_hub scripts/gpt2_layers.py     # writes src/data/gpt2/sky.json
"""
import json
import os
import pathlib
import struct

import numpy as np

OUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "gpt2" / "sky.json"


def file(name):
    if "GPT2_DIR" in os.environ:  # a folder that already holds the files
        return pathlib.Path(os.environ["GPT2_DIR"]) / name
    from huggingface_hub import hf_hub_download

    return hf_hub_download("openai-community/gpt2", name)


raw = np.memmap(file("model.safetensors"), np.uint8, "r")
size = struct.unpack("<Q", raw[:8].tobytes())[0]
table = json.loads(raw[8 : 8 + size].tobytes())
W = {
    name: np.frombuffer(raw, "<f4", count=int(np.prod(info["shape"])), offset=8 + size + info["data_offsets"][0]).reshape(info["shape"])
    for name, info in table.items()
    if name != "__metadata__"
}
vocab = json.loads(pathlib.Path(file("vocab.json")).read_text())
names = {i: t for t, i in vocab.items()}
LAYERS, HEADS, DIM = 12, 12, 768


def text(i):
    return names[int(i)].replace("\u0120", " ").replace("\u010a", "\n")


def ids(sentence):
    """Only for text where every word is a single token."""
    return [vocab[("\u0120" if i and w not in ".," else "") + w] for i, w in enumerate(sentence.split())]


def norm(x, name):
    x = x - x.mean(-1, keepdims=True)
    return x / np.sqrt((x**2).mean(-1, keepdims=True) + 1e-5) * W[name + ".weight"] + W[name + ".bias"]


def softmax(s):
    e = np.exp(s - s.max(-1, keepdims=True))
    return e / e.sum(-1, keepdims=True)


def gelu(x):
    return 0.5 * x * (1 + np.tanh(np.sqrt(2 / np.pi) * (x + 0.044715 * x**3)))


def run(tokens, attention=True, feed_forward=True):
    """The vectors after every half-layer, the attention shares, and the neurons."""
    n = len(tokens)
    x = W["wte.weight"][tokens] + W["wpe.weight"][:n]
    states, shares, neurons = [x], [], []
    for layer in range(LAYERS):
        h = f"h.{layer}."
        qkv = norm(x, h + "ln_1") @ W[h + "attn.c_attn.weight"] + W[h + "attn.c_attn.bias"]
        q, k, v = (m.reshape(n, HEADS, DIM // HEADS).transpose(1, 0, 2) for m in np.split(qkv, 3, -1))
        share = softmax(q @ k.transpose(0, 2, 1) / np.sqrt(DIM // HEADS) + np.triu(np.full((n, n), -1e9), 1))
        mixed = (share @ v).transpose(1, 0, 2).reshape(n, DIM) @ W[h + "attn.c_proj.weight"] + W[h + "attn.c_proj.bias"]
        x = x + attention * mixed
        states.append(x)
        fired = gelu(norm(x, h + "ln_2") @ W[h + "mlp.c_fc.weight"] + W[h + "mlp.c_fc.bias"])
        x = x + feed_forward * (fired @ W[h + "mlp.c_proj.weight"] + W[h + "mlp.c_proj.bias"])
        states.append(x)
        shares.append(share)
        neurons.append(fired)
    return states, shares, neurons


def guess(x):
    """Read a vector as if it were the last one: the chance of every token."""
    return softmax(norm(x, "ln_f") @ W["wte.weight"].T)


def best(p, k=4):
    return [[text(i), round(float(p[i]), 3)] for i in np.argsort(-p)[:k]]


def rank(p, token):
    return int((p > p[token]).sum()) + 1


sky = ids("The sky is")
blue = vocab["\u0120blue"]
states, shares, neurons = run(sky)

# the guess after the table, then after attention and after feed-forward in each layer
lens = [{"best": best(guess(s[-1])), "blue": rank(guess(s[-1]), blue), "p": round(float(guess(s[-1])[blue]), 4)} for s in states]

# the chance of six words after each whole layer, to see the guess form
watched = [" not", " now", " bright", " dark", " blue", " the"]
track = {w: [round(float(guess(s[-1])[vocab[w.replace(" ", "\u0120")]]), 4) for s in states[::2]] for w in watched}

# one feed-forward neuron and the words it pushes up
unembed = W["wte.weight"] - W["wte.weight"].mean(0)
gain = W["ln_f.weight"]


def pushes(layer, neuron, k=6):
    up = unembed @ (W[f"h.{layer}.mlp.c_proj.weight"][neuron] * gain)
    return [text(i) for i in np.argsort(-up)[:k]]


others = {w: run(ids(f"The {w} is"))[2] for w in ("sky", "grass", "sea", "blood", "coffee", "bank")}
picked = [(7, 2419), (8, 2070), (10, 41)]
found = [
    {"layer": l + 1, "neuron": n, "pushes": pushes(l, n), "fires": {w: round(float(m[l][-1][n]), 2) for w, m in others.items()}}
    for l, n in picked
]
# a strip of the 3,072 neurons in the layer of the colour neuron, for the picture
at = 8
strip = np.r_[2070 - 30 : 2070 + 30]
wall = {"layer": at + 1, "first": int(strip[0]), "values": [round(float(v), 2) for v in neurons[at][-1][strip]], "count": 3072}
wall["busy"] = int((neurons[at][-1] > 0.5).sum())

# take a part out of all twelve layers
passage = ids(
    "The first time I saw the sea I was very small . We went by train and it was a long way . My father had a bag of apples "
    "and a map . When the train came out of the hills there was the water , blue and very big , and I did not know what to say ."
)


def loss(**parts):
    p = guess(run(passage, **parts)[0][-1])
    return round(float(-np.log(p[np.arange(len(passage) - 1), passage[1:]]).mean()), 2)


mat = ids("The cat sat on the")
without = {
    name: {"best": best(guess(run(mat, **parts)[0][-1][-1])), "loss": loss(**parts)}
    for name, parts in {"whole": {}, "no_attention": {"attention": False}, "no_feed_forward": {"feed_forward": False}}.items()
}

count = lambda part: int(sum(v.size for k, v in W.items() if part in k))
result = {
    "words": ["The", "sky", "is"],
    "lens": lens,
    "track": track,
    # the head that looks hardest at "sky", and the average head, in every layer
    "looks": [
        {"head": int(s[:, -1, 1].argmax()) + 1, "best": [round(float(v), 3) for v in s[s[:, -1, 1].argmax(), -1]], "mean": [round(float(v), 3) for v in s[:, -1].mean(0)]}
        for s in shares
    ],
    # the first six of the 768 numbers of each word: from the table, after attention, after feed-forward, at the end
    "vectors": {name: [[round(float(v), 2) for v in row[:6]] for row in states[i]] for name, i in (("table", 0), ("attention", 1), ("feed_forward", 2), ("end", 24))},
    "neurons": found,
    "wall": wall,
    "without": without,
    "passage_tokens": len(passage),
    "weights": {"attention": count("attn.c_"), "feed_forward": count("mlp.c_"), "table": count("wte") + count("wpe")},
}
OUT.write_text(json.dumps(result, ensure_ascii=False) + "\n")
print(f"wrote {OUT.name} ({OUT.stat().st_size} bytes)")
for i, s in enumerate(lens):
    print(i, s["blue"], s["p"], s["best"][:3])
print(json.dumps({k: result[k] for k in ("neurons", "without", "weights")}, ensure_ascii=False)[:1500])
