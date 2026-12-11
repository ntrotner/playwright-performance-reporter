import {
  vi,
} from 'vitest';

export class LockFixture {
  public lock = vi.fn(() => () => {});
  public isLocked = vi.fn(() => false);
  public notifyOnUnlock = vi.fn(async () => {});
}
