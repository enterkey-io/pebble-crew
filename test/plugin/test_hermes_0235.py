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
