import { Linter } from 'eslint';
import { expect, it } from 'vitest';
import { noChatPointerInVoice } from '../../scripts/lint/no-chat-pointer-in-voice.mjs';

const problems = (code) =>
  new Linter().verify(code, {
    languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
    plugins: { voice: { rules: { pointer: noChatPointerInVoice } } },
    rules: { 'voice/pointer': 'error' },
  });

it.each([
  "setError('The reply is in chat. Voice could not read it.')",
  "setError('Hermes could not finish this turn. Check chat for details.')",
  "answer('That request failed. Say so briefly; details are in the chat.')",
  "answer('Ask the owner to check the chat.')",
  "setError('Your work remains in chat.')",
  'setError(`See the chat, ${name}.`)',
  'const note = <p>The answer is still in your chat.</p>',
])('refuses %s', (code) => {
  expect(problems(code)).toHaveLength(1);
});

it.each([
  "setError('Try again; your text chat is still available.')",
  "setError('Open the Pebble’s Bot Chat before calling')",
  "setError('Its reply will stay in chat.')",
  "setError('It’s in the voice transcript until this call ends.')",
  'const help = <p>It knows your recent chat.</p>',
])('allows %s', (code) => {
  expect(problems(code)).toEqual([]);
});
