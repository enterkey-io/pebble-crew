import { expect, test, vi } from 'vitest';
import { pebbleChatUrl, shareLink } from './share-link';

const clipboard = () => ({ writeText: vi.fn(async () => undefined) }) as unknown as Clipboard;

test('the share sheet gets the title and link when the device has one', async () => {
  const share = vi.fn(async () => undefined);
  const host = { share, clipboard: clipboard() };
  expect(await shareLink('Mica', 'https://crew.example/#chat=mica', host)).toBe('shared');
  expect(share).toHaveBeenCalledWith({ title: 'Mica', url: 'https://crew.example/#chat=mica' });
  expect(host.clipboard.writeText).not.toHaveBeenCalled();
});

test('a dismissed share sheet copies nothing, and no share sheet copies the link', async () => {
  const dismissed = {
    share: vi.fn(async () => {
      throw new DOMException('Cancelled', 'AbortError');
    }),
    clipboard: clipboard(),
  };
  expect(await shareLink('Mica', 'u', dismissed)).toBe('dismissed');
  expect(dismissed.clipboard.writeText).not.toHaveBeenCalled();
  const desktop = { clipboard: clipboard() } as unknown as Navigator;
  expect(await shareLink('Mica', 'u', desktop)).toBe('copied');
  expect(desktop.clipboard.writeText).toHaveBeenCalledWith('u');
});

test('a pebble link opens its chat', () => {
  expect(pebbleChatUrl('mica', 'https://crew.example')).toBe('https://crew.example/#chat=mica');
});
