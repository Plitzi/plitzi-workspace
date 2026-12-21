import { inheritableAttributesBase, styleConstants } from '@plitzi/sdk-shared/style';

/**
 * The rules a page's own classes draw, read in the browser that rendered it: for each set of classes the markup writes
 * (`a.btn.btn-primary`), what the browser computes for it — whatever stylesheet, framework or reset it came from —
 * and what the page's stylesheets give it in a state (`:hover`). What an agent cannot read off the markup when it
 * writes the page again: a framework's rules, which it would otherwise write from memory.
 */

/** What the probe reads, handed to the page: it is serialised, so nothing of this module reaches it. */
export interface ImportStylesInput {
  /** The properties read: Plitzi's style vocabulary, longhands. */
  properties: string[];
  /** Those a child takes from its parent: said only where they differ from the parent's. */
  inherited: string[];
  /** Read as written, not as laid out: `50%` or `auto`, never the pixels it came to. */
  sized: string[];
  /** Painted in the element's own colour unless set: said only where they differ from it. */
  currentColor: string[];
  /** At most this many elements. */
  limit: number;
}

/** One set of classes as the page draws it at one width. */
export interface ImportClassStyles {
  /** `a.btn.btn-primary`; an element with no class, under the nearest that has one (`.card h3`), or its tag alone. */
  selector: string;
  tag: string;
  /** How many elements the page draws with it. */
  count: number;
  /** How many of them are drawn otherwise than the first: their place decides, not their classes alone. */
  varies: number;
  /** Every property that differs from its initial value — or, inherited, from its parent's. */
  css: Record<string, string>;
  /** What the page's stylesheets give it in a state (`hover`, `focus-visible`…), its `var()`s resolved. */
  states: Record<string, Record<string, string>>;
}

export interface ImportStyles {
  url: string;
  /** The viewport width it was read at. */
  width: number;
  classes: ImportClassStyles[];
  /**
   * What a property left out at a narrower width falls back to: its initial value, or `inherit` for one an element
   * takes from its parent.
   */
  fallback: Record<string, string>;
  /** Stylesheets of another origin, whose rules the browser does not let a page read: no states from them. */
  unread: number;
  /** The page had more elements than the probe reads. */
  truncated: boolean;
}

/** Shorthands of the vocabulary whose longhands it lists too, and an old name of a longhand: read once, as longhands. */
const NOT_LONGHANDS = new Set([
  'transition',
  'animation',
  'list-style',
  'overflow',
  'text-decoration',
  'border-image',
  'grid-row-gap',
  'grid-column-gap',
  '-webkit-box-decoration-break',
  '-webkit-mask-image',
  '-webkit-background-clip'
]);

/**
 * Laid out to pixels by `getComputedStyle` (a width, a margin, an origin at the middle of the box): read with the
 * element taken out of the layout, as written.
 */
const SIZED = [
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'margin-top',
  'margin-right',
  'margin-bottom',
  'margin-left',
  'top',
  'right',
  'bottom',
  'left',
  'flex-basis',
  'transform-origin',
  'perspective-origin'
];

const CURRENT_COLOR = [
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'caret-color',
  '-webkit-text-fill-color'
];

/** The probe's input: the style vocabulary, the one Plitzi's inspector edits, read as the browser computes it. */
export const importStylesInput = (limit = 3000): ImportStylesInput => {
  const properties: string[] = [...new Set(Object.values(styleConstants))].filter(name => !NOT_LONGHANDS.has(name));

  return {
    properties,
    inherited: inheritableAttributesBase.filter(name => properties.includes(name)),
    sized: SIZED.filter(name => properties.includes(name)),
    currentColor: CURRENT_COLOR.filter(name => properties.includes(name)),
    limit
  };
};

