"""Hermes 0.23 adapter boundaries: room store routing, mailbox owner pins, turn identity,
per-build fingerprints and spoken-turn replays. Each test runs without Hermes installed."""
from contextlib import closing
from hashlib import sha256
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch
import test_security  # noqa: F401  (puts bot_web on the path)
from test_security import Native
from bot_web.operations import BotOperations, InvalidOperation


def room_store(path, rows):
    with closing(sqlite3.connect(path)) as db:
        db.execute('CREATE TABLE hosted_rooms(room_id TEXT PRIMARY KEY, authority_gateway_id TEXT, created_at REAL, members_json TEXT, disbanded_at REAL)')
        for room_id, authority in rows:
            db.execute('INSERT INTO hosted_rooms VALUES(?,?,1.0,?,NULL)', (room_id, authority, '[]'))
        db.commit()


class RoomStoreRoutingTests(unittest.TestCase):
    """The room store is the one Hermes routes a room to; never guessed, never both."""

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.standalone, self.gateway = self.root / 'shared-state.db', self.root / 'state.db'
        self.ready = True
        modules = {
            'gateway.hosted_rooms': SimpleNamespace(default_db_path=lambda: self.standalone),
            'gateway.hosted_rooms_gateway_import': SimpleNamespace(handoff_gateway_id=lambda: 'install:x:gateway-store'),
            'persistence_assembly': SimpleNamespace(profile_scope=lambda home: home,
                                                    store_location=lambda scope: Path(scope) / 'state.db'),
            'hermes_cli.gateway_runtime': SimpleNamespace(discover_gateway_endpoint=lambda home, timeout: SimpleNamespace(
                state='ready' if self.ready else 'absent')),
        }
        patcher = patch.dict(sys.modules, modules)
        patcher.start()
        self.addCleanup(patcher.stop)

    def resolve(self, room_id):
        from bot_web.room_identity import room_database
        with closing(room_database(room_id)) as db:
            return db.execute('SELECT authority_gateway_id FROM hosted_rooms WHERE room_id=?', (room_id,)).fetchone()[0]

    def test_gateway_room_is_read_from_the_gateway_store_and_a_handed_copy_is_ignored(self):
        room_store(self.standalone, [('handed', 'install:x:gateway-store'), ('local', 'install:x')])
        room_store(self.gateway, [('handed', 'install:x'), ('created', 'install:x')])
        self.assertEqual(self.resolve('created'), 'install:x')
        self.assertEqual(self.resolve('handed'), 'install:x')
        self.assertEqual(self.resolve('local'), 'install:x')

    def test_ambiguous_missing_or_ownerless_rooms_fail_closed(self):
        room_store(self.standalone, [('twice', 'install:x')])
        room_store(self.gateway, [('twice', 'install:x'), ('owned', 'install:x')])
        with self.assertRaisesRegex(InvalidOperation, 'more than one owner'):
            self.resolve('twice')
        with self.assertRaisesRegex(InvalidOperation, 'no longer available'):
            self.resolve('missing')
        self.ready = False
        with self.assertRaisesRegex(InvalidOperation, 'not running'):
            self.resolve('owned')


class RoomDestinationTests(unittest.TestCase):
    """hosted_rooms.profiles entries are added for the owning profile, never replaced."""

    def test_missing_destinations_are_added_and_owner_entries_are_kept(self):
        from contextlib import nullcontext
        import threading
        from bot_web.groups import declare_destinations
        saved = {'config': {'model': {'default': 'm'}, 'hosted_rooms': {'discussion': {'max_rounds': 3}}}}
        config = SimpleNamespace(_CONFIG_LOCK=threading.Lock(), read_user_config_raw=lambda: json.loads(json.dumps(saved['config'])),
                                 save_config=lambda value, preserve_keys=None: saved.update(config=value))
        modules = {'hermes_cli.config': config,
                   'hermes_cli.profiles': SimpleNamespace(get_profile_dir=lambda name: f'/homes/{name}'),
                   'hermes_cli.web_server_profiles': SimpleNamespace(_config_profile_scope=lambda name: nullcontext())}
        with patch.dict(sys.modules, modules):
            declare_destinations(['sage'])
            self.assertEqual(saved['config']['hosted_rooms'], {'discussion': {'max_rounds': 3},
                                                               'profiles': {'sage': str(Path('/homes/sage').resolve())}})
            saved['config']['hosted_rooms']['profiles']['nova'] = '/elsewhere/nova'
            with self.assertRaisesRegex(InvalidOperation, 'routes group member nova elsewhere'):
                declare_destinations(['nova'])
            self.assertEqual(saved['config']['hosted_rooms']['profiles']['nova'], '/elsewhere/nova')


