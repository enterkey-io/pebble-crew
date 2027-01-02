"""A pebble whose setup stopped halfway is finished in place: one profile, one attempt at a time.

Real bridges on one workspace file, against a made-up Hermes that keeps what each profile holds.
"""
import test_security
import asyncio
from copy import deepcopy
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest
from bot_web.native import NativeError
from bot_web.operations import BotOperations, InvalidOperation
from bot_web.workspace import WorkspaceService, WorkspaceStore

ROLE = {'title': 'Operator', 'description': 'Runs the server', 'responsibilities': 'Watch the disks',
        'boundaries': '', 'expectedOutputs': ''}
LOOK = {'kind': 'shape', 'shape': 'petal', 'color': 'white'}


class Hermes:
    """What a profile holds after each native call. Like Hermes, a new profile names the main model
    but has no login for it until the grant. ``broken`` maps a method to its failure."""

    def __init__(self):
        self.profiles, self.created, self.sent, self.broken, self.pause, self.stamps = {}, 0, [], {}, {}, 0
        self.main_model, self.unstamped = 'approved-model', False
        self.add('default', meta={'hermes-bots': {'title': 'Aurora'}}, chat=1)

    def add(self, name, **values):
        self.stamps += 1
        self.profiles[name] = {'stamp': f'{self.stamps:064x}', 'meta': {}, 'chat': 0, 'model': 'main', 'login': False, 'tools': None,
                               'plugin': False, **values}

    async def has_stored_bot_chat(self, profile):
        return bool(self.profiles[profile]['chat'])

    async def call(self, method, params):
        self.sent.append(method)
        result = self.reply(method, params)
        if method in self.pause:
            reached, released = self.pause[method]
            reached.set()
            await released.wait()
        if method in self.broken:
            raise self.broken[method]
        return result() if callable(result) else result

    def reply(self, method, params):
        home = self.profiles.get(params.get('name') or params.get('profile'))
        if method == 'profiles.list':
            return {'bot_mode_protocol': True, 'profiles': [
                {'name': name, 'is_default': name == 'default', 'ui_meta': deepcopy(row['meta']),
                 **({'canonical_session': {'id': name + '-chat'}} if row['chat'] else {})}
                for name, row in self.profiles.items()]}
        if method == 'bot_web.identities':
            return {'identities': {
                name: row['stamp'] for name, row in self.profiles.items() if not self.unstamped}}
        if method == 'bot_web.models' and params['action'] == 'describe':
            return {'supported': True, 'fingerprint': self.main_model, 'provider': 'main', 'model': 'main'}
        if method == 'profiles.describe':
            return {'skills': [{'name': 'unreviewed'}], 'toolsets_pinned': home['tools'] is not None,
                    'model': {'provider': home['model'], 'default': home['model']}}
        if method == 'session.list':
            return {'sessions': [{'id': params['profile'] + '-chat', 'title': 'Bot Chat'}] * home['chat']}
        if method in {'session.create', 'session.title'}:
            return lambda: self.chat(method, params)
        return lambda: self.change(method, params, home)

    def chat(self, method, params):
        if method == 'session.create':
            self.waiting = params['profile']
            return {'session_id': 'live'}
        self.profiles[self.waiting]['chat'] += 1
        return {}

    def change(self, method, params, home):
        if method == 'profiles.create':
            self.created += 1
            self.add(params['name'])
            return {'ok': True, 'soul_written': True}
        if method == 'bot_web.models':
            home.update(model='main', login=True)
            return {'configured': True}
        if method == 'bot_web.runtime.prepare':
            home['plugin'] = True
            return {'prepared': True}
        if method == 'profiles.configure':
            home['meta'].update(deepcopy(params.get('ui_meta', {})))
            if 'enabled_toolsets' in params:
                home['tools'] = params['enabled_toolsets']
            return {'applied': {'ui_meta': True, 'description': True, 'skills': True, 'toolsets': True}}
        raise AssertionError(f'Unexpected native method: {method}')


class UnfinishedCreationTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.hermes, self.stores = Hermes(), []
        self.bridge = self.start_bridge()
        found = await self.bridge.invoke('workspace.detect_primary', {})
        await self.bridge.invoke('workspace.initialize', {'profile': 'default', 'handle': 'aurora', 'appearance': LOOK,
                                                          'photo': None, 'expected_revision': found['revision']})

    async def asyncTearDown(self):
        for store in self.stores:
            store.db.close()
        self.directory.cleanup()

    def start_bridge(self):
        from bot_web.request_delivery import recover
        store = WorkspaceStore(Path(self.directory.name) / 'workspace.sqlite')
        self.stores.append(store)
        recover(store)
        return WorkspaceService(BotOperations(self.hermes), store)

    async def propose(self, name='ron'):
        state = await self.bridge.invoke('workspace.describe', {})
        ident, _ = self.bridge.store.request('default', 'agent.create', {'name': name, 'display_name': 'Ron',
            'soul': 'Calm and careful', 'role': ROLE, 'model_source': 'default', 'model_fingerprint': 'approved-model',
            'skills': [], 'toolsets': ['workspace'], 'manager': 'default', 'team': None,
            'expected_revision': state['revision']})
        return ident

    async def approve(self, ident, bridge=None):
        bridge = bridge or self.bridge
        review = await bridge.invoke('requests.review', {'id': ident})
        self.assertEqual(review['kind'], 'ready', review)
        return await bridge.invoke('requests.approve', {'id': ident, 'fingerprint': review['request']['fingerprint'],
                                                        'review_digest': review['digest']})

    async def half_made(self, failure=None, method='bot_web.runtime.prepare'):
        """A creation that stopped after its profile existed."""
        ident = await self.propose()
        self.hermes.broken[method] = failure or NativeError('synthetic')
        outcome = await self.approve(ident)
        self.hermes.broken.clear()
        self.assertEqual(outcome['state'], 'partial', outcome)
        return ident, outcome['result']

    async def finish(self, identity, bridge=None, **changes):
        self.assertIsNotNone(identity, 'The identity of the created profile was not saved')
        bridge = bridge or self.bridge
        state = await bridge.invoke('workspace.describe', {})
        bot = next(bot for bot in state['bots'] if bot['profile'] == 'ron')
        return await bridge.invoke('agent.onboard', {'profile': 'ron', 'id': identity, 'name': bot['name'],
            'handle': bot['handle'], 'appearance': bot['appearance'], 'photo': None,
            'role': {key: bot['role'][key] for key in ('title', 'description')}, 'manager': bot['manager'],
            'expected_revision': state['revision'], **changes})

    async def bot(self):
        state = await self.start_bridge().invoke('workspace.describe', {})
        return next(bot for bot in state['bots'] if bot['profile'] == 'ron')

    def request(self, ident):
        return self.bridge.store.request_by_id(ident)

    def assertComplete(self, ident):
        home = self.hermes.profiles['ron']
        self.assertEqual(self.hermes.created, 1)
        self.assertEqual((home['login'], home['tools'], home['plugin'], home['chat']), (True, ['workspace'], True, 1))
        self.assertEqual(self.request(ident)['state'], 'completed')

    async def test_a_failed_download_is_finished_as_the_same_complete_pebble_after_a_reload(self):
        ident, result = await self.half_made()
        waiting = await self.bot()
        self.assertEqual((waiting['name'], waiting['role'], waiting['manager']), ('Ron', ROLE, 'default'))
        self.assertTrue(waiting['unfinished'])
        self.assertFalse(waiting['enrolled'])
        self.assertEqual((await self.finish(result.get('id'), self.start_bridge()))['state'], 'completed')
        self.assertComplete(ident)
        done = await self.bot()
        self.assertEqual((done['name'], done['role'], done['manager'], done['id']), ('Ron', ROLE, 'default', result.get('id')))
        self.assertTrue(done['enrolled'])
        self.assertFalse(done['unfinished'])

    async def test_finishing_supplies_whatever_step_was_missed(self):
        for method in ('profiles.describe', 'bot_web.runtime.prepare', 'session.create'):
            with self.subTest(method=method):
                self.hermes.profiles.pop('ron', None)
                self.hermes.created = 0
                with self.bridge.store.db:
                    self.bridge.store.db.execute('DELETE FROM request_context')
                    self.bridge.store.db.execute('DELETE FROM requests')
                ident, result = await self.half_made(method=method)
                await self.finish(result.get('id'))
                self.assertComplete(ident)

    async def test_an_approved_enable_also_finishes_the_whole_setup(self):
        ident, _ = await self.half_made()
        await self.bridge.invoke('agent.enable', {'profile': 'ron', 'initialize_chat': True})
        self.assertComplete(ident)

    async def test_what_was_done_or_edited_since_is_kept(self):
        ident, result = await self.half_made()
        self.hermes.profiles['ron'].update(login='own-login', tools=['browser'])
        await self.finish(result.get('id'), name='Ronnie')
        finished = deepcopy(self.hermes.profiles['ron'])
        self.assertEqual((finished['login'], finished['tools']), ('own-login', ['browser']))
        await self.finish(result.get('id'))
        self.assertEqual(self.hermes.profiles['ron'], finished)
        self.assertEqual(self.hermes.created, 1)
        self.assertEqual(self.request(ident)['state'], 'completed')

    async def test_a_replaced_or_removed_profile_is_refused_and_left_alone(self):
        ident, result = await self.half_made()
        self.hermes.add('ron')
        for home in (self.hermes.profiles['ron'], None):
            if home is None:
                del self.hermes.profiles['ron']
            with self.subTest(replaced=home is not None):
                state = await self.bridge.invoke('workspace.describe', {})
                self.assertFalse([bot for bot in state['bots'] if bot.get('unfinished')])
                with self.assertRaises(InvalidOperation):
                    await self.bridge.invoke('agent.onboard', {'profile': 'ron', 'id': result.get('id'), 'name': 'Ron',
                        'handle': 'ron', 'appearance': LOOK, 'photo': None, 'role': {'title': '', 'description': ''},
                        'expected_revision': state['revision']})
                self.assertEqual(self.request(ident)['state'], 'partial')
                if home:
                    self.assertEqual((home['login'], home['plugin'], home['chat']), (False, False, 0))
        self.assertEqual(self.hermes.created, 1)

    async def test_adding_a_replacement_as_an_existing_agent_gives_it_nothing_that_was_approved(self):
        ident, _ = await self.half_made()
        self.hermes.add('ron')
        await self.bridge.invoke('agent.enable', {'profile': 'ron', 'initialize_chat': True})
        home = self.hermes.profiles['ron']
        self.assertEqual((home['login'], home['tools'], home['chat']), (False, None, 1))
        self.assertEqual(self.request(ident)['state'], 'superseded')

    async def test_a_creation_without_a_confirmed_identity_stays_uncertain(self):
        for method, name in (('profiles.create', 'nova'), ('bot_web.identities', 'ivy'), ('no stamp', 'wren')):
            with self.subTest(method=method):
                ident = await self.propose(name)
                review = await self.bridge.invoke('requests.review', {'id': ident})
                reached, released = asyncio.Event(), asyncio.Event()
                self.hermes.pause['profiles.create'] = (reached, released)
                running = asyncio.create_task(self.bridge.invoke('requests.approve', {'id': ident,
                    'fingerprint': review['request']['fingerprint'], 'review_digest': review['digest']}))
                await asyncio.wait_for(reached.wait(), 5)
                self.hermes.pause.clear()
                self.hermes.broken[method] = NativeError('synthetic')
                self.hermes.unstamped = method == 'no stamp'
                released.set()
                outcome = await running
                self.hermes.broken.clear()
                self.hermes.unstamped = False
                self.assertEqual(outcome['state'], 'uncertain')
                self.assertNotIn('id', outcome['result'])
                state = await self.bridge.invoke('workspace.describe', {})
                self.assertFalse([bot for bot in state['bots'] if bot.get('unfinished')])
                self.assertEqual(self.request(ident)['state'], 'uncertain')

    def lose_the_claim(self, store, ident):
        """The other bridge's claim lands after ``store`` read the request, just before it writes."""
        def race(statement):
            if statement.startswith('UPDATE requests SET state='):
                store.db.set_trace_callback(None)
                with sqlite3.connect(store.path) as first:
                    first.execute("UPDATE requests SET state='executing',result=? WHERE id=?",
                                  (json.dumps({'profile': 'ron', 'attempt': 'the other bridge'}), ident))
        store.db.set_trace_callback(race)

    async def test_a_bridge_that_loses_the_claim_sends_nothing(self):
        other = self.start_bridge()
        ident = await self.propose()
        with self.bridge.store.db:
            self.bridge.store.db.execute("UPDATE requests SET actor='owner' WHERE id=?", (ident,))
        self.lose_the_claim(other.store, ident)
        with self.assertRaises(InvalidOperation):
            await other.invoke('agent.create', self.request(ident)['spec'])
        self.assertEqual(self.hermes.created, 0)
        self.assertEqual(self.request(ident)['result']['attempt'], 'the other bridge')

    async def test_a_bridge_that_loses_a_finish_sends_nothing(self):
        ident, result = await self.half_made()
        # As left by a bridge that was killed: the state alone does not show a new claim.
        with self.bridge.store.db:
            self.bridge.store.db.execute("UPDATE requests SET state='executing' WHERE id=?", (ident,))
        self.lose_the_claim(self.bridge.store, ident)
        before = deepcopy(self.hermes.profiles['ron'])
        with self.assertRaises(InvalidOperation):
            await self.finish(result.get('id'))
        self.assertEqual(self.hermes.profiles['ron'], before)
        self.assertEqual(self.request(ident)['result']['attempt'], 'the other bridge')

    async def test_a_second_bridge_cannot_take_a_creation_or_a_finish_that_is_running(self):
        ident = await self.propose()
        for method, start in (('profiles.create', lambda: self.approve(ident)),
                              ('bot_web.runtime.prepare', lambda: self.finish(self.request(ident)['result'].get('id')))):
            with self.subTest(method=method):
                reached, released = self.hermes.pause[method] = asyncio.Event(), asyncio.Event()
                running = asyncio.create_task(start())
                await asyncio.wait_for(reached.wait(), 5)
                other, sent = self.start_bridge(), len(self.hermes.sent)
                before = self.request(ident)
                self.assertEqual(before['state'], 'executing')
                with self.assertRaises(InvalidOperation):
                    await other.invoke('requests.approve', {'id': ident, 'fingerprint': before['fingerprint']})
                if method == 'bot_web.runtime.prepare':
                    second = await asyncio.wait_for(self.finish(before['result'].get('id'), other), 5)
                    self.assertEqual(second['state'], 'partial')
                    self.assertIn('still', second['error'])
                self.assertFalse({'profiles.create', 'bot_web.runtime.prepare', 'session.create'} & set(self.hermes.sent[sent:]))
                self.assertEqual(self.request(ident), before)
                self.hermes.pause.clear()
                if method == 'profiles.create':
                    self.hermes.broken['bot_web.runtime.prepare'] = NativeError('synthetic')
                released.set()
                await running
                self.hermes.broken.clear()
        self.assertComplete(ident)

    async def test_an_interrupted_finish_can_be_finished_again(self):
        ident, result = await self.half_made()
        reached, released = self.hermes.pause['bot_web.runtime.prepare'] = asyncio.Event(), asyncio.Event()
        running = asyncio.create_task(self.finish(result.get('id')))
        await asyncio.wait_for(reached.wait(), 5)
        as_killed = self.bridge.store.db.execute('SELECT state,result FROM requests WHERE id=?', (ident,)).fetchone()
        running.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await running
        self.hermes.pause.clear()
        self.assertEqual(self.request(ident)['state'], 'partial')
        # A killed bridge saves nothing more, so its request still reads as running.
        with self.bridge.store.db:
            self.bridge.store.db.execute('UPDATE requests SET state=?,result=? WHERE id=?', (*as_killed, ident))
        self.assertEqual(self.request(ident)['state'], 'executing')
        self.assertTrue((await self.bot())['unfinished'])
        await self.finish(result.get('id'), self.start_bridge())
        self.assertComplete(ident)

    async def test_the_owner_reads_what_is_known_about_the_failure(self):
        slow = NativeError('synthetic')
        slow.__cause__ = TimeoutError()
        for failure, said, unsaid in ((slow, 'may still be preparing', 'connection'),
                                      (NativeError('synthetic', native_code=5083), 'could not download', 'still'),
                                      (NativeError('synthetic', native_code=5069), 'did not finish', 'connection')):
            with self.subTest(said=said):
                ident, result = (await self.half_made(failure)) if not self.hermes.created else (ident, result)
                self.hermes.broken['bot_web.runtime.prepare'] = failure
                result = await self.finish(result.get('id')) | {'id': result.get('id')}
                self.hermes.broken.clear()
                for shown in (result['error'], self.request(ident)['result']['error']):
                    self.assertIn(said, shown)
                    self.assertNotIn(unsaid, shown)
                self.assertEqual(self.request(ident)['state'], 'partial')

    async def test_a_changed_main_model_is_not_granted_and_says_how_to_go_on(self):
        ident, result = await self.half_made(method='profiles.describe')
        self.hermes.main_model = 'another-model'
        refused = await self.finish(result.get('id'))
        self.assertIn('Choose a model for this pebble in Hermes', refused['error'])
        self.assertFalse(self.hermes.profiles['ron']['login'])
        self.hermes.profiles['ron']['model'] = 'chosen-in-hermes'
        await self.finish(result.get('id'))
        self.assertEqual(self.request(ident)['state'], 'completed')
        self.assertEqual(self.hermes.profiles['ron']['model'], 'chosen-in-hermes')
