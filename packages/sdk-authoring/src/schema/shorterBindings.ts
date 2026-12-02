import { hasTemplateSyntax } from '@plitzi/sdk-shared/helpers/twigWrapper';

import { MAIN_ATTRIBUTES } from './mainAttributes';

import type { BindingSpec } from './types';

/**
 * The types whose main attribute `from` binds and nothing more: a list's, a carousel's or a table's `from` also makes it
 * controlled — its rows written from the source — which a binding in `bind` does not.
 */
const REPEATERS = new Set(['list', 'carousel', 'table']);

/** An element's call as it is written, beside its `bind`. */
export interface WrittenBindings {
  /** The element's type: `text`, `link`. */
  type: string;
  /**
   * Whether the call writes the main attribute — `text('', …)`, `content: ''`, `href: '#'`. `from` leaves an unwritten
   * main attribute empty instead of its default, so only a call that writes it reads the same with `from`.
   */
  writesMain: boolean;
  /** Whether it already says `from` or `as`. */
  saysFrom: boolean;
}

/** How an element's `bind` is written shorter, the document the same. */
export interface ShorterBindings {
  /** The binding at `index` is the element's main attribute: `from`, and `as` when a template shows it. */
  from?: { index: number; as?: string };
  /** What stays in `bind` binds attributes as they are, and the map writes it: `bind: { href: 'post.url' }`. */
  map: boolean;
}

const hasOnly = (binding: BindingSpec, keys: readonly string[]): boolean =>
  Object.keys(binding).every(key => keys.includes(key));

/** An attribute bound as it is: what the map form `{ attribute: source }` writes, and nothing else. */
const isPlain = (binding: BindingSpec): boolean =>
  hasOnly(binding, ['to', 'source']) && typeof binding.to === 'string' && typeof binding.source === 'string';

/** The template of a binding whose one transformer is `bindTemplate`'s — `{ action: 'twigTemplate', params: { template } }`. */
const templateOf = (binding: BindingSpec): string | undefined => {
  const transformers = binding.transformers ?? [];
  if (!hasOnly(binding, ['to', 'source', 'transformers']) || transformers.length !== 1) {
    return undefined;
  }

  const [only] = transformers;

  const params: Record<string, unknown> = only.params;
  const keys = Object.keys(only);
  const template = params.template;
  if (
    only.action !== 'twigTemplate' ||
    keys.some(key => key !== 'action' && key !== 'params') ||
    Object.keys(params).length !== 1 ||
    typeof template !== 'string' ||
    // `as` without template syntax names a format of the space's, not a template.
    !hasTemplateSyntax(template)
  ) {
    return undefined;
  }

  return template;
};

/**
 * How an element's `bind` is written shorter — its main attribute as `from` (and `as`), what stays as the map — with
 * the document it authors to the same. Read by `plitzi space lint` (`main-attribute-in-bind`, `bind-as-array`) to say so,
 * and to write it.
 *
 * Offered only where both forms author to one document: `from` writes its binding after the rest of `bind` (so only the
 * last one is `from`), a binding's id is its place in the list, and a list, a carousel or a table is left as it is.
 * A binding with a category, a condition, `enabled` or any other transformer stays in the array. Undefined when
 * nothing is shorter.
 */
export const shorterBindings = (
  element: WrittenBindings,
  bindings: readonly BindingSpec[]
): ShorterBindings | undefined => {
  const main = Object.hasOwn(MAIN_ATTRIBUTES, element.type) ? MAIN_ATTRIBUTES[element.type] : undefined;
  const last = bindings.at(-1);
  const index = bindings.length - 1;
  let from: ShorterBindings['from'];
  if (main && last && last.to === main && element.writesMain && !element.saysFrom && !REPEATERS.has(element.type)) {
    const template = templateOf(last);
    if (isPlain(last)) {
      from = { index };
    } else if (template !== undefined) {
      from = { index, as: template };
    }
  }

  const rest = from ? bindings.slice(0, -1) : bindings;
  // `from` beside another binding of the same attribute is refused (`from-and-bind`): the source wrote it twice.
  if (from && rest.some(binding => binding.to === main && (binding.category ?? 'attributes') === 'attributes')) {
    from = undefined;
  }

  const kept = from ? rest : bindings;
  const targets = new Set(kept.map(binding => binding.to));
  const map = kept.length > 0 && kept.every(isPlain) && targets.size === kept.length;
  if (!from && !map) {
    return undefined;
  }

  return { ...(from ? { from } : {}), map };
};
