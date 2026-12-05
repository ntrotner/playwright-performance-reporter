/**
 * Request of a page or of the API request context, as recorded by Playwright
 */
export type RecordedRequest = {
  url: string;
  method: string;

  /**
   * HTTP status, 0 if the request failed
   */
  status: number;

  /**
   * Resource type of a page request, e.g. `document`, `fetch`, or `api` for the API request context
   */
  resourceType: string;

  /**
   * Wall time of the start in milliseconds since epoch
   */
  startTime: number;

  /**
   * Milliseconds until the response was received completely
   */
  duration: number;

  /**
   * Milliseconds from sending the request until the first byte of the response, if known
   */
  timeToFirstByte?: number;
  failed: boolean;
  api: boolean;
};
