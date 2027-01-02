"""Fresh profile setup. One attempt owns a request, and the native create is sent at most once.

The create is followed at once by the profile's identity, then by everything Hermes only writes
down, and last by the download. A setup that stops after the identity is finished in place, by
supplying what the profile still lacks.
"""
from contextlib import contextmanager
import fcntl
import json
import os
import re
import uuid
from .operations import InvalidOperation, fields
from .native import NativeError
from .workspace import bounded, normalize_role


DOWNLOAD_FAILED = 5083  # native_extensions.prepare answers this only when Hermes itself named a failed download.


class Unfinished(Exception):
    """A profile that exists but is not set up yet. The message is the owner's."""


@contextmanager
def exclusive(store):
    """Held while an attempt runs. The system releases it when a bridge dies, so a request left
    behind is told apart from one that is still running."""
    lock = os.open(store.path.with_suffix('.creation.lock'), os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600)
    try:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise InvalidOperation('Another pebble is still being set up. Try again when it is done.', 'SETUP_RUNNING') from None
        yield
    finally:
        os.close(lock)


class Attempt:
    """The one writer of a request. Each write replaces exactly the row this attempt last saw."""

    def __init__(self, store, request_id, profile, state):
        row = store.db.execute('SELECT state,result FROM requests WHERE id=?', (request_id,)).fetchone()
        if row is None or row[0] != state:
            raise InvalidOperation('This request changed. Check its current status.')
        self.store, self.request_id, self.seen = store, request_id, row
        # The request keeps what was confirmed across attempts, never an earlier attempt's outcome.
        known = json.loads(row[1]) if row[1] else {}
        self.facts = {key: known[key] for key in ('id', 'stage', 'model', 'granted') if key in known} | {'profile': profile}
        self.token = uuid.uuid4().hex

    def save(self, state='executing', **facts):
        self.facts.update(facts)
        running = {'attempt': self.token} if state == 'executing' else {'state': state}
        written = (state, json.dumps({**self.facts, **running}))
        with self.store.db:
            changed = self.store.db.execute('UPDATE requests SET state=?,result=? WHERE id=? AND state=? AND result IS ?',
                                            (*written, self.request_id, *self.seen)).rowcount
        if changed != 1:
            raise InvalidOperation('This request changed. Check its current status.')
        self.seen = written
        return {**self.facts, **running}


def unfinished(store):
    """Requests whose created profile was identified, by that profile: (request, identity, state)."""
    found = {}
    for request_id, state, raw in store.db.execute(
            "SELECT id,state,result FROM requests WHERE action='agent.create' AND state IN ('executing','partial')"):
        try:
            result = json.loads(raw or '{}')
            found[result['profile']] = (request_id, result['id'], state)
        except (ValueError, TypeError, KeyError):
            pass  # No identity was saved, so nothing may be finished.
    return found


async def configure(service, name, spec, attempt):
    """Give the profile the approved model and tools it lacks. What it has by now stays."""
    call = service.ops.gateway.call
    current = await call('profiles.describe', {'name': name})
    # Hermes names the main model in a new profile without its login, so only a confirmed grant or
    # another model chosen since shows that the grant is not needed.
    named = [(current.get('model') or {}).get(key) or '' for key in ('provider', 'default')]
    if not attempt.facts.get('granted') and named in (['', ''], attempt.facts.get('model')):
        model = await call('bot_web.models', {'action': 'describe'})
        if model.get('supported') is not True or model.get('fingerprint') != spec['model_fingerprint']:
            raise Unfinished('The main model changed since this pebble was approved. Choose a model for this pebble in Hermes, then finish setup.')
        granted = await call('bot_web.models', {'action': 'grant', 'profile': name, 'expected': model['fingerprint']})
        if granted.get('configured') is not True:
            raise NativeError('Profile model was not confirmed')
        attempt.save(granted=True)
    if current.get('toolsets_pinned') is not True:
        applied = (await call('profiles.configure', {'name': name, 'disabled_skills': [s['name'] for s in current.get('skills', [])],
                                                     'enabled_toolsets': sorted(set(spec['toolsets']))})).get('applied', {})
        if applied.get('skills') is not True or applied.get('toolsets') is not True:
            raise NativeError('Profile configuration was not fully confirmed')


def explain(error):
    """What the owner is told. It names a cause only when the failure proves it."""
    if isinstance(error, Unfinished):
        return str(error)
    if isinstance(error, NativeError) and isinstance(error.__cause__, TimeoutError):
        return 'Hermes has not answered yet and may still be preparing this pebble. Finish setup in a few minutes.'
    if isinstance(error, NativeError) and error.native_code == DOWNLOAD_FAILED:
        return 'Hermes could not download what this pebble needs. Check the connection of the computer Hermes runs on, then finish setup.'
    return 'This pebble exists, but its setup did not finish. You can finish setup.'


