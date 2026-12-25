import { projectRun } from '../../../scaffold/packageManager';

import type { CheckIssue, CheckReport } from './types';

/** What a code of the page check means, and what to change: the element or the source is in the issue's message. */
export type PageCheckCode = { means: string; fix: string };

/**
 * What each code `plitzi page check` raises means — the page's own, authoring's measures of it and the data's — and its
 * fix, which `plitzi explain <code>` answers and the check says once under what it found. Keyed by every code an issue
 * can carry, so a new one is not left unexplained: a run asked `explain flush-edge` and was told it was no name Plitzi
 * had.
 */
export const PAGE_CHECK_CODES: Readonly<Record<CheckIssue['code'], PageCheckCode>> = {
  'no-answer': {
    means: 'nothing answers at the address the page was asked at: the server is not running there, or refused it',
    fix: `Start the project's server (${projectRun('start')}) and check again; served elsewhere, name it: --url https://its-address`
  },
  'no-page': {
    means: 'no page of the space answers at the path asked: its slug is another, or it is not in the space',
    fix: "Ask one of the space's own addresses (plitzi page check with no path checks the home), or give the page the slug asked, in src/space/"
  },
  'flow-failed': {
    means: 'a flow of the page failed as it ran: the step, and why, are in the message',
    fix: 'Correct the step the message names: plitzi explain <its action> says what it takes; plitzi element where <id> finds the element whose flow it is'
  },
  'server-render-failed': {
    means:
      'a provider failed on the page server and was answered in the browser after: the first paint and a crawler lack what it holds',
    fix: "Make the source answer the server too: read why in the server's log, then correct its query, its credential or the function it calls"
  },
  'not-server-rendered': {
    means:
      'a provider resolved on the server held parts that were not in the HTML it sent: they arrived after the page — one slower than the page waits for is sent after it, unless it says `defer: false`',
    fix: 'Write defer: false on that provider for the page to wait for it, or leave it out of what the first paint needs'
  },
  'not-signed-in': {
    means: 'the page was asked as an account (--as) that could not be signed in',
    fix: 'Name an account the project has: --as <username>, its password in .env (PLITZI_CHECK_PASSWORD)'
  },
  'steps-failed': {
    means: 'a step given with --steps could not be played: the message names it and why',
    fix: 'Correct the step in --steps: the message names it. plitzi page check --help says each step as it is written'
  },
  'not-hydrated': {
    means: 'the page never became interactive: what was waited for, and for how long, is in the message',
    fix: "Read the page's console errors above first: one that stops the scripts stops everything after it"
  },
  redirected: {
    means: 'the page sent the visit elsewhere: where it landed is in the message',
    fix: 'A page for signed-in visitors: check it with --as <username>. Sent there on purpose: --redirects-to <path>'
  },
  'page-status': {
    means: 'the page was sent with another HTTP status than the one asked for (--status)',
    fix: "Correct what decides the status — the provider's notFound, the page's type — or ask for the one meant: --status <code>"
  },
  'expected-text': {
    means: 'a text asked for with --expect is not on the page, or not where it was asked to be',
    fix: 'Correct the text in the space (plitzi element where <id> finds it), or the --expect if the page is right'
  },
  'label-wraps': {
    means: 'a link or button of three words or fewer breaks onto more than one line: its row squeezes it',
    fix: 'Give its row room, or keep the label on one line: white-space: nowrap in its class'
  },
  'fixed-ground': {
    means:
      'a ground stays the same in light and dark while the text on it follows the theme, and in one of them it barely reads',
    fix: 'Give the ground a token of the theme, var(--…), so it follows light and dark as its text does'
  },
  'faint-text': {
    means: 'text that barely reads on its ground, in the scheme the page was read in',
    fix: 'Give the text a colour of the theme that stands out on that ground, var(--…), in both schemes'
  },
  'flush-edge': {
    means:
      'a link or button sits on its section’s bottom edge, the section keeping no space below it while the page goes on: it touches what follows',
    fix: 'Give the section padding-bottom in its class, rather than a margin on the one element'
  },
  'form-held-back': {
    means: 'the browser held a form back before any flow of its submit ran: a field’s own validation bubble',
    fix: 'Write noValidate: true on the form, so its fields say their own requiredMessage'
  },
  'server-logged': {
    means: 'the server logged errors as the pages were opened: the lines, and where its log is, are in the message',
    fix: 'Read the lines quoted: the first names what failed — a provider, a function, a plugin — and the log has the rest'
  },
  'state-unheld': {
    means: 'a key asked with --state is no state key or source the page holds',
    fix: 'Ask for a name the message lists, or --state alone for all of them'
  },
  'space-not-authored': {
    means: 'the space did not author, so the server answered an error page: npm run author says why',
    fix: `Run ${projectRun('author')}, and correct what it refuses: each line says what to write instead`
  },
  'not-rendered': {
    means:
      'nothing on the page carries data-plitzi-el: the space did not render there, or renders with testAttributes: false',
    fix: "Open the page and read the server's log for why it drew nothing; with testAttributes: false in the render options, take it out"
  },
  'element-missing': {
    means: 'an element of the page is not in what the browser drew',
    fix: 'Find it with plitzi element where <id>: a visible condition, a list with no rows or a parent not drawn leaves it out. Shown to some visitors only, check it as one of them (--as, --guest)'
  },
  'element-hidden': {
    means: 'an element is on the page but not visible: what hides it is in the message',
    fix: 'Take out what hides it — the message says what — or, hidden on purpose, say so with a visible condition'
  },
  'image-not-loaded': {
    means: 'an image did not load, or its address is still a binding with no value here',
    fix: "Correct its address (a file of the project's is in public/, addressed as /its-name); one still a binding reads a field its data does not have"
  },
  'element-empty': {
    means:
      'an element shows no words or no picture — what it reads has nothing — or is a text with no words drawing a box, a mark to say decorative',
    fix: 'Bind it to a field the data has, hide it while it is empty (visible), or say decorative: true for a mark'
  },
  'sideways-scroll': {
    means: 'the page scrolls sideways: the widest parts are named',
    fix: 'Let the widest part named shrink or wrap: minmax(0, 1fr) in its grid, max-width: 100%, flex-wrap: wrap'
  },
  'cut-off': {
    means:
      'an element is cut off at the edge of the screen: an ancestor hides what spills past it, so nothing scrolls to it',
    fix: "Let its row wrap, or give it room: an ancestor's overflow: hidden cuts it"
  },
  'out-of-reach': {
    means:
      'part of the page is drawn where no visitor reaches it: below the screen of a page that does not scroll, or below the fold of a pane with its scrollbar hidden',
    fix: 'Let the page or its pane scroll (overflow-y: auto, its scrollbar shown), or make what it holds fit'
  },
  'illegible-text': {
    means: 'text that cannot be told from what is behind it, under the contrast body text asks',
    fix: 'Give text and ground tokens of the theme, var(--…), never one fixed colour for both schemes'
  },
  'heading-skipped': {
    means: 'the page’s headings skip a level, or its first is not its h1',
    fix: 'Give the heading the level that follows the one before it, and its look by a class'
  },
  'control-unnamed': {
    means: 'a control has no name a screen reader can read',
    fix: 'Give it words, its image an alt, or the element a label'
  },
  'page-empty': {
    means: 'the page draws nothing of its own — no words, no picture, no control: only its layout',
    fix: 'Give the page what to say when it has nothing: an empty state, a not-found message'
  },
  'binding-reads-nothing': {
    means: 'a binding reads a path its provider’s answer does not have, so what it binds is empty',
    fix: 'Read what the source answers (plitzi page check --state <source>), and write the path as it is there'
  },
  'provider-failed': {
    means: 'a provider failed, so everything bound to it is empty',
    fix: "Correct what the message names: the query's address, its credential, or the function it calls"
  }
};

/** The fix of every code these reports carry, each once however many pages and widths met it. */
export const fixesOf = (reports: readonly Pick<CheckReport, 'issues'>[]): Partial<Record<CheckIssue['code'], string>> =>
  Object.fromEntries(
    reports.flatMap(({ issues }) => issues.map(({ code }) => [code, PAGE_CHECK_CODES[code].fix] as const))
  );

/** Those fixes as they are printed, under the reports: nothing when the pages are whole. */
export const fixesText = (reports: readonly Pick<CheckReport, 'issues'>[]): string[] => {
  const fixes = Object.entries(fixesOf(reports));

  return fixes.length === 0 ? [] : ['How to fix:', ...fixes.map(([code, fix]) => `  ${code} → ${fix}`)];
};
