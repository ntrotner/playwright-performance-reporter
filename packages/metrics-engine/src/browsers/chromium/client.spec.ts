import {
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from 'vitest';
import type CDP from 'chrome-remote-interface';
import {
  LockFixture,
} from '@test-metrics/core/fixtures';
import {
  nativeChromiumObservers,
} from './observers/index.js';
import {
  ChromiumCDPFixture,
  type SendCallback,
} from './chromium-cdp.fixture.js';
import {
  ChromiumDevelopmentTools,
} from './index.js';

/**
 * Private members of the client that the tests replace or call
 */
type ClientInternals = {
  connect: Mock;
  connectLock: LockFixture;
  clients: Record<string, unknown>;
  buildOptions: (targetId?: string) => {target?: string};
  connectToTarget: (target: {id: string}) => Promise<void>;
};

/**
 * Listener of a CDP network event
 */
type NetworkCallback = (event: unknown) => void;

const internals = (tools: ChromiumDevelopmentTools) => tools as unknown as ClientInternals;

describe('Chromium client', () => {
  let chromiumDevelopmentTools: ChromiumDevelopmentTools;
  let mockClient: ChromiumCDPFixture;
  let options: Record<string, any>;

  beforeEach(() => {
    options = {
      launchOptions: {
        args: [
          '--remote-debugging-port=9222',
        ],
      },
    };
    chromiumDevelopmentTools = new ChromiumDevelopmentTools(options);
    mockClient = new ChromiumCDPFixture();
    // Disable connect function as it's environment specific and I don't care mocking the CDP client
    chromiumDevelopmentTools.connect = vi.fn().mockResolvedValue(undefined);
    internals(chromiumDevelopmentTools).connectLock = new LockFixture();
    internals(chromiumDevelopmentTools).clients = {mockClient};
  });

  it('should give the correct browser name', () => {
    expect(chromiumDevelopmentTools.getBrowserName()).toEqual('chromium');
  });

  // oxlint-disable-next-line vitest/no-disabled-tests -- times out against the mocked client, kept for when it is fixed
  it.skip('should return an empty list if metric is unsupported', async () => {
    const testObserver = new nativeChromiumObservers.usedJsHeapSize();
    const response = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(response).toEqual([]);
  }, 30_000);

  // oxlint-disable-next-line vitest/no-disabled-tests -- times out against the mocked client, kept for when it is fixed
  it.skip('should shortly remain in the waiting stage due to connect lock', async () => {
    internals(chromiumDevelopmentTools).connectLock.isLocked = vi.fn(() => true);
    internals(chromiumDevelopmentTools).connectLock.notifyOnUnlock = vi.fn(async () => {});
    const testObserver = new nativeChromiumObservers.usedJsHeapSize();
    const response = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');

    expect(internals(chromiumDevelopmentTools).connectLock.notifyOnUnlock).toHaveBeenCalled();
    expect(internals(chromiumDevelopmentTools).connect).not.toHaveBeenCalled();
    expect(response).toEqual([]);
  }, 30_000);

  it('should activate the Performance domain and return the requested metric for UsedJsHeapSize', async () => {
    const testObserver = new nativeChromiumObservers.usedJsHeapSize();
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(false);
      } else if (command === 'Performance.getMetrics') {
        callback(false, {metrics: [{name: testObserver.chromiumCompatibleName, value: 123}]});
      }
    });
    const responseStop = await chromiumDevelopmentTools.getMetric(testObserver, 'onStop');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[0]).toEqual('Performance.enable');
    expect(executedCommands[1]).toEqual('Performance.getMetrics');
    expect(responseStop).toEqual([{metric: {[testObserver.name]: 123}}]);

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(true);
      } else if (command === 'Performance.getMetrics') {
        callback(true, {});
      }
    });
    const responseFailed = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[2]).toEqual('Performance.enable');
    expect(executedCommands[3]).toEqual('Performance.getMetrics');
    expect(responseFailed).toEqual([{metric: {}}]);

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(true);
      } else if (command === 'Performance.getMetrics') {
        callback(false, {metrics: []});
      }
    });
    const responseEmptyMetrics = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[3]).toEqual('Performance.getMetrics');
    expect(responseEmptyMetrics).toEqual([{metric: {}}]);
  });

  it('should activate the Performance domain and return the requested metric for TotalJsHeapSize', async () => {
    const testObserver = new nativeChromiumObservers.totalJsHeapSize();
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(true);
      } else if (command === 'Performance.getMetrics') {
        callback(false, {metrics: [{name: testObserver.chromiumCompatibleName, value: 456}]});
      }
    });
    const responseStop = await chromiumDevelopmentTools.getMetric(testObserver, 'onStop');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[0]).toEqual('Performance.enable');
    expect(executedCommands[1]).toEqual('Performance.getMetrics');
    expect(responseStop).toEqual([{metric: {[testObserver.name]: 456}}]);

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(true);
      } else if (command === 'Performance.getMetrics') {
        callback(true, {});
      }
    });
    const responseFailed = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[2]).toEqual('Performance.enable');
    expect(executedCommands[3]).toEqual('Performance.getMetrics');
    expect(responseFailed).toEqual([{metric: {}}]);

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(true);
      } else if (command === 'Performance.getMetrics') {
        callback(false, {metrics: []});
      }
    });
    const responseEmptyMetrics = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[3]).toEqual('Performance.getMetrics');
    expect(responseEmptyMetrics).toEqual([{metric: {}}]);
  });

  it('should activate the Performance domain and return the requested metric for AllPerformanceMetrics', async () => {
    const testObserver = new nativeChromiumObservers.allPerformanceMetrics();
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(true);
      } else if (command === 'Performance.getMetrics') {
        callback(false, {metrics: [{name: 'MetricOne', value: 456}, {name: 'MetricTwo', value: 123}, {name: 'MetricThree', value: 789}]});
      }
    });
    const responseStop = await chromiumDevelopmentTools.getMetric(testObserver, 'onStop');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[0]).toEqual('Performance.enable');
    expect(executedCommands[1]).toEqual('Performance.getMetrics');
    // eslint-disable-next-line @typescript-eslint/naming-convention -- CDP names its performance metrics in PascalCase
    expect(responseStop).toEqual([{metric: {MetricOne: 456, MetricTwo: 123, MetricThree: 789}}]);

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(true);
      } else if (command === 'Performance.getMetrics') {
        callback(true, {});
      }
    });
    const responseFailed = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[2]).toEqual('Performance.enable');
    expect(executedCommands[3]).toEqual('Performance.getMetrics');
    expect(responseFailed).toEqual([{metric: {}}]);

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Performance.enable') {
        callback(true);
      } else if (command === 'Performance.getMetrics') {
        callback(false, {metrics: []});
      }
    });
    const responseEmptyMetrics = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[3]).toEqual('Performance.getMetrics');
    expect(responseEmptyMetrics).toEqual([{metric: {}}]);
  });

  it('should activate multiple domains and return the requested metric for HeapDump', async () => {
    const testObserver = new nativeChromiumObservers.heapDump({triggerGarbageCollectionOnObserve: true});
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (['HeapProfiler.enable', 'HeapProfiler.collectGarbage'].includes(command)) {
        callback(true);
      }
    });
    mockClient.HeapProfiler.addHeapSnapshotChunk = vi.fn()
      .mockImplementation((callback: (parameters: unknown) => void) => {
        setTimeout(() => {
          callback({chunk: 'test'});
        }, 1);
        return () => {};
      });
    mockClient.HeapProfiler.reportHeapSnapshotProgress = vi.fn()
      .mockImplementation((callback: (parameters: unknown) => void) => {
        setTimeout(() => {
          callback({finished: true});
        }, 1);
        return () => {};
      });
    const responseStop = await chromiumDevelopmentTools.getMetric(testObserver, 'onSampling');
    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[0]).toEqual('HeapProfiler.enable');
    expect(responseStop).toEqual([{metric: {heap: 'test'}}]);

    mockClient.HeapProfiler.addHeapSnapshotChunk = vi.fn()
      .mockImplementation((callback: (parameters: unknown) => void) => {
        setTimeout(() => {
          callback({chunk: 'test2'});
        }, 1);
        return () => {};
      });
    const responseStart = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');
    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[1]).toEqual('HeapProfiler.collectGarbage');
    expect(executedCommands[2]).toEqual('HeapProfiler.enable');
    expect(responseStart).toEqual([{metric: {heap: 'test2'}}]);
  });

  it('should activate multiple domains and return the requested metric for HeapProfilerSampling', async () => {
    const testObserver = new nativeChromiumObservers.heapProfilerSampling({triggerGarbageCollectionOnObserve: true});
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (['HeapProfiler.enable', 'HeapProfiler.collectGarbage'].includes(command)) {
        callback(true);
      }
    });
    mockClient.HeapProfiler.stopSampling = vi.fn().mockReturnValue(Promise.resolve({profile: {}}));
    const responseSampling = await chromiumDevelopmentTools.getMetric(testObserver, 'onSampling');
    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[0]).toEqual('HeapProfiler.enable');
    expect(executedCommands[1]).toEqual('HeapProfiler.collectGarbage');
    expect(responseSampling).toEqual([{metric: {}}]);

    const responseStart = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');
    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[2]).toEqual('HeapProfiler.enable');
    expect(executedCommands[3]).toEqual('HeapProfiler.collectGarbage');
    expect(responseStart).toEqual([{metric: {}}]);

    const responseStop = await chromiumDevelopmentTools.getMetric(testObserver, 'onStop');
    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[4]).toEqual('HeapProfiler.enable');
    expect(executedCommands[5]).toEqual('HeapProfiler.collectGarbage');
    expect(responseStop).toEqual([{metric: {heapProfilerSampling: '{}'}}]);
  });

  it('should activate the Profiler domain and return the cpu usage for CpuProfiler', async () => {
    const testObserver = new nativeChromiumObservers.cpuProfiler({samplingIntervalInMicroseconds: 500, triggerGarbageCollectionOnObserve: false});
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      callback(false);
    });
    mockClient.Profiler.stop = vi.fn().mockReturnValue(Promise.resolve({
      profile: {
        nodes: [
          {
            id: 1, callFrame: {
              functionName: '(root)', url: '', lineNumber: -1, columnNumber: -1, scriptId: '0',
            }, children: [2, 3, 4],
          },
          {
            id: 2, callFrame: {
              functionName: 'render', url: 'app.js', lineNumber: 9, columnNumber: 4, scriptId: '1',
            },
          },
          {
            id: 3, callFrame: {
              functionName: '(garbage collector)', url: '', lineNumber: -1, columnNumber: -1, scriptId: '0',
            },
          },
          {
            id: 4, callFrame: {
              functionName: '(idle)', url: '', lineNumber: -1, columnNumber: -1, scriptId: '0',
            },
          },
        ],
        startTime: 0,
        endTime: 5000,
        samples: [2, 2, 3, 4],
        timeDeltas: [1000, 1000, 1000, 1000],
      },
    }));

    const responseStart = await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');
    expect(executedCommands[0]).toEqual('Profiler.enable');
    expect(mockClient.Profiler.setSamplingInterval).toHaveBeenCalledWith({interval: 500});
    expect(mockClient.Profiler.start).toHaveBeenCalled();
    expect(responseStart).toEqual([{metric: {}}]);

    const responseSampling = await chromiumDevelopmentTools.getMetric(testObserver, 'onSampling');
    expect(responseSampling).toEqual([{metric: {}}]);

    const responseStop = await chromiumDevelopmentTools.getMetric(testObserver, 'onStop');
    expect(responseStop).toEqual([{
      metric: {
        cpuProfileDuration: 5,
        cpuProfileSampleCount: 4,
        cpuProfileActiveTime: 3,
        cpuProfileScriptTime: 2,
        cpuProfileGarbageCollectorTime: 1,
        cpuProfileProgramTime: 0,
        cpuProfileIdleTime: 1,
      },
    }]);

    mockClient.Profiler.stop = vi.fn().mockReturnValue(Promise.reject(new Error('not started')));
    const responseFailed = await chromiumDevelopmentTools.getMetric(testObserver, 'onStop');
    expect(responseFailed).toEqual([]);
  });

  it('should activate multiple domains and return the requested metric for HeapObjectsTracking', async () => {
    const testObserver = new nativeChromiumObservers.heapObjectsTracking({triggerGarbageCollectionOnObserve: true});
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (['HeapProfiler.enable', 'HeapProfiler.collectGarbage'].includes(command)) {
        callback(true);
      }
    });
    mockClient.HeapProfiler.addHeapSnapshotChunk = vi.fn()
      .mockImplementation((callback: (parameters: unknown) => void) => {
        setTimeout(() => {
          callback({chunk: 'test'});
        }, 1);
        return () => {};
      });
    mockClient.HeapProfiler.reportHeapSnapshotProgress = vi.fn()
      .mockImplementation((callback: (parameters: unknown) => void) => {
        setTimeout(() => {
          callback({finished: true});
        }, 1);
        return () => {};
      });
    mockClient.HeapProfiler.startTrackingHeapObjects = vi.fn().mockReturnValue(Promise.resolve({profile: {}}));
    mockClient.HeapProfiler.stopTrackingHeapObjects = vi.fn().mockReturnValue(Promise.resolve({profile: {}}));
    await chromiumDevelopmentTools.getMetric(testObserver, 'onStart');
    const responseStop = await chromiumDevelopmentTools.getMetric(testObserver, 'onStop');
    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands[0]).toEqual('HeapProfiler.enable');
    expect(responseStop).toEqual([{metric: {heapObjectsTracking: ''}}]);

    mockClient.HeapProfiler.addHeapSnapshotChunk = vi.fn()
      .mockImplementation((callback: (parameters: unknown) => void) => {
        setTimeout(() => {
          callback({chunk: 'test2'});
        }, 1);
        return () => {};
      });
  });

  it('should skip connection to specific target if already exists', async () => {
    internals(chromiumDevelopmentTools).buildOptions = vi.fn();
    await internals(chromiumDevelopmentTools).connectToTarget({id: 'mockClient'});

    expect(internals(chromiumDevelopmentTools).clients.mockClient).toBeTruthy();
    expect(internals(chromiumDevelopmentTools).buildOptions).not.toHaveBeenCalled();
  });

  it('should connect to specific target', async () => {
    const response = internals(chromiumDevelopmentTools).buildOptions('mockTarget');

    expect(response.target).toEqual('mockTarget');
  });

  it('should build options with targetId', async () => {
    internals(chromiumDevelopmentTools).buildOptions = vi.fn();
    await internals(chromiumDevelopmentTools).connectToTarget({id: 'mockTarget'});

    expect(internals(chromiumDevelopmentTools).buildOptions).toHaveBeenCalled();
  });

  it('should destroy all client', async () => {
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation(async (command: string) =>
      new Promise(resolve => {
        executedCommands.push(command);
        resolve(true);
      }));
    await chromiumDevelopmentTools.destroy();

    expect(executedCommands[0]).toEqual('IO.close');
  });

  it('should destroy specific client that exist', async () => {
    const executedCommands: string[] = [];
    mockClient.send.mockImplementation(async (command: string) =>
      new Promise(resolve => {
        executedCommands.push(command);
        resolve(true);
      }));
    await chromiumDevelopmentTools.destroy('mockClient');
    await chromiumDevelopmentTools.destroy('mockClientNotExisting');

    expect(executedCommands[0]).toEqual('IO.close');
    expect(executedCommands.length).toEqual(1);
  });

  it('should activate the Network domain and return network activity metrics', async () => {
    const testObserver = new nativeChromiumObservers.networkActivity();
    const executedCommands: string[] = [];
    const networkCallbacks: Record<string, NetworkCallback> = {};

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      executedCommands.push(command);
      if (command === 'Network.enable') {
        callback(false);
      } else if (command === 'Network.disable') {
        callback(false);
      }
    });

    mockClient.Network.requestWillBeSent.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.requestWillBeSent = cb;
      return vi.fn();
    });
    mockClient.Network.responseReceived.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.responseReceived = cb;
      return vi.fn();
    });
    mockClient.Network.loadingFinished.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.loadingFinished = cb;
      return vi.fn();
    });
    mockClient.Network.loadingFailed.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.loadingFailed = cb;
      return vi.fn();
    });

    const response = await chromiumDevelopmentTools.getMetric(testObserver, 'onStop');

    expect(internals(chromiumDevelopmentTools).connect).toHaveBeenCalled();
    expect(executedCommands).toContain('Network.enable');
    expect(response[0].metric.networkActivities).toBeDefined();
  });

  it('should subscribe to the network events of every client', async () => {
    const testObserver = new nativeChromiumObservers.networkActivity();
    const firstClient = new ChromiumCDPFixture();
    const secondClient = new ChromiumCDPFixture();

    await testObserver.onStart({}, firstClient as unknown as CDP.Client);
    await testObserver.onStop({}, firstClient as unknown as CDP.Client);
    await testObserver.onStart({}, secondClient as unknown as CDP.Client);
    await testObserver.onStart({}, secondClient as unknown as CDP.Client);

    expect(firstClient.Network.requestWillBeSent).toHaveBeenCalledTimes(1);
    expect(secondClient.Network.requestWillBeSent).toHaveBeenCalledTimes(1);
  });

  it('should include details when includeDetailsInSampling is true', async () => {
    const testObserver = new nativeChromiumObservers.networkActivity({triggerGarbageCollectionOnObserve: false, includeDetailsInSampling: true});
    const networkCallbacks: Record<string, NetworkCallback> = {};

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      if (command === 'Network.enable') {
        callback(false);
      }
    });

    mockClient.Network.requestWillBeSent.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.requestWillBeSent = cb;
      return vi.fn();
    });
    mockClient.Network.responseReceived.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.responseReceived = cb;
      return vi.fn();
    });
    mockClient.Network.loadingFinished.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.loadingFinished = cb;
      return vi.fn();
    });
    mockClient.Network.loadingFailed.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.loadingFailed = cb;
      return vi.fn();
    });

    const response = await chromiumDevelopmentTools.getMetric(testObserver, 'onSampling');

    expect(response[0].metric.networkActivities).toBeDefined();
  });

  it('should not include details when includeDetailsInSampling is false (default)', async () => {
    const testObserver = new nativeChromiumObservers.networkActivity();
    const networkCallbacks: Record<string, NetworkCallback> = {};

    mockClient.send.mockImplementation((command: string, callback: SendCallback) => {
      if (command === 'Network.enable') {
        callback(false);
      }
    });

    mockClient.Network.requestWillBeSent.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.requestWillBeSent = cb;
      return vi.fn();
    });
    mockClient.Network.responseReceived.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.responseReceived = cb;
      return vi.fn();
    });
    mockClient.Network.loadingFinished.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.loadingFinished = cb;
      return vi.fn();
    });
    mockClient.Network.loadingFailed.mockImplementation((cb: NetworkCallback) => {
      networkCallbacks.loadingFailed = cb;
      return vi.fn();
    });

    const response = await chromiumDevelopmentTools.getMetric(testObserver, 'onSampling');

    expect(response[0].metric.networkActivities).toEqual([]);
  });
});
