import { defineConfig } from 'tsup';

export const tsup = defineConfig({
  entry: ['src/index.ts', '!src/**/*.test.ts'],
  esbuildOptions: (opts) => {
    opts.sourceRoot = './dist/';
  },
  target: 'es2019',
  format: ['cjs', 'esm'],
  dts: true,
  sourcemap: true,
  clean: true,
});
