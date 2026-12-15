import { applySketchOperations, sketchSpaceOf } from '@plitzi/sdk-authoring';
import { readSketchOperations } from '@plitzi/sdk-shared/sketch';

import type { Page, Route } from '@playwright/test';
import type { OfflineDataRaw } from '@plitzi/sdk-shared';
import type { Sketch, SketchAuthor, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

/** What the builder is told of a sketch written by someone else, as the server tells it (`SPACE_SKETCH_UPDATED`). */
export type SketchTold = { sketch: Sketch; pages: SketchPage[]; deletedPages: string[]; by?: { instanceId: string } };

export type SketchServer = {
  /** Every batch the builder sent, in order. */
  sent: SketchOperation[][];
  /** The sketch and its pages as the server keeps them now. */
  kept: () => { sketch: Sketch; pages: Record<string, SketchPage> };
  /** A write by an agent over the MCP, applied as the server applies it; what the builder is then told. */
  writeAsAgent: (operations: SketchOperation[], instanceId: string) => SketchTold;
};

const PERSON: SketchAuthor = { userId: 1, name: 'ana' };
const AGENT: SketchAuthor = { userId: 1, name: 'ana', client: 'Claude' };

/**
 * The sketches API (`/spaces/:id/sketches`) as the platform answers it, for the runs with no backend: one sketch,
 * written through `applySketchOperations` against the mock space — the function the server writes with — so what the
 * builder is answered is what a server would answer, refusals included.
 */
export const mockSketches = async (
  page: Page,
  space: OfflineDataRaw,
  { title, seed }: { title: string; seed: SketchOperation[] }
): Promise<SketchServer> => {
  const sketchSpace = sketchSpaceOf(
    { components: space.schema.components },
    { variables: space.style.variables, fonts: space.style.fonts, platform: space.style.platform }
  );
  let counter = 0;
  const newId = (prefix: string) => `${prefix}-${String((counter += 1))}`;
  const at = Date.now();
  let state: { sketch: Sketch; pages: Record<string, SketchPage> } = {
    sketch: {
      id: 'sketch-e2e',
      title,
      pageIds: [],
      notes: [],
      references: [],
      flows: [],
      createdBy: PERSON,
      createdAt: at,
      updatedBy: PERSON,
      updatedAt: at
    },
    pages: {}
  };
  const sent: SketchOperation[][] = [];

  const write = (operations: SketchOperation[], writer: 'person' | 'agent') => {
    const result = applySketchOperations(state, operations, {
      space: sketchSpace,
      pictures: new Set(),
      author: writer === 'agent' ? AGENT : PERSON,
      writer,
      now: Date.now(),
      newId
    });
    if (result.ok) {
      state = result.state;
    }

    return result;
  };

  const seeded = write(seed, 'person');
  if (!seeded.ok) {
    throw new Error(`The sketch's seed was refused: ${seeded.problems.map(problem => problem.message).join('; ')}`);
  }

  const answer = async (route: Route, status: number, body: unknown) => {
    const origin = (await route.request().headerValue('origin')) ?? '*';
    await route.fulfill({
      status,
      contentType: 'application/json',
      headers: {
        'access-control-allow-origin': origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'plitzi-access-token, content-type',
        'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS'
      },
      body: JSON.stringify(body)
    });
  };

  await page.route(
    url => /^api\./.test(url.host) && /^\/spaces\/[^/]+\/sketches(\/|$)/.test(url.pathname),
    async route => {
      const request = route.request();
      if (request.method() === 'OPTIONS') {
        await answer(route, 204, {});

        return;
      }

      const rest = new URL(request.url()).pathname.replace(/^\/spaces\/[^/]+\/sketches/, '');
      const { sketch, pages } = state;
      if (rest === '' && request.method() === 'GET') {
        const summary = {
          ...sketch,
          pages: sketch.pageIds.length,
          flows: sketch.flows.length,
          pictureBytes: 0
        };
        await answer(route, 200, {
          sketches: [summary],
          usage: { sketches: 1, pictureBytes: 0, allowance: { sketches: null, pictureBytes: null } }
        });

        return;
      }

      if (rest === `/${sketch.id}` && request.method() === 'GET') {
        const listed = sketch.pageIds.flatMap(id => (Object.hasOwn(pages, id) ? [pages[id]] : []));
        await answer(route, 200, { sketch, pages: listed, problems: {}, unreadable: [] });

        return;
      }

      if (rest === `/${sketch.id}/operations` && request.method() === 'POST') {
        // Read as the server reads a request: what is not an operation is refused, saying where.
        const body: unknown = request.postDataJSON();
        const read = readSketchOperations(
          typeof body === 'object' && body !== null ? Reflect.get(body, 'operations') : body
        );
        if (!read.ok) {
          await answer(route, 400, { error: read.issues.join('; '), problems: [] });

          return;
        }

        sent.push(read.operations);
        const result = write(read.operations, 'person');
        if (!result.ok) {
          await answer(route, 422, {
            error: result.problems.map(problem => problem.message).join('; '),
            problems: result.problems
          });

          return;
        }

        await answer(route, 200, {
          sketch: result.state.sketch,
          pages: result.written.map(id => result.state.pages[id]),
          deletedPages: result.deleted,
          answers: result.answers,
          problems: result.problems
        });

        return;
      }

      await answer(route, 404, { error: `No sketch answer for ${request.method()} ${rest}` });
    }
  );

  return {
    sent,
    kept: () => state,
    writeAsAgent: (operations, instanceId) => {
      const result = write(operations, 'agent');
      if (!result.ok) {
        throw new Error(`The agent's write was refused: ${result.problems.map(problem => problem.message).join('; ')}`);
      }

      return {
        sketch: result.state.sketch,
        pages: result.written.map(id => result.state.pages[id]),
        deletedPages: result.deleted,
        by: { instanceId }
      };
    }
  };
};
