# AGENTS.md — AI Coding Agent Guidance

## Project Overview

**Lab Index** is a static site tracking global AI research labs, their models, and research outputs. Built with Astro, TypeScript, and Zod-validated YAML data. Deployed on Cloudflare Pages.

**Live site:** https://labindex.ai/

## Research Focus

**The gate.** An artifact qualifies only if a frontier lab would **build its next foundation model differently** because of it. One of these four must be true:

1. It **is** a frontier foundation model in language or a scientific domain (including large-scale multi-modality and domain-specific clinical/biomedical foundation models — both open-weight and proprietary — backed by a dedicated technical report and multi-benchmark study, such as MedXIAOHE, Sage-Med-Preview, and EchoAlign), or a checkpoint in such a lineage.
2. It **changes how one is built** — architecture, pretraining data or curriculum, optimizer, numerics, post-training objective, scaling law — with evidence at a scale a frontier lab would act on, **or** is a genuinely novel methods paper from a tracked lab demonstrating a new architectural, recurrence/looping, latent-feedback, linear-attention, or pretraining mechanism even at proof-of-concept scale (<7B) (see *What to Exclude*).
3. It is the **training infrastructure or pretraining-scale dataset** that makes (1) possible.
4. It is an **evaluation already used in a major composite index**, or one that several frontier labs report scores on.

**Work that merely *uses* a frontier model is out**, however good it is. Applying an LLM to a vertical, a robotics manipulation policy that is not itself a foundation model, a security or HCI study of agent behaviour, a domain-science result produced with ML — all out. This is the filter that does the most work, because it is what most candidates fail.

Read the gate as a test to pass, not a list of interests to satisfy. It is deliberately narrower than this section used to be: the scope had accreted a clause after every miss and nothing ever removed one, and entries per month went 36 (January 2026) → 101 (July) → **182 (September)**, by which point 75 of 182 were papers and 54 of 182 were harness-family. Recall probes were hardened repeatedly while the qualification gate was not touched; (1)–(4) are that correction.

The categories below describe what passing the gate usually looks like. They do not override it.

**Frontier foundation models** — large-scale models that push the state of the art in:
- Language understanding and generation
- Reasoning and chain-of-thought (including "thinking" / test-time compute scaling)
- Coding and software engineering (SWE-Bench, HumanEval, agentic coding)
- Multi-turn agentic work (tool use, function calling, long-horizon planning)
- Multimodal capabilities (vision, audio, video understanding and generation)

**Agent harnesses & execution stacks — cluster entries only.** The system layer that turns model capability into executed action is not foundation-model building, so by the gate above it does not qualify on its own. It still matters, because agent capability is a property of the **model–harness pairing** rather than the base model — so we track it, but at cluster granularity instead of one entry per paper.

What that means in practice:

