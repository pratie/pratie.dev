/**
 * Pure parser, presets, and memory/parameter calculators for Hugging Face
 * model config.json, tokenizer_config.json, generation_config.json, and vocab.json.
 *
 * Kept pure (no DOM) so both Astro server rendering and the browser figure use
 * the exact same numbers and plain-English descriptions.
 */

export interface RawModelConfig {
  model_type?: string;
  architectures?: string[];
  vocab_size?: number;
  hidden_size?: number;
  n_embd?: number;
  num_hidden_layers?: number;
  n_layer?: number;
  num_attention_heads?: number;
  n_head?: number;
  num_key_value_heads?: number;
  head_dim?: number;
  intermediate_size?: number;
  n_inner?: number;
  max_position_embeddings?: number;
  n_positions?: number;
  hidden_act?: string;
  activation_function?: string;
  tie_word_embeddings?: boolean;
  rope_theta?: number;
  rms_norm_eps?: number;
  layer_norm_epsilon?: number;
  torch_dtype?: string;
  dtype?: string;
  sliding_window?: number | null;
  use_cache?: boolean;
  attention_bias?: boolean;
  bos_token_id?: number | null;
  eos_token_id?: number | number[] | null;
  num_local_experts?: number;
  num_experts_per_tok?: number;
  layer_types?: string[];
  linear_num_key_heads?: number;
  linear_key_head_dim?: number;
  linear_num_value_heads?: number;
  linear_value_head_dim?: number;
  [key: string]: unknown;
}

export interface SpecialTokenInfo {
  id: number;
  content: string;
  role: string;
}

export interface ModelPreset {
  id: string;
  name: string;
  source: string;
  blurb: string;
  config: RawModelConfig;
  specialTokens: SpecialTokenInfo[];
  generation?: Record<string, unknown>;
}

export interface ParsedModel {
  name: string;
  source: string;
  architecture: string;
  modelType: string;
  vocabSize: number;
  hiddenSize: number;
  numLayers: number;
  numAttentionHeads: number;
  numKvHeads: number;
  headDim: number;
  gqaRatio: number;
  intermediateSize: number;
  ffnMultiplier: number;
  isGatedFfn: boolean;
  maxContext: number;
  activation: string;
  tieWordEmbeddings: boolean;
  ropeTheta: number | null;
  normEps: number | null;
  weightDtype: string;
  slidingWindow: number | null;
  numExperts: number | null;
  expertsPerTok: number | null;
  hybridLinearLayers: number;
  fullAttentionLayers: number;
  params: {
    embeddings: number;
    attention: number;
    ffn: number;
    norms: number;
    lmHead: number;
    total: number;
  };
  raw: RawModelConfig;
}

export interface MemoryBreakdown {
  precision: PrecisionKey;
  bytesPerWeight: number;
  kvBytesPerElem: number;
  weightsBytes: number;
  kvPerTokenBytes: number;
  kvTotalBytes: number;
  recurrentStateBytes: number;
  overheadBytes: number;
  totalBytes: number;
}

export type PrecisionKey = 'fp32' | 'bf16' | 'int8' | 'int4';

export interface DecodedField {
  key: string;
  value: string;
  meaning: string;
  stage: 'vocab' | 'embed' | 'attention' | 'ffn' | 'state' | 'output' | 'meta';
}

export interface VocabSummary {
  totalTokens: number;
  avgCharLength: number;
  maxCharLength: number;
  buckets: { label: string; count: number; pct: number }[];
  categories: { label: string; count: number; pct: number }[];
  samples: { id: number; token: string }[];
}

export const PRECISION_INFO: Record<
  PrecisionKey,
  { label: string; bytesPerWeight: number; kvBytes: number; note: string }
> = {
  fp32: { label: 'FP32', bytesPerWeight: 4, kvBytes: 4, note: 'Full 32-bit floats. Fastest on older Intel CPUs.' },
  bf16: { label: 'BF16', bytesPerWeight: 2, kvBytes: 2, note: 'Half precision. Standard training and GPU serving weight format.' },
  int8: { label: 'INT8', bytesPerWeight: 1, kvBytes: 2, note: '8-bit quantized weights with 16-bit KV cache.' },
  int4: { label: '4-bit', bytesPerWeight: 0.55, kvBytes: 2, note: '4-bit quantized weights (includes scale overhead) with 16-bit KV cache.' },
};

