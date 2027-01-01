import { readFileSync } from 'fs';
import { globSync } from 'glob';
import { parse as parseYaml } from 'yaml';

// Fetches and parses Elie Bakouch's Pre-training Index
// (https://eliebak.com/pretraining-index), replicating its exact default v0
// scoring math (50% curated high-quality sources + 50% Uncheatable Eval with
// r < -2 memorized-document drop), and diffs against tracked Lab Index outputs.
//
// Usage:
//   npm run fetch-pretraining-index            # print full computed PTI table
//   npm run fetch-pretraining-index -- --discover  # diff against data/outputs/

const PTI_URL = 'https://eliebak.com/pretraining-index';
const UA = 'labindex-sync/1.0 (https://labindex.ai; pretraining-index sync)';

const PILLARS = [
  { id: 'code', groups: ['code', 'ml-systems-code', 'formal-math', 'creative'] },
  { id: 'math-science', groups: ['math-physics', 'worked-solutions', 'papers', 'textbooks', 'science'] },
  { id: 'systems', groups: ['compute-writing', 'eng-writing', 'specs-design', 'tech-discussion', 'postmortems'] },
  { id: 'ideas', groups: ['ml-writing', 'frontier-writing', 'essays', 'podcast'] },
  { id: 'uncheatable', groups: ['unch-code', 'unch-papers', 'unch-news', 'unch-fiction', 'unch-reference'] },
] as const;

const WEIGHT: Record<string, number> = {
  code: 25, 'ml-systems-code': 15, 'formal-math': 5, creative: 5,
  'math-physics': 6, 'worked-solutions': 4, papers: 4, textbooks: 3, science: 3,
  'compute-writing': 6, 'eng-writing': 5, 'specs-design': 4, 'tech-discussion': 3, postmortems: 2,
  'ml-writing': 4, 'frontier-writing': 2, essays: 2, podcast: 2,
};

const W0: Record<string, number> = {
  'unch-code': 10, 'unch-papers': 10, 'unch-news': 10, 'unch-fiction': 10, 'unch-reference': 10,
  ...Object.fromEntries(Object.entries(WEIGHT).map(([g, w]) => [g, w / 2])),
};

const ROUTE: Record<string, string> = {
  'frontier-writing/mitchellh': 'eng-writing',
  'frontier-writing/antirez': 'eng-writing',
  'frontier-writing/dwarkesh-podcast': 'podcast',
  'frontier-writing/3b1b': 'math-physics',
};

const GROUPS = PILLARS.flatMap(p => [...p.groups]);
const GIDX = Object.fromEntries(GROUPS.map((g, i) => [g, i]));

export interface PtiRawPayload {
  meta: { built: string; cutoff: string; t0: number };
  models: Array<{
    id: string;
    repo: string;
    label: string;
    kind: string;
    org: string;
    total: number | null;
    active: number | null;
    released: string | null;
  }>;
  cells: Array<{ s: string; v: number; t: number; a: number; b: number; d: number }>;
  bpb: Array<Array<number | null>>;
  sources?: Array<{ key: string; status?: string; group?: string }>;
  drop?: Record<string, { ci: number[]; b: number[]; d: number[]; bpb: Array<Array<number | null>> }>;
}

export interface PtiScore {
  id: string;
  repo: string;
  label: string;
  kind: 'base' | 'post';
  org: string;
  released: string | null;
  totalB: number | null;
  activeB: number | null;
  /** Default Pre-training Index composite BPB (lower is better), rounded to 3 decimals. */
  indexBpb: number;
  /** Uncheatable Eval 5-domain pillar BPB (lower is better), rounded to 3 decimals. */
  uncheatableBpb: number | null;
  /** Uncheatable Eval Code (`unch-code` GitHub subset) BPB, rounded to 3 decimals. */
  uncheatableCodeBpb: number | null;
  /** PTI curated Code pillar BPB (code + ml-systems-code + formal-math + creative), rounded to 3 decimals. */
  codeBpb: number | null;
}

