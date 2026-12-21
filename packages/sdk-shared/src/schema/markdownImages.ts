export type MarkdownImage = { alt: string; src: string };

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const IMAGE = /!\[([^\]]*)\]\(\s*<?([^)\s>]*)>?(?:\s+["'(][^)]*["')])?\s*\)/g;

/**
 * Every picture a Markdown document draws (`![what it shows](src)`), in order, with the words a screen reader says for
 * it — outside fenced code and inline code, where it is text, as the renderer draws it.
 */
export const markdownImages = (source: string): MarkdownImage[] => {
  const images: MarkdownImage[] = [];
  let fence: string | undefined;
  for (const line of source.split('\n')) {
    const opening = FENCE.exec(line)?.[1];
    if (opening) {
      if (!fence) {
        fence = opening;
      } else if (opening[0] === fence[0] && opening.length >= fence.length) {
        fence = undefined;
      }

      continue;
    }

    if (fence) {
      continue;
    }

    for (const match of line.replace(/`+[^`]*`+/g, '').matchAll(IMAGE)) {
      images.push({ alt: match[1].trim(), src: match[2] });
    }
  }

  return images;
};
