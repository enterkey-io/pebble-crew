import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readChatLink, useLaunchChatLink } from './use-message-alerts';

afterEach(() => vi.unstubAllGlobals());

function Launch() {
  return <p>{useLaunchChatLink()}</p>;
}

describe('chat link', () => {
  it('is still there when React discards the first render and starts again', () => {
    const address = { hash: '#chat=mica', pathname: '/', search: '' };
    vi.stubGlobal('location', address);
    vi.stubGlobal('history', { state: null, replaceState: () => (address.hash = '') });
    // A server render never commits, so it stands in for the render React throws away.
    renderToString(<Launch />);
    expect(renderToString(<Launch />)).toBe('<p>mica</p>');
  });

  it('ignores an address that does not name a pebble', () => {
    expect(
      ['', '#chat=', '#chat=%', '#chat=a/b', '#other'].map((hash) => readChatLink({ hash })),
    ).toEqual(['', '', '', '', '']);
  });
});
