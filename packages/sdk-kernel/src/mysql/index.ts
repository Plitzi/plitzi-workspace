export {
  createMysqlStore,
  dropSchema,
  mysqlAuthSchema,
  mysqlSchemaStatements,
  SCHEMA_VERSION,
  TABLE_NAMES,
  tableNames
} from './store';
export { resolveTables } from './config';
export { createPool } from './pool';
export { execute, selectOne, selectRows } from './query';
export { addColumn, addIndex, dropColumn } from './ddl';
export { migrate } from './schema';
// The versioned-schema machinery the account store migrates with, for another store's tables (the job queue's).
export {
  applySchema,
  assertSchemaCurrent,
  latestVersion,
  readableFrom,
  readSchemaStanding,
  readSchemaVersion,
  versionedStatements
} from './versioned';

export type {
  MysqlStore,
  MysqlConfig,
  TableKey,
  Tables,
  AccountSeed,
  MysqlAdmin,
  SpaceTokenSeed,
  SessionStore,
  IdentityStore,
  LinkedIdentity
} from './store';
export type { Queryable } from './query';
export type { SchemaStanding, SchemaStep, VersionedSchema } from './versioned';
