// @ts-check
// Jest runs the React Native tests (*.test.tsx). Logic tests (*.test.ts) run under Node's own
// test runner with node:sqlite (npm run test:node), so the two never overlap.
/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/src/**/*.test.tsx'],
};
