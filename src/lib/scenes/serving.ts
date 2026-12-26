/** Scenes about serving many people quickly: batching, speculation, quantization, routing. */
import { arc, box, label, line, type Solid, type Tone } from '../solid';
import specData from '../../data/bench/spec.json';
import weightData from '../../data/gpt2/weights.json';
import { guided, n0, n1, plural, range, type Scene } from './types';

// ---------- seats on a bus: static and continuous batching ----------

const JOBS: { id: string; tone: Tone; len: number }[] = [
  { id: 'A', tone: 'hl1', len: 3 },
  { id: 'B', tone: 'hl2', len: 8 },
  { id: 'C', tone: 'hl4', len: 2 },
  { id: 'D', tone: 'hl3', len: 5 },
  { id: 'E', tone: 'mark', len: 4 },
  { id: 'F', tone: 'paper', len: 6 },
  { id: 'G', tone: 'hl1', len: 3 },
  { id: 'H', tone: 'hl2', len: 5 },
];
const SEATS = 4;

/** Which request sits in which seat, and from when. */
export function schedule(continuous: boolean) {
  const free = range(SEATS).map(() => 0);
  return JOBS.map((job, i) => {
    let seat = i % SEATS;
    if (continuous) seat = free.indexOf(Math.min(...free));
    else if (i === SEATS) free.fill(Math.max(...free)); // the second bus leaves when the first is back
    const start = free[seat];
    free[seat] = start + job.len;
    return { ...job, seat, start, end: start + job.len };
  });
}

export const batch = guided({
  alt: 'Four seats, with time running to the right. In static batching red gaps appear behind short answers. In continuous batching the next request takes the seat at once.',
  camera: { yaw: 20, pitch: 36 },
  pad: [16, 44, 24, 14],
  shape: [0.46, 0.72],
  controls: [
    { id: 'mode', label: 'Who gets a free seat?', value: 0, options: ['Nobody, until all four are done', 'The next in line, straight away'] },
    { id: 'time', label: 'Steps of the model so far', value: 14, min: 1, max: 14 },
  ],
  tour: [
    { name: 'All aboard', set: { mode: 0, time: 2 }, say: 'Four requests take the four seats and start together. Each step of the model writes one token for every seat. After two steps, C already has its whole answer.' },
    { name: 'Waiting for B', set: { mode: 0, time: 8 }, say: 'C is done, then A, then D. But nobody new may sit down until B is finished too. The red places are being driven around empty.' },
    { name: 'Second bus', set: { mode: 0, time: 14 }, say: 'Only now do E, F, G and H get their turn, and the same thing happens again. Eight answers, 14 steps, and a third of the seats wasted.' },
    { name: 'New rule', set: { mode: 1, time: 3 }, say: 'Start over with one new rule: a free seat goes to the next in line, on the very next step. C finishes after two steps, and E is already sitting there in the third.' },
    { name: 'All done', set: { mode: 1, time: 11 }, say: 'The same eight requests, done after 11 steps instead of 14. The only gaps are at the very end, when nobody is left in line.' },
  ],
  build({ mode = 0, time = 14 }) {
    const solids: Solid[] = [];
    const plan = schedule(mode === 1);
    const end = Math.max(...plan.map((j) => j.end));
    const spot = (t: number, seat: number): [number, number, number] => [(t - 6.5) * 0.82, 0, (seat - 1.5) * 1.05];
    let useful = 0;
    let idle = 0;
    range(SEATS).forEach((seat) => {
      range(14).forEach((t) => {
        const job = plan.find((j) => j.seat === seat && t >= j.start && t < j.end);
        const id = `${seat}-${t}`;
        if (t >= time || t >= end) solids.push(box(id, spot(t, seat), [0.74, 0.05, 0.9], 'ghost'));
        else if (job) {
          useful++;
          solids.push(box(id, spot(t, seat), [0.74, 0.62, 0.9], job.tone, { top: job.id, size: 0.5 }));
        } else {
          idle++;
          solids.push(box(id, spot(t, seat), [0.74, 0.12, 0.9], 'warn'));
        }
      });
      solids.push(label(`seat${seat}`, [7 * 0.82, 0, (seat - 1.5) * 1.05], `seat ${seat + 1}`, { anchor: 'start', dx: 6, dy: 4, tone: 'soft' }));
    });
    solids.push(line('time', [[-5.6, 0.01, 2.45], [5.6, 0.01, 2.45]], 'soft', { arrow: true, weight: 1.2 }), label('tl', [0, 0, 2.45], 'time', { tone: 'soft', dy: 14 }));
    const done = plan.filter((j) => j.end <= time).length;
    return {
      solids,
      say:
        mode === 1
          ? `C finishes first, and E takes the seat on the very next step. All eight are done after ${end} steps. The only gaps are at the end, when nobody is left in line.`
          : `C is done after 2 steps, but B still has 6 to go, so the seat stays empty and E waits outside. All eight are done after ${end} steps.`,
      facts: [
        ['Answers finished', `${done} of ${JOBS.length}`],
        ['Tokens written', String(useful)],
        ['Seats left empty', `${idle} (${Math.round((idle / Math.max(1, useful + idle)) * 100)}%)`],
      ],
    };
  },
});

