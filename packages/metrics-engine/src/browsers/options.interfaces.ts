import {
  type BudgetOptions,
  type DebuggingPortOptions,
  type Hooks,
  type MetricObserver,
  type MetricSampling,
  type PresenterWriter,
  type RunMetadata,
  type StepSelection,
  type SupportedBrowsers,
  type ThrottlingOptions,
} from '@test-metrics/core';
import {
  type BrowserDeveloperToolsClient,
} from './clients.interfaces.js';

/**
 * Options to customize the reporter for a specific browser.
 */
type BrowserOptions = {
  [browser in SupportedBrowsers]?: Partial<Record<Hooks, {
    metrics: Array<MetricObserver<BrowserDeveloperToolsClient[browser]>>;
  }>> & {
    sampling?: {
      metrics: Array<MetricSampling<BrowserDeveloperToolsClient[browser]>>;
    };

    /**
     * Throttling applied to every page before it's measured. Only supported for Chromium.
     */
    conditions?: ThrottlingOptions;
  };
};

/**
 * Customize the reporter with desired browser and (custom) metrics
 */
export type Options = {
  deleteOnFailure: boolean;

  /**
   * Maximum amount of listeners on a single event emitter before Node logs a
   * `MaxListenersExceededWarning`. Raising this silences the warning when many
   * presenters attach `drain` listeners to file streams. `0` disables the limit
   * entirely. Defaults to Node's 10.
   */
  maxListeners?: number;

  /**
   * Remote debugging port of the browsers. By default the port of `--remote-debugging-port`
   * in the launch options is used, which requires a single worker.
   */
  debuggingPort?: DebuggingPortOptions;

  /**
   * - `port` (default): the reporter connects to the browsers via their remote debugging port
   * - `fixture`: the `withPerformance` fixture of `playwright-performance-reporter/fixture` measures every test
   *   inside its worker via Playwright's CDP session, and the reporter only reads the measurements from the
   *   test attachments. Works with any amount of workers and with sharding.
   */
  mode?: 'port' | 'fixture';

  /**
   * Which steps are measured by `onTestStep` and sampling. Defaults to every `test.step()`.
   */
  steps?: StepSelection;

  /**
   * Information about the run, e.g. the commit, written to every test. Merged over the detected
   * metadata of the CI provider, git and the machine. A function is called once when the reporter is created.
   */
  metadata?: RunMetadata | (() => RunMetadata);

  /**
   * Lighthouse-like `performanceScore` (0-100) of every page at the stop of a test or step, computed from
   * Web Vitals and Total Blocking Time. Defaults to the desktop curves. `false` disables it.
   */
  scoring?: {device?: 'mobile' | 'desktop'} | false;

  presenters?: PresenterWriter[];
  browsers: BrowserOptions;

  /**
   * Performance budgets enforced against the final ("onStop") metrics.
   * Omit to keep the reporter passive.
   */
  budgets?: BudgetOptions;
};
