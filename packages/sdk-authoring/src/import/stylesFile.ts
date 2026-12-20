import { widestIn } from './ranges';

import type { ImportClassStyles, ImportStyles } from './styles';
import type { ImportedFile } from './write';
import type { DisplayMode } from '@plitzi/sdk-shared';

/** One set of classes of the page, as the rules `styles()` takes for it. */
export interface ImportedClassRules {
  selector: string;
  tag: string;
  count: number;
  /** Drawn otherwise somewhere — a rule of its place: compare with the screens before taking these. */
  varies: number;
  rules: {
    css: Partial<Record<DisplayMode, Record<string, string>>>;
    states?: Record<string, Record<string, string>>;
  };
}

export interface ImportedStyles {
  file: ImportedFile;
  /** How many sets of classes it holds. */
  classes: number;
  /** Stylesheets of another origin, whose states could not be read. */
  unread: number;
}

/**
 * What every element of the page is drawn with — a reset's `box-sizing: border-box` — read once rather than on each set
 * of classes: the rules each one has besides.
 */
const everywhereOf = (classes: readonly ImportClassStyles[]): Record<string, string> => {
  if (classes.length < 2) {
    return {};
  }

  const [first, ...rest] = classes;

  return Object.fromEntries(
    Object.entries(first.css).filter(([name, value]) => rest.every(entry => entry.css[name] === value))
  );
};

const without = (css: Record<string, string>, everywhere: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(css).filter(([name, value]) => everywhere[name] !== value));

/**
 * What a narrower width changes: what it sets otherwise, and what the desktop sets and it does not, set back to what
 * the property falls back to there.
 */
const narrowerRules = (
  desktop: Record<string, string>,
  there: Record<string, string>,
  fallback: Record<string, string>
): Record<string, string> => ({
  ...Object.fromEntries(Object.entries(there).filter(([name, value]) => desktop[name] !== value)),
  ...Object.fromEntries(
    Object.keys(desktop).flatMap(name => (name in there ? [] : [[name, fallback[name] ?? 'initial']]))
  )
});

/**
 * `styles.json`: each set of classes the page's markup writes, with the rules the browser computed for it at each
 * measured width — the widest as `desktop`, the others as what they change — and its states, ready for
 * `styles(name, rules)`; what every element is drawn with, once, as `everywhere`.
 */
export const importedStyles = (measured: readonly ImportStyles[]): ImportedStyles => {
  const ordered = measured.toSorted((a, b) => b.width - a.width);
  const desktop = ordered.at(0);
  if (!desktop) {
    throw new Error('importedStyles: no page was measured.');
  }

  const everywhere = everywhereOf(desktop.classes);
  const trimmed = (entry: ImportClassStyles): ImportClassStyles => ({ ...entry, css: without(entry.css, everywhere) });
  const narrower = [...widestIn(ordered, desktop)].map(
    ([mode, styles]) => [mode, new Map(styles.classes.map(entry => [entry.selector, trimmed(entry)]))] as const
  );
  const selectors = new Map<string, ImportClassStyles>(desktop.classes.map(entry => [entry.selector, trimmed(entry)]));
  // A set of classes the desktop never draws (a phone's menu button): read where it is drawn.
  for (const [, entries] of narrower) {
    for (const [selector, entry] of entries) {
      if (!selectors.has(selector)) {
        selectors.set(selector, { ...entry, css: { display: 'none' }, states: {} });
      }
    }
  }

  const classes = [...selectors.values()].map((entry): ImportedClassRules => {
    const css: ImportedClassRules['rules']['css'] = { desktop: entry.css };
    for (const [mode, entries] of narrower) {
      const there = entries.get(entry.selector);
      const changed = narrowerRules(entry.css, there?.css ?? { display: 'none' }, desktop.fallback);
      if (Object.keys(changed).length > 0) {
        css[mode] = changed;
      }
    }

    return {
      selector: entry.selector,
      tag: entry.tag,
      count: entry.count,
      varies: entry.varies,
      rules: { css, ...(Object.keys(entry.states).length > 0 ? { states: entry.states } : {}) }
    };
  });

  const content = {
    url: desktop.url,
    widths: ordered.map(styles => styles.width),
    ...(desktop.unread > 0 ? { unreadStylesheets: desktop.unread } : {}),
    ...(desktop.truncated ? { truncated: true } : {}),
    ...(Object.keys(everywhere).length > 0 ? { everywhere } : {}),
    classes
  };

  return {
    file: { path: 'styles.json', content: `${JSON.stringify(content, null, 2)}\n` },
    classes: classes.length,
    unread: desktop.unread
  };
};
