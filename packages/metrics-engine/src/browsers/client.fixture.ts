import {
  vi,
} from 'vitest';

export class BrowserClientFixture {
  public getMetric = vi.fn();
  public destroy = vi.fn();
  public getBrowserName = vi.fn();
  public runCustomObserver = vi.fn();
}