// ---------- speculative decoding, replayed from a real run ----------

const RUN = specData.runs[0];
const START = RUN.prompt.split(' ');
const clean = (t: string) => t.trim() || '↵';
const ROUNDS = 5;

export const spec: Scene = {
  alt: 'A small model lays down four guessed words. The large model checks all of them at once, keeps those that match its own choice, and replaces the first wrong one.',
  camera: { yaw: 20, pitch: 28 },
  pad: [16, 14, 24, 14],
  shape: [0.44, 0.72],
  steps: ['Guess', 'Check', 'Keep', ...range(ROUNDS - 1).map((i) => `Round ${i + 2}`)],
  build({ step }) {
    const solids: Solid[] = [];
    const round = Math.max(0, step - 2);
    const phase = step < 2 ? step : 2;
    const text = [...START];
    RUN.rounds.slice(0, round).forEach((r) => text.push(...r.draft.slice(0, r.kept).map(clean), clean(r.fix)));
    const now = RUN.rounds[round];
    const x = (i: number) => (i - 3.5) * 1.42;
    const shown = 8;
    text.slice(-shown).forEach((w, i) => solids.push(box(`t${text.length - Math.min(shown, text.length) + i}`, [x(i), 0, -1], [1.26, 0.45, 0.8], 'paper', { front: w, size: 0.36 })));
    now.draft.forEach((w, i) => {
      const kept = i < now.kept;
      const id = phase === 2 && !kept ? `x${round}-${i}` : `t${text.length + i}`;
      const tone: Tone = phase < 2 ? 'hl3' : kept ? 'mark' : 'warn';
      const dropped = phase === 2 && !kept;
      solids.push(box(id, [x(i + 1), 0, dropped ? 2.35 : 1.05], [1.26, dropped ? 0.25 : 0.45, 0.8], tone, { front: dropped ? undefined : clean(w), top: dropped ? clean(w) : undefined, size: 0.36, from: [x(0), 0.5, 1.05] }));
      if (phase === 1) solids.push(line(`c${i}`, [[x(i + 1), 2.3, 1.05], [x(i + 1), 0.62, 1.05]], 'pen', { arrow: true, weight: 2 }));
    });
    if (phase >= 1) solids.push(box('big', [x(2.5), phase === 1 ? 2.3 : 2.5, 1.05], [5.7, 0.5, 0.9], phase === 1 ? 'pen' : 'weight', { front: 'large model', size: 0.32 }));
    if (phase === 2) solids.push(box(`t${text.length + now.kept}`, [x(now.kept + 1), 0, 1.05], [1.26, 0.45, 0.8], 'pen', { front: clean(now.fix), size: 0.36, from: [x(now.kept + 1), 2, 1.05] }));
    const written = RUN.rounds.slice(0, round + (phase === 2 ? 1 : 0)).reduce((n, r) => n + r.kept + 1, 0);
    const passes = round + (phase >= 1 ? 1 : 0);
    const lost = now.draft.length - now.kept;
    return {
      solids,
      say:
        phase === 0
          ? 'The small model runs ahead and guesses the next four tokens, one after another. It is quick, and it is sometimes wrong.'
          : phase === 1
            ? 'The large model reads all four guesses in one pass. Checking four tokens takes it about as long as writing one.'
            : lost === 0
              ? `All four guesses match what the large model would have written. It adds one more of its own, “${clean(now.fix)}”. Five tokens from one pass.`
              : `${plural(now.kept, 'guess', 'guesses')} kept. The first wrong one is replaced by the large model’s own choice, “${clean(now.fix)}”, and the rest are thrown away.`,
      facts: [
        ['Tokens written', String(written)],
        ['Passes of the large model', String(passes)],
      ],
    };
  },
};