/** Runs in the page. Self-contained — it is serialised. */
export const importStylesProbe = ({
  properties,
  inherited,
  sized,
  currentColor,
  limit
}: ImportStylesInput): ImportStyles => {
  const inheritedSet = new Set(inherited);
  const sizedSet = new Set(sized);
  const currentColorSet = new Set(currentColor);
  const blockTags = new Set(
    'div section article aside header footer main nav form p h1 h2 h3 h4 h5 h6 ul ol dl figure blockquote pre address fieldset details summary'.split(
      ' '
    )
  );
  const stateNames = ['hover', 'focus-visible', 'focus-within', 'focus', 'active', 'disabled', 'checked', 'visited'];
  const statePattern = new RegExp(`:(${stateNames.join('|')})(?![\\w-])`, 'g');
  const lastCompoundState = new RegExp(`:(${stateNames.join('|')})(?![\\w-])[^\\s>+~]*$`);

  // Each property's initial value, read off an element that takes nothing from any stylesheet.
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:absolute;width:0;height:0;border:0;visibility:hidden';
  document.body.append(frame);
  const blankDocument = frame.contentDocument;
  const blankWindow = frame.contentWindow;
  const initial: Record<string, string> = {};
  if (blankDocument && blankWindow) {
    const blank = blankDocument.createElement('div');
    blank.style.cssText = 'all: initial';
    blankDocument.body.append(blank);
    const computed = blankWindow.getComputedStyle(blank);
    for (const name of properties) {
      if (!sizedSet.has(name)) {
        initial[name] = computed.getPropertyValue(name);
      }
    }

    blank.style.setProperty('display', 'none');
    for (const name of sized) {
      initial[name] = blankWindow.getComputedStyle(blank).getPropertyValue(name);
    }
  }

  /**
   * What the browser draws a tag with before any stylesheet — a list's indent, a heading's margins — read off one of
   * its own in the blank document: a page that sets a property back to its initial value (`padding-left: 0` on a `ul`)
   * says something the element it is rewritten as may not say by itself.
   */
  const tagDefaults = new Map<string, Record<string, string>>();
  const defaultsOf = (tag: string): Record<string, string> | undefined => {
    if (!blankDocument || !blankWindow) {
      return undefined;
    }

    const known = tagDefaults.get(tag);
    if (known) {
      return known;
    }

    const own = blankDocument.createElement(tag);
    blankDocument.body.append(own);
    const computed = blankWindow.getComputedStyle(own);
    const defaults: Record<string, string> = {};
    for (const name of properties) {
      if (!sizedSet.has(name)) {
        defaults[name] = computed.getPropertyValue(name);
      }
    }

    own.style.setProperty('display', 'none');
    for (const name of sized) {
      defaults[name] = computed.getPropertyValue(name);
    }

    own.remove();
    tagDefaults.set(tag, defaults);

    return defaults;
  };

  // The rules for a state, in the order the stylesheets give them: later ones win.
  const stateRules: { base: string; state: string; style: CSSStyleDeclaration }[] = [];
  let unread = 0;
  /** `text` cut at each `separator` outside parentheses: selectors at `,`, declarations at `;`. */
  const splitOutside = (text: string, separator: string): string[] => {
    const parts: string[] = [];
    let depth = 0;
    let current = '';
    for (const character of text) {
      if (character === '(') {
        depth++;
      } else if (character === ')') {
        depth--;
      }

      if (character === separator && depth === 0) {
        parts.push(current.trim());
        current = '';
      } else {
        current += character;
      }
    }

    return [...parts, current.trim()].filter(Boolean);
  };
  const splitDeclarations = (text: string): string[] => splitOutside(text, ';');
  const walk = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule) {
        if (window.matchMedia(rule.media.mediaText).matches) {
          walk(rule.cssRules);
        }
      } else if (rule instanceof CSSSupportsRule || rule instanceof CSSLayerBlockRule) {
        walk(rule.cssRules);
      } else if (rule instanceof CSSStyleRule) {
        for (const part of splitOutside(rule.selectorText, ',')) {
          const state = lastCompoundState.exec(part)?.[1];
          if (state) {
            stateRules.push({ base: part.replace(statePattern, '').trim() || '*', state, style: rule.style });
          }
        }
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      unread++;
      continue;
    }

    walk(rules);
  }

  const matches = (element: Element, selector: string): boolean => {
    try {
      return element.matches(selector);
    } catch {
      return false;
    }
  };
  const resolveVariables = (value: string, style: CSSStyleDeclaration): string =>
    value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (written: string, name: string, fallback?: string) => {
      const resolved = style.getPropertyValue(name).trim();

      return resolved || fallback?.trim() || written;
    });
  /** A rule's declarations as written — a shorthand holding a `var()` has no longhands to read until it is used. */
  const declarationsOf = (style: CSSStyleDeclaration): [string, string][] =>
    splitDeclarations(style.cssText).flatMap(declaration => {
      const colon = declaration.indexOf(':');
      const name = declaration.slice(0, colon).trim();
      const value = declaration
        .slice(colon + 1)
        .replace(/!\s*important\s*$/, '')
        .trim();

      return colon > 0 && !name.startsWith('--') && value ? [[name, value] as [string, string]] : [];
    });
  const statesOf = (element: Element): Record<string, Record<string, string>> => {
    const own = getComputedStyle(element);
    const states: Record<string, Record<string, string>> = {};
    for (const { base, state, style } of stateRules) {
      if (!matches(element, base)) {
        continue;
      }

      for (const [name, value] of declarationsOf(style)) {
        states[state] = { ...states[state], [name]: resolveVariables(value, own) };
      }
    }

    return states;
  };

  /** `0px`, `0%` and `0` are one length: a value differs only when it says something else. */
  const plain = (value: string): string => value.replace(/(^|[\s(,])0(?:px|%|em|rem)(?=$|[\s),])/g, '$10');
  const cssOf = (element: Element): Record<string, string> => {
    const computed = getComputedStyle(element);
    const parent = element.parentElement ? getComputedStyle(element.parentElement) : undefined;
    const color = computed.getPropertyValue('color');
    const tagDefault = defaultsOf(element.tagName.toLowerCase());
    /** Not what the property starts as, nor what the browser draws this tag with: the page's own. */
    const own = (name: string, value: string): boolean =>
      plain(value) !== plain(initial[name]) || (tagDefault !== undefined && plain(value) !== plain(tagDefault[name]));
    const css: Record<string, string> = {};
    for (const name of properties) {
      if (sizedSet.has(name)) {
        continue;
      }

      // Chromium serialises `flex-start`/`flex-end` as `flow-start`/`flow-end`, which no stylesheet accepts.
      const value = computed.getPropertyValue(name).replace(/\bflow-(start|end)\b/g, 'flex-$1');
      const differs =
        inheritedSet.has(name) && parent ? plain(value) !== plain(parent.getPropertyValue(name)) : own(name, value);
      if (differs && !(currentColorSet.has(name) && value === color)) {
        css[name] = value;
      }
    }

    // Taken out of the layout for a moment, the element's sizes read as written: `auto`, `50%`, never the pixels.
    const display = element instanceof HTMLElement || element instanceof SVGElement ? element.style : undefined;
    const inline = display?.getPropertyValue('display') ?? '';
    const priority = display?.getPropertyPriority('display') ?? '';
    display?.setProperty('display', 'none', 'important');
    for (const name of sized) {
      const value = computed.getPropertyValue(name);
      if (own(name, value)) {
        css[name] = value;
      }
    }

    if (inline) {
      display?.setProperty('display', inline, priority);
    } else {
      display?.removeProperty('display');
    }

    // A border edge with no width draws neither its style nor its colour; a block element is a block already.
    const unseen = new Set(
      ['top', 'right', 'bottom', 'left'].flatMap(edge =>
        Object.hasOwn(css, `border-${edge}-width`) ? [] : [`border-${edge}-style`, `border-${edge}-color`]
      )
    );
    if (css.display === 'block' && blockTags.has(element.tagName.toLowerCase())) {
      unseen.add('display');
    }

    return Object.fromEntries(Object.entries(css).filter(([name]) => !unseen.has(name)));
  };

  const classesOf = (element: Element): string => [...element.classList].join('.');
  const selectorOf = (element: Element): string => {
    const tag = element.tagName.toLowerCase();
    const own = classesOf(element);
    if (own) {
      return `${tag}.${own}`;
    }

    for (
      let ancestor = element.parentElement;
      ancestor && ancestor !== document.body;
      ancestor = ancestor.parentElement
    ) {
      const classes = classesOf(ancestor);
      if (classes) {
        return `.${classes} ${tag}`;
      }
    }

    return tag;
  };

  const skipped = new Set(['script', 'style', 'link', 'meta', 'template', 'noscript', 'iframe', 'title', 'head']);
  const all = [
    document.body,
    ...Array.from(document.body.querySelectorAll('*')).filter(
      element => !skipped.has(element.tagName.toLowerCase()) && !element.parentElement?.closest('svg')
    )
  ];
  const elements = all.slice(0, limit);
  const groups = new Map<string, ImportClassStyles>();
  const firstWritten = new Map<string, string>();
  for (const element of elements) {
    const selector = selectorOf(element);
    const css = cssOf(element);
    const written = JSON.stringify(Object.entries(css).toSorted(([a], [b]) => a.localeCompare(b)));
    const group = groups.get(selector);
    if (group) {
      group.count++;
      group.varies += firstWritten.get(selector) === written ? 0 : 1;
      continue;
    }

    firstWritten.set(selector, written);
    groups.set(selector, {
      selector,
      tag: element.tagName.toLowerCase(),
      count: 1,
      varies: 0,
      css,
      states: statesOf(element)
    });
  }

  frame.remove();

  return {
    url: location.href,
    width: window.innerWidth,
    classes: [...groups.values()],
    fallback: { ...initial, ...Object.fromEntries(inherited.map(name => [name, 'inherit'])) },
    unread,
    truncated: all.length > elements.length
  };
};
