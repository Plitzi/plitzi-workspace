/** The settings that name `runtime.state` keys, each edited as a comma-separated field. */
export type StateKeySetting = 'transientState' | 'keptState' | 'paintedState' | 'browserState';

/** The state keys a comma-separated field names, as the runtime compares them: trimmed, none empty. */
export const parseStateKeys = (text: string): string[] =>
  text
    .split(',')
    .map(key => key.trim())
    .filter(Boolean);

const them = (keys: string[]) => (keys.length === 1 ? 'it' : 'them');

/** What the four lists say against each other, a sentence each — the runtime would read past every one. */
export const stateKeyProblems = (texts: Record<StateKeySetting, string>): string[] => {
  const transient = parseStateKeys(texts.transientState);
  const kept = parseStateKeys(texts.keptState);
  const painted = parseStateKeys(texts.paintedState);
  const browser = parseStateKeys(texts.browserState);
  const dotted = [...transient, ...kept, ...painted, ...browser].filter(key => key.includes('.'));
  const both = painted.filter(key => transient.includes(key));
  // A painted key is a kept one: with only some kept, one of those. So is one of the browser's.
  const unkeptPainted = kept.length > 0 ? painted.filter(key => !kept.includes(key)) : [];
  const unkeptBrowser = browser.filter(key => transient.includes(key) || (kept.length > 0 && !kept.includes(key)));
  const problems: string[] = [];

  if (transient.length > 0 && kept.length > 0) {
    problems.push('Fill in only one of the two: “Never keep” or “Keep only”. Leave the other empty.');
  }

  if (dotted.length > 0) {
    problems.push(`${dotted.join(', ')}: write only the top-level key, without dots. Everything under it is included.`);
  }

  if (unkeptPainted.length > 0) {
    problems.push(
      `${unkeptPainted.join(', ')}: used by the server, but not kept. Add ${them(unkeptPainted)} to the kept keys, or take ${them(unkeptPainted)} out.`
    );
  }

  if (unkeptBrowser.length > 0) {
    problems.push(
      `${unkeptBrowser.join(', ')}: kept for the browser, but not among the kept keys. Keep ${them(unkeptBrowser)}, or leave ${them(unkeptBrowser)} out.`
    );
  }

  if (both.length > 0) {
    problems.push(
      `${both.join(', ')}: in both lists. A key used by the server has to be kept, so remove it from one of them.`
    );
  }

  return problems;
};
