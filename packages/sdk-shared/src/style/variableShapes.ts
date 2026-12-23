import { isStyleVariableCategory, StyleVariableCategory, STYLE_VARIABLE_CATEGORIES } from '../types/StyleTypes';

/**
 * A style variable's name: a custom property's without its `--` — what `var(--name)` reads. A digit may lead it, as in
 * a scale's `2xl`: the `--` before it is what makes the property's name one.
 */
export const STYLE_VARIABLE_NAME = /^(?!__proto__$)[A-Za-z0-9_][A-Za-z0-9_-]*$/;

/**
 * The name a refused one was meant as — `--gap` is `gap`, `brand color` `brand-color`, `tamaño` `tamano` — or none when
 * nothing of it is a name (`--`). Always one {@link STYLE_VARIABLE_NAME} takes, so never the refused name itself.
 */
export const meantStyleVariableName = (name: string): string | undefined => {
  const meant = name
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return STYLE_VARIABLE_NAME.test(meant) ? meant : undefined;
};

const SCHEMES: ReadonlySet<string> = new Set(['default', 'light', 'dark']);

/**
 * Why a style variable's value is no CSS value — none when it is one: text, or text per scheme (`default`, `light`,
 * `dark`). Read off a document as it was stored or written, whatever its type says.
 */
export const styleVariableValueProblem = (value: unknown): string | undefined => {
  if (typeof value === 'string') {
    return value.trim() === '' ? 'is empty' : undefined;
  }

  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return `is ${Array.isArray(value) ? 'a list' : JSON.stringify(value)}, not text`;
  }

  const sides = Object.entries(value);
  const other = sides.find(([scheme]) => !SCHEMES.has(scheme));
  if (other) {
    return `has the key "${other[0]}", which is no scheme`;
  }

  if (sides.length === 0) {
    return 'has no scheme at all';
  }

  const wrong = sides.find(([, side]) => typeof side !== 'string' || side.trim() === '');

  return wrong ? `has ${wrong[0]} ${JSON.stringify(wrong[1])}, not text` : undefined;
};

/** One way a group of style variables is kept that the page never reads. */
export type StyleVariableProblem = {
  code: 'style-variable-category' | 'style-variable-name' | 'style-variable-value';
  category: string;
  name?: string;
  message: string;
};

/**
 * Every way a space's style variables — or a selector's own — are kept that the page never reads: under a category that
 * is none, by a name no `var(--…)` can name, or with a value that is no CSS value. A colour written bare is none of them:
 * it reads as its default, and is kept so (`colorVariablesAsObjects`). `owner` says whose they are in the messages.
 */
export const styleVariableProblems = (variables: unknown, owner = 'the space'): StyleVariableProblem[] => {
  const problems: StyleVariableProblem[] = [];
  // A document read as it was stored: an object's keys, whatever its type says they hold.
  const groups: [string, unknown][] =
    typeof variables === 'object' && variables !== null ? Object.entries(variables as Record<string, unknown>) : [];
  for (const [category, group] of groups) {
    if (!isStyleVariableCategory(category)) {
      problems.push({
        code: 'style-variable-category',
        category,
        message: `The style variables of ${owner} under "${category}" are under no category, so none reaches the page: use one of ${STYLE_VARIABLE_CATEGORIES.join(', ')}.`
      });
      continue;
    }

    const entries: [string, unknown][] =
      typeof group === 'object' && group !== null ? Object.entries(group as Record<string, unknown>) : [];
    for (const [name, value] of entries) {
      if (!STYLE_VARIABLE_NAME.test(name)) {
        problems.push({
          code: 'style-variable-name',
          category,
          name,
          message: `The ${category} variable "${name}" of ${owner} has no custom property's name, so \`var(--…)\` never reads it: write it in letters, digits, \`-\` and \`_\`, without the \`--\` — "${meantStyleVariableName(name) ?? 'brand-ink'}".`
        });
      }

      const bareColour = category === StyleVariableCategory.COLOR && typeof value === 'string' && value.trim() !== '';
      const why = bareColour ? undefined : styleVariableValueProblem(value);
      if (why) {
        problems.push({
          code: 'style-variable-value',
          category,
          name,
          message: `The ${category} variable "${name}" of ${owner} ${why}: write a CSS value as text — "8px", never 8 — or { default, light?, dark? }, each side text.`
        });
      }
    }
  }

  return problems;
};
