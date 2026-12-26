/** Scenes about words reading each other: attention, its cheaper versions, the 2017 paper, encoders and decoders. */
import { arc, box, label, line, type Solid } from '../solid';
import attn from '../../data/gpt2/attn.json';
import { guided, n0, plural, range, type Scene } from './types';

// ---------- query, key, value ----------

const LINE = ['The', 'cat', 'slept', 'because', 'it'];
const MATCH = [0.3, 3.1, 1.2, 0.2, 0.9];
const softmax = (xs: number[]) => {
  const e = xs.map(Math.exp);
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
};
const SHARE = softmax(MATCH);

export const qkv: Scene = {
  alt: 'Five words in a row, each holding up a key. The last word sends out a query, finds the best matching key, and collects that word’s value.',
  camera: { yaw: 20, pitch: 26 },
  pad: [22, 14, 16, 14],
  shape: [0.5, 0.8],
  steps: ['Words', 'Keys and values', 'Query', 'Scores', 'Shares', 'Blend'],
  build({ step }) {
    const solids: Solid[] = [];
    const x = (i: number) => (i - 2) * 1.95;
    LINE.forEach((word, i) => {
      const reader = i === 4;
      solids.push(box(`w${i}`, [x(i), 0, 1.7], [1.6, reader && step === 5 ? 0.9 : 0.45, 0.8], reader && step >= 2 ? 'pen' : 'paper', { front: reader && step === 5 ? 'it + cat' : word, size: 0.4 }));
      if (step >= 1) {
        solids.push(box(`k${i}`, [x(i) - 0.38, 0, 0.35], [0.62, 0.75, 0.55], 'hl3', { front: 'K', size: 0.4, from: [x(i), 0, 1.7] }));
        solids.push(box(`v${i}`, [x(i) + 0.38, 0, 0.35], [0.62, 0.75, 0.55], step === 5 ? 'mark' : 'hl1', { front: 'V', size: 0.4, from: [x(i), 0, 1.7], alpha: step === 5 ? 0.25 + 0.75 * (SHARE[i] / SHARE[1]) : 1 }));
      }
      if (step === 3 || step === 4) {
        const h = step === 3 ? MATCH[i] * 0.62 : SHARE[i] * 2.6;
        solids.push(box(`s${i}`, [x(i), 0, -1.1], [0.8, Math.max(0.05, h), 0.6], step === 4 ? 'mark' : 'paper', { from: [x(i), 0, 0.35] }));
        solids.push(label(`sl${i}`, [x(i), Math.max(0.05, h), -1.1], step === 3 ? MATCH[i].toFixed(1) : `${Math.round(SHARE[i] * 100)}%`, { dy: -13, bold: step === 4 && i === 1 }));
      }
      if (step === 2) solids.push(arc(`ask${i}`, [x(4), 0.5, 1.5], [x(i) - 0.38, 0.8, 0.45], i === 4 ? 0.5 : 0.45 + (4 - i) * 0.32, 'pen', { arrow: true, weight: 1.5 }));
    });
    if (step === 5) solids.push(arc('blend', [x(1) + 0.38, 0.8, 0.45], [x(4), 0.95, 1.6], 1.1, 'mark', { arrow: true, weight: 4 }));
    return {
      solids,
      say: [
        'What does “it” mean here? You know at once. The model has five separate vectors, and the one for “it” knows nothing about any cat.',
        'Every word makes two things for others to use. A key (K) says what it can be found by. A value (V) is what it hands over when found.',
        'The word doing the reading, “it”, makes a query: roughly, “which thing was I talking about?” The query is compared with every key.',
        'Each comparison gives a score. The key for “cat” matches best.',
        'The scores are turned into shares that add up to 100%. Most of the attention lands on “cat”.',
        'The values are mixed in those shares and added to “it”. Its vector now carries a lot of “cat”. That is one attention step.',
      ][step],
    };
  },
};

// ---------- a real attention pattern as a skyline ----------

const NAMES: Record<string, [string, string]> = {
  '9.8': ['Layer 9, head 8', 'Near the end of the sentence, a place is about to be needed, and this head looks back at the pieces of “Eiffel Tower”.'],
  '4.11': ['Layer 4, head 11', 'Every word looks at the one just before it and at nothing else. The skyline is a single diagonal wall.'],
  '2.9': ['Layer 2, head 9', 'This one mostly points at the last word that carried meaning: “Tower”, then “located”, then “city”.'],
  '1.10': ['Layer 1, head 10', 'Attention spread almost evenly over everything so far. No towers, just low ground.'],
};
const HEADS = attn.heads.filter((h) => `${h.layer}.${h.head}` in NAMES);
const headAt = (id: string) => HEADS.findIndex((h) => `${h.layer}.${h.head}` === id);
const TOKENS = attn.tokens.map((t, i) => (i === 0 ? 'start' : t.trim()));

