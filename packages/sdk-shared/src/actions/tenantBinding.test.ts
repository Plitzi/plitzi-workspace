import { describe, expect, it } from 'vitest';

import { tenantBindingWarnings } from './tenantBinding';

import type { ActionDocument } from '../types';

const step = (id: string, params: string) => ({
  id,
  title: id,
  type: 'task',
  action: 'db.query',
  params: { credential: 'db', sql: 'SELECT * FROM orders WHERE tenant_id = ?', params },
  preview: {},
  elementId: null,
  beforeNode: '',
  afterNode: '',
  flowId: 'flow',
  enabled: true
});

describe('a statement in a space that serves many businesses', () => {
  it('is said when it binds no tenant, and not when it does', () => {
    const document = {
      name: 'Orders',
      nodes: { bound: step('bound', '[{{ tenant.id }}]'), open: step('open', '[{{ input.id }}]') }
    } as unknown as ActionDocument;

    expect(tenantBindingWarnings('orders', document)).toEqual([
      expect.objectContaining({ code: 'db-query-without-tenant', nodeId: 'open' })
    ]);
  });
});
