// Mobile/responsive smoke tests. Structural assertions only — no pinned
// data counts, and test pages are discovered dynamically where possible,
// so routine data commits don't break this file.
//
// Run with the dev server up:  npm run dev  &  node tests/mobile-smoke.mjs
import { chromium } from 'playwright';
import { readFileSync } from 'fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:4321';
const browser = await chromium.launch({ headless: true });
const errs = [];

async function newPage(viewport = { width: 375, height: 667 }) {
  const ctx = await browser.newContext({ viewport, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(`${page.url()}: ${e.message}`));
  return page;
}

// With a large table the network can go idle while the browser is still
// parsing the page, before the modules restore sort and attach listeners.
async function navigate(page, url) {
  await page.goto(url);
  await page.waitForLoadState('networkidle');
}

const results = [];
function log(name, ok, detail = '') {
  const status = ok ? '✓' : '✗';
  console.log(`${status} ${name}${detail ? ` — ${detail}` : ''}`);
  results.push({ name, ok, detail });
}

async function overflowAt(page) {
  return page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  }));
}

// Chromium occasionally crashes a tab under rapid navigation; retry once
// on a fresh page rather than failing the whole suite.
async function goVisit(page, viewport, url) {
  try {
    await navigate(page, url);
    return page;
  } catch {
    try { await page.close(); } catch {}
    const fresh = await newPage(viewport);
    await navigate(fresh, url);
    return fresh;
  }
}

// ── Discover representative pages dynamically ─────────────────────────
const discover = await newPage({ width: 1280, height: 800 });
await navigate(discover, `${BASE}/`);
log('home opens Labs', await discover.locator('#lab-table').isVisible() &&
  await discover.locator('.nav-links [aria-current="page"]').textContent() === 'Labs' &&
  await discover.locator('h1').innerText() === 'Labs');
const labHref = await discover.evaluate(() =>
  document.querySelector('.lab-row')?.dataset.href ?? '/labs/anthropic');
await navigate(discover, `${BASE}/timeline`);
const outputHref = await discover.evaluate(() =>
  Array.from(document.querySelectorAll('.tl-row'))
    .map(r => r.dataset.href)
    .find(h => h && h.startsWith('/outputs/')) ?? null);
for (const path of ['/timeline', '/timeline?type=model&sort=ctx', '/timeline?type=model&sort=tokens']) {
  if (path !== '/timeline') await navigate(discover, BASE + path);
  for (const width of [769, 929, 930, 1081, 1280]) {
    await discover.setViewportSize({ width, height: 800 });
    const fits = await discover.evaluate(() =>
      document.querySelector('#timeline-table').clientWidth <= document.querySelector('main').clientWidth - 32);
    log('timeline fits content ' + path + ' @ ' + width, fits);
  }
}
await discover.close();

const pages = ['/', '/models', '/pretraining', '/timeline', labHref, '/whats-new'];
if (outputHref) pages.push(outputHref);
// The one historically-broken output page (long raw URL in notes); keep it
// in the matrix while it exists.
const mimo = await fetch(`${BASE}/outputs/xiaomi/mimo-v2-pro/`).then(r => r.ok).catch(() => false);
if (mimo) pages.push('/outputs/xiaomi/mimo-v2-pro');

// ── No horizontal overflow at phone/tablet widths ─────────────────────
// 320 is the supported floor since the #49 fix (home-table ≤360px tier).
const widths = [320, 360, 375, 412, 600, 700, 800, 900];
for (const width of widths) {
  const viewport = { width, height: 800 };
  let page = await newPage(viewport);
  for (const path of pages) {
    page = await goVisit(page, viewport, `${BASE}${path}`);
    if ([375, 800].includes(width) && ['/', '/models', '/pretraining', '/timeline', '/whats-new'].includes(path)) {
      const expected = path === '/pretraining' ? '/models' : path;
      const menu = width === 375 ? '#nav-menu-panel' : '.nav-links';
      if (width === 375) await page.click('#nav-menu-btn');
      const current = page.locator(menu + ' [aria-current="page"]');
      log('current tab ' + path + ' @ ' + width, await current.count() === 1 &&
        await current.isVisible() && await current.getAttribute('href') === expected &&
        await current.innerText() === await page.locator('h1').innerText());
      if (width === 375) await page.keyboard.press('Escape');
    }
    const t = await overflowAt(page);
    log(`no h-overflow ${path} @ ${width}px`, t.scrollW <= t.innerW, JSON.stringify(t));
  }
  await page.close();
}

