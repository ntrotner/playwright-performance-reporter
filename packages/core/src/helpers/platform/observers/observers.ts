import {
  type GarbageCollectorObserverOptions,
  type MeasurePlugin,
  type MetricObserver,
} from '../../../types/index.js';

/**
 * Generic function to enhance plugins
 *
 * @param condition
 * @param plugin
 * @param observer
 */
function enhancePlugin<T>(
  condition: boolean,
  plugin: MeasurePlugin<T>,
  observer: MetricObserver<T>,
): void {
  if (condition) {
    observer.plugins.push(plugin);
  }
}

/**
 * Enhances garbage collection plugin
 *
 * @param options
 * @param garbageCollectorPlugin
 * @param observer
 */
export function enhanceGarbageCollectionPlugin<T>(
  garbageCollectorPlugin: MeasurePlugin<T>,
  observer: MetricObserver<T>,
  options?: GarbageCollectorObserverOptions,
): void {
  enhancePlugin(Boolean(options?.triggerGarbageCollectionOnObserve), garbageCollectorPlugin, observer);
}
