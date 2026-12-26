/** Scenes about where things live: the KV cache, GPU memory, pages, and slower places to keep notes. */
import { box, label, line, type Solid, type Tone } from '../solid';
import { guided, n0, n1, range, type Scene } from './types';

// ---------- the KV cache ----------

const STORY = ['Once', 'upon', 'a', 'time', 'there', 'was', 'a', 'fox'];
const GIVEN = 4;
const LAYERS = 3;

export const kv: Scene = {
  alt: 'Three shelves, one for each layer. Every word leaves one block on each shelf. Without a cache old blocks are rebuilt in red; with a cache they stay, in yellow.',
  camera: { yaw: 20, pitch: 22 },
  pad: [14, 52, 14, 14],
  shape: [0.58, 0.88],
  steps: ['Read the prompt', 'Word 1', 'Word 2', 'Word 3'],
  controls: [{ id: 'cache', label: 'Keep the notes?', value: 0, options: ['No, work it out again', 'Yes, use a KV cache'] }],
  build({ step, cache = 0 }) {
    const solids: Solid[] = [];
    const x = (i: number) => (i - 3.5) * 1.28;
    const have = GIVEN + step;
    range(LAYERS).forEach((l) => {
      const y = 0.1 + l * 1.12;
      solids.push(box(`shelf${l}`, [0, y, -0.2], [10.4, 0.14, 1.1], 'weight'));
      solids.push(label(`layer${l}`, [5.2, y, -0.2], `layer ${l + 1}`, { anchor: 'start', dx: 8, dy: 0, tone: 'soft' }));
      range(have).forEach((i) => {
        const fresh = step === 0 || i === have - 1;
        const tone: Tone = fresh ? 'pen' : cache ? 'mark' : 'warn';
        solids.push(box(`kv${l}-${i}`, [x(i), y + 0.14, -0.2], [0.95, 0.52, 0.7], tone, { front: 'K V', size: 0.27, from: [x(i), 0.3, 1.4] }));
      });
    });
    STORY.slice(0, have + 1).forEach((w, i) => {
      const written = i === have;
      solids.push(box(`w${i}`, [x(i), 0, 1.6], [1.1, 0.42, 0.65], written ? 'pen' : 'paper', { front: w, size: 0.32 }));
    });
    const without = range(step + 1).reduce((sum, s) => sum + (GIVEN + s) * LAYERS, 0);
    const withIt = have * LAYERS;
    const old = (have - 1) * LAYERS;
    return {
      solids,
      say:
        step === 0
          ? 'Reading the prompt. Every word needs one key and one value on every layer, and nobody has made them yet, so all twelve blocks are new (blue).'
          : cache
            ? `To write “${STORY[have]}”, only one new column is made. The ${old} yellow blocks are the ones from before, still on the shelf.`
            : `To write “${STORY[have]}”, the model makes ${old} blocks it already made last time (red), plus ${LAYERS} new ones. The red ones come out exactly the same as before.`,
      facts: [
        ['Blocks made so far, no cache', String(without)],
        ['Blocks made so far, with a cache', String(withIt)],
      ],
    };
  },
};

// ---------- what fills 80 gigabytes ----------

/** Published shapes. `perToken` is how many numbers the KV cache keeps for one token, over all layers. */
export const MODELS = [
  { name: 'Llama 3 8B', params: 8, perToken: 2 * 32 * 1024 },
  { name: 'Llama 3 70B', params: 70, perToken: 2 * 80 * 1024 },
];
export const BITS = [16, 8, 4];
export const cacheGb = (model: number, thousandTokens: number, bits = 16) => (MODELS[model].perToken * thousandTokens * 1024 * (bits / 8)) / 1e9;
const TRAY = 80;
const WORKING = 4;

/** Cubes of one gigabyte: ten across, eight deep, and whatever does not fit in a pile beside the tray. */
export function cubes(parts: { id: string; gb: number; tone: Tone }[], origin = -1.6): { solids: Solid[]; total: number } {
  const solids: Solid[] = [box('tray', [origin, 0, 0], [8.35, 0.16, 6.75], 'hl3')];
  let at = 0;
  let total = 0;
  for (const part of parts) {
    total += part.gb;
    range(Math.round(part.gb)).forEach((k) => {
      const i = at++;
      if (i < TRAY) solids.push(box(`${part.id}${k}`, [origin + (Math.floor(i / 8) - 4.5) * 0.82, 0.16, (3.5 - (i % 8)) * 0.82], [0.72, 0.62, 0.72], part.tone));
      else {
        const j = i - TRAY;
        if (j < 72) solids.push(box(`${part.id}${k}`, [origin + 5.6 + (j % 4) * 0.8, Math.floor(j / 24) * 0.68, (2.5 - (Math.floor(j / 4) % 6)) * 0.8], [0.72, 0.62, 0.72], 'warn'));
      }
    });
  }
  return { solids, total };
}

