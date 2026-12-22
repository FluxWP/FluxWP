#!/usr/bin/env python3
"""Flux Chat translations. Source strings are English (PHP __() and the t() / tn() of the admin screens).

The packs stay as they are: this only adds what is missing. New texts are written in tools/translations.json:
{ "English": { "tr": "…", "de": "…", … } }. A plural is "one\\u0000many"; its translation has the forms of the language.

Writes, for every language:
  languages/flx-chat.pot, languages/flx-chat-<locale>.{po,mo,l10n.php}, languages/messages.<locale>.json
  packages/modules/src/chat-admin/i18n/<lang>.json   the settings, reports and assistant screens

includes/graphql/ is left out: its strings describe the schema for developers and stay English.

Usage: python3 plugins/flx-chat/tools/i18n.py [--check | --missing]
  --check    writes nothing; exit 1 when a text has no translation, or a placeholder differs
  --missing  prints the untranslated texts as JSON
"""
import json, os, re, struct, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(PKG))
LANG = os.path.join(PKG, 'languages')
SCREEN = os.path.join(REPO, 'packages/modules/src/chat-admin')
DOMAIN = 'flx-chat'
LOCALES = {'en': 'en_US', 'tr': 'tr_TR', 'de': 'de_DE', 'es': 'es_ES', 'fr': 'fr_FR', 'pt-br': 'pt_BR', 'ja': 'ja', 'zh': 'zh_CN', 'ar': 'ar', 'ru': 'ru_RU'}
STR = r"""(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")"""
SINGLE = re.compile(r"\b(?:__|_e|esc_html__|esc_attr__|esc_html_e|esc_attr_e)\(\s*" + STR + r"\s*,\s*'" + DOMAIN + "'", re.S)
PLURAL = re.compile(r"\b_n\(\s*" + STR + r"\s*,\s*" + STR + r"\s*,[^;]*?'" + DOMAIN + "'", re.S)
JS_T = re.compile(r"\bt\(\s*" + STR, re.S)
JS_TN = re.compile(r"\btn\(\s*" + STR + r"\s*,\s*" + STR, re.S)
HOLDER = re.compile(r'%(?:\d+\$)?[sd]|\{[a-z_]+\}')


def text(m, i, js=False):
    single, double = m.group(i), m.group(i + 1)
    if single is not None:
        out = re.sub(r"\\(['\\])", r'\1', single)
        return out.replace('\\n', '\n') if js else out
    return json.loads('"' + double.replace('\\$', '$') + '"')


def sources(root, ext, skip=()):
    for d, dirs, files in os.walk(root):
        dirs[:] = sorted(x for x in dirs if x not in skip)
        for f in sorted(files):
            if f.endswith(ext):
                yield open(os.path.join(d, f), encoding='utf-8').read()


def php_strings():
    out = {}
    for src in sources(PKG, '.php', ('tools', 'languages', 'flx-brand', 'assets', 'docs', 'graphql')):
        for m in PLURAL.finditer(src):
            out[text(m, 1) + '\0' + text(m, 3)] = 1
        for m in SINGLE.finditer(src):
            out[text(m, 1)] = 1
    return list(out)


def screen_strings():
    out = {}
    for src in sources(SCREEN, ('.ts', '.tsx'), ('i18n',)):
        for m in JS_TN.finditer(src):
            out[text(m, 1, True) + '\0' + text(m, 3, True)] = 1
        for m in JS_T.finditer(src):
            out[text(m, 1, True)] = 1
    return sorted(out)


def pack(locale):
    path = os.path.join(LANG, '%s-%s.l10n.php' % (DOMAIN, locale))
    return json.loads(subprocess.run(['php', '-r', 'echo json_encode(include $argv[1]);', path], capture_output=True, text=True, check=True).stdout)


def read(path):
    return json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}


def po_q(s):
    return json.dumps(s, ensure_ascii=False)


def php_q(s):
    return ' . "\\0" . '.join("'" + p.replace('\\', '\\\\').replace("'", "\\'") + "'" for p in s.split('\0'))


def po_rows(rows):
    out = ''
    for k, v in rows:
        if '\0' in k:
            one, many = k.split('\0')
            forms = v.split('\0') if v else ['', '']
            out += '\nmsgid %s\nmsgid_plural %s\n' % (po_q(one), po_q(many)) + ''.join('msgstr[%d] %s\n' % (i, po_q(x)) for i, x in enumerate(forms))
        else:
            out += '\nmsgid %s\nmsgstr %s\n' % (po_q(k), po_q(v))
    return out


