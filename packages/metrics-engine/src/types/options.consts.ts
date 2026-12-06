import {
  nativeChromiumObservers,
} from '../browsers/chromium/observers/index.js';
import {
  type Options,
} from './options.interfaces.js';

export const defaultOptions: Options = {
  deleteOnFailure: false,
  browsers: {
    chromium: {
      onTest: {
        metrics: [new nativeChromiumObservers.allPerformanceMetrics()],
      },
      sampling: {
        metrics: [
          {
            samplingTimeoutInMilliseconds: 1000,
            metric: new nativeChromiumObservers.usedJsHeapSize(),
          },
        ],
      },
    },
  },
};