export const skyline = guided({
  alt: 'A triangular city of bars. Each row is a word reading, each column is a word being read, and the height is how much attention it gets.',
  camera: { yaw: 36, pitch: 38 },
  pad: [10, 30, 16, 14],
  shape: [0.66, 1],
  controls: [
    { id: 'head', label: 'Attention head', value: 0, options: HEADS.map((h) => NAMES[`${h.layer}.${h.head}`][0]) },
    { id: 'row', label: 'Word that is reading', value: 11, min: 1, max: 11 },
  ],
  tour: [
    { name: 'One row', set: { head: headAt('9.8'), row: 7 }, say: 'Look only at the yellow row. It is the word “located”, reading everything up to itself. The taller the bar, the more attention that word gets.' },
    { name: 'A useful habit', set: { head: headAt('9.8'), row: 11 }, say: 'Now “of”, at the end of “the city of”. A place is about to be needed, and this head looks back at the pieces of “Eiffel Tower”. That is where the answer is hiding.' },
    { name: 'One step back', set: { head: headAt('4.11'), row: 11 }, say: 'Another head, another habit. Every word looks at the one just before it and at nothing else. The skyline is a single diagonal wall.' },
    { name: 'What mattered', set: { head: headAt('2.9'), row: 8 }, say: 'This one mostly points at the last word that carried meaning: “Tower”, then “located”, then “city”.' },
    { name: 'No opinion', set: { head: headAt('1.10'), row: 11 }, say: 'And some heads spread their attention over everything so far. No towers, just low ground. 144 heads like these four work in GPT-2 at the same time.' },
  ],
  build(state) {
    const head = HEADS[state.head ?? 0];
    const row = state.row ?? 11;
    const solids: Solid[] = [];
    head.w.forEach((weights, r) =>
      weights.forEach((w, c) => {
        solids.push(box(`${r}-${c}`, [(c - 5.5) * 0.78, 0, (r - 5.5) * 0.62], [0.62, 0.05 + w * 2.5, 0.48], r === row ? 'mark' : 'paper'));
      }),
    );
    TOKENS.forEach((t, r) => solids.push(label(`r${r}`, [(r - 5.5) * 0.78 + 0.45, 0, (r - 5.5) * 0.62], t, { anchor: 'start', dx: 6, dy: -2, tone: r === row ? 'ink' : 'soft', bold: r === row })));
    const best = head.w[row].map((w, i) => ({ w, i })).filter((b) => b.i > 0).sort((a, b) => b.w - a.w)[0];
    return {
      solids,
      say: `${NAMES[`${head.layer}.${head.head}`][1]} The yellow row is “${TOKENS[row]}” reading.`,
      facts: [
        [`“${TOKENS[row]}” looks most at`, `“${TOKENS[best.i]}” (${Math.round(best.w * 100)}%)`],
        ['Parked on the start marker', `${Math.round(head.w[row][0] * 100)}%`],
      ],
    };
  },
});

// ---------- sharing keys and values between heads ----------

const PLANS = [
  { name: 'Multi-head', groups: 8, latent: false, say: 'Eight heads, eight questions asked at once. Each head keeps its own keys and values (yellow) for every word it has read. That is the 2017 design.' },
  { name: 'Multi-query', groups: 1, latent: false, say: 'What if all eight heads shared one set? The memory drops eight times. But every head is now reading the same notes, and answers can get worse.' },
  { name: 'Grouped-query', groups: 2, latent: false, say: 'The middle road: four heads share one set, and the other four share another. This is what most open models settled on for years.' },
  { name: 'Latent', groups: 8, latent: true, say: 'DeepSeek’s idea: keep one small compressed note for each word, and let the layer unfold it into full keys and values when it needs them.' },
];

