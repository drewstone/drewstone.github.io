# Expert Vocabulary Atlas

A curated map of practitioner vocabulary: 41 expert domains and 13,360 terms, nested up to 13 levels deep. Each term has a name and a definition. A subset also carries a verified source URL and optional practitioner notes.

This repository is the standalone release of the dataset that powers [drewstone.github.io/atlas](https://drewstone.github.io/atlas/).

## Contents

| Path | What it is |
| --- | --- |
| `atlas.json` | Full release: domains, overviews, references, and nested terms |
| `trees/*.tree` | Human-readable tree dump, one file per domain |
| `schema.md` | Field definitions for `atlas.json` |
| `STATS.md` | Curation counts before and after the public release |
| `CHANGELOG-curation.md` | What the curation pass changed |
| `link_cache.json` | Checked source URLs used by `verify.py` |
| `build.py` | Rebuilds `atlas.json` from the tree files |
| `verify.py` | Checks release invariants and the link cache |

## Verify

```bash
python3 verify.py
```

The same check runs in GitHub Actions on every push and pull request.

## License

The dataset is released under [Creative Commons Attribution 4.0 International](LICENSE). You may share and adapt it, including commercially, if you credit the source.

Suggested attribution:

```text
Expert Vocabulary Atlas, Drew Stone, https://github.com/drewstone/atlas, CC BY 4.0
```
