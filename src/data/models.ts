import { getAllOutputsChronological, getLabBySlug, aaiiTier, isGrouped } from './loader';
import { progressFor } from './progress';
import { parseScaleToBillions, parseScaleToTrillions } from '../lib/scale';
import type { FilterDimension, FormatToken } from '../lib/filters/types';
import type { SimpleOutput } from '../schema';

type Model = NonNullable<SimpleOutput['model']>;

// The pinned name column includes the primary lab. Keep column IDs stable for saved URLs.
export const columns = {
  name: 'Model',
  stage: 'Stage',
  date: 'Released',
  intel: 'AAII',
  progress: 'Progress',
  total: 'Total',
  active: 'Active',
  arch: 'Architecture',
  context: 'Context',
  weights: 'Weights',
  lab: 'Lab',
  region: 'Region',
  type: 'Lab type',
  license: 'License',
  openness: 'AAOI',
  pti: 'PTI v0',
  ue: 'UE Overall',
  code: 'UE Code',
  paired: 'Paired BPB',
  tokens: 'Training tokens',
  experts: 'Experts',
  topk: 'Top K',
  base: 'Base model',
  hardware: 'Hardware',
  cost: 'Training cost',
  duration: 'Training time',
  optimizer: 'Optimizer',
  languages: 'Languages',
  variants: 'Variants',
  benchmarks: 'Benchmarks',
};
export type Key = keyof typeof columns;

const stages = { base: 'Base', 'post-trained': 'Final', both: 'Both', unknown: 'Unknown' };
const regions: Record<string, string> = {
  usa: 'USA',
  uk: 'UK',
  uae: 'UAE',
  korea: 'South Korea',
  hongkong: 'Hong Kong',
  'saudi-arabia': 'Saudi Arabia',
};
const title = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);