// ---------- where the time goes with different drafters ----------

const BIG = 2.6;
const PLANS = [
  { name: 'No draft', drafts: [] as number[], got: 4, passes: 4, say: 'Four tokens, four full passes of the large model. Each dark block spends most of its time waiting for the same weights to come out of memory.' },
  { name: 'Guess in a chain', drafts: [0.42, 0.42, 0.42, 0.42], got: 4, passes: 1, say: 'A small drafter guesses four tokens, one after another, and one large pass checks them. Here three guesses were right, plus one token from the large model itself. But a longer guess means a longer chain to wait for.' },
  { name: 'Guess a whole block', drafts: [0.55], got: 7, passes: 1, say: 'The drafter fills in eight blanks at the same moment, the way image models clean up a whole picture at once. A longer guess costs hardly any more time, so it can afford to be bold.' },
];

export const drafters: Scene = {
  alt: 'Three timelines. Without drafting, four long blocks. With a chain drafter, four short blocks and one long one. With a block drafter, one short block and one long one.',
  camera: { yaw: 18, pitch: 26 },
  pad: [14, 14, 24, 14],
  shape: [0.36, 0.6],
  steps: PLANS.map((p) => p.name),
  build({ step }) {
    const p = PLANS[step];
    const solids: Solid[] = [];
    let at = -5.6;
    const put = (id: string, w: number, tone: Tone, h: number, front?: string) => {
      solids.push(box(id, [at + w / 2, 0, 0], [w - 0.06, h, 1], tone, { front, size: 0.32 }));
      at += w;
    };
    p.drafts.forEach((w, i) => put(`d${i}`, w, 'hl3', 0.5));
    range(p.passes).forEach((i) => put(`b${i}`, BIG, 'weight', 0.85, 'large model'));
    range(p.got).forEach((i) => {
      const cx = p.passes > 1 ? -5.6 + BIG * (i + 1) - 0.3 : at + 0.5 + i * 0.6;
      solids.push(box(`g${i}`, [cx, p.passes > 1 ? 0.85 : 0, 0], [0.5, 0.5, 0.5], 'mark'));
    });
    solids.push(line('time', [[-5.6, 0.01, 1.1], [5.2, 0.01, 1.1]], 'soft', { arrow: true, weight: 1.2 }), label('tl', [-0.2, 0, 1.1], 'time', { tone: 'soft', dy: 14 }));
    const took = p.drafts.reduce((a, b) => a + b, 0) + p.passes * BIG;
    return {
      solids,
      say: p.say,
      facts: [
        ['Tokens written (yellow)', String(p.got)],
        ['Time for each token', step === 0 ? 'the starting point' : `${(BIG / (took / p.got)).toFixed(1)}× shorter`],
      ],
    };
  },
};

// ---------- rounding real weights ----------

const PATCH = weightData.patch as number[][];
const DEPTHS = [32, 8, 4, 3, 2];

/** Round to the nearest allowed value, with one scale for the whole patch or one for each row. */
export function rounded(bits: number, perRow: boolean): number[][] {
  if (bits >= 16) return PATCH;
  const levels = 2 ** (bits - 1) - 1;
  const top = Math.max(...PATCH.flat().map(Math.abs));
  return PATCH.map((row) => {
    const unit = (perRow ? Math.max(...row.map(Math.abs)) : top) / levels;
    return row.map((w) => Math.round(w / unit) * unit);
  });
}

