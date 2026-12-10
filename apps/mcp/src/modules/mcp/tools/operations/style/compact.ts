// `compact` is how a style op says tablet and mobile at once: each is laid over the desktop alone, so a rule meant for
// everything narrower than a desktop is written twice — or once, here, and expanded before the batch is read, so the
// validator, the writers and the stored style only ever meet the three breakpoints the document has.

/** The parts of a style input that hold breakpoints of their own, each a record of named parts. */
const NESTED_PARTS = new Set(['states', 'variants', 'ancestors', 'pseudos', 'conditions', 'slots']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A style input with every `compact` laid under its `tablet` and `mobile` — a rule of their own wins, as authoring's
 * `compact` does — in the part itself and in each part inside it. A name is never read as a breakpoint: a variant
 * called "compact" stays one.
 */
export const expandCompact = (part: Record<string, unknown>): Record<string, unknown> => {
  const expanded: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(part)) {
    if (key === 'compact') {
      continue;
    }

    expanded[key] =
      NESTED_PARTS.has(key) && isRecord(value)
        ? Object.fromEntries(
            Object.entries(value).map(([name, inner]) => [name, isRecord(inner) ? expandCompact(inner) : inner])
          )
        : value;
  }

  const { compact } = part;
  if (isRecord(compact)) {
    expanded.tablet = { ...compact, ...(isRecord(part.tablet) ? part.tablet : {}) };
    expanded.mobile = { ...compact, ...(isRecord(part.mobile) ? part.mobile : {}) };
  }

  return expanded;
};
