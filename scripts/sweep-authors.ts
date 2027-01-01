import { readFileSync } from 'fs';
import { basename } from 'path';
import { glob } from 'glob';
import { parse } from 'yaml';

// Candidate untracked arXiv papers for each lab, found by searching arXiv for
// the lab's own researchers rather than the lab's name.
//
// Why this exists: arXiv's searchable metadata is title, abstract, authors and
// comments. It has NO affiliation field — the affiliation lives only in the PDF
// or the HTML body. So `site:arxiv.org <lab name> <month>`, the sweep's primary
// probe, cannot find a paper whose only tie to the lab is its title-page
// affiliation. EMO (arXiv 2605.13247, MBZUAI-IFM + USC-ISI) is the case that
// motivated this: the abs page contains no "MBZUAI", no "IFM", no "Abu Dhabi",
// so no lab-name search would ever return it, and it sat unfiled for five
// months. An author search for Eric Xing — already a tracked person in
// data/labs/mbzuai.yaml — returns it on the first page.
//
// The artifact probes cannot cover for this either. sweep-orgs, the HF
// recent-uploads probe and the GitHub org probe all need a repo or an upload to
// find, and a methods paper often ships neither: 312 of our 506 `type: paper`
// outputs carry no GitHub or HuggingFace link at all. Author search is the only
// probe that reaches that class.
//
// The author index is already in the repo, so derive it instead of maintaining
// it: each lab file's `people:` block, plus whoever actually writes that lab's
// papers (`paper.authors` across its outputs), ranked so the most prolific go
// first.
//
// Output is a candidate list, not an assertion, and it is wrong in two specific
// ways worth knowing before filing anything from it.
//
// The lab attribution is a guess. A tracked researcher's listing also holds
// their university and prior-employer work, and authors move, so a hit means
// "this lab is worth checking", never "this is that lab's paper". The first
// backfill's OPD batch misattributed 3 of 12 until the title pages were read.
//
// "Untracked" means "no matching arXiv id in data/", which is not the same as
// "we have never filed this". An entry carrying no id, or the wrong one, makes
// its own paper look like a miss: MOPD surfaced because xiaomi/mopd.yaml linked
// MiMo-V2-Flash's id under a "Paper (arXiv)" label. Dedup by name as well as id,
// and attach to the incumbent rather than filing twice.
//
// Usage: npm run sweep-authors -- --since 2026-08 mbzuai     # probe one lab
//        npm run sweep-authors -- --plan                     # authors + URLs, no network
//        npm run sweep-authors -- --since 2026-09 --limit 3  # every lab, 3 authors each
//        npm run sweep-authors -- --since 2026-09 --all      # include uncorroborated hits
//        npm run sweep-authors -- --since 2026-12 --updated  # catch major v2+ revisions of older IDs
//
// By default the report lists only CORROBORATED hits — two or more distinct
// people from the lab on the same paper. The uncorroborated tail is where the
// namesake noise lives and it is roughly 40x larger: the 2026-10-12 run found 3
// corroborated hits and 119 uncorroborated. The tail is still counted, and
// `--all` prints it when you want to audit rather than triage.
//
// Run this ALONE. arXiv rate-limits per caller and the quota is shared by every
// process on the box, so a parallel fan-out that also calls the API does not
// divide the quota, it exhausts it — on 2026-10-10 five subagents did exactly
// that and all 55 probes here answered 429. After GIVE_UP_AFTER consecutive
// failures the run aborts, reports its real coverage, names the labs to re-run,
// and prints END_MARKER. A log without that marker was killed mid-run.

// The sanctioned bulk interface, not the HTML search at arxiv.org/search.
// Scraping the HTML endpoint 534 times got 304 of them answered with HTTP 429 —
// arXiv asks programmatic callers to use the API, and it is the better tool
// anyway: Atom XML instead of markup, and a totalResults count that makes
// truncation detectable.
const API = 'https://export.arxiv.org/api/query';
const UA = 'labindex-sweep/1.0 (https://labindex.ai; periodic lab-research sweep)';

