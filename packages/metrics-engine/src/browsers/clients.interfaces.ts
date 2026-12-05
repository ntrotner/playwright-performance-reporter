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
