#!/usr/bin/env python3
"""Trains tiny one-layer models from scratch, to watch what attention and feed-forward each learn.

The language has 32 sentences, such as "today the bus was not bad so i feel happy". The last word
depends on two words together: very good and not bad are happy, not good and very bad are sad.
Three models learn it: a whole one, one with only attention, and one with only feed-forward.

Run (about a minute; it uses three processes):
    uv run --with autograd --with numpy scripts/tiny_model.py     # writes src/data/tiny.json
"""
import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import itertools
import json
import pathlib
from concurrent.futures import ProcessPoolExecutor

import autograd.numpy as np
import numpy as onp
from autograd import grad

OUT = pathlib.Path(__file__).resolve().parent.parent / "src" / "data" / "tiny.json"
WORDS = "today the soup film bus test was very not good bad so i feel happy sad".split()
ID = {w: i for i, w in enumerate(WORDS)}
DIM, NEURONS, STEPS, SEEDS = 16, 48, 500, 6
# The figure shows one run, at these moments. It is the run whose attention is easiest to read, and the
# page says so. How many of the runs learned the rule is saved next to it.
SHOWN, MARKS = 4, [0, 30, 140, 170, 190, 500]
KINDS = {"whole": {}, "attention only": {"feed": 0}, "feed-forward only": {"attend": 0}}


def sentence(today, noun, how, what):
    mood = "happy" if (how == "very") == (what == "good") else "sad"
    return ["today"] * today + ["the", noun, "was", how, what, "so", "i", "feel", mood]


EVERY = [sentence(*c) for c in itertools.product([0, 1], ["soup", "film", "bus", "test"], ["very", "not"], ["good", "bad"])]
# two openings are kept out of training in all four moods, to see if the rule carries over
UNSEEN = [s for s in EVERY if s[:2] == ["the", "film"] or s[:3] == ["today", "the", "bus"]]
SEEN = [s for s in EVERY if s not in UNSEEN]
LESSON = sentence(0, "soup", "not", "bad")  # one of the training sentences, followed word by word


def batches(sentences):
    by_length = {}
    for s in sentences:
        by_length.setdefault(len(s), []).append([ID[w] for w in s])
    return [onp.array(b) for b in by_length.values()]


def start(seed):
    r = onp.random.RandomState(seed)
    small = lambda *shape, k=0.1: r.randn(*shape) * k
    return {
        "table": small(len(WORDS), DIM), "place": small(10, DIM),
        "q": small(DIM, DIM), "k": small(DIM, DIM), "v": small(DIM, DIM), "o": small(DIM, DIM),
        "in": small(DIM, NEURONS, k=0.3), "bias": onp.zeros(NEURONS), "out": small(NEURONS, DIM), "end": small(DIM, len(WORDS)),
    }


def run(p, tokens, attend=1, feed=1):
    n = tokens.shape[1]
    x = p["table"][tokens] + p["place"][:n]
    score = (x @ p["q"]) @ np.swapaxes(x @ p["k"], 1, 2) / np.sqrt(DIM) + onp.triu(onp.full((n, n), -1e9), 1)
    e = np.exp(score - np.max(score, -1, keepdims=True))
    share = e / np.sum(e, -1, keepdims=True)
    if attend:
        x = x + (share @ (x @ p["v"])) @ p["o"]
    if feed:
        x = x + np.maximum(0, x @ p["in"] + p["bias"]) @ p["out"]
    end = x @ p["end"]
    end = end - np.max(end, -1, keepdims=True)
    return end - np.log(np.sum(np.exp(end), -1, keepdims=True)), share


def loss(p, groups, **parts):
    """Every word is a question: guess it from the words before it."""
    total = count = 0
    for g in groups:
        logp, _ = run(p, g[:, :-1], **parts)
        total = total - np.sum(logp * onp.eye(len(WORDS))[g[:, 1:]])
        count += g[:, 1:].size
    return total / count


