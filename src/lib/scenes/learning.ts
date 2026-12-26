/** Scenes about training: one round of it, and what attention and feed-forward each learn. All from scripts/tiny_model.py. */
import { arc, box, line, type Solid, type Tone } from '../solid';
import tiny from '../../data/tiny.json';
import { range, type Scene } from './types';

const SENTENCE = tiny.words; // one it never sees in training
const LESSON = tiny.lesson; // one it is trained on
type Kind = keyof typeof tiny.kinds;
const history = (kind: Kind) => tiny.kinds[kind].history;

// ---------- one round of training ----------

export const training: Scene = {
  alt: 'Eight words in a row, with an attention plate and eight feed-forward blocks above them. Guesses rise to the top all at once, are compared with the real next words, and red lines run back down through the plates.',
  camera: { yaw: 18, pitch: 18 },
  pad: [18, 14, 18, 14],
  shape: [0.5, 0.78],
  steps: ['The text', 'Guess', 'Compare', 'Blame', 'Nudge', 'After 500 rounds'],
  build({ step }) {
    const [TEXT, GUESS, COMPARE, BLAME, NUDGE, LATER] = range(6);
    const solids: Solid[] = [];
    const x = (i: number) => (i - 3.5) * 1.3;
    const each = history('whole')[step === LATER ? 5 : 1].each;
    LESSON.forEach((w, i) => {
      if (i === 8 && step !== TEXT) return;
      solids.push(box(`w${i}`, [x(i) - (step === TEXT ? 0.65 : 0), 0, 1.5], [1.14, 0.42, 0.7], 'paper', { front: w, size: 0.36 }));
    });
    const plates: Tone = step === NUDGE ? 'pen' : 'weight';
    solids.push(box('attn', [0, 0.1, 0], [10.4, 0.42, 1], plates, { front: step === TEXT ? 'attention' : undefined, size: 0.3 }));
    range(8).forEach((i) => solids.push(box(`ffn${i}`, [x(i), 0.95, 0], [1.05, 0.42, 1], plates)));
    if (step === GUESS) range(8).forEach((i) => solids.push(line(`up${i}`, [[x(i), 0.55, 0.62], [x(i), 0.93, 0.62]], 'pen', { arrow: true, weight: 1.6 })));
    if (step !== TEXT)
      range(8).forEach((i) => {
        const p = each[i];
        const tall = 1.25;
        if (step !== NUDGE) {
          solids.push(box(`p${i}`, [x(i), 1.75, 0], [0.8, Math.max(0.03, p * tall), 0.7], 'pen', { from: [x(i), 1, 0] }));
          if (step >= COMPARE && p < 0.98) solids.push(box(`miss${i}`, [x(i), 1.75 + p * tall, 0], [0.8, (1 - p) * tall, 0.7], 'warn'));
          if (step >= COMPARE) solids.push(box(`next${i}`, [x(i), 1.75 + tall, 0], [1.14, 0.36, 0.7], 'mark', { front: LESSON[i + 1], size: 0.32 }));
        }
        if (step === BLAME && p < 0.9) solids.push(line(`back${i}`, [[x(i), 1.75, 0.75], [x(i), 0.95, 0.75], [x(i), 0.12, 0.75]], 'warn', { arrow: true, weight: 1 + (1 - p) * 5 }));
      });
    if (step === BLAME)
      // through attention, a mistake also reaches the words that were read
      [3, 4].forEach((i) => solids.push(arc(`also${i}`, [x(7), 0.2, 0.8], [x(i), 0.45, 1.5], 0.35, 'warn', { arrow: true, weight: 1.8 })));
    return {
      solids,
      say: [
        'Training starts with text that somebody already wrote. So for every word the right next word is known, and nobody has to mark anything by hand.',
        'The words go up through the same two parts, and at each place the model bets on what comes next. All eight bets are made at once, because the words are all there already. Blue is how much it bet on the right word.',
        'Now uncover the real next words (yellow). Everything it did not bet on them is a mistake (red). “was” was easy. “soup” and “happy” were not.',
        'Each mistake is traced backwards. How much did this block add to it? And through attention, how much did the words it read? Every weight in the model gets its share of the blame.',
        'Then every weight moves a tiny bit, in the direction that would have made the mistakes smaller. This is the only moment when the weights change. While a model answers you, they never do.',
        'The same sentence after 500 rounds. The mood at the end is now certain. “soup”, “not” and “bad” stay partly red, and they always will. Nobody could know them in advance.',
      ][step],
    };
  },
};

