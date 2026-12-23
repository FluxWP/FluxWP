#!/usr/bin/env python3
"""Deletes old GitHub releases: the newest N versions of every package stay.

  bin/prune-releases.py [--repo OWNER/NAME] [--keep 5] [--only slug,slug] [--apply] [--sleep SECONDS]

Without --apply it only lists. Only releases tagged <slug>-v<version> are looked at; every other tag stays.
Git tags are never deleted: an old version can be built again from its tag.
Needs the gh CLI (GH_TOKEN with contents: write). Called by .github/workflows/release.yml after a release.
"""
import argparse
import json
import re
import subprocess
import sys
import time

TAG = re.compile(r"^([a-z0-9][a-z0-9-]*?)-v(\d+(?:\.\d+)*)(-[0-9A-Za-z.-]+)?$")


def gh(*args):
    return subprocess.run(["gh", *args], capture_output=True, text=True)


def order(version, pre):
    """Sort key: 1.10.0 after 1.9.0, and 1.2.0-beta.1 before 1.2.0."""
    parts = [int(p) for p in version.split(".")]
    parts += [0] * (4 - len(parts))
    tail = [(0, int(p), "") if p.isdigit() else (1, 0, p) for p in re.split(r"[.-]", pre[1:])] if pre else []
    return (parts, 0 if pre else 1, tail)


def pick(releases, keep, only=()):
    """Releases to delete, oldest first. releases: [{id, tag_name, draft}]"""
    groups = {}
    for r in releases:
        m = TAG.match(r["tag_name"])
        if not m or r.get("draft") or (only and m.group(1) not in only):
            continue
        groups.setdefault(m.group(1), []).append((order(m.group(2), m.group(3) or ""), r["id"], r["tag_name"]))
    out = []
    for slug in sorted(groups):
        out += sorted(groups[slug])[:-keep]
    return [(rid, tag) for _, rid, tag in out]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default="")
    ap.add_argument("--keep", type=int, default=5)
    ap.add_argument("--only", default="")
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--sleep", type=float, default=1.0)
    a = ap.parse_args()
    if a.keep < 1:
        ap.error("--keep must be at least 1")
    repo = a.repo or gh("repo", "view", "--json", "nameWithOwner", "-q", ".nameWithOwner").stdout.strip()
    r = gh("api", "--paginate", f"repos/{repo}/releases?per_page=100", "--jq", ".[] | {id, tag_name, draft} | tojson")
    if r.returncode:
        sys.exit(f"Releases could not be read: {r.stderr.strip()}")
    releases = [json.loads(line) for line in r.stdout.splitlines() if line]
    old = pick(releases, a.keep, tuple(s for s in a.only.split(",") if s))
    print(f"{repo}: {len(releases)} releases, {len(old)} older than the newest {a.keep} of their package")
    failed = 0
    for rid, tag in old:
        if not a.apply:
            print("  would delete", tag)
            continue
        for wait in (0, 60, 300, 900):
            time.sleep(wait or a.sleep)
            d = gh("api", "-X", "DELETE", f"repos/{repo}/releases/{rid}")
            if d.returncode == 0 or "404" in d.stderr:
                print("  deleted", tag, flush=True)
                break
            if "rate limit" not in d.stderr.lower() and "403" not in d.stderr and "429" not in d.stderr:
                failed += 1
                print("  FAILED", tag, d.stderr.strip()[:200], flush=True)
                break
        else:
            sys.exit(f"Stopped at {tag}: GitHub keeps limiting the requests. Run it again later.")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
