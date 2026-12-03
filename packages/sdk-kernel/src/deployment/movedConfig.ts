/**
 * Where each adapter a server once took on its own is given now: one adapter per subject (`SSRAdapters`). An object the
 * types did not see may still carry one of these, and a server answering it would serve beside what the deployment
 * meant — so it is refused at start, naming where it goes. One table for every server that takes adapters.
 */
const MOVED: Readonly<Record<string, string>> = {
  getSpaceDeployment: 'adapters.space.resolve',
  getOfflineData: 'adapters.space.document',
  getShareImage: 'adapters.space.shareImage',
  getRscData: 'adapters.space.rscData',
  meter: 'adapters.metering.meter',
  recordScriptPolicyReport: 'adapters.metering.scriptPolicyReport',
  getGrant: 'adapters.authoring.grant',
  admitToolCalls: 'adapters.authoring.admit',
  getSchema: 'adapters.authoring.schema.get',
  saveSchema: 'adapters.authoring.schema.save',
  getStyle: 'adapters.authoring.style.get',
  saveStyle: 'adapters.authoring.style.save',
  getComponentCatalog: 'adapters.authoring.components',
  getConnectors: 'adapters.authoring.connectors.list',
  saveConnector: 'adapters.authoring.connectors.save',
  deleteConnector: 'adapters.authoring.connectors.delete',
  getActions: 'adapters.authoring.actions.list',
  getActionTasks: 'adapters.authoring.actions.tasks',
  saveAction: 'adapters.authoring.actions.save',
  deleteAction: 'adapters.authoring.actions.delete',
  getFunctions: 'adapters.authoring.functions.get',
  saveFunctions: 'adapters.authoring.functions.save',
  tryFunction: 'adapters.authoring.functions.try',
  getData: 'adapters.authoring.data.get',
  saveData: 'adapters.authoring.data.save',
  runE2eTests: 'adapters.authoring.e2e',
  getEntitlements: 'adapters.authoring.entitlements',
  getRenderCredential: 'adapters.authoring.renderCredential',
  getChanges: 'adapters.authoring.changes',
  getActivity: 'adapters.authoring.activity',
  releases: 'adapters.authoring.releases'
};

/** Refuses an adapter given where it was, naming where each goes now. `server` names who refuses it (`createServer`). */
export const refuseLooseAdapters = (adapters: object, server: string): void => {
  const given = Object.entries(MOVED).filter(([name]) => name in adapters);
  if (given.length > 0) {
    throw new Error(
      `${server}'s adapters do not take ${given.map(([name]) => name).join(', ')}: ` +
        `${given.map(([name, now]) => `${name} is ${now}`).join(', ')}.`
    );
  }
};

/**
 * What the actions engine's configuration once carried of a space — `action.lookups`, `connectors` — and where it is
 * given now: everything a run reads of a space is `adapters.space`. Refused at start for the same reason.
 */
const LOOKUPS =
  'action.lookups is adapters.space: action, actions, scheduled, credential, connector, functions, pluginFunctions, ' +
  'data, flags (getAction is action, listActions actions, listScheduledSpaces scheduled, each other drops its get; ' +
  'credential answers { kind, values })';
const CONNECTORS = 'connectors is adapters.space: connector, credential (credential answers { kind, values })';

/** Refuses `action.lookups` and `connectors` where `server` is given them, naming where each goes now. */
export const refuseLooseEngineConfig = (config: object, server: string): void => {
  const action: unknown = 'action' in config ? config.action : undefined;
  const moved = [
    ...(typeof action === 'object' && action !== null && 'lookups' in action ? [['action.lookups', LOOKUPS]] : []),
    ...('connectors' in config ? [['connectors', CONNECTORS]] : [])
  ];
  if (moved.length > 0) {
    throw new Error(
      `${server} does not take ${moved.map(([name]) => name).join(', ')}: ${moved.map(([, now]) => now).join('; ')}.`
    );
  }
};

/** Where each option a server's configuration once took on its own is said now — the options every server shares. */
export const MOVED_BASE_OPTIONS: Readonly<Record<string, string>> = {
  frameOptions: 'security.frameOptions',
  hsts: 'security.hsts',
  crossOriginOpenerPolicy: 'security.crossOriginOpenerPolicy',
  crossSiteWrites: 'security.crossSiteWrites',
  cacheTtlMs: 'cache.ttlMs'
};

/**
 * Refuses an option given where it was, naming where each goes now (`moved`: its old name, its place). Given by an
 * object the types did not see, it would be ignored and the deployment would believe it was in force.
 */
export const refuseMovedOptions = (config: object, moved: Readonly<Record<string, string>>, server: string): void => {
  const given = Object.entries(moved).filter(([name]) => name in config);
  if (given.length > 0) {
    throw new Error(
      `${server} does not take ${given.map(([name]) => name).join(', ')}: ` +
        `${given.map(([name, now]) => `${name} is ${now}`).join(', ')}.`
    );
  }
};