export const HARDWARE_PROFILES = [
  { id: 'laptop8', label: '8 GB laptop', ramGb: 8, usableGb: 6.2 },
  { id: 'mac16', label: '16 GB Mac', ramGb: 16, usableGb: 12.5 },
  { id: 'gpu24', label: '24 GB GPU', ramGb: 24, usableGb: 22.0 },
  { id: 'h100', label: '80 GB H100', ramGb: 80, usableGb: 76.0 },
] as const;

export const PRESETS: ModelPreset[] = [
  {
    id: 'qwen3-0.6b',
    name: 'Qwen3-0.6B',
    source: 'Real config.json from local Qwen/Qwen3-0.6B download',
    blurb: 'Compact 28-layer reasoning model with native <think> tags and 2:1 grouped-query attention.',
    config: {
      architectures: ['Qwen3ForCausalLM'],
      attention_bias: false,
      attention_dropout: 0.0,
      bos_token_id: 151643,
      eos_token_id: 151645,
      head_dim: 128,
      hidden_act: 'silu',
      hidden_size: 1024,
      initializer_range: 0.02,
      intermediate_size: 3072,
      max_position_embeddings: 40960,
      max_window_layers: 28,
      model_type: 'qwen3',
      num_attention_heads: 16,
      num_hidden_layers: 28,
      num_key_value_heads: 8,
      rms_norm_eps: 1e-6,
      rope_scaling: null,
      rope_theta: 1000000,
      sliding_window: null,
      tie_word_embeddings: true,
      torch_dtype: 'bfloat16',
      transformers_version: '4.51.0',
      use_cache: true,
      use_sliding_window: false,
      vocab_size: 151936,
    },
    generation: {
      do_sample: true,
      temperature: 0.6,
      top_k: 20,
      top_p: 0.95,
    },
    specialTokens: [
      { id: 151643, content: '<|endoftext|>', role: 'End of sequence / padding' },
      { id: 151644, content: '<|im_start|>', role: 'Opens a chat role turn' },
      { id: 151645, content: '<|im_end|>', role: 'Closes a chat role turn' },
      { id: 151657, content: '<tool_call>', role: 'Starts structured tool invocation' },
      { id: 151658, content: '</tool_call>', role: 'Ends structured tool invocation' },
      { id: 151667, content: '<think>', role: 'Opens internal chain-of-thought block' },
      { id: 151668, content: '</think>', role: 'Closes reasoning before final answer' },
    ],
  },
  {
    id: 'qwen35-0.8b',
    name: 'Qwen3.5-0.8B (hybrid)',
    source: 'Published Qwen3.5-0.8B hybrid architecture specs',
    blurb: '3:1 hybrid: 18 Gated DeltaNet recurrent-state layers + 6 full attention layers, 256K context.',
    config: {
      architectures: ['Qwen3_5ForCausalLM'],
      model_type: 'qwen3_5',
      vocab_size: 248320,
      hidden_size: 1024,
      num_hidden_layers: 24,
      num_attention_heads: 8,
      num_key_value_heads: 2,
      head_dim: 256,
      intermediate_size: 3584,
      max_position_embeddings: 262144,
      hidden_act: 'silu',
      tie_word_embeddings: true,
      rope_theta: 10000000,
      rms_norm_eps: 1e-6,
      torch_dtype: 'bfloat16',
      use_cache: true,
      linear_num_key_heads: 8,
      linear_key_head_dim: 128,
      linear_num_value_heads: 8,
      linear_value_head_dim: 128,
      layer_types: [
        'linear_attention', 'linear_attention', 'linear_attention', 'full_attention',
        'linear_attention', 'linear_attention', 'linear_attention', 'full_attention',
        'linear_attention', 'linear_attention', 'linear_attention', 'full_attention',
        'linear_attention', 'linear_attention', 'linear_attention', 'full_attention',
        'linear_attention', 'linear_attention', 'linear_attention', 'full_attention',
        'linear_attention', 'linear_attention', 'linear_attention', 'full_attention',
      ],
    },
    specialTokens: [
      { id: 248044, content: '<|endoftext|>', role: 'End of sequence' },
      { id: 248045, content: '<|im_start|>', role: 'Chat turn boundary' },
      { id: 248046, content: '<|im_end|>', role: 'End of chat turn' },
      { id: 248068, content: '<think>', role: 'Reasoning scratchpad start' },
      { id: 248069, content: '</think>', role: 'Reasoning scratchpad end' },
    ],
  },
  {
    id: 'gpt2-small',
    name: 'GPT-2 Small',
    source: 'Real openai-community/gpt2 config.json',
    blurb: 'Classic 2019 decoder: 12 layers, standard multi-head attention (no GQA), 1,024-token window.',
    config: {
      architectures: ['GPT2LMHeadModel'],
      model_type: 'gpt2',
      vocab_size: 50257,
      n_embd: 768,
      n_layer: 12,
      n_head: 12,
      n_inner: 3072,
      n_positions: 1024,
      activation_function: 'gelu_new',
      layer_norm_epsilon: 1e-5,
      tie_word_embeddings: true,
      torch_dtype: 'float32',
      use_cache: true,
    },
    specialTokens: [{ id: 50256, content: '<|endoftext|>', role: 'Sole document separator token' }],
  },
  {
    id: 'llama31-8b',
    name: 'Llama-3.1-8B',
    source: 'Published meta-llama/Llama-3.1-8B-Instruct config.json',
    blurb: '32-layer dense workhorse with 4:1 GQA, untied embeddings, and 128K RoPE context.',
    config: {
      architectures: ['LlamaForCausalLM'],
      model_type: 'llama',
      vocab_size: 128256,
      hidden_size: 4096,
      num_hidden_layers: 32,
      num_attention_heads: 32,
      num_key_value_heads: 8,
      head_dim: 128,
      intermediate_size: 14336,
      max_position_embeddings: 131072,
      hidden_act: 'silu',
      tie_word_embeddings: false,
      rope_theta: 500000,
      rms_norm_eps: 1e-5,
      torch_dtype: 'bfloat16',
      use_cache: true,
    },
    specialTokens: [
      { id: 128000, content: '<|begin_of_text|>', role: 'Prompt start marker' },
      { id: 128001, content: '<|end_of_text|>', role: 'Document end marker' },
      { id: 128006, content: '<|start_header_id|>', role: 'Role header start' },
      { id: 128007, content: '<|end_header_id|>', role: 'Role header end' },
      { id: 128009, content: '<|eot_id|>', role: 'End of assistant turn' },
    ],
  },
  {
    id: 'qwen25-7b',
    name: 'Qwen2.5-7B',
    source: 'Published Qwen/Qwen2.5-7B-Instruct config.json',
    blurb: '28 layers, aggressive 7:1 GQA (28 Q heads sharing 4 KV heads) for tiny KV cache at 128K.',
    config: {
      architectures: ['Qwen2ForCausalLM'],
      model_type: 'qwen2',
      vocab_size: 152064,
      hidden_size: 3584,
      num_hidden_layers: 28,
      num_attention_heads: 28,
      num_key_value_heads: 4,
      head_dim: 128,
      intermediate_size: 18944,
      max_position_embeddings: 131072,
      hidden_act: 'silu',
      tie_word_embeddings: false,
      rope_theta: 1000000,
      rms_norm_eps: 1e-6,
      torch_dtype: 'bfloat16',
      use_cache: true,
    },
    specialTokens: [
      { id: 151643, content: '<|endoftext|>', role: 'End of sequence' },
      { id: 151644, content: '<|im_start|>', role: 'Chat turn start' },
      { id: 151645, content: '<|im_end|>', role: 'Chat turn end' },
    ],
  },
];

