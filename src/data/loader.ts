import { readFileSync, existsSync } from 'fs';
import { globSync } from 'glob';
import { parse } from 'yaml';
import { LabSchema, OutputSchema, isGrouped, type Lab, type Output, type SimpleOutput, type MetricsEntry } from '../schema.js';
import { parseScaleToBillions, parseScaleToTrillions } from '../lib/scale.js';

export type OutputWithMeta = Output & { _labSlug: string; _metrics?: MetricsEntry };

export interface NewsItem {
  _kind: 'news';
  _labSlug: string;
  title: string;
  url: string;
  source?: string;
  date: string;
  labName: string;
}

export type TimelineItem =
  | (OutputWithMeta & { _kind: 'output' })
  | NewsItem;

let _labs: Lab[] | null = null;
let _outputs: OutputWithMeta[] | null = null;
let _metrics: Record<string, MetricsEntry> | null = null;

// In dev mode, don't cache — re-read YAML on every request so changes
// are picked up without restarting the dev server
const isDev = import.meta.env?.DEV ?? false;
function clearCacheIfDev() {
  if (isDev) { _labs = null; _outputs = null; _metrics = null; }
}

function loadLabs(): Lab[] {
  if (_labs) return _labs;
  const files = globSync('data/labs/*.yaml').sort();
  _labs = files.map((file) => {
    const raw = readFileSync(file, 'utf-8');
    return LabSchema.parse(parse(raw));
  });
  return _labs;
}

function loadMetrics(): Record<string, MetricsEntry> {
  if (_metrics) return _metrics;
  const path = 'data/metrics.json';
  if (existsSync(path)) {
    _metrics = JSON.parse(readFileSync(path, 'utf-8'));
  } else {
    _metrics = {};
  }
  return _metrics!;
}

function loadOutputs(): OutputWithMeta[] {
  if (_outputs) return _outputs;
  const files = globSync('data/outputs/**/*.yaml').sort();
  const metrics = loadMetrics();
  _outputs = files.map((file) => {
    const raw = readFileSync(file, 'utf-8');
    const output = OutputSchema.parse(parse(raw));
    const dirSlug = file.split('/').at(-2)!;
    const key = `${dirSlug}/${output.slug}`;
    const m = metrics[key];
    return { ...output, _labSlug: dirSlug, ...(m ? { _metrics: m } : {}) };
  });
  return _outputs;
}

export function getAllLabs(): Lab[] {
  clearCacheIfDev();
  return loadLabs();
}

export function getLabBySlug(slug: string): Lab | undefined {
  return loadLabs().find((l) => l.slug === slug);
}

export function getLabsGroupedByType(): Record<string, Lab[]> {
  const groups: Record<string, Lab[]> = {};
  for (const lab of loadLabs()) {
    const type = lab.type ?? 'other';
    if (!groups[type]) groups[type] = [];
    groups[type].push(lab);
  }
  return groups;
}

