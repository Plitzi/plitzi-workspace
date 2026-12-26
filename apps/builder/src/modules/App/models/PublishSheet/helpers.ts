import { ENVIRONMENT_META, PUBLISHED_ENVIRONMENTS, revisionName } from '../../helpers/environments';

import type { PublishedEnvironment } from '../../helpers/environments';
import type {
  DeployMode,
  DeployStatus,
  Environment,
  SpaceRelease,
  SpaceServedVersion,
  SpaceTarget
} from '@plitzi/sdk-shared';
import type { TestsStanding } from '@plitzi/sdk-shared/spaceTests';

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
  main: 'Every change shows as soon as you save it, even if it is unfinished. You will not need to publish again.',
  development: 'Versions you save while you work, before anyone else sees them.',
  staging: 'Versions you save to check before they go to production.',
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

/** Who signed a version off, as a release says it: `@ana and Carla (client)`. */
export const approvedNames = (approvedBy: SpaceRelease['approvedBy']): string => {
  const names = approvedBy.map(person => (person.guest ? `${person.name} (client)` : `@${person.name}`));

  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}` : (names[0] ?? '');
};

/**
 * Why an environment's policy holds a publish back: Latest, which the next version would change — kept first, or as
 * it is — or the version's own approvals not in, as the platform says (`refusal`).
 */
export const approvalRefusalOf = (
  environment: PublishedEnvironment | 'main',
  follows: boolean,
  keepsFirst: boolean,
  refusal: string | null | undefined
): string | undefined => {
  if (!follows) {
    return refusal ?? undefined;
  }

  const label = ENVIRONMENT_META[environment].label;

  return keepsFirst
    ? `${label} asks for approvals before publishing: save your changes as a version, ask for its review, then publish it once approved.`
    : `${label} asks for approvals before publishing: choose an approved version rather than Latest, which the next version would change.`;
};

/**
 * Why publishing here cannot go — said in the order a person would meet it: the domain not connected, its target
 * past the plan, the draft on a copy of the site, no version chosen, server code on a prerendered site, the
 * environment's approvals, or the domain already showing it. Nothing when it may go.
 */
type PublishRefusalInput = {
  target: SpaceTarget | undefined;
  environment: Environment;
  holdsACopy: boolean;
  /** A version is to be chosen and none is yet. */
  choosing: boolean;
  /** The plan that includes versions, when the space's has none. */
  versionsFrom: string | undefined;
  /** What of the version runs on a server, on a prerendered site. */
  serverFeatures: readonly string[];
  approvalRefusal: string | undefined;
  alreadyLive: boolean;
};

/** The same, and whether it is the environment's approvals that hold it back (`byApproval`). */
export const publishRefusalOf = ({
  target,
  environment,
  holdsACopy,
  choosing,
  versionsFrom,
  serverFeatures,
  approvalRefusal,
  alreadyLive
}: PublishRefusalInput): { said: string | undefined; byApproval: boolean } => {
  const said = refusalOf({
    target,
    environment,
    holdsACopy,
    choosing,
    versionsFrom,
    serverFeatures,
    approvalRefusal,
    alreadyLive
  });

  return { said, byApproval: said !== undefined && said === approvalRefusal };
};

const refusalOf = ({
  target,
  environment,
  holdsACopy,
  choosing,
  versionsFrom,
  serverFeatures,
  approvalRefusal,
  alreadyLive
}: PublishRefusalInput): string | undefined => {
  if (!target) {
    return undefined;
  }

  if (!target.verified) {
    return `${target.domain} is not connected yet: its DNS record is missing. Add it where you bought the domain (Settings → Domains shows what to add) and publish here once it is verified.`;
  }

  if (target.locked) {
    return `${target.locked.requires} is needed to deploy it again. Until then, it stays as it is.`;
  }

  if (environment === 'main' && holdsACopy) {
    return `${target.domain} holds a copy of the site, so it can only show a version. Versions are included in the ${versionsFrom ?? 'next'} plan.`;
  }

  if (choosing) {
    return 'Choose a version, or Latest to save your current changes as the first.';
  }

  if (serverFeatures.length > 0) {
    return `It runs ${serverFeatures.join(', ')} on a server, and a prerendered site does not have one.`;
  }

  return approvalRefusal ?? (alreadyLive ? `${target.domain} already shows it.` : undefined);
};

/** The person's why for a release, as its variables carry it: none when they wrote none. */
export const reasonVariables = (reason: string): { reason?: string } => {
  const said = reason.trim();

  return said ? { reason: said } : {};
};

/** What the tests mean for the publish, under how they stand: nothing to add once they pass. */
export const testsHint = (standing: TestsStanding | undefined): string | undefined =>
  standing?.state === 'playing'
    ? 'On exactly what goes out. You can publish as soon as they pass.'
    : standing?.state === 'failed'
      ? 'Visitors would find this broken. Fix it, or the test.'
      : undefined;

/** A published environment — every one but the draft's (`main`). */
export const isPublished = (environment: Environment | undefined): environment is PublishedEnvironment =>
  environment !== undefined && environment !== 'main';
