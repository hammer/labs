import { readFileSync } from 'fs';
import { basename } from 'path';
import { glob } from 'glob';
import { parse } from 'yaml';

// Mechanical discovery of untracked lab blog posts, research essays, and
// site-root release pages from each lab's sitemap, RSS/Atom feed, or blog index.
//
// Why this exists: sweep-orgs only sees HuggingFace/GitHub uploads, and
// sweep-authors only sees arXiv papers. Labs routinely publish major research
// milestones and model launches as blog-only or site-root pages before (or
// without) uploading weights or posting to arXiv:
//   - Anthropic Claude Haiku 5.5 shipped at `anthropic.com/claude-haiku-5-5`
//     (site root, not /news/, no RSS).
//   - Prime Intellect INTELLECT-5-mini shipped at `primeintellect.ai/pretraining`
//     (site root, not /blog/, no HF weights or arXiv paper yet).
//   - Arcee Neo-Flash-Base & Neo-Lite-Base shipped on `arcee.ai/blog/...` and
//     appeared immediately in `arcee.ai/sitemap.xml`.
//
// Usage: npm run sweep-blogs prime-intellect arcee anthropic openai
//        npm run sweep-blogs -- --plan prime-intellect
//        npm run sweep-blogs -- --limit 15 prime-intellect

const UA = 'labindex-sweep/1.0 (https://labindex.ai; periodic lab-blog sweep)';

export interface FeedTarget {
  kind: 'sitemap' | 'rss' | 'blog';
  url: string;
}

export interface DiscoveredPage {
  url: string;
  date?: string;
  title?: string;
  kind: 'root' | 'blog';
}

// Known per-lab discovery surfaces where the default `<url>/sitemap.xml` is
// blocked, incomplete, or superseded by a cleaner feed.
const OVERRIDES: Record<string, FeedTarget[]> = {
  openai: [{ kind: 'rss', url: 'https://openai.com/news/rss.xml' }],
  anthropic: [{ kind: 'sitemap', url: 'https://www.anthropic.com/sitemap.xml' }],
  'prime-intellect': [
    { kind: 'sitemap', url: 'https://www.primeintellect.ai/sitemap.xml' },
    { kind: 'blog', url: 'https://www.primeintellect.ai/blog' },
  ],
  arcee: [{ kind: 'sitemap', url: 'https://www.arcee.ai/sitemap.xml' }],
};

// Path prefixes / segments that are almost never research outputs or model
// announcements (marketing, legal, recruiting, customer stories, static docs).
const BOILERPLATE_RE = new RegExp(
  '^/(?:' +
  'privacy(?:-policy)?|terms(?:-of-service|-of-use)?|legal|imprint|security|dpa|' +
  'online-msa|cookies?|compliance|trust|careers?|jobs?|contact|about|company|team|' +
  'pricing|plans?|login|signin|signup|register|demo|book-a-demo|waitlist|status|' +
  'case-stud(?:y|ies)|customers?|partners?|press|events?|webinars?|podcasts?|' +
  'changelog|docs?|documentation|api|support|help|faq|search|tag|tags|category|' +
  'categories|author|authors|page|feed|rss|sitemap|solutions?|products?|' +
  'enterprise|platform|inference|compute|model-factory|cloud|hardware|sandbox' +
  ')(?:/|$)',
  'i',
);

const BLOG_PREFIX_RE = /^\/(?:blog|news|posts|articles|index|updates|research\/blog)\//i;

/** Canonicalize a URL for deduplication against tracked `data/` URLs. */
export function normalizeUrl(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const path = u.pathname.replace(/\/+$/, '') || '/';
    return `${host}${path}`;
  } catch {
    return null;
  }
}

/** Collect every normalized URL mentioned anywhere in `data/` YAML files. */
export function trackedUrls(texts: string[]): Set<string> {
  const seen = new Set<string>();
  const re = /https?:\/\/[^\s"'<>)\]]+/g;
  for (const text of texts) {
    for (const m of text.matchAll(re)) {
      const clean = m[0].replace(/[.,;:]+$/, '');
      const norm = normalizeUrl(clean);
      if (norm) seen.add(norm);
    }
  }
  return seen;
}

/** True when a URL path is worth reviewing as a blog post or site-root launch. */
export function isCandidatePath(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, '') || '/';
  if (p === '/' || /^\/(?:blog|news|research|articles|posts|models)$/i.test(p)) return false;
  if (/\.(?:png|jpe?g|svg|webp|gif|ico|css|js|xml|json|pdf|woff2?)$/i.test(p)) return false;
  if (BOILERPLATE_RE.test(p)) return false;
  return true;
}

