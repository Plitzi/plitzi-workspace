/// <reference types="vitest" />

import { createRequire } from 'node:module';

import { defaultServerConditions, defineConfig } from 'vite';

const require = createRequire(import.meta.url);
const PACKAGE = require('./package.json') as { version: string };

/**
 * The workspace packages are read from their sources under test — `@plitzi/source`, which leads every one of their
 * `exports`, the condition the shared `tsconfig.app.json` gives the editor and the typecheck — so a test runs the code
 * of the packages it depends on as it is now, with no build first.
 */
const SOURCE_CONDITION = '@plitzi/source';

// Without Vite's `module`, which Node never asks for: a package's build for bundlers alone (`@opentelemetry/api`, the
// MCP SDK's) does not load in it.
const CONDITIONS = [SOURCE_CONDITION, ...defaultServerConditions.filter(condition => condition !== 'module')];

export default defineConfig({
  define: {
    VERSION: JSON.stringify(PACKAGE.version)
  },
  test: {
    environment: 'node',
    globals: true,
    include: ['src/**/*.test.ts'],
    // Vitest's timeouts scaled under the workspace's suite, where every package runs at once.
    setupFiles: ['../../packages/sdk-shared/setupTimeouts.ts'],
    deps: {
      inline: [/@plitzi\/sdk-.*/, 'zod']
    }
  },
  resolve: {
    conditions: CONDITIONS,
    extensions: ['.ts', '.tsx', '.mjs', '.js']
  },
  ssr: {
    resolve: { conditions: CONDITIONS }
  }
});
