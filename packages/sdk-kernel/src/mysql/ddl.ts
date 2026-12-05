/**
 * DDL that can be run twice.
 *
 * MySQL has `CREATE TABLE IF NOT EXISTS` and nothing else: `ADD COLUMN IF NOT EXISTS` is MariaDB's, and a plain
 * `ADD COLUMN` on a second run is an error. That matters because MySQL cannot roll back DDL — a step that fails
 * halfway has already applied some of its statements, and the retry has to survive meeting them again.
 *
 * So a conditional is built out of what MySQL does have: look in `information_schema`, and prepare either the real
 * statement or a no-op. Emitted as separate statements because the driver sends one at a time.
 *
 * Every step after the first should be written with these. `schemaStatements()` still returns plain SQL, so a
 * deployment migrating with its own tool gets the same guards.
 */
const QUOTE = String.fromCharCode(39);

/** A SQL string literal. The statement being embedded is DDL, so it routinely contains quotes of its own. */
const literal = (value: string): string =>
  `${QUOTE}${value.replace(/\\/g, '\\\\').replace(/'/g, QUOTE + QUOTE)}${QUOTE}`;

const conditional = (test: string, statement: string): string[] => [
  `SET @plitzi_ddl := (SELECT IF(${test}, ${literal(statement)}, 'DO 0'))`,
  'PREPARE plitzi_ddl_stmt FROM @plitzi_ddl',
  'EXECUTE plitzi_ddl_stmt',
  'DEALLOCATE PREPARE plitzi_ddl_stmt'
];

const columnExists = (table: string, column: string): string =>
  'SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() ' +
  `AND TABLE_NAME = '${table}' AND COLUMN_NAME = '${column}'`;

const indexExists = (table: string, index: string): string =>
  'SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() ' +
  `AND TABLE_NAME = '${table}' AND INDEX_NAME = '${index}'`;

/** Adds a column unless it is already there. `definition` is everything after the column name. */
export const addColumn = (table: string, column: string, definition: string): string[] =>
  conditional(
    `(${columnExists(table, column)}) = 0`,
    `ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`
  );

/** Removes a column if it is there. Data goes with it — a step that does this is not reversible. */
export const dropColumn = (table: string, column: string): string[] =>
  conditional(`(${columnExists(table, column)}) > 0`, `ALTER TABLE \`${table}\` DROP COLUMN \`${column}\``);

/** Adds an index unless one of that name exists. `definition` is the parenthesised column list. */
export const addIndex = (table: string, index: string, definition: string): string[] =>
  conditional(`(${indexExists(table, index)}) = 0`, `ALTER TABLE \`${table}\` ADD INDEX \`${index}\` ${definition}`);

/** The bare name, for the `information_schema` lookups above — they compare against a string, not an identifier. */
export const unquote = (name: string): string => name.replace(/`/g, '');
