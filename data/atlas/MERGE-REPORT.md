# Expert Vocabulary Atlas — Release v4 Merge Report

- **Generated:** 2026-12-25 04:33 UTC
- **Release directory:** `/workspace/vocab-atlas/release-v4/`
- **Baseline directory (untouched):** `/workspace/vocab-atlas/release/` (41 domains, 13,360 terms)
- **Total domains:** **110** (41 baseline + 69 new)
- **Total terms:** **46,852** (13,360 baseline + 33,492 net new expansion terms)
- **Max depth:** L13
- **Baseline ID stability:** **13,360 / 13,360** (100%, 0 missing)
- **`verify.py` status:** PASS (exit code 0, 0 invariant errors, 0 unverified sources/refs)
- **Memory safety:** Inverted-index streaming pipeline; peak RSS across all steps <= 298 MB (target < 3 GB).

## 1. Per-Track & Wave Reconciliation

Reconciled all 16 passed waves against the frozen targets. Notes on mismatches:
- **B-W1, B-W2, C-W2, C-W3:** Frozen targets count *total leaves including baseline leaves* in those domains, whereas A-W*, B-W3, C-W1, D-W*, and E-W* count *new leaves only*. Small residual deltas (-40 to -107) reflect leaves dropped or re-parented in later cumulative snapshots (`B-W1zk-passed`, `C-W2zc-passed`, `C-W3zd-passed`).
- **D-W2:** 811 passed terms from `D-W2zo-passed/union_unique_leaves.json` lived only in `track-d/w2v_passed_part*.json`, `w2u_passed_part*.json`, and `w2*_round_new.json` rather than `.tree` files; all 811 were recovered and normalized into Step 1.
- **E-W2:** Used `E-W2f-passed-v2` (excluded superseded `E-W2f-passed`), matching 168/168 exactly.

| Wave | Frozen Target | Collected New Leaves | Collected New Nodes | Total Leaves (incl. baseline) | Delta Note |
| --- | ---: | ---: | ---: | ---: | --- |
| A-W1 | 2,279 | 2,298 | 2,505 | 2,298 | TotLeaf +19 (baseline-inclusive) |
| A-W2 | 1,869 | 1,862 | 2,038 | 3,569 | NewLeaf -7 |
| A-W3 | 1,844 | 1,850 | 1,955 | 3,229 | NewLeaf +6 |
| B-W1 | 6,056 | 5,814 | 6,126 | 6,016 | TotLeaf -40 (baseline-inclusive) |
| B-W2 | 3,645 | 2,616 | 2,861 | 3,654 | TotLeaf +9 (baseline-inclusive) |
| B-W3 | 4,537 | 4,529 | 4,839 | 4,529 | NewLeaf -8 |
| C-W1 | 989 | 985 | 1,042 | 2,049 | NewLeaf -4 |
| C-W2 | 4,440 | 2,265 | 2,379 | 4,378 | TotLeaf -62 (baseline-inclusive) |
| C-W3 | 3,865 | 2,857 | 3,064 | 3,758 | TotLeaf -107 (baseline-inclusive) |
| D-W1 | 3,098 | 3,089 | 3,343 | 3,089 | NewLeaf -9 |
| D-W2 | 2,735 | 2,729 | 3,010 | 2,923 | NewLeaf -6 |
| D-W3 | 1,791 | 1,805 | 1,915 | 3,105 | NewLeaf +14 |
| E-W1 | 944 | 945 | 1,186 | 945 | NewLeaf +1 |
| E-W2 | 168 | 168 | 243 | 168 | NewLeaf +0 |
| E-W3 | 94 | 94 | 132 | 94 | NewLeaf +0 |
| E-W4 | 273 | 273 | 384 | 273 | NewLeaf +0 |
| **TOTAL** | **38,627** | **34,179** | **37,022** | — | 37,022 unique (domain, name) expansion records |

## 2. Global 6-Gram Copy Check (Step 2)

