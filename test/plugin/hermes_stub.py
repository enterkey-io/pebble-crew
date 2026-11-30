"""Stand-ins for Hermes modules that a test patches but the isolated environment lacks.

Each stand-in is used only when the real module cannot be imported, so a run with
pinned Hermes installed still patches the real module.
"""
import importlib.util
from types import ModuleType


def available(name):
    try:
        return importlib.util.find_spec(name) is not None
    except ModuleNotFoundError:
        return False


def missing_hermes(**modules):
    """Return sys.modules entries for each named module that is not importable."""
    entries = {}
    for name, attributes in modules.items():
        if available(name):
            continue
        module = ModuleType(name)
        for key, value in attributes.items():
            setattr(module, key, value)
        entries[name] = module
        parent, _, child = name.rpartition('.')
        if parent and not available(parent):
            entries.setdefault(parent, ModuleType(parent))
            setattr(entries[parent], child, module)
    return entries


HERMES_STORAGE = available('hermes_state')
NEEDS_HERMES_STORAGE = 'Reads real Hermes session storage; install the pinned Hermes runtime to run it.'


def seed_canonical_store(home, session_id):
    """Replace ``home``'s state.db with a real native store whose Bot Chat is ``session_id``."""
    import sys
    from pathlib import Path
    fixtures = str(Path(__file__).resolve().parents[2] / 'scripts/fixture')
    if fixtures not in sys.path:
        sys.path.insert(0, fixtures)
    from native_store_fixture import store
    for suffix in ('', '-wal', '-shm'):
        (Path(home) / ('state.db' + suffix)).unlink(missing_ok=True)
    with store(home) as db:
        db.create_canonical(session_id)