export const round = guided({
  alt: 'Ninety-six real weights from GPT-2 as bars, blue for positive and red for negative. With fewer bits the bars snap to a few fixed heights and small ones vanish.',
  camera: { yaw: 28, pitch: 34 },
  pad: [14, 14, 14, 14],
  shape: [0.52, 0.8],
  extremes: [{ depth: 0 }],
  controls: [
    { id: 'depth', label: 'Bits for each weight', value: 2, options: ['32, as published', '8', '4', '3', '2'] },
    { id: 'scale', label: 'Ruler', value: 0, options: ['One for all 96 weights', 'One for each row'] },
  ],
  tour: [
    { name: 'As published', set: { depth: 0, scale: 0 } },
    { name: '8 bits', set: { depth: 1, scale: 0 } },
    { name: '4 bits', set: { depth: 2, scale: 0 } },
    { name: '2 bits', set: { depth: 4, scale: 0 } },
    { name: 'A finer ruler', set: { depth: 2, scale: 1 }, say: 'Back to 4 bits, with one change: every row now has its own ruler. One very large weight can only spoil its own row, so the others keep more of their shape. Same number of bits, smaller miss.' },
  ],
  build({ depth = 2, scale = 0 }) {
    const bits = DEPTHS[depth];
    const now = rounded(bits, scale === 1);
    const solids: Solid[] = [];
    now.forEach((row, r) =>
      row.forEach((w, c) => {
        const at: [number, number, number] = [(c - 5.5) * 0.86, 0, (r - 3.5) * 0.76];
        solids.push(box(`${r}-${c}`, at, [0.7, 0.04 + Math.abs(w) * 6.6, 0.58], w === 0 ? 'paper' : w > 0 ? 'pen' : 'warn'));
      }),
    );
    const flat = PATCH.flat();
    const miss = flat.reduce((sum, w, i) => sum + Math.abs(w - now.flat()[i]), 0) / flat.reduce((sum, w) => sum + Math.abs(w), 0);
    const gone = now.flat().filter((w) => w === 0).length;
    const levels = 2 ** bits - 1;
    return {
      solids,
      say:
        bits === 32
          ? 'A real corner of GPT-2: 96 of its 124 million weights. Every bar can have any height it likes.'
          : gone > 40
            ? `Only ${levels} heights are left, and one of them is zero. ${gone} of the 96 weights have been flattened to nothing. This is where models start talking nonsense.`
            : `Each bar has moved to the nearest of ${levels} allowed heights.${gone ? ` ${plural(gone, 'small weight')} fell to zero (white).` : ' You will have to look closely to see any change.'}`,
      facts: [
        ['These 96 weights take', `${n0((96 * bits) / 8)} bytes`],
        ['Average miss', bits === 32 ? 'none' : `${n1(miss * 100)}% of a typical weight`],
      ],
    };
  },
});

// ---------- what the bits are spent on ----------

const FORMATS = [
  { name: 'BF16', parts: [1, 8, 7], say: 'The usual way to publish a model: 16 bits for each weight. One bit is for plus or minus, eight set the size of the number (is it thousands, or thousandths?), and seven hold its digits.' },
  { name: 'FP8', parts: [1, 4, 3], say: 'Half the bits. Fewer sizes and fewer digits, and most large models hardly notice. This is a safe first step.' },
  { name: 'INT4', parts: [1, 0, 3], say: 'A quarter of the bits, and none of them for size: just whole numbers from −8 to 7. A separate scale (yellow) says what one unit is worth, shared here by all sixteen weights.' },
  { name: 'NVFP4', parts: [1, 2, 1], say: 'Also 4 bits, spent differently: two for size and one for digits. Every sixteen weights share an 8-bit scale (yellow), so one odd weight can spoil only its fifteen neighbours.' },
];

