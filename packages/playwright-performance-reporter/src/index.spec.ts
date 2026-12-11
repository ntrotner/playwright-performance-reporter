import {
  describe,
  expect,
  it,
} from 'vitest';
import * as publicApi from './index.js';

describe('Public API', () => {
  it('should export the same values as before the workspace split', () => {
    // Exports before the workspace split, which must not change
    expect(Object.keys(publicApi).toSorted()).toEqual([
      'HookOrderToMeasurementOffsetOrder',
      'HookOrderToMeasurementOrder',
      'HookOrderToMetricOrder',
      'default',
      'defaultDebuggingPort',
      'defaultOptions',
      'hookOrder',
      'hooks',
      'nativeChromiumObservers',
      'nativeChromiumPlugins',
      'nativePresenters',
      'networkPresetNames',
      'stepCategories',
      'supportedBrowsers',
      'testCaseParent',
    ]);
  });

  it('should export defined values', () => {
    for (const [name, value] of Object.entries(publicApi)) {
      expect([name, value]).not.toEqual([name, undefined]);
    }
  });
});
