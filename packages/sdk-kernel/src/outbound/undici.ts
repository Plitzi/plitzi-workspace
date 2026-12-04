type Undici = typeof import('undici');

/**
 * undici, imported when it is first needed — loading it installs a global dispatcher of its own, so never with the
 * module — and read whichever way it was packaged: a bundler that took the CommonJS package in (a project's
 * `npm run build`) leaves its exports under `default` alone, and `Agent` read off the namespace was undefined.
 */
export const loadUndici = async (load: () => Promise<unknown> = () => import('undici')): Promise<Undici> => {
  const loaded = (await load()) as Partial<Undici> & { default?: Undici }; // Either the package's namespace, or a bundle's wrapper of it.

  return typeof loaded.Agent === 'function' ? (loaded as Undici) : (loaded.default as Undici); // The named exports, wherever they were put.
};