// ── Home-table trim-tier boundaries ───────────────────────────────────
// The width list above steps in coarse jumps, so it can only catch an
// overflow that happens to sit on a sampled width. The home table's real
// risk is the pixel just *above* each trim tier, where a column set is
// released into the narrowest viewport that must hold it: at 881px (880+1)
// the 8-column set needed 882px and overflowed by 1px for months, unseen
// between the 800 and 900 samples. Probe each boundary and the pixel above
// it.
//
// The tier list is READ FROM THE STYLESHEET, not hardcoded. A hardcoded copy
// would go stale the moment a breakpoint moved — which is precisely how the
// 881px bug survived: the 880 boundary was correct when measured in 2026-07
// and drifted as labs widened the table. Deriving it means the guard follows
// the CSS automatically and picks up tiers added later.
{
  const css = readFileSync(new URL('../src/pages/index.astro', import.meta.url), 'utf-8');
  const tiers = [...new Set(
    [...css.matchAll(/@media \(max-width: (\d+)px\)/g)].map((m) => Number(m[1])),
  )].sort((a, b) => a - b);
  log('home trim tiers discovered from stylesheet', tiers.length > 0, tiers.join(', '));
  // One page per tier, not one for the whole loop. Reusing a single page across
  // repeated `networkidle` navigations leaks until Chromium dies with
  // ERR_INSUFFICIENT_RESOURCES, which Playwright surfaces as "Page crashed" —
  // and the crash takes the whole suite down mid-run, so it reads as a product
  // failure rather than a harness one. Measured: a fixed-width page fails on
  // the 14th navigation. This loop did exactly 12 while the home table had six
  // trim tiers, so it had been one tier from breaking; adding the Intelligence
  // (open) column's tier was what pushed it over. Scoping the page to a tier
  // caps it at two navigations regardless of how many tiers exist.
  for (const tier of tiers) {
    const page = await newPage({ width: 900, height: 800 });
    for (const width of [tier, tier + 1]) {
      await page.setViewportSize({ width, height: 800 });
      await navigate(page, `${BASE}/`);
      const t = await overflowAt(page);
      log(`no h-overflow / @ ${width}px (tier ${tier})`, t.scrollW <= t.innerW, JSON.stringify(t));
    }
    await page.close();
  }
}

// The native picker, its reset and the coverage note must fit even at
// 320px. Exercise the populated table as well as the sparse first day.
{
  const page = await newPage({ width: 320, height: 720 });
  await navigate(page, `${BASE}/`);
  const date = page.locator('#as-of');
  const min = await date.getAttribute('min');
  const max = await date.getAttribute('max');
  for (const width of [320, 375, 600, 844, 1280]) {
    await page.setViewportSize({ width, height: width === 844 ? 390 : 720 });
    for (const day of [min, max]) {
      await date.fill(day);
      const t = await page.evaluate(() => {
        const input = document.querySelector('#as-of');
        const rects = [input, document.querySelector('#latest')].map(el => el.getBoundingClientRect());
        return {
          fits: document.documentElement.scrollWidth <= innerWidth
            && rects.every(r => r.left >= 0 && r.right <= innerWidth && r.height >= 44),
          font: parseFloat(getComputedStyle(input).fontSize),
          day: new URL(location.href).searchParams.get('asof'),
        };
      });
      log(`as-of touch targets @ ${width}px on ${day}`, t.fits && t.font >= 16 && t.day === day, JSON.stringify(t));
    }
    await page.tap('#latest');
    log(`latest clears pinned date @ ${width}px`, !new URL(page.url()).searchParams.has('asof'));
  }
  await page.close();
}

// ── Landscape phone ───────────────────────────────────────────────────
{
  const page = await newPage({ width: 844, height: 390 });
  for (const path of ['/', '/timeline']) {
    await navigate(page, `${BASE}${path}`);
    const t = await overflowAt(page);
    log(`no h-overflow ${path} @ 844x390`, t.scrollW <= t.innerW, JSON.stringify(t));
  }
  await page.close();
}

// ── Signed-in nav must not overflow (issue #48) ───────────────────────
// The suite runs logged-out; the nav's crowded state (Collections + @user)
// only appears when signed in. DOM-inject that state and assert the nav bar
// still fits — this is a layout-only check, no real session needed.
// Widths match the main loop's phone range, including the 320px floor (#49).
for (const width of [320, 360, 375, 390, 412]) {
  const page = await newPage({ width, height: 800 });
  await navigate(page, `${BASE}/`);
  const t = await page.evaluate(() => {
    const nc = document.getElementById('nav-collections'); if (nc) nc.hidden = false;
    const na = document.getElementById('nav-account'); if (na) na.textContent = '@hammerbacher';
    const ni = document.querySelector('.nav-inner');
    return { over: ni.scrollWidth - ni.clientWidth };
  });
  log(`signed-in nav no-overflow @ ${width}px`, t.over <= 0, JSON.stringify(t));
  await page.close();
}

