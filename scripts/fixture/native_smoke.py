"""Real unmodified Hermes native gateway with a deterministic local model.

All Hermes state and test messages live in an isolated temporary directory.
This proves native execution, not quality or reliability of a production model.
"""

import argparse
import asyncio
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import uuid
import os
import shlex
from pathlib import Path
import sys
import tempfile
import threading
import time


def isolated_user_environment(directory):
    root = Path(directory)
    binary = root / 'fixture-bin'
    binary.mkdir(exist_ok=True)
    keychain = binary / 'security'
    keychain.write_text('#!/bin/sh\nexit 1\n')
    keychain.chmod(0o700)
    return {'HOME': str(root), 'XDG_CONFIG_HOME': str(root / '.config'),
            'CLAUDE_CONFIG_DIR': str(root / '.claude'),
            'PATH': str(binary) + ':' + os.environ.get('PATH', f'{Path(sys.executable).parent}:/usr/bin:/bin')}


def package_network(environment):
    """How this machine reaches the package index, where only a proxy can. Nothing else is kept."""
    kept = ('HTTPS_PROXY', 'SSL_CERT_FILE', 'UV_NATIVE_TLS')
    return {name: environment[name] for name in kept if environment.get(name)}


def load_plugin(root):
    spec = importlib.util.spec_from_file_location("bot_web", root / "plugins/bot-web/__init__.py",
        submodule_search_locations=[str(root / "plugins/bot-web")])
    module = importlib.util.module_from_spec(spec)
    sys.modules["bot_web"] = module
    spec.loader.exec_module(module)
    _require_owner_gateway()


_OWNER_GATEWAYS = {}


def owner_gateway(home):
    """Production shape for builds whose native host is the standalone serve backend: a real,
    disposable ``hermes gateway run`` owns the fixture home before bot-web starts. Started and
    stopped only here, by its own PID; never an owner installation's gateway."""
    import atexit
    import subprocess
    home = Path(home).resolve()
    process = _OWNER_GATEWAYS.get(home)
    if process is not None and process.poll() is None:
        return process
    log = open(home.parent / f'owner-gateway-{len(_OWNER_GATEWAYS)}.log', 'ab')
    process = subprocess.Popen([sys.executable, '-m', 'hermes_cli.main', 'gateway', 'run'],
                               env={**os.environ, 'HERMES_HOME': str(home)}, stdin=subprocess.DEVNULL,
                               stdout=log, stderr=log)
    _OWNER_GATEWAYS[home] = process

    atexit.register(_stop_owner_gateway, process)
    from hermes_cli.gateway_runtime import discover_gateway_endpoint
    deadline = time.monotonic() + 90
    while discover_gateway_endpoint(home, timeout=5).state != 'ready':
        if process.poll() is not None or time.monotonic() > deadline:
            raise RuntimeError(f'Fixture gateway did not become ready (see {log.name})')
        time.sleep(0.25)
    return process


def production_gateways(root):
    """The Olares shape: every named profile that exists now runs its own gateway
    (Hermes's documented ``gateway.standalone: true`` per-profile shim), and the root
    gateway serves the default profile plus any profile created later."""
    import yaml
    root = Path(root).resolve()
    for profile in sorted((root / 'profiles').glob('*/config.yaml')) if (root / 'profiles').is_dir() else ():
        home = profile.parent
        if home in _OWNER_GATEWAYS:
            continue
        config = yaml.safe_load(profile.read_text()) or {}
        if (config.get('gateway') or {}).get('standalone') is not True:
            config['gateway'] = {**(config.get('gateway') or {}), 'standalone': True}
            profile.write_text(yaml.safe_dump(config, sort_keys=False))
        owner_gateway(home)
    owner_gateway(root)


def _stop_owner_gateway(process):
    import subprocess
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=20)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def _require_owner_gateway():
    from bot_web.compatibility import inspect_native_adapter
    from bot_web.native import NativeGateway, native_host
    report = inspect_native_adapter()
    if not report['supported'] or native_host(report) != 'serve' or getattr(NativeGateway, '_fixture_owner', False):
        return
    original = NativeGateway.start
    # Stop a fixture's gateway before its temporary directory is removed, not at interpreter exit.
    cleanup = tempfile.TemporaryDirectory.cleanup

    def stop_then_cleanup(directory):
        root = Path(directory.name).resolve()
        for home, process in list(_OWNER_GATEWAYS.items()):
            if home.is_relative_to(root):
                _stop_owner_gateway(process)
        # A stopped gateway's own short-lived helpers (plugin installs) may still be exiting.
        for attempt in range(10):
            try:
                return cleanup(directory)
            except OSError:
                if attempt == 9:
                    raise
                time.sleep(1)
    tempfile.TemporaryDirectory.cleanup = stop_then_cleanup

    async def start(self):
        await asyncio.to_thread(production_gateways, os.environ['HERMES_HOME'])
        return await original(self)
    NativeGateway.start, NativeGateway._fixture_owner = start, True