def right(p, sentences, **parts):
    """How many of the sentences end in the right mood."""
    n = 0
    for g in batches(sentences):
        logp = run(p, g[:, :-1], **parts)[0][:, -1]
        n += int(((logp[:, ID["happy"]] > logp[:, ID["sad"]]) == (g[:, -1] == ID["happy"])).sum())
    return n


def look(p, step, **parts):
    """What the model does with four unseen sentences at this point in training."""
    rows = []
    for how, what in (("very", "good"), ("not", "good"), ("very", "bad"), ("not", "bad")):
        s = sentence(0, "film", how, what)
        logp, share = run(p, onp.array([[ID[w] for w in s[:-1]]]), **parts)
        happy, sad = (float(onp.exp(logp[0, -1, ID[w]])) for w in ("happy", "sad"))
        rows.append({"how": how, "what": what, "answer": s[-1], "happy": round(happy, 3), "sad": round(sad, 3), "share": [round(float(v), 3) for v in share[0, -1]]})
    # after "the film was very", how much of the guess goes to words that fit there at all
    logp, _ = run(p, onp.array([[ID[w] for w in "the film was very".split()]]), **parts)
    fits = float(onp.exp(logp[0, -1, [ID["good"], ID["bad"]]]).sum())
    logp, _ = run(p, onp.array([[ID[w] for w in LESSON[:-1]]]), **parts)
    each = [round(float(onp.exp(logp[0, i, ID[w]])), 3) for i, w in enumerate(LESSON[1:])]  # the chance it gave to each word that did come next
    return {"step": step, "each": each, "loss": round(float(loss(p, batches(SEEN), **parts)), 3), "seen": right(p, SEEN, **parts), "unseen": right(p, UNSEEN, **parts), "fits": round(fits, 3), "rows": rows}


def train(job):
    kind, seed = job
    parts = KINDS[kind]
    slope = grad(loss)
    p, groups = start(seed), batches(SEEN)
    m, v = ({k: onp.zeros_like(a) for k, a in p.items()} for _ in range(2))
    history = []
    for t in range(STEPS + 1):
        if t % 10 == 0:
            history.append(look(p, t, **parts))
        g = slope(p, groups, **parts)
        for k in p:
            m[k] = 0.9 * m[k] + 0.1 * g[k]
            v[k] = 0.99 * v[k] + 0.01 * g[k] ** 2
            p[k] = p[k] - 0.01 * (m[k] / (1 - 0.9 ** (t + 1))) / (onp.sqrt(v[k] / (1 - 0.99 ** (t + 1))) + 1e-8)
    cut = {"no attention": right(p, EVERY, attend=0), "no feed-forward": right(p, EVERY, feed=0)} if kind == "whole" else {}
    return {"kind": kind, "seed": seed, "history": history, "cut": cut}


if __name__ == "__main__":
    jobs = [(kind, seed) for kind in KINDS for seed in range(SEEDS)]
    with ProcessPoolExecutor(3) as pool:
        runs = list(pool.map(train, jobs))
    done = lambda h: h["seen"] == len(SEEN) and h["unseen"] == len(UNSEEN)
    kinds = {}
    for kind in KINDS:
        mine = [r for r in runs if r["kind"] == kind]
        shown = mine[SHOWN]
        kinds[kind] = {
            "learned": sum(done(r["history"][-1]) for r in mine),
            "runs": SEEDS,
            "history": [h for h in shown["history"] if h["step"] in MARKS],
            **({"cut": shown["cut"]} if shown["cut"] else {}),
        }
        print(kind, "learned the rule in", kinds[kind]["learned"], "of", SEEDS, "runs;", [(h["step"], h["seen"], h["unseen"]) for h in kinds[kind]["history"]], shown["cut"])
    OUT.write_text(json.dumps({"words": sentence(0, "film", "not", "bad"), "lesson": LESSON, "seen": len(SEEN), "unseen": len(UNSEEN), "all": len(EVERY), "marks": MARKS, "kinds": kinds}) + "\n")
    print(f"wrote {OUT.name} ({OUT.stat().st_size} bytes)")
