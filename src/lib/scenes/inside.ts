/** Scenes inside one layer: what the feed-forward part does, how a guess forms, and what each part is for. */
import { arc, box, label, line, type Solid, type Tone } from '../solid';
import sky from '../../data/gpt2/sky.json';
import { n0, n1, range, type Scene } from './types';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const clean = (t: string) => (t.trim() === "'" ? 'quote mark' : t.trim());

// ---------- a wall of small detectors ----------

/** The neuron the picture is about: it wakes up for things that have a colour. */
const COLOUR = sky.neurons[1];
const WALL = sky.wall.values as number[];
const AT = COLOUR.neuron - sky.wall.first;
const [ROWS, COLS] = [6, 10];
const FIRES = Object.entries(COLOUR.fires as Record<string, number>).sort((a, b) => b[1] - a[1]);

export const detectors: Scene = {
  alt: 'The vector of one word stands in front of a field of sixty small blocks. Nearly all stay flat. One rises like a tower and sends out the names of colours.',
  camera: { yaw: 24, pitch: 34 },
  pad: [18, 20, 24, 14],
  shape: [0.52, 0.7],
  steps: ['One word', 'Ask', 'Who answers?', 'What it adds', 'Try other words'],
  build({ step }) {
    const solids: Solid[] = [];
    const cell = (i: number): [number, number, number] => [-1.35 + (i % COLS) * 0.62, 0, (Math.floor(i / COLS) - 2.5) * 0.62];
    const [tx, , tz] = cell(AT);

    if (step < 4) solids.push(box('word', [-4.3, 0, -1.6], [1.5, 0.45, 0.9], 'paper', { top: 'is', size: 0.5 }));
    range(step < 4 ? 6 : 0).forEach((k) => {
      const v = sky.vectors.attention[2][k];
      solids.push(box(`v${k}`, [-4.3, 0, -0.75 + k * 0.52], [1.1, 0.25 + Math.abs(v) * 2.6, 0.42], v < 0 ? 'warn' : 'pen'));
    });

    if (step < 4)
      WALL.forEach((v, i) => {
        const mine = i === AT;
        const up = step >= 2 ? Math.max(0, v) * 1.15 : 0;
        const tone: Tone = step < 2 ? 'weight' : mine ? 'mark' : v > 0.05 ? 'hl3' : 'weight';
        solids.push(box(`d${i}`, cell(i), [0.52, 0.14 + up, 0.52], tone));
      });
    if (step === 1) range(ROWS).forEach((r) => solids.push(arc(`ask${r}`, [-3.7, 0.5, -0.75 + r * 0.52], [-1.4, 0.2, (r - 2.5) * 0.62], 0.55, 'pen', { arrow: true, weight: 1.3 })));
    if (step === 2) solids.push(label('hot', [tx, 0.14 + COLOUR.fires.sky * 1.15, tz], String(COLOUR.fires.sky), { dy: -13, bold: true }));
    if (step === 3)
      COLOUR.pushes.slice(0, 5).forEach((w, i) => {
        const z = (i - 2) * 1.02;
        solids.push(box(`push${i}`, [6.6, 0, z], [1.75, 0.42, 0.8], clean(w) === 'blue' ? 'pen' : 'mark', { top: clean(w), size: 0.4, from: [tx, 2, tz] }));
        solids.push(line(`to${i}`, [[tx, 2.3, tz], [5.65, 0.45, z]], 'mark', { weight: 1.8 }));
      });
    if (step === 4)
      FIRES.forEach(([w, v], i) => {
        const x = -3.6 + i * 1.6;
        solids.push(box(i === 0 ? `d${AT}` : `try${i}`, [x, 0, 0], [0.95, 0.1 + Math.max(0, v) * 1.15, 0.95], v > 0.05 ? 'mark' : 'paper', { from: [tx, 0, tz] }));
        solids.push(label(`tryl${i}`, [x, 0, 0.6], w, { dy: 18, tone: v > 0.3 ? 'ink' : 'soft', bold: i === 0 }));
        solids.push(label(`tryn${i}`, [x, 0.1 + Math.max(0, v) * 1.15, -0.2], v < 0 ? 'quiet' : n1(v), { dy: -12, tone: 'soft' }));
      });
    return {
      solids,
      focus: step < 3 ? [[-5.1, 0, -2], [4.7, 1.6, 2]] : step === 4 ? [[-4.2, 0, -0.9], [5, 2.5, 0.9]] : undefined,
      say: [
        'Attention is finished, and “is” has brought back what it needed. Now it stands alone. In this part of the layer no other word can be seen or heard.',
        `In front of it are ${n0(sky.wall.count)} small detectors, called neurons. Sixty of them are drawn here. Every one asks the vector a single question, and each asks something different.`,
        `Most say no. In this layer only ${sky.wall.busy} of the ${n0(sky.wall.count)} answer clearly. Here, one shoots up. What did it recognise?`,
        'Each neuron carries something to add when it fires. This one makes “yellow”, “orange”, “blue” and “green” more likely. Nobody wrote that down. It grew during training.',
        `The same neuron, with other words in the place of “sky”. It wakes up for the sky, and half as much for grass. A bank has no colour worth mentioning, so it stays quiet.`,
      ][step],
      facts: [
        ['Neurons in one layer of GPT-2', n0(sky.wall.count)],
        ['In all twelve layers', n0(sky.wall.count * 12)],
      ],
    };
  },
};

