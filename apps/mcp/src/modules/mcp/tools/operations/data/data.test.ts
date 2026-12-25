import { describe, expect, it, vi } from 'vitest';

import { resourceErrorMessage } from '../../../resources/canonical';
import { readResource } from '../../../resources/router';
import { buildSpace } from '../../../tests/helpers';
import { apply } from '../../apply';

import type { Space } from '../../../helpers';
import type { Persisters } from '../../../types';
import type { DataSaveResult, FunctionsSaveResult } from '@plitzi/sdk-shared';

/**
 * The space's own data, for an agent: read as a provider would, written a file at a time, and saved whole with the
 * batch — refused where a file is wrong, before the documents are written.
 */

const withData = (files: Record<string, string> = { 'products.json': '[{"id":1}]' }): Space => ({
  ...buildSpace(),
  data: { files, version: 'd1' }
});

/** A plan that keeps none of the space's own files. */
const FREE = {
  tierLabel: 'Free',
  snapshotsKept: 0,
  analyticsDays: 7,
  journeysPerSpace: 1,
  serverRunsPerMonth: 10,
  storageBytes: 0,
  moreStorage: { requires: 'Site', allows: 1, upgradeUrl: 'https://plitzi.com/pricing' },
  capabilities: {}
};

const saving = (answer: DataSaveResult) => {
  const saveData = vi.fn<NonNullable<Persisters['saveData']>>(() => Promise.resolve(answer));
  const schema = vi.fn(() => Promise.resolve());
  const persisters: Persisters = { saveData, schema };

  return { persisters, saveData, schema };
};

