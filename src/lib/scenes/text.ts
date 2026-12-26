/** Scenes about text becoming numbers: the whole path, tokenization, embeddings. */
import { arc, ball, box, label, line, type Focus, type Solid, type Tone } from '../solid';
import sky from '../../data/gpt2/sky.json';
import space3d from '../../data/gpt2/space3d.json';
import { guided, n0, range, type Scene } from './types';

// ---------- the whole path from a question to one new word ----------

export const WORDS = ['The', 'sky', 'is'];
const IDS = [464, 6766, 318]; // GPT-2's real ids for "The", " sky" and " is"
export const SHAPES = [
  [0.7, 0.3, 0.9, 0.45, 0.6],
  [0.35, 0.85, 0.5, 0.95, 0.25],
  [0.55, 0.4, 0.3, 0.7, 0.9],
];
/** GPT-2's real scores for the word after "The sky is". */
const NEXT = sky.lens[24].best as [string, number][];
/** One of the 12 heads in layer 4, chosen because it looks hard at "sky". */
const HEAD = sky.looks[3].best;
/** Four of the twelve layers, one for each pair of plates in the picture, and GPT-2's best guess at that point. */
const EARLY = [3, 6, 9, 11].map((layer) => ({ layer, word: (sky.lens[layer * 2].best[0][0] as string).trim() }));
const pct = (x: number) => `${Math.round(x * 100)}%`;

