import { getPageFullPath, navigationTarget, sitemapExclusion, sitemapPages } from '@plitzi/sdk-shared/navigation';
import { elementNameIn } from '@plitzi/sdk-shared/schema';

import { e2e } from './define';
import { targetId } from './page';
import { literal } from '../../decompile/literal';
import { pageAt } from '../../schema/route';

import type { E2eStep, E2eTest, Element, Schema } from '@plitzi/sdk-shared';

/**
 * The tests a space should have and has not, read off its document: its pages open, its forms take what a visitor
 * types, and a page for signed-in visitors sends a guest away. Each is a whole test, valid as it is — a start to record
 * on, never a verdict: what a form must do once it is sent is the author's to say.
 */
export interface SuggestedTest {
  /** What it is about: the pages that open, a form, a page a guest may not open. */
  about: 'pages' | 'form' | 'access';
  /** Why it is worth having, in a sentence. */
  why: string;
  test: E2eTest;
}

/** The most pages one test opens: past it, a page that fails is found late. */
const PAGES_A_TEST = 8;

/** The most tests suggested at once. */
const MOST = 6;

/** What a visitor types in a field of each kind; none for one a test should not fill by itself. */
const SAMPLES: Readonly<Record<string, string>> = {
  text: 'Ana',
  search: 'tea',
  email: 'ana@example.com',
  tel: '+34 600 000 000',
  url: 'https://example.com',
  number: '2',
  date: '2027-03-15',
  time: '10:30',
  textarea: 'A few words'
};

const elementOf = (document: Schema, id: string): Element | undefined =>
  Object.hasOwn(document.flat, id) ? document.flat[id] : undefined;

/** Every element of a page, in the order it is drawn. */
const elementsUnder = (document: Schema, id: string, seen = new Set<string>()): Element[] => {
  const element = elementOf(document, id);
  if (!element || seen.has(id)) {
    return [];
  }

  seen.add(id);

  return [element, ...(element.definition.items ?? []).flatMap(child => elementsUnder(document, child, seen))];
};

/** The pages of a document by their id, as the router reads them. */
const pagesOf = (document: Schema): Record<string, Element> =>
  Object.fromEntries(
    document.pages.flatMap(id => {
      const page = elementOf(document, id);

      return page ? [[id, page] as const] : [];
    })
  );

/** Where pressing an element leads, when it is a link: its page's address. */
const leadsTo = (document: Schema, target: string): string[] => {
  const href = elementOf(document, targetId(target))?.attributes.href;

  return typeof href === 'string' && href !== ''
    ? [navigationTarget(pagesOf(document), document.pageFolders, href)]
    : [];
};

