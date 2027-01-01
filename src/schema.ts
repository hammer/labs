import { z } from 'zod';

// --- Lab schema ---

export const LabSchema = z.object({
  name: z.string(),
  slug: z.string().regex(/^[a-z0-9-]+$/, 'Slug must be lowercase alphanumeric with hyphens'),
  url: z.string().url().optional(),
  wikipedia: z.string().url().optional(),
  huggingface: z.string().url().optional(),
  github: z.string().url().optional(),
  youtube: z.string().url().optional(),
  artificialanalysis: z.string().url().optional(),
  openrouter: z.string().url().optional(),
  region: z.string(),
  founded: z.string().regex(/^\d{4}(-\d{2})?$/, 'Founded must be YYYY or YYYY-MM').optional(),
  type: z.enum(['public', 'private', 'nonprofit', 'academic']).optional(),
  parent: z.string().optional(),
  formerly: z.array(z.string()).optional(),
  ipo: z.object({
    year: z.number(),
    date: z.string().date().optional(),
    exchange: z.string(),
    ticker: z.string(),
  }).refine(ipo => !ipo.date || ipo.date.startsWith(ipo.year + '-'),
    'IPO date must match IPO year').optional(),
  // Previous realized private rounds. Use the month if the day is unknown.
  valuation_history: z.array(z.object({
    date: z.union([z.string().date(), z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]),
    amount: z.string(),
  })).optional(),
  valuation: z.object({
    amount: z.string(),
    type: z.enum(['market-cap', 'private', 'revenue']),
    ticker: z.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}$/, 'Date must be YYYY-MM'),
  }).optional(),
  description: z.string().optional(),
  people: z.array(z.object({
    name: z.string(),
    slug: z.string().regex(/^[a-z0-9-]+$/).optional(),
    url: z.string().url().optional(),
    urls: z.array(z.object({
      label: z.string(),
      url: z.string().url(),
    })).optional(),
    role: z.string().optional(),
    formerly: z.string().optional(),
    description: z.string().optional(),
  })).optional(),
  tags: z.array(z.string()).optional(),
  news: z.array(z.object({
    title: z.string(),
    url: z.string(),
    source: z.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  })).optional(),
  notes: z.string().optional(),
});

// --- Output schema ---

const LinkSchema = z.object({
  label: z.string(),
  url: z.string().url(),
});

const BenchmarkScoreSchema = z.object({
  benchmark: z.string(),
  score: z.string(),
  mode: z.string().optional(),
});

const ParametersEstimatedSchema = z.object({
  value: z.string(),
  source: z.string().url(),
  source_label: z.string().optional(),
  method: z.string().optional(),
  posted: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  notes: z.string().optional(),
});

const ModelVariantSchema = z.object({
  name: z.string(),
  parameters: z.string().optional(),
  parameters_estimated: ParametersEstimatedSchema.optional(),
  active_parameters: z.string().optional(),
  notes: z.string().optional(),
});

