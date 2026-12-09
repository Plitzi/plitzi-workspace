import { Writable } from 'node:stream';

import { resumeToPipeableStream } from 'react-dom/server';
import { prerenderToNodeStream } from 'react-dom/static';

import { escapeJson } from '../../helpers/escapeJson';

import type { SSRTemplateFn } from '../../types';
import type { SSRTemplateProps } from '@plitzi/sdk-kernel/types';
import type { ReactNode } from 'react';

/**
 * A page kept as a shell without its server elements, and what each visit draws them with.
 *
 * React's partial prerender: the shell is drawn with every server element the page waits for marked `RSC_POSTPONED`,
 * on which the element suspends inside its own boundary (`useRscData`, `drawItems`) — the prerender is stopped once
 * everything else is drawn, and what is left is `state`, a few hundred bytes. Each visit `resume`s from it with what
 * the providers answer then: React draws those branches alone, and the page is the kept shell, the branches, their
 * answers for the browser to hydrate them with (`answersScript`), and the kept tail.
 */

/** Where the template's body goes: the template is drawn once around it, and split there. */
export const SSR_SENTINEL = '<!--SSR_CONTENT-->';

/** The template around the body: what goes before it, and after. */
export const templateAround = (
  renderFn: SSRTemplateFn,
  params: SSRTemplateProps & { offlineData: string }
): { head: string; tail: string } => {
  const template = renderFn({ ...params, html: SSR_SENTINEL });
  const at = template.indexOf(SSR_SENTINEL);

  return at < 0
    ? { head: template, tail: '' }
    : { head: template.slice(0, at), tail: template.slice(at + SSR_SENTINEL.length) };
};

/** The id of the script the answers travel in; the page's bootstrap reads it into the payload before hydrating. */
export const POSTPONED_ANSWERS_ID = 'plitzi-rsc-answers';

/** The postponed elements' answers, as data the browser reads — escaped, so nothing in them ends the script. */
export const answersScript = (answers: Record<string, unknown>): string =>
  `<script type="application/json" id="${POSTPONED_ANSWERS_ID}">${escapeJson(JSON.stringify(answers))}</script>`;

/**
 * The one script React writes into a shell with a boundary left (when the page first paints, which its reveals are
 * timed by) — written without the nonce a prerender is given, so a page's script policy would refuse it. Named whole,
 * so a script anything else wrote is never handed the nonce: one a space drew is the space's, and stays refused.
 */
const REACT_SHELL_SCRIPT = '<script>requestAnimationFrame(function(){$RT=performance.now()});</script>';

/** What stops the prerender: not an error of the page's, and said by nobody. */
const STOPPED = new Error('the shell is drawn: what is left is postponed');

const textOf = (stream: NodeJS.ReadableStream): Promise<string> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf-8'));
    });
    stream.on('error', reject);
  });

/**
 * The page drawn without its postponed elements: the shell, and the state a visit resumes it from — `undefined` when
 * nothing waited (no postponed element was drawn: hidden, gated by a flag), and the shell is the whole page.
 *
 * Stopped two turns after it starts: everything but what waits on a postponed element draws without waiting — the
 * space, its document, what the server already answered are all in hand — so what is still waiting then is postponed.
 */
export const prerenderShell = async (
  page: ReactNode,
  nonce: string | undefined
): Promise<{ shell: string; state: string | undefined }> => {
  const controller = new AbortController();
  let failure: unknown;
  const drawing = prerenderToNodeStream(page, {
    signal: controller.signal,
    ...(nonce ? { nonce } : {}),
    onError: error => {
      if (error !== STOPPED) {
        failure ??= error;
      }
    }
  });
  setImmediate(() => {
    setImmediate(() => {
      controller.abort(STOPPED);
    });
  });
  const { prelude, postponed } = await drawing;
  const drawn = await textOf(prelude);
  const shell = nonce
    ? drawn.replaceAll(REACT_SHELL_SCRIPT, REACT_SHELL_SCRIPT.replace('<script>', `<script nonce="${nonce}">`))
    : drawn;
  if (failure !== undefined) {
    throw failure instanceof Error ? failure : new Error('The page could not be drawn', { cause: failure });
  }

  return { shell, state: postponed === null ? undefined : JSON.stringify(postponed) };
};

/**
 * The postponed branches drawn for this visit, from the kept `state` — a fresh copy of it each time, since a resume
 * consumes what it is handed. What React writes: each branch, and the scripts that put it where the shell left room.
 */
export const resumeBranches = async (page: ReactNode, state: string, nonce: string | undefined): Promise<string> => {
  let ready: () => void = () => undefined;
  let failed: (error: unknown) => void = () => undefined;
  const shellReady = new Promise<void>((resolve, reject) => {
    ready = resolve;
    failed = reject;
  });
  // The kept state is JSON: parsed again, it is a copy of its own.
  const stream = await resumeToPipeableStream(page, JSON.parse(state) as Parameters<typeof resumeToPipeableStream>[1], {
    ...(nonce ? { nonce } : {}),
    onShellReady: () => {
      ready();
    },
    onShellError: failed,
    onError: failed
  });
  await shellReady;

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const out = new Writable({
      write(chunk: Buffer, _encoding, done) {
        chunks.push(chunk);
        done();
      },
      final(done) {
        resolve(Buffer.concat(chunks).toString('utf-8'));
        done();
      }
    });
    out.on('error', reject);
    stream.pipe(out);
  });
};