export const heads: Scene = {
  alt: 'Eight blue query blocks in a row. Behind them stand the yellow key and value blocks they read from: eight, one, two, or a single small compressed block.',
  camera: { yaw: 24, pitch: 30 },
  pad: [16, 14, 22, 14],
  shape: [0.44, 0.72],
  steps: PLANS.map((p) => p.name),
  build({ step }) {
    const plan = PLANS[step];
    const solids: Solid[] = [];
    const x = (i: number) => (i - 3.5) * 1.22;
    range(8).forEach((i) => {
      solids.push(box(`q${i}`, [x(i), 0, 1.4], [0.9, 0.6, 0.7], 'pen', { front: `Q${i + 1}`, size: 0.36 }));
      const g = plan.latent ? 0 : Math.floor(i / (8 / plan.groups));
      const mid = plan.latent ? x(3.5) : (x(g * (8 / plan.groups)) + x((g + 1) * (8 / plan.groups) - 1)) / 2;
      solids.push(line(`l${i}`, [[x(i), 0.02, 1.02], [mid, 0.02, -0.55]], 'soft', { weight: 1.2 }));
      if (!plan.latent && i % (8 / plan.groups) === 0) {
        solids.push(box(`k${g}`, [mid - 0.24, 0, -1], [0.44, 1.35, 0.8], 'mark', { front: 'K', size: 0.32 }));
        solids.push(box(`v${g}`, [mid + 0.24, 0, -1], [0.44, 1.35, 0.8], 'mark', { front: 'V', size: 0.32 }));
      }
    });
    if (plan.latent) solids.push(box('k0', [x(3.5), 0, -1], [0.95, 0.75, 0.8], 'mark', { front: 'note', size: 0.32 }));
    // each head works with 64 numbers in this made-up model; the latent note is 96 numbers
    const kept = plan.latent ? 96 : plan.groups * 2 * 64;
    return {
      solids,
      say: plan.say,
      facts: [
        ['Kept per word, per layer', `${n0(kept)} numbers`],
        ['Compared with multi-head', step === 0 ? 'the starting point' : `${(1024 / kept).toFixed(kept === 96 ? 1 : 0)}× less`],
      ],
    };
  },
};

// ---------- not reading everything ----------

const PAST = 24;
const TOP = [2, 3, 9, 14, 20];
const READS = [
  { name: 'Full', say: 'The newest word (blue) reads every earlier word. Nothing is missed. But the row grows with every word, and at a million words this is an enormous amount of reading for each new one.' },
  { name: 'Window', say: 'Only look at the last few words. Cheap, and it never grows. But a name from page one is gone, unless some other layer still reads everything.' },
  { name: 'Pick a few', say: 'A tiny scout glances at all the words and picks the few worth a proper read. This is the idea behind DeepSeek Sparse Attention, and several other open models took it up during 2026.' },
  { name: 'Squash, then pick', say: 'First squash every four words into one note, then pick among the notes, and keep the latest words whole. DeepSeek-V4 does this in about half of its layers.' },
  { name: 'Running summary', say: 'Keep no list at all, only one summary of fixed size, updated at every word. This is linear attention. It never grows, but fine details can blur, so models mix it with layers that read properly.' },
];