export const machine: Scene = {
  alt: 'A machine seen from above. Words enter on the left, become numbers, and pass through a row of tall plates. One layer pulls apart to show words reading each other and then being worked on one by one. A new word comes out on the right.',
  camera: { yaw: 27, pitch: 27 },
  pad: [18, 34, 26, 14],
  shape: [0.52, 0.8],
  steps: ['Text', 'Tokens', 'Numbers', 'Vectors', 'Attention', 'Feed-forward', 'More layers', 'Scores', 'Pick', 'Again'],
  build({ step }) {
    const solids: Solid[] = [];
    const [TOKENS, NUMBERS, VECTORS, ATTEND, THINK, STACK, SCORES, PICK, AGAIN] = range(10).slice(1);
    const z = (i: number) => (i - 1) * 1.35;
    const open = step === ATTEND || step === THINK;
    const again = step === AGAIN;

    // The model. A layer is one plate that all the words share, then one block for each word on its own.
    range(4).forEach((layer) => {
      const x = -0.55 + layer * 1.05 + (open && layer > 0 ? 6.2 : 0);
      const busy = step === STACK || again;
      solids.push(box(`attn${layer}`, [x, 0, 0], [0.2, 2, 4], busy || (step === ATTEND && layer === 0) ? 'pen' : 'weight'));
      range(3).forEach((i) => {
        const at = x + 0.4 + (open && layer === 0 ? 3.05 : 0);
        solids.push(box(`mlp${layer}${i}`, [at, 0, z(i)], [0.34, 1.35, 1.1], busy || (step === THINK && layer === 0) ? 'pen' : 'weight'));
        if (step >= STACK || (open && layer === 0)) solids.push(box(`kv${layer}${i}`, [x, 2, z(i)], [0.2, 0.3, 0.8], 'mark', { from: [x, 1.2, z(i)] }));
      });
    });
    if (!step || again) solids.push(label('model', [1.2, 0, 2], 'the model’s layers', { tone: 'soft', dy: 20 }));

    // the words
    if (step === 0) solids.push(box('text', [-3.6, 0, 0], [2.6, 0.4, 0.95], 'paper', { top: 'The sky is', size: 0.42 }));
    else
      WORDS.forEach((word, i) => {
        const at = step <= NUMBERS || again ? -3.6 : -4.9;
        const numbered = step === NUMBERS || step === VECTORS;
        solids.push(box(`tok${i}`, [at, 0, z(i)], [1.3, 0.4, 0.95], step === NUMBERS ? 'pen' : 'paper', { top: numbered ? String(IDS[i]) : word, size: 0.46, from: [-3.6, 0, 0] }));
        if (step < VECTORS || step > STACK) return;
        const start = step === THINK ? 0.15 : step === STACK ? 3.85 : -3.8;
        SHAPES[i].forEach((h, k) => {
          const x = start + k * 0.46;
          const tall = h * 0.75;
          solids.push(box(`v${i}${k}`, [x, 0, z(i)], [0.38, tall, 0.55], step === VECTORS || (step === ATTEND && i === 2) ? 'pen' : 'paper', { from: [-4.9, 0, z(i)] }));
          // what "is" took from "sky" sits on top of what it already had
          if (i === 2 && (step === THINK || step === STACK)) solids.push(box(`add${k}`, [x, tall, z(i)], [0.38, SHAPES[1][k] * HEAD[1] * 0.7, 0.55], 'mark', { from: [x, 1, z(1)] }));
        });
        if (step === THINK) solids.push(label(`lane${i}`, [3.15, 0.2, z(i)], word, { anchor: 'start', dx: 10, dy: 2, tone: 'soft' }));
      });
    if (step === ATTEND) {
      [1, 0].forEach((i) => {
        const at = i === 1 ? -2.2 : -3.4;
        const rise = i === 1 ? 0.85 : 1.3;
        solids.push(arc(`look${i}`, [at, 0.75, z(i)], [at, 0.6, z(2)], rise, 'mark', { arrow: true, weight: 1.2 + HEAD[i] * 7 }));
        solids.push(label(`share${i}`, [at, 0.7 + rise, i === 1 ? 0.68 : 0], pct(HEAD[i]), { dy: -15, bold: i === 1 }));
      });
    }
    if (step === STACK)
      EARLY.forEach(({ word }, i) => solids.push(label(`early${i}`, [-0.35 + i * 1.05, 2.3, -1.6], `“${word}”`, { dy: i % 2 ? -34 : -16, bold: i === 3, tone: i === 3 ? 'pen' : 'ink' })));

    // out comes a score for every token, and one of them wins
    if (step === SCORES || step === PICK)
      NEXT.forEach(([token, p], i) => {
        const won = step === PICK && token === ' blue';
        solids.push(box(`next${i}`, [4.9, 0, (i - 1.5) * 1.05], [0.7, p * 12, 0.7], won ? 'pen' : 'paper', { from: [4.9, 0, z(2)] }));
        solids.push(label(`nextl${i}`, [5.3, 0.1, (i - 1.5) * 1.05], `${token.trim()} ${pct(p)}`, { anchor: 'start', dx: 8, bold: won, tone: won ? 'pen' : 'ink' }));
      });
    if (again) {
      solids.push(box('new', [-3.6, 0, z(3)], [1.3, 0.4, 0.95], 'pen', { top: 'blue', size: 0.46, from: [4.9, 1, -0.5] }));
      solids.push(arc('back', [4.4, 0.4, 0.4], [-2.8, 0.45, z(3)], 1.9, 'ink', { arrow: true, weight: 1.5, dash: true }));
    }

    const focus: Record<number, Focus> = {
      [TOKENS]: [[-5, 0, -2], [0.4, 1.4, 2]],
      [NUMBERS]: [[-5, 0, -2], [0.4, 1.4, 2]],
      [VECTORS]: [[-5.6, 0, -2], [0, 1.4, 2]],
      [ATTEND]: [[-5.4, 0, -1.9], [-0.2, 2, 1.9]],
      [THINK]: [[-0.7, 0, -1.9], [3.7, 1.9, 1.9]],
      [STACK]: [[-0.9, 0, -2], [5.8, 2.6, 2]],
      [SCORES]: [[1.4, 0, -2], [6.2, 2, 2]],
      [PICK]: [[1.4, 0, -2], [6.2, 2, 2]],
    };
    const say = [
      'You press enter. All the machine has is a line of text, and a model cannot do arithmetic on text.',
      'A tokenizer cuts the text into pieces, called tokens. Every piece comes from one fixed list.',
      'Each piece is swapped for its place in that list. “sky” is number 6,766 in GPT-2’s list. Now there are only numbers.',
      'Each number is looked up in a table and becomes a long row of numbers, a vector. The rest of the model only ever sees these.',
      `Now a layer opens up. First comes attention, where words read each other. “is” has to find out what it is about, so it looks back. In one part of GPT-2, ${pct(HEAD[1])} of its attention lands on “sky”.`,
      'What “is” took from “sky” is added to its own vector (yellow). Then comes the feed-forward part. Here no word sees another. Each one goes through alone, and picks up something the model learned in training.',
      `Attention, then feed-forward, twelve times over in GPT-2. Ask it for its best guess along the way: after layer 3 it is “${EARLY[0].word}”, after layer 9 it is “${EARLY[2].word}”, and after layer 11 it is “${EARLY[3].word}”.`,
      'At the end, the last word’s vector is turned into a score for every token in the list, all 50,257 of them. These are the four highest.',
      'One token is picked, with some luck in it, so the highest score does not always win. This time it is “blue”. This is the only moment a word gets chosen.',
      'The new word joins the line and the machine runs again. The yellow blocks on top are notes that attention kept, so the old words do not have to be worked out a second time.',
    ][step];
    return { solids, say, focus: focus[step] };
  },
};

