import { pageTypeOf } from '@plitzi/sdk-shared/navigation';

import type { LintContext } from './context';
import type { Element } from '@plitzi/sdk-shared';

/**
 * The maintenance page (`type: 'maintenance'`) is drawn while nothing of the space runs: no action, function, server
 * element or webhook, a call refused with a 503 whoever makes it. Whatever on it asks the space for something is
 * something a visitor sees and can only fail with, and an agent writing one cannot tell from the document alone — so
 * each is said: a layout around it, a server element on it, and what a visitor would press.
 */

/**
 * The modules whose global callbacks ask the space's server — signing in or out, running an action, reading again what
 * providers read — and the utility that sends a request: refused, every one, while the space is under maintenance.
 */
const SERVER_MODULES = new Set(['auth', 'actions', 'queries']);
const SERVER_UTILITIES = new Set(['webHook']);

/** A link to one of the space's own pages: under maintenance every address is the maintenance page again. */
const isOwnPageLink = (element: Element): boolean => {
  if (element.definition.type !== 'link') {
    return false;
  }

  const mode = element.attributes.mode;

  return mode === undefined || mode === '' || mode === 'page' || mode === 'internal';
};

/** The first step of an element's flows that asks the server, as a message names it. */
export const serverStepOf = (element: Element): string | undefined => {
  for (const node of Object.values(element.definition.interactions ?? {})) {
    if (node.type === 'globalCallback' && typeof node.elementId === 'string' && SERVER_MODULES.has(node.elementId)) {
      return node.action;
    }

    if (node.type === 'utility' && SERVER_UTILITIES.has(node.action)) {
      return node.action;
    }
  }

  return undefined;
};

/** What on the maintenance page a visitor would press and fail with, as a message says it — or nothing. */
const pressedOf = (element: Element): string | undefined => {
  if (element.definition.type === 'form') {
    return 'a form, sent to a space that runs nothing';
  }

  const step = serverStepOf(element);
  if (step !== undefined) {
    return `a flow that runs "${step}", which the space refuses while it is under maintenance`;
  }

  return isOwnPageLink(element) ? 'a link to a page of the space, which shows the maintenance page again' : undefined;
};

const checkLayout = (ctx: LintContext, page: Element, where: string): void => {
  const layoutId = page.attributes.layout;
  if (typeof layoutId !== 'string' || !layoutId) {
    return;
  }

  ctx.warn(
    'maintenance-page-layout',
    `${where} is the maintenance page, and renders in layout "${layoutId}": its shell comes with it — the navigation, a sign-in, the providers its sections read — and while the space is under maintenance nothing of it runs, so whatever a visitor clicks there fails. Give the page no layout: it alone, with the space's mark and its own words.`,
    page.id
  );
};

const checkElements = (ctx: LintContext, pageId: string): void => {
  for (const element of Object.values(ctx.flat)) {
    if (element.definition.rootId !== pageId || element.id === pageId) {
      continue;
    }

    const at = ctx.describe(element.id);
    if (element.definition.runtime === 'server') {
      ctx.warn(
        'maintenance-page-server',
        `${at} is resolved on the server, and on the maintenance page it never is: nothing of the space runs while the page is shown, so it is drawn without its data. Write its words on the page itself — \`{{ maintenance.message }}\` and \`{{ maintenance.until }}\` say what the owner told visitors.`,
        element.id
      );
    }

    const what = pressedOf(element);
    if (what !== undefined) {
      ctx.warn(
        'maintenance-page-action',
        `${at} is ${what}: on the maintenance page a visitor can only press it and fail. Leave it out — the page says what is happening and when it is back, with nothing to press (a link to another site is fine).`,
        element.id
      );
    }
  }
};

export const lintMaintenancePage = (ctx: LintContext): void => {
  for (const pageId of ctx.pageIds) {
    const page = ctx.element(pageId);
    if (!page || pageTypeOf(page.attributes) !== 'maintenance') {
      continue;
    }

    checkLayout(ctx, page, ctx.describe(pageId));
    checkElements(ctx, pageId);
  }
};