export const sparse: Scene = {
  alt: 'A row of twenty-four past words and one new word reading them. In each version fewer of them light up.',
  camera: { yaw: 14, pitch: 36 },
  pad: [16, 14, 20, 14],
  shape: [0.4, 0.66],
  steps: READS.map((r) => r.name),
  build({ step }) {
    const solids: Solid[] = [];
    const x = (i: number) => (i - 12) * 0.5;
    const read = (i: number) => [true, i >= PAST - 6, TOP.includes(i), false, false][step];
    let kept = PAST;
    let looked = 0;
    if (step < 3)
      range(PAST).forEach((i) => {
        const on = read(i);
        const gone = step === 1 && !on;
        if (gone) kept--;
        if (on) looked++;
        solids.push(box(`p${i}`, [x(i), 0, 0], [0.42, on ? 0.95 : 0.4, 0.8], gone ? 'ghost' : on ? 'mark' : 'paper'));
        if (on) solids.push(arc(`a${i}`, [x(24.4), 0.7, 0.2], [x(i), 1, 0], 0.35 + (PAST - i) * 0.055, 'soft', { weight: 1 }));
      });
    if (step === 3) {
      const picked = [0, 3];
      range(5).forEach((g) => {
        const mid = x(g * 4 + 1.5);
        const on = picked.includes(g);
        if (on) looked++;
        solids.push(box(`p${g * 4}`, [mid, 0, 0], [1.2, on ? 0.95 : 0.5, 0.8], on ? 'mark' : 'hl3', { front: '4→1', size: 0.3 }));
        if (on) solids.push(arc(`a${g * 4}`, [x(24.4), 0.7, 0.2], [mid, 1, 0], 0.35 + (PAST - g * 4) * 0.055, 'soft', { weight: 1 }));
      });
      range(4).forEach((k) => {
        const i = 20 + k;
        looked++;
        solids.push(box(`p${i}`, [x(i), 0, 0], [0.42, 0.95, 0.8], 'mark'));
        solids.push(arc(`a${i}`, [x(24.4), 0.7, 0.2], [x(i), 1, 0], 0.35 + (PAST - i) * 0.055, 'soft', { weight: 1 }));
      });
      kept = 9;
    }
    if (step === 2) range(PAST).forEach((i) => solids.push(box(`scout${i}`, [x(i), 0, 1.05], [0.3, 0.14, 0.3], TOP.includes(i) ? 'pen' : 'hl3')));
    if (step === 4) {
      range(PAST).forEach((i) => solids.push(box(`p${i}`, [x(i), 0, 0], [0.42, 0.12, 0.8], 'ghost')));
      solids.push(box('sum', [x(20), 0, 0], [2.4, 1.2, 1.1], 'mark', { front: 'summary', size: 0.42, from: [x(4), 0, 0] }));
      solids.push(arc('as', [x(24.4), 0.7, 0.2], [x(21), 1.25, 0.2], 0.4, 'soft', { weight: 1 }));
      kept = 1;
      looked = 1;
    }
    solids.push(box('new', [x(24.7), 0, 0.1], [0.75, 0.65, 0.95], 'pen', { front: 'new', size: 0.3 }));
    return {
      solids,
      say: READS[step].say,
      facts: [
        ['Read properly for this word', step === 4 ? '1 summary' : step === 3 ? '2 notes and 4 words' : plural(looked, 'word')],
        ['Kept in memory', step === 4 ? '1 summary, however long the text' : step === 3 ? '5 notes and 4 words' : plural(kept, 'word')],
      ],
    };
  },
};

// ---------- before attention: a message passed along a line ----------

const STORY = ['My', 'keys', 'which', 'I', 'lost', 'at', 'work', 'are'];

export const relay: Scene = {
  alt: 'Eight words in a row. First a single notebook is passed from word to word. Then every word reads every earlier one directly.',
  camera: { yaw: 18, pitch: 28 },
  pad: [18, 14, 16, 14],
  shape: [0.44, 0.72],
  steps: ['Word 1', 'Word 4', 'Word 8', 'Attention'],
  build({ step }) {
    const solids: Solid[] = [];
    const x = (i: number) => (i - 3.5) * 1.3;
    const at = [0, 3, 7, 7][step];
    STORY.forEach((word, i) => {
      const done = step === 3 || i <= at;
      solids.push(box(`w${i}`, [x(i), 0, 0.9], [1.12, 0.45, 0.75], (step === 3 ? i === 7 : i === at) ? 'pen' : done ? 'paper' : 'ghost', { front: word, size: 0.36 }));
    });
    if (step < 3) {
      // the notebook has room for six stripes; every new word pushes the old ones into less of it
      const seen = STORY.slice(0, at + 1);
      const parts = seen.map((_, i) => Math.pow(0.62, at - i));
      const total = parts.reduce((a, b) => a + b, 0);
      let y = 0;
      seen.forEach((word, i) => {
        const h = Math.max(0.03, (parts[i] / total) * 1.7);
        solids.push(box(`m${i}`, [x(at), y, -0.7], [1.2, h, 1], i === 1 ? 'mark' : i === at ? 'hl3' : 'paper', { front: h > 0.2 ? word : undefined, size: 0.28 }));
        y += h;
      });
      for (let i = 1; i <= at; i++) solids.push(arc(`hop${i}`, [x(i - 1), 0.05, -0.1], [x(i), 0.05, -0.1], 0.35, 'soft', { arrow: true, weight: 1.2 }));
    } else
      range(7).forEach((i) => solids.push(arc(`see${i}`, [x(7), 0.5, 0.8], [x(i), 0.5, 0.8], 0.35 + (7 - i) * 0.3, i === 1 ? 'mark' : 'soft', { weight: i === 1 ? 4 : 1.2, arrow: i === 1 })));
    return {
      solids,
      say: [
        'Before 2017, the usual design read like this: one word at a time, carrying a single notebook of fixed size.',
        'Every new word has to be squeezed into the same notebook. “keys” (yellow) is still there, but it has less room.',
        'Now it is time to choose between “are” and “is”. The answer depends on “keys”, six hops back, and only a sliver of it is left.',
        'Attention drops the notebook. The last word looks straight at “keys”. One hop, however far back it is, and all the words can do this at the same time.',
      ][step],
      facts: [
        ['Hops from “keys” to the last word', step === 3 ? '1' : '6'],
        ['Rounds of work to read the sentence', step === 3 ? '1 per layer, all words together' : '8, strictly one after another'],
      ],
    };
  },
};

