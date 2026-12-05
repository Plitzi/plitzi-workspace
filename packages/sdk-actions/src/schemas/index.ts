/**
 * The database schema versions this build of `@plitzi/sdk-actions` migrates to, apart from the stores themselves: what
 * `plitzi upgrade` reads of an installed release to tell what its databases would be migrated to — without loading a
 * driver a project may not have. The job tables' steps end at it (`mysql/schema.ts`, held by its test).
 */

/** The job queue's and the kv's tables (`@plitzi/sdk-actions/mysql`, component `sdk-actions-jobs`). */
export const JOB_SCHEMA_VERSION = 1;
