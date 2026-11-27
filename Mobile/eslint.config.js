// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Resolve the "@/..." alias from jsconfig.json (this is a JavaScript project, no tsconfig).
    settings: {
      'import/resolver': {
        typescript: { project: './jsconfig.json' },
      },
    },
  },
  {
    // Jest tests and their setup: Jest globals, and mocked modules expose test-only helpers.
    files: ['**/*.test.{js,jsx}', 'jest.setup.js', 'src/test/**'],
    languageOptions: { globals: { ...globals.jest } },
    rules: { 'import/namespace': 'off' },
  },
]);