/** Classify whether a candidate sits under `/blog` or at a custom/site-root route. */
export function classifyKind(pathname: string): 'root' | 'blog' {
  return BLOG_PREFIX_RE.test(pathname) ? 'blog' : 'root';
}

const unescapeXml = (s: string) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim();

/** Parse `<url>` entries from a standard XML sitemap. */
export function parseSitemap(xml: string): DiscoveredPage[] {
  const out: DiscoveredPage[] = [];
  for (const block of xml.split(/<url\b[^>]*>/i).slice(1)) {
    const loc = block.match(/<loc>\s*([^<\s]+)\s*<\/loc>/i)?.[1];
    if (!loc) continue;
    let pathname: string;
    try {
      pathname = new URL(loc).pathname;
    } catch {
      continue;
    }
    if (!isCandidatePath(pathname)) continue;
    const lastmod = block.match(/<lastmod>\s*(\d{4}-\d{2}-\d{2})/i)?.[1];
    out.push({ url: loc, date: lastmod, kind: classifyKind(pathname) });
  }
  return out;
}

/** Parse `<item>` (RSS) or `<entry>` (Atom) records from a syndication feed. */
export function parseRss(xml: string): DiscoveredPage[] {
  const out: DiscoveredPage[] = [];
  const blocks = xml.includes('<item')
    ? xml.split(/<item\b[^>]*>/i).slice(1)
    : xml.split(/<entry\b[^>]*>/i).slice(1);
  for (const block of blocks) {
    const link =
      block.match(/<link>([^<]+)<\/link>/i)?.[1]?.trim() ??
      block.match(/<link\b[^>]*href=["']([^"']+)["']/i)?.[1]?.trim();
    if (!link) continue;
    let pathname: string;
    try {
      pathname = new URL(link).pathname;
    } catch {
      continue;
    }
    if (!isCandidatePath(pathname)) continue;
    const title = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const pub =
      block.match(/<pubDate>([^<]+)<\/pubDate>/i)?.[1] ??
      block.match(/<(?:published|updated)>([^<]+)<\/(?:published|updated)>/i)?.[1];
    let date: string | undefined;
    if (pub) {
      const parsed = Date.parse(pub.trim());
      if (Number.isFinite(parsed)) date = new Date(parsed).toISOString().slice(0, 10);
    }
    out.push({
      url: link,
      date,
      title: title ? unescapeXml(title).replace(/\s+/g, ' ') : undefined,
      kind: classifyKind(pathname),
    });
  }
  return out;
}

/** Extract same-origin blog/research links from a lab's blog index HTML. */
export function parseBlogHtml(html: string, baseUrl: string): DiscoveredPage[] {
  const base = new URL(baseUrl);
  const baseHost = base.hostname.toLowerCase().replace(/^www\./, '');
  const seen = new Set<string>();
  const out: DiscoveredPage[] = [];
  for (const m of html.matchAll(/href=["']([^"'#?]+)["']/gi)) {
    let resolved: URL;
    try {
      resolved = new URL(m[1], base);
    } catch {
      continue;
    }
    if (resolved.hostname.toLowerCase().replace(/^www\./, '') !== baseHost) continue;
    if (!isCandidatePath(resolved.pathname)) continue;
    const norm = normalizeUrl(resolved.href);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    out.push({ url: resolved.href, kind: classifyKind(resolved.pathname) });
  }
  return out;
}

/** Filter discovered pages down to untracked URLs, deduplicated. */
export function untrackedPages(
  pages: DiscoveredPage[], tracked: Set<string>, since?: string,
): DiscoveredPage[] {
  const byNorm = new Map<string, DiscoveredPage>();
  for (const p of pages) {
    const norm = normalizeUrl(p.url);
    if (!norm || tracked.has(norm)) continue;
    if (since && p.date && p.date < since) continue;
    if (!byNorm.has(norm)) byNorm.set(norm, p);
  }
  return [...byNorm.values()];
}