// ---------- the machine in the paper ----------

const SOURCE = ['I', 'like', 'tea'];
const TARGET = ['me', 'gusta', 'el', 'té'];

export const towers: Scene = {
  alt: 'Two towers of six floors each. The left one reads the English sentence. Bridges carry what it understood to every floor of the right one, which writes Spanish.',
  camera: { yaw: 26, pitch: 20 },
  pad: [24, 14, 14, 14],
  shape: [0.62, 0.95],
  steps: ['In', 'Encoder', 'Bridges', 'Decoder', 'Out', 'Repeat'],
  build({ step }) {
    const solids: Solid[] = [];
    const [L, R] = [-2.6, 2.6];
    const floor = 0.52;
    const base = 0.1;
    range(6).forEach((i) => {
      const y = base + i * floor;
      solids.push(box(`ea${i}`, [L, y, 0], [2.6, 0.2, 1.7], step === 1 ? 'pen' : 'weight'));
      solids.push(box(`ef${i}`, [L, y + 0.22, 0], [2.6, 0.2, 1.7], 'weight'));
      solids.push(box(`da${i}`, [R, y, 0], [2.6, 0.13, 1.7], step === 3 || step === 5 ? 'pen' : 'weight'));
      solids.push(box(`dc${i}`, [R, y + 0.15, 0], [2.6, 0.13, 1.7], step >= 2 ? 'mark' : 'weight'));
      solids.push(box(`df${i}`, [R, y + 0.3, 0], [2.6, 0.13, 1.7], 'weight'));
      if (step >= 2) solids.push(line(`b${i}`, [[L + 1.3, base + 6 * floor + 0.1, 0.4], [0, base + 6 * floor + 0.1, 0.4], [0, y + 0.21, 0.4], [R - 1.32, y + 0.21, 0.4]], 'mark', { weight: 2.2, arrow: true }));
    });
    if (step >= 2) solids.push(box('memo', [L, base + 6 * floor + 0.02, 0], [2.6, 0.22, 1.7], 'mark', { front: 'what it understood', size: 0.2, from: [L, base, 0] }));
    solids.push(label('lenc', [L, base + 6 * floor + (step >= 2 ? 0.24 : 0), -0.85], 'encoder', { dy: -10, tone: 'soft' }));
    solids.push(label('ldec', [R, base + 6 * floor, -0.85], 'decoder', { dy: -10, tone: 'soft' }));
    SOURCE.forEach((w, i) => solids.push(box(`s${i}`, [L + (i - 1) * 0.95, 0, 1.75], [0.85, 0.42, 0.6], step === 0 ? 'pen' : 'paper', { front: w, size: 0.32 })));
    const said = step < 4 ? 0 : step === 4 ? 1 : 4;
    TARGET.slice(0, said).forEach((w, i) => solids.push(box(`t${i}`, [R + (i - 1.5) * 0.98, 0, 1.75], [0.9, 0.42, 0.6], i === said - 1 ? 'pen' : 'paper', { front: w, size: 0.32, from: [R, base + 6 * floor, 0] })));
    return {
      solids,
      say: [
        'The 2017 paper was about translation. An English sentence goes in at the bottom of the left tower.',
        'The encoder reads. Six floors of attention, and every word may look at every other word, both before and after it.',
        'What comes out of the top is a set of vectors: the sentence, understood. It is carried across to every floor of the second tower.',
        'The decoder writes. Its first kind of attention (blue) looks at its own words so far, and only backwards. Its second kind (yellow) looks across the bridge at the English.',
        'One Spanish word comes out.',
        'That word goes back in, and the right tower runs again for the next one. The left tower ran once and is finished.',
      ][step],
    };
  },
};

// ---------- who may look at whom ----------

