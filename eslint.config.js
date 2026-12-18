// @ts-check
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const globals = require('globals');

const SQLITE_MESSAGE =
  'SQLite is reached only through src/core/db (the SqlDriver interface), so tests and the app share one data layer.';

module.exports = defineConfig([
  expoConfig,
  {
    ignores: [
      'node_modules/**',
      'android/**',
      'ios/**',
      'build/**',
      '.expo/**',
      'expo-env.d.ts',
      'spikes/**',
      'Illustrations/**',
    ],
  },
  {
    // Config plugins and tool configs run in Node.
    files: ['plugins/**/*.js', '*.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // Blueprint M2a: no SQLite imports outside src/core/db.
    files: ['**/*.ts', '**/*.tsx', '**/*.js'],
    ignores: ['src/core/db/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'expo-sqlite', message: SQLITE_MESSAGE },
            { name: 'node:sqlite', message: SQLITE_MESSAGE },
          ],
          patterns: [{ group: ['expo-sqlite/*'], message: SQLITE_MESSAGE }],
        },
      ],
    },
  },
  {
    // The pack pipeline is Node build tooling that writes pack files; it may use node:sqlite,
    // but never expo-sqlite.
    files: ['content/pipeline/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [{ name: 'expo-sqlite', message: SQLITE_MESSAGE }] },
      ],
    },
  },
]);
