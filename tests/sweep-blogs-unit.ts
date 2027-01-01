/**
 * Regression guard for the lab blog / sitemap / site-root discovery probe
 * (scripts/sweep-blogs.ts).
 *
 * Motivated by two real misses:
 *   1. Anthropic Claude Haiku 5.5 (`anthropic.com/claude-haiku-5-5`, site root).
 *   2. Prime Intellect INTELLECT-5-mini (`primeintellect.ai/pretraining`, site
 *      root, no HuggingFace weights and no arXiv paper at launch).
 *
 * Run: npm run test:sweep-blogs
 */
import {
  normalizeUrl, trackedUrls, isCandidatePath, classifyKind,
  parseSitemap, parseRss, parseBlogHtml, untrackedPages, targetsForLab,
} from '../scripts/sweep-blogs';

let failures = 0;
function check(name: string, ok: boolean, detail = '') {
  console.log(`${ok ? '✓' : '✗'} ${name}${detail ? `  ${detail}` : ''}`);
  if (!ok) failures++;
}

// ------------------------------------------------------------ URL normalization

check('normalizeUrl strips www, protocol, and trailing slash',
  normalizeUrl('https://www.primeintellect.ai/pretraining/') === 'primeintellect.ai/pretraining');
check('normalizeUrl matches http vs https',
  normalizeUrl('http://arcee.ai/blog/x') === normalizeUrl('https://www.arcee.ai/blog/x/'));
check('trackedUrls extracts YAML URLs and normalizes them',
  trackedUrls(['url: https://www.primeintellect.ai/blog/intellect-4\n']).has('primeintellect.ai/blog/intellect-4'));

// --------------------------------------------------------- boilerplate filtering

check('site-root /pretraining is kept as candidate', isCandidatePath('/pretraining'));
check('site-root /claude-haiku-5-5 is kept as candidate', isCandidatePath('/claude-haiku-5-5'));
check('nested /research/nanogpt-speedrun is kept', isCandidatePath('/research/nanogpt-speedrun'));
check('blog post /blog/intellect-4 is kept', isCandidatePath('/blog/intellect-4'));
check('boilerplate /careers is filtered', !isCandidatePath('/careers'));
check('boilerplate /privacy-policy is filtered', !isCandidatePath('/privacy-policy'));
check('boilerplate /case-study/nvidia is filtered', !isCandidatePath('/case-study/nvidia'));
check('bare index /blog is filtered', !isCandidatePath('/blog'));
check('classifyKind flags /pretraining as root', classifyKind('/pretraining') === 'root');
check('classifyKind flags /blog/intellect-4 as blog', classifyKind('/blog/intellect-4') === 'blog');

// -------------------------------------------------------------- sitemap parser

const primeSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://www.primeintellect.ai/careers</loc></url>
  <url><loc>https://www.primeintellect.ai/privacy-policy</loc></url>
  <url><loc>https://www.primeintellect.ai/case-study/nvidia</loc></url>
  <url><loc>https://www.primeintellect.ai/pretraining</loc></url>
  <url><loc>https://www.primeintellect.ai/blog/intellect-4</loc></url>
  <url><loc>https://www.primeintellect.ai/research/nanogpt-speedrun</loc></url>
</urlset>`;

const parsedSitemap = parseSitemap(primeSitemap);
check('sitemap surfaces /pretraining as a root candidate',
  parsedSitemap.some((p) => p.url.endsWith('/pretraining') && p.kind === 'root'));
check('sitemap surfaces /research/nanogpt-speedrun',
  parsedSitemap.some((p) => p.url.endsWith('/research/nanogpt-speedrun')));
check('sitemap drops careers, privacy-policy, and case-study',
  parsedSitemap.length === 3, `got ${parsedSitemap.length}`);

// Regression: when INTELLECT-4 is tracked and INTELLECT-5-mini is not,
// untrackedPages surfaces /pretraining and hides /blog/intellect-4.
const tracked = trackedUrls(['url: https://www.primeintellect.ai/blog/intellect-4']);
const fresh = untrackedPages(parsedSitemap, tracked);
check('untrackedPages surfaces /pretraining when untracked',
  fresh.some((p) => p.url.endsWith('/pretraining')));
check('untrackedPages suppresses already-tracked /blog/intellect-4',
  !fresh.some((p) => p.url.endsWith('/blog/intellect-4')));

// ------------------------------------------------------------------ RSS parser

const openaiRss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
  <item>
    <title><![CDATA[Introducing GPT-6]]></title>
    <link>https://openai.com/index/gpt-6/</link>
    <pubDate>Tue, 15 Dec 2026 10:00:00 GMT</pubDate>
  </item>
  <item>
    <title>Older Post</title>
    <link>https://openai.com/index/old-post/</link>
    <pubDate>Mon, 01 Jun 2026 10:00:00 GMT</pubDate>
  </item>
</channel></rss>`;

const rssItems = parseRss(openaiRss);
check('RSS parser reads title, link, and ISO date',
  rssItems.length === 2 && rssItems[0].title === 'Introducing GPT-6' && rssItems[0].date === '2026-12-15');
check('untrackedPages --since filters older RSS items',
  untrackedPages(rssItems, new Set(), '2026-11-01').length === 1);

// -------------------------------------------------------------- HTML fallback

const blogHtml = `
  <a href="/pretraining">INTELLECT-5-mini</a>
  <a href="/blog/intellect-4">INTELLECT-4</a>
  <a href="/careers">Jobs</a>
  <a href="https://external.example.com/other">External</a>
`;
const htmlItems = parseBlogHtml(blogHtml, 'https://www.primeintellect.ai/blog');
check('HTML parser keeps same-origin /pretraining and /blog/intellect-4 only',
  htmlItems.length === 2 && htmlItems.some((p) => p.url.endsWith('/pretraining')));

// --------------------------------------------------------------- target lookup

check('targetsForLab uses OpenAI RSS override',
  targetsForLab('openai', 'https://openai.com')[0].url === 'https://openai.com/news/rss.xml');
check('targetsForLab builds default sitemap/rss/blog chain for generic lab',
  targetsForLab('some-lab', 'https://example.ai/about').map((t) => t.kind).join(',') === 'sitemap,rss,blog');

console.log(failures ? `\n${failures} failing` : '\nall passing');
process.exit(failures ? 1 : 0);
