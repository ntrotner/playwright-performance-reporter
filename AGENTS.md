# AGENTS.md

This is **test-metrics** ([github.com/ntrotner/test-metrics](https://github.com/ntrotner/test-metrics)), a pnpm workspace (`pnpm-workspace.yaml`: `packages/*` and `example`, one root `pnpm-lock.yaml`, tasks run through Turborepo's `turbo.json`) that publishes one package: **playwright-performance-reporter**, a Playwright reporter that measures performance metrics via the Chrome DevTools Protocol (CDP) while tests run, e.g. JS heap, Web Vitals, long tasks, network activity and CPU profiles, and writes them as JSON, Markdown and HTML reports. The other packages are private and inlined into its build.

[`README.md`](README.md) is the documentation for users and contributors; the npm page of the reporter is the shorter [`packages/playwright-performance-reporter/README.md`](packages/playwright-performance-reporter/README.md), which links to it:

- **Packages**: what each package of the workspace does.
- **playwright-performance-reporter**: the user documentation (install, configuration, observers, presenters, output format, extending, limitations, FAQ).
- **Development**: repository layout, commands, conventions and the release.

## Packages

- **`packages/core/`** (`@test-metrics/core`): Shared types (`src/types/`) and helpers (`src/helpers/{performance,network,platform}/`). Imports neither Playwright nor the DevTools protocol.
- **`packages/metrics-engine/`** (`@test-metrics/metrics-engine`): Browser clients, metric observers and plugins (`src/browsers/`), the metrics engine (`src/engines/metrics-engine.ts`), its types and constants (`src/types/`: `Options` in `options.interfaces.ts`, `defaultOptions` in `options.consts.ts`).
- **`packages/presenters/`** (`@test-metrics/presenters`): Presenters that write the collected metrics (JSON, Markdown, HTML charts, comparison), one folder each (`src/chart/chart.ts`, `src/comparison/comparison.ts`, ...).
- **`packages/playwright-performance-reporter/`**: The published package: the Playwright reporter (`src/reporter/playwright-reporter.ts`), its helpers (`src/helpers/platform/`), the in-worker measurement (`src/collector/`), the worker entry point (`src/worker/`, `playwright-performance-reporter/worker`; `./fixture` is a deprecated alias of it) and the public exports (`src/index.ts`). `pnpm run build` bundles it with tsdown into `lib/` (`index`, `worker/` and the shared `chunks/`, without hashes), inlining the private packages. Its own `README.md` (the npm page: install, `playwright.config.ts` usage, options, links to the root README) and a `LICENSE` copy are committed next to `package.json` and published with `lib/`.

`metrics-engine` and `presenters` depend on `core`, the reporter on all three. Only the reporter imports Playwright; `metrics-engine` imports `presenters` in specs only.

Other folders:

- **`scripts/`**: Plain Node scripts: `check-version.mjs` of the manual release and `e2e.mjs`, the e2e suite. `scripts/tsconfig.json` (`allowJs`) only gives xo's type-aware rules a TypeScript program for them; `pnpm run typecheck` does not check them.
- **`example/`**: Runnable Playwright projects that use the built reporter, see [below](#the-example-simulation).
- **`docs/images/`**: Screenshots of the README.
- **`.github/workflows/`**: `pr.yml` (Node 22.x and 24.x: pnpm install from the frozen lockfile, build, lint with oxlint and xo in check mode, a non-blocking pilot of oxlint's type-aware rules, typecheck, unit tests with coverage), `e2e.yml` (the e2e matrix on pull requests, pushes to `main` and weekly; its status is the Playwright badge of the README), `release.yml` (manual release), `audit.yml` (weekly `pnpm audit --prod --audit-level=high`, fails on high or critical), `codeql-analysis.yml` (weekly and on pull requests). `.github/dependabot.yml` opens weekly grouped updates for npm and GitHub Actions.
- **`package.json`**: The private root of the workspace with the tooling (pnpm via `packageManager`, `pnpm.overrides`, Turborepo, Vitest, oxlint, xo, TypeScript, husky). Its `build`, `lint`, `typecheck`, `test:unit` and `test:e2e` scripts call `turbo run`; the `*:root` scripts hold the commands, `turbo.json` their cache inputs.

## Code conventions

- Specs sit next to the file they test (`foo.ts` / `foo.spec.ts`) and run on Vitest; they import `describe`, `it`, `expect`, `vi`, ... from `vitest` (no globals).
- Shared test doubles are `*.fixture.ts`, next to the file they fake and re-exported by the package's `src/fixtures.ts` (`@test-metrics/<package>/fixtures`, source condition only). Fixtures only serve specs, so the build never contains one and production code is never named after one.
- Specs don't assert types (`as`): a partial fake, an asymmetric matcher or an invalid value is typed with `fake<T>()` of `@test-metrics/core/fixtures`, the only assertion, which `.oxlintrc.json` allows in `*.fixture.ts`. Production code narrows with type guards instead. oxlint's type-aware pilot reports both, and an inline `oxlint-disable` of a type-aware rule fails the plain oxlint run as unused.
- Every helper has its own folder `src/helpers/<group>/<helper>/` (`<helper>.ts`, its spec, an `index.ts` that never exports a fixture), grouped into `performance`, `network` and `platform`.
- Types and constants live in descriptive `<topic>.interfaces.ts` / `<topic>.consts.ts` files, never in `types.ts`, `constants.ts` or `options.ts`.
- Packages import each other by name, never by a relative path. Inside the repository the names resolve to the sources through the `@test-metrics/source` export condition.
- Relative imports in TypeScript have no extension, and a folder is imported by its path, not by `/index` (`from './helpers'`, `from '.'`). tsdown, Vitest and `moduleResolution: bundler` resolve them. xo rejects a `.js`/`.ts` ending and a `/index` segment. The `scripts/*.mjs` run on Node and keep their `.mjs` endings.
- New observers and presenters need an entry in their `index.ts` map, a spec, and a row in the tables of the README.
- Commits follow Conventional Commits, scoped by package or area, e.g. `feat(observers): ...`, `refactor(metrics-engine): ...`.

## Commands

Run them from the repository root with pnpm; the full table is in the README under Development. Turbo replays unchanged tasks from its local cache (`.turbo/`).

- `pnpm run build`: bundle the reporter into `packages/playwright-performance-reporter/lib/`.
- `pnpm run typecheck`, `pnpm run lint` (oxlint, then xo, which applies fixes), `pnpm run test:unit`.
- Linting is split: oxlint (`.oxlintrc.json`) owns the `correctness` (error) and `suspicious` (warn) rules, xo (`xo.config.ts`) the style and type-aware `@typescript-eslint` rules; `eslint-plugin-oxlint` turns the oxlint-owned rules off in xo. A rule oxlint owns is disabled inline with `// oxlint-disable-next-line <plugin>/<rule> -- reason`; oxlint ignores `eslint-disable` comments and fails on an unused `oxlint-disable` directive. The pre-commit hook runs oxlint only.
- `pnpm run test:e2e` / `pnpm run test:matrix`: the e2e suite, see below.

## The example simulation

`example/` shows how the reporter integrates with a Playwright project, and it is the best way to see how the options in a config affect the output.

- **`example/playwright.config.ts`**: The main config. It registers the reporter with five presenters (JSON chunk, JSON aggregate, chart, comparison, Markdown summary), a budget, observers for `onTest`, `onTestStep` and sampling, and launches Chromium with `--remote-debugging-port=9222`, which the port mode needs for CDP.
- **`example/playwright.multi-worker.config.ts`**: Parallel workers, each on its own debugging port (`tests-multi-worker/`).
- **`example/playwright.fixture-mode.config.ts`**: `mode: 'fixture'`, measured inside the workers (`tests-fixture-mode/`, options in `performance-options.fixture-mode.ts`).
- **`example/tests/example.spec.ts`**: The test suite of the main config, with metrics per `test.step()`.

Run it after `pnpm install` at the repository root:

```bash
cd example
pnpm run test         # or test:multi-worker, test:fixture-mode
```

The example is a member of the workspace and depends on the reporter via `workspace:*`. The script builds the reporter (`packages/playwright-performance-reporter/lib/`) and runs `playwright test`. The main config writes into `example/`:

- `example-json-writer.json`: The raw chunks (`jsonChunkPresenter`).
- `example-json-aggregate.json`: The same data merged into one object per test case and step.
- `example-chart-presenter.html`: The HTML charts.
- `example-comparison.json` / `example-comparison.html`: The latest run compared against the previous runs in `performance-history/`. Run the example at least twice to get a baseline, and four times to separate noise from real changes.
- `example-summary.md`: The Markdown summary with the verdicts of the comparison.
- `traces/`: The Chrome traces of `traceCapture`.

The same projects are the e2e suite: `node scripts/e2e.mjs [--playwright-version=<version>|latest] [--with-deps]` packs the reporter, installs the tarball and that Playwright version into `example/.e2e/playwright-<version>/`, runs the three configs and fails on a failing test or a report file a config declares but does not write. `pnpm run test:e2e` runs it once against the reporter's installed Playwright, `pnpm run test:matrix` against 1.50.0, 1.58.2 and the latest 1.x, like the `e2e` workflow.

## Keeping the documentation in sync

- A change to the public API, options, observers, presenters or output format updates the **playwright-performance-reporter** section of the README; a change to install, requirements, `playwright.config.ts` usage or `Options` updates the package README as well.
- A change to the packages, layout, commands or release updates the README sections **Packages** and **Development** and this file.
- A change to the Playwright versions of the matrix in `e2e.yml` updates the label of the Playwright badge and the requirements in the README.
- A change to the Node versions of the workflows or `engines` updates the requirements in both READMEs.
- `example/` stays runnable with the documented options; a new presenter or mode gets a place in a config there.
