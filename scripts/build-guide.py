"""Produce an agent-readable static page and plain-text guide without JS rendering.

With `--check`, write nothing and fail when a committed file is out of date.
"""
from pathlib import Path
import html
import json
import re
import sys

root = Path(__file__).resolve().parents[1]
source = (root / "docs/AGENT_INSTALL.md").read_text()
release = json.loads((root / 'release.json').read_text())
# Pebble Crew publishes no release downloads: owners build from the tagged source.
if '/releases/download/' in source:
    raise ValueError('AGENT_INSTALL.md must not link release downloads; describe the tagged source build.')
tags = set(re.findall(
    r'https://github\.com/' + re.escape(release['repository']) + r'/(?:blob|tree)/([^/)\s]+)',
    source,
)) | set(re.findall(r'git clone --branch (\S+) ', source))
if tags != {release['tag']}:
    raise ValueError('Update AGENT_INSTALL.md links to the release.json tag before building.')
public = root / "apps/web/public"


def inline(text):
    text = html.escape(text)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    text = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"\[([^\]]+)\]\((https://[^)\s]+)\)", r'<a href="\2" rel="noreferrer">\1</a>', text)
    return text


parts, fenced, code = [], False, []
for line in source.splitlines():
    if line.startswith("```"):
        if fenced:
            parts.append("<pre><code>" + html.escape("\n".join(code)) + "</code></pre>")
            code = []
        fenced = not fenced
    elif fenced:
        code.append(line)
    elif line.startswith("#"):
        level = len(line) - len(line.lstrip("#"))
        parts.append(f"<h{level}>" + inline(line[level:].strip()) + f"</h{level}>")
    elif line.startswith("- "):
        parts.append('<p class="bullet">• ' + inline(line[2:]) + '</p>')
    elif re.match(r"\d+\. ", line):
        parts.append('<p class="bullet">' + inline(line) + '</p>')
    elif line.startswith("> "):
        parts.append("<blockquote>" + inline(line[2:]) + "</blockquote>")
    elif line:
        parts.append("<p>" + inline(line) + "</p>")

page = '''<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><title>Install Pebble Crew</title><link rel="stylesheet" href="/install.css"></head><body><header><a href="/">← Back to app</a></header><main><section class="owner-note"><p class="eyebrow">FOR THE OWNER</p><h1>Give this page to your Hermes agent.</h1><p>Your agent installs the plugin on your Hermes host, sets up reliable startup and a private web address, then gives you one private setup link. Open it to create your administrator login and bring in your existing primary agent.</p><p>The plugin includes the web app. Your conversations, memory, service credentials and login stay on your infrastructure. No pairing conversation is needed.</p><a href="/install.md">Read or copy the plain-text instructions ↗</a></section><nav aria-label="Installer source"><a href="/source/">Tagged source to build the plugin from</a></nav><article>'''
page = page.replace('/source/', f"https://github.com/{release['repository']}/tree/{release['tag']}")
page += "\n".join(parts)
page += '</article></main><footer>This page contains installation instructions and a link to the public source. No owner credentials are requested here.</footer></body></html>'
generated = {
    "install.md": source,
    "install.html": page,
    "connection.json": '{"bridgeUrl":null}\n',
    "version.json": (root / "release.json").read_text(),
}
if "--check" in sys.argv[1:]:
    stale = [name for name, text in generated.items()
             if not (public / name).exists() or (public / name).read_text() != text]
    if stale:
        raise SystemExit(f"Run `npm run build:guide` and commit apps/web/public: {', '.join(stale)}")
else:
    for name, text in generated.items():
        (public / name).write_text(text)
