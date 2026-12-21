import type { ProjectFiles } from '../types';

/**
 * The preview's Vite config — and only the preview's.
 *
 * Building the plugin is not this package's code: `plitzi plugin pack` does it, the one implementation every plugin is
 * built with, so the platform's contract (React and the SDK kept out, one file, a manifest with each file's hash) moves
 * with the CLI instead of going stale in a copy here.
 */

const viteConfig = (): string => `import { defineConfig } from 'vite';

/**
 * \`start\` serves the preview: \`index.html\`, every element inside a space. Packing the plugin is the CLI's
 * (\`plitzi plugin pack\`).
 *
 * The host is pinned because Vite binds \`localhost\` — IPv6 on most machines — while what waits for a dev server,
 * the visual test included, asks for 127.0.0.1.
 */
export default defineConfig({
  server: { host: '127.0.0.1', port: 5173 }
});
`;

export const buildFiles = (): ProjectFiles => ({
  'vite.config.ts': viteConfig()
});
