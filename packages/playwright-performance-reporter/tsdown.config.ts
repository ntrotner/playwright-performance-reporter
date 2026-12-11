import {
  defineConfig,
} from 'tsdown';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    // eslint-disable-next-line @typescript-eslint/naming-convention -- output path of the entry
    'worker/index': 'src/worker/index.ts',
  },
  outDir: 'lib',
  format: 'esm',
  platform: 'node',
  target: 'es2022',
  fixedExtension: false,
  clean: true,
  // An unresolved import would silently stay external
  failOnWarn: true,
  tsconfig: 'tsconfig.build.json',
  dts: {
    tsc: {
      // Declarations of the inlined workspace packages are only emitted by a full TypeScript program
      eager: true,
    },
  },
  outputOptions: {
    // Without a hash, so stack traces and the files of two releases stay comparable
    chunkFileNames: 'chunks/[name].js',
  },
  inputOptions: {
    resolve: {
      // The workspace packages are inlined from their source
      conditionNames: ['@test-metrics/source', 'import', 'default'],
    },
  },
  deps: {
    // Only imported for its types, by the inlined engine
    neverBundle: [/^devtools-protocol(?:\/|$)/],
    // The workspace packages resolve outside of node_modules and are inlined. Nothing from node_modules may be:
    // the dependencies and peer dependencies stay external, anything else imported fails the build, as it's undeclared.
    onlyBundle: [],
  },
});
