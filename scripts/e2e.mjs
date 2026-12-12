#!/usr/bin/env node
/**
 * Runs the Playwright projects of `example/` against the packed reporter, as a user installs it.
 * Packs `packages/playwright-performance-reporter`, installs the tarball and `@playwright/test@<version>` into the
 * scratch folder `example/.e2e/playwright-<version>/`, runs the three example configs there and fails on a
 * non-zero exit of Playwright or a report file that one of the configs declares but that was not written.
 *
 * Usage: node scripts/e2e.mjs [--playwright-version=<version>|latest] [--with-deps]
 * Without the version flag, the version of `@playwright/test` installed for the reporter is used.
 * `--with-deps` installs the system dependencies of Chromium as well (needs root, for fresh CI runners).
 */
import {
  execFileSync,
  spawnSync,
} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import {
  fileURLToPath,
  pathToFileURL,
} from 'node:url';

const rootDir = fileURLToPath(new URL('..', import.meta.url));
const exampleDir = path.join(rootDir, 'example');
const reporterDir = path.join(rootDir, 'packages', 'playwright-performance-reporter');

/**
 * Configs of the example that the suite runs
 */
export const configs = ['playwright.config.ts', 'playwright.multi-worker.config.ts', 'playwright.fixture-mode.config.ts'];

/**
 * Options of the presenters that name a written report file
 */
const reportFilePattern = /(?:outputFile|visualReportOutputFile|jsonReportOutputFile):\s*'([^']+)'/g;

/**
 * Relative imports of a config, e.g. its shared reporter options
 */
const localImportPattern = /from\s+'(\.\/[^']+)'/g;

/**
 * @param {string[]} args command line arguments
 * @returns {{playwrightVersion: string | undefined, withDeps: boolean}} parsed arguments
 */
export function parseArguments(args) {
  let playwrightVersion;
  let withDeps = false;
  for (const argument of args) {
    if (argument === '--with-deps') {
      withDeps = true;
      continue;
    }

    if (!argument.startsWith('--playwright-version=')) {
      throw new Error(`Unknown argument ${argument}`);
    }

    playwrightVersion = argument.slice('--playwright-version='.length);
    if (!playwrightVersion) {
      throw new Error('--playwright-version needs a value');
    }
  }

  return {playwrightVersion, withDeps};
}

/**
 * Newest version of the output of `npm view <package>@<range> version --json`
 *
 * @param {string} json versions in ascending order, or a single version
 */
export function latestVersion(json) {
  const versions = JSON.parse(json);
  return Array.isArray(versions) ? versions.at(-1) : versions;
}

/**
 * Report files the presenters of a config write, read from the config and the files it imports relatively
 *
 * @param {string} configPath path of the Playwright config
 * @returns {string[]} sorted file names
 */
export function expectedReports(configPath) {
  const source = fs.readFileSync(configPath, 'utf8');
  const sources = [source];
  for (const [, specifier] of source.matchAll(localImportPattern)) {
    const imported = path.resolve(path.dirname(configPath), specifier.replace(/\.js$/, ''));
    const file = [imported, `${imported}.ts`].find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (file) {
      sources.push(fs.readFileSync(file, 'utf8'));
    }
  }

  const reports = new Set(sources.flatMap(text => [...text.matchAll(reportFilePattern)].map(([, file]) => file)));
  return [...reports].toSorted((a, b) => a.localeCompare(b));
}

/**
 * Run a command with the output of the terminal, its exit code
 *
 * @param {string} command executable
 * @param {string[]} args arguments
 * @param {string} cwd working directory
 */
function run(command, args, cwd) {
  console.log(`\n$ ${command} ${args.join(' ')}  (in ${path.relative(rootDir, cwd) || '.'})`);
  return spawnSync(command, args, {cwd, stdio: 'inherit'}).status ?? 1;
}

/**
 * Run a command that has to succeed for the suite to make sense
 *
 * @param {string} command executable
 * @param {string[]} args arguments
 * @param {string} cwd working directory
 */