function positiveInt(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : fallback;
}

export function parseModelConfig(
  raw: RawModelConfig,
  name?: string,
  source = 'Uploaded config.json',
): ParsedModel {
  const modelType = String(raw.model_type || 'transformer');
  const architecture =
    Array.isArray(raw.architectures) && raw.architectures.length > 0
      ? String(raw.architectures[0])
      : `${modelType} model`;

  const hiddenSize = positiveInt(raw.hidden_size ?? raw.n_embd, 1024);
  const numLayers = positiveInt(raw.num_hidden_layers ?? raw.n_layer, 12);
  const numAttentionHeads = positiveInt(raw.num_attention_heads ?? raw.n_head, 12);
  const numKvHeads = positiveInt(raw.num_key_value_heads, numAttentionHeads);
  const headDim = positiveInt(raw.head_dim, Math.max(1, Math.round(hiddenSize / numAttentionHeads)));
  const vocabSize = positiveInt(raw.vocab_size, 50257);
  const intermediateSize = positiveInt(raw.intermediate_size ?? raw.n_inner, hiddenSize * 4);
  const maxContext = positiveInt(raw.max_position_embeddings ?? raw.n_positions, 4096);
  const activation = String(raw.hidden_act ?? raw.activation_function ?? 'silu');
  const tieWordEmbeddings = raw.tie_word_embeddings !== false;
  const ropeTheta =
    typeof raw.rope_theta === 'number' && Number.isFinite(raw.rope_theta) ? raw.rope_theta : null;
  const normEpsRaw = raw.rms_norm_eps ?? raw.layer_norm_epsilon;
  const normEps = typeof normEpsRaw === 'number' && Number.isFinite(normEpsRaw) ? normEpsRaw : null;
  const weightDtype = String(raw.torch_dtype ?? raw.dtype ?? 'bfloat16');
  const slidingWindow =
    typeof raw.sliding_window === 'number' && raw.sliding_window > 0 ? raw.sliding_window : null;
  const numExperts =
    typeof raw.num_local_experts === 'number' && raw.num_local_experts > 1
      ? raw.num_local_experts
      : null;
  const expertsPerTok =
    typeof raw.num_experts_per_tok === 'number' && raw.num_experts_per_tok > 0
      ? raw.num_experts_per_tok
      : null;

  let hybridLinearLayers = 0;
  let fullAttentionLayers = numLayers;
  if (Array.isArray(raw.layer_types) && raw.layer_types.length > 0) {
    hybridLinearLayers = raw.layer_types.filter((t) => t !== 'full_attention').length;
    fullAttentionLayers = Math.max(0, numLayers - hybridLinearLayers);
  }

  // Modern LLaMA/Qwen/Mistral/Gemma use gated SwiGLU/GeGLU (3 matrices: gate, up, down).
  // Classic GPT-2 uses 2 matrices (c_fc, c_proj).
  const isGatedFfn = !['gpt2', 'gpt_neo', 'gptj', 'opt', 'bloom'].includes(modelType.toLowerCase());

  const embeddings = vocabSize * hiddenSize;
  const qProj = hiddenSize * (numAttentionHeads * headDim);
  const kProj = hiddenSize * (numKvHeads * headDim);
  const vProj = hiddenSize * (numKvHeads * headDim);
  const oProj = numAttentionHeads * headDim * hiddenSize;
  const perAttnLayer = qProj + kProj + vProj + oProj;
  const perLinearLayer =
    hybridLinearLayers > 0
      ? hiddenSize *
          ((positiveInt(raw.linear_num_key_heads, numAttentionHeads) *
            positiveInt(raw.linear_key_head_dim, 128) *
            2) +
            positiveInt(raw.linear_num_value_heads, numAttentionHeads) *
              positiveInt(raw.linear_value_head_dim, 128) *
              2) +
        hiddenSize * hiddenSize
      : 0;
  const attention = fullAttentionLayers * perAttnLayer + hybridLinearLayers * perLinearLayer;

  const ffnMatrices = isGatedFfn ? 3 : 2;
  const expertFactor = numExperts ?? 1;
  const ffn = numLayers * expertFactor * ffnMatrices * hiddenSize * intermediateSize;
  const norms = (numLayers * 2 + 1) * hiddenSize;
  const lmHead = tieWordEmbeddings ? 0 : vocabSize * hiddenSize;
  const total = embeddings + attention + ffn + norms + lmHead;

  return {
    name: name || architecture,
    source,
    architecture,
    modelType,
    vocabSize,
    hiddenSize,
    numLayers,
    numAttentionHeads,
    numKvHeads,
    headDim,
    gqaRatio: Number((numAttentionHeads / Math.max(1, numKvHeads)).toFixed(2)),
    intermediateSize,
    ffnMultiplier: Number((intermediateSize / hiddenSize).toFixed(2)),
    isGatedFfn,
    maxContext,
    activation,
    tieWordEmbeddings,
    ropeTheta,
    normEps,
    weightDtype,
    slidingWindow,
    numExperts,
    expertsPerTok,
    hybridLinearLayers,
    fullAttentionLayers,
    params: { embeddings, attention, ffn, norms, lmHead, total },
    raw,
  };
}

