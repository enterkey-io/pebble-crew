"""Translate public mentions through a room's frozen, profile-bound native roster."""
from copy import deepcopy
import json
from pathlib import Path
import re
import sqlite3
from .operations import InvalidOperation

def _read_only(path):
    return sqlite3.connect(Path(path).resolve().as_uri() + '?mode=ro', uri=True, timeout=2)


def room_database(room_id):
    """A read-only connection to the one store Hermes routes ``room_id`` to.

    Hermes 0.21 keeps rooms in the root ``shared-state.db``. From 0.23 a room the standalone
    backend still drives stays there, while a room created through, or handed to, the root
    gateway lives in that gateway's own store (``tui_gateway/methods_groups_forward.py``). Only
    those two Hermes-resolved stores are read; a room in both, in neither, or held by a gateway
    that is not running is refused, never guessed.
    """
    return _read_only(_holder(room_id, require_running=True))


def _holder(room_id, *, require_running):
    from gateway.hosted_rooms import default_db_path
    standalone = Path(default_db_path())
    try:
        from persistence_assembly import profile_scope, store_location
    except ImportError:  # Hermes 0.21: one coordination store
        return standalone
    from gateway.hosted_rooms_gateway_import import handoff_gateway_id
    root = standalone.parent
    gateway_store = store_location(profile_scope(home=root))
    holders = []
    for path, fenced in ((standalone, handoff_gateway_id()), (gateway_store, None)):
        if path is None or not Path(path).is_file():
            continue
        db = _read_only(path)
        try:
            tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            row = db.execute('SELECT authority_gateway_id FROM hosted_rooms WHERE room_id=?',
                             (room_id,)).fetchone() if 'hosted_rooms' in tables else None
        finally:
            db.close()
        if row is not None and (fenced is None or row[0] != fenced):
            holders.append(Path(path))
    if len(holders) > 1:
        raise InvalidOperation('This group chat has more than one owner; refusing to guess')
    if not holders:
        raise InvalidOperation('This group chat is no longer available')
    if require_running and holders[0] != standalone:
        from hermes_cli.gateway_runtime import discover_gateway_endpoint
        if discover_gateway_endpoint(root, timeout=5).state != 'ready':
            raise InvalidOperation('The Hermes gateway that holds this group chat is not running')
    return holders[0]


def latest_message_seq(room_id):
    """The seq of the newest visible Pebble message in a room, 0 when there is none.

    Room seqs also advance for system, activity and settlement events (``authority.lost``,
    ``room.activity``, ``turn.settled``) and the owner's own posts; those never make a group
    chat unread. Returns None when the room's store cannot be read, so callers keep their
    previous cursor rather than guessing.
    """
    try:
        db = _read_only(_holder(room_id, require_running=False))
    except (InvalidOperation, ImportError, OSError, sqlite3.Error):
        return None
    try:
        row = db.execute(
            "SELECT MAX(seq) FROM hosted_room_events WHERE room_id=? AND kind='message.member' "
            "AND TRIM(COALESCE(json_extract(payload_json,'$.text'),''))!=''", (room_id,)).fetchone()
        return int(row[0] or 0)
    except sqlite3.Error:
        return None
    finally:
        db.close()


MENTION = re.compile(r'(?<![A-Za-z0-9_])@([A-Za-z][A-Za-z0-9_-]{1,127})(?![A-Za-z0-9_-])')


def maps(state, members):
    incoming, outgoing = {}, {}
    for member in members:
        target = member.get('target') or {'kind': 'local', 'profile': member.get('profile')}
        if target.get('kind') != 'local' or target.get('profile') != member.get('profile'):
            continue
        profile = member.get('profile')
        bot = state['bots'].get(profile)
        if not bot or not bot.get('enrolled'):
            continue
        native = member.get('handle')
        if not isinstance(native, str):
            continue
        incoming[native.lower()] = bot['handle']
        outgoing[bot['handle'].lower()] = native
        for alias, owner in state['aliases'].items():
            if owner == profile:
                outgoing[alias.lower()] = native
    return incoming, outgoing


def replace(text, mapping):
    return MENTION.sub(lambda m: '@'+mapping.get(m[1].lower(), m[1]), text)


def translate_send(state, members, text):
    _, outgoing = maps(state, members)
    known = {b['handle'].lower() for b in state['bots'].values()} | set(state['aliases'])
    for match in MENTION.finditer(text):
        if match[1].lower() in known and match[1].lower() not in outgoing:
            raise InvalidOperation('That agent is not a member of this room')
    return replace(text, outgoing)


def translate_log(state, members, result):
    incoming, _ = maps(state, members)
    result = deepcopy(result)
    for event in result.get('events', []):
        payload = event.get('payload')
        if isinstance(payload, dict) and isinstance(payload.get('text'), str):
            payload['text'] = replace(payload['text'], incoming)
    return result


def runtime_room_record(store, profile, session_id):
    from hermes_cli.profiles import get_profile_dir
    path = Path(get_profile_dir(profile)) / 'state.db'
    db = sqlite3.connect(path.resolve().as_uri()+'?mode=ro', uri=True, timeout=1)
    try:
        row = db.execute('SELECT source,title FROM sessions WHERE id=?', (session_id,)).fetchone()
    finally:
        db.close()
    if not row:
        return None
    source, title = row
    if not isinstance(title, str) or not title.startswith('Group: '):
        # Native creation defers the requested title until the first turn ends.
        # Use only its context-local, identity-bound record during that first turn;
        # model prose and arbitrary process-global active sessions are never evidence.
        from tui_gateway import server
        record = server._current_runtime_session_record.get() or {}
        from hermes_constants import get_process_hermes_home
        bound_home = record.get('profile_home') or get_process_hermes_home()
        if record.get('session_key') != session_id or Path(bound_home).resolve() != path.parent.resolve():
            return None
        source, title = record.get('source'), record.get('pending_title')
    if source != 'bot_room' or not isinstance(title, str) or not title.startswith('Group: '):
        return None
    room_id = title[len('Group: '):]
    # Resolve the store Hermes routes this room to, never a guessed filename.
    try:
        db = room_database(room_id)
    except InvalidOperation:
        return None
    try:
        row = db.execute('SELECT members_json,created_at FROM hosted_rooms WHERE room_id=? AND disbanded_at IS NULL', (room_id,)).fetchone()
    finally:
        db.close()
    return {'room_id': room_id, 'members': json.loads(row[0]), 'created_at': row[1]} if row else None


def runtime_room(store, profile, session_id):
    room = runtime_room_record(store, profile, session_id)
    return room['members'] if room else None
