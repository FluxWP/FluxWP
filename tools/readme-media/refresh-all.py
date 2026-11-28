#!/usr/bin/env python3
"""Refresh every package's screenshots and walkthroughs in one go (the periodic "general check").

  python3 tools/readme-media/refresh-all.py --env /abs/capture-work/capture-env.json
  python3 tools/readme-media/refresh-all.py --env ... --only flx-forms flx-seo      # a few packages
  python3 tools/readme-media/refresh-all.py --env ... --no-tour --language en        # screenshots only

Per package: runs the recipe's seed files, captures (capture-package.py), then regenerates the Updater
previews. Packages that have no recipe in cfg/ are listed at the end: add a cfg/<slug>.json for them.
Prepare the capture site first (setup-docker.py, see README.md). Logs go to <work>/logs/.
"""
import argparse, json, subprocess, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SKIP = {'flx-migrate', 'flx-donate-co'}  # recipes that are not packages of their own


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--env', type=Path, required=True, help='capture-env.json written by setup-docker.py')
    p.add_argument('--only', nargs='*', default=[], help='package slugs; default all recipes')
    p.add_argument('--language', action='append', default=[], help='en (default), tr; repeat for both')
    p.add_argument('--no-tour', action='store_true')
    p.add_argument('--no-previews', action='store_true', help='skip export-updater-previews.py')
    a = p.parse_args()

    env = json.loads(a.env.read_text())
    work = Path(env['WPENV'])
    logs = work / 'logs'
    logs.mkdir(exist_ok=True)
    php = env['MEDIA_PHP']
    recipes = sorted(c for c in (HERE / 'cfg').glob('*.json') if c.stem not in SKIP)
    if a.only:
        recipes = [c for c in recipes if c.stem in a.only]
        missing = sorted(set(a.only) - {c.stem for c in recipes})
        if missing:
            sys.exit('No recipe in cfg/ for: ' + ', '.join(missing))

    failed = []
    for cfg in recipes:
        slug = cfg.stem
        print(f'=== {slug} {time.strftime("%H:%M:%S")}', flush=True)
        for seed in json.loads(cfg.read_text()).get('seed', []):
            with open(logs / f'{slug}.seed.log', 'a') as log:
                subprocess.run([php, str(HERE / 'seed' / seed)], stdout=log, stderr=subprocess.STDOUT)
        cmd = [sys.executable, str(HERE / 'capture-package.py'), str(cfg), '--env', str(a.env)]
        for lang in a.language:
            cmd += ['--language', lang]
        if a.no_tour:
            cmd.append('--no-tour')
        with open(logs / f'{slug}.log', 'w') as log:
            code = subprocess.run(cmd, stdout=log, stderr=subprocess.STDOUT).returncode
        bad = sum(1 for line in (logs / f'{slug}.log').read_text().splitlines() if line.startswith('FAIL'))
        print(f'    exit={code} failed shots={bad}', flush=True)
        if code or bad:
            failed.append(slug)

    if not a.no_previews and not a.only:
        subprocess.run([sys.executable, str(HERE / 'export-updater-previews.py')], check=True)

    have = {c.stem for c in (HERE / 'cfg').glob('*.json')}
    plugins = sorted(d.name for d in (ROOT / 'plugins').iterdir() if (d / 'docs').is_dir() and d.name.startswith('flx-'))
    print('\nPackages without a capture recipe:', ', '.join(x for x in plugins if x not in have) or 'none')
    print('Failed:', ', '.join(failed) or 'none', '(see ' + str(logs) + ')')
    print('Next: review the images in <package>/docs/images, then refresh the website pages (private preset repo).')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
