#!/usr/bin/env python3
"""Generate a SUPPORTED_BUILDS entry from an exact Hermes git revision.

Reads every fingerprinted file with ``git show <revision>:<path>`` (never a working tree,
never typed by hand) and prints the entry as a Python literal. ``--write`` replaces or
appends the entry for that revision in plugins/bot-web/compatibility.py.

    python3 scripts/fingerprint-hermes-build.py /path/to/hermes-agent <revision> \
        --version 0.23.5 --server-requests [--native-host serve] [--extra tui_gateway-relative-path ...] [--write]

The file list is the union of the tested surface every build shares (the oldest entry's
files) plus ``--extra`` paths for surfaces this build added. Paths are relative to the
``tui_gateway`` package directory, as compatibility.py resolves them.
"""
import argparse
import ast
import hashlib
import posixpath
import pprint
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COMPATIBILITY = ROOT / 'plugins/bot-web/compatibility.py'


def supported_builds():
    tree = ast.parse(COMPATIBILITY.read_text())
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(getattr(t, 'id', None) == 'SUPPORTED_BUILDS' for t in node.targets):
            return ast.literal_eval(node.value), node
    raise SystemExit('SUPPORTED_BUILDS not found')


def git_sha256(source, revision, path):
    result = subprocess.run(['git', '-C', str(source), 'show', f'{revision}:{path}'], capture_output=True)
    if result.returncode != 0:
        missing = subprocess.run(['git', '-C', str(source), 'cat-file', '-e', f'{revision}:{path}'], capture_output=True)
        if missing.returncode != 0:
            return None
        raise SystemExit(f'git show failed for {path}: {result.stderr.decode().strip()}')
    return hashlib.sha256(result.stdout).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('source')
    parser.add_argument('revision')
    parser.add_argument('--version', required=True)
    parser.add_argument('--server-requests', action='store_true')
    parser.add_argument('--extra', action='append', default=[])
    parser.add_argument('--native-host', choices=['stdio', 'serve'], default='stdio',
                        help='serve: host the native server as the standalone serve backend (entry claims the home)')
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    revision = subprocess.run(['git', '-C', args.source, 'rev-parse', '--verify', args.revision + '^{commit}'],
                              capture_output=True, text=True, check=True).stdout.strip()
    builds, node = supported_builds()
    names = list(builds[0]['files']) + [name for name in args.extra if name not in builds[0]['files']]
    files = {}
    for name in names:
        path = posixpath.normpath(posixpath.join('tui_gateway', name))
        if path.startswith('../'):
            raise SystemExit(f'{name} leaves the Hermes source tree')
        files[name] = git_sha256(args.source, revision, path)
    for name in args.extra:
        if files[name] is None:
            raise SystemExit(f'--extra {name} is absent at {revision}: an added surface must exist')
    entry = {'version': args.version, 'revision': revision, 'server_requests': args.server_requests}
    if args.native_host != 'stdio':
        entry['native_host'] = args.native_host
    entry['files'] = files
    if not args.write:
        pprint.pprint(entry, sort_dicts=False, width=120)
        return
    known = [index for index, build in enumerate(builds) if build['revision'] == revision]
    if known:
        builds[known[0]] = entry
    else:
        builds.append(entry)
    text = COMPATIBILITY.read_text()
    lines = text.splitlines(keepends=True)
    start = sum(len(line) for line in lines[:node.lineno - 1]) + node.col_offset
    end = sum(len(line) for line in lines[:node.end_lineno - 1]) + node.end_col_offset
    literal = 'SUPPORTED_BUILDS = ' + pprint.pformat(builds, sort_dicts=False, width=120)
    COMPATIBILITY.write_text(text[:start] + literal + text[end:])
    present = sum(value is not None for value in files.values())
    print(f'{args.version} @ {revision}: {present} present / {len(files)} fingerprinted files written')


if __name__ == '__main__':
    main()
