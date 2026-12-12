import {
  Stream,
} from 'node:stream';

/**
 * Events for lock status
 */
enum LockEvents {
  lock,
  unlock,
}

/**
 * Exclusive Lock for a Resource
 */
export class Lock {
  /**
   * Stream of lock status
   */
  private readonly lockStatus = new Stream().setMaxListeners(0);

  /**
   * Track status of lock
   */
  private locked = false;

  /**
   * Requests a lock
   *
   * @returns callback for unlock or false if lock couldn't be performed
   */
  public lock(): (() => void) | false {
    if (this.locked) {
      return false;
    }

    this.locked = true;
    this.lockStatus.emit('event', LockEvents.lock);
    return () => {
      this.unlock();
    };
  }

  /**
   * Get current lock status
   *
   * @returns lock status
   */
  public isLocked(): boolean {
    return this.locked;
  }

  /**
   * Notify caller about unlock status.
   * Does not guarantee that lock can be performed.
   *
   * @returns Promise to notify about unlock event
   */
  public async notifyOnUnlock(): Promise<void> {
    return new Promise(resolve => {
      const callback = (status: LockEvents | undefined) => {
        if (status === LockEvents.unlock) {
          this.lockStatus.removeListener('event', callback);
          resolve();
        }
      };

      this.lockStatus.on('event', callback);
    });
  }

  /**
   * Emit unlock event
   */
  private unlock() {
    this.locked = false;
    this.lockStatus.emit('event', LockEvents.unlock);
  }
}
