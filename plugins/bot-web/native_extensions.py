"""Additional named stdio handlers, registered through Hermes's method seam.

No native handler is replaced. Only our own fixed plugin code can be activated;
callers cannot choose filesystem paths, commands, repositories or credentials.
"""
import hashlib
import os
from pathlib import Path
import shutil
import tempfile
from conversation_presentation import owner_input


def build_plugin_environment(source, profile):
    """Download and build what Hermes needs to enable this plugin in ``profile``.

    Hermes builds one dependency environment for every home's enabled plugins and keys it by
    their paths. Naming the path ``profile`` will use needs no profile on disk, and enabling the
    plugin there afterwards finds the environment current. Builds without plugin environments
    only write configuration when a plugin is enabled."""
    from importlib.util import find_spec
    if find_spec('hermes_cli.plugins_admission') is None:
        return
    from hermes_cli.plugins_admission import candidate_member_dirs
    from hermes_cli.profiles import get_profile_dir
    from pm.client import sync_venv
    from pm.plugin_inputs import Members
    enabled = {path.resolve() for path in candidate_member_dirs((), ())}
    members = {path.resolve(): path for path in candidate_member_dirs((), (), extra_dirs=[source])}
    if source in members:
        if source not in enabled:
            del members[source]
        members[Path(get_profile_dir(profile)).resolve() / 'plugins' / 'bot-web'] = source
    # Hermes 0.23.5 adds the extras it finds in a new environment on the sync after it. Settle that
    # here too; a sync that finds nothing to change builds and downloads nothing.
    for _ in range(2):
        sync_venv(explicit=True, plugins=Members(members))


