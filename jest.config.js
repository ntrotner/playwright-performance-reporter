export default {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testEnvironmentOptions: {
    // Resolve the workspace packages to their source, next to the default conditions of the node environment
    customExportConditions: ['@test-metrics/source', 'node', 'node-addons'],
  },
  testMatch: ['<rootDir>/packages/*/src/**/*.spec.ts'],
  // The Playwright specs of the example are no unit tests
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/example/'],
  collectCoverageFrom: [
    '<rootDir>/packages/*/src/**/*.ts',
    '!<rootDir>/packages/*/src/**/*.spec.ts',
    '!<rootDir>/packages/*/src/**/*.fixture.ts',
    '!<rootDir>/packages/*/src/types/**/*.ts',
  ],
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        useESM: true,
      }
    ]
  },
};
