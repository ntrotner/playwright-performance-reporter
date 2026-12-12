import {
  vi,
} from 'vitest';

export class MetricsEngineFixture {
  public setupBrowser = vi.fn();
  public destroy = vi.fn();
  public getBrowser = vi.fn();
  public getMetric = vi.fn();
  public runCustomMetric = vi.fn();
}
