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
