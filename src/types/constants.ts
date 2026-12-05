export const testCaseParent = 'TEST_CASE_PARENT';

/**
 * Port the browser of the first worker listens on, unless configured otherwise
 */
export const defaultDebuggingPort = 9222;

/**
 * Categories of Playwright steps that can be measured
 */
export const stepCategories = ['test.step', 'pw:api', 'expect', 'fixture', 'hook'] as const;
export type StepCategory = typeof stepCategories[number];
