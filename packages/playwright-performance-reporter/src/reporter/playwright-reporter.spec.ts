import {
  Buffer,
} from 'node:buffer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type Mock,
  type MockInstance,
  vi,
} from 'vitest';
import {
  type FullProject,
  type FullResult,
  type Suite,
  type TestCase,
  type TestResult,
  type TestStep,
} from '@playwright/test/reporter';
import {
  type PresenterWriter,
  type BudgetRule,
  type BudgetSample,
  Logger,
  type AppliedConditions,
  type HookOrder,
  type Hooks,
  type ResultAccumulator,
  type SupportedBrowsers,
} from '@test-metrics/core';
import {
  type ChromiumMetricObserver,
  type Options,
} from '@test-metrics/metrics-engine';
import {
  MetricsEngineFixture,
} from '@test-metrics/metrics-engine/fixtures';
import PlaywrightPerformanceReporter, {
  nativeChromiumObservers,
  nativePresenters,
} from '../index.js';

const mockSuite: Suite = {
  allTests(): TestCase[] {
    return [mockTestCase];
  },
  entries(): Array<TestCase | Suite> {
    return [mockTestCase];
  },
  project(): FullProject | undefined {
    return undefined;
  },
  titlePath(): string[] {
    return ['path'];
  },
  suites: [],
  tests: [],
  title: '',
  type: 'project',
};

const mockTestCaseRoot: TestCase = {
  ok(): boolean {
    return true;
  },
  outcome(): 'skipped' | 'expected' | 'unexpected' | 'flaky' {
    return 'expected';
  },
  titlePath(): string[] {
    return ['title', 'path'];
  },
  annotations: [],
  expectedStatus: 'passed',
  id: '',
  location: {
    column: 0,
    file: 'file/path',
    line: 0,
  },
  parent: mockSuite,
  repeatEachIndex: 0,
  results: [],
  retries: 0,
  tags: [],
  timeout: 0,
  title: '',
  type: 'test',
};

const mockTestCase: TestCase = {
  ok(): boolean {
    return true;
  },
  outcome(): 'skipped' | 'expected' | 'unexpected' | 'flaky' {
    return 'expected';
  },
  titlePath(): string[] {
    return ['title', 'path'];
  },
  annotations: [],
  expectedStatus: 'passed',
  id: '1f',
  location: {
    column: 0,
    file: 'file/path',
    line: 0,
  },
  parent: mockSuite,
  repeatEachIndex: 0,
  results: [],
  retries: 0,
  tags: [],
  timeout: 0,
  title: 'Parent Test Case',
  type: 'test',
};

const mockTestStep: TestStep = {
  annotations: [],
  attachments: [],
  titlePath(): string[] {
    return ['file', 'path'];
  },
  category: 'test.step',
  duration: 0,
  startTime: new Date(0),
  steps: [],
  title: 'Child Test Step',
};

const mockTestStepEmptyStepName: TestStep = {
  annotations: [],
  attachments: [],
  titlePath(): string[] {
    return ['file', 'path'];
  },
  category: '',
  duration: 0,
  startTime: new Date(0),
  steps: [],
  title: '',
};

const mockTestResult: TestResult = {
  annotations: [],
  attachments: [],
  duration: 0,
  errors: [],
  parallelIndex: 0,
  retry: 0,
  startTime: new Date(0),
  status: 'skipped',
  stderr: [],
  stdout: [],
  steps: [],
  workerIndex: 0,
};

vi.useFakeTimers();
vi.spyOn(globalThis, 'setInterval');

/**
 * Private members of the reporter that the tests call or replace
 */
type ReporterInternals = {
  options: Options;
  presenters: PresenterWriter[];
  // Not a member of the reporter: the tests assert that nothing of this name is called
  buildIdentifier?: unknown;
  metricsEngine: unknown;
  workers: Map<number, {metricsEngine: unknown; latestCaseId?: string}>;
  samplingRunner: Map<Hooks, Map<string, () => void>>;
  budgetStore: Array<Pick<BudgetSample, 'name'> & {metric: Record<string, number>}>;
  conditions: Partial<Record<SupportedBrowsers, AppliedConditions>>;
  createTestPerformance(caseId: string, stepId: string, name: string): ResultAccumulator;
  executeMetrics(results: ResultAccumulator, caseId: string, stepId: string, hook: Hooks, hookOrder: HookOrder, browser: SupportedBrowsers): Promise<void>;
  executeSamplingMetrics(results: ResultAccumulator, caseId: string, stepId: string, hook: Hooks, browser: SupportedBrowsers): Promise<void>;
  destroySamplingRunner(caseId: string, stepId: string, hook: Hooks): void;
  getWorker(result: TestResult): unknown;
  getWorkerOfCase(caseId: string): Record<string, unknown>;
  withDebuggingPort(browserDetails: Record<string, unknown>, result: TestResult): Record<string, unknown>;
};

const internals = (reporter: PlaywrightPerformanceReporter) => reporter as unknown as ReporterInternals;

