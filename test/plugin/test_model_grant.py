"""What the owner is told about the primary model, on every supported Hermes build."""
from contextlib import nullcontext
import sys
from types import ModuleType, SimpleNamespace
import unittest
from unittest.mock import patch

import test_security  # noqa: F401 -- loads bot_web
from bot_web import models_native
from bot_web.codex_binding import NativeCodexGrant
from bot_web.compatibility import SUPPORTED_BUILDS

SHARES_CODEX = 'af0cd4df34c73e41bcfcfa46c4081d1d83bdc81a'
REFUSAL = ('This Hermes version can’t share a Codex login with a new pebble. To create one, '
           'choose an API key or custom provider for your primary model in Hermes.')


def module(**attributes):
    stand_in = ModuleType('stand_in')
    vars(stand_in).update(attributes)
    return stand_in


def describe(revision, provider, providers=None):
    """``models.describe`` for a synthetic primary model on one Hermes build."""
    handlers = {}
    server = SimpleNamespace(method=lambda name: lambda handler: handlers.setdefault(name, handler),
        _ok=lambda rid, result: result, _err=lambda rid, code, message: {'error': message},
        _session_profile_runtime_scope=lambda params, **_: nullcontext())
    keyed = SimpleNamespace(auth_type='api_key', env_vars=['SYNTHETIC_API_KEY'])
    model = {'provider': provider, 'default': 'synthetic-model'}
    hermes = {
        'tui_gateway': module(server=server),
        'hermes_cli': module(),
        'hermes_cli.config': module(load_config=lambda: {'providers': providers or {}},
            read_user_config_raw=lambda: {'model': model}),
        'hermes_cli.profiles': module(get_profile_dir=lambda name: 'synthetic-home', list_profiles=lambda: []),
        'agent': module(),
        'agent.secret_scope': module(get_secret=lambda key: 'synthetic-key'),
        'providers': module(get_provider_profile=lambda name: keyed if name == 'synthetic-keyed' else None),
    }
    with patch.dict(sys.modules, hermes), \
            patch('bot_web.compatibility.check_native_adapter', return_value={'revision': revision}), \
            patch.object(models_native, 'observe', return_value=NativeCodexGrant({})):
        models_native.register()
        return handlers['bot_web.models'](1, {'action': 'describe'})


class ModelGrantTests(unittest.TestCase):
    def test_shared_codex_refusal_asks_for_no_update_on_any_build_that_refuses(self):
        for build in SUPPORTED_BUILDS:
            with self.subTest(version=build['version'], revision=build['revision'][:8]):
                result = describe(build['revision'], 'openai-codex')
                if build['revision'] == SHARES_CODEX:
                    self.assertTrue(result['supported'])
                else:
                    self.assertFalse(result['supported'])
                    self.assertEqual(result['reason'], {'code': 'NATIVE_UPGRADE_REQUIRED', 'message': REFUSAL})

    def test_the_providers_the_refusal_names_can_create_on_every_build(self):
        custom = {'synthetic-relay': {'base_url': 'https://relay.invalid/v1'}}
        for build in SUPPORTED_BUILDS:
            for provider, kind in [('synthetic-keyed', 'provider_api_key'), ('custom:synthetic-relay', 'selected_custom_provider')]:
                with self.subTest(version=build['version'], revision=build['revision'][:8], provider=provider):
                    result = describe(build['revision'], provider, custom)
                    self.assertEqual((result['supported'], result['auth_kind']), (True, kind))