export function getOutputsForLab(labSlug: string): OutputWithMeta[] {
  return loadOutputs()
    .filter((o) => {
      const labs = Array.isArray(o.lab) ? o.lab : [o.lab];
      return labs.includes(labSlug);
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function getAllOutputsChronological(): OutputWithMeta[] {
  clearCacheIfDev();
  return [...loadOutputs()].sort((a, b) => b.date.localeCompare(a.date));
}

export function getOutputBySlug(labSlug: string, slug: string): OutputWithMeta | undefined {
  // First try canonical (file directory) match
  const canonical = loadOutputs().find((o) => o._labSlug === labSlug && o.slug === slug);
  if (canonical) return canonical;
  // For multi-lab outputs, also match by any lab in the lab array
  return loadOutputs().find((o) => {
    if (o.slug !== slug) return false;
    const labs = Array.isArray(o.lab) ? o.lab : [o.lab];
    return labs.includes(labSlug);
  });
}

/** Count outputs for a lab. Grouped entries count as 1. */
export function getOutputCount(labSlug: string): number {
  return getOutputsForLab(labSlug).length;
}

/** Get the primary display type(s) for an output */
export function getOutputTypes(output: Output): string[] {
  if (isGrouped(output)) {
    return [...new Set(output.outputs.map(o => o.type))];
  }
  return [output.type];
}

const parseParamsToBillions = parseScaleToBillions;

// ─── Type-specific facets for filter/sort row attributes ────────────────

export interface ModelFacets {
  /** Comma-joined union of architectures across all model units, e.g. "dense,moe". */
  arch: string;
  /** Max parameters in billions across units, variants, and estimates. 0 = none. */
  paramsB: number;
  /** Where the max came from: '' = a unit's reported top-level value. */
  paramsSrc: '' | 'variant' | 'estimate';
  /** Max active parameters in billions across units and variants. */
  aparamsB: number;
  aparamsSrc: '' | 'variant';
  /** Max training tokens in trillions across units. */
  tokensT: number;
  /** Max context window across units. */
  ctx: number;
  /** Best intelligence_index across units, ranked by AAII tier first (a v5
   * score beats any v4 score) — see aaiiTier. 0 when no tier-1+ score. */
  intel: number;
  /** aaiiTier of `intel`: 2 = current AA v5, 1 = legacy v4.x fallback. */
  intelTier: number;
  /** Max openness_index across units (all values are AAOI v1.0). */
  openness: number;
  /**
   * Union of training stages across model units, as a sorted comma-joined set
   * of `base` and/or `post-trained`. A unit with `stage: 'both'` contributes
   * both tokens so filtering by `base` surfaces both base-only and combined
   * base+post releases. Empty when unset (unknown).
   */
  stage: string;
  /** Best (lowest) Pre-training Index BPB across units. 0 when unscored. */
  pretrain: number;
  /** Whether `pretrain` was measured on a `base` or `post` checkpoint. */
  pretrainKind: '' | 'base' | 'post';
  /**
   * Union of weight availability across model units, as a sorted
   * comma-joined set — `open`, `closed`, or `closed,open`. Same containment
   * semantics as `arch`: the question is "does this release CONTAIN a model
   * whose weights are downloadable", so a family shipping an open small model
   * beside an API-only flagship matches both filters, deliberately. Empty when
   * no unit records `open_weights`, which keeps unknown out of both.
   */
  openWeights: string;
}

/**
 * AAII comparability tiers. AA recalibrates the composite between major
 * versions, so a v5 score and a v4.3.2 score are on different scales and are
 * never ranked against each other: a current-version reading (tier 2) always
 * outranks a legacy one (tier 1) whatever the numbers, and the legacy one is
 * shown with a "v4" marker. Pre-v4 tags are tier 0 (excluded).
 * When AA v5 launched (2026-10-27) it had rescored only 76 models, so most
 * labs fall back to tier 1 until the sync picks up their rescore.
 */
export const AAII_CURRENT_PREFIX = 'AA v5';
export const AAII_LEGACY_PREFIX = 'AA v4';
export function aaiiTier(version?: string): 0 | 1 | 2 {
  const v = version ?? '';
  if (v.startsWith(AAII_CURRENT_PREFIX)) return 2;
  if (v.startsWith(AAII_LEGACY_PREFIX)) return 1; // incl. "AA v4.0 (delisted …)": still v4-comparable
  return 0;
}
/** True when (tier, score) a outranks b. */
function aaiiBeats(aTier: number, aScore: number, bTier: number, bScore: number): boolean {
  return aTier !== bTier ? aTier > bTier : aScore > bScore;
}

/**
 * Containment semantics for timeline filtering/sorting: "this release
 * contains a model with X". Categorical facets union across all model units
 * in the file; numeric facets take the file-wide max across units, variants,
 * and third-party estimates (same semantics as getLargestModel / the home
 * Scale facet). Display surfaces mark variant/estimate-derived values so the
 * top-level-anchoring convention isn't violated silently.
 */
export function getModelFacets(output: Output): ModelFacets | null {
  const blocks = isGrouped(output)
    ? output.outputs.filter(o => o.model).map(o => o.model!)
    : output.model ? [output.model] : [];
  if (blocks.length === 0) return null;

  const archSet = new Set<string>();
  let paramsB = 0;
  let paramsSrc: ModelFacets['paramsSrc'] = '';
  let aparamsB = 0;
  let aparamsSrc: ModelFacets['aparamsSrc'] = '';
  let tokensT = 0;
  let ctx = 0;
  let intel = 0;
  let intelTier = 0;
  let openness = 0;
  const stageSet = new Set<string>();
  let pretrain = 0;
  let pretrainKind: ModelFacets['pretrainKind'] = '';
  const weightSet = new Set<string>();

  function considerParams(value: string | undefined, src: ModelFacets['paramsSrc']) {
    const b = parseScaleToBillions(value);
    if (b > paramsB) { paramsB = b; paramsSrc = src; }
  }
  function considerAparams(value: string | undefined, src: ModelFacets['aparamsSrc']) {
    const b = parseScaleToBillions(value);
    if (b > aparamsB) { aparamsB = b; aparamsSrc = src; }
  }

  for (const m of blocks) {
    if (m.architecture) archSet.add(m.architecture);
    considerParams(m.parameters, '');
    considerParams(m.parameters_estimated?.value, 'estimate');
    considerAparams(m.active_parameters, '');
    for (const v of m.variants ?? []) {
      considerParams(v.parameters, 'variant');
      considerParams(v.parameters_estimated?.value, 'estimate');
      considerAparams(v.active_parameters, 'variant');
    }
    tokensT = Math.max(tokensT, parseScaleToTrillions(m.training_tokens));
    ctx = Math.max(ctx, m.context_window ?? 0);
    const tier = aaiiTier(m.intelligence_index_version);
    if (tier > 0 && m.intelligence_index && aaiiBeats(tier, m.intelligence_index, intelTier, intel)) {
      intel = m.intelligence_index;
      intelTier = tier;
    }
    openness = Math.max(openness, m.openness_index ?? 0);
    if (m.stage === 'base') stageSet.add('base');
    else if (m.stage === 'post-trained') stageSet.add('post-trained');
    else if (m.stage === 'both') { stageSet.add('base'); stageSet.add('post-trained'); }
    if (m.pretraining_index && m.pretraining_index > 0) {
      if (pretrain === 0 || m.pretraining_index < pretrain ||
          (m.pretraining_index === pretrain && m.pretraining_index_kind === 'base' && pretrainKind === 'post')) {
        pretrain = m.pretraining_index;
        pretrainKind = m.pretraining_index_kind ?? '';
      }
    }
    // Strictly boolean: an unset field means unknown and must not be read as
    // either value, or every unbackfilled model would silently join a filter.
    if (m.open_weights === true) weightSet.add('open');
    else if (m.open_weights === false) weightSet.add('closed');
  }

  return {
    arch: [...archSet].sort().join(','),
    paramsB, paramsSrc, aparamsB, aparamsSrc, tokensT, ctx, intel, intelTier, openness,
    stage: [...stageSet].sort().join(','),
    pretrain, pretrainKind,
    openWeights: [...weightSet].sort().join(','),
  };
}

export interface EvalFacets {
  /** Max num_questions across eval units. 0 = unknown. */
  questions: number;
  /** Max num_tasks across eval units. 0 = unknown. */
  tasks: number;
}

/** Containment semantics, same as getModelFacets — max across eval units. */
export function getEvalFacets(output: Output): EvalFacets | null {
  const blocks = isGrouped(output)
    ? output.outputs.filter(o => o.eval).map(o => o.eval!)
    : output.eval ? [output.eval] : [];
  if (blocks.length === 0) return null;
  let questions = 0;
  let tasks = 0;
  for (const e of blocks) {
    questions = Math.max(questions, e.num_questions ?? 0);
    tasks = Math.max(tasks, e.num_tasks ?? 0);
  }
  return { questions, tasks };
}

interface ParamsEstimateMeta {
  source: string;
  source_label?: string;
  method?: string;
  posted?: string;
  notes?: string;
}

export interface HomeModel {
  slug: string;
  labSlug: string;
  name: string;
  subName?: string;
  date: string;
  model: NonNullable<SimpleOutput['model']>;
}

// Flatten once, retaining the canonical link and the individual release day.
// Input order is significant for ties (getOutputsForLab is newest first).
export function homeModels(outputs: OutputWithMeta[]): HomeModel[] {
  const models: HomeModel[] = [];
  for (const output of outputs) {
    const name = output.name.replace(/:.*$/, '').replace(/\s*\(.*$/, '').trim();
    for (const sub of isGrouped(output) ? output.outputs : [output]) {
      if (!sub.model) continue;
      models.push({
        slug: output.slug, labSlug: output._labSlug, name,
        subName: isGrouped(output) ? sub.name : undefined,
        date: sub.date ?? output.date, model: sub.model,
      });
    }
  }
  return models;
}

export interface LargestModel {
  name: string;
  params: string;
  paramsB: number;
  slug: string;
  labSlug: string;
  estimated: boolean;
  estimate?: ParamsEstimateMeta;
}

/** Get the largest model for a lab — picks max(reported, estimated) per variant, then max across all. */
export function getLargestModel(labSlug: string): LargestModel | null {
  return largestModel(homeModels(getOutputsForLab(labSlug)));
}

export function largestModel(models: HomeModel[], asOf?: string): LargestModel | null {
  let best: LargestModel | null = null;

  function check(
    displayName: string,
    params: string | undefined,
    paramsEst: { value: string; source: string; source_label?: string; method?: string; posted?: string; notes?: string } | undefined,
    outputSlug: string,
    outLabSlug: string,
  ) {
    if (asOf && paramsEst?.posted && paramsEst.posted > asOf) paramsEst = undefined;
    const b = parseParamsToBillions(params);
    const bEst = parseParamsToBillions(paramsEst?.value);
    let chosen: { paramsStr: string; paramsB: number; estimated: boolean } | null = null;
    if (b >= bEst && b > 0) {
      chosen = { paramsStr: params!, paramsB: b, estimated: false };
    } else if (bEst > 0) {
      chosen = { paramsStr: paramsEst!.value, paramsB: bEst, estimated: true };
    }
    if (!chosen) return;
    if (best && chosen.paramsB <= best.paramsB) return;
    best = {
      name: displayName,
      params: chosen.paramsStr,
      paramsB: chosen.paramsB,
      slug: outputSlug,
      labSlug: outLabSlug,
      estimated: chosen.estimated,
      estimate: chosen.estimated ? {
        source: paramsEst!.source,
        source_label: paramsEst!.source_label,
        method: paramsEst!.method,
        posted: paramsEst!.posted,
        notes: paramsEst!.notes,
      } : undefined,
    };
  }

  for (const { date, name, model, slug, labSlug } of models) {
    if (asOf && date > asOf) continue;
    check(name, model.parameters, model.parameters_estimated, slug, labSlug);
    for (const v of model.variants ?? []) {
      check(name, v.parameters, v.parameters_estimated, slug, labSlug);
    }
  }
  return best;
}

export interface TopIntelligence {
  score: number;
  /** aaiiTier of `score`: 2 = AA v5, 1 = legacy v4.x fallback (marked in the UI). */
  tier: number;
  name: string;
  slug: string;
  labSlug: string;
  /** Release date (YYYY-MM-DD) of the checkpoint holding the top AAII score. */
  date: string;
  openness?: number;
  opennessVersion?: string;
  /**
   * The same reading restricted to models with `open_weights: true`, for the
   * home table's Intelligence (open) column. Absent when the lab has no
   * AAII-scored open model.
   *
   * `open_weights` is deliberately tri-state: unset means *unknown*, and an
   * unknown model must not be treated as either. At introduction 404 of 1006
   * model units are unset, so reading missing-as-open would invent scores and
   * reading missing-as-closed would hide real ones. Only an explicit `true`
   * qualifies.
   */
  open?: { score: number; tier: number; name: string; slug: string; labSlug: string; date: string };
}

export interface ResolvedBaseModel {
  name: string;
  slug: string;
  url: string;
  labSlugs: string[];
  labNames: string[];
  pretrainedFromScratch?: boolean;
  /** True if any ancestor in the `base_model` chain is from another lab or marked `pretrained_from_scratch: false`. */
  hasExternalAncestor: boolean;
  externalRootName?: string;
  externalRootLabNames: string[];
}

/**
 * Resolve a `base_model` slug to its output name, link URL, owning lab(s), and
 * full multi-hop provenance (walking up `base_model` ancestors so e.g.
 * `sage-med → intern-s2-preview → qwen3.5` is recognized as externally derived
 * from Alibaba rather than in-house).
 */
export function resolveBaseModel(slug: string, ownerLabSlugs: string[] = []): ResolvedBaseModel | null {
  const outputs = loadOutputs();
  const bySlug = new Map(outputs.map((o) => [o.slug, o]));
  const first = bySlug.get(slug);
  if (!first) return null;

  const labSlugs = Array.isArray(first.lab) ? first.lab : [first.lab];
  const labNames = labSlugs.map((s) => getLabBySlug(s)?.name ?? s);
  const pfs = !isGrouped(first) ? first.model?.pretrained_from_scratch : undefined;

  let hasExternalAncestor = false;
  let externalRootName: string | undefined;
  let externalRootLabNames: string[] = [];

  const visited = new Set<string>();
  let cur: OutputWithMeta | undefined = first;
  while (cur && !visited.has(cur.slug)) {
    visited.add(cur.slug);
    const curLabs = Array.isArray(cur.lab) ? cur.lab : [cur.lab];
    const curModel: SimpleOutput['model'] = !isGrouped(cur) ? cur.model : undefined;
    const isExternalLab =
      ownerLabSlugs.length > 0 && !curLabs.some((s) => ownerLabSlugs.includes(s));

    if (isExternalLab) {
      hasExternalAncestor = true;
      externalRootName = cur.name;
      externalRootLabNames = curLabs.map((s) => getLabBySlug(s)?.name ?? s);
      break;
    }
    if (curModel?.pretrained_from_scratch === false) {
      hasExternalAncestor = true;
      if (!curModel.base_model) break;
    }
    cur = curModel?.base_model ? bySlug.get(curModel.base_model) : undefined;
  }

  return {
    name: first.name,
    slug: first.slug,
    url: `/outputs/${first._labSlug}/${first.slug}`,
    labSlugs,
    labNames,
    pretrainedFromScratch: pfs,
    hasExternalAncestor,
    externalRootName,
    externalRootLabNames,
  };
}

/**
 * Get the highest intelligence_index score across all outputs for a lab.
 * Ranked by AAII tier first, then score — same rule as the timeline's
 * Intelligence facet (getModelFacets): a lab's best v5 score wins over any v4
 * score, and a lab with no v5 score falls back to its best v4 score, which
 * the table marks. Pre-v4 scores don't count. The result also surfaces an
 * openness reading: per the rule in
 * AGENTS.md, we pick the highest-AAII model that also has an openness_index
 * set ("Option C" — see issue #42). AA's openness coverage drifts behind the
 * latest AAII checkpoints, so always preferring the absolute top-AAII would
 * leave the openness slot empty for many labs.
 *
 * Only models the lab pretrained from scratch count toward its slot: a model
 * whose base_model resolves to another lab's output (Llama-Nemotron ← Llama
 * 3.1) or has an external ancestor is skipped. Same-lab derivation
 * (Kimi K2.5 ← Kimi K2) still counts.
 */
export function getTopIntelligence(labSlug: string): TopIntelligence | null {
  return topIntelligence(rankableModels(labSlug, homeModels(getOutputsForLab(labSlug))));
}

// Provenance is a property of the checkpoint, independent of the selected day.
export function rankableModels(labSlug: string, models: HomeModel[]): HomeModel[] {
  return models.filter(({ model }) => {
    if (!model.intelligence_index || model.pretrained_from_scratch === false) return false;
    if (!model.base_model) return true;
    const base = resolveBaseModel(model.base_model, [labSlug]);
    return !!base && !base.hasExternalAncestor && base.labSlugs.includes(labSlug);
  });
}

export function topIntelligence(models: HomeModel[]): TopIntelligence | null {
  let topAaii: TopIntelligence | null = null;
  let topWithOpenness: TopIntelligence | null = null;
  let topOpen: { score: number; tier: number; name: string; slug: string; labSlug: string; date: string } | null = null;

  for (const { model, name, slug, labSlug, date } of models) {
    const { intelligence_index: score, intelligence_index_version: version,
      openness_index: openness, openness_index_version: opennessVersion } = model;
    const tier = aaiiTier(version);
    if (!score || tier === 0) continue;
    const entry: TopIntelligence = {
      score, tier, name, slug, labSlug, date,
      openness, opennessVersion,
    };
    if (!topAaii || aaiiBeats(tier, score, topAaii.tier, topAaii.score)) topAaii = entry;
    if (openness !== undefined && (!topWithOpenness || aaiiBeats(tier, score, topWithOpenness.tier, topWithOpenness.score))) {
      topWithOpenness = entry;
    }
    // Strictly `=== true`: see the `open` field's comment. The from-scratch and
    // AA-v4 filters above apply here too, by construction, so the two
    // intelligence columns can never disagree about which models are eligible.
    if (model.open_weights === true && (!topOpen || aaiiBeats(tier, score, topOpen.tier, topOpen.score))) {
      topOpen = { score, tier, name, slug, labSlug, date };
    }
  }

  // The intelligence slot is anchored on the absolute top-AAII model;
  // the openness slot pulls from whichever AAII-scored model happens to
  // also have an AAOI value (may or may not be the same row).
  if (!topAaii) return null;
  return {
    ...topAaii,
    openness: topWithOpenness?.openness,
    opennessVersion: topWithOpenness?.opennessVersion,
    open: topOpen ?? undefined,
  };
}

export interface TopPretraining {
  /** Lowest (best) Pre-training Index bits-per-byte score for this lab. */
  score: number;
  version?: string;
  /** Whether measured on a raw `base` checkpoint or a `post`-trained fallback. */
  kind?: 'base' | 'post';
  name: string;
  slug: string;
  labSlug: string;
  date: string;
}

/**
 * Filter to models pretrained from scratch by `labSlug` that carry a
 * Pre-training Index reading — exact same provenance gate as rankableModels so
 * external-base fine-tunes never claim another lab's pretraining BPB.
 */
export function rankablePretrainingModels(labSlug: string, models: HomeModel[]): HomeModel[] {
  return models.filter(({ model }) => {
    if (!model.pretraining_index || model.pretraining_index <= 0 || model.pretrained_from_scratch === false) return false;
    if (!model.base_model) return true;
    const base = resolveBaseModel(model.base_model, [labSlug]);
    return !!base && !base.hasExternalAncestor && base.labSlugs.includes(labSlug);
  });
}

export function topPretraining(models: HomeModel[]): TopPretraining | null {
  let best: TopPretraining | null = null;
  for (const { model, name, slug, labSlug, date } of models) {
    const score = model.pretraining_index;
    if (!score || score <= 0) continue;
    const kind = model.pretraining_index_kind;
    if (
      !best ||
      score < best.score ||
      (score === best.score && kind === 'base' && best.kind === 'post')
    ) {
      best = {
        score,
        version: model.pretraining_index_version,
        kind,
        name,
        slug,
        labSlug,
        date,
      };
    }
  }
  return best;
}

export function getTopPretraining(labSlug: string): TopPretraining | null {
  return topPretraining(rankablePretrainingModels(labSlug, homeModels(getOutputsForLab(labSlug))));
}

export function getAllNewsChronological(): NewsItem[] {
  clearCacheIfDev();
  const labs = loadLabs();
  const items: NewsItem[] = [];
  for (const lab of labs) {
    if (!lab.news) continue;
    for (const n of lab.news) {
      items.push({
        _kind: 'news',
        _labSlug: lab.slug,
        title: n.title,
        url: n.url,
        source: n.source,
        date: n.date,
        labName: lab.name,
      });
    }
  }
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export function getAllTimelineItems(): TimelineItem[] {
  clearCacheIfDev();
  const outputs: TimelineItem[] = [...loadOutputs()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(o => ({ ...o, _kind: 'output' as const }));
  const news = getAllNewsChronological();
  // Merge two sorted-descending arrays in O(n+m)
  const merged: TimelineItem[] = [];
  let i = 0, j = 0;
  while (i < outputs.length && j < news.length) {
    if (outputs[i].date >= news[j].date) {
      merged.push(outputs[i++]);
    } else {
      merged.push(news[j++]);
    }
  }
  while (i < outputs.length) merged.push(outputs[i++]);
  while (j < news.length) merged.push(news[j++]);
  return merged;
}

// --- Person pages ---

export interface PersonAffiliation {
  labSlug: string;
  labName: string;
  role?: string;
  formerly?: string;
  current: boolean;
}

export interface PersonWithLabs {
  slug: string;
  name: string;
  description?: string;
  url?: string;
  urls?: { label: string; url: string }[];
  affiliations: PersonAffiliation[];
}

export function slugifyName(name: string): string {
  return name
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // strip accents
    .replace(/\s*\(.*?\)\s*/g, '') // remove parenthetical (e.g., Chinese chars)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getAllPeople(): PersonWithLabs[] {
  clearCacheIfDev();
  const labs = loadLabs();
  const bySlug = new Map<string, PersonWithLabs>();

  for (const lab of labs) {
    if (!lab.people) continue;
    for (const p of lab.people) {
      const slug = p.slug || slugifyName(p.name);
      const isCurrent = !p.role || !/(former|departed|now at)/i.test(p.role);

      const existing = bySlug.get(slug);
      if (existing) {
        // Merge: add this lab's affiliation
        existing.affiliations.push({
          labSlug: lab.slug,
          labName: lab.name,
          role: p.role,
          formerly: p.formerly,
          current: isCurrent,
        });
        // Prefer richer data
        if (!existing.url && p.url) existing.url = p.url;
        if (!existing.description && p.description) existing.description = p.description;
        if (p.urls) {
          const existingLabels = new Set((existing.urls || []).map(u => u.label));
          for (const u of p.urls) {
            if (!existingLabels.has(u.label)) {
              existing.urls = existing.urls || [];
              existing.urls.push(u);
            }
          }
        }
      } else {
        bySlug.set(slug, {
          slug,
          name: p.name,
          description: p.description,
          url: p.url,
          urls: p.urls ? [...p.urls] : undefined,
          affiliations: [{
            labSlug: lab.slug,
            labName: lab.name,
            role: p.role,
            formerly: p.formerly,
            current: isCurrent,
          }],
        });
      }
    }
  }

  return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function getPersonBySlug(slug: string): PersonWithLabs | undefined {
  return getAllPeople().find(p => p.slug === slug);
}

export function getOutputsForPerson(personName: string): OutputWithMeta[] {
  // Extract the core name parts for matching (no parenthetical characters)
  const coreName = personName.replace(/\s*\(.*?\)\s*/g, '').trim();
  const parts = coreName.split(/\s+/);
  if (parts.length < 2) return [];

  return loadOutputs().filter(o => {
    const desc = o.description || '';
    // Require full name match (both parts) to avoid false positives with short names
    return desc.includes(coreName);
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
}

export function getNewsForPerson(personName: string): NewsItem[] {
  const coreName = personName.replace(/\s*\(.*?\)\s*/g, '').trim();
  const parts = coreName.split(/\s+/);
  if (parts.length < 2) return [];

  const results: NewsItem[] = [];
  for (const lab of loadLabs()) {
    if (!lab.news) continue;
    for (const n of lab.news) {
      if (n.title.includes(coreName)) {
        results.push({
          _kind: 'news',
          _labSlug: lab.slug,
          title: n.title,
          url: n.url,
          source: n.source,
          date: n.date,
          labName: lab.name,
        });
      }
    }
  }
  return results.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
}

export { isGrouped };
