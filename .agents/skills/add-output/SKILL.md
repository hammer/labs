---
name: add-output
description: Add, update, correct, enrich, split, merge, deduplicate, or backfill a Lab Index research output. Use for models, papers, libraries, datasets, evaluations, technical reports, structured model fields, source attribution, derivative-model provenance, and late-arriving links or scores. Use sweep-research for broad discovery and sync-artificial-analysis for bulk AA maintenance.
---

# Add a New Research Output

## 1. Research

For broad lab, team-name, researcher, HuggingFace, evaluation, or harness discovery, use [sweep-research](../sweep-research/SKILL.md). This skill begins after a candidate is identified and covers verification, representation, filing, and updates.

### For Models with Technical Reports

If an arxiv paper exists, **read the HTML version** (`arxiv.org/html/{id}v1`) and extract:

**Architecture:**
- Dense or MoE (sparse)
- Total parameters and active parameters per token (MoE)
- Number of experts and top-k routing (MoE)
- Layer count, hidden dimension, attention heads, KV heads, vocabulary size
- Context window (input and output limits)

**Training:**
- Total training tokens and data composition (languages, code %, synthetic %)
- Hardware: chip type (H100, B200, Ascend 910B, etc.), cluster size
- Training cost in USD (if disclosed), training FLOPs (if disclosed)
- Optimizer, learning rate schedule, batch size, warmup steps
- Precision (FP8, bfloat16, mixed), framework (Megatron, TorchTitan, etc.)

**Novel contributions** — new techniques introduced by this model:
- Architecture: Multi-Latent Attention, Peri-LN Transformer, Sliding Window Attention
- Training: GRPO, SnapPO, sDPO, RLVR, cascade distillation
- Efficiency: Layer-Adaptive Expert Pruning, Multi-Token Prediction
- Data: curriculum training, synthetic data pipelines

**Prior innovations used** — established techniques the model builds on:
- Attention: GQA, MLA, FlashAttention, sparse attention (NSA/DSA)
- Architecture: MoE, model merging, state space models (Mamba), GatedDeltaNets, Hyper-Connections
- Training: WSD/midtraining, muP scaling, DUS, FIM
- RL: GRPO, DPO, RLHF, RLVR, process reward models
- Efficiency: FP8 quantization, speculative decoding, knowledge distillation

**Benchmarks** — extract exact scores:
- General: MMLU, MMLU-Pro, Arena Hard
- Math: MATH-500, GSM8K, AIME 2024/2025
- Code: HumanEval, MBPP, SWE-Bench, LiveCodeBench
- Reasoning: GPQA-Diamond, ARC
- Domain-specific: KMMLU, tau-squared-Bench, etc.

### For Models Without Papers (Blog/API-Only)

Many models (especially proprietary ones) are announced via blog posts without arxiv papers. In this case:
- Check the official blog post, announcement page, or API docs for specs
- Check HuggingFace model cards for architecture details
- Note "undisclosed" in description for unknown parameter counts
- Do NOT guess parameters — only include `model.parameters` if confirmed by a primary source
- Still check AA and OpenRouter for available data
- **Recheck later — tech reports trail releases.** Vendors often ship weights/API first and post the technical report weeks-to-months later (Gemma 4: weights April 2, TR July 2, arXiv 2607.02770; DeepSeek-V4: repo-PDF at launch, arXiv ID two months on). A model filed without a paper joins the sweep-time backfill work-list (AGENTS.md, Periodic Arxiv Sweeps step 7). When the TR appears, attach it to the existing entry (`sources` + `paper:` block) rather than filing a new output.

### Verify model facts against the primary source before writing the `model:` block

Every claim in the `model:` block needs to be traceable to a primary source — the lab's own repo readme, model card, paper abstract, technical report, or HuggingFace model card. **Never write `architecture`, `parameters`, `active_parameters`, or `variants` from a search-engine snippet or your prior knowledge alone — verify against the lab's canonical source and quote it in your reasoning.**

The minimum checklist before committing a `model:` block:

1. **Architecture (dense vs MoE).** Open the lab's repo readme or model card and look for explicit phrasing. "Mixture of Experts," "MoE," "router," or "experts per token" → MoE. "Dense Transformer," "based on Transformer architecture" with no expert language → dense. If the source is ambiguous, don't write a value — leave `architecture` unset and note the ambiguity in the description.
2. **Variant list.** Run `curl -sL 'https://huggingface.co/api/models?author=<org>&limit=50'` against the lab's HF org and confirm each variant you list actually exists. If the variant is not on HF, the description must point at the alternative distribution (OpenI, application gate, internal-only, etc.).
3. **Parameter counts and training tokens.** Quote the lab's number, not a press synthesis. Press summaries routinely round, mislabel "active params" as "total params," or repeat speculative figures (e.g. LifeArchitect estimates) that need the `parameters_estimated` provenance object rather than a flat `parameters` field.
4. **At least one of the sources URLs must be the canonical primary repo.** The lab's GitHub readme, OpenI repo, HuggingFace model card, or the arxiv paper PDF — not a search-result aggregator, a stale "extension" or "blog redirect" URL, or a generic provider listing.
5. **Institutional-attribution claims in the description need the same verification.** Whenever you write "co-developed with X," "supported by Y," or attribute an output to a lab via *prose* rather than the `lab:` field, the claim must be quoted from the paper's title-page affiliations or acknowledgements section. Press summaries, lab self-descriptions, and Wikipedia all routinely overclaim institutional involvement.

Real failures this prevents:

- **PengCheng-Mind** was filed as `architecture: moe, parameters: 200B` with variants `Mind-m1 (7B)` and `PengCheng-Mind-2B (OpenSource)`. The OpenI repo header literally states "201-billion-parameter autoregressive language model based on **Transformer architecture**" (dense, not MoE); the only HF artifacts are `mPengC.mind_npu` and `mPengC.mind_gpu` (both the multilingual 7B); Mind-m1 and the 2B variant have no public evidence anywhere. A single check of the OpenI repo header + a single `?author=PCLNLP` API probe would have prevented all three errors.
- **PanGu-Σ attribution.** When fixing the PengCheng-Mind entry, I wrote "the only 100B+ MoE PCL has co-trained is PanGu-Σ… jointly with Huawei," synthesized from the PCL lab description's own self-claim that "the PanGu series [is] co-developed with Huawei." The PanGu-Σ paper (arXiv 2303.10845) lists only "Noah's Ark Lab, Huawei Technologies" and "Distributed and Parallel Software Lab, Huawei Technologies" as affiliations; the acknowledgements section thanks 11 individuals with no PCL credit anywhere. The accurate statement (PCL was acknowledged for support on the earlier PanGu-α (2021), not PanGu-Σ) requires reading the title-page affiliations of each PanGu paper, not the PCL lab description prose. *Both labels — `lab:` field and prose attribution — need primary-source verification.*

### External Links

For **every** model output, check:
- **Artificial Analysis:** For a single newly filed model, follow [Artificial Analysis scoring](references/artificial-analysis.md). For bulk refreshes, discovery, rescores, or stale-prose cleanup, use [sync-artificial-analysis](../sync-artificial-analysis/SKILL.md).
- **OpenRouter:** Search `site:openrouter.ai [model name]`. Add the canonical model URL (without date suffix).
- **HuggingFace model page:** Find model weights (e.g., `huggingface.co/org/model`)
- **HuggingFace blog:** Check for technical blog posts at `huggingface.co/blog/[org]/[post-slug]`. These often contain detailed benchmarks, architecture explanations, and usage guides not found in the model card. Search `site:huggingface.co/blog [model name]`.
- **GitHub:** Find code repo

### For Closed Models with Technical Reports

Some frontier models (GPT-4, Claude, Gemini) are closed-source but have published technical reports:
- Use `type: model` for the model release even when weights are unavailable. Weight availability does not determine the output type.
- Add the technical report as a companion `paper:` block. Use a grouped output only when the report is a genuinely separate release unit.
- Omit undisclosed scale fields; still include verified AA Intelligence Index and OpenRouter links when available.
- Focus the description on what the technical report reveals: architecture choices, training scale, benchmark results, novel techniques
- Note what is NOT disclosed (e.g., "parameter count undisclosed", "training data composition not published")

### For Foundational Technique Papers

Papers that introduced techniques now used industry-wide (e.g., "Attention Is All You Need", CLIP, InstructGPT/RLHF, Chain-of-Thought, DPO):
- Use `type: paper`
- The description should emphasize the technique's **lasting impact**, not just the original results
- Note which current models use the technique (e.g., "Transformers now underpin virtually all LLMs")
- Include citation count if exceptionally high (10K+) to signal importance

### For Papers, Libraries, Datasets