export function estimateMemory(
  model: ParsedModel,
  precision: PrecisionKey,
  contextTokens: number,
): MemoryBreakdown {
  const info = PRECISION_INFO[precision];
  const clampedCtx = Math.max(1, Math.min(contextTokens, model.maxContext));
  const weightsBytes = model.params.total * info.bytesPerWeight;
  // KV cache only grows on full-attention layers; recurrent/DeltaNet layers hold a fixed matrix state.
  const kvPerTokenBytes =
    2 * model.fullAttentionLayers * model.numKvHeads * model.headDim * info.kvBytes;
  const kvTotalBytes = kvPerTokenBytes * clampedCtx;

  const linearHeads = positiveInt(model.raw.linear_num_key_heads, model.numAttentionHeads);
  const linearDim = positiveInt(model.raw.linear_key_head_dim, 128);
  const recurrentStateBytes =
    model.hybridLinearLayers > 0
      ? model.hybridLinearLayers * linearHeads * linearDim * linearDim * 4
      : 0;

  // Activations + framework runtime overhead (rough 10% + 180 MB floor)
  const overheadBytes = weightsBytes * 0.1 + 180 * 1024 * 1024;
  const totalBytes = weightsBytes + kvTotalBytes + recurrentStateBytes + overheadBytes;

  return {
    precision,
    bytesPerWeight: info.bytesPerWeight,
    kvBytesPerElem: info.kvBytes,
    weightsBytes,
    kvPerTokenBytes,
    kvTotalBytes,
    recurrentStateBytes,
    overheadBytes,
    totalBytes,
  };
}

