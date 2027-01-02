import type { Key, ModelRow } from '../data/models';
import { parse, rowMatches } from './filters/state';
import type { FilterChangeDetail, FilterDimension } from './filters/types';

const overview: Key[] = ['name', 'stage', 'date', 'intel', 'progress', 'total', 'active', 'arch', 'context'];
const training: Key[] = [
  'name',
  'pti',
  'ue',
  'code',
  'paired',
  'stage',
  'total',
  'active',
  'tokens',
  'intel',
  'date',
];
const metrics: Key[] = ['pti', 'ue', 'code'];
const numeric = new Set([
  'intel',
  'progress',
  'total',
  'active',
  'context',
  'openness',
  'tokens',
  'experts',
  'topk',
  'languages',
  'variants',
  'benchmarks',
  ...metrics,
]);
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function compareRows(a: ModelRow, b: ModelRow, key: Key, asc: boolean) {
  const x = a.data[key],
    y = b.data[key];
  const missing = (v: string) => !v || v === 'unknown';
  if (missing(x) || missing(y)) return Number(missing(x)) - Number(missing(y));
  const cmp =
    (key === 'intel' && a.tier - b.tier) ||
    (numeric.has(key) ? Number(x) - Number(y) : collator.compare(x, y));
  return asc ? cmp : -cmp;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string | number) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = String(text);
  return node;
}
function link(href: string, text: string) {
  const a = el('a', text);
  a.href = href;
  return a;
}

