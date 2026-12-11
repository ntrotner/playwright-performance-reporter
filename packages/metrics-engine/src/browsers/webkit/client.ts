import {
  type SupportedBrowsers,
  type TargetMetric,
} from '@test-metrics/core';
import {
  type WebkitMetricObserver,
} from '../../types/observers.interfaces.js';
import {
  type BrowserClient,
} from '../client.js';

export class WebkitDevelopmentTools implements BrowserClient {
  /**
   * @inheritdoc
   */
  constructor(private readonly options: Record<string, any>) {}

  /**
   * @inheritdoc
   */
  async connect(): Promise<void> {}

  /**
   * @inheritdoc
   */
  async getMetric(_metric: WebkitMetricObserver): Promise<TargetMetric[]> {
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
    return 'webkit';
  }
}