class MailboxOwnerTests(unittest.TestCase):
    def test_owner_pin_matches_either_receipt_form_and_nothing_else(self):
        from bot_web.exchanges import same_owner
        pinned = {'profile_home': '/h', 'session_id': 'tip', 'lease_id': 'l', 'live_session_id': 'tip', 'canonical': True}
        self.assertTrue(same_owner({'owner': dict(pinned)}, pinned))
        self.assertFalse(same_owner({'owner': {**pinned, 'lease_id': 'other'}}, pinned))
        self.assertTrue(same_owner({'profile_home': '/h', 'session_id': 'tip'}, pinned))
        self.assertFalse(same_owner({'profile_home': '/h', 'session_id': 'older'}, pinned))
        self.assertFalse(same_owner({'profile_home': '/other', 'session_id': 'tip'}, pinned))
        self.assertFalse(same_owner({}, pinned))


class TurnIdentityTests(unittest.TestCase):
    def test_gateway_route_key_falls_back_to_the_verified_session_id(self):
        from bot_web import runtime
        env = {'HERMES_SESSION_KEY': 'agent:main:local:dm:route', 'HERMES_SESSION_ID': 'stored-1'}
        owners = {'stored-1': 'alpha'}
        with patch.dict(sys.modules, {'gateway.session_context': SimpleNamespace(get_session_env=lambda name, default='': env.get(name, default))}), \
             patch.object(runtime, 'caller', side_effect=lambda store, sid: owners.get(sid)):
            self.assertEqual(runtime.native_session_key(None, 'alpha'), 'stored-1')
            self.assertEqual(runtime.native_session_key(None, 'beta'), '')
            env['HERMES_SESSION_KEY'] = 'stored-1'
            self.assertEqual(runtime.native_session_key(None, 'alpha'), 'stored-1')


class PerBuildFingerprintTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        (self.root / 'shared.py').write_bytes(b'shared')
        (self.root / 'added.py').write_bytes(b'added')
        digest = lambda data: sha256(data).hexdigest()
        older = {'version': 'old', 'revision': 'a'*40, 'server_requests': True, 'files': {'shared.py': digest(b'old')}}
        newer = {'version': 'new', 'revision': 'b'*40, 'server_requests': True, 'native_host': 'serve',
                 'files': {'shared.py': digest(b'shared'), 'added.py': digest(b'added')}}
        for patcher in [patch('bot_web.compatibility.SUPPORTED_BUILDS', [older, newer]),
                        patch('bot_web.compatibility.find_spec', return_value=SimpleNamespace(submodule_search_locations=[str(self.root)]))]:
            patcher.start(); self.addCleanup(patcher.stop)

    def test_a_build_matches_only_its_own_complete_file_set_and_reports_its_host(self):
        from bot_web.compatibility import inspect_native_adapter
        report = inspect_native_adapter()
        self.assertTrue(report['supported'])
        self.assertEqual((report['version'], report['native_host']), ('new', 'serve'))
        self.assertEqual(set(report['fingerprints']), {'shared.py', 'added.py'})
        (self.root / 'added.py').write_bytes(b'changed')
        self.assertFalse(inspect_native_adapter()['supported'])
        (self.root / 'added.py').unlink()
        self.assertFalse(inspect_native_adapter()['supported'])


class SpokenReplayTests(unittest.IsolatedAsyncioTestCase):
    async def test_a_retried_submit_of_a_finished_turn_carries_the_reply_text(self):
        from bot_web.live_voice import LiveVoice
        ops = BotOperations(Native())
        ops.sessions['live-alpha'] = 'alpha'
        ops.session_incarnations['live-alpha'] = 'a'*64
        voice = LiveVoice(ops)
        ready = {'state': 'ready', 'user_row_id': 3, 'assistant_row_id': 4}
        voice.spoken = SimpleNamespace(submit=AsyncMock(return_value=dict(ready)),
                                       reply_text=AsyncMock(return_value='Spoken reply'))
        with patch('bot_web.live_voice.supported', return_value=True):
            result = await voice.invoke('voice.submit', {'session_id': 'live-alpha', 'call_id': 'c', 'utterance_id': 'u', 'text': 'hi'})
        self.assertEqual(result, {**ready, 'assistant_text': 'Spoken reply'})


if __name__ == '__main__':
    unittest.main()


