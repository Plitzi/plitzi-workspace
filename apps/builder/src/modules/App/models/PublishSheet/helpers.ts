import { ENVIRONMENT_META, PUBLISHED_ENVIRONMENTS, revisionName } from '../../helpers/environments';

import type { PublishedEnvironment } from '../../helpers/environments';
import type { DeployMode, DeployStatus, Environment, SpaceServedVersion, SpaceTarget } from '@plitzi/sdk-shared';

/** How a target serves the space, in a few words. */
export const MODE_WORDS: Record<DeployMode, string> = {
  ssr: 'Plitzi',
  spa: 'Single-page app',
  static: 'Prerendered',
  selfHosted: 'Your server'
};

/** `version 12`, or the draft. */
export const versionName = ({ environment, revision }: SpaceServedVersion): string =>
  environment === 'main' ? 'the draft' : revisionName(environment, revision);

/** Where a target's site is and how it is served: `GitHub Pages · Single-page app`, or `Plitzi`. */
export const targetWhere = (target: Pick<SpaceTarget, 'mode' | 'providerLabel'>): string =>
  target.mode === 'ssr' ? 'Plitzi' : `${target.providerLabel} · ${MODE_WORDS[target.mode]}`;

/** A deploy's state in words, and whether it is still going. */
export const deployWords = (status: DeployStatus): { words: string; going: boolean } =>
  ({
    queued: { words: 'Waiting to start', going: true },
    building: { words: 'Building the site', going: true },
    uploading: { words: 'Uploading', going: true },
    succeeded: { words: 'Live', going: false },
    failed: { words: 'Failed', going: false },
    canceled: { words: 'Canceled', going: false }
  })[status];

/** The steps a deploy goes through, and where this one is among them: what the progress view ticks. */
export const deploySteps = (
  status: DeployStatus
): { label: string; state: 'done' | 'current' | 'todo' | 'failed' }[] => {
  const order: DeployStatus[] = ['queued', 'building', 'uploading', 'succeeded'];
  const labels = ['Queued', 'Built', 'Uploaded', 'Live'];
  const at = order.indexOf(status);
  const stopped = status === 'failed' || status === 'canceled';

  return labels.map((label, index) => ({
    label,
    state:
      at === -1
        ? stopped && index === 0
          ? 'done'
          : stopped && index === 1
            ? 'failed'
            : 'todo'
        : index < at || status === 'succeeded'
          ? 'done'
          : index === at
            ? 'current'
            : 'todo'
  }));
};

/**
 * What a domain shows now, in the words its owner reads on its row: every save, the latest version of an environment
 * (which it follows: each one kept there shows), or one version it stays on.
 */
export const showsWords = ({ serves, revision }: Pick<SpaceTarget, 'serves' | 'revision'>): string => {
  if (!serves) {
    return 'Nothing published yet';
  }

  if (serves.environment === 'main') {
    return 'Shows every change as you save it';
  }

  const label = ENVIRONMENT_META[serves.environment].label;

  return revision === null
    ? `Shows the latest ${label} version · v${String(serves.revision)}`
    : `Stays on ${label} v${String(serves.revision)}`;
};

/** What each environment is for, said where one is chosen: names alone mean nothing to somebody new. */
export const ENVIRONMENT_PURPOSE: Record<Environment, string> = {
  main: 'Every change shows the moment you save it — unfinished ones too. There is nothing to publish next time.',
  development: 'Versions you keep while you work, before anybody else sees them.',
  staging: 'Versions you keep to check, before they go to production.',
  production: 'The versions your visitors see.'
};

/**
 * Where "your latest changes" are kept before they are published: the environment the domain shows already, or the one
 * closest to the public the plan includes — none when the plan includes no versions at all.
 */
export const latestEnvironmentOf = (
  shown: Environment | undefined,
  isLocked: (environment: PublishedEnvironment) => boolean
): PublishedEnvironment | undefined => {
  const preferred = shown && shown !== 'main' ? [shown] : [];

  return [...preferred, ...[...PUBLISHED_ENVIRONMENTS].reverse()].find(environment => !isLocked(environment));
};

/** What went wrong, in the platform's words when it said any, else the words given. */
export const errorOf = (error: unknown, fallback: string): string =>
  error instanceof Error ? error.message : typeof error === 'string' && error ? error : fallback;

/** A moment the person reads, in their own time: `5 Dec, 10:00`. */
export const momentShort = (iso: string): string =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** What an environment under maintenance says on its row: since when, until when, who began it. */
export const maintenanceWords = ({ since, until, by }: { since: string; until: string | null; by: string | null }) =>
  [`Under maintenance since ${momentShort(since)}`, until ? `until ${momentShort(until)}` : '', by ? `by ${by}` : '']
    .filter(Boolean)
    .join(' · ');
