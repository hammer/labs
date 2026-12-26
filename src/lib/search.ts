export interface SearchItem {
  type: 'lab' | 'output' | 'person';
  name: string;
  slug: string;
  url: string;
  sub: string;
  date?: string;
  arxiv?: string;
  role?: string;
  tags?: string[];
  flagship?: boolean;
  formerly?: string[];
}

export interface PreparedSearchItem {
  item: SearchItem;
  nameLower: string;
  nameNorm: string;
  slugLower: string;
  slugNorm: string;
  subLower: string;
  roleLower: string;
  arxivIds: string[];
  formerlyLower: string[];
  formerlyNorm: string[];
  tagsLower: string[];
  nameWords: string[];
  nameSubTokens: string[];
  slugWords: string[];
  subWords: string[];
  subSubTokens: string[];
  roleWords: string[];
  tagSegments: string[];
  dateNum: number;
}

interface AcronymExpansion {
  primaryPhrases: string[];
  primaryTags: string[];
  secondaryPhrases?: string[];
  secondaryTags?: string[];
}

/**
 * Curated AI-research acronym expansions.
 * Primary phrases/tags denote direct equivalents (e.g. RSI ↔ recursive self-improvement);
 * secondary phrases/tags denote closely related domain terms (e.g. RSI ↔ self-improvement).
 */
export const ACRONYM_EXPANSIONS: Record<string, AcronymExpansion> = {
  rsi: {
    primaryPhrases: ['recursive self-improvement', 'recursive self improvement'],
    primaryTags: ['recursive-self-improvement'],
    secondaryPhrases: ['self-improving', 'self-improvement', 'self improving', 'self improvement'],
    secondaryTags: ['self-improvement'],
  },
  rl: {
    primaryPhrases: ['reinforcement learning'],
    primaryTags: ['rl', 'reinforcement-learning', 'rl-scaling'],
  },
  rlvr: {
    primaryPhrases: ['verifiable rewards', 'reinforcement learning with verifiable rewards'],
    primaryTags: ['rlvr', 'rl-scaling'],
  },
  rlhf: {
    primaryPhrases: ['reinforcement learning from human feedback'],
    primaryTags: ['rlhf'],
  },
  cot: {
    primaryPhrases: ['chain-of-thought', 'chain of thought'],
    primaryTags: ['chain-of-thought'],
  },
  dpo: {
    primaryPhrases: ['direct preference optimization'],
    primaryTags: ['dpo'],
  },
  sft: {
    primaryPhrases: ['supervised fine-tuning', 'supervised finetuning'],
    primaryTags: ['sft'],
  },
  opd: {
    primaryPhrases: ['on-policy distillation'],
    primaryTags: ['opd', 'on-policy-distillation'],
  },
  mopd: {
    primaryPhrases: ['multi-teacher on-policy distillation'],
    primaryTags: ['opd', 'on-policy-distillation'],
  },
  moe: {
    primaryPhrases: ['mixture of experts', 'mixture-of-experts'],
    primaryTags: ['moe'],
  },
  vlm: {
    primaryPhrases: ['vision-language', 'vision language'],
    primaryTags: ['vlm'],
  },
  ssm: {
    primaryPhrases: ['state space', 'state-space'],
    primaryTags: ['ssm', 'hybrid-ssm'],
  },
  asr: {
    primaryPhrases: ['speech recognition', 'automatic speech recognition'],
    primaryTags: ['asr'],
  },
  tts: {
    primaryPhrases: ['text-to-speech', 'text to speech'],
    primaryTags: ['tts'],
  },
  rag: {
    primaryPhrases: ['retrieval-augmented', 'retrieval augmented'],
    primaryTags: ['rag'],
  },
  peft: {
    primaryPhrases: ['parameter-efficient fine-tuning', 'parameter efficient fine tuning'],
    primaryTags: ['peft', 'lora'],
  },
};

function normalizeSpaces(lower: string): string {
  return lower.replace(/[^a-z0-9.]+/g, ' ').trim();
}

