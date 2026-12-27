/**
 * Unit + real-dataset regression tests for site search (src/lib/search.ts &
 * src/pages/search-data.json.ts).
 *
 * Why this exists: prior to 2026-12-26, SearchDropdown ran an unranked
 * `.includes(query)` filter over `[...labs, ...people, ...outputs]`. Searching
 * "RSI" filled slots 1–12 with labs containing "Unive**rsi**ty" and slots
 * 13–15 with university professors, pushing every recursive self-improvement
 * output off the dropdown; "rl" ranked Cha**rl**es Goddard #1; "cot" ranked
 * Ryan **Cot**terell #1; multi-word cross-field queries like "anthropic opus"
 * returned nothing.
 *
 * These tests guard both the scoring mechanics (synthetic fixtures) and the
 * real Lab Index corpus (golden queries + payload/latency budgets).
 *
 * Runs without a dev server:   npm run test:search
 */
import {
  prepareSearchIndex,
  searchItems,
  type SearchItem,
} from '../src/lib/search.ts';
import { buildSearchData } from '../src/pages/search-data.json.ts';

let failures = 0;
function check(name: string, ok: boolean, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures++;
}

// ── 1. Synthetic unit tests ──────────────────────────────────────────
const synthetic: SearchItem[] = [
  { type: 'lab', name: 'University of Oxford', slug: 'oxford', url: '/labs/oxford', sub: 'academic' },
  { type: 'lab', name: 'SpaceXAI', slug: 'spacexai', url: '/labs/spacexai', sub: 'frontier', formerly: ['xAI'] },
  { type: 'person', name: 'Charles Goddard', slug: 'charles-goddard', url: '/people/charles-goddard', sub: 'Arcee AI', role: 'Researcher' },
  { type: 'person', name: 'Elon Musk', slug: 'elon-musk', url: '/people/elon-musk', sub: 'SpaceXAI', role: 'Founder' },
  {
    type: 'output',
    name: 'InfraRSI: Harnessing Recursive Self-Improvement',
    slug: 'infrarsi',
    url: '/outputs/tokenrhythm/infrarsi',
    sub: 'tokenrhythm',
    date: '2026-11-08',
    arxiv: '2611.00001',
    tags: ['recursive-self-improvement', 'infrastructure'],
  },
  {
    type: 'output',
    name: 'Dream-RSI',
    slug: 'dream-rsi',
    url: '/outputs/google/dream-rsi',
    sub: 'google',
    date: '2026-09-14',
    tags: ['agents'],
  },
  {
    type: 'output',
    name: 'NeoHorse-1',
    slug: 'neohorse-1',
    url: '/outputs/tokenrhythm/neohorse-1',
    sub: 'tokenrhythm',
    date: '2026-09-07',
    tags: ['recursive-self-improvement'],
  },
  {
    type: 'output',
    name: 'AREX-2',
    slug: 'arex-2',
    url: '/outputs/baai/arex-2',
    sub: 'baai',
    date: '2026-09-29',
    tags: ['self-improvement'],
  },
  {
    type: 'output',
    name: 'SAS (Simple Attention Sparsification)',
    slug: 'sas',
    url: '/outputs/tencent/sas',
    sub: 'tencent',
    date: '2026-05-01',
    tags: ['attention'],
  },
  {
    type: 'output',
    name: 'Qwen4-Max',
    slug: 'qwen4-max',
    url: '/outputs/alibaba/qwen4-max',
    sub: 'alibaba',
    date: '2026-12-01',
    flagship: true,
  },
  {
    type: 'output',
    name: 'Distill-Qwen-9B',
    slug: 'distill-qwen-9b',
    url: '/outputs/xiaomi/distill-qwen-9b',
    sub: 'xiaomi',
    date: '2026-12-10',
  },
  {
    type: 'output',
    name: 'GPT-5.6',
    slug: 'gpt-5.6',
    url: '/outputs/openai/gpt-5.6',
    sub: 'openai',
    date: '2026-12-01',
    flagship: true,
  },
  {
    type: 'output',
    name: 'Seed-1.6 (AdaCoT)',
    slug: 'seed-1.6-adacot',
    url: '/outputs/bytedance-seed/seed-1.6-adacot',
    sub: 'bytedance-seed',
    date: '2026-05-01',
  },
  {
    type: 'output',
    name: 'GPT-6 Astra',
    slug: 'gpt-6-astra',
    url: '/outputs/openai/gpt-6-astra',
    sub: 'openai',
    date: '2026-08-01',
    flagship: true,
  },
  {
    type: 'output',
    name: 'DeepSeek-V4',
    slug: 'deepseek-v4',
    url: '/outputs/deepseek/deepseek-v4',
    sub: 'deepseek',
    date: '2026-07-01',
    flagship: true,
  },
  {
    type: 'output',
    name: 'DeepSeek-V4.1-Flash',
    slug: 'deepseek-v4-1-flash',
    url: '/outputs/deepseek/deepseek-v4-1-flash',
    sub: 'deepseek',
    date: '2026-12-14',
  },
];

