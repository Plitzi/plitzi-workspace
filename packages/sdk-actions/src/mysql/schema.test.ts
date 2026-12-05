import { describe, expect, it } from 'vitest';

import { jobSchemaVersion, mysqlJobSchemaStatements } from './schema';
import { JOB_SCHEMA_VERSION } from '../schemas';

describe('the job tables’ schema', () => {
  // What the CLI reads of an installed release, without loading a driver: one number, held to the steps here.
  it('migrates to the version `@plitzi/sdk-actions/schemas` says', () => {
    expect(jobSchemaVersion()).toBe(JOB_SCHEMA_VERSION);
  });

  it('records its version after its steps, and has nothing to apply at this build’s', () => {
    const all = mysqlJobSchemaStatements('app_');

    expect(all[0]).toContain('CREATE TABLE IF NOT EXISTS `app_action_schema_version`');
    // Readable by every build before it: its one step only makes and adds.
    expect(all.at(-1)).toContain(`VALUES ('sdk-actions-jobs', ${String(JOB_SCHEMA_VERSION)}, 0)`);
    expect(mysqlJobSchemaStatements('app_', JOB_SCHEMA_VERSION)).toEqual([]);
  });
});