def append(path, extra, before=''):
    src = open(path, encoding='utf-8').read()
    if not extra:
        return
    at = src.rindex(before) if before else len(src)
    head = src[:at] if before else src.rstrip('\n') + '\n'
    open(path, 'w', encoding='utf-8').write(head + extra + src[at:])


def write_mo(path, locale, forms, rows):
    header = 'Content-Type: text/plain; charset=UTF-8\nLanguage: %s\nPlural-Forms: %s\n' % (locale, forms)
    # gettext looks a plural up by its singular alone, but the key holds both, NUL separated.
    items = [('', header)] + sorted(rows, key=lambda r: r[0].encode())
    ids, strs, offs = b'', b'', []
    for k, v in items:
        kb, vb = k.encode(), v.encode()
        offs.append((len(ids), len(kb), len(strs), len(vb)))
        ids += kb + b'\0'
        strs += vb + b'\0'
    n = len(items)
    at = 28 + 16 * n
    out = struct.pack('<Iiiiiii', 0x950412DE, 0, n, 28, 28 + n * 8, 0, at)
    out += b''.join(struct.pack('<ii', o[1], o[0] + at) for o in offs)
    out += b''.join(struct.pack('<ii', o[3], o[2] + at + len(ids)) for o in offs)
    open(path, 'wb').write(out + ids + strs)


def main():
    php, screen = php_strings(), screen_strings()
    new = read(os.path.join(HERE, 'translations.json'))
    packs, dicts, missing, wrong = {}, {}, {}, []
    for lang, locale in LOCALES.items():
        packs[lang] = pack(locale)
        old = packs[lang]['messages']
        added = {k: v[lang] for k, v in new.items() if lang in v}
        find = (lambda k: old.get(k) or k) if lang == 'en' else (lambda k: old.get(k) or added.get(k))
        want = list(dict.fromkeys(php + screen))
        packs[lang]['new'] = {k: find(k) for k in want if k not in old and find(k)}
        dicts[lang] = {k: find(k) for k in screen if find(k)}
        for k in want:
            v = find(k)
            if not v:
                missing.setdefault(k, []).append(lang)
            elif '\0' not in k and k in added and set(HOLDER.findall(v)) != set(HOLDER.findall(k)):
                wrong.append('%s: %s => %s' % (lang, k, v))
    if '--missing' in sys.argv:
        print(json.dumps(missing, ensure_ascii=False, indent=1))
        return
    for w in wrong:
        print('Placeholder differs:', w)
    if missing:
        print('%d texts are not translated everywhere (see --missing)' % len(missing))
    print('%d PHP and %d screen texts, %d languages' % (len(php), len(screen), len(LOCALES)))
    if '--check' in sys.argv:
        stale = [k for lang in LOCALES for k in packs[lang]['new']]
        if stale:
            print('%d texts are not in the packs yet: run without --check' % len(set(stale)))
        sys.exit(1 if missing or wrong or stale else 0)

    pot = os.path.join(LANG, DOMAIN + '.pot')
    have = open(pot, encoding='utf-8').read()
    append(pot, po_rows([(k, '') for k in dict.fromkeys(php + screen) if '\nmsgid %s\n' % po_q(k.split('\0')[0]) not in have]))
    for lang, locale in LOCALES.items():
        p = packs[lang]
        rows = list(p['new'].items())
        base = os.path.join(LANG, '%s-%s' % (DOMAIN, locale))
        if rows:
            append(base + '.po', po_rows(rows))
            append(base + '.l10n.php', ''.join('  %s => %s,\n' % (php_q(k), php_q(v)) for k, v in rows), ' ),\n')
            write_mo(base + '.mo', locale, p['plural-forms'], list({**p['messages'], **p['new']}.items()))
            path = os.path.join(LANG, 'messages.%s.json' % ('en' if lang == 'en' else locale))
            data = read(path)
            data['messages'].update(p['new'])
            open(path, 'w', encoding='utf-8').write(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
        if lang != 'en':
            with open(os.path.join(SCREEN, 'i18n', lang + '.json'), 'w', encoding='utf-8') as f:
                f.write(json.dumps(dicts[lang], ensure_ascii=False, indent=2) + '\n')


main()