// arXiv asks for one request every 3s. That is the floor, not a target, and the
// first full run showed it is not enough on its own — hence the retry below.
const DELAY_MS = 3500;
const RETRIES = 4;
// A failing probe costs ~108s of backoff (3.5 + 7 + 14 + 28 + 56), so 55 authors
// against a throttled endpoint burn ~100 minutes to report zero coverage. The
// 2026-10-10 sweep did exactly that: five subagents and this script hit the API
// at once, every one of 55 probes answered 429, and the run was killed by hand
// an hour in. Five failures in a row is not coincidence — stop and say so.
const GIVE_UP_AFTER = 5;
// Printed as the final line of every networked run, clean or aborted (`--plan`
// returns before it). Its absence from such a log means the process was killed,
// which no in-band coverage line can say about itself.
// Do not arm a wait loop on it — `run_in_background` already notifies on exit.
export const END_MARKER = 'SWEEP-AUTHORS-END:';
// Newest-first, so the cap only bites when a single author has more than this
// many papers inside the --since window; the run warns when that happens.
const PAGE = 100;

export interface Entry {
  id: string;
  title: string;
  categories: string[];
  submitted: string;
  updated?: string;
}

export interface Author {
  name: string;
  /** How many of this lab's existing outputs list them as an author. */
  papers: number;
  /** Named in the lab file's `people:` block. */
  listed: boolean;
}

/** Every arXiv id mentioned anywhere in the given text, version suffix dropped. */
export function trackedArxivIds(texts: string[]): Set<string> {
  const ids = new Set<string>();
  for (const text of texts) {
    for (const m of text.matchAll(/(\d{4}\.\d{4,5})(?:v\d+)?/g)) ids.add(m[1]);
  }
  return ids;
}

/**
 * Strip trailing parenthetical native-script or alias annotations such as
 * "Dahua Lin (林达华)" -> "Dahua Lin" so `people:` entries produce valid arXiv
 * `au:` queries and merge cleanly with `paper.authors`.
 */
export function cleanAuthorName(raw: string): string | null {
  const cleaned = raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned || null;
}

function authorName(a: unknown): string | null {
  if (typeof a === 'string') return cleanAuthorName(a);
  if (a && typeof a === 'object' && typeof (a as { name?: unknown }).name === 'string') {
    return cleanAuthorName((a as { name: string }).name);
  }
  return null;
}

/**
 * Select every output attributed to `slug`, including multi-lab outputs filed
 * under a collaborating lab's directory (`lab: [fudan, stepfun, cuhk, sii]`).
 * Without this, cross-lab authors (such as Peng Ye on fudan/nested-moe.yaml)
 * vanish from secondary labs' author indices (cuhk).
 */
export function outputsForLab(allOutputs: unknown[], slug: string): unknown[] {
  return allOutputs.filter((out) => {
    const lab = (out as { lab?: unknown })?.lab;
    if (typeof lab === 'string') return lab === slug;
    if (Array.isArray(lab)) return lab.includes(slug);
    return false;
  });
}

/**
 * The authors worth probing for one lab: its `people:` block unioned with
 * whoever writes its papers, most prolific first. `people:` members get +1
 * priority weight (and win ties) so curated lab PIs are never evicted by
 * 1-paper co-authors when a single multi-author paper fills the cap (as
 * happened on zhejiang.yaml, where 6 one-paper co-authors evicted Chunhua
 * Shen and all other `people:` PIs before MOPD-Bench `arXiv:2612.36522`).
 */