export function targetsForLab(slug: string, labUrl?: string): FeedTarget[] {
  if (OVERRIDES[slug]) return OVERRIDES[slug];
  if (!labUrl) return [];
  try {
    const origin = new URL(labUrl).origin;
    return [
      { kind: 'sitemap', url: `${origin}/sitemap.xml` },
      { kind: 'rss', url: `${origin}/rss.xml` },
      { kind: 'blog', url: `${origin}/blog` },
    ];
  } catch {
    return [];
  }
}

async function fetchText(url: string): Promise<{ ok: boolean; status: number; text: string }> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(15_000),
    });
    return { ok: res.ok, status: res.status, text: res.ok ? await res.text() : '' };
  } catch {
    return { ok: false, status: 0, text: '' };
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const flag = (f: string) => {
    const i = argv.indexOf(f);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const plan = argv.includes('--plan');
  const since = flag('--since');
  const limit = Number(flag('--limit') ?? 20);
  const only = new Set(argv.filter((a) => !a.startsWith('--') && a !== since && a !== String(limit)));

  const tracked = trackedUrls(
    (await glob('data/**/*.yaml')).map((f) => readFileSync(f, 'utf-8')),
  );

  const labFiles = (await glob('data/labs/*.yaml')).sort();
  const labs: { slug: string; targets: FeedTarget[] }[] = [];
  for (const lf of labFiles) {
    const slug = basename(lf, '.yaml');
    if (only.size && !only.has(slug)) continue;
    const lab = parse(readFileSync(lf, 'utf-8')) ?? {};
    const targets = targetsForLab(slug, typeof lab.url === 'string' ? lab.url : undefined);
    if (targets.length) labs.push({ slug, targets });
  }

  if (plan) {
    for (const { slug, targets } of labs) {
      console.log(slug);
      for (const t of targets) console.log(`  [${t.kind}] ${t.url}`);
    }
    return;
  }

  console.log(`${tracked.size} URLs already tracked across data/; probing ${labs.length} lab(s)\n`);
  let totalUntracked = 0;

  for (const { slug, targets } of labs) {
    const collected: DiscoveredPage[] = [];
    const hitSources: string[] = [];
    for (const t of targets) {
      const res = await fetchText(t.url);
      if (!res.ok || !res.text) continue;
      let parsed: DiscoveredPage[] = [];
      if (t.kind === 'sitemap' && res.text.includes('<loc>')) parsed = parseSitemap(res.text);
      else if (t.kind === 'rss' && (res.text.includes('<item') || res.text.includes('<entry'))) parsed = parseRss(res.text);
      else if (t.kind === 'blog') parsed = parseBlogHtml(res.text, t.url);
      if (parsed.length) {
        collected.push(...parsed);
        hitSources.push(`${t.kind}:${parsed.length}`);
        // Stop falling back once sitemap or rss succeeded (unless override explicitly listed both).
        if (!OVERRIDES[slug] && (t.kind === 'sitemap' || t.kind === 'rss')) break;
      }
    }

    const fresh = untrackedPages(collected, tracked, since);
    // Show site-root / custom-path pages first (highest miss risk), then dated newest-first.
    fresh.sort((a, b) =>
      Number(a.kind === 'blog') - Number(b.kind === 'blog') ||
      (b.date ?? '').localeCompare(a.date ?? ''),
    );
    if (!fresh.length) {
      console.log(`${slug}: 0 untracked (${hitSources.join(', ') || 'no feed reached'})`);
      continue;
    }
    totalUntracked += fresh.length;
    console.log(`\n${slug} (${fresh.length} untracked via ${hitSources.join(', ')})`);
    for (const p of fresh.slice(0, limit)) {
      const tag = p.kind === 'root' ? '[root]' : '[blog]';
      const dt = p.date ? ` ${p.date}` : '';
      const ttl = p.title ? ` — ${p.title}` : '';
      console.log(`  ${tag}${dt} ${p.url}${ttl}`);
    }
    if (fresh.length > limit) console.log(`  ... +${fresh.length - limit} more (pass --limit)`);
  }

  console.log(`\n${totalUntracked} total untracked blog/site-root URLs across ${labs.length} lab(s).`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
