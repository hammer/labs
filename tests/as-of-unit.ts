import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { buildHomeHistory } from '../src/data/home-history.js';
import { readingKey, type Observations } from '../src/data/observations.js';
import {
  getAllLabs, getAllOutputsChronological, getLargestModel, getTopIntelligence,
  type OutputWithMeta,
} from '../src/data/loader.js';
import { countThrough, labAt, validDay } from '../src/lib/as-of.js';
import { isGrouped, type Lab } from '../src/schema.js';

const inRange = (s: string) => validDay(s, '2023-01-01', '2024-03-01');
for (const d of ['2023-01-01', '2024-02-29', '2024-03-01']) assert.ok(inRange(d));
for (const d of ['', '2022-12-31', '2023-02-29', '2024-02-30', '2024-03-02', '2024-2-2', '2024-02-03T12:00Z']) {
  assert.ok(!inRange(d), d);
}

// Synthetic dates deliberately separate release, first score, two changes,
// a later weight release, a variant estimate, an IPO and its first market cap.
const labs: Lab[] = [
  { name: 'A', slug: 'a', founded: '2024-02', region: 'usa', type: 'public',
    ipo: { year: 2024, date: '2024-04-02', exchange: 'TEST', ticker: 'A' },
    valuation_history: [{ amount: '$250M', date: '2024-02' }],
    valuation: { amount: '$1.2T', type: 'market-cap', date: '2024-04' } },
  { name: 'B', slug: 'b', founded: '2024', region: 'uk', type: 'academic' },
];
const outputs: OutputWithMeta[] = [
  { slug: 'external', _labSlug: 'a', lab: 'a', name: 'External', type: 'model', sources: [],
    date: '2024-03-03', model: { pretrained_from_scratch: false, intelligence_index: 90, intelligence_index_version: 'AA v5' } },
  { slug: 'group', _labSlug: 'b', lab: ['a', 'b'], name: 'Family', sources: [], date: '2024-02-29',
    outputs: [
      { type: 'model', name: 'One', date: '2024-02-20', model: {
        parameters: '1B', intelligence_index: 60, intelligence_index_version: 'AA v4.3', open_weights: true,
        openness_index: 55, variants: [{ name: 'Big', parameters: '2B',
          parameters_estimated: { value: '10B', source: 'https://example.org', posted: '2024-04-10' } }],
      } },
      { type: 'paper', name: 'Report' },
      { type: 'model', name: 'Two', date: '2024-03-01', model: {
        parameters: '5B', intelligence_index: 45, intelligence_index_version: 'AA v5',
        open_weights: true, open_weights_date: '2024-03-30',
        intelligence_index_history: [
          { score: 40, version: 'AA v5', until: '2024-03-25' },
          { score: 59, version: 'AA v4', until: '2024-03-15' },
        ],
      } },
    ] },
];
const observations: Observations = {
  intelligence: new Map([
    [readingKey('group', 'One', 60), '2024-02-22'],
    [readingKey('group', 'Two', 59), '2024-02-28'],
    [readingKey('external', undefined, 90), '2024-03-03'],
  ]),
  openness: new Map([[readingKey('group', 'One', 55), '2024-03-05']]),
  valuations: new Map([['a', [
    { observed: '2024-03-15', value: { type: 'private', amount: '$999B', date: '2024-03' } },
    { observed: '2024-04-02', value: { type: 'market-cap', amount: '$1T', date: '2024-04' } },
    { observed: '2024-04-09', value: labs[0].valuation! },
  ]]]),
};
const fixture = buildHomeHistory(labs, outputs, '2024-05-01', observations);
const a = (day: string) => labAt(fixture.labs.a, '2024-' + day);
assert.equal(a('01-31').exists, false);
assert.equal(a('02-01').exists, true);
assert.equal(a('02-19').count, 0);
assert.equal(a('02-20').count, 1);
assert.equal(a('02-21').intel, undefined);
assert.equal(a('02-22').intel?.labSlug, 'b');
assert.equal(a('02-28').valuation, undefined);
assert.equal(a('02-29').data.valuation, '0.25');
assert.equal(a('02-29').largest?.params, '2B');
assert.equal(a('03-01').largest?.params, '5B');
assert.equal(a('03-01').count, 1);
assert.equal(countThrough(fixture.releases, '2024-03-03'), 2);
assert.equal(a('03-03').count, 2);
assert.equal(labAt(fixture.labs.b, '2024-03-03').count, 1);
assert.equal(a('03-04').intel?.openness, undefined);
assert.equal(a('03-05').intel?.openness, 55);
assert.equal(a('03-14').intel?.score, 60);
assert.equal(a('03-15').intel?.score, 40);
assert.equal(a('03-15').intel?.tier, 2);
assert.equal(a('03-15').intel?.date, '2024-03-01');
assert.equal(a('03-24').intel?.score, 40);
assert.equal(a('03-25').intel?.score, 45);
assert.equal(a('03-29').intel?.open?.score, 60);
assert.equal(a('03-30').intel?.open?.score, 45);
assert.equal(a('03-30').intel?.openness, 55);
assert.equal(a('04-01').data.ipoStatus, 'private');
assert.equal(a('04-01').type, 'private');
assert.equal(a('04-01').data.valuation, '0.25');
assert.equal(a('04-02').ipo, '2024');
assert.equal(a('04-02').type, 'public');
assert.equal(a('04-02').data.valuation, '1000');
assert.equal(a('04-09').data.valuation, '1200');
assert.equal(a('04-09').largest?.estimated, false);
assert.equal(a('04-10').largest?.params, '10B');
assert.equal(a('04-10').largest?.estimated, true);
console.log('✓ Date validation, partial dates, groups, collaborations, score transitions, estimates, IPO and valuation');

