import assert from 'node:assert/strict';
import { chromium, firefox } from 'playwright';

const base = process.env.BASE_URL ?? 'http://localhost:4321';
const browser = await (process.env.BROWSER === 'firefox' ? firefox : chromium).launch();
const errors = [];
try {
  for (const width of [1280, 375, 320]) {
    const p = await browser.newPage({ viewport: { width, height: 720 }, hasTouch: width < 600 });
    p.setDefaultTimeout(6000);
    p.on('pageerror', (e) => errors.push(e.message));
    const saved = [];
    await p.route('**/api/me/filters*', (route) => {
      const req = route.request();
      if (req.method() === 'POST') {
        saved.push({ id: 1, ...req.postDataJSON() });
        return route.fulfill({ json: { filter: saved[0] }, status: 201 });
      }
      return route.fulfill({ json: { filters: saved } });
    });
    const go = async (path) => {
      await p.goto(base + path);
      await p.locator('tbody .pti-row').first().waitFor();
    };
    const rows = p.locator('tbody tr');
    const count = () => p.locator('thead th').count();
    const noOverflow = async () =>
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await go('/models');
    assert.equal(await rows.count(), 100);
    await noOverflow();
    assert.equal(await p.locator('thead th').nth(1).getAttribute('data-key'), 'lab');
    const checkLinks = async () => assert(await rows.evaluateAll(rs => rs.every(r => {
      const [model, lab] = r.cells;
      return model.textContent === r.dataset.name &&
        model.querySelector('a')?.pathname.startsWith('/outputs/') &&
        lab.querySelector('a')?.pathname === '/labs/' + r.dataset.lab &&
        lab.textContent.trim().length > 0;
    })));
    await checkLinks();
    if (width === 1280) {
      let seen = 0;
      for (;;) {
        const checks = await rows.evaluateAll(rs => rs.map(r => {
          const { intel, progress, pti, ue, code, paired } = r.dataset;
          return !!(intel || progress || pti || ue || code || paired);
        }));
        assert(checks.every(Boolean), 'Every overview row has a qualifying result');
        await checkLinks();
        seen += checks.length;
        if (await p.isDisabled('#next')) break;
        await p.click('#next');
      }
      assert.equal(await p.innerText('#results'), seen.toLocaleString('en-US') + ' scored models');
      await go('/models');
    }
    await p.click('#next');
    assert.match(await p.innerText('#range'), /^101–/);
    await checkLinks();
    await p.selectOption('#sort', 'lab');
    const labs = await rows.locator('td.lab a').allTextContents();
    const byName = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
    assert.deepEqual(labs, [...labs].sort(byName.compare));
    await p.click('#columns');
    await p.click('[data-preset=all]');
    await p.click('[value=apply]');
    await p.waitForFunction(() => document.querySelectorAll('th').length === 30);
    await noOverflow();
    const sticky = await p.locator('#grid').evaluate((grid) => {
      grid.scrollLeft = 900;
      grid.scrollTop = 350;
      const h = grid.querySelector('th').getBoundingClientRect(),
        box = grid.getBoundingClientRect();
      return (
        grid.scrollLeft >= 800 &&
        grid.scrollTop >= 300 &&
        Math.abs(h.top - box.top) <= 2 &&
        Math.abs(h.left - box.left) <= 2
      );
    });
    assert(sticky);
    await p.selectOption('#sort', 'active');
    for (const desc of [true, false]) {
      const vals = await rows.evaluateAll((rs) => rs.map((r) => +r.dataset.active));
      assert(
        vals.length && vals.every((n, i) => n > 0 && (!i || (desc ? n <= vals[i - 1] : n >= vals[i - 1]))),
      );
      await p.click('#direction');
    }
    await p.click('#columns');
    await p.click('[data-preset=none]');
    await p.click('button[value=cancel]');
    assert.equal(await count(), 30);
    await p.fill('#query', 'GPT-5.5');
    if (width <= 600) await p.click('#dates-toggle');
    await p.fill('#from', '2026-04-23');
    await p.fill('#to', '2026-04-23');
    await p.click('.palette-btn');
    await p.click('[data-dim-key="region"]');
    await p.locator('input[data-slug=usa]').check();
    await p.click('.stage-done');
    await p.locator('.palette-panel').waitFor({ state: 'hidden' });
    await p.selectOption('#sort', 'intel');
    assert.equal(await rows.count(), 1);
    assert.equal(await rows.first().getAttribute('data-name'), 'GPT-5.5');
    await p.click('button[aria-label*="AAII history"]');
    assert((await p.locator('#readings li').count()) >= 4);
    await p.click('#info button');
    await p.selectOption('#sort', 'progress');
    await p.click('button[aria-label*="Progress Index"]');
    assert.match(await p.locator('#readings').innerText(), /GPT-5\.5/);
    await p.click('#info button');
    await p.click('.sv-toggle');
    await p.click('.sv-save');
    await p.fill('.sv-name', 'Comparison');
    await Promise.all([
      p.waitForResponse((r) => r.url().includes('/api/me/filters') && r.request().method() === 'POST'),
      p.click('.sv-confirm'),
    ]);
    assert.equal(saved[0]?.page, 'models');
    assert.equal(new URLSearchParams(saved[0].query).get('region'), 'usa');
    await go('/models');
    await p.click('.sv-toggle');
    await p.click('.sv-list a');
    await p.waitForFunction(() => document.querySelectorAll('tbody tr').length === 1);
    assert.equal(await count(), 30);
    assert.equal(await p.inputValue('#sort'), 'progress');
    assert.equal(await p.inputValue('#to'), '2026-04-23');
    assert.equal(await p.inputValue('#query'), 'GPT-5.5');
    await noOverflow();
    await p.fill('#to', '2026-04-22');
    assert.equal(await rows.count(), 0);
    assert(await p.isVisible('#empty'));
    await go('/models?cols=name,date');
    assert.equal(await p.locator('td.lab').count(), 0);
    assert.equal(await rows.first().locator('td').first().innerText(), await rows.first().getAttribute('data-name'));
    await go('/pretraining?metric=ue-code');
    assert(await rows.first().locator('td.lab a').isVisible());
    assert.equal(await p.inputValue('#sort'), 'code');
    await p.check('#independent');
    assert((await rows.count()) > 0);
    assert(
      await rows.evaluateAll((rs) =>
        rs.every((r) => r.dataset.provenance === 'independent' && r.dataset.code),
      ),
    );
    await noOverflow();
    await p.close();
    console.log(
      '✓',
      width,
      'paging, sticky axes, sorting, dates, history, progress, filters, saved view round trip and legacy metrics',
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
