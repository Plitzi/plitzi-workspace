import { isRecord } from '@plitzi/sdk-shared/helpers';

/** What an action answers, written as the object it is: each value a constant, a sentence with tokens, or one token. */
export type AnswerSpec = Record<string, unknown>;

const TOKEN = /\{\{[\s\S]*?\}\}/gu;
/** One `{{ expression }}` and nothing else: the value it stands for, of whatever type. */
const WHOLE = /^\s*\{\{((?:(?!\}\})[\s\S])*)\}\}\s*$/u;
const PATH = /^[\w$]+(?:\.[\w$]+)*$/u;
const ENCODED = /^(?:([\w$]+(?:\.[\w$]+)*)|\(([\s\S]+)\))\s*\|\s*json_encode$/u;

/** A string of the document: its words escaped as JSON, its tokens left as they are — the engine escapes what they print. */
const quoted = (value: string): string => {
  const tokens = value.match(TOKEN) ?? [];
  const words = value.split(TOKEN).map(part => JSON.stringify(part).slice(1, -1));

  return `"${words.map((part, index) => `${part}${tokens[index] ?? ''}`).join('')}"`;
};

/**
 * The template that answers that object. A value that is one token keeps its type: printed bare it would break the
 * document as soon as it held words, so it is encoded.
 */
export const answerTemplate = (value: unknown): string => {
  if (typeof value === 'string') {
    const expression = WHOLE.exec(value)?.[1].trim();

    return expression === undefined
      ? quoted(value)
      : `{{ ${PATH.test(expression) ? expression : `(${expression})`}|json_encode }}`;
  }

  if (Array.isArray(value)) {
    return `[${value.map(answerTemplate).join(', ')}]`;
  }

  if (isRecord(value)) {
    const fields = Object.entries(value).filter(([, inner]) => inner !== undefined);

    return `{ ${fields.map(([key, inner]) => `${JSON.stringify(key)}: ${answerTemplate(inner)}`).join(', ')} }`;
  }

  return JSON.stringify(value ?? null);
};

/** The same template whatever its spacing between the document's parts — never inside a string or a token. */
export const answerShape = (template: string): string =>
  template.replace(/"(?:\\.|\{\{[\s\S]*?\}\}|[^"\\])*"|\{\{[\s\S]*?\}\}|\s+/gu, part =>
    part.trim() === '' ? '' : part
  );

/**
 * The object a template answers, when {@link answerTemplate} writes that very template back; `undefined` otherwise — one
 * token printed bare, or as text between quotes, says something the object does not, and stays the template it is.
 */
export const answerOf = (template: string): AnswerSpec | undefined => {
  const document = template.replace(
    /"(?:\\.|\{\{[\s\S]*?\}\}|[^"\\])*"|\{\{([\s\S]*?)\}\}/gu,
    (part, token?: string) => {
      const encoded = token === undefined ? null : ENCODED.exec(token.trim());

      return encoded ? JSON.stringify(`{{ ${(encoded[1] || encoded[2]).trim()} }}`) : part;
    }
  );

  try {
    const value: unknown = JSON.parse(document);

    return isRecord(value) && answerShape(answerTemplate(value)) === answerShape(template) ? value : undefined;
  } catch {
    return undefined;
  }
};