export function harvestAuthors(lab: unknown, outputs: unknown[], limit = 6): Author[] {
  const byName = new Map<string, Author>();
  const get = (name: string) => {
    if (!byName.has(name)) byName.set(name, { name, papers: 0, listed: false });
    return byName.get(name)!;
  };

  const people = (lab as { people?: unknown[] })?.people;
  if (Array.isArray(people)) {
    for (const p of people) {
      const name = authorName(p);
      if (name) get(name).listed = true;
    }
  }

  for (const out of outputs) {
    const authors = (out as { paper?: { authors?: unknown[] } })?.paper?.authors;
    if (!Array.isArray(authors)) continue;
    for (const a of authors) {
      const name = authorName(a);
      if (name) get(name).papers++;
    }
  }

  const score = (a: Author) => a.papers + (a.listed ? 1 : 0);

  return [...byName.values()]
    .sort((a, b) =>
      score(b) - score(a) ||
      Number(b.listed) - Number(a.listed) ||
      b.papers - a.papers ||
      a.name.localeCompare(b.name))
    .slice(0, limit);
}

/**
 * Identity key for corroboration counting: surname plus first initial.
 *
 * Both spellings of one person are worth probing — arXiv indexes `au:"Eric
 * Xing"` and `au:"Eric P. Xing"` as different queries and they return different
 * sets — but they must count as *one* voucher. Before this, a paper surfaced by
 * both spellings looked twice-corroborated, and the BF16-attention paper
 * (2609.34272) was ranked a strong MBZUAI candidate on the strength of one
 * author; its title page is Rutgers, CMU, Oracle and NYU, with no MBZUAI.
 */
export function personKey(name: string): string {
  const parts = name.replace(/\./g, '').trim().split(/\s+/);
  if (parts.length < 2) return name.toLowerCase();
  return `${parts[parts.length - 1]}|${parts[0][0]}`.toLowerCase();
}

/** How many distinct people surfaced a hit, collapsing name variants. */
export function distinctPeople(via: string[]): number {
  return new Set(via.map(personKey)).size;
}

/**
 * Whether a hit is corroborated: two or more *distinct* people from the lab are
 * on it. This is the report's default filter, not a sort key.
 *
 * A lone namesake does not co-occur. Measured on the 2026-10-12 full run, 78
 * clean probes produced 122 untracked ids of which **3** were corroborated, and
 * the uncorroborated 119 were mostly a different person with the same name:
 * one "Yang Li" dragged in `hep-th`, `math.CO`, `astro-ph.GA`, `quant-ph` and
 * `nucl-th` papers under salesforce, and `cs.RO` was the second-largest
 * category in the whole candidate set. Reporting all 122 buries the 3.
 *
 * Counting *people* and not names matters here: `personKey` collapses "Eric
 * Xing" and "Eric P. Xing", so one author listed two ways stays uncorroborated
 * rather than vouching for itself.
 */
export function isCorroborated(via: string[]): boolean {
  return distinctPeople(via) > 1;
}

export function searchUrl(
  name: string, sortBy: 'submittedDate' | 'lastUpdatedDate' = 'submittedDate',
): string {
  const q = new URLSearchParams({
    search_query: `au:"${name}"`,
    start: '0',
    max_results: String(PAGE),
    sortBy,
    sortOrder: 'descending',
  });
  return `${API}?${q}`;
}

const unescapeXml = (s: string) => s
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');

/** Parse one arXiv API response (Atom XML). */
export function parseAuthorListing(xml: string): Entry[] {
  const out: Entry[] = [];
  // Split on <entry> so a malformed record cannot absorb the next one's fields.
  // The feed's own <id>/<title> precede the first <entry>, so slice(1) drops them.
  for (const block of xml.split('<entry>').slice(1)) {
    const id = block.match(/<id>\s*https?:\/\/arxiv\.org\/abs\/(\d{4}\.\d{4,5})/)?.[1];
    if (!id) continue;
    const title = unescapeXml(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '')
      .replace(/\s+/g, ' ').trim();
    const categories = [...block.matchAll(/<category term="([^"]+)"/g)]
      .map((m) => m[1])
      .filter((c, i, a) => a.indexOf(c) === i);
    const submitted = block.match(/<published>(\d{4}-\d{2}-\d{2})/)?.[1] ?? '';
    const updated = block.match(/<updated>(\d{4}-\d{2}-\d{2})/)?.[1] ?? submitted;
    out.push({ id, title, categories, submitted, updated });
  }
  return out;
}