class ReachableVerifyTests(unittest.TestCase):
    """verify --via proves the bridge over the address the host reaches, read-only."""

    def test_bridge_connect_heartbeat_and_own_disconnect_travel_the_given_route(self):
        from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
        import threading
        from bot_web import host_service
        seen = []

        class Bridge(BaseHTTPRequestHandler):
            def log_message(self, *args): pass

            def reply(self, body, *, stream=False):
                self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers()
                self.wfile.write(body if stream else json.dumps(body).encode())

            def do_POST(self):
                seen.append(('POST', self.path, self.headers.get('Authorization'), self.headers.get('Host')))
                self.reply({'connection': 'probe-lease', 'bridge_version': '9.9.9', 'capabilities': {'owner_login': True}})

            def do_DELETE(self):
                seen.append(('DELETE', self.path, self.headers.get('X-Bot-Connection'), None)); self.reply({})

            def do_GET(self):
                seen.append(('GET', self.path, self.headers.get('X-Bot-Connection'), None))
                if self.path == '/api/instance/status':
                    return self.reply({'setupRequired': False})
                self.reply(b'{"type":"bridge.ready"}\n{"type":"bridge.heartbeat"}\n', stream=True)

        bridge, web = ThreadingHTTPServer(('127.0.0.1', 0), Bridge), ThreadingHTTPServer(('127.0.0.1', 0), Bridge)
        for server in (bridge, web):
            threading.Thread(target=server.serve_forever, daemon=True).start()
            self.addCleanup(server.shutdown)
        install = {'origin': 'https://crew.example', 'bridge_port': 1, 'web_port': web.server_address[1],
                   'operator_token': 'operator-secret', 'active_release': 'r1'}
        with patch.object(host_service, 'load_install', return_value=install), \
             patch.object(host_service, 'read_private', side_effect=lambda path: {'version': '9.9.9'} if path.name == 'release.json' else {'release': 'r1'}), \
             patch.object(host_service, 'release_dir', return_value=Path('/release')):
            via = f'http://127.0.0.1:{bridge.server_address[1]}'
            result = host_service.status('/state', stream=True, via=via)
            with self.assertRaisesRegex(ValueError, 'only for loopback, private or tailnet'):
                host_service.status('/state', stream=True, via='http://8.8.8.8:8788')
        self.assertTrue(result['ready'], result)
        self.assertEqual(result['route_checked'], via)
        bridge_calls = [call for call in seen if call[1] != '/api/instance/status']
        self.assertEqual([c[:2] for c in bridge_calls], [('POST', '/v1/connect'), ('GET', '/v1/events'), ('DELETE', '/v1/connect')])
        self.assertEqual(bridge_calls[0][2:], ('Bearer operator-secret', 'crew.example'))
        self.assertEqual(bridge_calls[2][2], 'probe-lease')


class UpdatePreflightTests(unittest.TestCase):
    """update refuses up front, changing nothing, when the supervised manager is not running."""

    def test_update_requires_a_live_recently_refreshed_manager(self):
        import os
        from bot_web import host_service
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        record = root / 'service.json'
        with self.assertRaisesRegex(ValueError, 'start pebble-crew.service'):
            host_service.require_manager(root)
        with patch.object(host_service, 'read_private', side_effect=lambda path: json.loads(path.read_text())):
            record.write_text(json.dumps({'schema': 1, 'pid': os.getpid(), 'release': 'r1'}))
            host_service.require_manager(root)
            stale = record.stat().st_mtime - 60
            os.utime(record, (stale, stale))
            with self.assertRaisesRegex(ValueError, 'not running'):
                host_service.require_manager(root)
            record.write_text(json.dumps({'schema': 1, 'pid': 2 ** 22 + 12345, 'release': 'r1'}))
            with self.assertRaisesRegex(ValueError, 'not running'):
                host_service.require_manager(root)


