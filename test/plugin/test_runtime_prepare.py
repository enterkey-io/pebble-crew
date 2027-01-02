"""Giving a profile this plugin: what a failed download leaves on disk. Made-up Hermes modules."""
import contextlib
import importlib.util
from pathlib import Path
import sys
import tempfile
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import patch
import test_security
from bot_web import conversation_presentation, payload

SOURCE = Path(test_security.ROOT) / 'plugins/bot-web'


def module(name, **attributes):
    value = ModuleType(name)
    value.__spec__ = importlib.util.spec_from_loader(name, None)
    value.__path__ = []
    for key, item in attributes.items():
        setattr(value, key, item)
    return value


class RuntimePrepareTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name).resolve()
        (self.root / 'alpha').mkdir()
        self.online, self.enabled, self.synced = False, set(), 0
        profiles = module('hermes_cli.profiles', get_profile_dir=lambda name: self.root / name,
                          list_profiles=lambda: [SimpleNamespace(name=path.name) for path in self.root.iterdir()],
                          validate_profile_name=lambda name: None)
        config = module('hermes_cli.config', load_config_readonly=lambda: {'plugins': {'enabled': sorted(self.enabled)}})
        admission = module('hermes_cli.plugins_admission',
                           candidate_member_dirs=lambda *_, extra_dirs=(): list(extra_dirs))
        modules = {'hermes_cli': module('hermes_cli'), 'hermes_cli.profiles': profiles, 'hermes_cli.config': config,
                   'hermes_cli.plugins_admission': admission, 'pm': module('pm'),
                   'hermes_cli.plugins_cmd': module('hermes_cli.plugins_cmd', dashboard_set_agent_plugin_enabled=self.enable),
                   'pm.client': module('pm.client', sync_venv=self.download),
                   'pm.plugin_inputs': module('pm.plugin_inputs', Members=dict),
                   'payload': payload, 'conversation_presentation': conversation_presentation}
        self.handlers = {}
        server = SimpleNamespace(method=lambda name: lambda fn: self.handlers.setdefault(name, fn),
                                 _session_profile_runtime_scope=lambda _: contextlib.nullcontext(),
                                 _ok=lambda _rid, value: value, _err=lambda _rid, code, _message: {'error': code})
        modules['tui_gateway'] = SimpleNamespace(server=server)
        patched = patch.dict(sys.modules, modules)
        patched.start()
        self.addCleanup(patched.stop)
        spec = importlib.util.spec_from_file_location('native_extensions_prepare_test', SOURCE / 'native_extensions.py')
        extension = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(extension)
        extension.register(SOURCE)

    def download(self, **_):
        # Like Hermes 0.23.5, which still has something to add on the sync after the first build.
        if self.synced == 2:
            return
        if not self.online:
            raise OSError('synthetic blocked download')
        self.synced += 1

    def enable(self, name, *, enabled):
        try:
            self.download()
        except OSError:
            return {'ok': False}
        self.enabled.add(name)
        return {'ok': True}

    def call(self, method):
        return self.handlers['bot_web.runtime.' + method](1, {'profile': 'alpha'})

    def test_a_blocked_download_leaves_an_existing_profile_ready_to_prepare_again(self):
        self.assertIn('error', self.call('prepare'))
        self.assertEqual(self.call('verify')['state'], 'absent')
        self.assertEqual(list((self.root / 'alpha').iterdir()), [])
        self.online = True
        self.assertTrue(self.call('prepare')['prepared'])
        self.assertTrue(self.call('verify')['verified'])

    def test_everything_is_downloaded_before_the_profile_needs_it(self):
        self.online = True
        self.assertTrue(self.call('ready')['ready'])
        self.online = False
        self.assertNotIn('error', self.call('prepare'), 'The profile still needed a download')
