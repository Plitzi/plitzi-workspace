import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import { TENANT_PERMISSIONS } from '@plitzi/sdk-shared/tenants';

import { requirePermission, storeOf, tenantOf } from './tenant';

import type { ActionTask } from '../types';

/**
 * A tenant's own website embedding its pages — a salon's booking in the salon's site, in an iframe: the sites it names
 * are added to the `frame-ancestors` of its pages, and to no other tenant's. The page it embeds tells those sites how
 * tall it is and what happened in it (`navigation.embedded`, the `host.notify` step).
 */

/** What one tenant may name: a site or two of its own, not a list to frame it anywhere. */
const MOST_SITES = 10;

/** A site on this machine, which is made over http before it is published. */
const ON_THIS_MACHINE = /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9-]+\.localhost)$/;

/** One site as its origin — `https://acmenails.example` — or nothing, when it is none. */
const originOf = (value: string): string | undefined => {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return undefined;
  }

  const secure = url.protocol === 'https:' || (url.protocol === 'http:' && ON_THIS_MACHINE.test(url.hostname));
  if (!secure || url.username || url.password || url.hostname.includes('*')) {
    return undefined;
  }

  return url.origin;
};

/** The sites as a step hands them: a list, or text with one site a line or a comma apart. */
const listOf = (sites: unknown): string[] => {
  if (Array.isArray(sites)) {
    return sites.map(site => (typeof site === 'string' ? site : JSON.stringify(site)));
  }

  if (typeof sites === 'string') {
    const text = sites.trim();
    if (text.startsWith('[')) {
      try {
        return listOf(JSON.parse(text) as unknown);
      } catch {
        // Read as the text it is.
      }
    }

    return text.split(/[\s,]+/).filter(Boolean);
  }

  return [];
};

const setEmbedSites: ActionTask<{ sites: unknown }> = {
  namespace: 'tenant',
  action: 'setEmbedSites',
  title: 'Set Tenant Embed Sites',
  description:
    'The sites that may put the pages of the tenant whose page asked in an iframe — its own website embedding its booking — all of them, `[]` none: each an origin (`https://acmenails.example`). Answers the `tenant`. Needs `tenantManage`.',
  params: {
    sites: { type: 'text', canBind: true, defaultValue: '', label: 'Sites (one a line, or a list)' }
  },
  run: async ({ sites }, ctx) => {
    const tenants = storeOf(ctx);
    const { id, slug } = tenantOf(ctx, 'tenant.setEmbedSites');
    requirePermission(ctx, TENANT_PERMISSIONS.manage);
    const named = listOf(sites);
    const wrong = named.filter(site => originOf(site) === undefined);
    if (wrong.length > 0) {
      // Said to whoever typed them, in production too: a refusal's words reach the caller.
      throw new ActionRefusal(
        `${wrong.map(site => JSON.stringify(site)).join(', ')} is not a site's address: write it as https://shop.example.com — http only for a site on this machine (http://localhost:8096). Nothing was saved`,
        { code: 'invalid' }
      );
    }

    const origins = [...new Set(named.map(site => originOf(site) ?? site))];
    if (origins.length > MOST_SITES) {
      throw new ActionRefusal(`A tenant names ${String(MOST_SITES)} sites at most; this is ${String(origins.length)}`, {
        code: 'invalid'
      });
    }

    const tenant = await tenants.setEmbedSites(id, origins);
    if (!tenant) {
      throw new ActionRefusal('The tenant is gone: nothing was saved', { code: 'gone' });
    }

    ctx.log(
      origins.length > 0
        ? `The tenant "${slug}" may now be framed by ${origins.join(', ')}`
        : `The tenant "${slug}" may be framed by no site of its own`
    );

    return { tenant };
  }
};

export const tenantEmbedTasks = [setEmbedSites] as ActionTask<Record<string, unknown>>[];
