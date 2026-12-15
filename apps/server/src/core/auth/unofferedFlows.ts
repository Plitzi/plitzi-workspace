import { serverLog } from '@plitzi/sdk-kernel/log';
import { placeKey } from '@plitzi/sdk-shared/branches';

import { notOfferedBecause } from './api/values';
import { authFlowOf } from './routes';

import type { SpaceAdapter } from '@plitzi/sdk-kernel/types';

/** One address a space's pages ask for, whose flow this server does not offer, and why. */
export type UnofferedFlow = { path: string; why: string };

/**
 * The account flows a space's pages ask for — every address under `basePath` its document names as a whole value (a
 * step's `url`, a link's `href`) — that this server does not offer (`capabilities`, as `/auth/capabilities` answers):
 * each answers 404 saying why, and a page that reads the answer as done tells its visitor something that never
 * happened. A flow `capabilities` does not name is taken as offered.
 */
export const unofferedFlowsOf = (
  document: unknown,
  capabilities: Readonly<Record<string, boolean>>,
  basePath = '/auth'
): UnofferedFlow[] => {
  const base = basePath.replace(/\/+$/, '');
  const asked = new Set<string>();
  const visit = (value: unknown): void => {
    if (typeof value === 'string') {
      const path = value.split(/[?#]/, 1)[0] ?? '';
      if (path.startsWith(`${base}/`)) {
        asked.add(path);
      }

      return;
    }

    if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (typeof value === 'object' && value !== null) {
      Object.values(value).forEach(visit);
    }
  };
  visit(document);

  return [...asked].sort().flatMap(path => {
    const flow = authFlowOf(path.slice(base.length));

    return flow && !capabilities[flow] ? [{ path, why: notOfferedBecause(flow) }] : [];
  });
};

type DocumentRead = NonNullable<SpaceAdapter['document']>;

/**
 * A space's document read, said once for each space, environment and revision when its pages ask for account flows this
 * server does not offer — where whoever runs it looks, before a visitor is told something that never happened.
 */
export const sayingUnofferedFlows = (
  document: DocumentRead,
  capabilities: Readonly<Record<string, boolean>>,
  basePath: string
): DocumentRead => {
  const said = new Set<string>();

  return async (spaceId, place, revision) => {
    const read = await document(spaceId, place, revision);
    const key = `${String(spaceId)}:${placeKey(place)}:${String(revision)}`;
    if (read && !said.has(key)) {
      said.add(key);
      for (const { path, why } of unofferedFlowsOf(read.schema, capabilities, basePath)) {
        serverLog.warn('auth', `space ${String(spaceId)}'s pages ask for ${path}, which answers 404: ${why}`);
      }
    }

    return read;
  };
};