describe('Playwright Performance Reporter', () => {
  let options: Options;
  let playwrightPerformanceReporter: PlaywrightPerformanceReporter;
  let mockMetricsEngine: MetricsEngineFixture;

  beforeEach(() => {
    const presenter: PresenterWriter = {
      write: vi.fn().mockResolvedValue(true),
      close: vi.fn().mockResolvedValue(true),
      delete: vi.fn().mockResolvedValue(true),
    };
    options = {
      deleteOnFailure: false,
      presenters: [presenter],
      browsers: {
        chromium: {
          onTest: {
            metrics: [new nativeChromiumObservers.usedJsHeapSize(), new nativeChromiumObservers.totalJsHeapSize()],
          },
        },
      },
    };
    playwrightPerformanceReporter = new PlaywrightPerformanceReporter(options);
    mockMetricsEngine = new MetricsEngineFixture();
    internals(playwrightPerformanceReporter).metricsEngine = mockMetricsEngine;
  });

  it('should create reporter with passed options', () => {
    expect(internals(playwrightPerformanceReporter).options).toEqual(options);
  });

  it('should fall back to json chunk presenter when no presenters are passed', async () => {
    const cwd = process.cwd();
    const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'reporter-'));
    process.chdir(outputDir);
    try {
      const reporter = new PlaywrightPerformanceReporter({...options, presenters: undefined});
      const [presenter] = internals(reporter).presenters;
      await presenter.close();

      expect(presenter).toBeInstanceOf(nativePresenters.jsonChunkPresenter);
      expect(fs.readdirSync(outputDir)).toEqual([expect.stringMatching(/^performance-report-\d+\.json$/)]);
    } finally {
      process.chdir(cwd);
      fs.rmSync(outputDir, {recursive: true, force: true});
    }
  });

  describe('browserName', () => {
    it('should ignore metrics fetch when browser client is not setup for onTestBegin', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue(undefined);
      internals(playwrightPerformanceReporter).buildIdentifier = vi.fn();
      internals(playwrightPerformanceReporter).createTestPerformance = vi.fn();
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onTestBegin(mockTestCase, mockTestResult);

      expect(internals(playwrightPerformanceReporter).buildIdentifier).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).createTestPerformance).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).executeMetrics).not.toHaveBeenCalled();
    });

    it('should ignore metrics fetch when browser client is not setup for onTestEnd', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue(undefined);
      internals(playwrightPerformanceReporter).buildIdentifier = vi.fn();
      internals(playwrightPerformanceReporter).createTestPerformance = vi.fn();
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onTestEnd(mockTestCase, mockTestResult);

      expect(internals(playwrightPerformanceReporter).buildIdentifier).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).createTestPerformance).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).executeMetrics).not.toHaveBeenCalled();
    });

    it('should ignore metrics fetch when browser client is not setup for onStepBegin', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue(undefined);
      internals(playwrightPerformanceReporter).buildIdentifier = vi.fn();
      internals(playwrightPerformanceReporter).createTestPerformance = vi.fn();
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onStepBegin(mockTestCase, mockTestResult, mockTestStep);

      expect(internals(playwrightPerformanceReporter).buildIdentifier).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).createTestPerformance).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).executeMetrics).not.toHaveBeenCalled();
    });

    it('should ignore metrics fetch when browser client is not setup for onStepEnd', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue(undefined);
      internals(playwrightPerformanceReporter).buildIdentifier = vi.fn();
      internals(playwrightPerformanceReporter).createTestPerformance = vi.fn();
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onStepEnd(mockTestCase, mockTestResult, mockTestStep);

      expect(internals(playwrightPerformanceReporter).buildIdentifier).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).createTestPerformance).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).executeMetrics).not.toHaveBeenCalled();
    });
  });

  describe('buildIdentifier', () => {
    it('should skip TestPerformance creation when identifier is empty in onTestBegin', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).createTestPerformance = vi.fn();
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onTestBegin(mockTestCaseRoot, mockTestResult);

      expect(internals(playwrightPerformanceReporter).createTestPerformance).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).executeMetrics).not.toHaveBeenCalled();
    });

    it('should create TestPerformance when identifier is filled in onTestBegin', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).createTestPerformance = vi.fn();
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onTestBegin(mockTestCase, mockTestResult);

      expect(internals(playwrightPerformanceReporter).createTestPerformance).toHaveBeenCalledWith('1f', 'TEST_CASE_PARENT', 'title > path');
      expect(internals(playwrightPerformanceReporter).executeMetrics).toHaveBeenCalledWith(undefined, '1f', 'TEST_CASE_PARENT', 'onTest', 'onStart', 'chromium');
    });

    it('should skip TestPerformance creation when identifier is empty in onTestEnd', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onTestEnd(mockTestCaseRoot, mockTestResult);

      expect(internals(playwrightPerformanceReporter).executeMetrics).not.toHaveBeenCalled();
    });

    it('should create TestPerformance when identifier is filled in onTestEnd', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onTestEnd(mockTestCase, mockTestResult);

      expect(internals(playwrightPerformanceReporter).executeMetrics).toHaveBeenCalledWith(expect.anything(), '1f', 'TEST_CASE_PARENT', 'onTest', 'onStop', 'chromium');
    });

    it('should skip TestPerformance creation when identifier is empty in onStepBegin', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).createTestPerformance = vi.fn();
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onStepBegin(mockTestCaseRoot, mockTestResult, mockTestStepEmptyStepName);

      expect(internals(playwrightPerformanceReporter).createTestPerformance).not.toHaveBeenCalled();
      expect(internals(playwrightPerformanceReporter).executeMetrics).not.toHaveBeenCalled();
    });

    it('should create TestPerformance when identifier is filled in onStepBegin', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).createTestPerformance = vi.fn();
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onStepBegin(mockTestCase, mockTestResult, mockTestStep);

      expect(internals(playwrightPerformanceReporter).createTestPerformance).toHaveBeenCalledWith('1f', expect.anything(), 'file > path');
      expect(internals(playwrightPerformanceReporter).executeMetrics).toHaveBeenCalledWith(undefined, '1f', expect.anything(), 'onTestStep', 'onStart', 'chromium');
    });

    it('should skip TestPerformance creation when identifier is empty in onStepEnd', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onStepEnd(mockTestCaseRoot, mockTestResult, mockTestStepEmptyStepName);

      expect(internals(playwrightPerformanceReporter).executeMetrics).not.toHaveBeenCalled();
    });

    it('should create TestPerformance when identifier is filled in onStepEnd', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn();
      await playwrightPerformanceReporter.onStepEnd(mockTestCase, mockTestResult, mockTestStep);

      expect(internals(playwrightPerformanceReporter).executeMetrics).toHaveBeenCalledWith(expect.anything(), '1f', expect.anything(), 'onTestStep', 'onStop', 'chromium');
    });
  });

  describe('buildTestPerformance and createTestPerformance', () => {
    it('should register new TestPerformance with given name', () => {
      const pivot = 'Test';
      const customTest = 'Test - Case';
      const customName = 'customName';
      const results = internals(playwrightPerformanceReporter).createTestPerformance(pivot, customTest, customName);

      expect(results[pivot][customTest]).not.toBeUndefined();
    });
  });

  describe('executeMetrics', () => {
    afterEach(() => {
      internals(playwrightPerformanceReporter).options = options;
    });

    it('should propagate metrics to the metricsEngine', async () => {
      const pivot = 'Test';
      const customTest = 'Test - Case';
      const customName = 'customName';
      const results = internals(playwrightPerformanceReporter).createTestPerformance(pivot, customTest, customName);
      mockMetricsEngine.getMetric.mockReturnValue(Promise.resolve([{metric1: 123}]));
      await internals(playwrightPerformanceReporter).executeMetrics(results, pivot, customTest, 'onTest', 'onStart', 'chromium');
      expect(mockMetricsEngine.getMetric).toHaveBeenCalledTimes(2);
      expect(mockMetricsEngine.getMetric).toHaveBeenCalledWith(options.browsers.chromium?.onTest?.metrics[0], 'onStart');
      expect(mockMetricsEngine.getMetric).toHaveBeenCalledWith(options.browsers.chromium?.onTest?.metrics[1], 'onStart');
      expect(results[pivot][customTest].startMetrics.length).toEqual(2);
    });

    it('should ignore customMetrics if none are provided', async () => {
      const pivot = 'Test';
      const customTest = 'Test - Case';
      const customName = 'customName';
      const results = internals(playwrightPerformanceReporter).createTestPerformance(pivot, customTest, customName);
      await internals(playwrightPerformanceReporter).executeMetrics(results, pivot, customTest, 'onTest', 'onStart', 'chromium');
      await internals(playwrightPerformanceReporter).executeMetrics(results, pivot, customTest, 'onTest', 'onStop', 'chromium');

      expect(mockMetricsEngine.runCustomMetric).toHaveBeenCalledTimes(0);
    });

    it('should register sampling for static metrics and destroy afterwards', async () => {
      const pivot = 'Test';
      const customTest = 'Test - Case';
      const customName = 'customName';

      const optionsWithSamplingMetrics = {
        ...options,
        browsers: {
          ...options.browsers,
          chromium: {
            ...options.browsers.chromium,
            sampling: {
              metrics: [
                {
                  samplingTimeoutInMilliseconds: 10,
                  metric: new nativeChromiumObservers.usedJsHeapSize(),
                },
              ],
            },
          },
        },
      };
      Object.assign(internals(playwrightPerformanceReporter).getWorkerOfCase('1f'), {latestStepId: 'Test', latestCaseId: 'Case', latestName: 'Test'});
      internals(playwrightPerformanceReporter).options = optionsWithSamplingMetrics;
      mockMetricsEngine.getMetric.mockReturnValue(Promise.resolve([{metric1: 123}]));
      const results = internals(playwrightPerformanceReporter).createTestPerformance(pivot, customTest, customName);
      await internals(playwrightPerformanceReporter).executeSamplingMetrics(results, '1f', '2f', 'onTest', 'chromium');

      expect(internals(playwrightPerformanceReporter).samplingRunner.get('onTest')?.size).toEqual(1);

      internals(playwrightPerformanceReporter).destroySamplingRunner('1f', '2f', 'onTest');

      expect(internals(playwrightPerformanceReporter).samplingRunner.get('onTest')?.size).toEqual(0);

      expect(setInterval).toHaveBeenLastCalledWith(expect.any(Function), 10);
      vi.advanceTimersByTime(1000);
      vi.runAllTimers();
    });

    it('should clear every sampling interval of a test', async () => {
      const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval');
      internals(playwrightPerformanceReporter).options = {
        ...options,
        browsers: {
          chromium: {
            ...options.browsers.chromium,
            sampling: {
              metrics: [
                {samplingTimeoutInMilliseconds: 10, metric: new nativeChromiumObservers.usedJsHeapSize()},
                {samplingTimeoutInMilliseconds: 20, metric: new nativeChromiumObservers.totalJsHeapSize()},
              ],
            },
          },
        },
      };
      const results = internals(playwrightPerformanceReporter).createTestPerformance('1f', '2f', 'name');
      await internals(playwrightPerformanceReporter).executeSamplingMetrics(results, '1f', '2f', 'onTest', 'chromium');
      clearIntervalSpy.mockClear();

      internals(playwrightPerformanceReporter).destroySamplingRunner('1f', '2f', 'onTest');

      expect(clearIntervalSpy).toHaveBeenCalledTimes(2);
      clearIntervalSpy.mockRestore();
    });

    it('should not propagate tests to the metricsEngine if no metrics are registered', () => {
      const pivot = 'Test';
      const customTest = 'Test - Case';
      const customName = 'customName';
      const results = internals(playwrightPerformanceReporter).createTestPerformance(pivot, customTest, customName);
      void internals(playwrightPerformanceReporter).executeMetrics(results, pivot, customTest, 'onTest', 'onStart', 'firefox');

      expect(mockMetricsEngine.getMetric).not.toHaveBeenCalled();
      expect(mockMetricsEngine.runCustomMetric).not.toHaveBeenCalled();
    });
  });

  describe('hook order', () => {
    it('should start a step only after the previous hook finished measuring', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      const calls: string[] = [];
      let finishStop = () => {};
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn(async (_results: unknown, _caseId: string, _stepId: string, _hook: string, hookOrder: string) => {
        calls.push(`${hookOrder}:begin`);
        if (hookOrder === 'onStop') {
          await new Promise<void>(resolve => {
            finishStop = resolve;
          });
        }

        calls.push(`${hookOrder}:end`);
      });

      const stepEnd = playwrightPerformanceReporter.onStepEnd(mockTestCase, mockTestResult, mockTestStep);
      const stepBegin = playwrightPerformanceReporter.onStepBegin(mockTestCase, mockTestResult, mockTestStep);
      await Promise.resolve();
      await Promise.resolve();

      expect(calls).toEqual(['onStop:begin']);

      finishStop();
      await Promise.all([stepEnd, stepBegin]);

      expect(calls).toEqual(['onStop:begin', 'onStop:end', 'onStart:begin', 'onStart:end', 'onSampling:begin', 'onSampling:end']);
    });

    it('should end nested steps concurrently and end the test after them', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      const flushMicrotasks = async () => {
        for (let index = 0; index < 20; index++) {
          // eslint-disable-next-line no-await-in-loop
          await Promise.resolve();
        }
      };

      const calls: string[] = [];
      const pending: Array<() => void> = [];
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn(async (_results: unknown, _caseId: string, stepId: string, hook: string) => {
        calls.push(`${hook}:${stepId}`);
        await new Promise<void>(resolve => {
          pending.push(resolve);
        });
      });
      const outer: TestStep = {...mockTestStep, titlePath: () => ['outer']};
      const inner: TestStep = {...mockTestStep, titlePath: () => ['outer', 'inner']};

      const hooks = [
        playwrightPerformanceReporter.onStepEnd(mockTestCase, mockTestResult, inner),
        playwrightPerformanceReporter.onStepEnd(mockTestCase, mockTestResult, outer),
        playwrightPerformanceReporter.onTestEnd(mockTestCase, mockTestResult),
      ];
      await flushMicrotasks();

      expect(calls).toHaveLength(2);

      for (const resolve of pending.splice(0)) {
        resolve();
      }

      await flushMicrotasks();
      expect(calls).toHaveLength(3);
      expect(calls[2]).toBe('onTest:TEST_CASE_PARENT');
      pending[0]();
      await Promise.all(hooks);
    });

    it('should run the next hook when a hook failed', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn()
        .mockRejectedValueOnce(new Error('failed'))
        .mockResolvedValue(undefined);

      await expect(playwrightPerformanceReporter.onStepEnd(mockTestCase, mockTestResult, mockTestStep)).rejects.toThrow('failed');
      await playwrightPerformanceReporter.onStepEnd(mockTestCase, mockTestResult, mockTestStep);

      expect(internals(playwrightPerformanceReporter).executeMetrics).toHaveBeenCalledTimes(2);
    });

    it('should close the presenters after the running hooks finished', async () => {
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      const presenter = options.presenters![0];
      let finishStop = () => {};
      internals(playwrightPerformanceReporter).executeMetrics = vi.fn(async () => new Promise<void>(resolve => {
        finishStop = resolve;
      }));

      void playwrightPerformanceReporter.onTestEnd(mockTestCase, mockTestResult);
      const end = playwrightPerformanceReporter.onEnd({status: 'passed'} as FullResult);
      await Promise.resolve();
      await Promise.resolve();

      expect(presenter.close).not.toHaveBeenCalled();

      finishStop();
      await end;

      expect(presenter.write).toHaveBeenCalled();
      expect(presenter.close).toHaveBeenCalled();
    });
  });

  describe('budgets', () => {
    let presenter: {write: Mock; close: Mock; delete: Mock};
    let errorSpy: MockInstance;
    let warningSpy: MockInstance;

    const createReporter = (budgets: Options['budgets']) => {
      const reporter = new PlaywrightPerformanceReporter({...options, presenters: [presenter], budgets});
      internals(reporter).metricsEngine = mockMetricsEngine;
      return reporter;
    };

    const getBudgetStore = (reporter: PlaywrightPerformanceReporter) => (reporter as unknown as {budgetStore: BudgetSample[]}).budgetStore;
    const buildResult = (status: FullResult['status']): FullResult => ({status, startTime: new Date(0), duration: 0});

    beforeEach(() => {
      presenter = {
        write: vi.fn().mockResolvedValue(true),
        close: vi.fn().mockResolvedValue(true),
        delete: vi.fn().mockResolvedValue(true),
      };
      errorSpy = vi.spyOn(Logger, 'error').mockImplementation(() => {});
      warningSpy = vi.spyOn(Logger, 'warning').mockImplementation(() => {});
      vi.spyOn(Logger, 'info').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it.each<[string, BudgetRule, string]>([
      ['neither max nor min', {metric: 'value'}, 'at least one of "max" or "min" is required'],
      ['max less than min', {metric: 'value', max: 1, min: 2}, '"max" must not be less than "min"'],
      ['empty metric', {metric: '', max: 1}, '"metric" must be a non-empty string'],
    ])('should throw on invalid rule with %s', (_, rule, message) => {
      expect(() => createReporter({rules: [rule]})).toThrow(message);
    });

    it('should capture final metrics in onTestEnd and onStepEnd', async () => {
      const reporter = createReporter({rules: [{metric: 'largestContentfulPaint', max: 2500}]});
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      mockMetricsEngine.getMetric.mockResolvedValue([{metric: {largestContentfulPaint: 3000, heap: 'large'}}]);
      internals(reporter).options.browsers.chromium!.onTestStep = {metrics: [new nativeChromiumObservers.usedJsHeapSize()]};

      await reporter.onTestEnd(mockTestCase, mockTestResult);
      await reporter.onStepEnd(mockTestCase, mockTestResult, mockTestStep);

      expect(getBudgetStore(reporter)).toEqual([
        {name: 'title > path', metric: {largestContentfulPaint: 3000}},
        {name: 'title > path', metric: {largestContentfulPaint: 3000}},
        {name: 'file > path', metric: {largestContentfulPaint: 3000}},
      ]);
    });

    it('should not capture metrics without budgets', async () => {
      const reporter = createReporter(undefined);
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      mockMetricsEngine.getMetric.mockResolvedValue([{metric: {largestContentfulPaint: 3000}}]);

      await reporter.onTestEnd(mockTestCase, mockTestResult);

      expect(getBudgetStore(reporter)).toHaveLength(0);
    });

    it('should fail the run on violation', async () => {
      const reporter = createReporter({rules: [{metric: 'value', max: 5}]});
      getBudgetStore(reporter).push({name: 'X', metric: {value: 10}});
      const result = buildResult('passed');

      expect(await reporter.onEnd(result)).toEqual({status: 'failed'});
      expect(result.status).toEqual('failed');
      expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Budget violation'));
    });

    it('should keep the run passing when budgets are satisfied', async () => {
      const reporter = createReporter({rules: [{metric: 'value', max: 50}]});
      getBudgetStore(reporter).push({name: 'X', metric: {value: 10}});
      const result = buildResult('passed');

      expect(await reporter.onEnd(result)).toEqual({status: 'passed'});
      expect(errorSpy).not.toHaveBeenCalled();
    });

    it('should skip evaluation without budgets', async () => {
      const reporter = createReporter(undefined);

      expect(await reporter.onEnd(buildResult('passed'))).toEqual({status: 'passed'});
    });

    it('should only warn on violation with onViolation warn', async () => {
      const reporter = createReporter({rules: [{metric: 'value', max: 5}], onViolation: 'warn'});
      getBudgetStore(reporter).push({name: 'X', metric: {value: 10}});
      const result = buildResult('passed');

      await reporter.onEnd(result);

      expect(result.status).toEqual('passed');
      expect(warningSpy).toHaveBeenCalledWith(expect.stringContaining('Budget violation'));
    });

    it('should not override an interrupted run', async () => {
      const reporter = createReporter({rules: [{metric: 'value', max: 5}]});
      getBudgetStore(reporter).push({name: 'X', metric: {value: 10}});
      const result = buildResult('interrupted');

      await reporter.onEnd(result);

      expect(result.status).toEqual('interrupted');
    });

    it('should enforce budgets when closing presenters fails', async () => {
      presenter.close.mockRejectedValue(new Error('close failed'));
      const reporter = createReporter({rules: [{metric: 'value', max: 5}]});
      getBudgetStore(reporter).push({name: 'X', metric: {value: 10}});
      const result = buildResult('passed');

      expect(await reporter.onEnd(result)).toEqual({status: 'failed'});
      expect(errorSpy).toHaveBeenCalledWith('Error writing report');
    });

    it('should delete reports on violation when deleteOnFailure is enabled', async () => {
      options.deleteOnFailure = true;
      const reporter = createReporter({rules: [{metric: 'value', max: 5}]});
      getBudgetStore(reporter).push({name: 'X', metric: {value: 10}});

      await reporter.onEnd(buildResult('passed'));

      expect(presenter.delete).toHaveBeenCalled();
    });

    it('should close presenters when evaluation fails', async () => {
      const reporter = createReporter({rules: [{metric: 'value', max: 5}]});
      getBudgetStore(reporter).push(null as unknown as BudgetSample);
      const result = buildResult('passed');

      await reporter.onEnd(result);

      expect(result.status).toEqual('passed');
      expect(errorSpy).toHaveBeenCalledWith('Error evaluating budgets', expect.any(String));
      expect(presenter.close).toHaveBeenCalled();
    });
  });

  describe('workers', () => {
    const resultOf = (parallelIndex: number): TestResult => ({...mockTestResult, parallelIndex});
    const projectTest = (id: string, args: string[]) => ({
      ...mockTestCase,
      id,
      parent: {...mockSuite, project: () => ({use: {defaultBrowserType: 'chromium', launchOptions: {args: ['--headless', ...args]}}})},
    }) as unknown as TestCase;

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should measure every worker with its own browser connection and port', async () => {
      const reporter = new PlaywrightPerformanceReporter({...options, debuggingPort: {perWorker: true}});
      const firstEngine = new MetricsEngineFixture();
      const secondEngine = new MetricsEngineFixture();
      internals(reporter).metricsEngine = firstEngine;
      internals(reporter).workers.set(1, {metricsEngine: secondEngine});
      for (const engine of [firstEngine, secondEngine]) {
        engine.getBrowser.mockReturnValue('chromium');
        engine.getMetric.mockResolvedValue([{metric: {}}]);
      }

      await reporter.onTestBegin(projectTest('first', ['--remote-debugging-port=9300']), resultOf(0));
      await reporter.onTestBegin(projectTest('second', ['--remote-debugging-port=9300']), resultOf(1));

      expect(firstEngine.setupBrowser).toHaveBeenCalledWith('chromium', {defaultBrowserType: 'chromium', launchOptions: {args: ['--headless', '--remote-debugging-port=9300']}}, undefined);
      expect(secondEngine.setupBrowser).toHaveBeenCalledWith('chromium', {defaultBrowserType: 'chromium', launchOptions: {args: ['--headless', '--remote-debugging-port=9301']}}, undefined);
      expect(firstEngine.getMetric).toHaveBeenCalledTimes(2);
      expect(secondEngine.getMetric).toHaveBeenCalledTimes(2);

      // Steps of the second test are measured in the browser of the second worker
      firstEngine.getMetric.mockClear();
      secondEngine.getMetric.mockClear();
      await reporter.onStepBegin(projectTest('second', []), resultOf(1), {...mockTestStep, category: 'test.step'} as TestStep);
      expect(firstEngine.getMetric).not.toHaveBeenCalled();
      expect(internals(reporter).workers.get(1)?.latestCaseId).toBe('second');
    });

    it('should use the configured base port', () => {
      const reporter = new PlaywrightPerformanceReporter({...options, debuggingPort: {perWorker: true, base: 10_000}});

      expect(internals(reporter).withDebuggingPort({launchOptions: {args: []}}, resultOf(2))).toEqual({launchOptions: {args: ['--remote-debugging-port=10002']}});
      expect(internals(reporter).withDebuggingPort({}, resultOf(0))).toEqual({launchOptions: {args: ['--remote-debugging-port=10000']}});
    });

    it('should share the connection of the first worker without perWorker', () => {
      const reporter = new PlaywrightPerformanceReporter(options);
      const details = {launchOptions: {args: ['--remote-debugging-port=9222']}};

      expect(internals(reporter).getWorker(resultOf(3))).toBe(internals(reporter).getWorker(resultOf(0)));
      expect(internals(reporter).withDebuggingPort(details, resultOf(3))).toBe(details);
    });

    it('should stop every sampling interval of a step', async () => {
      vi.useFakeTimers();
      const reporter = new PlaywrightPerformanceReporter({
        ...options,
        browsers: {
          chromium: {
            sampling: {
              metrics: [
                {samplingTimeoutInMilliseconds: 10, metric: new nativeChromiumObservers.usedJsHeapSize()},
                {samplingTimeoutInMilliseconds: 10, metric: new nativeChromiumObservers.totalJsHeapSize()},
              ],
            },
          },
        },
      });
      internals(reporter).metricsEngine = mockMetricsEngine;
      mockMetricsEngine.getMetric.mockResolvedValue([]);
      const results = internals(reporter).createTestPerformance('1f', '2f', 'step');

      await internals(reporter).executeSamplingMetrics(results, '1f', '2f', 'onTestStep', 'chromium');
      internals(reporter).destroySamplingRunner('1f', '2f', 'onTestStep');
      await vi.advanceTimersByTimeAsync(100);

      expect(mockMetricsEngine.getMetric).not.toHaveBeenCalled();
    });
  });

  describe('fixture mode', () => {
    const chunk = (stepId: string, value: number) => ({
      // eslint-disable-next-line @typescript-eslint/naming-convention -- id of the test case
      '1f': {
        [stepId]: {
          name: stepId, startMetrics: [], stopMetrics: [{metric: {largestContentfulPaint: value}}], samplingMetrics: [], startMeasurement: 0, endMeasurement: 0,
        },
      },
    });
    const withAttachment = (body: string | undefined): TestResult => ({
      ...mockTestResult,
      attachments: [{name: 'playwright-performance-reporter', contentType: 'application/json', body: body === undefined ? undefined : Buffer.from(body)}],
    });

    let presenter: {write: Mock; close: Mock; delete: Mock};
    let reporter: PlaywrightPerformanceReporter;

    beforeEach(() => {
      presenter = {
        write: vi.fn().mockResolvedValue(true),
        close: vi.fn().mockResolvedValue(true),
        delete: vi.fn().mockResolvedValue(true),
      };
      reporter = new PlaywrightPerformanceReporter({
        ...options, mode: 'fixture', presenters: [presenter], budgets: {rules: [{metric: 'largestContentfulPaint', max: 2500}]},
      });
      internals(reporter).metricsEngine = mockMetricsEngine;
      vi.spyOn(Logger, 'info').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should not measure in the test runner', async () => {
      const testCase = {...mockTestCase, parent: {...mockSuite, project: () => ({use: {defaultBrowserType: 'chromium'}})}} as unknown as TestCase;

      await reporter.onTestBegin(testCase, mockTestResult);
      await reporter.onStepBegin(testCase, mockTestResult, mockTestStep);
      await reporter.onStepEnd(testCase, mockTestResult, mockTestStep);

      expect(mockMetricsEngine.setupBrowser).not.toHaveBeenCalled();
      expect(mockMetricsEngine.getMetric).not.toHaveBeenCalled();
      expect(presenter.write).not.toHaveBeenCalled();
    });

    it('should forward the attached chunks in order and evaluate budgets on them', async () => {
      const chunks = [chunk('a', 1000), chunk('b', 3000)];

      await reporter.onTestEnd(mockTestCase, withAttachment(JSON.stringify(chunks)));
      const {status} = await reporter.onEnd({status: 'passed', startTime: new Date(0), duration: 0}) as {status: string};

      expect(presenter.write.mock.calls).toEqual([[chunks[0]], [chunks[1]]]);
      expect(status).toBe('failed');
      expect(mockMetricsEngine.destroy).not.toHaveBeenCalled();
    });

    it('should group the budget samples of the attached chunks by the test name', async () => {
      await reporter.onTestEnd(mockTestCase, withAttachment(JSON.stringify([chunk('a', 1000)])));

      expect(internals(reporter).budgetStore).toEqual([{name: 'a', testName: 'title > path', metric: {largestContentfulPaint: 1000}}]);
    });

    it('should ignore tests without measurements and log invalid ones', async () => {
      const errorSpy = vi.spyOn(Logger, 'error').mockImplementation(() => {});

      await reporter.onTestEnd(mockTestCase, mockTestResult);
      await reporter.onTestEnd(mockTestCase, withAttachment(undefined));
      await reporter.onTestEnd(mockTestCase, withAttachment('{not json'));
      await reporter.onTestEnd(mockTestCase, withAttachment('{"a": 1}'));

      expect(presenter.write).not.toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledTimes(2);
    });

    it('should finish running hooks before closing the presenters', async () => {
      let releaseWrite = () => {};
      presenter.write.mockImplementationOnce(async () => new Promise(resolve => {
        releaseWrite = () => {
          resolve(true);
        };
      }));

      // Playwright doesn't await onTestEnd, e.g. when merging reports
      void reporter.onTestEnd(mockTestCase, withAttachment(JSON.stringify([chunk('a', 1000)])));
      const end = reporter.onEnd({status: 'passed', startTime: new Date(0), duration: 0});
      await new Promise(setImmediate);
      expect(presenter.close).not.toHaveBeenCalled();

      releaseWrite();
      await end;
      expect(presenter.close).toHaveBeenCalled();
    });
  });

  describe('conditions', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    const createReporter = (browsers: Options['browsers']) => {
      const reporter = new PlaywrightPerformanceReporter({...options, browsers});
      internals(reporter).metricsEngine = mockMetricsEngine;
      return reporter;
    };

    it('should throw on invalid conditions', () => {
      expect(() => createReporter({chromium: {conditions: {cpuSlowdown: 0}}})).toThrow('Invalid conditions');
    });

    it('should ignore conditions for other browsers than chromium', () => {
      const warningSpy = vi.spyOn(Logger, 'warning').mockImplementation(() => {});
      const reporter = createReporter({webkit: {conditions: {cpuSlowdown: 4}}});

      expect(internals(reporter).conditions).toEqual({});
      expect(warningSpy).toHaveBeenCalledWith('Conditions are only supported for chromium and are ignored for webkit');
    });

    it('should pass the conditions to the browser and record them on the test', async () => {
      const reporter = createReporter({chromium: {conditions: {cpuSlowdown: 4}}});
      const testCase = {...mockTestCase, parent: {...mockSuite, project: () => ({use: {defaultBrowserType: 'chromium'}})}} as unknown as TestCase;
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      mockMetricsEngine.getMetric.mockResolvedValue([]);

      await reporter.onTestBegin(testCase, mockTestResult);

      const conditions = internals(reporter).conditions.chromium;
      expect(conditions).toEqual(expect.objectContaining({cpuSlowdown: 4, description: 'CPU 4x slowdown'}));
      expect(mockMetricsEngine.setupBrowser).toHaveBeenCalledWith('chromium', {defaultBrowserType: 'chromium'}, conditions);
      const [[chunk]] = (options.presenters![0].write as Mock).mock.calls as Array<[Record<string, Record<string, {conditions?: unknown}>>]>;
      expect(chunk['1f'].TEST_CASE_PARENT.conditions).toBe(conditions);
    });
  });

  describe('step selection', () => {
    it('should throw on invalid steps', () => {
      expect(() => new PlaywrightPerformanceReporter({...options, steps: {categories: ['unknown' as 'hook']}})).toThrow('Invalid steps');
    });

    it('should warn about categories the fixture mode does not measure', () => {
      const warningSpy = vi.spyOn(Logger, 'warning').mockImplementation(() => {});

      // oxlint-disable-next-line no-new -- the constructor warns, which is what is tested
      new PlaywrightPerformanceReporter({...options, mode: 'fixture', steps: {categories: ['test.step', 'pw:api']}});

      expect(warningSpy).toHaveBeenCalledWith('The fixture mode only measures test.step(), the step categories pw:api are ignored');
      warningSpy.mockRestore();
    });

    it('should measure the selected Playwright API steps', async () => {
      const reporter = new PlaywrightPerformanceReporter({...options, steps: {categories: ['pw:api'], titlePattern: 'Navigate to *'}});
      internals(reporter).metricsEngine = mockMetricsEngine;
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      internals(reporter).executeMetrics = vi.fn();
      const navigation: TestStep = {
        ...mockTestStep, category: 'pw:api', title: 'Navigate to "/"', titlePath: () => ['Navigate to "/"'],
      };
      const click: TestStep = {
        ...mockTestStep, category: 'pw:api', title: 'Click button', titlePath: () => ['Click button'],
      };

      await reporter.onStepBegin(mockTestCase, mockTestResult, navigation);
      await reporter.onStepBegin(mockTestCase, mockTestResult, click);
      await reporter.onStepBegin(mockTestCase, mockTestResult, {...mockTestStep, category: 'test.step'} as TestStep);

      expect(internals(reporter).executeMetrics).toHaveBeenCalledTimes(2);
      expect(internals(reporter).executeMetrics).toHaveBeenCalledWith(expect.anything(), '1f', expect.any(String), 'onTestStep', 'onStart', 'chromium');
    });
  });

  describe('executions', () => {
    it('should record the execution of a test and group its budget samples by the test name', async () => {
      const reporter = new PlaywrightPerformanceReporter({...options, budgets: {rules: [{metric: 'value', max: 1}]}});
      internals(reporter).metricsEngine = mockMetricsEngine;
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      mockMetricsEngine.getMetric.mockResolvedValue([{metric: {value: 2}}]);

      await reporter.onTestBegin({...mockTestCase, repeatEachIndex: 2} as TestCase, {...mockTestResult, retry: 1});
      await reporter.onTestEnd(mockTestCase, mockTestResult);

      const [[chunk]] = (options.presenters![0].write as Mock).mock.calls as Array<[Record<string, Record<string, {execution?: unknown}>>]>;
      expect(chunk['1f'].TEST_CASE_PARENT.execution).toEqual({repeatEachIndex: 2, retry: 1});
      expect(internals(reporter).budgetStore).toContainEqual({name: 'title > path', testName: 'title > path', metric: {value: 2}});
    });
  });

  describe('metadata and budget violations', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should write the metadata to the test', async () => {
      const reporter = new PlaywrightPerformanceReporter({...options, metadata: {release: '1.2.3'}});
      internals(reporter).metricsEngine = mockMetricsEngine;
      mockMetricsEngine.getBrowser.mockReturnValue('chromium');
      mockMetricsEngine.getMetric.mockResolvedValue([]);

      await reporter.onTestBegin(mockTestCase, mockTestResult);

      const [[chunk]] = (options.presenters![0].write as Mock).mock.calls as Array<[Record<string, Record<string, {metadata?: Record<string, string>}>>]>;
      expect(chunk['1f'].TEST_CASE_PARENT.metadata).toEqual(expect.objectContaining({release: '1.2.3', node: process.version}));
    });

    it('should pass the budget violations to the presenters before closing them', async () => {
      vi.spyOn(Logger, 'error').mockImplementation(() => {});
      vi.spyOn(Logger, 'info').mockImplementation(() => {});
      const calls: string[] = [];
      const presenter: PresenterWriter = {
        write: vi.fn().mockResolvedValue(true),
        close: vi.fn(async () => {
          calls.push('close');
          return true;
        }),
        delete: vi.fn().mockResolvedValue(true),
        onBudgetViolations: vi.fn(async () => {
          calls.push('violations');
        }),
      };
      const withoutHook: PresenterWriter = {write: vi.fn(), close: vi.fn().mockResolvedValue(true), delete: vi.fn()};
      const reporter = new PlaywrightPerformanceReporter({
        ...options, presenters: [presenter, withoutHook], budgets: {rules: [{metric: 'value', max: 1}]},
      });
      internals(reporter).budgetStore.push({name: 'step', metric: {value: 2}});

      await reporter.onEnd({status: 'passed', startTime: new Date(0), duration: 0});

      expect(presenter.onBudgetViolations).toHaveBeenCalledWith([expect.objectContaining({metric: 'value', actual: 2, limit: 1})]);
      expect(calls).toEqual(['violations', 'close']);
    });

    it('should not pass violations without budgets', async () => {
      vi.spyOn(Logger, 'info').mockImplementation(() => {});
      const onBudgetViolations = vi.fn();
      const reporter = new PlaywrightPerformanceReporter({
        ...options, presenters: [{
          write: vi.fn(), close: vi.fn().mockResolvedValue(true), delete: vi.fn(), onBudgetViolations,
        }],
      });

      await reporter.onEnd({status: 'passed', startTime: new Date(0), duration: 0});

      expect(onBudgetViolations).not.toHaveBeenCalled();
    });
  });

  describe('performance score', () => {
    const page = (metric: Record<string, number>) => ({
      id: 'page-1', type: 'page', url: 'https://example.com', metric,
    });
    const stopOf = async (reporter: PlaywrightPerformanceReporter, metrics: unknown[][]) => {
      for (const resolved of metrics) {
        mockMetricsEngine.getMetric.mockResolvedValueOnce(resolved);
      }

      const results = internals(reporter).createTestPerformance('1f', 'step', 'step');
      internals(reporter).options = {...internals(reporter).options, browsers: {chromium: {onTestStep: {metrics: metrics.map(() => ({name: 'observer'}) as unknown as ChromiumMetricObserver)}}}};
      await internals(reporter).executeMetrics(results, '1f', 'step', 'onTestStep', 'onStop', 'chromium');
      return results['1f'].step.stopMetrics as Array<{id?: string; type?: string; metric: Record<string, unknown>}>;
    };

    it('should score every page from the metrics of all observers', async () => {
      const reporter = new PlaywrightPerformanceReporter({...options, scoring: {device: 'mobile'}});
      internals(reporter).metricsEngine = mockMetricsEngine;

      const stopMetrics = await stopOf(reporter, [
        [page({largestContentfulPaint: 4000, firstContentfulPaint: 3000, cumulativeLayoutShift: 0.25}), {id: 'worker', type: 'worker', metric: {largestContentfulPaint: 1}}],
        [page({totalBlockingTime: 600})],
      ]);

      expect(stopMetrics.at(-1)).toEqual({
        id: 'page-1', type: 'page', url: 'https://example.com', metric: {performanceScore: 50, performanceScoreMissing: 'speedIndex'},
      });
      expect(stopMetrics.filter(entry => 'performanceScore' in entry.metric)).toHaveLength(1);
    });

    it('should not score without enough inputs or when disabled', async () => {
      const reporter = new PlaywrightPerformanceReporter(options);
      internals(reporter).metricsEngine = mockMetricsEngine;
      const withoutInputs = await stopOf(reporter, [[page({largestContentfulPaint: 1000})]]);
      expect(withoutInputs.some(entry => 'performanceScore' in entry.metric)).toBe(false);

      const disabled = new PlaywrightPerformanceReporter({...options, scoring: false});
      internals(disabled).metricsEngine = mockMetricsEngine;
      const withoutScoring = await stopOf(disabled, [[page({largestContentfulPaint: 1000, totalBlockingTime: 0})]]);
      expect(withoutScoring.some(entry => 'performanceScore' in entry.metric)).toBe(false);
    });
  });
});
