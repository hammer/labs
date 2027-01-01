import { isGrouped, type Lab } from '../schema.js';
import {
  homeModels, largestModel, rankableModels, rankablePretrainingModels, topIntelligence, topPretraining,
  type HomeModel, type OutputWithMeta,
} from './loader.js';
import { getObservations, readingKey, type Observations } from './observations.js';
import type { Changes, HomeHistory, LabHistory } from '../lib/as-of.js';

function firstRelease(output: OutputWithMeta): string {
  if (!isGrouped(output)) return output.date;
  return output.outputs.reduce((first, sub) => sub.date && sub.date < first ? sub.date : first, output.date);
}

// Evaluate only on days something could change for this lab. A runner-up
// overtaking the leader on a rescore matters as much as a new model launch.
function changes<T>(days: string[], read: (day: string) => T | null): Changes<T | null> {
  const result: Changes<T | null> = [];
  let last = 'null';
  for (const day of [...new Set(days)].sort()) {
    const value = read(day);
    const key = JSON.stringify(value);
    if (key !== last) result.push([day, value]);
    last = key;
  }
  return result;
}

function intelligenceHistory(models: HomeModel[], obs: Observations, today: string) {
  const days: string[] = [];
  const checkpoints = models.map(unit => {
    const { slug, subName, model } = unit;
    const history = model.intelligence_index_history ?? [];
    const oldest = history.at(-1);
    // An explicit replacement date is evidence even for checkpoints promoted
    // from variant notes, where the initial score has no standalone Git entry.
    const first = obs.intelligence.get(readingKey(slug, subName, oldest?.score ?? model.intelligence_index!));
    const start = [first ?? today, oldest?.until ?? today].sort()[0];
    const openness = model.openness_index === undefined ? undefined
      : obs.openness.get(readingKey(slug, subName, model.openness_index)) ?? today;
    days.push(unit.date, start, ...history.map(h => h.until));
    if (openness) days.push(openness);
    if (model.open_weights_date) days.push(model.open_weights_date);
    return { unit, history, start, openness };
  });
  return changes(days, day => {
    const eligible: HomeModel[] = [];
    for (const { unit, history, start, openness } of checkpoints) {
      if (unit.date > day || start > day) continue;
      const { model } = unit;
      // Newest first. 'until' names the first day of the replacement.
      const reading = history.findLast(h => h.until > day);
      eligible.push({ ...unit, model: {
        intelligence_index: reading ? reading.score : model.intelligence_index,
        intelligence_index_version: reading ? reading.version : model.intelligence_index_version,
        open_weights: model.open_weights && (!model.open_weights_date || model.open_weights_date <= day),
        openness_index: openness && openness <= day ? model.openness_index : undefined,
        openness_index_version: model.openness_index_version,
      } });
    }
    return topIntelligence(eligible);
  });
}

function pretrainingHistory(models: HomeModel[]) {
  const days: string[] = [];
  for (const unit of models) {
    days.push(unit.date);
    for (const h of unit.model.pretraining_index_history ?? []) days.push(h.until);
  }
  return changes(days, day => {
    const eligible: HomeModel[] = [];
    for (const unit of models) {
      if (unit.date > day) continue;
      const history = unit.model.pretraining_index_history ?? [];
      const reading = history.findLast(h => h.until > day);
      eligible.push({
        ...unit,
        model: {
          ...unit.model,
          pretraining_index: reading ? reading.score : unit.model.pretraining_index,
          pretraining_index_version: reading ? reading.version : unit.model.pretraining_index_version,
        },
      });
    }
    return topPretraining(eligible);
  });
}

function monthEnd(date: string): string {
  if (date.length === 10) return date;
  const [year, month] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

function valuations(lab: Lab, obs: Observations, today: string): LabHistory['valuations'] {
  // Old private amounts include corrections and rounds that never closed.
  // Only use explicitly retained private marks. Listed caps are observations
  // from the refresh day, never interpolated or applied to the entire month.
  const marks: LabHistory['valuations'] = (lab.valuation_history ?? []).map(v => [monthEnd(v.date), v]);
  const current = lab.valuation;
  if (current) {
    const past = obs.valuations.get(lab.slug) ?? [];
    const recorded = past.find(({ value: v }) =>
      v.type === current.type && v.date === current.date && v.amount === current.amount)?.observed ?? today;
    const end = monthEnd(current.date);
    const start = current.type === 'market-cap' || recorded < end ? recorded : end;
    if (current.type === 'market-cap') {
      for (const { observed, value } of past) {
        if (value.type === 'market-cap' && observed < start && observed >= value.date) {
          marks.push([observed, { amount: value.amount, date: value.date }]);
        }
      }
    }
    marks.push([start < current.date ? end : start, { amount: current.amount, date: current.date }]);
  }
  return marks.sort(([a], [b]) => a.localeCompare(b));
}

export function buildHomeHistory(
  labs: Lab[], outputs: OutputWithMeta[], today: string, obs = getObservations(),
): HomeHistory {
  const result: HomeHistory = { releases: [], labs: {} };
  const byLab = new Map<string, OutputWithMeta[]>();
  for (const output of outputs) {
    result.releases.push(firstRelease(output));
    for (const slug of new Set([output.lab].flat())) {
      if (!byLab.has(slug)) byLab.set(slug, []);
      byLab.get(slug)!.push(output);
    }
  }
  result.releases.sort();
  for (const lab of labs) {
    const entries = byLab.get(lab.slug) ?? [];
    const releases = entries.map(firstRelease).sort();
    const models = homeModels(entries);
    const scaleDays = models.flatMap(({ date, model }) => [
      date, ...[model, ...model.variants ?? []].flatMap(m => m.parameters_estimated?.posted ?? []),
    ]);
    result.labs[lab.slug] = {
      founded: lab.founded ?? releases[0] ?? today,
      type: lab.type ?? 'other',
      ipo: lab.ipo?.date ?? lab.ipo?.year.toString(),
      valuations: valuations(lab, obs, today),
      releases,
      scale: changes(scaleDays, day => largestModel(models, day)),
      intel: intelligenceHistory(rankableModels(lab.slug, models), obs, today),
      pretrain: pretrainingHistory(rankablePretrainingModels(lab.slug, models)),
    };
  }
  return result;
}
