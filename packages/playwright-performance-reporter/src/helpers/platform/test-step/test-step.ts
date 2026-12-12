import {
  md5,
  sanitizeStringInput,
} from '@test-metrics/core';
import {
  type ReportedTestStep,
} from '../../../types/reporter.interfaces';

/**
 * Get id and name from test hierarchy
 *
 * @param testStep step from test suite
 */
export function buildTestStepIdentifier(testStep: ReportedTestStep): {id: string; name: string} {
  const customName = testStep.titlePath().join(' > ');
  const customId = md5(customName + String(testStep.startTime));

  return {id: sanitizeStringInput(customId), name: sanitizeStringInput(customName)};
}