// ---------- learning a vocabulary by gluing pairs ----------

const CORPUS: [string, number][] = [
  ['low', 6],
  ['slow', 5],
  ['lower', 4],
  ['glow', 3],
  ['slower', 2],
];

export interface Merge {
  pair: [string, string];
  times: number;
  words: string[][];
}

/** Byte-pair encoding on the tiny corpus: at each round, glue the pair of neighbours seen most often. */
export function learnMerges(corpus = CORPUS, rounds = 5): Merge[] {
  let words = corpus.map(([word]) => [...word]);
  const out: Merge[] = [];
  for (let r = 0; r < rounds; r++) {
    const seen = new Map<string, number>();
    words.forEach((pieces, w) => {
      for (let i = 1; i < pieces.length; i++) {
        const key = `${pieces[i - 1]}\u0000${pieces[i]}`;
        seen.set(key, (seen.get(key) ?? 0) + corpus[w][1]);
      }
    });
    let best = '';
    for (const [key, times] of seen) if (!best || times > seen.get(best)!) best = key;
    if (!best) break;
    const pair = best.split('\u0000') as [string, string];
    words = words.map((pieces) => {
      const next: string[] = [];
      for (let i = 0; i < pieces.length; i++) {
        if (pieces[i] === pair[0] && pieces[i + 1] === pair[1]) {
          next.push(pair[0] + pair[1]);
          i++;
        } else next.push(pieces[i]);
      }
      return next;
    });
    out.push({ pair, times: seen.get(best)!, words });
  }
  return out;
}

const MERGES = learnMerges();
const LETTERS = new Set(CORPUS.flatMap(([word]) => [...word])).size;

export const merge: Scene = {
  alt: 'Five words built from letter blocks. At each step the pair of neighbouring blocks seen most often is glued into one longer block.',
  camera: { yaw: 22, pitch: 34 },
  pad: [14, 12, 14, 12],
  shape: [0.5, 0.78],
  steps: ['Letters', ...MERGES.map((m) => m.pair.join(' + '))],
  build({ step }) {
    const words = step === 0 ? CORPUS.map(([word]) => [...word]) : MERGES[step - 1].words;
    const made = step === 0 ? '' : MERGES[step - 1].pair.join('');
    const solids: Solid[] = [];
    let pieces = 0;
    words.forEach((list, w) => {
      const z = (w - 2) * 1.2;
      const [, times] = CORPUS[w];
      pieces += list.length * times;
      solids.push(label(`n${w}`, [-3.5, 0.25, z], `${times}×`, { anchor: 'end', tone: 'soft' }));
      let at = 0;
      for (const piece of list) {
        const width = piece.length * 1.12 - 0.12;
        solids.push(box(`${w}-${at}`, [-3 + at * 1.12 + width / 2, 0, z], [width, 0.55, 0.8], piece === made ? 'pen' : piece.length > 1 ? 'mark' : 'paper', { top: piece, size: 0.5 }));
        at += piece.length;
      }
    });
    const start = CORPUS.reduce((sum, [word, times]) => sum + word.length * times, 0);
    const now = step === 0 ? undefined : MERGES[step - 1];
    return {
      solids,
      say: !now
        ? 'Twenty words of text, five of them different. Every letter is its own block to begin with.'
        : `“${now.pair[0]}” followed by “${now.pair[1]}” turns up ${now.times} times, more than any other pair. So “${made}” becomes a block of its own.`,
      facts: [
        ['Blocks needed to write the text', `${pieces} (began at ${start})`],
        ['Blocks in the vocabulary', String(LETTERS + step)],
      ],
    };
  },
};

// ---------- the same sentence cut three ways ----------