const KINDS = [
  {
    name: 'Encoder only',
    say: 'Every word may look at every other, in both directions. Good for understanding a finished text: search, sorting, spotting spam. It cannot write, because each word would be peeking at its own answer.',
    facts: [['Good at', 'reading'], ['Examples', 'BERT, ModernBERT']] as [string, string][],
  },
  {
    name: 'Encoder and decoder',
    say: 'A full square for the words being read, a triangle for the words being written, and a strip where the writing looks at the reading. This is the 2017 design.',
    facts: [['Good at', 'turning one text into another'], ['Examples', 'the original transformer, T5, T5Gemma 2']] as [string, string][],
  },
  {
    name: 'Decoder only',
    say: 'One triangle for everything. The question and the answer are the same kind of thing: words so far. Every word looks back and never ahead. Nearly all chat models are built this way.',
    facts: [['Good at', 'writing, and so nearly everything'], ['Examples', 'GPT, Llama, DeepSeek, Kimi']] as [string, string][],
  },
];

export const families: Scene = {
  alt: 'Raised tiles on a grid show which words may look at which. A full square, then a square with a strip and a triangle, then a single triangle.',
  camera: { yaw: 30, pitch: 44 },
  pad: [14, 40, 20, 14],
  shape: [0.56, 0.86],
  steps: KINDS.map((k) => k.name),
  build({ step }) {
    const solids: Solid[] = [];
    const N = 7;
    const read = 4; // in the middle design, four words are read and three are written
    range(N).forEach((r) =>
      range(N).forEach((c) => {
        const allowed = step === 0 || (step === 2 ? c <= r : r < read ? c < read : c < read || c <= r);
        const cross = step === 1 && r >= read && c < read;
        solids.push(box(`${r}-${c}`, [(c - 3) * 0.95, 0, (r - 3) * 0.95], [0.82, allowed ? 0.55 : 0.06, 0.82], !allowed ? 'ghost' : cross ? 'pen' : 'mark'));
      }),
    );
    solids.push(label('read', [0, 0, 3.4], 'the word being read', { tone: 'soft', dy: 26 }));
    solids.push(label('rows', [3.4, 0, 0], 'the reader', { tone: 'soft', anchor: 'start', dx: 16, dy: 8 }));
    return { solids, say: KINDS[step].say, facts: KINDS[step].facts };
  },
};

// ---------- reading the prompt and writing the answer ----------

const PROMPT = ['Name', 'a', 'fruit', 'that', 'is', 'red'];
const REPLY = ['An', 'apple', 'is', 'red'];

export const phases: Scene = {
  alt: 'Six words of a question pass through the model side by side in one go. Then the answer passes through one word at a time.',
  camera: { yaw: 30, pitch: 30 },
  pad: [14, 14, 22, 14],
  shape: [0.52, 0.82],
  steps: ['Waiting', 'Prefill', ...REPLY.slice(1).map((_, i) => `Decode ${i + 1}`)],
  build({ step }) {
    const solids: Solid[] = [];
    const z = (i: number) => (i - 2.5) * 0.92;
    range(3).forEach((i) => solids.push(box(`layer${i}`, [(i - 1) * 0.6, 0, 0], [0.3, 1.9, 5.6], 'weight')));
    PROMPT.forEach((w, i) => {
      const through = step >= 1;
      solids.push(box(`p${i}`, [through ? 2.1 : -3, 0, z(i)], [1.35, 0.4, 0.72], step === 1 ? 'pen' : 'paper', { top: w, size: 0.42 }));
    });
    const written = Math.max(0, step);
    REPLY.slice(0, written).forEach((w, i) => {
      const newest = i === written - 1;
      solids.push(box(`r${i}`, [4 + i * 0.001, 0, z(i + 1)], [1.35, 0.4, 0.72], newest ? 'mark' : 'paper', { top: w, size: 0.42, from: [2.1, 0.6, z(5)] }));
      // the word that had to go through the model to produce the newest one
      if (step >= 2 && i === written - 2) solids.push(box('again', [-3, 0, 0], [1.35, 0.4, 0.72], 'pen', { top: w, size: 0.42, from: [4, 0.6, z(i + 1)] }));
    });
    solids.push(label('m', [0, 0, 2.8], 'the model', { tone: 'soft', dy: 18 }));
    const passed = step === 0 ? 0 : step === 1 ? 6 : 1;
    return {
      solids,
      say:
        step === 0
          ? 'Six words of question, and the whole question is known in advance. So nothing has to wait for anything.'
          : step === 1
            ? 'Prefill. All six words go through the model side by side in a single pass, and the first word of the answer falls out.'
            : `Decode. Only “${REPLY[step - 2]}” goes through, and out comes “${REPLY[step - 1]}”. The word after it cannot start yet, because nobody knows what this one will be.`,
      facts: [
        ['Words through the model in this pass', String(passed)],
        ['Passes so far', String(step)],
      ],
    };
  },
};