const ModelDetailsSchema = z.object({
  architecture: z.enum(['dense', 'moe']).optional(),
  parameters: z.string().optional(),
  parameters_estimated: ParametersEstimatedSchema.optional(),
  active_parameters: z.string().optional(),
  context_window: z.number().optional(),
  languages: z.number().optional(),
  intelligence_index: z.number().optional(),
  // The version of Artificial Analysis's Intelligence Index this score
  // corresponds to. AA recalibrates the composite periodically; recording
  // the version makes it easy to spot stale entries on the next sweep.
  // Use the canonical AA notation, e.g. "AA v4.0".
  intelligence_index_version: z.string().optional(),
  // Superseded AAII readings, newest first. AA rescores models both within
  // a version (eval point releases) and across recalibrations; this keeps
  // the trail visible. `until` is the date we observed the replacement.
  // fetch-aa-intelligence appends here automatically on every rescore.
  intelligence_index_history: z.array(z.object({
    score: z.number(),
    version: z.string().optional(),
    until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  })).optional(),
  // AA's Openness Index — composite of model availability (weights + commercial
  // license) and transparency (data, methodology, code). Score is 0-100, always
  // a multiple of 1/18 ≈ 5.56. Per-checkpoint: the value here MUST come from the
  // same AA model entry whose intelligence_index we recorded, not the family max.
  openness_index: z.number().optional(),
  openness_index_version: z.string().optional(),
  // Training stage of this checkpoint / release:
  //   - `base`: raw pretrained checkpoint only (e.g. River-1-Base, Neo-Flash-Base, INTELLECT-5-mini)
  //   - `post-trained`: instruction/chat/RL-tuned model only (e.g. Claude, GPT-6, Grok 5)
  //   - `both`: release ships both base and post-trained checkpoints in one entry
  // Unset means unknown/unbackfilled (tri-state, like open_weights).
  stage: z.enum(['base', 'post-trained', 'both']).optional(),
  // Standardized cross-lab pretraining quality in bits per byte (BPB, LOWER IS BETTER),
  // sourced from Elie Bakouch's Pre-training Index (https://eliebak.com/pretraining-index).
  pretraining_index: z.number().positive().optional(),
  pretraining_index_version: z.string().optional(),
  // Whether the Pre-training Index score was measured on the raw `base`
  // checkpoint or on a `post`-trained checkpoint (post-training generally
  // shifts/degrades BPB relative to the base checkpoint).
  pretraining_index_kind: z.enum(['base', 'post']).optional(),
  pretraining_index_history: z.array(z.object({
    score: z.number().positive(),
    version: z.string().optional(),
    until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  })).optional(),
  // Standardized UncheatableEval BPB (lower is better), either from the
  // independent Pre-training Index (`unch-*` groups) or self-reported /
  // third-party aligned runs on the shared UncheatableEval corpus. Kept
  // strictly separate from pretraining_index because PTI mixes 50% curated
  // sources with 50% UncheatableEval.
  uncheatable_eval: z.object({
    overall: z.number().positive().optional(),
    code: z.number().positive().optional(),
    split: z.string().optional(),
    provenance: z.enum(['independent', 'self-reported', 'third-party']).optional(),
    precision: z.enum(['exact', 'chart-digitized']).optional(),
    // Measured mean BPB offset vs. PTI on shared anchor models (e.g. +0.002).
    harness_delta: z.number().optional(),
    source: z.string().url().optional(),
  }).optional(),
  // Tier-3 private held-out BPB evaluations paired against shared open anchor
  // models (e.g., Reflection Beam 2.0 3-set, River-1 Private Dec 2026 Set).
  // Never mixed into PTI/UE numeric sort columns; surfaced as paired anchor
  // deltas on /pretraining and in full on the model detail page.
  heldout_bpb: z.array(z.object({
    corpus: z.string(),
    domain: z.enum(['overall', 'code', 'papers', 'web', 'math']).optional(),
    bpb: z.number().positive(),
    checkpoint: z.enum(['base', 'base-recovered', 'post-trained']).optional(),
    provenance: z.enum(['independent', 'self-reported', 'third-party']),
    source: z.string().url().optional(),
    anchors: z.array(z.object({
      model: z.string(),
      label: z.string(),
      checkpoint: z.enum(['base', 'base-recovered', 'post-trained']).optional(),
      bpb: z.number().positive(),
    })).optional(),
  })).optional(),
  training_tokens: z.string().optional(),
  base_model: z.string().optional(),
  // Set to false when the model was NOT pretrained from scratch by the
  // releasing lab (post-trained, upscaled, or otherwise derived from an
  // external base). Only needed when base_model can't express it — e.g. the
  // base is untracked (Solar Pro 2 ← Phi-3-medium) or undisclosed/multiple
  // (Agnes 2.5 Pro). Models with this set to false, or whose base_model
  // resolves to another lab's output, are excluded from the home page's
  // Intelligence column (getTopIntelligence).
  pretrained_from_scratch: z.boolean().optional(),
  // Are the weights publicly downloadable? `true` whenever anyone can fetch
  // them, WHATEVER THE LICENCE — permissive (Apache/MIT/OpenMDW), community
  // (Llama/Gemma/Qwen), revenue-gated (Muse Spark Open notifies Meta above
  // $20M), non-commercial (ALoDLM, CC-BY-NC) and academic-only all count as
  // open. The licence restriction is real but belongs in `license`, and the
  // graded reading belongs in `openness_index` (AAOI); this field answers only
  // "can you download it".
  //
  // `false` means closed: API- or product-only (GPT, Claude, Gemini), or
  // weights that are *promised* but not yet released — Ling 3.1 Flash's
  // "open weights promised after the free-trial period" is closed until they
  // ship. A model can flip false->true later, so this needs re-checking rather
  // than being write-once.
  //
  // UNSET means unknown, never closed. ~616 of 796 models are unbackfilled at
  // introduction, and getTopIntelligence must not read a missing field as a
  // closed model. Leave it unset rather than guessing.
  //
  // Judge the LAB'S OWN release: a third party republishing a quantization
  // (nvidia/DeepSeek-V4.1-Flash-NVFP4) does not make the parent entry open.
  // Feeds the home page's Intelligence (open) column via getTopIntelligence.
  open_weights: z.boolean().optional(),
  // When weights followed the model launch, use the first confirmed public day.
  open_weights_date: z.string().date().optional(),
  variants: z.array(ModelVariantSchema).optional(),
  // Enhanced fields
  training_hardware: z.string().optional(),
  training_cost: z.string().optional(),
  training_time: z.string().optional(),
  optimizer: z.string().optional(),
  license: z.string().optional(),
  num_experts: z.number().optional(),
  top_k: z.number().optional(),
  benchmark_scores: z.array(BenchmarkScoreSchema).optional(),
}).refine(m => !m.open_weights_date || m.open_weights === true,
  'A weight release date requires open_weights: true');

