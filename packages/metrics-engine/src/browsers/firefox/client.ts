import {
  type SupportedBrowsers,
  type TargetMetric,
} from '@test-metrics/core';
import {
  type FirefoxMetricObserver,
} from '../../types/observers.interfaces.js';
import {
  type BrowserClient,
} from '../client.js';

export class FirefoxDevelopmentTools implements BrowserClient {
  /**
   * @inheritdoc
   */
  async connect(): Promise<void> {}

  /**
   * @inheritdoc
   */
  async getMetric(_metric: FirefoxMetricObserver): Promise<TargetMetric[]> {
    return [];
  }

  /**
   * @inheritdoc
   */
  destroy() {
    return null;
  }

  /**
   * @inheritdoc
   */
  getBrowserName(): SupportedBrowsers {
    return 'firefox';
  }
}