// ── Public collection share page 404 (issue #52) ──────────────────────
// Unknown token → styled 404 from the on-demand route; seed-free, so the
// suite can assert the new template's layout at every phone width. Needs
// migration 0006 on the local D1 (wrangler d1 migrations apply … --local).
{
  const path = '/collections/00000000000000000000000000000000';
  for (const width of widths) {
    const viewport = { width, height: 800 };
    let page = await newPage(viewport);
    page = await goVisit(page, viewport, `${BASE}${path}`);
    const t = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      h1: document.querySelector('.pubcoll h1')?.textContent ?? '',
    }));
    log(`share-page 404 renders, no h-overflow @ ${width}px`,
      t.h1 === 'Collection not found' && t.scrollW <= t.innerW, JSON.stringify(t));
    await page.close();
  }
}

// ── Collections sharing pane layout (issue #52) ───────────────────────
// The suite runs logged-out, so DOM-inject the worst-case signed-in state:
// 120-char unbroken collection name + the public link row with a full URL.
for (const width of [360, 375, 412, 600]) {
  const page = await newPage({ width, height: 800 });
  await navigate(page, `${BASE}/collections`);
  const t = await page.evaluate(() => {
    document.getElementById('coll-app').hidden = false;
    document.getElementById('coll-detail').hidden = false;
    document.getElementById('coll-detail-name').textContent = 'x'.repeat(120);
    document.getElementById('cs-private').hidden = true;
    document.getElementById('cs-public').hidden = false;
    document.getElementById('cs-url').value =
      location.origin + '/collections/' + 'a'.repeat(32);
    return {
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
  log(`collections sharing pane no h-overflow @ ${width}px`, t.scrollW <= t.innerW, JSON.stringify(t));
  await page.close();
}

// ── Toast layout (issue #53) ──────────────────────────────────────────
// The toast is DOM-built by src/lib/ui/toast.ts; inject its exact structure
// with a worst-case long message + Undo and assert it never causes
// horizontal overflow — and that on phones (≤600px, where it rides 52px
// higher) it clears the timeline back-to-top button instead of covering it.
for (const width of widths) {
  const page = await newPage({ width, height: 800 });
  await navigate(page, `${BASE}/timeline`);
  const t = await page.evaluate(() => {
    const toast = document.createElement('div');
    toast.className = 'ui-toast';
    const msg = document.createElement('span');
    msg.className = 'ui-toast-msg';
    msg.textContent = 'Removed "category:a-really-long-unbroken-tag-value-meant-to-stress-wrapping-behavior"';
    const act = document.createElement('button');
    act.className = 'ui-toast-action';
    act.textContent = 'Undo';
    toast.append(msg, act);
    document.body.appendChild(toast);
    const btt = document.getElementById('back-to-top');
    btt?.classList.remove('hidden'); // force-visible for the layout check
    const tr = toast.getBoundingClientRect();
    const br = btt ? btt.getBoundingClientRect() : null;
    const overlap = br && window.innerWidth <= 600
      ? !(tr.bottom <= br.top || tr.top >= br.bottom || tr.right <= br.left || tr.left >= br.right)
      : false;
    return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, overlap };
  });
  log(`toast no h-overflow, clears back-to-top @ ${width}px`, t.scrollW <= t.innerW && !t.overlap, JSON.stringify(t));
  await page.close();
}

// ── Publish button armed state wraps inside the button (issue #53) ────
{
  const page = await newPage({ width: 360, height: 800 });
  await navigate(page, `${BASE}/collections`);
  const t = await page.evaluate(() => {
    document.getElementById('coll-app').hidden = false;
    document.getElementById('coll-detail').hidden = false;
    document.getElementById('cs-private').hidden = false;
    const b = document.getElementById('cs-publish');
    b.textContent = 'Anyone with the link can view — confirm';
    b.classList.add('armed');
    return { scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth };
  });
  log('armed publish button no h-overflow @ 360px', t.scrollW <= t.innerW, JSON.stringify(t));
  await page.close();
}

// ── New account-layer inputs inherit the global 16px coarse rule ──────
// hasTouch:true flips (pointer: coarse) in headless Chromium, so this guards
// the global.css rule that keeps iOS from zooming on focus (issue #48).
{
  const page = await newPage({ width: 375, height: 800 });
  await navigate(page, `${BASE}/collections`);
  const fs = await page.evaluate(() => getComputedStyle(document.getElementById('coll-create-name')).fontSize);
  log('collections create input 16px on touch', fs === '16px', fs);
  await page.close();
}

// ── Search dropdown stays within the viewport ─────────────────────────
for (const width of [375, 620]) {
  const page = await newPage({ width, height: 800 });
  await navigate(page, `${BASE}/`);
  await page.click('#nav-search-btn');
  await page.waitForSelector('.search-dropdown:not(.hidden)');
  const r = await page.evaluate(() => {
    const b = document.querySelector('.search-dropdown').getBoundingClientRect();
    return { left: Math.round(b.left), right: Math.round(b.right), vw: window.innerWidth };
  });
  log(`search dropdown within viewport @ ${width}px`, r.left >= 0 && r.right <= r.vw, JSON.stringify(r));
  await page.close();
}

// ── Typeahead: letters a/n/i must type, not run All/None/Invert ───────
{
  const page = await newPage({ width: 1280, height: 800 });
  await navigate(page, `${BASE}/timeline`);
  await page.keyboard.press('f');
  await page.waitForSelector('.palette-panel:not(.hidden)');
  await page.keyboard.type('lab');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.value-typeahead');
  await page.fill('.value-typeahead', '');
  await page.type('.value-typeahead', 'anthropic');
  const t = await page.evaluate(() => ({
    value: document.querySelector('.value-typeahead').value,
    chips: new URLSearchParams(window.location.search).get('lab'),
  }));
  log('typeahead types "anthropic" intact', t.value === 'anthropic' && !t.chips, JSON.stringify(t));
  await page.close();
}

// ── Timeline mobile sort select: visible, sorts, syncs from URL ───────
{
  const page = await newPage({ width: 375, height: 667 });
  await navigate(page, `${BASE}/timeline`);
  const visible = await page.evaluate(() => {
    const el = document.querySelector('#sort-control');
    return el && getComputedStyle(el).display !== 'none';
  });
  log('timeline sort select visible @ 375px', !!visible);

  await page.selectOption('#sort-select', 'stars');
  const order = await page.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('.tl-row'))
      .filter(r => r.style.display !== 'none' && r.dataset.stars)
      .slice(0, 2);
    return rows.map(r => Number(r.dataset.stars));
  });
  log('sort select reorders by stars desc', order.length === 2 && order[0] >= order[1], JSON.stringify(order));

  // Active-metric value is visible in the stacked meta line.
  const metricShown = await page.evaluate(() => {
    const cell = document.querySelector('.tl-row td.col-stars');
    return cell && getComputedStyle(cell).display !== 'none';
  });
  log('active metric visible while metric-sorted @ 375px', !!metricShown);

  await navigate(page, `${BASE}/timeline?sort=citations`);
  const synced = await page.evaluate(() => document.querySelector('#sort-select').value);
  log('sort select syncs from ?sort=citations', synced === 'citations', synced);
  await page.close();
}