- Fetch the arxiv page for title, authors, date, description — **always populate `paper.authors`** on `type: paper` entries (at minimum lead and corresponding lab authors, or the full author list when concise) **and list every tracked collaborating lab in `lab:`**. `npm run sweep-authors` builds each lab's researcher probe index from `people:` plus `paper.authors` across all outputs attributing that lab (including multi-lab papers stored in another lab's folder), so leaving `paper.authors` blank or omitting a co-affiliated lab blinds future sweeps to that team (as happened with Ant Group's Ling scaling-law papers before Mix Merge `arXiv:2612.34421` and CUHK's `Peng Ye` before BoundaryEvo `arXiv:2610.13285`).
- **ACL Anthology papers:** Some papers are published only on ACL Anthology (`aclanthology.org`) without a corresponding arxiv preprint, especially for ACL, EMNLP, NAACL, COLING, and their Findings tracks. Search `site:aclanthology.org [paper title]` or `site:aclanthology.org [author name]`. Use the ACL Anthology URL as the source link and set `paper.venue` (e.g., `ACL 2025 Findings`) without `paper.arxiv`.
- **Other venue-only papers:** Check proceedings sites for NeurIPS (`proceedings.neurips.cc`), ICML (`proceedings.mlr.press`), ICLR (`openreview.net`), and CVPR/ICCV (`openaccess.thecvf.com`). Some papers appear at venues without ever being posted to arxiv.
- **SSRN papers:** Some labs publish on SSRN (`papers.ssrn.com`) instead of arxiv, especially for economics/policy/interdisciplinary AI research. SSRN blocks automated fetching via Cloudflare — if you encounter this, ask the user to share the paper title/authors directly. Use the SSRN abstract URL as the source link, and `paper:` (with no arxiv ID) for the structured field.
- For libraries: find GitHub stars count, key features
- For datasets: find size, composition, intended use

### For Evaluations and Benchmarks

Use `type: eval` for benchmarks, evaluation suites, and leaderboards that became industry standards or are used in major composite indices (AA Intelligence Index, Epoch Capabilities Index). Examples: GPQA, IFBench, SuperGPQA, HumanEval, RULER, BBEH, SWE-Bench, Belebele.

**What qualifies as an `eval` output (vs. a `dataset` or `paper`):**
- The primary contribution is a **benchmark task set + scoring methodology**, not a dataset for training or a technique paper
- It has an **active leaderboard** or is referenced in model releases/launches as a performance metric
- It is used in a **major composite index** (AA Intelligence Index, Epoch ECI) or has become a de facto standard that most labs report scores on
- Examples of `eval`: GPQA, HumanEval, SWE-Bench, MMLU, RULER, GDPval, IFBench
- Examples that are NOT `eval` (use `dataset`): Dolma (training corpus), COYO-700M (training data), FineWeb (training data)

