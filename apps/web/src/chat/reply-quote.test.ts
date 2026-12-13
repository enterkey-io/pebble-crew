import { expect, it } from 'vitest';
import { quoteExcerpt, withReplyQuote } from './reply-quote';

it('flattens Markdown and code into a one-line excerpt', () => {
  expect(quoteExcerpt('## Update\n\n- **Revenue** up 4%\n```js\nx()\n```\nDone')).toBe(
    'Update Revenue up 4% x() Done',
  );
});
it('cuts long messages with an ellipsis', () => {
  const excerpt = quoteExcerpt('word '.repeat(60));
  expect(excerpt.length).toBeLessThanOrEqual(140);
  expect(excerpt.endsWith('…')).toBe(true);
});
it('sends the quote as a Markdown quote above the reply', () => {
  expect(withReplyQuote('Good call', { id: '7', excerpt: 'Launch moved to Friday.' })).toBe(
    '> Launch moved to Friday.\n\nGood call',
  );
  expect(withReplyQuote('Hi', undefined)).toBe('Hi');
});
it('quotes the code itself when a message is only a code block', () => {
  expect(quoteExcerpt('```js\nconst ready = true;\n```')).toBe('const ready = true;');
  expect(quoteExcerpt('```\n```')).toBe('Message');
});