const FIELD_EXPLANATIONS: Record<
  string,
  { meaning: (v: unknown, m: ParsedModel) => string; stage: DecodedField['stage'] }
> = {
  architectures: {
    stage: 'meta',
    meaning: () => 'The exact PyTorch model class Hugging Face instantiates to wire the layers together.',
  },
  model_type: {
    stage: 'meta',
    meaning: () => 'Family identifier telling transformers which attention, norm, and MLP math to run.',
  },
  vocab_size: {
    stage: 'vocab',
    meaning: (_v, m) =>
      `Total distinct tokens in the dictionary. Embedding table alone takes ${fmtPct(m.params.embeddings / m.params.total)} of all weights.`,
  },
  hidden_size: {
    stage: 'state',
    meaning: (_v, m) =>
      `Width of the residual stream: every token is carried through the model as a ${m.hiddenSize.toLocaleString()}-number internal state vector.`,
  },
  n_embd: {
    stage: 'state',
    meaning: (_v, m) =>
      `GPT-2 name for hidden_size: each token travels through the stack as a ${m.hiddenSize.toLocaleString()}-number vector.`,
  },
  num_hidden_layers: {
    stage: 'state',
    meaning: (_v, m) =>
      `How many transformer blocks sit in sequence. A token's internal state is refined ${m.numLayers} times before predicting the next word.`,
  },
  n_layer: {
    stage: 'state',
    meaning: (_v, m) => `GPT-2 name for num_hidden_layers: ${m.numLayers} stacked transformer blocks.`,
  },
  num_attention_heads: {
    stage: 'attention',
    meaning: (_v, m) =>
      `Parallel query spotlights per layer looking back across earlier tokens (${m.numAttentionHeads} viewpoints at once).`,
  },
  n_head: {
    stage: 'attention',
    meaning: (_v, m) => `Number of parallel attention heads per layer (${m.numAttentionHeads}).`,
  },
  num_key_value_heads: {
    stage: 'attention',
    meaning: (_v, m) =>
      m.gqaRatio > 1
        ? `Grouped-Query Attention: ${m.numAttentionHeads} query heads share ${m.numKvHeads} KV memory heads, cutting KV cache RAM by ${m.gqaRatio}x.`
        : 'Matches query heads (standard multi-head attention, 1:1 KV cache).',
  },
  head_dim: {
    stage: 'attention',
    meaning: (_v, m) => `Vector size inside each individual attention head (${m.headDim} numbers per head).`,
  },
  intermediate_size: {
    stage: 'ffn',
    meaning: (_v, m) =>
      `Feed-forward network width inside every layer: expands from ${m.hiddenSize} to ${m.intermediateSize} (${m.ffnMultiplier}x) and projects back.`,
  },
  n_inner: {
    stage: 'ffn',
    meaning: (_v, m) => `Feed-forward hidden width inside each block (${m.intermediateSize}).`,
  },
  max_position_embeddings: {
    stage: 'attention',
    meaning: (_v, m) =>
      `Maximum context window: ${m.maxContext.toLocaleString()} tokens (roughly ${Math.round(m.maxContext * 0.75).toLocaleString()} English words).`,
  },
  n_positions: {
    stage: 'attention',
    meaning: (_v, m) => `Maximum context length in tokens (${m.maxContext.toLocaleString()}).`,
  },
  hidden_act: {
    stage: 'ffn',
    meaning: () => 'Non-linear activation gate inside the feed-forward block (SiLU powers SwiGLU).',
  },
  activation_function: {
    stage: 'ffn',
    meaning: () => 'Non-linear activation curve applied inside each MLP layer.',
  },
  tie_word_embeddings: {
    stage: 'output',
    meaning: (v, m) =>
      v
        ? `Reuses the input embedding matrix as the final output head, saving ${fmtCount(m.vocabSize * m.hiddenSize)} parameters.`
        : 'Uses a separate unembedding matrix at the output, adding another vocab x hidden_size block.',
  },
  rope_theta: {
    stage: 'attention',
    meaning: () => 'Base frequency for Rotary Position Embeddings (RoPE). Larger values stretch position sense to longer contexts.',
  },
  rms_norm_eps: {
    stage: 'state',
    meaning: () => 'Tiny stability constant added inside RMSNorm so dividing by vector magnitude never blows up.',
  },
  torch_dtype: {
    stage: 'meta',
    meaning: () => 'Default numeric precision the released checkpoint weights are stored in.',
  },
  use_cache: {
    stage: 'attention',
    meaning: () => 'Allows storing past Key/Value tensors during decoding so earlier prompt tokens are not recomputed.',
  },
  sliding_window: {
    stage: 'attention',
    meaning: (v) =>
      v ? `Each layer only attends back ${Number(v).toLocaleString()} tokens instead of the full prompt.` : 'Disabled: attention layers attend across the full context.',
  },
  layer_types: {
    stage: 'state',
    meaning: (_v, m) =>
      `Hybrid layer schedule: ${m.hybridLinearLayers} recurrent/linear layers + ${m.fullAttentionLayers} full attention layers.`,
  },
};