describe('data file ops', () => {
  it('save the files whole, against the version the batch read', async () => {
    const { persisters, saveData } = saving({ ok: true, version: 'd2' });
    const result = await apply(
      {
        operations: [
          { type: 'upsertDataFile', path: 'shop/hours.json', content: '{"open":9}' },
          { type: 'deleteDataFile', path: 'products.json' }
        ]
      },
      withData(),
      persisters
    );

    expect(result).toMatchObject({ applied: true, persisted: true, summary: { created: 1, deleted: 1 } });
    expect(saveData).toHaveBeenCalledWith({ 'shop/hours.json': '{\n  "open": 9\n}\n' }, 'd1');
  });

  it('change part of a file, sending only that part', async () => {
    const { persisters, saveData } = saving({ ok: true, version: 'd2' });
    const result = await apply(
      {
        operations: [
          {
            type: 'patchDataFile',
            path: 'products.json',
            changes: [
              { at: [{ id: 1 }, 'name'], set: 'Mug' },
              { at: [], append: { id: 2 } }
            ]
          }
        ]
      },
      withData(),
      persisters
    );

    expect(result).toMatchObject({ applied: true, summary: { updated: 1 } });
    expect(JSON.parse(saveData.mock.calls[0][0]['products.json'])).toEqual([{ id: 1, name: 'Mug' }, { id: 2 }]);
  });

  it('refuse a part that is not there, and a file whose long numbers would come back others', async () => {
    const patch = (files: Record<string, string>) =>
      apply(
        { operations: [{ type: 'patchDataFile', path: 'products.json', changes: [{ at: ['a', 'b'], set: 1 }] }] },
        withData(files),
        saving({ ok: true, version: 'd2' }).persisters
      );

    expect((await patch({ 'products.json': '{"c":1}' })).errors?.[0]).toMatchObject({
      code: 'bad-value',
      message: '"products.json": the file has no field "a"',
      validValues: ['c']
    });
    expect((await patch({ 'products.json': '{"a":{"id":12345678901234567}}' })).errors?.[0].message).toContain(
      'too long'
    );
  });

  // A plan is not a race: told to read again and redo, an agent did, and was refused again.
  it.each([
    [{ status: 402, limit: 'storage', error: 'The Site plan keeps data' }, 'not-allowed', 'tell the person'],
    [{ status: 503, limit: 'storage', error: 'Not answering' }, 'unanswered', 'again in a minute'],
    [{ status: 409, limit: 'version', error: 'Moved on' }, 'changed-since', 'Read plitzi://data/main again'],
    [{ status: 413, limit: 'size', error: 'Too heavy' }, 'bad-value', 'connector']
  ] as const)('say a refusal (%o) as what it is', async (refusal, code, hint) => {
    const result = await apply(
      { operations: [{ type: 'upsertDataFile', path: 'a.json', content: '{}' }] },
      withData(),
      saving({ ok: false, refusal }).persisters
    );

    expect(result.errors).toEqual([
      expect.objectContaining({ code, message: refusal.error, hint: expect.stringContaining(hint) as string })
    ]);
  });

  // Told its address "matches no resource template", an agent looked for another way to write the address.
  it('are missing, not misspelt, when the file named is not there', () => {
    expect(
      JSON.parse(resourceErrorMessage({ environment: 'main' }, 'plitzi://data/main/shop/gone.json'))
    ).toMatchObject({
      error: 'missing'
    });
  });

  it('are said not to be writable where the plan keeps none', () => {
    expect(
      readResource({ ...withData(), entitlements: FREE }, { environment: 'main' }, 'plitzi://data/main')?.data
    ).toMatchObject({ available: true, writable: false, reason: expect.stringContaining('Site') as string });
    // Nothing left to read either: "available" had an agent write the file, and be refused.
    expect(
      readResource({ ...withData({}), entitlements: FREE }, { environment: 'main' }, 'plitzi://data/main')?.data
    ).toMatchObject({ available: false, writable: false });
    expect(readResource(withData(), { environment: 'main' }, 'plitzi://data/main')?.data).not.toHaveProperty(
      'writable'
    );
  });

  // A dry run said the file would be written, and the same batch was refused as it was saved.
  it.each([true, false])('are refused by a plan that keeps none, a dry run (%s) as the save', async dryRun => {
    const { persisters, saveData } = saving({ ok: true, version: 'd2' });
    const write = (space: Space, content: string) =>
      apply({ dryRun, operations: [{ type: 'upsertDataFile', path: 'products.json', content }] }, space, persisters);
    const refused = await write({ ...withData(), entitlements: FREE }, '[]');

    expect(refused).toMatchObject({
      applied: false,
      errors: [{ code: 'not-allowed', path: 'data', message: expect.stringContaining('Site plan') as string }]
    });
    expect(saveData).not.toHaveBeenCalled();
    expect((await write({ ...withData(), entitlements: { ...FREE, storageBytes: 100 } }, '[]')).errors).toBeUndefined();
    expect(
      (await write({ ...withData({ 'products.json': '[]\n' }), entitlements: FREE }, '[]\n')).errors
    ).toBeUndefined();
  });

  it('refuse the functions too where the plan keeps no files', async () => {
    const space: Space = {
      ...withData(),
      functions: { files: {}, version: 'v1', manifest: null, offer: null, sizes: ['small'] },
      entitlements: FREE
    };
    const { errors } = await apply(
      { dryRun: true, operations: [{ type: 'upsertFunctionFile', path: 'index.ts', content: 'export default {};' }] },
      space
    );

    expect(errors).toMatchObject([{ code: 'not-allowed', path: 'functions' }]);
  });

  it('keep a file laid out by hand as it was written', async () => {
    const { persisters, saveData } = saving({ ok: true, version: 'd2' });
    const content = '[\n  { "id": 1 },\n  { "id": 2 }\n]\n';
    await apply({ operations: [{ type: 'upsertDataFile', path: 'products.json', content }] }, withData(), persisters);

    expect(saveData).toHaveBeenCalledWith({ 'products.json': content }, 'd1');
  });

  it('refuse a file that is not JSON where it is written, and save nothing', async () => {
    const { persisters, saveData } = saving({ ok: true, version: 'd2' });
    const result = await apply(
      { operations: [{ type: 'upsertDataFile', path: 'products.json', content: '[{"id":' }] },
      withData(),
      persisters
    );

    expect(result.applied).toBe(false);
    expect(result.errors?.[0]?.message).toContain('"products.json" is not JSON');
    expect(saveData).not.toHaveBeenCalled();
  });

  it('refuse the batch with what the platform says, by file, before the documents are written', async () => {
    const { persisters, schema } = saving({
      ok: false,
      problems: [{ file: '../x.json', message: 'is not a data file: a path of plain segments ending in .json' }]
    });
    const result = await apply(
      {
        operations: [
          { type: 'upsertDataFile', path: '../x.json', content: '{}' },
          { type: 'patchSettings', customCss: 'body { color: red; }' }
        ]
      },
      withData(),
      persisters
    );

    expect(result).toMatchObject({ applied: false, persisted: false, errors: [{ path: 'data/../x.json' }] });
    expect(schema).not.toHaveBeenCalled();
  });

  it('say the functions of the batch stayed saved when the data was refused after them', async () => {
    const saveFunctions = vi.fn<NonNullable<Persisters['saveFunctions']>>(() =>
      Promise.resolve<FunctionsSaveResult>({ ok: true, version: 'v2', manifest: { hosts: [], tasks: [], routes: [] } })
    );
    const saveData = vi.fn<NonNullable<Persisters['saveData']>>(() =>
      Promise.resolve<DataSaveResult>({ ok: false, refusal: { status: 409, limit: 'version', error: 'moved on' } })
    );
    const result = await apply(
      {
        operations: [
          { type: 'upsertFunctionFile', path: 'index.ts', content: 'export default {};' },
          { type: 'upsertDataFile', path: 'products.json', content: '[]' }
        ]
      },
      {
        ...withData(),
        functions: { files: {}, version: 'v1', manifest: null, offer: null, sizes: ['small'] }
      },
      { saveFunctions, saveData }
    );

    expect(result.applied).toBe(false);
    expect(result.errors?.[0]).toMatchObject({ path: 'data', message: 'moved on' });
    expect(result.warnings?.[0]).toContain('functions of this batch were saved');
  });

  it('say so on a deployment that keeps no data', async () => {
    const result = await apply(
      { operations: [{ type: 'upsertDataFile', path: 'a.json', content: '{}' }] },
      buildSpace(),
      saving({ ok: true, version: 'd2' }).persisters
    );

    expect(result.errors?.[0]?.message).toBe('This deployment keeps no space data');
  });
});

describe('plitzi://data', () => {
  it('lists the files with the query a provider reads each by, and reads one parsed', () => {
    const space = withData();

    expect(readResource(space, { environment: 'main' }, 'plitzi://data/main')?.data).toEqual({
      available: true,
      version: 'd1',
      files: [{ path: 'products.json', query: '/data/products.json', bytes: 10 }]
    });
    expect(readResource(space, { environment: 'main' }, 'plitzi://data/main/products.json')?.data).toEqual({
      path: 'products.json',
      query: '/data/products.json',
      content: [{ id: 1 }]
    });
    expect(readResource(space, { environment: 'main' }, 'plitzi://data/main/missing.json')).toBeNull();
  });
});