export function initModels() {
  const id = <T extends HTMLElement = HTMLElement>(key: string) => document.getElementById(key) as T;
  const input = (key: string) => id<HTMLInputElement>(key);
  const rows: ModelRow[] = JSON.parse(id('model-data').textContent!);
  const dims: FilterDimension[] = JSON.parse(id('filter-bar-config').textContent!).dimensions;
  const grid = id('grid');
  const table = id<HTMLTableElement>('pti-table');
  const head = table.tHead!.rows[0];
  const body = table.tBodies[0];
  const headers = new Map(Array.from(head.cells, (th) => [th.dataset.key as Key, th]));
  const keys = [...headers.keys()];
  const chooser = id<HTMLDialogElement>('choose');
  const checks = Array.from(chooser.querySelectorAll('input'));
  const info = id<HTMLDialogElement>('info');
  const query = input('query'),
    from = input('from'),
    to = input('to'),
    independent = input('independent');
  const order = id<HTMLSelectElement>('sort');
  const prev = id<HTMLButtonElement>('prev'),
    next = id<HTMLButtonElement>('next');
  const url = new URLSearchParams(location.search);
  let state = parse(url, dims);
  let pre = url.get('view') === 'pretraining' || url.has('metric');
  const requested = url.get('metric') === 'ue-code' ? 'code' : (url.get('metric') as Key);
  let metric: Key = metrics.includes(requested) ? requested : 'pti';
  const defaults = () => (pre ? training : overview);
  const requestedKeys = url.get('cols')?.split(',');
  let visible = new Set(
    requestedKeys?.some((k) => headers.has(k as Key))
      ? keys.filter((k) => k === 'name' || requestedKeys.includes(k))
      : defaults(),
  );
  let sort =
    (Array.from(order.options).find((o) => o.value === url.get('sort'))?.value as Key) ||
    (pre ? metric : 'date');
  let asc = url.has('asc') ? url.get('asc') === '1' : ascending(sort);
  let page = 0;
  const size = 100;
  query.value = url.get('q') ?? '';
  from.value = url.get('from') ?? '';
  to.value = url.get('to') ?? '';
  independent.checked = url.get('independent') === '1';
  const dates = id('dates-toggle');
  function showDates(show: boolean) {
    dates.setAttribute('aria-expanded', String(show));
    dates.textContent = from.value || to.value ? 'Dates •' : 'Dates';
  }
  showDates(!!from.value || !!to.value);
  dates.onclick = () => showDates(dates.getAttribute('aria-expanded') !== 'true');
  const hint = id('scroll-hint');
  function scrollHint() {
    hint.hidden = grid.scrollWidth <= grid.clientWidth + 1;
  }
  new ResizeObserver(scrollHint).observe(grid);
  function ascending(k: Key) {
    return metrics.includes(k) || (k !== 'date' && !numeric.has(k));
  }
  function sync() {
    const u = new URL(location.href);
    const set = (k: string, v: string) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    set('q', query.value);
    set('from', from.value);
    set('to', to.value);
    set('view', pre ? 'pretraining' : '');
    set('metric', pre ? (metric === 'code' ? 'ue-code' : metric) : '');
    set('independent', pre && independent.checked ? '1' : '');
    set('sort', sort === (pre ? metric : 'date') ? '' : sort);
    set('asc', asc === ascending(sort) ? '' : asc ? '1' : '0');
    const custom = keys.some((k) => visible.has(k) !== defaults().includes(k));
    set('cols', custom ? keys.filter((k) => visible.has(k)).join(',') : '');
    if (u.href !== location.href) history.replaceState(null, '', u);
  }

  function explain(row?: ModelRow, key?: Key) {
    id('info-heading').textContent = row ? row.values.name : 'Reading the table';
    id('method').hidden = !!row;
    const readings = id('readings');
    readings.replaceChildren();
    if (row && key === 'intel') {
      readings.append(el('p', `AA Intelligence Index · ${row.version ?? 'Unversioned'} · ${row.data.intel}`));
      const list = el('ul');
      for (const h of row.history ?? [])
        list.append(el('li', `${h.score} · ${h.version ?? 'Unversioned'} · replaced ${h.until}`));
      readings.append(list.childElementCount ? list : el('p', 'No earlier readings recorded.'));
    } else if (row && key === 'progress') {
      const description = id('progress-guide').cloneNode(true) as HTMLElement;
      description.removeAttribute('id');
      readings.append(el('p', `${row.notes.progress} · ${row.data.progress}`), description);
    }
    info.showModal();
  }
  id('guide').onclick = () => explain();
  function makeRow(row: ModelRow, index: number, cols: Key[]) {
    const tr = el('tr');
    tr.className = 'pti-row';
    Object.assign(tr.dataset, row.data);
    for (const key of cols) {
      const td = tr.insertCell();
      const v = row.values[key];
      const note = (row.notes as Partial<Record<Key, string>>)[key];
      if (note) td.title = note;
      if (v == null || v === '') {
        td.className = 'missing';
        td.textContent = '—';
      } else if (key === 'name') {
        const identity = el('div');
        identity.className = 'identity';
        const box = el('div'),
          lab = el('small');
        lab.append(link('/labs/' + row.data.lab, row.values.lab));
        box.append(link(row.href, row.values.name), lab);
        // In the overview both AA columns can be blank for a measured base model.
        // Show its qualifying result without changing custom column selections.
        if (!pre && row.values.intel == null && row.values.progress == null &&
            cols.length === overview.length && cols.every(k => overview.includes(k))) {
          const metric = metrics.find(k => row.values[k] != null);
          const caption = metric ? headers.get(metric)!.textContent!.trim() : 'Held-out BPB';
          lab.append(' · ' + caption + (metric ? ' ' + row.values[metric] : ''));
        }
        identity.append(el('span', index + 1), box);
        td.append(identity);
      } else if (key === 'stage') {
        const label = el('span', v + (row.inferred ? '*' : ''));
        label.className = 'stage-label';
        td.append(label);
      } else if (key === 'intel' || key === 'progress') {
        const btn = el('button', v + (key === 'intel' && row.history?.length ? ' ↺' : ''));
        btn.setAttribute(
          'aria-label',
          `${row.values.name} ${key === 'intel' ? 'AAII history' : 'Progress Index'} · ${v}`,
        );
        btn.onclick = () => explain(row, key);
        td.append(btn);
      } else if (key === 'total' && row.estimate) td.append(link(row.estimate, String(v)));
      else if ((key === 'ue' || key === 'code') && row.ueSource) td.append(link(row.ueSource, String(v)));
      else td.textContent = String(v);
    }
    return tr;
  }

  // Only materialize one page of cells. Sort and filter the entire catalog
  // against the same raw values assigned to data-* even for hidden columns.
  function render(reset = true) {
    if (reset) page = 0;
    const q = query.value.trim().toLocaleLowerCase();
    const matching = rows
      .filter(
        (r) =>
          (!pre ||
            (r.pretraining &&
              (!independent.checked ||
                (r.data[metric] && (metric === 'pti' || r.data.provenance === 'independent'))))) &&
          (!q || (r.values.name + ' ' + r.values.lab).toLocaleLowerCase().includes(q)) &&
          (!from.value || r.values.date >= from.value) &&
          (!to.value || r.values.date <= to.value) &&
          rowMatches(r.data, state, dims),
      )
      .sort((a, b) => compareRows(a, b, sort, asc));
    const cols = keys.filter((k) => visible.has(k));
    if (pre) {
      const priority = ['name', metric, ...metrics.filter((k) => k !== metric), 'paired'];
      const rank = (key: Key) => (priority.includes(key) ? priority.indexOf(key) : priority.length);
      cols.sort((a, b) => rank(a) - rank(b));
    }
    if (head.cells.length !== cols.length || cols.some((k, i) => head.cells[i] !== headers.get(k)))
      head.replaceChildren(...cols.map((k) => headers.get(k)!));
    for (const [k, h] of headers) {
      if (k === sort) h.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
      else h.removeAttribute('aria-sort');
    }
    const count = matching.length;
    const start = page * size,
      end = Math.min(count, start + size);
    body.replaceChildren(...matching.slice(start, end).map((r, i) => makeRow(r, start + i, cols)));
    grid.scrollTop = 0;
    id('results').textContent = count.toLocaleString('en-US') + (count === 1 ? ' scored model' : ' scored models');
    id('empty').hidden = !!count;
    id('empty').textContent =
      to.value && from.value > to.value
        ? 'The start date must be on or before the end date.'
        : 'No models match. Try a different filter or reset the view.';
    id('range').textContent = count ? `${start + 1}–${end} of ${count}` : '';
    prev.disabled = !page;
    next.disabled = end >= count;
    order.value = sort;
    id('direction').textContent = asc ? '↑' : '↓';
    id('direction').title = asc ? 'Ascending' : 'Descending';
    id('training').hidden = !pre;
    id('all').setAttribute('aria-pressed', String(!pre));
    id('pretraining').setAttribute('aria-pressed', String(pre));
    for (const btn of metricButtons) btn.setAttribute('aria-pressed', String(btn.dataset.metric === metric));
    sync();
    scrollHint();
  }

  function setSort(k: Key, reverse: boolean) {
    asc = reverse ? !asc : ascending(k);
    sort = k;
    if (pre && metrics.includes(k)) {
      metric = k;
      grid.scrollLeft = 0;
    }
    visible.add(k);
    render();
    reveal(k);
  }
  function reveal(k: Key) {
    if (!visible.has(k)) return;
    const cell = headers.get(k)!;
    const box = grid.getBoundingClientRect(),
      rect = cell.getBoundingClientRect();
    if (k === 'name') grid.scrollLeft = 0;
    else if (rect.left < box.left + head.cells[0].offsetWidth || rect.right > box.right)
      grid.scrollLeft += rect.left - box.left - head.cells[0].offsetWidth - 1;
  }
  head.onclick = (e) => {
    const k = (e.target as HTMLElement).closest('button')?.dataset.sort as Key;
    if (k) {
      setSort(k, k === sort);
      if (!e.detail) headers.get(k)?.querySelector('button')?.focus({ preventScroll: true });
    }
  };
  order.onchange = () => setSort(order.value as Key, false);
  id('direction').onclick = () => setSort(sort, true);
  const metricButtons = document.querySelectorAll<HTMLButtonElement>('[data-metric]');
  metricButtons.forEach((b) => (b.onclick = () => setSort(b.dataset.metric as Key, false)));
  for (const toggle of ['all', 'pretraining'])
    id(toggle).onclick = () => {
      if (pre === (toggle === 'pretraining')) return;
      pre = toggle === 'pretraining';
      visible = new Set(defaults());
      independent.checked = false;
      grid.scrollLeft = 0;
      setSort(pre ? metric : 'date', false);
    };
  id('filter-bar').addEventListener('filters:changed', (e) => {
    state = (e as CustomEvent<FilterChangeDetail>).detail.state;
    render();
  });
  from.oninput = to.oninput = () => {
    showDates(true);
    render();
  };
  query.oninput = independent.onchange = () => render();
  prev.onclick = () => {
    page--;
    render(false);
  };
  next.onclick = () => {
    page++;
    render(false);
  };
  function select(cols: Set<Key>) {
    checks.forEach((c) => (c.checked = cols.has(c.value as Key)));
  }
  id('columns').onclick = () => {
    chooser.returnValue = '';
    select(visible);
    chooser.showModal();
  };
  chooser.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(
    (b) =>
      (b.onclick = () => {
        const preset = b.dataset.preset;
        select(
          new Set(
            preset === 'default'
              ? overview
              : preset === 'training'
                ? training
                : preset === 'all'
                  ? keys
                  : ['name'],
          ),
        );
      }),
  );
  chooser.onclose = () => {
    if (chooser.returnValue !== 'apply') return;
    visible = new Set(checks.filter((c) => c.checked).map((c) => c.value as Key));
    grid.scrollLeft = 0;
    render();
  };
  for (const modal of [info, chooser]) modal.onkeydown = (e) => e.stopPropagation();
  render();
  if (url.has('sort')) reveal(sort);
}