export const tray = guided({
  alt: 'A tray holding eighty cubes, one for each gigabyte of an H100. Dark cubes are the model, yellow cubes are conversations. Red cubes have fallen off the edge.',
  camera: { yaw: 28, pitch: 40 },
  pad: [14, 14, 14, 14],
  shape: [0.56, 0.84],
  extremes: [{ model: 1, bits: 0, users: 32 }],
  controls: [
    { id: 'model', label: 'Model', value: 1, options: MODELS.map((m) => m.name) },
    { id: 'bits', label: 'Bits for each weight', value: 1, options: BITS.map((b) => `${b} bits`) },
    { id: 'users', label: 'People chatting', value: 2, min: 1, max: 32 },
    { id: 'context', label: 'Length of each chat', value: 8, min: 2, max: 64, step: 2, unit: 'K tokens' },
  ],
  tour: [
    { name: 'The model', set: { model: 1, bits: 1, users: 1, context: 2 }, say: 'Llama 3 70B goes in first, at one byte for each weight. That is 70 of the 80 cubes, gone before anybody has said hello. One short chat fits on top.' },
    { name: 'Two people', set: { model: 1, bits: 1, users: 2, context: 8 }, say: 'Two people with longer chats, 8,000 tokens each. Every chat brings its own yellow cubes. It still fits, but look how little is left.' },
    { name: 'One too many', set: { model: 1, bits: 1, users: 3, context: 8 }, say: 'A third person arrives and the cubes fall off the edge (red). The model is the same, and it worked a minute ago. This is what “out of memory” looks like.' },
    { name: 'Smaller weights', set: { model: 1, bits: 2, users: 3, context: 8 }, say: 'Store each weight in 4 bits instead of 8. The dark pile halves, and suddenly there is a lot of room. The next chapter is about what that does to the answers.' },
    { name: 'A full house', set: { model: 1, bits: 2, users: 15, context: 8 }, say: 'So let people in. Fifteen of them now share a card that was full with two.' },
    { name: 'Long chats', set: { model: 1, bits: 2, users: 15, context: 16 }, say: 'And then everybody keeps talking. The chats get twice as long, nobody new has come in, and the card is overflowing again. Now try your own numbers.' },
  ],
  build(state) {
    const { model = 1, bits = 1, users = 2, context = 8 } = state;
    const weights = (MODELS[model].params * BITS[bits]) / 8;
    const each = cacheGb(model, context);
    const chats = each * users;
    const { solids, total } = cubes([
      { id: 'w', gb: weights, tone: 'weight' },
      { id: 'o', gb: WORKING, tone: 'paper' },
      { id: 'k', gb: chats, tone: 'mark' },
    ]);
    const room = Math.max(0, TRAY - WORKING - weights);
    const seats = Math.floor(room / each);
    return {
      solids,
      say:
        weights + WORKING > TRAY
          ? `The model alone needs ${n0(weights)} GB. It does not fit on this card, before anyone has said a word.`
          : total > TRAY
            ? `The model fits, but the chats do not. There is room for ${n0(seats)} of these conversations and you asked for ${n0(users)}. Everyone else waits.`
            : `Everything fits, with ${n0(TRAY - total)} GB to spare. At this chat length there is room for ${n0(seats)} people at once.`,
      facts: [
        ['The model’s weights', `${n0(weights)} GB`],
        ['One conversation', `${each < 1 ? each.toFixed(2) : n1(each)} GB`],
        ['All conversations', `${n1(chats)} GB`],
      ],
    };
  },
});

// ---------- reserving a whole row, or renting small pages ----------

const ASKS: { id: string; tone: Tone; used: number }[] = [
  { id: 'A', tone: 'hl1', used: 5 },
  { id: 'B', tone: 'hl2', used: 9 },
  { id: 'C', tone: 'hl4', used: 3 },
  { id: 'D', tone: 'hl3', used: 7 },
  { id: 'E', tone: 'mark', used: 6 },
  { id: 'F', tone: 'paper', used: 4 },
];
const [ROWS, COLS, PAGE] = [4, 12, 4];

