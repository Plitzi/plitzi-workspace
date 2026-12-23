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
  it('are read whole, by namespace or one by its name', () => {
    expect(read('')).toMatchObject({ tasks: [{ name: 'kv.get' }, { name: 'kv.set' }, { name: 'email.send' }] });
    expect(read('/kv')).toEqual({ tasks: [task('kv', 'get'), task('kv', 'set')] });
    expect(read('/kv.set')).toEqual({ tasks: [task('kv', 'set')] });
  });

  it('say the namespaces there are when one is asked for that is not', () => {
    expect(read('/kv.append')).toEqual({ tasks: [], namespaces: ['kv', 'email'] });
  });
});
