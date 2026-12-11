import {
  type MetricUnit,
} from '../../../types/index.js';
import {
  entityDurationMetric,
  isRequestDuration,
  navigationTimingMetrics,
  totalMetricPrefix,
  userTimingMetricPrefix,
  webVitalsMetrics,
} from '../metric-names/index.js';

/**
 * Value below which a given fraction of the values falls, interpolated between the closest values
 *
 * @param values list of numbers
 * @param fraction between 0 and 1
 */
export function percentile(values: number[], fraction: number): number {
  const sorted = [...values].toSorted((a, b) => a - b);
  const index = (sorted.length - 1) * fraction;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;
  return (sorted[lower] * (1 - weight)) + (sorted[upper] * weight);
}

/**
 * Median of a list
 *
 * @param values list of numbers
 */
export function median(values: number[]): number {
  return percentile(values, 0.5);
}

/**
 * Durations of observers in milliseconds, while other durations of the Performance domain are in seconds
 */
const millisecondMetrics = new Set([
  'totalDnsTime',
  'totalTcpTime',
  'totalTlsTime',
  'totalRequestTime',
  'totalResponseTime',
  'totalRedirectTime',
  'totalBlockedTime',
  'totalLongTasksDuration',
  'totalBlockingTime',
  'maxLongTaskDuration',
  'lcpRenderDelay',
  'inpInputDelay',
  'inpProcessingDuration',
  'inpPresentationDelay',
  'totalLoafDuration',
  'totalLoafBlockingDuration',
  'maxLoafDuration',
  'totalForcedStyleAndLayoutDuration',
]);

/**
 * Decide on the unit of a metric
 *
 * @param metricName name of the metric
 */
export function metricUnit(metricName: string): MetricUnit {
  if (metricName === 'cumulativeLayoutShift' || metricName === 'clsLargestShiftValue' || metricName === 'performanceScore') {
    return 'score';
  }

  // Names of endpoints are chosen by the user, so their suffix says nothing about the unit
  if (isRequestDuration(metricName)) {
    return 'ms';
  }

  // Area of the largest contentful paint in pixels
  if (metricName === 'lcpSize') {
    return 'count';
  }

  // Names are chosen by the application, so their suffix says nothing about the unit
  if (metricName.startsWith(userTimingMetricPrefix)) {
    return 'ms';
  }

  if (/(?:Size|Bytes)$/.test(metricName)) {
    return 'bytes';
  }

  if (webVitalsMetrics.has(metricName) || navigationTimingMetrics.has(metricName) || millisecondMetrics.has(metricName)) {
    return 'ms';
  }

  if (!/(?:Duration|Time)$/.test(metricName)) {
    return 'count';
  }

  // Durations of the Performance domain are in seconds, the ones of the reporter, network and CPU profile in milliseconds
  return metricName === entityDurationMetric || metricName.startsWith('totalNetwork') || metricName.startsWith(totalMetricPrefix) ? 'ms' : 's';
}
