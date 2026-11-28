/**
 * The space a connection belongs to — and, in a space that serves many businesses, the tenant (RFC 0035): its topics are
 * that space's, and that tenant's, and no other's.
 */
export type RealtimeSpace = { spaceId: number; environment: string; tenant?: string };

/**
 * What every key and adapter channel of a space's realtime is under: two spaces — or two tenants of one — never share a
 * topic, a grant, a presence or a retained message, though their pages name the topic the same.
 */
export const realtimeScope = ({ spaceId, environment, tenant }: RealtimeSpace, separator = ':'): string =>
  [String(spaceId), environment, ...(tenant === undefined ? [] : [`t~${tenant}`])].join(separator);
