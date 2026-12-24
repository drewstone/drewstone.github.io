# Expert Vocabulary Atlas Schema

This release ships two synchronized representations of the Expert Vocabulary Atlas:

1. **Human-editable source trees** (`trees/01-*.tree` through `trees/41-*.tree`)
2. **Compiled JSON dataset** (`atlas.json`) built deterministically by `build.py` and checked by `verify.py`

## 1. JSON Schema (`atlas.json`)

Top-level object:

| Field | Type | Description |
| --- | --- | --- |
| `version` | `string` | Semantic version of the release schema (`"1.0.0"`). |
| `generatedAt` | `string` | UTC ISO-8601 build timestamp. |
| `domainCount` | `number` | Number of domains (`41`). |
| `termCount` | `number` | Total number of terms across all domains. |
| `maxDepth` | `number` | Maximum nesting depth across all domain trees. |
| `domains` | `Domain[]` | Ordered array of domain objects. |

### `Domain`

| Field | Type | Description |
| --- | --- | --- |
| `id` | `string` | Stable kebab-case slug identifier (e.g., `"architecture"`, `"industrial-design"`). |
| `name` | `string` | Human-readable display title of the domain. |
| `overview` | `string` | Concise domain overview explaining the domain's core lenses, bottlenecks, and trade-offs. |
| `refs` | `Ref[]` | Domain-level authoritative references (`{ "title": string, "url": string }`), all live-verified. |
| `termCount` | `number` | Total number of terms in this domain tree. |
| `maxDepth` | `number` | Deepest nesting level in this domain. |
| `terms` | `Term[]` | Root-level (depth 1) branches of the domain tree. |

### `Term`

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | `string` | Yes | Stable unique slug path from domain root to term (e.g., `"architecture/elements-and-classical-vocabulary/arches-vaults-and-domes/catenary-arch"`). |
| `name` | `string` | Yes | Canonical term name. Unique (case-insensitive) within its domain. |
| `definition` | `string` | Yes | Plain, complete, neutral one-sentence practitioner definition stating what the term is and why it matters. |
| `depth` | `number` | Yes | 1-indexed depth in the domain tree (`1` = top-level branch). |
| `source` | `string` | No | Verified canonical URL (English Wikipedia article URL or live-verified external reference). Omitted rather than invented when no verified standalone source exists. |
| `why` | `string` | No | Practitioner note explaining why the concept matters or when it is invoked. |
| `rule` | `string` | No | Shop-floor or engineering rule of thumb. |
| `fail` | `string` | No | Named failure mode or defect triggered when violated. |
| `cost` | `string` | No | Unit-economics, schedule, or performance cost trade-off. |
| `prompt` | `string` | No | Diagnostic question or review prompt for practitioners. |
| `frontier` | `string` | No | Year/marker for verified 2025-2026 frontier research terms. |
| `children` | `Term[]` | Yes | Ordered array of nested child terms (empty array `[]` for leaf terms). |

## 2. Source Tree Format (`trees/*.tree`)

Each domain is stored as one standalone UTF-8 `.tree` file:

```text
# <domain-id> | <Domain Display Name>
O | <Domain overview paragraph>
R | <Reference title> | <Verified URL>

- <L1 Branch Name> | <One-sentence definition>
  - <L2 Term Name> | <One-sentence definition> | wiki=<Wikipedia_Title>
    - <L3 Term Name> | <One-sentence definition> | src=<https://...> | fail=<Failure mode>
```

- Indentation is 2 spaces per nesting level (`0` spaces = depth 1).
- Supported optional trailing `key=value` tags: `wiki`, `src`, `frontier`, `why`, `rule`, `fail`, `cost`, `prompt`.
- Parenthetical pipes inside math expressions (e.g., `H(Y | X)`) are preserved by `build.py`.

## 3. Build and Verification

```bash
python3 build.py
python3 verify.py
```

`verify.py` enforces: zero empty definitions, zero em-dashes, zero truncations, zero unbalanced parentheses, zero duplicate term IDs or within-domain duplicate names, and 100% cache-verified `source` and `refs` URLs.
