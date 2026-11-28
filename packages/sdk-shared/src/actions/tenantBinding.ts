import type { ActionDocument } from '../types';

export type TenantBindingWarning = { code: 'db-query-without-tenant'; nodeId: string; message: string };

const TENANT_ID = /\{\{[^}]*\btenant\.id\b[^}]*\}\}/u;

/**
 * In a space that serves many businesses, a statement to the space's own database that binds no tenant (`{{ tenant.id
 * }}`) reads and writes every tenant's rows alike — what the platform's own stores never let a run do (RFC 0035 §8.3).
 * Said for each such step; a statement meant for the whole space, run by a space-wide role, says so by being written
 * in an action no tenant's page calls, and the warning is then the author's to read.
 */
export const tenantBindingWarnings = (actionName: string, document: ActionDocument): TenantBindingWarning[] =>
  Object.values(document.nodes)
    .filter(node => node.enabled && node.action === 'db.query')
    .filter(node => {
      const bound = node.params.params;

      return !TENANT_ID.test(typeof bound === 'string' ? bound : JSON.stringify(bound ?? ''));
    })
    .map(node => ({
      code: 'db-query-without-tenant' as const,
      nodeId: node.id,
      message: `Action "${actionName}", step "${node.title || node.id}", queries the space's database without binding the tenant: in a space that serves many businesses it reads every tenant's rows. Bind \`{{ tenant.id }}\` in its parameters and filter on it.`
    }));