/** True when the response is worth another attempt rather than a hard failure. */
export function isRetryable(status: number): boolean {
  return status === 429 || status === 403 || status >= 500;
}

/**
 * True when a run should abort rather than grind on. Counts *consecutive*
 * failures, not a total, so it catches a throttle that starts mid-run as well as
 * one that was there from the first probe, and a single transient 5xx between
 * two good probes never trips it.
 */
export function shouldAbort(consecutiveFailures: number, limit = GIVE_UP_AFTER): boolean {
  return consecutiveFailures >= limit;
}

/**
 * The labs a re-run has to cover: any lab with an author who was not swept,
 * whether the probe failed or was never attempted. An abort leaves a long
 * unprobed tail, and naming only the failures would suggest re-running 5 labs
 * when 50 are still unswept.
 */
export function rerunSlugs(
  plans: { slug: string; authors: { name: string }[] }[], unswept: Iterable<string>,
): string[] {
  const names = new Set(unswept);
  return [...new Set(
    plans.filter((p) => p.authors.some((a) => names.has(a.name))).map((p) => p.slug),
  )];
}

/** Exponential backoff with jitter, honouring a Retry-After header when given. */
export function backoffMs(attempt: number, retryAfter?: string | null): number {
  const header = Number(retryAfter);
  if (Number.isFinite(header) && header > 0) return Math.min(header * 1000, 120_000);
  return Math.min(DELAY_MS * 2 ** attempt, 60_000) + Math.floor(Math.random() * 1000);
}

/** arXiv ids are YYMM-prefixed, so a YYYY-MM floor is a numeric prefix compare. */
export function yymmFloor(since: string): number {
  const m = since.match(/^(\d{4})-(\d{2})$/);
  if (!m) throw new Error(`--since wants YYYY-MM, got "${since}"`);
  return Number(m[1].slice(2) + m[2]);
}

/**
 * Candidates, each tagged with the authors whose listing surfaced it. The
 * attribution is the triage handle: arXiv author search matches on name alone,
 * so a common name pulls in every namesake's work. A hit surfaced only by a
 * one-paper common name is usually noise; one surfaced by a `people:` member or
 * a frequent author of this lab's papers is worth reading.
 */
export function untracked(
  found: { author: string; entry: Entry }[],
  tracked: Set<string>,
  floor: number,
  opts: { useUpdated?: boolean; sinceMonth?: string } = {},
): (Entry & { via: string[] })[] {
  const byId = new Map<string, Entry & { via: string[] }>();
  for (const { author, entry } of found) {
    if (tracked.has(entry.id)) continue;
    if (opts.useUpdated && opts.sinceMonth) {
      const stamp = (entry.updated || entry.submitted || '').slice(0, 7);
      if (!stamp || stamp < opts.sinceMonth) continue;
    } else if (Number(entry.id.slice(0, 4)) < floor) {
      continue;
    }
    const seen = byId.get(entry.id);
    if (seen) {
      if (!seen.via.includes(author)) seen.via.push(author);
    } else {
      byId.set(entry.id, { ...entry, via: [author] });
    }
  }
  return [...byId.values()];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchListing(
  name: string, sortBy: 'submittedDate' | 'lastUpdatedDate' = 'submittedDate',
): Promise<Entry[]> {
  let last = '';
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    if (attempt) await sleep(backoffMs(attempt - 1, last));
    let res: Response;
    try {
      res = await fetch(searchUrl(name, sortBy), { headers: { 'User-Agent': UA } });
    } catch (err) {
      last = '';
      if (attempt === RETRIES) throw err;
      continue;
    }
    if (res.ok) return parseAuthorListing(await res.text());
    if (!isRetryable(res.status)) throw new Error(`HTTP ${res.status}`);
    last = res.headers.get('retry-after');
    if (attempt === RETRIES) throw new Error(`HTTP ${res.status} after ${RETRIES} retries`);
  }
  return [];
}

