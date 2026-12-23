#!/usr/bin/env python3
"""Theme CSS and JS builder. No dependencies (Python 3.8+).

  python3 themes/fluxwp/tools/css.py            build assets/css/parts/*.min.css, theme.min.css, assets/js/*.min.js and parts.php
  python3 themes/fluxwp/tools/css.py --check    fail when a built file is out of date, a rule has no trigger or a budget is exceeded
  python3 themes/fluxwp/tools/css.py --sizes    print the size of every part

Source: assets/css/parts/*.css. The header comment of a part says when it loads:

  /*! part: cards
   * needs: flx-card is-style-flx-card      any of these in the page's HTML (or body classes) loads the part
   * js: flx-inf                            classes a script adds; the script only runs where the part is loaded
   * lazy                                   printed switched off; the script switches it on before the window opens
   * always                                 loaded on every page
   */

"needs" words are matched as text ("flx-card" also finds "flx-card__body"); "=woocommerce" means exactly that class.
--check makes sure that no rule of a part can match on a page without one of its words, so leaving the part out never
changes how a page looks. ORDER is the cascade: never reorder it without running tools/tests/theme/compare.mjs.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = os.path.join(ROOT, "assets", "css")
PARTS = os.path.join(CSS, "parts")
JS = os.path.join(ROOT, "assets", "js")
ORDER = ["base", "icons", "cards", "slider", "sections", "page", "post", "news", "video", "donate", "legal", "table",
         "about", "contact", "search", "cookie", "woo", "shop", "cart", "account", "login", "pay", "auth", "end"]
BUDGET = {"base": 45 * 1024}
JS_BUDGET = {"main": 8 * 1024}


class Fail(Exception):
    pass


def tokens(css):
    """Yields (kind, text): comment, string (also url(...)), or one character."""
    i, n = 0, len(css)
    while i < n:
        c = css[i]
        if css.startswith("/*", i):
            j = css.find("*/", i + 2)
            if j < 0:
                raise Fail("unclosed comment")
            yield "comment", css[i:j + 2]
            i = j + 2
        elif c in "\"'":
            j = i + 1
            while j < n and css[j] != c:
                j += 2 if css[j] == "\\" else 1
            yield "string", css[i:j + 1]
            i = j + 1
        elif css[i:i + 4].lower() == "url(" and re.match(r"url\(\s*[^\"'\s]", css[i:i + 8], re.I):
            j = css.find(")", i)
            yield "string", css[i:j + 1]
            i = j + 1
        else:
            yield "char", c
            i += 1


def parse(css):
    """[(prelude, block or list of children)]; declarations stay as one text."""
    root, stack, buf = [], [], []
    cur = root
    for kind, t in tokens(css):
        if kind == "comment":
            buf.append(" ")
        elif kind == "char" and t == "{":
            node = ["".join(buf).strip(), []]
            cur.append(node)
            stack.append(cur)
            cur, buf = node[1], []
        elif kind == "char" and t == "}":
            text = "".join(buf).strip()
            if text:
                cur.append(text)
            if not stack:
                raise Fail("extra }")
            cur, buf = stack.pop(), []
        elif kind == "char" and t == ";" and not stack:
            cur.append("".join(buf).strip() + ";")
            buf = []
        else:
            buf.append(t)
    if stack:
        raise Fail("unclosed {")
    if "".join(buf).strip():
        raise Fail("text outside a rule: " + "".join(buf).strip()[:60])
    return root


def outside(text, fn):
    """Applies fn to everything except strings and url()."""
    out, buf = [], []
    for kind, t in tokens(text):
        if kind == "char":
            buf.append(t)
            continue
        out.append(fn("".join(buf)))
        buf = []
        if kind == "string":
            out.append(t)
    out.append(fn("".join(buf)))
    return "".join(out)


def split_top(text, sep):
    """Splits on sep outside strings and brackets."""
    out, buf, depth = [], [], 0
    for kind, t in tokens(text):
        if kind == "char":
            if t in "([":
                depth += 1
            elif t in ")]":
                depth -= 1
            elif t == sep and not depth:
                out.append("".join(buf))
                buf = []
                continue
        buf.append(t)
    out.append("".join(buf))
    return out


def min_prelude(text):
    text = outside(text, lambda s: re.sub(r"\s+", " ", s)).strip()
    if text.startswith("@"):
        return outside(text, lambda s: re.sub(r"\s*,\s*", ",", re.sub(r":\s+", ":", s)))
    return outside(text, lambda s: re.sub(r"\s*([,>~])\s*", r"\1", re.sub(r"\(\s+|\s+\)", lambda m: m.group().strip(), s)))


def min_decls(text):
    out = []
    for d in split_top(text, ";"):
        if not d.strip():
            continue
        name, _, value = d.partition(":")
        value = outside(value, lambda s: re.sub(r"\s*,\s*", ",", re.sub(r"\s+", " ", s))).strip()
        value = re.sub(r"\s*!\s*important", "!important", value)
        out.append(name.strip() + ":" + value)
    return ";".join(out)


def is_keyframes(prelude):
    return bool(re.match(r"@(-\w+-)?keyframes\b", prelude))


def minify_nodes(nodes):
    out = []
    for i, n in enumerate(nodes):
        if isinstance(n, str):
            out.append(min_decls(n) if not n.startswith("@") else min_prelude(n))
            continue
        body = minify_nodes(n[1])
        out.append(min_prelude(n[0]) + "{" + body + "}")
    return "".join(out)


def minify(css):
    return minify_nodes(parse(css))


def rules(nodes, at=()):
    for n in nodes:
        if isinstance(n, str) or is_keyframes(n[0]):
            continue
        if n[0].startswith("@"):
            yield from rules(n[1], at + (n[0],))
        else:
            yield n[0], "".join(x for x in n[1] if isinstance(x, str)), at


def head(name, css):
    m = re.match(r"\s*/\*!(.*?)\*/", css, re.S)
    if not m:
        raise Fail("%s.css has no header" % name)
    info = {"part": "", "needs": [], "js": [], "lazy": False, "always": False}
    for line in m.group(1).splitlines():
        line = line.strip().lstrip("*").strip()
        k, _, v = line.partition(":")
        if k == "part":
            info["part"] = v.strip()
        elif k in ("needs", "js"):
            info[k] += v.split()
        elif line in ("lazy", "always"):
            info[line] = True
    if info["part"] != name:
        raise Fail("%s.css: header says part: %s" % (name, info["part"]))
    return info


def matches(word, need):
    return word == need[1:] if need.startswith("=") else need in word


def triggered(selector, needs):
    """True when the selector cannot match without one of the words (class, id or attribute value)."""
    s = re.sub(r":not\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)", "", selector)
    while True:
        m = re.search(r":(?:is|where|has)\(", s)
        if not m:
            break
        d, i = 1, m.end()
        while d:
            d += {"(": 1, ")": -1}.get(s[i], 0)
            i += 1
        if all(triggered(x, needs) for x in split_top(s[m.end():i - 1], ",")):
            return True
        s = s[:m.start()] + s[i:]
    words = [a or b for a, b in re.findall(r"\.([\w-]+)|#([\w-]+)", s)] + re.findall(r"\[[^\]]*?[\"']([\w-]+)[\"']", s)
    return any(matches(w, n) for w in words for n in needs)


def check_part(name, info, tree):
    bad = []
    needs, js = info["needs"], info["js"]
    if info["always"]:
        return bad
    for sel, body, _ in rules(tree):
        if re.fullmatch(r"\s*(:root|html)\s*", sel) and re.fullmatch(r"(\s*--[\w-]+\s*:.*)", body.strip(), re.S):
            continue  # only defines variables
        for s in split_top(sel, ","):
            if not triggered(s, needs + js):
                bad.append("%s.css: no trigger for %s" % (name, s.strip()))
    return bad


def min_js(src):
    """Safe JS shortening: drops comments that stand on their own lines, indentation and empty lines."""
    out, block = [], False
    for line in src.splitlines():
        t = line.strip()
        if block:
            if "*/" in t:
                block = False
            continue
        if t.startswith("/*"):
            if "*/" not in t:
                block = True
                continue
            if t.endswith("*/"):
                continue
        if not t or t.startswith("//"):
            continue
        t = re.sub(r"\s+//\s[^'\"`]*$", "", t)
        # A line break after these never ends a statement; lines with "//" keep it.
        out.append(t if re.search(r"[{;,(\[]$", t) and "//" not in t else t + "\n")
    return "".join(out).rstrip("\n") + "\n"


def build():
    files, manifest, problems, full, sizes = {}, [], [], [], {}
    have = sorted(f[:-4] for f in os.listdir(PARTS) if f.endswith(".css") and not f.endswith(".min.css"))
    if sorted(ORDER) != have:
        raise Fail("ORDER and assets/css/parts differ: %s" % sorted(set(ORDER) ^ set(have)))
    defs, uses, keys = {}, {}, {}
    for name in ORDER:
        with open(os.path.join(PARTS, name + ".css"), encoding="utf-8") as f:
            src = f.read()
        info, tree = head(name, src), parse(src)
        problems += check_part(name, info, tree)
        css = minify_nodes(tree)
        files[os.path.join(PARTS, name + ".min.css")] = css + "\n"
        full.append(css)
        sizes[name] = len(css.encode())
        defs[name] = set(re.findall(r"(?<![\w-])(--flx-[\w-]+)\s*:", css))
        uses[name] = set(re.findall(r"var\(\s*(--flx-[\w-]+)\s*\)", css))
        keys[name] = (set(re.findall(r"@keyframes ([\w-]+)", css)), set(re.findall(r"animation(?:-name)?:[^;}]*?(flx-[\w-]+)", css)))
        manifest.append((name, info, sizes[name]))
        if name in BUDGET and sizes[name] > BUDGET[name]:
            problems.append("%s.min.css is %d bytes, budget %d" % (name, sizes[name], BUDGET[name]))
    always = [n for n, i, _ in manifest if i["always"]]
    for name in ORDER:
        known = set().union(*(defs[a] for a in always + [name]))
        for v in sorted(uses[name] - known - {"--flx-icon", "--flx-t-read", "--flx-fill", "--flx-header-h"}):
            problems.append("%s.css uses %s, which it does not define" % (name, v))
        frames = set().union(*(keys[a][0] for a in always + [name]))
        for v in sorted(keys[name][1] - frames):
            problems.append("%s.css uses @keyframes %s, which it does not define" % (name, v))
    files[os.path.join(CSS, "theme.min.css")] = "".join(full).replace("url(\"../../", "url(\"../") + "\n"  # one folder up

    for f in sorted(os.listdir(JS)):
        if f.endswith(".js") and not f.endswith(".min.js") and f != "bloklar.js":
            with open(os.path.join(JS, f), encoding="utf-8") as h:
                js = min_js(h.read())
            files[os.path.join(JS, f[:-3] + ".min.js")] = js
            sizes["js/" + f[:-3]] = len(js.encode())
            limit = JS_BUDGET.get(f[:-3])
            if limit and len(js.encode()) > limit:
                problems.append("%s is %d bytes, budget %d" % (f, len(js.encode()), limit))

    q = lambda s: "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"
    php = ["<?php", "/** Built by tools/css.py from the headers of assets/css/parts/*.css; do not edit. */", "defined( 'ABSPATH' ) || exit;", "return array("]
    for name, info, size in manifest:
        mode = "always" if info["always"] else "lazy" if info["lazy"] else "auto"
        php.append("\t%s => array( 'mode' => %s, 'size' => %d, 'needs' => array(%s) )," % (
            q(name), q(mode), size, (" " + ", ".join(q(n) for n in info["needs"]) + " ") if info["needs"] else ""))
    php += [");", ""]
    files[os.path.join(PARTS, "parts.php")] = "\n".join(php)
    return files, problems, sizes


def main():
    try:
        files, problems, sizes = build()
    except Fail as e:
        print("css.py: %s" % e)
        return 1
    if "--sizes" in sys.argv:
        for k, v in sizes.items():
            print("%-14s %7d" % (k, v))
        print("%-14s %7d" % ("all css", sum(v for k, v in sizes.items() if not k.startswith("js/"))))
    if "--check" in sys.argv:
        for path, text in files.items():
            old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
            if old != text:
                problems.append("%s is out of date, run tools/css.py" % os.path.relpath(path, ROOT))
    else:
        for path, text in files.items():
            with open(path, "w", encoding="utf-8") as f:
                f.write(text)
    for p in problems:
        print("css.py: " + p)
    if not problems:
        print("css.py: %s, %d parts, base %d bytes, all %d bytes" % (
            "up to date" if "--check" in sys.argv else "built", len(ORDER), sizes["base"], sum(v for k, v in sizes.items() if not k.startswith("js/"))))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
