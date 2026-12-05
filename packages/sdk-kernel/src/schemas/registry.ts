/**
 * The database schemas this process's stores keep — the account store's, the job queue's — and where each stands, as
 * each store says as it opens. `/health` answers it (`schemas`), so whoever upgrades a deployment — `plitzi upgrade`,
 * an operator, an orchestrator — sees what a new release would migrate, and whether the server does it itself.
 *
 * Nothing here connects to anything: a store reports what it found, and this keeps the lowest of each.
 */

/** One schema as a store found it. */
export type ReportedSchema = {
  /** Which schema: `sdk-server-auth` (the account store), `sdk-actions-jobs` (the job queue and kv). */
  component: string;
  /** The version the database is at, once the store opened it. */
  version: number;
  /** The version this build's code knows: what it migrates to. */
  latest: number;
  /** Whether the store migrates the database itself as it opens (`autoMigrate`, `createTables`), or a person does. */
  migrates: boolean;
  /** Where it is: a table prefix, a database — several stores of one schema (a store per space) are told apart by it. */
  where?: string;
};

const reported = new Map<string, ReportedSchema>();

/** Said by a store once it has opened the database: what it found and whether it keeps the schema itself. */
export const reportSchema = (schema: ReportedSchema): void => {
  reported.set(`${schema.component}\u0000${schema.where ?? ''}`, schema);
};

/** One schema across every store that keeps it: the lowest version any is at, and whether all of them migrate. */
export type SchemaStatus = Omit<ReportedSchema, 'where'> & { stores: number };

/** What this process's stores said, one entry per schema — what `/health` answers as `schemas`. */
export const reportedSchemas = (): SchemaStatus[] => {
  const byComponent = new Map<string, SchemaStatus>();
  for (const schema of reported.values()) {
    const known = byComponent.get(schema.component);
    byComponent.set(
      schema.component,
      known
        ? {
            component: schema.component,
            version: Math.min(known.version, schema.version),
            latest: Math.max(known.latest, schema.latest),
            migrates: known.migrates && schema.migrates,
            stores: known.stores + 1
          }
        : {
            component: schema.component,
            version: schema.version,
            latest: schema.latest,
            migrates: schema.migrates,
            stores: 1
          }
    );
  }

  return [...byComponent.values()].sort((a, b) => a.component.localeCompare(b.component));
};

/** Forgets what was said — for a test, or a process that closed its stores. */
export const forgetSchemas = (): void => {
  reported.clear();
};
