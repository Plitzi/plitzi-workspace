import chalk from 'chalk';

import { describeSketch, describeSketchPage } from '@plitzi/sdk-authoring';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import { readSketch, readSketchPage } from '@plitzi/sdk-shared/sketch';

import { authorizedRequest } from '../../account/session';
import { connectToSpace } from '../account/account';
import { fail } from '../shared/terminal';

import type { AccountOptions } from '../account/account';
import type { SketchIssue, SketchPage } from '@plitzi/sdk-shared/sketch';

/**
 * `plitzi space sketches` and `plitzi space sketch`: a space's sketches (RFC 0022) — ideas tried apart from it — read as
 * the person signed in: the list, a sketch, or a page in lines, as an agent reads them; and deleted, for good, when the
 * person says so. Sketches live in the space, not in a project: they are written in the builder or through the MCP.
 *
 *   plitzi space sketches
 *   plitzi space sketch <id>                  # the sketch: its pages, flows, notes
 *   plitzi space sketch <id> --page <page>    # one page: a line per layer and object
 *   plitzi space sketch delete <id> --yes     # the sketch, its pages and pictures, gone for good
 */

export interface SketchesOptions extends AccountOptions {
  json?: boolean;
}

export interface SketchOptions extends AccountOptions {
  page?: string;
  json?: boolean;
}

export interface SketchDeleteOptions extends AccountOptions {
  /** Only this page of it. */
  page?: string;
  /** Said: it cannot be undone. */
  yes?: boolean;
}

const saidIn = (data: unknown): string | undefined =>
  isRecord(data) && typeof data.error === 'string' ? data.error : undefined;

const notKept = (status: number): string =>
  status === 404
    ? 'The platform keeps no sketches for its spaces, or no such sketch (404).'
    : `The platform answered ${String(status)}.`;

export const sketches = async (options: SketchesOptions): Promise<void> => {
  const connection = await connectToSpace(options, 'to read the sketches of');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const answered = await authorizedRequest<unknown>(connection, `/spaces/${String(space.id)}/sketches`);
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  const list =
    isRecord(reply.data) && Array.isArray(reply.data.sketches) ? reply.data.sketches.filter(isRecord) : undefined;
  if (reply.status !== 200 || !list) {
    fail('refused-by-platform', saidIn(reply.data) ?? notKept(reply.status));

    return;
  }

  if (options.json) {
    console.log(JSON.stringify(reply.data));

    return;
  }

  if (list.length === 0) {
    console.log(chalk.dim(`No sketches on ${space.name}. Make one in the builder (Sketches) or through the MCP.`));

    return;
  }

  for (const sketch of list) {
    const pages = typeof sketch.pages === 'number' ? sketch.pages : 0;
    console.log(
      `${chalk.bold(String(sketch.title))}  ${chalk.dim(`${String(sketch.id)} · ${String(pages)} page${pages === 1 ? '' : 's'}`)}`
    );
  }

  console.log(chalk.dim('Read one: plitzi space sketch <id> [--page <page>]'));
};

/** A sketch as the platform answers it, read whole: its pages, and what reads wrong on each. */
const readAnswer = (
  data: unknown
):
  | { sketch: NonNullable<ReturnType<typeof readSketch>>; pages: SketchPage[]; problems: Record<string, SketchIssue[]> }
  | undefined => {
  const sketch = isRecord(data) ? readSketch(data.sketch) : undefined;
  if (!isRecord(data) || !sketch || !Array.isArray(data.pages)) {
    return undefined;
  }

  const pages: SketchPage[] = [];
  for (const each of data.pages) {
    const page = readSketchPage(each);
    if (!page) {
      return undefined;
    }

    pages.push(page);
  }

  const problems: Record<string, SketchIssue[]> = {};
  if (isRecord(data.problems)) {
    for (const [pageId, list] of Object.entries(data.problems)) {
      problems[pageId] = Array.isArray(list)
        ? list.filter(
            (problem): problem is SketchIssue =>
              isRecord(problem) && typeof problem.code === 'string' && typeof problem.message === 'string'
          )
        : [];
    }
  }

  return { sketch, pages, problems };
};

export const sketch = async (sketchId: string, options: SketchOptions): Promise<void> => {
  const connection = await connectToSpace(options, 'to read a sketch of');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const answered = await authorizedRequest<unknown>(
    connection,
    `/spaces/${String(space.id)}/sketches/${encodeURIComponent(sketchId)}`
  );
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  const read = reply.status === 200 ? readAnswer(reply.data) : undefined;
  if (!read) {
    fail('refused-by-platform', saidIn(reply.data) ?? notKept(reply.status));

    return;
  }

  const page = options.page === undefined ? undefined : read.pages.find(each => each.id === options.page);
  if (options.page !== undefined && !page) {
    fail('refused-by-platform', `The sketch has no page ${options.page}: plitzi space sketch ${sketchId} lists them.`);

    return;
  }

  if (options.json) {
    console.log(JSON.stringify(page ? { page, problems: read.problems[page.id] ?? [] } : reply.data));

    return;
  }

  const titles = Object.fromEntries(read.pages.map(each => [each.id, each.title]));
  console.log(
    page
      ? describeSketchPage(page, titles, read.problems[page.id] ?? [])
      : describeSketch(read.sketch, Object.fromEntries(read.pages.map(each => [each.id, each])))
  );
};

export const sketchDelete = async (sketchId: string, options: SketchDeleteOptions): Promise<void> => {
  if (!options.yes) {
    fail(
      'refused-by-platform',
      `Deleting ${options.page ? `page ${options.page} of the sketch` : 'a sketch, its pages and pictures,'} cannot be undone: say so with --yes.`
    );

    return;
  }

  const connection = await connectToSpace(options, 'to delete a sketch of');
  const space = connection?.space;
  if (!connection || !space) {
    return;
  }

  const path = `/spaces/${String(space.id)}/sketches/${encodeURIComponent(sketchId)}`;
  const answered = options.page
    ? await authorizedRequest<unknown>(connection, `${path}/operations`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ operations: [{ op: 'deletePage', pageId: options.page }] })
      })
    : await authorizedRequest<unknown>(connection, path, { method: 'DELETE' });
  if (!answered.ok) {
    fail('refused-by-platform', answered.error);

    return;
  }

  const { reply } = answered.value;
  if (reply.status !== 200) {
    fail('refused-by-platform', saidIn(reply.data) ?? notKept(reply.status));

    return;
  }

  const data = isRecord(reply.data) ? reply.data : {};
  const count = (value: unknown): string => (typeof value === 'number' ? String(value) : '0');
  console.log(
    options.page
      ? `Deleted page ${options.page}.`
      : `Deleted ${sketchId}: ${count(data.pages)} pages and ${count(data.pictures)} pictures, for good.`
  );
};
