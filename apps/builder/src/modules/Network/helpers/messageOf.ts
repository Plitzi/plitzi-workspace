/**
 * What a refused request says, for a person: the server's own words, or — when it said none — what did not happen.
 * The one reading of a mutation's `error` for every panel that reports one.
 */
export const messageOf = (error: string | Error | undefined, fallback: string): string =>
  (error instanceof Error ? error.message : error) || fallback;