class Model(BaseHTTPRequestHandler):
    saw_native_tool = False
    emitted_handoff = False
    emitted_approval = False
    emitted_attachment = False
    emitted_reaction = False
    reaction_describe_requested = False
    reaction_schema_received = False
    progress_described = False
    progress_schema_received = False
    progress_emitted = False
    progress_guided = False
    reaction_discovery_guided = False
    saw_attachment = False
    approval_target = ""
    slow_started = threading.Event()
    correction_started = threading.Event()
    turns = 0
    tools_seen = set()
    audit_requests = False
    request_audit = []
    tool_results = []
    group_audit = None

    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            # Native Stop can cancel an in-flight provider response.
            pass

    def do_GET(self):
        if self.path in ('/voice-one.wav?signature=first', '/voice-two.wav?signature=second'):
            import io
            import math
            import struct
            import wave
            frequency = 330 if 'one' in self.path else 440
            stream = io.BytesIO()
            with wave.open(stream, 'wb') as sample:
                sample.setparams((1, 2, 8000, 0, 'NONE', 'not compressed'))
                sample.writeframes(b''.join(struct.pack('<h', int(1200 * math.sin(i * math.tau * frequency / 8000)))
                                            for i in range(24000)))
            self.send_response(200)
            self.send_header('Content-Type', 'audio/wav')
            self.end_headers()
            self.wfile.write(stream.getvalue())
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"object":"list","data":[{"id":"fixture-model","object":"model"}]}')

    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if Model.audit_requests:
            Model.request_audit.append({'path': self.path,
                'message_count': len(data.get('messages', []))})
        # Native model capability probes may POST /show or token metadata. They
        # are not inference requests and must not be counted as replayed turns.
        Model.turns += int(self.path.endswith('/chat/completions'))
        if any(t.get("function", {}).get("name") == "message_agent" for t in data.get("tools", [])):
            Model.saw_native_tool = True
        text = "Native fixture reply"
        latest_user = next((m for m in reversed(data.get("messages", [])) if m.get("role") == "user"), {})
        if Model.group_audit is not None:
            Model.group_audit.append({'user': str(latest_user.get('content'))[:500],
                'tools': [t.get('function', {}).get('name') for t in data.get('tools', [])],
                'results': [str(m.get('content'))[:1200] for m in data.get('messages', []) if m.get('role') == 'tool'],
                'group_context': 'Recent group reactions:' in json.dumps(data)})
        if 'nativegeneratedmedia' in str(latest_user.get('content')) or 'nativedocument' in str(latest_user.get('content')):
            import re
            context = '\n'.join(str(message.get('content')) for message in data.get('messages', []))
            target = re.search(r'host-visible generated output directory (.+?) \(create it', context)
            if not target:
                evidence=Path(__file__).resolve().parents[2]/'test-results/owner/native-context-failure.json'
                evidence.parent.mkdir(parents=True,exist_ok=True)
                evidence.write_text(json.dumps(data,indent=2))
            assert target, 'Native model was not given its real media-sharing capability'
            output = Path(target[1])
            assert output.is_relative_to(Path(os.environ['HERMES_HOME']))
            output.mkdir(parents=True, exist_ok=True)
            from PIL import Image, ImageDraw
            image = Image.new('RGB', (320, 240), '#222225')
            drawing = ImageDraw.Draw(image)
            for index, height in enumerate([56, 94, 138, 172]):
                drawing.rounded_rectangle((32 + index * 68, 210 - height, 72 + index * 68, 210), radius=6, fill='#a8b99a')
            image.save(output / 'chart one.png')
            (output / 'plan.md').write_text('# Project plan\n\n**Native document proof**\n\n- Preserve existing personalities\n- Verify before release\n\n```python\nprint(42)\n```\n\n```mermaid\nflowchart LR\n  Draft --> Review\n```\n')
            (output / 'figures.csv').write_bytes(b'column,value\n' * 110000)
            (output / 'sample-video.mp4').write_bytes((Path(__file__).resolve().parents[2] / 'test/fixtures/sample-video.mp4').read_bytes())
            text = 'Here are the results.\n\n![Project chart](<' + str(output / 'chart one.png') + '>)\n\n[Download figures](<' + str(output / 'figures.csv') + '>)'
            text += '\n\n[Project clip](<' + str(output / 'sample-video.mp4') + '>)'
        if 'nativethreedocuments' in str(latest_user.get('content')):
            content = str(latest_user.get('content'))
            assert all(f'PRIVATE_REFERENCE_DOCUMENT_{i}' in content for i in range(3)), 'Three uploaded documents did not reach native model context'
            assert '--- Attached Context ---' in content, 'Native Markdown expansion was not exercised'
            text = 'Three reference documents received by Hermes.'
        tools = data.get("tools", [])
        tool_names = {t.get('function', {}).get('name') for t in tools}
        def can_call(name):
            return name in tool_names or 'tool_call' in tool_names
        Model.tool_results = [m.get('content') for m in data.get('messages', []) if m.get('role') == 'tool']
        if Model.reaction_describe_requested and any(
            'pebble_react' in str(result) and 'parameters' in str(result)
            for result in Model.tool_results
        ):
            Model.reaction_schema_received = True
        if any('pebble_progress' in str(result) and 'parameters' in str(result) for result in Model.tool_results):
            Model.progress_schema_received = True
        wants_progress = 'nativeprogress' in str(latest_user.get('content'))
        if wants_progress:
            Model.progress_guided = Model.progress_guided or any('tool_describe(names=["pebble_progress"])' in str(m.get('content')) for m in data.get('messages', []))
            if Model.progress_emitted:
                def published(value):
                    if isinstance(value, str):
                        try: return published(json.loads(value))
                        except (ValueError, TypeError): return False
                    if isinstance(value, dict): return value.get('published') is True or any(published(v) for v in value.values())
                    if isinstance(value, list): return any(published(v) for v in value)
                    return False
                assert any(published(result) for result in Model.tool_results), 'Native progress tool did not publish in its bound session'
                time.sleep(0.8)
                text = 'Native progress reply'
        if any('PEBBLE_FIXTURE_FILE_INPUT' in str(m.get('content')) for m in data.get('messages', []) if m.get('role') == 'tool'):
            Model.saw_attachment = True
        import re
        reference = re.search(r'@file:(?:`([^`]+)`|"([^"]+)"|(\S+))', str(latest_user.get('content')))
        attachment = ('nativeattachment' in str(latest_user.get('content')) and reference and not Model.emitted_attachment and can_call('terminal'))
        Model.tools_seen.update(t.get("function", {}).get("name", "") for t in tools)
        handoff = ("nativehandoff" in str(latest_user.get("content"))
            and not Model.emitted_handoff
            and can_call('message_agent'))
        approval = ("nativeapproval" in str(latest_user.get("content")) and not Model.emitted_approval
            and can_call('terminal'))
        wants_reaction = self.path.endswith('/chat/completions') and 'nativereaction' in str(latest_user.get('content')) and not Model.emitted_reaction
        if wants_reaction and 'pebble_react' not in tool_names:
            Model.reaction_discovery_guided = any('tool_describe(names=["pebble_react"])' in str(m.get('content')) for m in data.get('messages', []))
        discover_reaction = (wants_reaction and 'pebble_react' not in tool_names
            and not Model.reaction_describe_requested and 'tool_describe' in tool_names
            and 'pebble_react' in json.dumps(data))
        reaction = (wants_reaction and can_call('pebble_react') and ('pebble_react' in tool_names or Model.reaction_schema_received))
        if 'The Atmee video call ended.' in str(latest_user.get('content')):
            body = str(latest_user.get('content'))
            text = ('Native video context received' if all(marker in body for marker in
                    ('Owner video context sentinel', 'Avatar video context sentinel'))
                    else 'Native video context missing')
        if 'nativefeedback' in str(latest_user.get('content')):
            # The reply only acknowledges feedback actually present in the model input.
            text = 'Native feedback received' if any('[The user reacted ❤️' in str(m.get('content')) for m in data.get('messages', [])) else 'Native feedback missing'
        if 'nativegroupfeedback' in str(latest_user.get('content')):
            text = 'Native group feedback received' if any('Recent group reactions:' in str(m.get('content')) and '"emoji": "❤️"' in str(m.get('content')) and '"name": "You"' in str(m.get('content')) for m in data.get('messages', [])) else 'Native group feedback missing'
        # Agent turns only: Hermes 0.23 rooms also make tool-less auxiliary calls (routing,
        # titles) that quote the user message but are not a member's turn.
        if self.path.endswith('/chat/completions') and data.get('tools') and 'nativereactiononly' in str(latest_user.get('content')):
            marker = '(pass)' if any('Recent group reactions:' in str(m.get('content')) for m in data.get('messages', [])) else 'NO_REPLY'
            assert any('On each human turn' in str(m.get('content')) and marker in str(m.get('content')) for m in data.get('messages', [])), 'Native per-turn reaction guidance missing'
            text = marker
        if "nativestop" in str(latest_user.get("content")) and can_call('message_agent'):
            Model.slow_started.set()
            time.sleep(3)
            text = "Slow fixture reply"
        if self.path.endswith('/chat/completions') and 'nativeworking' in str(latest_user.get('content')):
            Model.slow_started.set()
            time.sleep(3)
            text = 'Original fixture work'
        if 'nativecorrection' in str(latest_user.get('content')):
            if self.path.endswith('/chat/completions'):
                Model.correction_started.set()
                time.sleep(2)
            text = 'Native redirected reply'
        message = {"role": "assistant", "content": text}
        finish = "stop"
        document_turn = 'nativedocument' in str(latest_user.get('content'))
        messages = data.get('messages', [])
        latest_user_index = next((index for index in range(len(messages) - 1, -1, -1)
                                  if messages[index].get('role') == 'user'), -1)
        current_results = [message.get('content') for message in messages[latest_user_index + 1:]
                           if message.get('role') == 'tool']
        body = str(latest_user.get('content'))
        video_actions = re.findall(r'\bnativevideo (remember|correct|recall)\b', body)
        video_action = video_actions[-1] if video_actions and 'The Atmee video call ended.' not in body else None
        previous_fact = 'Aurora video continuity fixture: meeting location is Cedar.'
        current_fact = 'Aurora video continuity fixture: meeting location is Juniper.'
        document_results = json.dumps(current_results)
        def document_receipt(value):
            if isinstance(value, str):
                try:
                    return document_receipt(json.loads(value))
                except (ValueError, TypeError):
                    return False
            if isinstance(value, dict):
                return ((value.get('requested') is True and isinstance(value.get('request_id'), str))
                        or any(document_receipt(child) for child in value.values()))
            return isinstance(value, list) and any(document_receipt(child) for child in value)
        shared_document = document_receipt(current_results)
        if video_action in {'remember', 'correct'}:
            updating = video_action == 'correct'
            if updating:
                assert 'Live video call' in json.dumps(messages) or 'This is a live call' in json.dumps(messages), 'Native voice context was not injected'
            if not current_results:
                assert can_call('memory'), 'Hermes memory tool is unavailable'
                arguments = ({'action': 'replace', 'old_text': previous_fact, 'content': current_fact}
                             if updating else {'action': 'add', 'content': previous_fact})
                message = {'role': 'assistant', 'content': None, 'tool_calls': [{
                    'id': 'fixture-memory', 'type': 'function', 'function': {
                        'name': 'memory', 'arguments': json.dumps({'target': 'memory', **arguments}),
                    },
                }]}
                finish = 'tool_calls'
            else:
                receipt = json.loads(current_results[-1])
                assert receipt.get('success') is True and receipt.get('target') == 'memory', current_results
                text = 'Aurora saved Juniper' if updating else 'Aurora saved Cedar'
                message = {'role': 'assistant', 'content': text}
        elif video_action == 'recall':
            # Hermes freezes its system memory snapshot when a session starts.
            # A later acknowledgement of a confirmed write is fresher.
            observations = (str(m.get('content')) for m in reversed(messages)
                            if m.get('role') in {'system', 'assistant'})
            location = 'unavailable'
            for value in observations:
                if value == 'Aurora saved Juniper' or current_fact in value:
                    location = 'Juniper'
                    break
                if value == 'Aurora saved Cedar' or previous_fact in value:
                    location = 'Cedar'
                    break
            text = f'Aurora remembers {location}'
            message = {'role': 'assistant', 'content': text}
        elif 'nativevideo identify camera' in body:
            content = latest_user.get('content')
            if isinstance(content, list):
                image = next((part['image_url']['url'] for part in content if part.get('type') == 'image_url'), '')
                assert image.startswith('data:image/jpeg;base64,'), 'Native model did not receive the camera frame'
                camera = base64.b64decode(image.split(',', 1)[1])
            else:
                reference = re.search(r'vision_analyze tool using image_url: ([^\]\n]+/pebble-camera-[^\]\n]+\.jpg)\]', content or '')
                assert reference, 'Hermes did not offer its native vision tool the camera frame'
                camera_path = Path(reference[1])
                assert camera_path.resolve().is_relative_to(Path(os.environ['HERMES_HOME']).resolve())
                camera = camera_path.read_bytes()
            assert camera.startswith(b'\xff\xd8') and len(camera) > 500, 'Native frame is not the browser JPEG'
            text = 'Aurora received the camera frame'
            message = {'role': 'assistant', 'content': text}
        elif document_turn and not shared_document:
            if 'pebble_open_document' not in tool_names and 'parameters' not in document_results:
                assert 'tool_describe(names=[\"pebble_open_document\"])' in json.dumps(data).replace('\\\"', '\"'), 'Document discovery guidance missing'
                name, arguments = 'tool_describe', {'names': ['pebble_open_document']}
            else:
                assert 'pebble_open_document' in json.dumps(data), 'Document tool schema missing'
                name, arguments = 'pebble_open_document', {'path': str(output / 'plan.md')}
            message = {'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'fixture-document', 'type': 'function', 'function': {'name': name, 'arguments': json.dumps(arguments)}}]}
            finish = 'tool_calls'
        elif document_turn:
            assert shared_document, document_results
            text = 'Here is the [Project plan](<' + str(output / 'plan.md') + '>).'
            message = {'role': 'assistant', 'content': text}
        elif wants_progress and not Model.progress_emitted:
            if 'pebble_progress' not in tool_names and not Model.progress_schema_received:
                assert 'tool_describe' in tool_names and Model.progress_guided, 'Enabled progress tool needs deferred-discovery guidance'
                Model.progress_described = True
                name, arguments = 'tool_describe', {'names':['pebble_progress']}
            else:
                Model.progress_emitted = True
                name, arguments = 'pebble_progress', {'text':'Checking the website project'}
            message = {'role':'assistant','content':"I'll check the website project." if name=='tool_describe' else None,'tool_calls':[{'id':'fixture-public-progress','type':'function','function':{'name':name,'arguments':json.dumps(arguments)}}]}
            finish = 'tool_calls'
        elif discover_reaction:
            Model.reaction_describe_requested = True
            message = {'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'fixture-reaction-describe',
                'type': 'function', 'function': {'name': 'tool_describe', 'arguments': json.dumps({'names': ['pebble_react']})}}]}
            finish = 'tool_calls'
        elif reaction:
            Model.emitted_reaction = True
            name, arguments = 'pebble_react', {'emoji': '👍'}
            if 'pebble_react' not in tool_names and 'tool_call' in tool_names:
                # Deferred in this turn's toolset (Hermes 0.23 group turns): call it through tool_call.
                name, arguments = 'tool_call', {'name': 'pebble_react', 'arguments': arguments}
            message = {'role': 'assistant', 'content': None, 'tool_calls': [{'id': 'fixture-reaction', 'type': 'function', 'function': {'name': name, 'arguments': json.dumps(arguments)}}]}
            finish = 'tool_calls'
        elif attachment:
            Model.emitted_attachment = True
            path = next(group for group in reference.groups() if group)
            message = {"role": "assistant", "content": None, "tool_calls": [{"id": "fixture-file-read", "type": "function", "function": {"name": "terminal", "arguments": json.dumps({"command": "cat " + shlex.quote(path)})}}]}
            finish = 'tool_calls'
        elif handoff:
            Model.emitted_handoff = True
            message = {"role": "assistant", "content": None, "tool_calls": [{"id": "fixture-dm",
                "type": "function", "function": {"name": "message_agent", "arguments": json.dumps(
                    {"target": "beta", "message": "Teammate delivery proof"})}}]}
            finish = "tool_calls"
        elif approval:
            Model.emitted_approval = True
            message = {"role": "assistant", "content": None, "tool_calls": [{"id": "fixture-approval",
                "type": "function", "function": {"name": "terminal", "arguments": json.dumps(
                    {"command": "rm -rf " + shlex.quote(Model.approval_target)})}}]}
            finish = "tool_calls"
        if finish == 'tool_calls':
            for call in message['tool_calls']:
                function = call['function']
                if function['name'] not in tool_names and 'tool_call' in tool_names:
                    nested = {'name': function['name'], 'arguments': json.loads(function['arguments'])}
                    deferred = next(t['function'] for t in tools if t.get('function', {}).get('name') == 'tool_call')
                    arguments = {'calls': [nested]} if 'calls' in deferred.get('parameters', {}).get('properties', {}) else nested
                    call['function'] = {'name': 'tool_call', 'arguments': json.dumps(arguments)}
        output = {"id": "fixture-completion", "object": "chat.completion", "created": int(time.time()),
            "model": "fixture-model", "choices": [{"index": 0, "message": message,
            "finish_reason": finish}], "usage": {"prompt_tokens": 100, "completion_tokens": 10, "total_tokens": 110}}
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream" if data.get("stream") else "application/json")
        self.end_headers()
        if data.get("stream"):
            delta = {"role": "assistant", "content": text}
            if finish == 'tool_calls':
                delta = {"role": "assistant", "tool_calls": [{"index": 0, **message["tool_calls"][0]}]}
                if message.get('content'):
                    delta['content'] = message['content']
            for delta, reason in [(delta, None), ({}, finish)]:
                chunk = {**output, "object": "chat.completion.chunk", "choices": [{"index": 0,
                    "delta": delta, "finish_reason": reason}]}
                self.wfile.write(("data: " + json.dumps(chunk) + "\n\n").encode())
            self.wfile.write(b"data: [DONE]\n\n")
        else:
            self.wfile.write(json.dumps(output).encode())