export function decodeConfigFields(model: ParsedModel): DecodedField[] {
  const priority = [
    'architectures',
    'model_type',
    'vocab_size',
    'max_position_embeddings',
    'n_positions',
    'num_hidden_layers',
    'n_layer',
    'hidden_size',
    'n_embd',
    'num_attention_heads',
    'n_head',
    'num_key_value_heads',
    'head_dim',
    'intermediate_size',
    'n_inner',
    'hidden_act',
    'activation_function',
    'tie_word_embeddings',
    'rope_theta',
    'layer_types',
    'sliding_window',
    'rms_norm_eps',
    'torch_dtype',
    'use_cache',
  ];

  const seen = new Set<string>();
  const orderedKeys: string[] = [];
  for (const k of priority) {
    if (k in model.raw) {
      orderedKeys.push(k);
      seen.add(k);
    }
  }
  for (const k of Object.keys(model.raw).sort()) {
    if (!seen.has(k)) orderedKeys.push(k);
  }

  return orderedKeys.map((key) => {
    const val = model.raw[key];
    const spec = FIELD_EXPLANATIONS[key];
    return {
      key,
      value: formatRawValue(val),
      meaning: spec
        ? spec.meaning(val, model)
        : 'Model-specific setting stored in config.json for checkpoint compatibility.',
      stage: spec ? spec.stage : 'meta',
    };
  });
}