// ---------- what each part learns ----------

const KINDS: { id: Kind; name: string; say: string[] }[] = [
  {
    id: 'whole',
    name: 'Attention and feed-forward',
    say: [
      'Before training. The weights are random numbers. “feel” looks at all the words equally, and the guess at the end means nothing.',
      'After 30 rounds it knows the order of things: after “feel” comes “happy” or “sad”. But which one? It bets half on each. That is a coin toss.',
      'More than a hundred rounds later it is still tossing coins. From the outside it looks stuck.',
      'Then something catches. “feel” starts to look at the two words that matter, and some of the moods come out right.',
      'Twenty rounds later it gets every sentence right, including the ones it was never shown. Attention finds the two words. Feed-forward works out what they mean together.',
      'And it stays that way. “not” and “bad” are each a bad sign. Together they are a good one, and the model knows it.',
    ],
  },
  {
    id: 'attention only',
    name: 'Attention only',
    say: [
      'The same start, without the feed-forward part. Words can look at each other, and that is all they can do.',
      'It learns the order of the words too, and a bit more slowly.',
      'It can see “not” and it can see “bad”. But what it collects is only added up, and here adding up is not enough.',
      '“not” would have to mean one thing next to “good” and the opposite next to “bad”.',
      'It is still tossing a coin.',
      'It never got there, and neither did the other five runs. It can fetch the words. It has no place to work out what the two mean together.',
    ],
  },
  {
    id: 'feed-forward only',
    name: 'Feed-forward only',
    say: [
      'The same start, without attention. Now every word is alone in its lane, and “feel” cannot see any other word.',
      'It learns that “feel” is followed by a mood. That needs no other word, so feed-forward can do it alone.',
      'But the answer is in two words that it cannot see.',
      'No amount of training will help with that.',
      'It is still tossing a coin.',
      'It never got there either, in any of six runs. It has a place to think, and nothing to think about.',
    ],
  },
];

export const learn: Scene = {
  alt: 'Four sentences in four rows. Each word rises when the last word pays attention to it. On the right, two blocks show how much the model bets on happy and on sad.',
  camera: { yaw: 20, pitch: 38 },
  pad: [14, 14, 14, 14],
  shape: [0.54, 0.64],
  steps: tiny.marks.map((n) => (n ? `Round ${n}` : 'Start')),
  controls: [{ id: 'kind', label: 'What is in the model?', value: 0, options: KINDS.map((k) => k.name) }],
  build({ step, kind = 0 }) {
    const solids: Solid[] = [];
    const { id, say } = KINDS[kind];
    const now = history(id)[step];
    const blind = id === 'feed-forward only';
    now.rows.forEach((row, r) => {
      const z = (r - 1.5) * 1.3;
      const words = [...SENTENCE.slice(0, 3), row.how, row.what, ...SENTENCE.slice(5, 8)];
      words.forEach((w, c) => {
        const last = c === words.length - 1;
        const share = blind ? 0 : row.share[c];
        const tone: Tone = last ? 'pen' : blind ? 'ghost' : share > 0.2 ? 'mark' : 'paper';
        solids.push(box(`${r}-${c}`, [-5.1 + c * 1.02, 0, z], [0.94, 0.14 + share * 2.1, 0.92], tone, { top: w, size: 0.38 }));
      });
      (['happy', 'sad'] as const).forEach((mood, m) => {
        const p = row[mood];
        const sure = p > 0.65;
        solids.push(box(`${r}-${mood}`, [3.7 + m * 1.35, 0, z], [1.2, 0.14 + p * 1.5, 0.92], sure ? (mood === row.answer ? 'pen' : 'warn') : 'paper', { top: mood, size: 0.38 }));
      });
    });
    return {
      solids,
      say: say[step],
      facts: [
        ['Sentences it finishes correctly', `${now.seen + now.unseen} of ${tiny.all}${now.seen + now.unseen <= tiny.all / 2 + 1 ? ', no better than a coin' : ''}`],
        ['Of the ones it never saw in training', `${now.unseen} of ${tiny.unseen}`],
      ],
    };
  },
};