def seed(home, port):
    from hermes_cli.profiles import create_profile
    from native_store_fixture import store as native_store

    config = ("auth:\n  adopt_external_logins: false\nmodel:\n  default: fixture-model\n  provider: custom:fixture\nproviders:\n"
              f"  fixture:\n    base_url: http://127.0.0.1:{port}/v1\n    api_key: fixture-only\n"
              "agent:\n  max_turns: 3\n  bot_mode_protocol: true\n"
              "approvals:\n  mode: manual\n"
              "toolsets:\n  - terminal\n")
    (home / "config.yaml").write_text(config + '  - memory\n')
    (home / ".env").write_text("# No user credentials\n")
    for name in ("alpha", "beta"):
        path = create_profile(name, no_alias=True, no_skills=True)
        (path / "config.yaml").write_text(config)
        (path / "profile.yaml").write_text(f"name: {name}\nui_meta:\n  hermes-bots:\n    title: {name.title()}\n")
        with native_store(path) as db:
            db.create_canonical(f"canonical-{name}", hidden=True)
    # An existing configured persona that has never been registered in Bot Mode.
    path = create_profile("gamma", no_alias=True, no_skills=True)
    (path / "config.yaml").write_text(config)
    (path / "SOUL.md").write_text("You are the synthetic existing Gamma researcher.\n")


