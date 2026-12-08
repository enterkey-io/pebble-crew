import unittest
import test_workspace
from bot_web.operations import InvalidOperation


class RequestBatchTests(unittest.IsolatedAsyncioTestCase):
    """A Pebble may send several role cards at once; approving one never strands the rest."""
    asyncSetUp = test_workspace.WorkspaceTests.asyncSetUp
    asyncTearDown = test_workspace.WorkspaceTests.asyncTearDown

    def propose(self, profile, title):
        state = self.store.read()
        role = {**state['bots'][profile]['role'], 'title': title}
        manager = None if profile == 'default' else 'default'  # the Main Pebble reports to no one
        spec = {'profile': profile, 'role': role, 'manager': manager, 'team': None, 'expected_revision': state['revision']}
        ident, _ = self.store.request('default', 'agent.update', spec)
        return ident

    async def approve(self, ident):
        review = await self.service.invoke('requests.review', {'id': ident})
        self.assertEqual(review['kind'], 'ready', review.get('reason'))
        request = self.store.request_by_id(ident)
        return await self.service.invoke('requests.approve', {'id': ident, 'fingerprint': request['fingerprint'], 'review_digest': review['digest']})

    async def test_sibling_role_updates_stay_approvable_after_one_is_approved(self):
        first, second = self.propose('amy', 'Lead'), self.propose('default', 'Chief of Staff')
        early = await self.service.invoke('requests.review', {'id': second})
        self.assertEqual((await self.approve(first))['state'], 'completed')
        later = await self.service.invoke('requests.review', {'id': second})
        self.assertEqual(later['kind'], 'ready')
        self.assertEqual(later['digest'], early['digest'])  # an unrelated revision bump keeps the displayed review valid
        self.assertEqual((await self.approve(second))['state'], 'completed')
        state = self.store.read()
        self.assertEqual((state['bots']['amy']['role']['title'], state['bots']['default']['role']['title']), ('Lead', 'Chief of Staff'))

    async def test_a_change_to_the_target_still_blocks_its_card(self):
        first, second = self.propose('amy', 'Lead'), self.propose('amy', 'Analyst')
        self.assertEqual((await self.approve(first))['state'], 'completed')
        review = await self.service.invoke('requests.review', {'id': second})
        self.assertEqual(review['kind'], 'blocked')

    async def test_only_the_requesting_pebble_can_withdraw_and_nothing_runs(self):
        ident = self.propose('amy', 'Lead')
        with self.assertRaises(InvalidOperation):
            self.store.withdraw('amy', ident)
        self.assertEqual(self.store.withdraw('default', ident), {'request_id': ident, 'state': 'withdrawn'})
        self.assertEqual(self.store.withdraw('default', ident)['state'], 'withdrawn')
        before = self.store.read()['bots']['amy']['role']
        request = self.store.request_by_id(ident)
        with self.assertRaises(InvalidOperation):
            await self.service.invoke('requests.approve', {'id': ident, 'fingerprint': request['fingerprint']})
        self.assertEqual(self.store.read()['bots']['amy']['role'], before)
        self.assertNotIn(ident, [r['id'] for r in self.store.requests() if r['state'] == 'pending'])


if __name__ == '__main__':
    unittest.main()
