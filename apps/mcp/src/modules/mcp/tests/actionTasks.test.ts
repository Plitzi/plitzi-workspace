import { describe, expect, it } from 'vitest';

import { buildSpace } from './helpers';
import { readResource } from '../resources';

import type { Space } from '../helpers';

const task = (namespace: string, action: string) => ({
  name: `${namespace}.${action}`,
  namespace,
  action,
  title: action,
  params: {}
});

const space = {
  ...buildSpace(),
  actionTasks: [task('kv', 'get'), task('kv', 'set'), task('email', 'send')]
} as unknown as Space;

const read = (path: string) => readResource(space, { environment: 'main' }, `plitzi://actions/main/tasks${path}`)?.data;

describe('the server tasks an action is built from', () => {
  it('are read as an index, by namespace or one by its name', () => {
    expect(read('')).toMatchObject({
      tasks: { kv: { 'kv.get': 'get', 'kv.set': 'set' }, email: { 'email.send': 'send' } }
    });
    expect(read('/kv')).toEqual({ tasks: [task('kv', 'get'), task('kv', 'set')] });
    expect(read('/kv.set')).toEqual({ tasks: [task('kv', 'set')] });
  });

  it('leave out, saying which plan has them, those the space’s plan does not include', () => {
    const tenants = { included: false, label: 'Tenants', requires: 'App+', upgradeUrl: 'u' };
    const free = {
      ...space,
      actionTasks: [task('kv', 'get'), task('tenant', 'create')],
      entitlements: { capabilities: { tenants } }
    } as unknown as Space;

    expect(readResource(free, { environment: 'main' }, 'plitzi://actions/main/tasks')?.data).toMatchObject({
      tasks: { kv: { 'kv.get': 'get' } },
      notInPlan: { tenant: 'App+' }
    });
  });

  it('say the namespaces there are when one is asked for that is not', () => {
    expect(read('/kv.append')).toEqual({ tasks: [], namespaces: ['kv', 'email'] });
  });
});