const PaperDetailsSchema = z.object({
  arxiv: z.string().optional(),
  venue: z.string().optional(),
  // Enhanced fields
  // Author names are auto-linked to /people/<slug> by slugifying the name.
  // To disambiguate a same-named author who is NOT the person we track under
  // that slug (e.g. a common name like "Xiao Liu"), use the object form:
  //   { name: "Xiao Liu", slug: null }        -> render plain text, no link
  //   { name: "Xiao Liu", slug: "xiao-liu-x" } -> link to a specific person
  authors: z.array(z.union([
    z.string(),
    z.object({ name: z.string(), slug: z.string().nullable().optional() }),
  ])).optional(),
  pdf_url: z.string().url().optional(),
  code_url: z.string().url().optional(),
  huggingface_url: z.string().url().optional(),
});

const EvalDetailsSchema = z.object({
  num_tasks: z.number().optional(),
  num_questions: z.number().optional(),
  domains: z.array(z.string()).optional(),
  scoring_method: z.string().optional(),
  used_in: z.array(z.string()).optional(),
  leaderboard_url: z.string().url().optional(),
  saturation: z.string().optional(),
  top_scores: z.array(z.object({
    model: z.string(),
    score: z.string(),
    date: z.string().optional(),
  })).optional(),
  human_baseline: z.string().optional(),
  random_baseline: z.string().optional(),
});

const LibraryDetailsSchema = z.object({
  github: z.string().url(),
  // Enhanced fields
  language: z.string().optional(),
  framework: z.string().optional(),
  license: z.string().optional(),
  pip_package: z.string().optional(),
});

const DatasetDetailsSchema = z.object({
  github: z.string().url().optional(),
  url: z.string().url().optional(),
  // Enhanced fields
  size: z.string().optional(),
  format: z.string().optional(),
  languages: z.array(z.string()).optional(),
  license: z.string().optional(),
  huggingface_url: z.string().url().optional(),
});

const outputTypes = ['model', 'paper', 'blog', 'library', 'dataset', 'eval', 'announcement'] as const;

// A sub-output within a grouped entry
const SubOutputSchema = z.object({
  name: z.string(),
  type: z.enum(outputTypes),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  sources: z.array(LinkSchema).optional(),
  description: z.string().optional(),
  model: ModelDetailsSchema.optional(),
  paper: PaperDetailsSchema.optional(),
  eval: EvalDetailsSchema.optional(),
  library: LibraryDetailsSchema.optional(),
  dataset: DatasetDetailsSchema.optional(),
  notes: z.string().optional(),
});

// Simple output: has `type`, no `outputs`
const SimpleOutputSchema = z.object({
  name: z.string(),
  slug: z.string().regex(/^[a-z0-9._-]+$/, 'Slug must be lowercase alphanumeric with hyphens, dots, underscores'),
  lab: z.union([z.string(), z.array(z.string())]),
  type: z.enum(outputTypes),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  sources: z.array(LinkSchema).min(1),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  flagship: z.boolean().optional(),
  model: ModelDetailsSchema.optional(),
  paper: PaperDetailsSchema.optional(),
  eval: EvalDetailsSchema.optional(),
  library: LibraryDetailsSchema.optional(),
  dataset: DatasetDetailsSchema.optional(),
  related: z.array(z.string()).optional(),
  links: z.array(LinkSchema).optional(),
  notes: z.string().optional(),
});

// Grouped output: has `outputs`, no `type`
const GroupedOutputSchema = z.object({
  name: z.string(),
  slug: z.string().regex(/^[a-z0-9._-]+$/, 'Slug must be lowercase alphanumeric with hyphens, dots, underscores'),
  lab: z.union([z.string(), z.array(z.string())]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  sources: z.array(LinkSchema).min(1),
  description: z.string().optional(),
  tags: z.array(z.string()).optional(),
  flagship: z.boolean().optional(),
  outputs: z.array(SubOutputSchema).min(1),
  related: z.array(z.string()).optional(),
  links: z.array(LinkSchema).optional(),
  notes: z.string().optional(),
});

export const OutputSchema = z.union([SimpleOutputSchema, GroupedOutputSchema]);

export type Lab = z.infer<typeof LabSchema>;
export type SimpleOutput = z.infer<typeof SimpleOutputSchema>;
export type GroupedOutput = z.infer<typeof GroupedOutputSchema>;
export type SubOutput = z.infer<typeof SubOutputSchema>;
export type Output = z.infer<typeof OutputSchema>;

// --- Metrics ---

export interface MetricsEntry {
  github_stars?: number;
  github_forks?: number;
  hf_downloads?: number;
  hf_likes?: number;
  citations?: number;
  fetched_at: string;
}

// Type guards and helpers
export function isGrouped(output: Output): output is GroupedOutput {
  return 'outputs' in output && Array.isArray(output.outputs);
}

export function getOutputTypes(output: Output): string[] {
  if (isGrouped(output)) {
    return [...new Set(output.outputs.map(o => o.type))];
  }
  return [output.type];
}
