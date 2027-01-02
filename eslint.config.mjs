import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { everyTestRuns } from './scripts/lint/every-test-runs.mjs';
import { noChatPointerInVoice } from './scripts/lint/no-chat-pointer-in-voice.mjs';
import { noSourceTextInTests } from './scripts/lint/no-source-text-in-tests.mjs';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      'node_modules/**',
      '**/artifacts/**',
      '**/.wrangler/**',
      '**/worker-configuration.d.ts',
      '.audit/**',
      '.local/**',
      '.superdesign/**',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.mjs'],
    ignores: ['scripts/fixture/disposable-browser.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "Property[key.name='ignoreHTTPSErrors']",
          message: 'Use trusting() from scripts/fixture/disposable-browser.ts.',
        },
      ],
    },
  },
  {
    files: ['apps/web/src/voice/**/*.{ts,tsx}'],
    ignores: ['**/*.test.*'],
    plugins: { voice: { rules: { 'no-chat-pointer': noChatPointerInVoice } } },
    rules: { 'voice/no-chat-pointer': 'error' },
  },
  {
    files: ['test/**/*', '**/*.test.*'],
    plugins: {
      tests: {
        rules: { 'every-test-runs': everyTestRuns, 'no-source-text-in-tests': noSourceTextInTests },
      },
    },
    rules: { 'tests/every-test-runs': 'error', 'tests/no-source-text-in-tests': 'error' },
  },
);
