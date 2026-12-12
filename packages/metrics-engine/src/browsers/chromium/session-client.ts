import type CDP from 'chrome-remote-interface';
import {
  type AppliedConditions,
  type MetricObserver,
} from '@test-metrics/core';
import {
  ChromiumDevelopmentTools,
} from './client';

/**
 * Minimal shape of a Playwright `CDPSession`
 */
export type CdpSessionLike = {
  send(method: string, parameters?: Record<string, unknown>): Promise<unknown>;
  on(event: string, listener: (parameters: unknown) => void): unknown;
  off(event: string, listener: (parameters: unknown) => void): unknown;
};

/**
 * Whether a value can be used as CDP session, e.g. a Playwright `CDPSession`, whose typings only accept known events
 *
 * @param session CDP session
 */
export function isCdpSessionLike(session: unknown): session is CdpSessionLike {
  return typeof session === 'object' && session !== null && 'send' in session && 'on' in session && 'off' in session
    && typeof session.send === 'function' && typeof session.on === 'function' && typeof session.off === 'function';
}

/**
 * Callback of a command in the style of `chrome-remote-interface`
 */
type CommandCallback = (error: boolean, response: unknown) => void;

/**
 * Whether the argument of a domain member is an event listener, else it holds the parameters of a command
 *
 * @param argument argument of `client.Domain.member(argument)`
 */
function isListener(argument: unknown): argument is (parameters: unknown) => void {
  return typeof argument === 'function';
}

/**
 * Whether the argument of a domain member holds the parameters of a command, which are optional
 *
 * @param argument argument of `client.Domain.member(argument)`
 */
function isParameters(argument: unknown): argument is Record<string, unknown> | undefined {
  return argument === undefined || (typeof argument === 'object' && argument !== null);
}

/**
 * Whether a value can be used like a `chrome-remote-interface` client, which is checked by its raw `send` and `on`
 *
 * @param value proxy of a CDP session
 */
function isCdpClient(value: unknown): value is CDP.Client {
  return typeof value === 'object' && value !== null && 'send' in value && 'on' in value && typeof value.send === 'function' && typeof value.on === 'function';
}

/**
 * Make a Playwright CDP session usable like a `chrome-remote-interface` client, which observers expect:
 * - `client.send(method, parameters?, callback?)` resolves a promise or calls the callback
 * - `client.Domain.command(parameters?)` sends the command
 * - `client.Domain.event(listener)` subscribes to the event and returns an unsubscribe function
 * - `client.on(event, listener)` subscribes to an event
 *
 * @param session CDP session of a page
 */
export function createCdpSessionClient(session: CdpSessionLike): CDP.Client {
  const send = (method: string, parametersOrCallback?: Record<string, unknown> | CommandCallback, callback?: CommandCallback): Promise<unknown> | undefined => {
    const parameters = typeof parametersOrCallback === 'function' ? undefined : parametersOrCallback;
    const done = typeof parametersOrCallback === 'function' ? parametersOrCallback : callback;
    if (!done) {
      return session.send(method, parameters);
    }

    void (async () => {
      try {
        done(false, await session.send(method, parameters));
      } catch (error: unknown) {
        done(true, error);
      }
    })();

    return undefined;
  };

  const subscribe = (event: string, listener: (parameters: unknown) => void) => {
    session.on(event, listener);
    return () => session.off(event, listener);
  };

  const domain = (name: string) => new Proxy({}, {
    get: (_, member) => (argument?: unknown): (() => unknown) | Promise<unknown> => {
      if (isListener(argument)) {
        return subscribe(`${name}.${String(member)}`, argument);
      }

      return isParameters(argument)
        ? session.send(`${name}.${String(member)}`, argument)
        : Promise.reject(new TypeError(`Invalid parameters of ${name}.${String(member)}`));
    },
  });

  const client: unknown = new Proxy({send, on: subscribe}, {
    get(target, property) {
      if (property in target) {
        const member: unknown = Reflect.get(target, property);
        return member;
      }

      // Promise resolution checks `then`, which must not look like a CDP domain
      if (typeof property !== 'string' || property === 'then' || !/^[A-Z]/.test(property)) {
        return undefined;
      }

      return domain(property);
    },
  });

  if (!isCdpClient(client)) {
    throw new TypeError('The CDP session client needs send and on');
  }

  return client;
}

/**
 * Type of the virtual target of `withPerformance`, which holds what Playwright recorded, e.g. the requests of a test
 */
export const playwrightTargetType = 'playwright';

/**
 * Chromium client on CDP sessions that were opened by Playwright, instead of a remote debugging port
 */
export class ChromiumSessionDevelopmentTools extends ChromiumDevelopmentTools {
  /**
   * @param conditions throttling to apply to every page that is added
   */
  constructor(conditions?: AppliedConditions) {
    super({}, conditions);
  }

  /**
   * Targets are added by the owner of the sessions, so there is nothing to discover
   */
  public override async connect(): Promise<void> {}

  /**
   * Measure a target from now on
   *
   * @param target metadata of the target, e.g. id and url
   * @param client client of the target
   */
  public addTarget(target: Pick<CDP.Target, 'id' | 'type' | 'url'>, client: CDP.Client): void {
    this.clients[target.id] = client;
    this.targets[target.id] = target;
  }

  /**
   * Apply the throttling conditions to a page, before it is added and measured for the first time
   *
   * @param client client of the page
   * @param url current url of the page
   */
  public async throttlePage(client: CDP.Client, url: string): Promise<void> {
    await this.applyConditions(client, {type: 'page', url});
  }

  /**
   * Update the metadata of a target, e.g. after a navigation
   *
   * @param targetId id of the target
   * @param target changed metadata
   */
  public updateTarget(targetId: string, target: Partial<CDP.Target>): void {
    if (this.targets[targetId]) {
      Object.assign(this.targets[targetId], target);
    }
  }

  /**
   * Observers of recordings of Playwright run on the recording target, all others on the pages
   *
   * @param metric observer to measure
   */
  protected override targetsFor(metric: MetricObserver<CDP.Client>): string[] {
    const isPlaywrightObserver = metric.capabilities?.includes('playwright') ?? false;
    return Object.keys(this.clients).filter(targetId => (this.targets[targetId]?.type === playwrightTargetType) === isPlaywrightObserver);
  }
}

/**
 * Client of the virtual target of `withPerformance`. The target has no page, so every command fails,
 * also commands with a callback like the `IO.close` when the target is destroyed.
 */
export function createRecordingClient(): CDP.Client {
  return createCdpSessionClient({
    async send(method: string) {
      throw new Error(`${method} is not available, the recording target has no page`);
    },
    on() {},
    off() {},
  });
}
