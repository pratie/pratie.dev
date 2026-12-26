/** Scenes about machines: every kind of device, and one server made faster a step at a time. */
import { box, label, line, type Solid } from '../solid';
import { cacheGb } from './memory';
import { guided, n0, n1, range, type Scene } from './types';

// ---------- zooming out from a hobby board to a wafer ----------

interface Device {
  id: string;
  name: string;
  gb: number;
  /** gigabytes a second between the memory and the processor */
  speed: number;
}
/** Memory size and speed from the makers' own pages; the phone is the middle of a published range. */
export const DEVICES: Record<string, Device> = {
  pi: { id: 'pi', name: 'Raspberry Pi 5', gb: 16, speed: 17 },
  phone: { id: 'phone', name: 'Phone', gb: 12, speed: 70 },
  m5: { id: 'm5', name: 'M5 laptop', gb: 32, speed: 153 },
  spark: { id: 'spark', name: 'DGX Spark', gb: 128, speed: 273 },
  max: { id: 'max', name: 'M5 Max', gb: 128, speed: 614 },
  rtx: { id: 'rtx', name: 'RTX 5090', gb: 32, speed: 1792 },
  h100: { id: 'h100', name: 'H100', gb: 80, speed: 3350 },
  tpu: { id: 'tpu', name: 'Ironwood', gb: 192, speed: 7370 },
  rubin: { id: 'rubin', name: 'Rubin', gb: 288, speed: 19200 },
  lpu: { id: 'lpu', name: 'Groq 3 LPU', gb: 0.5, speed: 150000 },
  wse: { id: 'wse', name: 'Cerebras', gb: 44, speed: 21000000 },
};
const ZOOMS = [
  { name: 'Pocket', who: ['pi', 'phone', 'm5'], say: 'Start small. A hobby board, a phone and a thin laptop can all run a language model today. The laptop’s memory is about nine times as fast as the board’s.' },
  { name: 'Desk', who: ['m5', 'spark', 'max', 'rtx'], say: 'Zoom out. The laptop from the last picture is now the short one. Look at the two in the middle: a lot of room, and modest speed. The gaming card is the reverse.' },
  { name: 'Data centre', who: ['rtx', 'h100', 'tpu', 'rubin'], say: 'Zoom out again, and the gaming card is the short one. These chips have their memory stacked right beside the processor, joined by thousands of tiny wires.' },
  { name: 'All on the chip', who: ['rubin', 'lpu', 'wse'], say: 'One last time. These two keep the weights in memory that is part of the processor itself. The speed goes off the chart, and the room nearly disappears. One LPU holds half a gigabyte.' },
];

export const ceiling = (d: Device, gb: number) => d.speed / gb;
const pace = (x: number) => (x >= 10 ? n0(Number(x.toPrecision(3))) : n1(x));
const rate = (s: number) => (s >= 1000 ? `${s < 100000 ? n1(s / 1000) : n0(s / 1000)} TB/s` : `${n0(s)} GB/s`);

export const devices: Scene = {
  alt: 'Towers showing how fast each device can read its memory. Each step zooms out, so the tallest tower of one picture is the shortest of the next.',
  camera: { yaw: 22, pitch: 20 },
  pad: [40, 40, 30, 30],
  shape: [0.6, 0.95],
  steps: ZOOMS.map((z) => z.name),
  controls: [{ id: 'size', label: 'Size of the model', value: 4, min: 1, max: 70, unit: 'GB' }],
  build({ step, size = 4 }) {
    const zoom = ZOOMS[step];
    const list = zoom.who.map((id) => DEVICES[id]);
    const top = Math.max(...list.map((d) => d.speed));
    const solids: Solid[] = [];
    const gap = 9 / (list.length - 1);
    list.forEach((d, i) => {
      const x = -4.5 + i * gap;
      const h = Math.max(0.05, (d.speed / top) * 4.2);
      const fits = d.gb >= size;
      solids.push(box(d.id, [x, 0, 0], [1.5, h, 1.5], fits ? (i === 0 && step > 0 ? 'hl3' : 'pen') : 'warn', { from: step ? [12, 0, 0] : undefined }));
      solids.push(label(`s${d.id}`, [x, h, 0], rate(d.speed), { dy: -22, bold: true }));
      solids.push(label(`n${d.id}`, [x, 0, 0.75], d.name, { dy: 18, tone: 'soft' }));
    });
    return {
      solids,
      say: zoom.say,
      facts: list.map((d): [string, string] => {
        const chips = Math.ceil(size / d.gb);
        return [d.name, d.gb >= size ? `at most ${pace(ceiling(d, size))} tokens a second` : d.gb < 1 ? `needs ${n0(chips)} of them` : `does not fit in ${n0(d.gb)} GB`];
      }),
    };
  },
};