/** Extract the embedded `<script id="data">` JSON payload from the PTI HTML. */
export function extractPtiPayload(html: string): PtiRawPayload {
  const m = html.match(/<script[^>]*id=["']data["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) throw new Error('Could not find <script id="data"> payload in Pre-training Index HTML');
  return JSON.parse(m[1]) as PtiRawPayload;
}

/** Compute default PTI v0 scores from the raw JSON payload (matches eliebak.com/pretraining-index). */
export function computePtiScores(D: PtiRawPayload): PtiScore[] {
  const C = D.cells;
  const BPB = D.bpb;
  const sourceGroup = new Map<string, string>();
  for (const s of D.sources ?? []) {
    if (s.status === 'in' && s.group) sourceGroup.set(s.key, s.group);
  }
  const groupOfKey = (k: string) => sourceGroup.get(k) || ROUTE[k] || k.split('/')[0];

  const SKEYS = [...new Set(C.map(c => c.s))].sort();
  const NS = SKEYS.length;
  const SI = new Map(SKEYS.map((k, i) => [k, i]));
  const SGI = SKEYS.map(k => GROUPS.indexOf(groupOfKey(k)));

  // Apply default memorized-document drop (r < -2, key "2") when present.
  const drop2 = D.drop?.['2'];
  const bytes = C.map(c => c.b);
  const valsByModel = BPB.map(a => a.slice());
  if (drop2) {
    drop2.ci.forEach((ci, k) => {
      bytes[ci] = drop2.b[k];
      for (let m = 0; m < valsByModel.length; m++) {
        valsByModel[m][ci] = drop2.bpb[m][k];
      }
    });
  }

  const results: PtiScore[] = [];
  for (let mi = 0; mi < D.models.length; mi++) {
    const m = D.models[mi];
    const vals = valsByModel[mi];
    const acc = new Float64Array(NS * 2);
    for (let ci = 0; ci < C.length; ci++) {
      const c = C[ci];
      if (c.v !== 0) continue;
      const si = SI.get(c.s)!;
      if (SGI[si] < 0) continue;
      const v = vals[ci];
      const b = bytes[ci];
      if (v == null || !(b > 0)) continue;
      acc[2 * si] += v * b;
      acc[2 * si + 1] += b;
    }

    const n = new Float64Array(GROUPS.length);
    const d = new Float64Array(GROUPS.length);
    for (let s = 0; s < NS; s++) {
      const den = acc[2 * s + 1];
      const gi = SGI[s];
      if (!(den > 0) || gi < 0) continue;
      n[gi] += acc[2 * s] / den;
      d[gi] += 1;
    }

    const pillarScores: Record<string, number | null> = {};
    let totalNum = 0;
    let totalDen = 0;
    for (const P of PILLARS) {
      let sum = 0;
      let w = 0;
      for (const gid of P.groups) {
        const gi = GIDX[gid];
        const gv = d[gi] > 0 ? n[gi] / d[gi] : null;
        if (gv != null) {
          const gw = W0[gid] ?? 0;
          sum += gw * gv;
          w += gw;
        }
      }
      pillarScores[P.id] = w > 0 ? sum / w : null;
      if (w > 0) {
        totalNum += sum;
        totalDen += w;
      }
    }

    if (totalDen <= 0) continue;
    const round3 = (x: number) => Math.round(x * 1000) / 1000;
    const uchCodeGi = GIDX['unch-code'];
    const uchCode = uchCodeGi != null && d[uchCodeGi] > 0 ? round3(n[uchCodeGi] / d[uchCodeGi]) : null;
    results.push({
      id: m.id,
      repo: m.repo,
      label: m.label,
      kind: m.kind === 'post' ? 'post' : 'base',
      org: m.org,
      released: m.released,
      totalB: m.total,
      activeB: m.active,
      indexBpb: round3(totalNum / totalDen),
      uncheatableBpb: pillarScores.uncheatable != null ? round3(pillarScores.uncheatable) : null,
      uncheatableCodeBpb: uchCode,
      codeBpb: pillarScores.code != null ? round3(pillarScores.code) : null,
    });
  }

  return results.sort((a, b) => a.indexBpb - b.indexBpb || a.label.localeCompare(b.label));
}

async function main() {
  const discover = process.argv.includes('--discover');
  const asJson = process.argv.includes('--json');
  const res = await fetch(PTI_URL, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${PTI_URL}`);
  const html = await res.text();
  const payload = extractPtiPayload(html);
  const scores = computePtiScores(payload);

  if (asJson) {
    console.log(JSON.stringify({ meta: payload.meta, scores }, null, 2));
    return;
  }

  console.log(`Pre-training Index v0 (built ${payload.meta.built}, cutoff ${payload.meta.cutoff}) — ${scores.length} models\n`);
  for (const s of scores) {
    console.log(
      `  ${s.indexBpb.toFixed(3)} bpb  [${s.kind.padEnd(4)}]  unch=${s.uncheatableBpb?.toFixed(3) ?? '  —  '}  unch-code=${s.uncheatableCodeBpb?.toFixed(3) ?? '  —  '}  curated-code=${s.codeBpb?.toFixed(3) ?? '  —  '}  ${s.repo.padEnd(50)}  ${s.label}`,
    );
  }

  if (discover) {
    const trackedText = globSync('data/outputs/**/*.yaml')
      .map(f => ({ file: f, raw: readFileSync(f, 'utf-8'), doc: parseYaml(readFileSync(f, 'utf-8')) as Record<string, unknown> }));
    console.log('\n--- Untracked / unscored on Pre-training Index ---');
    for (const s of scores) {
      const hit = trackedText.find(t =>
        t.raw.toLowerCase().includes(s.repo.toLowerCase()) ||
        (t.doc?.model as Record<string, unknown> | undefined)?.pretraining_index === s.indexBpb,
      );
      const hasPti = hit && Boolean((hit.doc?.model as Record<string, unknown> | undefined)?.pretraining_index);
      if (!hasPti) {
        console.log(`  ${s.indexBpb.toFixed(3)} [${s.kind}] ${s.repo} -> ${hit ? `matched ${hit.file} (missing pretraining_index)` : 'no repo match in data/'}`);
      }
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
