import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  isResultAccumulator,
} from '.';

describe('Result accumulator helpers', () => {
  describe('isResultAccumulator', () => {
    it('should accept an object of tests', () => {
      expect(isResultAccumulator({})).toBe(true);
      expect(isResultAccumulator({case: {step: {name: 'test'}}})).toBe(true);
    });

    it.each([
      ['null', null],
      ['a list', [{case: {}}]],
      ['a number', 1],
      ['a string', 'chunk'],
    ])('should reject %s', (_, value) => {
      expect(isResultAccumulator(value)).toBe(false);
    });
  });
});