export const formats: Scene = {
  alt: 'Sixteen weights as sixteen rods. The rods get shorter from BF16 to FP8 to four-bit formats, where a shared yellow scale appears.',
  camera: { yaw: 26, pitch: 34 },
  pad: [14, 14, 14, 14],
  shape: [0.5, 0.78],
  steps: FORMATS.map((f) => f.name),
  build({ step }) {
    const f = FORMATS[step];
    const solids: Solid[] = [];
    const unit = 0.56;
    const tones: Tone[] = ['paper', 'hl3', 'pen'];
    range(16).forEach((r) => {
      let at = -4.5;
      f.parts.forEach((bits, p) => {
        if (!bits) return;
        const w = bits * unit;
        const front = r === 15 ? ['±', 'size', 'digits'][p] : undefined;
        solids.push(box(`${r}-${p}`, [at + w / 2, 0, (r - 7.5) * 0.4], [w - 0.05, 0.34, 0.33], tones[p], { front, size: 0.26 }));
        at += w;
      });
    });
    const bits = f.parts.reduce((a, b) => a + b, 0);
    const shared = step >= 2;
    if (shared) solids.push(box('scale', [-4.5 + 4 * unit + 0.9, 0, 0], [step === 2 ? 0.9 : 0.6, 0.5, 6.3], 'mark', { front: 'scale', size: 0.26, from: [3, 0, 0] }));
    return {
      solids,
      say: f.say,
      facts: [
        ['Bits for each weight', step === 3 ? '4, or 4.5 with its share of the scale' : step === 2 ? '4, plus its share of the scale' : String(bits)],
        ['A 70-billion-weight model', `${n0((70 * (step === 3 ? 4.5 : bits)) / 8)} GB`],
      ],
    };
  },
};

// ---------- small model or large model ----------

/** 24 made-up questions: how hard each one is, and how hard it looks from the outside. */
export const QUESTIONS = range(24).map((i) => {
  const hard = ((i * 37 + 11) % 100) / 100;
  const blur = (((i * 53 + 29) % 41) - 20) / 100;
  const later = (((i * 29 + 7) % 23) - 11) / 100; // a guess made after reading the small model's answer is less blurry
  return { hard, looks: Math.min(1, Math.max(0, hard + blur)), after: Math.min(1, Math.max(0, hard + later)) };
});
const SMALL = 0.62;
const LARGE = 0.96;
const PRICE = 10;

export function routed(plan: number, bar: number) {
  return QUESTIONS.map((q) => {
    const up = plan === 0 ? true : plan === 1 ? false : plan === 2 ? q.looks > bar : q.after > bar;
    return { ...q, up, right: q.hard <= (up ? LARGE : SMALL), cost: up ? PRICE + (plan === 3 ? 1 : 0) : 1 };
  });
}

export const route = guided({
  alt: 'Two platforms, a low one for the small model and a tall one for the large model. Twenty-four questions stand on one or the other. Red ones got a wrong answer.',
  camera: { yaw: 24, pitch: 34 },
  pad: [16, 14, 24, 14],
  shape: [0.5, 0.8],
  extremes: [{ plan: 0 }, { plan: 1 }],
  controls: [
    { id: 'plan', label: 'Who answers?', value: 2, options: ['The large model, always', 'The small model, always', 'A router picks first', 'Small first, large if unsure'] },
    { id: 'bar', label: 'Send up when harder than', value: 50, min: 10, max: 95, step: 5, unit: 'out of 100' },
  ],
  tour: [
    { name: 'Always large', set: { plan: 0, bar: 50 } },
    { name: 'Always small', set: { plan: 1, bar: 50 } },
    { name: 'A router', set: { plan: 2, bar: 50 } },
    { name: 'A careful router', set: { plan: 2, bar: 35 }, say: 'The same router, told to send questions up sooner. Fewer hard ones slip through, and more easy ones cost ten times what they had to. You are choosing which mistake you prefer.' },
    { name: 'Small first', set: { plan: 3, bar: 50 } },
  ],
  build({ plan = 2, bar = 50 }) {
    const solids: Solid[] = [box('small', [-3, 0, 0], [5, 0.3, 3.9], 'weight'), box('large', [3, 0, 0], [5, 1.5, 3.9], 'weight')];
    const out = routed(plan, bar / 100);
    const spot = (i: number, up: boolean): [number, number, number] => [(up ? 3 : -3) + ((i % 6) - 2.5) * 0.8, up ? 1.5 : 0.3, (Math.floor(i / 6) - 1.5) * 0.92];
    out.forEach((q, i) => {
      solids.push(box(`q${i}`, spot(i, q.up), [0.62, 0.2 + q.hard * 0.95, 0.7], q.right ? 'hl1' : 'warn'));
      if (plan === 3 && q.up) solids.push(box(`tried${i}`, spot(i, false), [0.62, 0.08, 0.7], 'ghost'));
    });
    solids.push(label('ls', [-3, 0, 1.95], 'small model', { tone: 'soft', dy: 16 }), label('ll', [3, 0, 1.95], 'large model', { tone: 'soft', dy: 16 }));
    const right = out.filter((q) => q.right).length;
    const cost = out.reduce((sum, q) => sum + q.cost, 0) / (24 * PRICE);
    const wasted = out.filter((q) => q.up && q.hard <= SMALL).length;
    return {
      solids,
      say: [
        'Every question goes to the large model, even “what is 2 + 2”. The answers are good, and you pay full price for the easy ones too. Taller blocks are harder questions.',
        'Everything goes to the small model. Very cheap, and it falls over on the hard ones (red).',
        `The router guesses how hard each question looks before anyone has tried it. It sent ${wasted} up that the small model could have handled${right < 23 ? ', and let some hard ones slip through' : ''}.`,
        'The small model tries everything first. If its answer looks shaky, the question goes up and is answered again. The guess is better, because there is an answer to look at, but those people wait twice.',
      ][plan],
      facts: [
        ['Good answers', `${right} of 24`],
        ['Cost, against always large', `${Math.round(cost * 100)}%`],
      ],
    };
  },
});

