import {
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  vi,
} from 'vitest';
import type {
  test as playwrightTest,
} from '@playwright/test';
import {
  type Options,
} from '@test-metrics/metrics-engine';
import {
  fake,
} from '@test-metrics/core/fixtures';
import {
  withPerformance,
} from './with-performance';

const mockCollector = {
  observeContext: vi.fn(),
  testBegin: vi.fn(),
  testEnd: vi.fn(),
  stepBegin: vi.fn(),
  stepEnd: vi.fn(),
};

vi.mock('../collector/performance-collector', () => ({
  // Vitest calls the implementation with `new`, which an arrow function refuses
  // eslint-disable-next-line @typescript-eslint/naming-convention
  PerformanceCollector: vi.fn(class {
    observeContext = mockCollector.observeContext;
    testBegin = mockCollector.testBegin;
    testEnd = mockCollector.testEnd;
    stepBegin = mockCollector.stepBegin;
    stepEnd = mockCollector.stepEnd;
  }),
}));

type CollectorFixture = [
  (fixtures: {context: unknown; browserName: string}, use: () => Promise<void>, testInfo: {attach: Mock}) => Promise<void>,
  {auto: boolean},
];

/**
 * Test type of Playwright that records the fixtures it's extended with
 */
function createBase(extendable = true) {
  const originalStep = Object.assign(vi.fn(async (_title: string, body: (stepInfo: unknown) => Promise<unknown>) => body({})), {skip: vi.fn()});
  const extended = {step: originalStep, extend: extendable ? vi.fn() : undefined};
  let fixtures: Record<string, unknown> = {};
  const base = {
    extend: vi.fn((extension: Record<string, unknown>) => {
      fixtures = extension;
      return extended;
    }),
  };

  return {base, originalStep, collectorFixture: () => fake<CollectorFixture>(fixtures.performanceCollector)};
}

const options: Options = {deleteOnFailure: false, mode: 'fixture', browsers: {}};

describe('withPerformance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCollector.testEnd.mockResolvedValue([{case: {}}]);
  });

  it('should measure the test and its steps in chromium and attach the measurements', async () => {
    const {base, originalStep, collectorFixture} = createBase();
    const test = withPerformance(fake<typeof playwrightTest>(base), options);
    const [fixture, settings] = collectorFixture();
    const testInfo = {attach: vi.fn()};
    const context = {};

    await fixture({context, browserName: 'chromium'}, async () => {
      expect(await test.step('Open profile', async () => 'done')).toBe('done');
    }, testInfo);

    expect(settings).toEqual({auto: true});
    expect(mockCollector.observeContext).toHaveBeenCalledWith(context);
    expect(mockCollector.testBegin).toHaveBeenCalled();
    expect(mockCollector.stepBegin).toHaveBeenCalledWith('Open profile');
    expect(mockCollector.stepEnd).toHaveBeenCalled();
    expect(testInfo.attach).toHaveBeenCalledWith('playwright-performance-reporter', {body: '[{"case":{}}]', contentType: 'application/json'});
    await test.step.skip('Skipped', async () => {});
    expect(originalStep.skip).toHaveBeenCalledWith('Skipped', expect.any(Function));
  });

  it('should reject a test type that does not extend its base', () => {
    const {base} = createBase(false);

    expect(() => withPerformance(fake<typeof playwrightTest>(base), options)).toThrow('lost the fixtures of its base');
  });

  it('should end the step and attach the measurements when the step or test fails', async () => {
    const {base, collectorFixture} = createBase();
    const test = withPerformance(fake<typeof playwrightTest>(base), options);
    const [fixture] = collectorFixture();
    const testInfo = {attach: vi.fn()};

    await expect(fixture({context: {}, browserName: 'chromium'}, async () => {
      await test.step('Failing step', async () => {
        throw new Error('assertion failed');
      });
    }, testInfo)).rejects.toThrow('assertion failed');

    expect(mockCollector.stepEnd).toHaveBeenCalled();
    expect(testInfo.attach).toHaveBeenCalled();
  });

  it('should not measure browsers without CDP sessions', async () => {
    const {base, collectorFixture} = createBase();
    const test = withPerformance(fake<typeof playwrightTest>(base), options);
    const [fixture] = collectorFixture();
    const testInfo = {attach: vi.fn()};

    await fixture({context: {}, browserName: 'firefox'}, async () => {
      await test.step('Open profile', async () => undefined);
    }, testInfo);

    expect(mockCollector.testBegin).not.toHaveBeenCalled();
    expect(mockCollector.stepBegin).not.toHaveBeenCalled();
    expect(testInfo.attach).not.toHaveBeenCalled();
  });
});