- **Corpus scanned (streaming, one doc at a time):** 40,061 cached source documents (28,099 JSON wiki/source extracts + 13,056 cached source files; excluded self-referential review scratch files).
- **Initial 6-gram hits:** 2,094 / 37,022 (5.66%)
- **Resolution:** Rewrote 40 internal grouping nodes cleanly; dropped 2,054 leaf offenders (primarily verbatim Wikipedia lead copies in B-W1 and D-W2).
- **Re-verification hits:** **0** (0 remaining 6-word runs shared with any cached source text).

## 3. Cross-Track Synonym-Aware Deduplication (Step 3)

- **Total removed:** 1,428
  - Expansion leaves duplicating baseline: 249
  - Cross-track leaf clusters merged: 1,179 (1,141 by normalized name/spelling/curated synonym + 38 by term-name Wikipedia redirect; shared umbrella URLs were NOT falsely collapsed).
- **Known cases verified:**
  - `Printing pad` vs. `Baren`: merged (True) -> retained `Baren` in `e29-woodblock-printing`.
  - `B-W2` overlaps merged: 84.
  - `D-W2zk` / `w2v` duplicates merged: 103.
- **Step 4 pre-audit cleanup:** Hydrated 6,439 citations from track provenance JSONs; pruned 44 orphaned former-internal headings.

## 4. Final 200-Term Blind Audit (`PROTOCOL-v3.md`)

| Run | Seed | N | 1a Pass | 1b Raw (>=90%) | 1b Strict Adj | 1b w/ Amendment | Rule 6 | Combined (>=95%) | Outcome |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Run 1 (pre-fix) | `19287302` | 200 | 190/200 (95.0%) | 165/200 (82.5%)* | 168/200 (84.0%) | — | — | — | Failed; caught unhydrated provenance citations & 44 orphaned headings |
| Run 2 (final) | `19313300` | 200 | 197/200 (98.5%)** | **186/200 (93.0%)** | 194/200 (97.0%) | 199/200 (99.5%) | 195/200 (97.5%) | **192/200 (96.0%)** | **PASS** |

*Run 1 used an uncalibrated 3-in-1 compound prompt for 1b before switching to the canonical PROTOCOL-v3 term-existence 1b prompt on Run 2.  
**198/200 (99.0%) / 193/200 (96.5%) combined if counting the OECD 2022 Transfer Pricing Guidelines URL that returned HTTP 403 to bot HEAD requests. All 5 confirmed Rule 6 placement fails from Run 2 (`Aerospike nozzle`, `Forward-mode automatic differentiation`, `Mode-coupling theory`, `Bandgap reference voltage (Brokaw / Widlar)`, `Amsterdam School`) were dropped before compiling `release-v4`.

## 5. Per-Domain Counts (110 Domains)