const CUTS = [
  { name: 'Characters', parts: [...'The Eiffel Tower is located in the city of'], vocab: 'about 256 bytes', tone: 'hl2' as Tone },
  { name: 'Tokens', parts: ['The', ' E', 'iff', 'el', ' Tower', ' is', ' located', ' in', ' the', ' city', ' of'], vocab: '50,257 pieces', tone: 'mark' as Tone },
  { name: 'Words', parts: ['The', ' Eiffel', ' Tower', ' is', ' located', ' in', ' the', ' city', ' of'], vocab: 'no limit', tone: 'hl1' as Tone },
];

export const cuts: Scene = {
  alt: 'One sentence cut into 42 characters, 11 tokens and 9 words, laid out as three rows of blocks.',
  camera: { yaw: 16, pitch: 32 },
  pad: [16, 12, 22, 12],
  shape: [0.4, 0.66],
  steps: CUTS.map((c) => c.name),
  build({ step }) {
    const solids: Solid[] = [];
    CUTS.forEach((cut, row) => {
      const z = (row - 1) * 1.55;
      const on = row === step;
      const unit = 11 / 42;
      let at = -5.5;
      cut.parts.forEach((part, i) => {
        const width = part.length * unit;
        solids.push(box(`${row}-${i}`, [at + width / 2, 0, z], [width - 0.05, on ? 0.95 : 0.3, 0.75], on ? cut.tone : 'paper', { front: on ? part.trim() : undefined, size: 0.42 }));
        at += width;
      });
    });
    const cut = CUTS[step];
    return {
      solids,
      say: [
        'Cut by character and nothing is ever unknown. But there are four times as many blocks, and the model does a full round of work for each one it writes.',
        'Tokens sit in between. Common words get one block, and a rare name like Eiffel is built from three smaller ones.',
        'Cut by word and the row is short. But the list of words never ends, and a new name has no block at all.',
      ][step],
      facts: [
        ['Blocks for this sentence', String(cut.parts.length)],
        ['Size of the list', cut.vocab],
      ],
    };
  },
};

// ---------- the embedding table as a cabinet ----------

const ROWS = 9;
const PICK = 5;
const VALUES = [0.4, -0.7, 0.9, 0.2, -0.35, 0.65, -0.5, 0.8];

export const lookup: Scene = {
  alt: 'A tall cabinet of thin drawers, one for each token. The drawer for the word sky slides out, and the numbers inside stand up as bars.',
  camera: { yaw: 30, pitch: 26 },
  pad: [16, 12, 24, 12],
  shape: [0.52, 0.8],
  steps: ['Id', 'Drawer', 'Vector'],
  build({ step }) {
    const solids: Solid[] = [];
    range(ROWS).forEach((r) => {
      const on = r === PICK;
      const y = r * 0.36;
      const out = on && step >= 1;
      if (on && step === 2) return;
      solids.push(
        box(`row${r}`, [-2.1, y, out ? 1.5 : -0.5], [3.6, 0.3, 1.5], on ? 'pen' : 'weight', {
          front: on ? 'row 6,766' : r === 0 ? 'row 0' : r === ROWS - 1 ? 'row 50,256' : undefined,
          size: 0.24,
        }),
      );
    });
    solids.push(box('tok', [2.2, 0, step === 0 ? 0.6 : 1.7], [1.4, 0.55, 0.9], 'paper', { front: 'sky', top: '6766', size: 0.42 }));
    if (step === 0) solids.push(arc('ask', [1.5, 0.5, 0.6], [-0.6, PICK * 0.36 + 0.15, 0.32], 0.7, 'ink', { arrow: true, weight: 1.5 }));
    if (step === 2)
      VALUES.forEach((v, k) =>
        solids.push(box(`v${k}`, [0.1 + k * 0.56, 0, -0.4], [0.46, 0.25 + Math.abs(v) * 2, 0.7], v < 0 ? 'warn' : 'pen', { from: [-2.1, PICK * 0.36, 1.5] })),
      );
    if (step === 2) solids.push(label('many', [4.6, 0.3, -0.4], '… 768', { anchor: 'start', dx: 4, tone: 'soft' }));
    return {
      solids,
      say: [
        'The token “ sky” is number 6,766 in GPT-2’s list. On its own that number says nothing about the sky. It is a row number.',
        'The embedding table has one row for each token, 50,257 in all. Looking a word up means pulling out one row. No calculation happens.',
        'The row is a list of 768 numbers, some positive (blue) and some negative (red). Training chose them. From here on, this is what “sky” is.',
      ][step],
    };
  },
};