**When searching for evals from a lab, check:**
1. The lab's research publications page for benchmark papers
2. The [AA Intelligence Index methodology](https://artificialanalysis.ai/methodology/intelligence-benchmarking) — 10 evals, check if any are from the lab
3. The [Epoch Capabilities Index](https://epoch.ai/benchmarks/eci) — ~42 benchmarks, check if any are from the lab
4. Model cards from other labs — if they report scores on a benchmark from this lab, it's likely significant
5. For independent reasoning-process, long-CoT, domain-expert, agent-harness, and execution-layer discovery, use [sweep-research](../sweep-research/SKILL.md). Return here after a candidate is identified.

**Key fields for eval outputs:**
- `type: eval`
- Include the leaderboard URL in sources if one exists
- Note in the description: which composite indices use it, current top scores, and saturation status
- Tag with `benchmark` and `evaluation`

**Saturation awareness:** Many evals become saturated as models improve. Note saturation status in the description (e.g., "frontier models now score 94%+, approaching the theoretical ceiling"). Saturated evals are still worth tracking as historical outputs (they shaped the field) but should not be marked `flagship` unless they were a genuine step change when created.

### For Scientific Foundation Models

We track scientific models that demonstrate frontier-level capabilities in scientific domains:
- **Large-scale scientific foundation models** with evidence of transfer learning across tasks (e.g., protein structure, materials discovery, weather prediction, genomics, multi-modality medical/clinical foundation models spanning dozens of modalities and tasks, and large-scale single-modality clinical/biomedical imaging foundation models trained on multi-center cohorts such as echocardiography, ultrasound, pathology, and radiology)
- **Sci-LLMs** that augment general LLMs with domain-specific tokenizers (e.g., SMILES for chemistry, amino acid sequences), additional modalities (molecular graphs, crystal structures, genomic sequences, medical imaging), specialized scientific knowledge, scientific reasoning chains, or agentic scientific workflows
- **Standalone entry rule:** when a scientific or medical foundation model ships with its own dedicated technical report and multi-benchmark scaling study — whether open-weight (e.g., Sage-Med-Preview `arXiv:2611.34575`, EchoAlign `arXiv:2611.27517`) or proprietary (e.g., ByteDance XiaoHe Medical AI's MedXIAOHE `arXiv:2602.12705`) — file it as its own output rather than folding it into its base model's file (set `open_weights: false` when closed, and set `model.base_model` or `pretrained_from_scratch: false` while omitting `model.parameters` if it initializes from pretrained weights)
- Note the scientific domain, any specialized tokenization/encoding, training data sources (PubMed, clinical/hospital cohorts, patents, experimental data), and whether the model demonstrates transfer to new tasks
- Examples: PanGu-Weather (Huawei), Matlantis/PFP (PFN), EXAONE Path (LG), BioNeMo (NVIDIA), AlphaFold (DeepMind), Sage-Med-Preview (Shanghai AI Lab), EchoAlign (MBZUAI), MedXIAOHE (ByteDance)

## 2. Create Output YAML

Create `data/outputs/{lab-slug}/{output-slug}.yaml`:

```yaml
name: Model Name
slug: output-slug
lab: lab-slug
type: model                    # model | paper | library | dataset | eval | blog | announcement
date: YYYY-MM-DD
flagship: true                 # see Flagship Criteria below
sources:                       # ordered by importance
  - label: Announcement
    url: https://...
  - label: Paper (arXiv)
    url: https://arxiv.org/abs/XXXX.XXXXX
  - label: GitHub
    url: https://github.com/org/repo
  - label: HuggingFace
    url: https://huggingface.co/org/model
  - label: Artificial Analysis
    url: https://artificialanalysis.ai/models/slug
  - label: OpenRouter
    url: https://openrouter.ai/provider/model
description: >
  <p>What it is, scale, architecture, key innovation. Concrete numbers.</p>

  <p>Training details, benchmarks, comparisons. More concrete numbers.</p>
tags:
  - relevant-tags              # indexed by site search (`src/lib/search.ts`); use canonical tags like `recursive-self-improvement`, `self-improvement`, `rl-scaling`, `on-policy-distillation`, `moe`, `vlm`, `hybrid-ssm`, `asr`, `tts` when applicable
model:
  stage: base                  # base | post-trained | both (omit only if genuinely unknown)
  architecture: moe            # dense or moe
  parameters: 675B
  active_parameters: 41B       # MoE only
  num_experts: 256             # MoE: total expert count
  top_k: 8                     # MoE: experts active per token
  context_window: 256000
  intelligence_index: 23       # from Artificial Analysis (post-trained capability, higher is better)
  intelligence_index_version: "AA v4.1"   # always record the AA index version
  pretraining_index: 0.427     # from eliebak.com/pretraining-index (BPB, LOWER IS BETTER; Tier 1 independent only)
  pretraining_index_version: "PTI v0"
  pretraining_index_kind: base # base | post (whether PTI scored raw base or post-trained checkpoint)
  uncheatable_eval:            # OPTIONAL — Tier 2 shared UncheatableEval BPB (independent PTI unch-* or self-reported / third-party)
    overall: 0.559
    code: 0.271
    split: "2026-10"           # e.g. "2026-10", "2026-10-filtered-5525"
    provenance: self-reported  # independent | self-reported | third-party
    precision: exact           # exact | chart-digitized (renders ~ prefix)
    harness_delta: 0.002       # optional mean offset vs. PTI on shared anchors
    source: https://huggingface.co/nex-agi/Nex-N3-266B-Base
  heldout_bpb:                 # OPTIONAL — Tier 3 private held-out BPB paired against shared open anchors (never mixed into PTI/UE sort; exclude Tier 4 unanchored internal-only BPB like Grok 5)
    - corpus: "Reflection 3-set (Private Code + arXiv >Nov 2026 + Web >Oct 2026)"
      domain: overall          # overall | code | papers | web | math
      bpb: 0.3823
      checkpoint: base         # base | base-recovered | post-trained
      provenance: self-reported
      source: https://reflection.ai/blog/pretraining-beam2
      anchors:
        - model: deepseek/deepseek-v4-pro
          label: "DSv4 Pro"
          checkpoint: base
          bpb: 0.4124
  parameters_estimated:        # OPTIONAL — only for closed models with third-party estimates (e.g., IKP paper)
    value: "1.6T"
    source: https://arxiv.org/abs/2604.24827
    source_label: "IKP factual-capacity estimate (Li 2026)"
    method: ikp-factual-capacity
    posted: "2026-04-27"
    notes: "90% PI [500B–4.5T]"
  training_tokens: 15T         # total pretraining tokens (e.g., 15T, 500B)
  training_hardware: "16K H100" # hardware used for training
  training_cost: "$5.6M"       # estimated total training cost
  training_time: "33 days"     # wall-clock training duration
  optimizer: Muon              # optimizer used (AdamW, Muon, GRPO, etc.)
  license: MIT                 # MIT, Apache 2.0, Proprietary, etc.
  benchmark_scores:            # structured benchmark results
    - benchmark: MMLU
      score: "90.1%"
      mode: 5-shot
    - benchmark: SWE-bench Verified
      score: "80.6%"
  variants:                    # size variants released together
    - name: Model-7B
      parameters: 7B
    - name: Model-72B
      parameters: 72B
paper:
  arxiv: "XXXX.XXXXX"
  venue: NeurIPS 2024
  authors:                     # auto-linked to /people/[slug] if we track them
    - First Author
    - Second Author
  code_url: https://github.com/org/repo
  presentation: oral           # oral | spotlight | poster | best-paper
eval:
  num_questions: 26529
  domains:
    - biology
    - physics
    - chemistry
  scoring_method: pass@1
  used_in:
    - AA Intelligence Index v4.0
    - Epoch ECI
  saturation: "Not saturated (62% top score)"
  top_scores:
    - model: DeepSeek-R1
      score: "61.82%"
  leaderboard_url: https://example.com/leaderboard
dataset:
  github: https://github.com/org/repo
  huggingface_url: https://huggingface.co/datasets/org/dataset
  size: "3.17T tokens"
  license: Apache 2.0
library:
  github: https://github.com/org/repo
  language: Python
  framework: PyTorch
  license: MIT
  pip_package: deepspeed
related:
  - other-output-slug
```

### Flagship Criteria

`flagship: true` is a **permanent landmark marker**, judged at the time of release — it flags work that was a **step change** for the lab. A lab accumulates **many** flagships over time (major labs have 10–30+): every headline model generation plus seminal papers/artifacts (e.g. `transformer`, `constitutional-ai`, `gpqa`). It does **not** mean "the single current best model."

Mark `flagship: true` when the output was, at release, a genuine step change:
- New architecture or scale milestone (first MoE, first 100B+)
- New capability (first multimodal, first reasoning, first code model)
- A headline model generation, or the best model in a product line at its time
- A field-shaping paper, benchmark, or library

**When adding a new flagship, do NOT demote its predecessors.** A model that was flagship-worthy at release stays flagged even after a newer model supersedes it — flagship is historical, not "current." Never remove `flagship: true` from an existing entry just because you're adding a successor (every Claude / GPT / Qwen / Gemini generation stays flagged side by side).

Do NOT mark as flagship: minor point updates, size variants, or specialized fine-tunes that were not themselves a step change.

### Attribution — Verify the Lab Actually Created It

Before creating an output, confirm the lab **actually developed** the research. Common mistakes:
- A lab **uses** a tool/framework but didn't create it (e.g., OpenClaw is not a Z.ai product even though Z.ai models are optimized for it)
- A lab **fine-tuned** another lab's base model — attribute to the fine-tuner, not the base model creator
- A lab **contributed to** a paper but isn't the primary institution — check author affiliations

If unsure, check the GitHub repo owner, the first/corresponding author affiliations, and the HuggingFace model org.

### Before Filing: Dedup Against Existing Outputs

Every new output file MUST be preceded by a dedup pass. The Apertus 1.5 duplicate (2026-08: `apertus-v1.5.yaml` filed alongside a pre-existing `apertus-1-5.yaml`) happened because a dedup grep was piped through `head` and the truncated output hid the existing file. Rules:

1. **`ls data/outputs/<lab>/` first, always.** Filenames are the cheapest and most reliable dedup surface — read the whole listing before creating a file in it.
2. **Search name variants, not just the name.** Version strings spell many ways: `v1.5` / `1.5` / `1-5` / `1_5` / `15`; dots vs dashes vs underscores; with and without a `v` prefix. Grep the *stem* without the version (`apertus`) AND the version digits without separators (`15`), case-insensitive, across the whole lab dir.
3. **Never truncate dedup output.** No `| head`, no `| tail` on the grep/ls that answers "does this already exist?" — a cut-off list reads exactly like a short list.
4. **Watch items are the highest-risk duplicates.** A release you've been watching for ("v1.5 in post-training") may already have been filed by a previous session on release day. Before filing a watched release, check for files dated at or after the release date in that lab's dir.
5. **If a near-miss exists, merge — don't fork.** Keep the incumbent file (older URL, richer content wins), fold in any genuinely new facts (e.g. a missing `base_model`), and never leave two files whose names normalize to the same release.

### Derivative Models — From Scratch vs Fine-Tune

This distinction is **critical** because TWO home-page columns depend on it:

- **Scale** shows the largest model each lab trained from scratch — derivative models must NOT have `model.parameters` set; use `model.base_model` instead.
- **Intelligence** (`getTopIntelligence`) only counts models the lab pretrained from scratch — a model block whose `base_model` resolves to another lab's output, or with `pretrained_from_scratch: false`, is skipped. **Whenever you set `intelligence_index`, you must also settle provenance.** An AAII score on an external-base fine-tune with no provenance fields silently ranks the lab on another lab's pretraining (the 2026-07 audit found seven of these: Nex-N2, Llama-Nemotron, SOLAR 10.7B, Solar Pro 2, Agnes 2.5 Pro, KAT-Coder-Pro V2, MiniCPM-V 4.6).

**How to tell if a model is trained from scratch:**
- Paper says "pre-trained from scratch" or describes full pretraining pipeline
- Training tokens are in the trillions (not hundreds of billions of continued training)
- Architecture is novel or custom (not "based on Llama/Qwen/Mistral")
- No mention of a base model or "adapted from" or "fine-tuned from" or "mid-trained on"

**How to tell if a model is derivative:**
- Description says "based on", "built on", "adapted from", "fine-tuned from", "mid-trained on"
- Model name includes another lab's model (e.g., "Llama-Nemotron", "A.X 4.0" based on Qwen)
- Training is continued pretraining, SFT, DPO, RLHF on an existing base
- Training tokens are small relative to the model size (e.g., 73B tokens for a 72B model)
- **Sparse upcycling** — an MoE built by duplicating a dense model's FFNs into experts and continuing training (e.g., Sarashina2-8x70B from Sarashina2-70B). The MoE's reported total parameters are not "from scratch" — set `base_model:` to the dense source and omit `parameters`. Put the total-parameter count in the description so readers still see it.
- **Depth up-scaling** — layers of an external checkpoint duplicated/trimmed then continue-pretrained (Upstage's DUS: SOLAR 10.7B ← Mistral 7B, Solar Pro ← Phi-3-medium, Solar Pro 2 ← Phi-4). Not from scratch even when the retraining is "full."

**Verification tricks that settle hard cases (from the 2026-07 audit):**
- **Open weights: read `config.json`, not just the card prose.** The text sub-config's `model_type` names the true backbone (MiniCPM-V 4.6 declared `qwen3_5_text`; KAT-Dev-72B-Exp declared `Qwen2ForCausalLM` with Qwen2.5-72B's exact shape). Layer count / hidden dim / vocab size mismatches also *rule out* a suspected base (HyperCLOVA X SEED Think's 72-layer, 128256-vocab backbone matches no Qwen).
- **VLMs: judge by the LLM backbone.** A borrowed vision encoder alone doesn't make the model derivative for our columns (HCX SEED Think keeps its slot despite a Qwen2.5-VL ViT); a borrowed LLM backbone does (MiniCPM-V 4.6 loses it despite in-house vision work).
- **Closed weights: absence of a from-scratch claim is a signal.** If the vendor describes only post-training ("fine-tuned a pretrained model", "post-trained from...") and its open siblings all ride external bases, treat the proprietary model as derivative (KAT-Coder-Pro V2). If the vendor's own docs or founder interviews contradict the "built from scratch" marketing, believe the docs (Agnes 2.5 Pro).
- **Architecture-shape matches to a famous model are NOT proof of weight derivation.** Chinese labs in particular reuse published configs while pretraining in-house (JT-4.1 Flash matches DeepSeek-V2's 236B-A21B shape; the Jiutian team's documented pattern is open-architecture + from-scratch weights). Corroborate with the lab's training-infrastructure record before excluding.
- Marketing "built from scratch" claims by API-only startups need corroboration; conversely a from-scratch claim backed by a tech report with GPU counts, token curricula, and (best of all) public W&B training records (Solar Open 100B) is solid.

**For derivative models:**
- Set `lab:` to the lab that fine-tuned/adapted, not the base model creator
- Set `model.base_model:` to identify the base (e.g., `base_model: qwen2.5`, `base_model: llama-3.1`)
- Do NOT set `model.parameters` — this prevents them from appearing in the Scale column
- Note the base model and parameter count in the `description` text instead
- Note the base in `model.variants[].notes` (e.g., "72B, mid-trained on Qwen2.5")
- When the base **can't** be expressed as a `base_model` slug — untracked (Solar Pro 2 ← Phi-4), undisclosed/multiple (Agnes 2.5 Pro "Qwen and DeepSeek"), or a same-lab base that is itself externally derived (the Intelligence check is single-hop) — set `pretrained_from_scratch: false` on the model block with a comment explaining why, and record the provenance evidence in the description

**Examples:**
- daVinci-Dev-72B → derivative (Qwen2.5 base, mid-training) → `base_model: qwen2.5`, no `parameters`
- daVinci-Agency-353B → derivative (GLM-4.6 fine-tune) → `base_model: glm-4.6`, no `parameters`
- daVinci-LLM-3B → from scratch (8T tokens, full pretraining) → `parameters: 3B` ✅
- Llama-Nemotron-Ultra-253B → derivative (Llama 3.1 405B via NAS) → `base_model: llama-3.1`, no `parameters`
- Nemotron-4-340B → from scratch (9T tokens) → `parameters: 340B` ✅
- A.X K1 (519B) → from scratch (10T tokens, consortium) → `parameters: 519B` ✅
- A.X 4.0 (72B) → derivative (Qwen2.5) → `base_model: qwen2.5`, no `parameters`
- Sarashina2-8x70B (~465B MoE) → derivative via sparse upcycling from Sarashina2-70B → `base_model: sarashina2`, no `parameters`

### Multi-Lab Outputs

Some research is a joint effort between multiple labs (e.g., PanGu-Weather by Huawei + PCL, JAIS by MBZUAI + G42/Inception + Cerebras). For these:

```yaml
lab:
  - huawei    # first lab listed = file directory
  - pcl
```

- Set `lab:` to an array of lab slugs
- Store the file in the **first lab's** output directory (e.g., `data/outputs/huawei/pangu-weather.yaml`)
- Pages are automatically generated for ALL lab slugs — the output is accessible at `/outputs/huawei/pangu-weather` AND `/outputs/pcl/pangu-weather`
- The output appears on both labs' pages via `getOutputsForLab()`
- List the primary/lead lab first in the array

### Shared Papers

When one arxiv paper covers multiple distinct models that deserve separate output pages (e.g., Nemotron 3 Nano and Super share arxiv 2512.20856):
- Create separate output files for each model
- Both can reference the same arxiv paper in their `sources` and `paper.arxiv`
- Each output's description should focus on its specific model, not the full paper

## 3. Description Writing

Write descriptions a researcher would find useful. Use HTML for multi-paragraph descriptions.

**For models with papers, cover:**
1. Architecture and scale (parameters, MoE details, context window)
2. Novel contributions introduced by this model
3. Prior techniques used (with terminology)
4. Training details (tokens, hardware, curriculum)
5. Benchmark results with specific numbers and comparisons
6. License (Apache 2.0, CC-BY-NC, proprietary — this matters for adoption)

**For models without papers:** Cover what's known from blog posts/API docs. Note what's undisclosed.

**For papers:** Core problem, proposed solution, why it matters, key results.

**Style:** `<strong>` for key terms, `<a href>` for links. Concrete numbers always — never "achieves strong performance."

**Link to people pages:** When mentioning a researcher by name in a description, **always check if we have a person page** for them (search `data/labs/` for the name). If we do, link to their page: `<a href="/people/yao-shunyu">Yao Shunyu</a>`. This connects the research to the person and helps readers navigate. Common candidates: lab founders, chief scientists, first authors of flagship papers, and people who moved between labs.

## 4. Grouping Rules

**Group into one file** (using `outputs` array) when:
- A model and its paper are released together (same version, same date)
- Size variants of the same version (e.g., 3B, 8B, 14B of Ministral 3)
- A model and its benchmark dataset released together

**Always use separate files** when:
- Different version numbers (v1 vs v2, Large 2 vs Large 3)
- Release dates more than ~3 months apart
- Distinct architectural changes (even if same brand name)
- Different product lines (Codestral vs Pixtral vs Mistral)

**Rule of thumb:** Grouping applies within a version number only. When in doubt, separate — it's easier than splitting later.

## 5. Validate

```bash
npm run validate
npm run build
```

## 6. Exclusion Criteria

Before creating an output, verify it belongs. Do **not** create outputs for:
- **Business-specific applications** — delivery logistics, recommendation systems, e-commerce search, customer service tools, mobile infrastructure
- **Narrow benchmarks/datasets** — unless they became industry standards (MMLU, HumanEval, SWE-Bench)
- **Low-impact minor papers** — routine ablations or incremental tweaks (<500 GitHub stars and no notable citations, or sub-7B without architectural novelty), unless science-related, first-in-series, a **novel methods paper from a tracked lab** (new architecture, recurrence/looping, latent-feedback, linear-attention, optimizer, scaling-law, or pretraining mechanism, which qualifies even at <7B proof-of-concept scale), a **model–harness–inference co-design technical report from a tracked lab** addressing model training or serving-engine primitives (e.g., model-driven context management and KV-cache suffix reuse, NVIDIA `arXiv:2611.34147`, which should be filed standalone rather than folded into a generic harness cluster), a **batch-invariant / deterministic GPU-kernel or collective systems paper from a tracked lab** that eliminates rollout–trainer numerical mismatch in low-precision RL post-training (e.g., Microsoft Research + SNU's Goyo `arXiv:2612.41668`, which qualifies standalone under training infrastructure even when paper-only and titled around "LLM Serving"), or a **scalable verifiable training-environment synthesis pipeline / corpus paper from a tracked lab** that converts code repositories, terminals, or scientific workflows into large-scale executable SFT/RL training environments (e.g., Tencent Hunyuan + HKUST(GZ)'s POSEIDON / PEARL `arXiv:2610.32448`, which qualifies standalone under training infrastructure even when paper-only with no public GitHub/HF repo)

**When in doubt, check GitHub stars.** Outputs with 1K+ stars have demonstrated community adoption. First-in-series outputs (the original in a model lineage) and science-related outputs (biology, chemistry, physics, materials, protein design) get more leeway.

## 7. Checklist

- [ ] Technical report read (HTML version) if available; blog post checked if not
- [ ] **Deduped before filing** — lab dir listed in full, name-variant grep run untruncated (see "Before Filing: Dedup Against Existing Outputs")
- [ ] **From scratch vs derivative determined** — only set `model.parameters` for from-scratch models; use `model.base_model` for derivatives (or `pretrained_from_scratch: false` when the base is untracked/undisclosed)
- [ ] Structured model fields: architecture, parameters (if from scratch), active_parameters, context_window, training_tokens (if disclosed)
- [ ] Intelligence index from AA (fetched, not guessed) **with `intelligence_index_version` set to the current AA index version**
- [ ] **If `intelligence_index` is set, provenance is settled** — from-scratch verified against primary sources (config.json backbone, tech report, vendor training claims), or `base_model`/`pretrained_from_scratch: false` recorded so the home Intelligence column skips it
- [ ] OpenRouter link added if available
- [ ] Description covers architecture, innovations, training, benchmarks with numbers
- [ ] Novel contributions and prior techniques identified
- [ ] License noted in description (Apache 2.0, CC-BY-NC, proprietary)
- [ ] Flagship only for genuine step changes
- [ ] Sources ordered: announcement, paper, GitHub, HF, AA, OpenRouter
- [ ] Related outputs linked
- [ ] `npm run validate` and `npm run build` pass

## Updating an Existing Output

1. **Read the current file first** — don't overwrite existing data
2. **Backfill structured fields** — move data from description text to `model:` fields
3. **Add missing links** — check AA and OpenRouter for pages created since output was added
4. **Enrich descriptions** — replace brief descriptions with detailed ones after reading the paper
5. **Split grouped outputs** — if sub-entries have different version numbers or dates >3 months apart
6. **Fix incorrect data** — verify against primary sources before changing
