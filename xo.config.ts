import {FlatXoConfig} from 'xo';
// @ts-ignore - eslint-plugin-import-newlines is not migrated to flat config and exports no types
import importNewlines from 'eslint-plugin-import-newlines';
import oxlint from 'eslint-plugin-oxlint';

export default [
  {
    plugins: {
      'import-newlines': importNewlines,
    },
    rules: {
      'new-cap': 'off',
      'no-async-promise-executor': 'off',
      'import-newlines/enforce': ['error', {items: 0}],
      'unicorn/prefer-logical-operator-over-ternary': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/class-literal-property-style': 'off',
      '@typescript-eslint/no-extraneous-class': 'off',
      // Packages import each other by name, never by a relative path into another package
      'import-x/no-relative-packages': 'error',
      // Xo's own options, plus the lowercase directives of oxlint (`// oxlint-disable-next-line ...`)
      'capitalized-comments': ['error', 'always', {
        ignorePattern: 'pragma|ignore|prettier-ignore|webpack\\w+:|c8|type-coverage:|oxlint-',
        ignoreInlineComments: true,
        ignoreConsecutiveComments: true,
      }],
    },
    space: true
  },
  {
    ignores: ['xo.config.ts'],
  },
  // Last: turns off the rules oxlint owns (correctness and suspicious), so xo keeps the style and type-aware rules
  ...(await oxlint.buildFromConfigFile('./.oxlintrc.json')),
] satisfies FlatXoConfig;
