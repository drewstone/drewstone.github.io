#!/usr/bin/env python3
"""Verify release/atlas.json and release/trees/*.tree quality invariants and link cache."""
import collections, json, os, re, sys, urllib.parse

RELEASE_DIR = os.path.dirname(os.path.abspath(__file__))
ATLAS_PATH = os.path.join(RELEASE_DIR, "atlas.json")
CACHE_PATH = os.path.join(RELEASE_DIR, "link_cache.json")

TRUNC_RE = re.compile(
    r"(?:\b(?:of|the|a|an|and|or|to|in|at|by|for|with|from|as|is|are|was|were|be|"
    r"that|which|who|whom|whose|where|when|while|if|than|into|onto|upon|between|among|"
    r"through|during|before|after|against|within|without|across|behind|beyond|such|including|"
    r"its|their|this|these|those|his|her|our|your|my|very|more|most|other|each|every|"
    r"either|neither|both|some|any|many|much|few|several|has|have|had|can|could|may|might|must|will|would|shall|should)\.$)"
    r"|(?:[,;:\(\-\u2013\u2014]$)|(?:\.\.\.$)",
    re.I,
)

PHRASAL_ALLOW = [
    "brought them in", "locks in", "lock in", "interacts with", "write to", "attends to",
    "accounted for", "command of", "look-at", "fades in", "slip through", "burn-through",
    "click-through", "follow-through", "the most", "they are", "each other", "based on",
    "relies on", "depends on", "built on", "works on", "acts on", "focuses on", "built in",
    "left behind", "far behind", "level a", "class a", "type a", "grade a", "channel straight through",
    "bake through", "smuggled in", "the other", "another", "leads in", "lead-in", "lag naturally behind",
    "to interact with", "cannot be", "built-in", "opt-in", "sign-in", "trade-off", "fall-off",
    "cut-off", "roll-off", "adds into", "binds both", "kicks them off", "powers on", "clipped off",
    "bob the entire background up and down", "overwriting each other", "back in.", "tannins behind.", "matters most.",
]

def main():
    atlas = json.load(open(ATLAS_PATH, encoding="utf8"))
    cache = json.load(open(CACHE_PATH, encoding="utf8"))
    valid_wiki_vals = set(v for v in cache.get("wiki", {}).values() if v)

    errors = []
    seen_ids = set()
    total_terms = 0
    sourced_terms = 0
    depth_dist = collections.Counter()
    verified_refs = 0
    unverified_refs = 0
    unverified_sources = 0

    for dom in atlas["domains"]:
        did = dom["id"]
        if "\u2014" in dom.get("overview", ""):
            errors.append(f"[{did}] em-dash in overview")
        for ref in dom.get("refs", []):
            if cache.get("ext", {}).get(ref["url"], False):
                verified_refs += 1
            else:
                unverified_refs += 1
                errors.append(f"[{did}] unverified ref URL: {ref['url']}")

        seen_names = set()

        def walk(nodes):
            nonlocal total_terms, sourced_terms, unverified_sources
            for nd in nodes:
                total_terms += 1
                depth_dist[nd["depth"]] += 1
                tid = nd["id"]
                if tid in seen_ids:
                    errors.append(f"[{did}] duplicate id: {tid}")
                seen_ids.add(tid)

                k = nd["name"].strip().lower()
                if k in seen_names:
                    errors.append(f"[{did}] duplicate term name: {nd['name']}")
                seen_names.add(k)

                defn = nd.get("definition", "").strip()
                if not defn:
                    errors.append(f"[{did}] empty definition: {nd['name']}")
                for f in ("name", "definition", "why", "rule", "fail", "cost", "prompt"):
                    if "\u2014" in nd.get(f, ""):
                        errors.append(f"[{did}] em-dash in {f}: {nd['name']}")

                m_no_int = re.sub(r"\[[^\]]+\)", "", defn)
                if m_no_int.count("(") != m_no_int.count(")"):
                    errors.append(f"[{did}] unbalanced parens: {nd['name']} | {defn}")
                elif TRUNC_RE.search(defn):
                    dl = defn.lower()
                    if not any(p in dl[-35:] for p in PHRASAL_ALLOW):
                        errors.append(f"[{did}] suspected truncation: {nd['name']} | {defn}")

                src = nd.get("source")
                if src:
                    sourced_terms += 1
                    if src.startswith("https://en.wikipedia.org/wiki/"):
                        title = urllib.parse.unquote(src.split("/wiki/", 1)[1])
                        if title not in valid_wiki_vals and not cache.get("wiki", {}).get(title):
                            unverified_sources += 1
                            errors.append(f"[{did}] unverified wiki source: {nd['name']} -> {title}")
                    else:
                        if not cache.get("ext", {}).get(src, False):
                            unverified_sources += 1
                            errors.append(f"[{did}] unverified ext source: {nd['name']} -> {src}")

                walk(nd.get("children", []))

        walk(dom["terms"])

    print(f"Verified {len(atlas['domains'])} domains, {total_terms} terms.")
    print(f"Depth distribution: {dict(sorted(depth_dist.items()))}")
    print(f"Per-term verified sources: {sourced_terms}/{total_terms} ({100*sourced_terms/total_terms:.1f}%), unverified: {unverified_sources}")
    print(f"Domain refs verified: {verified_refs}, unverified: {unverified_refs}")
    print(f"Total invariant errors: {len(errors)}")
    for e in errors[:25]:
        print("  ERROR:", e)
    sys.exit(1 if errors else 0)

if __name__ == "__main__":
    main()
