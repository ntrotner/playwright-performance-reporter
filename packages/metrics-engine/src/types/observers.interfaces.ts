import {
  type MeasurePlugin,
  type MetricObserver,
  type SupportedBrowsers,
} from '@test-metrics/core';
import {
  type BrowserDeveloperToolsClient,
} from './clients.interfaces';

/**
 * Chromium specific metric observer and measure plugin
 */
export type ChromiumMetricObserver = MetricObserver<BrowserDeveloperToolsClient['chromium']>;
export type ChromiumMeasurePlugin = MeasurePlugin<BrowserDeveloperToolsClient['chromium']>;

/**
 * Firefox specific metric observer and measure plugin.
 */
export type FirefoxMetricObserver = MetricObserver<BrowserDeveloperToolsClient['firefox']>;
export type FirefoxMeasurePlugin = MeasurePlugin<BrowserDeveloperToolsClient['firefox']>;

/**
 * Webkit specific metric observer and measure plugin.
 */
export type WebkitMetricObserver = MetricObserver<BrowserDeveloperToolsClient['webkit']>;
export type WebkitMeasurePlugin = MeasurePlugin<BrowserDeveloperToolsClient['webkit']>;

/**
 * Metric observer of one of the supported browsers
 */
export type BrowserMetricObserver = {[Browser in SupportedBrowsers]: MetricObserver<BrowserDeveloperToolsClient[Browser]>}[SupportedBrowsers];
