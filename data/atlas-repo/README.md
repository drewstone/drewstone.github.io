# Expert Vocabulary Atlas

A curated map of practitioner vocabulary: 110 expert domains and 46,852 terms, nested up to 13 levels deep.

Each term has a stable slug-path id, a canonical name, a one-sentence definition, optional practitioner notes, and an optional verified source URL. Domain files also carry live-verified reference lists. Release v4 preserves all 13,360 term IDs from the previous 41-domain release.

This repository is the standalone release of the dataset that powers [drewstone.github.io/atlas](https://drewstone.github.io/atlas/).

## Counts

From `STATS.md` and `MERGE-REPORT.md` for release v4:

| Metric | Value |
| --- | ---: |
| Domains | 110 |
| Terms | 46,852 |
| Maximum depth | 13 |
| Verified per-term sources | 34,542 (73.7%) |
| Verified domain-level references | 397 |
| Empty definitions | 0 |
| Em dashes | 0 |
| Blind audit combined | 192 / 200 (96.0%) |

The remaining unsourced terms are canonical practitioner concepts without a standalone English Wikipedia article. No sources were invented.

## Contents

| Path | What it is |
| --- | --- |
| `atlas.json` | Full release: domains, overviews, references, and nested terms |
| `trees/*.tree` | Human-readable tree dump, one file per domain |
| `schema.md` | Field definitions for `atlas.json` |
| `STATS.md` | Release counts for v4 |
| `CHANGELOG-curation.md` | What the curation passes changed |
| `MERGE-REPORT.md` | Provenance for the v4 merge |
| `link_cache.json` | Checked source URLs used by `verify.py` |
| `build.py` | Rebuilds `atlas.json` from the tree files |
| `verify.py` | Checks release invariants and the link cache |
| `LICENSE` | Creative Commons Attribution 4.0 International |

## Schema

See [schema.md](schema.md).

Two synchronized representations ship together:

1. Human-editable source trees in `trees/*.tree`
2. Compiled JSON in `atlas.json`, built by `build.py` and checked by `verify.py`

`atlas.json` is a top-level object with `version`, `generatedAt`, `domainCount`, `termCount`, `maxDepth`, and `domains`. Each domain has `id`, `name`, `overview`, `refs`, `termCount`, `maxDepth`, and nested `terms`. Each term has `id`, `name`, `definition`, `depth`, `children`, and optional `source`, `why`, `rule`, `fail`, `cost`, `prompt`, and `frontier`.

## Build and verify

```bash
python3 build.py
python3 verify.py
```

`verify.py` requires `link_cache.json` in this directory. It checks empty definitions, em dashes, truncations, unbalanced parentheses, duplicate ids and names, and cache-verified source URLs. The same check runs in GitHub Actions on every push and pull request.

## License

The dataset is released under [Creative Commons Attribution 4.0 International](LICENSE). You may share and adapt it, including commercially, if you credit the source.

Suggested attribution:

```text
Expert Vocabulary Atlas, Drew Stone, https://github.com/drewstone/atlas, CC BY 4.0
```

## Site

The interactive map and static domain pages live at [https://drewstone.github.io/atlas](https://drewstone.github.io/atlas). The site vendors this dataset so the build does not need network access.