// ---------- reading and writing on real devices ----------

/** Gemma 4 E2B, tokens a second for reading a prompt and for writing. Measured and published by Google.
 *  Pi 5 and Jetson Orin Nano on the CPU; iPhone 17 Pro, Galaxy S26 Ultra, M4 Max MacBook and RTX 4090 on the GPU. */
export const EDGE = [
  { name: 'Pi 5', read: 133, write: 7.6 },
  { name: 'Jetson', read: 109, write: 12.2 },
  { name: 'iPhone', read: 2878, write: 56.5 },
  { name: 'Galaxy', read: 3808, write: 52.1 },
  { name: 'MacBook', read: 7835, write: 160.2 },
  { name: 'RTX 4090', read: 11234, write: 143.4 },
];

export const edge = guided({
  alt: 'Six devices, each with a rod for the time it takes. The blue part is reading the prompt and the yellow part is writing the answer.',
  camera: { yaw: 20, pitch: 42 },
  pad: [14, 104, 24, 14],
  shape: [0.58, 1],
  extremes: [{ prompt: 1000, answer: 250 }],
  controls: [
    { id: 'prompt', label: 'Words to read', value: 1000, min: 100, max: 8000, step: 100, unit: 'tokens' },
    { id: 'answer', label: 'Words to write', value: 250, min: 10, max: 500, step: 10, unit: 'tokens' },
  ],
  tour: [
    { name: 'A normal question', set: { prompt: 1000, answer: 250 } },
    { name: 'A long document', set: { prompt: 8000, answer: 10 }, say: 'Give it 8,000 tokens to read and ask for a one-line answer. Now everything is blue. Reading is arithmetic, and the RTX 4090 has the most of it, so it wins.' },
    { name: 'A long story', set: { prompt: 100, answer: 500 }, say: 'Turn it around: a short question and a long answer. Everything is yellow. Writing depends on memory, and for this small model the MacBook is quicker than the 4090.' },
  ],
  build({ prompt = 1000, answer = 250 }) {
    const rows = EDGE.map((d) => ({ ...d, r: prompt / d.read, w: answer / d.write }));
    const longest = Math.max(...rows.map((d) => d.r + d.w));
    const solids: Solid[] = [];
    rows.forEach((d, i) => {
      const z = (2.5 - i) * 1.5; // the slowest in front, so its long rod hides nothing
      const [a, b] = [Math.max(0.03, (d.r / longest) * 9), Math.max(0.03, (d.w / longest) * 9)];
      solids.push(box(`r${i}`, [-4.5 + a / 2, 0, z], [a, 0.42, 0.62], 'pen'), box(`w${i}`, [-4.5 + a + b / 2, 0, z], [b, 0.42, 0.62], 'mark'));
      solids.push(label(`n${i}`, [-4.5 + a + b, 0.3, z], `${d.name}, ${d.r + d.w < 9.95 ? n1(d.r + d.w) : n0(d.r + d.w)} s`, { anchor: 'start', dx: 8, dy: 4, tone: 'soft' }));
    });
    const pi = rows[0];
    const [mac, rtx] = [rows[4], rows[5]];
    const share = Math.round((pi.r / (pi.r + pi.w)) * 100);
    return {
      solids,
      say: `The Raspberry Pi spends ${share}% of its time reading (blue) and the rest writing (yellow). ${
        mac.r + mac.w < rtx.r + rtx.w
          ? 'The MacBook finishes before the RTX 4090: it reads slower, but it writes faster, and here the writing decides.'
          : 'The RTX 4090 finishes before the MacBook, because there is so much to read, and reading is where it is strongest.'
      }`,
    };
  },
});

