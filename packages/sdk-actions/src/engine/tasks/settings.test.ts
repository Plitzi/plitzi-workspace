import { describe, expect, it } from 'vitest';

import { settingsTasks } from './settings';
import { createKvStore } from '../runtime/kvStore';
import { createMemoryKv } from '../runtime/memoryKv';
import { namespaceKv } from '../runtime/namespaceKv';

import type { ActionTaskContext } from '../types';
import type { ActionKvStore } from '@plitzi/sdk-shared/functions';

/**
 * A space's own settings: set from its own pages, read by every run — a tenant's included — and where a space starts
 * them only until its people set them.
 */

const store = createKvStore(createMemoryKv());

const run = (
  overrides: Partial<ActionTaskContext> = {},
  spaceKv: ActionKvStore = namespaceKv(store, 4, 'production')
) =>
  ({
    spaceId: 4,
    environment: 'production',
    trigger: 'call',
    callerId: 'user:1',
    spaceKv,
    log: () => undefined,
    ...overrides
  }) as unknown as ActionTaskContext; // What the settings tasks read of a run.

const task = (action: string) => {
  const found = settingsTasks.find(entry => entry.action === action);
  if (!found) {
    throw new Error(`No settings.${action}`);
  }

  return (params: Record<string, unknown>, ctx: ActionTaskContext) =>
    found.run({ rules: '', defaults: '', ...params }, ctx);
};

const read = (defaults: Record<string, string>, ctx: ActionTaskContext = run()) =>
  task('get')({ defaults: JSON.stringify(defaults) }, ctx);

const write = (values: Record<string, string>, ctx: ActionTaskContext = run(), rules: Record<string, unknown> = {}) =>
  task('set')({ values: JSON.stringify(values), rules: JSON.stringify(rules) }, ctx);

const RULES = {
  supportEmail: { type: 'email' },
  graceDays: { type: 'whole', least: 0, most: 31 },
  note: { type: 'text' }
};

describe('a space’s settings', () => {
  it('start where the space starts them, and hold what its people set — read the same from a tenant’s page', async () => {
    expect(await read({ supportEmail: 'hello@space.example', graceDays: '3' })).toEqual({
      values: { supportEmail: 'hello@space.example', graceDays: '3' },
      defaulted: ['supportEmail', 'graceDays']
    });

    expect(await write({ supportEmail: '  help@space.example ' }, run(), RULES)).toEqual({
      changed: ['supportEmail'],
      message: 'Saved: supportEmail'
    });
    const onATenant = run({ tenant: { id: 't-1', slug: 'acme' }, callerId: 'ip:1' });
    expect(await read({ supportEmail: 'hello@space.example', graceDays: '3' }, onATenant)).toEqual({
      values: { supportEmail: 'help@space.example', graceDays: '3' },
      defaulted: ['graceDays']
    });
  });

  it('say when a save changed nothing, and go back to where they start when set empty', async () => {
    await write({ graceDays: '5' }, run(), RULES);
    expect(await write({ graceDays: '5' }, run(), RULES)).toEqual({
      changed: [],
      message: 'Nothing changed: every setting already held that'
    });

    expect(await write({ graceDays: '' }, run(), RULES)).toMatchObject({ changed: ['graceDays'] });
    expect(await read({ graceDays: '3' })).toEqual({ values: { graceDays: '3' }, defaulted: ['graceDays'] });
  });

  it('saved as where they start, are the start: nothing kept, nothing said changed', async () => {
    const starts = JSON.stringify({ reportsDays: '30', reportsHideAfter: '3' });
    const save = (values: Record<string, string>) =>
      task('set')({ values: JSON.stringify(values), defaults: starts }, run());

    expect(await save({ reportsDays: '30', reportsHideAfter: '3' })).toMatchObject({ changed: [] });
    expect(await save({ reportsDays: '45', reportsHideAfter: '3' })).toMatchObject({ changed: ['reportsDays'] });
    expect(await save({ reportsDays: '30', reportsHideAfter: '' })).toMatchObject({ changed: ['reportsDays'] });
    expect(await task('get')({ defaults: starts }, run())).toEqual({
      values: { reportsDays: '30', reportsHideAfter: '3' },
      defaulted: ['reportsDays', 'reportsHideAfter']
    });
  });

  it('are each environment’s own', async () => {
    await write({ 'reports.hideAfter': '5' });
    const staging = run({ environment: 'staging' }, namespaceKv(store, 4, 'staging'));

    expect(await read({ 'reports.hideAfter': '3' }, staging)).toMatchObject({ defaulted: ['reports.hideAfter'] });
  });

  it('are held to their rules, and none is written unless all hold', async () => {
    await expect(
      write({ supportEmail: 'help@new.example', graceDays: '45', note: 'Ok' }, run(), RULES)
    ).rejects.toThrow('Nothing was saved: "graceDays" is a whole number from 0 to 31, not "45"');
    await expect(write({ supportEmail: 'nobody', graceDays: '2.5' }, run(), RULES)).rejects.toThrow(
      '"supportEmail" is an email address — name@example.com — not "nobody"; "graceDays" is a whole number from 0 to 31, not "2.5"'
    );
    expect(await read({ supportEmail: 'hello@space.example', note: '' })).toMatchObject({
      values: { supportEmail: 'help@space.example', note: '' }
    });

    await expect(write({ days: '1' }, run(), { days: { type: 'date' } })).rejects.toThrow('The rule of "days" is');
    await expect(write({ days: '1' }, run(), { days: { type: 'whole', least: '1' } })).rejects.toThrow(
      '`least` is a whole number'
    );
  });

  it('are never set from a tenant’s page, nor under a name that is none, nor past their length', async () => {
    await expect(write({ supportEmail: 'x@y.example' }, run({ tenant: { id: 't-1', slug: 'acme' } }))).rejects.toThrow(
      "a tenant's page does not configure the space"
    );
    await expect(read({ 'Support Email': '' })).rejects.toThrow("is not a setting's name");
    await expect(write({ note: 'x'.repeat(2001) })).rejects.toThrow('"note" holds 2000 characters at most');
    await expect(task('get')({ defaults: '[1]' }, run())).rejects.toThrow('`defaults` is a JSON object');
    await expect(task('get')({ defaults: '{}' }, run())).rejects.toThrow('`defaults` names no setting');
    await expect(task('set')({ values: '{"a": true}' }, run())).rejects.toThrow('"a" is a text or a number');
  });
});
