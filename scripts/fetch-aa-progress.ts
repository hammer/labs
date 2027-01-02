// Refresh only reviewed model → release matches. AA can repoint an existing
// slug at a new checkpoint, so neither slug nor fuzzy name is sufficient.
import { readFileSync, writeFileSync } from 'node:fs';
import { z } from 'zod';
import snapshot from '../data/aa-progress.json';

const payload = process.env.AA_PAYLOAD
  ? readFileSync(process.env.AA_PAYLOAD, 'utf8')
  : await fetch(snapshot.source, { headers: { RSC: '1' } }).then((r) => {
      if (!r.ok) throw Error(`AA returned ${r.status}`);
      return r.text();
    });
const schema = z
  .array(
    z.object({
      slug: z.string(),
      name: z.string(),
      progressIndex: z.number().finite(),
      release: z.object({ id: z.string() }),
    }),
  )
  .min(250);
const records = payload.split('\n').flatMap((line) => {
  if (!line.includes('"progressIndex":')) return [];
  const result = schema.safeParse(JSON.parse(line.slice(line.indexOf(':') + 1))?.[3]?.models);
  return result.success ? result.data : [];
});
const bySlug = new Map(records.map((row) => [row.slug, row]));
if (!records.length || records.length !== bySlug.size)
  throw Error('Missing or ambiguous AA Progress payload');
let changed = 0;
for (const [key, item] of Object.entries(snapshot.models)) {
  const row = bySlug.get(item.slug);
  if (!row || row.release.id !== item.release) throw Error(`Review ${key} before refreshing ${item.slug}`);
  const score = Math.round(row.progressIndex * 10) / 10;
  if (item.score !== score || item.name !== row.name) {
    console.log(key, item.name, item.score, '→', row.name, score);
    changed++;
    Object.assign(item, { score, name: row.name });
  }
}
console.log(
  records.length,
  'AA releases,',
  Object.keys(snapshot.models).length,
  'verified,',
  changed,
  'changes',
);
if (process.argv.includes('--write')) {
  snapshot.observed = new Date().toISOString().slice(0, 10);
  writeFileSync('data/aa-progress.json', JSON.stringify(snapshot, null, 2) + '\n');
}
