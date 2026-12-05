import {
  isRequestDuration,
  navigationTimingMetrics,
  totalMetricPrefix,
  userTimingMetricPrefix,
  webVitalsMetrics,
} from '@test-metrics/core';
import {
  type MetricKind,
} from './comparison.interfaces.js';

/**
 * Metrics where a higher value is an improvement, unlike durations, sizes and counts
 */
export const higherIsBetterMetrics = new Set(['performanceScore']);

/**
 * Absolute timestamps, which are not comparable across runs, and
 * metadata of written artifacts, e.g. of the trace capture
 */
export const ignoredMetrics = new Set([
  'Timestamp',
  'NavigationStart',
  'FirstMeaningfulPaint',
  'DomContentLoaded',
  'traceSizeBytes',
  'traceDataLoss',
  // Constant flag whether the browser supports long animation frames
  'loafSupported',
  // Bound of the output of the user timing observer, not a measurement
  'userTimingDroppedNames',
]);

/**
 * Numeric attribution of the Web Vitals, which like the Web Vitals describe the whole page
 */
export const webVitalsAttributionMetrics = new Set([
  'lcpRenderDelay',
  'lcpSize',
  'clsLargestShiftValue',
  'inpInputDelay',
  'inpProcessingDuration',
  'inpPresentationDelay',
]);

/**
 * Memory kept alive by a test or step, measured once between its start and stop
 */
export const memoryGrowthMetrics = new Set([
  'heapGrowthBytes',
  'nodeGrowth',
  'listenerGrowth',
  'documentGrowth',
  'heapGrowthPerSecond',
  'heapDiffAddedObjects',
  'heapDiffAddedBytes',
  'heapDiffDetachedNodes',
]);

/**
 * Decide on how to condense a metric
 *
 * @param metricName name of the metric
 */
export function classifyMetric(metricName: string): MetricKind {
  if (metricName.startsWith(totalMetricPrefix) || metricName.startsWith(userTimingMetricPrefix) || memoryGrowthMetrics.has(metricName) || isRequestDuration(metricName) || metricName === 'performanceScore' || webVitalsMetrics.has(metricName) || webVitalsAttributionMetrics.has(metricName) || navigationTimingMetrics.has(metricName)) {
    return 'total';
  }

  if (metricName.startsWith('totalNetwork') || /(?:Duration|Count|Time)$/.test(metricName)) {
    return 'cumulative';
  }

  return 'gauge';
}
