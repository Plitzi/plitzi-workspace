/** Every token of a JSON text: a string whole, a mark of its shape, or a number or a word. */
const TOKENS = /"(?:\\.|[^"\\])*"|[{}[\],:]|[^\s{}[\],:"]+/g;

const INDENT = '  ';

/**
 * A JSON text laid out a value a line, as an editor formats it — or nothing, for a text that is not JSON. Only the
 * white space changes: written again from what it parses to, `1.0` would come back `1` and a long id another number.
 */
export const formatJson = (text: string): string | undefined => {
  try {
    JSON.parse(text);
  } catch {
    return undefined;
  }

  const tokens = text.match(TOKENS) ?? [];
  const line = (depth: number) => `\n${INDENT.repeat(depth)}`;
  let depth = 0;
  let laidOut = '';
  tokens.forEach((token, index) => {
    const empty = tokens[index - 1] === '{' || tokens[index - 1] === '[';
    if (token === '}' || token === ']') {
      depth--;
      laidOut += empty ? token : `${line(depth)}${token}`;

      return;
    }

    laidOut += empty ? line(depth) : '';
    if (token === ',') {
      laidOut += `,${line(depth)}`;
    } else if (token === ':') {
      laidOut += ': ';
    } else {
      laidOut += token;
      depth += token === '{' || token === '[' ? 1 : 0;
    }
  });

  return `${laidOut}\n`;
};
