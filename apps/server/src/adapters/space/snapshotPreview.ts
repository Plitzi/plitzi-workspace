import { timingSafeEqual } from 'node:crypto';

import { branchDocumentsKey, isBranchName } from '@plitzi/sdk-shared/branches';

import { refuse } from './types';

import type { SpaceResolver } from './types';
import type { SSRCredential, SSRDeploymentSecurity, SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Environment } from '@plitzi/sdk-shared';

/**
 * A snapshot's own address: `<name>--r12-production-<key>.<suffix>` serves `production r12` of the space whose
 * sub-domain is `name`, so it can be looked at — and shown to whoever should see it — before any domain serves it. A
 * branch's (`<name>--b-spring-menu-<key>`) serves the branch as it is now — its design over the draft's code, data and
 * flags, which a branch never carries — to whoever is given it: the client, before the branch is merged.
 *
 * The address is a capability: its `key` is the deployment's secret for that one snapshot of that one space (an HMAC
 * of it, say), so nobody reaches a snapshot whose address they were not given, and nothing guessable names one. A name
 * too long to fit the label beside what it names is cut, and the space's id (base 36) follows what it names after a
 * `--` instead (`<cut>--b-spring-menu--1d-<key>`): the space is then the id, and the name only for the reader. A
 * preview is never for search (`noindex`) and is served, and counted, as any page of the space is.
 */

/** The environments a snapshot is taken of: the draft has no revisions, so it has no preview address. */
const SNAPSHOT_ENVIRONMENTS: readonly Environment[] = ['development', 'staging', 'production'];

/** RFC 1035: a label is at most 63 characters. */
const MAX_LABEL = 63;

/**
 * How long a key is, in the label: the characters of [a-z0-9] the deployment's `keyOf` answers — eight of base 36,
 * about 41 bits, which nobody finds by asking.
 */
export const PREVIEW_KEY_LENGTH = 8;

/** The space's id, when the label carries it (its name cut), and the key. */
const TAIL = `(?:--([0-9a-z]{1,11}))?-([a-z0-9]{${String(PREVIEW_KEY_LENGTH)}})$`;

/** A space's name never holds `--` in a label (`previewLabel`): the name before what it names ends at the first one. */
const NAME = '^(?:([a-z0-9-]*?)--)?';

const LABEL = new RegExp(`${NAME}r(\\d{1,9})-(${SNAPSHOT_ENVIRONMENTS.join('|')})${TAIL}`);

/** A branch's name has no `--` (`BRANCH_NAME`), so the `--` before the id is never part of it. */
const BRANCH_LABEL = new RegExp(`${NAME}b-([a-z0-9]+(?:-[a-z0-9]+)*)${TAIL}`);

/** One snapshot of one space. */
export interface SnapshotAddress {
  spaceId: number;
  environment: Environment;
  revision: number;
}

/** One branch of one space, at whatever it is now. */
export interface BranchAddress {
  spaceId: number;
  branch: string;
}

/** What a preview address names: a snapshot, or a branch. */
export type PreviewAddress = SnapshotAddress | BranchAddress;

export const isBranchAddress = (address: PreviewAddress): address is BranchAddress => 'branch' in address;

export interface SnapshotPreviewOptions {
  /** The domain the previews hang off, with or without a leading dot — usually the spaces' own (`plitzi.app`). */
  suffix: string;
  /**
   * The snapshot's key: `PREVIEW_KEY_LENGTH` characters of [a-z0-9], the same every time for the same snapshot, and
   * impossible to work out without the deployment's secret.
   */
  keyOf: (address: PreviewAddress) => string;
  /**
   * The space whose sub-domain is `name` — the deployment's own lookup by it, `wildcardSubdomain`'s — when the label
   * names its space by name, as it does whenever the whole name fits; nothing when no space has it, and the address is a
   * 404.
   */
  spaceIdOf: (name: string) => Promise<number | undefined>;
  /**
   * The space, when it is one the deployment serves and still holds the version the address names (`address`: a
   * branch merged or removed is gone); nothing otherwise, and the address is a 404. Its `credentials` are who may see
   * its versions: every Site password its addresses ask, any one opening the preview — a preview is the site as it is
   * or was, and the site is behind them. None, and the preview is open as its site is.
   */
  find: (
    spaceId: number,
    address: PreviewAddress
  ) => Promise<
    | { spaceId: number; security?: Pick<SSRDeploymentSecurity, 'scriptPolicy'>; credentials?: SSRCredential[] }
    | undefined
  >;
}

const sameKey = (presented: string, expected: string): boolean => {
  const a = Buffer.from(presented);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
};

/** A space's name, as a label can carry it: lowercase letters, digits and single dashes. */
const labelName = (name: string): string => name.toLowerCase().replace(/[^a-z0-9-]/g, '');

