import { isRecord } from '@plitzi/sdk-shared/helpers';

export type NamedValue = readonly [name: string, value: string];

/** The rows whose name an earlier one has: two values of one name are one, the other gone without a word. */
export const takenNames = (rows: readonly NamedValue[]): Set<number> => {
  const seen = new Set<string>();

  return new Set(
    rows.flatMap(([name], index) => {
      const said = name.trim();
      if (said && seen.has(said)) {
        return [index];
      }

      seen.add(said);

      return [];
    })
  );
};

/**
 * The rows as the record a credential is: one left blank is none, and a name used twice holds no value, so the
 * credential is refused until one of them is renamed.
 */
export const recordOf = (rows: readonly NamedValue[]): Record<string, string> => {
  const taken = new Set([...takenNames(rows)].map(index => rows[index][0].trim()));

  return Object.fromEntries(
    rows.flatMap(([name, value]) => (name.trim() || value ? [[name.trim(), taken.has(name.trim()) ? '' : value]] : []))
  );
};

/** What the form says of each value, by its name: react-hook-form keeps them under the field's own error. */
export const problemsOf = (error: unknown): Record<string, string> =>
  Object.fromEntries(
    Object.entries(isRecord(error) ? error : {}).flatMap(([name, said]) =>
      isRecord(said) && typeof said.message === 'string' ? [[name, said.message]] : []
    )
  );
