#!/usr/bin/env python3
"""FluxWP Panel translations. Source strings are English (PHP __() and the React screens' t() / tn()).

Reads the existing packs, the screen dictionaries and tools/translations.json, which holds the strings that
are newer than the packs: { "English": { "tr": "…", "de": "…", … } }. A plural is "one\\u0000many".

Writes, for every language:
  languages/flx-setup.pot
  languages/flx-setup-<locale>.{po,mo,l10n.php}
  languages/messages.<locale>.json
  packages/modules/src/setup/i18n/<lang>.json

Strings of the packs that this scan does not see are kept while the package's PHP still has them (another call
form, a text translated later); the others are dropped.
includes/graphql/ is left out: its strings describe the schema for developers and stay English.

Usage: python3 plugins/flx-setup/tools/i18n.py [--check | --missing]
  --check    exit 1 when a string has no translation in a language, or a placeholder differs
  --missing  print the untranslated strings as JSON
"""
import json, os, re, struct, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
REPO = os.path.dirname(os.path.dirname(PKG))
LANG = os.path.join(PKG, 'languages')
SCREEN = os.path.join(REPO, 'packages/modules/src/setup')
DOMAIN = 'flx-setup'
LOCALES = {'en': 'en_US', 'tr': 'tr_TR', 'de': 'de_DE', 'es': 'es_ES', 'fr': 'fr_FR', 'pt-br': 'pt_BR', 'ja': 'ja', 'zh': 'zh_CN', 'ar': 'ar', 'ru': 'ru_RU'}
STR = r"""(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")"""
SINGLE = re.compile(r"\b(?:__|_e|esc_html__|esc_attr__|esc_html_e|esc_attr_e)\(\s*" + STR + r"\s*,\s*'" + DOMAIN + "'", re.S)
PLURAL = re.compile(r"\b_n\(\s*" + STR + r"\s*,\s*" + STR + r"\s*,[^;]*?'" + DOMAIN + "'", re.S)
JS_T = re.compile(r"\b(?:t|msg)\(\s*" + STR, re.S)
JS_TN = re.compile(r"\btn\(\s*" + STR + r"\s*,\s*" + STR, re.S)
HOLDER = re.compile(r'%(?:\d+\$)?[sd]|\{[a-z_]+\}')


def text(m, i):
    single, double = m.group(i), m.group(i + 1)
    if single is not None:
        return re.sub(r"\\(['\\])", r'\1', single)
    return json.loads('"' + double.replace('\\$', '$') + '"')


def php_strings():
    out = {}
    for d, dirs, files in os.walk(PKG):
        dirs[:] = sorted(x for x in dirs if x not in ('tools', 'languages', 'flx-brand', 'assets', 'docs', 'graphql'))
        for f in sorted(files):
            if f.endswith('.php'):
                src = open(os.path.join(d, f), encoding='utf-8').read()
                for m in PLURAL.finditer(src):
                    out[text(m, 1) + '\0' + text(m, 3)] = 1
                for m in SINGLE.finditer(src):
                    out[text(m, 1)] = 1
    return list(out)


def php_text():
    """All PHP of the package as one text, quotes unescaped."""
    out = []
    for d, dirs, files in os.walk(PKG):
        dirs[:] = [x for x in dirs if x not in ('tools', 'languages', 'assets')]
        out += [open(os.path.join(d, f), encoding='utf-8').read() for f in files if f.endswith('.php')]
    return re.sub(r"""\\(['"\\])""", r'\1', '\n'.join(out))


def screen_strings():
    out = {}
    for d, _, files in os.walk(SCREEN):
        for f in sorted(files):
            if f.endswith(('.ts', '.tsx')):
                src = open(os.path.join(d, f), encoding='utf-8').read()
                for m in JS_TN.finditer(src):
                    out[text(m, 1) + '\0' + text(m, 3)] = 1
                for m in JS_T.finditer(src):
                    out[text(m, 1)] = 1
    return sorted(out)


def l10n(locale):
    path = os.path.join(LANG, '%s-%s.l10n.php' % (DOMAIN, locale))
    out = subprocess.run(['php', '-r', 'echo json_encode(include $argv[1]);', path], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def json_path(lang):
    return os.path.join(LANG, 'messages.%s.json' % ('en' if lang == 'en' else LOCALES[lang]))


def screen_path(lang):
    return os.path.join(SCREEN, 'i18n', lang + '.json')


def read(path):
    return json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}


def po_q(s):
    return json.dumps(s, ensure_ascii=False)


def php_q(s):
    return ' . chr(0) . '.join("'" + p.replace('\\', '\\\\').replace("'", "\\'") + "'" for p in s.split('\0'))