/**
 * The label of a snapshot's preview address, for a deployment that serves them with {@link snapshotPreview}: the
 * space's name, what it names and its key — `<name>--b-spring-menu-<key>`. A name the label cannot carry whole — too
 * long beside what it names, changed by what a label holds, holding `--`, or two characters (`xn--`) — is cut to what is
 * left, or left out, and the space's id follows what it names instead: `<cut>--b-spring-menu--1d-<key>`.
 */
export const previewLabel = (name: string, address: PreviewAddress, key: string): string => {
  const head = isBranchAddress(address) ? `b-${address.branch}` : `r${String(address.revision)}-${address.environment}`;
  const carried = labelName(name);
  const whole = `${carried}--${head}-${key}`;
  // Whole, only as a label holds it: no dash at either end, none doubled, never opening `xn--`, within 63.
  const carriedWhole =
    carried === name &&
    carried.length > 2 &&
    !carried.includes('--') &&
    !/^-|-$/.test(carried) &&
    !whole.startsWith('xn--') &&
    whole.length <= MAX_LABEL;
  if (carriedWhole) {
    return whole;
  }

  const tail = `${head}--${address.spaceId.toString(36)}-${key}`;
  const cut = carried
    .replace(/-{2,}/g, '-')
    .replace(/^-+/, '')
    .slice(0, Math.max(MAX_LABEL - tail.length - 2, 0))
    .replace(/-+$/, '');
  // `xn--` opens an internationalised label: a name cut to two characters there would make the address one.
  return !cut || cut.length === 2 ? tail : `${cut}--${tail}`;
};

/** Which space a label names: by its id when it carries one, otherwise by its name. */
export type PreviewSpace = { spaceId: number } | { name: string };

/** What a preview label names, read: the space (by id or name), the snapshot or branch, and the key. */
export type ParsedPreviewLabel = { space: PreviewSpace; key: string } & (
  Omit<SnapshotAddress, 'spaceId'> | Omit<BranchAddress, 'spaceId'>
);

const spaceOf = (name: string | undefined, id: string | undefined): PreviewSpace | undefined => {
  if (id !== undefined) {
    const spaceId = parseInt(id, 36);

    return Number.isSafeInteger(spaceId) && spaceId > 0 ? { spaceId } : undefined;
  }

  return name ? { name } : undefined;
};

/** The snapshot or branch a label names, and its space, when it is a preview label at all. */
export const parsePreviewLabel = (label: string): ParsedPreviewLabel | undefined => {
  const branch = BRANCH_LABEL.exec(label);
  if (branch) {
    const [, name, branchName, id, key] = branch;
    const space = spaceOf(name, id);

    return space && isBranchName(branchName) ? { space, branch: branchName, key } : undefined;
  }

  const match = LABEL.exec(label);
  if (!match) {
    return undefined;
  }

  const [, name, revision, environment, id, key] = match;
  const space = spaceOf(name, id);
  const found = SNAPSHOT_ENVIRONMENTS.find(known => known === environment);

  return space && found ? { space, environment: found, revision: Number(revision), key } : undefined;
};

/**
 * Serves a snapshot, or a branch, at its preview address. Put it before `wildcardSubdomain`, whose sub-domains it shares: a label that
 * is not a preview's goes on to it, and one that is a preview's with the wrong key ends the chain as a 404 — the same
 * answer as a space that does not exist, so an address says nothing about which spaces do.
 */
export const snapshotPreview = ({ suffix, keyOf, spaceIdOf, find }: SnapshotPreviewOptions): SpaceResolver => {
  const dotted = suffix.startsWith('.') ? suffix : `.${suffix}`;

  return async (req: SSRRequest) => {
    if (!req.hostname.endsWith(dotted)) {
      return undefined;
    }

    const label = req.hostname.slice(0, -dotted.length);
    const asked = label.includes('.') ? undefined : parsePreviewLabel(label);
    if (!asked) {
      return undefined;
    }

    const { key, space: named, ...what } = asked;
    // A label that names its space by name is read through the deployment's own lookup; the key is of the space found.
    const spaceId = 'spaceId' in named ? named.spaceId : await spaceIdOf(named.name);
    if (spaceId === undefined) {
      return refuse(404, 'Space not found');
    }

    const address: PreviewAddress = { ...what, spaceId };
    if (!sameKey(key, keyOf(address))) {
      return refuse(404, 'Space not found');
    }

    const space = await find(address.spaceId, address);
    if (!space) {
      return refuse(404, 'Space not found');
    }

    return {
      spaceId: space.spaceId,
      ...(isBranchAddress(address)
        ? { environment: 'main' as const, revision: 0, documents: branchDocumentsKey(address.branch) }
        : { environment: address.environment, revision: address.revision }),
      noindex: true,
      ...(space.security ? { security: space.security } : {}),
      ...(space.credentials && space.credentials.length > 0 ? { credentials: space.credentials } : {})
    };
  };
};
