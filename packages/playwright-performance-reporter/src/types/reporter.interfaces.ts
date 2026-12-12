import type {
  FullProject,
  TestCase,
  TestResult,
  TestStep,
} from '@playwright/test/reporter';

/**
 * Parts of a test the reporter reads, so `withPerformance` can report the test of its worker
 */
export type ReportedTestCase = Pick<TestCase, 'id' | 'repeatEachIndex' | 'titlePath'> & {
  parent: {
    project(): Pick<FullProject, 'use'> | undefined;
  };
};

/**
 * Parts of a test result the reporter reads
 */
export type ReportedTestResult = Pick<TestResult, 'parallelIndex' | 'retry' | 'attachments'>;

/**
 * Parts of a step the reporter reads
 */
export type ReportedTestStep = Pick<TestStep, 'category' | 'title' | 'titlePath' | 'startTime'> & {
  parent?: ReportedTestStep;
};