export function extractSpecialTokens(tokenizerConfig: Record<string, unknown>): SpecialTokenInfo[] {
  const found: SpecialTokenInfo[] = [];
  const decoder = tokenizerConfig.added_tokens_decoder;
  if (decoder && typeof decoder === 'object') {
    for (const [idStr, entry] of Object.entries(decoder as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') continue;
      const obj = entry as Record<string, unknown>;
      const content = typeof obj.content === 'string' ? obj.content : '';
      if (!content) continue;
      found.push({
        id: Number(idStr),
        content,
        role: describeSpecialToken(content, Boolean(obj.special)),
      });
    }
  }
  return found.sort((a, b) => a.id - b.id);
}

function describeSpecialToken(token: string, isSpecial: boolean): string {
  const lower = token.toLowerCase();
  if (lower.includes('think')) return lower.includes('/') ? 'Closes reasoning block' : 'Opens reasoning block';
  if (lower.includes('tool_call')) return lower.includes('/') ? 'Ends tool call' : 'Starts tool call';
  if (lower.includes('tool_response')) return 'Wraps tool return payload';
  if (lower.includes('im_start')) return 'Opens a chat role turn';
  if (lower.includes('im_end')) return 'Closes a chat role turn';
  if (lower.includes('endoftext') || lower.includes('eos')) return 'End of sequence marker';
  if (lower.includes('bos') || lower.includes('begin_of_text')) return 'Start of sequence marker';
  if (lower.includes('vision') || lower.includes('image') || lower.includes('video')) return 'Multimodal placeholder token';
  if (lower.includes('fim') || lower.includes('repo') || lower.includes('file_sep')) return 'Fill-in-the-middle code token';
  return isSpecial ? 'Control token reserved by tokenizer' : 'Added vocabulary token';
}

export function analyzeVocabJson(vocab: Record<string, unknown>, query = ''): VocabSummary {
  const entries = Object.entries(vocab);
  const totalTokens = entries.length;
  let charSum = 0;
  let maxCharLength = 0;

  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;

  let asciiWords = 0;
  let punctuationOrBytes = 0;
  let digits = 0;
  let nonLatin = 0;
  let special = 0;

  const q = query.trim().toLowerCase();
  const samples: { id: number; token: string }[] = [];

  for (let i = 0; i < totalTokens; i++) {
    const [tok, rawId] = entries[i];
    const id = Number(rawId);
    const cleaned = tok.replace(/^Ġ/, ' ').replace(/^▁/, ' ');
    const len = cleaned.length;
    charSum += len;
    if (len > maxCharLength) maxCharLength = len;

    if (len <= 2) b1++;
    else if (len <= 5) b2++;
    else if (len <= 9) b3++;
    else b4++;

    if (tok.startsWith('<') && tok.endsWith('>')) special++;
    else if (/^\s*[0-9]+$/.test(cleaned)) digits++;
    else if (/[^\u0000-\u00ff]/.test(cleaned)) nonLatin++;
    else if (/[a-zA-Z]/.test(cleaned)) asciiWords++;
    else punctuationOrBytes++;

    if (samples.length < 36) {
      if (!q) {
        if (i < 16 || (i % Math.max(1, Math.floor(totalTokens / 20)) === 0)) {
          samples.push({ id: Number.isFinite(id) ? id : i, token: cleaned });
        }
      } else if (cleaned.toLowerCase().includes(q) || String(id) === q) {
        samples.push({ id: Number.isFinite(id) ? id : i, token: cleaned });
      }
    }
  }

  const denom = Math.max(1, totalTokens);
  return {
    totalTokens,
    avgCharLength: Number((charSum / denom).toFixed(2)),
    maxCharLength,
    buckets: [
      { label: '1-2 chars', count: b1, pct: b1 / denom },
      { label: '3-5 chars', count: b2, pct: b2 / denom },
      { label: '6-9 chars', count: b3, pct: b3 / denom },
      { label: '10+ chars', count: b4, pct: b4 / denom },
    ],
    categories: [
      { label: 'Latin / code pieces', count: asciiWords, pct: asciiWords / denom },
      { label: 'Non-Latin / UTF-8 bytes', count: nonLatin, pct: nonLatin / denom },
      { label: 'Punctuation & symbols', count: punctuationOrBytes, pct: punctuationOrBytes / denom },
      { label: 'Digits', count: digits, pct: digits / denom },
      { label: 'Special tags', count: special, pct: special / denom },
    ],
    samples,
  };
}

export function formatRawValue(val: unknown): string {
  if (val === null || val === undefined) return 'none';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'number') {
    if (Math.abs(val) > 0 && Math.abs(val) < 1e-3) return val.toExponential(0);
    return val.toLocaleString('en-US');
  }
  if (Array.isArray(val)) {
    if (val.length > 6) return `${val.length} items (${val.slice(0, 3).join(', ')}, ...)`;
    return val.join(', ');
  }
  if (typeof val === 'object') {
    const keys = Object.keys(val as Record<string, unknown>);
    return keys.length ? `{${keys.slice(0, 3).join(', ')}}` : 'empty';
  }
  return String(val);
}

