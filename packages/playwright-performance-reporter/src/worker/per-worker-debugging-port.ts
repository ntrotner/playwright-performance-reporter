import type {
  Fixtures,
  PlaywrightWorkerOptions,
} from '@playwright/test';
import {
  defaultDebuggingPort,
} from '@test-metrics/core';

/**
 * Extension without own test or worker values.
 * Not a `Record`, whose index signature would accept unknown fixtures in the tests.
 */
// eslint-disable-next-line @typescript-eslint/no-restricted-types -- adds no keys, unlike `Record<string, unknown>`
type NoExtension = object;

/**
 * Options for the per worker debugging port
 */
export type PerWorkerDebuggingPortOptions = {
  /**
   * Port of the worker with parallel index 0. Worker `n` uses `base + n`. Defaults to 9222.
   */
  base?: number;
};

/**
 * Launch options that start the browser of every worker with its own remote debugging port,
 * so the reporter can measure multiple workers in parallel.
 * Use together with the reporter option `debuggingPort: {perWorker: true}`.
 *
 * @example
 * import {test as base} from '@playwright/test';
 * import {perWorkerDebuggingPort} from 'playwright-performance-reporter/worker';
 *
 * export const test = base.extend(perWorkerDebuggingPort());
 *
 * @param options first port
 */
export function perWorkerDebuggingPort(options: PerWorkerDebuggingPortOptions = {}): Fixtures<NoExtension, NoExtension, NoExtension, PlaywrightWorkerOptions> {
  const base = options.base ?? defaultDebuggingPort;

  return {
    launchOptions: [async ({launchOptions}, use, workerInfo) => {
      const args = (launchOptions.args ?? []).filter(argument => !argument.startsWith('--remote-debugging-port'));
      await use({...launchOptions, args: [...args, `--remote-debugging-port=${base + workerInfo.parallelIndex}`]});
    }, {scope: 'worker'}],
  };
}
