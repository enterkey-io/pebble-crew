"""Property tests for attachment size, count, send, and storage limits."""
import asyncio
import base64
import hashlib
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

from hypothesis import HealthCheck, example, given, settings, strategies as st
from test_security import Native
from bot_web.attachments import AttachmentStore
from bot_web.operations import BotOperations, InvalidOperation

FILE_LIMIT = 10 * 1024 * 1024
SEND_LIMIT = 25 * 1024 * 1024
STORAGE_LIMIT = 512 * 1024 * 1024
FILE_CAP = 5000
SEND_COUNT = 5
SETTINGS = settings(
    max_examples=200,
    deadline=None,
    derandomize=True,
    suppress_health_check=[HealthCheck.too_slow, HealthCheck.function_scoped_fixture],
)


def payload(size):
    return b'x' * size


def encoded(data):
    return base64.b64encode(data).decode()


def file_id(index):
    return f'{index:043d}'


def run(coro):
    return asyncio.run(coro)


class FilesNative(Native):
    async def call(self, method, params):
        if method == 'bot_web.attachments':
            self.calls.append((method, params))
            return {'attached': True, 'ref_text': '@file /private/' + str(params.get('id', '')) + '.txt'}
        return await super().call(method, params)


class AttachmentLimitProperties(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.native = FilesNative()
        self.ops = BotOperations(self.native)
        run(self.ops.invoke('bot.open', {'profile': 'alpha'}))
        self.store = AttachmentStore(Path(self.tmp.name) / 'files')
        self.target = run(self.store.target(self.ops, 'live-alpha'))

    def tearDown(self):
        self.store.db.close()
        self.tmp.cleanup()

    def reset_store(self):
        self.store.db.close()
        root = Path(self.tmp.name) / 'files'
        if root.exists():
            for path in root.iterdir():
                path.unlink()
        self.store = AttachmentStore(root)

    def upload(self, data, name='notes.txt'):
        return run(self.store.upload(self.ops, 'owner', {
            'session_id': 'live-alpha',
            'name': name,
            'data': encoded(data) if isinstance(data, (bytes, bytearray)) else data,
        }))

    def seed(self, index, size, state='staged', created=None):
        identity = file_id(index)
        self.store.db.execute(
            'INSERT INTO files VALUES(?,?,?,?,?,?,?,?,?,?,?)',
            (identity, 'owner', *self.target, f'seed-{index}.txt', 'file', size,
             hashlib.sha256(b'').hexdigest(), state, int(time.time()) if created is None else created),
        )
        self.store.db.commit()
        return identity

    def usage(self):
        return self.store.db.execute('SELECT COALESCE(SUM(size),0),COUNT(*) FROM files').fetchone()

    def upload_allowed(self, size, used_bytes, used_count):
        if size <= 0 or size > FILE_LIMIT:
            return False
        if used_bytes + size > STORAGE_LIMIT or used_count >= FILE_CAP:
            return False
        return True

    def send_allowed(self, sizes):
        return 1 <= len(sizes) <= SEND_COUNT and sum(sizes) <= SEND_LIMIT and all(0 < size <= FILE_LIMIT for size in sizes)

    @given(size=st.integers(min_value=0, max_value=4096))
    @example(0)
    @example(1)
    @example(FILE_LIMIT - 1)
    @example(FILE_LIMIT)
    @example(FILE_LIMIT + 1)
    @SETTINGS
    def test_upload_accepts_a_file_only_inside_the_independent_per_file_limit(self, size):
        self.reset_store()
        allowed = self.upload_allowed(size, 0, 0)
        if allowed:
            row = self.upload(payload(size))
            self.assertEqual(row['size'], size)
            self.assertEqual(self.usage(), (size, 1))
        else:
            with self.assertRaises(InvalidOperation):
                self.upload(payload(size) if size else b'')
            self.assertEqual(self.usage(), (0, 0))

    @given(sizes=st.lists(st.integers(min_value=1, max_value=2048), min_size=0, max_size=8))
    @example([1])
    @example([1, 1, 1, 1, 1])
    @example([1, 1, 1, 1, 1, 1])
    @example([])
    @SETTINGS
    def test_send_accepts_only_one_to_five_staged_files_under_the_independent_total(self, sizes):
        self.reset_store()
        ids = []
        for size in sizes:
            if 0 < size <= FILE_LIMIT:
                ids.append(self.upload(payload(size))['id'])
        allowed = self.send_allowed(sizes) and len(ids) == len(sizes)
        params = {
            'session_id': 'live-alpha',
            'text': 'Read',
            'attachments': ids if ids else [],
            'request_id': 'send-limit',
        }
        if allowed:
            result = run(self.store.submit(self.ops, 'owner', params))
            self.assertEqual(result['state'], 'accepted')
        else:
            with self.assertRaises(InvalidOperation):
                run(self.store.submit(self.ops, 'owner', params))

    def test_send_total_allows_25_mib_and_refuses_one_byte_more(self):
        first = self.upload(payload(FILE_LIMIT), 'a.txt')
        second = self.upload(payload(FILE_LIMIT), 'b.txt')
        exact = self.upload(payload(SEND_LIMIT - 2 * FILE_LIMIT), 'c.txt')
        accepted = run(self.store.submit(self.ops, 'owner', {
            'session_id': 'live-alpha',
            'text': 'Read',
            'attachments': [first['id'], second['id'], exact['id']],
            'request_id': 'send-exact',
        }))
        self.assertEqual(accepted['state'], 'accepted')

        self.reset_store()
        first = self.upload(payload(FILE_LIMIT), 'a.txt')
        second = self.upload(payload(FILE_LIMIT), 'b.txt')
        over = self.upload(payload(SEND_LIMIT - 2 * FILE_LIMIT + 1), 'c.txt')
        with self.assertRaises(InvalidOperation):
            run(self.store.submit(self.ops, 'owner', {
                'session_id': 'live-alpha',
                'text': 'Read',
                'attachments': [first['id'], second['id'], over['id']],
                'request_id': 'send-over',
            }))

    @given(
        used_bytes=st.integers(min_value=0, max_value=STORAGE_LIMIT + 2),
        size=st.integers(min_value=1, max_value=4096),
    )
    @example(STORAGE_LIMIT - 1, 1)
    @example(STORAGE_LIMIT, 1)
    @example(STORAGE_LIMIT - 8, 8)
    @example(STORAGE_LIMIT - 8, 9)
    @SETTINGS
    def test_storage_quota_uses_independent_byte_accounting(self, used_bytes, size):
        self.reset_store()
        if used_bytes:
            self.seed(1, used_bytes)
        allowed = self.upload_allowed(size, used_bytes, 1 if used_bytes else 0)
        if allowed:
            row = self.upload(payload(size))
            self.assertEqual(row['size'], size)
            self.assertEqual(self.usage()[0], used_bytes + size)
        else:
            with self.assertRaises(InvalidOperation):
                self.upload(payload(size))
            self.assertEqual(self.usage()[0], used_bytes)

    @given(used_count=st.integers(min_value=0, max_value=8))
    @example(FILE_CAP - 1)
    @example(FILE_CAP)
    @example(FILE_CAP + 1)
    @SETTINGS
    def test_storage_quota_uses_independent_file_count_accounting(self, used_count):
        self.reset_store()
        for index in range(used_count):
            self.seed(index + 1, 1)
        allowed = self.upload_allowed(1, used_count, used_count)
        if allowed:
            self.upload(payload(1))
            self.assertEqual(self.usage()[1], used_count + 1)
        else:
            with self.assertRaises(InvalidOperation):
                self.upload(payload(1))
            self.assertEqual(self.usage()[1], used_count)

    @given(age=st.integers(min_value=86398, max_value=86402))
    @example(86399)
    @example(86400)
    @example(86401)
    @SETTINGS
    def test_cleanup_frees_quota_only_after_an_abandoned_staged_file_is_older_than_a_day(self, age):
        self.reset_store()
        now = 1_800_000_000
        self.seed(1, STORAGE_LIMIT, created=now - age)
        expired = (now - age) < now - 86400
        with patch('bot_web.attachments.time.time', return_value=now):
            if expired:
                row = self.upload(payload(1))
                self.assertEqual(row['size'], 1)
                self.assertEqual(self.usage(), (1, 1))
            else:
                with self.assertRaises(InvalidOperation):
                    self.upload(payload(1))
                self.assertEqual(self.usage(), (STORAGE_LIMIT, 1))

    def test_removing_a_staged_file_returns_its_bytes_and_count_to_the_quota(self):
        self.seed(1, STORAGE_LIMIT - 4)
        row = self.upload(payload(4))
        self.assertEqual(self.usage(), (STORAGE_LIMIT, 2))
        with self.assertRaises(InvalidOperation):
            self.upload(payload(1))
        run(self.store.invoke(self.ops, 'owner', 'files.remove', {
            'session_id': 'live-alpha',
            'id': row['id'],
        }))
        again = self.upload(payload(4))
        self.assertEqual(again['size'], 4)
        self.assertEqual(self.usage()[0], STORAGE_LIMIT)