const synIndex = prepareSearchIndex(synthetic);

check('unit: empty/whitespace query returns []',
  searchItems(synIndex, '').length === 0 && searchItems(synIndex, '   ').length === 0);

const synRsi = searchItems(synIndex, 'RSI');
check('unit: "RSI" ranks InfraRSI and Dream-RSI at top, before tag-only NeoHorse-1 & AREX-2',
  synRsi[0]?.slug === 'infrarsi' && synRsi[1]?.slug === 'dream-rsi' && synRsi[2]?.slug === 'neohorse-1' && synRsi[3]?.slug === 'arex-2',
  synRsi.map((r) => r.slug).join(', '));
check('unit: "RSI" excludes mid-word "University" and "Sparsification"',
  !synRsi.some((r) => r.slug === 'oxford' || r.slug === 'sas'),
  synRsi.map((r) => r.slug).join(', '));

check('unit: "tencent rsi" does not falsely match "Sparsification"',
  searchItems(synIndex, 'tencent rsi').length === 0,
  searchItems(synIndex, 'tencent rsi').map((r) => r.slug).join(', '));

check('unit: "self-improvement" ranks title match InfraRSI above tag-only AREX-2',
  searchItems(synIndex, 'self-improvement')[0]?.slug === 'infrarsi',
  searchItems(synIndex, 'self-improvement').map((r) => r.slug).join(', '));

check('unit: "rl" suppresses mid-word "Charles"',
  !searchItems(synIndex, 'rl').some((r) => r.slug === 'charles-goddard'));

check('unit: "qwen" splits Qwen4-Max and ranks starts-with ahead of Distill-Qwen-9B',
  searchItems(synIndex, 'qwen')[0]?.slug === 'qwen4-max',
  searchItems(synIndex, 'qwen').map((r) => r.slug).join(', '));

check('unit: "gpt 6" ranks GPT-6 Astra #1 ahead of newer GPT-5.6 (minor version)',
  searchItems(synIndex, 'gpt 6')[0]?.slug === 'gpt-6-astra',
  searchItems(synIndex, 'gpt 6').map((r) => r.slug).join(', '));

check('unit: "cot" matches mixed-case camelCase compound AdaCoT',
  searchItems(synIndex, 'cot').some((r) => r.slug === 'seed-1.6-adacot'),
  searchItems(synIndex, 'cot').map((r) => r.slug).join(', '));

check('unit: "deepseek v4" matches DeepSeek-V4 exact normalized phrase #1',
  searchItems(synIndex, 'deepseek v4')[0]?.slug === 'deepseek-v4',
  searchItems(synIndex, 'deepseek v4').map((r) => r.slug).join(', '));

check('unit: "xai" matches formerly alias SpaceXAI #1 and SpaceXAI people via camelCase sub',
  searchItems(synIndex, 'xai')[0]?.slug === 'spacexai' && searchItems(synIndex, 'xai').some((r) => r.slug === 'elon-musk'),
  searchItems(synIndex, 'xai').map((r) => r.slug).join(', '));

check('unit: "arXiv:2611.00001" strips arXiv prefix and finds exact paper',
  searchItems(synIndex, 'arXiv:2611.00001')[0]?.slug === 'infrarsi');

