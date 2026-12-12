import {createRequire} from 'node:module';
import oxlint from 'eslint-plugin-oxlint';
import {type FlatXoConfig, type XoConfigItem} from 'xo';

/**
 * eslint-plugin-import-newlines is CommonJS without types, so it's required and typed as the plugin it is
 */
const importNewlines: NonNullable<XoConfigItem['plugins']>[string] = createRequire(import.meta.url)('eslint-plugin-import-newlines');

export default [
  {
    plugins: {
      'import-newlines': importNewlines,
    },
    rules: {
      // The observer and presenter maps of the public API construct lowercase classes, chrome-remote-interface has CDP.List()
      'new-cap': ['error', {
        newIsCapExceptionPattern: String.raw`^native(?:ChromiumObservers|ChromiumPlugins|Presenters)\.`,
        capIsNewExceptionPattern: String.raw`^CDP(?:$|\.)`,
      }],
      'import-newlines/enforce': ['error', {items: 0}],
      // The hooks an observer does not need are empty, as are the no-op mocks of the specs
      '@typescript-eslint/no-empty-function': 'off',
      // Observers expose their name as a readonly field, part of the shape of the public observer classes
      '@typescript-eslint/class-literal-property-style': ['error', 'fields'],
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
    // The bundler, vitest and `moduleResolution: bundler` resolve relative imports without an extension and folders through their index.ts.
    // Xo's resolver does not map `.js` to `.ts`, so the endings are matched by name instead of `import-x/extensions`.
    files: ['**/*.ts'],
    rules: {
      'import-x/extensions': 'off',
      // Xo's own paths, plus the relative imports with an extension
      '@typescript-eslint/no-restricted-imports': ['error', {
        paths: ['error', 'domain', 'freelist', 'smalloc', 'punycode', 'sys', 'querystring', 'colors'],
        patterns: [{
          regex: String.raw`^\.{1,2}/.*\.[cm]?[jt]s$`,
          message: 'Import relative files without an extension.',
        }],
      }],
      'import-x/no-useless-path-segments': ['error', {noUselessIndex: true}],
    },
  },
  {
    ignores: ['xo.config.ts'],
  },
  // Last: turns off the rules oxlint owns (correctness and suspicious), so xo keeps the style and type-aware rules
  ...(await oxlint.buildFromConfigFile('./.oxlintrc.json')),
] satisfies FlatXoConfig;
