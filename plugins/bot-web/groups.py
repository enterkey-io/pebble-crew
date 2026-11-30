"""Explicit native group creation with a frozen owner-local intent and read-back recovery."""
from copy import deepcopy
import json
from .operations import InvalidOperation, fields, identifier
from .native import NativeError
from .work_store import fingerprint


def public_room(room):
    return {**room, 'read_key': 'room:' + str(room['room_id']) + ':' + str(room['created_at'])}


def declare_destinations(names):
    """Name each pebble as an explicit room destination of the owning (default) profile:
    Hermes's documented ``hosted_rooms.profiles`` entry for a profile another local gateway
    owns. Adds missing entries only; an entry the owner set differently is never replaced."""
    from pathlib import Path
    from hermes_cli.config import _CONFIG_LOCK, read_user_config_raw, save_config
    from hermes_cli.profiles import get_profile_dir
    from hermes_cli.web_server_profiles import _config_profile_scope
    homes = {name: str(Path(get_profile_dir(name)).resolve()) for name in names}
    with _config_profile_scope('default'), _CONFIG_LOCK:
        config = read_user_config_raw() or {}
        section = config.get('hosted_rooms')
        if section is None:
            section = config['hosted_rooms'] = {}
        if not isinstance(section, dict) or not isinstance(section.setdefault('profiles', {}) or {}, dict):
            raise InvalidOperation('Hermes hosted_rooms configuration is not a mapping; fix it before creating groups')
        destinations = section['profiles'] = section.get('profiles') or {}
        for name, home in homes.items():
            if destinations.get(name, home) != home:
                raise InvalidOperation(f'Hermes already routes group member {name} elsewhere; review hosted_rooms.profiles')
            destinations[name] = home
        save_config(config, preserve_keys={('hosted_rooms', 'profiles', name) for name in homes})


async def seat_members(service, profiles):
    """Hermes 0.23 seats only profiles the owning gateway serves or names as destinations. Make
    each selected pebble whose own gateway is running seatable; refuse, before any create, a
    member that still is not. Builds that do not report ``seatable_profiles`` keep their roster."""
    import asyncio
    capabilities = await service.ops.gateway.call('groups.capabilities', {})
    seatable = capabilities.get('seatable_profiles') if isinstance(capabilities, dict) else None
    if not isinstance(seatable, list):
        return
    missing = [name for name in profiles if name not in seatable and name != 'default']
    if not missing:
        return

    def running(name):
        from pathlib import Path
        from hermes_cli.gateway_runtime import discover_gateway_endpoint
        from hermes_cli.profiles import get_profile_dir
        return discover_gateway_endpoint(Path(get_profile_dir(name)), timeout=5).state == 'ready'
    down = [name for name in missing if not await asyncio.to_thread(running, name)]
    if down:
        raise InvalidOperation('Start the Hermes gateway for ' + ', '.join(down) + ' before adding it to a group', 'MEMBER_UNAVAILABLE')
    await asyncio.to_thread(declare_destinations, missing)
    capabilities = await service.ops.gateway.call('groups.capabilities', {})
    still = [name for name in missing if name not in (capabilities.get('seatable_profiles') or [])]
    if still:
        raise InvalidOperation('Hermes cannot seat ' + ', '.join(still) + ' in a group yet', 'MEMBER_UNAVAILABLE')


async def room_listed(gateway, ident):
    """Whether this owner's native room listing, disbanded rooms included, holds ``ident``."""
    offset = 0
    for _ in range(100):
        page = await gateway.call('groups.list', {'limit': 100, 'offset': offset, 'include_disbanded': True})
        if any(isinstance(room, dict) and room.get('room_id') == ident for room in page.get('rooms', [])):
            return True
        offset = page.get('next_offset')
        if type(offset) is not int:
            return False
    raise NativeError('Room listing did not end')