// ---------- one server, made faster a step at a time ----------

const H100 = { gb: 80, speed: 3350 };
const WORKING = 4;
const each = cacheGb(1, 8);

/** The most tokens a second that the memory of one H100 allows for Llama 3 70B with 8K-token chats. */
export function limit(bits: number, users: number, cacheBits: number, perPass = 1) {
  const weights = (70 * bits) / 8;
  const chats = (each * users * cacheBits) / 16;
  const read = weights + chats;
  return { read, fits: read + WORKING <= H100.gb, total: (users * perPass * H100.speed) / read, one: (perPass * H100.speed) / read };
}
const most = Math.floor((H100.gb - WORKING - 35) / (each / 2));
const CLIMB = [
  { name: 'As published', at: limit(16, 1, 16), say: 'Llama 3 70B at 16 bits is 140 GB. The card has 80. Speed: zero.' },
  { name: '8-bit weights', at: limit(8, 1, 16), say: 'Half the bits, and it fits. For every token the chip still has to read all 70 GB of weights, so one person can get 46 tokens a second at the very best.' },
  { name: '4-bit weights', at: limit(4, 1, 16), say: 'Half again. Half as much to read means nearly twice the speed. Quantization buys room and speed with the same coin.' },
  { name: '8 people', at: limit(4, 8, 16), say: 'Now let eight people share each pass. The weights are read once and used eight times. Each person gets a bit less, and the server does five times as much.' },
  { name: '8-bit cache', at: limit(4, 8, 8), say: 'The biggest thing left to read is the pile of eight conversations. Store those in 8 bits too.' },
  { name: 'Fill the card', at: limit(4, most, 8), say: `The smaller cache also left room. Now ${most} people fit. Notice the price: each of them gets ${n0(limit(4, most, 8).one)} tokens a second at best, where the eight got ${n0(limit(4, 8, 8).one)}.` },
];

export const step: Scene = {
  alt: 'A staircase of towers. Each optimization adds a taller one, from zero for the published model to over a thousand tokens a second.',
  camera: { yaw: 22, pitch: 22 },
  pad: [34, 24, 28, 20],
  shape: [0.56, 0.9],
  steps: CLIMB.map((c) => c.name),
  build({ step: now }) {
    const solids: Solid[] = [];
    const top = CLIMB[CLIMB.length - 1].at.total;
    CLIMB.forEach((c, i) => {
      const x = (i - 2.5) * 1.9;
      const tok = c.at.fits ? c.at.total : 0;
      const h = Math.max(0.06, (tok / top) * 4.2);
      if (i > now) solids.push(box(`c${i}`, [x, 0, 0], [1.4, 0.06, 1.4], 'ghost'));
      else {
        solids.push(box(`c${i}`, [x, 0, 0], [1.4, h, 1.4], i === 0 ? 'warn' : i === now ? 'pen' : 'paper'));
        solids.push(label(`l${i}`, [x, h, 0], i === 0 ? 'no room' : n0(tok), { dy: -22, bold: i === now, tone: i === 0 ? 'warn' : 'ink' }));
      }
    });
    range(CLIMB.length - 1).forEach((i) => solids.push(line(`t${i}`, [[(i - 2.5) * 1.9 + 0.75, 0.01, 0.9], [(i - 1.5) * 1.9 - 0.75, 0.01, 0.9]], 'soft', { arrow: true, weight: 1 })));
    const c = CLIMB[now].at;
    return {
      solids,
      say: CLIMB[now].say,
      facts: [
        ['Read from memory in each pass', `${n0(c.read)} GB`],
        ['Everyone together', c.fits ? `up to ${n0(c.total)} tokens a second` : 'nothing'],
        ['Each person', c.fits ? `up to ${n0(c.one)} tokens a second` : 'nothing'],
      ],
    };
  },
};