// ── View bar: sort select must not clip the view-toggle buttons ───────
// The always-visible select shares one flex row with the view toggle at
// zero slack; clipping happens inside overflow:hidden, so document
// scrollWidth checks can never catch it — assert containment directly.
for (const width of [360, 375]) {
  const page = await newPage({ width, height: 740 });
  await navigate(page, `${BASE}/timeline`);
  const t = await page.evaluate(() => {
    const toggle = document.querySelector('.view-toggle');
    const tr = toggle.getBoundingClientRect();
    const btns = Array.from(document.querySelectorAll('.view-btn'));
    const lastBtn = btns[btns.length - 1].getBoundingClientRect();
    const ctl = document.querySelector('#sort-control');
    return {
      toggleClipped: toggle.scrollWidth > toggle.clientWidth + 1,
      lastBtnInside: lastBtn.right <= tr.right + 1,
      sortVisible: getComputedStyle(ctl).display !== 'none',
    };
  });
  const ok = !t.toggleClipped && t.lastBtnInside && t.sortVisible;
  log(`view bar: sort select does not clip view toggle @ ${width}px`, ok, JSON.stringify(t));
  await page.close();
}

// ── Model column set active: no overflow in the 1081–1240px band ──────
// Above the 1080px relaxation tier the 7-column table is already near
// min-content; the 6-column model set must trigger the relaxations itself.
for (const width of [1100, 1200]) {
  const page = await newPage({ width, height: 800 });
  await navigate(page, `${BASE}/timeline?type=model&sort=params`);
  await page.waitForFunction(() =>
    document.getElementById('timeline-table').dataset.colset === 'model');
  const t = await overflowAt(page);
  log(`no h-overflow timeline model colset @ ${width}px`, t.scrollW <= t.innerW, JSON.stringify(t));
  await page.close();
}