function runOrThrow(command, args, cwd) {
  const status = run(command, args, cwd);
  if (status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${status}`);
  }
}

/**
 * Version of Playwright to test against
 *
 * @param {string | undefined} requested version of the command line, `latest` for the newest 1.x
 */
function resolvePlaywrightVersion(requested) {
  if (requested === undefined) {
    return JSON.parse(fs.readFileSync(path.join(reporterDir, 'node_modules', '@playwright', 'test', 'package.json'), 'utf8')).version;
  }

  if (requested === 'latest') {
    return latestVersion(execFileSync('npm', ['view', '@playwright/test@1', 'version', '--json'], {encoding: 'utf8'}));
  }

  return requested;
}

/**
 * Scratch folder with the example's configs and tests, and the packed reporter as its dependency
 *
 * @param {string} version version of Playwright
 * @param {boolean} withDeps whether to install the system dependencies of Chromium as well, which needs root
 */
function prepareScratch(version, withDeps) {
  const scratchDir = path.join(exampleDir, '.e2e', `playwright-${version}`);
  fs.rmSync(scratchDir, {recursive: true, force: true});
  fs.mkdirSync(scratchDir, {recursive: true});

  for (const entry of fs.readdirSync(exampleDir, {withFileTypes: true})) {
    if ((entry.isFile() && entry.name.endsWith('.ts')) || (entry.isDirectory() && entry.name.startsWith('tests'))) {
      fs.cpSync(path.join(exampleDir, entry.name), path.join(scratchDir, entry.name), {recursive: true});
    }
  }

  runOrThrow('pnpm', ['run', 'build'], rootDir);
  const {name, version: reporterVersion} = JSON.parse(fs.readFileSync(path.join(reporterDir, 'package.json'), 'utf8'));
  runOrThrow('pnpm', ['pack', '--pack-destination', scratchDir], reporterDir);
  const tarball = `${name}-${reporterVersion}.tgz`;

  fs.writeFileSync(path.join(scratchDir, 'package.json'), JSON.stringify({
    name: 'playwright-performance-reporter-e2e',
    private: true,
    dependencies: {
      '@playwright/test': version,
      [name]: `file:./${tarball}`,
    },
  }, null, 2));
  runOrThrow('npm', ['install', '--no-audit', '--no-fund', '--no-package-lock'], scratchDir);
  runOrThrow('npx', ['--no-install', 'playwright', 'install', ...(withDeps ? ['--with-deps'] : []), 'chromium'], scratchDir);
  return scratchDir;
}

/**
 * Run every config and collect what failed
 *
 * @param {string} scratchDir folder prepared by `prepareScratch`
 * @returns {string[]} failures
 */
function runConfigs(scratchDir) {
  const failures = [];
  for (const config of configs) {
    const reports = expectedReports(path.join(scratchDir, config));
    for (const report of reports) {
      fs.rmSync(path.join(scratchDir, report), {force: true});
    }

    const status = run('npx', ['--no-install', 'playwright', 'test', '--config', config], scratchDir);
    if (status !== 0) {
      failures.push(`${config}: Playwright exited with ${status}`);
    }

    for (const missing of reports.filter(report => !fs.existsSync(path.join(scratchDir, report)))) {
      failures.push(`${config}: report ${missing} was not written`);
    }
  }

  return failures;
}

function main(args) {
  const {playwrightVersion, withDeps} = parseArguments(args);
  const version = resolvePlaywrightVersion(playwrightVersion);
  console.log(`E2e suite against @playwright/test@${version}`);
  const scratchDir = prepareScratch(version, withDeps);
  const failures = runConfigs(scratchDir);
  if (failures.length > 0) {
    console.error(`\nE2e suite failed against @playwright/test@${version}:\n${failures.map(failure => `- ${failure}`).join('\n')}`);
    return 1;
  }

  console.log(`\nE2e suite passed against @playwright/test@${version}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
