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
  fake,
} from '@test-metrics/core/fixtures';
import {
  nativePresenters,
} from '..';

/**
 * Chunk of the test `key` with one measurement
 *
 * @param key key of the test
 * @param name name of the measurement
 */
function chunk(key: string, name = key): ResultAccumulator {
  return {
    [key]: {
      TEST_PARENT_KEY: {
        name, startMeasurement: 1, endMeasurement: 2, startMetrics: [], stopMetrics: [], samplingMetrics: [],
      },
    },
  };
}

describe('Json chunk presenter', () => {
  describe('JsonChunkPresenter', () => {
    let jsonChunkWriter: PresenterWriter;
    let outputDir: string;

    const readOutput = () => fs.readFileSync(path.join(outputDir, 'output.json'), 'utf8');

    beforeEach(() => {
      outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'json-chunk-presenter-'));
      jsonChunkWriter = new nativePresenters.jsonChunkPresenter({outputDir, outputFile: 'output.json'});
    });

    afterEach(async () => {
      await jsonChunkWriter.close();
      fs.rmSync(outputDir, {recursive: true, force: true});
    });

    it('should write to file', async () => {
      const success = await jsonChunkWriter.write(fake<ResultAccumulator>({key: {TEST_PARENT_KEY: {}}}));
      await jsonChunkWriter.close();

      expect(success).toBe(true);
    });

    it('should fail when object is not serializable', async () => {
      const success = await jsonChunkWriter.write(fake<ResultAccumulator>({key: 2n}));
      await jsonChunkWriter.close();

      expect(success).toEqual(false);
    });

    it('should write the entries as one JSON array, in the order they were written', async () => {
      await jsonChunkWriter.write(chunk('first'));
      await jsonChunkWriter.write(chunk('second'));
      await jsonChunkWriter.close();

      expect(readOutput()).toBe('[{"first":{"TEST_PARENT_KEY":{"name":"first","startMeasurement":1,"endMeasurement":2,"startMetrics":[],"stopMetrics":[],"samplingMetrics":[]}}},'
        + '{"second":{"TEST_PARENT_KEY":{"name":"second","startMeasurement":1,"endMeasurement":2,"startMetrics":[],"stopMetrics":[],"samplingMetrics":[]}}}]');
    });

    it('should write an empty array without entries', async () => {
      await jsonChunkWriter.close();

      expect(readOutput()).toBe('[]');
    });

    it('should leave out an entry that is not serializable and keep the file valid JSON', async () => {
      const circular = chunk('circular');
      Object.assign(circular.circular.TEST_PARENT_KEY, {self: circular});

      expect(await jsonChunkWriter.write(circular)).toBe(false);
      expect(await jsonChunkWriter.write(chunk('valid'))).toBe(true);
      expect(await jsonChunkWriter.write(circular)).toBe(false);
      await jsonChunkWriter.close();

      expect(JSON.parse(readOutput())).toEqual([chunk('valid')]);
    });

    it('should wait for the file to drain and keep every entry of large writes', async () => {
      // Each entry exceeds the buffer of the file stream, so every write waits for the drain
      const large = 'x'.repeat(256 * 1024);
      const results = await Promise.all(['entry1', 'entry2', 'entry3'].map(async key => jsonChunkWriter.write(chunk(key, large))));
      await jsonChunkWriter.close();

      expect(results).toEqual([true, true, true]);
      expect(JSON.parse(readOutput())).toEqual([chunk('entry1', large), chunk('entry2', large), chunk('entry3', large)]);
    });

    it('should refuse writes after close and close only once', async () => {
      await jsonChunkWriter.write(chunk('key'));

      expect(await jsonChunkWriter.close()).toBe(true);
      expect(await jsonChunkWriter.write(chunk('late'))).toBe(false);
      expect(await jsonChunkWriter.close()).toBe(true);
      expect(JSON.parse(readOutput())).toEqual([chunk('key')]);
    });

    it('should delete file', async () => {
      await jsonChunkWriter.write(fake<ResultAccumulator>({key: {TEST_PARENT_KEY: {}}}));
      await new Promise(resolve => {
        setTimeout(resolve, 2000);
      });
      const success = await jsonChunkWriter.delete();

      expect(success).toEqual(true);
    });
  });
});

