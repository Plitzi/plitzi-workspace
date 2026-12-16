import { DRAFT_REVISION, revisionResolverOf, withSpaceReads } from '@plitzi/sdk-kernel/deployment';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { isActionDocument, validateActionDocument } from '@plitzi/sdk-shared/actions';
import { isConnectorManifestDraft, validateConnectorManifest } from '@plitzi/sdk-shared/connectors';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { checkTenantsContract, routeSegmentsOf, SERVER_SEGMENTS } from '@plitzi/sdk-shared/tenants';

import { credentialReader } from './credentials';

import type { ActionDbDriver, ActionLookups, ActionsConfig } from './types';
import type { ConnectorLookups } from '../connectors/resolver';
import type { RevisionResolver } from '@plitzi/sdk-kernel/deployment';
import type { SpaceAdapter } from '@plitzi/sdk-kernel/types';
import type { ActionDocument, ActionEntry, ConnectorManifest, ConnectorManifestDraft } from '@plitzi/sdk-shared';
import type { SpaceRevision } from '@plitzi/sdk-shared';
import type { FunctionVisitor } from '@plitzi/sdk-shared/functions';
import type { SpaceFunctions } from '@plitzi/sdk-shared/functions';
import type { TenantsContract } from '@plitzi/sdk-shared/tenants';

/*
 * The one seam where what the public config types as `unknown` becomes this package's own contract.
 *
 * `@plitzi/sdk-shared` describes a server's config without this package's internals, so a lookup hands back
 * `unknown` and a driver or a runner is `unknown` too. The documents a lookup reads — from a database, a file, another
 * service — are checked here with the validator the builder and the API save through, each as it is read: one that is
 * not a document is refused with what is wrong with it rather than run as if it were. The code a deployment hands in —
 * drivers, a runner, native functions — is checked once, as the server starts.
 */

/**
 * A guard that checks each object once: a deployment that caches what it reads hands back the same object on every
 * call, and a render must not pay for validating its action again.
 */
const checkedOnce = <T extends object>(guard: (value: unknown) => value is T) => {
  const seen = new WeakMap<object, boolean>();

  return (value: unknown): value is T => {
    if (!isRecord(value)) {
      return false;
    }

    const known = seen.get(value);
    if (known !== undefined) {
      return known;
    }

    const valid = guard(value);
    seen.set(value, valid);

    return valid;
  };
};

const isManifest = checkedOnce<ConnectorManifestDraft>(isConnectorManifestDraft);

const isDocument = checkedOnce<ActionDocument>(isActionDocument);

/** What `getFunctions` answers: built by `@plitzi/sdk-actions/functions` from a space's saved bundle, a live object. */
const isSpaceFunctions = (value: unknown): value is SpaceFunctions =>
  isRecord(value) &&
  isRecord(value.bundle) &&
  typeof value.bundle.id === 'string' &&
  typeof value.bundle.load === 'function' &&
  isRecord(value.manifest);

/** What `getPluginFunctions` answers: a `SpaceFunctions` per plugin type. */
const isPluginFunctions = (value: unknown): value is Record<string, SpaceFunctions> =>
  isRecord(value) && Object.values(value).every(isSpaceFunctions);

/** What `getData` answers: the space's data files' text, by path. */
const isProjectData = (value: unknown): value is Record<string, string> =>
  isRecord(value) && Object.values(value).every(text => typeof text === 'string');

/** Why a document is not one this server runs: the first problem its validator found, by where it is. */
const firstProblem = (errors: readonly { path: string; message: string }[]): string => {
  const first = errors.at(0);
  if (!first) {
    return 'it is not a document';
  }

  return first.path ? `${first.path}: ${first.message}` : first.message;
};

const manifestFrom = (found: unknown, spaceId: number, connectorId: string): ConnectorManifest | undefined => {
  if (found === undefined || found === null) {
    return undefined;
  }

  if (!isManifest(found)) {
    throw new Error(
      `Connector "${connectorId}" of space ${String(spaceId)} is not a manifest this server can run — ${firstProblem(validateConnectorManifest(found).errors)}`
    );
  }

  return { ...found, id: connectorId };
};

/** An action as a lookup found it: the entry, or why it is not one. */
const readAction = (found: unknown): { entry: ActionEntry } | { problem: string } => {
  const document = isRecord(found) ? found.document : undefined;
  if (!isRecord(found) || typeof found.id !== 'string') {
    return { problem: 'it has no id' };
  }

  return isDocument(document)
    ? { entry: { id: found.id, document } }
    : { problem: firstProblem(validateActionDocument(document).errors) };
};

const connectorSeams = new WeakMap<SpaceAdapter, ConnectorLookups>();

/**
 * A space's connectors as a connector reads them (`space.connector`, at the revision the request resolves to:
 * `withSpaceReads`), each manifest checked as it is read, with the credentials a connector may read (`custom` ones).
 * None where the deployment gives no connectors. One per adapter.
 */
