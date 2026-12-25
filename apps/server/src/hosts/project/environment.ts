import { createCloudAdapters } from '../../adapters/cloudAdapters';

import type { SSRPageAdapters } from '@plitzi/sdk-kernel/types';
import type { Environment } from '@plitzi/sdk-shared';

const ENVIRONMENTS: readonly Environment[] = ['main', 'production', 'staging', 'development'];

const isEnvironment = (value: string): value is Environment => ENVIRONMENTS.some(environment => environment === value);
/** The environment `PLITZI_ENVIRONMENT` names — refused when it names none — or `fallback`. */
export const environmentFromEnv = (fallback: Environment): Environment => {
  const environment = process.env.PLITZI_ENVIRONMENT ?? fallback;
  if (!isEnvironment(environment)) {
    throw new Error(`PLITZI_ENVIRONMENT is "${environment}": one of ${ENVIRONMENTS.join(', ')}.`);
  }

  return environment;
};

/**
 * The space read from Plitzi, with its HOST key — not the public one a published page embeds. They are different credentials on purpose: the
 * public `render` key is readable by anyone who views source, and what keeps a copied one from working is that a
 * browser states the origin it presents from. A server has no such statement to make, so it gets a key whose
 * protection is that it is secret: issued once, never committed, never shipped in a page, revocable on its own.
 */
export const cloudAdapters = (pluginNames: string[]): SSRPageAdapters => {
  const webKey = process.env.PLITZI_HOST_KEY ?? '';
  if (!webKey) {
    throw new Error('Set PLITZI_HOST_KEY in .env — Credentials, in the builder.');
  }

  const environment = environmentFromEnv('main');

  // `main` is what the builder is editing, read live; a published environment serves its latest release, and
  // `PLITZI_REVISION` pins one exact version.
  return createCloudAdapters({
    webKey,
    ...(process.env.PLITZI_SERVER_URL ? { serverUrl: process.env.PLITZI_SERVER_URL } : {}),
    environment,
    ...(process.env.PLITZI_REVISION ? { revision: Number(process.env.PLITZI_REVISION) } : {}),
    deployment: { pluginNames }
  });
};

export const environmentText = (environment: Environment): string =>
  environment === 'main' ? 'the draft (main)' : environment;

/** What a cloud project reads, as `cloudAdapters` reads it: the environment, a pinned revision, another server. */
export const cloudSource = (): string => {
  const environment = environmentFromEnv('main');
  const read = environment === 'main' ? 'the draft (main), live' : `${environment}'s latest release`;
  const revision = process.env.PLITZI_REVISION ? ` · revision ${process.env.PLITZI_REVISION}` : '';
  const server = process.env.PLITZI_SERVER_URL ? ` · ${process.env.PLITZI_SERVER_URL}` : '';

  return `cloud · Plitzi${server} · ${process.env.PLITZI_REVISION ? environment : read}${revision}`;
};