async def finish(service, profile, identity, enroll):
    """Enroll an existing profile. When it is a pebble left unfinished, supply what it lacks first."""
    store = service.store
    if profile not in store.incomplete_creations():
        return await enroll()
    try:
        with exclusive(store):
            request_id, created, state = unfinished(store).get(profile, (None, None, None))
            if created != identity:
                result = await enroll()
                store.resolve_creation(profile, identity)
                return result
            attempt = Attempt(store, request_id, profile, state)
            attempt.save(id=identity)
            try:
                await configure(service, profile, store.request_by_id(request_id)['spec'], attempt)
                result = await enroll()
                attempt.save('completed', created=True, canonical=True, runtime='unverified')
                return result
            except BaseException as error:
                message = explain(error)
                attempt.save('partial', canonical=False, runtime='unverified', error=message)
                if not isinstance(error, Exception):
                    raise
                raise Unfinished(message) from error
    except InvalidOperation as error:
        if error.code != 'SETUP_RUNNING':
            raise
        raise Unfinished('Hermes is still preparing a pebble. Finish setup in a few minutes.') from error


async def create(service, params, state):
    if params.get('team') is not None:
        raise InvalidOperation('Use sidebar sections; team membership proposals were retired', 'UPDATE_REQUIRED')
    fields(params, ['name', 'display_name', 'soul', 'role', 'model_source', 'model_fingerprint', 'skills', 'toolsets', 'manager', 'team', 'expected_revision'])
    with exclusive(service.store):
        return await _create(service, params, state)


async def _create(service, params, state):
    name = bounded(params['name'], 40, False)
    if not re.fullmatch(r'[a-z][a-z0-9-]{1,39}', name) or (name in state['bots'] and state['bots'][name].get('available', True)):
        raise InvalidOperation('Choose a new profile name')
    if params['expected_revision'] != state['revision'] or not state['initialized']:
        raise InvalidOperation('Workspace changed. Ask for a new request.', 'STALE_REVISION')
    incomplete = service.store.incomplete_creations(exclude=getattr(service, '_creation_request', None))
    if name in incomplete or None in incomplete:
        raise InvalidOperation('An earlier creation is unconfirmed. Inspect it before creating another profile.')
    display_name = bounded(params['display_name'], 80, False)
    soul, role = bounded(params['soul'], 12000, False), normalize_role(params['role'])
    if params['model_source'] != 'default':
        raise InvalidOperation('Choose a supported explicit model grant')
    model = await service.ops.gateway.call('bot_web.models', {'action': 'describe'})
    if not model.get('supported'):
        reason = model.get('reason') or {}
        raise InvalidOperation(reason.get('message', 'This model authorization is not supported.'), reason.get('code', 'UNSUPPORTED_PROVIDER'))
    if model['fingerprint'] != params['model_fingerprint']:
        raise InvalidOperation('The primary model authorization changed. Review a new request.', 'MODEL_AUTHORIZATION_CHANGED')
    if (params['manager'] is not None and (params['manager'] not in state['bots'] or not state['bots'][params['manager']].get('enrolled'))) or (params['team'] is not None and params['team'] not in {t['id'] for t in state['teams']}):
        raise InvalidOperation('Choose an enrolled manager and existing team')
    if not isinstance(params['skills'], list) or params['skills'] or not isinstance(params['toolsets'], list) or not params['toolsets'] or any(t not in {'workspace', 'skills'} for t in params['toolsets']):
        raise InvalidOperation('Fresh bots start with reviewed workspace/skills tools only; attach other installed resources separately')
    manager_id = state['bots'].get(params['manager'], {}).get('id')
    request_id, waiting = getattr(service, '_creation_request', None), 'executing'
    if request_id is None:
        (request_id, status), waiting = service.store.request('owner', 'agent.create', params), 'pending'
        if status != 'pending':
            raise InvalidOperation('Inspect the previous creation outcome before trying again.')
    attempt = Attempt(service.store, request_id, name, waiting)
    attempt.save(stage='creating_profile', model=[model.get('provider'), model.get('model')])
    identified = False
    try:
        result = await service.ops.gateway.call('profiles.create', {'name': name, 'description': role['description'], 'soul': soul,
            'no_alias': True, 'no_skills': True, 'clone_channels': False, 'mirror_credentials': False})
        if result.get('ok') is not True or result.get('soul_written') is not True:
            raise NativeError('Fresh persona creation was not fully confirmed')
        await service.sync()
        state = service.store.read()
        bot = state['bots'][name]
        if not bot.get('native_incarnation'):
            raise NativeError('Created profile identity was not confirmed')
        attempt.save(stage='profile_created', id=bot['id'])
        identified = True
        if state['bots'].get(params['manager'], {}).get('id') != manager_id:
            raise InvalidOperation('Manager identity changed during setup; inspect the created profile.')
        from .reporting import assign
        assign(state, name, params['manager'])
        bot.update(team=params['team'], role=role)
        service.store.save(state, state['revision'])
        await service.mirror(name, {'title': display_name, 'workspaceRole': role, 'description': role['description']})
        await configure(service, name, params, attempt)
        attempt.save(stage='configured')
        await service.ops.gateway.call('bot_web.runtime.prepare', {'profile': name})
        await service.ops.enable_existing(name)
        attempt.save(stage='chat_initialized')
        await service.sync()
        state = service.store.read()
        state['bots'][name]['enrolled'] = True
        service.store.save(state, state['revision'])
        return attempt.save('completed', created=True, provider='configured', runtime='unverified', canonical=True)
    except BaseException as error:
        outcome = attempt.save('partial' if identified else 'uncertain', canonical=False, runtime='unverified', error=explain(error) if identified
            else 'Profile creation could not be confirmed. Ask your Hermes agent to inspect this name before trying again.')
        if not isinstance(error, Exception):
            raise
        return outcome
