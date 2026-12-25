import type { Element } from '../types/SchemaTypes';

/** The attributes whose words a visitor reads on an element, the first that says something naming it. */
const WORDS = ['content', 'label', 'title', 'headerLabel', 'placeholder', 'alt', 'name'] as const;

/** The longest a name is, past which it is cut: a paragraph names itself by its first words. */
const NAME_LENGTH = 40;

/** How far down its children an element is named by: a button's words are often a text inside it. */
const DEPTH = 3;

const plain = (value: unknown): string | undefined => {
  if (typeof value !== 'string' || value.includes('{{')) {
    return undefined;
  }

  const words = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return words === '' ? undefined : words.length > NAME_LENGTH ? `${words.slice(0, NAME_LENGTH - 1).trim()}…` : words;
};

const bare = (words: string): string => words.replace(/[^a-z0-9]/gi, '').toLowerCase();

type Named = Pick<Element, 'attributes' | 'definition'>;

/** The words an element shows, its own or its children's — none for one bound to data or drawn with no words. */
const wordsShown = (flat: Partial<Record<string, Named>>, id: string, depth: number): string | undefined => {
  const element = flat[id];
  if (!element) {
    return undefined;
  }

  for (const attribute of WORDS) {
    const words = plain(element.attributes[attribute]);
    if (words !== undefined) {
      return words;
    }
  }

  if (depth === 0) {
    return undefined;
  }

  for (const child of element.definition.items ?? []) {
    const words = wordsShown(flat, child, depth - 1);
    if (words !== undefined) {
      return words;
    }
  }

  return undefined;
};

/**
 * What a person calls an element of the space: the label its author gave it, else the words it shows — `Add to basket`
 * for a button — and its id when it has neither. A label the builder gave by itself names the type ("Button"), and says
 * nothing of WHICH button.
 */
export const elementNameIn = (flat: Partial<Record<string, Named>>, id: string): string => {
  const definition = flat[id]?.definition;
  const labelled = definition?.label && bare(definition.label) !== bare(definition.type);

  return labelled ? definition.label : (wordsShown(flat, id, DEPTH) ?? id);
};