/** The addresses the journeys open already: where they start, go — by a link too — and expect to be. */
const opened = (document: Schema, tests: readonly E2eTest[]): Set<string> =>
  new Set(
    tests
      .flatMap(test => [
        test.page,
        ...test.steps.flatMap(step => {
          if (step.kind === 'click') {
            return leadsTo(document, step.element);
          }

          return step.kind === 'goto' || step.kind === 'expectPage' ? [step.path] : [];
        })
      ])
      .map(path => path.replace(/[?#].*$/, ''))
  );

/** Whether an element is drawn whatever happens: neither hidden, nor shown on a condition, nor on a flag. */
const alwaysDrawn = (element: Element): boolean =>
  element.definition.initialState?.visibility !== false &&
  element.definition.flag === undefined &&
  !Object.values(element.definition.bindings ?? {})
    .flat()
    .some(binding => binding.to === 'visibility');

/** Every element from one up to its page is drawn whatever happens. */
const drawnFor = (document: Schema, element: Element): boolean => {
  const parent = element.definition.parentId;

  return (
    alwaysDrawn(element) &&
    (parent === undefined || parent === element.id || !elementOf(document, parent)
      ? true
      : drawnFor(document, document.flat[parent]))
  );
};

/** The page's main heading, when it is there for every visitor: what tells the page from an empty one. */
const headingOf = (document: Schema, pageId: string): string | undefined =>
  elementsUnder(document, pageId).find(
    element =>
      element.definition.type === 'heading' && element.attributes.subType === 'h1' && drawnFor(document, element)
  )?.id;

const pagesTest = (document: Schema, tests: readonly E2eTest[]): SuggestedTest | undefined => {
  const seen = opened(document, tests);
  const pages = sitemapPages(document).filter(page => !seen.has(page.path));
  if (pages.length === 0) {
    return undefined;
  }

  const taken = pages.slice(0, PAGES_A_TEST);
  const steps = taken.flatMap(({ pageId, path }, index): E2eStep[] => {
    const heading = headingOf(document, pageId);

    return [
      ...(index === 0 ? [] : [e2e.goto(path)]),
      e2e.expectPage(path),
      ...(heading === undefined ? [] : [e2e.expectShown(heading)])
    ];
  });

  return {
    about: 'pages',
    why:
      taken.length === 1
        ? `No test opens ${taken[0].path} yet.`
        : `No test opens ${pages.length > taken.length ? `${String(taken.length)} of these pages` : `these ${String(taken.length)} pages`} yet.`,
    test: {
      id: 'pages-open',
      title: taken.length === 1 ? `The page ${taken[0].path} opens` : `${String(taken.length)} pages open`,
      page: taken[0].path,
      steps
    }
  };
};

/** The button that sends a form. */
const senderOf = (elements: readonly Element[]): Element | undefined =>
  elements.find(element => element.definition.type === 'button' && element.attributes.subType === 'submit');

const formTests = (document: Schema, tests: readonly E2eTest[]): SuggestedTest[] => {
  const typed = new Set(
    tests.flatMap(test => test.steps.flatMap(step => (step.kind === 'type' ? [targetId(step.element)] : [])))
  );

  return sitemapPages(document).flatMap(({ pageId, path }) =>
    elementsUnder(document, pageId)
      .filter(element => element.definition.type === 'form' && drawnFor(document, element))
      .flatMap((form): SuggestedTest[] => {
        const inside = elementsUnder(document, form.id);
        const fields = inside.filter(element => element.definition.type === 'formControl');
        if (fields.some(field => typed.has(field.id))) {
          return [];
        }

        const filled = fields.flatMap(field => {
          const { subType = 'text' } = field.attributes;
          const sample = typeof subType === 'string' && drawnFor(document, field) ? SAMPLES[subType] : undefined;

          return sample === undefined ? [] : [{ id: field.id, sample }];
        });
        if (filled.length === 0) {
          return [];
        }

        const sender = senderOf(inside);
        const name = elementNameIn(document.flat, form.id);

        return [
          {
            about: 'form',
            why: 'No test fills this form yet. Record what happens once it is sent.',
            test: {
              id: `fills-${form.id}`,
              title: `A visitor fills “${name}”`,
              page: path,
              steps: [
                ...filled.map(({ id, sample }) => e2e.type(id, sample)),
                ...filled.map(({ id, sample }) => e2e.expectValue(id, sample)).slice(0, 1),
                ...(sender ? [e2e.expectEnabled(sender.id)] : [])
              ]
            }
          }
        ];
      })
  );
};

const accessTests = (document: Schema, tests: readonly E2eTest[]): SuggestedTest[] => {
  const seen = opened(
    document,
    tests.filter(test => test.as === undefined)
  );
  const pages = pagesOf(document);

  return Object.entries(pages).flatMap(([id, page]): SuggestedTest[] => {
    if (sitemapExclusion(page) !== 'signedIn') {
      return [];
    }

    const path = getPageFullPath(pages, document.pageFolders, id, true);
    // Asked of the router as a guest: where the page sends one is read, never supposed.
    const { action, redirect } = path.includes(':') ? { action: undefined } : pageAt(document, path);
    // One read as the space runs (`{{authUrl}}/`), or off the space, is nowhere a test can name.
    const sentTo =
      action !== 'redirect' || !redirect || redirect.includes('{{')
        ? undefined
        : navigationTarget(pages, document.pageFolders, redirect).replace(/[?#].*$/, '');
    if (seen.has(path) || !sentTo?.startsWith('/')) {
      return [];
    }

    return [
      {
        about: 'access',
        why: 'It is for signed-in visitors, and no test checks that a guest cannot open it.',
        test: {
          id: `guest-${id}`,
          title: `A guest cannot open ${path}`,
          page: '/',
          steps: [e2e.goto(path), e2e.expectPage(sentTo)]
        }
      }
    ];
  });
};

/** A test as a project's spec writes it, whole: what goes in its `tests.e2e`. */
export const e2eTestSource = (test: E2eTest): string => `e2e.test(${literal(test)})`;

/** The tests worth adding to the space, the widest first; none once its own cover them. */
export const suggestedTests = (
  document: Schema,
  tests: readonly E2eTest[] = document.tests?.e2e ?? []
): SuggestedTest[] => {
  const pages = pagesTest(document, tests);
  const taken = new Set(tests.map(test => test.id));

  return [...(pages ? [pages] : []), ...accessTests(document, tests), ...formTests(document, tests)]
    .slice(0, MOST)
    .map(suggested => {
      let { id } = suggested.test;
      for (let index = 2; taken.has(id); index += 1) {
        id = `${suggested.test.id}-${String(index)}`;
      }

      taken.add(id);

      return { ...suggested, test: { ...suggested.test, id } };
    });
};
