import {
  type ResultAccumulator,
} from '../../../types';

/**
 * Whether parsed json has the shape of a chunk: an object of tests, but no array.
 * The steps of the tests are checked where they're read.
 *
 * @param value parsed json
 */
export function isResultAccumulator(value: unknown): value is ResultAccumulator {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
