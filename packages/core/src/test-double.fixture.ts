/**
 * Type a test double as the value it stands in for, e.g. a partial fake of a client,
 * an asymmetric matcher of `expect` or an invalid value for an error path.
 * Specs don't assert types themselves, so the only unchecked assertion is here.
 *
 * @param double fake, matcher or invalid value
 */
export function fake<T>(double: unknown): T {
  return double as T;
}
