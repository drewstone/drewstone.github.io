# Curation Changelog

## Release v4 (2026-12-25)

- Expanded the atlas from 41 domains and 13,360 terms to 110 domains and 46,852 terms.
- Preserved all 13,360 baseline term IDs.
- verify.py passed with 0 invariant errors. Blind audit combined score: 192/200 (96.0%).
- Provenance is in MERGE-REPORT.md.

## v3 to Public Release 1.0.0

## Summary of Structural and Content Changes

- **Physical Architecture Overhaul (architecture):** Reduced from **4,240** terms to **994** practitioner-grade terms (-3,246 terms, -76.6%).
  - Cut ~3,240 bulk Wikipedia scrape entries from 34f-architecture-sourced-vocabulary.v3.tree, including off-topic keyword collisions (Guatemala Post Office Building, Pillar to Post, Bricks without straw, Bayer's Lake Mystery Walls, Macrometer, Line stopping, Bid rent theory, FEMA trailer, Bandsaw box), obscure one-off texts (Aparajitaprccha, Manasara), commercial prefab models (Deck House, BISF house), and ~120 auto-generated X-within-Y padding nodes.
  - Preserved and deduplicated the ~630 hand-written practitioner terms from v2, 34a-d, 34e, and 34g (converting 194 mislabeled src= Wikipedia titles in 34g to wiki=).
  - Hand-selected and rewrote **382** canonical practitioner terms from 34f into plain, complete one-sentence definitions stating what each term is and why it matters, reorganized cleanly into 10 top-level architecture branches.
- **Pipe-Split Parsing Bugs Fixed (6 terms):** Fixed node parsing so mathematical and shell pipes inside parentheses/definitions (H(X | Y), I(X; Y | Z), mycli list --json | jq) no longer truncate definitions in information-theory and dev-tools.
- **Truncations Eliminated (278 -> 0):** Fixed all 261 truncated definitions in architecture and all 17 truncated or pipe-split entries across the remaining 40 domains.
- **Duplicates Merged (413 total):** Merged **145** within-domain exact duplicates and **268** within-domain near-duplicates, keeping the richer definition and preserving all children and verified metadata.
- **Padding Wrapper Nodes Removed (14):** Dissolved the Additional foundational and reference terms and (additional reference) scaffolding wrappers in industrial-design and meshes-shaders.
- **Empty & Stub Definitions Fixed:** Filled **143** empty L1 branch definitions and expanded **119** ultra-short stub definitions (<25 chars) into complete practitioner definitions.
- **Tone & Em-Dash Pass:** Replaced all **136** em-dashes across names, definitions, overviews, and metadata fields. Zero em-dashes remain.
- **Verified Per-Term Sourcing Pass:** Verified all existing Wikipedia and external URLs via the English Wikipedia API and HTTP checks, and added **+384** newly verified Wikipedia links using a strict topical-relevance and disambiguation filter (rejecting wrong-sense homonyms such as Fan gate -> 2014 Florida gubernatorial election, Loft -> Near-roof part of a building, Uniform -> clothing, Drawer -> furniture, Engagement -> marriage).
- **Skeptic Pass:** Audited a stratified random sample of **320 terms** across all 41 domains (40 from architecture, 7 per other domain). Initial pass rate: 317/320 (99.1%); after expanding the remaining short definitions, final pass rate: **320/320 (100.0%)**.

## Before-and-After Rewrite Examples

### 1. Functionalism (architecture)
- **Before (v3):** In architecture, functionalism is the principle that buildings should be designed based solely on their purpose and function.
- **After (Release):** Design principle holding that a building's form should derive directly from its intended use and structural performance rather than applied ornament.

### 2. De re aedificatoria
- **Before (v3):** De re aedificatoria (On the Art of Building) is a classic architectural treatise written by Leon Battista Alberti between 1443 and 1452.
- **After (Release):** Leon Battista Alberti's fifteenth-century treatise establishing Renaissance principles of proportion, structural logic, and civic decorum.

### 3. Euler-Bernoulli beam theory
- **Before (v3):** Euler–Bernoulli beam theory (also known as engineer's beam theory or classical beam theory) is a simplification of the linear theory of elasticity which provides a means of calculating the load-carrying capacity and deflection of.
- **After (Release):** Classical linear elasticity model relating applied loads to beam curvature and deflection, forming the baseline for everyday structural member sizing.

### 4. Stair nosing
- **Before (v3):** Nosing is a covering over the horizontal, protruding edge of a stair where most foot traffic frequently occurs, installed to protect the underlying stair from wear, to reduce the likelihood of slips and falls, and to act as an.
- **After (Release):** Durable projecting front edge of a stair tread that increases effective tread depth, resists heavy wear, and improves step visibility.

### 5. Sarking
- **Before (v3):** Sarking is an English word with multiple meanings in roof construction: The use of wood panels, or "sarking boards", called sheathing, sheeting or decking in American English, under the roof-covering materials such as the.
- **After (Release):** Rigid boarding or breathable membrane laid over rafters beneath roof tiles or slates as a secondary wind and water barrier.

### 6. Ashlar
- **Before (v3):** Masonry of large blocks cut with even faces and square edges.
- **After (Release):** Finely dressed square-cut stone masonry laid in regular courses with thin mortar joints for crisp civic facades.

### 7. Ductility
- **Before (v3):** Ductility is the ability of a material to sustain significant plastic deformation before fracture when undergoing tension, i.e.
- **After (Release):** Capacity of a structural material or connection to undergo large inelastic deformation before fracturing, absorbing seismic energy without sudden collapse.

### 8. Rayonnant Gothic
- **Before (v3):** Rayonnant was a style of Gothic Architecture which was developed in France in the 13th century.
- **After (Release):** High thirteenth-century French Gothic phase pushing skeletal stone tracery to extremes so walls dissolve into vast rose and lancet stained-glass screens.

### 9. Gothic Revival architecture
- **Before (v3):** Gothic Revival (also referred to as Victorian Gothic or Neo-Gothic) is an architectural movement that after a gradual build-up beginning in the second half of the 17th century became a widespread movement in the first half of the.
- **After (Release):** Nineteenth-century movement reviving pointed arches, polychrome masonry, and structural honesty in civic, collegiate, and ecclesiastical buildings.

### 10. Arts and Crafts movement
- **Before (v3):** The Arts and Crafts movement was an international trend in the decorative and fine arts that developed earliest and most fully in the British Isles and subsequently spread across the British Empire and to the rest of Europe and.
- **After (Release):** Late nineteenth-century reform movement championing honest handcraft, local materials, exposed joinery, and integrated domestic architecture over factory imitation.

### 11. Double-skin facade
- **Before (v3):** The double-skin façade is a system of building consisting of two skins, or façades, placed in such a way that air flows in the intermediate cavity.
- **After (Release):** Two glazed facade layers separated by a ventilated thermal buffer cavity that reduces solar heat gain, blocks street noise, and enables high-rise natural ventilation.

### 12. Lightwell
- **Before (v3):** In architecture, a lightwell, sky-well, or air shaft is an unroofed or roofed external space provided within the volume of a large building to allow light and air to reach what would otherwise be a dark or unventilated area.
- **After (Release):** Vertical unroofed or skylit shaft cut through a deep building plan to bring natural light and stack ventilation to interior rooms.
