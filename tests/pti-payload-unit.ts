/**
 * Unit regression guard for the Pre-training Index parser/scorer
 * (scripts/fetch-pretraining-index.ts).
 *
 * Run: npm run test:pti
 */
import { extractPtiPayload, computePtiScores, type PtiRawPayload } from '../scripts/fetch-pretraining-index';

let failures = 0;
function check(name: string, ok: boolean, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
  if (!ok) failures++;
}

const samplePayload: PtiRawPayload = {
  meta: { built: '2026-11-26 19:54 UTC', cutoff: '2026-10-01', t0: 4 },
  models: [
    { id: 'm0', repo: 'deepseek-ai/DeepSeek-V4-Pro-Base', label: 'DeepSeek V4 Pro Base', kind: 'base', org: 'deepseek-ai', total: 1601, active: 49, released: '2026-04-22' },
    { id: 'm1', repo: 'stepfun-ai/Step-3.5-Flash', label: 'Step 3.5 Flash', kind: 'post', org: 'stepfun-ai', total: 199, active: 11, released: '2026-02-01' },
  ],
  sources: [
    { key: 'code/a', status: 'in', group: 'code' },
    { key: 'unch-code/a', status: 'in', group: 'unch-code' },
  ],
  cells: [
    { s: 'code/a', v: 0, t: 37, a: 0, b: 1000, d: 2 },
    { s: 'unch-code/a', v: 0, t: 37, a: 0, b: 1000, d: 2 },
    { s: 'code/a', v: 1, t: 37, a: 0, b: 500, d: 1 }, // v=1 variant ignored by default (nc=false)
  ],
  bpb: [
    [0.30, 0.50, 0.99],
    [0.40, 0.60, 0.99],
  ],
  drop: {
    '2': {
      ci: [0],
      b: [1000],
      d: [2],
      bpb: [[0.32], [0.42]], // memorized drop replaces cell 0
    },
  },
};

const html = `<html><body><script id="data" type="application/json">${JSON.stringify(samplePayload)}</script></body></html>`;
const parsed = extractPtiPayload(html);
check('extractPtiPayload reads embedded JSON script', parsed.models.length === 2);

const scores = computePtiScores(parsed);
check('computePtiScores sorts ascending (lowest BPB first)',
  scores[0].repo === 'deepseek-ai/DeepSeek-V4-Pro-Base' && scores[1].repo === 'stepfun-ai/Step-3.5-Flash');
check('computePtiScores preserves base vs post kind',
  scores[0].kind === 'base' && scores[1].kind === 'post');
// Weights: code = 12.5, unch-code = 10 -> (12.5 * 0.32 + 10 * 0.50) / 22.5 = 9.0 / 22.5 = 0.400
check('computePtiScores applies drop[2] and exact W0 pillar weighting',
  scores[0].indexBpb === 0.4, `got ${scores[0].indexBpb}`);
check('computePtiScores computes UncheatableEval, unch-code, & curated Code pillars separately',
  scores[0].uncheatableBpb === 0.5 && scores[0].uncheatableCodeBpb === 0.5 && scores[0].codeBpb === 0.32,
  `unch=${scores[0].uncheatableBpb}, unchCode=${scores[0].uncheatableCodeBpb}, code=${scores[0].codeBpb}`);

console.log(failures ? `\n${failures} failing` : '\nall passing');
process.exit(failures ? 1 : 0);
