# Expert Vocabulary Atlas: Release Statistics

## Before vs. After Curation Summary

| Metric | v3 Baseline | Public Release | Delta |
| --- | ---: | ---: | ---: |
| Domains | 41 | 41 | 0 |
| Total terms | 16,945 | 13,360 | -3,585 |
| Architecture terms | 4,240 | 994 | -3,246 (-76.6%) |
| Non-architecture terms | 12,705 | 12,366 | -339 |
| Overall verified per-term sources | 6,009 (35.5%) | 3,423 (25.6%) | -2,586 |
| Non-architecture verified per-term sources | 2,310 (18.2%) | 2,668 (21.6%) | +358 (+3.4 pp) |
| Architecture verified per-term sources | 3,699 (87.2%) | 755 (76.0%) | -2,944 |
| Verified domain-level references | 291 | 291 | 0 (100% verified) |
| Empty definitions | 161 | 0 | -161 |
| Em-dashes | 161 | 0 | -161 |
| Within-domain exact duplicates | 147 | 0 | -147 |
| Suspected mid-sentence truncations | 278 | 0 | -278 |
| Skeptic pass (320 stratified random terms) | N/A | 320 / 320 (100.0%) | Pass |

### Sourcing Policy Note

The v3 baseline overall percentage (35.5%) was inflated by 3,699 bulk Wikipedia scrapes inside architecture. After removing 3,246 bulk/off-topic/duplicate architecture entries and running a strict topical verification pass across the remaining 40 domains, non-architecture per-term source coverage rose from 18.2% to 21.6% (+358 live-verified Wikipedia URLs), while architecture maintains 76.0% verified per-term coverage (755/994) with zero scrape slop.

The remaining 9,937 unsourced terms are canonical practitioner concepts (often multi-word engineering, design, or shop-floor techniques such as Steel-safe design, Contact shadow (ambient occlusion crease), or Cleanroom bagging flow) that do not have a standalone English Wikipedia article. No sources were invented or padded; every domain carries 4 to 10 live-verified domain-level authoritative references (291 total).

## Depth Distribution

| Depth | v3 Baseline | Public Release |
| --- | ---: | ---: |
| L1 | 307 | 303 |
| L2 | 7,392 | 7,386 |
| L3 | 6,265 | 4,429 |
| L4 | 1,636 | 801 |
| L5 | 833 | 188 |
| L6 | 397 | 118 |
| L7 | 75 | 78 |
| L8 | 39 | 42 |
| L9 | 1 | 9 |
| L10 | 0 | 1 |
| L11 | 0 | 3 |
| L12 | 0 | 1 |
| L13 | 0 | 1 |

## Per-Domain Breakdown (41 Domains)

| # | Domain ID | v3 Terms | Release Terms | Delta | Max Depth | Sourced (Release) | Source % | Refs |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 01 | `industrial-design` | 809 | 784 | -25 | L9 | 129 | 16.5% | 10 |
| 02 | `ui-color-design` | 607 | 593 | -14 | L7 | 22 | 3.7% | 9 |
| 03 | `feeds-social` | 416 | 409 | -7 | L7 | 18 | 4.4% | 6 |
| 04 | `dataviz` | 304 | 300 | -4 | L7 | 15 | 5.0% | 7 |
| 05 | `ai-ux` | 210 | 209 | -1 | L6 | 4 | 1.9% | 4 |
| 06 | `game-feel` | 209 | 202 | -7 | L6 | 6 | 3.0% | 4 |
| 07 | `meshes-shaders` | 811 | 796 | -15 | L9 | 145 | 18.2% | 10 |
| 08 | `aerospace` | 410 | 404 | -6 | L7 | 32 | 7.9% | 9 |
| 09 | `dev-tools` | 258 | 254 | -4 | L7 | 6 | 2.4% | 4 |
| 10 | `drug-discovery` | 410 | 405 | -5 | L6 | 19 | 4.7% | 9 |
| 11 | `process-chemistry` | 306 | 302 | -4 | L8 | 9 | 3.0% | 6 |
| 12 | `distributed-reliability` | 309 | 303 | -6 | L6 | 12 | 4.0% | 7 |
| 13 | `design-theory` | 273 | 265 | -8 | L8 | 84 | 31.7% | 7 |
| 14 | `color-theory` | 270 | 262 | -8 | L8 | 89 | 34.0% | 8 |
| 15 | `product-design` | 271 | 270 | -1 | L8 | 62 | 23.0% | 8 |
| 16 | `3d-characters` | 274 | 273 | -1 | L8 | 69 | 25.3% | 7 |
| 17 | `3d-animation` | 273 | 269 | -4 | L8 | 54 | 20.1% | 7 |
| 18 | `motion-ui` | 265 | 255 | -10 | L13 | 29 | 11.4% | 7 |
| 19 | `generative-art` | 272 | 261 | -11 | L8 | 86 | 33.0% | 8 |
| 20 | `manufacturing` | 274 | 266 | -8 | L8 | 98 | 36.8% | 7 |
| 21 | `chemical-engineering` | 271 | 266 | -5 | L8 | 101 | 38.0% | 7 |
| 22 | `bioinformatics` | 270 | 268 | -2 | L8 | 100 | 37.3% | 8 |
| 23 | `biotech` | 271 | 268 | -3 | L8 | 91 | 34.0% | 8 |
| 24 | `information-theory` | 271 | 252 | -19 | L8 | 109 | 43.3% | 7 |
| 25 | `neuroscience` | 273 | 268 | -5 | L8 | 98 | 36.6% | 7 |
| 26 | `consciousness` | 271 | 241 | -30 | L8 | 84 | 34.9% | 8 |
| 27 | `rsi` | 313 | 303 | -10 | L8 | 91 | 30.0% | 7 |
| 28 | `geometry` | 270 | 260 | -10 | L8 | 110 | 42.3% | 8 |
| 29 | `topology-tda` | 273 | 257 | -16 | L8 | 109 | 42.4% | 5 |
| 30 | `performance` | 273 | 267 | -6 | L8 | 102 | 38.2% | 6 |
| 31 | `mech-interp-llm` | 273 | 259 | -14 | L8 | 26 | 10.0% | 8 |
| 32 | `mech-interp-other` | 274 | 270 | -4 | L8 | 35 | 13.0% | 7 |
| 33 | `styles` | 268 | 255 | -13 | L8 | 71 | 27.8% | 5 |
| 34 | `architecture` | 4,240 | 994 | -3,246 | L8 | 755 | 76.0% | 7 |
| 35 | `lighting` | 271 | 259 | -12 | L8 | 103 | 39.8% | 7 |
| 36 | `food-science` | 270 | 265 | -5 | L8 | 93 | 35.1% | 6 |
| 37 | `agent-skills` | 272 | 272 | +0 | L9 | 51 | 18.8% | 8 |
| 38 | `typography` | 269 | 258 | -11 | L8 | 70 | 27.1% | 7 |
| 39 | `representation-learning` | 284 | 276 | -8 | L8 | 76 | 27.5% | 7 |
| 40 | `distributed-systems` | 268 | 265 | -3 | L8 | 80 | 30.2% | 7 |
| 41 | `control-theory` | 269 | 255 | -14 | L8 | 80 | 31.4% | 7 |
