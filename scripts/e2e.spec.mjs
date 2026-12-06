import assert from 'node:assert/strict';
import path from 'node:path';
import {
  fileURLToPath,
} from 'node:url';
import {
  describe,
  it,
} from 'node:test';
import {
  expectedReports,
  latestVersion,
  parseArguments,
} from './e2e.mjs';

const exampleDir = fileURLToPath(new URL('../example/', import.meta.url));

describe('e2e', () => {
  describe('parseArguments', () => {
    it('reads the Playwright version', () => {
      assert.deepEqual(parseArguments(['--playwright-version=1.50.0']), {playwrightVersion: '1.50.0', withDeps: false});
    });

    it('leaves the version open without the flag', () => {
      assert.deepEqual(parseArguments([]), {playwrightVersion: undefined, withDeps: false});
    });

    it('installs the system dependencies of the browser only with the flag', () => {
      assert.deepEqual(parseArguments(['--with-deps', '--playwright-version=latest']), {playwrightVersion: 'latest', withDeps: true});
    });

    it('rejects unknown arguments and an empty version', () => {
      assert.throws(() => parseArguments(['--version=1.50.0']), /Unknown argument --version=1.50.0/);
      assert.throws(() => parseArguments(['--playwright-version=']), /--playwright-version needs a value/);
    });
  });

  describe('latestVersion', () => {
    it('takes the newest of the versions npm lists for a range', () => {
      assert.equal(latestVersion('["1.9.0","1.50.0","1.58.2"]'), '1.58.2');
    });

    it('takes the version if npm lists a single one', () => {
      assert.equal(latestVersion('"1.58.2"'), '1.58.2');
    });
  });

  describe('expectedReports', () => {
    it('reads the report files of the presenters of the main config', () => {
      assert.deepEqual(expectedReports(path.join(exampleDir, 'playwright.config.ts')), [
        'example-chart-presenter.html',
        'example-comparison.html',
        'example-comparison.json',
        'example-json-aggregate.json',
        'example-json-writer.json',
        'example-summary.md',
      ]);
    });

    it('reads the report files of the multi worker config', () => {
      assert.deepEqual(expectedReports(path.join(exampleDir, 'playwright.multi-worker.config.ts')), ['example-multi-worker.json']);
    });

    it('follows the local import of the options of the fixture mode config', () => {
      assert.deepEqual(expectedReports(path.join(exampleDir, 'playwright.fixture-mode.config.ts')), ['example-fixture-mode.json']);
    });
  });
});
