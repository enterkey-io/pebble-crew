import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import test_security  # noqa: F401  (puts bot_web on the path)
import hermes_stub
from bot_web import room_identity

GATEWAY_ROOMS = hermes_stub.available('gateway')
if GATEWAY_ROOMS:
    from gateway import hosted_rooms

GATEWAY = 'gateway-a'


def _event(db, seq_id, kind, actor, payload):
    room = hosted_rooms.get_room(db, room_id='group-a') if hasattr(hosted_rooms, 'get_room') else None
    epoch = (room or {}).get('authority_epoch', 1)
    return hosted_rooms.append_event(db, room_id='group-a', event_id=seq_id, kind=kind, actor=actor,
                                     payload=payload, authority_gateway_id=GATEWAY, authority_epoch=epoch)


@unittest.skipUnless(GATEWAY_ROOMS, 'Reads real Hermes gateway rooms; install the pinned Hermes runtime to run it.')
class LatestMessageSeqTests(unittest.TestCase):
    """Only a member's visible message moves a group chat's unread cursor."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db = Path(self.tmp.name) / 'shared-state.db'
        hosted_rooms.create_room(self.db, room_id='group-a', name='Group A',
                                 members=[{'member_id': 'amy', 'profile': 'amy'}], authority_gateway_id=GATEWAY)
        self.path = patch.object(hosted_rooms, 'default_db_path', lambda: self.db)
        self.path.start()

    def tearDown(self):
        self.path.stop()
        self.tmp.cleanup()

    def append(self, event_id, kind, actor, payload):
        try:
            return _event(self.db, event_id, kind, actor, payload)
        except hosted_rooms.HostedRoomError as error:
            self.skipTest(f'pinned Hermes rejects {kind}: {error}')

    def test_system_activity_and_owner_events_never_count(self):
        self.assertEqual(room_identity.latest_message_seq('group-a'), 0)
        self.append('user:1', 'message.user', {'kind': 'user', 'id': 'owner'}, {'text': 'hi'})
        self.append('activity:1', 'room.activity', {'kind': 'gateway', 'id': GATEWAY}, {'status': 'settled'})
        self.assertEqual(room_identity.latest_message_seq('group-a'), 0)
        reply = self.append('dmessage:1', 'message.member', {'kind': 'member', 'id': 'amy'}, {'text': 'Hello'})
        self.append('settled:1', 'turn.settled', {'kind': 'gateway', 'id': GATEWAY}, {'passed': False})
        self.append('dmessage:2', 'message.member', {'kind': 'member', 'id': 'amy'}, {'text': '   '})
        self.assertEqual(room_identity.latest_message_seq('group-a'), reply['seq'])

    def test_unreadable_store_returns_none(self):
        self.path.stop()
        self.path = patch.object(hosted_rooms, 'default_db_path', lambda: Path(self.tmp.name) / 'absent.db')
        self.path.start()
        self.assertIsNone(room_identity.latest_message_seq('group-a'))
