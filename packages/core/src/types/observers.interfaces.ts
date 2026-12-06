import {
  type MeasurePlugin,
  type OnSamplingMeasure,
  type OnStartMeasure,
  type OnStopMeasure,
} from './index.js';

/**
 * Options for garbage collector observer
 */
export type GarbageCollectorObserverOptions = {
  triggerGarbageCollectionOnObserve: boolean;
};

/**
 * Aggregated options for all observers
 */
export type ObserverOptions = GarbageCollectorObserverOptions;

/**
 * Common interface to define procedures to observe metrics
 */
export type MetricObserver<T> = {
  name: string;

  /**
   * What the observer needs: `cdp` observers use the Chrome DevTools Protocol, `playwright` observers read
   * what `withPerformance` recorded with Playwright, e.g. requests, and only run in the fixture mode. Defaults to `['cdp']`.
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