async def exercise(root, home, port, *, seed_only=False):
    from hermes_state import SessionDB
    from bot_web.native import NativeGateway
    from bot_web.operations import BotOperations
    seed(home, port)
    approval_target = home.parent / "approval-target"
    approval_target.mkdir()
    (approval_target / "keep.txt").write_text("Synthetic protected test file")
    Model.approval_target = str(approval_target)
    gateway = NativeGateway()
    await gateway.start()
    ops = BotOperations(gateway)
    try:
        for name in ("alpha", "beta"):
            routine = await gateway.call("cron.manage", {"profile": name, "action": "add",
                "name": f"{name}-routine", "schedule": "0 9 * * *", "prompt": "Synthetic routine", "deliver": f"bot-chat:{name}"})
            assert routine.get("success") is True
        await gateway.call("groups.create", {"room_id":"fixture-room","name":"Team room","members":[{"member_id":p,"profile":p,"handle":p} for p in ("alpha","beta")]})
        if seed_only:
            return
        roster = await ops.invoke("bots.list", {})
        assert {bot["profile"] for bot in roster["bots"]} == {"alpha", "beta"}
        opened = await ops.invoke("bot.open", {"profile": "alpha"})
        sid = opened["session_id"]
        assert opened["canonical_id"] == "canonical-alpha"
        queue = asyncio.Queue(maxsize=256)
        gateway.listeners.add(queue)
        await ops.invoke("chat.send", {"session_id": sid, "text": "Hello native bot"})
        completed = False
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            event = await asyncio.wait_for(queue.get(), timeout=60)
            if event.get("type") == "message.complete" and event.get("session_id") == sid:
                assert event.get("payload", {}).get("status") != "error", "Real native turn failed"
                completed = True
                break
        assert completed
        history = await ops.invoke("chat.history", {"session_id": sid})
        assert any(m.get("text") == "Native fixture reply" for m in history["messages"])
        assert Model.saw_native_tool, "Actual Bot Mode message_agent tool was not injected"
        await ops.invoke("chat.send", {"session_id": sid, "text": "nativehandoff: ask beta to help"})
        deadline = time.monotonic() + 60
        delivered = False
        while time.monotonic() < deadline:
            db = SessionDB(db_path=home / "profiles/beta/state.db")
            beta_messages = db.get_messages_as_conversation("canonical-beta", include_ancestors=True)
            db.close()
            if any("Teammate delivery proof" in str(m.get("content")) for m in beta_messages):
                delivered = True
                break
            await asyncio.sleep(0.2)
        assert delivered, "Native message_agent did not deliver into beta's Bot Chat"
        async def idle():
            deadline = time.monotonic() + 30
            while time.monotonic() < deadline:
                if not (await ops.invoke("bot.open", {"profile": "alpha"}))["running"]:
                    return
                await asyncio.sleep(0.1)
            raise AssertionError("Native bot remained running")
        await idle()
        from bot_web.attachments import AttachmentStore
        import base64
        files = AttachmentStore(home / 'bot-web' / 'file-test')
        uploaded = await files.upload(ops, 'fixture-owner', {'session_id': sid, 'name': 'fixture-input.txt', 'data': base64.b64encode(b'PEBBLE_FIXTURE_FILE_INPUT').decode()})
        native_prompt_submits=0
        actual_call=gateway.call
        async def counted_call(method,params):
            nonlocal native_prompt_submits
            if method=='prompt.submit':native_prompt_submits+=1
            return await actual_call(method,params)
        gateway.call=counted_call
        before_attachment = Model.turns
        while not queue.empty():
            queue.get_nowait()
        result = await files.submit(ops, 'fixture-owner', {'session_id': sid, 'text': 'nativeattachment: read the attached file', 'attachments': [uploaded['id']], 'request_id': 'native-file-send'})
        assert result['state'] == 'accepted'
        # Acceptance queues a turn; an immediate idle snapshot can precede its start.
        # Wait for this session's completion event before checking the tool's result.
        async with asyncio.timeout(60):
            while True:
                event = await queue.get()
                if event.get('type') == 'message.complete' and event.get('session_id') == sid:
                    assert event.get('payload', {}).get('status') != 'error', event
                    break
        await idle()
        assert Model.turns > before_attachment and Model.saw_attachment, 'Actual native tool did not read the uploaded file'
        before_retry = native_prompt_submits
        assert (await files.submit(ops, 'fixture-owner', {'session_id': sid, 'text': 'nativeattachment: read the attached file', 'attachments': [uploaded['id']], 'request_id': 'native-file-send'}))['state'] == 'accepted'
        # Other native room agents may finish concurrently; count actual submissions, not global model traffic.
        assert native_prompt_submits == before_retry, 'A repeated receipt replayed the native prompt'
        files.db.close()
        files = AttachmentStore(home / 'bot-web' / 'file-test')
        assert (await files.invoke(ops, 'fixture-owner', 'files.list', {'session_id': sid}))['files'][0]['name'] == 'fixture-input.txt'
        row, content = await files.invoke(ops, 'fixture-owner', 'files.read', {'session_id': sid, 'id': uploaded['id']})
        assert content == b'PEBBLE_FIXTURE_FILE_INPUT'
        import io
        from PIL import Image
        picture=io.BytesIO();Image.new('RGB',(8,8),'purple').save(picture,format='PNG')
        image=await files.upload(ops,'fixture-owner',{'session_id':sid,'name':'native-image.png','data':base64.b64encode(picture.getvalue()).decode()})
        assert image['kind']=='image'
        image_result=await files.submit(ops,'fixture-owner',{'session_id':sid,'text':'Native image input probe','attachments':[image['id']],'request_id':'native-image-send'})
        assert image_result['state']=='accepted'
        await idle()
        image_history=await ops.invoke('chat.history',{'session_id':sid})
        assert image['id'] in json.dumps([m for m in image_history['messages'] if m.get('role')=='user']), 'Native image did not appear in real user input history'
        files.db.close()
        print('Native file upload, tool read, reload and no-replay receipt verified')
        await ops.invoke("chat.send", {"session_id": sid, "text": "nativeapproval: require explicit permission"})
        deadline = time.monotonic() + 30
        while time.monotonic() < deadline:
            pending = await ops.invoke("chat.approvals", {"session_id": sid})
            if pending["approvals"]:
                await ops.invoke("chat.approve", {"session_id": sid, "request_id": pending["approvals"][0]["request_id"], "choice": "deny"})
                break
            await asyncio.sleep(0.1)
        else:
            raise AssertionError(f"Native approval was not requested; emitted={Model.emitted_approval}; terminal_offered={'terminal' in Model.tools_seen}; target_exists={approval_target.exists()}")
        await idle()
        assert (approval_target / "keep.txt").exists(), "Denied action must not execute"
        await ops.invoke("chat.send", {"session_id": sid, "text": "nativestop: a cancellable native turn"})
        assert await asyncio.to_thread(Model.slow_started.wait, 10), "Slow native turn never started"
        stamp = await ops.stamp('alpha')
        guarded = await gateway.call('bot_web.lifecycle', {'action': 'delete', 'profile': 'alpha', 'incarnation': stamp})
        assert guarded['state'] == 'blocked' and (home / 'profiles/alpha').exists(), guarded
        stopped = await ops.invoke("chat.stop", {"session_id": sid})
        assert stopped.get("status") == "interrupted"
        await idle()
        room_send = await ops.invoke("room.send", {"room_id": "fixture-room", "event_id": "fixture-room-event", "text": "@alpha Begin the native discussion"})
        assert room_send.get("driver_started") is True
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            log = await ops.invoke("room.log", {"room_id": "fixture-room", "since_seq": 0})
            if any(e.get("kind") == "message.member" for e in log["events"]):
                break
            await asyncio.sleep(0.2)
        else:
            raise AssertionError("Native group driver produced no member response")
        reopened = await ops.invoke("bot.open", {"profile": "alpha"})
        assert reopened["canonical_id"] == opened["canonical_id"]
        assert any(m.get("text") == "Hello native bot" for m in reopened["messages"])
        routines = await ops.invoke("routines.list", {"profile": "alpha"})
        assert routines.get("scoped") == "alpha"
        assert {job["name"] for job in routines["jobs"]} == {"alpha-routine"}
        # Real scoped mutation and native deletion, entirely within this disposable home.
        job_id = routines['jobs'][0]['job_id']
        await ops.invoke('routines.set_enabled', {'profile': 'alpha', 'job_id': job_id, 'enabled': False})
        assert (await ops.invoke('routines.list', {'profile': 'alpha'}))['jobs'][0]['enabled'] is False
        assert (await ops.invoke('routines.list', {'profile': 'beta'}))['jobs'][0]['enabled'] is True
        await ops.invoke('routines.set_enabled', {'profile': 'alpha', 'job_id': job_id, 'enabled': True})
        from bot_web.workspace import WorkspaceStore, WorkspaceService
        from bot_web.operations import InvalidOperation
        store = WorkspaceStore(home / 'bot-web' / 'lifecycle-test.sqlite')
        service = WorkspaceService(ops, store)
        created = await gateway.call('profiles.create', {'name': 'delete-probe', 'description': 'Synthetic lifecycle check', 'soul': 'Synthetic disposable persona', 'no_alias': True, 'no_skills': True, 'clone_channels': False, 'mirror_credentials': False})
        assert created.get('ok') is True
        await ops.enable_existing('delete-probe')
        # Gamma is an existing configured persona, not a newly created profile.
        # Enrollment must preserve its model config as well as its personality.
        soul = home / 'profiles/gamma/SOUL.md'
        original_soul = soul.read_bytes()
        original_config = (home / 'profiles/gamma/config.yaml').read_bytes()
        before = await service.invoke('workspace.describe', {})
        existing = next(b for b in before['bots'] if b['profile'] == 'gamma')
        assert existing['appearance'] == {'kind': 'shape', 'shape': 'pebble', 'color': 'iris'}
        result = await service.invoke('agent.onboard', {'profile': existing['profile'], 'id': existing['id'],
            'name': 'Hazel', 'handle': 'hazel', 'appearance': {'kind': 'shape', 'shape': 'seed', 'color': 'moss'},
            'photo': None, 'role': {'title': 'Researcher', 'description': 'Investigates useful questions'},
            'expected_revision': before['revision']})
        assert result['state'] == 'completed'
        assert soul.read_bytes() == original_soul
        import yaml
        saved_config = yaml.safe_load((home / 'profiles/gamma/config.yaml').read_text())
        initial_config = yaml.safe_load(original_config)
        for key in ('model', 'providers', 'toolsets', 'approvals'):
            assert saved_config[key] == initial_config[key], key
        assert all(saved_config['agent'][key] == value for key, value in initial_config['agent'].items())
        after = await service.invoke('workspace.describe', {})
        added = next(b for b in after['bots'] if b['profile'] == existing['profile'])
        assert added['name'] == 'Hazel' and added['id'] == existing['id'] and added['canonical']
        assert added['appearance']['color'] == 'moss' and added['role']['title'] == 'Researcher'
        opened_intro = await ops.invoke('bot.open', {'profile': existing['profile']})
        while not queue.empty():
            queue.get_nowait()
        intro = await service.invoke('agent.welcome', {'profile': existing['profile'], 'id': existing['id']})
        assert intro['submitted'] is True, intro
        async with asyncio.timeout(60):
            while True:
                event = await queue.get()
                if event.get('type') == 'message.complete' and event.get('session_id') == opened_intro['session_id']:
                    assert event.get('payload', {}).get('status') != 'error', event
                    break
        intro_history = await ops.invoke('chat.history', {'session_id': opened_intro['session_id']})
        assert any(m.get('role') == 'assistant' and m.get('text') == 'Native fixture reply' for m in intro_history['messages']), intro_history
        assert all(m.get('role') != 'user' or m.get('display_kind') == 'hidden' for m in intro_history['messages']), intro_history
        again = await service.invoke('agent.welcome', {'profile': existing['profile'], 'id': existing['id']})
        assert again['submitted'] is False
        snapshot = await service.invoke('workspace.snapshot', {})
        org = await service.invoke('organization.get', {})
        members = [b['id'] for b in snapshot['workspace']['bots'] if b['profile'] in {'alpha', 'beta'}]
        assert len(members) == 2
        section_id = 'native-review-section'
        sections = [{**s,'items':[item for item in s['items'] if item['kind']!='pebble' or item['id'] not in members]} for s in org['sections']]
        placements = [item for s in org['sections'] for item in s['items'] if item['kind']=='pebble' and item['id'] in members]
        sections.append({'id':section_id,'name':'Native review','collapsed':False,'items':placements})
        saved = await service.invoke('organization.save', {'organization':{'schema':3,'sections':sections},'expected_revision':org['revision'],'operation_id':str(uuid.uuid4())})
        assert saved['sections'][-1]['items'] == placements
        group = await service.invoke('room.create',{'room_id':'native-review-group','name':'Native review chat','profiles':['alpha','beta']})
        again = await service.invoke('room.create',{'room_id':'native-review-group','name':'Native review chat','profiles':['alpha','beta']})
        assert group['state']=='ready' and group==again
        assert {m['profile'] for m in group['room']['members']} == {'alpha','beta'}
        linked = await service.invoke('workspace.snapshot', {})
        assert any(item['kind']=='group' and item['id']=='native-review-group' for s in linked['organization']['sections'] for item in s['items'])
        bot = next(b for b in snapshot['workspace']['bots'] if b['profile'] == 'delete-probe')
        alpha_clock = next(b for b in snapshot['workspace']['bots'] if b['profile'] == 'alpha')
        assert alpha_clock['cursor_type'] == 'row' and alpha_clock['cursor'] > 0
        spec = {'profile': 'delete-probe', 'id': bot['id'], 'expected_revision': snapshot['workspace']['revision']}
        request_id, _ = store.request('owner', 'agent.delete', spec)
        request = next(r for r in store.requests() if r['id'] == request_id)
        approved = {'id': request_id, 'fingerprint': request['fingerprint'], 'confirmation': 'delete-probe'}
        removed = await service.invoke('requests.approve', approved)
        assert removed['state'] in {'completed', 'partial'}, removed
        if removed['state'] == 'partial':
            observed = await service.invoke('requests.reconcile', {'id': request_id})
            assert observed['target_present'] is False
            assert observed['state'] == 'partial'
        assert not (home / 'profiles/delete-probe').exists()
        try:
            await service.invoke('requests.approve', approved)
            raise AssertionError('Repeated destructive approval was accepted')
        except InvalidOperation:
            pass
        await gateway.stop()
        await gateway.start()
        assert 'delete-probe' not in {p['name'] for p in await ops.profiles()}
        recreated = await gateway.call('profiles.create', {'name': 'delete-probe', 'no_alias': True, 'no_skills': True, 'clone_channels': False, 'mirror_credentials': False})
        assert recreated.get('ok') is True
        current = await service.invoke('workspace.describe', {})
        assert next(b for b in current['bots'] if b['profile'] == 'delete-probe')['id'] != bot['id']
        store.db.close()
        print(json.dumps({"native_owner_onboarding_identity_and_hidden_intro": "pass", "native_bot_mode": "pass", "canonical_continuity": "pass",
            "native_attachment_tool_read": "pass", "native_image_history": "pass", "attachment_download_restart": "pass", "attachment_receipt_no_replay": "pass", "typed_room_creation": "pass", "persistent_native_crew_chat": "pass",
            "native_message_agent_injection": "pass", "owner_scoped_routines": "pass",
            "native_teammate_delivery": "pass", "native_room_driver_execution": "pass",
            "native_denied_approval": "pass", "native_stop": "pass",
            "native_profile_deletion_restart_name_reuse": "pass", "native_active_delete_guard": "pass", "native_read_row_clock": "pass", "native_deletion_outcome": removed["state"], "native_routine_toggle": "pass",
            "model_turns": Model.turns, "hermes_version": gateway.build["version"],
            "revision": gateway.build["revision"], "distribution_version": gateway.build["distribution_version"],
            "evidence": "real-runtime-local"}))
    finally:
        await gateway.stop()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--project", default=str(Path(__file__).resolve().parents[2]))
    parser.add_argument("--serve", action="store_true")
    parser.add_argument("--port", type=int, default=8788)
    parser.add_argument("--diagnostics", action="store_true")
    parser.add_argument("--owner-trust")
    parser.add_argument("--short-leases", action="store_true")
    parser.add_argument("--cert")
    parser.add_argument("--key")
    parser.add_argument("--origin", default="https://127.0.0.1:5443")
    parser.add_argument("--public-host", help="Exact Host for a disposable reverse-proxy fixture")
    args = parser.parse_args()
    root = Path(args.project)
    with tempfile.TemporaryDirectory(prefix="bot-web-native-") as directory:
        home = Path(directory) / "home"
        home.mkdir()
        # No inherited model keys or personal Hermes configuration.
        network = package_network(os.environ)
        os.environ.clear()
        os.environ.update(PATH=f"{Path(sys.executable).parent}:/usr/bin:/bin",
            HERMES_HOME=str(home), HERMES_RUNTIME_DIR=str(Path(directory) / "runtime"),
            PYTHONPYCACHEPREFIX=str(Path(directory) / "pycache"), PYTHONUNBUFFERED="1",
            NO_PROXY="127.0.0.1,localhost", HERMES_NO_AUTO_INSTALL="1")
        os.environ.update(isolated_user_environment(directory) | network)
        (home / 'config.yaml').write_text('auth:\n  adopt_external_logins: false\n')
        model = ThreadingHTTPServer(("127.0.0.1", 0), Model)
        thread = threading.Thread(target=model.serve_forever, daemon=True)
        thread.start()
        load_plugin(root)
        try:
            if args.serve:
                asyncio.run(exercise(root, home, model.server_port, seed_only=True))
                if args.owner_trust:
                    (Path(args.owner_trust).parent / 'native-home.txt').write_text(str(home))
                from bot_web.server import create_app
                import uvicorn
                if args.diagnostics:
                    from unittest.mock import patch
                    original_spawn = asyncio.create_subprocess_exec
                    async def diagnostic_spawn(*argv, **kwargs):
                        if any(str(arg).endswith('native_entry.py') for arg in argv):
                            kwargs['stderr'] = sys.stderr
                        return await original_spawn(*argv, **kwargs)
                    patch('bot_web.native.asyncio.create_subprocess_exec', diagnostic_spawn).start()
                    synthetic_calls = set()
                    built_avatar = '35b912c7-9dcc-464d-941c-b3bc78365030'
                    recorded_avatar = 'e0f0db58-7530-43ae-8da5-fb52ad0fd8f7'
                    voice_upload = 'upload:0433a8c7-5e87-4d75-839c-a79fecf5796e'
                    second_voice_upload = 'upload:b486933b-28e0-4ea8-866a-53de89805c13'
                    uploads = {}
                    storage = 'https://fpgwbdmvvurxnanvxjld.supabase.co'
                    built = {}
                    def synthetic_atmee(path, key, payload=None, *, idempotency=None):
                        character = 'bbcb7c08-35d3-44c2-86cd-28825ed7165e'
                        builder = key == 'sk_atmee_native-builder'
                        if not builder and key != 'sk_atmee_native-synthetic':
                            raise AssertionError('Only disposable fixture keys are accepted')
                        if path == '/v1/api_keys/current':
                            if builder:
                                return {'active': True, 'scopes': ['sessions', 'avatars:read', 'avatars:write', 'generation:write']}
                            return {'active': True, 'scopes': ['sessions', 'avatars:read'], 'avatarId': character}
                        if path == '/v1/avatars/' + character:
                            return {'id': character, 'name': 'Synthetic character', 'kind': 'conversational', 'readyToChat': True}
                        if builder and path == '/v1/avatars?limit=100':
                            return {'items': [{'id': character, 'name': 'Synthetic character', 'kind': 'conversational',
                                               'readyToChat': True}, *built.values()]}
                        if builder and path == '/v1/account':
                            return {'v2Access': 'granted', 'limits': {'v2Resolutions': [{'width': 384, 'height': 672}]}}
                        if builder and path == '/v1/generation/voices':
                            assert uuid.UUID(idempotency) and payload['voiceDescription'].startswith('Warm')
                            assert payload['avatarName'] == 'Aurora · Video test'
                            assert 220 <= len(payload['sampleText']) <= 600
                            return {'voices': [
                                {'upload': voice_upload, 'url': 'https://voice-assets.example.net/voice-one.wav?signature=first'},
                                {'upload': second_voice_upload, 'url': 'https://voice-assets.example.net/voice-two.wav?signature=second'},
                            ]}
                        if builder and path == '/v1/uploads':
                            kind = payload['kind']
                            mime = {'portrait': 'image/png', 'voice': 'audio/wav'}[kind]
                            assert payload['contentType'] == mime
                            ident = str(uuid.uuid4())
                            target = storage + '/storage/v1/object/upload/sign/assets/' + ident + '?token=fixture'
                            uploads[ident] = {'kind': kind, 'mime': mime, 'status': 'pending', 'target': target}
                            return {'uploadId': ident, 'uploadUrl': target, 'uploadHeaders': {'Content-Type': mime}}
                        if builder and path.startswith('/v1/uploads/'):
                            return {'status': uploads[path.split('/')[-1]]['status']}
                        if builder and path == '/v1/avatars' and payload:
                            ident = {'Aurora · Video test': built_avatar, 'Aurora · Recording test': recorded_avatar}[payload['name']]
                            assert ident not in built, 'Character creation was replayed'
                            assert payload['engine'] == 'v2' and payload['visibility'] == 'private'
                            image = uploads[payload['assets']['image']['url'].removeprefix('upload:')]
                            assert image['kind'] == 'portrait' and image['status'] == 'uploaded'
                            voice = payload['assets']['voice']['url']
                            if ident == built_avatar:
                                assert voice == voice_upload
                            else:
                                recording = uploads[voice.removeprefix('upload:')]
                                assert recording['kind'] == 'voice' and recording['status'] == 'uploaded'
                            assert payload['persona'] == {'whoPrompt': 'Approved Aurora character description.'}
                            built[ident] = {'id': ident, 'name': payload['name'],
                                            'kind': 'conversational', 'readyToChat': True}
                            return {'avatarId': ident, 'kind': 'conversational', 'status': 'building',
                                    'statusUrl': '/v1/avatars/' + ident}
                        if builder and path.startswith('/v1/avatars/') and path.split('/')[-1] in built:
                            return built[path.split('/')[-1]]
                        if path == '/v1/avatar_sessions':
                            assert payload == {'avatarId': character}
                            call = str(uuid.uuid4())
                            synthetic_calls.add(call)
                            return {'sessionId': call, 'livekitUrl': 'wss://atmanity.livekit.cloud',
                                    'agentToken': 'native-fixture-token-123456', 'maxDurationSeconds': 3600,
                                    'avatarParticipantIdentity': 'atmee-avatar-agent'}
                        if path.startswith('/v1/avatar_sessions/') and path.endswith('/end') and path.split('/')[3] in synthetic_calls:
                            return {'alreadyEnded': False}
                        raise AssertionError('Unexpected synthetic vendor operation')
                    patch('bot_web.atmee_video.provider', synthetic_atmee).start()
                    import io
                    class SyntheticRenderer:
                        def __init__(self, _av, _rtc, _avatar):
                            self.closed = asyncio.Event()
                            self.claimed = False
                            self.speech = None
                            self.generation = 0

                        async def connect(self, url, token):
                            assert url == 'wss://atmanity.livekit.cloud'
                            assert token == 'native-fixture-token-123456'

                        async def media(self):
                            self.claimed = True
                            source = Path(__file__).resolve().parents[2] / 'test/fixtures/atmee-relay.json'
                            with io.BytesIO(base64.b64decode(json.loads(source.read_text())['base64'])) as recording:
                                while fragment := recording.read(3000):
                                    yield fragment
                                    await asyncio.sleep(0.1)
                            await self.closed.wait()

                        async def say(self, upstream, generation):
                            with upstream:
                                assert self.generation == generation and upstream.read1(1)

                        async def interrupt(self):
                            self.generation += 1

                        async def close(self):
                            self.closed.set()

                    patch('bot_web.atmee_media.dependencies', lambda: (None, None)).start()
                    patch('bot_web.atmee_media.Relay', SyntheticRenderer).start()
                    from bot_web.live_voice import LiveVoice
                    native_voice = LiveVoice.invoke
                    async def synthetic_voice(self, operation, params, *, speech_rate=24000):
                        if operation == 'voice.start':
                            return {'call_id': self.spoken.begin(params['session_id'], 'fixture_voice'),
                                    'token': 'native-synthetic-scribe-token'}
                        if operation == 'voice.speech' and speech_rate == 16000:
                            voice, text = await self.spoken.speech(params['session_id'], params)
                            assert voice == 'fixture_voice' and text.startswith('Aurora ')
                            return io.BytesIO(bytes(6400))
                        return await native_voice(self, operation, params, speech_rate=speech_rate)
                    patch.object(LiveVoice, 'invoke', synthetic_voice).start()
                    from http.client import HTTPConnection
                    def synthetic_voice_cdn(host, *, timeout):
                        assert host == 'voice-assets.example.net'
                        return HTTPConnection('127.0.0.1', model.server_port, timeout=timeout)
                    patch('bot_web.atmee_build.PreviewConnection', synthetic_voice_cdn).start()
                    from contextlib import nullcontext
                    from types import SimpleNamespace
                    def synthetic_upload(request, *, timeout):
                        from PIL import Image
                        import io
                        import wave
                        ticket = next(item for item in uploads.values() if item['target'] == request.full_url)
                        assert request.get_method() == 'PUT'
                        assert dict(request.header_items()) == {'Content-type': ticket['mime']}
                        assert ticket['status'] == 'pending'
                        if ticket['kind'] == 'portrait':
                            with Image.open(io.BytesIO(request.data)) as image:
                                assert image.size == (96, 168), 'Portrait was cropped'
                        else:
                            with wave.open(io.BytesIO(request.data), 'rb') as audio:
                                assert audio.getnframes() == 12 * audio.getframerate()
                        ticket['status'] = 'uploaded'
                        return nullcontext()
                    patch('bot_web.atmee_build.build_opener', return_value=SimpleNamespace(open=synthetic_upload)).start()

                from bot_web.trust import OwnerTrust
                trust = OwnerTrust(json.loads(Path(args.owner_trust).read_text())) if args.owner_trust else None
                hosts = {args.public_host or f"127.0.0.1:{args.port}"}
                if args.short_leases:
                    import bot_web.server as bridge_module
                    bridge_module.HEARTBEAT_SECONDS = 0.2
                    bridge_module.LEASE_SECONDS = 1
                if trust:
                    from bot_web.native import NativeError, NativeGateway
                    from bot_web.operations import BotOperations
                    from bot_web.workspace import WorkspaceService, WorkspaceStore, workspace_path
                    gateway = NativeGateway()
                    workspace = WorkspaceService(BotOperations(gateway), WorkspaceStore(workspace_path()))
                    app = create_app("f" * 43, {args.origin}, hosts, gateway=gateway, trust=trust, workspace=workspace)
                    if args.diagnostics:
                        original_native_error = app.exception_handlers[NativeError]
                        async def report_fixture_error(request, error):
                            print('Synthetic Hermes error:', str(error), file=sys.stderr, flush=True)
                            return await original_native_error(request, error)
                        app.add_exception_handler(NativeError, report_fixture_error)
                    if args.short_leases:
                        # Test-only control; the bridge boundary still requires operator auth.
                        @app.post('/fixture/prepare-runtime')
                        async def prepare_runtime():
                            # Match a real plugin installation before owner first-use.
                            # No Bot Mode metadata, canonical chat or model turn is created.
                            await gateway.call('bot_web.runtime.prepare', {'profile': 'default'})
                            assert Model.turns == 0
                            return {'prepared': True, 'model_turns': Model.turns}
                        @app.post('/fixture/restart-native')
                        async def restart_native():
                            await gateway.stop()
                            await gateway.start()
                            return {'restarted': True}
                        @app.get('/fixture/busy-state')
                        async def busy_state():
                            return {'working': Model.slow_started.is_set(),
                                    'correction': Model.correction_started.is_set()}
                else:
                    app = create_app("f" * 43, {args.origin}, hosts, workspace=False)
                uvicorn.run(app, host="127.0.0.1", port=args.port, ssl_certfile=args.cert, ssl_keyfile=args.key,
                    access_log=False, proxy_headers=False, log_level="warning")
            else:
                asyncio.run(exercise(root, home, model.server_port))
        finally:
            model.shutdown()


if __name__ == "__main__":
    main()
