/* eslint-disable @typescript-eslint/naming-convention -- the test data uses the result keys of the reporter */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import {
  type PresenterWriter,
  type ResultAccumulator,
} from '@test-metrics/core';
import {
  nativePresenters,
} from '../index.js';

describe('Json chunk presenter', () => {
  describe('JsonChunkPresenter', () => {
    let jsonChunkWriter: PresenterWriter;
    let outputDir: string;

    beforeEach(() => {
      outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'json-chunk-presenter-'));
      jsonChunkWriter = new nativePresenters.jsonChunkPresenter({outputDir, outputFile: 'output.json'});
    });

    afterEach(async () => {
      await jsonChunkWriter.close();
      fs.rmSync(outputDir, {recursive: true, force: true});
    });

    it('should write to file', async () => {
      const success = await jsonChunkWriter.write({key: {TEST_PARENT_KEY: {}}} as unknown as ResultAccumulator);
      await jsonChunkWriter.close();

      expect(success).toBe(true);
    });

    it('should fail when object is not serializable', async () => {
      const success = await jsonChunkWriter.write({key: 2n} as unknown as ResultAccumulator);
      await jsonChunkWriter.close();

      expect(success).toEqual(false);
    });

    it('should delete file', async () => {
      await jsonChunkWriter.write({key: {TEST_PARENT_KEY: {}}} as unknown as ResultAccumulator);
      await new Promise(resolve => {
        setTimeout(resolve, 2000);
      });
      const success = await jsonChunkWriter.delete();

      expect(success).toEqual(true);
    });
  });
});