- **File individually:** a widely adopted harness *framework* with real traction (OpenHands, SWE-agent, mini-swe-agent — `type: library`, and the 1K+ stars rule in *What to Exclude* applies), a harness-diagnostic *benchmark* that clears the `type: eval` bar in (4) above (Harness-Bench, TheAgentCompany), **model–harness–inference co-design papers from tracked labs** that change how models are trained or served (e.g., model-driven context management / self-compaction APIs paired with inference-engine KV-cache editing or suffix cache reuse, such as NVIDIA's *Letting Models Manage Their Own Context*, `arXiv:2611.34147`, or *Context Language Models*), **trajectory-to-data / long-context training papers from tracked labs** that compile agent trajectories into model training supervision (e.g., SII + PJLab's *ACC: Compiling Agent Trajectories for Long-Context Training*, `arXiv:2605.21850`, which converts Search/SWE/SQL trajectories into long-context QA training data and directly improves base-model MRCR/GraphWalks attention and MoE routing — this is training-data methodology under gate (2)/(3), not an external harness scaffold), **and scalable verifiable training-environment synthesis pipelines & corpora from tracked labs** that turn code repositories, terminals, or scientific workflows into large-scale executable SFT/RL training environments (e.g., Tencent Hunyuan + HKUST(GZ)'s *POSEIDON / PEARL*, `arXiv:2610.32448`, synthesizing 97,659 verifiable scientific-agent environments from 7,110 repos, or *Environment Evolution for Terminal Agents*, `arXiv:2609.04128` — this is post-training data/environment infrastructure under gate (2)/(3), not an external inference-time harness scaffold).
- **Do not file individually:** pure external harness *technique* papers — prompt/scaffold variants, third-party tool-wrapper middleware, execution-alignment tweaks, or sandboxed runtimes that leave model training and inference-engine design untouched. These go into the relevant cluster entry's prose with an arXiv link, per *Method families* below.

Rationale: the family reached **128 entries**, and **54 of September 2026's 182** entries mentioned a harness. That is a method literature we were cataloguing exhaustively, not a frontier-model signal. `data/outputs/ntu/model-harness-interactions.yaml` is the pattern to follow — it carries four mutually contesting harness papers in one description rather than four files, and is more useful for it.

**This rule is forward-looking. Do not delete existing entries under it.** The 128 already filed stay: they are cited by `related:` blocks, they hold the AA scores and provenance we verified, and the retention criteria below govern removals. Consolidating the existing family into cluster entries is a separate, user-approved project, not sweep cleanup — never mass-delete outputs because a scope rule narrowed.

**Scientific foundation models** — large-scale models for scientific domains with:
- Evidence of transfer learning across tasks/domains
- Sci-LLMs that augment general LLMs with domain-specific tokenizers, modalities, knowledge, reasoning, or agentic capabilities
- Materials science, drug discovery, weather/climate, protein structure, genomics, and large-scale **medical/clinical foundation models** — both multi-modality clinical MLLMs (open-weight like Sage-Med-Preview across 40+ modalities and 238 clinical tasks, or proprietary with a full continual-pretraining/RL technical report like ByteDance XiaoHe Medical AI's **MedXIAOHE** `arXiv:2602.12705` trained on 640B medical tokens across 30+ clinical benchmarks) and large-scale single-modality clinical/biomedical imaging foundation models with multi-center pretraining and cross-task transfer (e.g., echocardiography/ultrasound like EchoAlign across 2.87M videos / 159 centers / 68 tasks, pathology like EXAONE Path, radiology)
- **File as standalone entries** when a scientific or medical foundation model ships with its own dedicated technical report and multi-benchmark scaling study (whether open-weight or proprietary) — do not fold it into its base model's file (use `model.base_model` and omit `model.parameters` when it is a derivative).

**Foundational technique papers** — research that introduced or popularized methods now standard across frontier labs:
- Architecture: attention mechanisms, MoE routing, vision tokenization, multimodal fusion
- Training: optimizers (Adam, AdEMAMix), scaling laws, data mixture optimization, curriculum learning
- Post-training: RLHF, DPO, GRPO, process reward models
- Efficiency: quantization, distillation, parameter-efficient fine-tuning (LoRA)
- Scaling science: compute-optimal training, scaling laws for specific domains (multimodal, forgetting, data mixtures), and **RL post-training scaling** — compute/rollout/step/model-size/environment scaling of RLVR (ScaleRL, ProRL, BroRL, IsoCompute) **and RL-readiness / stage-aware pipeline work** — methods that optimize an *earlier* stage for downstream RL (coverage/pass@K-preserving SFT like TailSFT, checkpoint-selection-for-RL diagnostics). Tag every such output `rl-scaling` so the family stays queryable

**Training infrastructure** — frameworks, datasets, evaluation suites, and data curation methods that enable frontier model development.

**Industry-standard evaluations** (`type: eval`) — benchmarks that became widely adopted for measuring AI capabilities. Use `eval` type for benchmarks used in major composite indices ([AA Intelligence Index](https://artificialanalysis.ai/methodology/intelligence-benchmarking), [Epoch Capabilities Index](https://epoch.ai/benchmarks/eci)) or that most labs report scores on. Examples: GPQA (Anthropic+NYU), HumanEval (OpenAI), RULER (NVIDIA), IFBench (AI2), BBEH (Google), SuperGPQA (ByteDance Seed), Belebele (Meta). Also include **reasoning process benchmarks** that evaluate extended chain-of-thought quality and step-level correctness, not just final answers (e.g., ProcessBench, LongCoT, PRMBench). Do not add narrow/niche benchmarks that didn't achieve broad adoption.

**Method families — cap at a canonical entry.** When several papers propose variants of one idea, the family is one signal, not N. Once a family has **three** entries, stop filing instances:

- keep the **originating** paper as its own entry;
- maintain **one cluster entry** whose description names the variants in prose with arXiv links, including results that contradict each other;
- attach each later variant to that cluster entry instead of creating a file.

A fourth variant of a known method does not change how a frontier lab builds anything, so it fails the gate on its own; what changes is the family's weight of evidence, and a cluster entry carries that better than four thin files. Two families reached this point in 2026-09: **harness** (128 entries) and **on-policy distillation / OPD / self-distillation** (45 entries, 12 of them filed in a single batch). Model entry: `data/outputs/ntu/model-harness-interactions.yaml`.

**Exception to the cap — controlled cross-method benchmarks / empirical bakeoffs & distinct data-selection paradigms.** The cap stops filing *additional method variants* in a saturated family; it does **not** exclude (a) a large-scale controlled empirical benchmark that evaluates many competing methods in that family under a unified protocol and releases reusable code, teachers, or eval pipelines (e.g., Apple's `rethinking-mopd` or ZJU + Ant Group's **MOPD-Bench** `arXiv:2612.36522`, comparing 10 OPD/MOPD methods across 6 domains, 3 scales, 14 benchmarks, and 12,915 TPU-hours), or (b) **offline iterative data–model co-evolution / capability-boundary distillation** frameworks that adapt *which* training examples are selected as the student evolves rather than proposing another on-policy KL/loss variant (e.g., PJLab + CUHK's **BoundaryEvo** `arXiv:2610.13285`, lifting Qwen3.5-4B/9B and Gemma-4-E4B-it with 1,000 examples). Both qualify standalone.

When selecting outputs for a lab, apply the gate. **Do not exhaustively catalog a literature** — a sweep that files more than ~40 entries for one month has almost certainly drifted from the frontier into a method survey, and the next sweep should open by auditing scope rather than widening it.

### Periodic Arxiv Sweeps

When scanning for new papers from tracked labs, **do not limit searches to a narrow date window.** Papers can take weeks to surface in search results, and important work is easily missed if you only check "this week." Instead:

1. **Search by lab, not by date.** For each prolific lab (ByteDance Seed, Google, Meta, OpenAI, Alibaba, DeepSeek, etc.), search `site:arxiv.org [lab name] 2604` (current month prefix) AND the previous month (`2603`).
   - **Know what this probe cannot do: arXiv has no affiliation field.** Its searchable metadata is title, abstract, authors and comments; the title-page affiliation exists only inside the PDF/HTML body. **Demonstrated experimentally, 2026-10-10:** `all:"NTT Corporation"` returns **1 result** across all of arXiv, `all:"NTT Communication Science Laboratories"` returns **2** (from 2020 and 1996), and `all:"NTT Human Informatics Laboratories"` returns **0** — against the hundreds NTT has actually published. `abs:"<lab>"` is no better: it is a keyword search over abstract text, so it mostly returns third parties *naming* the lab, since a lab rarely writes its own name in its own abstract. The lab-name arXiv query is not a degraded probe, it is the wrong probe; `au:` author queries (step 4) and affiliation-indexing services like OpenAlex or Semantic Scholar are the ones that work. So a lab-name search *structurally cannot* return a paper whose only tie to the lab is its affiliation — this is a category limit, not a thoroughness problem, and no amount of re-running fixes it. **EMO** (arXiv 2605.13247, MBZUAI-IFM + USC-ISI, progressive MoE expert-pool expansion) went unfiled for **five months** this way: its abs page contains no "MBZUAI", no "IFM", no "Abu Dhabi", so every lab-name search missed it, while an author search for Eric Xing — already in `data/labs/mbzuai.yaml` — returns it on page one. Lab-name search finds papers that *advertise* the lab in title or abstract; step 4 is what finds the rest.
2. **Search by known internal team names.** Large companies publish under internal team names that don't contain the parent company name. Known mappings:
   - **Alibaba**: Qwen, Tongyi, DAMO Academy, Accio Team, Ant Group (separate lab)
   - **Ant Group**: **Ling Team**, **InclusionAI** (`inclusionAI`), **Ling** / **Ring** / **Ming** / **LLaDA** model families, **AReaL**, **CodeFuse**, and healthcare sub-brands **LingSante** / **AQ**. Ling Team pretraining technical reports (e.g., Mix Merge `arXiv:2612.34421`) frequently omit `"Ant Group"` and `"inclusionAI"` from the title and abstract, naming only a `Ling-*` model in the abstract while placing `"Technical Report of Ling Team, Ant Group"` in arXiv's `comments:` field and shipping no GitHub/HF code repo — so scan arXiv `Comments:` lines in monthly listings and search `Ling Team` / `Ling-3` explicitly.
   - **ByteDance Seed**: FoundationVision, HUST Vision Lab (`hustvl`), Seedance Team, and **XiaoHe Medical AI** (`XIAOHE Medical AI` / `MedXIAOHE` / `小荷医疗`, ByteDance's healthcare AI division — papers list `ByteDance XiaoHe Medical AI` and `@bytedance.com` on the title page while naming only `XIAOHE` / `Douyin` in arXiv metadata, shipping no GitHub/HF artifacts, and using a researcher pool disjoint from ByteDance Seed's core LLM authors). More broadly, watch **corporate healthcare / vertical AI sub-brands** across tracked labs (ByteDance XiaoHe Medical AI, Ant Group LingSante / AQ, Google Health, Tencent Medical, etc.): because they publish proprietary technical reports without naming the parent lab in arXiv abstracts or uploading to HF/GitHub, search their sub-brand names explicitly and run affiliation-indexed queries (OpenAlex / Semantic Scholar / web search) in addition to `sweep-authors`.
   - **Google**: DeepMind, Google Research, Google Brain (legacy), Gemma Team, Gemini Team
   - **Meta**: FAIR, GenAI, Superintelligence Labs (MSL)
   - **Tencent**: Hunyuan (`Hunyuan Team, Tencent`), Hy / Tencent Hy Team, ARC Lab, AI Lab (now merged), PCG. Note that **Tencent Hunyuan** frequently co-publishes paper-only agentic training-environment and data-scaling work with **HKUST / HKUST(GZ)** (e.g., POSEIDON/PEARL `arXiv:2610.32448`, Environment Evolution `arXiv:2609.04128`) in `cs.AI` with no lab name in title, abstract, or arXiv comments and no public GitHub/HF repo — always populate `paper.authors` on Tencent Hunyuan papers so `sweep-authors` covers Hunyuan's agent/environment authors (not just ARC/PCG).
   - **Microsoft**: MSR Asia, MSR Redmond, **MSR Systems / GPU kernels** (`MSCCL++`, `DeepSpeed`, deterministic/batch-invariant serving & RL kernels like Goyo `arXiv:2612.41668`, whose authors are disjoint from MSR's NLP/Phi pool and often omit `"Microsoft"` from arXiv metadata), Phi Team, GenAI
   - **Huawei**: Noah's Ark Lab, MindSpore
   - **MBZUAI**: **IFM** / **Institute of Foundation Models** (the publishing identity — the affiliation string on papers is literally `MBZUAI-IFM`), **LLM360**, K2 team, and **BioMedIA Lab** (`mbzuai-biomedia.com`, PI Mohammad Yaqub — medical/biomedical imaging foundation models such as EchoAlign and FetalCLIP); HF orgs `MBZUAI` + `IFM` (plus project-specific HF orgs like `EchoAlign`), GitHub `MBZUAI-IFM` + `ifm-ai` + `LLM360` + `BioMedIA-MBZUAI`. A paper can carry `MBZUAI-IFM` or `BioMedIA` and name MBZUAI nowhere in its abstract or main HF org.
   - **Shanghai AI Lab (PJLab)** & **SII (Shanghai Innovation Institute)**: InternLM (`github.com/InternLM`), OpenGVLab (`github.com/OpenGVLab`), and **InternScience** (`github.com/InternScience`, the autonomous-scientific-discovery line — InternAgent, formerly NovelSeek). A large share of PJLab work is **Tsinghua co-affiliated** and ships under *Tsinghua* group orgs rather than PJLab's own — e.g. **`github.com/PRIME-RL`** (TTRL) and **`github.com/TsinghuaC3I`** (MedXpertQA) — with **senior author Bowen Zhou** and recurring co-authors Ning Ding, Kaiyan Zhang, Yuxin Zuo. Treat a Bowen-Zhou-group paper that lists "Shanghai AI Laboratory" among its affiliations as a PJLab output. Joint **SII + PJLab + USTC** post-training and data-curation work (e.g., ACC `arXiv:2605.21850`, GraphForge) also publishes weights/datasets under independent project HF handles like **`groundhogLLM`** with PJLab researchers such as **Lijun Wu** — don't assume all PJLab/SII work lives under `InternLM`, `OpenGVLab`, `sii-research`, or `GAIR`.
   - **Zhejiang University (ZJU)** (and ZJU–Ant Group joint work): `ZJUNLP`, `zju3dv`, and **AIM Lab (`github.com/aim-uofa`, `aim-uofa.github.io`)** — Chunhua Shen's legacy University-of-Adelaide GitHub org still used for ZJU + Ant Group papers and benchmarks (e.g., **MOPD-Bench** `arXiv:2612.36522`, which names neither ZJU nor Ant Group in its title, abstract, or arXiv comments). Watch more broadly for **legacy PI-anchored GitHub orgs** when a senior faculty member moves institutions or holds a dual industry–university role.
   When sweeping, search for these team names too, not just the parent company.
2b. **A lab's news/blog index is not its release inventory — probe sitemaps, RSS feeds, and site-root pages mechanically with `npm run sweep-blogs`.** Labs increasingly publish major pretraining milestones and model launches as **blog-only or site-root pages** before (or without) uploading HuggingFace weights or posting an arXiv paper — making them 100% invisible to `sweep-orgs`, `sweep-authors`, and Artificial Analysis discovery:
   - **Anthropic** publishes model announcements at the **site root** (`anthropic.com/claude-haiku-5-5`), not under `/news/`, and has **no RSS feed at all** — **Claude Haiku 5.5 shipped 2026-10-07 and went unfiled for three days** that way. Use `anthropic.com/sitemap.xml` (its `lastmod` values are build dates, not release dates) and confirm release dates at `platform.claude.com/docs/en/models/<model>/overview`.
   - **Prime Intellect** published **INTELLECT-5-mini** (`2026-12-22`, 87B-A3.6B from-scratch MoE, no HF weights or arXiv paper at launch) at the **site root** (`primeintellect.ai/pretraining`), not under `/blog/` — alongside other non-`/blog/` research pages like `/auto-nanogpt` and `/research/nanogpt-speedrun`. It sat in `primeintellect.ai/sitemap.xml` from launch day.
   - **OpenAI** inverts the problem: `/index/*` and `/news/research/` **403 all automated fetching**, but `openai.com/news/rss.xml` returns the full history with true `pubDate`s.
   - **Run `npm run sweep-blogs <frontier-labs...>` every sweep cycle** (e.g., `npm run sweep-blogs anthropic openai prime-intellect arcee spacexai google deepseek mistral thinking-machines`). It fetches each lab's sitemap / RSS / blog index, filters out marketing/legal boilerplate, diffs against every URL already cited anywhere in `data/`, and highlights **site-root / custom-path pages (`[root]`)** ahead of `/blog/` posts. Pin regressions with `npm run test:sweep-blogs`.

3. **Check lab research pages and GitHub orgs directly.** Many significant papers are posted without prominent lab names in the title — they're only discoverable via the lab's own publications page, HuggingFace org, or GitHub repos (e.g., `github.com/bytedance`, `github.com/hustvl` for ByteDance Seed collaborations, `Accio-Lab.github.io` for Alibaba's Accio team).
   - **Check that the declared org is still alive — `npm run sweep-org-health`.** The `huggingface:` field is what the org probe reads by default, so a lab pointing at a renamed or abandoned org is effectively unprobed, and it reads as a *quiet lab* rather than a broken pointer. `meta.yaml` pointed at `meta-llama` (newest upload 2025-04-28) for about eighteen months while the Muse line shipped from `meta-models`. The first full pass over 105 declared orgs found **1 DEAD, 3 RENAMED and 11 DORMANT**. Two things to know when reading it: a *renamed* org still resolves — HuggingFace keeps the old handle alive — so it shows as 200-with-nothing, not 404 (`CohereForAI` after the move to `CohereLabs`); and the `->` suggestions are leads from our own outputs, **not answers**, because an org we cite may belong to a different institution entirely (`FreedomIntelligence` is CUHK-Shenzhen, not Huawei; `bigcode` is a collaboration, not UIUC). Verify the replacement is the same institution before swapping. Where no populated org exists at all, **remove the field** rather than point at an empty one — six labs already carry no `huggingface:`, and an empty pointer is worse than none because the probe silently finds nothing.
   - **Probe a lab's secondary orgs, not just the one in its lab file.** A lab YAML holds exactly one `huggingface:` and one `github:` field, but labs routinely publish from several orgs, and a sweep keyed to the declared field alone silently skips the rest. Run **`npm run sweep-orgs [lab-slug ...]`** at the start of a sweep: it prints, per lab, the declared orgs plus every other HF/GitHub org that lab's existing outputs already link to, and the probe commands for each. Treat the list as candidates — a citation to another lab's repo can appear — and probe the plausible ones. Real misses this prevents: **Moonshot's AgentENV** (3.6K&#9733;) and three more repos from the Kimi K3 launch sat under **`kvcache-ai`**, not `MoonshotAI`, and went untracked for ten weeks; **LG's EXAONE Finance and Tabular weights** shipped under the HF org **`LG-AI-Research`** while the lab file points at `LGAI-EXAONE`, so the entries said "no weights released" for months; **Apple's LensVLM-9B** (275 likes, no blog) sat under `apple-aiml-research`; **Cohere's North Micro Vision** under `CohereLabs`. Known pairs worth remembering: Moonshot `MoonshotAI` + `kvcache-ai` (+ `AI-MO`), Ant Group `inclusionAI`, BAAI `BAAI` + `VectorSpaceLab`, Alibaba `QwenLM` + `Alibaba-DAMO-Academy` + `AlibabaResearch` + `aliyun`, Tencent `Tencent-Hunyuan` + `TencentARC`, Xiaohongshu `rednote-hilab` + `FireRedTeam`, Google `google-research` + `google-deepmind`, Cohere `CohereLabs`, Apple `apple` + `apple-aiml-research` + `ml-explore`, MBZUAI `MBZUAI` + `IFM` + `ifm-ai` + `BioMedIA-MBZUAI`, Open Athena `Open-Athena` + `marin-community` + `marin-dna`, PFN `pfnet` + `pfnet-research`, Kakao `kakaocorp` + legacy `kakaobrain`. Also watch for academic sub-labs that publish code under a sub-lab GitHub org (e.g. `BioMedIA-MBZUAI`) while hosting weights under a **project-specific HuggingFace org** (e.g. `huggingface.co/EchoAlign`) — probing only the parent institution's HF org misses these entirely, so always probe sub-lab GitHub orgs and track sub-lab PIs in `people:` so `sweep-authors` covers their arXiv output. The 2026-10-03 first run of the probe filed ten untracked releases found this way, the largest being FireRedAudio (2,030&#9733;) under `FireRedTeam`.
   - **HuggingFace org "recent uploads" check is the highest-yield single probe** for catching releases that ship without a paper or blog post — datasets especially. Hit the API directly: `curl -sL 'https://huggingface.co/api/models?author=<org>&sort=lastModified&direction=-1&limit=30'` and the parallel `?author=<org>&sort=lastModified` URL for datasets. Real catches that *only* show up this way: Ultra-FineWeb-L3 (OpenBMB, no announcement), WebWorld (Alibaba, paper from Feb but weights re-uploaded May), Qwen SAE residuals. Skip if results match a paper/blog you already saw — but always run the probe.
   - **HuggingFace Daily Papers (`https://huggingface.co/api/daily_papers?date=YYYY-MM-DD`) is a standing discovery surface**, not an optional supplement. Check daily papers across the sweep window to catch both standalone model+paper launches (such as Sage-Med-Preview, `arXiv:2611.34575`, which shipped under `internlm/` with a dedicated technical report and leaderboard) and novel methods papers from tracked labs that surface on HuggingFace Papers before appearing in search results.
   - **Two more per-lab surfaces** (step 2b covers Anthropic's site root and OpenAI's RSS):
     - **Apple**: the HF and GitHub orgs are nearly empty, so the publications page is the only productive surface. `curl https://machinelearning.apple.com/research/` and regex the `/research/<slug>` hrefs — that alone produced **8 unfiled Apple papers** on 2026-10-10 that no WebSearch or arXiv query surfaced. WebFetch silently drops the dates from that page; take the arXiv link off each slug page and date it from the abs page.
     - **Google**: everything current ships under the single `google` HF org. `google-deepmind`, `google-research`, `deepmind`, `google-bert` and `google-t5` are empty or frozen at 2022, so the HF probe needs only `google` — but the **GitHub** orgs `google-deepmind` and `google-research` are where the code lands, so probe both there.
   - **Reconcile forward-looking prose in existing entries — this is the mechanical check step 2b's Haiku 5.5 miss needed.** When a filed entry says a sibling model is "due in the coming weeks" or "expected", that is a dated promise the sweep must resolve. Run each cycle and close out every hit:

     ```bash
     grep -rniE "due in|coming weeks|expected (later|soon)|not yet (released|scored)" data/outputs/
     ```
4. **Probe by researcher name mechanically — this is the only probe that reaches affiliation-only papers.** Key authors publish under university co-affiliations (internships, joint work), and a paper whose lab tie lives only on its title page is invisible to steps 1–3. Run:

   ```bash
   npm run sweep-authors -- --since 2026-08            # every lab, corroborated hits
   npm run sweep-authors -- --since 2026-08 mbzuai     # one lab
   npm run sweep-authors -- --since 2026-08 --all      # include the uncorroborated tail
   npm run sweep-authors -- --since 2026-12 --updated  # catch major v2+ revisions of older IDs
   npm run sweep-authors -- --since 2026-12 --limit 12 shanghai-ai-lab cuhk  # umbrella labs
   npm run sweep-authors -- --plan                     # authors + URLs, no network
   ```

   It derives each lab's author index from data we already hold — the lab file's `people:` block (stripping parenthetical native-script aliases like `(林达华)` so arXiv `au:` queries succeed and merge cleanly) plus whoever actually writes that lab's papers (`paper.authors` across **all** outputs listing the lab in `lab:`, including multi-lab papers filed under another lab's folder), most prolific first — fetches each author's arXiv listing, and diffs it against **every arXiv id anywhere in `data/`**. Each row names the authors who surfaced it. **Watch two edge cases learned from BoundaryEvo (`arXiv:2610.13285`, PJLab + CUHK):** (1) on multi-group umbrella labs (`shanghai-ai-lab`, `cuhk`, `alibaba`, `google`, `bytedance`), one prolific sub-group can occupy all 6 default slots (Bowen Zhou's Tsinghua sub-group took 6/6 slots on `shanghai-ai-lab`), blinding the probe to other internal groups — pass `--limit 12` when probing umbrella labs; and (2) major v2/v3 revisions of earlier-month arXiv IDs (BoundaryEvo v1 `2026-10-09`, expanded v2 `2026-12-30`) are invisible to default `submittedDate` + ID-prefix filtering, so periodically run `--updated` (`sortBy=lastUpdatedDate`) to catch resurfaced revisions.

   **The report shows corroborated hits only — two or more *distinct* people from the lab on the same paper.** A lone namesake does not co-occur, and the ratio is brutal: the 2026-10-12 full run got clean coverage on all 78 probes, found 122 untracked ids, and **3 were corroborated**. Of the other 119, one "Yang Li" alone contributed `hep-th`, `math.CO`, `astro-ph.GA`, `quant-ph` and `nucl-th` papers under salesforce. Printing all 122 buries the 3. The total is still reported, and the `SWEEP-AUTHORS-END:` line carries both `candidates=` and `corroborated=`, so nothing is hidden — use `--all` to audit the tail rather than to triage it. Corroboration counts *people*, not names: `personKey` collapses "Eric Xing" and "Eric P. Xing" so one author listed two ways cannot vouch for itself.

   Why it is not optional: the artifact probes cannot cover for it. `sweep-orgs`, the HF recent-uploads probe and the GitHub org probe all need a repo or an upload to find, and a methods paper frequently ships neither — **312 of our 506 `type: paper` outputs carry no GitHub or HuggingFace link at all**, so this is most of the paper class, not an edge case. The step used to read "search researchers *when lab-name searches are incomplete*", which made the one probe that could have caught EMO conditional on noticing a gap that leaves no trace.

   Read it as high-recall: arXiv author search matches on **name alone**, so a common name drags in every namesake (an MBZUAI run surfaces Douyin recommender and hyperspectral-imaging papers via a one-paper "Haonan Wang"). **Verify the title-page affiliations before assigning a lab — the probe's lab guess is wrong often enough to matter.** In the first backfill's OPD batch it misattributed 3 of 12: DOPD (2606.30626) is NUS/CUHK/PKU/JD with no Fudan on it; Rethinking-OPD-II (2609.04172) is Tsinghua, not Shanghai AI Lab; and "What Should a Self-Teacher See?" (2609.25623) says outright "This work was performed at Shanghai AI Laboratory" despite listing Fudan first. Authors move between institutions, so a researcher in a lab's index proves only that the lab is worth checking.

   **A hit can be a late paper for an output we already have, not a new one.** The diff is on arXiv ids, so an existing entry that carries no id — or the wrong one — makes its own paper look untracked. MOPD surfaced that way: `data/outputs/xiaomi/mopd.yaml` existed as a stub whose "Paper (arXiv)" link pointed at MiMo-V2-Flash's id rather than MOPD's, so the real paper (2606.30406) read as a miss. Dedup every hit **by name as well as id** against the lab's output dir, and when it belongs to an incumbent, attach it there per step 7 instead of filing a second entry. `--limit` sets authors per lab (default 6); probes are spaced 3s, so narrow to a lab list when iterating. `npm run test:sweep-authors` pins the author index, the listing parser, the tracked-id scan, the date floor and the throttle breaker, with EMO as the fixture.

   **This probe owns the arXiv API for the whole sweep — do not let anything else touch it.** arXiv rate-limits per caller, and the quota is shared across every process on the box, so parallel work does not divide it, it destroys it. On 2026-10-10 five discovery subagents were each told to use the Atom API while this script ran: **every one of 55 author probes answered HTTP 429**, the subagents fell back to OpenAlex, HF's papers API and `/abs/` scraping, and the one probe that reaches affiliation-only papers produced nothing at all — the exact EMO-class hole this step exists to close. Rules that follow from it:

   - Run `sweep-authors` **alone**, before or after the fan-out, never beside it. It is the single most throttle-sensitive step in the sweep.
   - When fanning out subagents, tell them **not** to call `export.arxiv.org/api/query`. Give them the surfaces that have their own quotas: the lab's blog or publications HTML, `huggingface.co/api/{models,datasets}`, `gh api "orgs/<org>/repos?sort=created&direction=desc"`, and `curl https://arxiv.org/abs/<id>` for a single paper's title, date and authors (this works when the API is 429ing). For arXiv breadth without the API, send them to the monthly listing in step 5b, which survived the same outage.
   - The same serialize-a-shared-quota rule already applies to `mum search` on this VM; treat the arXiv API the same way.
   - After five consecutive failures the script **aborts** rather than grinding: a failing probe costs ~108s of backoff, so 55 of them burn ~100 minutes to report zero coverage. An aborted run still prints its coverage line, its re-run command, and a final `SWEEP-AUTHORS-END:` marker.
   - A run that reports `FAILED` or `NEVER ATTEMPTED` probes **has not swept**. Say so in the report rather than letting a throttled run read as a clean one, and re-run the named labs once the endpoint cools down.

   **Never arm a wait loop on another process's completion.** `run_in_background` already notifies you when a job exits; a second `until grep -q <sentinel> log; do sleep; done` on top of it is redundant, and it strands the shell when the job dies without writing the sentinel. That is what happened on 2026-10-10: the sweep was launched as `(cmd > log; echo "EXIT=$?" >> log)`, two wait loops were armed on that `EXIT=` line, and `pkill -f sweep-authors` killed the whole subshell **including the trailing `echo`** — so the sentinel never appeared and both loops span for 33 hours. If you do need a wait loop, make it exit when its subject dies, not only when it succeeds, and write the sentinel from a `trap` so it survives every exit path. **Check liveness by PID, never by `pgrep -f <name>`.** The loop's own shell has `<name>` in its command line, so `pgrep -f` always finds at least that shell, and "is it gone?" is never true. During the 2026-10-24 sweep, two subagent loops were built that way (`! pgrep -f "c2hf"` and `! pgrep -f "daily_papers"`). A third ran `until grep -q done` on the output of a task that had been killed with exit 144, so the word never appeared. All three were still polling 90 minutes after their agents had returned, and none would ever have exited on its own. This file's own example used `pgrep -f sweep-authors` until then. The `[s]weep-authors` bracket trick avoids the self-match only while the plain string appears nowhere else in the same command, so don't rely on it. Save the PID instead:

   ```bash
   ( trap 'echo "EXIT=$?" >> log' EXIT; cmd > log 2>&1 ) & echo $! > job.pid   # sentinel on any exit
   until grep -qE "^EXIT=" log 2>/dev/null \
      || ! kill -0 "$(cat job.pid)" 2>/dev/null; do sleep 15; done            # or its subject is gone
   ```

   **Every wait loop also needs a deadline** (`timeout 3600 bash -c 'until …'`), because a condition that "can't fail" is exactly the kind that strands a shell, and nobody is watching a subagent's shell after the agent returns. When fanning out, put these rules into each subagent's brief: the sweep-research skill's fan-out checklist carries them, and a subagent doesn't inherit what this file says.
5. **Cover at least 4-6 weeks back** from the current date to catch papers that were posted between sweeps.
5b. **Enumerate the monthly listing; do not rely on keyword search.** `https://arxiv.org/list/<cat>/<YYYY-MM>?skip=0&show=2000` returns the month's full listing as one HTML page (~3MB, ~400KB at `show=250`) and **kept working through the 2026-10-10 sweep while `arxiv.org/search` and the API were both hard-429 from this VM**. Pull cs.LG, cs.CL, cs.AI and cs.DC, parse id+title+**Comments**, then regex locally. **Do not discard the `Comments:` line when parsing the listing HTML** — paper-only lab technical reports in `cs.LG` often omit the lab name from both title and abstract while tagging `Comments: Technical Report of Ling Team, Ant Group` (e.g., Mix Merge `arXiv:2612.34421`), `ByteDance Seed`, `Qwen Team`, etc. **Always include `cs.AI`, `cs.CL`, and `cs.DC` in the standing training-data / environment-synthesis / adaptive-distillation / GPU-kernel regex pass** — paper-only verifiable training-environment papers (e.g., Tencent Hunyuan + HKUST(GZ)'s POSEIDON `arXiv:2610.32448`), paper-only adaptive reasoning-distillation / data–model co-evolution papers (e.g., PJLab + CUHK's BoundaryEvo `arXiv:2610.13285`), and paper-only batch-invariant GPU-kernel / train–inference consistency papers (e.g., Microsoft Research + SNU's Goyo `arXiv:2612.41668`, in `cs.LG`+`cs.DC` with "LLM Serving" in the title and zero lab names in metadata) frequently ship with no GitHub/HF repo and empty `Comments:`, so regex titles for `scaling training environments|verifiable.*environments|executable.*environments|from code repositories|agent trajectories.*training|data[- ]model co-evolution|capability boundary|reasoning distillation|long-chain reasoning|adaptive curriculum|batch[- ]invariant|reduction order|deterministic.*(serving|inference|kernel)|train[- ]inference mismatch|rollout[- ]trainer` and check title-page affiliations on hits. Note that monthly listings only contain *new* submissions for `<YYYY-MM>`, never v2+ revisions of older arXiv IDs — pair with `sweep-authors --updated` and HF Daily Papers to catch major revisions. This is a superset of any keyword query and is the right tool for the technique-named classes (harnesses, pretraining methods, training-environment synthesis, adaptive distillation, batch-invariant GPU kernels), because it does not require a paper to advertise itself. Measured on the harness family that cycle: a keyword pass found **19** candidates; enumerating 6,585 papers over two months and regexing locally found **120 pattern hits of which 114 were untracked** (a wider pattern set found 269). That is roughly **one in six** found by keyword search. Two caveats: this buys **coverage, not recall** — the filter is still title+comments text, so pair it with an abstract corpus when you can; and it is high-recall, low-precision ("SCAFFOLD: A Large-Scale Structured Dataset of Computer Science Research Figures" matches), so the tracked-lab and title-page filters do the real work. Day-by-day `https://huggingface.co/api/daily_papers?date=YYYY-MM-DD` is a good complement for work that trends.

5c. **Read the LATEST arXiv version for affiliations, not v1.** Affiliations get added in revisions. LoGRA (2610.06647) has author names and **no affiliation line in v1**; **v2 prints NVIDIA**. Two sweep passes disagreed about whether it was an NVIDIA paper, and both were right about the version they read. Fetch `/html/<id>` (latest) and fall back to `v1` only if the latest has no author block.

6. **Search for new evaluation benchmarks independently** — evals often come from multi-institutional collaborations not tied to a single tracked lab and are easily missed by lab-centric sweeps. Run dedicated searches each sweep cycle: `site:arxiv.org benchmark evaluation LLM 2604`, `site:arxiv.org reasoning evaluation benchmark 2604`, `site:arxiv.org "chain of thought" evaluation benchmark 2604`, `site:arxiv.org long reasoning benchmark 2604`. Pay special attention to benchmarks that stress-test **extended reasoning chains** (long CoT), **reasoning process quality** (step-level correctness), and **test-time compute scaling** — these tend to be important for tracking thinking models (o-series, DeepSeek R1, QwQ) and are often from academic groups rather than labs. Don't limit the sweep to *general* reasoning evals — also search **domain-specific** expert benchmarks in **medicine, law, finance, science, and agentic/tool-use**, which are frequently authored by a tracked lab's academic collaboration and slip through lab-name searches (e.g. **MedXpertQA**, a medical-reasoning eval from PJLab/Tsinghua, ICML 2025, missed for months). Add searches like `site:arxiv.org medical benchmark LLM 2604`, `site:arxiv.org "expert-level" benchmark 2604`, and scan the **ICML/NeurIPS/ICLR Datasets & Benchmarks** accept lists. When a benchmark lists a tracked lab among its affiliations, file it under that lab — and consider filing **both** an `eval` and a companion `paper` output (MedXpertQA is tracked as both).
   - **RL-scaling sweep (dedicated each cycle):** scaling-law work for RL post-training hides behind axis-specific names (prolonged RL, rollout width, budget allocation, verifiable environments) rather than "scaling law". Run: `site:arxiv.org reinforcement learning scaling law LLM <month>`, `site:arxiv.org RL compute sigmoidal <month>`, `site:arxiv.org rollout scaling RLVR <month>`, `site:arxiv.org compute-optimal RL post-training <month>`, and check the related-work sections of newly filed rl-scaling papers for the axis taxonomy (compute/recipe: ScaleRL; steps: ProRL, Open-Reasoner-Zero; rollout width: BroRL; allocation: IsoCompute, Knapsack RL; model size: 2509.25300; environments: RLVE; mechanisms/limits: rlvr-limits, Demystifying; initialization/RL-readiness: TailSFT — stage-aware papers that shape SFT or checkpoint selection around coverage/pass@K so the model RLs better; these hide behind "fine-tuning" titles with no RL keyword, so also run `site:arxiv.org pass@K coverage post-training <month>` and `site:arxiv.org SFT initialization reinforcement learning <month>`). **Tag every accepted output `rl-scaling`** (the canonical facet label; grep `- rl-scaling` for the current set) alongside `rl`.
   - **Agent-harness / execution-layer sweep (dedicated each cycle):** harness and agent-scaffold work hides behind titles like "harness", "agent workflow", "execution", "scaffold", "middleware", "tool orchestration" — not model names — so lab-name and model-name searches miss it. Run: `site:arxiv.org agent harness benchmark 2604`, `site:arxiv.org agent scaffold LLM 2604`, `site:arxiv.org "agentic workflow" evaluation 2604`, `site:arxiv.org computer-use agent benchmark 2604`, `site:arxiv.org tool-use agent execution 2604`. Also probe the GitHub orgs of the agent-framework labs (All-Hands-AI, SWE-agent, HKUDS, xlangai) for new scaffolds. When a harness paper lists a tracked lab (e.g. Harness-Bench → Peking; TheAgentCompany → CMU), file it under that lab as `type: eval` (benchmark) or `type: library` (framework). Real catch: Harness-Bench (Peking + Qiyuan, arXiv 2605.27922) was surfaced only by a direct link, not a sweep.
   - **Pretraining, training-data, GPU-kernel & environment-synthesis sweep (dedicated each cycle):** the sweep has had dedicated passes for evals, RL *post-training* scaling and agent harnesses, but nothing for how a model gets **pretrained**, kept **numerically consistent across rollout and trainer kernels**, or given **long-context / synthetic-data / adaptive-distillation / verifiable-environment supervision** — and that is where EMO (`2605.13247`), ACC (`2605.21850`), BoundaryEvo (`2610.13285`), Mix Merge (`2612.34421`), POSEIDON/PEARL (`2610.32448`), and Goyo (`2612.41668`) sat. This class often ships with no major launch blog and titles that name a technique or "LLM Serving" rather than a model or a lab (or upload checkpoints to small project HF handles like `groundhogLLM`, or ship paper-only in `cs.LG`/`cs.DC` with the lab name omitted or only in arXiv `Comments:`, or ship paper-only in `cs.AI`/`cs.CL` with no lab name in metadata and no GitHub/HF repo). It is also the class most likely to change what the next generation of models looks like, so it is on-thesis even when it ships nothing downloadable. Run: `site:arxiv.org mixture-of-experts training efficiency <month>`, `site:arxiv.org progressive training expert expansion <month>`, `site:arxiv.org compute-optimal scaling law pretraining <month>`, `site:arxiv.org optimizer pretraining LLM <month>`, `site:arxiv.org data curriculum pretraining <month>`, `site:arxiv.org training instability loss spike <month>`, `site:arxiv.org upcycling dense to MoE <month>`, **`site:arxiv.org "model merging" OR "checkpoint averaging" pretraining LLM <month>`, `site:arxiv.org "weight averaging" OR "Warmup-Stable-Merge" pretraining <month>`**, **`site:arxiv.org "batch-invariant" OR "reduction order" LLM kernel <month>`, `site:arxiv.org "train-inference mismatch" OR "rollout-training" FP8 RL <month>`, `site:arxiv.org deterministic GPU kernel LLM inference RL <month>`**, **`site:arxiv.org long-context training agent trajectories <month>`, `site:arxiv.org long-context post-training MRCR GraphWalks <month>`, `site:arxiv.org synthetic long-context SFT data <month>`, `site:arxiv.org "data-model co-evolution" OR "capability boundary" reasoning distillation <month>`, `site:arxiv.org "long-chain reasoning" distillation curriculum <month>`, `site:arxiv.org "scaling training environments" <month>`, `site:arxiv.org "verifiable training environments" OR "executable training environments" <month>`, and `site:arxiv.org "training environments" "code repositories" agent <month>`**. Axes to recognize: **capacity scheduling** (EMO — grow the expert pool mid-run; upcycling), **token-budget allocation** (sparsity-aware scaling laws), **checkpoint averaging / pretraining model merging** (WSM / horizon-free pretraining / cross-mixture checkpoint merging at scale, e.g., Mix Merge `arXiv:2612.34421`), **optimizers** (Muon and successors), **numerics and stability** (BF16/FP8/FP4 attention & microscaled quantization, loss spikes, gradient blowup), **parallelism, collectives, and GPU kernels** — including **serving-titled papers** that solve **batch-invariance, deterministic reduction orders, or FP8/BF16 train–inference numerical consistency for RL post-training** (e.g., Microsoft Research + SNU's Goyo `arXiv:2612.41668`, which eliminates FP8 GRPO rollout–trainer KL mismatch and prevents SWE-bench collapse from 34.3% to 8.9%; never dismiss a kernel/systems paper at title triage solely because its title says "LLM Serving"), **curriculum / data ordering & adaptive data–model co-evolution distillation** (iteratively selecting capability-boundary reasoning trajectories as the student evolves, e.g., PJLab + CUHK's BoundaryEvo `arXiv:2610.13285`, distinct from incremental OPD loss tweaks), **long-context training & trajectory-to-data compilation** (compiling multi-turn Search/SWE/SQL agent trajectories into single-context supervision to overcome tool-response masking blind spots, e.g., ACC `arXiv:2605.21850`), and **automated verifiable training-environment synthesis & scaling** (mining code repositories, terminals, or scientific workflows into large-scale executable sandboxes and verified trajectories for SFT/RL, e.g., POSEIDON/PEARL `arXiv:2610.32448`, Environment Evolution `arXiv:2609.04128` — this is training infrastructure under gate (2)/(3), distinct from external inference-time harness scaffolds). Tag the accepted outputs from the existing vocabulary — `moe`, `efficiency`, `pretraining`, `model-merging`, `scaling-laws`, `training-stability`, `gpu-kernels`, `fp8`, `rl-infrastructure`, `long-context`, `post-training`, `synthetic-data`, `curriculum`, `data-efficiency`, `training-environments` — and cross-link them to the lab's own large models, which is what makes the method legible. Two caveats this class needs more than most: the wall-clock or GPU-hour saving is the claim, so quote it with its hardware and token budget (EMO: 10% GPU hours at 1.92T tokens on 32 H200s), and a paper that **matches** a stronger baseline is not a paper that **beats** it — record the gap and the benchmark where it loses.

7. **Backfill late-arriving technical reports for already-tracked models.** Tech reports routinely trail model releases — Gemma 4's TR hit arXiv (2607.02770) **three months** after the weights shipped; DeepSeek-V4's launch-day repo-PDF gained an arXiv ID (2606.19348) two months on. New-artifact searches never resurface these because the *model* isn't news. Each sweep, generate the work-list mechanically:

   ```bash
   grep -L "arxiv" data/outputs/*/*.yaml | xargs grep -l "flagship: true"
   ```

   Then run the mechanical probe over that list (HF README citation scan + arXiv title search; `--since` narrows to recent entries, `--no-arxiv` skips the slow part):

   ```bash
   scripts/probe-tech-reports.sh --since 2026-01-01
   ```

   Its output is high-recall — read each title and keep only the entry's own or family report. The 2026-09-10 run caught the LongCat-Next report (repo PDF + arXiv 2603.27538), the DiffusionGemma report (2608.00146, seven weeks after weights), OLMo Hybrid's paper, a May-2026 arXiv posting of Scaling Monosemanticity, and the Qwen3.5-Omni report for a model we had never filed. For anything the probe misses, search `site:arxiv.org "<model name>" technical report` and re-check the model's HF/GitHub README for a newly added citation block. When a report appears, attach it to the **existing** entry — arXiv URL in `sources` plus a `paper:` block (or a paper sub-output on grouped entries) — never a new output. Entries citing repo-only PDF reports (the DeepSeek pattern) stay on this work-list until an arXiv posting is confirmed or ruled out.

8. **Backfill late-arriving AA scores for already-tracked models.** AA's leaderboard pickup lags releases by weeks-to-months, so a filing-day "AA hasn't scored it yet" goes stale silently — Solar Open 100B and Solar Pro 3 sat scored-on-AA-but-unimported for ~6 months until the 2026-07 from-scratch audit; the first mechanical run then surfaced **81** more candidates (Kimi K2.7-Code 42, Qwen3.6-Plus 40, MiMo-V2.5 37 …). Each sweep, generate the work-list mechanically:

   ```bash
   npm run fetch-aa-intelligence -- --discover
   npm run fetch-pretraining-index -- --discover   # Pre-training Index v0 BPB for base & open models
   ```

   **Payload sentinel drift (four times so far: Jun 2026 id+name+shortName, 2026-09-11 slug+shortName, 2026-09-17 slug+name+shortName, 2026-11-19 id+release{slug,name}+name+shortName)** is centralised in `scripts/aa-payload.ts`; both `fetch-aa-intelligence` and `scan-aaii-mentions` import it, and `npm run test:aa` pins every shape seen (pass `AA_PAYLOAD=<saved payload>` to also assert the live count). "Parsed only 1 scored records" means a fourth shape: inspect the bytes before the first `"intelligenceIndex"`, add the opener there, extend the fixtures, then rerun. Run `test:aa` in every sweep. **The 2026-11-19 shape also folded reasoning modes into one release slug**: per-mode pages (`/models/muse-ember-xhigh`) now 308 to the release page, every mode is a separate record under the release slug, and `parseAaScores` keeps the highest mode. Anchors still on per-mode URLs no longer match the payload, so re-point them to the release slug, after checking that the release is the same checkpoint. AA merged Ling-3.1-flash's release onto the 1019 checkpoint, and `deepseek-v4-pro` now means the 0813 checkpoint, not 0424. `fetch-aa-openness` still joins on the old per-mode names, so it fails on this shape until its name→slug map is reworked.

   **A low count is not always drift — AA also prunes the payload.** On 2026-10-24 it fell from ~500 records to **286 (266 unique scored slugs)** with no index version change and every record still matching the sentinel; the old 300-record floor refused to run, which reads exactly like a parser break. All three scripts now share one floor, `AA_MIN_SCORED_RECORDS` in `scripts/aa-payload.ts` (250), via `checkAaRecordCount`, which names the cause: a count under ~10 is sentinel drift (fix the opener); a count in the hundreds below the floor is a prune. For a prune: confirm the methodology page still shows the same version, confirm the parsed count equals the number of numeric `"intelligenceIndex"` values in the payload, then lower the floor with a dated note and update the `test:aa` fixture — never lower it to get past a drift.

   It diffs AA's full leaderboard payload against every tracked AA URL and prints tracked model outputs (no AA URL in the file) whose slug matches an unclaimed scored slug. For each hit: verify the AA page, pick the right variant/mode per the anchoring rules, add the AA URL to `sources` + `intelligence_index` + version — and **settle from-scratch provenance at the same time** (the score gates the home Intelligence column; see the from-scratch rule above and the add-output skill). The payload only holds the top ~270 models (~500 before the 2026-10-24 prune), and models AA names unlike our slugs won't match — treat the report as high-recall, not exhaustive.

   **For a model released THIS cycle, the leaderboard is the wrong surface — check `artificialanalysis.ai/articles/` first.** Step 8 is a *backfill* pass over already-tracked entries, so it cannot help with something filed the same week, and the leaderboard payload lags the launch coverage. AA publishes a scored article for notable releases on or near release day: NVIDIA Nemotron 3.5 Super VL and Bolt were scored in [`/articles/nemotron-3-5-super-and-bolt`](https://artificialanalysis.ai/articles/nemotron-3-5-super-and-bolt) (26 and 21 on v4.3.2) on **2026-10-15**, the day both shipped, while a leaderboard grep run the next morning still returned only the Nemotron 3 family — so both entries were filed saying "not yet scored by Artificial Analysis" when a scored article already existed. Before writing that sentence into any entry, check the articles index and the model page.

   **A guessed AA slug that 404s is not evidence of "unscored".** AA slugs frequently carry the size or variant suffix: the real page is `nemotron-3-5-bolt-74b-a9b`, while the obvious `nemotron-3-5-bolt` 404s, and that 404 was read as confirmation the model was unscored. Never conclude from a constructed URL. Derive the slug from the leaderboard payload or the article's own links, or search the leaderboard HTML for the model's display name — and remember the inverse trap from step 10: the page you land on may be a lower mode than the one to anchor.

8b. **Dedup before filing, untruncated.** When filing sweep finds, run the add-output skill's dedup pass per item: `ls` the lab's full output dir and grep name variants (version strings spell many ways — `v1.5`/`1.5`/`1-5`) with NO `| head` on the result. Watch items are the top duplicate risk: the release you waited for may have been filed on release day by an earlier session (the Apertus 1.5 double-file, 2026-08).

8c. **Backfill papers that were never filed at all — nothing else in this list does.** Steps 7 and 8 are the only retrospective passes and **both start from `data/outputs/`**: step 7 greps tracked flagship models lacking an arXiv id, step 8 diffs AA's leaderboard against tracked AA URLs. Each *enriches an entry that already exists*, so neither can surface an artifact we never filed, and a paper-only release missed in its own month stays missed permanently. EMO sat for five months because every mechanism pointed at tracked entries or at the current window, and no sweep window ever covered mid-May 2026 (the periodic discipline starts with the Jul 6–13 cycle; nothing swept the gap after K2 Think V2 on May 4).

   So each cycle, reach back past the current window with the one probe that is keyed to *labs* rather than to our own files:

   ```bash
   npm run sweep-authors -- --since <6 months back>   # or a lab subset, rotating
   ```

   Rotate a slice of labs per cycle rather than all 110 at once — the point is that the lookback window keeps moving backwards over time, not that any one cycle is exhaustive. A date range the periodic sweeps never covered deserves one deliberate pass; check the sweep commit log (`git log --oneline --all | grep -i sweep`) for the gaps before assuming a month was ever swept.

8d. **Close out every surfaced candidate explicitly — the probes are not the weak link, the hand-off is.** Each probe ends by printing candidates; nothing in this list makes a candidate reach a *disposition*. So an item can be surfaced, correctly judged new, written down, and then lost between triage and filing, and no step fails when that happens. **On 2026-10-15 three were lost that way**: NVIDIA's Nemotron 3.5 Super VL (120B/12B) and Bolt (74B/9B), both in the HuggingFace pass at 97–106 likes, with the triage note already reading "different family members, not Lightning variants, so they're new filings"; and Liquid's LFM2.5-24B-A2B at 380 likes, noted as "attach as a variant". All three were found, all three were judged correctly, none was filed, and the sweep reported itself complete. The user noticed, not the sweep.

   Keep one candidate ledger for the cycle and give every row a terminal state — **filed / attached / rejected (with the gate clause it failed) / deferred (with why)**. Finish the sweep by asserting the ledger has no row left in "flagged". This is enforced, not a discipline:

   ```bash
   npm run sweep-ledger -- seed <probe-output-file>   # or pipe a probe's stdout
   npm run sweep-ledger -- set <id> <state> [reason]
   npm run sweep-ledger -- check                      # exit 1 until all resolved
   ```

   `seed` reads arXiv ids and `owner/name` HuggingFace ids straight out of any probe's output, so no probe has to know the ledger exists — point it at the `sweep-authors` log, an org-probe dump, a listing enumeration. **`check` distrusts the claim, not just the state**: a row marked `filed` or `attached` whose identifier appears nowhere in `data/` fails, which is the only form of this check that would have caught 2026-10-15. A ledger that merely required every row to be non-blank would have passed the moment someone typed `filed` next to Nemotron 3.5 Super VL. Rejected and deferred rows are not expected in `data/` — that is what rejecting means — but they must carry a reason. The ledger lives at `.sweep-ledger.json` (gitignored, per-cycle working state; override with `LEDGER=`), and `npm run test:sweep-ledger` pins the gate. This is the same failure the author probe's coverage line exists to prevent, one stage later: there, a throttled probe read as an author with no new papers; here, a dropped candidate reads as a clean sweep. Both are **absence of output being mistaken for absence of findings**, and both need an explicit count rather than a vibe.

   Two specific traps that made the 2026-10-15 drop easy:
   - **A family-name dedup grep is not a dedup.** `grep -rli "Nemotron-3.5"` returned five tracked files and read as an all-clear, when only Lightning and a content-safety model were actually tracked and the two new members shared nothing but the prefix. Dedup on the **specific model name**, and when a family entry exists, open it and check its `variants:` block before concluding a new member is covered.
   - **A note to yourself is not a work item.** "May be new family members → check" is where all three died. If a candidate needs a second look, it goes in the ledger with an open state, not in prose.

9. **Sweep prose for stale AAII mentions.** After running the score sync (which rewrites structured fields and appends `intelligence_index_history`), run:

   ```bash
   npm run scan-aaii-mentions
   ```

   It extracts every AAII score quoted in descriptions/notes/variant notes/lab blurbs and auto-classifies each against the file's structured scores, its `intelligence_index_history`, named tracked outputs, and AA's live per-variant values. The work-list it prints has four classes: **STALE** (the number equals an old score in the file's own history and carries no era marker — fix it), **CHECK** (an old history score that a live sibling/variant slug also reads — usually a correct mode note, confirm by eye), **UNRESOLVED** (no evidence either way), and **POINT-DIFF** ("N points above X" derived from two scores — re-derive). Baseline 2026-08-04: 127 mentions, 0 unresolved; v4.3 sweep 2026-09-08: 136 mentions, 0 unresolved; 2026-09-21 audit: 185 mentions, 15 STALE after a 28-file rescore, all fixed. The pure pieces live in `scripts/aaii-mentions.ts`; `npm run test:aaii` pins the phrasings and the classification order — run it in every sweep. News titles are exempt by design (historical records). See the full rules in the AAII section below.

   **Still run the old-value grep after a rescore** (next paragraph in the AAII section). The history check closes the coincidental-resolution blind spot for numbers the sync has replaced, but a stale number in a *different* file (a lab blurb, a comparator in another model's description) has no history entry to match, and the K2 Horizon miss of 2026-09-21 ("On the Artificial Analysis Intelligence Index v4.3 it scores 34", four days after the rescore to 31) happened because the sweep skipped this step.

10. **Audit AA anchors for a higher-scoring mode of the same checkpoint.** The anchoring rule (AAII section) says link the *highest mode* — reasoning over non-reasoning, max/xhigh over high — but AA adds mode slugs after we file, and a recalibration can flip which mode leads (Qwen3.5-397B's non-thinking page overtook its thinking page on v4.3). The 2026-09-08 audit found six anchors that had sat on a lower mode through three recalibrations (Claude 4 17→21, Claude 4.5 Opus 24→29, GLM-4.6 15→19, EXAONE 4.0 6→8, Qwen3.5 19→21, Mistral Small 4 9→11). Each sweep, and after every recalibration sync, run:

   ```bash
   npm run fetch-aa-intelligence -- --audit-modes
   ```

   It groups the leaderboard payload by checkpoint root (slug with trailing mode tokens — `thinking`, `reasoning`, `non`, `adaptive`, `xhigh`/`high`/`medium`/`low`, `max` — stripped) and reports every anchor whose linked page sits **at least 1.0 raw point** below a sibling in the same group (AA's own confidence interval is under ±1%, and effort levels of one model swap places by a few tenths between syncs — Gemini 3.7 Flash high 39.43 vs medium 39.62 — so re-anchoring on rounding alone would churn the trail; such near-ties are counted in a footnote and left alone). Suffixes carrying a date, size, checkpoint name, or version digit (`-0925`, `-mini-reasoning`, `-terminus-reasoning`, `-5-6-sol-xhigh`) are deliberately not siblings. The report is high-recall, not proof: **a mode-looking suffix can name a distinct release** — `kimi-k2-thinking` is the November 2025 Kimi K2 Thinking, not a mode of `kimi-k2`, and stays flagged by design. For each genuine hit apply the re-anchor recipe: switch the AA `sources` URL to the higher mode's page, set `intelligence_index` to that page's rounded value, **prepend the superseded reading to `intelligence_index_history` as `{score: old, version: <current index>, until: today}`** (the Ling-1T precedent — the trail records what we displayed), say in the description which page the score now follows and that earlier trail readings came from the other mode, add per-mode variant notes, and run `npm run fetch-aa-openness -- --dry-run` to confirm the new slug carries the checkpoint's same AAOI (it did for all six). Then a `fetch-aa-intelligence -- --dry-run` should report the file unchanged.


- **Always set `model.stage` (`base` | `post-trained` | `both`) on new models** and capture pretraining quality metrics under the **4-tier provenance model** (Issue #63):
  1. **Tier 1 — Independent Index (`model.pretraining_index`):** Sourced strictly from `eliebak.com/pretraining-index` via `npm run fetch-pretraining-index` (+ `pretraining_index_version: "PTI v0"`, `pretraining_index_kind: base | post`). Home `/` `Pretrain (BPB)` uses Tier 1 exclusively.
  2. **Tier 2 — Shared Public Held-Out Corpus (`model.uncheatable_eval`):** Store `overall` (5-domain) and/or `code` (`unch-code` GitHub subset) with `split`, `provenance` (`independent` | `self-reported` | `third-party`), `precision` (`exact` | `chart-digitized`), optional `harness_delta` (measured mean offset vs. PTI on shared anchors), and `source`. Backfill PTI's exact `unch-code` & 5-domain `ue5` (`provenance: independent`) alongside self-reported runs (`River-1-Base`, `Neo-Flash-Base`, `Neo-Lite-Base`, `Nex N3-266B-Base`, `INTELLECT-5-mini`). Never confuse PTI's curated `code` pillar with `unch-code`.
  3. **Tier 3 — Private Held-Out Corpus with Shared Open Anchors (`model.heldout_bpb`):** Record paired comparisons (`corpus`, `domain`, `bpb`, `checkpoint`, `provenance`, `source`, `anchors`) for models evaluated on private post-cutoff corpora alongside PTI anchors (e.g., `Beam 2.0 Base`, `Amazon Ergo`, `River-1-Base` Dec 2026 Private Eval Set). Surfaced as paired anchor deltas on `/pretraining` and full tables on model pages — never projected via fragile affine fits into PTI/UE numeric sort columns.
  4. **Tier 4 — Unanchored Internal-Only BPB (e.g., `Grok 5` internal codebases, OpenAI/Anthropic internal curves):** Keep out of cross-lab ranked columns; mention in prose only.

### What to Exclude

Do **not** add outputs that are:
- **Applications of a frontier model** rather than contributions to building one — this is the gate's main clause restated as a veto, and it is the most common reason to reject. A paper that uses an LLM to do something is out even when the something is impressive.
- **Business-specific applications** — delivery logistics, recommendation systems, e-commerce search, customer service tools, mobile infrastructure
- **Narrow benchmarks/datasets** — unless they became industry standards (MMLU, HumanEval, SWE-Bench are fine; a niche lip-reading dataset is not)
- **Routine technique papers below the scale floor** — routine ablations, incremental hyperparameter tweaks, and narrow empirical studies qualify only if demonstrated at **≥7B**, on a model a frontier lab actually ships, or adopted by a frontier lab. **Exception for novel methods from tracked labs:** do *not* discard genuinely novel architecture, pretraining, recurrence/looping, latent-feedback, linear-attention, optimizer, or scaling-law papers from tracked/key labs solely for being demonstrated at smaller proof-of-concept scales (e.g. 100M–4B) — labs routinely validate new foundation-model mechanisms below 7B before frontier integration (e.g. MoLT, ALF, Latent Feedback scaling laws, Feedback Shortcut, Stable GDN-2, SDG, QueryLM). Still enforce the method-family cap (≤3 entries per family) and reject LLM-application papers regardless of lab.
- **Low-impact minor outputs** — small papers with <500 GitHub stars and no notable citations, unless they are first-in-series or a **scientific foundation model** (below)
- **Out-of-thesis subject matter**, regardless of which lab published it: robotics manipulation and navigation policies that are not foundation models, wireless/signal processing, pure domain science, HCI and user studies, security and attack papers, recommender systems. On the 2026-10-12 author probe `cs.RO` was the **second-largest** category among 122 candidates, ahead of `cs.CL`, with `cs.CR`, `eess.SP`, `cond-mat.*` and `math.*` close behind — a frontier lab's staff publish widely, and an author tie is not a scope tie.

**"Science-related" means a scientific *foundation model*, not any contact with science.** The exemption covers large-scale models for scientific domains with evidence of cross-task transfer, and the methods and datasets that build them — protein structure, materials, weather/climate, genomics, EEG, and clinical/medical foundation models (both multi-modality clinical MLLMs like Sage-Med-Preview across 40+ modalities and 238 clinical tasks, and large-scale single-modality biomedical imaging foundation models like EchoAlign across 2.87M videos / 159 centers / 68 tasks). Judge by foundation-model characteristics, never by the modality name. It does **not** cover an ordinary domain-science paper that a tracked lab's staff happened to co-author: *Remote epitaxy beyond polarity*, *Post-perihelion monitoring of the interstellar comet 3I/ATLAS* and *Light cone distributions of P-wave quarkonia* all surfaced as candidates under this exemption and all three are out.

**Retention criteria** (when auditing existing outputs):
- **High GitHub stars** (1K+) — signals community adoption
- **First-in-series** — the original in a model lineage (e.g., CogView 1 before CogView 2/3/4, CPM-1 before MiniCPM)
- **Science-related** — biology, chemistry, physics, materials science, weather, protein design
- **Core to lab identity** — the DETR family is IDEA Lab's identity; the CPM series is OpenBMB's identity

## Development

```bash
npm install              # Install dependencies
npm run dev              # Dev server at localhost:4321 (predev reaps leaked workerd first)
npm run validate         # Validate all YAML against Zod schemas
npm run build            # Build static site (Astro SSG)
npm run fetch-metrics    # Fetch GitHub/HF/citation metrics
npm run test:filter      # Filter UI smoke tests (needs dev server running)
npm run test:mobile      # Responsive/mobile smoke tests (needs dev server running)
npm run test:search      # Site search scoring: unit + real-corpus golden regression guard (no server)
npm run test:changelog   # /whats-new diff rendering: unit + real-history regression guard (no server)
```

**Kill the dev server with SIGTERM, not `kill -9`.** `@astrojs/cloudflare` runs a `workerd` child per dev server and cleans it up from an exit handler, so a graceful stop takes the child with it. SIGKILL skips the handler, `workerd` has no parent-death watch, and the orphan reparents to init and lives forever holding ~60-70MB — the same goes for a supervisor restart or an OOM kill. Measured 2026-10-07: `kill -TERM` leaves nothing behind, `kill -9` leaves one every time. On this VM **49** had accumulated over ~64 days beside 12 abandoned dev servers, together holding ~4.4GB, until a Playwright suite could no longer run and stalled for 30 minutes producing nothing. `npm run dev` now reaps strays first via the `predev` hook (`scripts/reap-workerd.sh`), which bounds the leak at one; run it by hand after a hard kill. It only touches `workerd` that is both orphaned and running from this repo's `node_modules`, so a live dev server — including another checkout's — is never disturbed.

**Run both smoke suites before shipping any UI change.** `test:mobile` asserts zero horizontal overflow on every key page type (home, timeline, lab, output, whats-new) at eight widths (320px floor per #49 through 900px) plus landscape, and guards desktop regressions (sticky table header, scroll-to-close). Both suites use structural assertions where possible, but `test:filter` pins some data counts that shift when labs are added — if it fails on counts after a data commit, update the expected numbers, don't suppress the test.

**YAML changes are live without restart.** In dev mode, the data loader clears its cache on every page render, so editing YAML files and refreshing the browser shows changes immediately. No need to restart the dev server for data changes. Restarts are only needed for `.astro` template or `.ts` code changes (Vite handles those via HMR automatically).

## Deployment

Hosted on **Cloudflare Pages** (project: `labindex`, domain: `labindex.ai`)

**Recipe for ship-content-changes** (build must happen *after* commit so the `/whats-new` page sees the new commit in `git log`):

```
npm run validate
npm run test:changelog               # fails if any changed field would render as "{…}" on /whats-new
git add -A && git commit -m "..."
git push origin <branch>:main
npm run build                        # build AFTER commit
npx wrangler pages deploy dist --project-name labindex --branch main
```

**Why the order matters.** `src/data/changelog.ts` shells out to `git log` at build time to populate the `/whats-new` page. If you build *before* committing, the new commit is invisible to the build and the deployed `/whats-new` page misses the latest day. The site looks live and current on the home page but the change feed lies — a silent failure mode.

- First-time setup: `npx wrangler login` then `npx wrangler pages project create labindex --production-branch main`
- Static output only — do NOT add `@astrojs/cloudflare` adapter (that's for SSR)
- Always pass `--branch main` to the deploy so the production alias (labindex.ai) is updated, not just a preview alias.

**Troubleshooting `Invalid access token [code: 9109]`.** Auth normally comes from a `CLOUDFLARE_API_TOKEN` exported in the shell profile, and the env var **takes precedence over `wrangler login` OAuth credentials** — so re-running `wrangler login` does not help while a stale token is exported. Diagnose the token directly:

```bash
curl -s -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  https://api.cloudflare.com/client/v4/user/tokens/verify
```

If that returns `Invalid API Token`, the token was rotated/revoked — mint a new one at https://dash.cloudflare.com/profile/api-tokens (needs Cloudflare Pages:Edit) and update the export. This has happened more than once.

## Data Structure

```
data/
  labs/*.yaml           # Lab profiles (57 labs) with people, news, descriptions
  outputs/{lab}/*.yaml  # Research outputs (~870 files, one dir per lab slug)
  metrics.json          # Impact metrics cache (auto-generated)
src/
  schema.ts             # Zod schemas for Lab, Output, and type-specific details
  data/loader.ts        # Data loading, caching, people/news/timeline functions
  lib/search.ts         # Pure site-search index builder & tiered relevance scorer
  pages/
    index.astro         # Home page (sortable lab table)
    timeline.astro      # Timeline (outputs + news, filterable, keyboard nav)
    labs/[slug].astro    # Lab profiles
    outputs/[lab]/[slug].astro  # Output pages with type-specific components
    people/[slug].astro  # Person pages (auto-generated from lab people data)
    search-data.json.ts  # Global search index (shared with SearchDropdown, names.ts, site-names.ts)
  components/
    ModelDetails.astro   # Model specs grid, benchmark scores, variants table
    PaperDetails.astro   # Venue, citations, author→people page linking
    EvalDetails.astro    # Benchmark info, top scores table, composite index badges
    DatasetDetails.astro # Size, format, license, languages
    LibraryDetails.astro # Stars, language, framework, pip package
    TypeBadge.astro      # Colored type badge (model/paper/eval/etc.)
    Layout.astro         # Shared page wrapper with nav and search
public/
  logos/{slug}.png       # Lab logos (named after lab slug, 200x200)
```

## Schema Rules

Schemas are defined in `src/schema.ts`. Always validate after editing YAML: `npm run validate`.

### Lab Schema
- **Required:** name, slug, region
- **Slug:** lowercase alphanumeric with hyphens (e.g., `deepseek`, `lg-ai-research`)
- **Region:** `china`, `korea`, etc.
- **Founded:** `YYYY` or `YYYY-MM` format
- **Type:** `public`, `private`, `nonprofit`, `academic` (the enum in `src/schema.ts`; subsidiaries take the parent's type — SB Intuitions and LG AI Research are `public`)
- **Valuation date:** `YYYY-MM` format
- **News dates:** `YYYY-MM-DD` format
- **News URLs:** can be absolute URLs or relative paths (e.g., `/articles/...`)
- **Key fields:** url, wikipedia, huggingface, github, artificialanalysis, openrouter, description (HTML in YAML `>` blocks), people, news, tags
- **People fields:** name (required), slug (optional, auto-derived from name), url, urls (labeled links array), role, formerly, description (optional HTML bio for person page)
- **People slugs:** auto-derived from name ("Daya Guo" → `daya-guo`). Set explicitly only for disambiguation (e.g., two "Wei Zhang"s).
- **Cross-lab people:** Same person in multiple labs is merged by slug on the person page. Use same name spelling across labs.

### Person Pages
- Generated automatically from `people` arrays across all lab YAML files
- URL: `/people/[slug]` (flat namespace, not nested under labs)
- Cross-lab merging: entries with matching slugs are combined into one page showing all affiliations
- Related outputs: auto-linked by searching output descriptions for the person's name
- News mentions: auto-linked by searching news titles for the person's name

### Priority News Sources

When searching for news about labs, prioritize these sources in order. Tier 1 sources should be checked for every lab; lower tiers are region- or topic-specific.

**Tier 1 — Check weekly (highest signal):**
- **Lab's own blog/newsroom** — always first and most authoritative for model launches and papers
- **Bloomberg** — funding rounds, valuations, strategic pivots, China AI corporate moves
- **TechCrunch** — startup fundraising and product launches
- **CNBC** — major corporate AI milestones (earnings, infrastructure)
- **The Information** — paywalled exclusives on internal strategy, unreported fundraising, team departures

**Tier 2 — Check biweekly (strong regional/specialist signal):**
- **ChinaTalk** — deep analytical pieces on Chinese labs
- **SCMP (South China Morning Post)** — broadest English-language Chinese tech/AI coverage
- **VentureBeat** — enterprise AI launches and open-weight model coverage
- **Caixin** — Chinese business/tech investigative journalism (English edition)
- **LatePost (晚点)** — Chinese-language investigative tech; frequently breaks stories about lab internals
- **Reuters** — global corporate AI news, IP/trade disputes, regulation
- **36Kr (36氪)** — premier Chinese startup news; breaks funding rounds before Bloomberg
- **QbitAI (量子位)** — leading Chinese-language AI news aggregator at [qbitai.com](https://www.qbitai.com/); dense daily coverage of model releases, funding, and papers across Chinese labs. Aggregator rather than primary source, so cross-check claims with the upstream announcement before citing. Translate to English via the `src/pages/articles/` pattern when adding as a news entry.

**Tier 3 — Check when relevant (region/event-triggered):**
- **Nikkei Asia** — best for Japan/Korea lab coverage (PFN, NII, SB Intuitions, Naver)
- **Korea Times** — Korean lab news (Kakao, Naver, SKT, LG, Upstage)
- **GeekWire** — Pacific Northwest focus (AI2, Amazon)
- **Calcalist** — Israeli tech (AI21 Labs)
- **Pandaily** — China AI in English
- **Wired / Ars Technica / The Verge** — longer-form AI analysis and major launch coverage
- **Latent Space / Interconnects** — AI community deep-dives, technical context behind model launches

### Output Schema
- **Required:** name, slug, lab, date, sources (min 1)
- **Slug:** lowercase alphanumeric with hyphens, dots, underscores
- **Date:** `YYYY-MM-DD` format
- **Type:** `model`, `paper`, `blog`, `library`, `dataset`, `eval`, `announcement`
- **Sources:** array of `{label, url}` objects
- **Grouped outputs:** use `outputs` array instead of `type` for model families with sub-entries (e.g., model + paper for same release)

### Type-Specific Structured Fields

Each output type has dedicated structured fields rendered by a type-specific component. All fields are optional — populate what's available.

**Model details** (`model:`):
- Core: `architecture` (dense/moe), `parameters`, `active_parameters`, `context_window`, `training_tokens`, `intelligence_index`, `base_model`, `variants[]`
- MoE: `num_experts`, `top_k`
- Training: `training_hardware`, `training_cost`, `training_time`, `optimizer`
- Meta: `license`
- Performance: `benchmark_scores[]` — array of `{benchmark, score, mode}` for structured display

**Paper details** (`paper:`):
- Core: `arxiv`, `venue`
- Enhanced: `authors[]` (names auto-linked to person pages), `code_url`, `pdf_url`, `huggingface_url`

**Block/type convention:** companion `paper:`/`library:`/`dataset:` blocks on a `type: model` unit are the established pattern (a model release with its paper). The reverse — a `model:` block on a non-model unit — is schema leakage: the entry invisibly escapes every model facet on the timeline. `npm run validate` warns on it; fix by flipping the type (a release that ships weights is a model) or splitting into a grouped output.

**Scale strings must stay machine-parseable.** `parameters`, `active_parameters`, and `training_tokens` feed sortable numeric attributes on the timeline via `src/lib/scale.ts` (accepted: `"671B"`, `"1.5T"`, `"350M"`, with optional `~`/`+`). `npm run validate` warns on values that don't parse — don't put prose in these fields (it belongs in the description).

**Eval details** (`eval:`):
- Scale: `num_tasks`, `num_questions`, `domains[]`
- Method: `scoring_method`, `human_baseline`, `random_baseline`
- Status: `saturation`, `used_in[]` (composite indices), `leaderboard_url`
- Results: `top_scores[]` — array of `{model, score, date}`

**Dataset details** (`dataset:`):
- Core: `github`, `url`, `huggingface_url`
- Enhanced: `size`, `format`, `languages[]`, `license`

**Library details** (`library:`):
- Core: `github` (required)
- Enhanced: `language`, `framework`, `license`, `pip_package`

**Eval type guidance:** Use `eval` for benchmarks used in major composite indices ([AA Intelligence Index](https://artificialanalysis.ai/methodology/intelligence-benchmarking), [Epoch ECI](https://epoch.ai/benchmarks/eci)) or that most labs report scores on. Do not add narrow/niche benchmarks.

### Timeline Type-Scoped Filters, Columns & Sorts

The timeline's metric columns, filters, and sorts all follow the Type filter. Narrowing Type to one output type swaps the table to that type's column set (`COLSETS` in `timeline.astro`: general → Stars/Downloads/Citations; model → Params/Active/Tokens/Context/Intel/Open; paper → Citations/Stars; eval → Questions/Tasks/Citations; library/dataset → their adoption metrics) and reveals that type's filter dimensions (`visibleWhen` on `FilterDimension`, generic in `src/lib/filters/`). Conventions that keep this honest:

- **Containment semantics.** Row attributes answer "does this release *contain* a model with X": `data-arch` is the union across all model units in the file; numeric attrs are the file-wide max across units, variants, and `parameters_estimated` (`getModelFacets`/`getEvalFacets` in `src/data/loader.ts`). Cells mark derived values: `~` = third-party estimate, `(max)` = largest family variant — so a displayed number that matches no top-level field is self-explaining (the top-level-anchoring rule is about *displayed* values; filtering deliberately uses containment).
- **Suspend, don't destroy.** When the Type filter widens, scoped filter state is suspended — excluded from matching, chips, and the URL, but restored when the scope returns. A bare `?arch=moe` URL never filters invisibly; it activates if Type is later narrowed to model. Implemented as pure state normalization (`effectiveState` in `src/lib/filters/state.ts`), never via event listeners. Sorts follow the same scope: a sort whose column isn't in the active set reverts to date.
- **All metric columns are server-rendered** (cells filled, headers sortable `<th>`s); the page script only toggles `table[data-colset]`. The colset show/hide CSS is *generated in the frontmatter from the same `COLSETS`/`COLUMNS` source as the markup* and injected as an inline `<style>` — don't hand-edit parallel selector lists. Header clicks are the desktop sort affordance (second click = ascending); the sort `<select>` is the ≤768px touch alternative and rebuilds its options per colset; the `s` key cycles date + the active set.
- **Trim tiers are measured, not estimated.** The 6-column model set's min-content is a measured 884px — a banded 769–900px tier hides Tokens/Context/Open (except the actively-sorted one); the model colset also applies the 1080px rigid-column relaxations at all widths (measured overflow band 1081–1240px otherwise). Re-measure with the Playwright sweep when adding a column.
- **Intelligence facet is AA v4-only.** `data-intel` carries only `intelligence_index` values whose version starts with `AA v4` — unversioned pre-recalibration scores are not comparable and are excluded (they're the re-verification work-list).
- **Sort select labels stay short.** The view bar has zero slack at 360px; a wide `<select>` clips the view-toggle buttons inside `overflow: hidden`, invisible to scrollWidth checks (guarded by a `test:mobile` clip assertion).
- **Page scripts pull initial filter state** via `filterBarEl.__filterBarApi.getState()` after attaching their `filters:changed` listener — module fetch order can delay a page script past the FilterBar's deferred initial dispatch; the handshake covers both orders.

### Artificial Analysis Intelligence Index

The `intelligence_index` field records a model's score on Artificial Analysis's composite Intelligence Index. **Always also set the sibling `intelligence_index_version` field** so future sweeps can spot stale values.

```yaml
model:
  intelligence_index: 44
  intelligence_index_version: "AA v5.0"   # current AA Intelligence Index version (v5.0, 27 Oct 2026)
```

**Whenever you set `intelligence_index`, also add the matching AA model page to `sources`.** This is the canonical link to the AA-scored variant and the only handle the `fetch-aa-openness` script uses to map our outputs to AA's slugs — without it, the AAOI backfill silently skips the entry. Format:

```yaml
sources:
  - label: Artificial Analysis
    url: https://artificialanalysis.ai/models/<aa-slug>
```

Use the slug that AA's URL actually serves. AA's slug often differs from ours: labindex `hy3` → AA `hy3`; labindex `ministral-3` → AA `ministral-3-3b`; labindex `jamba` → AA `jamba-1-7-large`. HEAD the URL before committing.

**Pick the right score within a single model's family.** Many models have multiple AA entries representing modes (base, reasoning, adaptive, max effort). Use the **highest mode score**, link the AA source to that mode's page:

- `claude-opus-4-6` (46) vs `claude-opus-4-6-adaptive` (53) — use 53
- `deepseek-v3-2` (32) vs `deepseek-v3-2-reasoning` (42) — use 42

The leading mode can change between recalibrations and AA adds mode pages after we file, so `npm run fetch-aa-intelligence -- --audit-modes` (sweep step 10) re-checks every anchor against its same-checkpoint siblings; re-anchor hits with the recipe there.

**Pick the right model when an entry covers a family.** When a YAML file represents a multi-model family (e.g., `o3.yaml` containing o3-mini, o3, o4-mini, o3-pro), the top-level `intelligence_index` should match the model named by the file slug and the AA URL in `sources` — not blindly the highest variant. Higher variants belong in the description and the `variants` list. Otherwise users cross-checking against AA see a number that doesn't match the linked page (a real source of confusion).

Rule of thumb: the top-level number, the file slug, and the primary AA URL should always describe the same thing.

**Scores rank by version tier, never across scales.** `aaiiTier` in `src/data/loader.ts` puts "AA v5…" scores in tier 2 and "AA v4…" (including "AA v4.0 (delisted …)") in tier 1; pre-v4 tags are excluded. The home Intelligence and Intel (open) columns, the timeline Intel facet/column, and their sorts all compare (tier, score): a lab's best v5 score beats any v4 score it has, a lab with no v5 score falls back to its best v4 score with a small "v4" marker (home) or "(v4)" suffix (timeline), and every v4 fallback sorts below every v5 score. Model pages print "on v4.3.2" beside a legacy score. At the next major version, move `AAII_CURRENT_PREFIX`/`AAII_LEGACY_PREFIX` forward and update the marker text and hints in `index.astro`/`timeline.astro`. Range filters still compare raw numbers across tiers — acceptable while the fallback is visibly marked.

**Promote a sibling checkpoint scored on a newer index version than its file's anchor.** The anchoring rule keeps a file's top-level score on the model the file names, and `getTopIntelligence` reads only top-level blocks, so a newer-version score that lives in a variant note is invisible to the home table. Under tier ranking that is not cosmetic: at v5.0's launch Alibaba (40, v4) and Ant Group (41, v4) sorted below Nvidia (14, v5) while AA had already published v5 scores for Qwen3.8-Max-0902 (34), Qwen3.8-27B (20) and Ling-3.1-flash-1019 (29), all in variant notes. So when AA scores a **distinct checkpoint** (a dated snapshot, an API build, a later weights drop, a smaller or larger sibling) on the current version and the file's anchor is not, give that checkpoint its own file: its AA page first in `sources`, its own `intelligence_index` with history, `base_model` pointing at the parent when it is a post-training update of it (same lab, so it still counts on the home table; never set `pretrained_from_scratch: false` for this), and the per-checkpoint AAOI if AA has one. Then cut the parent's variant note to a one-line pointer and link the new file from the parent's prose. Mode siblings (…-high, …-non-reasoning) are the same checkpoint and go through the mode audit instead; product tiers of one checkpoint (Muse Wonder vs Muse Wonder Full) stay as variants. The sync prints a **Promotion candidates** list (`findPromotionCandidates` in `scripts/aa-promotion.ts`: a non-anchor AA URL in the file, scored on the current version, not a mode of the anchor, not already another file's anchor); work it after every sync during a rollout. Not every hit needs acting on — GPT-6 Luna (28, in `gpt-6-sol.yaml`) stays flagged because the lab's row is already Astra's 57 — but say why when you leave one.

**The home Intelligence column only counts models the lab pretrained from scratch.** A lab's slot on the home table (`getTopIntelligence`) skips any model block whose `base_model` resolves to another lab's output (Llama-Nemotron ← Llama 3.1, Nex-N2 ← Qwen3.5) or with `pretrained_from_scratch: false` — the score mostly reflects the upstream lab's pretraining. Same-lab derivation (Kimi K2.5 ← Kimi K2, Trinity Large Thinking ← Trinity Large) still counts. Use `pretrained_from_scratch: false` only when a cross-lab base can't be expressed via `base_model`: the base is untracked (Solar Pro 2 ← Phi-3-medium), undisclosed/multiple (Agnes 2.5 Pro), or the same-lab base is itself externally derived (the check is single-hop). When adding an AAII score to a fine-tune/upscale of an external base, record the provenance — otherwise it wrongly ranks the lab. The score itself stays: model pages and the timeline Intelligence facet still show it.

**The version trap.** AA periodically recalibrates the composite. Each version change can drop scores 10+ points as evals are swapped/updated. AA v4.0 (composite of GDPval-AA, τ²-Bench Telecom, Terminal-Bench Hard, SciCode, AA-LCR, AA-Omniscience, IFBench, Humanity's Last Exam, GPQA Diamond, CritPt) shipped late 2025 and silently invalidated many older scores — Granite 4.0 H-Small went 23 → 11 across that migration. **v4.1 (June 2026)** updated GDPval-AA→V2, τ²-Banking→τ³-Banking, and Terminal-Bench Hard→v2.1, recalibrating everything downward again (e.g. Kimi-K2.6 54 → 43, Grok-4.20 49 → 37). **v4.2 (September 4 2026)** was an interim step toward v5: it added AA-Briefcase (private agentic knowledge-work tasks, 15%) and Surge's GDP.pdf (long-PDF document reasoning, 10%), dropped the saturated GPQA Diamond, doubled the held-out share of the index to 40%, and re-anchored the GDPval-AA/Briefcase Elo scales and AA-LCR v1.1 grading. Every one of our 183 tracked scores moved down again, typically 7–10 points (GPT-5.6 Sol 61 → 51, GLM-5.3 60 → 49, Grok 4.6 61 → 51, K2 Horizon 47 → 38). **v4.3 (current, September 7 2026; [changelog](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v4-3))** swapped Terminal-Bench 2.1 → **Terminal-Bench 4.0** (66 tasks × 3 repeats) and τ³-Banking → **AutomationBench-AA** (Zapier collaboration; private 657-task split across six business domains, partial credit per completed objective, zero for any guardrail violation), lifting the private share to 45%. Weights: AA-Briefcase 15, GDPval-AA v2 10, AutomationBench-AA 5, Terminal-Bench 4.0 10, SciCode 10, AA-Omniscience 15 (accuracy 10 + non-hallucination 5), GDP.pdf 10, AA-LCR v1.1 5, HLE 10, CritPt 10. The shift was two-directional this time: the top fell 2–8 points (Claude Fable 5.1 57 → 53, GPT-6 Astra 55 → 53, Claude Sonnet 5 45 → 38, Gemini 3.5 Flash 42 → 33) while the **floor rose** — models that read 1–4 on v4.2 now read 5–9 (GPT-4 1 → 7, Mixtral 8x7B 1 → 5; the leaderboard floor is 4.83) — so "scores 1 on AA" prose and "well above the median" claims both went stale, not just the headline numbers. All 188 tracked score blocks (186 files) carried v4.3 as of 2026-09-08, 187 of them with a v4.2 history entry (MiniCPM5-2B was filed at v4.3 on Sep 8). **Point releases v4.3.1 and v4.3.2 (September 2026; only the [methodology page's version history](https://artificialanalysis.ai/methodology/intelligence-benchmarking) records them, there is no article)** changed graders, not evals: v4.3.1 refreshed the AA-Briefcase and GDPval-AA pairwise judge panels to Claude Opus 5, GPT-5.6 Sol, and Gemini 3.8 Flash (rubric panels unchanged); v4.3.2 moved GDPval-AA to v2.1, with the Elo scale anchored to DeepSeek V4.1 Flash (max) at 1600 and ratings fitted with a Crowd-BT model, and refitted each AA-Briefcase v1.1 pairwise scope with Crowd-BT (anchor unchanged at GPT-5.5 medium = 1000). The 2026-09-23 sync re-tagged all **198 score blocks (196 files) to "AA v4.3.2"** with **no rounded score moving** and no history appended (same major.minor, same score); note that the leaderboard RSC payload still labels itself "v4.3" while the methodology and model pages say v4.3.2, so read the version from the methodology page, not the payload. **v5.0 (current, 27 October 2026; [article](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5))** is the first new major version since v4.0: nine evals in four equal 25% categories — Knowledge Work (AA-Briefcase 15, AutomationBench-AA 5, GDP.pdf 5), Coding (**FrontierCode 2.0** 15 — Cognition's private merge-graded repo tasks — and Terminal-Bench 4.0 10), Science (**Terminal-Bench-Science 0.1** 15, **CritPt v2 private 40-question hard subset** 10), General (AA-Omniscience v1.1 15, **HLE-Diamond** 10). **Removed: GDPval-AA v2.1, SciCode, AA-LCR v1.1, and HLE** (replaced by HLE-Diamond); 60% of the weight is now private or held-out. The move is two-directional again but much larger below the frontier: Claude Opus 5.5 stays 58, GPT-6 Astra *rises* 53 → 57 and GPT-6.1 Sol 52 → 55, while open-weights and mid-tier models fall 10–15 (DeepSeek V4 Pro 36 → 23, K2 Horizon 31 → 18, MiMo-V2.6-Pro 46 → 30, GLM-5.3 45 → 32); AA puts the open-weights gap at 12 points, up from 3. **AA rolled v5 out progressively**: at launch the leaderboard payload listed 272 models but scored only 76 (`"intelligenceIndex":null` on the rest), so the 2026-10-28 sync moved 29 of our 216 score blocks to "AA v5.0" (28 rescored, Opus 5.5 re-tagged with a history entry) and left ~185 on "AA v4.3.2" until AA re-runs them. Those are not stale data — they are the latest reading AA has — but they are on a different scale, which is why the site ranks by version tier (below). **Re-run `npm run fetch-aa-intelligence` every few days until the rollout finishes**; each run picks up whatever AA has rescored, and the scanner/old-value-grep pass applies to each batch. When AA rescores a file's anchored slug's *sibling* but not the anchor, follow the promotion rule below (the 2026-10-28 promotions: DeepSeek-V4.1-Flash-1017, Qwen3.8-Max-0902, Qwen3.8-27B, Ling-3.1-flash-1019). Treat any score tagged below the current version as needing re-verification; refresh the whole set with `npm run fetch-aa-intelligence` (bump its `AAII_VERSION` constant, and `CURRENT_VERSION` in `scripts/scan-aaii-mentions.ts`, first).

**Score history.** Every model block carries `intelligence_index_history` — superseded readings, newest first, each `{score, version, until}` where `until` is the date we observed the replacement. `fetch-aa-intelligence` appends automatically whenever a synced score changes value, **and on every recalibration (a change in the index's major.minor version, e.g. v4.1.1 → v4.2 or v4.2 → v4.3) even when the rounded number happens to coincide** — the old reading was measured on a different eval mix, so it is a distinct observation worth keeping. A point release (v4.1 → v4.1.1) with the same score only re-tags. Grouped files with more than one `intelligence_index` block (`zai/glm-5.yaml`, `kuaishou/kat-coder.yaml`) are skipped by the script and must be updated by hand, unit by unit, with the same history convention. Never edit the trail by hand except to remove entries that were our own anchoring bugs rather than AA rescores (judgment call — the Ling-1T "10" stayed because it *is* what we displayed). Model pages show the most recent superseded reading ("was N") with the full trail in the hover title. Backfilled from git history 2026-08-03 (93 files, 119 entries).

**Prose mentions go stale — sweep them with `npm run scan-aaii-mentions`.** The sync only rewrites structured fields; scores quoted in `description`, `notes`, variant notes, and lab-file descriptions silently rot when AA rescores (2026-08-03 sweep found ~25 stale of 136 prose mentions). The scanner extracts every prose AAII mention and auto-classifies it against the file's structured scores, named tracked outputs, and the live leaderboard payload (variant/sibling slugs resolve by name); only the UNRESOLVED remainder needs a human, and each of those gets either a corrected number or an explicit era marker. Rules: news titles are historical records, never edited; release-era claims stay when explicitly version-tagged ("52 on AA's pre-recalibration v3.0") — the scanner recognizes those markers; variant-note scores anchor to AA's *per-variant* slugs, not the file's top-level anchor. Prefer NOT quoting scores in prose unless they carry the version tag.

**The scanner checks the file's own history first, but after any rescore ALSO run an independent old-value grep.** Since 2026-09-21 `scan-aaii-mentions` classifies a number that equals an old `intelligence_index_history` score as STALE (or CHECK when a live sibling reads it) *before* it consults the live leaderboard, so the coincidental-resolution blind spot no longer hides in-file staleness; a marker like "38 on v4.2" only counts for the number it sits next to (the window is cut at the neighbouring score, so "it scores 34 (38 on v4.2; …)" cannot launder the 34). What it still cannot see is a stale comparator quoted in another file, and AA also re-runs evals *within* a version (28 scores moved between 2026-09-17 and 09-21), so a sweep starts with the sync dry-run, not the scanner. The v4.1.1 sweep (2026-08-09) had ~a dozen such misses caught only by hand: Opus 5 "61"→63 (61 = current gpt-5-6-sol), qwen3.6-max "40"→41 (40 = qwen3-6-plus), Grok 4.5 "54"→56, GLM-5.2 "51"→53, Kimi K3 "57"→60 — plus sub-variant/comparator figures the scanner can't map to a slug at all (GPT-5.4-Mini "40"→41, gemma-4 E2B "9"→10, Nova Micro "5"→4). So after the sync, for every *rescored* file, grep its prose for the OLD score in an AA context, treating every hit as work-list alongside the scanner's UNRESOLVED set:

- **Strip decimals first** (`\d+\.\d+`→placeholder) so `v4.1` and benchmark figures like `80.6` don't shadow the integer, then match the old value as a standalone `\b<old>\b`.
- **Search a 2-line window** — in folded-scalar YAML the "AA Intelligence Index" label often sits on the *previous* physical line from the number (this is exactly how Grok 4.5's "54" hid from a single-line scan).
- **Exclude `intelligence_index_history` `- score:` lines**, or every legitimate trail entry false-positives (they hold the old value by design).
- **Re-verify sub-variant/comparator numbers by hand.** Mode/size slugs move too (`gpt-5-4-mini`, `claude-sonnet-4-6-adaptive`, `grok-4-fast-reasoning`, per-tier Nova/GPT-5.6 Terra/Luna values), and the scanner can't tie a bare "40" in prose to the right one — cross-check each against the leaderboard payload.

**Audit pattern.** When AA bumps to a new index version:

0. Confirm the new version on the methodology page (the payload doesn't label itself reliably), bump `AAII_VERSION` and `CURRENT_VERSION`, and expect a **rollout**: the sync prints "Version rollout: N of M listed models scored" when AA has re-run fewer than half the listed models. The size floor checks *listed* records (`checkAaPayload` in `scripts/aa-payload.ts`), so a rollout no longer trips the prune error; only rescored slugs sync, and the summary lists the rest as "Listed but not yet scored".
1. Run `npm run fetch-aa-intelligence` (or `-- --dry-run` first). It pulls every scored record in AA's models-leaderboard RSC payload (~270 since the 2026-10-24 prune; ~500 before) in one request, matches each output's AA URL slug, and rewrites `intelligence_index` + `intelligence_index_version` in place. It never *adds* scores — anchoring a new entry to the right variant/mode is a curation decision.
2. The script's "slug not on leaderboard" list is the manual work-list — **and since the 2026-10-24 prune it is mostly noise**: ~110 tracked files fell outside the payload in one day, and AA did not stop scoring 110 models that day. Absence from the payload is not delisting. Check `artificialanalysis.ai/models/<slug>` before treating any row as retired, and never bulk-apply the step 3 delisted tag from this list. Real work-list items are renamed slugs (AA renamed `glm-4-5` → `glm-4.5`), models retired from the index, or files whose AA URL is missing/an `/articles/` link. Resolve each, then re-run.
3. Models AA no longer scores keep their number with an explicit tag: `"pre-v4 (not in current AA index; unverifiable as of YYYY-MM-DD)"` for never-v4-verified scores (excluded from the timeline Intelligence facet), or `"AA v4.0 (delisted from AA leaderboard as of YYYY-MM-DD)"` for v4-verified scores AA later dropped (still v4-comparable, stays in the facet).
4. **Large score drops from the sync are usually anchoring bugs, not rescores.** When AA splits a model into mode/variant slugs, a URL pointing at the non-reasoning or small-variant page silently downgrades the score. Check the family's full slug list before accepting a big drop — the fix is usually correcting the URL to the highest-*mode* page (same model), while size *variants* stay in the variants list per the anchoring rule. `--audit-modes` does this check mechanically for the whole set (sweep step 10); run it right after the sync.

**AA-pickup discovery.** `npm run fetch-aa-intelligence -- --discover` reports tracked model outputs with no AA URL whose slug matches an unclaimed leaderboard slug — the work-list for scores AA added after we filed the model (standing sweep step 8). Anchoring each hit stays a curation decision.

**Useful URLs:**
- Per-model: `https://artificialanalysis.ai/models/<slug>`
- Provider: `https://artificialanalysis.ai/providers/<provider>`
- Leaderboard: `https://artificialanalysis.ai/leaderboards/models` — best for surveying many models at once

### Artificial Analysis Openness Index

The `openness_index` field records a model's score on [AA's Openness Index](https://artificialanalysis.ai/evaluations/artificial-analysis-openness-index), a composite of model availability (weights access + commercial license) and transparency (pre/post training data, methodology, code). Score is 0–100, always a multiple of 1/18 ≈ 5.56 — we store the value rounded to one decimal. Always set the sibling `openness_index_version` (currently `"AA Openness Index v1.0"`).

```yaml
model:
  openness_index: 44.4
  openness_index_version: "AA Openness Index v1.0"
```

**Per-checkpoint rule.** AA scores AAOI on individual checkpoints; the value here MUST come from the same AA model entry whose `intelligence_index` we recorded — *not* the family's max openness. E.g., if `intelligence_index` is the score for `qwen3-vl-32b-reasoning`, then `openness_index` is AAOI's number for `qwen3-vl-32b-reasoning` too (50), not the higher value some other Qwen3 variant has.

**Mode-sibling fill (same checkpoint, done by the script).** AA often files the openness record under one mode name (`glm-4-6`) while we anchor the other (`glm-4-6-reasoning`). Reasoning/non-reasoning/effort variants of one checkpoint are the same weights under the same license, so `fetch-aa-openness` groups AAOI records by checkpoint root (trailing mode tokens stripped — the `--audit-modes` logic) and, when the anchor has no record but its siblings agree, writes the sibling value tagged `"AA Openness Index v1.0 (mode sibling: <slug>)"`. A direct record for the anchor later overwrites the tag. The same pass **audits** anchors whose mode siblings carry a *different* AAOI and prints them as disagreements — that means AA treated them as distinct checkpoints or one slug is mis-rooted; resolve by hand, never by averaging.

**Family-inference fallback** for the version-drift backlog. The per-checkpoint rule is the strict ideal, but the AAOI rubric is fundamentally *lab-level* (weights access, commercial license, training-data disclosure, methodology disclosure, code license) — a new closed-frontier checkpoint from a lab whose openness profile hasn't moved gets the same AAOI as every other variant. When AA has scored ≥3 sibling checkpoints from a family at a **uniform** AAOI value, you may apply that value to an unscored sibling with two markers so the inference is audit-trail-visible:

```yaml
model:
  openness_index: 5.6
  openness_index_version: "AA Openness Index v1.0 (family inference)"  # ← parenthetical tags the inference
```

Plus one line in the description noting the inference, e.g.: *"Openness Index inferred from family profile — AA has scored N sibling Gemini checkpoints at uniform 5.6 as of YYYY-MM-DD; this checkpoint not yet directly scored."*

Eligible families (as of the last sweep): Anthropic (all 11.1), Amazon Nova (all 11.1), Google Gemini reasoning-tier (all 5.6), OpenAI closed-GPT reasoning-tier (all 5.6). Open-weight families (DeepSeek, Qwen3, Llama, Mistral, Gemma) routinely have AAOI spread across variants and are **NOT** eligible — those entries stay openness-unset until AA scores them directly.

When AA later scores the checkpoint, `fetch-aa-openness` will overwrite the inferred value with the directly-scored one and the version tag returns to the un-parenthetical form. Grep for `(family inference)` to find inferred values needing re-verification.

**Coverage gap.** AAOI v1.0 covers ~234 models; AAII covers 357+. Many of labindex's current-checkpoint entries (`claude-opus-4-7`, `gpt-5-5`, `gemini-3-1-pro-preview`, `nova-2-0-pro`) aren't in AAOI yet — AAOI tracks older snapshots. Leave `openness_index` unset in that case (or apply the family-inference fallback above when eligible); the home page Openness column falls back to the highest-AAII labindex model that *does* have an AAOI (see `getTopIntelligence` in `src/data/loader.ts`).

**Backfill workflow.** Run `npm run fetch-aa-openness` (or `npm run fetch-aa-openness -- --dry-run`). The script pulls AA's openness leaderboard via its React Server Component endpoint (314 records as of 2026-08), matches each labindex output's AA URL slug, and writes the score+version into the YAML. It also lists slugs that have an AA URL but no AAOI entry — those are the manual-attention cases. **Payload-shape trap (2026-08, again 2026-09):** the bulk openness records carry only `id` (uuid) + full variant `name` + `opennessIndex` — no `slug`. In Aug 2026 the script joined on the uuid against the Intelligence leaderboard payload; in Sep 2026 that payload dropped model ids entirely (its records now open with `{"slug":…,"shortName":…}`), so the join became **name-based**: the Intelligence page's secondary `{"slug","name"}` component carries the same full variant name ("DeepSeek V4 Pro 0813 (Reasoning, Max Effort)") and maps it to the slug. The script refuses to write if fewer than 300 name→slug pairs or 200 openness records parse. "Parsed 0 model→AAOI pairs", "Only N pairs parsed", or a sync that suddenly sees 1 record means a sentinel drifted again; fix the parser (all three AA scripts share the trap), never hand-enter AAOI values.

### Canonical Identifiers
When adding new outputs, prioritize collecting:
- **arXiv:** Paper IDs (e.g., `2412.19437`)
- **HuggingFace:** Model/Dataset IDs
- **GitHub:** `owner/repo`
- **Artificial Analysis:** Model page URLs (`/models/...`) — link to the highest-scoring variant
- **OpenRouter:** Model page URLs (`/provider/model`)

## Key Conventions

### Descriptions
- Lab descriptions use HTML in YAML `>` blocks (`<p>`, `<strong>`, `<a>`, `&mdash;`)
- Output descriptions can be plain text (single paragraph) or HTML (multiple paragraphs)
- Output descriptions render via `set:html`
- **Always link to people pages** when mentioning a researcher by name in descriptions. Check if we track them (search `data/labs/` for the name), and if so, link: `<a href="/people/yao-shunyu">Yao Shunyu</a>`. This connects outputs to people and improves navigation.

### Model Parameters
- Use structured `model.parameters` and `model.active_parameters` fields (e.g., `671B`, `37B`, `1T`)
- The home page derives "Scale" and "Intelligence" columns from these structured fields
- Always include `architecture: dense` or `architecture: moe` when known

#### Estimated parameters (third-party, non-vendor-disclosed)

Some closed proprietary models have parameter-count estimates from third-party methodologies (currently the IKP paper, [arXiv:2604.24827](https://arxiv.org/abs/2604.24827), which back-calibrates from factual recall on 89 open-weight models). **Never overwrite vendor-disclosed `parameters` with these estimates.** Use the separate `parameters_estimated` field with structured provenance:

```yaml
model:
  parameters_estimated:
    value: "9.7T"
    source: https://arxiv.org/abs/2604.24827
    source_label: "IKP factual-capacity estimate (Li 2026)"
    method: ikp-factual-capacity
    posted: "2026-04-27"
    notes: "90% PI [3.2T–28.7T]"
```

The home page Scale column shows `max(parameters, parameters_estimated.value)` with a small `~` marker when the estimate wins. The schema is in `src/schema.ts` (`ParametersEstimatedSchema`). The same shape generalises to any future "third-party estimate of a thing the vendor didn't disclose" — keep the authoritative field clean and put estimates in a sibling field with the source recorded.

### Valuations

- **What the field records.** `valuation` is the owner's size, not the lab's: `market-cap` for listed parents (LG AI Research → LG Corp, Skywork → Kunlun Tech, SB Intuitions → SoftBank Corp, China Mobile), `private` for the **last realized, priced primary round's post-money** (Anthropic's Series H, OpenAI's March 2026 round), `revenue` only where neither exists (Huawei: the FY figure in Huawei's own USD conversion). For private labs `date` is the month of that mark, not the sweep month; market caps carry the refresh month.
- **In-talks, secondary, tender, and IPO-target marks are news, not values.** Moonshot's "$50B" (Caixin, Sep 2026) is the pre-money of an open G-round, so the field stays at the $35B July close; Cohere's $20B Series E, Thinking Machines' $40B, DeepSeek's ~$74B, and Xiaohongshu's >$70B IPO target likewise. Anthropic's $1.2T secondary and OpenAI's tender at the round price are filed as news. Standing exceptions: Xiaohongshu has never had a primary round, so its mark is a secondary ($31B); Ant Group's last primary is the 2018 Series C, so its mark is the July 2023 company buyback (¥567.1B ≈ $79B — the $100B it carried until 2026-10 had no source).
- **Undisclosed stays blank.** PFN (undisclosed down-round), Motif (priced Series B, post-money not disclosed), Sapiens AI ("tens of millions"). Where a prior curator recorded an aggregator estimate, keep it but date it to the round it estimates (Arcee $240M → 2024-07).
- **Public refresh recipe** (whole table in one commit, all dated the refresh month): companiesmarketcap.com `/{slug}/marketcap/` for most names (slugs to remember: `alphabet-google`, `meta-platforms`, `meituan-dianping`, `kuaishou-technology`, `lg-corp`, `sk-telecom`, `kunlun-tech`, `softbank-corp` (not `softbank`, which is SoftBank Group, 9984.T; the 2026-09 $78B fits Corp, not Group), `china-mobile`, `z-ai`; MiniMax has no page — compute it). For HKEX listings it under-counts multi-class shares (Meituan: 5.59B class B vs 6.17B total) and Z.ai's share count, so compute price × shares from stockanalysis.com `/quote/hkg/{code}/statistics/` (behind a Cloudflare challenge for curl since 2026-10; WebFetch gets through and reads total shares across classes) (its displayed cap is at the previous close) with the current price from `query1.finance.yahoo.com/v8/finance/chart/{code}.HK`. Round: T to two decimals, ≥$10B to an integer, <$10B to one decimal.
- **Reconcile prose.** Descriptions quote valuations — grep the old amount and "market cap" / "valued at" phrases in every edited file (Meituan's "exceeding $100B" survived two refreshes). File the round as a `news` entry when it is new.
- **Sweep log:** 2026-06-23 (d1d3006, 27 labs); 2026-09-15 (26 market caps refreshed; Poolside, Upstage, Cohere, Skywork, Huawei, StepFun, OpenAI, Arcee re-marked; Z.ai −69% and MiniMax −52% since June). 2026-10-27 (28 market caps refreshed; Ant re-marked $100B → $79B, the 2023 buyback; AI21 blanked — its May 2025 Series D has no disclosed valuation; Moonshot ~$50B and DeepSeek ~¥100B-on-¥500B-pre closes filed as news, held at $35B / $56B because neither post-money is disclosed or company-confirmed). 2026-11-28 (30 market caps refreshed — including Anthropic NASDAQ: ANT $1.23T trading cap and SpaceXAI NASDAQ: SPCX $1.81T; DeepSeek updated $56B → $86B after Nov 18–19 corporate registry close of the ~¥100B Tencent/CATL round and Bloomberg Billionaires Index implied post-money; AI21 restored to $1.4B / 2023-11 after Calcalist confirmed its May 2025 Series D never closed; OpenAI $11B initial close at $1.25T, Cohere Series E initial close, ByteDance $6B buyback at $400B, and Nvidia/Inception >$500M talks held as news).

### Logos
- Store in `public/logos/{slug}.png` at 200x200 pixels
- Use ImageMagick `convert` to resize if needed

### People
- Include Google Scholar, OpenReview, and personal website URLs when available
- Note departures with role updates (e.g., "Former Core Researcher (departed early 2026)")

### News
- Include source name and date
- For Chinese-language articles, create an English summary as a rendered Astro page under `src/pages/articles/` and link to it

## Code Standards

- **TypeScript** for all scripts and components
- **Zod** schemas for data validation
- Maintain consistency with existing component patterns in `src/components/`
- Home page table columns are sortable — new data fields should include `data-*` attributes and sort logic in the `<script>` block of `src/pages/index.astro`, AND must be assigned to a responsive trim tier (see below) — the width budgets are measured and tight, so an untiered new column reintroduces horizontal scroll on phones. Re-run `npm run test:mobile` after adding one.

## Responsive & Mobile UI Conventions

Established in the issue #17 mobile overhaul. The deeper rationale and the traps that motivated each rule are in [DESIGN_NOTES.md](./DESIGN_NOTES.md).

- **600px is the site-wide phone breakpoint.** It matches `isMobile()` in `src/lib/filters/position.ts` and the FilterBar bottom-sheet media query. Write new phone-tier media queries at 600px; do not introduce nearby breakpoints (640px was explicitly rejected). The home table additionally trims columns at 1176/880/720px (drops the rank column inside the 600px phone tier, and tightens padding/name-cap/logo in a 360px narrow-phone tier so the 320px floor fits — #49); the timeline hides metric columns at 768px. Home-table boundaries are measured, not estimated — sort-arrow space is reserved only on the actively-sorted header and lab names ellipsize past 200px (2026-07 remeasure after data growth broke the old 1104 boundary); re-sweep with Playwright when either changes.
- **Tables stay tables; responsiveness is CSS-only.** All table interactivity (sorting, filtering, rank renumbering, selection) reads row `data-*` attributes — never visible cell content. That invariant is what makes `display: none` column tiers and the stacked timeline rows safe. Don't break it.
- **Never wrap a sticky-header table in `overflow-x: auto`.** Any non-visible overflow ancestor becomes the sticky element's scroll container and the header silently stops pinning at every width, including desktop. Guarded by a `test:mobile` desktop check. (Non-sticky inner tables, e.g. variants/benchmarks, do use scroll wrappers.)
- **Every keyboard shortcut's function must be reachable on touch** — by native tap where that suffices (row taps cover j/k/o/Enter; nav links cover the g-chords), by visible UI where the shortcut's surface disappears on phones (the timeline sort `<select>` covers `s` since the metric headers are hidden — all sort entry points sync through `sortRows()`, keep it the single sync point; the back-to-top button covers `gg`). Keyboard-only *chrome* (kbd badges, shortcut legends, the `?` hint) gets the global `.kbd-only` class, hidden on touch via `global.css`.
- **Text inputs get `font-size: 16px` under `@media (pointer: coarse)`.** iOS Safari auto-zooms on focusing any input below 16px, keyed on computed font-size — width-based queries miss landscape phones.
- **No autofocus on mobile panel-open.** Focusing an input pops the soft keyboard over the bottom sheet (and triggers the iOS zoom). Gate focus calls behind `!isMobile()` — see the existing pattern in `src/lib/filters/runtime.ts`.
- **Bottom sheets**: `max-height: 80dvh` (with `vh` fallback), `padding-bottom: max(env(safe-area-inset-bottom), …)` — `env()` only works because `viewport-fit=cover` is set in `Layout.astro`'s viewport meta. Body scroll-lock uses the `fb-sheet-open` class whose `overflow: hidden` lives *inside* the ≤600px media query, so desktop scroll-to-close keeps working.
- **Long unbroken tokens need `overflow-wrap: anywhere`; multi-item rows need `flex-wrap`.** Raw URLs, model/dataset IDs, and HF repo names set a container's min-content width and reintroduce phone overflow. Any new component rendering prose, notes, or value strings gets `overflow-wrap: anywhere` on those containers; title/header/link rows holding multiple items get `flex-wrap: wrap`.
- **Small controls get enlarged hit areas inside `@media (pointer: coarse)`** (see `.chip-x` in `FilterBar.astro`, the nav search button in `Layout.astro`). Caveat: a control at the container's right edge must not gain right padding that paints past the viewport.
- **Global key handlers must check `e.target`.** A document- or panel-level keydown handler that runs single-letter shortcuts without excluding input targets makes those letters untypeable (the filter typeahead once swallowed `a`/`n`/`i` — "anthropic" couldn't be typed).
- **Measure, don't estimate.** When planning layout changes, compute real widths in headless Chromium (Playwright is a devDependency) instead of arithmetic from the CSS — estimated column budgets were wrong twice during the mobile overhaul. `tests/mobile-smoke.mjs` shows the measurement pattern.

## Site Search Conventions

Global search (`/` or navbar search icon) uses a pure client-side scorer over `/search-data.json`. See [DESIGN_NOTES.md → Site Search & Ranking](./DESIGN_NOTES.md#site-search--ranking) for the full design rationale.

- **Keep ranking logic in `src/lib/search.ts`.** `SearchDropdown.astro` is a thin UI wrapper around `prepareSearchIndex()` and `searchItems()`. Never inline ad-hoc filtering/sorting in the component, and always HTML-escape rendered fields.
- **Keep `/search-data.json` lean.** It is shared by `SearchDropdown.astro`, `src/lib/ui/names.ts`, and the Cloudflare Worker `src/lib/server/site-names.ts`. Only emit compact metadata (`tags`, `flagship`, lab `formerly`; omit empty `arxiv`/`role`) — never include full `description` HTML. Guarded by the payload budget in `tests/search-unit.ts`.
- **Keep `ACRONYM_EXPANSIONS` tight.** Only add direct domain equivalents (e.g., `rsi` ↔ `recursive self-improvement` / `self-improvement`, `opd` ↔ `on-policy distillation`). Do not map acronyms to broad umbrella tags (`cot → reasoning`, `vlm → multimodal`), which swamp exact results.
- **Metadata feeds search directly.** Output `tags` (e.g., `recursive-self-improvement`, `self-improvement`, `rl-scaling`, `on-policy-distillation`, `moe`, `vlm`, `hybrid-ssm`), `flagship: true`, and lab `formerly:` aliases (`xAI` → SpaceXAI, `Zhipu AI` → Z.ai) directly improve search recall and tie-breaking.
- **Verify search changes quantitatively.** Any change to `src/lib/search.ts` or `src/pages/search-data.json.ts` must pass `npm run test:search`, include a before/after top-5 diff audit across representative queries (acronyms, canonical labs, people, models/versions, multi-word cross-field, arXiv IDs), and be checked in Playwright at desktop + mobile widths.

## Skills

Detailed step-by-step instructions for common tasks are available as agent skills in `.agents/skills/`. These follow the [Agent Skills open standard](https://agentskills.io) and work with Claude Code (`/add-lab`), Gemini CLI, GitHub Copilot, and other tools.

| Skill | Path | When to use |
|-------|------|-------------|
| **add-lab** | [`.agents/skills/add-lab/SKILL.md`](.agents/skills/add-lab/SKILL.md) | Adding a new AI research lab with profile, logo, outputs, and README update |
| **add-output** | [`.agents/skills/add-output/SKILL.md`](.agents/skills/add-output/SKILL.md) | Adding a research output (model, paper, library, dataset) to an existing lab |
| **add-person** | [`.agents/skills/add-person/SKILL.md`](.agents/skills/add-person/SKILL.md) | Adding a researcher or leader to a lab's people section |
| **add-news** | [`.agents/skills/add-news/SKILL.md`](.agents/skills/add-news/SKILL.md) | Adding a news article to a lab's news section |
| **ui-change** | [`.agents/skills/ui-change/SKILL.md`](.agents/skills/ui-change/SKILL.md) | Changing layout, components, or styles — conventions, measurement-first planning, and the verification loop |
| **sweep-research** | [`.agents/skills/sweep-research/SKILL.md`](.agents/skills/sweep-research/SKILL.md) | Sweeping labs, teams, researchers, HuggingFace, evals, and harnesses for significant new or late-arriving artifacts |
| **sync-artificial-analysis** | [`.agents/skills/sync-artificial-analysis/SKILL.md`](.agents/skills/sync-artificial-analysis/SKILL.md) | Refreshing AAII/AAOI scores, versions, provenance, history, discovery candidates, and stale prose |

## Important Notes

- **NEVER push to GitHub or deploy to Cloudflare Pages without explicit user approval.** Always ask first — even if the user just asked you to "commit", that does not mean push. Wait for a clear "push", "deploy", or "push and deploy" instruction.
- When adding a new lab, also create its output directory, logo, and update README.md
- When splitting grouped outputs, preserve all existing data (sources, descriptions, model details)
- Verify builds pass (`npm run build`) before committing
