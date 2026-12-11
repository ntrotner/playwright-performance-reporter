import type CDP from 'chrome-remote-interface';

export {type default as CDP} from 'chrome-remote-interface';

/**
 * Supported browser dev tool clients
 */
export type BrowserDeveloperToolsClient = {
  chromium: CDP.Client;
  webkit: Record<string, unknown>;
  firefox: Record<string, unknown>;
};

/**
 * Settings of a Playwright project (its `use`) the browser clients connect with, e.g. the debugging port in the launch arguments
 */
export type ProjectSettings = Record<string, unknown> & {
  launchOptions?: {args?: string[]};
};
