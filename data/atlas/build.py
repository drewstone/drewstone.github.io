#!/usr/bin/env python3
"""Build Expert Vocabulary Atlas public release (atlas.json) from release/trees/*.tree."""
import datetime, glob, json, os, re, sys, urllib.parse

RELEASE_DIR = os.path.dirname(os.path.abspath(__file__))
TREES_DIR = os.path.join(RELEASE_DIR, "trees")
OUT_JSON = os.path.join(RELEASE_DIR, "atlas.json")

KEY_MAP = {
    "why": "why",
    "rule": "rule",
    "fail": "fail",
    "cost": "cost",
    "prompt": "prompt",
    "wiki": "wiki",
    "frontier": "frontier",
    "src": "src",
}

def slugify(text):
    s = text.lower().strip()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s or "term"

def parse_node_line(line):
    indent = len(line) - len(line.lstrip(" "))
    level = indent // 2 + 1
    body = line.lstrip(" ")[2:].strip()

    meta = {}
    while True:
        m = re.search(r"\s+\|\s+(why|rule|fail|cost|prompt|wiki|frontier|src)=([^|]+)$", body)
        if not m:
            break
        k, v = m.group(1), m.group(2).strip()
        meta[KEY_MAP[k]] = v
        body = body[:m.start()].strip()

    # Split name and definition on first ' | ' outside parentheses
    split_idx = -1
    paren_depth = 0
    for i in range(len(body) - 2):
        ch = body[i]
        if ch == "(":
            paren_depth += 1
        elif ch == ")" and paren_depth > 0:
            paren_depth -= 1
        if paren_depth == 0 and body[i:i+3] == " | ":
            split_idx = i
            break

    if split_idx != -1:
        name = body[:split_idx].strip()
        defn = body[split_idx+3:].strip()
    else:
        name = body.strip()
        defn = ""

    node = {
        "name": name,
        "definition": defn,
        "depth": level,
    }
    if meta.get("wiki"):
        w = meta["wiki"].replace(" ", "_")
        node["source"] = f"https://en.wikipedia.org/wiki/{urllib.parse.quote(w, safe='/:()_%-.,')}"
    elif meta.get("src"):
        node["source"] = meta["src"]
    for opt in ("why", "rule", "fail", "cost", "prompt", "frontier"):
        if meta.get(opt):
            node[opt] = meta[opt]
    node["children"] = []
    return level, node

def assign_ids(nodes, prefix, used_ids):
    for nd in nodes:
        base = f"{prefix}/{slugify(nd['name'])}"
        uid = base
        n = 2
        while uid in used_ids:
            uid = f"{base}-{n}"
            n += 1
        used_ids.add(uid)
        nd["id"] = uid
        assign_ids(nd["children"], uid, used_ids)

def parse_domain_file(path, used_ids):
    dom_id = None
    dom_name = ""
    overview = ""
    refs = []
    roots = []
    stack = []

    for ln in open(path, encoding="utf8").read().splitlines():
        if ln.startswith("# "):
            parts = ln[2:].split(" | ", 1)
            dom_id = parts[0].strip()
            dom_name = parts[1].strip() if len(parts) > 1 else dom_id
        elif ln.startswith("O | "):
            overview = ln[4:].strip()
        elif ln.startswith("R | "):
            t, u = ln[4:].rsplit(" | ", 1)
            refs.append({"title": t.strip(), "url": u.strip()})
        elif ln.lstrip(" ").startswith("- "):
            lvl, node = parse_node_line(ln)
            while stack and stack[-1][0] >= lvl:
                stack.pop()
            if not stack:
                roots.append(node)
            else:
                stack[-1][1]["children"].append(node)
            stack.append((lvl, node))

    assign_ids(roots, dom_id, used_ids)

    def stats(nodes):
        cnt = 0
        md = 0
        for nd in nodes:
            cnt += 1
            if nd["depth"] > md:
                md = nd["depth"]
            c2, m2 = stats(nd["children"])
            cnt += c2
            if m2 > md:
                md = m2
        return cnt, md

    tcnt, mdepth = stats(roots)
    return {
        "id": dom_id,
        "name": dom_name,
        "overview": overview,
        "refs": refs,
        "termCount": tcnt,
        "maxDepth": mdepth,
        "terms": roots,
    }

def main():
    tree_files = sorted(glob.glob(os.path.join(TREES_DIR, "*.tree")))
    if not tree_files:
        print(f"No .tree files found in {TREES_DIR}", file=sys.stderr)
        sys.exit(1)

    used_ids = set()
    domains = [parse_domain_file(tf, used_ids) for tf in tree_files]
    total_terms = sum(d["termCount"] for d in domains)
    max_depth = max(d["maxDepth"] for d in domains)

    payload = {
        "version": "1.0.0",
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "domainCount": len(domains),
        "termCount": total_terms,
        "maxDepth": max_depth,
        "domains": domains,
    }

    raw = json.dumps(payload, ensure_ascii=False, indent=2)
    open(OUT_JSON, "w", encoding="utf8").write(raw + "\n")
    print(f"Built {OUT_JSON}: {len(domains)} domains, {total_terms} terms, max depth L{max_depth} ({len(raw.encode('utf8')):,} bytes)")

if __name__ == "__main__":
    main()