function stageFor(m: Model, name: string, mode?: string, links: string[] = []) {
  if (m.stage) return m.stage;
  // An explicit chat/instruction checkpoint or reasoning mode indicates a final
  // model. Do not use the presence of a score, base_model or weight status.
  const tuned = /\b(instruct|chat|instruction.tuned|post.trained|thinking|reasoning|xhigh|adaptive)\b/i;
  const checkpoints = links.flatMap((url) => {
    const match = url.match(/^https:\/\/huggingface\.co\/[^/]+\/([^/?#]+)\/?$/);
    return match ? [match[1]] : [];
  });
  const names = [name, ...(m.variants?.map((v) => v.name) ?? []), ...checkpoints];
  const base = names.some((n) => /\bbase$/i.test(n));
  if (
    names.some((n) => tuned.test(n)) ||
    tuned.test(mode ?? '') ||
    /\((?:max|high|medium)(?:\)|,)/i.test(mode ?? '')
  )
    return base ? 'both' : 'post-trained';
  return 'unknown';
}

function heldout(m: Model) {
  const readings = m.heldout_bpb ?? [];
  const primary =
    readings.find((r) => r.domain === 'overall' && r.anchors?.length) ??
    readings.find((r) => r.anchors?.length) ??
    readings[0];
  if (!primary) return;
  const deltas = (primary.anchors ?? []).map((a) => {
    const delta = primary.bpb - a.bpb;
    return (delta < 0 ? '−' : '+') + Math.abs(delta).toFixed(3) + ' vs ' + a.label;
  });
  return [primary.corpus, primary.provenance, primary.bpb.toFixed(4), ...deltas].join(' · ');
}

// Keep eligibility and the Has score filter on the same checkpoint and measurements.
export function scoreCoverage(m: Model, progress?: number) {
  const readings = {
    pti: m.pretraining_index,
    ue: m.uncheatable_eval?.overall,
    code: m.uncheatable_eval?.code,
    paired: m.heldout_bpb?.[0]?.bpb,
    intel: m.intelligence_index,
    progress,
  };
  return Object.entries(readings).filter(([, n]) => Number.isFinite(n)).map(([key]) => key);
}

export function modelRows() {
  return getAllOutputsChronological().flatMap((output) => {
    const slug = output._labSlug;
    const lab = getLabBySlug(slug)!;
    return (isGrouped(output) ? output.outputs : [output]).flatMap((unit, i) => {
      if (unit.type !== 'model') return [];
      const m: Model = unit.model ?? {};
      const grouped = isGrouped(output);
      const name = unit.name;
      const progress = progressFor(slug, output.slug, grouped ? name : undefined);
      const coverage = scoreCoverage(m, progress?.score);
      if (!coverage.length) return [];
      if (m.intelligence_index_history?.length) coverage.push('history');
      const stage = stageFor(
        m,
        name,
        progress?.name,
        unit.sources?.map((s) => s.url),
      );
      const weights = m.open_weights == null ? 'unknown' : m.open_weights ? 'open' : 'closed';
      const estimate = !m.parameters && m.parameters_estimated;
      const total = m.parameters ?? (estimate ? '~' + estimate.value : undefined);
      const ue = m.uncheatable_eval;
      const provenance =
        ue?.provenance ?? (ue && m.pretraining_index ? 'independent' : ue ? 'self-reported' : undefined);
      const marks = [
        provenance === 'third-party' ? '3rd' : provenance === 'self-reported' ? 'self' : '',
        /filter/i.test(ue?.split ?? '') ? 'filt' : '',
        m.pretraining_index_kind === 'post' ? 'pt' : '',
      ].filter(Boolean);
      const bpb = (n?: number) =>
        n == null
          ? undefined
          : [...marks, (ue?.precision === 'chart-digitized' ? '~' : '') + n.toFixed(3)].join(' ');
      const tier = aaiiTier(m.intelligence_index_version);
      const label = tier === 2 ? '' : tier === 1 ? 'v4 ' : 'legacy ';
      const values = {
        name,
        lab: lab.name,
        region: regions[lab.region] ?? title(lab.region),
        type: title(lab.type ?? 'other'),
        date: unit.date ?? output.date,
        stage: stages[stage],
        weights: title(weights),
        arch: m.architecture === 'moe' ? 'MoE' : m.architecture ? 'Dense' : undefined,
        total,
        active: m.active_parameters,
        tokens: m.training_tokens,
        context: m.context_window?.toLocaleString('en-US'),
        license: m.license,
        experts: m.num_experts,
        topk: m.top_k,
        base: m.base_model,
        hardware: m.training_hardware,
        cost: m.training_cost,
        duration: m.training_time,
        optimizer: m.optimizer,
        languages: m.languages,
        openness: m.openness_index,
        variants: m.variants?.length,
        benchmarks: m.benchmark_scores?.length,
        intel: m.intelligence_index == null ? undefined : label + m.intelligence_index,
        progress: progress?.score,
        pti: m.pretraining_index
          ? (m.pretraining_index_kind === 'post' ? 'pt ' : '') + m.pretraining_index.toFixed(3)
          : undefined,
        ue: bpb(ue?.overall),
        code: bpb(ue?.code),
        paired: heldout(m),
      } satisfies Record<Key, string | number | undefined>;
      const raw = {
        ...values,
        flagship: output.flagship ? 'yes' : 'no',
        stage,
        lab: slug,
        region: lab.region,
        type: lab.type ?? 'other',
        weights,
        arch: m.architecture,
        total: parseScaleToBillions(total) || undefined,
        active: parseScaleToBillions(m.active_parameters) || undefined,
        tokens: parseScaleToTrillions(m.training_tokens) || undefined,
        context: m.context_window,
        intel: m.intelligence_index,
        pti: m.pretraining_index,
        ue: ue?.overall,
        code: ue?.code,
        license: m.license?.replaceAll(',', '，'),
        provenance,
        coverage: coverage.join(','),
      };
      const data: Record<string, string> = Object.fromEntries(
        Object.entries(raw)
          .filter(([, v]) => v != null)
          .map(([k, v]) => [k, String(v)]),
      );
      const ueNote = [
        provenance,
        ue?.split,
        ue?.precision,
        ue?.harness_delta != null ? 'Harness delta ' + ue.harness_delta : '',
      ]
        .filter(Boolean)
        .join(' · ');
      return [
        {
          values,
          data,
          tier,
          inferred: !m.stage && stage !== 'unknown',
          href: `/outputs/${slug}/${output.slug}` + (grouped ? '#unit-' + i : ''),
          pretraining: !!(stage === 'base' || stage === 'both' || m.pretraining_index || ue || values.paired),
          history: m.intelligence_index_history,
          version: m.intelligence_index_version,
          notes: {
            ue: ueNote,
            code: ueNote,
            progress: progress?.name,
            intel: m.intelligence_index_version,
            openness: m.openness_index_version,
            pti: m.pretraining_index_version,
            total: estimate ? estimate.notes : undefined,
          },
          estimate: estimate ? estimate.source : undefined,
          ueSource: ue?.source,
        },
      ];
    });
  });
}
export type ModelRow = ReturnType<typeof modelRows>[number];

export function modelFilters(rows: ModelRow[]): FilterDimension[] {
  function multi(key: string, label: string, labels: Record<string, string> = {}): FilterDimension {
    const counts = new Map<string, number>();
    for (const row of rows)
      for (const v of row.data[key]?.split(',') ?? []) {
        if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
        if (key === 'lab') labels[v] = row.values.lab;
        if (key === 'region') labels[v] = row.values.region;
        if (key === 'license') labels[v] = row.values.license!;
      }
    const options = Array.from(counts, ([slug, count]) => ({
      slug,
      count,
      label: labels[slug] ?? title(slug),
    })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return { key, label, kind: 'multi', rowAttr: key, options };
  }
  function range(key: Key, format: FormatToken = 'plain'): FilterDimension {
    return { key, label: columns[key], kind: 'range', rowAttr: key, format };
  }
  return [
    multi('stage', 'Stage', stages),
    multi('flagship', 'Flagship release'),
    multi('region', 'Region'),
    multi('type', 'Lab type'),
    multi('lab', 'Lab'),
    multi('arch', 'Architecture', { moe: 'MoE' }),
    multi('weights', 'Weights'),
    multi('license', 'License'),
    multi('coverage', 'Has score', { ...columns, history: 'AAII history' }),
    multi('provenance', 'UE source'),
    range('total', 'paramsB'),
    range('active', 'paramsB'),
    range('context', 'compact'),
    range('tokens', 'tokensT'),
    range('intel'),
    range('progress'),
    range('openness'),
    range('pti', 'bpb'),
    range('ue', 'bpb'),
    range('code', 'bpb'),
    range('experts'),
    range('topk'),
  ];
}
