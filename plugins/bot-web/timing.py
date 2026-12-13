"""Per-request phase timings, reported to the browser in Server-Timing."""
from contextlib import contextmanager
from contextvars import ContextVar
import time

_phases: ContextVar = ContextVar('bot_web_phases', default=None)


def begin():
    """Collect phases for the current request; returns the list they are added to."""
    phases = []
    _phases.set(phases)
    return phases


@contextmanager
def phase(name):
    """Time one named step when a request is collecting; free otherwise."""
    phases = _phases.get()
    if phases is None:
        yield
        return
    started = time.perf_counter()
    try:
        yield
    finally:
        phases.append((name, (time.perf_counter() - started) * 1000))


def header_entries(phases):
    """Server-Timing entries for collected phases. Names are fixed strings from this plugin."""
    return [f'{name};dur={duration:.1f}' for name, duration in phases]
