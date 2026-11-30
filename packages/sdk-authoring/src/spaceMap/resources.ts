import type { SpaceMapResourceKind } from './types';

/** What one task step reaches, as the map draws it: the resource, a word that names it there, and whether it writes. */
export type TaskReach = {
  id: string;
  kind: SpaceMapResourceKind;
  label: string;
  detail?: string;
  writes: boolean;
};

/** The platform's tasks that only read; every other task of a resource changes something — or sends it. */
const READS: ReadonlySet<string> = new Set([
  'kv.get',
  'list.range',
  'settings.get',
  'connector.read',
  'auth.currentUser',
  'auth.requireRole',
  'tenant.get',
  'tenant.list',
  'tenant.reports',
  'tenant.usage',
  'tenant.people'
]);

/** Steps that are the flow's own — its order, its shape, its answer — and reach nothing past it. */
const OWN_STEPS: ReadonlySet<string> = new Set(['flow', 'transform', 'stream']);

const KINDS: Readonly<Record<string, { kind: SpaceMapResourceKind; label: string }>> = {
  kv: { kind: 'kv', label: 'Kept data' },
  list: { kind: 'kv', label: 'Kept data' },
  settings: { kind: 'settings', label: 'Settings' },
  email: { kind: 'email', label: 'Email' },
  realtime: { kind: 'realtime', label: 'Realtime channels' },
  tenant: { kind: 'tenants', label: 'Tenants' },
  auth: { kind: 'accounts', label: 'Accounts' }
};

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** A literal value, not one a template builds: what a map can name. */
const literal = (value: unknown): string | undefined => {
  const written = text(value);

  return written && !written.includes('{{') && !written.includes('{%') ? written : undefined;
};

/** The host an address names, when it is written out to it: `https://api.stripe.com/v1/…` → `api.stripe.com`. */
const hostOf = (url: unknown): string | undefined => {
  const match = /^https?:\/\/([^/{}\s?#]+)/i.exec(text(url));

  return match ? match[1].toLowerCase() : undefined;
};

/**
 * What a task step of an action reaches, read off its name and params alone: the kept data, the settings, a database
 * or a connector by the credential it names, an outside host, the space's realtime channels, its tenants and its
 * accounts — and, for a task the platform does not have, the space's own code, by the namespace it is published under.
 * A step of the flow's own (`flow.*`, `transform.*`) reaches nothing.
 */
export const taskReach = (task: string, params: Readonly<Record<string, unknown>>): TaskReach | undefined => {
  const [namespace = '', name = ''] = task.split('.');
  if (!namespace || !name || OWN_STEPS.has(namespace)) {
    return undefined;
  }

  const writes = !READS.has(task);
  if (namespace === 'http') {
    const host = hostOf(params.url);
    const method = text(params.method).toUpperCase();

    return host
      ? { id: `http:${host}`, kind: 'http', label: host, writes: method !== '' && method !== 'GET' }
      : { id: 'http', kind: 'http', label: 'Addresses a flow builds', writes: method !== '' && method !== 'GET' };
  }

  if (namespace === 'db') {
    const credential = literal(params.credential);

    return {
      id: credential ? `database:${credential}` : 'database',
      kind: 'database',
      label: credential ?? 'A database',
      writes: /^\s*(insert|update|delete|replace|create|drop|alter)\b/i.test(text(params.sql))
    };
  }

  if (namespace === 'connector') {
    const connector = literal(params.connector);

    return {
      id: connector ? `connector:${connector}` : 'connector',
      kind: 'connector',
      label: connector ?? 'A connector',
      writes
    };
  }

  const known = KINDS[namespace] as { kind: SpaceMapResourceKind; label: string } | undefined;
  if (known) {
    const detail =
      known.kind === 'email'
        ? literal(params.credential)
        : known.kind === 'realtime'
          ? literal(params.topic)
          : undefined;

    return { id: known.kind, kind: known.kind, label: known.label, writes, ...(detail ? { detail } : {}) };
  }

  // No task of the platform's: the space's own code — its functions, published under the space's namespace.
  return { id: `code:${namespace}`, kind: 'code', label: `Code: ${namespace}`, detail: name, writes: true };
};