async def create(service, params):
    fields(params, ['room_id', 'name', 'profiles'])
    ident = identifier(params['room_id'])
    name, profiles = params['name'], params['profiles']
    if not isinstance(name, str) or not name.strip() or len(name) > 80 or not isinstance(profiles, list) or not 2 <= len(profiles) <= 6 or any(not isinstance(p, str) for p in profiles) or len(set(profiles)) != len(profiles):
        raise InvalidOperation('Choose a name and 2–6 distinct pebbles')
    requested = fingerprint(params)
    key = 'group-create:' + ident
    row = service.store.db.execute('SELECT value FROM presentation WHERE key=?', (key,)).fetchone()
    if row:
        intent = json.loads(row[0])
        if intent['request'] != requested:
            raise InvalidOperation('This creation ID belongs to another group', 'STALE_REVISION')
    else:
        await service.sync(include_model=False)
        state = service.store.read()
        members, identities = [], []
        for profile in profiles:
            identifier(profile)
            bot = state['bots'].get(profile)
            if not bot or not bot.get('enrolled') or not bot.get('available', True) or bot.get('deleted') or not bot.get('native_incarnation'):
                raise InvalidOperation('Choose current available pebbles')
            native = await service.ops.bot(profile)
            members.append({'member_id': profile, 'profile': profile, 'handle': 'hermes' if profile == 'default' else profile,
                'target': {'kind': 'local', 'profile': profile}, 'display_name': service.ops.summary(native)['name']})
            identities.append({'profile': profile, 'id': bot['id'], 'incarnation': bot['native_incarnation']})
        intent = {'request': requested, 'payload': {'room_id': ident, 'name': name.strip(), 'members': members},
            'identities': identities, 'attempted': False, 'state': 'reserved'}
        with service.store.db:
            service.store.db.execute('INSERT OR IGNORE INTO presentation VALUES(?,?)', (key, json.dumps(intent)))
        intent = json.loads(service.store.db.execute('SELECT value FROM presentation WHERE key=?', (key,)).fetchone()[0])
        if intent['request'] != requested:
            raise InvalidOperation('This creation ID belongs to another group', 'STALE_REVISION')
    if intent['state'] == 'ready':
        return {'state': 'ready', 'room': deepcopy(intent['room'])}
    try:
        found = await service.ops.gateway.call('groups.state', {'room_id': ident, 'include_disbanded': True})
    except NativeError as error:
        if error.reason == 'permission_denied':
            # Gateway-owned rooms (Hermes 0.23+): a refusal is absence only when this owner's own
            # listing, disbanded rooms included, lacks the id. Create still refuses any existing or
            # retired id atomically, and the read-back below must match this exact payload.
            try:
                if await room_listed(service.ops.gateway, ident):
                    return {'state': 'uncertain'}
            except Exception:
                return {'state': 'uncertain'}
        elif error.reason != 'room_not_found':
            return {'state': 'uncertain'}
        if intent['attempted']:
            return {'state': 'uncertain'}
        # Freeze the payload before calling create. A replay cannot borrow changed display names.
        state = service.store.read()
        for selected in intent['identities']:
            bot = state['bots'].get(selected['profile'])
            if not bot or not bot.get('enrolled') or not bot.get('available', True) or (bot['id'], bot.get('native_incarnation')) != (selected['id'], selected['incarnation']):
                raise InvalidOperation('A selected pebble changed; review the group', 'STALE_REVISION')
        await seat_members(service, [selected['profile'] for selected in intent['identities']])
        intent.update(attempted=True, state='uncertain')
        with service.store.db:
            service.store.db.execute('UPDATE presentation SET value=? WHERE key=?', (json.dumps(intent), key))
        try:
            await service.ops.gateway.call('groups.create', intent['payload'])
        except Exception:
            pass  # Same identity read-back resolves a lost creation acknowledgement.
        try:
            found = await service.ops.gateway.call('groups.state', {'room_id': ident, 'include_disbanded': True})
        except Exception:
            return {'state': 'uncertain'}
    if not intent['attempted']:
        raise InvalidOperation('That group ID already exists; it was not created by this operation', 'STALE_REVISION')
    room = found.get('room')
    payload = intent['payload']
    if not isinstance(room, dict) or room.get('room_id') != ident or room.get('name') != payload['name'] or room.get('members') != payload['members'] or not isinstance(room.get('created_at'), (int, float)):
        return {'state': 'uncertain'}
    intent.update(state='ready', room=public_room(room))
    with service.store.db:
        service.store.db.execute('UPDATE presentation SET value=? WHERE key=?', (json.dumps(intent), key))
    service._snapshot = None
    return {'state': 'ready', 'room': deepcopy(intent['room'])}