def register(source):
    from tui_gateway import server
    source = Path(source).resolve()
    # A download can outlast the caller's wait. Keep the native RPC reader available for a retry.
    server._LONG_HANDLERS = getattr(server, '_LONG_HANDLERS', frozenset()) | {'bot_web.runtime.ready'}

    def ready(rid, params):
        """Everything ``prepare`` downloads, before the profile exists. Creates no profile."""
        try:
            if not isinstance(params, dict) or set(params) != {'profile'}:
                raise ValueError()
            from hermes_cli.profiles import validate_profile_name
            validate_profile_name(params['profile'])
            build_plugin_environment(source, params['profile'])
            return server._ok(rid, {'ready': True})
        except Exception:
            return server._err(rid, 5073, 'Workspace runtime dependencies not available')

    server.method('bot_web.runtime.ready')(ready)

    def prepare(rid, params):
        try:
            if not isinstance(params, dict) or set(params) != {'profile'}:
                raise ValueError()
            profile = params['profile']
            from hermes_cli.profiles import get_profile_dir, list_profiles
            if profile not in {p.name for p in list_profiles()}:
                raise ValueError()
            home = Path(get_profile_dir(profile)).resolve()
            destination = home / 'plugins' / 'bot-web'
            from payload import payload_paths
            files = payload_paths(source)
            if destination.is_symlink():
                raise ValueError()
            if destination.exists():
                for path in files:
                    target = destination / path.relative_to(source)
                    if not target.is_file() or target.is_symlink() or hashlib.sha256(path.read_bytes()).digest() != hashlib.sha256(target.read_bytes()).digest():
                        raise ValueError('Installed integration needs a coordinated update')
            else:
                build_plugin_environment(source, profile)
                destination.parent.mkdir(parents=True, exist_ok=True)
                temporary = Path(tempfile.mkdtemp(prefix='.bot-web-', dir=destination.parent))
                try:
                    for path in files:
                        target = temporary / path.relative_to(source)
                        target.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copyfile(path, target)
                    os.replace(temporary, destination)
                finally:
                    if temporary.exists():
                        shutil.rmtree(temporary)
            # Version adapters share native runtime scoping; the older signature has
            # no hydrate_secrets option, so use only their common supported argument.
            with server._session_profile_runtime_scope({'profile_home': str(home)}):
                from hermes_cli.plugins_cmd import dashboard_set_agent_plugin_enabled
                result = dashboard_set_agent_plugin_enabled('bot-web', enabled=True)
                if result.get('ok') is not True:
                    raise ValueError('Native activation not confirmed')
            return server._ok(rid, {'prepared': True, 'runtime': 'refresh_required'})
        except Exception:
            return server._err(rid, 5069, 'Workspace runtime preparation not confirmed')

    server.method('bot_web.runtime.prepare')(prepare)

    def verify_runtime(rid,params):
        """Read-only disk contract, never a claim about already imported processes."""
        try:
            if not isinstance(params,dict) or set(params)!={'profile'}:
                raise ValueError()
            from hermes_cli.profiles import get_profile_dir,list_profiles
            profile=params['profile']
            if profile not in {p.name for p in list_profiles()}:
                raise ValueError()
            home=Path(get_profile_dir(profile)).resolve()
            destination=home/'plugins'/'bot-web'
            if not destination.exists():
                return server._ok(rid,{'verified':False,'state':'absent','loaded':'unknown'})
            if destination.is_symlink() or (home/'plugins').is_symlink():
                raise ValueError()
            from payload import payload_paths
            for path in payload_paths(source):
                target=destination/path.relative_to(source)
                if not target.is_file() or target.is_symlink() or hashlib.sha256(path.read_bytes()).digest()!=hashlib.sha256(target.read_bytes()).digest():
                    raise ValueError()
            with server._session_profile_runtime_scope({'profile_home':str(home)}):
                from hermes_cli.config import load_config_readonly
                config=load_config_readonly()
            plugins=config.get('plugins') or {}
            if 'bot-web' not in (plugins.get('enabled') or []) or 'bot-web' in (plugins.get('disabled') or []):
                return server._ok(rid,{'verified':False,'state':'disabled','loaded':'unknown'})
            return server._ok(rid,{'verified':True,'state':'verified','loaded':'unknown'})
        except Exception:
            return server._ok(rid,{'verified':False,'state':'changed','loaded':'unknown'})

    server.method('bot_web.runtime.verify')(verify_runtime)


    def avatar_assets(rid, params):
        from hermes_cli.profiles import get_profile_dir
        from lifecycle_native import incarnation
        if not isinstance(params, dict) or not 1 <= len(params) <= 8:
            return server._err(rid, -32602, 'Invalid avatar batch')
        assets = {}
        for profile, stamp in params.items():
            if not isinstance(stamp, str) or len(stamp) != 64:
                continue
            try:
                home = get_profile_dir(profile)
                if incarnation(home) != stamp:
                    continue
                asset = server._methods['profiles.get_asset'](rid, {'name': profile, 'asset': 'avatar'}).get('result', {})
                data = asset.get('data')
                if asset.get('found') and isinstance(data, str) and len(data) <= 2_800_000 and incarnation(home) == stamp:
                    assets[profile] = data
            except (OSError, ValueError, TypeError):
                continue
        return server._ok(rid, {'assets': assets})

    server.method('bot_web.avatar.assets')(avatar_assets)

    def hand_to_owner(rid, params):
        """Serve-hosted builds: the gateway that owns the profile must own its Bot Chat before this
        backend resumes it, so cron, peer and platform deliveries reach it and this backend relays
        (prompts forward to the owner). Hermes adopts a chat only while no local writer holds it.
        Returns an error response, or None to continue with the normal native resume."""
        from compatibility import check_native_adapter
        if check_native_adapter().get('native_host', 'stdio') != 'serve':
            return None
        import asyncio
        from hermes_cli.profiles import get_profile_dir, list_profiles
        from tui_gateway.owner_forward import connect_owner, discover_owner
        if params['profile'] not in {p.name for p in list_profiles()}:
            return server._err(rid, -32602, 'Invalid conversation resume')
        home = Path(get_profile_dir(params['profile'])).resolve()
        try:
            endpoint = discover_owner(home)
        except Exception:
            return server._err(rid, 5124, 'The Hermes gateway for this pebble is not running. Start it, then reopen the chat.')

        async def owner(method, **extra):
            # Adoption needs no transcript: this backend's own resume below reads it.
            async with connect_owner(home, endpoint, max_size=32 * 1024 * 1024) as client:
                return await client.rpc(method, session_id=params['session_id'], **extra)
        try:
            asyncio.run(owner('session.info'))
            return None  # the owner already holds this chat
        except Exception:
            pass
        with server._sessions_lock:
            local = [(sid, row) for sid, row in server._sessions.items()
                     if row.get('session_key') == params['session_id']
                     and Path(row.get('profile_home') or server._hermes_home).resolve() == home]
        if any(row.get('running') for _, row in local):
            return server._err(rid, 5125, 'This chat is still finishing a reply here; reopen it in a moment.')
        for sid, _ in local:  # this backend's own idle handles only
            server._methods['session.close'](rid, {'session_id': sid})
        try:
            asyncio.run(owner('session.resume', omit_messages=True))
        except Exception:
            return server._err(rid, 5124, 'The Hermes gateway did not take over this chat. Try again in a moment.')
        return None

    def resume(rid, params):
        if not isinstance(params, dict) or set(params) != {'profile', 'session_id'}:
            return server._err(rid, -32602, 'Invalid conversation resume')
        refused = hand_to_owner(rid, params)
        if refused is not None:
            return refused
        # Use the normal native handler/interactive approval lifecycle. The old
        # supported Hermes build ignores omit_messages, so compact its result
        # before stdio serialization too; no native handler is replaced.
        response = server._methods['session.resume'](rid, {**params, 'omit_messages': True, 'inline_images': False})
        if isinstance(response.get('result'), dict):
            return server._ok(rid, {k: v for k, v in response['result'].items()
                if k in {'session_id', 'pending_clarify', 'open_requests'}})
        return response
    server.method('bot_web.conversation.resume')(resume)

    def submit(rid, params):
        if not isinstance(params, dict) or set(params) != {'session_id', 'text'}:
            return server._err(rid, -32602, 'Invalid chat submission')
        session, error = server._sess_nowait(params, rid)
        if error:
            return error
        target_key = getattr(server, '_submit_row_target_key', lambda s: s.get('session_key'))
        before = target_key(session)
        response = server._methods['prompt.submit'](rid, params)
        result = response.get('result')
        row_id = result.get('user_row_id') if isinstance(result, dict) else None
        if type(row_id) is not int or row_id <= 0:
            return response
        # Native row IDs can be retired as Hermes rewrites a turn. Look up the
        # stable identity of this exact receipt without replaying the prompt.
        from conversation_history import message_uid
        try:
            from native_store import wrap
            with server._session_db(session) as db:
                if db is not None:
                    view = wrap(db)
                    for key in dict.fromkeys((before, target_key(session))):
                        if not key:
                            continue
                        row = view.row(key, row_id)
                        if row and row['role'] == 'user':
                            if uid := message_uid(row.get('message_uid')):
                                return server._ok(rid, {**result, 'user_message_uid': uid})
        except Exception:
            # The native submit already ran. An optional lookup cannot change
            # the outcome or cause the caller to retry the mutation.
            pass
        return response

    server.method('bot_web.conversation.submit')(submit)

    def live_snapshot(rid, params):
        """Native display snapshot with a proven current-turn row anchor."""
        if not isinstance(params, dict) or set(params) != {'session_id'}:
            return server._err(rid, -32602, 'Invalid conversation snapshot')
        session, error = server._sess_nowait(params, rid)
        if error:
            if params['session_id'] not in server._sessions:
                return server._ok(rid, {'missing': True})
            return error
        sid = params['session_id']
        # Native display reads deliberately keep database I/O outside the
        # history lock. Refresh live text under the lock without requiring the
        # model to stop streaming while the database is read.
        result = server._live_session_payload(sid, session, omit_messages=True)
        from conversation_history import read_page
        result.update(read_page(server, session))
        with session['history_lock']:
            turn = session.get('inflight_turn') or {}
            prefix = {row.get('_row_id') for row in [*(session.get('display_history_prefix') or []), *(session.get('history') or [])]
                      if isinstance(row, dict) and type(row.get('_row_id')) is int and row['_row_id'] > 0}
            result['snapshot_consistent'] = (result.get('turn_started_at') == turn.get('started_at')
                if session.get('running') else not result.get('running'))
            if result['snapshot_consistent']:
                result['inflight'] = server._inflight_snapshot(session)
                result['queued'] = server._queued_prompt_snapshot(session)
                envelopes = ([session['queued_prompt']] if session.get('queued_prompt') else []) + list(session.get('queued_prompts') or [])
                result['deferred_prompts'] = [
                    {'text': server._inflight_text(envelope.get('text')),
                     'row_id': (envelope.get('_submit_user_row') or {}).get('_row_id')}
                    for envelope in envelopes
                    if (envelope.get('_submit_user_row') or {}).get('_row_id') not in prefix
                    and owner_input({'display_kind': envelope.get('_queued_display_kind') or (envelope.get('_submit_user_row') or {}).get('display_kind')})]
            agent = session.get('agent')
            messages = getattr(agent, '_session_messages', None)
            start = getattr(agent, '_persist_user_message_idx', None)
            staged = session.get('_submit_user_row')
            candidate = staged if isinstance(staged, dict) else (
                messages[start] if isinstance(messages, list) and type(start) is int
                and 0 <= start < len(messages) else None)
            live = result.get('inflight') or {}
            corrections = live.get('corrections') or []
            offsets = live.get('correction_offsets') or []
            result.pop('correction_row_ids', None)
            result.pop('active_user_row_id', None)
            result['live_assistant_row_ids'] = []
            if result.get('inflight') is not None:
                result['inflight'] = {**live, 'corrections': [], 'correction_offsets': []}
            # A structural native cursor selects the row. Text only verifies
            # that cursor, and a row in the pre-turn prefix cannot be current.
            if (result.get('running') and session.get('running')
                    and result['snapshot_consistent']
                    and isinstance(candidate, dict)
                    and candidate.get('role') == 'user'
                    and owner_input(candidate)
                    and type(candidate.get('_row_id')) is int and candidate['_row_id'] > 0
                    and candidate['_row_id'] not in prefix
                    and server._inflight_text(candidate.get('content')) == turn.get('user')):
                result['active_user_row_id'] = candidate['_row_id']
                if isinstance(messages, list):
                    anchor = next((index for index, row in enumerate(messages)
                                   if row.get('_row_id') == candidate['_row_id']), None)
                    if anchor is not None:
                        result['live_assistant_row_ids'] = [
                            row['_row_id'] for row in messages[anchor + 1:]
                            if row.get('role') == 'assistant' and type(row.get('_row_id')) is int
                            and row['_row_id'] > 0 and row['_row_id'] not in prefix]
                        users = [row for row in messages[anchor + 1:] if row.get('role') == 'user']
                        if len(users) == len(corrections) and all(
                                server._inflight_text(row.get('content')) == corrections[index]
                                for index, row in enumerate(users)):
                            admitted = [(index, row) for index, row in enumerate(users) if owner_input(row) and row.get('_row_id') not in prefix]
                            live = result.get('inflight') or {}
                            result['inflight'] = {**live,
                                'corrections': [corrections[index] for index, _ in admitted],
                                'correction_offsets': [offsets[index] for index, _ in admitted] if len(offsets) == len(corrections) else []}
                            result['correction_row_ids'] = [
                                row.get('_row_id') if type(row.get('_row_id')) is int
                                and row['_row_id'] > 0 else None for _, row in admitted]
        return server._ok(rid, result)

    server.method('bot_web.conversation.snapshot')(live_snapshot)

    def history_page(rid, params):
        if not isinstance(params, dict) or set(params) - {'session_id', 'before'} or 'session_id' not in params:
            return server._err(rid, -32602, 'Invalid history page')
        session, error = server._sess_nowait(params, rid)
        if error:
            return error
        try:
            from conversation_history import read_page
            return server._ok(rid, read_page(server, session, params.get('before')))
        except ValueError:
            return server._ok(rid, {'history_unavailable': True})

    server.method('bot_web.conversation.history')(history_page)
