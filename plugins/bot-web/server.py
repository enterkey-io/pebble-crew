"""User-owned bridge. Static app hosting never proxies these requests."""

import asyncio
from contextlib import asynccontextmanager, suppress
import hmac
import json
import os
from pathlib import Path
import re
import secrets
import time
from urllib.parse import urlsplit

from fastapi import FastAPI, Request, WebSocket
from starlette.background import BackgroundTask
from fastapi.responses import JSONResponse, Response, StreamingResponse, RedirectResponse

from .native import NativeError, NativeGateway
from .operations import BotOperations, InvalidOperation
from . import timing
from .live_voice import VOICE_ERROR_CODES
from .web_push import PUSH_ERROR_CODES
from .atmee_video import AtmeeVideo, ERROR_CODES as ATMEE_ERROR_CODES
from .compatibility import check_native_adapter
from .pairing import BrowserPairing
from .version import VERSION

PROTOCOL_CATALOG = json.loads(Path(__file__).with_name('protocol-catalog.json').read_text())
ROUTES = {value['path']: value for value in PROTOCOL_CATALOG['routes'].values()}
MAX_BODY = ROUTES['/v1/rpc']['maxBytes']
LEASE_SECONDS = 1800
HEARTBEAT_SECONDS = 15


def configuration():
    token = os.environ.get("HERMES_BOT_WEB_TOKEN", "")
    # token_urlsafe(32) is 43 characters. Operators generate their own credential.
    if not re.fullmatch(r"[A-Za-z0-9_-]{43,128}", token):
        raise ValueError("Set HERMES_BOT_WEB_TOKEN to an independently generated random token")
    dev = os.environ.get("HERMES_BOT_WEB_LOCAL_DEV") == "1"
    origins = set(filter(None, os.environ.get("HERMES_BOT_WEB_ORIGINS", "").split(",")))
    if not origins:
        raise ValueError("Set explicit HERMES_BOT_WEB_ORIGINS")
    for origin in origins:
        parsed = urlsplit(origin)
        local = parsed.hostname in {"localhost", "127.0.0.1", "::1"}
        if (parsed.scheme != "https" and not (dev and local and parsed.scheme == "http")) or (
            parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment
            or not parsed.hostname or origin == "null"
        ):
            raise ValueError("Origins must be exact HTTPS origins (explicit loopback development excepted)")
    hosts = set(filter(None, os.environ.get("HERMES_BOT_WEB_HOSTS", "").split(",")))
    if not hosts or any(not re.fullmatch(r"[A-Za-z0-9.\[\]:-]+", host) for host in hosts):
        raise ValueError("Set exact HERMES_BOT_WEB_HOSTS including ports when present")
    return token, origins, hosts


def server_timing(started, state, phases=()):
    """Server-Timing for one bridge response: its duration, named by a catalog operation only,
    then any timed phases of that request."""
    duration = f"dur={(time.perf_counter() - started) * 1000:.1f}"
    operation = state.get("operation") if isinstance(state, dict) else None
    if isinstance(operation, str) and operation in PROTOCOL_CATALOG['operations']:
        total = f'bridge;desc="{operation}";{duration}'
    else:
        total = f"bridge;{duration}"
    return ", ".join([total, *timing.header_entries(phases)])