// ---------- real GPT-2 word vectors, flattened to three dimensions ----------

const PTS = space3d.points;
const GROUPS = [...new Set(PTS.map((p) => p.cat))];
const place = (p: number[]): [number, number, number] => [p[0] * 4.2, 1.9 + p[1] * 1.5, p[2] * 2.7];
const START = PTS.findIndex((p) => p.t === ' Paris');

const word = (t: string) => PTS.findIndex((p) => p.t === ` ${t}`);

export const space = guided({
  alt: 'Fifty words as balls floating in a room. Words of the same kind, such as days or cities, float close together.',
  camera: { yaw: 24, pitch: 18 },
  pad: [20, 26, 16, 26],
  shape: [0.62, 0.95],
  controls: [{ id: 'word', label: 'Word', value: START, options: PTS.map((p) => p.t.trim()) }],
  tour: [
    { name: 'A city', set: { word: START } },
    { name: 'Its country', set: { word: word('France') }, say: 'Move to “France”. It floats close to the cities, but its two nearest neighbours are Germany and Italy. The model was never told that a country is a different kind of thing.' },
    { name: 'A day', set: { word: word('Monday') }, say: 'The days sit in a tight bunch of their own. You can swap one for another in almost any sentence, and that is exactly what pulled them together.' },
    { name: 'A colour', set: { word: word('blue') }, say: 'Here is “blue”, among the other colours. Notice what is not here: the sky. This table knows what kind of word “blue” is, and not when to say it. That takes the rest of the model.' },
    { name: 'A trap', set: { word: word('Python') }, say: '“Python” sits with the programming languages, far from the animals. One drawer has to serve for the snake too. On the web, where GPT-2 learned, the language wins.' },
  ],
  build(state) {
    const at = state.word ?? START;
    const word = PTS[at];
    const near = new Map(word.near as [number, number][]);
    const solids: Solid[] = [];
    PTS.forEach((p, i) => {
      const [x, y, z] = place(p.p);
      const tone: Tone = i === at ? 'pen' : near.has(i) ? 'mark' : 'paper';
      solids.push(ball(`b${i}`, [x, y, z], i === at ? 0.19 : near.has(i) ? 0.16 : 0.11, tone));
      if (i === at) {
        solids.push(line('stem', [[x, 0, z], [x, y, z]], 'soft', { dash: true, weight: 1 }));
        solids.push(label('me', [x, y, z], p.t.trim(), { bold: true, tone: 'pen', dy: -17 }));
      }
    });
    const [x0, y0, z0] = place(word.p);
    for (const [i] of near) solids.push(line(`to${i}`, [place(word.p), place(PTS[i].p)], 'mark', { weight: 2 }));
    GROUPS.filter((g) => g !== word.cat).forEach((g) => {
      const inside = PTS.filter((p) => p.cat === g).map((p) => place(p.p));
      const mid = [0, 1, 2].map((k) => inside.reduce((sum, p) => sum + p[k], 0) / inside.length);
      const under = g === 'animals' || g === 'code'; // these two sit just below another group
      const edge = (under ? Math.min : Math.max)(...inside.map((p) => p[1]));
      // "numbers" goes beside its group, because "animals" is right above it
      const beside = inside.reduce((a, b) => (b[0] > a[0] ? b : a));
      const at: [number, number, number] = g === 'numbers' ? beside : [mid[0], edge, mid[2]];
      const across = (p: number[]) => p[0] * 0.91 - p[2] * 0.41; // left to right on screen, at the first camera angle
      if (Math.abs(across(at) - across([x0, y0, z0])) < 2 && Math.abs(at[1] - y0) < 1.5) return; // the chosen word needs the room
      solids.push(label(`g-${g}`, at, g, g === 'numbers' ? { tone: 'soft', anchor: 'start', dx: 9, dy: 4 } : { tone: 'soft', dy: under ? 18 : -16 }));
    });
    const list = [...near].map(([i, s]) => `“${PTS[i].t.trim()}” (${s.toFixed(2)})`);
    return {
      solids,
      say: `The three nearest to “${word.t.trim()}” are ${list[0]}, ${list[1]} and ${list[2]}. A score of 1 would mean pointing in exactly the same direction. Nobody told the model any of this.`,
      facts: [
        ['Numbers in each real vector', n0(space3d.dims)],
        ['Words in the full table', n0(space3d.vocab)],
      ],
    };
  },
});

