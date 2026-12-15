import base64
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from test_security import Native
from bot_web.attachments import GeneratedMedia, image_type, media_type
from bot_web.attachments_native import references, normalize_reference, reference_key, output_path, read_output, CHUNK_BYTES
from bot_web.operations import BotOperations, InvalidOperation


class MediaPathTests(unittest.TestCase):
    def test_shared_strict_reference_corpus(self):
        corpus = json.loads((Path(__file__).parents[1] / 'fixtures/media-references.json').read_text())
        for row in corpus['valid']:
            self.assertEqual(normalize_reference(row['source']), row['normalized'])
            self.assertEqual(reference_key(row['source']), hashlib.sha256(row['normalized'].encode()).hexdigest())
        for value in corpus['invalid']:
            with self.assertRaises((ValueError, UnicodeError)):
                normalize_reference(value)

    def test_structured_links_and_media_never_parse_code_as_file_authority(self):
        text = '''![Chart](</home/cache/generated/chart one.png>)

[Document][report]

[report]: /home/cache/documents/report.pdf

MEDIA:"/home/cache/generated/second photo.png"

`MEDIA:/private/inline.txt`

```markdown
![Code example](/private/fenced.png)
MEDIA:/private/fenced.txt
```
'''
        self.assertEqual(references(text), ['/home/cache/generated/chart%20one.png', '/home/cache/documents/report.pdf', '/home/cache/generated/second photo.png'])
        self.assertEqual(references('**Here is the file**\nMEDIA:/home/cache/generated/report.pdf'), ['/home/cache/generated/report.pdf'])
        self.assertEqual(references('**Example:** MEDIA:/private/not-a-standalone-line.txt'), [])
        self.assertEqual(references('![Image](file:///home/cache/generated/a.png)\n\n[File](file:///home/cache/generated/b.csv)'),
            ['file:///home/cache/generated/a.png', 'file:///home/cache/generated/b.csv'])

    def test_root_scope_symlinks_hardlinks_and_changes(self):
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory) / '.hermes'
            folder = home / 'cache/generated'
            folder.mkdir(parents=True)
            path = folder / 'report.csv'
            path.write_bytes(b'x' * (CHUNK_BYTES + 20))
            relative = output_path(home, str(path))
            first = read_output(home, relative, 0, '', 'saved-row')
            self.assertEqual(len(base64.b64decode(first['data'])), CHUNK_BYTES)
            self.assertEqual(len(base64.b64decode(read_output(home, relative, CHUNK_BYTES, first['revision'], 'saved-row')['data'])), 20)
            for value in [str(home / 'config.yaml'), str(home / 'profiles/other/cache/generated/file.txt'), str(folder / '../documents/report.pdf'), str(folder / '.env'), str(folder / 'auth.json'), 'https://remote.test/a.png', 'file://remote/path', '/tmp/file.txt']:
                with self.assertRaises(ValueError):
                    output_path(home, value)
            with self.assertRaises(ValueError):
                read_output(home, relative, 0, first['revision'], 'changed-row')
            path.write_bytes(b'changed')
            with self.assertRaises(ValueError):
                read_output(home, relative, CHUNK_BYTES, first['revision'], 'saved-row')
            link = folder / 'link.csv'
            link.symlink_to(path)
            with self.assertRaises(OSError):
                read_output(home, output_path(home, str(link)), 0, '', 'saved-row')
            hard = folder / 'hard.csv'
            hard.hardlink_to(path)
            with self.assertRaises(ValueError):
                read_output(home, relative, 0, '', 'saved-row')
            nested = folder / 'nested'
            nested.symlink_to(folder, target_is_directory=True)
            with self.assertRaises(OSError):
                read_output(home, output_path(home, str(nested / 'report.csv')), 0, '', 'saved-row')

    def test_media_job_results_are_shared_but_their_metadata_is_not(self):
        # The photo and animation skills print MEDIA: <home>/media/<kind>/<job>/<result>.
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory) / '.hermes'
            photo = home / 'media/photo-jobs/mel-selfie-1/image.jpg'
            video = home / 'media/animation-jobs/mel-wave-1/video.mp4'
            for path in (photo, video):
                path.parent.mkdir(parents=True)
                path.write_bytes(b'result')
                (path.parent / 'request.json').write_text('{}')
                self.assertEqual(base64.b64decode(read_output(home, output_path(home, str(path)), 0, '', 'saved-row')['data']), b'result')
            for value in [photo.parent / 'request.json', photo.parent / 'result.json', home / 'media/photo-jobs/image.jpg',
                          home / 'media/photo-jobs/a/b/image.jpg', home / 'media/other-jobs/a/image.jpg',
                          home / 'media/photo-jobs/a/video.mp4', home / 'media/animation-jobs/a/image.jpg']:
                with self.assertRaises(ValueError):
                    output_path(home, str(value))

    def test_only_verified_raster_images_receive_inline_types(self):
        from PIL import Image
        data = io.BytesIO()
        Image.new('RGB', (8, 8), 'green').save(data, 'PNG')
        self.assertEqual(image_type(data.getvalue()), 'image/png')
        for content in [b'<svg onload="alert(1)"></svg>', b'<html>test</html>', b'\x89PNG\r\n\x1a\ninvalid']:
            self.assertEqual(image_type(content), 'application/octet-stream')

    def test_mp4_container_is_playable_but_unknown_content_stays_download_only(self):
        clip = (Path(__file__).parents[1] / 'fixtures/sample-video.mp4').read_bytes()
        self.assertEqual(media_type(clip), 'video/mp4')
        for content in [b'<html>video.mp4</html>', b'\x00\x00\x00\x18ftypxxxx' + b'\0' * 12,
                        b'\xff\xff\xff\xffftypisom' + b'\0' * 12]:
            self.assertEqual(media_type(content), 'application/octet-stream')