export function fmtCount(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

export function fmtBytes(bytes: number): string {
  const gb = bytes / (1024 ** 3);
  if (gb >= 1) return `${gb.toFixed(2)} GB`;
  const mb = bytes / (1024 ** 2);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  if (kb >= 1) return `${kb.toFixed(1)} KB`;
  return `${Math.round(bytes)} B`;
}

export function fmtPct(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

export function stageDescription(
  model: ParsedModel,
  stage: 'vocab' | 'embed' | 'attention' | 'ffn' | 'state' | 'output',
): { title: string; dims: string; body: string } {
  switch (stage) {
    case 'vocab':
      return {
        title: 'Tokenizer & vocabulary',
        dims: `${model.vocabSize.toLocaleString()} tokens`,
        body: `Text is split into integer IDs from 0 to ${(model.vocabSize - 1).toLocaleString()}. A larger vocabulary compresses multilingual text and code into fewer tokens, but makes the embedding matrix heavier.`,
      };
    case 'embed':
      return {
        title: 'Embedding table',
        dims: `[${model.vocabSize.toLocaleString()} × ${model.hiddenSize.toLocaleString()}] · ${fmtCount(model.params.embeddings)} params`,
        body: `A lookup table that turns each token ID into a ${model.hiddenSize.toLocaleString()}-number vector. On this model it accounts for ${fmtPct(model.params.embeddings / model.params.total)} of all weights.`,
      };
    case 'attention':
      return {
        title: model.hybridLinearLayers > 0 ? 'Hybrid attention + DeltaNet' : 'Grouped-query attention',
        dims:
          model.hybridLinearLayers > 0
            ? `${model.hybridLinearLayers} DeltaNet + ${model.fullAttentionLayers} Full Attn · ${model.numAttentionHeads}Q / ${model.numKvHeads}KV`
            : `${model.numAttentionHeads} query heads → ${model.numKvHeads} KV heads · head_dim ${model.headDim}`,
        body:
          model.hybridLinearLayers > 0
            ? `${model.hybridLinearLayers} layers compress history into a fixed-size recurrent state matrix (the exact target of LPTune-style state edits), while ${model.fullAttentionLayers} full-attention layers keep exact long-range lookup up to ${model.maxContext.toLocaleString()} tokens.`
            : `Every layer projects tokens into ${model.numAttentionHeads} query heads sharing ${model.numKvHeads} key/value heads (${model.gqaRatio}:1 ratio). That cuts KV-cache RAM by ${model.gqaRatio}x while keeping attention across ${model.maxContext.toLocaleString()} positions.`,
      };
    case 'state':
      return {
        title: 'Residual stream (internal state)',
        dims: `${model.numLayers} layers × ${model.hiddenSize.toLocaleString()} floats/token`,
        body: `The highway running through all ${model.numLayers} blocks. Each layer reads this ${model.hiddenSize.toLocaleString()}-wide vector and adds its update back in. Steering hooks and post-prompt adapters intervene right here without modifying a single weight.`,
      };
    case 'ffn':
      return {
        title: model.isGatedFfn ? `SwiGLU feed-forward (${model.activation})` : `MLP feed-forward (${model.activation})`,
        dims: `${model.hiddenSize.toLocaleString()} → ${model.intermediateSize.toLocaleString()} → ${model.hiddenSize.toLocaleString()} · ${fmtCount(model.params.ffn)} params`,
        body: `Runs independently on every token, expanding ${model.ffnMultiplier}x wider before projecting back to the residual stream. Holds ${fmtPct(model.params.ffn / model.params.total)} of the model's parameters.`,
      };
    case 'output':
      return {
        title: model.tieWordEmbeddings ? 'Tied LM head (shared with embeddings)' : 'Output LM head',
        dims: `[${model.hiddenSize.toLocaleString()} × ${model.vocabSize.toLocaleString()}] · ${model.tieWordEmbeddings ? '0 extra params' : fmtCount(model.params.lmHead) + ' params'}`,
        body: model.tieWordEmbeddings
          ? `Multiplies the final layer's ${model.hiddenSize.toLocaleString()}-number state against the transposed input embedding table to score all ${model.vocabSize.toLocaleString()} possible next tokens.`
          : `Uses a dedicated output projection matrix to turn the final ${model.hiddenSize.toLocaleString()}-number state into ${model.vocabSize.toLocaleString()} next-token logits.`,
      };
  }
}
