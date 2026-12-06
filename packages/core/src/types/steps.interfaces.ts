import {
  type stepCategories,
} from './steps.consts.js';

export type StepCategory = typeof stepCategories[number];

/**
 * Select the steps to measure
 */
export type StepSelection = {
  /**
   * Step categories to measure, e.g. `pw:api` for Playwright API calls like navigations. Defaults to `['test.step']`.
   * The fixture mode only measures `test.step()`.
   */
  categories?: StepCategory[];

  /**
   * Glob pattern (supports `*` and `?`) matched against the title of the step. Defaults to `'*'`.
   */
  titlePattern?: string;

  /**
   * Also measure selected steps within other selected steps. Defaults to false,
   * e.g. a navigation within a measured `test.step()` is not measured on its own.
   * `test.step()` blocks are always measured, also nested ones.
   */
  nested?: boolean;
};
