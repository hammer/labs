// Run with an Astro or Wrangler server. Mock account responses locally so
// Saved views and My tags are exercised without requiring a logged-in browser.
import assert from 'node:assert/strict';
import { chromium, firefox } from 'playwright';

const base = process.env.BASE_URL ?? 'http://localhost:4321';
const browser = await (process.env.BROWSER === 'firefox' ? firefox : chromium).launch();
const errors = [];
const param = (page, key) => new URL(page.url()).searchParams.get(key);
const rows = page => page.locator('.lab-row:visible');
async function open(page, query = '') {
  // Deferred modules can still be initializing when the network goes idle.
  await page.goto(base + '/' + query);
  await page.waitForLoadState('networkidle');
}
async function pageFor(width, timezoneId, hasTouch) {
  const page = await browser.newPage({ viewport: { width, height: 800 }, timezoneId, hasTouch });
  page.on('pageerror', e => errors.push(e.message));
  return page;
}
async function snapshot(page) {
  return rows(page).evaluateAll(rs => rs.map(row => ({
    data: { ...row.dataset },
    cells: [...row.cells].map(c => c.textContent.trim()),
    links: [...row.querySelectorAll('a')].map(a => [a.href, a.title]),
    estimates: [...row.querySelectorAll('.param-est-marker')].map(m => [m.title, m.dataset.url]),
  })));
}

