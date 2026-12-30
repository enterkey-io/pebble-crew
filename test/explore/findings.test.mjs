import { expect, it } from 'vitest';
import { findingsOf } from '../../scripts/explore/findings.mjs';

const output = `
00:01.000 Clicking <button> (content: "Chat")
00:02.000 Going back
noBrokenText was violated:

as of 00:00.000, it should always hold,
however at 00:02.100 it did not

00:03.000 Waiting
noBrokenText was violated:

again
dialogsFit was violated:

a button sticks out
Test finished
Inspect the trace
`;

it('tells how each rule first broke, with the steps before it', () => {
  expect(findingsOf({ code: 2, output })).toEqual([
    'noBrokenText: as of 00:00.000, it should always hold, however at 00:02.100 it did not After: Clicking <button> (content: "Chat"); Going back',
    'dialogsFit: a button sticks out After: Clicking <button> (content: "Chat"); Going back; Waiting',
  ]);
});

it('tells why a run stopped when no rule broke, and nothing about a clean one', () => {
  expect(findingsOf({ code: 1, output: 'No browser found' })).toEqual([
    'Exploring stopped: No browser found',
  ]);
  expect(findingsOf({ code: 0, output })).toEqual([]);
});
