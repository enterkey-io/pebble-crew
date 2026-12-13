"""Fixed native profile lifecycle; never a shell or filesystem deletion API."""
import contextlib
import hashlib
import io
import json
import os
import secrets
import tempfile
from pathlib import Path
import subprocess
import sys
import threading

_lock = threading.Lock()


def incarnation(home):
    path = Path(home)
    if path.is_symlink() or not path.is_dir():
        raise ValueError('Profile directory unavailable')
    stat = path.stat()
    # A nonce survives rename/restart. A cloned folder gets a fresh nonce because
    # its directory witness differs. Recreated names cannot inherit identity even
    # if a filesystem quickly reuses an inode after removal.
    marker = path / '.pebble-crew-identity'
    witness = [stat.st_dev, stat.st_ino]
    value = None
    try:
        fd = os.open(marker, os.O_RDONLY | os.O_NOFOLLOW)
        with os.fdopen(fd) as source:
            if os.fstat(source.fileno()).st_nlink != 1:
                raise ValueError('Linked profile identity')
            value = json.loads(source.read(512))
        if not isinstance(value, dict) or set(value) != {'witness', 'nonce'} or not isinstance(value['nonce'], str) or len(value['nonce']) != 64:
            raise ValueError('Profile identity is not valid')
    except FileNotFoundError:
        pass
    if value is None or value['witness'] != witness:
        value = {'witness': witness, 'nonce': secrets.token_hex(32)}
        fd, temporary = tempfile.mkstemp(prefix='.pebble-identity-', dir=path)
        try:
            with os.fdopen(fd, 'w') as output:
                json.dump(value, output)
                output.flush()
                os.fsync(output.fileno())
            os.replace(temporary, marker)
        finally:
            if os.path.exists(temporary):
                os.unlink(temporary)
    return hashlib.sha256(value['nonce'].encode()).hexdigest()


_CLOCKS = {}  # resolved profile path -> (store signature, clock)
_CLOCK_ENTRIES = 512


def _store_signature(home):
    """Hermes's own session-store signature, or None where this build has none (no memo)."""
    try:
        from tui_gateway.profile_roster_cache import store_signature
    except ImportError:
        return None
    try:
        return store_signature(home)
    except Exception:
        return None


def cached_clock(home):
    """``read_clock``, reused while the profile's session store has not moved.

    The clock is a pure function of ``state.db``; reading it opens the store twice, so an
    unchanged fleet of profiles would otherwise be re-read on every workspace snapshot.
    """
    key, signature = str(home), _store_signature(home)
    if signature is not None:
        hit = _CLOCKS.get(key)
        if hit is not None and hit[0] == signature:
            return dict(hit[1]) if hit[1] is not None else None
    clock = read_clock(home)
    if signature is not None:
        if len(_CLOCKS) >= _CLOCK_ENTRIES:
            _CLOCKS.clear()
        _CLOCKS[key] = (signature, dict(clock) if clock is not None else None)
    return clock


def listed_profiles():
    """Profiles without a synchronous skill walk where Hermes offers the lazy count."""
    from hermes_cli.profiles import list_profiles
    try:
        return list_profiles(lazy_skill_count=True)
    except TypeError:  # Hermes builds before the lazy count
        return list_profiles()


def read_clock(home):
    try:
        from .native_store import reader
    except ImportError:  # loaded top-level inside the native gateway
        from native_store import reader
    path = Path(home) / 'state.db'
    with reader(home) as db:
        if db is None:
            return None
        canonical = db.canonical()
        if not canonical or canonical.get('archived'):
            return None
        root = canonical['id']
        tip = db.tip(root)
    return {'conversation_id': root, 'cursor_type': 'row', 'cursor': latest_reply_row(path, tip)}


def latest_reply_row(path, session_id):
    """Row of the newest message a Pebble sent the owner: its final visible text of a turn.
    Tool steps, narration beside tool calls, model-only rows, silence markers and the owner's
    or background prompts never count, so the unread mark and alerts mean a real message."""
    import sqlite3
    try:
        from gateway.response_filters import is_intentional_silence_response as silent
    except Exception:
        def silent(text):
            return text.strip() == 'NO_REPLY'
    connection = sqlite3.connect(Path(path).resolve().as_uri() + '?mode=ro', uri=True)
    try:
        columns = {row[1] for row in connection.execute('PRAGMA table_info(messages)')}
        visible = ''
        if 'display_metadata' in columns:
            visible = (" AND COALESCE(json_extract(CASE WHEN json_valid(display_metadata) THEN display_metadata END,"
                       " '$.model_only'), 0) = 0")
        rows = connection.execute(
            "SELECT id, content FROM messages WHERE session_id = ? AND role = 'assistant' AND active = 1"
            " AND content IS NOT NULL AND TRIM(content) != ''"
            " AND COALESCE(TRIM(tool_calls), '') IN ('', '[]', 'null')" + visible +
            " ORDER BY id DESC LIMIT 25", (session_id,))
        for row_id, content in rows:
            text = str(content).strip()
            if not silent(text) and text != '[PEBBLE_NO_REPLY]':
                return int(row_id)
        return 0
    finally:
        connection.close()