def create_app(token, origins, hosts, gateway=None, trust=None, workspace=None, public_callback=None):
    native = gateway or NativeGateway()
    ops = BotOperations(native)
    from .live_voice import LiveVoice, supported as live_voice_supported
    from .attachments import GeneratedMedia
    media = GeneratedMedia(ops)
    from .photo_sizes import PhotoCache
    upload_photos = PhotoCache(32 * 1024 * 1024)
    if workspace is None and gateway is None:
        from .workspace import WorkspaceService, WorkspaceStore, workspace_path
        from .setup import installed_primary
        workspace = WorkspaceService(ops, WorkspaceStore(workspace_path()), primary=installed_primary())
    files = None
    if workspace:
        from .attachments import AttachmentStore
        state_path = Path(workspace.store.db.execute('PRAGMA database_list').fetchone()[2])
        files = AttachmentStore(state_path.parent / 'files')
    voice = LiveVoice(ops, workspace.store if workspace else None)
    clients = {}
    from .connection import NativeHealth, Subscription, reclaimable
    health = NativeHealth(native)
    from .computer import Computer
    computer = Computer(native, ops, clients, origins, hosts, enabled=os.environ.get("HERMES_BOT_WEB_EXPERIMENTAL_COMPUTER") == "1")
    pairing = BrowserPairing()
    owner_trust = trust
    atmee = AtmeeVideo(workspace.store, ops, voice) if workspace and owner_trust else None
    alerts = None
    if workspace and owner_trust:
        from .web_push import WebPush
        from .presentation import unread_chats
        alerts = WebPush(workspace.store, ops, native, owner_trust.value['origin'],
                         unread=lambda: unread_chats(workspace))

    @asynccontextmanager
    async def lifespan(app):
        check_native_adapter()
        await native.start()
        if atmee:
            atmee.recover()
        if workspace:
            from .reporting import recover
            recover(workspace.store)
            from .agent_management import recover as recover_management
            recover_management(workspace.store)
            from .request_delivery import recover as recover_requests
            recover_requests(workspace.store)
            await native.call('bot_web.work_delivery', {'action': 'recover'})
        async def watch_roster():
            revision = None
            request_revision = None
            next_snapshot = 0
            next_work = 0
            while True:
                await asyncio.sleep(1)
                if workspace:
                    if time.monotonic() >= next_work:
                        next_work = time.monotonic() + 5
                        from .request_delivery import deliver as deliver_requests, deliver_native
                        try:
                            await deliver_requests(workspace)
                            await deliver_native(workspace, native)
                        except Exception:
                            pass  # An uncertain notification is never automatically resubmitted.
                        from .work_delivery import deliver
                        try:
                            await deliver(workspace, native)
                        except Exception:
                            pass  # Durable receipts retain unconfirmed deliveries.
                    from .agent_management import drain as drain_management
                    try:
                        await drain_management(workspace)
                    except Exception:
                        pass  # Durable receipts retain unconfirmed changes.
                    from .reporting import drain
                    try:
                        await drain(workspace)
                    except Exception:
                        pass  # Pending receipts remain durable for the next tick.
                if not workspace or time.monotonic() < next_snapshot or not any(c.get('streaming') for c in clients.values()):
                    continue
                try:
                    next_snapshot = time.monotonic() + 4
                    snapshot = await workspace.invoke('workspace.snapshot', {})
                    requests = workspace.store.request_generation()
                    if requests != request_revision:
                        request_revision = requests
                        for queue in tuple(native.listeners):
                            try:
                                queue.put_nowait({'type': 'requests.changed'})
                            except asyncio.QueueFull:
                                pass
                    if snapshot['revision'] != revision:
                        revision = snapshot['revision']
                        for queue in tuple(native.listeners):
                            try:
                                queue.put_nowait({'type': 'workspace.changed'})
                            except asyncio.QueueFull:
                                pass  # Each visible browser also reconciles periodically.
                except Exception:
                    pass  # Do not replace the last valid roster with an empty one.
        async def watch_exchanges():
            if not workspace:
                return
            from .exchanges import Exchanges
            ledger=Exchanges(workspace.store)
            try:
                while True:
                    try:
                        await ledger.run_pending(native)
                    except Exception:
                        pass  # Durable uncertain receipts cannot authorize a second model admission.
                    await asyncio.sleep(0.5)
            finally:
                ledger.close()
        async def watch_exchange_updates():
            if not workspace:
                return
            from .exchanges import Exchanges
            observer = Exchanges(workspace.store)
            try:
                async for _ in observer.changes():
                    for queue in tuple(native.listeners):
                        try:
                            queue.put_nowait({'type': 'exchanges.changed'})
                        except asyncio.QueueFull:
                            pass  # Reconnection re-reads the durable exchange ledger.
            finally:
                observer.close()
        exchange_updates = asyncio.create_task(watch_exchange_updates())
        exchanges = asyncio.create_task(watch_exchanges())
        watcher = asyncio.create_task(watch_roster())
        alert_watch = asyncio.create_task(alerts.watch()) if alerts else None
        try:
            yield
        finally:
            if alert_watch:
                alert_watch.cancel()
                with suppress(asyncio.CancelledError):
                    await alert_watch
            exchange_updates.cancel()
            with suppress(asyncio.CancelledError):
                await exchange_updates
            exchanges.cancel()
            with suppress(asyncio.CancelledError):
                await exchanges
            watcher.cancel()
            with suppress(asyncio.CancelledError):
                await watcher
            if atmee:
                await atmee.shutdown()
            await voice.spoken.close()
            await native.stop()
            if workspace:
                workspace.store.db.close()
            if files:
                files.db.close()

    app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)

    # ASGI middleware checks before body consumption and authenticates streams too.
    class Boundary:
        def __init__(self, app):
            self.inner = app

        async def __call__(self, scope, receive, send):
            if scope["type"] != "http":
                return await self.inner(scope, receive, send)
            started = time.perf_counter()
            phases = timing.begin()
            headers = dict(scope["headers"])
            origin = headers.get(b"origin", b"").decode("latin1")
            host = headers.get(b"host", b"").decode("latin1")
            common = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
                      "Referrer-Policy": "no-referrer", "Vary": "Origin"}
            if not origin and headers.get(b"sec-fetch-site") == b"same-origin":
                origin = next((item for item in origins if urlsplit(item).netloc == host), "")
            if origin in origins:
                common["Access-Control-Allow-Origin"] = origin
                common["Access-Control-Expose-Headers"] = "Content-Disposition"
                common["Timing-Allow-Origin"] = origin
            async def reject(status):
                await JSONResponse({"error": "Request denied"}, status, headers=common)(scope, receive, send)
            # Duplicated boundary headers are ambiguous and always rejected.
            for name in (b"host", b"origin", b"authorization", b"content-length", b"x-bot-connection"):
                if sum(k == name for k, _ in scope["headers"]) > 1:
                    return await reject(400)
            callback = bool(public_callback and owner_trust and scope["method"] == "GET" and scope["path"] == "/v1/oauth/callback")
            if host not in hosts or (not callback and (origin not in origins or scope.get("query_string"))) or (callback and origin and origin not in origins):
                return await reject(403)
            if scope["method"] == "OPTIONS":
                requested = headers.get(b"access-control-request-headers", b"").decode("latin1").lower()
                names = {s.strip() for s in requested.split(",") if s.strip()}
                if headers.get(b"access-control-request-method") not in {b"POST", b"GET", b"DELETE"} or not names <= {
                    "authorization", "content-type", "x-bot-connection"
                }:
                    return await reject(403)
                common.update({"Access-Control-Allow-Methods": "POST, GET, DELETE",
                               "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Bot-Connection"})
                return await Response(status_code=204, headers=common)(scope, receive, send)
            supplied = headers.get(b"authorization", b"")
            principal = "operator" if hmac.compare_digest(supplied, ("Bearer " + token).encode()) else (
                pairing.principal(supplied[7:].decode("latin1"), origin) if supplied.startswith(b"Bearer ") else None)
            ticket = None
            if owner_trust and supplied.startswith(b"Bearer "):
                ticket = owner_trust.verify(supplied[7:].decode("latin1"), origin)
                if ticket:
                    principal = ticket["principal"]
            scope["bot.ticket_expires"] = ticket["expires"] if ticket else None
            public_pair = scope["method"] == "POST" and scope["path"] in {"/v1/pairing/request", "/v1/pairing/claim"}
            if owner_trust and public_pair:
                return await reject(403)
            if not public_pair and not callback and not principal:
                return await reject(401)
            if scope["path"] in {"/v1/pairing/approve", "/v1/pairing/revoke"} and principal != "operator":
                return await reject(403)
            scope["bot.principal"] = principal
            scope["bot.origin"] = origin
            body_limit = ROUTES.get(scope["path"], {}).get("maxBytes", MAX_BODY)
            try:
                if int(headers.get(b"content-length", b"0")) > body_limit:
                    return await reject(413)
            except ValueError:
                return await reject(400)
            consumed = 0
            async def bounded_receive():
                nonlocal consumed
                message = await receive()
                consumed += len(message.get("body", b""))
                if consumed > body_limit:
                    raise InvalidOperation("Request too large")
                return message
            async def secured_send(message):
                if message["type"] == "http.response.start":
                    message["headers"] += [(k.lower().encode(), v.encode()) for k, v in common.items()]
                    message["headers"] += [(b"server-timing", server_timing(started, scope.get("state"), phases).encode())]
                await send(message)
            await self.inner(scope, bounded_receive, secured_send)

    app.add_middleware(Boundary)

    def lease(request):
        connection = request.headers.get("x-bot-connection", "")
        client = clients.get(connection)
        if client is None or time.monotonic() - client["touched"] > LEASE_SECONDS:
            clients.pop(connection, None)
            raise InvalidOperation("Reconnect to Hermes", "LEASE_GONE")
        if client["principal"] != request.scope.get("bot.principal"):
            raise InvalidOperation("Connection belongs to another browser")
        client["touched"] = time.monotonic()
        if request.scope.get("bot.ticket_expires"):
            client["expires"] = max(client.get("expires") or 0, request.scope["bot.ticket_expires"])
        return client

    @app.exception_handler(InvalidOperation)
    async def invalid(request, error):
        if str(getattr(request.state, 'operation', '')).startswith(('atmee.', 'voice.', 'push.')):
            record_failure(request, error)
        return JSONResponse({"error": "Operation unavailable or invalid. Refresh and check the connection.", "code": error.code if error.code in VOICE_ERROR_CODES | ATMEE_ERROR_CODES | PUSH_ERROR_CODES | {"CONVERSATION_CHANGED", "BOT_CHAT_MISSING", "LEASE_GONE", "STREAM_ACTIVE", "NATIVE_UNAVAILABLE", "CAPACITY", "UPDATE_REQUIRED", "UNSUPPORTED_COMMAND", "STALE_REVISION", "HANDLE_TAKEN", "INVALID_REPORTING", "MODEL_UNAVAILABLE", "REQUIRES_SETUP", "INVALID_PHOTO", "INVALID_PARAMETERS", "INVALID_ATTACHMENT", "ATTACHMENT_QUOTA"} else "INVALID_PARAMETERS"}, 409 if error.code == "STALE_REVISION" else 400)

    def record_failure(request, error):
        # Owner-local diagnostics: the operation name and Hermes's error code/text only,
        # never request parameters. Bounded so it cannot grow without limit.
        try:
            from hermes_constants import get_hermes_home
            path = Path(get_hermes_home()) / 'logs' / 'pebble-bridge-errors.log'
            path.parent.mkdir(parents=True, exist_ok=True)
            if path.exists() and path.stat().st_size > 1_000_000:
                path.replace(path.with_suffix('.log.1'))
            operation = getattr(request.state, 'operation', None)
            line = json.dumps({'time': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'path': request.url.path,
                               'operation': operation if isinstance(operation, str) else None,
                               'error': type(error).__name__, 'reason': getattr(error, 'reason', None), 'code': getattr(error, 'code', None),
                               'message': str(error)[:300],
                               'native_code': getattr(error, 'native_code', None),
                               'native_message': getattr(error, 'native_message', None)})
            with open(path, 'a', encoding='utf-8') as stream:
                stream.write(line + '\n')
        except Exception:
            pass

    @app.exception_handler(NativeError)
    async def native_error(request, error):
        record_failure(request, error)
        return JSONResponse({"error": "Hermes could not confirm the operation. Refresh before retrying."}, 502)

    @app.exception_handler(Exception)
    async def unexpected_error(request, error):
        record_failure(request, error)
        return JSONResponse({"error": "Hermes could not complete the operation."}, 500)

    @app.post("/v1/connect")
    async def connect(request: Request):
        if getattr(native, "healthy", True) is False:
            return JSONResponse({"error": "Hermes is restarting. Reconnecting automatically."}, 503)
        for key in list(clients):
            idle = clients[key]
            if reclaimable(idle, LEASE_SECONDS):
                clients.pop(key)
        if len(clients) >= 8:
            # A discarded page cannot release its lease. Reclaim only this principal's
            # quiet, ended stream under pressure; live/polling tabs and writes stay owned.
            abandoned = [(key, client) for key, client in clients.items()
                if client["principal"] == request.scope["bot.principal"]
                and not client["inflight"] and client["stream"] is None
                and client["ended"] is not None
                and time.monotonic() - max(client["ended"], client["touched"]) > HEARTBEAT_SECONDS]
            if abandoned:
                clients.pop(min(abandoned, key=lambda entry: entry[1]["ended"])[0])
        if len(clients) >= 8:
            return JSONResponse({"code": "CAPACITY"}, 429, headers={"Retry-After": "5"})
        connection = secrets.token_urlsafe(32)
        clients[connection] = {"touched": time.monotonic(), "stream": None,
                               "inflight": 0, "sessions": set(), "principal": request.scope["bot.principal"],
                               "expires": request.scope.get("bot.ticket_expires"), "ended": None}
        build = getattr(native, "build", None) or {}
        return {"connection": connection, "protocol": "hermes-bot-web.v1", "bridge_version": VERSION,
                "capabilities": {"connection_recovery": 1, "exchanges": bool(workspace), "exchange_events": bool(workspace), "existing_agents": True, "owner_login": owner_trust is not None, "workspace": bool(workspace), "workspace_settings": bool(workspace), "avatar_thumbnails": bool(workspace), "reporting": 1 if workspace else None, "projects": bool(workspace and getattr(native, 'work_supported', False)), "attachments": bool(files), "generated_media": True, "reactions": True, "room_reactions": bool(workspace), "room_disband": bool(workspace and owner_trust and getattr(native, "room_disband_supported", False)), "atmee_setup": bool(atmee and (request.scope["bot.principal"] == "operator" or request.scope.get("bot.ticket_expires"))), "live_voice": live_voice_supported(), "secrets": bool(getattr(native, "build", None) and native.build.get("server_requests")), "questions": bool(getattr(native, "build", None)), "computer": computer.supported},
                "hermes_version": build.get("version"), "hermes_revision": build.get("revision")}

    @app.post("/v1/renew")
    async def renew(request: Request):
        lease(request)
        return {"renewed": True}

    @app.get("/v1/status")
    async def connection_status(request: Request):
        lease(request)
        return await health.read()

    @app.delete("/v1/connect")
    async def disconnect(request: Request):
        client = lease(request)
        clients.pop(request.headers["x-bot-connection"], None)
        if client["principal"] != "operator":
            pairing.grants.pop(client["principal"], None)
        return {"disconnected": True}

    @app.post("/v1/files/upload")
    @app.post("/v1/files/read")
    @app.post("/v1/voice/speech")
    @app.post("/v1/atmee/media")
    @app.post("/v1/avatar")
    @app.post("/v1/rpc")
    async def rpc(request: Request):
        client = lease(request)
        if getattr(native, "healthy", True) is False:
            return JSONResponse({"code": "NATIVE_UNAVAILABLE"}, 503, headers={"Retry-After": "2"})
        if client["inflight"] >= 4:
            return JSONResponse({"error": "Too many pending operations"}, 429)
        client["inflight"] += 1
        try:
            if request.headers.get("content-type", "").split(";")[0] != "application/json":
                raise InvalidOperation("JSON required")
            try:
                data = await request.json()
            except (ValueError, UnicodeDecodeError) as error:
                raise InvalidOperation("Invalid JSON") from error
            if not isinstance(data, dict) or set(data) != {"operation", "params"}:
                raise InvalidOperation("Invalid request")
            operation, params = data["operation"], data["params"]
            if not isinstance(operation, str) or not isinstance(params, dict):
                raise InvalidOperation("Invalid operation")
            request.state.operation = operation
            definition = PROTOCOL_CATALOG['operations'].get(operation)
            if not definition or not any(PROTOCOL_CATALOG['routes'][name]['path'] == request.url.path
                                         for name in definition['accepted']):
                raise InvalidOperation('Operation unavailable on this route')
            if operation.startswith(("chat.", "files.", "media.", "voice.", "secrets.", "questions.")) and params.get("session_id") not in client["sessions"]:
                raise InvalidOperation("Session belongs to another connection")
            if workspace and operation in {'bot.open','chat.send'}:
                if operation == 'bot.open':
                    from .operations import fields, identifier
                    fields(params, ['profile'])
                    profile = identifier(params['profile'])
                else:
                    profile = ops.sessions.get(params.get('session_id'))
                if profile:
                    runtime = await native.call('bot_web.runtime.verify', {'profile': profile})
                    if operation == 'bot.open' and (not isinstance(runtime, dict) or runtime.get('verified') is not True):
                        # The normal open already checks the managed canonical chat.
                        # Before provisioning, separately prove the target is eligible.
                        await ops.bot(profile, require_chat=True)
                        if isinstance(runtime, dict) and runtime.get('state') == 'absent':
                            await native.call('bot_web.runtime.prepare', {'profile': profile})
                            runtime = await native.call('bot_web.runtime.verify', {'profile': profile})
                    if not isinstance(runtime, dict) or runtime.get('verified') is not True:
                        raise InvalidOperation('The Hermes plugin update is incomplete. Finish runtime synchronization and restart the stopped services before chatting.', 'UPDATE_REQUIRED')
            if operation in {'room.disband', 'presentation.settings.update'} and (not owner_trust or (
                    client['principal'] != 'operator' and request.scope.get('bot.ticket_expires') is None)):
                raise InvalidOperation('Owner authentication is required')
            if operation in {'atmee.status', 'atmee.key', 'atmee.avatars', 'atmee.select', 'atmee.context', 'atmee.ready',
                             'atmee.build.start', 'atmee.build.status', 'atmee.build.profile', 'atmee.build.recording',
                             'atmee.voice.design', 'atmee.voice.status', 'atmee.voice.sample',
                             'atmee.start', 'atmee.utterance', 'atmee.turn', 'atmee.speak', 'atmee.interrupt', 'atmee.media', 'atmee.end'}:
                if not atmee or (client['principal'] != 'operator' and request.scope.get('bot.ticket_expires') is None):
                    raise InvalidOperation('Owner authentication is required')
                if 'session_id' in params and params['session_id'] not in client['sessions']:
                    raise InvalidOperation('Session belongs to another connection')
                result = await atmee.invoke(operation, params)
                if operation == 'atmee.media':
                    return StreamingResponse(result, media_type='video/mp4', headers={'X-Accel-Buffering': 'no'})
            elif operation in {'voice.status', 'voice.preferences', 'voice.credential', 'voice.session',
                               'voice.start', 'voice.submit', 'voice.turn', 'voice.speech', 'voice.end',
                               'voice.provider', 'voice.voices', 'voice.sample'}:
                if operation in {'voice.start', 'voice.submit', 'voice.turn', 'voice.speech', 'voice.end'} and (
                    client['principal'] != 'operator' and request.scope.get('bot.ticket_expires') is None
                ):
                    raise InvalidOperation('Owner authentication is required')
                result = await voice.invoke(operation, params)
                if operation == 'voice.speech':
                    upstream = result
                    def audio():
                        try:
                            remaining = 8 * 1024 * 1024
                            while remaining:
                                chunk = upstream.read1(min(8192, remaining))
                                if not chunk:
                                    break
                                remaining -= len(chunk)
                                yield chunk
                        finally:
                            upstream.close()
                    return StreamingResponse(audio(), media_type='application/octet-stream',
                                             background=BackgroundTask(upstream.close))
            elif operation in {'chat.commands', 'chat.command', 'chat.model.options', 'chat.model.select'}:
                from .commands import invoke as command
                result = await command(ops, operation, params)
            elif operation in {'secrets.pending', 'secrets.respond', 'questions.pending', 'questions.respond'}:
                sid = params.get('session_id')
                profile = ops.sessions.get(sid)
                if not profile or await ops.stamp(profile) != ops.session_incarnations.get(sid):
                    raise InvalidOperation('Reopen this Pebble before answering')
                result = await (native.question_prompt(operation, params) if operation.startswith('questions.') else native.secret_prompt(operation, params))
            elif operation == 'media.list':
                result = await media.list(params)
            elif operation == 'media.read':
                blob, name, mime = await media.read(params)
                from urllib.parse import quote
                return Response(blob, media_type=mime, headers={'Content-Disposition': "attachment; filename*=UTF-8''" + quote(name, safe='')})
            elif operation.startswith('computer.'):
                result = await computer.invoke(operation, params, client, request.headers['x-bot-connection'])
            elif operation.startswith('files.'):
                if not files:
                    raise InvalidOperation('Attachments unavailable')
                if operation == 'files.upload':
                    result = await files.upload(ops, client['principal'], params)
                elif operation == 'files.read':
                    from urllib.parse import quote
                    from .attachments import image_type
                    from .photo_sizes import variant, resize
                    params = dict(params)
                    size = variant(params)
                    cache_key = (client['principal'], params.get('session_id'), params.get('id'), size)
                    row, blob = await files.invoke(ops, client['principal'], operation, params)
                    if size and row['kind'] == 'image' and (hit := upload_photos.get(cache_key)):
                        blob, mime = hit
                    else:
                        mime = await asyncio.to_thread(image_type, blob) if row['kind'] == 'image' else 'application/octet-stream'
                        if size and mime.startswith('image/'):
                            try:
                                blob, mime = await asyncio.to_thread(resize, blob, mime, size)
                            except Exception:
                                pass
                            upload_photos.put(cache_key, (blob, mime))
                    return Response(blob, media_type=mime, headers={'Content-Disposition': "attachment; filename*=UTF-8''" + quote(row['name'], safe='')})
                elif operation in {'files.list', 'files.remove', 'files.reconcile', 'files.discard'}:
                    result = await files.invoke(ops, client['principal'], operation, params)
                else:
                    raise InvalidOperation('Attachment operation unavailable')
            elif operation in {'search.query', 'search.context'}:
                if not workspace:
                    raise InvalidOperation('Owner-local search unavailable')
                from .search import query, context
                result = await (query if operation == 'search.query' else context)(workspace, files, client['principal'], params)
            elif operation in {'push.config', 'push.subscribe', 'push.unsubscribe', 'push.presence'}:
                if not alerts or (client['principal'] != 'operator' and request.scope.get('bot.ticket_expires') is None):
                    raise InvalidOperation('Owner authentication is required')
                result = await alerts.invoke(operation, params, request.headers.get('x-bot-connection', ''))
            elif operation == 'bot.open':
                result = await ops.invoke(operation, params, bind=client['sessions'].add)
            elif operation == 'chat.send':
                if alerts:
                    # The owner's own message is not a new message to alert about.
                    alerts.owner_sent(params.get('session_id'))
                if files and 'attachments' in params:
                    result = await files.submit(ops, client['principal'], params)
                else:
                    if files:
                        state = await files.invoke(ops, client['principal'], 'files.reconcile', {'session_id': params.get('session_id')})
                        if state['state'] == 'uncertain':
                            raise NativeError('Check the previous attachment send before sending again')
                    result = await ops.invoke(operation, params)
            elif operation in {"connections.auth_start", "connections.auth_status", "connections.auth_cancel"}:
                if not public_callback or not owner_trust:
                    raise InvalidOperation("Owner enrollment and a fixed HTTPS callback are required")
                required = {"profile", "name"} if operation.endswith("start") else {"id"}
                if set(params) != required:
                    raise InvalidOperation("Invalid authorization request")
                action = {"connections.auth_start": "start", "connections.auth_status": "status", "connections.auth_cancel": "cancel"}[operation]
                result = await native.call("bot_web.connections.oauth", {**params, "action": action, **({"callback": public_callback} if action == "start" else {})})
            elif operation.startswith('work.'):
                value = await native.call('bot_web.work', {'operation': operation, 'params': params})
                if not isinstance(value, dict) or value.get('ok') is not True:
                    code = value.get('code') if isinstance(value, dict) else None
                    if isinstance(code, str) and code in {'INVALID_PARAMETERS', 'STALE_REVISION', 'REQUIRES_SETUP', 'UPDATE_REQUIRED'}:
                        raise InvalidOperation('The work operation was refused', code)
                    raise NativeError('The work result could not be confirmed')
                result = value['value']
            else:
                if operation in {'bots.profile.update', 'agent.onboard', 'roles.update', 'agent.create', 'workspace.initialize', 'workspace.set_orchestrator'}:
                    if params.pop('reporting_version', None) != 1:
                        raise InvalidOperation('Refresh Pebble Crew before editing reporting relationships', 'UPDATE_REQUIRED')
                result = await (workspace.invoke(operation, params) if workspace and workspace.handles(operation) else ops.invoke(operation, params))
            if files and operation in {'bot.open', 'chat.snapshot', 'chat.history'} and isinstance(result, dict) and isinstance(result.get('messages'), list):
                sid = result.get('session_id') if operation == 'bot.open' else params.get('session_id')
                messages = voice.spoken.hide_spoken_rows(sid, voice.spoken.present_camera_inputs(sid, result['messages']))
                result = {**result, 'messages': await files.present(ops, client['principal'], sid, messages)}
                page = result.get('history_page') or {}
                bounds = page.pop('timeline_bounds', None)
                if bounds is not None or 'before' not in params:
                    result['voice_calls'] = voice.history(sid, bounds or (None, None))
            return {"result": result}
        except (TypeError, KeyError, ValueError) as error:
            raise InvalidOperation("Invalid operation values") from error
        finally:
            client["inflight"] -= 1

    @app.websocket("/v1/computer/stream")
    async def computer_stream(websocket: WebSocket):
        await computer.stream(websocket)

    @app.get("/v1/oauth/callback")
    async def oauth_callback(request: Request):
        if not public_callback or not owner_trust:
            raise InvalidOperation("Authorization is unavailable")
        pairs = list(request.query_params.multi_items())
        if len(pairs) > 4 or len({k for k, _ in pairs}) != len(pairs) or any(k not in {"code", "state", "error", "iss"} or not v or len(v) > 4096 for k, v in pairs):
            raise InvalidOperation("Invalid authorization callback")
        data = dict(pairs)
        if not data.get("state") or bool(data.get("code")) == bool(data.get("error")):
            raise InvalidOperation("Invalid authorization callback")
        await native.call("bot_web.connections.oauth", {"action": "callback", "id": None, **{key: data.get(key) for key in ["code", "state", "error", "iss"]}})
        # Strip provider query values from the visible URL and never reflect them in HTML/logs.
        return RedirectResponse(owner_trust.value["origin"], status_code=303)

    @app.get("/v1/events")
    async def events(request: Request):
        client = lease(request)
        if client['stream'] is not None:
            client['stream'].end()
        queue = Subscription(client['sessions'])
        client['stream'] = queue
        native.listeners.add(queue)
        connection = request.headers["x-bot-connection"]
        def active():
            return (clients.get(connection) is client and client['stream'] is queue
                    and time.monotonic() - client["touched"] <= LEASE_SECONDS
                    and ((client.get("expires") is not None and time.time() < client["expires"])
                         or (client.get("expires") is None and pairing.alive(client["principal"]))))
        async def stream():
            try:
                # Flush headers immediately and acknowledge an authenticated stream.
                yield '{"type":"bridge.ready"}\n\n'
                next_heartbeat = time.monotonic() + HEARTBEAT_SECONDS
                while active():
                    # Filtered native traffic must not restart the browser's heartbeat clock.
                    remaining = next_heartbeat - time.monotonic()
                    if remaining <= 0:
                        # An authenticated, actively streamed browser is not idle. Ticket/grant
                        # expiry remains an independent hard boundary; heartbeats never extend it.
                        client["touched"] = time.monotonic()
                        yield '{"type":"bridge.heartbeat"}\n\n'
                        next_heartbeat = time.monotonic() + HEARTBEAT_SECONDS
                        continue
                    try:
                        event = await asyncio.wait_for(queue.get(), timeout=remaining)
                    except TimeoutError:
                        continue
                    if not active():
                        break
                    if event.get("type") == "bridge.resync":
                        yield json.dumps(event) + "\n\n"
                        break
                    if event.get('type') == 'routines.changed':
                        yield json.dumps({'type': 'routines.changed', 'payload': {'profile': event['payload']['profile']}}) + '\n\n'
                        continue
                    if event.get('type') in {'workspace.changed', 'requests.changed', 'exchanges.changed'}:
                        yield json.dumps({'type': event['type']}) + '\n\n'
                        continue
                    if event.get("session_id") in client["sessions"]:
                        yield json.dumps(event, ensure_ascii=False) + "\n\n"
            finally:
                native.listeners.discard(queue)
                if client['stream'] is queue:
                    client['stream'] = None
                    client["ended"] = time.monotonic()
        return StreamingResponse(stream(), media_type="application/x-ndjson",
                                 headers={"X-Accel-Buffering": "no"})

    async def pairing_body(request, required):
        if request.headers.get("content-type", "").split(";")[0] != "application/json":
            raise InvalidOperation("JSON required")
        try:
            data = await request.json()
        except ValueError as error:
            raise InvalidOperation("Invalid JSON") from error
        if not isinstance(data, dict) or set(data) != set(required):
            raise InvalidOperation("Invalid pairing request")
        return data

    @app.post("/v1/pairing/request")
    async def request_pairing(request: Request):
        data = await pairing_body(request, ["challenge"])
        return pairing.request(request.scope["bot.origin"], data["challenge"])

    @app.post("/v1/pairing/claim")
    async def claim_pairing(request: Request):
        data = await pairing_body(request, ["request_id", "verifier"])
        return pairing.claim(data["request_id"], data["verifier"], request.scope["bot.origin"])

    @app.post("/v1/pairing/approve")
    async def approve_pairing(request: Request):
        data = await pairing_body(request, ["code"])
        return pairing.approve(data["code"], request.scope["bot.origin"])

    @app.post("/v1/pairing/revoke")
    async def revoke_pairing(request: Request):
        data = await pairing_body(request, ["all"])
        if data["all"] is not True:
            raise InvalidOperation("Global revocation requires all: true; use DELETE /v1/connect for probe cleanup")
        pairing.revoke()
        clients.clear()
        return {"revoked": True}

    return app


def serve():
    import uvicorn
    from .setup import read_settings, config_path
    if not config_path().exists() and os.environ.get("HERMES_BOT_WEB_TOKEN"):
        token, origins, hosts = configuration()
        port = int(os.environ.get("HERMES_BOT_WEB_PORT", "8788"))
    else:
        settings = read_settings()
        token, origins, hosts = settings["token"], set(settings["origins"]), {settings["host"]}
        port = settings["port"]
    from .trust import OwnerTrust
    trust = OwnerTrust.installed()
    if trust and "settings" not in locals():
        raise ValueError("Owner enrollment requires persistent bridge settings")
    # Bind loopback only. Remote HTTPS uses a user-owned reverse proxy/tunnel.
    callback = settings["bridge_url"] + "/v1/oauth/callback" if trust else None
    uvicorn.run(create_app(token, origins, hosts, trust=trust, public_callback=callback), host="127.0.0.1", port=port,
                access_log=False, proxy_headers=False, log_level="warning")