def header(locale, plural):
    return 'Content-Type: text/plain; charset=UTF-8\nLanguage: %s\nPlural-Forms: %s\n' % (locale, plural)


def forms(value, plural):
    """As many plural forms as the language has; a missing one repeats the last."""
    have = value.split('\0')
    want = int(re.search(r'nplurals=(\d+)', plural).group(1))
    return '\0'.join((have + have[-1:] * want)[:want])


def write_po(path, locale, plural, rows):
    with open(path, 'w', encoding='utf-8') as f:
        f.write('msgid ""\nmsgstr ' + po_q(header(locale, plural)) + '\n')
        for k, v in rows:
            context, _, k = k.rpartition('\x04')
            if context:
                f.write('\nmsgctxt %s' % po_q(context))
            if '\0' in k:
                one, many = k.split('\0')
                parts = v.split('\0') if v else ['', '']
                f.write('\nmsgid %s\nmsgid_plural %s\n' % (po_q(one), po_q(many)))
                f.write(''.join('msgstr[%d] %s\n' % (i, po_q(p)) for i, p in enumerate(parts)))
            else:
                f.write('\nmsgid %s\nmsgstr %s\n' % (po_q(k), po_q(v)))


def write_mo(path, locale, plural, rows):
    items = [('', header(locale, plural))] + sorted(rows)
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
    known, source = {*php, *screen}, php_text()
    kept = {}
    packs, plurals, dicts, missing, wrong = {}, {}, {}, {}, []
    for lang, locale in LOCALES.items():
        added = {k: v[lang] for k, v in new.items() if lang in v}
        pack = l10n(locale)
        plurals[lang] = pack['plural-forms']
        old = {**read(json_path(lang)).get('messages', {}), **pack['messages']}
        for k in old:
            if k not in kept:
                kept[k] = k in known or k.split('\x04')[-1].split('\0')[0] in source
        old = {k: v for k, v in old.items() if kept[k]}
        shown = read(screen_path(lang))
        if lang == 'en':
            packs[lang] = {**old, **{k: k for k in php}}
            dicts[lang] = {}  # The key is the English text.
            continue
        packs[lang] = {**old, **{k: shown[k] for k in php if k not in old and k in shown}, **{k: v for k, v in added.items() if k in php or k in old}}
        dicts[lang] = {k: v for k in screen for v in [added.get(k) or shown.get(k) or old.get(k)] if v}
        for k in php:
            if not packs[lang].get(k):
                missing.setdefault(k, []).append(lang)
        for k in screen:
            if not dicts[lang].get(k):
                missing.setdefault(k, []).append(lang)
        for k, v in [(k, packs[lang].get(k)) for k in php] + list(dicts[lang].items()):
            # The singular may leave its number out ("one person").
            if v and '\0' not in k and set(HOLDER.findall(v)) != set(HOLDER.findall(k)):
                wrong.append('%s: %s => %s' % (lang, k, v))
    if '--missing' in sys.argv:
        print(json.dumps(missing, ensure_ascii=False, indent=1))
        return
    for w in wrong:
        print('Placeholder differs:', w)
    if missing:
        print('%d strings are not translated everywhere (see --missing)' % len(missing))
    if '--check' in sys.argv:
        print('%d PHP and %d screen strings, %d languages' % (len(php), len(screen), len(LOCALES)))
        sys.exit(1 if missing or wrong else 0)

    write_po(os.path.join(LANG, DOMAIN + '.pot'), 'en_US', plurals['en'], [(k, '') for k in php])
    for lang, locale in LOCALES.items():
        rows = {**{k: packs[lang][k] for k in php if packs[lang].get(k)}, **packs[lang]}
        plural = plurals[lang]
        rows = {k: forms(v, plural) if '\0' in k else v for k, v in rows.items()}
        base = os.path.join(LANG, '%s-%s' % (DOMAIN, locale))
        write_po(base + '.po', locale, plural, list(rows.items()))
        write_mo(base + '.mo', locale, plural, list(rows.items()))
        with open(base + '.l10n.php', 'w', encoding='utf-8') as f:
            f.write("<?php\nreturn array(\n 'language' => '%s',\n 'plural-forms' => '%s',\n 'messages' => array(\n" % (locale, plural))
            f.write(''.join('  %s => %s,\n' % (php_q(k), php_q(v)) for k, v in rows.items()))
            f.write(' ),\n);\n')
        pack = read(json_path(lang))
        pack['messages'] = rows
        for path, data in ((json_path(lang), pack), (screen_path(lang), dicts[lang])):
            with open(path, 'w', encoding='utf-8') as f:
                f.write(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    print('%d PHP and %d screen strings, %d languages' % (len(php), len(screen), len(LOCALES)))


main()
