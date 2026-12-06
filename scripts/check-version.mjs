#!/usr/bin/env node
/**
 * Checks the version a manual release is about to publish:
 * a valid semantic version, greater than the newest `v*` git tag and not on npm yet.
 *
 * Usage: node scripts/check-version.mjs <version>
 */
import {
  execFileSync,
} from 'node:child_process';
import process from 'node:process';
import {
  pathToFileURL,
} from 'node:url';

export const packageName = 'playwright-performance-reporter';

// https://semver.org/#is-there-a-suggested-regular-expression-regex-to-check-a-semver-string
const semverPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][\da-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][\da-zA-Z-]*))*))?(?:\+([\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*))?$/;

/**
 * @param {string} version
 * @returns {{core: number[], prerelease: string[]} | undefined} parsed version, undefined if it is no semantic version
 */
function parse(version) {
  const match = semverPattern.exec(version);
  if (!match) {
    return undefined;
  }

  return {
    core: [match[1], match[2], match[3]].map(Number),
    prerelease: match[4] ? match[4].split('.') : [],
  };
}

/**
 * Precedence of two prerelease identifiers: numeric ones compare numerically and rank below alphanumeric ones
 *
 * @param {string} a
 * @param {string} b
 */
function compareIdentifier(a, b) {
  const aNumeric = /^\d+$/.test(a);
  const bNumeric = /^\d+$/.test(b);
  if (aNumeric && bNumeric) {
    return Number(a) - Number(b);
  }

  if (aNumeric !== bNumeric) {
    return aNumeric ? -1 : 1;
  }

  return a < b ? -1 : (a > b ? 1 : 0);
}

/**
 * Semver precedence of two parsed versions, build metadata ignored
 *
 * @param {{core: number[], prerelease: string[]}} a
 * @param {{core: number[], prerelease: string[]}} b
 * @returns {number} negative if a < b, 0 if equal, positive if a > b
 */
function compare(a, b) {
  for (let index = 0; index < 3; index++) {
    if (a.core[index] !== b.core[index]) {
      return a.core[index] - b.core[index];
    }
  }

  // A version without prerelease ranks above the same version with one
  if (a.prerelease.length === 0 || b.prerelease.length === 0) {
    return b.prerelease.length - a.prerelease.length;
  }

  for (let index = 0; index < Math.min(a.prerelease.length, b.prerelease.length); index++) {
    const order = compareIdentifier(a.prerelease[index], b.prerelease[index]);
    if (order !== 0) {
      return order;
    }
  }

  return a.prerelease.length - b.prerelease.length;
}

/**
 * Problems that forbid releasing the candidate
 *
 * @param {string} candidate version to release, without leading `v`
 * @param {{tags: string[], published: string[]}} state git tags of the repository and versions on npm
 * @returns {string[]} problems, empty if the candidate can be released
 */
export function checkVersion(candidate, {tags, published}) {
  const version = parse(candidate);
  if (!version) {
    return [`${candidate} is not a valid semantic version`];
  }

  let newest;
  for (const tag of tags) {
    const tagVersion = tag.startsWith('v') ? parse(tag.slice(1)) : undefined;
    if (tagVersion && (!newest || compare(tagVersion, newest.version) > 0)) {
      newest = {tag, version: tagVersion};
    }
  }

  if (newest && compare(version, newest.version) <= 0) {
    return [`${candidate} is not greater than the newest tag ${newest.tag}`];
  }

  if (published.includes(candidate)) {
    return [`${candidate} is already published on npm`];
  }

  return [];
}

/**
 * Versions of the package on npm, empty if the package was never published
 */
function publishedVersions() {
  try {
    const output = execFileSync('npm', ['view', packageName, 'versions', '--json'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
    const versions = JSON.parse(output);
    return Array.isArray(versions) ? versions : [versions];
  } catch (error) {
    if (String(error.stdout ?? '').includes('E404') || String(error.stderr ?? '').includes('E404')) {
      return [];
    }

    throw error;
  }
}

function main(args) {
  const [candidate] = args;
  if (!candidate) {
    console.error('Usage: node scripts/check-version.mjs <version>');
    return 1;
  }

  const tags = execFileSync('git', ['tag', '--list', 'v*'], {encoding: 'utf8'}).split('\n').filter(Boolean);
  // The local checks run first, so an invalid input fails without the npm lookup
  const problems = checkVersion(candidate, {tags, published: []});
  if (problems.length === 0) {
    problems.push(...checkVersion(candidate, {tags, published: publishedVersions()}));
  }

  if (problems.length > 0) {
    for (const problem of problems) {
      console.error(problem);
    }

    return 1;
  }

  console.log(`${candidate} can be released`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
