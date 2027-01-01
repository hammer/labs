---
name: sweep-research
description: Sweep tracked AI labs for new or late-arriving artifacts that advance frontier foundation model building in language and science — models, training methods, infrastructure, pretraining-scale datasets, and industry-standard evaluations. Use for periodic arXiv sweeps, lab-by-lab discovery, team-name or researcher searches, benchmark discovery, agent-harness cluster updates, and turning a deduplicated candidate list into verified Lab Index outputs. Applies an inclusion gate that rejects applications of frontier models.
---

# Sweep Research

## 1. Load the sweep policy

Read [AGENTS.md → Periodic Arxiv Sweeps](../../../AGENTS.md#periodic-arxiv-sweeps) completely before searching. Treat it as the canonical source for:

- the current and previous month prefixes;
- internal team and collaboration mappings;
- secondary-org discovery (`npm run sweep-orgs`) and HuggingFace API probes;
- author-keyed arXiv discovery (`npm run sweep-authors`), the only probe that reaches affiliation-only papers;
- the **inclusion gate** and the exclusion criteria — read these before searching, not after;
- the standing pretraining/training-methods pass, and which family searches are triggered rather than standing;
- **method-family caps**, including harnesses as cluster-entries-only;
- late technical-report, never-filed-paper, and Artificial Analysis worklists.

**Know the shape of what each probe can see.** The sweep's probes split into three kinds, and a candidate invisible to one kind is not rescued by running another harder:

| probe | finds | blind to |
|---|---|---|
| lab-name / keyword arXiv search | papers naming the lab or technique in title/abstract | **affiliation-only papers — arXiv has no affiliation field**; blog-only releases |
| artifact probes (`sweep-orgs`, HF uploads, GitHub orgs) | anything with a repo or an upload | paper-only work (**312 of 506 `type: paper` outputs have no GitHub/HF link**) and blog-only launches without weights |
| blog/sitemap probe (`sweep-blogs`) | blog-only posts, RSS feeds, and **site-root launches** (`primeintellect.ai/pretraining`, `anthropic.com/claude-*`) | papers/uploads published without a lab web post |
| author probe (`sweep-authors`) | a tracked researcher's output wherever it lands | people we don't track; noisy on common names; blog-only launches without arXiv |
| backfill steps 7–8 | missing reports/scores on **tracked** entries | anything never filed (step 8c) |

EMO (arXiv 2605.13247, MBZUAI-IFM) was missed for five months because it was invisible to the first two rows at once — no "MBZUAI" in its arXiv metadata and no code release — and the author probe was written as optional. **MedXIAOHE** (`arXiv:2602.12705`, ByteDance XiaoHe Medical AI) exposed a fourth blind spot that defeated *all three* rows at once: a **proprietary domain sub-brand** of a tracked lab that omits `"ByteDance"` from arXiv metadata (naming only `XIAOHE Medical AI`), ships no GitHub/HF artifacts (closed weights in XIAOHE AI Doctor), and has an author pool disjoint from ByteDance Seed's tracked LLM authors. Catching sub-brand technical reports requires maintaining corporate vertical/healthcare sub-brand names in AGENTS.md step 2 (`XIAOHE` / `XiaoHe Medical AI`, `LingSante`, etc.) and running sub-brand keyword + affiliation-indexed searches (OpenAlex, Semantic Scholar, or web search on `@<lab>.com` / medical MLLM technical reports).

Use [add-output](../add-output/SKILL.md) after discovery for representation, provenance, and filing details. Use [sync-artificial-analysis](../sync-artificial-analysis/SKILL.md) for bulk score maintenance.

## 2. Define the sweep scope

Record the labs, month prefixes, and artifact classes in scope. Unless the user narrows the task:

1. Cover at least the previous 4-6 weeks.
2. Search the lab name and every known internal team, collaboration, or **corporate domain/healthcare sub-brand** name (AGENTS.md step 2 — e.g., Ant Group's `Ling Team` / `InclusionAI` / `Ling-*` / `LingSante` / `AQ`, ByteDance's `XiaoHe Medical AI` / `XIAOHE` / `MedXIAOHE`, Google Health, Tencent's `Hunyuan` / `Hy`, Microsoft Research Systems / `MSCCL++`). When enumerating monthly arXiv listings (`https://arxiv.org/list/<cat>/<YYYY-MM>?skip=0&show=2000`, spanning **`cs.LG`, `cs.DC`, `cs.AI`, and `cs.CL`**), parse and regex the **`Comments:` field** alongside titles — paper-only pretraining reports routinely omit the lab name from both title and abstract while tagging `Comments: Technical Report of Ling Team, Ant Group` (e.g., Mix Merge `arXiv:2612.34421`), while paper-only verifiable training-environment papers (e.g., Tencent Hunyuan + HKUST(GZ)'s POSEIDON `arXiv:2610.32448`), adaptive reasoning-distillation / data–model co-evolution papers (e.g., PJLab + CUHK's BoundaryEvo `arXiv:2610.13285`), and batch-invariant GPU-kernel / RL train–inference consistency papers (e.g., Microsoft Research + SNU's Goyo `arXiv:2612.41668`, in `cs.LG`+`cs.DC`) often ship with zero lab names in metadata, so regex `cs.LG`/`cs.DC`/`cs.AI`/`cs.CL` titles for training-environment synthesis/scaling, data–model co-evolution / capability-boundary reasoning distillation, AND batch-invariant / deterministic GPU-kernel / train–inference mismatch phrases and check title-page affiliations. For proprietary sub-brands that ship no HF/GitHub repos and have disjoint author pools from the core LLM team, supplement arXiv metadata searches with sub-brand web/arXiv searches and affiliation-indexed lookups (OpenAlex / Semantic Scholar).
3. Probe the lab's research page, publications index, **sitemaps/RSS/site-root launch pages (`npm run sweep-blogs`)**, GitHub organizations, recent HuggingFace model and dataset uploads, and **HuggingFace Daily Papers** (`https://huggingface.co/api/daily_papers?date=YYYY-MM-DD` across the sweep window — a standing probe for both standalone model+paper drops like Sage-Med-Preview `arXiv:2611.34575` and novel methods papers from tracked labs). Run **`npm run sweep-blogs <labs...>`** every cycle to mechanically diff each lab's `sitemap.xml` / RSS / `/blog` against every URL already tracked in `data/` — this is the primary probe that catches **blog-only and site-root launches** with no HF weights or arXiv paper (Prime Intellect's **INTELLECT-5-mini** at `primeintellect.ai/pretraining`, Anthropic's **Claude Haiku 5.5** at `anthropic.com/claude-haiku-5-5`, and Arcee's **Neo-Flash-Base / Neo-Lite-Base** in `arcee.ai/sitemap.xml`). Run **`npm run sweep-org-health`** periodically to catch labs whose declared `huggingface:` org has been renamed or abandoned — a dead pointer makes a lab read as quiet rather than unprobed, which is how Meta went eighteen months without its primary model org being probed. Run `npm run sweep-orgs` first and probe **every** org it lists for a lab, not just the one in the lab file's `huggingface:` / `github:` fields — labs and universities publish from several sub-lab and **legacy PI-anchored orgs**, and the declared field alone has missed whole launches (Moonshot's AgentENV under `kvcache-ai`, LG's EXAONE weights under `LG-AI-Research`, Apple's LensVLM under `apple-aiml-research`, MBZUAI BioMedIA's EchoAlign under GitHub `BioMedIA-MBZUAI` + project-specific HF org `EchoAlign`, and ZJU + Ant Group's MOPD-Bench `arXiv:2612.36522` under Chunhua Shen's legacy `aim-uofa` org). When an academic lab has active domain sub-labs (like MBZUAI's BioMedIA Lab or ZJU's AIM Lab), keep the sub-lab PI in `people:` so `sweep-authors` also covers their arXiv papers. **A news index is not a release list** — see AGENTS.md step 2b for the site-root, sitemap, and RSS surfaces, and step 3 for Apple's publications HTML, the Google org split, and the forward-looking-prose grep that resolves "due in the coming weeks" promises already sitting in `data/`.
4. **Run `npm run sweep-authors -- --since <month>` every cycle, not only when lab-name searches look thin.** It derives each lab's author index from the `people:` block (with parenthetical native-script aliases stripped) and `paper.authors` across **all** outputs listing the lab in `lab:` (including multi-lab papers filed under another lab's folder), then diffs each researcher's arXiv listing against every arXiv id in `data/`. This is the only probe that reaches a paper tied to its lab solely by the title page; read the `*` rows first and verify affiliations before assigning a lab. On large multi-group umbrella labs (`shanghai-ai-lab`, `cuhk`, `alibaba`, `google`, `bytedance`), pass `--limit 12` so one prolific sub-group cannot consume all 6 default slots, and run a companion `--updated` pass (`npm run sweep-authors -- --since <month> --updated`) to catch major v2/v3 revisions of earlier-month arXiv IDs (such as BoundaryEvo `arXiv:2610.13285v2`, submitted Oct 9 and substantially expanded Dec 30). See AGENTS.md step 4.
5. **Run one dedicated family pass every cycle: pretraining, training-data, GPU-kernel & environment-synthesis papers.** Expert-pool scheduling and upcycling, sparsity-aware scaling laws and token-budget allocation, **checkpoint averaging / pretraining model merging** (WSM / horizon-free pretraining / cross-mixture checkpoint merging at scale — e.g., Ant Group Ling Team's Mix Merge `arXiv:2612.34421`), optimizers, numerics and training stability, **batch-invariant / deterministic GPU kernels & RL train–inference numerical consistency** (fixing GeMM/Attention/AllReduce reduction orders to eliminate FP8 RL rollout–trainer mismatch — e.g., Microsoft Research + SNU's Goyo `arXiv:2612.41668`; do not dismiss a kernel paper at title triage just because its title says "LLM Serving"), data curricula, **adaptive data–model co-evolution / capability-boundary reasoning distillation** (iteratively selecting student-frontier teacher trajectories under small data budgets — e.g., PJLab + CUHK's BoundaryEvo `arXiv:2610.13285`, distinct from incremental OPD loss tweaks), **long-context training / trajectory-to-data compilation** (compiling multi-turn agent trajectories into long-context QA supervision for MRCR/GraphWalks, eliminating tool-response masking blind spots — e.g., ACC `arXiv:2605.21850`), and **automated verifiable training-environment synthesis & scaling** (turning code repositories, terminals, or scientific workflows into large-scale executable sandboxes and verified training trajectories for SFT/RL — e.g., Tencent Hunyuan + HKUST(GZ)'s POSEIDON / PEARL `arXiv:2610.32448`, Environment Evolution `arXiv:2609.04128`). That class often ships no major launch blog (or puts checkpoints on project HF handles like `groundhogLLM`, or ships paper-only in `cs.LG`/`cs.DC` with the lab name omitted or only in arXiv `Comments:`, or ships paper-only in `cs.AI`/`cs.CL` with no lab name in metadata), names a technique rather than a model, and sits squarely inside the gate's clauses (2)–(3). See the dedicated sweeps in AGENTS.md.

   **The other family passes are triggered, not standing.** Evaluations, reasoning-process and domain-expert benchmarks, RL-scaling and RL-readiness (`rl-scaling`), and external agent harnesses / execution stacks: search these when something specific prompts it — a lab announces one, a candidate cites one, or the user asks. Running all of them every cycle is how entries per month went 36 → 182, with 54 of September's 182 in the harness family alone. Each pass is tuned for recall, and six recall-tuned passes against one qualification gate produce a method survey. External inference-time harnesses in particular are now **cluster-entries-only** (AGENTS.md → Research Focus), so a harness pass mostly generates prose for an existing entry, not new files — whereas **verifiable training-environment synthesis** belongs in the standing training-data pass above.
6. Generate the late technical-report, never-filed-paper (step 8c), newly scored-model (`npm run fetch-aa-intelligence -- --discover`), and **Pre-training Index (`npm run fetch-pretraining-index -- --discover`)** worklists specified in AGENTS.md. Base-only frontier releases (like `River-1-Base`, `Neo-Flash-Base`, `Neo-Lite-Base`, `INTELLECT-5-mini`) have no AAII score — always set `model.stage: base` and capture `pretraining_index` (PTI v0) and/or `uncheatable_eval` BPB separately so they appear on `/pretraining` and Home `Pretrain (BPB)`. Note that steps 7 and 8 only enrich **existing** entries — reaching back for artifacts never filed is step 8c's job, via the author probe with an older `--since`.
7. Quarterly, or whenever the user asks for a valuation sweep: refresh every listed parent's market cap in one commit and re-check each private lab's last closed round, per AGENTS.md → Valuations (last realized priced post-money; talks, secondaries, and IPO targets become `news`; reconcile description prose that quotes the old figure). Research private marks by region in parallel agents, then re-verify every changed mark at the reporting outlet before writing it.

Parallelize independent lab or search-family passes when supported and authorized. Keep a shared candidate list with the discovery URL and reason each item may qualify.

### Fanning out without destroying the arXiv quota

arXiv rate-limits per caller and the quota is shared by every process on the box, so parallel agents do not divide it — they exhaust it. On 2026-10-10 five discovery subagents were each told to use the Atom API while `sweep-authors` ran: **all 55 author probes answered HTTP 429**, and the one probe that reaches affiliation-only papers produced nothing. When you fan out:

1. Run `npm run sweep-authors` **alone**, before or after the fan-out — never beside it. It is the most throttle-sensitive step in the sweep, and the breaker now aborts it after five consecutive failures rather than grinding for ~100 minutes.
2. Tell every subagent **not** to call `export.arxiv.org/api/query`. Hand them surfaces with their own quotas: lab blog/publications HTML, `huggingface.co/api/{models,datasets}`, `gh api "orgs/<org>/repos?sort=created&direction=desc"`, and `curl https://arxiv.org/abs/<id>` for one paper's title/date/authors — which works even while the API is 429ing.
3. Treat a run reporting `FAILED` or `NEVER ATTEMPTED` probes as **not swept**. Report the hole; do not let it read as clean coverage.
4. The same serialize-a-shared-quota rule already applies to `mum search` on this VM.
5. **Put the wait-loop rules into every subagent brief, verbatim.** A subagent does not read AGENTS.md unless told to, and when it returns it leaves its shells behind, with nobody watching them. In the 2026-10-24 sweep, three discovery subagents each armed a loop that could never exit. Two checked liveness with `pgrep -f <name>`, which matches the loop's own shell. The third grepped for `done` in the output of a job that had been killed. All three were still polling 90 minutes after their agents had returned. Paste this block into the brief:

   > Do not write `until … ; do sleep; done` loops to wait for your own background jobs — `run_in_background` notifies you when they exit. If a loop is unavoidable: check liveness with `kill -0 <pid>` (save `$!` to a file), never `pgrep -f <name>` (it matches the loop's own shell); give it an exit for failure as well as success; and wrap it in `timeout <seconds>`. Before you return, make sure no loop or background job of yours is still running.

### Do not arm wait loops on background jobs

`run_in_background` notifies you when a job exits. An extra `until grep -q <sentinel> log; do sleep; done` on top of that is redundant and strands the shell if the job dies before writing the sentinel — on 2026-10-10 two such loops span for 33 hours because `pkill` took out the subshell that would have written `EXIT=`. If a wait loop is genuinely needed, give it a liveness escape checked by PID (`kill -0 "$(cat job.pid)"`, never `pgrep -f <name>`, which matches the loop's own shell), a `timeout` deadline, and write the sentinel from a `trap` so it survives every exit path — AGENTS.md step 4 has the pattern. `sweep-authors` prints `SWEEP-AUTHORS-END:` as its last line on both the clean and aborted paths; its **absence** from a log means the run was killed.

## 3. Qualify candidates

For each candidate:

1. **Apply the gate first, before spending any verification effort.** AGENTS.md → Research Focus: *would a frontier lab build its next foundation model differently because of this?* It must be a frontier foundation model in language or science (including both open-weight and proprietary multi-modality clinical MLLMs backed by a dedicated technical report and multi-benchmark study — such as ByteDance XiaoHe Medical AI's proprietary 640B-token continual-pretraining/RL report **MedXIAOHE** `arXiv:2602.12705` alongside open-weight **Sage-Med-Preview** `arXiv:2611.34575` — and large-scale single-modality clinical/biomedical imaging foundation models with multi-center pretraining and cross-task transfer like **EchoAlign** `arXiv:2611.27517`; file standalone rather than folding into a base model), a change to how one is built (at ≥7B / on a shipped model, **or** a genuinely novel architecture, recurrence/looping, latent-feedback, linear-attention, optimizer, or pretraining methods paper from a tracked lab even at smaller proof-of-concept scale <7B), the infrastructure or pretraining-scale data behind one (including **batch-invariant / deterministic GPU kernels and collectives** that eliminate rollout–trainer numerical mismatch in low-precision RL post-training, such as Microsoft Research + SNU's **Goyo** `arXiv:2612.41668` — do not reject a kernel/systems paper as "pure serving" from its title alone), or an evaluation in a major composite index. **Work that merely uses a frontier model is out**, and routine sub-7B ablations or incremental tweaks remain out. Most candidates fail here, so gating first is also the cheapest order — do not verify affiliations on a paper that is out of scope regardless of who wrote it.
2. Verify the artifact and release date from a primary source.
3. Read the paper title-page affiliations or acknowledgements before assigning a lab. An author tie is not a scope tie: a tracked lab's staff publish robotics, security, signal-processing and domain-science work that the gate excludes.
4. **Check whether it belongs to a capped method family** (AGENTS.md → Method families). If the family already has three entries, add it to the cluster entry's prose with an arXiv link instead of filing. Pure external harness-scaffold papers (prompt/wrapper/middleware tweaks) and incremental OPD/MOPD variants are cluster-only — **but** do *not* bury five distinct classes from tracked labs inside a generic cluster or reject them under the variant cap: (a) **model–harness–inference co-design papers** that directly inform model training or inference-engine design (e.g., model-driven context management, native self-compaction APIs, and KV-cache editing / suffix cache reuse such as NVIDIA's `arXiv:2611.34147`), (b) **trajectory-to-data / long-context training papers** whose titles mention "agent trajectories" but which actually compile trajectories into SFT/mid-training supervision that improves base-model long-context reasoning without tool scaffolding at inference (e.g., SII + PJLab's ACC `arXiv:2605.21850`), (c) **large-scale controlled cross-method benchmarks / empirical bakeoffs** that evaluate many competing methods in a capped family under a unified protocol and release reusable code/checkpoints (e.g., Apple's `rethinking-mopd`, ZJU + Ant Group's **MOPD-Bench** `arXiv:2612.36522` across 10 MOPD methods and 12,915 TPU-hours), (d) **scalable verifiable training-environment synthesis pipelines & corpora** that turn code repositories, terminals, or scientific workflows into large-scale executable sandboxes and verified training trajectories for SFT/RL (e.g., Tencent Hunyuan + HKUST(GZ)'s **POSEIDON / PEARL** `arXiv:2610.32448`, synthesizing 97,659 environments across 10 scientific disciplines), and (e) **offline iterative data–model co-evolution / capability-boundary distillation frameworks** that dynamically adapt which teacher trajectories are selected as the student evolves rather than proposing another on-policy KL/loss variant (e.g., PJLab + CUHK's **BoundaryEvo** `arXiv:2610.13285`, generalizing across Qwen3.5-2B/4B/9B and Gemma-4-E4B-it with 1,000 examples). File all five standalone under their originating lab(s).
5. Decide whether the artifact is a model, paper, eval, library, dataset, blog, or announcement.
6. Distinguish a new output from a late source or paper that belongs on an existing output.

**Keep a candidate ledger and give every row a terminal state** — filed, attached, rejected (naming the gate clause it failed), or deferred (with why). Seed it from each probe's output and let the gate decide when the sweep is done:

```bash
npm run sweep-ledger -- seed <probe-output>   # arXiv + HuggingFace ids, any format
npm run sweep-ledger -- set <id> <state> [reason]
npm run sweep-ledger -- check                 # exit 1 until every row resolves
```

`check` verifies the claim as well as the state: a row marked `filed` whose identifier is not in `data/` fails. Quote its summary line in the sweep report. The probes are not the weak link; the hand-off is. On 2026-10-15 three real releases were surfaced, correctly judged new in a triage note, and then never filed — NVIDIA's Nemotron 3.5 Super VL and Bolt, and Liquid's LFM2.5-24B-A2B — and the sweep reported itself complete because nothing tracks a candidate to a disposition. See AGENTS.md step 8d, including why a family-name dedup grep is not a dedup.

Report rejected borderline candidates with a short reason when that helps the user audit the sweep. A sweep whose accepted count runs past ~40 for a single month should say so and re-read the gate rather than keep filing.

## 4. Deduplicate before filing

Run the complete, untruncated dedup procedure in [add-output](../add-output/SKILL.md#before-filing-dedup-against-existing-outputs) for every candidate. Search the lab directory and name/version variants. If a near-match exists, enrich the incumbent entry instead of creating another file.

## 5. File verified findings

Follow [add-output](../add-output/SKILL.md) for every accepted artifact. In particular:

- trace structured model fields to primary sources;
- settle from-scratch versus derivative provenance whenever a model has an Intelligence score;
- **check `artificialanalysis.ai/articles/` before writing "not yet scored by Artificial Analysis"** into any entry. AA scores notable releases in an article on release day, ahead of the leaderboard payload that step 8's backfill reads — NVIDIA's Nemotron 3.5 Super VL and Bolt were scored 26 and 21 the day they shipped, and both were filed claiming no score existed. A guessed model-page URL that 404s proves nothing either: AA slugs carry size suffixes (`nemotron-3-5-bolt-74b-a9b`, not `nemotron-3-5-bolt`). See AGENTS.md step 8;
- attach a late technical report to the existing model rather than creating a duplicate output;
- add both news and output records when an announcement is also a canonical research artifact;
- preserve historical flagship markers.

Do not create or modify files when the user asked only for a sweep report.

## 6. Verify

After data changes, run:

```bash
npm run validate
npm run test:aa             # AA payload parser fixtures (three sentinel shapes + the record-count floor); ~1 record = new shape, a few hundred under the floor = AA pruned the payload (2026-10-24) — see scripts/aa-payload.ts
npm run test:pti            # Pre-training Index v0 BPB parser/weighting fixtures
npm run test:changelog      # renders the real /whats-new diff for recent commits; fails on any "{…}" / [object Object]
npm run test:sweep-orgs     # org-probe URL shapes
npm run test:sweep-blogs    # sitemap, RSS, blog HTML, and site-root launch discovery
npm run test:sweep-authors  # author index, listing parser, tracked-id scan, date floor
npm run build               # AFTER the commit — /whats-new is built from git log
```

Summarize the search coverage, accepted outputs, updated existing entries, rejected candidates, and unresolved leads.
