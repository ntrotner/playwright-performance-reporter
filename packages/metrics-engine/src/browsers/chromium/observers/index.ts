import {
  AllPerformanceMetrics,
} from './all-performance-metrics';
import {
  CpuProfilerObserver,
} from './cpu-profiler';
import {
  HeapDiffObserver,
} from './heap-diff';
import {
  HeapDump,
} from './heap-dump';
import {
  HeapGrowthObserver,
} from './heap-growth';
import {
  HeapObjectsTracking,
} from './heap-objects-tracking';
import {
  HeapProfilerSampling,
} from './heap-profiler-sampling';
import {
  LongAnimationFramesObserver,
} from './long-animation-frames';
import {
  LongTasksObserver,
} from './long-tasks';
import {
  NavigationTimingObserver,
} from './navigation-timing';
import {
  NetworkActivityObserver,
} from './network-activity';
import {
  RequestTimingObserver,
} from './request-timing';
import {
  ResourceTimingObserver,
} from './resource-timing';
import {
  TraceCaptureObserver,
} from './trace-capture';
import {
  TotalJsHeapSize,
} from './total-js-heap-size';
import {
  UsedJsHeapSize,
} from './used-js-heap-size';
import {
  UserTimingObserver,
} from './user-timing';
import {
  WebVitalsObserver,
} from './web-vitals';

export const nativeChromiumObservers = {
  allPerformanceMetrics: AllPerformanceMetrics,
  cpuProfiler: CpuProfilerObserver,
  heapDiff: HeapDiffObserver,
  heapDump: HeapDump,
  heapGrowth: HeapGrowthObserver,
  heapObjectsTracking: HeapObjectsTracking,
  heapProfilerSampling: HeapProfilerSampling,
  longAnimationFrames: LongAnimationFramesObserver,
  longTasks: LongTasksObserver,
  navigationTiming: NavigationTimingObserver,
  networkActivity: NetworkActivityObserver,
  requestTiming: RequestTimingObserver,
  resourceTiming: ResourceTimingObserver,
  totalJsHeapSize: TotalJsHeapSize,
  traceCapture: TraceCaptureObserver,
  usedJsHeapSize: UsedJsHeapSize,
  userTiming: UserTimingObserver,
  webVitals: WebVitalsObserver,
} as const;