function tokenizeWords(lower: string): string[] {
  if (!lower) return [];
  const raw = lower.split(/[^a-z0-9.]+/).filter(Boolean);
  const out = new Set<string>();
  for (const tok of raw) {
    out.add(tok);
    if (tok.includes('.')) {
      const major = tok.split('.')[0];
      if (major) out.add(major);
    }
  }
  return Array.from(out);
}

/**
 * Splits camelCase, acronym-boundary, and word+version compounds (e.g.,
 * "InfraRSI" → ["infra", "rsi"], "AdaCoT" → ["ada", "cot"],
 * "Qwen4" → ["qwen", "4"], "FireRedTTS3" → ["fire", "red", "tts", "3"])
 * without splitting ordinary lowercase words like "University" or "Charles",
 * and without splitting single-letter version codes like "V4" or "K3".
 */
function tokenizeCamelSubTokens(original: string): string[] {
  if (!original) return [];
  const standard = original
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-zA-Z]{2,})(\d)/g, '$1 $2')
    .toLowerCase();
  const out = new Set(tokenizeWords(standard));

  // Preserve 3-letter mixed-case acronyms like CoT / MoE / ToT in compounds
  // (e.g. "AdaCoT" → "ada", "cot"; "JetMoE" → "jet", "moe").
  const mixedAcronym = original
    .replace(/([a-z0-9])([A-Z][a-z][A-Z](?![a-z]))/g, '$1 $2')
    .replace(/([a-zA-Z]{2,})(\d)/g, '$1 $2')
    .toLowerCase();
  for (const tok of tokenizeWords(mixedAcronym)) {
    out.add(tok);
  }
  return Array.from(out);
}

function parseDateNum(date?: string): number {
  if (!date) return 0;
  const digits = date.replace(/[^0-9]/g, '');
  if (!digits) return 0;
  return Number(digits.padEnd(8, '0').slice(0, 8)) || 0;
}

