"""Creating a pebble while Hermes cannot download, then again once it can.

Real pinned Hermes in a disposable home, with a made-up key. No model request. The network is cut
by a proxy address nothing listens on; only the download step in the middle may reach it.
"""
import asyncio
from importlib.util import find_spec
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
from native_smoke import isolated_user_environment, load_plugin, package_network

ROOT = Path(__file__).resolve().parents[2]
BLOCKED = {'HTTPS_PROXY': 'http://127.0.0.1:9', 'HTTP_PROXY': 'http://127.0.0.1:9'}


async def verify(home, network):
    from bot_web.compatibility import check_native_adapter
    from bot_web.native import NativeError, NativeGateway
    from bot_web.operations import BotOperations
    from bot_web.workspace import WorkspaceService, WorkspaceStore
    downloads = check_native_adapter()['version'] != '0.21.0'
    native = NativeGateway()
    store = WorkspaceStore(home / 'bot-web' / 'workspace.sqlite')
    workspace = WorkspaceService(BotOperations(native), store)

    async def restart(environment):
        await native.stop()
        for name in BLOCKED:
            os.environ.pop(name, None)
        os.environ.update(environment)
        await native.start()

    async def approve(ident):
        review = await workspace.invoke('requests.review', {'id': ident})
        assert review['kind'] == 'ready', review
        return await workspace.invoke('requests.approve', {'id': ident,
            'fingerprint': review['request']['fingerprint'], 'review_digest': review['digest']})

    try:
        await restart(BLOCKED)
        found = await workspace.invoke('workspace.detect_primary', {})
        await workspace.invoke('workspace.initialize', {'profile': 'default', 'handle': 'aurora',
            'appearance': {'kind': 'shape', 'shape': 'petal', 'color': 'white'}, 'photo': None,
            'expected_revision': found['revision']})
        current = await workspace.invoke('workspace.describe', {})
        model = await native.call('bot_web.models', {'action': 'describe'})
        ident, _ = store.request('default', 'agent.create', {'name': 'ron', 'display_name': 'Ron',
            'soul': 'SYNTHETIC_PERSONALITY', 'role': 'Runs the server', 'model_source': 'default',
            'model_fingerprint': model['fingerprint'], 'skills': [], 'toolsets': ['workspace'],
            'manager': 'default', 'team': None, 'expected_revision': current['revision']})
        if downloads:
            blocked = await approve(ident)
            assert blocked['state'] == 'pending' and 'Nothing was created' in blocked['result']['error'], blocked
            assert not (home / 'profiles' / 'ron').exists()

            # An existing profile that fails the same download can be prepared again.
            await native.call('profiles.create', {'name': 'plain', 'no_alias': True, 'no_skills': True,
                                                  'mirror_credentials': False})
            try:
                await native.call('bot_web.runtime.prepare', {'profile': 'plain'})
                raise AssertionError('Prepared without the download')
            except NativeError:
                pass
            assert (await native.call('bot_web.runtime.verify', {'profile': 'plain'}))['state'] == 'absent'

            await restart(network)
            for attempt in range(8):
                try:
                    await native.call('bot_web.runtime.ready', {'profile': 'ron'})
                    break
                except NativeError:
                    assert attempt < 7, 'The download never finished'
            assert not (home / 'profiles' / 'ron').exists()
            await restart(BLOCKED)

        environments = set(home.glob('installs/*/environments/*'))
        created = await approve(ident)
        assert created['state'] == 'completed', created
        assert (home / 'profiles' / 'ron' / 'SOUL.md').read_text() == 'SYNTHETIC_PERSONALITY'
        assert (await native.call('bot_web.runtime.verify', {'profile': 'ron'}))['verified']
        assert set(home.glob('installs/*/environments/*')) == environments, 'Built again after the profile existed'
        print(json.dumps({'creation_download': 'pass', 'revision': native.build['revision'],
            'blocked_download_creates_nothing': 'pass' if downloads else 'this build downloads nothing',
            'same_request_succeeds_on_retry': 'pass', 'no_download_after_the_profile_exists': 'pass',
            'model_calls': 0}))
    finally:
        store.db.close()
        await native.stop()


def main():
    network = package_network(os.environ)
    native_root = Path(next(iter(find_spec('tui_gateway').submodule_search_locations))).resolve().parent
    with tempfile.TemporaryDirectory(prefix='creation-download-') as directory:
        home = Path(directory).resolve() / 'home'
        home.mkdir()
        os.environ.clear()
        os.environ.update(HERMES_HOME=str(home), HERMES_RUNTIME_DIR=str(Path(directory) / 'runtime'),
                          PATH=f'{Path(sys.executable).parent}:/usr/bin:/bin',
                          PYTHONPYCACHEPREFIX=str(Path(directory) / 'pycache'),
                          NO_PROXY='127.0.0.1,localhost', HERMES_NO_AUTO_INSTALL='1',
                          PYTHONPATH=str(native_root))
        os.environ.update(isolated_user_environment(directory))
        (home / '.env').write_text('OLLAMA_API_KEY=synthetic-selected-key\n')
        shutil.copytree(ROOT / 'plugins/bot-web', home / 'plugins/bot-web', ignore=shutil.ignore_patterns('__pycache__'))
        (home / 'config.yaml').write_text('model:\n  provider: ollama-cloud\n  default: glm-5.3-flash\nagent:\n  bot_mode_protocol: true\nplugins:\n  enabled: [bot-web]\n  entries:\n    bot-web:\n      enabled: true\n')
        load_plugin(ROOT)
        asyncio.run(verify(home, network))


if __name__ == '__main__':
    main()
