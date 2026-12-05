/* eslint-disable @typescript-eslint/naming-convention -- mirrors the domains of the CDP client */

/**
 * Callback of a raw CDP command: `error` is true if the command failed
 */
export type SendCallback = (error: boolean, response?: unknown) => void;

export class ChromiumCDPFixture {
  public send = jest.fn();
  public on = jest.fn();
  public Debugger = {
    pause: jest.fn().mockReturnValue(Promise.resolve(true)),
    resume: jest.fn().mockReturnValue(Promise.resolve(true)),
  };

  public HeapProfiler = {
    addHeapSnapshotChunk: jest.fn(),
    takeHeapSnapshot: jest.fn().mockReturnValue(Promise.resolve(true)),
    reportHeapSnapshotProgress: jest.fn().mockReturnValue(() => {}),
    startSampling: jest.fn().mockReturnValue(Promise.resolve({})),
    stopSampling: jest.fn().mockReturnValue(Promise.resolve({profile: {}})),
    startTrackingHeapObjects: jest.fn().mockReturnValue(Promise.resolve({})),
    stopTrackingHeapObjects: jest.fn().mockReturnValue(Promise.resolve({})),
  };

  public Profiler = {
    setSamplingInterval: jest.fn().mockReturnValue(Promise.resolve({})),
    start: jest.fn().mockReturnValue(Promise.resolve({})),
    stop: jest.fn().mockReturnValue(Promise.resolve({profile: {nodes: [], startTime: 0, endTime: 0}})),
  };

  public Network = {
    requestWillBeSent: jest.fn().mockReturnValue(() => {}),
    responseReceived: jest.fn().mockReturnValue(() => {}),
    loadingFinished: jest.fn().mockReturnValue(() => {}),
    loadingFailed: jest.fn().mockReturnValue(() => {}),
  };

  public Tracing = {
    start: jest.fn().mockReturnValue(Promise.resolve({})),
    end: jest.fn().mockReturnValue(Promise.resolve({})),
    tracingComplete: jest.fn().mockReturnValue(() => {}),
  };

  public IO = {
    read: jest.fn().mockReturnValue(Promise.resolve({data: '', eof: true})),
    close: jest.fn().mockReturnValue(Promise.resolve({})),
  };
}