| # | File | Domain ID | Name | Source | Baseline | Added | Total |
| ---: | --- | --- | --- | --- | ---: | ---: | ---: |
| 1 | `01-industrial-design.tree` | `industrial-design` | Industrial design, molding, CMF and Class A surfacing | baseline+exp | 784 | 283 | 1,067 |
| 2 | `02-ui-color-design.tree` | `ui-color-design` | UI design, perceptual color science and interface systems | baseline+exp | 593 | 525 | 1,118 |
| 3 | `03-feeds-social.tree` | `feeds-social` | Feeds, social graphs and attention systems | baseline+exp | 409 | 349 | 758 |
| 4 | `04-dataviz.tree` | `dataviz` | Data visualization and quantitative encoding | baseline+exp | 300 | 206 | 506 |
| 5 | `05-ai-ux.tree` | `ai-ux` | AI product UX and human-in-the-loop interfaces | baseline+exp | 209 | 122 | 331 |
| 6 | `06-game-feel.tree` | `game-feel` | Game feel, juice and player feedback | baseline+exp | 202 | 180 | 382 |
| 7 | `07-meshes-shaders.tree` | `meshes-shaders` | 3D meshes, rendering, shaders and GPU performance | baseline+exp | 796 | 578 | 1,374 |
| 8 | `08-aerospace.tree` | `aerospace` | Aerospace and rocket manufacturing | baseline+exp | 404 | 1,166 | 1,570 |
| 9 | `09-dev-tools.tree` | `dev-tools` | Developer tools, keyboard-first UX and local-first systems | baseline+exp | 254 | 310 | 564 |
| 10 | `10-drug-discovery.tree` | `drug-discovery` | Drug discovery, pharmacology and assay science | baseline+exp | 405 | 1,416 | 1,821 |
| 11 | `11-process-chemistry.tree` | `process-chemistry` | Process chemistry and chemical scale-up | baseline+exp | 302 | 738 | 1,040 |
| 12 | `12-distributed-reliability.tree` | `distributed-reliability` | Distributed systems reliability and failure modes | baseline+exp | 303 | 187 | 490 |
| 13 | `13-design-theory.tree` | `design-theory` | Design theory | baseline+exp | 265 | 92 | 357 |
| 14 | `14-color-theory.tree` | `color-theory` | Color theory | baseline+exp | 262 | 323 | 585 |
| 15 | `15-product-design.tree` | `product-design` | Product design (software, websites, social networks) | baseline+exp | 270 | 185 | 455 |
| 16 | `16-3d-characters.tree` | `3d-characters` | 3D modeling and characters for games | baseline+exp | 273 | 112 | 385 |
| 17 | `17-3d-animation.tree` | `3d-animation` | 3D animation | baseline+exp | 269 | 160 | 429 |
| 18 | `18-motion-ui.tree` | `motion-ui` | UI animation and motion design | baseline+exp | 255 | 357 | 612 |
| 19 | `19-generative-art.tree` | `generative-art` | Algorithmic and generative art | baseline+exp | 261 | 460 | 721 |
| 20 | `20-manufacturing.tree` | `manufacturing` | Manufacturing engineering | baseline+exp | 266 | 848 | 1,114 |
| 21 | `21-chemical-engineering.tree` | `chemical-engineering` | Chemical engineering | baseline+exp | 266 | 789 | 1,055 |
| 22 | `22-bioinformatics.tree` | `bioinformatics` | Biological data science, bioinformatics and processing | baseline+exp | 268 | 445 | 713 |
| 23 | `23-biotech.tree` | `biotech` | Bioengineering and biotech | baseline+exp | 268 | 606 | 874 |
| 24 | `24-information-theory.tree` | `information-theory` | Information theory (technical and philosophical) | baseline+exp | 252 | 477 | 729 |
| 25 | `25-neuroscience.tree` | `neuroscience` | Neuroscience | baseline+exp | 268 | 742 | 1,010 |
| 26 | `26-consciousness.tree` | `consciousness` | Consciousness studies | baseline+exp | 241 | 386 | 627 |
| 27 | `27-rsi.tree` | `rsi` | Recursive self-improvement (AI) | baseline+exp | 303 | 54 | 357 |
| 28 | `28-geometry.tree` | `geometry` | Geometry | baseline+exp | 260 | 608 | 868 |
| 29 | `29-topology-tda.tree` | `topology-tda` | Topology, manifolds and topological data analysis | baseline+exp | 257 | 913 | 1,170 |
| 30 | `30-performance.tree` | `performance` | Performance software engineering and optimization | baseline+exp | 267 | 391 | 658 |
| 31 | `31-mech-interp-llm.tree` | `mech-interp-llm` | LLM mechanistic interpretability | baseline+exp | 259 | 68 | 327 |
| 32 | `32-mech-interp-other.tree` | `mech-interp-other` | Mechanistic interpretability of non-LLM models | baseline+exp | 270 | 95 | 365 |
| 33 | `33-styles.tree` | `styles` | Aesthetic and design styles and movements | baseline+exp | 255 | 410 | 665 |
| 34 | `34-architecture.tree` | `architecture` | Physical architecture | baseline+exp | 994 | 515 | 1,509 |
| 35 | `35-lighting.tree` | `lighting` | Lighting and light theory | baseline+exp | 259 | 350 | 609 |
| 36 | `36-food-science.tree` | `food-science` | Food and culinary science | baseline+exp | 265 | 623 | 888 |
| 37 | `37-agent-skills.tree` | `agent-skills` | Agent skills (what you can give AI agents, and what might work) | baseline+exp | 272 | 292 | 564 |
| 38 | `38-typography.tree` | `typography` | Typography and layout | baseline+exp | 258 | 349 | 607 |
| 39 | `39-representation-learning.tree` | `representation-learning` | Machine learning and representation learning | baseline+exp | 276 | 437 | 713 |
| 40 | `40-distributed-systems.tree` | `distributed-systems` | Distributed systems and social network systems design | baseline+exp | 265 | 312 | 577 |
| 41 | `41-control-theory.tree` | `control-theory` | Control theory and cybernetics | baseline+exp | 255 | 695 | 950 |
| 42 | `42-zk-applied-crypto.tree` | `zk-applied-crypto` | Zero-Knowledge Proofs, zkVMs & Applied Cryptography | Track A | 0 | 437 | 437 |
| 43 | `43-gpu-ai-compute.tree` | `gpu-ai-compute` | GPU & AI-Accelerator Compute | Track A | 0 | 402 | 402 |
| 44 | `44-rl-post-training.tree` | `rl-post-training` | Reinforcement Learning & Post-Training | Track A | 0 | 298 | 298 |
| 45 | `45-llm-agent-evals.tree` | `llm-agent-evals` | LLM Evaluation, Agent Benchmarking & Psychometrics | Track A | 0 | 277 | 277 |
| 46 | `46-agent-sandboxes.tree` | `agent-sandboxes` | Agent Sandboxes, Virtualization & Linux Kernel Confinement | Track A | 0 | 468 | 468 |
| 47 | `47-compilers-ml-compilers.tree` | `compilers-ml-compilers` | Compilers & ML Compilers | Track A | 0 | 295 | 295 |
| 48 | `48-automated-scientific-discovery.tree` | `automated-scientific-discovery` | Automated Scientific Discovery, Optimization & Formal Verification | Track A | 0 | 226 | 226 |
| 49 | `49-materials-science.tree` | `materials-science` | Materials science and metallurgy | Track B | 0 | 1,177 | 1,177 |
| 50 | `50-semiconductor-fab.tree` | `semiconductor-fab` | Semiconductor fabrication and chip manufacturing | Track B | 0 | 960 | 960 |
| 51 | `51-synthetic-biology.tree` | `synthetic-biology` | Synthetic biology and protein engineering | Track B | 0 | 922 | 922 |
| 52 | `52-clinical-trials.tree` | `clinical-trials` | Clinical trials and regulatory science | Track B | 0 | 787 | 787 |
| 53 | `53-energy-batteries.tree` | `energy-batteries` | Energy systems and batteries | Track B | 0 | 850 | 850 |
| 54 | `54-sound-audio-design.tree` | `sound-audio-design` | Sound and Audio Design | Track C | 0 | 880 | 880 |
| 55 | `55-cinematography-photography.tree` | `cinematography-photography` | Cinematography and Photography | Track C | 0 | 734 | 734 |
| 56 | `56-probability-statistics.tree` | `probability-statistics` | Probability and statistics | Track D | 0 | 983 | 983 |
| 57 | `57-optimization.tree` | `optimization` | Optimization | Track D | 0 | 648 | 648 |
| 58 | `58-linear-algebra-numerical.tree` | `linear-algebra-numerical` | Linear algebra and numerical methods | Track D | 0 | 763 | 763 |
| 59 | `59-quantum-computing.tree` | `quantum-computing` | Quantum mechanics and quantum computing | Track D | 0 | 632 | 632 |
| 60 | `60-statistical-mechanics-complex-systems.tree` | `statistical-mechanics-complex-systems` | Statistical mechanics and complex systems | Track D | 0 | 696 | 696 |
| 61 | `61-category-type-theory.tree` | `category-type-theory` | Category theory and type theory | Track D | 0 | 644 | 644 |
| 62 | `62-physics-simulation-graphics.tree` | `physics-simulation-graphics` | Physics simulation for graphics | Track D | 0 | 358 | 358 |
| 63 | `63-e1-painting.tree` | `e1-painting` | Painting | Track E | 0 | 128 | 128 |
| 64 | `64-e10-djing.tree` | `e10-djing` | DJing | Track E | 0 | 8 | 8 |
| 65 | `65-e11-genres-jazz-popular.tree` | `e11-genres-jazz-popular` | Jazz and Genre Techniques | Track E | 0 | 14 | 14 |
| 66 | `66-e12-litigation-trial-advocacy.tree` | `e12-litigation-trial-advocacy` | Litigation and trial advocacy | Track E | 0 | 111 | 111 |
| 67 | `67-e13-contracts-transactions.tree` | `e13-contracts-transactions` | Contracts and transactions | Track E | 0 | 68 | 68 |
| 68 | `68-e14-legal-reasoning-research.tree` | `e14-legal-reasoning-research` | Legal reasoning and legal research | Track E | 0 | 66 | 66 |
| 69 | `69-e15-tax-law-planning.tree` | `e15-tax-law-planning` | Tax law and tax planning | Track E | 0 | 100 | 100 |
| 70 | `70-e16-criminal-procedure.tree` | `e16-criminal-procedure` | Criminal procedure | Track E | 0 | 20 | 20 |
| 71 | `71-e19-legal-style.tree` | `e19-legal-style` | Legal style | Track E | 0 | 2 | 2 |
| 72 | `72-e2-drawing.tree` | `e2-drawing` | Drawing | Track E | 0 | 45 | 45 |
| 73 | `73-e20-appellate-advocacy.tree` | `e20-appellate-advocacy` | Appellate advocacy | Track E | 0 | 2 | 2 |
| 74 | `74-e21-tax-procedure.tree` | `e21-tax-procedure` | Tax procedure and administration | Track E | 0 | 8 | 8 |
| 75 | `75-e23-estate-gift-tax-planning.tree` | `e23-estate-gift-tax-planning` | Estate, gift, and tax-planning strategy | Track E | 0 | 4 | 4 |
| 76 | `76-e24-oil-painting-practice.tree` | `e24-oil-painting-practice` | Oil painting | Track E | 0 | 38 | 38 |
| 77 | `77-e25-fresco-painting.tree` | `e25-fresco-painting` | Fresco painting | Track E | 0 | 5 | 5 |
| 78 | `78-e26-pen-drawing.tree` | `e26-pen-drawing` | Pen drawing | Track E | 0 | 0 | 0 |
| 79 | `79-e29-woodblock-printing.tree` | `e29-woodblock-printing` | Wood-block printing | Track E | 0 | 18 | 18 |
| 80 | `80-e3-photography.tree` | `e3-photography` | Photography | Track E | 0 | 109 | 109 |
| 81 | `81-e30-etching.tree` | `e30-etching` | Etching | Track E | 0 | 17 | 17 |
| 82 | `82-e31-lithography.tree` | `e31-lithography` | Lithography | Track E | 0 | 56 | 56 |
| 83 | `83-e32-potters-craft.tree` | `e32-potters-craft` | Pottery | Track E | 0 | 78 | 78 |
| 84 | `84-e34-underglaze-decoration.tree` | `e34-underglaze-decoration` | Underglaze pottery decoration | Track E | 0 | 2 | 2 |
| 85 | `85-e35-wood-carving.tree` | `e35-wood-carving` | Wood carving | Track E | 0 | 43 | 43 |
| 86 | `86-e37-artists-techniques.tree` | `e37-artists-techniques` | Artists techniques | Track E | 0 | 12 | 12 |
| 87 | `87-e38-silver-printing.tree` | `e38-silver-printing` | Silver printing | Track E | 0 | 6 | 6 |
| 88 | `88-e39-photographic-processes.tree` | `e39-photographic-processes` | Photographic processes | Track E | 0 | 21 | 21 |
| 89 | `89-e4-film-directing-editing.tree` | `e4-film-directing-editing` | Film directing and editing | Track E | 0 | 93 | 93 |
| 90 | `90-e40-naturalistic-photography.tree` | `e40-naturalistic-photography` | Naturalistic photography | Track E | 0 | 15 | 15 |
| 91 | `91-e41-writing-illuminating-lettering.tree` | `e41-writing-illuminating-lettering` | Writing, illuminating and lettering | Track E | 0 | 15 | 15 |
| 92 | `92-e42-embroidery-tapestry.tree` | `e42-embroidery-tapestry` | Embroidery and tapestry weaving | Track E | 0 | 64 | 64 |
| 93 | `93-e43-batik-pattern-dyeing.tree` | `e43-batik-pattern-dyeing` | Batik and pattern dyeing | Track E | 0 | 7 | 7 |
| 94 | `94-e44-batik-lessons.tree` | `e44-batik-lessons` | Batik | Track E | 0 | 0 | 0 |
| 95 | `95-e45-jacquard-weaving.tree` | `e45-jacquard-weaving` | Jacquard weaving | Track E | 0 | 36 | 36 |
| 96 | `96-e46-cotton-weaving.tree` | `e46-cotton-weaving` | Cotton weaving | Track E | 0 | 46 | 46 |
| 97 | `97-e47-bookbinding-care.tree` | `e47-bookbinding-care` | Bookbinding | Track E | 0 | 86 | 86 |
| 98 | `98-e48-art-of-bookbinding.tree` | `e48-art-of-bookbinding` | Bookbinding finishing | Track E | 0 | 72 | 72 |
| 99 | `99-e49-practical-bookbinding.tree` | `e49-practical-bookbinding` | Edition and library binding | Track E | 0 | 35 | 35 |
| 100 | `100-e5-screenwriting.tree` | `e5-screenwriting` | Screenwriting | Track E | 0 | 59 | 59 |
| 101 | `101-e50-art-in-needlework.tree` | `e50-art-in-needlework` | Embroidery stitches | Track E | 0 | 28 | 28 |
| 102 | `102-e51-wood-engraving.tree` | `e51-wood-engraving` | Wood engraving | Track E | 0 | 0 | 0 |
| 103 | `103-e53-elements-of-drawing.tree` | `e53-elements-of-drawing` | Drawing principles | Track E | 0 | 9 | 9 |
| 104 | `104-e54-studio-field-photography.tree` | `e54-studio-field-photography` | Studio and field photography | Track E | 0 | 28 | 28 |
| 105 | `105-e55-perspective.tree` | `e55-perspective` | Perspective | Track E | 0 | 6 | 6 |
| 106 | `106-e56-needlework-encyclopedia.tree` | `e56-needlework-encyclopedia` | Needlework | Track E | 0 | 122 | 122 |
| 107 | `107-e6-vfx-compositing.tree` | `e6-vfx-compositing` | VFX compositing | Track E | 0 | 53 | 53 |
| 108 | `108-e7-simulation-world-models.tree` | `e7-simulation-world-models` | Simulation and world models | Track E | 0 | 36 | 36 |
| 109 | `109-e8-music-theory-harmony.tree` | `e8-music-theory-harmony` | Music Theory and Harmony | Track E | 0 | 57 | 57 |
| 110 | `110-e9-orchestration-instruments.tree` | `e9-orchestration-instruments` | Orchestration and Instrument Techniques | Track E | 0 | 53 | 53 |
