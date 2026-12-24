# Expert Vocabulary Atlas

A curated map of practitioner vocabulary: 41 expert domains and 13,360 terms, nested up to 13 levels deep.

Each term has a stable slug-path id, a canonical name, a one-sentence definition, optional practitioner notes, and an optional verified source URL. Domain files also carry live-verified reference lists.

## Counts

From `STATS.md` for release 1.0.0:

| Metric | Value |
| --- | ---: |
| Domains | 41 |
| Terms | 13,360 |
| Maximum depth | 13 |
| Verified per-term sources | 3,423 (25.6%) |
| Verified domain-level references | 291 |
| Empty definitions | 0 |
| Em dashes | 0 |

The remaining unsourced terms are canonical practitioner concepts without a standalone English Wikipedia article. No sources were invented.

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

`verify.py` requires `link_cache.json` in this directory. It checks empty definitions, em dashes, truncations, unbalanced parentheses, duplicate ids and names, and cache-verified source URLs.

## Site

The interactive map and static domain pages live at [https://drewstone.github.io/atlas](https://drewstone.github.io/atlas). The site vendors this dataset so the build does not need network access.