// ---------- a guess taking shape, layer by layer ----------

const TRACK = sky.track as Record<string, number[]>;
const TRACKED = [' now', ' not', ' dark', ' bright', ' blue', ' the'];
const TONES: Tone[] = ['hl3', 'hl3', 'hl4', 'hl4', 'pen', 'hl1'];
const UNTIL = [3, 6, 9, 11, 12];

export const guesses: Scene = {
  alt: 'A city of bars. Going right means deeper into the model, and each row is a word it might say next. Early on “now” and “not” are tall, then “bright” and “dark”, then “blue”, and at the very end “the”.',
  camera: { yaw: 24, pitch: 32 },
  pad: [16, 66, 26, 14],
  shape: [0.56, 0.86],
  steps: UNTIL.map((n) => `Layer ${n}`),
  build({ step }) {
    const solids: Solid[] = [];
    const until = UNTIL[step];
    TRACKED.forEach((w, r) => {
      const z = (r - 2.5) * 0.92;
      range(12).forEach((k) => {
        const p = TRACK[w][k + 1];
        const on = k < until;
        const x = (k - 5.5) * 0.78;
        solids.push(box(`${r}-${k}`, [x, 0, z], [0.62, on ? 0.05 + p * 6 : 0.04, 0.7], on ? (p > 0.03 ? TONES[r] : 'paper') : 'ghost'));
      });
      solids.push(label(`w${r}`, [4.75, 0, z], clean(w), { anchor: 'start', dx: 8, dy: 2, bold: w === ' blue', tone: w === ' blue' ? 'pen' : 'soft' }));
    });
    solids.push(line('deep', [[-4.6, 0.01, 3], [4.6, 0.01, 3]], 'soft', { arrow: true, weight: 1.2 }), label('dl', [0, 0, 3], 'deeper into the model', { tone: 'soft', dy: 15 }));
    const now = sky.lens[until * 2];
    return {
      solids,
      say: [
        'What would the model say if you stopped it early? After three of the twelve layers it says “now” or “not”. It has worked out what sort of word follows “is”. The sky has not come into it yet.',
        'Three more layers and little has changed. These are words that fit after “is” in any sentence at all.',
        'Now something about the sky has arrived. “bright” and “dark” are far ahead, and the general words have sunk.',
        'In layer 11 “blue” takes the lead. Most of that jump comes from the feed-forward part of the layer, and not from attention.',
        'The last layer steps back a little. “the” follows “is” very often, in all kinds of text. So it ends up first, with “blue” second.',
      ][step],
      facts: [
        [`Best guess after layer ${until}`, `“${clean(now.best[0][0] as string)}” (${pct(now.best[0][1] as number)})`],
        ['Where “blue” stands among all tokens', `number ${n0(now.blue)} of 50,257`],
      ],
    };
  },
};

// ---------- taking a part out ----------

const CUTS = [
  { ...sky.without.whole, name: 'Everything', say: 'The whole model reads “The cat sat on the”. It wants a floor, a bed or a couch. Those are places a cat would sit.' },
  { ...sky.without.no_attention, name: 'No attention', say: 'Take attention out of every layer. “same”, “first” and “world” are all good words after “the”. But the cat is gone. The last word can no longer see it.' },
  { ...sky.without.no_feed_forward, name: 'No feed-forward', say: 'Put attention back and take the feed-forward parts out. The word can see the cat again, and makes nothing of it. Its best idea is a quote mark, and then “chase”. The knowledge went with the blocks.' },
];

