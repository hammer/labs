import { getAllLabs, getAllOutputsChronological, getAllPeople } from '../data/loader.js';
import { isGrouped } from '../schema.js';
import type { SearchItem } from '../lib/search.js';

export function buildSearchData(): SearchItem[] {
  const labs: SearchItem[] = getAllLabs().map((l) => {
    const item: SearchItem = {
      type: 'lab',
      name: l.name,
      slug: l.slug,
      url: `/labs/${l.slug}`,
      sub: l.type || 'lab',
    };
    if (l.formerly && l.formerly.length > 0) item.formerly = l.formerly;
    return item;
  });

  const people: SearchItem[] = getAllPeople().map((p) => {
    const role = p.affiliations.find((a) => a.current)?.role || p.affiliations[0]?.role || '';
    const item: SearchItem = {
      type: 'person',
      name: p.name,
      slug: p.slug,
      url: `/people/${p.slug}`,
      sub: p.affiliations.filter((a) => a.current).map((a) => a.labName).join(', ') || p.affiliations[0]?.labName || '',
    };
    if (role) item.role = role;
    return item;
  });

  const outputs: SearchItem[] = getAllOutputsChronological().map((o) => {
    const arxivIds = new Set<string>();
    if (o.paper?.arxiv) arxivIds.add(o.paper.arxiv);
    if (isGrouped(o)) {
      o.outputs.forEach((sub) => {
        if (sub.paper?.arxiv) arxivIds.add(sub.paper.arxiv);
      });
    }

    const item: SearchItem = {
      type: 'output',
      name: o.name,
      slug: o.slug,
      url: `/outputs/${o._labSlug}/${o.slug}`,
      sub: o._labSlug,
      date: o.date,
    };
    if (arxivIds.size > 0) item.arxiv = Array.from(arxivIds).join(' ');
    if (o.tags && o.tags.length > 0) item.tags = o.tags;
    if (o.flagship) item.flagship = true;
    return item;
  });

  return [...labs, ...people, ...outputs];
}

export async function GET() {
  return new Response(JSON.stringify(buildSearchData()), {
    headers: { 'Content-Type': 'application/json' },
  });
}
