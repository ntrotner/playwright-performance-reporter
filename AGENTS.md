# AGENTS.md

Welcome to **test-metrics** ([github.com/ntrotner/test-metrics](https://github.com/ntrotner/test-metrics)), the repository of the **playwright-performance-reporter** package! This document provides an overview of the project structure, how the library works, and how to run a full simulation.

## Overview

`playwright-performance-reporter` is a Playwright reporter designed to measure and publish performance metrics from browser dev-tools (CDP) during test execution. It allows developers to collect granular performance data such as JS heap size, garbage collection events, and other CDP-based metrics.

## Project Structure

The repository is the `test-metrics` npm workspace (`workspaces: ["packages/*"]`, one root `package-lock.json`). Only `playwright-performance-reporter` is published; the other packages are private and inlined into its build.

- **`packages/core/`** (`@test-metrics/core`): Shared types (`src/types/`) and helpers (`src/helpers/{performance,network,platform}/`). Imports neither Playwright nor the DevTools protocol.
- **`packages/metrics-engine/`** (`@test-metrics/metrics-engine`): Browser clients, metric observers and plugins (`src/browsers/`), the metrics engine (`src/engines/metrics-engine.ts`), its types and constants (`src/types/`: `Options` in `options.interfaces.ts`, `defaultOptions` in `options.consts.ts`).
- **`packages/presenters/`** (`@test-metrics/presenters`): Presenters that write the collected metrics (JSON, Markdown, HTML charts, comparison), one folder each (`src/chart/chart.ts`, `src/comparison/comparison.ts`, ...).
- **`packages/playwright-performance-reporter/`**: The published package: the Playwright reporter (`src/reporter/playwright-reporter.ts`), its helpers (`src/helpers/platform/`), the in-worker measurement (`src/collector/`), the worker entry point (`src/worker/`, `playwright-performance-reporter/worker`; `./fixture` is a deprecated alias of it) and the public exports (`src/index.ts`). `npm run build` bundles it with tsdown into `lib/` (`index`, `worker/` and the shared `chunks/`, without hashes), inlining the private packages. Fixtures only serve specs, so the build never contains one and production code is never named after one.
- **Specs** sit next to the file they test (`foo.ts` / `foo.spec.ts`); shared test doubles are `*.fixture.ts`, next to the file they fake and re-exported by the package's `src/fixtures.ts` (`@test-metrics/<package>/fixtures`, source condition only). Every helper has its own folder `src/helpers/<group>/<helper>/` (`<helper>.ts`, its spec, an `index.ts` that never exports a fixture), grouped into `performance`, `network` and `platform`. Types and constants live in descriptive `<topic>.interfaces.ts` / `<topic>.consts.ts` files, never in `types.ts`, `constants.ts` or `options.ts`. Packages import each other by name, never by a relative path; inside the repository the names resolve to the sources through the `@test-metrics/source` export condition.
- **`scripts/`**: Plain Node scripts: `check-version.mjs` of the manual release and `e2e.mjs`, the e2e suite.
- **`example/`**: A complete, runnable simulation of how the reporter integrates with a Playwright project.
- **`package.json`**: The private root of the workspace with the tooling (Jest, xo, TypeScript, husky).
- **`README.md`**: The main user-facing documentation.

## Core Features & Configuration

- **Metric Observers**: Collectors for specific performance metrics (e.g., `usedJsHeapSize`, `totalJsHeapSize`, `allPerformanceMetrics`).
- **Sampling**: Ability to collect metrics at regular intervals during long-running test steps.
- **Custom Presenters**: Flexible output formats. The library comes with `jsonChunkPresenter`, `jsonAggregatePresenter`, `chartPresenter`, `timelineDataPresenter` and `comparisonPresenter` out of the box.
- **CDP Integration**: Leverages the Chrome DevTools Protocol to gather low-level performance data.

## Running the Simulation (`example/` folder)

The `example` folder is a crucial part of this repository as it provides a real-world scenario of how to use the library.

### Key Components of the Example

- **`example/playwright.config.ts`**: This file demonstrates how to configure the reporter within a Playwright setup. It includes:
  - Registration of the reporter using the `reporter` property.
  - Configuration of multiple presenters (JSON and HTML).
  - Definition of metric observers for different test hooks (`onTest`, `onTestStep`) and periodic sampling.
  - Browser launch options to enable remote debugging (`--remote-debugging-port=9222`), which is required for CDP metrics.

- **`example/tests/example.spec.ts`**: A sample test suite that demonstrates how metrics are collected during actual test steps.

### How to Run the Simulation

To see the reporter in action and verify its integration, you can run the following command from the project root:

```bash
cd example
npm run test
```

**What this command does:**
1. Navigates to the parent directory to install dependencies and build the reporter (`npm install && npm run build`, writing `packages/playwright-performance-reporter/lib/`).
2. Navigates back to the `example` directory.
3. Executes Playwright tests (`playwright test`).

After running the tests, you will find the generated performance reports in the `example/` directory:
- `example-json-writer.json`: The raw performance data in JSON format.
- `example-json-aggregate.json`: The same data merged into one object per test case and step.
- `example-chart-presenter.html`: A visual representation of the performance metrics in an HTML chart.
- `example-comparison.json` / `example-comparison.html`: Comparison of the latest run against previous runs stored in `performance-history/`. Run the example at least twice to get a baseline, and four times to separate noise from real changes.

The same projects are the e2e suite: `node scripts/e2e.mjs [--playwright-version=<version>|latest] [--with-deps]` packs the reporter, installs the tarball and that Playwright version into `example/.e2e/playwright-<version>/` and fails on a failing test or a report file a config declares but does not write. `npm test` runs it once against the installed Playwright, `npm run test:matrix` against 1.50.0, 1.58.2 and the latest 1.x, like the pull request pipeline.

This simulation is the best way to understand how configuration abilities in `playwright.config.ts` affect the output and to verify that the reporter is correctly integrated into a Playwright workflow.
