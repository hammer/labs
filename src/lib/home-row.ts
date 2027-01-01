import { estimateTitle, legacyTitle, postPtiTitle, pretrainTitle, scoreTitle, type labAt } from './as-of';

type Snapshot = ReturnType<typeof labAt>;

function modelLink(model: { labSlug: string; slug: string }, text: string) {
  const link = document.createElement('a');
  link.className = 'col-link';
  link.href = `/outputs/${model.labSlug}/${model.slug}`;
  link.textContent = text;
  return link;
}

function scoreLink(intel: Snapshot['intel'], open = false) {
  const entry = open ? intel?.open : intel;
  if (!entry) return '—';
  const link = modelLink(entry, String(entry.score));
  link.title = scoreTitle(entry, open);
  if (entry.tier === 1) {
    const marker = document.createElement('span');
    marker.className = 'aaii-legacy-marker';
    marker.title = legacyTitle;
    marker.textContent = 'v4';
    link.prepend(marker);
  }
  return link;
}

function scaleLink(largest: Snapshot['largest']) {
  if (!largest) return '—';
  const link = modelLink(largest, largest.params);
  if (largest.estimated) {
    const marker = document.createElement('span');
    marker.className = 'param-est-marker';
    marker.title = estimateTitle(largest.estimate);
    marker.dataset.url = largest.estimate?.source ?? '';
    marker.textContent = '~';
    link.prepend(marker);
  }
  return link;
}

function pretrainLink(pretrain: Snapshot['pretrain']) {
  if (!pretrain) return '—';
  const link = modelLink(pretrain, pretrain.score.toFixed(3));
  link.title = pretrainTitle(pretrain);
  if (pretrain.kind === 'post') {
    const marker = document.createElement('span');
    marker.className = 'pti-post-marker';
    marker.title = postPtiTitle;
    marker.textContent = 'pt';
    link.prepend(marker);
  }
  return link;
}

// Preserve the actual row and its user-specific attributes and handlers.
export function updateHomeRow(row: HTMLTableRowElement, snapshot: Snapshot) {
  const { type, ipo, valuation, count, largest, intel, pretrain } = snapshot;
  const cell = (key: string) => row.querySelector<HTMLElement>('.col-' + key)!;
  Object.assign(row.dataset, snapshot.data);
  const badge = cell('type').querySelector<HTMLElement>('.badge')!;
  badge.textContent = type;
  badge.style.setProperty('--badge-color', `var(--color-${type})`);
  cell('ipo').textContent = ipo || '—';
  cell('valuation').textContent = valuation?.amount ?? '—';
  cell('valuation').title = valuation ? `Valuation as of ${valuation.date}` : '';
  cell('outputs').textContent = String(count);
  cell('largest').replaceChildren(scaleLink(largest));
  cell('intelligence').replaceChildren(scoreLink(intel));
  cell('intel-open').replaceChildren(scoreLink(intel, true));
  cell('pretrain').replaceChildren(pretrainLink(pretrain));
  cell('inteldate').textContent = intel?.date.slice(0, 7) ?? '—';
  cell('inteldate').title = intel ? scoreTitle(intel) : '';
}
