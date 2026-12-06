import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', '.wrangler', 'node_modules', 'coverage'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['public/sw.js', 'scripts/**/*.mjs'],
    languageOptions: { globals: { ...globals.serviceworker, ...globals.node } },
  },
  {
    // src/domain must stay pure: no I/O, no ambient clock.
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-globals': ['error', 'fetch', 'localStorage', 'sessionStorage', 'document', 'window'],
      'no-restricted-syntax': [
        'error',
        { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: 'Pass "now" in; the domain layer has no ambient clock.' },
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: 'Pass "now" in; the domain layer has no ambient clock.' },
      ],
    },
  },
);
