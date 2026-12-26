import type { TestFailure } from './types';
import type { SpaceTests } from '../types';

export type TestProblem = { kind: 'e2e' | 'unit'; id: string; step?: string; said: string };

/**
 * What authoring says is wrong with a test as written, taken apart: which kind of test, its id, the step if one, and
 * what is wrong, a sentence. None for what names no test.
 */
export const parseTestProblem = (problem: string): TestProblem | undefined => {
  const match = /^(e2e|unit) test "([^"]+)"(?:, step (\d+) \((\w+)\))?: (.*)$/u.exec(problem);
  if (!match) {
    return undefined;
  }

  const [, kind, id, step, , said] = match;

  // A sentence, as it is read beside others: capitalised, and closed.
  const sentence = said.charAt(0).toUpperCase() + said.slice(1);

  return {
    kind: kind === 'unit' ? 'unit' : 'e2e',
    id,
    ...(step ? { step } : {}),
    said: /[.!?]$/u.test(sentence) ? sentence : `${sentence}.`
  };
};

/**
 * The tests written wrong, each once by the title its author gave it, with everything wrong with it: a test counts as
 * one however many of its steps name an element that is gone. What names no test is said as it is.
 */
export const failuresOfProblems = (problems: readonly string[], tests: SpaceTests): TestFailure[] => {
  const failures = new Map<string, TestFailure>();
  for (const problem of problems) {
    const parsed = parseTestProblem(problem);
    if (!parsed) {
      failures.set(problem, { title: 'The tests', said: problem });
      continue;
    }

    const { kind, id } = parsed;
    const key = `${kind}:${id}`;
    const list: readonly { id: string; title: string }[] = tests[kind] ?? [];
    const said = parsed.step ? `Step ${parsed.step}: ${parsed.said}` : parsed.said;
    const before = failures.get(key);
    failures.set(key, {
      id,
      title: list.find(each => each.id === id)?.title || id,
      said: before ? `${before.said} ${said}` : said
    });
  }

  return [...failures.values()];
};