export const without: Scene = {
  alt: 'The machine three times. First whole, then with its attention plates missing, then with its feed-forward blocks missing. The four best guesses on the right change each time.',
  camera: { yaw: 27, pitch: 27 },
  pad: [18, 60, 26, 14],
  shape: [0.52, 0.82],
  steps: CUTS.map((c) => c.name),
  build({ step }) {
    const solids: Solid[] = [];
    const z = (i: number) => (i - 2) * 0.86;
    ['The', 'cat', 'sat', 'on', 'the'].forEach((w, i) => solids.push(box(`t${i}`, [-3.4, 0, z(i)], [1.3, 0.4, 0.68], i === 4 ? 'pen' : 'paper', { top: w, size: 0.42 })));
    range(4).forEach((layer) => {
      const x = -1.6 + layer * 1.05;
      solids.push(box(`a${layer}`, [x, 0, 0], [0.2, 2, 4.2], step === 1 ? 'ghost' : 'weight'));
      range(5).forEach((i) => solids.push(box(`f${layer}${i}`, [x + 0.4, 0, z(i)], [0.34, 1.35, 0.68], step === 2 ? 'ghost' : 'weight')));
    });
    const cut = CUTS[step];
    cut.best.forEach(([token, p], i) => {
      const at: [number, number, number] = [3.6, 0, (i - 1.5) * 1.05];
      solids.push(box(`g${i}`, at, [0.7, (p as number) * 14, 0.7], step === 0 ? 'pen' : 'warn', { from: [2.6, 0, z(4)] }));
      solids.push(label(`gl${i}`, [4, 0.1, at[2]], clean(token as string), { anchor: 'start', dx: 8, bold: i === 0 }));
    });
    return {
      solids,
      say: cut.say,
      facts: [
        ['How surprised it is by ordinary text (lower is better)', cut.loss.toFixed(1)],
        ['Best guess', `“${clean(cut.best[0][0] as string)}” (${pct(cut.best[0][1] as number)})`],
      ],
    };
  },
};

// ---------- what each part costs while answering ----------

/** Llama 3 70B from its published shape: 80 layers, vectors of 8,192, eight key and value heads of 128, a feed-forward width of 28,672. */
export const LLAMA = {
  attention: (80 * (8192 * 8192 * 2 + 8192 * 1024 * 2)) / 1e9,
  feed: (80 * 3 * 8192 * 28672) / 1e9,
  notes: (tokens: number) => (2 * 80 * 1024 * 2 * tokens) / 1e9,
};
const CHATS = [0, 8, 32, 128];

export const roles: Scene = {
  alt: 'Three piles of cubes, one gigabyte each. The feed-forward pile is large and fixed. The attention pile is small and fixed. A yellow pile of attention’s notes grows with the length of the chat.',
  camera: { yaw: 28, pitch: 32 },
  pad: [16, 14, 30, 14],
  shape: [0.52, 0.84],
  steps: ['The weights', 'A short chat', 'A longer chat', 'A whole book'],
  build({ step }) {
    const solids: Solid[] = [];
    const notes = LLAMA.notes(CHATS[step] * 1024);
    const pile = (id: string, x: number, gb: number, tone: Tone) =>
      range(Math.round(gb)).forEach((k) => {
        const spot: [number, number, number] = [x + ((k % 4) - 1.5) * 0.66, Math.floor(k / 16) * 0.58, (1.5 - (Math.floor(k / 4) % 4)) * 0.66];
        solids.push(box(`${id}${k}`, spot, [0.58, 0.54, 0.58], tone));
      });
    pile('f', -3.6, LLAMA.feed, 'weight');
    pile('a', 0, LLAMA.attention, 'weight');
    pile('n', 3.6, notes, 'mark');
    if (!notes) solids.push(box('empty', [3.6, 0, 0], [2.6, 0.05, 2.6], 'ghost'));
    solids.push(label('lf', [-3.6, 0, 1.4], 'feed-forward', { dy: 20, tone: 'soft' }), label('la', [0, 0, 1.4], 'attention', { dy: 20, tone: 'soft' }), label('ln', [3.6, 0, 1.4], 'its notes', { dy: 20, tone: 'soft' }));
    return {
      solids,
      say: [
        'All of this has to be read from memory for every single token. The feed-forward parts are about four fifths of the model. Attention’s own weights are a small pile next to them.',
        'Now somebody chats. Attention keeps notes about every token it has seen, and reads all of them again for each new one. For 8,000 tokens that is not much yet.',
        'Four times the text, four times the notes. The dark piles have not moved at all, because the weights do not care how long a chat is.',
        'At 128,000 tokens the notes weigh several times what attention itself does, and that is for one person. The feed-forward part keeps no notes at all.',
      ][step],
      facts: [
        ['Feed-forward weights', `${n1(LLAMA.feed)} GB`],
        ['Attention weights', `${n1(LLAMA.attention)} GB`],
        ['Attention’s notes for this chat', notes ? `${n1(notes)} GB` : 'none yet'],
      ],
    };
  },
};
