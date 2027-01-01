// Shared by the static home page and its date control. Only the change points
// go to the browser, never the catalog, Git data, or a snapshot per day.
import type { LargestModel, TopIntelligence, TopPretraining } from '../data/loader';

export type Changes<T> = [day: string, value: T][];

export interface LabHistory {
  founded: string;
  type: string;
  ipo?: string;
  valuations: Changes<{ amount: string; date: string }>;
  releases: string[];
  scale: Changes<LargestModel | null>;
  intel: Changes<TopIntelligence | null>;
  pretrain: Changes<TopPretraining | null>;
}

export interface HomeHistory {
  releases: string[];
  labs: Record<string, LabHistory>;
}

export function validDay(day: string, min: string, max: string): boolean {
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || day < min || day > max) return false;
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

// Release lists are sorted, with one entry per file (including ties).
export function countThrough(releases: string[], day: string): number {
  const next = releases.findIndex(d => d > day);
  return next === -1 ? releases.length : next;
}

function at<T>(changes: Changes<T>, day: string): T | undefined {
  return changes.findLast(([date]) => date <= day)?.[1];
}

function billions(amount?: string): number {
  if (!amount) return 0;
  const n = parseFloat(amount.replace(/[$,]/g, ''));
  return amount.endsWith('T') ? n * 1000 : amount.endsWith('M') ? n / 1000 : n;
}

export function labAt(lab: LabHistory, day: string) {
  const listed = lab.ipo && day >= lab.ipo;
  const valuation = at(lab.valuations, day);
  const largest = at(lab.scale, day);
  const intel = at(lab.intel, day);
  const pretrain = at(lab.pretrain ?? [], day);
  const count = countThrough(lab.releases, day);
  const type = lab.type === 'public' && lab.ipo && !listed ? 'private' : lab.type;
  const ipo = listed ? lab.ipo!.slice(0, 4) : '';
  return {
    exists: day >= lab.founded, type, ipo, valuation, largest, intel, pretrain, count,
    data: {
      type, ipo: ipo || '0', ipoStatus: ipo ? 'public' : 'private',
      valuation: String(billions(valuation?.amount)), largest: String(largest?.paramsB ?? 0),
      intelligence: String(intel?.score ?? 0), intelligenceTier: String(intel?.tier ?? 0),
      intelopen: String(intel?.open?.score ?? 0), intelopenTier: String(intel?.open?.tier ?? 0),
      inteldate: intel?.date ?? '', openness: String(intel?.openness ?? 0),
      pretrain: pretrain ? String(pretrain.score) : '',
      pretrainKind: pretrain?.kind ?? '',
      outputs: String(count),
    },
  };
}

export const legacyTitle = 'AA Intelligence Index v4 uses a different scale. In descending order, v5 scores rank above v4 scores.';
export function estimateTitle(estimate: LargestModel['estimate']) {
  return `Estimated value, not vendor-disclosed.\nSource: ${estimate?.source_label ?? estimate?.source ?? 'unknown'}${estimate?.method ? `\nMethod: ${estimate.method}` : ''}`;
}

export function scoreTitle(intel: Pick<TopIntelligence, 'name' | 'date'>, open = false) {
  return `${intel.name} (${intel.date}) holds this lab's top ${open ? 'open-weights ' : ''}AAII score`;
}

export const postPtiTitle = 'Measured on a post-trained checkpoint (no raw base checkpoint scored on Pre-training Index). Post-training typically shifts BPB relative to base.';
export function pretrainTitle(p: Pick<TopPretraining, 'name' | 'date' | 'version' | 'kind' | 'score'>) {
  const ver = p.version ?? 'Pre-training Index';
  const kind = p.kind === 'post' ? ' (post-trained checkpoint)' : p.kind === 'base' ? ' (base checkpoint)' : '';
  return `${p.name} (${p.date}): ${p.score.toFixed(3)} bpb on ${ver}${kind} — lower is better`;
}
