import sys
from types import ModuleType
import unittest
from unittest.mock import patch
import test_security  # noqa: F401  (puts bot_web on the path)
from bot_web import lifecycle_native


class ClockMemoTests(unittest.TestCase):
    """A profile's unread clock is re-read only when its session store has moved."""

    def setUp(self):
        lifecycle_native._CLOCKS.clear()
        self.signature = ('state.db', 1, 10)
        cache = ModuleType('tui_gateway.profile_roster_cache')
        cache.store_signature = lambda home: self.signature
        package = sys.modules.get('tui_gateway') or ModuleType('tui_gateway')
        self.modules = patch.dict(sys.modules, {'tui_gateway': package, 'tui_gateway.profile_roster_cache': cache})
        self.modules.start()
        self.stored = {'conversation_id': 'root', 'cursor_type': 'row', 'cursor': 4}
        self.reader = patch.object(lifecycle_native, 'read_clock', lambda home: dict(self.stored))
        self.reader.start()

    def tearDown(self):
        self.reader.stop()
        self.modules.stop()

    def test_unchanged_store_keeps_clock_and_moved_store_rereads(self):
        self.assertEqual(lifecycle_native.cached_clock('/p/amy')['cursor'], 4)
        self.stored['cursor'] = 9
        self.assertEqual(lifecycle_native.cached_clock('/p/amy')['cursor'], 4)
        self.signature = ('state.db', 2, 12)
        self.assertEqual(lifecycle_native.cached_clock('/p/amy')['cursor'], 9)

    def test_store_without_signature_is_always_read(self):
        self.signature = None
        self.assertEqual(lifecycle_native.cached_clock('/p/amy')['cursor'], 4)
        self.stored['cursor'] = 9
        self.assertEqual(lifecycle_native.cached_clock('/p/amy')['cursor'], 9)


if __name__ == '__main__':
    unittest.main()
