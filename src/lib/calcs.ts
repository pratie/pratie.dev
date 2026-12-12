/**
 * The arithmetic behind the calculator figures. Each calculator is a pure function from
 * slider values to a few result rows and one plain sentence, so it can be tested without a page.
 */

export interface Row {
  label: string;
  text: string;
  /** 0..1, drawn as a bar; leave out for a row that is only text */
  bar?: number;
  tone?: 'pen' | 'warn';
}

export interface Result {
  rows: Row[];
  answer: string;
}

export type Values = Record<string, number>;

// ---------- formatting ----------

export const count = (x: number, digits = 0) =>
  x.toLocaleString('en', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** A duration in the unit a person would say it in. */
export function span(seconds: number): string {
  if (!Number.isFinite(seconds)) return 'never';
  if (seconds < 1) return `${count(seconds * 1000)} ms`;
  if (seconds < 60) return `${count(seconds, seconds < 10 ? 1 : 0)} s`;
  if (seconds < 3600) return `${count(seconds / 60, seconds < 600 ? 1 : 0)} min`;
  if (seconds < 86400 * 2) return `${count(seconds / 3600, 1)} hours`;
  return `${count(seconds / 86400, 1)} days`;
}

export const dollars = (x: number) => (x >= 100 ? `$${count(x)}` : x >= 1 ? `$${count(x, 2)}` : `$${count(x, 3)}`);

export const gigabytes = (x: number) => (x >= 100 ? `${count(x)} GB` : x >= 1 ? `${count(x, 1)} GB` : `${count(x * 1000)} MB`);

const share = (part: number, whole: number) => (whole > 0 ? Math.min(1, part / whole) : 0);

// ---------- hardware used by more than one calculator ----------

/**
 * Memory in GB, memory bandwidth in GB/s, and dense compute on 8-bit numbers in teraFLOPS,
 * as printed on the spec sheets, per GPU. Compute roughly halves each time the bits double.
 */
export const GPUS = [
  { name: 'L4', vram: 24, bandwidth: 300, flops8: 242 },
  { name: 'H100', vram: 80, bandwidth: 3350, flops8: 1979 },
  { name: 'H200', vram: 141, bandwidth: 4800, flops8: 1979 },
  { name: 'B200', vram: 192, bandwidth: 8000, flops8: 5000 },
];

/** GPT-2 small's published dimensions. */
export const GPT2 = { vocab: 50257, context: 1024, width: 768, layers: 12, heads: 12 };

/** Where a GPT-2 keeps its weights, worked out from its dimensions. Biases are counted with their matrices. */
export function gptWeights({ vocab, context, width, layers } = GPT2) {
  const attention = layers * (3 * width * width + 3 * width + width * width + width);
  const mlp = layers * (4 * width * width + 4 * width + 4 * width * width + width);
  const norms = (2 * layers + 1) * 2 * width;
  const tokens = vocab * width;
  const positions = context * width;
  return { mlp, attention, tokens, positions, norms, total: mlp + attention + tokens + positions + norms };
}

/** Keys plus values per token per layer, in numbers, for a few real models. */
export const KV_MODELS = [
  { name: 'GPT-2 small', layers: 12, width: 768 },
  { name: 'Llama 3 8B', layers: 32, width: 1024 },
  { name: 'Llama 3 70B', layers: 80, width: 1024 },
];

// ---------- the calculators ----------

/** One GPU, a crowd, and whether it serves them one at a time or several together. */
function crowd(v: Values): Result {
  const speed = v.speed ?? 50;
  const each = v.tokens / speed;
  const alone = v.people * each;
  const kept =
    v.together <= 1
      ? 1
      : v.kept !== undefined
        ? v.kept / 100
        : Math.max(0.5, 1 - 0.1 * Math.log2(v.together));
  const rounds = Math.ceil(v.people / v.together);
  const shared = (rounds * v.tokens) / (speed * kept);
  const longest = Math.max(alone, shared);
  const eachBatched = each / kept;
  return {
    rows: [
      { label: '1 person alone', text: span(each), bar: share(each, longest) },
      { label: `Last of ${v.people}, one at a time`, text: span(alone), bar: share(alone, longest), tone: v.people > 1 ? 'warn' : undefined },
      { label: `Last of ${v.people}, ${v.together} at once`, text: span(shared), bar: share(shared, longest), tone: 'pen' },
    ],
    answer:
      v.people === 1
        ? `With only one person asking, the answer finishes in ${span(each)}.`
        : v.together === 1
          ? `Serving one person at a time, person #${v.people} waits ${span(alone - each)} before their answer even starts.`
          : shared >= alone
            ? `With this few people, batching does not help yet. Everyone finishes in ${span(alone)} one at a time.`
            : `Running ${v.together} requests at once makes each person's reply slightly slower (${span(eachBatched)} instead of ${span(each)}), but the last person finishes ${count(alone / shared, 1)} times sooner.`,
  };
}

/** Paying per token against renting GPUs by the hour. */
function breakeven(v: Values): Result {
  const speed = v.speed ?? 2500;
  const perDay = v.millions * 1e6;
  const api = v.millions * v.price;
  const capacity = speed * 86400 * (v.busy / 100);
  const gpus = Math.max(1, Math.ceil(perDay / capacity));
  const own = gpus * v.rent * 24;
  const most = Math.max(api, own);
  const even = (v.rent * 24) / v.price;
  return {
    rows: [
      { label: 'Pay-per-token API (per day)', text: dollars(api), bar: share(api, most), tone: api <= own ? 'pen' : undefined },
      {
        label: `Renting ${gpus} GPU${gpus > 1 ? 's' : ''} (24 hours)`,
        text: dollars(own),
        bar: share(own, most),
        tone: own < api ? 'pen' : undefined,
      },
      { label: 'One GPU breaks even above', text: `${count(even, even < 10 ? 1 : 0)}M tokens/day` },
    ],
    answer:
      api <= own
        ? `The API saves ${dollars(own - api)} a day here. A rented GPU charges you the same whether it is busy or sitting idle.`
        : `Renting your own GPUs saves ${dollars(api - own)} a day at this traffic, before counting the engineering time to run them.`,
  };
}

/** What a user waits for: the queue and network, the first token, then the stream. */
function latency(v: Values): Result {
  const before = v.overhead / 1000;
  const first = v.ttft / 1000;
  const stream = (v.tokens - 1) / v.tps;
  const total = before + first + stream;
  return {
    rows: [
      { label: 'Network and queue', text: span(before), bar: share(before, total) },
      { label: 'Reading prompt (prefill)', text: span(first), bar: share(first, total) },
      { label: `Writing ${count(v.tokens - 1)} more tokens (decode)`, text: span(stream), bar: share(stream, total), tone: 'pen' },
      { label: 'Total wait, start to finish', text: span(total) },
    ],
    answer: `The first word shows up after ${span(before + first)}, and the last word finishes at ${span(total)}. ${count(share(stream, total) * 100)}% of the wait is writing.`,
  };
}

/** Does the model fit on this GPU, and how fast could one stream possibly go? */
function ceiling(v: Values): Result {
  const gpu = GPUS[v.gpu];
  const weights = (v.params * v.bits) / 8;
  const fits = weights <= gpu.vram;
  const roomy = weights * 1.5 <= gpu.vram;
  const tps = gpu.bandwidth / weights;
  return {
    rows: [
      { label: 'Model weights in memory', text: gigabytes(weights), bar: share(weights, Math.max(weights, gpu.vram)), tone: fits ? undefined : 'warn' },
      { label: `${gpu.name} GPU memory`, text: gigabytes(gpu.vram), bar: share(gpu.vram, Math.max(weights, gpu.vram)) },
      { label: 'Room left for KV cache', text: fits ? gigabytes(gpu.vram - weights) : 'none', tone: roomy ? undefined : 'warn' },
      { label: 'Max speed for 1 user', text: fits ? `${count(tps, tps < 10 ? 1 : 0)} tok/s` : 'does not fit', tone: 'pen' },
    ],
    answer: !fits
      ? `Too big: ${gigabytes(weights)} of weights will not fit in ${gpu.vram} GB. Use fewer bits, a larger GPU, or multiple GPUs.`
      : roomy
        ? `Fits with room to spare. Fetching ${gigabytes(weights)} once per token at ${count(gpu.bandwidth / 1000, 2)} TB/s caps one stream at about ${count(tps, tps < 10 ? 1 : 0)} tokens/s.`
        : `Barely fits. Less than half the model's size is left for the KV cache, so long chats or batches will run out of memory.`,
  };
}

/**
 * Which of a chip's two limits a pass runs into. At 16 bits a weight is two bytes, and each token
 * in the pass uses it for one multiplication and one addition, so a pass over n tokens needs
 * about n operations for every byte of weights it fetches.
 */
function balance(v: Values): Result {
  const gpu = GPUS[v.gpu];
  const supply = ((gpu.flops8 / 2) * 1000) / gpu.bandwidth;
  const demand = v.tokens;
  const compute = share(demand, supply);
  const memory = share(supply, demand);
  const percent = (x: number) => `${count(x * 100, x < 0.1 ? 1 : 0)}%`;
  return {
    rows: [
      { label: `${gpu.name} balance point`, text: `${count(supply)} ops per byte` },
      { label: 'This pass needs', text: `${count(demand)} op${demand === 1 ? '' : 's'} per byte` },
      { label: 'Math power used', text: percent(compute), bar: compute, tone: compute >= 1 ? 'pen' : undefined },
      { label: 'Memory speed used', text: percent(memory), bar: memory, tone: memory >= 1 ? 'pen' : undefined },
    ],
    answer:
      Math.abs(demand - supply) < supply * 0.03
        ? `Right at the balance point. Math and memory are both running at full speed, and neither is waiting on the other.`
        : demand < supply
          ? `Memory is the bottleneck. The chip spends most of its time waiting for weights, using only ${percent(compute)} of its math power. Both limits meet near ${count(supply)} tokens.`
          : `Compute is the bottleneck. Weights arrive faster than the chip can multiply them, using ${percent(memory)} of memory speed. Both limits meet near ${count(supply)} tokens.`,
  };
}

/** How much memory the KV cache takes. */
function kvsize(v: Values): Result {
  const model = KV_MODELS[v.model];
  const perToken = 2 * model.layers * model.width * (v.bits / 8);
  const perRequest = (perToken * v.context) / 1e9;
  const all = perRequest * v.requests;
  const h100Pct = (all / 80) * 100;
  return {
    rows: [
      { label: 'Memory per token', text: `${count(perToken / 1000, perToken < 1e5 ? 1 : 0)} KB` },
      { label: `1 chat (${count(v.context)} tokens)`, text: gigabytes(perRequest), bar: share(perRequest, all) },
      { label: `${v.requests} chats at once`, text: gigabytes(all), bar: 1, tone: all > 80 ? 'warn' : 'pen' },
    ],
    answer:
      all >= 80
        ? `The cache alone takes ${gigabytes(all)}, which is already bigger than an entire 80 GB H100 GPU before you even load the model weights.`
        : `${model.name} saves ${count(2 * model.layers * model.width)} numbers per token. Across ${v.requests} chats, the cache takes ${gigabytes(all)} (${count(h100Pct, h100Pct < 10 ? 1 : 0)}% of an 80 GB H100).`,
  };
}

/** Expected gain from drafting k tokens that are each right with probability a. */
function speculate(v: Values): Result {
  const a = v.accept / 100;
  const made = a >= 1 ? v.draft + 1 : (1 - a ** (v.draft + 1)) / (1 - a);
  const cost = 1 + v.draft * (v.cost / 100);
  const speedup = made / cost;
  return {
    rows: [
      { label: 'Average tokens per round', text: count(made, 2), bar: share(made, v.draft + 1), tone: 'pen' },
      { label: 'Work per round', text: `${count(cost, 2)} passes`, bar: share(cost, v.draft + 1) },
      {
        label: 'Speed vs normal decoding',
        text: speedup < 1 ? `${count(speedup, 2)}× (slower)` : `${count(speedup, 2)}× faster`,
        tone: speedup < 1 ? 'warn' : 'pen',
      },
    ],
    answer:
      speedup < 1
        ? `Slower than normal decoding. The draft model spends more time guessing than its right guesses save.`
        : `Each round produces ${count(made, 2)} tokens for the work of ${count(cost, 2)} normal passes, making writing ${count(speedup, 2)} times faster.`,
  };
}

/** How many GPUs a model needs once the KV cache has room. */
function gpucount(v: Values): Result {
  const gpu = GPUS[v.gpu];
  const weights = (v.params * v.bits) / 8;
  const needed = weights / (1 - v.cache / 100);
  const exact = needed / gpu.vram;
  const sizes = [1, 2, 4, 8];
  const gpus = sizes.find((n) => n >= exact) ?? Math.ceil(exact / 8) * 8;
  return {
    rows: [
      { label: 'Model weights', text: gigabytes(weights), bar: share(weights, gpus * gpu.vram) },
      { label: 'Weights + KV cache room', text: gigabytes(needed), bar: share(needed, gpus * gpu.vram) },
      { label: `GPUs to rent (${gpus} × ${gpu.name})`, text: gigabytes(gpus * gpu.vram), bar: 1, tone: gpus > 8 ? 'warn' : 'pen' },
    ],
    answer:
      gpus > 8
        ? `Needs ${gpus} GPUs, which is more than one 8-GPU server. The model now has to communicate across slower network cables between machines.`
        : `Needs ${count(exact, 1)} GPUs' worth of memory. Since GPUs are rented in 1, 2, 4 or 8, you rent ${gpus}.`,
  };
}

/** Passes through the denoiser for one image, with guidance all the way or only at the start. */
function imagesteps(v: Values): Result {
  const guided = Math.round((v.steps * v.until) / 100);
  const full = v.steps * 2;
  const cut = guided * 2 + (v.steps - guided);
  const each = v.pass / 1000;
  return {
    rows: [
      { label: 'Guidance on every step', text: `${full} passes (${span(full * each)})`, bar: 1 },
      { label: `Guidance on first ${guided} steps`, text: `${cut} passes (${span(cut * each)})`, bar: share(cut, full), tone: 'pen' },
    ],
    answer:
      cut === full
        ? `Guidance runs the model twice per step (once with your prompt, once without), so ${v.steps} steps take ${full} passes.`
        : `Skipping guidance after step ${guided} avoids ${full - cut} passes, cutting ${count((1 - cut / full) * 100)}% of the time while keeping all ${v.steps} steps.`,
  };
}

/** The parts of a cold start, added up. */
function coldstart(v: Values): Result {
  const image = (v.image * 1000) / v.speed;
  const weights = (v.weights * 1000) / v.speed;
  const total = v.machine + image + weights + v.engine;
  const parts = [
    { name: 'waiting for a machine', time: v.machine },
    { name: 'pulling the container', time: image },
    { name: 'downloading the weights', time: weights },
    { name: 'warming up the engine', time: v.engine },
  ];
  const biggest = parts.reduce((a, b) => (b.time > a.time ? b : a));
  const biggestPct = total > 0 ? Math.round((biggest.time / total) * 100) : 0;
  return {
    rows: [
      { label: 'Waiting for a machine', text: span(v.machine), bar: share(v.machine, total) },
      { label: `Pulling container (${v.image} GB)`, text: span(image), bar: share(image, total) },
      { label: `Downloading weights (${v.weights} GB)`, text: span(weights), bar: share(weights, total), tone: biggest.time === weights ? 'warn' : undefined },
      { label: 'Warming up the engine', text: span(v.engine), bar: share(v.engine, total) },
      { label: 'Total cold start', text: span(total), tone: 'pen' },
    ],
    answer:
      total === 0
        ? `Instant startup: no wait at all.`
        : `Ready in ${span(total)}. The biggest chunk is ${biggest.name} (${biggestPct}% of the wait). Any traffic arriving during that time has to wait in a queue.`,
  };
}

/** What a million tokens costs on hardware you rent by the hour. */
function permillion(v: Values): Result {
  const hourly = v.gpus * v.rent;
  const perHour = v.speed * 3600 * (v.busy / 100);
  const each = (hourly / perHour) * 1e6;
  const flatOut = (hourly / (v.speed * 3600)) * 1e6;
  const mult = 100 / v.busy;
  return {
    rows: [
      { label: 'Hourly GPU rent', text: `${dollars(hourly)}/hr` },
      { label: 'Tokens produced per hour', text: `${count(perHour / 1e6, 2)}M` },
      { label: 'If 100% busy (best case)', text: `${dollars(flatOut)} / 1M`, bar: share(flatOut, each) },
      { label: `At ${v.busy}% busy (real cost)`, text: `${dollars(each)} / 1M`, bar: 1, tone: v.busy < 35 ? 'warn' : 'pen' },
    ],
    answer:
      v.busy >= 100
        ? `Running flat out, every million tokens costs ${dollars(each)}.`
        : `Rent stays ${dollars(hourly)}/hr even when GPUs sit idle. At ${v.busy}% busy, each million tokens costs ${count(mult, 1)} times more (${dollars(each)} instead of ${dollars(flatOut)}).`,
  };
}

/** How often to expect a GPU to fail, at the rate Meta reported for training Llama 3. */
function failures(v: Values): Result {
  const perHour = v.gpus / 50000;
  const yearly = perHour * 24 * 365;
  const gap = 1 / perHour;
  return {
    rows: [
      { label: 'GPU-hours per year', text: count(v.gpus * 24 * 365) },
      { label: 'Expected failures per year', text: count(yearly, yearly < 10 ? 1 : 0), tone: yearly >= 12 ? 'warn' : 'pen' },
      { label: 'Average gap between failures', text: span(gap * 3600) },
    ],
    answer: `At 1 failure per 50,000 GPU-hours, a fleet of ${count(v.gpus)} GPUs loses one roughly every ${span(gap * 3600)}.`,
  };
}

/** Batching Ideogram 4.6 NF4 renders on a Colab L4: load time vs actual drawing time and unit budget. */
function colabBatch(v: Values): Result {
  const batch = Math.max(1, Math.round(v.batch));
  const units = Math.max(1, Math.round(v.units));
  const loadS = 150;
  const imgS = 29.5;
  const drawS = batch * imgS;
  const totalS = loadS + drawS;
  const drawPct = (drawS / totalS) * 100;
  const effPerImg = totalS / batch;
  const imgsPerHr = 3600 / effPerImg;
  const imgsPerUnit = imgsPerHr / v.rate;
  const totalImgs = Math.floor(units * imgsPerUnit);
  const hours = units / v.rate;
  return {
    rows: [
      { label: 'Model load (paid once)', text: span(loadS), bar: share(loadS, totalS), tone: drawPct < 45 ? 'warn' : undefined },
      { label: `Drawing ${batch} ${batch === 1 ? 'image' : 'images'}`, text: span(drawS), bar: share(drawS, totalS), tone: 'pen' },
      { label: 'Time spent actually drawing', text: `${count(drawPct)}%`, bar: drawPct / 100, tone: drawPct < 50 ? 'warn' : 'pen' },
      { label: 'Images per compute unit', text: `${count(imgsPerUnit, 1)} imgs` },
      { label: `Total from ${count(units)} units (${span(hours * 3600)})`, text: `${count(totalImgs)} imgs`, tone: 'pen' },
    ],
    answer:
      batch === 1
        ? `Reloading the model for a single image spends ${count(100 - drawPct)}% of your GPU rent just loading weights, dropping you to ${count(imgsPerUnit, 1)} images per unit (${count(totalImgs)} total).`
        : `Batching ${batch} images per load keeps the L4 drawing ${count(drawPct)}% of the time (${span(effPerImg)} effective per image), yielding about ${count(totalImgs)} images from ${count(units)} compute units at ${count(v.rate, 1)} units/hr.`,
  };
}

export const calcs: Record<string, (v: Values) => Result> = {
  crowd,
  deadline(v: Values): Result {
    const rate = v.tickets / (3600 * v.hours);
    const workers = Math.ceil(rate / v.rate);
    return {
      rows: [
        { label: 'Required tickets per second', text: count(rate, 3) },
        { label: 'Minimum workers', text: count(workers), tone: 'pen' },
      ],
      answer: `With ${count(workers)} workers at this rate, the job takes ${count(v.tickets / (workers * v.rate * 3600), 2)} hours before retries.`,
    };
  },
  breakeven,
  latency,
  ceiling,
  balance,
  kvsize,
  speculate,
  gpucount,
  imagesteps,
  coldstart,
  permillion,
  failures,
  colabBatch,
};