export const connectorLookupsOf = (declared: SpaceAdapter | undefined): ConnectorLookups | undefined => {
  if (!declared?.connector) {
    return undefined;
  }

  const existing = connectorSeams.get(declared);
  if (existing) {
    return existing;
  }

  const space = withSpaceReads(declared);
  const find = space.connector;
  if (!find) {
    return undefined;
  }

  const getCredential = credentialReader(space.credential, 'connector');
  const lookups: ConnectorLookups = {
    getConnector: async (spaceId, connectorId, at) =>
      manifestFrom(await find(spaceId, connectorId, at ?? DRAFT_REVISION), spaceId, connectorId),
    ...(getCredential ? { getCredential } : {})
  };
  connectorSeams.set(declared, lookups);

  return lookups;
};

/** A person as code may read them: public fields alone, whatever the deployment answered beside. */
export const visitorOf = (found: unknown): FunctionVisitor | undefined => {
  if (!isRecord(found) || typeof found.id !== 'number' || typeof found.username !== 'string') {
    return undefined;
  }

  return {
    id: found.id,
    username: found.username,
    ...(typeof found.name === 'string' && found.name ? { name: found.name } : {}),
    ...(typeof found.avatar === 'string' && found.avatar ? { avatar: found.avatar } : {})
  };
};

const actionSeams = new WeakMap<SpaceAdapter, ActionLookups>();

/**
 * What a space declares of its tenants, checked: none where it declares none — and what is wrong said where it declares
 * something that is not one, never read as a space that serves no tenants.
 */
const tenantsContractOf = (declared: unknown): TenantsContract | undefined => {
  if (declared === undefined || declared === null) {
    return undefined;
  }

  const checked = checkTenantsContract(declared);
  if (!checked.ok) {
    throw new Error(checked.problem);
  }

  return checked.contract;
};

/**
 * A space as a run reads it (`adapters.space`, at the revision the request resolves to: `withSpaceReads`), each document
 * checked as it is read. Asked for one, a document that is not one is refused; listed, it is left out and said, so one
 * broken action does not take its space's schedule down. None where the deployment gives no actions (`space.actions`,
 * or `space.action` alone): that is what turns them on. One per adapter.
 */
export function actionLookupsOf(
  space:
    (SpaceAdapter & Required<Pick<SpaceAdapter, 'action'>>) | (SpaceAdapter & Required<Pick<SpaceAdapter, 'actions'>>)
): ActionLookups;
export function actionLookupsOf(space: SpaceAdapter | undefined): ActionLookups | undefined;
export function actionLookupsOf(declared: SpaceAdapter | undefined): ActionLookups | undefined {
  if (!declared) {
    return undefined;
  }

  const existing = actionSeams.get(declared);
  if (existing) {
    return existing;
  }

  const space = withSpaceReads(declared);
  const getAction = space.action;
  if (!getAction) {
    return undefined;
  }

  const lookups = checkedLookups(space, getAction, revisionResolverOf(declared));
  actionSeams.set(declared, lookups);

  return lookups;
}

