import {
  heapGarbageCollectorPlugin,
} from './heap-garbage-collect';
import {
  heapProfilerDomainPlugin,
} from './heap-profiler-domain';
import {
  networkDomainPlugin,
} from './network-domain';
import {
  createThrottlingPlugin,
} from './throttling';
import {
  performanceDomainPlugin,
} from './performance-domain';
import {
  profilerDomainPlugin,
} from './profiler-domain';

export const nativeChromiumPlugins = {
  heapGarbageCollectorPlugin,
  heapProfilerDomainPlugin,
  networkDomainPlugin,
  performanceDomainPlugin,
  profilerDomainPlugin,
  createThrottlingPlugin,
} as const;