// ── Sorted model value visible in the stacked meta line @ 375px ───────
{
  const page = await newPage({ width: 375, height: 667 });
  await navigate(page, `${BASE}/timeline?type=model&sort=params`);
  await page.waitForFunction(() =>
    document.getElementById('timeline-table').dataset.colset === 'model');
  const t = await page.evaluate(() => {
    const row = Array.from(document.querySelectorAll('.tl-row'))
      .find(r => r.style.display !== 'none' && r.dataset.params);
    const cell = row?.querySelector('td.col-params');
    return {
      shown: cell && getComputedStyle(cell).display !== 'none',
      text: cell?.textContent ?? '',
    };
  });
  log('sorted model value visible in stacked row @ 375px',
    !!t.shown && t.text.length > 0, JSON.stringify(t));
  await page.close();
}

// ── Scoped filter state: no overflow with filters + attr sort active ──
{
  const viewport = { width: 360, height: 740 };
  const page = await newPage(viewport);
  await navigate(page, `${BASE}/timeline?type=model&arch=moe&sort=aparams`);
  await page.waitForTimeout(200);
  const t = await overflowAt(page);
  log('no h-overflow timeline scoped-filtered @ 360px', t.scrollW <= t.innerW, JSON.stringify(t));
  await page.close();
}

// ── /pretraining metric switcher @ 320px & 375px (all 3 metrics fit, active col visible) ──
for (const width of [320, 375]) {
  const page = await newPage({ width, height: 720 });
  for (const metric of ['pti', 'ue', 'ue-code']) {
    await navigate(page, `${BASE}/pretraining?metric=${metric}`);
    const t = await page.evaluate((m) => {
      const colCls = m === 'pti' ? '.col-pti' : m === 'ue' ? '.col-ue' : '.col-ue-code';
      const th = document.querySelector(`#pti-table thead th${colCls}`);
      const visible = th ? getComputedStyle(th).display !== 'none' : false;
      const firstRow = document.querySelector('#pti-table tbody tr.pti-row');
      return {
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        activeColVisible: visible && th.getBoundingClientRect().right <= innerWidth && !!firstRow,
        first: firstRow?.dataset.name ?? '',
      };
    }, metric);
    log(`no h-overflow /pretraining?metric=${metric} @ ${width}px`,
      t.scrollW <= t.innerW && t.activeColVisible, JSON.stringify(t));
  }
  await page.close();
}

// ── Back-to-top appears on deep scroll (timeline @ phone width) ───────
{
  const page = await newPage({ width: 375, height: 667 });
  await navigate(page, `${BASE}/timeline`);
  const before = await page.evaluate(() =>
    getComputedStyle(document.querySelector('#back-to-top')).display);
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 3));
  await page.locator('#back-to-top').waitFor({ state: 'visible', timeout: 5000 });
  const after = await page.evaluate(() =>
    getComputedStyle(document.querySelector('#back-to-top')).display);
  log('back-to-top hidden at top, shown after scroll', before === 'none' && after !== 'none',
    `${before} -> ${after}`);
  await page.close();
}

// ── Desktop regression guards ─────────────────────────────────────────
{
  const page = await newPage({ width: 1280, height: 800 });
  await navigate(page, `${BASE}/`);

  // Sticky thead still pins to the viewport (no overflow wrapper crept in).
  await page.evaluate(() => window.scrollTo(0, 500));
  const theadTop = await page.evaluate(() =>
    Math.round(document.querySelector('.lab-table thead').getBoundingClientRect().top));
  log('sticky thead pinned @ 1280px after scroll', theadTop === 0, `top=${theadTop}`);

  // Desktop scroll-to-close of filter panels still works (body not locked).
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.keyboard.press('f');
  await page.waitForSelector('.palette-panel:not(.hidden)');
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(250);
  const closed = await page.evaluate(() =>
    document.querySelector('.palette-panel').classList.contains('hidden'));
  log('desktop scroll still closes filter panel', closed);
  await page.close();
}

// ── Summary ───────────────────────────────────────────────────────────
const failed = results.filter(r => !r.ok);
if (errs.length) {
  console.error('\nPage errors:');
  errs.forEach(e => console.error(`  ${e}`));
}
console.log(`\n${results.length - failed.length}/${results.length} passed`);
await browser.close();
process.exit(failed.length || errs.length ? 1 : 0);
