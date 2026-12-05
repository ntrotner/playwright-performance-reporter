import {
  type BudgetOptions,
  type BudgetViolation,
  type MeasurePlugin,
  type OnSamplingMeasure,
  type OnStartMeasure,
  type OnStopMeasure,
  type ResultAccumulator,
  type ThrottlingOptions,
  type StepCategory,
} from './index.js';

/**
 * Supported hooks to run measurements on
 */
export const hooks = ['onTest', 'onTestStep'] as const;
export type Hooks = typeof hooks[number];

export const hookOrder = ['onStart', 'onSampling', 'onStop'] as const;
export type HookOrder = typeof hookOrder[number];

/**
 * Common interface to define procedures to observe metrics
 */
export type MetricObserver<T> = {
  name: string;

  /**
   * What the observer needs: `cdp` observers use the Chrome DevTools Protocol, `playwright` observers read
   * what the fixture recorded with Playwright, e.g. requests, and only run in the fixture mode. Defaults to `['cdp']`.
   */
  capabilities?: readonly ObserverCapability[];
  plugins: Array<MeasurePlugin<T>>;
  onStart: OnStartMeasure<T>;
  onSampling: OnSamplingMeasure<T>;
  onStop: OnStopMeasure<T>;
};

/**
 * What an observer needs: the Chrome DevTools Protocol, or the recordings of Playwright in the fixture mode
 */
export type ObserverCapability = 'cdp' | 'playwright';

/**
 * Define which metric should regularly be requested
 */
export type MetricSampling<T> = {
  samplingTimeoutInMilliseconds: number;
  metric: MetricObserver<T>;
};

/**
 * Browsers that have been tested to work with performance metric extraction
 */
export const supportedBrowsers = ['chromium', 'webkit', 'firefox'] as const;
export type SupportedBrowsers = typeof supportedBrowsers[number];

export type PresenterWriter = {
  /**
   * Create new entry of an object
   *
   * @param content
   */
  write(content: ResultAccumulator): Promise<boolean>;

  /**
   * Finish json stream
   */
  close(): Promise<boolean>;

  /**
   * Delete created target
   */
  delete(): Promise<boolean>;

  /**
   * Receive the budget violations of the run, before `close` is called. Only called if budgets are configured.
   *
   * @param violations violations of all budget rules, empty if every budget is met
   */
  onBudgetViolations?(violations: BudgetViolation[]): Promise<void>;
};

/**
 * Connect to a separate browser per worker, e.g. with `perWorkerDebuggingPort` of `playwright-performance-reporter/fixture`
 */
export type DebuggingPortOptions = {
  /**
   * Connect to port `base + parallelIndex` of the worker that runs the test
   */
  perWorker: boolean;

  /**
   * First port. Defaults to the port in the launch options, or 9222.
   */
  base?: number;
};

/**
 * Select the steps to measure
 */
export type StepSelection = {
  /**
   * Step categories to measure, e.g. `pw:api` for Playwright API calls like navigations. Defaults to `['test.step']`.
   * The fixture mode only measures `test.step()`.
   */
  categories?: StepCategory[];

  /**
   * Glob pattern (supports `*` and `?`) matched against the title of the step. Defaults to `'*'`.
   */
  titlePattern?: string;

  /**
   * Also measure selected steps within other selected steps. Defaults to false,
   * e.g. a navigation within a measured `test.step()` is not measured on its own.
   * `test.step()` blocks are always measured, also nested ones.
   */
  nested?: boolean;
};

/**
 * Information about a run, e.g. `{commit: 'abc123', branch: 'main'}`
 */
export type RunMetadata = Record<string, string>;
