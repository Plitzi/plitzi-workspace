/**
 * A JSON param as an editor shows it: indented, when what was stored is JSON — a seed, the MCP and an agent store it on
 * one line, and a trigger's whole input read as one wrapped line nobody could follow. Anything else as it is: a
 * template, or JSON still being typed.
 */
export const jsonShown = (stored: string): string => {
  try {
    return JSON.stringify(JSON.parse(stored), null, 2);
  } catch {
    return stored;
  }
};
