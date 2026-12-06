import assert from 'node:assert/strict';
import process from 'node:process';
import {
  execFileSync,
  spawnSync,
} from 'node:child_process';
import {
  mkdtempSync,
  rmSync,
} from 'node:fs';
import {
  tmpdir,
} from 'node:os';
import path from 'node:path';
import {
  fileURLToPath,
} from 'node:url';
import {
  after,
  before,
  describe,
  it,
} from 'node:test';
import {
  checkVersion,
} from './check-version.mjs';

const script = fileURLToPath(new URL('check-version.mjs', import.meta.url));

// A repository of its own, as a pull request checkout has no tags
let repository;

/**
 * Run the script as the release workflow does, inside a repository whose newest tag is v1.2.3
 *
 * @param {string[]} args command line arguments
 */
function runCli(args) {
  return spawnSync(process.execPath, [script, ...args], {cwd: repository, encoding: 'utf8'});
}

/**
 * @param {string[]} args git arguments, run without the user's hooks and signing
 */
function git(args) {
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgSign=false', '-c', 'tag.gpgSign=false', ...args], {cwd: repository, stdio: 'ignore'});
}

before(() => {
  repository = mkdtempSync(path.join(tmpdir(), 'check-version-'));
  git(['init', '--quiet']);
  git(['commit', '--allow-empty', '--no-verify', '--quiet', '-m', 'init']);
  git(['tag', 'v1.2.3']);
});

after(() => {
  rmSync(repository, {recursive: true, force: true});
});

describe('check-version CLI', () => {
  it('rejects an input that is no semantic version', () => {
    const result = runCli(['not-a-version']);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /not a valid semantic version/);
  });

  it('rejects a version that is not above the newest v* tag', () => {
    const result = runCli(['1.2.3']);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /1\.2\.3 is not greater than the newest tag v1\.2\.3/);
  });

  it('rejects a missing version', () => {
    const result = runCli([]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Usage/);
  });
});

describe('checkVersion', () => {
  it('accepts the next version above the newest tag that is not published', () => {
    assert.deepEqual(checkVersion('3.15.0', {tags: ['v3.9.0', 'v3.14.0'], published: ['3.9.0', '3.14.0']}), []);
  });

  it('rejects a leading v, as the workflow adds it to the tag itself', () => {
    assert.deepEqual(checkVersion('v3.15.0', {tags: ['v3.14.0'], published: []}), ['v3.15.0 is not a valid semantic version']);
  });

  it('compares tags numerically, not as text', () => {
    assert.deepEqual(checkVersion('3.9.5', {tags: ['v3.9.0', 'v3.10.0'], published: []}), ['3.9.5 is not greater than the newest tag v3.10.0']);
  });

  it('rejects the newest tag itself', () => {
    assert.deepEqual(checkVersion('3.14.0', {tags: ['v3.14.0'], published: []}), ['3.14.0 is not greater than the newest tag v3.14.0']);
  });

  it('orders a prerelease below its release', () => {
    assert.deepEqual(checkVersion('3.14.0-rc.1', {tags: ['v3.14.0'], published: []}), ['3.14.0-rc.1 is not greater than the newest tag v3.14.0']);
    assert.deepEqual(checkVersion('3.15.0-rc.1', {tags: ['v3.14.0'], published: []}), []);
  });

  it('orders prerelease identifiers numerically and below alphanumeric ones', () => {
    assert.deepEqual(checkVersion('3.15.0-rc.10', {tags: ['v3.15.0-rc.9'], published: []}), []);
    assert.deepEqual(checkVersion('3.15.0-rc.1', {tags: ['v3.15.0-1'], published: []}), []);
    assert.deepEqual(checkVersion('3.15.0-rc', {tags: ['v3.15.0-rc.1'], published: []}), ['3.15.0-rc is not greater than the newest tag v3.15.0-rc.1']);
  });

  it('ignores tags that are no semantic version', () => {
    assert.deepEqual(checkVersion('1.0.0', {tags: ['vnext', 'v0.9.0'], published: []}), []);
  });

  it('accepts any valid version when there is no tag yet', () => {
    assert.deepEqual(checkVersion('0.1.0', {tags: [], published: []}), []);
  });

  it('rejects a version that is already on npm', () => {
    assert.deepEqual(checkVersion('3.15.0', {tags: ['v3.14.0'], published: ['3.14.0', '3.15.0']}), ['3.15.0 is already published on npm']);
  });
});
