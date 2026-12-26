// The map of the site: every idea, what it builds on, and where to read about it.
// The page at /map draws this. scripts/map-test.mjs fails if a page of the site is not on it.

export interface Idea {
  id: string;
  name: string;
  /** the idea in one sentence */
  line: string;
  /** ids of the ideas it builds on, each with a sentence that says how the two are connected */
  needs: Record<string, string>;
  /** pages about it: a note id or `lab/<lesson>`, with an #anchor where only a part of the page is meant */
  places: string[];
}

export interface Branch {
  title: string;
  ideas: Idea[];
}

export const BRANCHES: Branch[] = [
  {
    title: 'How it thinks',
    ideas: [
      {
        id: 'the-whole-machine',
        name: 'The whole machine',
        line: 'Words go in, one new word comes out, and then it starts again.',
        needs: {},
        places: ['inference-3d/the-whole-machine', 'lab/1', 'how-llms-work', 'inference-engineering/what-is-inference'],
      },
      {
        id: 'tokenization',
        name: 'Tokens',
        line: 'Text is cut into pieces, and each piece gets a number.',
        needs: { 'the-whole-machine': 'The machine only works with numbers, so the text has to become numbers first.' },
        places: ['inference-3d/tokenization', 'basics-playground#tokens', 'how-llms-work#tokens'],
      },
      {
        id: 'embeddings',
        name: 'Embeddings',
        line: 'Each piece becomes a long list of numbers that holds its meaning.',
        needs: { tokenization: 'The number of a token says which row of a big table to read. That row is its embedding.' },
        places: ['inference-3d/embeddings', 'basics-playground#embeddings', 'how-llms-work#embeddings'],
      },
      {
        id: 'attention',
        name: 'Attention',
        line: 'Words look back at each other and collect what they need.',
        needs: { embeddings: 'An embedding knows the word but not the sentence. Attention mixes the sentence in.' },
        places: ['inference-3d/attention', 'lab/attention', 'basics-playground#attention', 'gpt-from-scratch#attention'],
      },
      {
        id: 'feed-forward',
        name: 'Feed-forward',
        line: 'Each word works alone, and the model adds what it knows.',
        needs: { attention: 'Attention brings the right words together. Feed-forward does something with them.' },
        places: ['inference-3d/feed-forward', 'gpt-from-scratch#the-mlp'],
      },
      {
        id: 'training-and-inference',
        name: 'Training and use',
        line: 'The weights change during training, and never while it answers you.',
        needs: { 'feed-forward': 'Now that you know both halves of a layer, you can ask what each of them learns.' },
        places: ['inference-3d/training-and-inference', 'how-llms-work#training'],
      },
      {
        id: 'attention-is-all-you-need',
        name: 'The 2017 paper',
        line: 'Where the design comes from, and what has changed since then.',
        needs: { 'feed-forward': 'The paper put attention and feed-forward together into the layer you know.' },
        places: ['inference-3d/attention-is-all-you-need', 'gpt-from-scratch'],
      },
      {
        id: 'encoding-and-decoding',
        name: 'Reading and writing',
        line: 'A prompt is read all at once. An answer is written one token at a time.',
        needs: {
          'the-whole-machine': 'The machine adds one token on each trip. That is why writing is slower than reading.',
          'attention-is-all-you-need': 'The machine in the paper had one tower for reading and one for writing. The words come from there.',
        },
        places: ['inference-3d/encoding-and-decoding', 'lab/5', 'basics-playground#prefill-and-decode', 'inference-engineering/prefill-and-decode'],
      },
    ],
  },
  {
    title: 'How to make it fast',
    ideas: [
      {
        id: 'kv-cache',
        name: 'The KV cache',
        line: 'The notes attention makes are kept, so nothing is worked out twice.',
        needs: {
          attention: 'Attention makes a key and a value for every word. The cache keeps them.',
          'encoding-and-decoding': 'Writing goes one token at a time. Without a cache, every step would repeat all the earlier ones.',
        },
        places: ['inference-3d/kv-cache', 'lab/10', 'basics-playground#the-kv-cache', 'inference-engineering/kv-cache'],
      },
      {
        id: 'gpu-memory',
        name: 'GPU memory',
        line: 'The weights and everybody’s notes have to fit on the same card.',
        needs: { 'kv-cache': 'The cache grows with every person and every word, until the card is full.' },
        places: ['inference-3d/gpu-memory', 'inference-engineering/gpus#the-three-numbers'],
      },
      {
        id: 'quantization',
        name: 'Quantization',
        line: 'The same model, with fewer bits for each number.',
        needs: { 'gpu-memory': 'The weights take up most of the card. Smaller numbers make them lighter.' },
        places: ['inference-3d/quantization', 'lab/8', 'inference-engineering/quantization'],
      },
      {
        id: 'continuous-batching',
        name: 'Batching',
        line: 'Many people share each trip through the weights.',
        needs: {
          'encoding-and-decoding': 'Writing for one person leaves most of the chip idle. More people can use the same trip.',
          'gpu-memory': 'Every extra person brings their own notes, so memory decides how many can join.',
        },
        places: [
          'inference-3d/continuous-batching',
          'lab/13',
          'inference-engineering/prefill-and-decode#using-the-compute-that-sits-idle',
          'inference-engineering/software-stack#engines-where-most-of-the-work-happens-now',
        ],
      },
      {
        id: 'cheaper-attention',
        name: 'Cheaper attention',
        line: 'Keep fewer notes, or read fewer of them.',
        needs: {
          'kv-cache': 'The notes never stop growing, so newer models keep fewer or read fewer.',
          'continuous-batching': 'Smaller notes for each person means more people on the same card.',
        },
        places: ['inference-3d/cheaper-attention', 'gpt2-to-kimi-k3'],
      },
      {
        id: 'speculative-decoding',
        name: 'Guessing ahead',
        line: 'Guess a few words, then check all of them in one trip.',
        needs: { 'encoding-and-decoding': 'Checking words is a kind of reading, and reading is the fast part.' },
        places: ['inference-3d/speculative-decoding', 'lab/9', 'inference-engineering/speculative-decoding'],
      },
      {
        id: 'model-routing',
        name: 'Model routing',
        line: 'Easy questions go to a small model and hard ones to a big one.',
        needs: { 'the-whole-machine': 'Every token costs a trip through all the weights. A smaller model makes each trip shorter.' },
        places: ['inference-3d/model-routing', 'inference-engineering/know-your-workload#the-cheapest-speed-up-is-a-smaller-model'],
      },
    ],
  },
  {
    title: 'On real machines',
    ideas: [
      {
        id: 'every-device',
        name: 'Every device',
        line: 'Divide memory speed by model size, and you know how fast it can write at best.',
        needs: {
          'encoding-and-decoding': 'Writing waits for memory, so the speed of the memory sets the limit.',
          quantization: 'Fewer bits make a model small enough for a laptop or a phone.',
        },
        places: ['inference-3d/every-device', 'lab/6', 'inference-engineering/gpus'],
      },
      {
        id: 'inference-optimization',
        name: 'Putting it together',
        line: 'All the tricks on one GPU, in the order I would try them.',
        needs: {
          quantization: 'Lighter weights make every trip shorter.',
          'continuous-batching': 'Sharing each trip is the biggest win when many people are waiting.',
          'every-device': 'The division tells you how far away from the limit you still are.',
        },
        places: ['inference-3d/inference-optimization'],
      },
      {
        id: 'recap',
        name: 'The recap',
        line: 'Every idea in one picture, and nine questions to find out what stuck.',
        needs: { 'inference-optimization': 'You press enter once more, and this time you can name everything that happens.' },
        places: ['inference-3d/recap'],
      },
    ],
  },
  {
    title: 'Running a service',
    ideas: [
      {
        id: 'one-request',
        name: 'One request',
        line: 'What a server does with your message, from text to text.',
        needs: { tokenization: 'The whole conversation is laid out as one long text and then cut into tokens.' },
        places: ['lab/4', 'inference-engineering/one-request'],
      },
      {
        id: 'know-your-workload',
        name: 'Knowing your users',
        line: 'Before you make it fast, decide what fast means for them.',
        needs: { 'encoding-and-decoding': 'Some jobs are mostly reading and others mostly writing. That decides what to fix.' },
        places: ['lab/2', 'inference-engineering/know-your-workload'],
      },
      {
        id: 'latency-and-throughput',
        name: 'Measuring speed',
        line: 'The wait for the first word, the pace after it, and the unlucky few.',
        needs: { 'encoding-and-decoding': 'Reading decides the wait for the first word. Writing decides the pace after it.' },
        places: ['lab/3', 'inference-engineering/latency-and-throughput'],
      },
      {
        id: 'software-stack',
        name: 'The software',
        line: 'The programs between the model and the chip, such as vLLM.',
        needs: { 'continuous-batching': 'An engine like vLLM does the batching and the caching for you.' },
        places: ['lab/7', 'inference-engineering/software-stack'],
      },
      {
        id: 'many-gpus',
        name: 'More than one GPU',
        line: 'What to do when the model is too big for a single card.',
        needs: { 'gpu-memory': 'When the weights do not fit on one card, you have to cut the model up.' },
        places: ['lab/11', 'inference-engineering/many-gpus'],
      },
      {
        id: 'other-modalities',
        name: 'Images and speech',
        line: 'The same questions for models that see, draw, listen and talk.',
        needs: { 'the-whole-machine': 'Not every model writes word by word. An image model cleans up a whole picture in steps.' },
        places: ['lab/12', 'inference-engineering/other-modalities', 'ideogram-4-6-on-colab'],
      },
      {
        id: 'autoscaling',
        name: 'Scaling up and down',
        line: 'How many copies of the server you need, and when.',
        needs: { 'latency-and-throughput': 'You can only count copies once you have measured what one copy can do.' },
        places: ['lab/13', 'inference-engineering/autoscaling'],
      },
      {
        id: 'operations',
        name: 'Keeping it running',
        line: 'Finding GPUs, surviving failures and knowing what a token costs.',
        needs: { autoscaling: 'More copies means more machines to find, pay for and replace when they break.' },
        places: ['lab/14', 'inference-engineering/operations'],
      },
    ],
  },
];

export const IDEAS = BRANCHES.flatMap((branch) => branch.ideas);

/** Pages for looking something up. They belong to no single idea and sit under the map. */
export const REFERENCE = ['inference-engineering/glossary', 'inference-engineering/further-reading'];

/** The chapters that make all the others easier. The map walks them and the series page lists them. */
export const SHORT_PATH = [
  'the-whole-machine',
  'tokenization',
  'embeddings',
  'attention',
  'feed-forward',
  'training-and-inference',
  'encoding-and-decoding',
  'kv-cache',
  'continuous-batching',
];

export interface Route {
  id: string;
  name: string;
  stops: string[];
}

export const ROUTES: Route[] = [
  { id: 'short', name: 'The short path', stops: SHORT_PATH },
  { id: 'series', name: 'All the 3D chapters', stops: IDEAS.filter((idea) => idea.places[0].startsWith('inference-3d/')).map((idea) => idea.id) },
  { id: 'all', name: 'Every idea on the site', stops: IDEAS.map((idea) => idea.id) },
];

/** The idea a page is about, so that the page can point back to its place on the map. */
export const ideaOf = (page: string) => (IDEAS.find((idea) => idea.places[0] === page) ?? IDEAS.find((idea) => idea.places.includes(page)))?.id;
