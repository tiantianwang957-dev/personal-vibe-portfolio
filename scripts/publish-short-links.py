"""Publish the two approved GitHub Pages entry repositories. No credentials saved."""
import json
import subprocess
import urllib.request
import urllib.error
from pathlib import Path

OWNER = 'tiantianwang957-dev'
SOURCE = 'personal-vibe-portfolio'
ROOT = Path(__file__).resolve().parents[2] / 'portfolio-short-links'

credential = subprocess.run(['git', 'credential', 'fill'], input='protocol=https\nhost=github.com\n\n', text=True, capture_output=True, check=True)
fields = dict(line.split('=', 1) for line in credential.stdout.splitlines() if '=' in line)
token = fields.get('password')
if not token:
    raise SystemExit('No existing GitHub credential available.')

def api(path, method='GET', body=None):
    request = urllib.request.Request('https://api.github.com/' + path,
        data=None if body is None else json.dumps(body).encode(), method=method,
        headers={'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
                 'Content-Type': 'application/json', 'User-Agent': 'portfolio-publisher'})
    with urllib.request.urlopen(request, timeout=45) as response:
        data = response.read()
        return json.loads(data) if data else {}

def git(folder, *args):
    subprocess.run(['git', '-c', 'http.version=HTTP/1.1', *args], cwd=folder, check=True, timeout=120)

workflow = '''name: Publish portfolio entry
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  publish:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
        with:
          repository: tiantianwang957-dev/personal-vibe-portfolio
          ref: main
      - uses: actions/setup-node@v4
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - name: Select homepage
        run: |
          cp dist/EDITION.html dist/index.html
          node --input-type=module -e 'import fs from "node:fs"; for (const file of ["index.html", "work.html", "life.html"]) { const path = "dist/" + file; fs.writeFileSync(path, fs.readFileSync(path, "utf8").replaceAll("./life.html", "https://tiantianwang957-dev.github.io/life/")); }'
      - uses: actions/configure-pages@v5
      - uses: actions/upload-pages-artifact@v3
        with:
          path: dist
      - uses: actions/deploy-pages@v4
        id: deployment
'''

ROOT.mkdir(exist_ok=True)
for edition, label in [('work', '作品与履历'), ('life', '作品与日常')]:
    path = f'repos/{OWNER}/{edition}'
    try:
        repo = api(path)
        if repo.get('description') != f'王湉甜{label} · 简短网址入口':
            raise SystemExit(f'{edition} already exists with unrelated content; stopped.')
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
        repo = api('user/repos', 'POST', {'name': edition, 'private': False, 'auto_init': True,
            'description': f'王湉甜{label} · 简短网址入口'})
    try:
        pages = api(path + '/pages')
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
        pages = api(path + '/pages', 'POST', {'build_type': 'workflow'})
    folder = ROOT / edition
    if not folder.exists():
        git(ROOT, 'clone', f'https://github.com/{OWNER}/{edition}.git', edition)
    for key in ['user.name', 'user.email']:
        value = subprocess.check_output(['git', 'config', key], cwd=Path(__file__).resolve().parents[1], text=True).strip()
        git(folder, 'config', '--local', key, value)
    (folder / '.github/workflows').mkdir(parents=True, exist_ok=True)
    (folder / '.github/workflows/deploy.yml').write_text(workflow.replace('EDITION', edition), encoding='utf-8')
    (folder / 'README.md').write_text(f'# 王湉甜｜{label}\n\n公开入口：https://{OWNER}.github.io/{edition}/\n\n完整内容从 [{SOURCE}](https://github.com/{OWNER}/{SOURCE}) 构建，不使用 iframe 或跳转页面。\n\n主项目更新后，在本仓库 Actions 中运行 Publish portfolio entry，同步最新内容。\n', encoding='utf-8')
    git(folder, 'add', 'README.md', '.github/workflows/deploy.yml')
    changed = subprocess.run(['git', 'diff', '--cached', '--quiet'], cwd=folder).returncode
    if changed:
        git(folder, 'commit', '-m', 'Publish portfolio at short entry URL')
    git(folder, 'push', 'origin', 'main')
    if not changed:
        api(path + '/actions/workflows/deploy.yml/dispatches', 'POST', {'ref': 'main'})
    print(json.dumps({'edition': edition, 'url': f'https://{OWNER}.github.io/{edition}/', 'configured': True}), flush=True)
