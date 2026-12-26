# pratie.dev

Personal inference lab and notes on how language models work.

- The homepage starts with measured batching results. The short lessons in `src/data/lab.ts` follow the numbered notebook chapters. Lesson zero covers attention.
- `src/pages/lab/[lesson].astro` connects each lesson to its experiment and full chapter. Predictions and the last visited lesson stay in local storage.
- `src/lib/fleet.ts` models illustrative rental scenarios with one spare replica. No cloud access is needed.
- `scripts/lab-test.mjs` checks calculations and two-way links after the build.

- `src/content/notes/` holds the notes (MDX). A folder inside it is a series of chapters.
- `src/data/map.ts` is the map of ideas shown at `/map`: what each one builds on, and where to read about it.
- `src/lib/solid.ts` draws the 3D pictures as plain SVG. `src/lib/scenes/` says what is in each one.
- `scripts/test.mjs` runs all the checks side by side after the build. `scripts/scene-sheet.mjs` renders the 3D scenes to PNG.
- `src/components/figures/` holds the interactive figures, `src/lib/` their logic.
- `scripts/gpt2_figures.py` writes the real GPT-2 numbers the basics note uses.
- `scripts/gpt_numpy.py` is a GPT forward pass in NumPy, checked against GPT-2.
- `scripts/gpt2_layers.py` looks inside GPT-2 while it reads "The sky is", and `scripts/tiny_model.py` trains tiny models to see what attention and feed-forward each learn.
- `scripts/inference_bench.py` takes the laptop measurements used in the inference series.
- `scripts/smoke.mjs` checks every link and runs every figure without a browser.

```sh
npm install
npm run dev
npm test        # build, then check links and figures
```

`WRITING.md` is how the notes should sound. `CLAUDE.md` is how to add one.
