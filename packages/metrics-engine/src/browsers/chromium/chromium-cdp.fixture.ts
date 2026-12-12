/* eslint-disable @typescript-eslint/naming-convention -- mirrors the domains of the CDP client */
import {
  vi,
} from 'vitest';

/**
 * Callback of a raw CDP command: `error` is true if the command failed
 */
export type SendCallback = (error: boolean, response?: unknown) => void;

export class ChromiumCDPFixture {
  public send = vi.fn();
  public on = vi.fn();
  public Debugger = {
    pause: vi.fn().mockReturnValue(Promise.resolve(true)),
    resume: vi.fn().mockReturnValue(Promise.resolve(true)),
  };

  public HeapProfiler = {
    addHeapSnapshotChunk: vi.fn(),
    takeHeapSnapshot: vi.fn().mockReturnValue(Promise.resolve(true)),
    reportHeapSnapshotProgress: vi.fn().mockReturnValue(() => {}),
    startSampling: vi.fn().mockReturnValue(Promise.resolve({})),
    stopSampling: vi.fn().mockReturnValue(Promise.resolve({profile: {}})),
    startTrackingHeapObjects: vi.fn().mockReturnValue(Promise.resolve({})),
    stopTrackingHeapObjects: vi.fn().mockReturnValue(Promise.resolve({})),
  };

  public Profiler = {
    setSamplingInterval: vi.fn().mockReturnValue(Promise.resolve({})),
    start: vi.fn().mockReturnValue(Promise.resolve({})),
    stop: vi.fn().mockReturnValue(Promise.resolve({profile: {nodes: [], startTime: 0, endTime: 0}})),
  };

  public Network = {
    requestWillBeSent: vi.fn().mockReturnValue(() => {}),
    responseReceived: vi.fn().mockReturnValue(() => {}),
    loadingFinished: vi.fn().mockReturnValue(() => {}),
    loadingFailed: vi.fn().mockReturnValue(() => {}),
  };

  public Tracing = {
    start: vi.fn().mockReturnValue(Promise.resolve({})),
    end: vi.fn().mockReturnValue(Promise.resolve({})),
    tracingComplete: vi.fn().mockReturnValue(() => {}),
  };

  public IO = {
    read: vi.fn().mockReturnValue(Promise.resolve({data: '', eof: true})),
    close: vi.fn().mockReturnValue(Promise.resolve({})),
  };
}