export const pages: Scene = {
  alt: 'A floor of forty-eight memory slots. First each chat books a whole row and leaves most of it empty. Then the floor is cut into pages of four and two more chats fit in.',
  camera: { yaw: 22, pitch: 40 },
  pad: [14, 14, 14, 14],
  shape: [0.46, 0.72],
  steps: ['Book a row', 'Rent pages', 'Share a page'],
  build({ step }) {
    const solids: Solid[] = [];
    const spot = (row: number, col: number, y = 0.1) => [(col - 5.5) * 0.86 + (step ? Math.floor(col / PAGE) * 0.22 - 0.22 : 0), y, (row - 1.5) * 1.12];
    const filled = new Set<string>();
    let rented = 0;
    const put = (id: string, tone: Tone, row: number, col: number, k: number) => {
      filled.add(`${row}-${col}`);
      solids.push(box(`${id}${k}`, spot(row, col), [0.72, 0.62, 0.82], tone, { top: id, size: 0.5 }));
    };
    if (step === 0) ASKS.slice(0, 4).forEach((a, row) => range(a.used).forEach((k) => put(a.id, a.tone, row, k, k)));
    else {
      // hand out pages in the order they are asked for, which mixes the owners up
      const free = [0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7];
      const pageAt = (n: number): [number, number] => [Math.floor(n / 3), (n % 3) * PAGE];
      if (step === 2) {
        const [row, col] = pageAt(free.pop()!);
        rented++;
        range(PAGE).forEach((k) => put('S', 'pen', row, col + k, k));
      }
      ASKS.forEach((a) => {
        // with sharing, the first page of every chat is the same system prompt, stored once
        const own = step === 2 ? Math.max(1, a.used - PAGE) : a.used;
        for (let done = 0; done < own; done += PAGE) {
          const [row, col] = pageAt(free.shift()!);
          rented++;
          range(Math.min(PAGE, own - done)).forEach((k) => put(a.id, a.tone, row, col + k, done + k));
        }
      });
    }
    range(ROWS).forEach((row) => range(COLS).forEach((col) => solids.push(box(`slot${row}-${col}`, spot(row, col, 0), [0.8, 0.1, 0.92], filled.has(`${row}-${col}`) ? 'weight' : step === 0 ? 'warn' : 'paper'))));
    const used = filled.size;
    return {
      solids,
      say: [
        'Nobody knows how long an answer will be, so each chat books room for the longest one it could be. Red slots are booked and empty. Chats E and F are turned away from a floor that is half empty.',
        'Cut the floor into pages of four slots and hand them out only when needed. The pages of one chat can be anywhere, as long as somebody keeps a list. E and F get in.',
        'If every chat starts with the same instructions, that part can be stored once (blue) and pointed at by everyone. Now most of the floor is free again.',
      ][step],
      facts: [
        ['Chats being served', step === 0 ? '4' : '6'],
        ['Slots used', `${used} of ${ROWS * COLS}`],
        ['Booked but empty', step === 0 ? String(48 - used) : String(rented * PAGE - used)],
      ],
    };
  },
};

// ---------- near and small, far and large ----------

/** Rounded figures for one H100 server: spec-sheet rates, one direction. */
export const TIERS = [
  { name: 'GPU memory', short: 'GPU', size: '80 GB', speed: 3350, w: 1.7, say: 'Right beside the processor. Nothing else is close to this fast, and nothing else is this small. The chat that is being answered now has to be here.' },
  { name: 'Computer’s RAM', short: 'RAM', size: 'about 1 TB', speed: 64, w: 2.3, say: 'One cable away, and fifty times slower to reach. Still far quicker than reading the whole conversation again. A good place for someone who is thinking about their next message.' },
  { name: 'SSD', short: 'SSD', size: 'tens of TB', speed: 12, w: 2.9, say: 'Slower again, with room for everyone who chatted today.' },
  { name: 'Network storage', short: 'network', size: 'almost no limit', speed: 5, w: 3.5, say: 'The slowest and the largest. But every server can reach it, so any of them can pick up where another one stopped.' },
];
const CHAT = cacheGb(1, 8);

export const tiers: Scene = {
  alt: 'Four platforms going down like stairs, each larger and further from the GPU than the last. One yellow block, a saved conversation, sits on the chosen platform.',
  camera: { yaw: 24, pitch: 30 },
  pad: [18, 14, 24, 14],
  shape: [0.5, 0.78],
  steps: TIERS.map((t) => t.name),
  build({ step }) {
    const solids: Solid[] = [];
    let at = -5.6;
    const mids: number[] = [];
    TIERS.forEach((t, i) => {
      const mid = at + t.w / 2;
      mids.push(mid);
      at += t.w + 0.35;
      const h = [2, 1.25, 0.65, 0.2][i];
      solids.push(box(`t${i}`, [mid, 0, 0], [t.w, h, 1.4 + i * 0.55], i === 0 ? 'weight' : i === step ? 'hl3' : 'paper'));
      solids.push(label(`l${i}`, [mid, 0, 0.7 + i * 0.275], t.short, { dy: 15, tone: i === step ? 'ink' : 'soft', bold: i === step }));
    });
    const h = [2, 1.25, 0.65, 0.2][step];
    solids.push(box('chat', [mids[step], h, 0.1], [0.85, 0.7, 0.85], 'mark', { front: 'chat', size: 0.3 }));
    if (step > 0) {
      const pts = range(15).map((k): [number, number, number] => {
        const t = k / 14;
        return [mids[step] + (mids[0] + 0.3 - mids[step]) * t, h + 0.75 + (2.05 - h - 0.75) * t + 4 * (0.5 + step * 0.25) * t * (1 - t), 0.1];
      });
      solids.push(line('back', pts, 'ink', { arrow: true, weight: [0, 3.5, 2, 1.2][step] }));
    }
    const seconds = CHAT / TIERS[step].speed;
    return {
      solids,
      say: TIERS[step].say,
      facts: [
        ['Room', TIERS[step].size],
        ['Speed, roughly', TIERS[step].speed >= 1000 ? `${n1(TIERS[step].speed / 1000)} TB a second` : `${n0(TIERS[step].speed)} GB a second`],
        [`Fetching one ${n1(CHAT)} GB chat`, seconds < 0.01 ? `${n1(seconds * 1000)} ms` : `${n0(seconds * 1000)} ms`],
      ],
    };
  },
};