async function main() {
  const argv = process.argv.slice(2);
  const flag = (f: string) => {
    const i = argv.indexOf(f);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const plan = argv.includes('--plan');
  const all = argv.includes('--all');
  const useUpdated = argv.includes('--updated');
  const sortBy = useUpdated ? 'lastUpdatedDate' : 'submittedDate';
  const since = flag('--since') ?? '2026-01';
  const limit = Number(flag('--limit') ?? 6);
  const floor = yymmFloor(since);
  const only = new Set(argv.filter((a) => !a.startsWith('--') && a !== since && a !== String(limit)));

  const tracked = trackedArxivIds(
    (await glob('data/**/*.yaml')).map((f) => readFileSync(f, 'utf-8')));
  console.log(
    `${tracked.size} arXiv ids already tracked; looking for papers ` +
    `${useUpdated ? 'updated' : 'submitted'} since ${since}\n`,
  );

  // Read every output once so multi-lab papers (`lab: [fudan, cuhk, ...]`)
  // populate author indices for every participating lab, not only the primary
  // lab's directory.
  const allOutputs = (await glob('data/outputs/*/*.yaml'))
    .map((f) => parse(readFileSync(f, 'utf-8')) ?? {});

  const labFiles = (await glob('data/labs/*.yaml')).sort();
  const plans: { slug: string; authors: Author[] }[] = [];

  for (const labFile of labFiles) {
    const slug = basename(labFile, '.yaml');
    if (only.size && !only.has(slug)) continue;
    const lab = parse(readFileSync(labFile, 'utf-8')) ?? {};
    const outputs = outputsForLab(allOutputs, slug);
    const authors = harvestAuthors(lab, outputs, limit);
    if (authors.length) plans.push({ slug, authors });
  }

  if (plan) {
    for (const { slug, authors } of plans) {
      console.log(slug);
      for (const a of authors) {
        const why = [a.listed ? 'people:' : null, a.papers ? `${a.papers} papers` : null]
          .filter(Boolean).join(', ');
        console.log(`  ${a.name.padEnd(28)} ${why}`);
        console.log(`    ${searchUrl(a.name, sortBy)}`);
      }
    }
    const calls = plans.reduce((n, p) => n + p.authors.length, 0);
    console.log(`\n${plans.length} labs, ${calls} author probes. Drop --plan to run them.`);
    return;
  }

  // One author can appear under several labs; fetch each listing once.
  const listings = new Map<string, Entry[]>();
  const queue = [...new Set(plans.flatMap((p) => p.authors.map((a) => a.name)))];
  console.log(`probing ${queue.length} authors across ${plans.length} labs...\n`);

  const failed: string[] = [];
  let unprobed: string[] = [];
  let streak = 0;
  let aborted = 0;
  for (const [i, name] of queue.entries()) {
    try {
      listings.set(name, await fetchListing(name, sortBy));
      streak = 0;
    } catch (err) {
      console.error(`  ! ${name}: ${(err as Error).message}`);
      failed.push(name);
      listings.set(name, []);
      streak++;
    }
    // Progress, so a half-hour run does not look hung. Every probe once failures
    // start: at ~108s each, a 25-probe cadence would go quiet for 45 minutes.
    if (streak || (i + 1) % 25 === 0 || i === queue.length - 1) {
      console.log(`  ...${i + 1}/${queue.length} probed${failed.length ? `, ${failed.length} failed` : ''}`);
    }
    if (shouldAbort(streak)) {
      // The unprobed tail is as unswept as the failures, so it has to reach the
      // re-run command below too — otherwise an abort at probe 5 of 55 suggests
      // re-running 5 labs and silently drops the other 50.
      unprobed = queue.slice(i + 1);
      aborted = unprobed.length;
      console.error(
        `\nABORTED after ${streak} consecutive failures with ${aborted} authors unprobed.`);
      console.error('The endpoint is throttling every request, so grinding on buys nothing.');
      console.error('Usually this is self-inflicted: parallel agents sharing one arXiv quota.');
      console.error('Let it cool down, then re-run this probe alone — see AGENTS.md step 4.');
      break;
    }
    if (i < queue.length - 1) await sleep(DELAY_MS);
  }

  let total = 0;
  let shown = 0;
  for (const { slug, authors } of plans) {
    const strong = new Set(authors.filter((a) => a.listed || a.papers > 1).map((a) => a.name));
    const found = untracked(
      authors.flatMap((a) => (listings.get(a.name) ?? []).map((entry) => ({ author: a.name, entry }))),
      tracked, floor, { useUpdated, sinceMonth: since });
    total += found.length;
    // Corroborated-only by default. The tail is counted above either way, so
    // coverage and the candidate total stay honest while the printed list stays
    // triageable — see isCorroborated for the measured ratio.
    const hits = all ? found : found.filter((h) => isCorroborated(h.via));
    if (!hits.length) continue;
    shown += hits.length;
    // Hits a vouched-for author surfaced come first; single-paper common names
    // are where the namesake noise lives, so they sort to the bottom.
    // Two independent people vouching for a hit is the strongest precision
    // signal available — a lone namesake does not co-occur — so rank on that
    // first, then on a vouched-for author.
    hits.sort((a, b) =>
      distinctPeople(b.via) - distinctPeople(a.via) ||
      Number(b.via.some((v) => strong.has(v))) - Number(a.via.some((v) => strong.has(v))) ||
      b.id.localeCompare(a.id));
    console.log(`\n${slug}`);
    for (const h of hits) {
      const people = distinctPeople(h.via);
      const mark = people > 1 ? '**' : h.via.some((v) => strong.has(v)) ? ' *' : '  ';
      console.log(`${mark} ${h.id}  ${h.categories.join(',') || '—'}  ${h.submitted}  via ${people}: ${h.via.join(', ')}`);
      console.log(`     ${h.title}`);
    }
  }

  // Coverage before findings. A probe that returns nothing because it was
  // throttled is indistinguishable from an author with no new papers, so a run
  // that does not state its coverage lets a half-finished sweep read as a clean
  // one — which is exactly how the first full run reported 3,019 candidates off
  // 43% of its probes.
  const ok = queue.length - failed.length - aborted;
  console.log(`\ncoverage: ${ok}/${queue.length} author probes succeeded` +
    (failed.length ? ` — ${failed.length} FAILED` : '') +
    (aborted ? `, ${aborted} NEVER ATTEMPTED (aborted)` : ''));
  if (failed.length || aborted) {
    console.log('INCOMPLETE RUN. Every failed or unattempted probe silently contributes zero');
    console.log('candidates, so the list below under-reports by an unknown amount. Re-run:');
    console.log(`  npm run sweep-authors -- --since ${since} ` +
      rerunSlugs(plans, [...failed, ...unprobed]).join(' '));
  }

  const hidden = total - shown;
  if (all) {
    console.log(`\n${total} untracked arXiv ids across ${plans.length} labs (--all).`);
    console.log('Read ** first (two or more distinct people from the lab), then * (one');
    console.log('people:-listed or frequent author).');
  } else {
    console.log(`\n${shown} corroborated of ${total} untracked arXiv ids across ` +
      `${plans.length} labs.`);
    if (hidden) {
      console.log(`${hidden} uncorroborated hits not shown — a single author, which is where`);
      console.log('the namesake noise lives. Re-run with --all to audit them.');
    }
  }
  console.log('arXiv author search matches on name alone, so a common name drags in every');
  console.log('namesake. Read the title-page affiliations before assigning a lab, and apply');
  console.log('the AGENTS.md inclusion gate — an artifact qualifies only if a frontier lab');
  console.log('would build its next foundation model differently because of it.');
  // Last line on every path, clean or aborted. A log that lacks it was killed
  // mid-run, which is the one state the coverage line above cannot report.
  console.log(`\n${END_MARKER} ${aborted || failed.length ? 'incomplete' : 'complete'}` +
    ` coverage=${ok}/${queue.length} candidates=${total} corroborated=${shown}`);
  if (failed.length || aborted) process.exitCode = 1;
}

if (import.meta.url === `file://${process.argv[1]}`) main();
