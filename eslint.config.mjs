import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { everyTestRuns } from './scripts/lint/every-test-runs.mjs';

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
    files: ['test/**/*', '**/*.test.*'],
    plugins: { tests: { rules: { 'every-test-runs': everyTestRuns } } },
    rules: { 'tests/every-test-runs': 'error' },
  },
);
