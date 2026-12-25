import { hastText } from './hastText';

import type { HastNode } from './hastText';

const LANGUAGE = /language-(\w+)/;

/** The language a code's class names (`language-ts`), as Markdown writes it on a fenced block's `code`. */
export const codeLanguage = (className: string | undefined): string | undefined => LANGUAGE.exec(className ?? '')?.[1];

export type FencedCode = { code: string; language: string | undefined };

/** What a fenced block holds, off its `pre`: its text and its language. Undefined for any other `pre`. */
export const fencedCode = (pre: HastNode | undefined): FencedCode | undefined => {
  const code = pre?.children?.find(child => child.type === 'element' && child.tagName === 'code');
  if (!code) {
    return undefined;
  }

  const classNames = code.properties?.className;

  return {
    code: hastText(code).replace(/\n$/, ''),
    language: Array.isArray(classNames) ? classNames.map(name => codeLanguage(String(name))).find(Boolean) : undefined
  };
};