export function prepareSearchIndex(items: SearchItem[]): PreparedSearchItem[] {
  return items.map((item) => {
    const nameLower = item.name.toLowerCase();
    const slugLower = item.slug.toLowerCase();
    const subLower = (item.sub || '').toLowerCase();
    const roleLower = (item.role || '').toLowerCase();
    const arxivIds = (item.arxiv || '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const formerlyLower = (item.formerly || []).map((f) => f.toLowerCase());
    const tagsLower = (item.tags || []).map((t) => t.toLowerCase());
    const tagSegments = Array.from(
      new Set(tagsLower.flatMap((t) => tokenizeWords(t)))
    );

    return {
      item,
      nameLower,
      nameNorm: normalizeSpaces(nameLower),
      slugLower,
      slugNorm: normalizeSpaces(slugLower),
      subLower,
      roleLower,
      arxivIds,
      formerlyLower,
      formerlyNorm: formerlyLower.map(normalizeSpaces),
      tagsLower,
      nameWords: tokenizeWords(nameLower),
      nameSubTokens: tokenizeCamelSubTokens(item.name),
      slugWords: tokenizeWords(slugLower),
      subWords: tokenizeWords(subLower),
      subSubTokens: tokenizeCamelSubTokens(item.sub || ''),
      roleWords: tokenizeWords(roleLower),
      tagSegments,
      dateNum: parseDateNum(item.date),
    };
  });
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsWholePhrase(text: string, phrase: string): boolean {
  if (!text.includes(phrase)) return false;
  const re = new RegExp(`(^|[^a-z0-9])${escapeRegExp(phrase)}($|[^a-z0-9])`);
  return re.test(text);
}

interface TokenScore {
  score: number;
  primaryHit: boolean; // matched name/slug/formerly/arxiv at boundary or prefix
  midWordOnly: boolean;
}

function scoreToken(entry: PreparedSearchItem, token: string): TokenScore {
  let best = 0;
  let primaryHit = false;

  // 1. Exact field matches (1000)
  if (
    entry.nameLower === token ||
    entry.slugLower === token ||
    entry.arxivIds.includes(token) ||
    entry.formerlyLower.includes(token)
  ) {
    return { score: 1000, primaryHit: true, midWordOnly: false };
  }

  // 2. Whole-word / boundary / camelCase sub-token match in name, slug, or formerly (800–825)
  const hasSeparator = /[^a-z0-9.]/.test(token);
  const wholeNameOrSlugHit =
    entry.nameWords.includes(token) ||
    entry.slugWords.includes(token) ||
    entry.nameSubTokens.includes(token) ||
    entry.formerlyLower.some((f) => tokenizeWords(f).includes(token)) ||
    (hasSeparator &&
      (containsWholePhrase(entry.nameLower, token) ||
        containsWholePhrase(entry.slugLower, token) ||
        entry.formerlyLower.some((f) => containsWholePhrase(f, token))));

  if (wholeNameOrSlugHit) {
    const startsPrimary =
      entry.nameLower.startsWith(token) ||
      entry.slugLower.startsWith(token) ||
      entry.formerlyLower.some((f) => f.startsWith(token));
    best = Math.max(best, startsPrimary ? 825 : 800);
    primaryHit = true;
  }

  // 3. Acronym expansion (primary = 740, secondary = 680)
  const exp = ACRONYM_EXPANSIONS[token];
  if (exp) {
    if (
      exp.primaryPhrases.some((p) => entry.nameLower.includes(p)) ||
      exp.primaryTags.some((t) => entry.tagsLower.includes(t))
    ) {
      best = Math.max(best, 740);
    } else if (
      (exp.secondaryPhrases && exp.secondaryPhrases.some((p) => entry.nameLower.includes(p))) ||
      (exp.secondaryTags && exp.secondaryTags.some((t) => entry.tagsLower.includes(t)))
    ) {
      best = Math.max(best, 680);
    }
  }

  // 4. Exact tag match (680)
  if (entry.tagsLower.includes(token)) {
    best = Math.max(best, 680);
  }

  // 5. Prefix match on name, slug, formerly, or arxiv ID (600–640)
  if (
    entry.nameLower.startsWith(token) ||
    entry.slugLower.startsWith(token) ||
    entry.formerlyLower.some((f) => f.startsWith(token)) ||
    entry.arxivIds.some((id) => id.startsWith(token))
  ) {
    best = Math.max(best, 640);
    primaryHit = true;
  } else if (
    entry.nameWords.some((w) => w.startsWith(token)) ||
    entry.slugWords.some((w) => w.startsWith(token)) ||
    entry.nameSubTokens.some((w) => w.startsWith(token)) ||
    entry.formerlyLower.some((f) => tokenizeWords(f).some((w) => w.startsWith(token)))
  ) {
    best = Math.max(best, 600);
    primaryHit = true;
  }

  // 6. Boundary match on secondary metadata (sub / role / tag segments) (420)
  if (
    entry.subLower === token ||
    entry.subWords.includes(token) ||
    entry.subSubTokens.includes(token) ||
    entry.roleWords.includes(token) ||
    entry.tagSegments.includes(token)
  ) {
    best = Math.max(best, 420);
  }

  // 7. Prefix match on secondary metadata (320)
  if (
    entry.subWords.some((w) => w.startsWith(token)) ||
    entry.subSubTokens.some((w) => w.startsWith(token)) ||
    entry.roleWords.some((w) => w.startsWith(token)) ||
    entry.tagsLower.some((t) => t.startsWith(token))
  ) {
    best = Math.max(best, 320);
  }

  if (best > 0) {
    return { score: best, primaryHit, midWordOnly: false };
  }

  // Never allow curated short acronyms (e.g. "rsi", "rl", "cot") to match
  // incidentally mid-word (e.g. "university", "sparsification", "charles").
  if (exp && token.length <= 3) {
    return { score: 0, primaryHit: false, midWordOnly: false };
  }

  // 8. Mid-word substring fallbacks (heavily demoted)
  if (
    entry.nameLower.includes(token) ||
    entry.slugLower.includes(token) ||
    entry.formerlyLower.some((f) => f.includes(token)) ||
    entry.arxivIds.some((id) => id.includes(token))
  ) {
    return { score: 120, primaryHit: false, midWordOnly: true };
  }

  if (entry.subLower.includes(token) || entry.roleLower.includes(token)) {
    return { score: 60, primaryHit: false, midWordOnly: true };
  }

  return { score: 0, primaryHit: false, midWordOnly: false };
}

const TYPE_RANK: Record<SearchItem['type'], number> = {
  lab: 0,
  person: 1,
  output: 2,
};

export function searchItems(
  index: PreparedSearchItem[],
  rawQuery: string,
  limit = 15
): SearchItem[] {
  const normalized = rawQuery
    .toLowerCase()
    .trim()
    .replace(/^arxiv:\s*/i, '');
  if (!normalized) return [];

  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const isSingleShortToken = tokens.length === 1 && tokens[0].length <= 3;

  interface ScoredEntry {
    entry: PreparedSearchItem;
    score: number;
    midWordOnly: boolean;
  }

  const scored: ScoredEntry[] = [];
  let hasStrongMatch = false;

  for (const entry of index) {
    let totalScore = 0;
    let allMatched = true;
    let allMidWord = true;
    let allPrimaryHits = true;

    for (const token of tokens) {
      const ts = scoreToken(entry, token);
      if (ts.score === 0) {
        allMatched = false;
        break;
      }
      totalScore += ts.score;
      if (!ts.midWordOnly) allMidWord = false;
      if (!ts.primaryHit) allPrimaryHits = false;
    }

    if (!allMatched) continue;

    // Average per-token score so single- and multi-token bonuses stay on one scale.
    let score = totalScore / tokens.length;

    // Full-phrase bonuses for multi-word queries (matching either raw or
    // punctuation-normalized forms so "gpt 6" matches "GPT-6" and "deepseek v4"
    // matches "DeepSeek-V4").
    if (tokens.length > 1) {
      const normQuery = normalizeSpaces(normalized);
      if (
        entry.nameLower === normalized ||
        entry.slugLower === normalized ||
        entry.nameNorm === normQuery ||
        entry.slugNorm === normQuery ||
        entry.formerlyLower.includes(normalized) ||
        entry.formerlyNorm.includes(normQuery)
      ) {
        score += 400;
      } else if (
        containsWholePhrase(entry.nameLower, normalized) ||
        containsWholePhrase(entry.slugLower, normalized) ||
        containsWholePhrase(entry.nameNorm, normQuery) ||
        containsWholePhrase(entry.slugNorm, normQuery) ||
        entry.formerlyLower.some((f) => containsWholePhrase(f, normalized)) ||
        entry.formerlyNorm.some((f) => containsWholePhrase(f, normQuery))
      ) {
        score += 200;
      } else if (
        entry.nameLower.includes(normalized) ||
        entry.nameNorm.includes(normQuery)
      ) {
        score += 100;
      }
    }

    // Small entity-type / flagship tie-breakers that never override match quality tiers.
    if (entry.item.type === 'lab' && allPrimaryHits) {
      score += 30;
    } else if (entry.item.type === 'person' && allPrimaryHits) {
      score += 15;
    } else if (entry.item.type === 'output' && entry.item.flagship) {
      score += 10;
    }

    if (!allMidWord && score >= 600) {
      hasStrongMatch = true;
    }

    scored.push({ entry, score, midWordOnly: allMidWord });
  }

  // For short queries (<=3 chars like "rsi", "rl", "cot"), suppress incidental
  // mid-word substring collisions ("university", "charles") whenever real
  // boundary/acronym/tag matches exist.
  const finalPool =
    isSingleShortToken && hasStrongMatch
      ? scored.filter((s) => !s.midWordOnly)
      : scored;

  finalPool.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.entry.dateNum !== a.entry.dateNum) return b.entry.dateNum - a.entry.dateNum;
    const typeDiff = TYPE_RANK[a.entry.item.type] - TYPE_RANK[b.entry.item.type];
    if (typeDiff !== 0) return typeDiff;
    return a.entry.nameLower.localeCompare(b.entry.nameLower);
  });

  return finalPool.slice(0, limit).map((s) => s.entry.item);
}
