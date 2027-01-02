"""Creating a pebble while Hermes cannot download, then finishing the same pebble once it can.

Real pinned Hermes in a disposable home, with a made-up key. No model request. The network is cut
by a proxy address nothing listens on; only the later steps may reach it.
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
    import yaml
    from bot_web.compatibility import check_native_adapter
    from bot_web.native import NativeGateway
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

    async def approve(name):
        current = await workspace.invoke('workspace.describe', {})
        model = await native.call('bot_web.models', {'action': 'describe'})
        ident, _ = store.request('default', 'agent.create', {'name': name, 'display_name': name.title(),
            'soul': 'SYNTHETIC_PERSONALITY', 'role': 'Runs the server', 'model_source': 'default',
            'model_fingerprint': model['fingerprint'], 'skills': [], 'toolsets': ['workspace'],
            'manager': 'default', 'team': None, 'expected_revision': current['revision']})
        review = await workspace.invoke('requests.review', {'id': ident})
        assert review['kind'] == 'ready', review
        return ident, await workspace.invoke('requests.approve', {'id': ident,
            'fingerprint': review['request']['fingerprint'], 'review_digest': review['digest']})

    async def bot(name):
        current = await workspace.invoke('workspace.describe', {})
        return current['revision'], next(bot for bot in current['bots'] if bot['profile'] == name)

    async def finish(name, identity):
        revision, row = await bot(name)
        return await workspace.invoke('agent.onboard', {'profile': name, 'id': identity, 'name': row['name'],
            'handle': row['handle'], 'appearance': row['appearance'], 'photo': None, 'manager': row['manager'],
            'role': {key: row['role'][key] for key in ('title', 'description')}, 'expected_revision': revision})

    async def until_done(outcome, name, identity):
        """A download can outlast one call. Ask again, as the owner would."""
        for _ in range(8):
            if outcome['state'] == 'completed':
                return
            assert outcome['state'] == 'partial' and 'may still be preparing' in outcome['error'], outcome
            outcome = await finish(name, identity)
        raise AssertionError('The download never finished')

    def kept(name):
        folder = home / 'profiles' / name
        return yaml.safe_load((folder / 'config.yaml').read_text()), (folder / 'SOUL.md').read_text(), (folder / '.env').read_text()

    def setup(name):
        """What creation sets. Hermes 0.23.5 also adds a default plugin of its own, only while online."""
        config, soul, secrets = kept(name)
        chosen = {key: config.get(key) for key in ('model', 'skills', 'tools', 'platform_toolsets')}
        return chosen, 'bot-web' in config['plugins']['enabled'], soul, secrets

    def environments():
        return set(home.glob('installs/*/environments/*'))

    try:
        await restart(BLOCKED)
        found = await workspace.invoke('workspace.detect_primary', {})
        await workspace.invoke('workspace.initialize', {'profile': 'default', 'handle': 'aurora',
            'appearance': {'kind': 'shape', 'shape': 'petal', 'color': 'white'}, 'photo': None,
            'expected_revision': found['revision']})
        before = environments()
        ident, made = await approve('ron')
        if downloads:
            identity = made['result'].get('id')
            for outcome in (made['result'], await finish('ron', identity)):
                assert outcome['state'] == 'partial' and 'could not download' in outcome['error'], outcome
            assert environments() == before, 'A failed creation changed the shared environment'
            _, row = await bot('ron')
            assert row['unfinished'] and not row['enrolled'] and row['id'] == identity, row
            assert row['role']['description'] == 'Runs the server' and row['manager'] == 'default', row

            await restart(network)
            await until_done(await finish('ron', identity), 'ron', identity)
        assert store.request_by_id(ident)['state'] == 'completed', made
        _, row = await bot('ron')
        assert row['enrolled'] and row['canonical'] and not row['unfinished'], row
        assert (await native.call('bot_web.runtime.verify', {'profile': 'ron'}))['verified']

        # A pebble created without any trouble is the measure of a finished one.
        other, made = await approve('eve')
        await until_done(made['result'], 'eve', made['result'].get('id'))
        assert store.request_by_id(other)['state'] == 'completed'
        assert setup('ron') == setup('eve'), (setup('ron'), setup('eve'))
        assert setup('ron')[0]['model']['provider'] == 'ollama-cloud' and 'synthetic-selected-key' in setup('ron')[3]

        finished, built = kept('ron'), environments()
        assert (await finish('ron', row['id']))['state'] == 'completed'
        assert kept('ron') == finished and environments() == built, 'Finishing again changed the pebble'
        print(json.dumps({'creation_download': 'pass', 'revision': native.build['revision'],
            'failed_download_keeps_one_profile': 'pass' if downloads else 'this build downloads nothing',
            'finished_pebble_equals_a_fresh_one': 'pass', 'finishing_again_changes_nothing': 'pass',
            'environments_built': len(built - before), 'model_calls': 0}))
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
