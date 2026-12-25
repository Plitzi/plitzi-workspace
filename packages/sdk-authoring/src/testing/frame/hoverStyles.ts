/**
 * The page's `:hover` styles, drawn for a pointer that is no browser's: an event made by a script tells the page it was
 * hovered and leaves its stylesheets unmoved, so a menu that opens in CSS alone stayed shut. Each rule that reads
 * `:hover` is written again reading a mark, and the mark is put on what the pointer is over.
 */

const MARK = 'data-plitzi-hovered';

const HOVER = /:hover\b/g;

/** The sheet of each document that holds its rules written again. */
const sheets = new WeakMap<Document, CSSStyleSheet>();

const rulesIn = (holder: CSSStyleSheet | CSSGroupingRule): CSSRule[] => {
  try {
    return [...holder.cssRules];
  } catch {
    // A sheet of another origin is not read by any page.
    return [];
  }
};

const isGroup = (rule: CSSRule): rule is CSSGroupingRule => 'cssRules' in rule;

/** The rules that read `:hover`, written again reading the mark, inside what they stand in: a media query, a layer. */
export const markedRules = (rules: CSSRule[]): string =>
  rules
    .filter(rule => rule.cssText.includes(':hover'))
    .map(rule => {
      // Told apart by what they have: the rules are of the frame's window, whose classes are not this one's.
      if ('selectorText' in rule || !isGroup(rule)) {
        return rule.cssText.replace(HOVER, `[${MARK}]`);
      }

      return `${rule.cssText.slice(0, rule.cssText.indexOf('{'))}{${markedRules(rulesIn(rule))}}`;
    })
    .join('\n');

/** The page drawn with its pointer over `chain`: an element and those around it. */
export const markHovered = (document: Document, chain: readonly Element[]): void => {
  for (const node of document.querySelectorAll(`[${MARK}]`)) {
    if (!chain.includes(node)) {
      node.removeAttribute(MARK);
    }
  }

  chain.forEach(node => node.setAttribute(MARK, ''));
  const view = document.defaultView;
  if (!view || !Array.isArray(document.adoptedStyleSheets)) {
    return;
  }

  const own = sheets.get(document) ?? new view.CSSStyleSheet();
  const others = document.adoptedStyleSheets.filter(sheet => sheet !== own);
  own.replaceSync(markedRules([...document.styleSheets, ...others].flatMap(rulesIn)));
  sheets.set(document, own);
  // Last, as it was read last: a rule written again comes after the one it is written from.
  document.adoptedStyleSheets = [...others, own];
};
