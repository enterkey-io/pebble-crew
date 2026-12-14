"""One persistent, local Hermes child; never one child per browser/request.

The tested build decides how that child hosts Hermes's tui_gateway server: over stdio
(``tui_gateway.entry``, 0.21.x) or, on builds where that entry claims the home a running
gateway owns, as Hermes's own standalone ``serve`` backend on a private loopback socket.
"""

import asyncio
import json
import os
import re
import time
from pathlib import Path
import sqlite3
import sys
import uuid
from .compatibility import check_native_adapter


class NativeError(Exception):
    def __init__(self, message, *, reason=None, native_code=None, native_message=None):
        super().__init__(message)
        self.reason = reason
        # Hermes's own RPC error, kept for owner-local diagnostics only (never sent to browsers).
        self.native_code = native_code
        self.native_message = native_message

    @classmethod
    def from_rpc(cls, error):
        # Only named, pinned native absence contracts may authorize initial room creation.
        reason = None
        if isinstance(error, dict) and error.get('code') == 4114:
            data = error.get('data')
            if isinstance(data, dict) and data.get('reason') == 'room_history_expired':
                reason = 'room_history_expired'
            elif error.get('message') == 'hosted room not found' and not data:
                reason = 'room_not_found'
        elif (isinstance(error, dict) and error.get('code') == 4001 and isinstance(error.get('data'), dict)
              and error['data'].get('reason') == 'permission_denied'):
            # A gateway-owned store answers an unknown room exactly like another owner's room.
            reason = 'permission_denied'
        code = error.get('code') if isinstance(error, dict) else None
        message = error.get('message') if isinstance(error, dict) else None
        return cls('Hermes rejected the operation', reason=reason,
                   native_code=code if type(code) is int else None,
                   native_message=message[:300] if isinstance(message, str) else None)


class _StdioChannel:
    """JSON-RPC lines over the child's stdin/stdout (``tui_gateway.entry``)."""

    def __init__(self, process):
        self.process = process

    async def send(self, frame):
        self.process.stdin.write((json.dumps(frame) + "\n").encode())
        await self.process.stdin.drain()

    async def receive(self):
        return await self.process.stdout.readline()

    async def close(self):
        self.process.stdin.close()


class _WebSocketChannel:
    """The same JSON-RPC frames over the standalone backend's ``/api/ws``."""

    def __init__(self, websocket):
        self.websocket = websocket

    async def send(self, frame):
        await self.websocket.send(json.dumps(frame))

    async def receive(self):
        from websockets.exceptions import ConnectionClosed
        try:
            frame = await self.websocket.recv()
        except ConnectionClosed:
            return b""
        return frame.encode() if isinstance(frame, str) else frame

    async def close(self):
        await self.websocket.close()


def native_host(build):
    """How the tested build hosts the native server: ``stdio`` unless its entry says ``serve``."""
    return build.get("native_host", "stdio")


async def _connect_backend(process, port, token, *, timeout=90):
    """Dial the child's loopback backend once it listens; never another process's server."""
    from websockets.asyncio.client import connect
    url = f"ws://127.0.0.1:{port}/api/ws?token={token}"
    deadline = time.monotonic() + timeout
    while True:
        if process.returncode is not None:
            raise NativeError("Hermes native backend exited during startup")
        try:
            return await connect(url, proxy=None, open_timeout=5, max_size=32 * 1024 * 1024,
                                 ping_interval=None)
        except (OSError, TimeoutError) as error:
            if time.monotonic() >= deadline:
                raise NativeError("Hermes native backend did not start") from error
            await asyncio.sleep(0.25)


