# playwright-performance-reporter

[![version](https://img.shields.io/npm/v/playwright-performance-reporter.svg?style=flat-square)](https://www.npmjs.com/package/playwright-performance-reporter)

> A Playwright reporter that collects performance metrics from the browser dev tools (Chrome DevTools Protocol) while your tests run, and writes them as JSON, interactive HTML charts and run-over-run regression reports.

- **No test instrumentation.** Metrics are collected per `test()` and per `test.step()`.
- **Built-in observers.** JS heap, CDP performance counters, CPU profiles, Web Vitals, navigation timing, long tasks, long animation frames, User Timing, network activity with HAR export, Chrome traces, heap snapshots and memory leak detection.
- **Budgets, sampling and presenters.** Fail the run on a threshold, poll metrics during long steps, and write streamed JSON, aggregated JSON, Chart.js HTML reports or a comparison against previous runs.

The full documentation (observers, presenters, output format, multiple workers, fixture mode, extending, FAQ) is in the [repository README](https://github.com/ntrotner/test-metrics#playwright-performance-reporter).

## Install

```bash
npm install --save-dev playwright-performance-reporter
```

Requirements:

- Node.js `>= 22`
- `@playwright/test` 1.50 or later (1.x)
- Chromium. Other browsers run, but no metrics are collected for them.

The package is ESM-only (`"type": "module"`).

## Usage in `playwright.config.ts`

Register the reporter with its options as the second element of the reporter tuple. Three parts are required:

1. `workers: 1` and `fullyParallel: false`, as all browsers would share one debugging port. Multiple workers are described under [Multiple workers](https://github.com/ntrotner/test-metrics#multiple-workers).
2. A project whose `use` comes from a `devices[...]` preset, which sets the `defaultBrowserType` the reporter detects the browser by.
3. `--remote-debugging-port=<port>` in `launchOptions.args`, the port the reporter connects to.

```ts
// playwright.config.ts
import {defineConfig, devices} from '@playwright/test';
import {nativeChromiumObservers, nativePresenters, type Options} from 'playwright-performance-reporter';

const performanceReporterOptions: Options = {
  deleteOnFailure: false,
  presenters: [
    new nativePresenters.jsonChunkPresenter({outputDir: './', outputFile: 'performance.json'}),
    new nativePresenters.chartPresenter({outputDir: './', outputFile: 'performance.html'}),
  ],
  browsers: {
    chromium: {
      onTestStep: {
        metrics: [new nativeChromiumObservers.allPerformanceMetrics()],
      },
      sampling: {
        metrics: [{samplingTimeoutInMilliseconds: 1000, metric: new nativeChromiumObservers.usedJsHeapSize()}],
      },
    },
  },
};

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  reporter: [
    ['list'],
    ['playwright-performance-reporter', performanceReporterOptions],
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: {
          args: ['--remote-debugging-port=9222'],
        },
      },
    },
  ],
});
```

Step metrics are recorded for `test.step()` blocks. Run `npx playwright test` to get `performance.json` and `performance.html` in the working directory.

## Options

The options are typed as `Options`, exported by the package.

| Field             | Type                | Required | Default                                                          | Description                                                                                                                                                                                 |
|-------------------|---------------------|----------|------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `browsers`        | `BrowserOptions`    | yes      | none                                                             | Observers per browser and hook. See below.                                                                                                                                                  |
| `deleteOnFailure` | `boolean`           | yes      | none                                                             | If the Playwright run status is not `passed`, call `delete()` on every presenter. This removes the generated files.                                                                         |
| `presenters`      | `PresenterWriter[]` | no       | one `jsonChunkPresenter` writing `./performance-report-<epochMs>.json` | Output writers. Every chunk is sent to every presenter.                                                                                                                                     |
| `budgets`         | `BudgetOptions`     | no       | none (purely passive)                                            | Performance budgets checked against the final (`onStop`) metrics. A violation fails the run by default. See [Budgets](https://github.com/ntrotner/test-metrics#budgets).                                                           |
| `maxListeners`    | `number`            | no       | Node default (`10`)                                              | Sets `EventEmitter.setMaxListeners()` globally. Raise it if many presenters cause a `MaxListenersExceededWarning`. `0` removes the limit.                                                  |
| `debuggingPort`   | `{perWorker: boolean; base?: number}` | no | one port from `launchOptions.args` | With `perWorker: true`, each test is measured on port `base + parallelIndex` of its worker. `base` defaults to the port in `launchOptions.args`, or `9222`. See [Multiple workers](https://github.com/ntrotner/test-metrics#multiple-workers). |
| `mode`            | `'port' \| 'fixture'` | no | `'port'` | `fixture`: tests are measured inside their worker by `withPerformance` of `playwright-performance-reporter/worker`, and the reporter only writes the attached measurements. See [Fixture mode](https://github.com/ntrotner/test-metrics#fixture-mode). |
| `steps`           | `{categories?: StepCategory[]; titlePattern?: string; nested?: boolean}` | no | every `test.step()` | Steps measured by `onTestStep` and sampling. See [Measuring without `test.step()`](https://github.com/ntrotner/test-metrics#measuring-without-teststep). |
| `metadata`        | `Record<string, string> \| () => Record<string, string>` | no | detected | Information about the run, written to the `metadata` field of every test entry. Merged over the detected values: `ci`, `commit`, `branch`, `ciRunId`, `ciRunUrl` (GitHub Actions, GitLab CI, else git), `platform`, `cpu`, `memory`, `node`. |
| `scoring`         | `{device?: 'mobile' \| 'desktop'} \| false` | no | `{device: 'desktop'}` | Lighthouse-like `performanceScore` of every page at the stop of a test or step. See [Performance score](https://github.com/ntrotner/test-metrics#performance-score). |

`defaultOptions` is exported as a ready-made starting point (`allPerformanceMetrics` on `onTest`, `usedJsHeapSize` sampled every 1000 ms). Pass it yourself: `['playwright-performance-reporter', defaultOptions]`.

### `browsers`

```ts
type BrowserOptions = {
  [browser in 'chromium' | 'firefox' | 'webkit']?: {
    onTest?: {metrics: MetricObserver[]};       // measured at test begin and end
    onTestStep?: {metrics: MetricObserver[]};   // measured at test.step() begin and end
    sampling?: {
      metrics: Array<{
        samplingTimeoutInMilliseconds: number;  // interval of setInterval()
        metric: MetricObserver;
      }>;
    };
    conditions?: ThrottlingOptions;             // CPU and network throttling, chromium only
  };
};
```

| Key          | When observers run                                                                    | Written to                                                                    |
|--------------|---------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|
| `onTest`     | `onStart` at test begin, `onStop` at test end                                         | `startMetrics` / `stopMetrics` of the `TEST_CASE_PARENT` entry                |
| `onTestStep` | `onStart` at `test.step()` begin, `onStop` at its end. Only steps of category `test.step`, unless [`steps`](https://github.com/ntrotner/test-metrics#measuring-without-teststep) selects others. | `startMetrics` / `stopMetrics` of the step entry                              |
| `sampling`   | `onSampling` every `samplingTimeoutInMilliseconds`, while a test or step is running   | `samplingMetrics` of the step (or test) that is active at that moment         |

Only `chromium` collects data today. The observers (`nativeChromiumObservers`), presenters (`nativePresenters`) and their options are listed in the [repository README](https://github.com/ntrotner/test-metrics#chromium-observers).

## License

[MIT](LICENSE)
