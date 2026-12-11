import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';
import {
  Logger,
} from './index.js';

describe('Logger', () => {
  let log: MockInstance;

  beforeEach(() => {
    log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    log.mockRestore();
  });

  it.each([
    ['info', '[info]'],
    ['warning', '[warning]'],
    ['error', '[error]'],
  ] as const)('should log %s with prefix and level', (level, label) => {
    Logger[level]('message', 'a', 'b');

    expect(log).toHaveBeenCalledWith('[PerformanceLogger]', expect.any(String), label, 'message', 'a, b');
  });
});
