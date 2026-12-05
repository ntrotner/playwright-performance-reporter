import {
  type SupportedBrowsers,
  type HookOrder,
  type TargetMetric,
  type MetricObserver,
  type AppliedConditions,
} from '@test-metrics/core';
import {
  ChromiumDevelopmentTools,
} from '../browsers/chromium/index.js';
import {
  type BrowserClient,
} from '../browsers/client.js';
import {
  FirefoxDevelopmentTools,
} from '../browsers/firefox/index.js';
import {
  WebkitDevelopmentTools,
} from '../browsers/webkit/index.js';
import {
  type BrowserDeveloperToolsClient,
} from '../browsers/clients.interfaces.js';

export class MetricsEngine {
  /**
   * Client reference to the browser
   */
  private browser: BrowserClient | undefined;

  /**
   * Options for connection to the browser
   */
  private browserOptions: Record<string, any> = {};

  /**
   * Starts client
   *
   * @param browser which client to setup
   * @param options project settings of playwright, e.g. launch options
   * @param conditions throttling to apply to every target
   */
  public async setupBrowser(browser: SupportedBrowsers | string, options: Record<string, any>, conditions?: AppliedConditions) {
    this.browserOptions = options;

    switch (browser) {
      case 'chromium': {
        this.browser = new ChromiumDevelopmentTools(this.browserOptions, conditions);
        break;
      }

      case 'firefox': {
        this.browser = new FirefoxDevelopmentTools(this.browserOptions);
        break;
      }

      case 'webkit': {
        this.browser = new WebkitDevelopmentTools(this.browserOptions);
        break;
      }

      default: {
        this.browser = undefined;
        return false;
      }
    }

    await this.browser?.connect();
    return true;
  }

  /**
   * Use an already connected client, e.g. on CDP sessions opened by Playwright
   *
   * @param client connected browser client
   */
  public useBrowser(client: BrowserClient) {
    this.browser = client;
  }

  /**
   * Shutdown client
   */
  public destroy() {
    this.browser?.destroy();
    this.browser = undefined;
  }

  /**
   * Get current running client
   */
  public getBrowser(): SupportedBrowsers | undefined {
    return this.browser?.getBrowserName();
  }

  /**
   * Dispatches metric fetch from browser and return metric
   *
   * @param metric which metric to measure
   * @param hookOrder step to run
   */
  public async getMetric(metric: MetricObserver<BrowserDeveloperToolsClient[SupportedBrowsers]>, hookOrder: HookOrder): Promise<TargetMetric[] | undefined> {
    try {
      return await this.browser?.getMetric(metric, hookOrder);
    } catch {}

    return undefined;
  }
}