class MediaNative(Native):
    data = b'column,value\n' * 110000
    changed = False

    async def call(self, method, params):
        if method == 'bot_web.media':
            offset = params['offset']
            return {'size': len(self.data), 'name': 'report.csv', 'revision': ('b' if offset and self.changed else 'a') * 64,
                    'data': base64.b64encode(self.data[offset:offset + CHUNK_BYTES]).decode()}
        return await super().call(method, params)


class MediaTransferTests(unittest.IsolatedAsyncioTestCase):
    async def test_chunks_do_not_widen_stdio_or_release_partial_changed_files(self):
        native = MediaNative()
        ops = BotOperations(native)
        await ops.invoke('bot.open', {'profile': 'alpha'})
        media = GeneratedMedia(ops)
        params = {'session_id': 'live-alpha', 'row_id': 4, 'reference': 'c' * 64}
        data, name, mime = await media.read(params)
        self.assertEqual((data, name, mime), (native.data, 'report.csv', 'application/octet-stream'))
        native.changed = True
        with self.assertRaises(InvalidOperation):
            await media.read(params)
        for changes in [{'session_id': 'foreign'}, {'row_id': True}, {'row_id': 0}, {'reference': '/etc/passwd'}]:
            with self.assertRaises(InvalidOperation):
                await media.read({**params, **changes})


class PhotoNative(Native):
    reads = 0

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from PIL import Image
        out = io.BytesIO()
        # A wide 3000x2000 photo with an EXIF rotation, as phones save them.
        image = Image.new('RGB', (3000, 2000), (200, 120, 90))
        exif = image.getexif()
        exif[0x0112] = 6
        image.save(out, 'JPEG', quality=95, exif=exif)
        self.data = out.getvalue()

    async def call(self, method, params):
        if method == 'bot_web.media':
            if params['offset'] == 0:
                self.reads += 1
            offset = params['offset']
            return {'size': len(self.data), 'name': 'beach.jpg', 'revision': 'a' * 64,
                    'data': base64.b64encode(self.data[offset:offset + CHUNK_BYTES]).decode()}
        return await super().call(method, params)


class PhotoSizeTests(unittest.IsolatedAsyncioTestCase):
    async def test_chat_and_thumbnail_sizes_come_from_one_read_of_the_original(self):
        from PIL import Image
        native = PhotoNative()
        ops = BotOperations(native)
        await ops.invoke('bot.open', {'profile': 'alpha'})
        media = GeneratedMedia(ops)
        params = {'session_id': 'live-alpha', 'row_id': 4, 'reference': 'c' * 64}
        sizes = {}
        for variant, limit in [('thumb', 360), ('preview', 1280)]:
            data, name, mime = await media.read({**params, 'variant': variant})
            self.assertEqual((name, mime), ('beach.jpg', 'image/jpeg'))
            with Image.open(io.BytesIO(data)) as image:
                # The rotation is applied, so the stored landscape shows as portrait.
                self.assertEqual(max(image.size), limit)
                self.assertGreater(image.height, image.width)
            sizes[variant] = len(data)
        self.assertLess(sizes['thumb'], sizes['preview'])
        self.assertLess(sizes['preview'], len(native.data))
        original, _name, _mime = await media.read(params)
        self.assertEqual(original, native.data)
        self.assertEqual(native.reads, 1)
        with self.assertRaises(InvalidOperation):
            await media.read({**params, 'variant': 'huge'})

    async def test_files_that_are_not_photos_come_back_whole(self):
        native = MediaNative()
        ops = BotOperations(native)
        await ops.invoke('bot.open', {'profile': 'alpha'})
        media = GeneratedMedia(ops)
        data, _name, mime = await media.read(
            {'session_id': 'live-alpha', 'row_id': 4, 'reference': 'c' * 64, 'variant': 'thumb'})
        self.assertEqual((data, mime), (native.data, 'application/octet-stream'))

    def test_cache_stays_within_its_byte_budget(self):
        from bot_web.photo_sizes import PhotoCache
        cache = PhotoCache(budget=1000)
        for number in range(5):
            cache.put(number, (b'x' * 400, 'n', 'image/jpeg'))
        self.assertLessEqual(cache.used, 1000)
        self.assertIsNone(cache.get(0))
        self.assertIsNotNone(cache.get(4))
