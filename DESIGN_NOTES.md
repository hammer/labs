# Design Notes

## Frontend & Responsive Design

Rationale and hard-won traps behind the rules in [AGENTS.md → Responsive & Mobile UI Conventions](./AGENTS.md#responsive--mobile-ui-conventions). Recorded during the issue #17 mobile overhaul (June 2026).

### Why tables stay tables

The home page is a *ranking* table — columnar comparison is its point — so phones get column trimming, not a card re-render. The timeline is a *feed*, so phones get stacked rows. Both restructures are pure CSS because every piece of table interactivity (sort, filter, rerank, row selection, URL state) reads row `data-*` attributes rather than visible cells. Preserving that invariant is what keeps responsive work cheap here; a card re-render would have meant duplicating the sort/filter logic.

### The sticky-table / overflow-wrapper trap

The "obvious" mobile fallback — wrap a wide table in `div { overflow-x: auto }` — silently kills `position: sticky` table headers **at every viewport width including desktop**, because the wrapper becomes the sticky element's scroll container and never scrolls vertically itself. This was caught only because an adversarial review measured it (thead at −386px after scrolling, instead of pinned at 0). The fix chosen instead: measured column-trim tiers so the table genuinely fits, plus a desktop regression test. Inner detail tables (variants, benchmark scores) are not sticky, so they *do* use scroll wrappers.

### Measure, don't estimate

Two layout plans in a row had wrong width arithmetic ("fits 360px" was off by 50px; "~1000px min-content" was actually 1072px). Computed column budgets from reading CSS are unreliable: uppercase header tracking, reserved `::after` sort-arrow slots, and font metrics all add real pixels. Plan layout changes by measuring the live page in headless Chromium (Playwright is already a devDependency; `tests/mobile-smoke.mjs` shows the pattern), and gate the result with a `scrollWidth <= innerWidth` assertion rather than a claim.

### Floating panels and bottom sheets

- Panels must be DOM descendants of a `position: relative` wrapper containing their trigger (see the comment in `FilterBar.astro`); auto-flip via `placePanel()` keeps them in-viewport on desktop.
- Below 600px, panels convert to fixed bottom sheets with a tap-to-dismiss backdrop. Scroll-to-close is desktop-only by design: on iOS the keyboard-driven focus scroll would close the sheet the moment a user tapped an input. The same iOS focus-scroll is why autofocus is desktop-only (see the AGENTS.md bullets for the rules themselves).

### Keyboard and touch

Keyboard shortcuts are power-user accelerators; most need no touch substitute because a tap already covers the goal (j/k selection vs. tapping a row). The ones that *did* need visible alternatives were the ones whose UI disappears on phones (timeline metric sorts → the sort `<select>`) or whose triggers vanish mid-page (search → sticky nav). Conversely, any global keydown handler with single-letter shortcuts must skip events whose `e.target` is a text input — the filter typeahead shipped with `a`/`n`/`i` untypeable for five weeks (since the filter unification in #36) because the handler ran All/None/Invert instead.

### Process note

The plan → adversarial-review → implement loop on issue #17 (plan posted as an issue comment, four reviewers with distinct lenses, several measuring the live site) killed two desktop regressions and one over-built design before any code was written. For layout work especially, reviewers should measure rather than reason from the CSS.

## Site Search & Ranking

Rationale for the ranked search architecture in `src/lib/search.ts`, `src/pages/search-data.json.ts`, and `src/components/SearchDropdown.astro` (introduced December 2026).

### Why unranked `.includes()` broke

Previously, `search-data.json.ts` concatenated `[...labs, ...people, ...outputs]` and `SearchDropdown.astro` ran `.filter(...includes(q)).slice(0, 15)` with no scoring. Two failure modes compounded:

1. **Array-order dominance + mid-word collisions:** Labs came before people and outputs, so searching `"RSI"` matched `"Unive**rsi**ty"` in 12 lab names and 3 university professors, filling all 15 dropdown slots and hiding every recursive self-improvement output (`InfraRSI`, `Dream-RSI`, `RRSI`, `HELIX`). The same bug ranked Cha**rl**es Goddard and Peter Sa**rl**in #1–#2 for `"rl"`, and Ryan **Cot**terell #1 for `"cot"`.
2. **Single-substring matching:** Multi-word cross-field queries like `"anthropic opus"`, `"google rsi"`, `"claude 5.6"`, `"deepseek v4"`, and `"arXiv:2610.32448"` returned zero results whenever tokens spanned fields or differed by hyphenation/prefix.

### Tiered scoring architecture (`src/lib/search.ts`)

All ranking logic lives in a pure, framework-free TypeScript module (`prepareSearchIndex`, `searchItems`) shared between the browser dropdown and unit tests:

1. **Match-quality tiers** (highest tier wins per token; multi-word queries require all tokens to match and average per-token scores plus a punctuation-normalized full-phrase bonus):
   - **Exact match (`1000`):** exact `name`, `slug`, `arxiv` ID, or lab `formerly` alias.
   - **Whole-word / boundary / compound sub-token (`800–825`):** word boundary, hyphenated phrase (`self-improvement`), camelCase (`InfraRSI`, `ArtRL`), mixed-case 3-letter acronym (`AdaCoT`, `JetMoE`), or word+version (`Qwen4`, `FireRedTTS3`) — without splitting ordinary words (`University`, `Charles`) or single-letter version codes (`V4`, `K3`). Start-of-name matches get `+25` so `Qwen4-Max` beats `Distill-Qwen-9B`.
   - **Curated acronym expansion (`740` primary / `680` secondary):** tight domain-equivalent map (`ACRONYM_EXPANSIONS`), e.g. `rsi` → `recursive self-improvement` / `recursive-self-improvement` (primary) and `self-improvement` (secondary). Deliberately omits broad umbrella tags (`cot → reasoning`, `vlm → multimodal`) to prevent noisy recall.
   - **Exact tag (`680`)** and **prefix (`600–640`)** on primary fields (with major-version-only dot splitting so `5.6` matches `5.6` and `5`, not `6`).
   - **Secondary metadata (`320–420`):** `sub` (lab slug / affiliation, including camelCase split so `SpaceXAI` matches `xai`), `role`, and tag segments.
   - **Mid-word substring fallback (`60–120`):** heavily demoted, and **suppressed entirely** for curated short acronyms (`≤ 3` chars) and for any single short token (`≤ 3` chars) whenever a strong (`≥ 600`) match exists.
2. **Tie-breakers:** Small entity/flagship bonuses (`+30` lab with primary hit, `+15` person with primary hit, `+10` flagship output) break same-tier ties without overriding match quality, followed by recency (`date` desc), type order, and alphabetical name.

### Payload constraint on `/search-data.json`

`/search-data.json` is not private to `SearchDropdown.astro` — it is also fetched by `src/lib/ui/names.ts` and the Cloudflare Worker `src/lib/server/site-names.ts` (which read `.url` and `.name`). We emit only compact fields (`tags`, `flagship`, lab `formerly`, omitting empty `arxiv`/`role`) and never include HTML `description` blobs, keeping the index around ~550 KB and keystroke latency ~1–2 ms.

### Regression guard

`npm run test:search` (`tests/search-unit.ts`) runs both synthetic scoring unit tests and a golden-query suite over the live YAML corpus (`buildSearchData()`), plus payload-size (<750 KB) and latency (<10 ms) guards. Whenever changing scoring weights or expansions, also inspect a before/after top-5 diff across representative queries before committing.

## Canonical Identifiers

We should collect canonical identifiers across APIs for models, datasets, libraries, and papers. This enables automated metrics gathering, cross-referencing, and deduplication.

### Models
- **Hugging Face**: model ID (e.g. `BAAI/bge-m3`, `deepseek-ai/DeepSeek-V3`)
- **Artificial Analysis**: provider/model slug (e.g. `deepseek/deepseek-v3`)
- **OpenRouter**: model ID
- **Together AI**: model ID

### Papers
- **arXiv**: paper ID (e.g. `2412.19437`)
- **Hugging Face Papers**: slug (e.g. `2412.19437`)
- **Semantic Scholar**: corpus ID or arXiv-based lookup
- **Google Scholar**: cluster ID

### Datasets
- **Hugging Face Datasets**: dataset ID (e.g. `BAAI/ToucHD-Force`)
- **Papers With Code**: dataset slug

### Libraries
- **GitHub**: `owner/repo` (e.g. `FlagOpen/FlagEmbedding`)
- **PyPI**: package name
- **npm**: package name
