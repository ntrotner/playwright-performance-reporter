import {
  type SupportedBrowsers,
  type HookOrder,
  type TargetMetric,
} from '@test-metrics/core';
import {
  type BrowserMetricObserver,
} from '../types/observers.interfaces';

export type BrowserClient = {
  /**
   * Create connection to browser
   */
  connect(): Promise<void>;

  /**
   * Call client api and retrieve metric
   *
   * @param metric identifier observer
   * @param hookOrder which hook to run
   */
  getMetric(metric: BrowserMetricObserver, hookOrder: HookOrder): Promise<TargetMetric[]>;

  /**
   * Cleans up client connection
   */
  destroy(): void;

  /**
   * Get registered browser client name
   */
  getBrowserName(): SupportedBrowsers;
};
