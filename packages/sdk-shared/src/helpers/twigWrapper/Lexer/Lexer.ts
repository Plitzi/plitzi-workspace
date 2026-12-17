import type { LexResult } from './types';

/**
 * Where an expression that starts at `from` ends: the first `close` outside its objects' braces and its quotes. Read as
 * the first `}}` there is, a nested object — `{{ {stage: {base: 'playing'}}|json_encode }}` — ended at its inner
 * object's brace and the rest was printed as text; so was a string holding `}}`. An expression whose braces or quotes
 * never balance ends at the first `close`, as it did, for the parser to say what is missing. -1 when there is none.
 */
const closingOf = (template: string, from: number, close: string): number => {
  let depth = 0;
  for (let at = from; at < template.length; at++) {
    const char = template[at];
    if (char === '"' || char === "'") {
      let end = at + 1;
      while (end < template.length && template[end] !== char) {
        end += template[end] === '\\' ? 2 : 1;
      }

      at = end;
    } else if (depth === 0 && template.startsWith(close, at)) {
      return at;
    } else if (char === '{') {
      depth += 1;
    } else if (char === '}' && depth > 0) {
      depth -= 1;
    }
  }

  return template.indexOf(close, from);
};

export const lex = (template: string): LexResult => {
  const tokens: LexResult['tokens'] = [];
  let pos = 0;

  while (pos < template.length) {
    const nextOpen = template.indexOf('{{', pos);
    const nextTag = template.indexOf('{%', pos);

    let nextPos: number;
    let isTag: boolean;
    if (nextOpen === -1 && nextTag === -1) {
      break;
    } else if (nextOpen === -1) {
      nextPos = nextTag;
      isTag = true;
    } else if (nextTag === -1) {
      nextPos = nextOpen;
      isTag = false;
    } else if (nextOpen < nextTag) {
      nextPos = nextOpen;
      isTag = false;
    } else {
      nextPos = nextTag;
      isTag = true;
    }

    if (nextPos > pos) {
      tokens.push({ type: 'text', value: template.slice(pos, nextPos) });
    }

    if (!isTag && template.charCodeAt(nextPos + 2) === 123) {
      const closePos = closingOf(template, nextPos + 3, '}}}');
      if (closePos === -1) {
        return { tokens, error: 'Unclosed triple-brace token' };
      }
      tokens.push({ type: 'variable', content: template.slice(nextPos + 3, closePos), raw: true });
      pos = closePos + 3;
    } else if (!isTag) {
      const closePos = closingOf(template, nextPos + 2, '}}');
      if (closePos === -1) {
        return { tokens, error: 'Unclosed double-brace token' };
      }
      tokens.push({ type: 'variable', content: template.slice(nextPos + 2, closePos), raw: false });
      pos = closePos + 2;
    } else {
      const closePos = closingOf(template, nextPos + 2, '%}');
      if (closePos === -1) {
        return { tokens, error: 'Unclosed tag' };
      }
      tokens.push({ type: 'tag', content: template.slice(nextPos + 2, closePos) });
      pos = closePos + 2;
    }
  }

  if (pos < template.length) {
    tokens.push({ type: 'text', value: template.slice(pos) });
  }

  return { tokens, error: null };
};