check('unit: "university" still returns University of Oxford',
  searchItems(synIndex, 'university')[0]?.slug === 'oxford');

// ── 2. Real-corpus golden regression suite ───────────────────────────
const realData = buildSearchData();
const realIndex = prepareSearchIndex(realData);
const jsonBytes = Buffer.byteLength(JSON.stringify(realData), 'utf8');

check('corpus: search-data.json builds with >2,000 items', realData.length > 2000, `${realData.length} items`);
check('corpus: search-data.json stays under 750 KB payload budget', jsonBytes < 750_000, `${(jsonBytes / 1024).toFixed(1)} KB`);

// 2a. RSI — primary user request
const rsiTop15 = searchItems(realIndex, 'RSI', 15);
const rsiTop5Names = rsiTop15.slice(0, 5).map((r) => r.name);
const rsiTop10Names = rsiTop15.slice(0, 10).map((r) => r.name);
check('golden "RSI": top 5 are all research outputs',
  rsiTop15.slice(0, 5).every((r) => r.type === 'output'),
  rsiTop5Names.join(' | '));
check('golden "RSI": top 10 include InfraRSI, Dream-RSI, RRSI, HELIX (and InfraRSI/Dream-RSI in top 5)',
  ['InfraRSI', 'Dream-RSI'].every((needle) =>
    rsiTop5Names.some((n) => n.includes(needle))
  ) &&
    ['RRSI', 'HELIX'].every((needle) =>
      rsiTop10Names.some((n) => n.includes(needle))
    ),
  rsiTop5Names.join(' | '));
check('golden "RSI": zero universities in top 15',
  !rsiTop15.some((r) => r.name.toLowerCase().includes('university')),
  rsiTop15.filter((r) => r.name.toLowerCase().includes('university')).map((r) => r.name).join(', '));

// 2b. Other short acronyms — no mid-word collisions
const rlTop10 = searchItems(realIndex, 'rl', 10);
check('golden "rl": zero mid-word people (Charles/Sarlin) in top 10, all outputs',
  rlTop10.length === 10 && rlTop10.every((r) => r.type === 'output'),
  rlTop10.slice(0, 4).map((r) => `${r.type}:${r.name}`).join(' | '));

const cotTop10 = searchItems(realIndex, 'cot', 10);
check('golden "cot": top 5 are all CoT outputs (Ryan Cotterell ranks below them) and includes AdaCoT',
  cotTop10.slice(0, 5).every((r) => r.type === 'output') &&
    cotTop10.some((r) => r.name.includes('AdaCoT')) &&
    !cotTop10.slice(0, 5).some((r) => r.name.includes('Cotterell')),
  cotTop10.slice(0, 7).map((r) => `${r.type}:${r.name}`).join(' | '));

const opdTop5 = searchItems(realIndex, 'opd', 5);
check('golden "opd": top 5 are all OPD outputs',
  opdTop5.length === 5 && opdTop5.every((r) => r.type === 'output'),
  opdTop5.map((r) => r.name).join(' | '));

// 2c. Canonical lab lookups must rank #1
const labQueries: Array<[string, string]> = [
  ['openai', 'openai'],
  ['anthropic', 'anthropic'],
  ['google', 'google'],
  ['meta', 'meta'],
  ['deepseek', 'deepseek'],
  ['mit', 'mit'],
  ['cmu', 'cmu'],
  ['berkeley', 'berkeley'],
  ['stanford', 'stanford'],
  ['university of oxford', 'oxford'],
  ['xai', 'spacexai'],
  ['zhipu', 'zai'],
];
for (const [q, expectedSlug] of labQueries) {
  const top = searchItems(realIndex, q, 3);
  check(`golden lab "${q}" → ${expectedSlug} #1`,
    top[0]?.type === 'lab' && top[0]?.slug === expectedSlug,
    top.map((r) => `${r.type}:${r.slug}`).join(', '));
}

// Universities still searchable by "university"
const uniTop5 = searchItems(realIndex, 'university', 5);
check('golden "university": top 5 are all university labs',
  uniTop5.length === 5 && uniTop5.every((r) => r.type === 'lab' && r.name.toLowerCase().includes('university')),
  uniTop5.map((r) => r.name).join(' | '));

