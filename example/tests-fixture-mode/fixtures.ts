import {test as base} from '@playwright/test';
import {withPerformance} from 'playwright-performance-reporter/fixture';
import {performanceOptions} from '../performance-options.fixture-mode';

// Measures every test inside its worker, no debugging port needed
export const test = withPerformance(base, performanceOptions);
export {expect} from '@playwright/test';