class NativeGateway:
    def __init__(self):
        self.process = None
        self.channel = None
        self.pending = {}
        self.listeners = set()
        self.reader = None
        self.lock = asyncio.Lock()
        self.healthy = False
        self.build = None
        self.secrets = {}
        self.questions = {}
        self.approval_notices = {}
        self.work_supported = False
        self.room_disband_supported = False
        from .reactions import ReactionDisplay
        self.display = ReactionDisplay()
        from .stream_position import StreamPositions
        self.stream_positions = StreamPositions()

    async def has_stored_bot_chat(self, profile):
        # Read-only safety guard: native exact-title lookup hides deliberately retired
        # chats. Their absence from that lookup must never authorize replacing them.
        def read():
            from hermes_cli.profiles import get_profile_dir
            path = Path(get_profile_dir(profile)) / "state.db"
            if not path.exists():
                return False
            connection = sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True, timeout=2)
            try:
                return connection.execute("SELECT 1 FROM sessions WHERE title = ? LIMIT 1",
                    ("Bot Chat",)).fetchone() is not None
            finally:
                connection.close()
        try:
            return await asyncio.to_thread(read)
        except Exception as error:
            raise NativeError("Cannot confirm existing canonical chat state") from error

    async def start(self):
        self.build = check_native_adapter()
        # Uses the installed Hermes interpreter/modules and user's own environment.
        env = {key: value for key, value in os.environ.items() if not key.startswith("HERMES_BOT_WEB_")}
        # Normal session.resume owns interactive approval setup. Do not use watch/lazy resume.
        env["HERMES_SINGLE_QUERY_SESSION"] = ""
        # This client's lifecycle feed is independent of terminal display preferences.
        env["HERMES_TUI_TOOL_PROGRESS"] = "all"
        entry = str(Path(__file__).with_name("native_entry.py"))
        if native_host(self.build) == "serve":
            import secrets
            import socket
            with socket.socket() as probe:
                probe.bind(("127.0.0.1", 0))
                port = probe.getsockname()[1]
            token = secrets.token_urlsafe(32)
            # Hermes's documented deployment-token provider authorizes this one private,
            # loopback-only backend; the token never leaves this process and its child.
            env.update(PEBBLE_NATIVE_PORT=str(port), HERMES_DASHBOARD_SESSION_TOKEN=token)
            self.process = await asyncio.create_subprocess_exec(
                sys.executable, entry, stdin=asyncio.subprocess.DEVNULL,
                stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.DEVNULL, env=env)
            try:
                self.channel = _WebSocketChannel(await _connect_backend(self.process, port, token))
            except BaseException:
                await self.stop()
                raise
        else:
            self.process = await asyncio.create_subprocess_exec(
                sys.executable, entry,
                stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                # Native stderr may contain tool output. Do not duplicate it in HTTP logs.
                stderr=asyncio.subprocess.DEVNULL, limit=32 * 1024 * 1024, env=env,
            )
            self.channel = _StdioChannel(self.process)
        self.reader = asyncio.create_task(self._read())
        self.healthy = True
        # Startup handshake uses the actual native handler, not a fabricated capability.
        try:
            if self.build["server_requests"]:
                await self.call("client.capabilities", {"server_requests": True})
            await self.call("profiles.list", {"include_sessions": True})
            capabilities = await self.call("groups.capabilities", {})
            if capabilities.get("driver") is not True:
                raise NativeError("Native room driver unavailable")
            methods = capabilities.get('methods')
            self.room_disband_supported = isinstance(methods, list) and 'groups.disband' in methods
            work = await self.call('bot_web.work', {'operation': 'work.capabilities', 'params': {}})
            self.work_supported = work.get('supported') is True
        except BaseException:
            await self.stop()
            raise

    async def _read(self):
        try:
            while line := await self._channel().receive():
                frame = json.loads(line)
                future = self.pending.get(frame.get("id"))
                if future is not None and not future.done():
                    if "error" in frame:
                        future.set_exception(NativeError.from_rpc(frame["error"]))
                    else:
                        result = frame.get("result")
                        future.set_result(result)
                        if isinstance(result, dict):
                            for request in result.get("open_requests", []) or []:
                                if isinstance(request, dict):
                                    await self._server_request(request)
                elif frame.get("method") == "event":
                    event = self.stream_positions.event(frame["params"])
                    if event.get('type') == 'clarify.request':
                        payload = event.get('payload', {})
                        self._capture_questions(payload.get('request_id'), event.get('session_id'), payload, legacy=True)
                        continue
                    if event.get('type') == 'clarify.expire':
                        self.questions.pop(event.get('payload', {}).get('request_id'), None)
                        self._publish({**event, 'type': 'questions.changed'})
                        continue
                    if event.get('type') == 'approval.request' and isinstance(event.get('payload', {}).get('request_id'), str):
                        ident = 'legacy:'+str(event.get('session_id'))+':'+event['payload']['request_id']
                        self.approval_notices[ident] = {'session_id': event.get('session_id'), 'request_id': event['payload']['request_id']}
                    if event.get('type') == 'message.complete':
                        sid = event.get('session_id')
                        self.questions = {key: row for key, row in self.questions.items() if row['session_id'] != sid}
                        self.approval_notices = {key: row for key, row in self.approval_notices.items() if row['session_id'] != sid}
                    if event.get('type') == 'request.cancel' and event.get('payload', {}).get('method') == 'clarify':
                        self.questions.pop(event.get('payload', {}).get('id'), None)
                        self._publish({**event, 'type': 'questions.changed'})
                        continue
                    if event.get("type") == "request.cancel" and event.get("payload", {}).get("method") == "secret":
                        self.secrets.pop(event.get("payload", {}).get("id"), None)
                        self._publish({**event, "type": "secret.changed"})
                        continue
                    if event.get("type") == "request.cancel" and event.get("payload", {}).get("method") == "approval":
                        self.approval_notices.pop(event.get('payload', {}).get('id'), None)
                        self._publish({**event, "type": "approval.request"})
                    else:
                        self._publish(event)
                elif frame.get("id") and isinstance(frame.get("method"), str):
                    await self._server_request(frame)
        except (ValueError, asyncio.LimitOverrunError):
            pass
        finally:
            self.healthy = False
            self.secrets.clear()
            self.questions.clear()
            self.approval_notices.clear()
            self.display.prefixes.clear()
            for future in self.pending.values():
                if not future.done():
                    future.set_exception(NativeError("Hermes gateway disconnected"))
            for queue in tuple(self.listeners):
                while not queue.empty():
                    queue.get_nowait()
                queue.put_nowait({"type": "bridge.resync"})
            self.listeners.clear()
            if self.process.returncode is None:
                self.process.terminate()

    def _publish(self, event):
        event = self.display.event(event)
        if event is None:
            return
        for queue in tuple(self.listeners):
            try:
                queue.put_nowait(event)
            except asyncio.QueueFull:
                self.listeners.discard(queue)
                while not queue.empty():
                    queue.get_nowait()
                queue.put_nowait({"type": "bridge.resync"})

    async def _server_request(self, frame):
        params = frame.get("params", {})
        if frame.get('method') == 'clarify' and isinstance(params, dict) and self._capture_questions(frame['id'], params.get('session_id'), params):
            return
        if frame.get("method") == "approval" and isinstance(params, dict):
            if len(self.approval_notices) < 64:
                self.approval_notices[frame['id']] = {'session_id': params.get('session_id'), 'request_id': params.get('request_id')}
            # Native approval.pending/respond remain authoritative: the browser never
            # gets a generic server-request responder or permanent/session approval.
            self._publish({"type": "approval.request", "session_id": params.get("session_id"),
                           "payload": {"request_id": params.get("request_id")}})
            return
        if frame.get("method") == "secret" and isinstance(params, dict):
            sid, env = params.get('session_id'), params.get('env_var')
            if isinstance(sid, str) and isinstance(env, str) and re.fullmatch(r'[A-Z][A-Z0-9_]{0,127}', env) and len(self.secrets) < 16:
                self.secrets[frame['id']] = {'id': frame['id'], 'session_id': sid,
                    'label': env, 'prompt': str(params.get('prompt') or 'Enter this secret')[:400],
                    'expires': time.monotonic() + 295}
                self._publish({'type': 'secret.changed', 'session_id': sid})
                return
        # Decline unsupported sudo/desktop prompts instead of silently hanging
        # or inventing an answer. Never expose arbitrary request/response RPC to web.
        async with asyncio.timeout(8):
            async with self.lock:
                await self._channel().send({"jsonrpc": "2.0", "id": frame["id"],
                    "error": {"code": -32601, "message": "This client does not support this prompt"}})

    def _capture_questions(self, ident, sid, params, legacy=False):
        if not isinstance(params, dict):
            return False
        questions = params.get('questions')
        single = questions is None
        if single:
            questions = [{'qid': 'q0', 'question': params.get('question'), 'choices': params.get('choices'), 'multi_select': params.get('multi_select', False)}]
        valid = isinstance(ident, str) and len(ident) <= 128 and isinstance(sid, str) and isinstance(questions, list) and 0 < len(questions) <= 16
        valid = valid and all(isinstance(q, dict) and isinstance(q.get('qid'), str) and len(q['qid']) <= 128
            and isinstance(q.get('question'), str) and len(q['question']) <= 8000
            and type(q.get('multi_select', False)) is bool
            and (q.get('choices') is None or (isinstance(q['choices'], list) and len(q['choices']) <= 32
                and all(isinstance(c, str) and len(c) <= 1000 for c in q['choices']))) for q in questions)
        valid = valid and len({q['qid'] for q in questions}) == len(questions) and isinstance(params.get('answers', {}), dict)
        if not valid or (ident not in self.questions and len(self.questions) >= 16):
            return False
        self.questions[ident] = {'id': ident, 'session_id': sid, 'questions': questions,
            'answers': params.get('answers', {}), 'legacy': legacy, 'single': single}
        self._publish({'type': 'questions.changed', 'session_id': sid})
        return True

    async def question_prompt(self, operation, params):
        from .operations import fields, InvalidOperation
        if operation == 'questions.pending':
            fields(params, ['session_id'])
            return {'requests': [row for row in self.questions.values() if row['session_id'] == params['session_id']]}
        fields(params, ['session_id', 'id', 'question_id', 'answer'])
        row = self.questions.get(params['id'])
        question = next((q for q in row['questions'] if q['qid'] == params['question_id']), None) if row else None
        answer = params['answer']
        if not row or row['session_id'] != params['session_id'] or not question:
            raise InvalidOperation('Question expired or belongs to another conversation')
        if isinstance(answer, list):
            if not question.get('multi_select') or len(answer) > 32 or not all(isinstance(a, str) and len(a) <= 4000 for a in answer):
                raise InvalidOperation('Invalid question answer')
            answer = json.dumps(answer, ensure_ascii=False)
        if answer is not None and (not isinstance(answer, str) or len(answer) > 8000):
            raise InvalidOperation('Invalid question answer')
        payload = {'request_id': row['id'], 'answer': answer}
        if not row['legacy'] or not row['single']:
            payload['question_id'] = question['qid']
        result = await self.call('clarify.respond' if row['legacy'] else 'clarify.lock', payload)
        if result.get('status') not in {'ok', 'expired'}:
            raise NativeError('Native question outcome could not be confirmed')
        if result.get('status') == 'expired' or result.get('remaining') == [] or (row['legacy'] and row['single']):
            self.questions.pop(row['id'], None)
        else:
            row['answers'][question['qid']] = answer
        self._publish({'type': 'questions.changed', 'session_id': params['session_id']})
        return {'state': 'expired' if result.get('status') == 'expired' else 'answered'}

    async def secret_prompt(self, operation, params):
        from .operations import fields, InvalidOperation
        for key in list(self.secrets):
            if self.secrets[key]['expires'] < time.monotonic():
                self.secrets.pop(key)
        if operation == 'secrets.pending':
            fields(params, ['session_id'])
            return {'requests': [{k: row[k] for k in ('id', 'label', 'prompt')} for row in self.secrets.values() if row['session_id'] == params['session_id']]}
        fields(params, ['session_id', 'id', 'value'])
        row = self.secrets.get(params['id'])
        value = params['value']
        if not row or row['session_id'] != params['session_id'] or not isinstance(value, str) or len(value) > 4096:
            raise InvalidOperation('Secret request expired or belongs to another conversation')
        # Pop under the writer lock: two windows cannot settle the same prompt.
        try:
            async with asyncio.timeout(8):
                async with self.lock:
                    if self.secrets.pop(params['id'], None) is not row:
                        raise InvalidOperation('Secret request already answered')
                    if not self.healthy or not self.process or self.process.returncode is not None:
                        raise NativeError('Hermes gateway unavailable')
                    await self._channel().send({'jsonrpc': '2.0', 'id': row['id'], 'result': {'value': value}})
        except (TimeoutError, BrokenPipeError, ConnectionError) as error:
            raise NativeError('Secret submission outcome unknown; check Hermes before retrying') from error
        self._publish({'type': 'secret.changed', 'session_id': params['session_id']})
        # The native callback, not this write, owns the subsequent save verdict.
        return {'submitted': True}

    async def call(self, method, params):
        if method != 'bot_web.conversation.snapshot':
            return await self._call(method, params)
        sid = params.get('session_id')
        # Streaming does not invalidate a snapshot. Only a turn boundary does.
        # Its text length fences deltas even when their event is emitted just
        # after the native history lock was released.
        for _ in range(3):
            generation = self.stream_positions.generation(sid)
            result = await self._call(method, params)
            if result.get('missing'):
                return result
            if (generation == self.stream_positions.generation(sid)
                    and result.get('running', False) == generation[1]
                    and result.get('snapshot_consistent', True)):
                offset = result['stream_length'] if generation[1] else None
                return {**result, 'stream_position': self.stream_positions.position(sid, offset)}
        raise NativeError('Conversation changed while opening; reopen it')

    async def _call(self, method, params):
        if not self.healthy or len(self.pending) >= 32 or self.process is None or self.process.returncode is not None:
            raise NativeError("Hermes gateway unavailable")
        rid = uuid.uuid4().hex
        future = asyncio.get_running_loop().create_future()
        self.pending[rid] = future
        try:
            async with asyncio.timeout(45):
                async with self.lock:
                    if not self.healthy:
                        raise NativeError("Hermes gateway unavailable")
                    await self._channel().send({"jsonrpc": "2.0", "id": rid, "method": method, "params": params})
                result = await future
                if isinstance(result, dict) and isinstance(result.get('pending_clarify'), dict):
                    pending = result['pending_clarify']
                    self._capture_questions(pending.get('request_id'), params.get('session_id') or result.get('session_id'), pending, legacy=True)
                if method == 'bot_web.conversation.snapshot' and isinstance(result, dict):
                    result = {**result, 'stream_length': len((result.get('inflight') or {}).get('assistant') or '')}
                from .conversation_presentation import project_result
                return project_result(method, self.display.result(method, result))
        except (TimeoutError, BrokenPipeError, ConnectionError) as error:
            # A timed-out mutation may have been accepted. Never retry automatically.
            raise NativeError("Operation outcome unknown; refresh before retrying") from error
        finally:
            self.pending.pop(rid, None)

    def _channel(self):
        if self.channel is None:
            self.channel = _StdioChannel(self.process)
        return self.channel

    async def stop(self):
        if self.process is not None and self.process.returncode is None:
            if self.channel is not None:
                try:
                    await self.channel.close()
                except Exception:
                    pass
            if isinstance(self.channel, _WebSocketChannel) or self.channel is None:
                # The serve backend stops on SIGTERM; it has no stdin to close.
                self.process.terminate()
            try:
                await asyncio.wait_for(self.process.wait(), timeout=8)
            except TimeoutError:
                self.process.terminate()
                try:
                    await asyncio.wait_for(self.process.wait(), timeout=3)
                except TimeoutError:
                    self.process.kill()
                    await self.process.wait()
        if self.reader:
            await self.reader
