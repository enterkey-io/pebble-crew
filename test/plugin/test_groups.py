from copy import deepcopy
import json
import unittest
import test_workspace as fixture
from bot_web.native import NativeError
from bot_web.operations import InvalidOperation
from bot_web.workspace import WorkspaceStore, WorkspaceService
from bot_web.operations import BotOperations


class ExplicitGroupTests(unittest.IsolatedAsyncioTestCase):
    asyncTearDown = fixture.WorkspaceTests.asyncTearDown
    async def asyncSetUp(self):
        await fixture.WorkspaceTests.asyncSetUp(self)
        self.rooms = {}; self.creates = []; self.mode = 'normal'; self.fail_read = False
        self.foreign = set(); self.listed_only = set(); self.seatable = None
        previous = self.native.call
        async def native(method, params):
            if method == 'bot_web.identities': return {'identities': {'default': 'a'*64, 'amy': 'b'*64}}
            if method == 'groups.state':
                self.assertTrue(params.get('include_disbanded'))
                if self.fail_read:
                    self.fail_read = False
                    raise NativeError('Unknown network failure')
                if self.mode == 'unknown': raise NativeError('Unverified not found')
                if self.mode == 'expired': raise NativeError('Retired', reason='room_history_expired')
                room = self.rooms.get(params['room_id'])
                if self.mode.startswith('gateway') and room is None:
                    # A 0.23 gateway answers an absent room exactly like another owner's room.
                    raise NativeError('Refused', reason='permission_denied')
                if room is None: raise NativeError('Missing', reason='room_not_found')
                return {'room': deepcopy(room)}
            if method == 'groups.create':
                self.creates.append(deepcopy(params))
                if params['room_id'] in self.foreign:
                    raise NativeError('Refused', reason='permission_denied')
                if self.mode != 'lost-before':
                    self.rooms[params['room_id']] = {**deepcopy(params), 'created_at': 1700000000.123456}
                if self.mode in {'lost-after', 'lost-before'}:
                    self.fail_read = True
                    raise NativeError('Lost acknowledgement')
                return {'room': self.rooms[params['room_id']]}
            if method == 'groups.capabilities':
                return {} if self.seatable is None else {'seatable_profiles': sorted(self.seatable)}
            if method == 'groups.list':
                listed = list(self.rooms.values()) + [{'room_id': ident} for ident in self.listed_only]
                return {'rooms': listed}
            return await previous(method, params)
        self.native.call = native
        await self.service.sync(include_model=False)
        self.params = {'room_id': 'explicit-group', 'name': 'Topic discussion', 'profiles': ['default', 'amy']}

    async def create(self): return await self.service.invoke('room.create', self.params)

    async def test_normal_creation_and_exact_retry_preserve_native_identity_and_roster(self):
        result = await self.create(); self.assertEqual(result['state'], 'ready')
        self.assertEqual(result, await self.create()); self.assertEqual(len(self.creates), 1)
        self.assertEqual(result['room']['read_key'], 'room:explicit-group:1700000000.123456')
        self.assertEqual(result['room']['members'], self.creates[0]['members'])
        snapshot = await self.service.invoke('workspace.snapshot', {})
        references = [i for s in snapshot['organization']['sections'] for i in s['items'] if i['kind'] == 'group']
        self.assertEqual(references[0]['readKey'], result['room']['read_key'])
        self.assertFalse(any(m in {'groups.send', 'prompt.submit'} for m, _ in self.native.calls))

    async def test_lost_acknowledgement_recovers_same_room_after_restart_and_name_change(self):
        self.mode = 'lost-after'
        self.assertEqual(await self.create(), {'state': 'uncertain'})
        self.native.profiles[1]['ui_meta']['hermes-bots']['title'] = 'Renamed later'
        reopened = WorkspaceStore(self.path)
        try:
            service = WorkspaceService(BotOperations(self.native), reopened)
            recovered = await service.invoke('room.create', self.params)
        finally: reopened.db.close()
        self.assertEqual(recovered['state'], 'ready'); self.assertEqual(len(self.creates), 1)
        self.assertEqual(recovered['room']['members'], self.creates[0]['members'])
        self.assertEqual(recovered['room']['members'][1]['display_name'], 'Amy')

    async def test_unknown_absence_and_expired_history_never_authorize_creation(self):
        for mode in ('unknown', 'expired'):
            self.mode = mode
            self.assertEqual(await self.create(), {'state': 'uncertain'})
        self.assertEqual(self.creates, [])
        self.mode = 'normal'
        self.assertEqual((await self.create())['state'], 'ready')

    async def test_gateway_refusal_is_absence_only_for_a_room_missing_from_the_owners_listing(self):
        self.mode = 'gateway'
        result = await self.create()
        self.assertEqual(result['state'], 'ready'); self.assertEqual(len(self.creates), 1)
        # A refused read of a room this owner still lists is never treated as absence.
        self.params = {**self.params, 'room_id': 'listed-elsewhere'}; self.listed_only.add('listed-elsewhere')
        self.assertEqual(await self.create(), {'state': 'uncertain'}); self.assertEqual(len(self.creates), 1)
        # Another owner's unlisted room: Hermes refuses the create and the read-back stays refused.
        self.params = {**self.params, 'room_id': 'foreign-room'}; self.foreign.add('foreign-room')
        self.assertEqual(await self.create(), {'state': 'uncertain'})
        self.assertNotIn('foreign-room', self.rooms)

    async def test_separately_owned_members_are_declared_only_while_their_gateway_runs(self):
        import sys
        from types import SimpleNamespace
        from unittest.mock import patch
        self.seatable, running, declared = {'default'}, {'amy': False}, []
        gateway_runtime = SimpleNamespace(discover_gateway_endpoint=lambda home, timeout: SimpleNamespace(
            state='ready' if running.get(Path(home).name) else 'absent'))
        profiles = SimpleNamespace(get_profile_dir=lambda name: f'/homes/{name}')
        def declare(names):
            declared.append(list(names)); self.seatable.update(names)
        from pathlib import Path
        with patch.dict(sys.modules, {'hermes_cli.gateway_runtime': gateway_runtime, 'hermes_cli.profiles': profiles}), \
             patch('bot_web.groups.declare_destinations', side_effect=declare):
            with self.assertRaisesRegex(InvalidOperation, 'Start the Hermes gateway for amy'):
                await self.create()
            self.assertEqual((self.creates, declared), ([], []))
            running['amy'] = True
            self.params = {**self.params, 'room_id': 'separate-gateways'}
            result = await self.create()
        self.assertEqual(result['state'], 'ready')
        self.assertEqual(declared, [['amy']])
        self.assertEqual([m['profile'] for m in self.creates[0]['members']], ['default', 'amy'])

    async def test_unconfirmed_attempt_is_not_replayed_and_existing_rooms_are_never_adopted(self):
        self.mode = 'lost-before'
        self.assertEqual(await self.create(), {'state': 'uncertain'})
        self.assertEqual(await self.create(), {'state': 'uncertain'}); self.assertEqual(len(self.creates), 1)
        self.params = {**self.params, 'room_id': 'unowned'}
        self.rooms['unowned'] = {'room_id': 'unowned', 'name': 'Existing room', 'members': [], 'created_at': 1}
        self.mode = 'normal'
        with self.assertRaises(InvalidOperation): await self.create()
        self.assertEqual(len(self.creates), 1)
        self.params = {**self.params, 'room_id': 'explicit-group', 'name': 'Different name'}
        with self.assertRaises(InvalidOperation): await self.create()

    async def test_only_exact_pinned_absence_is_classified(self):
        self.assertEqual(NativeError.from_rpc({'code': 4114, 'message': 'hosted room not found'}).reason, 'room_not_found')
        for error in [{'code': 5115, 'message': 'hosted room not found'}, {'code': 4114, 'message': 'other failure'}, {'code': 4114, 'message': 'hosted room not found', 'data': {'reason': 'room_history_expired'}}]:
            self.assertNotEqual(NativeError.from_rpc(error).reason, 'room_not_found')
