import time
import unittest
import test_security  # noqa: F401  (puts bot_web on the path)
from bot_web import timing
from bot_web.server import server_timing


class PhaseTimingTests(unittest.TestCase):
    """A request's timed steps reach Server-Timing after the bridge total."""

    def test_request_phases_follow_the_bridge_total(self):
        phases = timing.begin()
        with timing.phase('profiles'):
            pass
        with timing.phase('rooms'):
            pass
        header = server_timing(time.perf_counter(), {'operation': 'workspace.snapshot'}, phases)
        self.assertRegex(header, r'^bridge;desc="workspace\.snapshot";dur=[\d.]+, '
                                 r'profiles;dur=[\d.]+, rooms;dur=[\d.]+$')


if __name__ == '__main__':
    unittest.main()
