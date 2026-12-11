import type CDP from 'chrome-remote-interface';
import {
  type Metric,
  type ObserverOptions,
  enhanceGarbageCollectionPlugin,
} from '@test-metrics/core';
import {
  type ChromiumMetricObserver,
} from '../../../types/observers.interfaces.js';
import {
  nativeChromiumPlugins,
} from '../plugins/index.js';

export class HeapProfilerSampling implements ChromiumMetricObserver {
  public readonly name = 'heapProfilerSampling';
  public readonly plugins = [
    nativeChromiumPlugins.heapProfilerDomainPlugin,
  ];

  constructor(protected options?: ObserverOptions) {
    enhanceGarbageCollectionPlugin(nativeChromiumPlugins.heapGarbageCollectorPlugin, this, this.options);
  }

  /**
   * @inheritdoc
   */
  async onStart(_accumulator: Metric, developmentTools: CDP.Client): Promise<void> {
    try {
      await developmentTools.HeapProfiler.startSampling();
    } catch (error) {
      throw new Error('HeapProfiler.startSampling command failed', {cause: error});
    }
  }

  /**
   * @inheritdoc
   */
  async onSampling(_accumulator: Metric, _developmentTools: CDP.Client): Promise<void> {}

  /**
   * @inheritdoc
   */
  async onStop(accumulator: Metric, developmentTools: CDP.Client): Promise<void> {
    try {
      const stopSamplingResponse = await developmentTools.HeapProfiler.stopSampling();
      accumulator.heapProfilerSampling = JSON.stringify(stopSamplingResponse.profile);
    } catch (error) {
      throw new Error('HeapProfiler.stopSampling command failed', {cause: error});
    }
  }
}