class DoctorReportTests(unittest.TestCase):
    def test_hermes_version_prefers_the_install_stamp_then_the_fingerprinted_build(self):
        from bot_web.compatibility import hermes_version
        report = {'supported': True, 'version': '0.23.5', 'distribution_version': '0.0.0'}
        stamped = SimpleNamespace(get_version_info=lambda: SimpleNamespace(source='docker', base_version='0.23.5+6'))
        from_git = SimpleNamespace(get_version_info=lambda: SimpleNamespace(source='git', base_version='0.11.0'))
        with patch.dict(sys.modules, {'hermes_cli.version_info': stamped}):
            self.assertEqual(hermes_version(report), ('0.23.5+6', 'install-stamp'))
        with patch.dict(sys.modules, {'hermes_cli.version_info': from_git}):
            self.assertEqual(hermes_version(report), ('0.23.5', 'fingerprinted-build'))
            self.assertEqual(hermes_version({**report, 'supported': False}), ('0.0.0', 'package-metadata'))

    def test_gateway_report_lists_enrolled_pebbles_whose_gateway_is_not_running(self):
        from bot_web import compatibility
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        path = Path(directory.name) / 'workspace.sqlite'
        bots = {'default': {'profile': 'default', 'enrolled': True}, 'sage': {'profile': 'sage', 'enrolled': True},
                'old': {'profile': 'old', 'enrolled': True, 'deleted': True}, 'draft': {'profile': 'draft'}}
        with closing(sqlite3.connect(path)) as db:
            db.execute('CREATE TABLE workspace(id INTEGER PRIMARY KEY, revision INTEGER, data TEXT)')
            db.execute('INSERT INTO workspace VALUES(1,1,?)', (json.dumps({'bots': bots}),))
            db.commit()
        before = path.read_bytes()
        running = {'default'}
        modules = {'hermes_cli.gateway_runtime': SimpleNamespace(discover_gateway_endpoint=lambda home, timeout: SimpleNamespace(
                       state='ready' if Path(home).name in running else 'absent')),
                   'hermes_cli.profiles': SimpleNamespace(get_profile_dir=lambda name: f'/homes/{name}')}
        with patch.dict(sys.modules, modules), patch('bot_web.workspace.workspace_path', return_value=path):
            report = compatibility.gateway_report()
        self.assertEqual(report, {'checked': True, 'profiles': {'default': 'ready', 'sage': 'absent'}, 'not_running': ['sage']})
        self.assertEqual(path.read_bytes(), before)


def bot_web_cli():
    """The registered `hermes bot-web` parser and handler, as Hermes's CLI wires them."""
    import argparse
    from unittest.mock import MagicMock
    import bot_web
    ctx = MagicMock()
    bot_web.register(ctx)
    _, _, setup, run = ctx.register_cli_command.call_args.args
    parser = argparse.ArgumentParser(prog='hermes bot-web')
    setup(parser)
    return parser, run


class CleanRefusalTests(unittest.TestCase):
    """Expected refusals print one line and exit 1; real failures keep their traceback."""

    def test_update_with_the_service_stopped_is_one_line_and_exit_1(self):
        import io
        from contextlib import redirect_stderr
        parser, run = bot_web_cli()
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        errors = io.StringIO()
        with patch('bot_web.host_install.state_dir', return_value=Path(directory.name)), \
             patch('bot_web.host_install.install') as install, redirect_stderr(errors):
            with self.assertRaises(SystemExit) as stopped:
                run(parser.parse_args(['update']))
        self.assertEqual(stopped.exception.code, 1)
        self.assertEqual(errors.getvalue().count('\n'), 1)
        self.assertTrue(errors.getvalue().startswith('bot-web: The Pebble Crew service is not running.'))
        self.assertNotIn('Traceback', errors.getvalue())
        install.assert_not_called()

    def test_an_unexpected_failure_is_not_hidden(self):
        parser, run = bot_web_cli()
        with patch('bot_web.host_service.require_manager', side_effect=KeyError('bug')), \
             patch('bot_web.host_install.state_dir', return_value=Path('/nonexistent')):
            with self.assertRaises(KeyError):
                run(parser.parse_args(['update']))

    def test_verify_via_without_a_url_uses_the_owner_web_on_loopback(self):
        from bot_web import host_service
        parser, _ = bot_web_cli()
        self.assertEqual(parser.parse_args(['verify', '--via']).via, host_service.LOCAL_WEB)
        install = {'origin': 'https://crew.example', 'bridge_port': 1, 'web_port': 8797,
                   'operator_token': 't', 'active_release': 'r1'}
        bases = []

        def fake_request(value, path, *, via=None, port=None, public=False, **_):
            bases.append(via or f'loopback:{port or value["bridge_port"]}')
            raise OSError('stop here')
        with patch.object(host_service, 'load_install', return_value=install), \
             patch.object(host_service, 'read_private', return_value={'version': '9', 'release': 'r1'}), \
             patch.object(host_service, 'release_dir', return_value=Path('/release')), \
             patch.object(host_service, 'request', side_effect=fake_request):
            host_service.status('/state', stream=True, via=host_service.LOCAL_WEB)
        self.assertIn('http://127.0.0.1:8797', bases)