// 2d. People lookups
for (const [q, expectedName] of [
  ['jeff dean', 'Jeff Dean'],
  ['yann lecun', 'Yann LeCun'],
  ['noam shazeer', 'Noam Shazeer'],
  ['wu yonghui', 'Wu Yonghui'],
]) {
  const top = searchItems(realIndex, q, 3);
  check(`golden person "${q}" → ${expectedName} #1`,
    top[0]?.type === 'person' && top[0]?.name.includes(expectedName),
    top.map((r) => `${r.type}:${r.name}`).join(', '));
}

// 2e. Models, versions, multi-word cross-field, and arXiv IDs
const claude56 = searchItems(realIndex, 'claude 5.6', 5);
check('golden "claude 5.6": finds Claude Opus 5.6 & Sonnet 5.6',
  claude56.some((r) => r.name === 'Claude Opus 5.6') && claude56.some((r) => r.name === 'Claude Sonnet 5.6'),
  claude56.map((r) => r.name).join(' | '));

const gpt6 = searchItems(realIndex, 'gpt 6', 5);
check('golden "gpt 6": top 5 are all GPT-6 family (no GPT-5.6)',
  gpt6.length >= 3 && gpt6.every((r) => r.name.startsWith('GPT-6')),
  gpt6.map((r) => r.name).join(' | '));

const dsv4 = searchItems(realIndex, 'deepseek v4', 5);
check('golden "deepseek v4": DeepSeek-V4 is #1',
  dsv4[0]?.name === 'DeepSeek-V4',
  dsv4.map((r) => r.name).join(' | '));

const kimiK3 = searchItems(realIndex, 'kimi k3', 5);
check('golden "kimi k3": Kimi K3 is #1',
  kimiK3[0]?.name === 'Kimi K3',
  kimiK3.map((r) => r.name).join(' | '));

const qwenTop5 = searchItems(realIndex, 'qwen', 5);
check('golden "qwen": includes Qwen4 in top 5',
  qwenTop5.some((r) => r.name.startsWith('Qwen4')),
  qwenTop5.map((r) => r.name).join(' | '));

const anthOpus = searchItems(realIndex, 'anthropic opus', 5);
check('golden "anthropic opus": top 3 are all Claude Opus outputs from anthropic',
  anthOpus.length >= 3 && anthOpus.slice(0, 3).every((r) => r.sub === 'anthropic' && r.name.includes('Opus')),
  anthOpus.map((r) => r.name).join(' | '));

const googleRsi = searchItems(realIndex, 'google rsi', 5);
check('golden "google rsi": surfaces Dream-RSI and RRSI',
  googleRsi.some((r) => r.name === 'Dream-RSI') && googleRsi.some((r) => r.name.startsWith('RRSI')),
  googleRsi.map((r) => r.name).join(' | '));

const arxivBare = searchItems(realIndex, '2610.32448', 3);
const arxivPrefixed = searchItems(realIndex, 'arXiv:2610.32448', 3);
check('golden arXiv lookup: bare & prefixed both return POSEIDON #1',
  arxivBare[0]?.name.startsWith('POSEIDON') && arxivPrefixed[0]?.name.startsWith('POSEIDON'),
  `${arxivBare[0]?.name} / ${arxivPrefixed[0]?.name}`);

// 2f. Latency budget (< 10 ms average per keystroke across real corpus)
const perfQueries = ['r', 'rs', 'rsi', 'rl', 'cot', 'qwen', 'claude 5.6', 'anthropic opus', 'openai', 'university of oxford'];
const t0 = performance.now();
for (let i = 0; i < 5; i++) {
  for (const q of perfQueries) searchItems(realIndex, q);
}
const avgMs = (performance.now() - t0) / (5 * perfQueries.length);
check('perf: average search latency < 10 ms', avgMs < 10, `${avgMs.toFixed(2)} ms avg`);

console.log(failures ? `\n${failures} failing` : '\nall passing');
process.exit(failures ? 1 : 0);