// Real corpus: compare the pinned upper boundary with the undated selectors.
// Count independently from raw file affiliations, including pre-parent units.
const catalog = getAllOutputsChronological();
const allLabs = getAllLabs();
const today = new Date().toISOString().slice(0, 10);
const history = buildHomeHistory(allLabs, catalog, today);
const events = catalog.map(output => ({
  date: [output.date, ...(isGrouped(output) ? output.outputs.map(s => s.date ?? output.date) : [])].sort()[0],
  labs: [output.lab].flat(),
})).sort((a, b) => a.date.localeCompare(b.date));
const counts = new Map<string, number>();
let days = 0;
let total = 0;
for (let t = Date.parse(events[0].date); t <= Date.parse(today); t += 86400000) {
  const day = new Date(t).toISOString().slice(0, 10);
  while (events[total]?.date === day) {
    for (const slug of events[total++].labs) counts.set(slug, (counts.get(slug) ?? 0) + 1);
  }
  assert.equal(countThrough(history.releases, day), total, day);
  for (const { slug } of allLabs) {
    const row = labAt(history.labs[slug], day);
    assert.equal(row.count, counts.get(slug) ?? 0, slug + ' ' + day);
    if (row.intel) assert.ok(row.intel.date <= day);
    if (row.intel?.open) assert.ok(row.intel.open.date <= day);
    if (row.largest?.estimate?.posted) assert.ok(row.largest.estimate.posted <= day);
    if (row.valuation) assert.ok(row.valuation.date <= day);
  }
  days++;
}
for (const lab of allLabs) {
  const row = labAt(history.labs[lab.slug], today);
  assert.deepEqual(row.largest ?? null, getLargestModel(lab.slug), lab.slug);
  assert.deepEqual(row.intel ?? null, getTopIntelligence(lab.slug), lab.slug);
  assert.equal(row.type, lab.type ?? 'other');
  assert.equal(row.ipo, lab.ipo?.year.toString() ?? '');
  assert.equal(row.valuation?.amount, lab.valuation?.amount);
}
console.log(`✓ ${days} calendar days × ${allLabs.length} labs, ${total} distinct outputs, Latest parity`);

// Historical regression checks. No dependencies on present-day scores.
const snap = (slug: string, day: string) => labAt(history.labs[slug], day);
assert.ok(Object.values(history.labs).every(l => !labAt(l, '2026-04-01').intel));
assert.equal(snap('openai', '2026-06-15').intel?.score, 60);
assert.equal(snap('openai', '2026-06-16').intel?.score, 55);
assert.equal(snap('anthropic', '2026-11-18').type, 'private');
assert.equal(snap('anthropic', '2026-11-19').type, 'public');
assert.notEqual(snap('zai', '2026-12-22').intel?.open?.slug, 'glm-5.4');
assert.equal(snap('zai', '2026-12-23').intel?.open?.slug, 'glm-5.4');
const bytes = gzipSync(JSON.stringify(history)).length;
assert.ok(bytes < 50000, `History payload grew to ${bytes} compressed bytes`);
console.log(`✓ Real AA calibration, listing, delayed weights, ${bytes} bytes of compressed history`);
