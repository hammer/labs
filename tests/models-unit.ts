import assert from 'node:assert/strict';
import { scoreCoverage, modelRows, modelFilters, columns, type Key } from '../src/data/models';
import { compareRows } from '../src/lib/models-table';
import { parse, rowMatches } from '../src/lib/filters/state';
import { getAllOutputsChronological, isGrouped } from '../src/data/loader';
import snapshot from '../data/aa-progress.json';

assert.deepEqual(scoreCoverage({ stage: 'base', openness_index: 50, uncheatable_eval: { split: 'test' } }), []);
assert.deepEqual(scoreCoverage({ intelligence_index: 0 }), ['intel']);
assert.deepEqual(scoreCoverage({}, 0), ['progress']);
assert.deepEqual(scoreCoverage({ uncheatable_eval: { code: 0.4 } }), ['code']);
assert.deepEqual(scoreCoverage({ pretraining_index: 0.6 }), ['pti']);
const rows = modelRows();
const dims = modelFilters(rows);
const units = getAllOutputsChronological().flatMap((o) =>
  (isGrouped(o) ? o.outputs : [o])
    .filter((u) => {
      if (u.type !== 'model') return false;
      const m = u.model;
      const key = o._labSlug + '/' + o.slug + (isGrouped(o) ? '#' + u.name : '');
      return m?.intelligence_index != null || m?.pretraining_index != null ||
        m?.uncheatable_eval?.overall != null || m?.uncheatable_eval?.code != null ||
        !!m?.heldout_bpb?.length || Object.hasOwn(snapshot.models, key);
    })
    .map((u) => ({ name: u.name, date: u.date ?? o.date, model: u.model })),
);
assert.equal(rows.length, units.length);
assert.equal(new Set(rows.map((r) => r.href)).size, rows.length);
rows.forEach((r, i) => {
  const u = units[i];
  assert.ok(r.data.coverage.split(',').some(k => ['pti', 'ue', 'code', 'paired', 'intel', 'progress'].includes(k)));
  assert.equal(r.values.name, u.name);
  assert.equal(r.values.date, u.date);
  assert.equal(r.values.active, u.model?.active_parameters);
  assert.equal(
    r.values.total,
    u.model?.parameters ??
      (u.model?.parameters_estimated ? '~' + u.model.parameters_estimated.value : undefined),
  );
  assert.deepEqual(r.history, u.model?.intelligence_index_history);
  if (u.model?.stage) assert.equal(r.data.stage, u.model.stage);
  if (u.model?.pretraining_index || u.model?.uncheatable_eval || u.model?.heldout_bpb?.length)
    assert(r.pretraining);
});
const scores = Object.values(snapshot.models);
assert.equal(rows.filter((r) => r.data.progress).length, scores.length);
assert.equal(new Set(scores.map((s) => s.release)).size, scores.length);
assert.ok(scores.every((s) => Number.isFinite(s.score) && s.name && s.slug));
assert.equal(rows.find((r) => r.values.name === 'Mercury 3')?.data.progress, undefined);
assert.notEqual(
  rows.find((r) => r.values.name === 'DeepSeek-V4-Pro')?.values.progress,
  rows.find((r) => r.values.name === 'DeepSeek-V4-Flash')?.values.progress,
);
for (const k of Object.keys(columns) as Key[])
  for (const asc of [true, false]) {
    const ordered = rows.slice().sort((a, b) => compareRows(a, b, k, asc));
    const firstBlank = ordered.findIndex((r) => !r.data[k] || r.data[k] === 'unknown');
    if (firstBlank >= 0)
      assert(
        ordered.slice(firstBlank).every((r) => !r.data[k] || r.data[k] === 'unknown'),
        k,
      );
  }
const filter = (q: string) =>
  rows.filter((r) => rowMatches(r.data, parse(new URLSearchParams(q), dims), dims));
assert(
  filter('region=usa&type=private&lab=openai&stage=post-trained').some((r) => r.values.name === 'GPT-5.5'),
);
assert(filter('stage=base,both').every((r) => r.pretraining));
assert.deepEqual(
  filter('coverage=progress'),
  rows.filter((r) => r.data.progress),
);
assert.deepEqual(
  filter('active=1-10&arch=moe'),
  rows.filter((r) => r.data.arch === 'moe' && +r.data.active >= 1 && +r.data.active <= 10),
);
console.log(
  rows.length,
  'model units,',
  scores.length,
  'Progress matches,',
  rows.filter((r) => r.pretraining).length,
  'pretraining rows. All column blank ordering and facet checks passed.',
);