def register():
    from tui_gateway import server

    def connection_health(rid, params):
        if params != {}:
            return server._err(rid, -32602, 'Invalid health request')
        return server._ok(rid, {'responsive': True})
    server.method('bot_web.connection.health')(connection_health)

    def identities(rid, params):
        try:
            if params:
                raise ValueError()
            from hermes_cli.profiles import get_profile_dir
            with _lock:
                profiles = listed_profiles()
                clocks = {}
                for profile in profiles:
                    try:
                        clock = cached_clock(get_profile_dir(profile.name))
                        if clock is not None:
                            clocks[profile.name] = clock
                    except Exception:
                        pass  # A missing/unreadable transcript never becomes a fabricated clock.
                return server._ok(rid, {'identities': {p.name: incarnation(get_profile_dir(p.name)) for p in profiles}, 'cursors': clocks})
        except Exception:
            return server._err(rid, 5075, 'Profile identities unavailable')
    server.method('bot_web.identities')(identities)

    def lifecycle(rid, params):
        try:
            if not isinstance(params, dict) or params.get('action') not in {'inspect', 'delete'}:
                raise ValueError()
            action = params['action']
            if set(params) != ({'action', 'profile'} if action == 'inspect' else {'action', 'profile', 'incarnation'}):
                raise ValueError()
            from hermes_cli.profiles import get_profile_dir, list_profiles
            name = params['profile']
            if not isinstance(name, str) or name not in {p.name for p in list_profiles()}:
                raise ValueError('Profile unavailable')
            home = Path(get_profile_dir(name))
            stamp = incarnation(home)
            if action == 'inspect':
                return server._ok(rid, {'incarnation': stamp, 'can_delete': name != 'default'})
            with _lock:
                if name == 'default' or params['incarnation'] != stamp:
                    raise ValueError('Protected or changed profile')
                with server._sessions_lock:
                    sessions = [(sid, row) for sid, row in server._sessions.items()
                                if row.get('profile_home') and Path(row['profile_home']).resolve() == home.resolve()]
                    if any(row.get('running') for _, row in sessions):
                        return server._ok(rid, {'state': 'blocked', 'reason': 'Stop active work before deleting this pebble.'})
                # Release this adapter's live handles before native service/identity teardown.
                for sid, _ in sessions:
                    response = server._methods['session.close'](rid, {'session_id': sid})
                    if response.get('error'):
                        raise ValueError('Live session teardown not confirmed')
                # An isolated fixed worker captures native summaries without redirecting
                # stdout globally in this shared gateway (other agents may be streaming).
                result = subprocess.run([sys.executable, str(Path(__file__).resolve()), name, stamp],
                    stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=35)
                if result.returncode or len(result.stdout) > 4096:
                    raise ValueError('Native lifecycle result unavailable')
                return server._ok(rid, json.loads(result.stdout))
        except Exception:
            return server._err(rid, 5075, 'Profile lifecycle rejected; refresh the target before proceeding')

    server.method('bot_web.lifecycle')(lifecycle)


def worker(name, expected):
    from hermes_cli.profiles import get_profile_dir, list_profiles, delete_profile
    if name == 'default' or name not in {p.name for p in list_profiles()}:
        raise ValueError()
    home = Path(get_profile_dir(name))
    if incarnation(home) != expected:
        raise ValueError()
    with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
        try:
            delete_profile(name, yes=True)
            result = {'state': 'completed', 'files_deleted': not home.exists()}
        except Exception as error:
            partial = type(error).__name__ == 'ProfileIdentitySettlementPending'
            result = {'state': 'partial' if partial else 'uncertain', 'files_deleted': not home.exists(),
                'identity_pending': partial, 'reason': 'Native deletion needs reconciliation; do not repeat it.'}
    print(json.dumps(result))


if __name__ == '__main__':
    worker(*sys.argv[1:])
