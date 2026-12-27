// Build-only. The catalog records AA replacements, but not when the first
// reading appeared. Recover that lower bound from committed YAML, using the
// same UTC clock and batched Git reads as /whats-new.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { parse } from 'yaml';
import { batchFetchBlobs } from './git.js';
import type { Lab, Output } from '../schema.js';

export interface Observations {
  intelligence: Map<string, string>;
  openness: Map<string, string>;
  valuations: Map<string, Array<{ observed: string; value: NonNullable<Lab['valuation']> }>>;
}

// Output slugs are globally unique. Grouped checkpoints need their own keys.
export function readingKey(slug: string, subName: string | undefined, score: number) {
  return JSON.stringify([slug, subName, score]);
}

function record(out: Observations, raw: string, day: string, isLab: boolean) {
  // Historic files predate the current schema. Read only the fields we need.
  const data = parse(raw);
  if (!data?.slug) return;
  if (isLab) {
    const { slug, valuation } = data as Lab;
    if (valuation?.amount && valuation.date) {
      const marks = out.valuations.get(slug) ?? [];
      marks.push({ observed: day, value: valuation });
      out.valuations.set(slug, marks);
    }
    return;
  }
  const output = data as Output;
  const grouped = 'outputs' in output;
  for (const unit of grouped ? output.outputs : [output]) {
    if (!unit.model) continue;
    const { intelligence_index, openness_index } = unit.model;
    for (const [index, score] of [[out.intelligence, intelligence_index], [out.openness, openness_index]] as const) {
      if (typeof score !== 'number') continue;
      const key = readingKey(output.slug, grouped ? unit.name : undefined, score);
      if (!index.has(key)) index.set(key, day);
    }
  }
}

let cache: { head: string; observations: Observations } | undefined;
export function getObservations(): Observations {
  const observations: Observations = { intelligence: new Map(), openness: new Map(), valuations: new Map() };
  if (!existsSync('.git')) {
    console.warn('[as-of] Missing Git history. Using only catalog dates and explicit AA replacements.');
    return observations;
  }
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (cache?.head === head) return cache.observations;
  const log = execFileSync('git', [
    'log', '--reverse', '--no-renames', '--format=@%ct', '--raw', '--no-abbrev',
    '-G^ +((intelligence|openness)_index|amount):', head, '--', 'data/outputs', 'data/labs',
  ], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  const files = [];
  let day = '';
  for (const line of log.split('\n')) {
    if (line.startsWith('@')) day = new Date(Number(line.slice(1)) * 1000).toISOString().slice(0, 10);
    const change = /^:\d+ \d+ \w+ (\w+) [AM]\t(data\/(labs|outputs)\/.+\.yaml)$/.exec(line);
    if (change) files.push({ day, hash: change[1], isLab: change[3] === 'labs' });
  }
  const blobs = batchFetchBlobs(files.map(f => f.hash));
  for (const { day, hash, isLab } of files) {
    const raw = blobs.get(hash);
    if (!raw) throw new Error(`Missing history blob ${hash} from ${day}`);
    record(observations, raw, day, isLab);
  }
  cache = { head, observations };
  return observations;
}