const checkedLookups = (
  space: SpaceAdapter,
  findAction: NonNullable<SpaceAdapter['action']>,
  revisionOf: RevisionResolver
): ActionLookups => {
  const {
    connector: getConnector,
    data: getData,
    functions: getFunctions,
    pluginFunctions: getPluginFunctions,
    actions: listActions,
    flags
  } = space;
  const { document } = space;
  const getCredential = credentialReader(space.credential, 'action');
  const getConnectorCredential = credentialReader(space.credential, 'connector');

  return {
    ...(document
      ? {
          getTenantsContract: async (spaceId: number, at: SpaceRevision) =>
            tenantsContractOf(
              (await document(spaceId, { environment: at.environment }, at.revision))?.schema.settings.tenants
            ),
          getRouteSegments: async (spaceId: number, at: SpaceRevision) => {
            const schema = (await document(spaceId, { environment: at.environment }, at.revision))?.schema;

            return schema ? routeSegmentsOf(schema) : new Set(SERVER_SEGMENTS);
          }
        }
      : {}),
    getAction: async (spaceId, actionId, at) => {
      const found = await findAction(spaceId, actionId, at ?? DRAFT_REVISION);
      if (found === undefined || found === null) {
        return undefined;
      }

      const read = readAction(found);
      if ('problem' in read) {
        throw new Error(
          `Action "${actionId}" of space ${String(spaceId)} is not a document this server can run — ${read.problem}`
        );
      }

      return read.entry;
    },
    ...(listActions
      ? {
          listActions: async (spaceId, at) =>
            (await listActions(spaceId, at ?? DRAFT_REVISION)).flatMap(found => {
              const read = readAction(found);
              if ('problem' in read) {
                serverLog.warn('actions', `An action of space ${String(spaceId)} is left out — ${read.problem}`);

                return [];
              }

              return [read.entry];
            })
        }
      : {}),
    ...(space.scheduled ? { listScheduledSpaces: space.scheduled } : {}),
    ...(space.maintenance ? { getMaintenance: space.maintenance } : {}),
    ...(getCredential ? { getCredential } : {}),
    ...(getConnectorCredential ? { getConnectorCredential } : {}),
    ...(getConnector
      ? {
          getConnector: async (spaceId, connectorId, at) =>
            manifestFrom(await getConnector(spaceId, connectorId, at ?? DRAFT_REVISION), spaceId, connectorId)
        }
      : {}),
    ...(getFunctions
      ? {
          getFunctions: async (spaceId, at) => {
            const found = await getFunctions(spaceId, at ?? DRAFT_REVISION);
            if (found === undefined || found === null) {
              return undefined;
            }

            if (!isSpaceFunctions(found)) {
              throw new Error(
                `The functions of space ${String(spaceId)} are not what @plitzi/sdk-actions/functions builds for one`
              );
            }

            return found;
          }
        }
      : {}),
    ...(getData
      ? {
          getData: async (spaceId, at) => {
            const found = await getData(spaceId, at ?? DRAFT_REVISION);
            if (found === undefined || found === null) {
              return undefined;
            }

            if (!isProjectData(found)) {
              throw new Error(`The data of space ${String(spaceId)} is not its files' text by path`);
            }

            return found;
          }
        }
      : {}),
    ...(getPluginFunctions
      ? {
          getPluginFunctions: async (spaceId, at) => {
            const found = await getPluginFunctions(spaceId, at ?? DRAFT_REVISION);
            if (found === undefined || found === null) {
              return undefined;
            }

            if (!isPluginFunctions(found)) {
              throw new Error(
                `The plugin functions of space ${String(spaceId)} are not, by plugin type, what @plitzi/sdk-actions/functions builds for one`
              );
            }

            return found;
          }
        }
      : {}),
    ...(flags ? { getFlags: (spaceId, at) => flags(spaceId, at ?? DRAFT_REVISION) } : {}),
    revisionOf
  };
};

const isFunction = (value: unknown): boolean => typeof value === 'function';

/** A driver as `createDbDrivers` builds one: the engine a credential names, and how to query it. */
const isDbDriver = (value: unknown): value is ActionDbDriver =>
  isRecord(value) && typeof value.engine === 'string' && isFunction(value.query);

/** The functions config as `@plitzi/sdk-actions/functions` builds it: native and plugin definitions, a runner, ceilings. */
const isFunctionsConfig = (value: unknown): value is NonNullable<ActionsConfig['functions']> =>
  isRecord(value) &&
  (value.native === undefined || (Array.isArray(value.native) && value.native.every(isRecord))) &&
  (value.plugins === undefined || (isRecord(value.plugins) && Object.values(value.plugins).every(isRecord))) &&
  (value.runner === undefined ||
    (isRecord(value.runner) && isFunction(value.runner.describe) && isFunction(value.runner.invoke))) &&
  (value.limits === undefined || isRecord(value.limits)) &&
  (value.jobs === undefined ||
    (isRecord(value.jobs) && (value.jobs.limitsFor === undefined || isFunction(value.jobs.limitsFor)))) &&
  (value.oauth === undefined ||
    (isRecord(value.oauth) &&
      (value.oauth.callbackOrigin === undefined || typeof value.oauth.callbackOrigin === 'string')));

/** Whether a value is an origin as a browser writes it — `https://example.com`, no path or trailing slash. */
const isOrigin = (value: string): boolean => {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
};

/** The deployment's database drivers, each held to what a `db` task calls — or why one is not, as the server starts. */
export const dbDriversOf = (drivers: readonly unknown[] | undefined): ActionDbDriver[] | undefined => {
  if (drivers === undefined) {
    return undefined;
  }

  const wrong = drivers.findIndex(driver => !isDbDriver(driver));
  if (wrong >= 0) {
    throw new Error(
      `action.dbDrivers[${String(wrong)}] is not a database driver: it needs an \`engine\` and a \`query\` function.`
    );
  }

  return drivers.filter(isDbDriver);
};

/** The deployment's functions config, held to what runs a space's code — or why it is not, as the server starts. */
export const functionsConfigOf = (config: unknown): ActionsConfig['functions'] => {
  if (config === undefined) {
    return undefined;
  }

  if (!isFunctionsConfig(config)) {
    throw new Error(
      '`functions` is not what @plitzi/sdk-actions/functions configures: `native` definitions, `plugins` by type, a `runner` with `describe` and `invoke`, `limits`, `jobs` with a `limitsFor` function, `oauth` with a `callbackOrigin`.'
    );
  }

  const callbackOrigin = config.oauth?.callbackOrigin;
  if (callbackOrigin !== undefined && !isOrigin(callbackOrigin)) {
    throw new Error(
      `\`functions.oauth.callbackOrigin\` is an origin, as a browser writes it — \`https://example.com\`, no path or slash — not "${callbackOrigin}"`
    );
  }

  return config;
};
