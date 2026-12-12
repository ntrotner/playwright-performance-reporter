import {
  defineConfig,
} from 'vitest/config';

export default defineConfig({
  ssr: {
    resolve: {
      // Resolve the workspace packages to their source, next to the default condition of Node.
      // The specs run in Vite's server environment, which ignores the top-level resolve.conditions.
      conditions: ['@test-metrics/source', 'node'],
    },
  },
  test: {
    // The Playwright specs of the example are no unit tests
    include: ['packages/*/src/**/*.spec.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.ts'],
      exclude: ['packages/*/src/**/*.spec.ts', 'packages/*/src/**/*.fixture.ts', 'packages/*/src/types/**/*.ts'],
      // Json and lcov for codecov, text for the terminal
      reporter: ['text', 'json', 'lcov', 'clover'],
    },
  },
});
