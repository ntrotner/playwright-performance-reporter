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

    it('should write the entries as one JSON array, in the order they were written', async () => {
      await jsonChunkWriter.write({first: {TEST_PARENT_KEY: {value: 1}}} as unknown as ResultAccumulator);
      await jsonChunkWriter.write({second: {TEST_PARENT_KEY: {value: 2}}} as unknown as ResultAccumulator);
      await jsonChunkWriter.close();

      expect(fs.readFileSync(path.join(outputDir, 'output.json'), 'utf8')).toBe('[{"first":{"TEST_PARENT_KEY":{"value":1}}},{"second":{"TEST_PARENT_KEY":{"value":2}}}]');
    });

    it('should write an empty array without entries', async () => {
      await jsonChunkWriter.close();

      expect(fs.readFileSync(path.join(outputDir, 'output.json'), 'utf8')).toBe('[]');
    });

    it('should leave out an entry that is not serializable and keep the file valid JSON', async () => {
      await jsonChunkWriter.write({key: 2n} as unknown as ResultAccumulator);
      await jsonChunkWriter.write({key: {TEST_PARENT_KEY: {value: 1}}} as unknown as ResultAccumulator);
      await jsonChunkWriter.write({key: 3n} as unknown as ResultAccumulator);
      await jsonChunkWriter.close();

      expect(JSON.parse(fs.readFileSync(path.join(outputDir, 'output.json'), 'utf8'))).toEqual([{key: {TEST_PARENT_KEY: {value: 1}}}]);
    });

    it('should wait for the file to drain and keep every entry of large writes', async () => {
      // Each entry exceeds the buffer of the file stream, so every write waits for the drain
      const large = 'x'.repeat(256 * 1024);
      const results = await Promise.all([1, 2, 3].map(async value => jsonChunkWriter.write({[`entry${value}`]: {TEST_PARENT_KEY: {large}}} as unknown as ResultAccumulator)));
      await jsonChunkWriter.close();

      expect(results).toEqual([true, true, true]);
      expect(JSON.parse(fs.readFileSync(path.join(outputDir, 'output.json'), 'utf8'))).toEqual([
        {entry1: {TEST_PARENT_KEY: {large}}},
        {entry2: {TEST_PARENT_KEY: {large}}},
        {entry3: {TEST_PARENT_KEY: {large}}},
      ]);
    });

    it('should refuse writes after close and close only once', async () => {
      await jsonChunkWriter.write({key: {TEST_PARENT_KEY: {}}} as unknown as ResultAccumulator);

      expect(await jsonChunkWriter.close()).toBe(true);
      expect(await jsonChunkWriter.write({late: {TEST_PARENT_KEY: {}}} as unknown as ResultAccumulator)).toBe(false);
      expect(await jsonChunkWriter.close()).toBe(true);
      expect(fs.readFileSync(path.join(outputDir, 'output.json'), 'utf8')).toBe('[{"key":{"TEST_PARENT_KEY":{}}}]');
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

