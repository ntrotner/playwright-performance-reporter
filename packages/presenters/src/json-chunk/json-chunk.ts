import {
  once,
} from 'node:events';
import path from 'node:path';
import fs, {
  type WriteStream,
} from 'node:fs';
import {
  type PresenterWriter,
  type ResultAccumulator,
  Logger,
} from '@test-metrics/core';
import {
  type JsonChunkPresenterOptions,
} from './json-chunk.interfaces.js';

/**
 * Write JSON chunks in an array of entries
 */
export class JsonChunkPresenter implements PresenterWriter {
  /**
   * Locator where to store the output
   */
  private readonly filePath: string | undefined;

  /**
   * Status whether writer is usable
   */
  private isClosed = false;

  /**
   * File writer
   */
  private readonly fileStream: WriteStream;

  /**
   * Whether an entry was written: the first one opens the array, the others are separated by a comma
   */
  private hasEntries = false;

  constructor(options: JsonChunkPresenterOptions) {
    this.filePath = path.join(options.outputDir, options.outputFile);
    this.fileStream = fs.createWriteStream(this.filePath, {flags: 'w'});
  }

  /**
   * Create new entry of an object, that is serializable.
   *
   * @param content
   */
  public async write(content: ResultAccumulator): Promise<boolean> {
    if (this.isClosed) {
      return false;
    }

    let json: string;
    try {
      json = JSON.stringify(content);
    } catch (error) {
      Logger.error(String(error));
      return false;
    }

    const chunk = `${this.hasEntries ? ',' : '['}${json}`;
    this.hasEntries = true;
    if (!this.fileStream.write(chunk)) {
      await once(this.fileStream, 'drain');
    }

    return true;
  }

  /**
   * Finish json stream
   */
  public async close(): Promise<boolean> {
    if (this.fileStream.writableEnded) {
      return true;
    }

    this.isClosed = true;
    return new Promise(resolve => {
      try {
        this.fileStream.end(this.hasEntries ? ']' : '[]');
        this.fileStream.once('finish', () => {
          resolve(true);
        });
      } catch (error) {
        Logger.error(String(error));
        resolve(false);
      }
    });
  }

  /**
   * Delete created file
   */
  public async delete(): Promise<boolean> {
    try {
      await this.close();
    } catch {
      return false;
    }

    if (this.filePath) {
      fs.rmSync(this.filePath, {maxRetries: 5, retryDelay: 500});
      return true;
    }

    return false;
  }
}
