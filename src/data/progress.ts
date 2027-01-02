import snapshot from '../../data/aa-progress.json';

export const { observed, version, source } = snapshot;
export type Progress = (typeof snapshot.models)[keyof typeof snapshot.models];
const scores = new Map<string, Progress>(Object.entries(snapshot.models));

// Group members have independent scores. Never fall back to a parent or sibling.
export function progressFor(lab: string, slug: string, member?: string) {
  return scores.get(`${lab}/${slug}${member ? '#' + member : ''}`);
}