// ---------- the whole trip through a server ----------

const LANES = [
  { id: 'A', tone: 'hl1' as Tone, notes: 5 },
  { id: 'B', tone: 'hl2' as Tone, notes: 3 },
  { id: 'C', tone: 'hl4' as Tone, notes: 6 },
];

export const server: Scene = {
  alt: 'A server seen from above. A question comes in on the left, is sent to one of two machines, takes a free lane beside three other people, gets an answer, and leaves its notes on a shelf.',
  camera: { yaw: 24, pitch: 34 },
  pad: [16, 16, 26, 16],
  shape: [0.56, 0.74],
  steps: ['Press enter', 'Route', 'Tokens', 'Reuse', 'Read', 'Write together', 'Guess ahead', 'Finish'],
  build({ step }) {
    const [ENTER, ROUTE, TOKENS, REUSE, READ, WRITE, AHEAD, FINISH] = range(8);
    const solids: Solid[] = [];
    const lane = (i: number) => (i - 1.5) * 1.12;
    const slot = (k: number) => -0.55 + k * 0.62;
    const mine = lane(3);

    // two copies of the same model; the front one still holds notes that fit this question
    solids.push(box('gpu', [1.1, 0, 0], [8.2, 0.16, 4.9], 'hl3'), box('w', [-2.1, 0.16, 0], [1.3, 1.5, 4.3], step === WRITE || step === AHEAD ? 'pen' : 'weight', { front: 'weights', size: 0.28 }));
    solids.push(box('gpu2', [1.1, 0, -5], [8.2, 0.16, 2.6], 'hl3'), box('w2', [-2.1, 0.16, -5], [1.3, 1.5, 2.2], 'weight'));
    solids.push(box('ram', [7.4, 0, 0], [2.6, 0.5, 4.9], 'paper'));

    LANES.forEach((l, i) => {
      const extra = Math.max(0, step - READ); // everyone writes one more token at every step from here on
      range(l.notes + (step >= WRITE ? extra : 0)).forEach((k) => {
        const newest = step >= WRITE && k === l.notes + extra - 1;
        solids.push(box(`${l.id}${k}`, [slot(k), 0.16, lane(i)], [0.54, 0.5, 0.8], newest ? 'pen' : l.tone, { top: k === 0 ? l.id : undefined, size: 0.4 }));
      });
    });

    // the app's own instruction is the same for everyone, so its notes are there before you arrive
    if (step < REUSE) range(3).forEach((k) => solids.push(box(`s${k}`, [slot(k), 0.16, mine], [0.54, 0.5, 0.8], 'mark')));
    const at: [number, number, number] = step === ENTER ? [-7.4, 0, mine] : [-5.2, 0, mine];
    if (step <= ROUTE) solids.push(box('ask', at, [2.2, 0.4, 0.9], 'paper', { top: 'you', size: 0.42 }));
    if (step === ROUTE) solids.push(arc('go', [-4.1, 0.5, mine], [-0.6, 0.3, mine], 0.9, 'ink', { arrow: true, weight: 2 }), line('no', [[-5.2, 0.4, mine - 0.5], [-3.1, 0.2, -4.6]], 'soft', { dash: true, weight: 1.2 }));
    const cut = [0, 1, 2, 3, 4, 5];
    if (step === TOKENS) cut.forEach((k) => solids.push(box(`y${k}`, [-7.2 + k * 0.62, 0, mine], [0.54, 0.4, 0.8], 'paper', { from: [-5.2, 0, mine] })));
    if (step >= REUSE && step < FINISH)
      cut.forEach((k) => {
        const known = k < 3;
        if (step === REUSE && !known) solids.push(box(`y${k}`, [-7.2 + k * 0.62, 0, mine], [0.54, 0.4, 0.8], 'paper'));
        else solids.push(box(known ? `s${k}` : `y${k}`, [slot(k), 0.16, mine], [0.54, 0.5, 0.8], step === READ && !known ? 'pen' : 'mark'));
        if (step === REUSE && known) solids.push(box(`y${k}`, [-7.2 + k * 0.62, 0, mine], [0.54, 0.4, 0.8], 'ghost'));
      });
    if (step === REUSE) solids.push(arc('same', [-6.6, 0.5, mine], [slot(1), 0.75, mine], 1.6, 'mark', { arrow: true, weight: 3 }));
    if (step === WRITE) solids.push(box('y6', [slot(6), 0.16, mine], [0.54, 0.5, 0.8], 'pen', { from: [-1.4, 1, mine] }));
    if (step === AHEAD) {
      solids.push(box('y6', [slot(6), 0.16, mine], [0.54, 0.5, 0.8], 'mark'));
      [7, 8].forEach((k) => solids.push(box(`y${k}`, [slot(k), 0.16, mine], [0.54, 0.5, 0.8], 'pen', { from: [slot(k), 1.4, mine] })));
    }
    if (step === FINISH) {
      range(9).forEach((k) => solids.push(box(k < 3 ? `s${k}` : `y${k}`, [6.7 + (k % 3) * 0.68, 0.5, 0.4 + Math.floor(k / 3) * 0.85], [0.54, 0.5, 0.74], 'mark')));
      solids.push(box('answer', [-7, 0, mine], [2.6, 0.4, 0.9], 'pen', { top: 'the answer', size: 0.36, from: [slot(8), 0.6, mine] }));
      range(2).forEach((k) => solids.push(box(`D${k}`, [slot(k), 0.16, mine], [0.54, 0.5, 0.8], 'hl2', { top: k ? undefined : 'D', size: 0.4, from: [-5, 0.4, mine] })));
    }
    if (step === ENTER || step === ROUTE || step === FINISH) solids.push(label('lram', [7.4, 0, 2.45], 'slower memory', { dy: 16, tone: 'soft' }), label('lgpu', [1.1, 0, 2.45], 'one GPU', { dy: 16, tone: 'soft' }));

    return {
      solids,
      focus: step === TOKENS || step === REUSE ? [[-7.6, 0, -1.2], [3.6, 0.8, 2.45]] : step >= READ && step < FINISH ? [[-2.8, 0, -2.45], [5.2, 1, 2.45]] : undefined,
      say: [
        'You press enter again. This time you know what is behind the button. A GPU with a model on it, three other people already talking to it, and room for one more.',
        'A router looks at the question first. There are two copies of this model. The front one works for the same app as yours, so it already holds some notes you can use (yellow). You are sent there.',
        'The text is cut into tokens. The fewer there are, the less there is to do.',
        'The first half of your prompt is the app’s own instruction, the same for everybody. Its keys and values are already there, so nobody works them out again.',
        'The rest of the prompt is read in one go, or in a few pieces if it is long, so that A, B and C do not have to wait. Now the notes for your chat are complete.',
        'The weights are read from memory once, and all four of you get your next token out of it. In every layer, attention reads the notes and feed-forward adds what the model knows.',
        'If a word is easy, a small helper has already guessed it, and the large model only has to agree. Two tokens for the price of one.',
        'Done. Your notes move to slower memory, in case you write back. Your lane is free, and D is already sitting in it.',
      ][step],
      facts: [['The idea at work', ['one token, one trip through the weights', 'model routing', 'tokenization', 'prefix caching', 'prefill, and chunking it', 'continuous batching', 'speculative decoding', 'paging and moving the cache'][step]]],
    };
  },
};
