import {
  type BudgetViolation,
  type ResultAccumulator,
} from './index.js';

export type PresenterWriter = {
  /**
   * Create new entry of an object
   *
   * @param content
   */
  write(content: ResultAccumulator): Promise<boolean>;

  /**
   * Finish json stream
   */
  close(): Promise<boolean>;

  /**
   * Delete created target
   */
  delete(): Promise<boolean>;

  /**
   * Receive the budget violations of the run, before `close` is called. Only called if budgets are configured.
   *
   * @param violations violations of all budget rules, empty if every budget is met
   */
  onBudgetViolations?(violations: BudgetViolation[]): Promise<void>;
};