try {
  const p = await pageFor(1680, 'America/Los_Angeles', false);
  await open(p);
  const input = p.locator('#as-of');
  const min = await input.getAttribute('min');
  const max = await input.getAttribute('max');
  const initial = await snapshot(p);
  assert.ok(initial.length > 0);
  assert.equal(await p.locator('.saved-views').isVisible(), false);
  await input.fill(min);
  assert.equal(await rows(p).first().getAttribute('data-outputs'), '1');
  assert.equal(await p.locator('#score-gap').isVisible(), true);
  assert.equal(await rows(p).locator('.col-intelligence a, .col-intel-open a').count(), 0);
  await input.fill(max);
  assert.deepEqual(await snapshot(p), initial);
  await p.click('#latest');
  assert.equal(param(p, 'asof'), null);
  assert.deepEqual(await snapshot(p), initial);
  console.log('✓ Pinned build day and reset match every original cell, link, estimate and attribute');

  const headers = await p.locator('th.sortable').evaluateAll(ths => ths.map(th => th.dataset.sort));
  for (const key of headers) {
    const th = p.locator(`th[data-sort="${key}"]`);
    for (const day of ['2026-06-15', '2026-11-19']) {
      await th.click();
      const direction = await th.getAttribute('aria-sort');
      await input.fill(day);
      assert.equal(await th.getAttribute('aria-sort'), direction);
      assert.equal(param(p, 'asof'), day);
      const check = await rows(p).evaluateAll((rs, { key, direction }) => rs.every((r, i) => {
        if (Number(r.querySelector('.col-rank').textContent) !== i + 1) return false;
        if (i === 0) return true;
        const prev = rs[i - 1].dataset;
        const curr = r.dataset;
        // BPB always places unscored labs after measured ones, in either direction.
        if (key === 'pretrain' && (!(Number(prev[key]) > 0) || !(Number(curr[key]) > 0))) {
          return !(Number(curr[key]) > 0);
        }
        const tier = key + 'Tier';
        const cmp = (Number(curr[tier]) - Number(prev[tier])) ||
          (['name', 'region', 'type', 'inteldate'].includes(key)
            ? curr[key].localeCompare(prev[key]) : Number(curr[key]) - Number(prev[key]));
        return direction === 'ascending' ? cmp >= 0 : cmp <= 0;
      }), { key, direction });
      assert.ok(check, `${key} ${direction} on ${day}`);
    }
  }
  await input.blur();
  await p.keyboard.press('j');
  assert.ok(await rows(p).first().evaluate(r => r.classList.contains('selected')));
  console.log(`✓ ${headers.length} columns × two sort directions, tier ordering, rank and keyboard selection`);

  await open(p, '?region=usa&type=private&ipo=private&valuation=100-&scale=1000-&intelligence=30-&outputs=1-&founded=2010-&openness=1-&asof=2026-06-15&sort=outputs&asc=1');
  assert.equal(await p.locator('.filter-chip').count(), 9);
  assert.ok(await rows(p).count() > 0);
  const before = await snapshot(p);
  await input.fill(min);
  assert.equal(await rows(p).count(), 0);
  assert.ok(await p.locator('#no-labs').isVisible());
  await input.fill('2026-06-15');
  assert.deepEqual(await snapshot(p), before);
  await p.reload();
  await p.waitForLoadState('networkidle');
  assert.deepEqual(await snapshot(p), before);
  await p.click('#latest');
  assert.equal(await p.locator('.filter-chip').count(), 9);
  await input.fill('2026-06-15');
  await p.click('.clear-all');
  assert.equal(param(p, 'asof'), '2026-06-15');
  assert.equal(param(p, 'sort'), 'outputs');
  assert.equal(param(p, 'asc'), '1');
  assert.equal(await p.locator('.filter-chip').count(), 0);
  await input.fill(min);
  // The pre-score notice pushes the Filter button down. A blind upward
  // flip used to put Region and the search field above the viewport.
  await p.setViewportSize({ width: 1280, height: 600 });
  await p.click('.palette-btn');
  const panel = p.locator('.palette-panel');
  async function checkPanel() {
    await panel.evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
    assert.ok(await panel.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight;
    }));
  }
  await checkPanel();
  await p.click('.dim-item[data-dim-key=region]');
  const counts = await p.locator('.value-count').allTextContents();
  assert.equal(counts.reduce((sum, n) => sum + Number(n), 0), await rows(p).count());
  await p.setViewportSize({ width: 720, height: 414 });
  await p.waitForFunction(() => document.querySelector('.palette-panel').getBoundingClientRect().bottom <= innerHeight);
  await checkPanel();
  await panel.locator('.value-multi-label').last().click();
  assert.equal(await p.locator('.filter-chip').count(), 1);
  await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 1680, height: 800 });
  console.log('✓ Nine filters, zero matches, reload, independent resets, short windows and population counts');

  await open(p, '?asof=2025-02-29&sort=name&asc=1&region=china');
  assert.equal(param(p, 'asof'), null);
  assert.equal(param(p, 'region'), 'china');
  assert.equal(await input.inputValue(), max);
  assert.ok(await p.locator('#date-warning').isVisible());
  await input.fill('2026-06-15');
  await input.fill('2099-01-01');
  await input.blur();
  assert.equal(param(p, 'asof'), '2026-06-15');
  assert.equal(await input.inputValue(), '2026-06-15');
  assert.ok(await p.locator('#date-warning').isVisible());
  await input.fill('2024-02-29');
  assert.equal(param(p, 'asof'), '2024-02-29');
  assert.ok(!await p.locator('#date-warning').isVisible());
  await p.locator('#latest').focus();
  await p.keyboard.press('Enter');
  assert.equal(param(p, 'asof'), null);
  await p.close();
  console.log('✓ Invalid dates, leap day, keyboard reset and unrelated URL state');

  const phone = await pageFor(320, 'Pacific/Auckland', true);
  const saved = 'asof=2026-06-15&sort=inteldate&asc=1&region=usa';
  await phone.route('**/api/me/filters*', r => r.fulfill({ json: { filters: [{ id: 1, name: 'June', query: saved }] } }));
  await phone.route('**/api/me/tags', r => r.fulfill({ json: { tags: [{ tag: 'watch', target: 'lab:openai' }] } }));
  await open(phone, '?' + saved);
  await phone.tap('#about-dates');
  assert.ok(await phone.locator('#history-notes').isVisible());
  await phone.tap('#about-dates');
  await phone.tap('.sv-toggle');
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await phone.locator('.sv-current a').innerText(), 'June');
  await phone.tap('.mtf-toggle');
  await phone.tap('.mtf-item');
  await phone.tap('.mtf-toggle');
  assert.equal(await rows(phone).count(), 1);
  await phone.fill('#as-of', min);
  assert.equal(await rows(phone).count(), 0);
  await phone.fill('#as-of', '2026-11-19');
  assert.equal(await rows(phone).count(), 1);
  assert.equal(await rows(phone).first().getAttribute('data-slug'), 'openai');
  assert.equal(param(phone, 'sort'), 'inteldate');
  assert.equal(param(phone, 'asc'), '1');
  assert.equal(await phone.locator('th.col-inteldate').getAttribute('aria-sort'), 'ascending');
  assert.ok(await phone.locator('#hidden-sort').isVisible());
  await phone.tap('#hidden-sort');
  assert.equal(await phone.locator('th.col-inteldate').getAttribute('aria-sort'), 'descending');
  await phone.tap('.palette-btn');
  assert.ok(await phone.locator('.filter-backdrop').isVisible());
  assert.ok(await phone.evaluate(() => document.activeElement.tagName !== 'INPUT'));
  await phone.tap('.filter-backdrop', { position: { x: 2, y: 2 } });
  await phone.tap('#latest');
  assert.equal(param(phone, 'asof'), null);
  assert.equal(await rows(phone).count(), 1);
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await phone.close();
  assert.deepEqual(errors, []);
  console.log('✓ Touch sheet, Saved views, My tags, hidden-column sort and opposite UTC offsets');
} finally {
  await browser.close();
}
