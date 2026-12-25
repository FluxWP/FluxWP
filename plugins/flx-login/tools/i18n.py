#!/usr/bin/env python3
"""Flux Login translations.

PHP texts are Turkish in the source; English comes from tools/en.json and is written to
languages/flx-login-en_US.{l10n.php,po,mo} and flx-login.pot. Every language without a pack shows English
(languages/locale-loader.php). GraphQL descriptions (includes/graphql) are English in the source and are not listed.
The settings screen (packages/modules/src/login) has English keys; Turkish comes from tools/screen-tr.json.

Usage: python3 plugins/flx-login/tools/i18n.py [--check]   (--check: exit 1 when something is missing or stale)
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PKG = os.path.dirname(HERE)
SCREEN = os.path.join(PKG, '../../packages/modules/src/login')
PHP = re.compile(r"\b(?:__|_e|esc_html__|esc_attr__|esc_html_e)\(\s*'((?:[^'\\]|\\.)*)'\s*,\s*'flx-login'")
JS = re.compile(r"""\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")""")
unq = lambda s: re.sub(r"\\(['\"\\])", r"\1", s)
po = lambda s: '"' + s.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n') + '"'
pq = lambda s: "'" + s.replace('\\', '\\\\').replace("'", "\\'") + "'"


def php_strings():
    out = []
    for d, dirs, files in os.walk(PKG):
        dirs[:] = sorted(x for x in dirs if x not in ('tools', 'languages', 'flx-brand', 'assets', 'docs', 'tests', 'graphql'))
        for f in sorted(files):
            if f.endswith('.php'):
                out += [unq(m) for m in PHP.findall(open(os.path.join(d, f), encoding='utf-8').read())]
    return list(dict.fromkeys(out))


def screen_strings():
    src = open(os.path.join(SCREEN, 'LoginScreen.tsx'), encoding='utf-8').read()
    return list(dict.fromkeys(unq(a or b) for a, b in JS.findall(src)))


def main():
    check = '--check' in sys.argv
    en = json.load(open(os.path.join(HERE, 'en.json'), encoding='utf-8'))
    tr = json.load(open(os.path.join(HERE, 'screen-tr.json'), encoding='utf-8'))
    php, screen = php_strings(), screen_strings()
    bad = ['en.json: ' + s for s in php if not en.get(s)] + ['screen-tr.json: ' + s for s in screen if not tr.get(s)]
    bad += ['unused in en.json: ' + s for s in en if s not in php] + ['unused in screen-tr.json: ' + s for s in tr if s not in screen]
    ph = lambda s: sorted(re.findall(r'%(?:\d+\$)?[sd]|\{\w+\}', s))
    bad += ['placeholders differ: ' + s for d in (en, tr) for s, v in d.items() if v and ph(s) != ph(v)]
    if bad:
        print('\n'.join(bad))
        sys.exit(1)
    head = 'msgid ""\nmsgstr ""\n"Content-Type: text/plain; charset=UTF-8\\n"\n"Language: %s\\n"\n"Plural-Forms: nplurals=2; plural=(n != 1);\\n"\n'
    files = {
        'languages/flx-login.pot': head % 'tr_TR' + ''.join('\nmsgid %s\nmsgstr ""\n' % po(s) for s in php),
        'languages/flx-login-en_US.po': head % 'en_US' + ''.join('\nmsgid %s\nmsgstr %s\n' % (po(s), po(en[s])) for s in php),
        'languages/flx-login-en_US.l10n.php': "<?php\nreturn array(\n\t'language'     => 'en_US',\n\t'plural-forms' => 'nplurals=2; plural=(n != 1);',\n\t'messages'     => array(\n"
        + ''.join('\t\t%s => %s,\n' % (pq(s), pq(en[s])) for s in php) + '\t),\n);\n',
        os.path.relpath(os.path.join(SCREEN, 'i18n/tr.json'), PKG): json.dumps({s: tr[s] for s in screen}, ensure_ascii=False, indent=1) + '\n',
    }
    for rel, body in files.items():
        path = os.path.join(PKG, rel)
        if check:
            if not os.path.exists(path) or open(path, encoding='utf-8').read() != body:
                print('stale: ' + rel)
                sys.exit(1)
        else:
            open(path, 'w', encoding='utf-8').write(body)
    if not check:
        base = os.path.join(PKG, 'languages/flx-login-en_US')
        subprocess.run(['msgfmt', '-o', base + '.mo', base + '.po'], check=True)
    print('%d PHP texts, %d screen texts' % (len(php), len(screen)))


main()
